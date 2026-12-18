/**
 * Collects locators, markup, layout, and framework source hints for a picked element.
 */

import { cssSelectorFor, describeElement, domPathFor, partitionClasses, xPathFor } from './selector';

export interface SourceHint {
  framework: string;
  component?: string;
  file?: string;
  line?: number;
}

export interface ElementContext {
  url: string;
  pageTitle: string;
  viewport: { width: number; height: number };
  inIframe: boolean;

  tag: string;
  cssSelector: string;
  xpath: string;
  domPath: string;
  label: string;

  attributes: Record<string, string>;
  unstableClasses: string[];
  text: string;
  outerHTML: string;
  parentHTML: string;
  childSummary: string;

  rect: { x: number; y: number; width: number; height: number };
  styles: Record<string, string>;
  inShadowDom: boolean;
  shadowHostPath: string | null;

  sourceHints: SourceHint[];
  searchHints: string[];
}

const STYLE_PROPS = [
  'display',
  'position',
  'width',
  'height',
  'margin',
  'padding',
  'color',
  'background-color',
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'text-align',
  'border',
  'border-radius',
  'box-shadow',
  'flex-direction',
  'justify-content',
  'align-items',
  'gap',
  'grid-template-columns',
  'opacity',
  'z-index',
];

const hintCache = new WeakMap<Element, SourceHint | null>();

