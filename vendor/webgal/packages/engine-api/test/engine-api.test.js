import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  createProject,
  exportGame,
  listProjects,
  openProject,
  readCommands,
  readScene,
  registerBackground,
  registerBgm,
  registerPortrait,
  registerVoice,
  startPreview,
  stopPreview,
  writeCommands,
  writeConfig,
  writeFlowchart,
  writeAnimation,
  createAnimation,
  writeCharacter,
  createCharacter,
  readConfig,
  readFlowchart,
  readAnimation,
  readCharacter,
  writeScene,
} from '../src/index.js';
import { createEnginePlugin } from '../src/plugin.js';
import { engineRuntimeReady } from '../src/paths.js';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEMO_GAME = path.resolve(TEST_DIR, '..', '..', 'webgal', 'public', 'game');

function tempWorkspace() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'galagal-engine-'));
}

async function fetchText(url) {
  const response = await fetch(url);
  const text = await response.text();
  return { status: response.status, text };
}

test('create, open, list, write scene, and register assets', async () => {
  const workspaceRoot = tempWorkspace();
  const created = await createProject({
    workspaceRoot,
    projectId: 'demo',
    name: 'Demo Game',
  });
  assert.equal(created.ok, true);
  assert.equal(created.data.projectId, 'demo');
  assert.equal(created.data.name, 'Demo Game');

  const listed = await listProjects({ workspaceRoot });
  assert.equal(listed.ok, true);
  assert.equal(listed.data.projects.length, 1);

  const opened = await openProject({ workspaceRoot, projectId: 'demo' });
  assert.equal(opened.ok, true);
  assert.deepEqual(opened.data.scenes, ['start.txt']);

  const written = await writeScene({
    workspaceRoot,
    projectId: 'demo',
    sceneName: 'start',
    text: 'changeBg:room.webp;\nHero:Hello there. -hello.wav;\nend;\n',
  });
  assert.equal(written.ok, true);
  assert.equal(written.data.sceneName, 'start.txt');

  const commands = await readCommands({
    workspaceRoot,
    projectId: 'demo',
    sceneName: 'start.txt',
  });
  assert.equal(commands.ok, true);
  assert.equal(commands.data.commands[0].command, 'changeBg');
  assert.equal(commands.data.commands[1].command, 'say');
  assert.equal(commands.data.commands[1].speaker, 'Hero');

  const rewritten = await writeCommands({
    workspaceRoot,
    projectId: 'demo',
    sceneName: 'start.txt',
    commands: [
      { command: 'changeBg', content: 'room.webp', args: [] },
      { command: 'changeFigure', content: 'hero.webp', args: [{ key: 'left', value: true }] },
      { command: 'bgm', content: 'theme.mp3', args: [] },
      { command: 'say', speaker: 'Hero', content: 'Ready.', args: [{ key: 'vocal', value: 'hello.wav' }] },
      { command: 'end', content: '', args: [] },
    ],
  });
  assert.equal(rewritten.ok, true);

  const scene = await readScene({ workspaceRoot, projectId: 'demo' });
  assert.match(scene.data.text, /changeFigure:hero.webp -left;/);
  assert.match(scene.data.text, /Hero:Ready. -hello.wav;/);

  const bg = await registerBackground({
    workspaceRoot,
    projectId: 'demo',
    sourcePath: path.join(DEMO_GAME, 'background', 'bg.webp'),
    fileName: 'room.webp',
  });
  const portrait = await registerPortrait({
    workspaceRoot,
    projectId: 'demo',
    sourcePath: path.join(DEMO_GAME, 'figure', 'stand.webp'),
    fileName: 'hero.webp',
  });
  const voice = await registerVoice({
    workspaceRoot,
    projectId: 'demo',
    sourcePath: path.join(DEMO_GAME, 'vocal', 'v1.wav'),
    fileName: 'hello.wav',
  });
  const bgm = await registerBgm({
    workspaceRoot,
    projectId: 'demo',
    sourcePath: path.join(DEMO_GAME, 'bgm', 's_Title.mp3'),
    fileName: 'theme.mp3',
  });
  assert.equal(bg.ok && portrait.ok && voice.ok && bgm.ok, true);
});

