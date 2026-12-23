import fs from 'node:fs';
import path from 'node:path';
import { EngineError, ERROR_CODES, wrap } from './errors.js';
import {
  assertInside,
  assertProjectId,
  pathExists,
  projectDir,
  resolveWorkspaceRoot,
} from './paths.js';
import { requireProject, touchProject } from './projects.js';
import { copyDir } from './runtime.js';

const INITIAL_ANIMATION_CONTENT = `${JSON.stringify(
  {
    version: 2,
    keyframes: [],
  },
  null,
  2,
)}\n`;

const INITIAL_CHARACTER_CONTENT = `${JSON.stringify(
  {
    version: 1,
    canvas: {
      width: 2560,
      height: 1440,
    },
    components: [],
    presets: {},
  },
  null,
  2,
)}\n`;

function normalizeRelativePath(relativePath) {
  if (typeof relativePath !== 'string' || relativePath.trim() === '') {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'relativePath is required.',
    );
  }
  const normalized = relativePath.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  const segments = normalized.split('/');
  if (
    normalized === '' ||
    segments.some((segment) => segment === '' || segment === '.' || segment === '..')
  ) {
    throw new EngineError(
      ERROR_CODES.INVALID_ARGUMENT,
      'relativePath must stay inside the project.',
      { relativePath },
    );
  }
  return normalized;
}

function resolveProjectPath(input) {
  const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
  const projectId = assertProjectId(input.projectId);
  requireProject(workspaceRoot, projectId);
  const relativePath = normalizeRelativePath(input.relativePath);
  const root = projectDir(workspaceRoot, projectId);
  const target = assertInside(root, path.join(root, relativePath));
  return { workspaceRoot, projectId, relativePath, root, target };
}

function collectAnimationNames(animationRoot, currentDir = animationRoot, prefix = '') {
  if (!pathExists(currentDir)) {
    return [];
  }
  const names = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      names.push(...collectAnimationNames(animationRoot, fullPath, relative));
      continue;
    }
    if (
      entry.isFile() &&
      entry.name.toLowerCase().endsWith('.json') &&
      entry.name.toLowerCase() !== 'animationtable.json'
    ) {
      names.push(relative.replace(/\.json$/i, ''));
    }
  }
  return names.sort((a, b) => a.localeCompare(b));
}

export async function readProjectFile(input = {}) {
  return wrap(async () => {
    const resolved = resolveProjectPath(input);
    if (!pathExists(resolved.target) || !fs.statSync(resolved.target).isFile()) {
      throw new EngineError(
        ERROR_CODES.FILE_NOT_FOUND,
        `File '${resolved.relativePath}' was not found.`,
        { projectId: resolved.projectId, relativePath: resolved.relativePath },
      );
    }
    return {
      projectId: resolved.projectId,
      relativePath: resolved.relativePath,
      path: resolved.target,
      text: fs.readFileSync(resolved.target, 'utf8'),
    };
  });
}

export async function writeProjectFile(input = {}) {
  return wrap(async () => {
    if (typeof input.text !== 'string') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'writeProjectFile requires text.',
      );
    }
    const resolved = resolveProjectPath(input);
    fs.mkdirSync(path.dirname(resolved.target), { recursive: true });
    fs.writeFileSync(resolved.target, input.text, 'utf8');
    touchProject(resolved.workspaceRoot, resolved.projectId);
    return {
      projectId: resolved.projectId,
      relativePath: resolved.relativePath,
      path: resolved.target,
      text: input.text,
    };
  });
}

export async function writeProjectBinary(input = {}) {
  return wrap(async () => {
    if (typeof input.sourcePath !== 'string' || input.sourcePath.trim() === '') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'sourcePath is required.',
      );
    }
    const resolved = resolveProjectPath(input);
    const sourcePath = path.resolve(input.sourcePath);
    if (!pathExists(sourcePath) || !fs.statSync(sourcePath).isFile()) {
      throw new EngineError(
        ERROR_CODES.ASSET_NOT_FOUND,
        `Source file was not found: ${sourcePath}`,
        { sourcePath },
      );
    }
    fs.mkdirSync(path.dirname(resolved.target), { recursive: true });
    fs.copyFileSync(sourcePath, resolved.target);
    touchProject(resolved.workspaceRoot, resolved.projectId);
    return {
      projectId: resolved.projectId,
      relativePath: resolved.relativePath,
      path: resolved.target,
    };
  });
}

