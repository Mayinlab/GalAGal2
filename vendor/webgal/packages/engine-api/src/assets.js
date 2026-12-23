import fs from 'node:fs';
import path from 'node:path';
import { EngineError, ERROR_CODES, wrap } from './errors.js';
import {
  ASSET_KINDS,
  assertFileName,
  assertInside,
  gameDir,
  pathExists,
  resolveWorkspaceRoot,
} from './paths.js';
import { requireProject, touchProject } from './projects.js';

function registerAsset(kind, input = {}) {
  return wrap(async () => {
    const spec = ASSET_KINDS[kind];
    if (!spec) {
      throw new EngineError(
        ERROR_CODES.ASSET_TYPE_INVALID,
        `Unknown asset kind '${kind}'.`,
      );
    }
    if (typeof input.sourcePath !== 'string' || input.sourcePath.trim() === '') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'sourcePath is required.',
      );
    }
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    requireProject(workspaceRoot, input.projectId);
    const sourcePath = path.resolve(input.sourcePath);
    if (!pathExists(sourcePath) || !fs.statSync(sourcePath).isFile()) {
      throw new EngineError(
        ERROR_CODES.ASSET_NOT_FOUND,
        `Asset source was not found: ${sourcePath}`,
        { sourcePath },
      );
    }
    const fileName = assertFileName(input.fileName || path.basename(sourcePath));
    const ext = path.extname(fileName).toLowerCase();
    if (!spec.extensions.includes(ext)) {
      throw new EngineError(
        ERROR_CODES.ASSET_TYPE_INVALID,
        `File '${fileName}' is not a valid ${kind} asset.`,
        { fileName, allowed: spec.extensions },
      );
    }
    const destDir = path.join(gameDir(workspaceRoot, input.projectId), spec.folder);
    const destPath = assertInside(destDir, path.join(destDir, fileName));
    fs.copyFileSync(sourcePath, destPath);
    touchProject(workspaceRoot, input.projectId);
    return {
      projectId: input.projectId,
      kind,
      fileName,
      folder: spec.folder,
      path: destPath,
      commandName: fileName,
    };
  });
}

export function registerBackground(input) {
  return registerAsset('background', input);
}

export function registerPortrait(input) {
  return registerAsset('portrait', input);
}

export function registerVoice(input) {
  return registerAsset('voice', input);
}

export function registerBgm(input) {
  return registerAsset('bgm', input);
}

export async function listAssets(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    requireProject(workspaceRoot, input.projectId);
    const game = gameDir(workspaceRoot, input.projectId);
    const assets = {};
    for (const [kind, spec] of Object.entries(ASSET_KINDS)) {
      const dir = path.join(game, spec.folder);
      assets[kind] = pathExists(dir)
        ? fs.readdirSync(dir).filter((name) => !name.startsWith('.')).sort()
        : [];
    }
    return { projectId: input.projectId, assets };
  });
}
