/** Renders an ElementContext + user request into locator text or a Markdown prompt. */

import type { ElementContext, SourceHint } from './context';
import type { Language, OutputModel } from './settings';

export type PromptMode = OutputModel;

export interface PromptOptions {
  mode?: PromptMode;
  language?: Language;
  references?: ElementContext[];
}

const section = (title: string, body: string | undefined | null): string =>
  body?.trim() ? `### ${title}\n${body.trim()}\n\n` : '';

function keyValueList(entries: Record<string, string>, limit = 25): string {
  const keys = Object.keys(entries).slice(0, limit);
  return keys.map((key) => `- \`${key}\`: ${entries[key]}`).join('\n');
}

function truncateText(value: string, max: number): string {
  const clean = value.replace(/\n… \[truncated, \d+ more characters\]$/, '').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max)}… [truncated]`;
}

function formatHintLine(hint: SourceHint, lang: Language): string {
  const parts = [hint.framework];
  if (hint.component) parts.push(lang === 'zh' ? `组件 \`${hint.component}\`` : `component \`${hint.component}\``);
  if (hint.file) parts.push(hint.file + (hint.line ? `:${hint.line}` : ''));
  return parts.join(' — ');
}

const ANCHOR_ATTRS = ['aria-label', 'placeholder', 'alt', 'title', 'data-testid'] as const;

