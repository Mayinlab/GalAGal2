# GalAGal studio

Local settings window and one DSH dialog. There is no user system, login, or billing.

## Requirements

- Node.js `^24.22.3` or `>=26.13.1` (required by the pinned DSH runtime)
- npm

## Pinned DSH

- Package: `@deepseek-ai/dsh@0.3.0-rc.5`
- Upstream tag: `dsh-v0.3.0-rc.5`
- Commit: `42235f1263a2e7bd2e07617d27f498dcbb77a261`

## Run

```bash
cd apps/studio
npm install
npm start
```

Open `http://127.0.0.1:4173/`.

Keys and models are stored in `$GALAGAL_HOME/settings.json` (default `~/.galagal/settings.json`). Game projects go to `$GALAGAL_WORKSPACE` (default `$GALAGAL_HOME/games`). Neither path belongs in git.

The dialog refuses to generate until a chat API key is saved. Image, voice, and BGM keys are stored for later asset plugins and are not used in this step.

DSH loads:

- `dsh/plugin/galagal-engine.mjs`, which registers engine API tools
- the engine MCP server at `vendor/webgal/packages/engine-api/bin/mcp.js`
- `skills/galagal-engine/SKILL.md`
