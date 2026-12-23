import fs from 'node:fs';
import path from 'node:path';
import { EngineError, ERROR_CODES, wrap } from './errors.js';
import { pathExists, resolveWorkspaceRoot } from './paths.js';
import {
  assemblePlayableGame,
  requireEngineRuntime,
  resolveProjectGame,
} from './runtime.js';

export async function exportGame(input = {}) {
  return wrap(async () => {
    if (typeof input.outputDir !== 'string' || input.outputDir.trim() === '') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'outputDir is required.',
      );
    }
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const gamePath = resolveProjectGame(workspaceRoot, input.projectId);
    const distDir = requireEngineRuntime();
    const outputDir = path.resolve(input.outputDir);
    try {
      assemblePlayableGame({ distDir, gamePath, outputDir });
    } catch (error) {
      throw new EngineError(
        ERROR_CODES.EXPORT_FAILED,
        error instanceof Error ? error.message : String(error),
        { outputDir },
      );
    }
    const required = ['index.html', path.join('game', 'config.txt'), path.join('game', 'scene', 'start.txt')];
    for (const relative of required) {
      if (!pathExists(path.join(outputDir, relative))) {
        throw new EngineError(
          ERROR_CODES.EXPORT_FAILED,
          `Export is missing ${relative}.`,
          { outputDir },
        );
      }
    }
    return {
      projectId: input.projectId,
      outputDir,
      indexHtml: path.join(outputDir, 'index.html'),
      gamePath: path.join(outputDir, 'game'),
    };
  });
}
