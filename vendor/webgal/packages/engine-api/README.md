# WebGAL engine API

This package is the GalAGal engine interface. AI agents, skills, MCP clients, and plugins call these functions directly. They do not click the Terre polish editor.

Playback still uses the existing WebGAL 4.7.0 engine. This package only creates and edits local game files, then serves or exports them with the built engine runtime.

License: MPL-2.0. See `LICENSE`.

## Build the playback runtime

A clean checkout does not contain `packages/webgal/src/Core/util/pixiPerformManager/initRegister.ts`. Upstream WebGAL 4.7.0 gitignores that file. After upstream commit `4e1b299`, the file is the static glob:

```ts
import.meta.glob('../../gameScripts/pixi/performs/*.{ts,js,tsx,jsx}', { eager: true });
```

`yarn webgal:build` writes that 4.7.0 file through `packages/webgal/scripts/ensure-init-register.mjs` before compiling. Do not add the generated file by hand.

From `vendor/webgal`:

```bash
yarn install
yarn parser:build
yarn webgal:build
```

`yarn build` runs the parser build and the engine build together. Preview and export need `packages/webgal/dist`. Set `GALAGAL_ENGINE_DIST` to use another built runtime.

Local projects default to `./local-games`, or `GALAGAL_WORKSPACE`.

## Call from Node

```js
import {
  createProject,
  writeScene,
  registerBackground,
  registerPortrait,
  registerVoice,
  registerBgm,
  startPreview,
  exportGame,
} from './src/index.js';

const workspaceRoot = '/tmp/galagal-games';
await createProject({ workspaceRoot, projectId: 'demo', name: 'Demo' });
await writeScene({
  workspaceRoot,
  projectId: 'demo',
  sceneName: 'start.txt',
  text: 'changeBg:room.webp;\nHero:Hello.;\nend;\n',
});
```

Every call returns `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }`.

### Methods

| Method | Required inputs | Success `data` |
|---|---|---|
| `createProject` | `projectId` | project summary |
| `openProject` | `projectId` | project summary and scene list |
| `listProjects` | none | `{ workspaceRoot, projects }` |
| `listScenes` | `projectId` | `{ scenes }` |
| `readScene` | `projectId` | `{ text, commands }` |
| `writeScene` | `projectId` and `text` or `commands` | written scene |
| `readCommands` | `projectId` | `{ commands }` |
| `writeCommands` | `projectId`, `commands` | written commands |
| `registerBackground` | `projectId`, `sourcePath` | registered file |
| `registerPortrait` | `projectId`, `sourcePath` | registered file |
| `registerVoice` | `projectId`, `sourcePath` | registered file |
| `registerBgm` | `projectId`, `sourcePath` | registered file |
| `listAssets` | `projectId` | asset file names |
| `startPreview` | `projectId` | `{ previewId, url, port }` |
| `stopPreview` | `previewId` | `{ stopped: true }` |
| `exportGame` | `projectId`, `outputDir` | exported directory |
| `readProjectFile` | `projectId`, `relativePath` | `{ text }` |
| `writeProjectFile` | `projectId`, `relativePath`, `text` | written file |
| `writeProjectBinary` | `projectId`, `relativePath`, `sourcePath` | written file |
| `deleteProjectPath` | `projectId`, `relativePath` | `{ deleted: true }` |
| `renameProjectPath` | `projectId`, `relativePath`, `newName` | renamed path |
| `createProjectFolder` | `projectId`, `relativePath` | created folder |
| `copyIntoProject` | `projectId`, `sourcePath`, `relativePath` | copied path |
| `readConfig` / `writeConfig` | `projectId` | config text |
| `readFlowchart` / `writeFlowchart` | `projectId` | flowchart text |
| `readAnimation` / `writeAnimation` / `createAnimation` | `projectId`, `animationName` | animation file |
| `updateAnimationTable` | `projectId` | animation list |
| `readCharacter` / `writeCharacter` / `createCharacter` | `projectId`, `characterName` | character file |
| `applyTemplate` | `projectId`, `templatePath` | applied template directory |
| `renameProject` | `projectId`, `newProjectId` | renamed project |
| `deleteProject` | `projectId` | `{ deleted: true }` |

Optional `workspaceRoot` overrides the default workspace. `sceneName` defaults to `start.txt`. `createProject` also accepts `templateGamePath` to seed a project from an existing WebGAL `game/` directory. Project, scene, and asset names may use the same directory names as the Terre polish console, including spaces and Unicode, as long as they stay inside the workspace.

### Error codes

`INVALID_ARGUMENT`, `PROJECT_NOT_FOUND`, `PROJECT_EXISTS`, `SCENE_NOT_FOUND`, `FILE_NOT_FOUND`, `ASSET_NOT_FOUND`, `ASSET_TYPE_INVALID`, `PATH_ESCAPE`, `ENGINE_RUNTIME_MISSING`, `PREVIEW_FAILED`, `PREVIEW_NOT_FOUND`, `EXPORT_FAILED`, `IO_ERROR`, `UNKNOWN_METHOD`.

## CLI

```bash
node ./bin/cli.js createProject --projectId demo --name Demo --workspaceRoot /tmp/galagal-games
node ./bin/cli.js writeScene --json '{"workspaceRoot":"/tmp/galagal-games","projectId":"demo","sceneName":"start.txt","text":"Hero:Hello.;\nend;\n"}'
```

## MCP

```bash
node ./bin/mcp.js
```

The MCP server uses the same functions. Tools match the method names above. Stdio accepts Content-Length frames and newline-delimited JSON. DSH and the official MCP SDK use newline-delimited JSON.

## Plugin

```js
import { createEnginePlugin } from './src/plugin.js';
const plugin = createEnginePlugin();
await plugin.call('listProjects', { workspaceRoot: '/tmp/galagal-games' });
```

## Prove the path

From the GalAGal2 repository root:

```bash
scripts/prove-engine-api.sh
```

That script installs dependencies if needed, builds the parser and engine runtime, then creates a project, writes one scene, registers assets, starts preview, and exports a game directory without opening the polish editor.
