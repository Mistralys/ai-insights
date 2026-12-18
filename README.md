# AI Insights

A toolkit for designing and curating AI agent personas, coordinating knowledgebase-backed coding workflows, and turning experience into practical training, presentations, and reusable insights.

> Built for Windows, Linux & MacOS.

---

## What's Inside

### Agent Personas

**Are you here to make your own personas?** [Start Here](https://mistralys.github.io/ai-insights/)

Each persona is a carefully crafted prompt file that turns a general-purpose AI into a specialist — a code reviewer, a security auditor, a release engineer. Load one in your IDE (VS Code / Claude Code) and the agent knows its job, its boundaries, and how to hand off to the next stage. The system prioritizes robust persona reliability over complex, constantly changing toolsets.

The following persona suites are available:

| Suite | Description | Docs |
|-------|-------------|------|
| **Ledger** | Full workflow (Planner → PM → Developer → QA → Security → Reviewer → Release → Docs → Synthesis) with persistent state via the MCP server | [personas/ledger/README.md](personas/ledger/README.md) |
| **Ledger Support** | Utility agents that extend the ledger workflow — PM sub-agents, ledger doctor, orchestrator runner, and more | [personas/ledger-support/README.md](personas/ledger-support/README.md) |
| **Standalone** | Drop-in agents with no dependencies — pick one and go | [personas/standalone/](personas/standalone/) |

### Skills

Reusable AI agent workflows that can be invoked directly from VS Code (via GitHub Copilot) or Claude Code. Skills delegate to a named persona at runtime — for example, the `insights-audit-persona` skill launches the Persona Curator in Audit mode to evaluate a persona against the Persona Design Guide.

Source files live in `skills/`. Each skill declares a publish scope in its `skills/meta/{slug}.yaml`:

- **`local`** (the default): published into this repository's `.github/skills/` (VS Code / GitHub Copilot) and `.claude/skills/` (Claude Code). This output is tracked, so a fresh clone has these skills immediately. It is generated: edit `skills/`, never the published copies.
- **`global`**: published to `~/.copilot/skills/` and `~/.claude/skills/` for use in any repository. `insights-pr-review` is the global skill; all other skills are local.

Build output goes to `dist/vscode-skills/` and `dist/claude-skills/` (gitignored). To build and deploy:

```bash
node scripts/build-skills.js           # compile to dist/
node scripts/build-skills.js --check   # verify only (no files written)
node scripts/publish-skills.js         # deploy by scope (--scope local|global|all): local -> .github/skills/ + .claude/skills/, global -> ~/.copilot/skills/ + ~/.claude/skills/
node scripts/publish-skills.js --check # verify the tracked local output is current (read-only)
```

→ [skills/README.md](skills/README.md) — adding skills, metadata fields, output layout, and runtime dependencies

### The Project Ledger

The reason agents can pick up where the last one left off. This [MCP server](https://modelcontextprotocol.io/) stores project state — work packages, progress, handoff notes — so every agent in the pipeline sees the full history. A built-in knowledge store captures insights across runs, giving your agents institutional memory that grows over time.

The ledger supports **multi-store mode**: point the server at multiple independent ledger directories simultaneously — useful for separating work and personal projects, or syncing data across machines via Git or a shared drive.

→ [mcp-server/README.md](mcp-server/README.md)  
→ [docs/references/multi-store-guide.md](docs/references/multi-store-guide.md) — multi-store setup, CLI reference, and migration walkthrough

### The Orchestrator

Run the entire pipeline from the command line — no IDE required. Built on **LangGraph** + **Deep Agents**, the orchestrator executes the same MCP-backed workflow headlessly. Useful for automation, CI integration, or when you want to kick off a pipeline and walk away.

→ [orchestrator/README.md](orchestrator/README.md)

---

## Requirements

- **Node.js** >= 26 (see `.nvmrc`)
- **Python 3.11+** (only for the orchestrator)
- **Node.js** >= 26 also covers the browser tool (Playwright CLI, installed locally by the setup wizard and exposed as `ai-insights-browser`)

---

## 🚀 Quick Start

Everything runs through a single interactive menu:

```bash
./menu.sh          # macOS / Linux
menu.cmd           # Windows
```

On **first launch**, the menu walks you through setup automatically — installing dependencies, building the MCP server, syncing personas to your IDE, and registering everything globally. Later, the `p` action (`sync-personas`) publishes personas and skills on demand via a checkbox selector. No manual steps required.

After that, the menu monitors your workspace for stale builds and configuration drift. Just open it — it keeps itself current.

Once you've linked the CLI globally (`npm link`, see the [Developer Guide](docs/references/development.md)), `ai-insights agent` launches any persona directly from any terminal — a type-to-filter picker over everything deployed to `~/.claude/agents/`, with a pinned entry for resuming a previous Claude Code session in the current directory. A pinned **Skip permission prompts** toggle (off by default, flipped with Enter) adds `--dangerously-skip-permissions` to every launch from the picker while it is on — useful when auto mode silently refuses ledger MCP calls. A warning stays on the instructions line while it is active, and the toggle cannot override managed settings that disable bypass mode.

→ [docs/references/menu-guide.md](docs/references/menu-guide.md) — full menu reference and direct commands

---

## 📚 Learn More

**Getting started:**

| Resource | Description |
|----------|-------------|
| [Project Overview](docs/references/project-overview.md) | Philosophy, workflow design, and architecture |
| [Ledger Workflow Guide](personas/ledger/README.md) | The ledger pipeline: setup, stages, best practices |
| [Visual Workflow Guide](docs/agents/references/ledger-workflow-visual-guide.md) | End-to-end diagrams: handoffs, sub-agents, knowledge flow |

**Going deeper:**

| Resource | Description |
|----------|-------------|
| [MCP Server](mcp-server/README.md) | Server architecture, tool reference, GUI, troubleshooting |
| [Orchestrator](orchestrator/README.md) | Headless runner: setup, configuration, CLI |
| [IDE and Runtime Settings](docs/references/ide-runtime-settings.md) | Claude Code and VS Code settings the ledger workflow depends on |
| [Multi-Store Guide](docs/references/multi-store-guide.md) | Multiple ledger directories: setup, CLI reference, migration |
| [AX Feedback Guide](docs/references/ax-feedback-guide.md) | Agent experience feedback: how agents report friction, curating and planning fixes |
| [Developer Guide](docs/references/development.md) | Workspace layout, CI, scripts, changelog workflow |
| [Reference Docs Hub](docs/agents/references/README.md) | Workflow diagrams, Deep Agents patterns, Claude Code dispatch |
| [Key Learnings](docs/history/key-learnings.md) | Lessons learned across the project |
| [Discussions](docs/discussions/) | Design notes and LLM conversation archive |