/** Visible text (or a semantic attribute for textless elements) that disambiguates the instance. */
function locatorAnchor(context: ElementContext): string {
  const raw = context.text
    .replace(/\n… \[truncated, \d+ more characters\]$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (raw) {
    const text = raw.length > 60 ? `${raw.slice(0, 60)}…` : raw;
    return `"${text.replace(/"/g, '\\"')}"`;
  }
  for (const attr of ANCHOR_ATTRS) {
    const value = context.attributes[attr]?.trim();
    if (value) return `${attr}="${value.replace(/"/g, '\\"')}"`;
  }
  return '';
}

/** Concise one-line locator for the locator-only mode, without prompt boilerplate. */
export function formatElementLocator(context: ElementContext): string {
  const source = context.sourceHints[0];
  const fileLoc = source?.file ? `${source.file}${source.line ? `:${source.line}` : ''}` : '';
  const head = source?.component
    ? fileLoc
      ? `${source.component} (${fileLoc})`
      : `${source.component} [${source.framework}]`
    : fileLoc
      ? `<${context.tag}> (${fileLoc})`
      : `<${context.tag}>`;
  const anchor = locatorAnchor(context);
  return [head, context.cssSelector, anchor].filter(Boolean).join(' · ');
}

const REF_TOKEN_RE = /@Ref\d+/g;

/** Shared by every mode so @Ref definitions sit next to the request that uses them. */
function formatReferences(references: ElementContext[], lang: Language): string {
  if (references.length === 0) return '';
  const lines = references.map((ref, index) => `- @Ref${index + 1}: ${formatElementLocator(ref)}`);
  return [lang === 'zh' ? '## 引用元素' : '## Referenced elements', '', ...lines, ''].join('\n');
}

function formatLocation(context: ElementContext, lang: Language, compact: boolean): string {
  const zh = lang === 'zh';
  const title = context.pageTitle || '(untitled)';
  const lines = compact
    ? [`- ${zh ? '页面' : 'Page'}: ${title} (${context.url})`]
    : [`- ${zh ? '页面' : 'Page'}: ${title}`, `- URL: ${context.url}`];

  if (context.inIframe) lines.push(zh ? '- 位于 iframe 内部。' : '- Inside an iframe.');
  if (context.inShadowDom) {
    lines.push(`${zh ? '- 位于 Shadow Root 内，宿主' : '- Inside shadow root'}: \`${context.shadowHostPath}\``);
  }
  return lines.join('\n');
}

function joinBlocks(blocks: string[]): string {
  return blocks
    .filter((part) => part !== '')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildPrompt(context: ElementContext, request: string, options: PromptOptions = {}): string {
  const mode: PromptMode = options.mode ?? 'compact';
  const lang: Language = options.language ?? 'zh';
  const zh = lang === 'zh';
  const references = options.references ?? [];
  const trimmedRequest = request.trim();
  // Empty request with refs counts too: refs attached but no instruction typed.
  const refOnly = references.length > 0 && trimmedRequest.replace(REF_TOKEN_RE, '').trim() === '';

  if (mode === 'locator') {
    const mainLine = formatElementLocator(context);
    if (references.length === 0 && !trimmedRequest) return mainLine;
    const lines = [`${zh ? '目标' : 'Target'}: ${mainLine}`];
    references.forEach((ref, i) => lines.push(`@Ref${i + 1}: ${formatElementLocator(ref)}`));
    if (refOnly) {
      lines.push(`${zh ? '说明' : 'Note'}: ${zh ? '仅添加了引用元素，未填写修改说明' : 'referenced elements only, no change described'}`);
    } else if (trimmedRequest) {
      lines.push(`${zh ? '说明' : 'Note'}: ${trimmedRequest}`);
    }
    return lines.join('\n');
  }

  const task = trimmedRequest || (zh ? '（请在此描述你想做的修改）' : '(describe the change you want here)');
  const sourceHints = context.sourceHints.map((h) => `- ${formatHintLine(h, lang)}`).join('\n');
  const refsSection = formatReferences(references, lang);
  const refOnlyNotice = zh
    ? '用户仅添加了引用元素，未填写修改说明。请定位目标元素与引用元素的源码位置并确认，不要修改代码。'
    : 'The user only attached referenced elements without describing a change. Locate the target and referenced elements in the source and confirm them; do not edit code.';

  if (mode === 'compact') {
    const locate = [`- CSS selector: \`${context.cssSelector}\``];
    const text = truncateText(context.text, 200);
    if (text) locate.push(`- ${zh ? '可见文本' : 'Visible text'}: ${text}`);

    const searchHints =
      context.sourceHints.length === 0
        ? context.searchHints
            .slice(0, 5)
            .map((h) => `- \`${h}\``)
            .join('\n')
        : '';

    const instructions = refOnly
      ? zh
        ? '1. 优先通过上方源码提示、选择器与搜索文本定位目标元素及引用元素（@RefN）对应的组件或模板代码。\n2. 用户未说明要做的修改，只报告定位结果（文件、组件、行号），等待下一步指令，不要修改代码。'
        : '1. Use the source hints, selector, and visible text above to locate the target and referenced (@RefN) elements in the source.\n2. No change was requested — report where they are (file, component, line) and wait for the next instruction; do not edit code.'
      : zh
        ? '1. 优先通过上方源码提示、选择器与搜索关键字定位对应组件或模板代码（@RefN 引用元素的定义见上方「引用元素」）。\n2. 在源码层面最小化完成修改，保持原有结构与样式规范，避免改动无关代码。'
        : '1. Locate the source code using the source hints, selector, and grep strings above (see "Referenced elements" above for any @RefN).\n2. Apply the requested change at the source level, keeping existing structure and styling conventions without unrelated edits.'

    return joinBlocks([
      refOnly ? (zh ? '# 定位元素' : '# Locate elements') : zh ? '# 修改需求' : '# Requested change',
      '',
      refOnly ? refOnlyNotice : task,
      '',
      refsSection,
      zh ? '## 目标元素' : '## Target element',
      '',
      section(zh ? '位置' : 'Where', formatLocation(context, lang, true)),
      section(zh ? '源码提示' : 'Source hints', sourceHints),
      section(zh ? '定位信息' : 'How to locate it', locate.join('\n')),
      section(zh ? '当前标记' : 'Current markup', '```html\n' + truncateText(context.outerHTML, 800) + '\n```'),
      section(zh ? '代码搜索词' : 'Strings to grep for', searchHints),
      zh ? '## 执行要求' : '## Instructions',
      '',
      instructions,
      '',
    ]);
  }

  const locators = [
    `- CSS selector: \`${context.cssSelector}\``,
    `- XPath: \`${context.xpath}\``,
    `- DOM path: \`${context.domPath}\``,
    `- ${zh ? '渲染盒模型' : 'Rendered box'}: ${context.rect.width}×${context.rect.height}px at (${context.rect.x}, ${context.rect.y}) in ${context.viewport.width}×${context.viewport.height}`,
  ].join('\n');

  const fullInstructions = refOnly
    ? zh
      ? '1. 根据上方源码提示、选择器与搜索关键字定位目标元素及引用元素（@RefN）的源码（渲染 DOM 可能来自组件或模板）。\n2. 报告前先核对属性与可见文本，确保定位的是精确的目标实例。\n3. 用户未说明要做的修改，只报告定位结果（文件、组件、行号），等待下一步指令，不要修改代码。'
      : '1. Find the source that renders the target and referenced (@RefN) elements using the grep strings, selectors, and source hints above — the CSS selector describes the rendered DOM, which may be generated by a component, template, or CMS content.\n2. Confirm the code you found produces these exact elements before reporting.\n3. No change was requested — report the locations (file, component, line) and wait for the next instruction; do not edit code.'
    : zh
      ? '1. 根据上方源码提示、选择器与搜索关键字定位渲染该元素的源码（渲染 DOM 可能来自组件或模板）。\n2. 编辑前先核对属性与可见文本，确保修改的是精确的目标实例。\n3. 在源码层面按既有代码风格与样式体系完成改动，不要擅自引入内联样式或新框架。\n4. 不要修改无关元素，也不要超出需求范围进行重构。\n5. 如无法在代码库中定位，请明确说明已排查的文件而非盲猜修改。'
      : '1. Find the source code that renders this element. Use the grep strings and source hints above rather than guessing — the CSS selector describes the rendered DOM, which may be generated by a component, template, or CMS content.\n2. Confirm the code you found produces this exact element before editing. If the same component renders several instances, use the attributes and visible text above to change only the one described here.\n3. Apply the requested change at the source level. Keep the surrounding structure, class conventions, and styling approach used by the existing code — do not introduce inline styles or a new styling system if the project uses something else.\n4. Do not modify unrelated elements, and do not refactor beyond what the change requires.\n5. If the element cannot be located in the codebase, say so and list the files you checked instead of editing a best guess.'

  return joinBlocks([
    refOnly ? (zh ? '# 定位元素' : '# Locate elements') : zh ? '# 修改需求' : '# Requested change',
    '',
    refOnly ? refOnlyNotice : task,
    '',
    refsSection,
    zh ? '## 目标元素' : '## Target element',
    '',
    refOnly
      ? zh
        ? '以下为目标元素的完整上下文信息；引用元素定义见上方：'
        : 'Full context for the target element below; referenced elements are defined above:'
      : zh
        ? '以下为网页上选中目标元素的完整上下文信息：'
        : 'The change applies to the target element on a live web page, described below.',
    '',
    section(zh ? '所在位置' : 'Where', formatLocation(context, lang, false)),
    section(zh ? '定位信息' : 'How to locate it', locators),
    section(zh ? '当前标记' : 'Current markup', '```html\n' + context.outerHTML + '\n```'),
    section(zh ? '父级元素' : 'Parent element', '```html\n' + context.parentHTML + '\n```'),
    section(zh ? '直接子元素' : 'Direct children', context.childSummary),
    section(zh ? 'HTML 属性' : 'Attributes', keyValueList(context.attributes)),
    section(zh ? '可见文本' : 'Visible text', context.text ? `> ${context.text}` : ''),
    section(zh ? '计算样式' : 'Computed styles (as currently rendered)', keyValueList(context.styles)),
    section(zh ? '框架源码提示' : 'Source hints (from the running framework)', sourceHints),
    section(zh ? '代码库搜索关键字' : 'Strings to grep for in the codebase', context.searchHints.map((h) => `- \`${h}\``).join('\n')),
    zh ? '## 执行要求' : '## Instructions',
    '',
    fullInstructions,
    '',
  ]);
}
