import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EngineError, ERROR_CODES } from './errors.js';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));

export const ENGINE_API_ROOT = path.resolve(THIS_DIR, '..');
export const WEBGAL_ROOT = path.resolve(ENGINE_API_ROOT, '..', '..');
export const WEBGAL_ENGINE_PACKAGE = path.join(WEBGAL_ROOT, 'packages', 'webgal');

export const ASSET_KINDS = Object.freeze({
  background: {
    folder: 'background',
    extensions: ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg'],
  },
  portrait: {
    folder: 'figure',
    extensions: ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg'],
  },
  voice: {
    folder: 'vocal',
    extensions: ['.wav', '.mp3', '.ogg', '.opus', '.m4a'],
  },
  bgm: {
    folder: 'bgm',
    extensions: ['.wav', '.mp3', '.ogg', '.opus', '.m4a'],
  },
});

export const PROJECT_FOLDERS = [
  'background',
  'figure',
  'bgm',
  'vocal',
  'video',
  'animation',
  'scene',
  'template',
];

const PROJECT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SCENE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const FILE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,191}$/;

export function defaultWorkspaceRoot() {
  if (process.env.GALAGAL_WORKSPACE) {
    return path.resolve(process.env.GALAGAL_WORKSPACE);
  }
  return path.resolve(process.cwd(), 'local-games');
}

export function resolveWorkspaceRoot(workspaceRoot) {
  if (workspaceRoot === undefined || workspaceRoot === null || workspaceRoot === '') {
    return defaultWorkspaceRoot();
  }
  if (typeof workspaceRoot !== 'string') {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'workspaceRoot must be a string path.',
    );
  }
  return path.resolve(workspaceRoot);
}

export function assertProjectId(projectId) {
  if (typeof projectId !== 'string' || !PROJECT_ID_RE.test(projectId)) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'projectId must be 1-64 characters of letters, digits, dot, underscore, or hyphen, and must start with a letter or digit.',
      { projectId },
    );
  }
  return projectId;
}

export function normalizeSceneName(sceneName) {
  if (typeof sceneName !== 'string' || sceneName.trim() === '') {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'sceneName is required.',
    );
  }
  const trimmed = sceneName.trim();
  const withExt = trimmed.endsWith('.txt') ? trimmed : `${trimmed}.txt`;
  const base = withExt.slice(0, -4);
  if (!SCENE_NAME_RE.test(base) || withExt.includes('..')) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'sceneName must be a simple file name such as start or start.txt.',
      { sceneName },
    );
  }
  return withExt;
}

export function assertFileName(fileName) {
  if (typeof fileName !== 'string' || !FILE_NAME_RE.test(fileName) || fileName.includes('..')) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'fileName must be a simple file name without directories.',
      { fileName },
    );
  }
  return fileName;
}

export function projectDir(workspaceRoot, projectId) {
  return path.join(resolveWorkspaceRoot(workspaceRoot), assertProjectId(projectId));
}

export function gameDir(workspaceRoot, projectId) {
  return path.join(projectDir(workspaceRoot, projectId), 'game');
}

export function assertInside(root, target) {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(target);
  const prefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : resolvedRoot + path.sep;
  if (resolvedTarget !== resolvedRoot && !resolvedTarget.startsWith(prefix)) {
    throw new EngineError(
      ERROR_CODES.PATH_ESCAPE,
      'Resolved path escapes the allowed directory.',
      { root: resolvedRoot, target: resolvedTarget },
    );
  }
  return resolvedTarget;
}

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function pathExists(target) {
  try {
    fs.accessSync(target);
    return true;
  } catch {
    return false;
  }
}

export function readJsonIfExists(filePath) {
  if (!pathExists(filePath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function resolveEngineDist() {
  if (process.env.GALAGAL_ENGINE_DIST) {
    return path.resolve(process.env.GALAGAL_ENGINE_DIST);
  }
  return path.join(WEBGAL_ENGINE_PACKAGE, 'dist');
}

export function engineRuntimeReady(distDir = resolveEngineDist()) {
  return (
    pathExists(path.join(distDir, 'index.html')) &&
    pathExists(path.join(distDir, 'assets'))
  );
}