function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max)}\n… [truncated, ${value.length - max} more characters]`;
}

function compactHTML(el: Element, maxTextLength = 120): string {
  const clone = el.cloneNode(true) as Element;
  const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const trimmed = (node.nodeValue ?? '').replace(/\s+/g, ' ');
    node.nodeValue = trimmed.length > maxTextLength ? `${trimmed.slice(0, maxTextLength)}…` : trimmed;
  }
  return clone.outerHTML.replace(/>\s+</g, '>\n<');
}

function shallowHTML(el: Element): string {
  const clone = el.cloneNode(false) as Element;
  const childCount = el.children.length;
  clone.innerHTML = childCount > 0 ? `<!-- ${childCount} child element(s) -->` : '…';
  return clone.outerHTML;
}

function getAttributes(el: Element): Record<string, string> {
  const attrs: Record<string, string> = {};
  const list = el.attributes;
  for (let i = 0; i < list.length; i++) {
    const attr = list[i]!;
    attrs[attr.name] = attr.value.length > 300 ? `${attr.value.slice(0, 300)}…` : attr.value;
  }
  return attrs;
}

function getStyles(el: Element): Record<string, string> {
  const computed = window.getComputedStyle(el);
  const styles: Record<string, string> = {};
  for (const prop of STYLE_PROPS) {
    const value = computed.getPropertyValue(prop).trim();
    if (value && value !== 'none' && value !== 'normal' && value !== 'auto') {
      styles[prop] = value;
    }
  }
  return styles;
}

interface AnyRecord {
  [key: string]: any;
}

function shortenPath(file: string): string {
  const normalized = file.replace(/\\/g, '/');
  const match = normalized.match(/(?:^|\/)((?:src|app|pages|components|lib|routes)\/.*)$/);
  return match?.[1] ?? normalized.split('/').slice(-3).join('/');
}

function reactHints(el: Element): SourceHint[] {
  const record = el as unknown as AnyRecord;
  let fiberKey: string | undefined;
  for (const k of Object.keys(el)) {
    if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) {
      fiberKey = k;
      break;
    }
  }
  if (!fiberKey) return [];

  const hints: SourceHint[] = [];
  let fiber: AnyRecord | null = record[fiberKey];
  let guard = 0;

  while (fiber && guard++ < 40 && hints.length < 4) {
    const type = fiber.type ?? fiber.elementType;
    const component: string | undefined =
      typeof type === 'function'
        ? type.displayName || type.name
        : type && typeof type === 'object'
          ? type.displayName || type.render?.displayName || type.render?.name || type.type?.displayName || type.type?.name
          : undefined;

    const source = fiber._debugSource ?? fiber._debugInfo?.[0];
    const file: string | undefined = source?.fileName;

    if (component && component !== 'Unknown' && !hints.some((h) => h.component === component)) {
      hints.push({ framework: 'React', component, file: file ? shortenPath(file) : undefined, line: source?.lineNumber });
    } else if (file && hints.length === 0) {
      hints.push({ framework: 'React', file: shortenPath(file), line: source?.lineNumber });
    }

    fiber = fiber.return;
  }

  return hints;
}

function vueHints(el: Element): SourceHint[] {
  const node = el as unknown as AnyRecord;
  const hints: SourceHint[] = [];

  let instance: AnyRecord | null = node.__vueParentComponent ?? null;
  let guard = 0;
  while (instance && guard++ < 20 && hints.length < 3) {
    const type = instance.type ?? {};
    const component: string | undefined = type.__name || type.name;
    const file: string | undefined = type.__file;
    if (component || file) {
      hints.push({ framework: 'Vue', component, file: file ? shortenPath(file) : undefined });
    }
    instance = instance.parent;
  }

  if (hints.length === 0 && node.__vue__) {
    const options = node.__vue__.$options ?? {};
    hints.push({
      framework: 'Vue',
      component: options.name,
      file: options.__file ? shortenPath(options.__file) : undefined,
    });
  }

  return hints;
}

function svelteHints(el: Element): SourceHint[] {
  for (let i = 0; i < el.classList.length; i++) {
    const cls = el.classList[i]!;
    if (/^svelte-[a-z0-9]{5,}$/.test(cls)) return [{ framework: 'Svelte', component: `scope class ${cls}` }];
  }
  return [];
}

function angularHints(el: Element): SourceHint[] {
  let contentAttr: string | null = null;
  for (let i = 0; i < el.attributes.length; i++) {
    const name = el.attributes[i]!.name;
    if (name.startsWith('_nghost-')) return [{ framework: 'Angular', component: `component scope ${name}` }];
    if (!contentAttr && name.startsWith('_ngcontent-')) contentAttr = name;
  }
  return contentAttr ? [{ framework: 'Angular', component: `component scope ${contentAttr}` }] : [];
}

function collectSourceHints(el: Element): SourceHint[] {
  const hints: SourceHint[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && depth++ < 4 && hints.length === 0) {
    hints.push(...reactHints(current), ...vueHints(current), ...angularHints(current));
    current = current.parentElement;
  }

  hints.push(...svelteHints(el));
  return hints;
}

function collectSearchHints(el: Element, attrs: Record<string, string>, stableCls: string[], text: string): string[] {
  const hints = new Set<string>();
  if (attrs['id']) hints.add(`id="${attrs['id']}"`);

  for (const key of Object.keys(attrs)) {
    if (key.startsWith('data-') || key === 'aria-label' || key === 'name' || key === 'placeholder') {
      const value = attrs[key];
      if (value && value.length <= 60) hints.add(`${key}="${value}"`);
    }
  }

  for (const cls of stableCls.slice(0, 4)) hints.add(`.${cls}`);
  if (text) hints.add(`"${text.length <= 80 ? text : text.slice(0, 60).trim()}"`);
  if (attrs['href'] && attrs['href'].length <= 80) hints.add(`href="${attrs['href']}"`);
  if (attrs['src'] && attrs['src'].length <= 80) hints.add(`src="${attrs['src']}"`);

  return Array.from(hints).slice(0, 10);
}

export interface BuildContextOptions {
  includeSourceHints?: boolean;
}

/** Cached framework-only hint lookup used on hover without collecting styles/HTML. */
export function peekComponentHint(el: Element): SourceHint | null {
  if (hintCache.has(el)) return hintCache.get(el) ?? null;
  const first = collectSourceHints(el)[0] ?? null;
  hintCache.set(el, first);
  return first;
}

export function buildElementContext(el: Element, options: BuildContextOptions = {}): ElementContext {
  const rect = el.getBoundingClientRect();
  const attributes = getAttributes(el);
  const { stable, unstable } = partitionClasses(el);
  const normalizedText = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const root = el.getRootNode();
  const shadowHost = root instanceof ShadowRoot ? root.host : null;
  const includeSourceHints = options.includeSourceHints !== false;

  const childCount = el.children.length;
  const childLabels: string[] = [];
  for (let i = 0; i < Math.min(childCount, 8); i++) {
    childLabels.push(describeElement(el.children[i]!));
  }
  const childSummary =
    childCount === 0
      ? '(no child elements)'
      : childLabels.join(', ') + (childCount > 8 ? `, … +${childCount - 8} more` : '');

  return {
    url: location.href,
    pageTitle: document.title,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    inIframe: window.top !== window.self,

    tag: el.localName,
    cssSelector: cssSelectorFor(el),
    xpath: xPathFor(el),
    domPath: domPathFor(el),
    label: describeElement(el),

    attributes,
    unstableClasses: unstable,
    text: truncate(normalizedText, 400),
    outerHTML: truncate(compactHTML(el), 4000),
    parentHTML: el.parentElement ? truncate(shallowHTML(el.parentElement), 600) : '(no parent)',
    childSummary,

    rect: {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    },
    styles: getStyles(el),
    inShadowDom: shadowHost !== null,
    shadowHostPath: shadowHost ? domPathFor(shadowHost) : null,

    sourceHints: includeSourceHints ? collectSourceHints(el) : [],
    searchHints: collectSearchHints(el, attributes, stable, normalizedText),
  };
}
