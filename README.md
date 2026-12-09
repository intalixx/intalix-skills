# @intalix/intalix-skills

Agent skills by Intalix for Claude Code, Codex, OpenCode, Antigravity and other harnesses that read `SKILL.md`, installed with one command.

## Quick start

1. Run this in any terminal (Node.js 18 or newer required, nothing to install first):

   ```
   npx @intalix/intalix-skills
   ```

2. Restart your coding agent, or open a new session.
3. Use a skill by name, for example `/module-breaker` in Claude Code, or just ask for what it does:
   "break the auth and billing modules".

The command finds the coding agents installed on your machine and copies every skill into each one's
skills folder. Re-run it at any time to update; it only overwrites these skills and leaves your others alone.

## Supported harnesses

The skills use the open `SKILL.md` format (a folder with a `SKILL.md` file).

| Harness | `--target` | Installed to (user) | Installed to (`--project`) |
| --- | --- | --- | --- |
| Claude Code | `claude` | `~/.claude/skills/` | `.claude/skills/` |
| Codex | `codex` | `~/.codex/skills/` | `.codex/skills/` |
| OpenCode | `opencode` | `~/.config/opencode/skill/` | `.opencode/skill/` |
| Antigravity | `antigravity` | `~/.gemini/antigravity/skills/` | `.agent/skills/` |
| Anything else | | `--dir <path>` | |

A harness is detected by its config folder (for example `~/.codex`). Folder locations differ between
harness versions; if yours uses another path, pass it with `--dir`, or open an issue.

| Command | Effect |
| --- | --- |
| `npx @intalix/intalix-skills` | install all skills into every harness found |
| `npx @intalix/intalix-skills module-breaker` | install one skill |
| `npx @intalix/intalix-skills --target codex,claude` | choose harnesses (`all` for every one) |
| `npx @intalix/intalix-skills --dir ~/my/skills` | install into a custom folder |
| `npx @intalix/intalix-skills --project` | install into the current project instead of your user account |
| `npx @intalix/intalix-skills list` | list available skills |
| `npx @intalix/intalix-skills --dry-run` | preview, change nothing |

To check it worked, look for `module-breaker/SKILL.md` inside the harness's skills folder.

### Uninstall

Delete the skill's folder from the harness's skills folder, for example `~/.claude/skills/module-breaker`.

### Troubleshooting

- **"No supported harness found":** none of the config folders exist yet. Run your agent once, or use
  `--target <name>` or `--dir <path>`.
- **Skill not showing up:** restart the agent. Skills load at startup.
- **Old version after an update:** `npx` may be using a cached copy. Run `npx @intalix/intalix-skills@latest`.
- **`npx` asks to install the package:** answer `y`. That is normal the first time.

## Skills

| Skill | What it does |
| --- | --- |
| `module-breaker` | One Haiku subagent per module writes and runs security, API-error, integration and race-condition tests; the supervisor re-runs them and reports only verified defects. |

## Repository layout

```
skills/
  src/cli.ts              installer source (TypeScript)
  dist/                   compiled output (generated, not committed)
  module-breaker/
    SKILL.md              one folder per skill
  package.json
  tsconfig.json
  LICENSE
```

## Adding a skill

1. Create a top-level folder named after the skill: `my-skill/`.
2. Add `my-skill/SKILL.md` with `name` (same as the folder) and `description` frontmatter.
3. Optional supporting files go in `my-skill/references/`, `my-skill/scripts/`, `my-skill/assets/`.
4. Add a row to the skills table above and bump `version` in `package.json`.

No registry to edit: the installer picks up any top-level folder containing a `SKILL.md`.

## Development

```
npm install
npm run build
node dist/cli.js list
```

## Publishing

```
npm login
npm publish   # publishConfig already sets access: public
```

## License

[MIT](LICENSE) © Intalix — intalix2025@gmail.com

## Source

GitHub: [github.com/intalixx/intalix-skills](https://github.com/intalixx/intalix-skills)
