import { browser } from 'wxt/browser';

export type Language = 'zh' | 'en';
export type OutputModel = 'locator' | 'compact' | 'full';

export interface RecentGrab {
  id: string;
  label: string;
  component?: string;
  file?: string;
  line?: number;
  output: string;
  mode: OutputModel;
  timestamp: number;
}

export interface ExtensionSettings {
  language: Language;
  outputModel: OutputModel;
  instantCopy: boolean;
  includeSourceHints: boolean;
  pageShortcut: string;
  recentGrabs: RecentGrab[];
}

const STORAGE_KEY = 'ocp_settings_v1';
const LEGACY_STORAGE_KEY = 'agentgrab_settings_v2';
const MAX_RECENT_GRABS = 5;

export const DEFAULT_SETTINGS: ExtensionSettings = {
  language: 'zh',
  outputModel: 'compact',
  instantCopy: false,
  includeSourceHints: true,
  pageShortcut: 'Alt+G',
  recentGrabs: [],
};

function sanitizeSettings(raw: unknown): ExtensionSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const d = raw as Partial<ExtensionSettings>;
  return {
    language: d.language === 'en' ? 'en' : 'zh',
    outputModel: d.outputModel === 'locator' || d.outputModel === 'compact' || d.outputModel === 'full' ? d.outputModel : DEFAULT_SETTINGS.outputModel,
    instantCopy: typeof d.instantCopy === 'boolean' ? d.instantCopy : DEFAULT_SETTINGS.instantCopy,
    includeSourceHints: typeof d.includeSourceHints === 'boolean' ? d.includeSourceHints : DEFAULT_SETTINGS.includeSourceHints,
    pageShortcut: typeof d.pageShortcut === 'string' ? d.pageShortcut : DEFAULT_SETTINGS.pageShortcut,
    recentGrabs: Array.isArray(d.recentGrabs) ? d.recentGrabs.slice(0, MAX_RECENT_GRABS) : [],
  };
}

export async function getSettings(): Promise<ExtensionSettings> {
  try {
    const result = await browser.storage.local.get([STORAGE_KEY, LEGACY_STORAGE_KEY]);
    return sanitizeSettings(result[STORAGE_KEY] ?? result[LEGACY_STORAGE_KEY]);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(patch: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next: ExtensionSettings = {
    ...current,
    ...patch,
    recentGrabs: (patch.recentGrabs ?? current.recentGrabs).slice(0, MAX_RECENT_GRABS),
  };
  try {
    await browser.storage.local.set({ [STORAGE_KEY]: next });
  } catch {
    // Ignore storage errors on restricted contexts.
  }
  return next;
}

export async function recordRecentGrab(entry: Omit<RecentGrab, 'id' | 'timestamp'>): Promise<ExtensionSettings> {
  const current = await getSettings();
  const nextItem: RecentGrab = {
    ...entry,
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
  };
  const deduped = current.recentGrabs.filter(
    (item) => !(item.output === nextItem.output && item.mode === nextItem.mode),
  );
  return saveSettings({
    recentGrabs: [nextItem, ...deduped].slice(0, MAX_RECENT_GRABS),
  });
}

export function subscribeSettings(listener: (settings: ExtensionSettings) => void): () => void {
  const handler = (changes: Record<string, { newValue?: unknown }>, areaName: string) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
    listener(sanitizeSettings(changes[STORAGE_KEY].newValue));
  };
  browser.storage.onChanged.addListener(handler);
  return () => browser.storage.onChanged.removeListener(handler);
}

const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta']);

/** Format a KeyboardEvent into a normalized shortcut like `Alt+G` or `Ctrl+Shift+K`. */
export function formatShortcutEvent(event: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(event.key) || event.key === 'Escape' || event.key === 'Tab') return null;

  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  if (parts.length === 0) return null;

  parts.push(event.key.length === 1 ? event.key.toUpperCase() : event.key);
  return parts.join('+');
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string): boolean {
  const trimmed = shortcut.trim();
  if (!trimmed) return false;
  const formatted = formatShortcutEvent(event);
  return formatted ? formatted.toLowerCase() === trimmed.toLowerCase() : false;
}
