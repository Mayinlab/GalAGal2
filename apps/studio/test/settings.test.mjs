import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'galagal-settings-'));
process.env.GALAGAL_HOME = home;

const { chatConfigured, loadSettings, redactSettings, saveSettings, settingsFileLocation } = await import('../src/settings.mjs');

test('settings stay in GALAGAL_HOME and redact keys', () => {
  assert.equal(chatConfigured(loadSettings()), false);
  const saved = saveSettings({
    chat: { provider: 'custom', model: 'galagal-mock', apiKey: 'local-test-key-123456', baseUrl: 'http://127.0.0.1:9/v1' },
    image: { provider: 'openai', model: 'gpt-image-1', apiKey: 'image-key' },
    voice: { provider: 'openai', model: 'gpt-4o-mini-tts', apiKey: 'voice-key' },
    bgm: { provider: 'suno', model: 'chirp-v4', apiKey: 'bgm-key' },
  });
  assert.equal(saved.chat.apiKey, 'local-test-key-123456');
  assert.equal(chatConfigured(saved), true);
  assert.equal(settingsFileLocation().startsWith(home), true);
  const redacted = redactSettings(saved);
  assert.equal(redacted.chat.apiKey, '********');
  assert.equal(JSON.stringify(redacted).includes('local-test-key-123456'), false);
  const mode = fs.statSync(settingsFileLocation()).mode & 0o777;
  assert.equal(mode, 0o600);
});
