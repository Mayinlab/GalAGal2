import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { EngineError, ERROR_CODES, wrap } from './errors.js';
import {
  assertProjectId,
  ensureDir,
  gameDir,
  pathExists,
  PROJECT_FOLDERS,
  projectDir,
  readJsonIfExists,
  resolveWorkspaceRoot,
  writeJson,
} from './paths.js';
import { copyDir } from './runtime.js';

const DEFAULT_START_SCENE = `; Created by GalAGal engine API
intro:New game;
end;
`;

function projectMetaPath(workspaceRoot, projectId) {
  return path.join(projectDir(workspaceRoot, projectId), 'project.json');
}

function readConfigName(configPath) {
  if (!pathExists(configPath)) {
    return '';
  }
  const text = fs.readFileSync(configPath, 'utf8');
  const match = text.match(/Game_name:(.*?);/);
  return match ? match[1] : '';
}

function summarizeProject(workspaceRoot, projectId) {
  const root = projectDir(workspaceRoot, projectId);
  const game = gameDir(workspaceRoot, projectId);
  const meta = readJsonIfExists(projectMetaPath(workspaceRoot, projectId)) ?? {};
  const configPath = path.join(game, 'config.txt');
  return {
    projectId,
    name: meta.name || readConfigName(configPath) || projectId,
    path: root,
    gamePath: game,
    createdAt: meta.createdAt ?? null,
    updatedAt: meta.updatedAt ?? null,
  };
}

function requireProject(workspaceRoot, projectId) {
  const root = projectDir(workspaceRoot, projectId);
  const game = gameDir(workspaceRoot, projectId);
  if (!pathExists(root) || !pathExists(path.join(game, 'config.txt'))) {
    throw new EngineError(
      ERROR_CODES.PROJECT_NOT_FOUND,
      `Project '${projectId}' was not found.`,
      { projectId, path: root },
    );
  }
  return { root, game };
}

function collectSceneNames(sceneDir, prefix = '') {
  if (!pathExists(sceneDir)) {
    return [];
  }
  const scenes = [];
  for (const entry of fs.readdirSync(sceneDir, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      scenes.push(...collectSceneNames(path.join(sceneDir, entry.name), relative));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.txt')) {
      scenes.push(relative);
    }
  }
  return scenes.sort();
}

function applyTemplateGame(gamePath, templateGamePath, name) {
  const resolved = path.resolve(templateGamePath);
  if (!pathExists(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'templateGamePath must be an existing game directory.',
      { templateGamePath },
    );
  }
  copyDir(resolved, gamePath);
  const configPath = path.join(gamePath, 'config.txt');
  if (pathExists(configPath)) {
    const text = fs.readFileSync(configPath, 'utf8');
    const next = /Game_name:.*?;/.test(text)
      ? text.replace(/Game_name:.*?;/, `Game_name:${name};`)
      : `Game_name:${name};\n${text}`;
    fs.writeFileSync(configPath, next, 'utf8');
  }
}

function writeDefaultProject(gamePath, name) {
  ensureDir(gamePath);
  for (const folder of PROJECT_FOLDERS) {
    ensureDir(path.join(gamePath, folder));
  }
  const gameKey = crypto.randomBytes(6).toString('hex');
  const config = [
    `Game_name:${name};`,
    `Game_key:${gameKey};`,
    'Title_img:;',
    'Title_bgm:;',
    'Enable_Appreciation:false;',
    'Enable_Continue:true;',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(gamePath, 'config.txt'), config, 'utf8');
  fs.writeFileSync(path.join(gamePath, 'scene', 'start.txt'), DEFAULT_START_SCENE, 'utf8');
  fs.writeFileSync(
    path.join(gamePath, 'template', 'template.json'),
    `${JSON.stringify(
      {
        name: 'GalAGal Default',
        'webgal-version': '4.7.0',
        uiMode: 'custom',
        screens: {
          title: 'default',
          textbox: 'default',
          choose: 'default',
          save: 'grid-2x5',
          load: 'grid-2x5',
          options: 'tabbed-classic',
          flowchart: 'default',
          menuPanel: 'default',
          backlog: 'default',
          extra: 'gallery-classic',
          bottomControlPanel: 'default',
          globalDialog: 'default',
        },
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
}

export async function createProject(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const projectId = assertProjectId(input.projectId);
    const name =
      typeof input.name === 'string' && input.name.trim() !== ''
        ? input.name.trim()
        : projectId;
    ensureDir(workspaceRoot);
    const root = projectDir(workspaceRoot, projectId);
    if (pathExists(root)) {
      throw new EngineError(
        ERROR_CODES.PROJECT_EXISTS,
        `Project '${projectId}' already exists.`,
        { projectId, path: root },
      );
    }
    const now = new Date().toISOString();
    ensureDir(root);
    const gamePath = gameDir(workspaceRoot, projectId);
    writeDefaultProject(gamePath, name);
    if (typeof input.templateGamePath === 'string' && input.templateGamePath.trim() !== '') {
      applyTemplateGame(gamePath, input.templateGamePath, name);
    }
    writeJson(projectMetaPath(workspaceRoot, projectId), {
      projectId,
      name,
      createdAt: now,
      updatedAt: now,
    });
    return summarizeProject(workspaceRoot, projectId);
  });
}

export async function openProject(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const projectId = assertProjectId(input.projectId);
    requireProject(workspaceRoot, projectId);
    const summary = summarizeProject(workspaceRoot, projectId);
    const game = gameDir(workspaceRoot, projectId);
    const scenes = collectSceneNames(path.join(game, 'scene'));
    return {
      ...summary,
      scenes,
      configPath: path.join(game, 'config.txt'),
    };
  });
}

export async function listProjects(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    if (!pathExists(workspaceRoot)) {
      return { workspaceRoot, projects: [] };
    }
    const projects = fs
      .readdirSync(workspaceRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => {
        try {
          assertProjectId(name);
          return pathExists(path.join(workspaceRoot, name, 'game', 'config.txt'));
        } catch {
          return false;
        }
      })
      .sort()
      .map((projectId) => summarizeProject(workspaceRoot, projectId));
    return { workspaceRoot, projects };
  });
}

export function touchProject(workspaceRoot, projectId) {
  const metaPath = projectMetaPath(workspaceRoot, projectId);
  const meta = readJsonIfExists(metaPath) ?? { projectId };
  meta.updatedAt = new Date().toISOString();
  writeJson(metaPath, meta);
}

export { requireProject };
