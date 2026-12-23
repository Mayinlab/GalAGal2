const messagesEl = document.querySelector('#messages');
const bannerEl = document.querySelector('#config-banner');
const projectListEl = document.querySelector('#project-list');
const settingsDialog = document.querySelector('#settings-dialog');
const settingsFields = document.querySelector('#settings-fields');
const chatForm = document.querySelector('#chat-form');
const chatInput = document.querySelector('#chat-input');

const GROUPS = [
  { key: 'chat', title: '对话模型' },
  { key: 'image', title: '图像' },
  { key: 'voice', title: '配音' },
  { key: 'bgm', title: 'BGM' },
];

let state = { settings: null, providers: null, chatConfigured: false, configPrompt: '' };

function addBubble(text, kind, { configPrompt = false } = {}) {
  const bubble = document.createElement('div');
  bubble.className = `bubble ${kind}`;
  bubble.textContent = text;
  if (configPrompt) {
    bubble.dataset.configPrompt = 'true';
  }
  messagesEl.append(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function clearConfigPromptBubbles() {
  for (const bubble of messagesEl.querySelectorAll('[data-config-prompt="true"]')) {
    bubble.remove();
  }
}

function applyConfiguredState(next) {
  state = {
    ...state,
    ...next,
    settings: next.settings ?? state.settings,
    providers: next.providers ?? state.providers,
    chatConfigured: Boolean(next.chatConfigured),
    configPrompt: next.configPrompt ?? state.configPrompt,
  };
  renderBanner();
  if (state.chatConfigured) {
    clearConfigPromptBubbles();
  }
}

function renderBanner() {
  if (state.chatConfigured) {
    bannerEl.classList.add('hidden');
    bannerEl.hidden = true;
    bannerEl.textContent = '';
    return;
  }
  bannerEl.classList.remove('hidden');
  bannerEl.hidden = false;
  bannerEl.textContent = state.configPrompt;
}

function optionList(items, selected) {
  return items.map((item) => `<option value="${item.id}" ${item.id === selected ? 'selected' : ''}>${item.label}</option>`).join('');
}

function renderSettingsForm() {
  settingsFields.innerHTML = GROUPS.map((group) => {
    const slot = state.settings[group.key];
    const providers = state.providers[group.key];
    return `
      <section class="group" data-group="${group.key}">
        <h3>${group.title}</h3>
        <label class="field">供应商
          <select name="${group.key}.provider">${optionList(providers, slot.provider)}</select>
        </label>
        <label class="field">模型
          <input name="${group.key}.model" value="${slot.model || ''}" />
        </label>
        <label class="field">接口地址
          <input name="${group.key}.baseUrl" value="${slot.baseUrl || ''}" placeholder="可留空使用默认地址" />
        </label>
        <label class="field">API key
          <input name="${group.key}.apiKey" type="password" value="${slot.apiKeySet ? '********' : ''}" placeholder="${slot.apiKeySet ? '已保存，留空则保持不变' : '只保存在本机'}" />
        </label>
      </section>
    `;
  }).join('');
}

async function refresh() {
  const settingsRes = await fetch('/api/settings').then((res) => res.json());
  applyConfiguredState(settingsRes.data);
  const projectsRes = await fetch('/api/projects').then((res) => res.json());
  const projects = projectsRes.data?.projects || [];
  projectListEl.innerHTML = projects.length
    ? projects.map((project) => `<li>${project.projectId || project.id || project.name}</li>`).join('')
    : '<li>还没有本地项目</li>';
}

document.querySelector('#open-settings').addEventListener('click', () => {
  renderSettingsForm();
  settingsDialog.showModal();
});

document.querySelector('#save-settings').addEventListener('click', async () => {
  const form = document.querySelector('#settings-form');
  const data = new FormData(form);
  const settings = {};
  for (const group of GROUPS) {
    settings[group.key] = {
      provider: data.get(`${group.key}.provider`),
      model: data.get(`${group.key}.model`),
      baseUrl: data.get(`${group.key}.baseUrl`),
      apiKey: data.get(`${group.key}.apiKey`),
    };
  }
  const saved = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ settings }),
  }).then((res) => res.json());
  if (saved.ok) {
    applyConfiguredState(saved.data);
  }
  settingsDialog.close();
  await refresh();
});

chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  addBubble(message, 'user');
  chatInput.value = '';
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  const payload = await response.json();
  if (!payload.ok) {
    addBubble(payload.error?.message || '生成失败', 'system', {
      configPrompt: payload.error?.code === 'CONFIG_REQUIRED',
    });
    if (payload.error?.code === 'CONFIG_REQUIRED') {
      renderSettingsForm();
      settingsDialog.showModal();
    }
    await refresh();
    return;
  }
  addBubble(payload.data.answer, 'assistant');
  await refresh();
});

await refresh();
if (!state.chatConfigured) {
  addBubble(state.configPrompt, 'system', { configPrompt: true });
}
