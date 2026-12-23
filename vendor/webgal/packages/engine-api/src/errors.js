export const ERROR_CODES = Object.freeze({
  INVALID_ARGUMENT: 'INVALID_ARGUMENT',
  PROJECT_NOT_FOUND: 'PROJECT_NOT_FOUND',
  PROJECT_EXISTS: 'PROJECT_EXISTS',
  SCENE_NOT_FOUND: 'SCENE_NOT_FOUND',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  ASSET_NOT_FOUND: 'ASSET_NOT_FOUND',
  ASSET_TYPE_INVALID: 'ASSET_TYPE_INVALID',
  PATH_ESCAPE: 'PATH_ESCAPE',
  ENGINE_RUNTIME_MISSING: 'ENGINE_RUNTIME_MISSING',
  PREVIEW_FAILED: 'PREVIEW_FAILED',
  PREVIEW_NOT_FOUND: 'PREVIEW_NOT_FOUND',
  EXPORT_FAILED: 'EXPORT_FAILED',
  IO_ERROR: 'IO_ERROR',
  UNKNOWN_METHOD: 'UNKNOWN_METHOD',
});

export class EngineError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.details = details;
  }
}

export function ok(data) {
  return { ok: true, data };
}

export function fail(code, message, details) {
  const error = { code, message };
  if (details !== undefined) {
    error.details = details;
  }
  return { ok: false, error };
}

export function fromUnknown(error) {
  if (error instanceof EngineError) {
    return fail(error.code, error.message, error.details);
  }
  return fail(
    ERROR_CODES.IO_ERROR,
    error instanceof Error ? error.message : String(error),
  );
}

export async function wrap(fn) {
  try {
    return ok(await fn());
  } catch (error) {
    return fromUnknown(error);
  }
}