export async function deleteProjectPath(input = {}) {
  return wrap(async () => {
    const resolved = resolveProjectPath(input);
    if (!pathExists(resolved.target)) {
      throw new EngineError(
        ERROR_CODES.FILE_NOT_FOUND,
        `Path '${resolved.relativePath}' was not found.`,
        { projectId: resolved.projectId, relativePath: resolved.relativePath },
      );
    }
    fs.rmSync(resolved.target, { recursive: true, force: true });
    touchProject(resolved.workspaceRoot, resolved.projectId);
    return {
      projectId: resolved.projectId,
      relativePath: resolved.relativePath,
      deleted: true,
    };
  });
}

export async function renameProjectPath(input = {}) {
  return wrap(async () => {
    if (typeof input.newName !== 'string' || input.newName.trim() === '') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'newName is required.',
      );
    }
    const resolved = resolveProjectPath(input);
    if (!pathExists(resolved.target)) {
      throw new EngineError(
        ERROR_CODES.FILE_NOT_FOUND,
        `Path '${resolved.relativePath}' was not found.`,
        { projectId: resolved.projectId, relativePath: resolved.relativePath },
      );
    }
    const newName = input.newName.trim();
    if (newName.includes('/') || newName.includes('\\') || newName === '.' || newName === '..') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'newName must be a single path segment.',
        { newName },
      );
    }
    const nextRelative = path.posix.join(path.posix.dirname(resolved.relativePath), newName);
    const nextTarget = assertInside(resolved.root, path.join(resolved.root, nextRelative));
    fs.renameSync(resolved.target, nextTarget);
    touchProject(resolved.workspaceRoot, resolved.projectId);
    return {
      projectId: resolved.projectId,
      relativePath: nextRelative,
      path: nextTarget,
    };
  });
}

export async function createProjectFolder(input = {}) {
  return wrap(async () => {
    const resolved = resolveProjectPath(input);
    fs.mkdirSync(resolved.target, { recursive: true });
    touchProject(resolved.workspaceRoot, resolved.projectId);
    return {
      projectId: resolved.projectId,
      relativePath: resolved.relativePath,
      path: resolved.target,
    };
  });
}

export async function copyIntoProject(input = {}) {
  return wrap(async () => {
    if (typeof input.sourcePath !== 'string' || input.sourcePath.trim() === '') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'sourcePath is required.',
      );
    }
    const resolved = resolveProjectPath(input);
    const sourcePath = path.resolve(input.sourcePath);
    if (!pathExists(sourcePath)) {
      throw new EngineError(
        ERROR_CODES.FILE_NOT_FOUND,
        `Source path was not found: ${sourcePath}`,
        { sourcePath },
      );
    }
    fs.mkdirSync(path.dirname(resolved.target), { recursive: true });
    if (fs.statSync(sourcePath).isDirectory()) {
      copyDir(sourcePath, resolved.target);
    } else {
      fs.copyFileSync(sourcePath, resolved.target);
    }
    touchProject(resolved.workspaceRoot, resolved.projectId);
    return {
      projectId: resolved.projectId,
      relativePath: resolved.relativePath,
      path: resolved.target,
    };
  });
}

export async function readConfig(input = {}) {
  return readProjectFile({ ...input, relativePath: 'game/config.txt' });
}

export async function writeConfig(input = {}) {
  return writeProjectFile({
    ...input,
    relativePath: 'game/config.txt',
    text: input.text ?? input.newConfig,
  });
}

export async function readFlowchart(input = {}) {
  const result = await readProjectFile({
    ...input,
    relativePath: 'game/flowchart.json',
  });
  if (!result.ok && result.error.code === ERROR_CODES.FILE_NOT_FOUND) {
    return {
      ok: true,
      data: {
        projectId: input.projectId,
        relativePath: 'game/flowchart.json',
        text: `${JSON.stringify({ flowcharts: [] }, null, 2)}\n`,
      },
    };
  }
  return result;
}

export async function writeFlowchart(input = {}) {
  return writeProjectFile({
    ...input,
    relativePath: 'game/flowchart.json',
    text: input.text ?? input.flowchartContent,
  });
}

export async function readAnimation(input = {}) {
  const animationName = String(input.animationName ?? '').replace(/\.json$/i, '');
  return readProjectFile({
    ...input,
    relativePath: `game/animation/${animationName}.json`,
  });
}

export async function writeAnimation(input = {}) {
  const animationName = String(input.animationName ?? '').replace(/\.json$/i, '');
  return writeProjectFile({
    ...input,
    relativePath: `game/animation/${animationName}.json`,
    text: input.text,
  });
}

