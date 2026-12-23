import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listProjects } from '../../../vendor/webgal/packages/engine-api/src/index.js';
import { PROVIDERS, chatConfigured, loadSettings, redactSettings, saveSettings } from './settings.mjs';
import { CONFIG_PROMPT, runDialogTurn } from './dsh-runner.mjs';
import { galagalHome, studioRoot, workspaceRoot } from './paths.mjs';

const PUBLIC_DIR = path.join(studioRoot(), 'public');
const PORT = Number(process.env.GALAGAL_STUDIO_PORT || 4173);
const HOST = process.env.GALAGAL_STUDIO_HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(json);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${HOST}`);
  const relative = url.pathname === '/' ? '/index.html' : url.pathname;
  const file = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!file.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${HOST}`);
    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, data: { home: galagalHome(), workspaceRoot: workspaceRoot() } });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/settings') {
      const settings = loadSettings();
      sendJson(res, 200, {
        ok: true,
        data: {
          settings: redactSettings(settings),
          providers: PROVIDERS,
          chatConfigured: chatConfigured(settings),
          configPrompt: CONFIG_PROMPT,
        },
      });
      return;
    }
    if (req.method === 'PUT' && url.pathname === '/api/settings') {
      const body = await readBody(req);
      const saved = saveSettings(body.settings || body);
      sendJson(res, 200, {
        ok: true,
        data: {
          settings: redactSettings(saved),
          providers: PROVIDERS,
          chatConfigured: chatConfigured(saved),
          configPrompt: CONFIG_PROMPT,
        },
      });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/projects') {
      const listed = await listProjects({ workspaceRoot: workspaceRoot() });
      sendJson(res, listed.ok ? 200 : 400, listed);
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/chat') {
      const body = await readBody(req);
      const result = await runDialogTurn(body.message);
      sendJson(res, result.ok ? 200 : result.error?.code === 'CONFIG_REQUIRED' ? 409 : 400, result);
      return;
    }
    if (req.method === 'GET') {
      serveStatic(req, res);
      return;
    }
    sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' } });
  } catch (error) {
    sendJson(res, 500, {
      ok: false,
      error: { code: 'IO_ERROR', message: error instanceof Error ? error.message : String(error) },
    });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(galagalHome(), { recursive: true, mode: 0o700 });
  fs.mkdirSync(workspaceRoot(), { recursive: true });
  server.listen(PORT, HOST, () => {
    process.stdout.write(`GalAGal studio: http://${HOST}:${PORT}/\n`);
  });
}

export { server };
