import fs from 'node:fs';
import path from 'node:path';
import { EngineError, ERROR_CODES, wrap } from './errors.js';
import {
  assertInside,
  gameDir,
  normalizeSceneName,
  pathExists,
  resolveWorkspaceRoot,
} from './paths.js';
import { requireProject, touchProject } from './projects.js';
import { parseSceneText, serializeCommands } from './sceneCodec.js';

function scenePath(workspaceRoot, projectId, sceneName) {
  const game = gameDir(workspaceRoot, projectId);
  const filePath = path.join(game, 'scene', sceneName);
  return assertInside(path.join(game, 'scene'), filePath);
}

function loadScene(input) {
  const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
  const projectId = input.projectId;
  requireProject(workspaceRoot, projectId);
  const sceneName = normalizeSceneName(input.sceneName ?? 'start.txt');
  const filePath = scenePath(workspaceRoot, projectId, sceneName);
  if (!pathExists(filePath)) {
    throw new EngineError(
      ERROR_CODES.SCENE_NOT_FOUND,
      `Scene '${sceneName}' was not found in project '${projectId}'.`,
      { projectId, sceneName },
    );
  }
  const text = fs.readFileSync(filePath, 'utf8');
  return { workspaceRoot, projectId, sceneName, filePath, text };
}

export async function listScenes(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    requireProject(workspaceRoot, input.projectId);
    const sceneDir = path.join(gameDir(workspaceRoot, input.projectId), 'scene');
    const scenes = [];
    const walk = (dir, prefix = '') => {
      if (!pathExists(dir)) {
        return;
      }
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(path.join(dir, entry.name), relative);
        } else if (entry.isFile() && entry.name.endsWith('.txt')) {
          scenes.push(relative);
        }
      }
    };
    walk(sceneDir);
    scenes.sort();
    return { projectId: input.projectId, scenes };
  });
}

export async function readScene(input = {}) {
  return wrap(async () => {
    const loaded = loadScene(input);
    const parsed = parseSceneText(loaded.text, loaded.sceneName);
    return {
      projectId: loaded.projectId,
      sceneName: loaded.sceneName,
      path: loaded.filePath,
      text: loaded.text,
      commands: parsed.commands,
    };
  });
}

export async function writeScene(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    requireProject(workspaceRoot, input.projectId);
    const sceneName = normalizeSceneName(input.sceneName ?? 'start.txt');
    let text;
    if (typeof input.text === 'string') {
      text = input.text.endsWith('\n') ? input.text : `${input.text}\n`;
    } else if (Array.isArray(input.commands)) {
      text = serializeCommands(input.commands);
    } else {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'writeScene requires text or commands.',
      );
    }
    const filePath = scenePath(workspaceRoot, input.projectId, sceneName);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, text, 'utf8');
    touchProject(workspaceRoot, input.projectId);
    const parsed = parseSceneText(text, sceneName);
    return {
      projectId: input.projectId,
      sceneName,
      path: filePath,
      text,
      commands: parsed.commands,
    };
  });
}

export async function readCommands(input = {}) {
  return wrap(async () => {
    const loaded = loadScene(input);
    const parsed = parseSceneText(loaded.text, loaded.sceneName);
    return {
      projectId: loaded.projectId,
      sceneName: loaded.sceneName,
      commands: parsed.commands,
    };
  });
}

export async function writeCommands(input = {}) {
  return wrap(async () => {
    if (!Array.isArray(input.commands)) {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'writeCommands requires a commands array.',
      );
    }
    const result = await writeScene({
      workspaceRoot: input.workspaceRoot,
      projectId: input.projectId,
      sceneName: input.sceneName,
      commands: input.commands,
    });
    if (!result.ok) {
      throw new EngineError(result.error.code, result.error.message, result.error.details);
    }
    return {
      projectId: result.data.projectId,
      sceneName: result.data.sceneName,
      commands: result.data.commands,
      text: result.data.text,
    };
  });
}
