import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createProject,
  exportGame,
  registerBackground,
  registerBgm,
  registerPortrait,
  registerVoice,
  startPreview,
  stopPreview,
  writeScene,
} from '../src/index.js';
import { engineRuntimeReady } from '../src/paths.js';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEMO_GAME = path.resolve(TEST_DIR, '..', '..', 'webgal', 'public', 'game');

function assertOk(result, label) {
  if (!result.ok) {
    throw new Error(`${label} failed: ${JSON.stringify(result.error)}`);
  }
  return result.data;
}

if (!engineRuntimeReady()) {
  console.error('Engine runtime missing. From vendor/webgal run: yarn install && yarn parser:build && yarn webgal:build');
  process.exit(1);
}

const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'galagal-prove-'));
const outputDir = path.join(workspaceRoot, 'exported-demo');

const created = assertOk(
  await createProject({ workspaceRoot, projectId: 'prove', name: 'Prove Path' }),
  'createProject',
);

assertOk(
  await registerBackground({
    workspaceRoot,
    projectId: 'prove',
    sourcePath: path.join(DEMO_GAME, 'background', 'bg.webp'),
    fileName: 'room.webp',
  }),
  'registerBackground',
);
assertOk(
  await registerPortrait({
    workspaceRoot,
    projectId: 'prove',
    sourcePath: path.join(DEMO_GAME, 'figure', 'stand.webp'),
    fileName: 'hero.webp',
  }),
  'registerPortrait',
);
assertOk(
  await registerVoice({
    workspaceRoot,
    projectId: 'prove',
    sourcePath: path.join(DEMO_GAME, 'vocal', 'v1.wav'),
    fileName: 'hello.wav',
  }),
  'registerVoice',
);
assertOk(
  await registerBgm({
    workspaceRoot,
    projectId: 'prove',
    sourcePath: path.join(DEMO_GAME, 'bgm', 's_Title.mp3'),
    fileName: 'theme.mp3',
  }),
  'registerBgm',
);

assertOk(
  await writeScene({
    workspaceRoot,
    projectId: 'prove',
    sceneName: 'start.txt',
    text: [
      'changeBg:room.webp;',
      'bgm:theme.mp3;',
      'changeFigure:hero.webp -left;',
      'Hero:The engine API wrote this scene. -hello.wav;',
      'end;',
      '',
    ].join('\n'),
  }),
  'writeScene',
);

const preview = assertOk(
  await startPreview({ workspaceRoot, projectId: 'prove' }),
  'startPreview',
);
const index = await fetch(preview.url);
const scene = await fetch(`${preview.url}game/scene/start.txt`);
const background = await fetch(`${preview.url}game/background/room.webp`);
if (index.status !== 200 || scene.status !== 200 || background.status !== 200) {
  throw new Error('Preview server did not serve the engine, scene, and background.');
}
const sceneText = await scene.text();
if (!sceneText.includes('The engine API wrote this scene.')) {
  throw new Error('Preview scene text did not match the written scene.');
}
assertOk(await stopPreview({ previewId: preview.previewId }), 'stopPreview');

const exported = assertOk(
  await exportGame({ workspaceRoot, projectId: 'prove', outputDir }),
  'exportGame',
);

for (const relative of [
  'index.html',
  'game/config.txt',
  'game/scene/start.txt',
  'game/background/room.webp',
  'game/figure/hero.webp',
  'game/vocal/hello.wav',
  'game/bgm/theme.mp3',
]) {
  if (!fs.existsSync(path.join(exported.outputDir, relative))) {
    throw new Error(`Export missing ${relative}`);
  }
}

console.log(
  JSON.stringify(
    {
      ok: true,
      project: created,
      previewUrl: preview.url,
      exportDir: exported.outputDir,
    },
    null,
    2,
  ),
);
