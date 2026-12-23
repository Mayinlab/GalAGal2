import fs from 'node:fs';
import path from 'node:path';
import { galagalHome, settingsPath } from './paths.mjs';

export const PROVIDERS = {
  chat: [
    { id: 'deepseek', label: 'DeepSeek', defaultModel: 'deepseek-flash', defaultBaseUrl: 'https://api.deepseek.com' },
    { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4.1', defaultBaseUrl: 'https://api.openai.com/v1' },
    { id: 'custom', label: '自定义 OpenAI 兼容接口', defaultModel: 'galagal-chat', defaultBaseUrl: '' },
  ],
  image: [
    { id: 'openai', label: 'OpenAI 图像', defaultModel: 'gpt-image-1' },
    { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-2.0-flash-preview-image-generation' },
    { id: 'dashscope', label: '阿里云 DashScope', defaultModel: 'wanx-v1' },
    { id: 'custom', label: '自定义图像接口', defaultModel: '' },
  ],
  voice: [
    { id: 'fish-audio', label: 'Fish Audio', defaultModel: 'speech-1.6' },
    { id: 'elevenlabs', label: 'ElevenLabs', defaultModel: 'eleven_multilingual_v2' },
    { id: 'openai', label: 'OpenAI TTS', defaultModel: 'gpt-4o-mini-tts' },
    { id: 'custom', label: '自定义配音接口', defaultModel: '' },
  ],
  bgm: [
    { id: 'suno', label: 'Suno', defaultModel: 'chirp-v4' },
    { id: 'custom', label: '自定义 BGM 接口', defaultModel: '' },
  ],
};

const EMPTY_SLOT = { provider: '', model: '', apiKey: '', baseUrl: '' };

export function emptySettings() {
  return {
    chat: { ...EMPTY_SLOT, provider: 'deepseek', model: 'deepseek-flash', baseUrl: 'https://api.deepseek.com' },
    image: { ...EMPTY_SLOT, provider: 'openai', model: 'gpt-image-1' },
    voice: { ...EMPTY_SLOT, provider: 'fish-audio', model: 'speech-1.6' },
    bgm: { ...EMPTY_SLOT, provider: 'suno', model: 'chirp-v4' },
  };
}

function normalizeSlot(input, fallback) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    provider: String(source.provider ?? fallback.provider ?? '').trim(),
    model: String(source.model ?? fallback.model ?? '').trim(),
    apiKey: String(source.apiKey ?? fallback.apiKey ?? ''),
    baseUrl: String(source.baseUrl ?? fallback.baseUrl ?? '').trim(),
  };
}

export function normalizeSettings(input = {}) {
  const empty = emptySettings();
  return {
    chat: normalizeSlot(input.chat, empty.chat),
    image: normalizeSlot(input.image, empty.image),
    voice: normalizeSlot(input.voice, empty.voice),
    bgm: normalizeSlot(input.bgm, empty.bgm),
  };
}

export function loadSettings() {
  const file = settingsPath();
  if (!fs.existsSync(file)) {
    return emptySettings();
  }
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  return normalizeSettings(parsed);
}

export function saveSettings(input) {
  const current = loadSettings();
  const next = normalizeSettings({
    chat: mergeSlot(current.chat, input.chat),
    image: mergeSlot(current.image, input.image),
    voice: mergeSlot(current.voice, input.voice),
    bgm: mergeSlot(current.bgm, input.bgm),
  });
  fs.mkdirSync(galagalHome(), { recursive: true, mode: 0o700 });
  const file = settingsPath();
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  return next;
}

function mergeSlot(current, incoming) {
  if (!incoming || typeof incoming !== 'object') {
    return current;
  }
  const next = { ...current, ...incoming };
  if (incoming.apiKey === undefined || incoming.apiKey === '' || incoming.apiKey === MASK) {
    next.apiKey = current.apiKey;
  }
  if (incoming.clearApiKey === true) {
    next.apiKey = '';
  }
  return next;
}

const MASK = '********';

export function redactSettings(settings) {
  const redact = (slot) => ({
    provider: slot.provider,
    model: slot.model,
    baseUrl: slot.baseUrl,
    apiKeySet: Boolean(slot.apiKey),
    apiKey: slot.apiKey ? MASK : '',
  });
  return {
    chat: redact(settings.chat),
    image: redact(settings.image),
    voice: redact(settings.voice),
    bgm: redact(settings.bgm),
  };
}

export function chatConfigured(settings = loadSettings()) {
  return Boolean(settings.chat?.apiKey && settings.chat?.model);
}

export function settingsFileLocation() {
  return path.resolve(settingsPath());
}
