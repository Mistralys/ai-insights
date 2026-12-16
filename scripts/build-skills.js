#!/usr/bin/env node

/**
 * build-skills.js — build skill output files using a custom TargetRegistry.
 * Uses @mistralys/persona-builder programmatic API with vscode-skill and claude-skill targets.
 *
 * Before building, the skill catalog (skills/meta/*.yaml) is validated through
 * runBuildChecks(): an invalid catalog (error) exits 1 without touching dist/.
 * Agent-reference warnings do not fail the build unless --strict is set; notes
 * (e.g. the skipped agent check) are informational and never fail it.
 *
 * Both frontmatter templates emit a "generated" marker directly after the
 * frontmatter. It is the ownership proof publish-skills.js relies on when it
 * cleans up orphaned published skills.
 *
 * Usage: node scripts/build-skills.js [--check] [--dry-run] [--strict]
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { runBuildChecks } from './lib/build-checks.js';
import { loadSkillCatalog, catalogCheckDescriptors } from './lib/skill-catalog.js';

const _require = createRequire(import.meta.url);

const ROOT   = path.join(import.meta.dirname, '..');
const LIB    = path.join(ROOT, 'personas', 'node_modules', '@mistralys', 'persona-builder', 'dist', 'index.cjs');
const SKILLS = path.join(ROOT, 'skills');
const DIST   = path.join(ROOT, 'dist');

const { build, TargetRegistry } = _require(LIB);

// --dry-run is accepted as a convenience alias for --check (same behaviour)
const CHECK  = process.argv.includes('--check') || process.argv.includes('--dry-run');
const STRICT = process.argv.includes('--strict');

// Marker placed directly after the frontmatter of every built skill.
const GENERATED_MARKER = '<!-- Generated from skills/src/{{name}}.md by scripts/build-skills.js. Edit the source, then run: node scripts/cli.js publish-skills -->';

// Frontmatter templates for skill targets.
// VS Code skills: name, description, and optional argument-hint only.
// context/agent are not emitted for VS Code (VS Code doesn't use context: fork).
const VSCODE_SKILL_FRONTMATTER = `---
name: {{name}}
description: "{{description}}"
{{#if argument_hint}}argument-hint: "{{argument_hint}}"
{{/if}}---
${GENERATED_MARKER}`;

// Claude Code skills: name, description, plus optional argument-hint, context and agent.
const CLAUDE_SKILL_FRONTMATTER = `---
name: {{name}}
description: "{{description}}"
{{#if argument_hint}}argument-hint: "{{argument_hint}}"
{{/if}}{{#if context}}context: {{context}}
{{/if}}{{#if agent}}agent: {{agent}}
{{/if}}---
${GENERATED_MARKER}`;

// Custom registry — do not register on defaultRegistry (reserved for persona targets).
const skillRegistry = new TargetRegistry();

skillRegistry.register({
    name:               'vscode-skill',
    outputDirKey:       'vscode-skill',
    defaultFrontmatter: VSCODE_SKILL_FRONTMATTER,
    contextFlags:       { target_vscode_skill: true },
});

skillRegistry.register({
    name:               'claude-skill',
    outputDirKey:       'claude-skill',
    defaultFrontmatter: CLAUDE_SKILL_FRONTMATTER,
    contextFlags:       { target_claude_skill: true },
});

// Catalog validation: runs before anything is built or cleared.
const catalog = loadSkillCatalog();
for (const note of catalog.notes) {
    console.log(`[build-skills] ${note}`);
}
const checkResult = await runBuildChecks(catalogCheckDescriptors(catalog));
if (checkResult.errorCount > 0 || (STRICT && checkResult.warningCount > 0)) {
    console.error('[build-skills] Skill catalog checks failed; nothing was built.');
    process.exit(1);
}

// Output directories
const OUT_VSCODE  = path.join(DIST, 'vscode-skills');
const OUT_CLAUDE  = path.join(DIST, 'claude-skills');

// Pre-build: clear output directories so stale/renamed files don't linger.
// Uses recursive removal to catch any subdirectory output, not just top-level .md files.
// Skipped in --check / --dry-run mode (read-only).
if (!CHECK) {
    for (const dir of [OUT_VSCODE, OUT_CLAUDE]) {
        if (fs.existsSync(dir)) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
        fs.mkdirSync(dir, { recursive: true });
    }
}

// Suite config: srcDir points at the skills/ source tree.
// contentSubdir: 'src' matches the actual layout (skills/src/).
const suiteConfig = {
    srcDir:        SKILLS,
    contentSubdir: 'src',
    outputDirs: {
        'vscode-skill': OUT_VSCODE,
        'claude-skill':  OUT_CLAUDE,
    },
};

// Build
try {
    const summary = await build({
        suites:         { skills: suiteConfig },
        targets:        ['vscode-skill', 'claude-skill'],
        targetRegistry: skillRegistry,
        check:          CHECK,
        strict:         STRICT,
    });

    const mode = CHECK ? ' (check mode — no files written)' : '';
    console.log(`[build-skills] ${summary.totalBuilt} built, ${summary.totalWritten} written${mode}`);

    if (!summary.success) {
        process.exit(1);
    }
} catch (err) {
    console.error('[build-skills] Build failed:', err.message);
    process.exit(1);
}