test('console-style project, nested scene, and unicode asset names', async () => {
  const workspaceRoot = tempWorkspace();
  const created = await createProject({
    workspaceRoot,
    projectId: 'My.Game 物語',
    name: 'A story.',
  });
  assert.equal(created.ok, true);
  const written = await writeScene({
    workspaceRoot,
    projectId: 'My.Game 物語',
    sceneName: 'chapter1/ep1.txt',
    text: 'Hero:Nested scene.;\nend;\n',
  });
  assert.equal(written.ok, true);
  const opened = await openProject({
    workspaceRoot,
    projectId: 'My.Game 物語',
  });
  assert.equal(opened.ok, true);
  assert.equal(opened.data.scenes.includes('chapter1/ep1.txt'), true);
  const scene = await readScene({
    workspaceRoot,
    projectId: 'My.Game 物語',
    sceneName: 'chapter1/ep1',
  });
  assert.match(scene.data.text, /Nested scene/);
});

test('config, flowchart, animation, and character writes', async () => {
  const workspaceRoot = tempWorkspace();
  const created = await createProject({
    workspaceRoot,
    projectId: 'editor-files',
    name: 'Editor Files',
  });
  assert.equal(created.ok, true);

  const config = await writeConfig({
    workspaceRoot,
    projectId: 'editor-files',
    text: 'Game_name:API Config;\n',
  });
  assert.equal(config.ok, true);
  const readBackConfig = await readConfig({
    workspaceRoot,
    projectId: 'editor-files',
  });
  assert.match(readBackConfig.data.text, /API Config/);

  const flowchart = await writeFlowchart({
    workspaceRoot,
    projectId: 'editor-files',
    text: `${JSON.stringify({ flowcharts: [{ id: 'main', name: 'API Flow' }] }, null, 2)}\n`,
  });
  assert.equal(flowchart.ok, true);
  const readBackFlowchart = await readFlowchart({
    workspaceRoot,
    projectId: 'editor-files',
  });
  assert.match(readBackFlowchart.data.text, /API Flow/);

  const createdAnimation = await createAnimation({
    workspaceRoot,
    projectId: 'editor-files',
    animationName: 'pulse',
  });
  assert.equal(createdAnimation.ok, true);
  const writtenAnimation = await writeAnimation({
    workspaceRoot,
    projectId: 'editor-files',
    animationName: 'pulse',
    text: `${JSON.stringify({ version: 2, keyframes: [], name: 'API Pulse' }, null, 2)}\n`,
  });
  assert.equal(writtenAnimation.ok, true);
  const readBackAnimation = await readAnimation({
    workspaceRoot,
    projectId: 'editor-files',
    animationName: 'pulse',
  });
  assert.match(readBackAnimation.data.text, /API Pulse/);

  const createdCharacter = await createCharacter({
    workspaceRoot,
    projectId: 'editor-files',
    characterName: 'hero',
  });
  assert.equal(createdCharacter.ok, true);
  const writtenCharacter = await writeCharacter({
    workspaceRoot,
    projectId: 'editor-files',
    characterName: 'hero',
    text: `${JSON.stringify({ version: 1, name: 'API Hero' }, null, 2)}\n`,
  });
  assert.equal(writtenCharacter.ok, true);
  const readBackCharacter = await readCharacter({
    workspaceRoot,
    projectId: 'editor-files',
    characterName: 'hero',
  });
  assert.match(readBackCharacter.data.text, /API Hero/);
});

test('stable errors for missing project and duplicate create', async () => {
  const workspaceRoot = tempWorkspace();
  const missing = await openProject({ workspaceRoot, projectId: 'missing' });
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, 'PROJECT_NOT_FOUND');

  const invalid = await createProject({ workspaceRoot, projectId: '../escape' });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.error.code, 'INVALID_ARGUMENT');

  const first = await createProject({ workspaceRoot, projectId: 'dup' });
  const second = await createProject({ workspaceRoot, projectId: 'dup' });
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.equal(second.error.code, 'PROJECT_EXISTS');
});

test('plugin entry uses the same functions', async () => {
  const workspaceRoot = tempWorkspace();
  const plugin = createEnginePlugin();
  const created = await plugin.call('createProject', {
    workspaceRoot,
    projectId: 'plugin-demo',
    name: 'Plugin Demo',
  });
  assert.equal(created.ok, true);
  const listed = await plugin.call('listProjects', { workspaceRoot });
  assert.equal(listed.data.projects[0].projectId, 'plugin-demo');
});

