import type { Language, OutputModel } from './settings';

export interface Messages {
  popupSubtitle: string;
  pickElementCta: string;
  outputModelLabel: string;
  modelLocator: string;
  modelCompact: string;
  modelFull: string;
  modelDescLocator: string;
  modelDescCompact: string;
  modelDescFull: string;
  globalShortcutLabel: string;
  changeShortcut: string;
  shortcutNotSet: string;
  pageShortcutLabel: string;
  pageShortcutHint: string;
  pageShortcutRecording: string;
  pageShortcutOff: string;
  instantCopyLabel: string;
  instantCopySub: string;
  sourceHintsLabel: string;
  sourceHintsSub: string;
  recentGrabsLabel: string;
  recentEmpty: string;
  reCopy: string;
  copiedShort: string;
  restrictedTabError: string;
  dockPick: string;
  dockGrabbed: string;
  dockUp: string;
  dockDown: string;
  dockClose: string;
  repickTitle: string;
  closeTitle: string;
  metaTag: string;
  metaSelector: string;
  metaText: string;
  metaSource: string;
  addReference: string;
  requestPlaceholder: string;
  requestPlaceholderLocator: string;
  preview: string;
  hidePreview: string;
  copyLocator: string;
  copyCompact: string;
  copyFull: string;
  copied: string;
  copyFailed: string;
  copyImage: string;
  copyImageTitle: string;
  copiedImage: string;
  copiedImageToast: string;
  copyImageFailed: string;
  instantCopiedToast: string;
  refHintBanner: string;
}

const ZH: Messages = {
  popupSubtitle: '高精前端上下文拾取器',
  pickElementCta: '点击开始选择组件',
  outputModelLabel: '输出模型（功能模式）',
  modelLocator: '仅组件名',
  modelCompact: '精简提示',
  modelFull: '完整上下文',
  modelDescLocator: '组件名 + 路径 + Selector + 文本/属性锚点，不带提示词模板',
  modelDescCompact: '适合微小改动的高信噪比提示词',
  modelDescFull: '包含父子 DOM 与样式的完整排查上下文',
  globalShortcutLabel: '全局快捷键',
  changeShortcut: '修改',
  shortcutNotSet: '未设置',
  pageShortcutLabel: '页内热键',
  pageShortcutHint: '点击录制（Back 清除）',
  pageShortcutRecording: '请按下组合键…',
  pageShortcutOff: '已关闭',
  instantCopyLabel: '选中即复制',
  instantCopySub: '点击元素直接复制，跳过弹窗',
  sourceHintsLabel: '框架源码识别',
  sourceHintsSub: '提取 React / Vue / Svelte 路径',
  recentGrabsLabel: '最近抓取记录',
  recentEmpty: '暂无抓取记录，点击上方按钮开始拾取',
  reCopy: '复制',
  copiedShort: '已复制',
  restrictedTabError: '当前页面受浏览器限制，无法注入拾取器',
  dockPick: '拾取',
  dockGrabbed: '当前',
  dockUp: '父级',
  dockDown: '子级',
  dockClose: '退出',
  repickTitle: '重新选择元素',
  closeTitle: '关闭 (Esc)',
  metaTag: '标签',
  metaSelector: '选择器',
  metaText: '文本',
  metaSource: '源码',
  addReference: '添加引用',
  requestPlaceholder: '描述你想怎么改？（支持点击上方 @Ref 标签引用）',
  requestPlaceholderLocator: '可选：补充定位备注，或直接点击下方复制',
  preview: '预览输出',
  hidePreview: '收起预览',
  copyLocator: '复制组件定位',
  copyCompact: '复制精简提示词',
  copyFull: '复制完整提示词',
  copied: '已复制 ✓',
  copyFailed: '复制失败',
  copyImage: '复制图片',
  copyImageTitle: '截取组件 PNG 并复制到剪贴板',
  copiedImage: '已复制 PNG',
  copiedImageToast: '已复制组件图片，可直接 Ctrl+V 粘贴',
  copyImageFailed: '截图失败',
  instantCopiedToast: '已复制组件定位',
  refHintBanner: '正在选择引用组件，按 Esc 返回',
};

const EN: Messages = {
  popupSubtitle: 'Precision UI Context Grabber',
  pickElementCta: 'Pick element on page',
  outputModelLabel: 'Output model',
  modelLocator: 'Locator only',
  modelCompact: 'Compact',
  modelFull: 'Full context',
  modelDescLocator: 'Component name, file path, selector & text/attribute anchor without prompt boilerplate',
  modelDescCompact: 'High-signal prompt tailored for small edits',
  modelDescFull: 'Full DOM, attributes & computed styles for deep debugging',
  globalShortcutLabel: 'Global shortcut',
  changeShortcut: 'Edit',
  shortcutNotSet: 'Not set',
  pageShortcutLabel: 'In-page hotkey',
  pageShortcutHint: 'Click to record (Backspace clears)',
  pageShortcutRecording: 'Press shortcut…',
  pageShortcutOff: 'Disabled',
  instantCopyLabel: 'Instant copy',
  instantCopySub: 'Copy on click without opening popover',
  sourceHintsLabel: 'Framework hints',
  sourceHintsSub: 'Detect React / Vue / Svelte source files',
  recentGrabsLabel: 'Recent grabs',
  recentEmpty: 'No recent grabs yet — start picking above',
  reCopy: 'Copy',
  copiedShort: 'Copied',
  restrictedTabError: 'This page cannot be inspected by browser extensions',
  dockPick: 'Pick',
  dockGrabbed: 'Target',
  dockUp: 'Up',
  dockDown: 'Down',
  dockClose: 'Close',
  repickTitle: 'Pick another element',
  closeTitle: 'Close (Esc)',
  metaTag: 'Tag',
  metaSelector: 'Selector',
  metaText: 'Text',
  metaSource: 'Source',
  addReference: 'Add ref',
  requestPlaceholder: 'What should change? (Click @Ref chips above to cite)',
  requestPlaceholderLocator: 'Optional note, or copy component locator directly',
  preview: 'Preview',
  hidePreview: 'Hide preview',
  copyLocator: 'Copy locator',
  copyCompact: 'Copy compact prompt',
  copyFull: 'Copy full prompt',
  copied: 'Copied ✓',
  copyFailed: 'Copy failed',
  copyImage: 'Copy image',
  copyImageTitle: 'Capture component PNG and copy to clipboard',
  copiedImage: 'Copied PNG',
  copiedImageToast: 'Component image copied — paste with Ctrl+V',
  copyImageFailed: 'Capture failed',
  instantCopiedToast: 'Copied component locator',
  refHintBanner: 'Picking reference element — press Esc to cancel',
};

export const getMessages = (lang: Language): Messages => (lang === 'en' ? EN : ZH);

export function getModelLabel(mode: OutputModel, lang: Language): string {
  const m = getMessages(lang);
  return mode === 'locator' ? m.modelLocator : mode === 'compact' ? m.modelCompact : m.modelFull;
}
