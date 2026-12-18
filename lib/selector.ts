/**
 * Generation of stable, human-readable locators for a picked element.
 */

const STABLE_ATTRS = [
  'data-testid',
  'data-test-id',
  'data-test',
  'data-cy',
  'data-qa',
  'data-component',
  'data-id',
  'data-name',
  'name',
  'aria-label',
  'placeholder',
  'alt',
  'title',
  'type',
  'href',
] as const;

const UNSTABLE_CLASS_PATTERNS = [
  /^(css|sc|jsx|emotion|styled|makeStyles)-[a-z0-9]{4,}$/i,
  /^[\w-]+__[\w-]+___[\w-]{4,}$/,
  /^[\w-]+_[\w-]+__[a-zA-Z0-9]{4,}$/,
  /^svelte-[a-z0-9]{5,}$/,
  /^v-[a-f0-9]{8}$/,
  /^ng-tns-c\d+/,
  /^_[a-zA-Z0-9]{6,}$/,
];

export function isStableClass(cls: string): boolean {
  if (!cls || cls.length > 60) return false;
  for (let i = 0; i < UNSTABLE_CLASS_PATTERNS.length; i++) {
    if (UNSTABLE_CLASS_PATTERNS[i]!.test(cls)) return false;
  }
  return true;
}

export function partitionClasses(el: Element): { stable: string[]; unstable: string[] } {
  const stable: string[] = [];
  const unstable: string[] = [];
  const list = el.classList;
  for (let i = 0; i < list.length; i++) {
    const cls = list[i]!;
    (isStableClass(cls) ? stable : unstable).push(cls);
  }
  return { stable, unstable };
}

export function stableClasses(el: Element): string[] {
  return partitionClasses(el).stable;
}

const esc = (value: string): string =>
  typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/[^\w-]/g, (c) => `\\${c}`);

const escAttrValue = (value: string): string => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
const tagOf = (el: Element): string => el.localName || el.tagName.toLowerCase();

function rootOf(el: Element): Document | ShadowRoot {
  const root = el.getRootNode();
  return root instanceof ShadowRoot ? root : el.ownerDocument;
}

function isUnique(el: Element, selector: string): boolean {
  try {
    const matches = rootOf(el).querySelectorAll(selector);
    return matches.length === 1 && matches[0] === el;
  } catch {
    return false;
  }
}

function siblingTagPosition(el: Element): { index: number; total: number } {
  const parent = el.parentElement;
  if (!parent) return { index: 1, total: 1 };
  const tag = tagOf(el);
  let index = 0;
  let total = 0;
  const children = parent.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i]!;
    if (tagOf(child) === tag) {
      total++;
      if (child === el) index = total;
    }
  }
  return { index, total };
}

function segmentsFor(el: Element): string[] {
  const tag = tagOf(el);
  const out: string[] = [];

  const id = el.getAttribute('id');
  if (id && /^[A-Za-z][\w:.-]*$/.test(id)) out.push(`#${esc(id)}`);

  for (const attr of STABLE_ATTRS) {
    const value = el.getAttribute(attr);
    if (!value || value.length > 100) continue;
    if ((attr === 'href' || attr === 'title') && value.length > 60) continue;
    out.push(`${tag}[${attr}="${escAttrValue(value)}"]`);
  }

  const classes = stableClasses(el);
  if (classes.length > 0) {
    out.push(tag + classes.slice(0, 3).map((c) => `.${esc(c)}`).join(''));
    if (classes.length > 1) out.push(`${tag}.${esc(classes[0]!)}`);
  }

  const role = el.getAttribute('role');
  if (role) out.push(`${tag}[role="${escAttrValue(role)}"]`);

  out.push(tag);
  return out;
}

function safeMatches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

/** Shortest selector that uniquely identifies `el` within its root. */
export function cssSelectorFor(el: Element): string {
  if (el.nodeType !== Node.ELEMENT_NODE) return '';

  for (const segment of segmentsFor(el)) {
    if (isUnique(el, segment)) return segment;
  }

  const parts: string[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && depth < 12) {
    const candidates = segmentsFor(current);
    let segment = candidates[0] ?? tagOf(current);
    const parent: Element | null = current.parentElement;

    if (parent) {
      const children = parent.children;
      const distinct = candidates.find((c) => {
        let count = 0;
        for (let i = 0; i < children.length; i++) {
          if (safeMatches(children[i]!, c) && ++count > 1) return false;
        }
        return count === 1;
      });
      if (distinct) {
        segment = distinct;
      } else {
        const { index, total } = siblingTagPosition(current);
        const tag = tagOf(current);
        segment = total < 2 ? tag : `${tag}:nth-of-type(${index})`;
      }
    }

    parts.unshift(segment);
    const selector = parts.join(' > ');
    if (isUnique(el, selector)) return selector;

    current = parent;
    depth++;
  }

  return parts.join(' > ');
}

export function xPathFor(el: Element): string {
  const id = el.getAttribute('id');
  if (id && rootOf(el) === el.ownerDocument && isUnique(el, `#${esc(id)}`)) {
    return `//*[@id="${escAttrValue(id)}"]`;
  }

  const parts: string[] = [];
  let current: Element | null = el;

  while (current && current.nodeType === Node.ELEMENT_NODE) {
    const tag = tagOf(current);
    if (!current.parentElement) {
      parts.unshift(`/${tag}`);
      break;
    }
    const { index, total } = siblingTagPosition(current);
    parts.unshift(total > 1 ? `/${tag}[${index}]` : `/${tag}`);
    current = current.parentElement;
  }

  return parts.join('');
}

export function domPathFor(el: Element, maxDepth = 8): string {
  const chain: string[] = [];
  let current: Element | null = el;
  while (current && chain.length < maxDepth) {
    chain.unshift(describeElement(current));
    current = current.parentElement;
  }
  return chain.join(' > ');
}

export function describeElement(el: Element): string {
  const tag = tagOf(el);
  const id = el.getAttribute('id');
  const classes = stableClasses(el).slice(0, 2);
  const testId = el.getAttribute('data-testid') ?? el.getAttribute('data-test-id');

  let label = tag;
  if (id) label += `#${id}`;
  if (classes.length > 0) label += `.${classes.join('.')}`;
  if (testId) label += `[data-testid="${testId}"]`;
  return label;
}
