#!/usr/bin/env node
// Installs the skills in this package into the skills directory of AI coding
// harnesses (Claude Code, Codex, OpenCode, Antigravity, or any custom path).
// A skill is any top-level folder here that contains a SKILL.md.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Compiled to dist/cli.js, so the package root is one level up.
const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['bin', 'dist', 'src', 'node_modules']);
const HOME = os.homedir();

interface Harness {
  label: string;
  /** Where skills go for the current user. */
  user: string;
  /** Where skills go inside a project (relative to the current directory). */
  project: string;
  /** Config directory whose existence means the harness is installed (user scope). */
  userMarker: string;
  /** Project directory whose existence means the project uses the harness. */
  projectMarker: string;
}

// To support another harness, add an entry here.
const HARNESSES: Record<string, Harness> = {
  claude: {
    label: 'Claude Code',
    user: path.join(HOME, '.claude', 'skills'),
    project: path.join('.claude', 'skills'),
    userMarker: path.join(HOME, '.claude'),
    projectMarker: '.claude',
  },
  codex: {
    label: 'Codex',
    user: path.join(HOME, '.codex', 'skills'),
    project: path.join('.codex', 'skills'),
    userMarker: path.join(HOME, '.codex'),
    projectMarker: '.codex',
  },
  opencode: {
    label: 'OpenCode',
    user: path.join(HOME, '.config', 'opencode', 'skill'),
    project: path.join('.opencode', 'skill'),
    userMarker: path.join(HOME, '.config', 'opencode'),
    projectMarker: '.opencode',
  },
  antigravity: {
    label: 'Antigravity',
    user: path.join(HOME, '.gemini', 'antigravity', 'skills'),
    project: path.join('.agent', 'skills'),
    userMarker: path.join(HOME, '.gemini', 'antigravity'),
    projectMarker: '.agent',
  },
};

function discover(): string[] {
  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !SKIP.has(e.name))
    .filter((e) => fs.existsSync(path.join(ROOT, e.name, 'SKILL.md')))
    .map((e) => e.name)
    .sort();
}

function describe(name: string): string {
  const text = fs.readFileSync(path.join(ROOT, name, 'SKILL.md'), 'utf8');
  const m = text.match(/^description:\s*(.+)$/m);
  return m ? m[1].trim() : '';
}

function usage(code: number): never {
  const names = Object.keys(HARNESSES).join(', ');
  console.log(`intalix-skills - install Intalix agent skills (SKILL.md format)

Usage:
  npx @intalix/intalix-skills                      install all skills into every harness found on this machine
  npx @intalix/intalix-skills <name> [<name>]      install only the named skills
  npx @intalix/intalix-skills list                 list available skills
  npx @intalix/intalix-skills --target <t>         choose harnesses: ${names}, or all (comma separated)
  npx @intalix/intalix-skills --dir <path>         install into a custom skills directory
  npx @intalix/intalix-skills --project            install into the current project instead of your user account
  npx @intalix/intalix-skills --dry-run            show what would happen, change nothing
  npx @intalix/intalix-skills --help               show this help

Re-running updates installed skills to the latest version.
Restart your harness (or start a new session) after installing.`);
  process.exit(code);
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Reads "--flag value" and "--flag=value"; returns the remaining args. */
function takeOption(args: string[], flag: string): { value?: string; rest: string[] } {
  const rest: string[] = [];
  let value: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === flag) {
      value = args[++i];
      if (value === undefined) fail(`${flag} needs a value`);
    } else if (a.startsWith(`${flag}=`)) {
      value = a.slice(flag.length + 1);
    } else {
      rest.push(a);
    }
  }
  return { value, rest };
}

interface Destination {
  label: string;
  dir: string;
}

function resolveDestinations(target: string | undefined, dir: string | undefined, project: boolean): Destination[] {
  if (dir) return [{ label: 'custom', dir: path.resolve(dir) }];

  const where = (h: Harness): string => (project ? path.resolve(h.project) : h.user);
  let keys: string[];

  if (target && target !== 'all') {
    keys = target.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const bad = keys.filter((k) => !(k in HARNESSES));
    if (bad.length) fail(`Unknown target: ${bad.join(', ')}\nValid: ${Object.keys(HARNESSES).join(', ')}, all`);
  } else if (target === 'all') {
    keys = Object.keys(HARNESSES);
  } else {
    keys = Object.keys(HARNESSES).filter((k) => {
      const h = HARNESSES[k];
      return fs.existsSync(project ? path.resolve(h.projectMarker) : h.userMarker);
    });
    if (!keys.length) {
      fail(
        `No supported harness found${project ? ' in this project' : ' on this machine'}.\n` +
          `Pick one with --target (${Object.keys(HARNESSES).join(', ')}, all) or a path with --dir <path>.`,
      );
    }
  }
  return keys.map((k) => ({ label: HARNESSES[k].label, dir: where(HARNESSES[k]) }));
}

function main(): void {
  let args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) usage(0);

  const t = takeOption(args, '--target');
  const d = takeOption(t.rest, '--dir');
  args = d.rest;
  const flags = new Set(args.filter((a) => a.startsWith('-')));
  const names = args.filter((a) => !a.startsWith('-'));

  const known = new Set(['--project', '--dry-run']);
  const stray = [...flags].filter((f) => !known.has(f));
  if (stray.length) fail(`Unknown option: ${stray.join(', ')}\nRun with --help for usage.`);

  const available = discover();

  if (names[0] === 'list') {
    for (const n of available) console.log(`${n}\n  ${describe(n)}`);
    return;
  }

  const unknown = names.filter((n) => !available.includes(n));
  if (unknown.length) fail(`Unknown skill: ${unknown.join(', ')}\nAvailable: ${available.join(', ')}`);
  const selected = names.length ? names : available;

  const dry = flags.has('--dry-run');
  const destinations = resolveDestinations(t.value, d.value, flags.has('--project'));

  for (const dest of destinations) {
    console.log(`${dry ? '[dry run] ' : ''}${dest.label}: ${dest.dir}`);
    for (const name of selected) {
      const target = path.join(dest.dir, name);
      const existed = fs.existsSync(target);
      if (!dry) {
        fs.mkdirSync(dest.dir, { recursive: true });
        fs.rmSync(target, { recursive: true, force: true });
        fs.cpSync(path.join(ROOT, name), target, { recursive: true });
      }
      console.log(`  ${existed ? 'updated  ' : 'installed'} ${name}`);
    }
  }
  if (!dry) console.log('\nDone. Restart your harness to load the skills.');
}

main();
