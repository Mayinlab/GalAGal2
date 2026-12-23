export {
  ENGINE_API_VERSION,
  call,
  listMethods,
  createProject,
  openProject,
  listProjects,
  listScenes,
  readScene,
  writeScene,
  readCommands,
  writeCommands,
  registerBackground,
  registerPortrait,
  registerVoice,
  registerBgm,
  listAssets,
  startPreview,
  stopPreview,
  exportGame,
  listCommandCatalog,
} from './engine.js';

export { ERROR_CODES } from './errors.js';
export { createEnginePlugin } from './plugin.js';
export { startMcpServer } from './mcp.js';
