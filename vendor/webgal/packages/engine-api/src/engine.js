import { fail, ERROR_CODES } from './errors.js';
import { createProject, listProjects, openProject } from './projects.js';
import { listScenes, readCommands, readScene, writeCommands, writeScene } from './scenes.js';
import {
  listAssets,
  registerBackground,
  registerBgm,
  registerPortrait,
  registerVoice,
} from './assets.js';
import { startPreview, stopPreview } from './preview.js';
import { exportGame } from './exportGame.js';
import { listCommandCatalog } from './sceneCodec.js';
import {
  applyTemplate,
  copyIntoProject,
  createAnimation,
  createCharacter,
  createProjectFolder,
  deleteProject,
  deleteProjectPath,
  readAnimation,
  readCharacter,
  readConfig,
  readFlowchart,
  readProjectFile,
  renameProject,
  renameProjectPath,
  updateAnimationTable,
  writeAnimation,
  writeCharacter,
  writeConfig,
  writeFlowchart,
  writeProjectBinary,
  writeProjectFile,
} from './projectFiles.js';

export const ENGINE_API_VERSION = '1.0.0';

export const methods = {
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
  readProjectFile,
  writeProjectFile,
  writeProjectBinary,
  deleteProjectPath,
  renameProjectPath,
  createProjectFolder,
  copyIntoProject,
  readConfig,
  writeConfig,
  readFlowchart,
  writeFlowchart,
  readAnimation,
  writeAnimation,
  createAnimation,
  updateAnimationTable,
  readCharacter,
  writeCharacter,
  createCharacter,
  applyTemplate,
  renameProject,
  deleteProject,
};

export function listMethods() {
  return Object.keys(methods);
}

export async function call(method, input = {}) {
  const fn = methods[method];
  if (!fn) {
    return fail(
      ERROR_CODES.UNKNOWN_METHOD,
      `Unknown engine method '${method}'.`,
      { method, methods: listMethods() },
    );
  }
  return fn(input ?? {});
}

export {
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
  readProjectFile,
  writeProjectFile,
  writeProjectBinary,
  deleteProjectPath,
  renameProjectPath,
  createProjectFolder,
  copyIntoProject,
  readConfig,
  writeConfig,
  readFlowchart,
  writeFlowchart,
  readAnimation,
  writeAnimation,
  createAnimation,
  updateAnimationTable,
  readCharacter,
  writeCharacter,
  createCharacter,
  applyTemplate,
  renameProject,
  deleteProject,
  listCommandCatalog,
};
