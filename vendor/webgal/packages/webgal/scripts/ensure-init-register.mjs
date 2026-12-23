#!/usr/bin/env node
/**
 * WebGAL 4.7.0 loads Pixi performs through initRegister.ts.
 * Upstream still gitignores that file. After commit 4e1b299 the file is the
 * static glob below, not the older vite.config.ts directory scanner.
 * A clean GalAGal checkout does not contain the gitignored file, so the
 * engine build writes the 4.7.0 content before tsc/vite run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEBGAL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INIT_REGISTER = path.join(
  WEBGAL_ROOT,
  'src/Core/util/pixiPerformManager/initRegister.ts',
);
const CONTENT =
  "import.meta.glob('../../gameScripts/pixi/performs/*.{ts,js,tsx,jsx}', { eager: true });\n";

fs.mkdirSync(path.dirname(INIT_REGISTER), { recursive: true });
const current = fs.existsSync(INIT_REGISTER) ? fs.readFileSync(INIT_REGISTER, 'utf8') : '';
if (current !== CONTENT) {
  fs.writeFileSync(INIT_REGISTER, CONTENT, 'utf8');
}
