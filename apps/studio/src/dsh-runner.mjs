import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chatConfigured, loadSettings } from './settings.mjs';
import {
  dshBin,
  dshHome,
  engineApiRoot,
  galagalHome,
  repoRoot,
  studioRoot,
  workspaceRoot,
} from './paths.mjs';

const CONFIG_PROMPT = '还没有保存对话模型的 API key。请先打开本地配置窗口，填写对话模型和密钥。密钥只留在本机，不会写入游戏项目。';

function yamlString(value) {
  return JSON.stringify(String(value ?? ''));
}

function chatRoute(settings) {
  const provider = settings.chat.provider || 'deepseek';
  if (provider === 'deepseek') {
    return {
      provider: 'deepseek-official',
      model: settings.chat.model || 'deepseek-flash',
      env: {
        DEEPSEEK_API_KEY: settings.chat.apiKey,
        ...(settings.chat.baseUrl ? { DEEPSEEK_BASE_URL: settings.chat.baseUrl.replace(/\/$/, '') } : {}),
      },
      patch: '',
    };
  }

  const baseUrl = settings.chat.baseUrl
    || (provider === 'openai' ? 'https://api.openai.com/v1' : '');
  return {
    provider: 'galagal-chat',
    model: settings.chat.model || 'galagal-chat',
    env: {
      GALAGAL_CHAT_API_KEY: settings.chat.apiKey,
    },
    patch: `
- id: llm-pi-ai
  config:
    providers:
      galagal-chat:
        apiKeyEnv: GALAGAL_CHAT_API_KEY
        api: openai-completions
        baseURL: ${yamlString(baseUrl)}
        compat:
          maxTokensField: max_tokens
        models:
          - id: ${yamlString(settings.chat.model || 'galagal-chat')}
`,
  };
}

export function writeRuntimePatch(settings) {
  const home = galagalHome();
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const pluginPath = path.join(studioRoot(), 'dsh', 'plugin', 'galagal-engine.mjs');
  const skillDir = path.join(studioRoot(), 'skills');
  const mcpBin = path.join(engineApiRoot(), 'bin', 'mcp.js');
  const route = chatRoute(settings);
  const patchPath = path.join(home, 'dsh-runtime.patch.yml');
  const body = `# Generated at runtime. Contains no API keys.
- id: agent-default-model
  config:
    provider: ${route.provider}
    model: ${yamlString(route.model)}

- id: skill-filesystem
  config:
    customSkillDirs:
      - ${yamlString(skillDir)}

- id: system-prompt
  config:
    personaPrefix: >-
      You are GalAGal, a local visual-novel studio assistant.
      Create and edit games only through GalAGal engine tools or mcp__galagal__ tools.
      Never write API keys into project files.

${route.patch}

- insert:
    - id: galagal-engine
      name: ${yamlString(pluginPath)}

    - id: mcp-galagal
      name: '@deepseek-ai/dsh-mcp-client'
      config:
        serverName: galagal
        transport: stdio
        command: ${yamlString(process.execPath)}
        args:
          - ${yamlString(mcpBin)}
        env:
          GALAGAL_WORKSPACE: ${yamlString(workspaceRoot())}
        cwd: ${yamlString(repoRoot())}
        failOnStartupError: true
`;
  fs.writeFileSync(patchPath, body, { mode: 0o600 });
  return { patchPath, route };
}

function collectJsonEvents(stdout) {
  return stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return { type: 'text', text: line };
      }
    });
}

export async function runDialogTurn(message) {
  const settings = loadSettings();
  if (!chatConfigured(settings)) {
    return {
      ok: false,
      error: { code: 'CONFIG_REQUIRED', message: CONFIG_PROMPT },
    };
  }

  const text = String(message || '').trim();
  if (!text) {
    return { ok: false, error: { code: 'INVALID_ARGUMENT', message: '请输入要让对话框执行的内容。' } };
  }

  fs.mkdirSync(workspaceRoot(), { recursive: true });
  fs.mkdirSync(dshHome(), { recursive: true, mode: 0o700 });
  const { patchPath, route } = writeRuntimePatch(settings);
  const bin = dshBin();
  if (!fs.existsSync(bin)) {
    return {
      ok: false,
      error: { code: 'DSH_MISSING', message: '未找到钉住的 DSH。请在 apps/studio 运行 npm install。' },
    };
  }

  const env = {
    ...process.env,
    ...route.env,
    DSH_HOME: dshHome(),
    GALAGAL_HOME: galagalHome(),
    GALAGAL_WORKSPACE: workspaceRoot(),
    GALAGAL_ENGINE_API: engineApiRoot(),
  };

  const args = [
    '--profile', 'headless',
    '--patch', patchPath,
    '--json',
    '--permission-mode', 'workspace-write',
    '--approval-policy', 'never',
    '--add-dir', workspaceRoot(),
    text,
  ];

  const result = await new Promise((resolve) => {
    const child = spawn(bin, args, {
      cwd: workspaceRoot(),
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
    }, Number(process.env.GALAGAL_DSH_TIMEOUT_MS || 180000));
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });

  const events = collectJsonEvents(result.stdout);
  const finalEvent = [...events].reverse().find((event) => event.type === 'final');
  const toolCalls = events.filter((event) => event.type === 'tool_call');
  const answer = finalEvent?.text || finalEvent?.output || events.filter((event) => event.type === 'text').map((event) => event.text).join('\n');

  if (result.code !== 0 && !answer) {
    const missing = /MISSING_CREDENTIAL|CONFIG_REQUIRED|api key/i.test(result.stderr);
    return {
      ok: false,
      error: {
        code: missing ? 'CONFIG_REQUIRED' : 'DSH_FAILED',
        message: missing ? CONFIG_PROMPT : (result.stderr.trim() || 'DSH 运行失败。'),
      },
      details: { stderr: result.stderr, events },
    };
  }

  return {
    ok: true,
    data: {
      answer: answer || 'DSH 已完成，但没有返回文本。',
      toolCalls: toolCalls.map((event) => event.name || event.tool || event.data?.name).filter(Boolean),
      events,
    },
  };
}

export { CONFIG_PROMPT };