export async function createAnimation(input = {}) {
  return wrap(async () => {
    const animationName = String(input.animationName ?? '')
      .replace(/\\/g, '/')
      .replace(/\.json$/i, '');
    if (!animationName || animationName.toLowerCase() === 'animationtable') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'animationName is required.',
      );
    }
    const existing = await readAnimation({ ...input, animationName });
    if (existing.ok) {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'Animation already exists.',
        { animationName },
      );
    }
    const written = await writeAnimation({
      ...input,
      animationName,
      text: input.text ?? INITIAL_ANIMATION_CONTENT,
    });
    if (!written.ok) {
      throw new EngineError(written.error.code, written.error.message, written.error.details);
    }
    await updateAnimationTable(input);
    return written.data;
  });
}

export async function updateAnimationTable(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const projectId = assertProjectId(input.projectId);
    const { game } = requireProject(workspaceRoot, projectId);
    const animationDir = path.join(game, 'animation');
    const animationList = collectAnimationNames(animationDir);
    const written = await writeProjectFile({
      workspaceRoot,
      projectId,
      relativePath: 'game/animation/animationTable.json',
      text: `${JSON.stringify(animationList, null, 2)}\n`,
    });
    if (!written.ok) {
      throw new EngineError(written.error.code, written.error.message, written.error.details);
    }
    return {
      projectId,
      animations: animationList,
      path: written.data.path,
    };
  });
}

export async function readCharacter(input = {}) {
  const characterName = String(input.characterName ?? '');
  return readProjectFile({
    ...input,
    relativePath: `game/figure/${characterName}/figure.json`,
  });
}

export async function writeCharacter(input = {}) {
  const characterName = String(input.characterName ?? '');
  return writeProjectFile({
    ...input,
    relativePath: `game/figure/${characterName}/figure.json`,
    text: input.text,
  });
}

export async function createCharacter(input = {}) {
  return wrap(async () => {
    const characterName = String(input.characterName ?? '').replace(/\\/g, '/');
    if (!characterName || characterName.toLowerCase() === 'none') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'characterName is required.',
      );
    }
    const existing = await readCharacter({ ...input, characterName });
    if (existing.ok) {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'Character already exists.',
        { characterName },
      );
    }
    const written = await writeCharacter({
      ...input,
      characterName,
      text: input.text ?? INITIAL_CHARACTER_CONTENT,
    });
    if (!written.ok) {
      throw new EngineError(written.error.code, written.error.message, written.error.details);
    }
    return written.data;
  });
}

export async function applyTemplate(input = {}) {
  return wrap(async () => {
    if (typeof input.templatePath !== 'string' || input.templatePath.trim() === '') {
      throw new EngineError(
        ERROR_CODES.INVALID_ARGUMENT,
        'templatePath is required.',
      );
    }
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const projectId = assertProjectId(input.projectId);
    requireProject(workspaceRoot, projectId);
    const templatePath = path.resolve(input.templatePath);
    if (!pathExists(templatePath) || !fs.statSync(templatePath).isDirectory()) {
      throw new EngineError(
        ERROR_CODES.FILE_NOT_FOUND,
        `Template path was not found: ${templatePath}`,
        { templatePath },
      );
    }
    const target = path.join(projectDir(workspaceRoot, projectId), 'game', 'template');
    if (pathExists(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
    copyDir(templatePath, target);
    touchProject(workspaceRoot, projectId);
    return {
      projectId,
      templatePath: target,
    };
  });
}

export async function renameProject(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const projectId = assertProjectId(input.projectId);
    const newProjectId = assertProjectId(input.newProjectId);
    requireProject(workspaceRoot, projectId);
    const from = projectDir(workspaceRoot, projectId);
    const to = projectDir(workspaceRoot, newProjectId);
    if (pathExists(to)) {
      throw new EngineError(
        ERROR_CODES.PROJECT_EXISTS,
        `Project '${newProjectId}' already exists.`,
        { projectId: newProjectId },
      );
    }
    fs.renameSync(from, to);
    return { projectId: newProjectId, path: to };
  });
}

export async function deleteProject(input = {}) {
  return wrap(async () => {
    const workspaceRoot = resolveWorkspaceRoot(input.workspaceRoot);
    const projectId = assertProjectId(input.projectId);
    requireProject(workspaceRoot, projectId);
    const root = projectDir(workspaceRoot, projectId);
    fs.rmSync(root, { recursive: true, force: true });
    return { projectId, deleted: true };
  });
}