test('preview and export a playable directory when the engine runtime is built', async (t) => {
  if (!engineRuntimeReady()) {
    t.skip('packages/webgal/dist is missing; run yarn webgal:build first');
    return;
  }
  const workspaceRoot = tempWorkspace();
  await createProject({ workspaceRoot, projectId: 'play', name: 'Play' });
  await writeScene({
    workspaceRoot,
    projectId: 'play',
    text: 'changeBg:room.webp;\nHero:Preview line.;\nend;\n',
  });
  await registerBackground({
    workspaceRoot,
    projectId: 'play',
    sourcePath: path.join(DEMO_GAME, 'background', 'bg.webp'),
    fileName: 'room.webp',
  });

  const preview = await startPreview({ workspaceRoot, projectId: 'play' });
  assert.equal(preview.ok, true);
  const index = await fetchText(preview.data.url);
  const scene = await fetchText(`${preview.data.url}game/scene/start.txt`);
  const asset = await fetch(`${preview.data.url}game/background/room.webp`);
  assert.equal(index.status, 200);
  assert.match(index.text, /WebGAL|root/);
  assert.equal(scene.status, 200);
  assert.match(scene.text, /Preview line/);
  assert.equal(asset.status, 200);
  const stopped = await stopPreview({ previewId: preview.data.previewId });
  assert.equal(stopped.ok, true);

  const outputDir = path.join(workspaceRoot, 'exported-play');
  const exported = await exportGame({
    workspaceRoot,
    projectId: 'play',
    outputDir,
  });
  assert.equal(exported.ok, true);
  assert.equal(fs.existsSync(path.join(outputDir, 'index.html')), true);
  assert.equal(
    fs.readFileSync(path.join(outputDir, 'game', 'scene', 'start.txt'), 'utf8').includes('Preview line'),
    true,
  );
  assert.equal(fs.existsSync(path.join(outputDir, 'game', 'background', 'room.webp')), true);
});

test('MCP server lists tools and creates a project', async () => {
  const workspaceRoot = tempWorkspace();
  const child = spawn(process.execPath, [path.resolve(TEST_DIR, '..', 'bin', 'mcp.js')], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const pending = new Map();
  let buffer = Buffer.alloc(0);
  child.stdout.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd < 0) return;
      const header = buffer.slice(0, headerEnd).toString('utf8');
      const match = header.match(/Content-Length:\s*(\d+)/i);
      if (!match) return;
      const length = Number(match[1]);
      const start = headerEnd + 4;
      if (buffer.length < start + length) return;
      const message = JSON.parse(buffer.slice(start, start + length).toString('utf8'));
      buffer = buffer.slice(start + length);
      const waiter = pending.get(message.id);
      if (waiter) {
        pending.delete(message.id);
        waiter(message);
      }
    }
  });

  function rpc(id, method, params) {
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    child.stdin.write(`Content-Length: ${Buffer.byteLength(payload)}\r\n\r\n${payload}`);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP timeout for ${method}`)), 5000);
      pending.set(id, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
    });
  }

  try {
    const initialized = await rpc(1, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0.0' },
    });
    assert.equal(initialized.result.serverInfo.name, 'galagal-webgal-engine');

    const tools = await rpc(2, 'tools/list', {});
    const names = tools.result.tools.map((tool) => tool.name);
    assert.equal(names.includes('createProject'), true);
    assert.equal(names.includes('exportGame'), true);

    const created = await rpc(3, 'tools/call', {
      name: 'createProject',
      arguments: { workspaceRoot, projectId: 'mcp-demo', name: 'MCP Demo' },
    });
    const body = JSON.parse(created.result.content[0].text);
    assert.equal(body.ok, true);
    assert.equal(body.data.projectId, 'mcp-demo');
  } finally {
    child.kill();
  }
});

test('MCP server accepts newline-delimited JSON used by DSH', async () => {
  const workspaceRoot = tempWorkspace();
  const child = spawn(process.execPath, [path.resolve(TEST_DIR, '..', 'bin', 'mcp.js')], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const pending = new Map();
  let buffer = '';
  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    while (true) {
      const newline = buffer.indexOf('\n');
      if (newline < 0) return;
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      const message = JSON.parse(line);
      const waiter = pending.get(message.id);
      if (waiter) {
        pending.delete(message.id);
        waiter(message);
      }
    }
  });

  function rpc(id, method, params) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP timeout for ${method}`)), 5000);
      pending.set(id, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
    });
  }

  try {
    const initialized = await rpc(1, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'dsh-test', version: '1.0.0' },
    });
    assert.equal(initialized.result.serverInfo.name, 'galagal-webgal-engine');
    const created = await rpc(2, 'tools/call', {
      name: 'createProject',
      arguments: { workspaceRoot, projectId: 'mcp-ndjson', name: 'NDJSON Demo' },
    });
    const body = JSON.parse(created.result.content[0].text);
    assert.equal(body.ok, true);
    assert.equal(body.data.projectId, 'mcp-ndjson');
  } finally {
    child.kill();
  }
});
