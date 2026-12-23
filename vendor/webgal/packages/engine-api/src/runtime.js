import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { EngineError, ERROR_CODES } from './errors.js';
import {
  engineRuntimeReady,
  gameDir,
  pathExists,
  resolveEngineDist,
} from './paths.js';
import { requireProject } from './projects.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

export function requireEngineRuntime() {
  const distDir = resolveEngineDist();
  if (!engineRuntimeReady(distDir)) {
    throw new EngineError(
      ERROR_CODES.ENGINE_RUNTIME_MISSING,
      'WebGAL engine runtime is missing. Build it with `yarn webgal:build` in vendor/webgal, or set GALAGAL_ENGINE_DIST.',
      { distDir },
    );
  }
  return distDir;
}

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath.split('?')[0]);
  const relative = decoded.replace(/^\/+/, '');
  const resolved = path.resolve(root, relative);
  const prefix = root.endsWith(path.sep) ? root : root + path.sep;
  if (resolved !== root && !resolved.startsWith(prefix)) {
    return null;
  }
  return resolved;
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
}

export function createGameServer({ distDir, gamePath }) {
  return http.createServer((req, res) => {
    try {
      const urlPath = req.url === '/' ? '/index.html' : req.url || '/index.html';
      if (urlPath.startsWith('/game/') || urlPath === '/game') {
        const relative = urlPath === '/game' ? '' : urlPath.slice('/game/'.length);
        const target = relative
          ? safeJoin(gamePath, `/${relative}`)
          : gamePath;
        if (!target || !pathExists(target) || fs.statSync(target).isDirectory()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        sendFile(res, target);
        return;
      }
      const target = safeJoin(distDir, urlPath);
      if (!target || !pathExists(target) || fs.statSync(target).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      sendFile(res, target);
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(error instanceof Error ? error.message : String(error));
    }
  });
}

export function listen(server, host, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      resolve(address);
    });
  });
}

export function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

export function copyDir(source, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}

export function assemblePlayableGame({ distDir, gamePath, outputDir }) {
  if (pathExists(outputDir)) {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outputDir, { recursive: true });
  for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
    if (entry.name === 'game') {
      continue;
    }
    const from = path.join(distDir, entry.name);
    const to = path.join(outputDir, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
  copyDir(gamePath, path.join(outputDir, 'game'));
}

export function resolveProjectGame(workspaceRoot, projectId) {
  requireProject(workspaceRoot, projectId);
  return gameDir(workspaceRoot, projectId);
}
