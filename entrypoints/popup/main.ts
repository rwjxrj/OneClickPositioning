import { browser } from 'wxt/browser';
import { getMessages, getModelLabel } from '@/lib/i18n';
import { MESSAGE_TYPES, type ExtensionMessage } from '@/lib/messages';
import {
  DEFAULT_SETTINGS,
  formatShortcutEvent,
  getSettings,
  saveSettings,
  subscribeSettings,
  type ExtensionSettings,
  type OutputModel,
} from '@/lib/settings';

let currentSettings: ExtensionSettings = { ...DEFAULT_SETTINGS };
let recordingHotkey = false;

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const langToggle = el<HTMLButtonElement>('lang-toggle');
const pickNow = el<HTMLButtonElement>('pick-now');
const heroShortcut = el<HTMLElement>('hero-shortcut');
const heroError = el<HTMLDivElement>('hero-error');
const modelDesc = el<HTMLDivElement>('model-desc');
const globalShortcutEl = el<HTMLSpanElement>('global-shortcut');
const editGlobalShortcutBtn = el<HTMLButtonElement>('edit-global-shortcut');
const recordPageShortcutBtn = el<HTMLButtonElement>('record-page-shortcut');
const pageShortcutVal = el<HTMLSpanElement>('page-shortcut-val');
const toggleInstant = el<HTMLButtonElement>('toggle-instant');
const toggleHints = el<HTMLButtonElement>('toggle-hints');
const recentCount = el<HTMLSpanElement>('recent-count');
const recentList = el<HTMLDivElement>('recent-list');
const modelButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.model-pill'));

async function refreshGlobalShortcut(): Promise<void> {
  const m = getMessages(currentSettings.language);
  try {
    const commands = await browser.commands?.getAll();
    const pickCmd = commands?.find((c) => c.name === 'pick-element');
    const keyText = pickCmd?.shortcut?.trim() || m.shortcutNotSet;
    globalShortcutEl.textContent = keyText;
    heroShortcut.textContent = pickCmd?.shortcut?.trim() || 'Alt+Shift+E';
  } catch {
    globalShortcutEl.textContent = 'Alt+Shift+E';
    heroShortcut.textContent = 'Alt+Shift+E';
  }
}

function render(): void {
  const m = getMessages(currentSettings.language);
  document.documentElement.lang = currentSettings.language === 'zh' ? 'zh-CN' : 'en';

  langToggle.textContent = currentSettings.language === 'zh' ? '中文 / EN' : 'EN / 中文';

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as keyof typeof m | undefined;
    if (key && m[key]) node.textContent = m[key];
  });

  modelButtons.forEach((btn) => {
    const active = btn.dataset.model === currentSettings.outputModel;
    btn.dataset.active = String(active);
  });

  if (currentSettings.outputModel === 'locator') modelDesc.textContent = m.modelDescLocator;
  else if (currentSettings.outputModel === 'compact') modelDesc.textContent = m.modelDescCompact;
  else modelDesc.textContent = m.modelDescFull;

  toggleInstant.setAttribute('aria-checked', String(currentSettings.instantCopy));
  toggleHints.setAttribute('aria-checked', String(currentSettings.includeSourceHints));

  recordPageShortcutBtn.dataset.recording = String(recordingHotkey);
  pageShortcutVal.textContent = recordingHotkey
    ? m.pageShortcutRecording
    : currentSettings.pageShortcut || m.pageShortcutOff;

  renderRecentGrabs();
  void refreshGlobalShortcut();
}

function renderRecentGrabs(): void {
  const m = getMessages(currentSettings.language);
  const items = currentSettings.recentGrabs;
  recentCount.textContent = items.length > 0 ? `${items.length}` : '';
  recentList.textContent = '';

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'recent-empty';
    empty.textContent = m.recentEmpty;
    recentList.append(empty);
    return;
  }

  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'recent-item';

    const info = document.createElement('div');
    info.className = 'recent-info';

    const title = document.createElement('div');
    title.className = 'recent-title';
    const fileLoc = item.file ? `${item.file}${item.line ? `:${item.line}` : ''}` : '';
    title.textContent = item.component
      ? fileLoc
        ? `${item.component} (${fileLoc})`
        : item.component
      : item.label;
    title.title = item.output;

    const meta = document.createElement('div');
    meta.className = 'recent-meta';
    meta.textContent = `${getModelLabel(item.mode, currentSettings.language)} · ${item.label}`;

    info.append(title, meta);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'mini-btn';
    copyBtn.textContent = m.reCopy;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(item.output);
        copyBtn.textContent = m.copiedShort;
        window.setTimeout(() => {
          copyBtn.textContent = getMessages(currentSettings.language).reCopy;
        }, 1400);
      } catch {
        // Ignore clipboard rejection.
      }
    });

    row.append(info, copyBtn);
    recentList.append(row);
  }
}

async function updateSettings(patch: Partial<ExtensionSettings>): Promise<void> {
  currentSettings = await saveSettings(patch);
  render();
}

langToggle.addEventListener('click', () => {
  void updateSettings({ language: currentSettings.language === 'zh' ? 'en' : 'zh' });
});

modelButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const model = btn.dataset.model as OutputModel | undefined;
    if (!model || model === currentSettings.outputModel) return;
    void updateSettings({ outputModel: model });
  });
});

toggleInstant.addEventListener('click', () => {
  void updateSettings({ instantCopy: !currentSettings.instantCopy });
});

toggleHints.addEventListener('click', () => {
  void updateSettings({ includeSourceHints: !currentSettings.includeSourceHints });
});

editGlobalShortcutBtn.addEventListener('click', () => {
  const isFirefox = navigator.userAgent.toLowerCase().includes('firefox');
  const url = isFirefox ? 'about:addons' : 'chrome://extensions/shortcuts';
  void browser.tabs.create({ url }).catch(() => undefined);
});

recordPageShortcutBtn.addEventListener('click', () => {
  recordingHotkey = !recordingHotkey;
  render();
});

document.addEventListener('keydown', (event) => {
  if (!recordingHotkey) return;
  event.preventDefault();
  event.stopPropagation();

  if (event.key === 'Escape') {
    recordingHotkey = false;
    render();
    return;
  }

  if (event.key === 'Backspace' || event.key === 'Delete') {
    recordingHotkey = false;
    void updateSettings({ pageShortcut: '' });
    return;
  }

  const shortcut = formatShortcutEvent(event);
  if (!shortcut) return;
  recordingHotkey = false;
  void updateSettings({ pageShortcut: shortcut });
});

pickNow.addEventListener('click', async () => {
  heroError.hidden = true;
  try {
    const started = (await browser.runtime.sendMessage({
      type: MESSAGE_TYPES.startTab,
    } satisfies ExtensionMessage)) as boolean;

    if (started) {
      window.close();
      return;
    }
  } catch {
    // Show restricted page notice below.
  }

  heroError.textContent = getMessages(currentSettings.language).restrictedTabError;
  heroError.hidden = false;
});

async function init(): Promise<void> {
  currentSettings = await getSettings();
  render();
  subscribeSettings((next) => {
    currentSettings = next;
    render();
  });
}

void init();
