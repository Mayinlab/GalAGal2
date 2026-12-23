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

const INVALID_NAME_CHARS = /[\/\\:\*\?"<>\|\0]/;
const MAX_PROJECT_ID_LENGTH = 128;
const MAX_SCENE_SEGMENT_LENGTH = 128;
const MAX_FILE_NAME_LENGTH = 192;

function assertSafeName(value, label, maxLength) {
  if (typeof value !== 'string') {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      `${label} must be a string.`,
      { [label]: value },
    );
  }
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === '.' || trimmed === '..') {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      `${label} is required.`,
      { [label]: value },
    );
  }
  if (trimmed.length > maxLength) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      `${label} is too long.`,
      { [label]: value },
    );
  }
  if (/[. ]$/.test(trimmed) || INVALID_NAME_CHARS.test(trimmed)) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      `${label} contains invalid characters.`,
      { [label]: value },
    );
  }
  return trimmed;
}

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
  return assertSafeName(projectId, 'projectId', MAX_PROJECT_ID_LENGTH);
}

export function normalizeSceneName(sceneName) {
  if (typeof sceneName !== 'string' || sceneName.trim() === '') {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'sceneName is required.',
    );
  }
  const trimmed = sceneName.trim().replace(/\\/g, '/');
  const withExt = trimmed.endsWith('.txt') ? trimmed : `${trimmed}.txt`;
  const segments = withExt.split('/');
  if (
    withExt.startsWith('/') ||
    segments.some((segment) => segment === '' || segment === '.' || segment === '..')
  ) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'sceneName must be a relative scene path such as start.txt or chapter1/ep1.txt.',
      { sceneName },
    );
  }
  const normalized = segments
    .map((segment, index) => {
      const isLast = index === segments.length - 1;
      const base = isLast ? segment.slice(0, -4) : segment;
      return assertSafeName(base, 'sceneName', MAX_SCENE_SEGMENT_LENGTH);
    })
    .join('/');
  return `${normalized}.txt`;
}

export function assertFileName(fileName) {
  return assertSafeName(fileName, 'fileName', MAX_FILE_NAME_LENGTH);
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
