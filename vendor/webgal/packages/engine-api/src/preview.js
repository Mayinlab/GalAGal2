import crypto from 'node:crypto';
import { EngineError, ERROR_CODES, wrap } from './errors.js';
import { resolveWorkspaceRoot } from './paths.js';
import {
  closeServer,
  createGameServer,
  listen,
  requireEngineRuntime,
  resolveProjectGame,
} from './runtime.js';

const previews = new Map();

export async function startPreview(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const gamePath = resolveProjectGame(workspaceRoot, input.projectId);
    const distDir = requireEngineRuntime();
    const host = typeof input.host === 'string' && input.host ? input.host : '127.0.0.1';
    const port = Number.isInteger(input.port) ? input.port : 0;
    const server = createGameServer({ distDir, gamePath });
    let address;
    try {
      address = await listen(server, host, port);
    } catch (error) {
      throw new EngineError(
        ERROR_CODES.PREVIEW_FAILED,
        error instanceof Error ? error.message : String(error),
      );
    }
    const previewId = crypto.randomBytes(8).toString('hex');
    const url = `http://${host}:${address.port}/`;
    previews.set(previewId, { server, previewId, projectId: input.projectId, url, host, port: address.port });
    return {
      previewId,
      projectId: input.projectId,
      url,
      host,
      port: address.port,
    };
  });
}

export async function stopPreview(input = {}) {
  return wrap(async () => {
    const previewId = input.previewId;
    if (typeof previewId !== 'string' || !previews.has(previewId)) {
      throw new EngineError(
        ERROR_CODES.PREVIEW_NOT_FOUND,
        'previewId was not found.',
        { previewId },
      );
    }
    const preview = previews.get(previewId);
    await closeServer(preview.server);
    previews.delete(previewId);
    return { previewId, stopped: true };
  });
}

export async function stopAllPreviews() {
  const ids = [...previews.keys()];
  for (const previewId of ids) {
    await stopPreview({ previewId });
  }
}
