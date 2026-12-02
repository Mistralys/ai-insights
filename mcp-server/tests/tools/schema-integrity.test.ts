/**
 * Schema Integrity Regression Test
 *
 * Verifies what MCP clients actually receive: a real `McpServer` is connected
 * to a `Client` over `InMemoryTransport`, and the `tools/list` response is
 * inspected. Every tool except the `ZERO_PARAMETER_TOOLS` allowlist must
 * advertise non-empty `inputSchema.properties`. Asserting the wire payload is
 * independent of whichever JSON Schema converter the SDK uses internally.
 *
 * A second, structural check uses a mock server to capture the raw outer
 * schemas and asserts each is a zod object (`_zod.def.type === 'object'`).
 * An outer `.transform()` / `.pipe()` / `z.preprocess()` yields a `'pipe'`
 * and blanks the advertised shape; an outer `.refine()` stays `'object'`
 * (but is still barred for path exclusivity by the `project_path` rule in
 * constraints-code-style.md).
 *
 * The tool set under test is derived from `registerAllTools()` /
 * `TOOL_MODULES`, so a new tool module gains coverage automatically.
 *
 * See: the rule "Do Not Use `.transform()`, `.pipe()`, or Outer `z.preprocess()`
 * on Outer Tool Schemas" in
 * docs/agents/project-manifest/constraints-code-style.md
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerAllTools, type ToolModule } from '../../src/tools/registry.js';

type AdvertisedTool = {
  name: string;
  inputSchema: { type: string; properties?: Record<string, any> };
};

// ── Real server + client: the payload clients actually receive ─────────────
let client: Client;
let advertisedTools: AdvertisedTool[] = [];
let registeredToolNames: string[] = [];

// ── Mock capture: raw outer schemas, for the structural assertion only ─────
const capturedSchemas = new Map<string, z.ZodType>();

const mockServer = {
  registerTool: (
    name: string,
    config: { description: string; inputSchema: z.ZodType },
    _handler: unknown
  ) => {
    capturedSchemas.set(name, config.inputSchema);
  },
} as unknown as McpServer;

beforeAll(async () => {
  const server = new McpServer({ name: 'schema-integrity', version: '0.0.0' });
  registeredToolNames = registerAllTools(server);
  client = new Client({ name: 'schema-integrity-client', version: '0.0.0' });
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  advertisedTools = (await client.listTools()).tools as AdvertisedTool[];

  registerAllTools(mockServer);
});

afterAll(async () => {
  await client?.close();
});

// ── Tools with a legitimately empty parameter schema ───────────────────────
//
// z.object({}) is a valid object schema whose JSON Schema has no `properties`
// entries — correct for a tool that takes no arguments, not a sign of an
// accidental outer .transform()/.pipe(). Each entry here must be justified by
// a genuinely zero-parameter tool.
const ZERO_PARAMETER_TOOLS: ReadonlySet<string> = new Set(['ledger_ping']);

function defType(schema: z.ZodType): string {
  return (schema as unknown as { _zod: { def: { type: string } } })._zod.def.type;
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('Schema Integrity — tool set derived from the registry', () => {
  it('registers at least one tool', () => {
    expect(registeredToolNames.length).toBeGreaterThan(0);
  });

  it('tools/list advertises exactly the names registerAllTools returned', () => {
    expect(advertisedTools.map((t) => t.name).sort()).toEqual([...registeredToolNames].sort());
  });

  it('captures a schema for every tool name registerAllTools returned', () => {
    for (const name of registeredToolNames) {
      expect(capturedSchemas.has(name), `Missing schema for tool: ${name}`).toBe(true);
    }
  });

  it('includes ledger_ping, ledger_import_standalone and ledger_update_synthesis', () => {
    for (const name of ['ledger_ping', 'ledger_import_standalone', 'ledger_update_synthesis']) {
      expect(
        registeredToolNames.includes(name),
        `Expected ${name} to be registered via TOOL_MODULES`
      ).toBe(true);
    }
  });
});

describe('Schema Integrity — advertised tools/list schemas', () => {
  it('every tool except ZERO_PARAMETER_TOOLS has non-empty inputSchema.properties', () => {
    for (const tool of advertisedTools) {
      if (ZERO_PARAMETER_TOOLS.has(tool.name)) {
        continue;
      }
      expect(
        tool.inputSchema.properties,
        `${tool.name}: inputSchema missing 'properties' — outer schema may be a pipe`
      ).toBeDefined();
      expect(
        Object.keys(tool.inputSchema.properties!).length,
        `${tool.name}: 'properties' is empty (check for an outer .transform()/.pipe()/z.preprocess())`
      ).toBeGreaterThan(0);
    }
  });

  it('ZERO_PARAMETER_TOOLS entries are advertised with empty properties', () => {
    for (const toolName of ZERO_PARAMETER_TOOLS) {
      const tool = advertisedTools.find((t) => t.name === toolName);
      expect(tool, `${toolName} not advertised`).toBeDefined();
      expect(Object.keys(tool!.inputSchema.properties ?? {}).length).toBe(0);
    }
  });
});

describe('Schema Integrity — all captured outer schemas are object schemas', () => {
  it("every registered tool's outer schema has def.type 'object'", () => {
    for (const toolName of registeredToolNames) {
      const schema = capturedSchemas.get(toolName);
      expect(schema, `No schema captured for ${toolName}`).toBeDefined();
      expect(
        defType(schema!),
        `${toolName}: outer schema is not an object (likely wrapped in .transform()/.pipe()/z.preprocess())`
      ).toBe('object');
    }
  });
});

describe('Schema Integrity — synthetic outer-wrapper detection', () => {
  it("flags an outer .transform() schema as 'pipe'", () => {
    const transformed = z.object({ foo: z.string() }).transform((v) => v);
    expect(defType(transformed)).toBe('pipe');
  });

  it("documents that an outer .refine() stays 'object' in zod 4", () => {
    // Still prohibited by convention (project_path/cwd_path rule), but it no
    // longer blanks the advertised schema, so the structural check passes it.
    const refined = z.object({ foo: z.string() }).refine(() => true);
    expect(defType(refined)).toBe('object');
  });

  it('a synthetic module registering an outer .transform() schema is caught by the object assertion', () => {
    const capturedSynthetic = new Map<string, z.ZodType>();
    const syntheticMockServer = {
      registerTool: (name: string, config: { inputSchema: z.ZodType }) => {
        capturedSynthetic.set(name, config.inputSchema);
      },
    } as unknown as McpServer;

    const syntheticModules: ToolModule[] = [
      {
        id: 'synthetic-transform-module',
        register: (s) => {
          (s as unknown as { registerTool: (...a: unknown[]) => unknown }).registerTool(
            'ledger_synthetic_transformed',
            { description: 'synthetic', inputSchema: z.object({ foo: z.string() }).transform((v) => v) },
            () => undefined
          );
        },
      },
    ];

    registerAllTools(syntheticMockServer, syntheticModules);

    const schema = capturedSynthetic.get('ledger_synthetic_transformed');
    expect(defType(schema!)).not.toBe('object');
  });
});

// ── Numeric-input helper field-type assertions ─────────────────────────────
//
// The helpers in schema/common.ts (confidenceInput, positiveIntInput,
// nonNegativeIntInput, numberInput) wrap their inner z.number() schema in a
// field-level z.preprocess() so string-encoded numeric arguments are
// tolerated. These assertions pin the emitted JSON Schema for every
// helper-wrapped field so a future switch to z.coerce or z.union — either of
// which would degrade or change the advertised signature — fails the build.

type JsonSchemaObject = { properties?: Record<string, any> };

function propertiesOf(toolName: string): Record<string, any> {
  const tool = advertisedTools.find((t) => t.name === toolName);
  expect(tool, `${toolName} not advertised`).toBeDefined();
  const jsonSchema = tool!.inputSchema as JsonSchemaObject;
  expect(jsonSchema.properties, `${toolName}: missing properties`).toBeDefined();
  return jsonSchema.properties!;
}

describe('Schema Integrity — numeric-input helper field types are unchanged', () => {
  it('ledger_add_insight.confidence emits {"type":"number","minimum":0,"maximum":1}', () => {
    const props = propertiesOf('ledger_add_insight');
    expect(props.confidence).toMatchObject({ type: 'number', minimum: 0, maximum: 1 });
  });

  it('ledger_update_insight.confidence emits {"type":"number","minimum":0,"maximum":1}', () => {
    const props = propertiesOf('ledger_update_insight');
    expect(props.confidence).toMatchObject({ type: 'number', minimum: 0, maximum: 1 });
  });

  it('ledger_search_insights.limit and ledger_list_insights.limit/offset stay "type":"integer" with existing bounds', () => {
    const searchProps = propertiesOf('ledger_search_insights');
    expect(searchProps.limit).toMatchObject({ type: 'integer', exclusiveMinimum: 0 });

    const listProps = propertiesOf('ledger_list_insights');
    expect(listProps.limit).toMatchObject({ type: 'integer', exclusiveMinimum: 0 });
    expect(listProps.offset).toMatchObject({ type: 'integer', minimum: 0 });
  });

  it('ledger_get_next_action.max_results stays "type":"integer" with existing bounds', () => {
    const props = propertiesOf('ledger_get_next_action');
    expect(props.max_results).toMatchObject({ type: 'integer', exclusiveMinimum: 0 });
  });

  it('ledger_get_repository_context.max_projects stays "type":"integer" with existing bounds', () => {
    const props = propertiesOf('ledger_get_repository_context');
    expect(props.max_projects).toMatchObject({ type: 'integer', exclusiveMinimum: 0 });
  });

  it('ledger_complete_pipeline.metrics counters stay "type":"number"', () => {
    const props = propertiesOf('ledger_complete_pipeline');
    const metricsProps = props.metrics?.properties;
    expect(metricsProps, 'ledger_complete_pipeline.metrics: missing properties').toBeDefined();
    expect(metricsProps.tests_passed).toMatchObject({ type: 'number' });
    expect(metricsProps.tests_failed).toMatchObject({ type: 'number' });
    expect(metricsProps.security_issues).toMatchObject({ type: 'number' });
  });
});
