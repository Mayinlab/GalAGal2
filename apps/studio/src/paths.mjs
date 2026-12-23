import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STUDIO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = path.resolve(STUDIO_ROOT, '..', '..');

export function studioRoot() {
  return STUDIO_ROOT;
}

export function repoRoot() {
  return REPO_ROOT;
}

export function galagalHome() {
  return path.resolve(process.env.GALAGAL_HOME || path.join(os.homedir(), '.galagal'));
}

export function settingsPath() {
  return path.join(galagalHome(), 'settings.json');
}

export function workspaceRoot() {
  return path.resolve(process.env.GALAGAL_WORKSPACE || path.join(galagalHome(), 'games'));
}

export function dshHome() {
  return path.join(galagalHome(), 'dsh');
}

export function engineApiRoot() {
  return path.join(REPO_ROOT, 'vendor', 'webgal', 'packages', 'engine-api');
}

export function dshBin() {
  return path.join(STUDIO_ROOT, 'node_modules', '.bin', 'dsh');
}
