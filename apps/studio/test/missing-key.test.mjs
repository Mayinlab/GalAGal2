import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'galagal-missing-key-'));
process.env.GALAGAL_HOME = home;
process.env.GALAGAL_WORKSPACE = path.join(home, 'games');

const { runDialogTurn, CONFIG_PROMPT } = await import('../src/dsh-runner.mjs');

test('dialog stops at the configuration prompt when no chat key is saved', async () => {
  const result = await runDialogTurn('创建一个项目并改一场戏');
  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'CONFIG_REQUIRED');
  assert.equal(result.error.message, CONFIG_PROMPT);
  assert.equal(fs.existsSync(path.join(home, 'games')), false);
  const leaked = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const next = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(next);
      else leaked.push(fs.readFileSync(next, 'utf8'));
    }
  };
  walk(home);
  assert.equal(leaked.some((text) => text.includes('sk-')), false);
});
