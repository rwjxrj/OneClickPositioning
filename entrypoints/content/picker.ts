import { browser } from 'wxt/browser';
import { buildElementContext, peekComponentHint, type ElementContext } from '@/lib/context';
import { getMessages, getModelLabel } from '@/lib/i18n';
import { MESSAGE_TYPES, type ExtensionMessage } from '@/lib/messages';
import { buildPrompt, formatElementLocator } from '@/lib/prompt';
import { describeElement } from '@/lib/selector';
import {
  DEFAULT_SETTINGS,
  recordRecentGrab,
  saveSettings,
  type ExtensionSettings,
  type OutputModel,
} from '@/lib/settings';
import { PAGE_STYLES, PICKER_STYLES } from './styles';

type Mode = 'idle' | 'picking' | 'editing';

const HOST_TAG = 'ocp-overlay';
const PICKING_CLASS = 'ocp-picking';
const BLOCKED_EVENTS = ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'pointerdown', 'pointerup'] as const;
const SKIP_TAGS = new Set(['script', 'style', 'link', 'iframe', 'object', 'embed', 'noscript']);
const MODEL_CYCLE: OutputModel[] = ['locator', 'compact', 'full'];

const CLONE_PROPS = [
  'display', 'position', 'box-sizing', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'margin', 'padding', 'color', 'background-color', 'background-image', 'background-size', 'background-position',
  'background-repeat', 'background-origin', 'background-clip', 'font-family', 'font-size', 'font-weight', 'font-style',
  'line-height', 'letter-spacing', 'text-align', 'text-decoration-line', 'text-transform', 'white-space',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'box-shadow', 'opacity',
  'overflow', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'flex',
  'grid-template-columns', 'grid-template-rows', 'object-fit', 'vertical-align', 'list-style-type',
] as const;

const POPOVER_HTML = /* html */ `
<div class="pop-head">
  <button type="button" class="icon-btn" data-ref="repick" aria-label="Pick another">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
  </button>
  <div class="pop-identity"><span class="fw-pill" data-ref="target"></span></div>
  <button type="button" class="icon-btn" data-ref="close" aria-label="Close">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
  </button>
</div>
<div class="stage-wrap">
  <div class="stage" data-ref="stage"></div>
  <div class="stage-flash" data-ref="stage-flash" aria-hidden="true"></div>
  <button type="button" class="stage-copy-btn" data-ref="copy-image">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
    <span data-ref="copy-image-label"></span>
  </button>
  <span class="stage-dims" data-ref="stage-dims" aria-hidden="true"></span>
</div>
<div class="bento-meta">
  <div class="bento-cell"><div class="bento-k" data-ref="k-tag"></div><div class="bento-v" data-ref="tag"></div></div>
  <div class="bento-cell"><div class="bento-k" data-ref="k-selector"></div><div class="bento-v" data-ref="selector"></div></div>
  <div class="bento-cell"><div class="bento-k" data-ref="k-text"></div><div class="bento-v" data-ref="text"></div></div>
  <div class="bento-cell"><div class="bento-k" data-ref="k-source"></div><div class="bento-v" data-ref="hint"></div></div>
</div>
<div class="mode-pills" role="group" aria-label="Output model">
  <button type="button" class="mode-btn" data-ref="mode-locator" data-mode="locator"></button>
  <button type="button" class="mode-btn" data-ref="mode-compact" data-mode="compact"></button>
  <button type="button" class="mode-btn" data-ref="mode-full" data-mode="full"></button>
</div>
<div class="ref-section" data-ref="ref-section">
  <button type="button" class="pill-btn" data-ref="add-ref">
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
    <span data-ref="add-ref-label"></span>
  </button>
</div>
<textarea id="ocp-request" data-ref="request" spellcheck="true" rows="2"></textarea>
<div class="actions">
  <button type="button" class="action action-soft" data-ref="preview-toggle">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>
    <span data-ref="preview-label"></span>
  </button>
  <button type="button" class="action action-primary" data-ref="copy">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
    <span data-ref="copy-label"></span>
  </button>
</div>
<pre class="preview" data-ref="preview" hidden></pre>
`;

const DOCK_HTML = /* html */ `
<button type="button" class="dock-btn" data-ref="tool-pick">
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/></svg>
</button>
<button type="button" class="dock-btn" data-ref="tool-grab" disabled>
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>
</button>
<button type="button" class="dock-mode-btn" data-ref="dock-mode"></button>
<button type="button" class="dock-btn" data-ref="dock-close">
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
</button>
`;

interface PopoverRefs {
  target: HTMLSpanElement;
  tag: HTMLDivElement;
  text: HTMLDivElement;
  selector: HTMLDivElement;
  hint: HTMLDivElement;
  stage: HTMLDivElement;
  stageFlash: HTMLDivElement;
  stageCopyButton: HTMLButtonElement;
  stageCopyLabel: HTMLSpanElement;
  stageDims: HTMLSpanElement;
  request: HTMLTextAreaElement;
  copyButton: HTMLButtonElement;
  copyLabel: HTMLSpanElement;
  repickButton: HTMLButtonElement;
  closeButton: HTMLButtonElement;
  previewToggle: HTMLButtonElement;
  previewLabel: HTMLSpanElement;
  preview: HTMLPreElement;
  addRefButton: HTMLButtonElement;
  addRefLabel: HTMLSpanElement;
  refSection: HTMLDivElement;
  modeLocator: HTMLButtonElement;
  modeCompact: HTMLButtonElement;
  modeFull: HTMLButtonElement;
  kTag: HTMLDivElement;
  kSelector: HTMLDivElement;
  kText: HTMLDivElement;
  kSource: HTMLDivElement;
}

export class ElementPicker {
  private readonly frameToken: string;
  private readonly isTopFrame = window.top === window.self;

  private mode: Mode = 'idle';
  private settings: ExtensionSettings = { ...DEFAULT_SETTINGS };
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private pageStyle: HTMLStyleElement | null = null;

  private spotlight: HTMLDivElement | null = null;
  private badge: HTMLDivElement | null = null;
  private banner: HTMLDivElement | null = null;
  private dockAnchor: HTMLDivElement | null = null;
  private toolbar: HTMLDivElement | null = null;
  private navPill: HTMLDivElement | null = null;
  private popover: HTMLDivElement | null = null;
  private popRefs: PopoverRefs | null = null;

  private hovered: Element | null = null;
  private selected: Element | null = null;
  private context: ElementContext | null = null;
  private references: ElementContext[] = [];
  private pickingReference = false;
  private descendTrail: Element[] = [];

  private pendingHover: Element | null = null;
  private hoverRafId: number | null = null;
  private viewportRafId: number | null = null;
  private copyResetTimer: number | null = null;
  private copyImageResetTimer: number | null = null;
  private bannerTimer: number | null = null;
  private isCapturingImage = false;

  onEnded: (() => void) | null = null;

  constructor(frameToken: string) {
    this.frameToken = frameToken;
  }

  get isActive(): boolean {
    return this.mode !== 'idle';
  }

  get token(): string {
    return this.frameToken;
  }

  applySettings(next: ExtensionSettings): void {
    const hintsChanged = this.settings.includeSourceHints !== next.includeSourceHints;
    this.settings = next;
    if (this.mode === 'idle') return;
    this.syncDockLabels();

    if (this.mode === 'editing' && this.selected?.isConnected) {
      if (hintsChanged) {
        this.context = buildElementContext(this.selected, { includeSourceHints: next.includeSourceHints });
      }
      this.syncPopoverLocalizedText();
      this.refreshPreview();
    }
  }

  start(): void {
    this.teardown();
    this.mount();
    this.mode = 'picking';
    this.setPageCursor(true);
    this.bindPickingEvents();
    if (this.dockAnchor) this.dockAnchor.hidden = !this.isTopFrame;
    this.setTools('picking');
    this.syncDockLabels();
  }

  stop(): void {
    this.teardown();
  }

  private teardown(): void {
    this.unbindPickingEvents();
    window.removeEventListener('scroll', this.onViewportChange, true);
    window.removeEventListener('resize', this.onViewportChange);
    document.removeEventListener('keydown', this.onKeyDown, true);

    if (this.hoverRafId !== null) cancelAnimationFrame(this.hoverRafId);
    if (this.viewportRafId !== null) cancelAnimationFrame(this.viewportRafId);
    if (this.copyResetTimer !== null) clearTimeout(this.copyResetTimer);
    if (this.copyImageResetTimer !== null) clearTimeout(this.copyImageResetTimer);
    if (this.bannerTimer !== null) clearTimeout(this.bannerTimer);
    this.hoverRafId = null;
    this.viewportRafId = null;
    this.copyResetTimer = null;
    this.copyImageResetTimer = null;
    this.bannerTimer = null;
    this.isCapturingImage = false;

    this.setPageCursor(false);
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.spotlight = null;
    this.badge = null;
    this.banner = null;
    this.dockAnchor = null;
    this.toolbar = null;
    this.navPill = null;
    this.popover = null;
    this.popRefs = null;
    this.hovered = null;
    this.pendingHover = null;
    this.selected = null;
    this.context = null;
    this.references = [];
    this.pickingReference = false;
    this.descendTrail = [];
    this.mode = 'idle';
  }

  private mount(): void {
    const host = document.createElement(HOST_TAG);
    host.setAttribute('data-ocp', '');
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = PICKER_STYLES;
    shadow.append(style);

    const spotlight = document.createElement('div');
    spotlight.className = 'spotlight';
    spotlight.hidden = true;

    const badge = document.createElement('div');
    badge.className = 'badge';
    badge.hidden = true;

    const banner = document.createElement('div');
    banner.className = 'banner';
    banner.hidden = true;

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    toolbar.innerHTML = DOCK_HTML;

    toolbar.querySelector('[data-ref="tool-pick"]')?.addEventListener('click', () => {
      if (this.mode === 'editing') this.start();
    });
    toolbar.querySelector('[data-ref="tool-grab"]')?.addEventListener('click', () => {
      this.popRefs?.request.focus();
    });
    toolbar.querySelector('[data-ref="dock-mode"]')?.addEventListener('click', () => {
      const idx = MODEL_CYCLE.indexOf(this.settings.outputModel);
      this.setOutputModel(MODEL_CYCLE[(idx + 1) % MODEL_CYCLE.length] ?? 'compact');
    });
    toolbar.querySelector('[data-ref="dock-close"]')?.addEventListener('click', () => this.finish());

    const dockAnchor = document.createElement('div');
    dockAnchor.className = 'dock-anchor';
    dockAnchor.append(toolbar);

    const navPill = document.createElement('div');
    navPill.className = 'nav-pill';
    navPill.hidden = true;
    navPill.innerHTML = /* html */ `
      <button type="button" class="nav-btn" data-ref="step-outer">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>
        <span data-ref="nav-up-label"></span>
      </button>
      <button type="button" class="nav-btn" data-ref="step-inner">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>
        <span data-ref="nav-down-label"></span>
      </button>
    `;
    navPill.querySelector('[data-ref="step-outer"]')?.addEventListener('click', () => this.stepOuter());
    navPill.querySelector('[data-ref="step-inner"]')?.addEventListener('click', () => this.stepInner());
    dockAnchor.append(navPill);

    shadow.append(spotlight, badge, banner, dockAnchor);
    document.documentElement.append(host);

    this.host = host;
    this.shadow = shadow;
    this.spotlight = spotlight;
    this.badge = badge;
    this.banner = banner;
    this.dockAnchor = dockAnchor;
    this.toolbar = toolbar;
    this.navPill = navPill;

    document.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('scroll', this.onViewportChange, true);
    window.addEventListener('resize', this.onViewportChange);
  }

  private setOutputModel(model: OutputModel): void {
    this.settings = { ...this.settings, outputModel: model };
    void saveSettings({ outputModel: model });
    this.syncDockLabels();
    if (this.mode === 'editing') {
      this.syncPopoverLocalizedText();
      this.refreshPreview();
    }
  }

  private syncDockLabels(): void {
    const m = getMessages(this.settings.language);
    if (this.toolbar) {
      const pick = this.toolbar.querySelector<HTMLButtonElement>('[data-ref="tool-pick"]');
      const grab = this.toolbar.querySelector<HTMLButtonElement>('[data-ref="tool-grab"]');
      const mode = this.toolbar.querySelector<HTMLButtonElement>('[data-ref="dock-mode"]');
      const close = this.toolbar.querySelector<HTMLButtonElement>('[data-ref="dock-close"]');
      if (pick) {
        pick.title = m.dockPick;
        pick.setAttribute('aria-label', m.dockPick);
      }
      if (grab) {
        grab.title = m.dockGrabbed;
        grab.setAttribute('aria-label', m.dockGrabbed);
      }
      if (mode) mode.textContent = getModelLabel(this.settings.outputModel, this.settings.language);
      if (close) {
        close.title = m.closeTitle;
        close.setAttribute('aria-label', m.dockClose);
      }
    }
    if (this.navPill) {
      const up = this.navPill.querySelector<HTMLSpanElement>('[data-ref="nav-up-label"]');
      const down = this.navPill.querySelector<HTMLSpanElement>('[data-ref="nav-down-label"]');
      if (up) up.textContent = m.dockUp;
      if (down) down.textContent = m.dockDown;
    }
  }

  private showBanner(text: string, options: { isToast?: boolean; autoHideMs?: number } = {}): void {
    if (!this.banner) return;
    if (this.bannerTimer !== null) {
      clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    this.banner.textContent = text;
    this.banner.classList.toggle('is-toast', Boolean(options.isToast));
    this.banner.hidden = false;

    if (options.autoHideMs) {
      this.bannerTimer = window.setTimeout(() => {
        if (this.banner) this.banner.hidden = true;
      }, options.autoHideMs);
    }
  }

  private hideBanner(): void {
    if (this.bannerTimer !== null) {
      clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    if (this.banner) this.banner.hidden = true;
  }

  private setPageCursor(active: boolean): void {
    const root = document.documentElement;
    if (active) {
      root.classList.add(PICKING_CLASS);
      if (!this.pageStyle) {
        this.pageStyle = document.createElement('style');
        this.pageStyle.setAttribute('data-ocp', '');
        this.pageStyle.textContent = PAGE_STYLES;
      }
      (document.head ?? root).append(this.pageStyle);
    } else {
      root.classList.remove(PICKING_CLASS);
      this.pageStyle?.remove();
    }
  }

  private bindPickingEvents(): void {
    window.addEventListener('mousemove', this.onMouseMove, true);
    for (const type of BLOCKED_EVENTS) window.addEventListener(type, this.onBlockedEvent, true);
  }

  private unbindPickingEvents(): void {
    window.removeEventListener('mousemove', this.onMouseMove, true);
    for (const type of BLOCKED_EVENTS) window.removeEventListener(type, this.onBlockedEvent, true);
  }

  private resolveTarget(event: Event): Element | null {
    const path = event.composedPath();
    for (const node of path) {
      if (node === this.host) return null;
      if (node instanceof Element) return node;
    }
    return event.target instanceof Element ? event.target : null;
  }

  private onMouseMove = (event: MouseEvent): void => {
    if (this.mode !== 'picking') return;
    const target = this.resolveTarget(event);
    if (!target || target === this.hovered) return;
    this.pendingHover = target;
    if (this.hoverRafId !== null) return;
    this.hoverRafId = requestAnimationFrame(() => {
      this.hoverRafId = null;
      const next = this.pendingHover;
      this.pendingHover = null;
      if (this.mode === 'picking' && next && next !== this.hovered && next.isConnected) {
        this.descendTrail = [];
        this.setHovered(next);
      }
    });
  };

  private onBlockedEvent = (event: Event): void => {
    if (this.mode !== 'picking') return;
    if (this.host && event.composedPath().includes(this.host)) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    if (event.type === 'click') {
      const target = this.hovered ?? this.resolveTarget(event);
      if (target && target.isConnected) void this.select(target);
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.mode === 'idle') return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (this.pickingReference) this.cancelReferencePick();
      else this.finish();
      return;
    }

    if (this.mode === 'editing') {
      if (!this.isTextEntryTarget(event)) {
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          this.stepOuter();
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          this.stepInner();
        }
      }
      return;
    }

    if (this.mode !== 'picking') return;

    if (event.key === 'ArrowUp' && this.hovered?.parentElement) {
      event.preventDefault();
      this.descendTrail.push(this.hovered);
      this.setHovered(this.hovered.parentElement);
    } else if (event.key === 'ArrowDown') {
      const child = this.descendTrail.pop();
      if (child?.isConnected) {
        event.preventDefault();
        this.setHovered(child);
      }
    } else if (event.key === 'Enter' && this.hovered?.isConnected) {
      event.preventDefault();
      void this.select(this.hovered);
    }
  };

  private isTextEntryTarget(event: KeyboardEvent): boolean {
    const target = event.target;
    if (!(target instanceof Element)) return false;
    return target.localName === 'textarea' || target.localName === 'input' || (target as HTMLElement).isContentEditable;
  }

  private setHovered(el: Element): void {
    this.hovered = el;
    this.paintHighlight(el, false);
  }

  private onViewportChange = (): void => {
    if (this.viewportRafId !== null) return;
    this.viewportRafId = requestAnimationFrame(() => {
      this.viewportRafId = null;
      if (this.mode === 'picking' && this.hovered) {
        if (this.hovered.isConnected) this.paintHighlight(this.hovered, false);
        else this.hideHighlight();
      } else if (this.mode === 'editing' && this.selected) {
        if (this.selected.isConnected) this.paintHighlight(this.selected, true);
        else this.hideHighlight();
      }
    });
  };

  private hideHighlight(): void {
    if (this.spotlight) this.spotlight.hidden = true;
    if (this.badge) this.badge.hidden = true;
  }

  private paintHighlight(el: Element, locked: boolean): void {
    const { spotlight, badge } = this;
    if (!spotlight || !badge || !el.isConnected) return;

    // Phase 1: Pure DOM reads (no writes yet).
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const hint = this.settings.includeSourceHints ? peekComponentHint(el) : null;
    const desc = describeElement(el);

    const frag = document.createDocumentFragment();
    if (this.pickingReference && !locked) {
      const refPrefix = document.createElement('span');
      refPrefix.className = 'ref-prefix';
      refPrefix.textContent = `@Ref${this.references.length + 1}  `;
      frag.append(refPrefix);
    }
    if (hint?.component) {
      const comp = document.createElement('span');
      comp.className = 'comp';
      comp.textContent = `<${hint.component} /> · `;
      frag.append(comp);
    }
    frag.append(desc);
    const dims = document.createElement('span');
    dims.className = 'dim';
    dims.textContent = `  ${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    frag.append(dims);

    // Estimate badge width to avoid forced synchronous layout via offsetWidth; clamp to max-width.
    const charCount = (frag.textContent ?? '').length;
    const estBadgeW = Math.min(charCount * 7.2 + 20, Math.min(480, vw * 0.9));
    const badgeH = 24;
    const badgeY = Math.max(4, rect.top > badgeH + 6 ? rect.top - badgeH - 4 : Math.min(rect.bottom + 4, vh - badgeH - 4));
    const badgeX = Math.min(Math.max(4, rect.left), Math.max(4, vw - estBadgeW - 8));

    // Phase 2: Pure DOM writes (GPU transform positioning).
    spotlight.hidden = false;
    spotlight.dataset.locked = String(locked);
    spotlight.dataset.refMode = String(this.pickingReference && !locked);
    spotlight.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    spotlight.style.width = `${rect.width}px`;
    spotlight.style.height = `${rect.height}px`;

    badge.hidden = false;
    badge.dataset.locked = String(locked);
    badge.textContent = '';
    badge.append(frag);
    badge.style.transform = `translate3d(${badgeX}px, ${badgeY}px, 0)`;
  }

  private outerElement(): Element | null {
    const parent = this.selected?.isConnected ? this.selected.parentElement : null;
    return parent && parent !== this.host ? parent : null;
  }

  private innerElement(): Element | null {
    const selected = this.selected;
    if (!selected?.isConnected) return null;
    const fromTrail = this.descendTrail[this.descendTrail.length - 1];
    if (fromTrail?.isConnected && fromTrail.parentElement === selected) return fromTrail;
    for (let i = 0; i < selected.children.length; i++) {
      const child = selected.children[i]!;
      if (child !== this.host && !SKIP_TAGS.has(child.localName)) return child;
    }
    return null;
  }

  private stepOuter(): void {
    if (this.mode !== 'editing' || !this.selected) return;
    const parent = this.outerElement();
    if (!parent) return;
    this.descendTrail.push(this.selected);
    this.reselect(parent);
  }

  private stepInner(): void {
    if (this.mode !== 'editing' || !this.selected) return;
    const child = this.innerElement();
    if (!child) return;
    if (this.descendTrail[this.descendTrail.length - 1] === child) this.descendTrail.pop();
    this.reselect(child);
  }

  private reselect(el: Element): void {
    if (!this.shadow || !el.isConnected) return;
    this.selected = el;
    this.hovered = null;
    this.context = buildElementContext(el, { includeSourceHints: this.settings.includeSourceHints });
    this.paintHighlight(el, true);
    this.renderPopover({ focus: false });
    this.refreshPreview();
    this.setTools('editing');
  }

  private async select(el: Element): Promise<void> {
    if (this.pickingReference) {
      this.completeReferencePick(el);
      return;
    }

    const ctx = buildElementContext(el, { includeSourceHints: this.settings.includeSourceHints });
    if (this.settings.instantCopy) {
      const output = buildPrompt(ctx, '', { mode: this.settings.outputModel, language: this.settings.language });
      if (await writeToClipboard(output)) {
        this.saveToHistory(ctx, output);
        const m = getMessages(this.settings.language);
        this.showBanner(`✓ ${m.instantCopiedToast}: ${formatElementLocator(ctx)}`, { isToast: true, autoHideMs: 2000 });
        return;
      }
    }

    this.unbindPickingEvents();
    this.setPageCursor(false);
    this.hideBanner();
    this.mode = 'editing';
    this.selected = el;
    this.hovered = null;
    this.references = [];
    this.context = ctx;

    this.paintHighlight(el, true);
    this.renderPopover();
    this.setTools('editing');
    this.onEnded?.();
  }

  private startReferencePick(): void {
    if (!this.popover || !this.selected) return;
    this.pickingReference = true;
    this.popover.hidden = true;
    this.mode = 'picking';
    this.hovered = null;
    this.descendTrail = [];
    this.setPageCursor(true);
    this.bindPickingEvents();
    this.setTools('picking');
    this.showBanner(getMessages(this.settings.language).refHintBanner);
  }

  private cancelReferencePick(): void {
    this.pickingReference = false;
    this.unbindPickingEvents();
    this.setPageCursor(false);
    this.hideBanner();
    this.mode = 'editing';
    this.hovered = null;
    if (this.selected?.isConnected) this.paintHighlight(this.selected, true);
    else this.hideHighlight();

    if (this.popover) {
      this.popover.hidden = false;
      this.popRefs?.request.focus();
    }
    this.setTools('editing');
  }

  private completeReferencePick(el: Element): void {
    if (el !== this.selected) {
      const refCtx = buildElementContext(el, { includeSourceHints: this.settings.includeSourceHints });
      if (!this.references.some((r) => r.cssSelector === refCtx.cssSelector && r.domPath === refCtx.domPath)) {
        this.references.push(refCtx);
      }
    }
    this.cancelReferencePick();
    this.renderRefChips();
    this.refreshPreview();
  }

  private ensurePopover(): PopoverRefs | null {
    if (this.popRefs && this.popover) return this.popRefs;
    if (!this.shadow) return null;

    const popover = document.createElement('div');
    popover.className = 'popover';
    popover.innerHTML = POPOVER_HTML;
    this.shadow.append(popover);
    this.popover = popover;

    const q = <T extends HTMLElement>(name: string): T => popover.querySelector(`[data-ref="${name}"]`) as T;
    const refs: PopoverRefs = {
      target: q('target'),
      tag: q('tag'),
      text: q('text'),
      selector: q('selector'),
      hint: q('hint'),
      stage: q('stage'),
      stageFlash: q('stage-flash'),
      stageCopyButton: q('copy-image'),
      stageCopyLabel: q('copy-image-label'),
      stageDims: q('stage-dims'),
      request: q('request'),
      copyButton: q('copy'),
      copyLabel: q('copy-label'),
      repickButton: q('repick'),
      closeButton: q('close'),
      previewToggle: q('preview-toggle'),
      previewLabel: q('preview-label'),
      preview: q('preview'),
      addRefButton: q('add-ref'),
      addRefLabel: q('add-ref-label'),
      refSection: q('ref-section'),
      modeLocator: q('mode-locator'),
      modeCompact: q('mode-compact'),
      modeFull: q('mode-full'),
      kTag: q('k-tag'),
      kSelector: q('k-selector'),
      kText: q('k-text'),
      kSource: q('k-source'),
    };
    this.popRefs = refs;

    refs.modeLocator.addEventListener('click', () => this.setOutputModel('locator'));
    refs.modeCompact.addEventListener('click', () => this.setOutputModel('compact'));
    refs.modeFull.addEventListener('click', () => this.setOutputModel('full'));
    refs.addRefButton.addEventListener('click', () => this.startReferencePick());
    refs.request.addEventListener('input', () => this.refreshPreview());
    refs.request.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        void this.copy(refs.request.value, refs.copyButton);
      }
    });
    refs.copyButton.addEventListener('click', () => void this.copy(refs.request.value, refs.copyButton));
    refs.stageCopyButton.addEventListener('click', () => void this.copyImage(refs.stageCopyButton));
    refs.repickButton.addEventListener('click', () => this.start());
    refs.closeButton.addEventListener('click', () => this.finish());
    refs.previewToggle.addEventListener('click', () => {
      refs.preview.hidden = !refs.preview.hidden;
      if (refs.preview.hidden) delete refs.previewToggle.dataset.active;
      else refs.previewToggle.dataset.active = 'true';
      this.syncPopoverLocalizedText();
      this.refreshPreview();
    });

    return refs;
  }

  private renderPopover(options: { focus?: boolean } = {}): void {
    const context = this.context;
    const refs = this.ensurePopover();
    if (!context || !refs) return;

    const source = context.sourceHints[0];
    if (source?.component) {
      refs.target.dataset.kind = 'component';
      const filePart = source.file ? ` · ${source.file}${source.line ? `:${source.line}` : ''}` : '';
      refs.target.textContent = `⚛ ${source.component}${filePart}`;
      refs.target.title = `${source.framework} — ${source.component}${filePart}`;
    } else {
      refs.target.dataset.kind = 'tag';
      refs.target.textContent = context.label;
      refs.target.title = context.cssSelector;
    }

    refs.tag.textContent = `<${context.tag}>`;
    refs.tag.title = refs.tag.textContent;
    refs.selector.textContent = context.label;
    refs.selector.title = context.cssSelector;

    const rawText = context.text.replace(/\n\u2026 \[truncated.*$/, '');
    refs.text.textContent = rawText || '\u2014';
    refs.text.title = rawText;
    refs.text.classList.toggle('is-empty', !rawText);

    if (source) {
      const sourceText = `${source.framework}${source.component ? ` · ${source.component}` : ''}${source.file ? ` · ${source.file}${source.line ? `:${source.line}` : ''}` : ''}`;
      refs.hint.textContent = sourceText;
      refs.hint.title = sourceText;
      refs.hint.classList.remove('is-empty');
    } else {
      refs.hint.textContent = '\u2014';
      refs.hint.title = '\u2014';
      refs.hint.classList.add('is-empty');
    }

    if (this.selected?.isConnected) {
      this.paintStage(refs.stage, this.selected);
      const rect = this.selected.getBoundingClientRect();
      refs.stageDims.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    } else {
      refs.stageDims.textContent = '';
    }
    this.syncPopoverLocalizedText();
    this.renderRefChips();
    if (options.focus !== false) refs.request.focus();
  }

  private syncPopoverLocalizedText(): void {
    const refs = this.popRefs;
    if (!refs) return;
    const m = getMessages(this.settings.language);

    refs.repickButton.title = m.repickTitle;
    refs.closeButton.title = m.closeTitle;
    refs.stageCopyButton.title = m.copyImageTitle;
    refs.stageCopyButton.setAttribute('aria-label', m.copyImageTitle);
    if (refs.stageCopyButton.dataset.copied !== 'true' && refs.stageCopyButton.dataset.failed !== 'true') {
      refs.stageCopyLabel.textContent = m.copyImage;
    }
    refs.kTag.textContent = m.metaTag;
    refs.kSelector.textContent = m.metaSelector;
    refs.kText.textContent = m.metaText;
    refs.kSource.textContent = m.metaSource;

    refs.modeLocator.textContent = m.modelLocator;
    refs.modeCompact.textContent = m.modelCompact;
    refs.modeFull.textContent = m.modelFull;
    refs.modeLocator.dataset.active = String(this.settings.outputModel === 'locator');
    refs.modeCompact.dataset.active = String(this.settings.outputModel === 'compact');
    refs.modeFull.dataset.active = String(this.settings.outputModel === 'full');

    refs.addRefLabel.textContent = m.addReference;
    refs.request.placeholder = this.settings.outputModel === 'locator' ? m.requestPlaceholderLocator : m.requestPlaceholder;
    refs.previewLabel.textContent = refs.preview.hidden ? m.preview : m.hidePreview;

    if (refs.copyButton.dataset.copied !== 'true') {
      refs.copyLabel.textContent =
        this.settings.outputModel === 'locator' ? m.copyLocator : this.settings.outputModel === 'compact' ? m.copyCompact : m.copyFull;
    }
  }

  private refreshPreview(): void {
    const refs = this.popRefs;
    if (!refs || !this.context || refs.preview.hidden) return;
    refs.preview.textContent = buildPrompt(this.context, refs.request.value, {
      mode: this.settings.outputModel,
      language: this.settings.language,
      references: this.references,
    });
  }

  private renderRefChips(): void {
    const refs = this.popRefs;
    if (!refs) return;
    refs.refSection.querySelectorAll('.ref-chip').forEach((node) => node.remove());

    this.references.forEach((refCtx, index) => {
      const chip = document.createElement('div');
      chip.className = 'ref-chip';

      const insertBtn = document.createElement('button');
      insertBtn.type = 'button';
      insertBtn.className = 'ref-chip-label';
      const token = `@Ref${index + 1}`;
      insertBtn.title = `${token} · ${refCtx.cssSelector}`;
      insertBtn.textContent = `${token} · ${refCtx.sourceHints[0]?.component ?? refCtx.label}`;
      insertBtn.addEventListener('click', () => {
        const req = refs.request;
        const start = req.selectionStart ?? req.value.length;
        const end = req.selectionEnd ?? req.value.length;
        const before = req.value.slice(0, start);
        const after = req.value.slice(end);
        const insertion = `${before && !/\s$/.test(before) ? ' ' : ''}${token}${after && !/^\s/.test(after) ? ' ' : ''}`;
        req.value = `${before}${insertion}${after}`;
        const cursor = start + insertion.length;
        req.focus();
        req.setSelectionRange(cursor, cursor);
        this.refreshPreview();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'ref-chip-remove';
      removeBtn.setAttribute('aria-label', `Remove ${token}`);
      removeBtn.innerHTML =
        '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      removeBtn.addEventListener('click', () => {
        this.references.splice(index, 1);
        this.renderRefChips();
        this.refreshPreview();
      });

      chip.append(insertBtn, removeBtn);
      refs.refSection.insertBefore(chip, refs.addRefButton);
    });
  }

  /** Build the sanitized, scaled snapshot of the selected element with batched read/write phases. */
  private paintStage(stage: HTMLElement, source: Element): void {
    try {
      const clone = source.cloneNode(true) as Element;
      clone.querySelectorAll('script, style, link, iframe, object, embed, noscript').forEach((n) => n.remove());
      for (const el of [clone, ...clone.querySelectorAll('*')]) {
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc') el.removeAttribute(attr.name);
          else if ((name === 'href' || name === 'src') && attr.value.trim().toLowerCase().startsWith('javascript:')) {
            el.setAttribute(name, name === 'href' ? '#' : '');
          }
        }
        el.removeAttribute('autoplay');
      }

      const pairs: Array<[Element, Element, string]> = [];
      const walk = (orig: Element, mir: Element): void => {
        if (pairs.length >= 200) return;
        pairs.push([orig, mir, '']);
        let next = 0;
        for (let i = 0; i < orig.children.length; i++) {
          const child = orig.children[i]!;
          if (SKIP_TAGS.has(child.localName.toLowerCase())) continue;
          if (next >= mir.children.length) break;
          walk(child, mir.children[next++]!);
        }
      };
      walk(source, clone);

      // Phase 1: Pure read of computed styles + rect + backdrop.
      for (const pair of pairs) {
        const computed = window.getComputedStyle(pair[0]);
        let css = '';
        for (const prop of CLONE_PROPS) {
          const val = computed.getPropertyValue(prop).trim();
          if (!val || val === 'none' || val === 'normal') continue;
          css += prop === 'position' && (val === 'fixed' || val === 'sticky') ? 'position: relative; ' : `${prop}: ${val}; `;
        }
        pair[2] = css;
      }
      const rect = source.getBoundingClientRect();
      const width = Math.max(rect.width, 1);
      const height = Math.max(rect.height, 1);
      const backdrop = buildPreviewBackdrop(source, rect, width, height);

      // Phase 2: Pure write to detached clone tree.
      for (const [, mir, css] of pairs) {
        if (css) (mir as HTMLElement).setAttribute('style', ((mir as HTMLElement).getAttribute('style') ?? '') + css);
      }
      const root = clone as HTMLElement;
      root.setAttribute(
        'style',
        `${root.getAttribute('style') ?? ''}position: relative; z-index: 1; margin: 0; max-width: none; animation: none; transition: none; box-sizing: border-box; `,
      );

      const fit = document.createElement('div');
      fit.className = 'preview-fit';
      if (backdrop) fit.append(backdrop);
      fit.append(clone);
      stage.textContent = '';
      stage.append(fit);

      requestAnimationFrame(() => {
        const availW = stage.clientWidth - 24;
        const availH = stage.clientHeight - 24;
        if (availW <= 0 || availH <= 0) return;
        const scale = Math.max(0.05, Math.min(availW / width, availH / height, 1.5));
        fit.style.width = `${width * scale}px`;
        fit.style.height = `${height * scale}px`;
        root.style.width = `${width}px`;
        root.style.height = `${height}px`;
        root.style.transform = `scale(${scale})`;
        if (backdrop) backdrop.style.transform = `scale(${scale})`;
      });
    } catch {
      stage.textContent = '';
    }
  }

  private setTools(mode: Mode): void {
    const pick = this.toolbar?.querySelector<HTMLElement>('[data-ref="tool-pick"]');
    const grab = this.toolbar?.querySelector<HTMLButtonElement>('[data-ref="tool-grab"]');
    if (pick) {
      if (mode === 'picking') pick.dataset.active = 'true';
      else delete pick.dataset.active;
    }
    if (grab) {
      if (mode === 'editing') grab.dataset.active = 'true';
      else delete grab.dataset.active;
      grab.disabled = mode !== 'editing';
    }
    if (this.navPill) {
      this.navPill.hidden = mode === 'picking' ? true : !this.isTopFrame;
      const stepOuter = this.navPill.querySelector<HTMLButtonElement>('[data-ref="step-outer"]');
      const stepInner = this.navPill.querySelector<HTMLButtonElement>('[data-ref="step-inner"]');
      if (stepOuter) stepOuter.disabled = this.outerElement() === null;
      if (stepInner) stepInner.disabled = this.innerElement() === null;
    }
  }

  private saveToHistory(ctx: ElementContext, output: string): void {
    const hint = ctx.sourceHints[0];
    void recordRecentGrab({
      label: ctx.label,
      component: hint?.component,
      file: hint?.file,
      line: hint?.line,
      output,
      mode: this.settings.outputModel,
    });
  }

  private async copyImage(button: HTMLButtonElement): Promise<void> {
    const el = this.selected;
    if (!el?.isConnected || this.isCapturingImage) return;

    this.isCapturingImage = true;
    button.disabled = true;
    delete button.dataset.copied;
    delete button.dataset.failed;

    const m = getMessages(this.settings.language);
    let copied = false;

    try {
      // Initiate clipboard write synchronously in the click gesture with a lazy Blob promise
      // so Chrome keeps user activation across the background captureVisibleTab IPC round-trip.
      const blobPromise = this.captureElementPng(el);
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
        copied = true;
      } else {
        await blobPromise;
        copied = false;
      }
    } catch {
      copied = false;
    } finally {
      this.isCapturingImage = false;
      button.disabled = false;
    }

    if (this.copyImageResetTimer !== null) clearTimeout(this.copyImageResetTimer);
    if (copied) {
      button.dataset.copied = 'true';
      if (this.popRefs) {
        this.popRefs.stageCopyLabel.textContent = m.copiedImage;
        this.popRefs.stageFlash.classList.add('is-active');
        window.setTimeout(() => this.popRefs?.stageFlash.classList.remove('is-active'), 160);
      }
      this.showBanner(`✓ ${m.copiedImageToast}`, { isToast: true, autoHideMs: 2000 });
    } else {
      button.dataset.failed = 'true';
      if (this.popRefs) this.popRefs.stageCopyLabel.textContent = m.copyImageFailed;
    }

    this.copyImageResetTimer = window.setTimeout(() => {
      delete button.dataset.copied;
      delete button.dataset.failed;
      this.syncPopoverLocalizedText();
    }, 1800);
  }

  private async captureElementPng(el: Element): Promise<Blob> {
    const initialRect = el.getBoundingClientRect();
    const isOffscreen =
      initialRect.right <= 0 ||
      initialRect.bottom <= 0 ||
      initialRect.left >= window.innerWidth ||
      initialRect.top >= window.innerHeight;
    if (isOffscreen) {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' as ScrollBehavior });
      await nextFrame();
    }

    const crop = resolveViewportCropRect(el);
    if (crop.width < 1 || crop.height < 1) {
      throw new Error('Element has no visible area');
    }

    const host = this.host;
    const prevVisibility = host?.style.visibility ?? '';
    let dataUrl: string | null = null;
    try {
      if (host) host.style.visibility = 'hidden';
      await nextFrame();
      await nextFrame();
      dataUrl = (await browser.runtime.sendMessage({ type: MESSAGE_TYPES.captureTab } satisfies ExtensionMessage)) as string | null;
    } finally {
      if (host) host.style.visibility = prevVisibility;
    }

    if (!dataUrl) {
      throw new Error('Tab capture failed');
    }

    const res = await fetch(dataUrl);
    const fullBlob = await res.blob();
    const bitmap = await createImageBitmap(fullBlob);
    try {
      const scaleX = bitmap.width / crop.viewportWidth;
      const scaleY = bitmap.height / crop.viewportHeight;
      const sx = Math.max(0, Math.round(crop.left * scaleX));
      const sy = Math.max(0, Math.round(crop.top * scaleY));
      const sw = Math.max(1, Math.min(bitmap.width - sx, Math.round(crop.width * scaleX)));
      const sh = Math.max(1, Math.min(bitmap.height - sy, Math.round(crop.height * scaleY)));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);

      const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!pngBlob) throw new Error('PNG encoding failed');
      return pngBlob;
    } finally {
      bitmap.close();
    }
  }

  private async copy(request: string, button: HTMLButtonElement): Promise<void> {
    if (!this.context) return;
    const prompt = buildPrompt(this.context, request, {
      mode: this.settings.outputModel,
      language: this.settings.language,
      references: this.references,
    });
    const copied = await writeToClipboard(prompt);
    const m = getMessages(this.settings.language);
    if (copied) this.saveToHistory(this.context, prompt);

    if (this.copyResetTimer !== null) clearTimeout(this.copyResetTimer);
    button.dataset.copied = String(copied);
    if (this.popRefs) this.popRefs.copyLabel.textContent = copied ? m.copied : m.copyFailed;

    if (!copied && this.popRefs) {
      this.popRefs.preview.hidden = false;
      this.popRefs.preview.textContent = prompt;
      this.popRefs.previewLabel.textContent = m.hidePreview;
      this.popRefs.previewToggle.dataset.active = 'true';
    }

    this.copyResetTimer = window.setTimeout(() => {
      button.dataset.copied = 'false';
      this.syncPopoverLocalizedText();
    }, 1800);
  }

  private finish(): void {
    this.teardown();
    this.onEnded?.();
  }
}

let cachedCanvasColor: string | null = null;

function pageCanvasColor(): string {
  if (cachedCanvasColor !== null) return cachedCanvasColor;
  const probe = document.createElement('div');
  probe.setAttribute('data-ocp', '');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;background-color:canvas;';
  document.documentElement.append(probe);
  try {
    cachedCanvasColor = window.getComputedStyle(probe).backgroundColor || '#fff';
  } finally {
    probe.remove();
  }
  return cachedCanvasColor;
}

function buildPreviewBackdrop(source: Element, sourceRect: DOMRect, width: number, height: number): HTMLElement | null {
  interface LayerSpec {
    left: number;
    top: number;
    width: number;
    height: number;
    color?: string;
    image?: string;
    bgSize?: string;
    bgPos?: string;
    bgRepeat?: string;
    bgOrigin?: string;
    bgClip?: string;
  }

  const specs: LayerSpec[] = [];
  let opaque = false;
  let node = parentAcrossShadow(source);
  let guard = 0;

  while (node && guard++ < 40 && !opaque) {
    if (node.hasAttribute('data-ocp')) break;
    const computed = window.getComputedStyle(node);
    if (computed.display !== 'contents' && computed.visibility !== 'hidden' && computed.backgroundClip.trim() !== 'text') {
      const color = computed.backgroundColor.trim();
      const image = computed.backgroundImage.trim();
      const alpha = colorAlpha(color);
      const hasImage = image !== '' && image !== 'none';
      const hasColor = alpha === null ? color !== '' && color !== 'transparent' : alpha > 0.001;
      const rect = node.getBoundingClientRect();
      const covers =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.right > sourceRect.left &&
        rect.left < sourceRect.right &&
        rect.bottom > sourceRect.top &&
        rect.top < sourceRect.bottom;

      if (covers && (hasColor || hasImage)) {
        specs.unshift({
          left: rect.left - sourceRect.left,
          top: rect.top - sourceRect.top,
          width: rect.width,
          height: rect.height,
          color: hasColor ? color : undefined,
          image: hasImage ? image : undefined,
          bgSize: hasImage ? computed.backgroundSize : undefined,
          bgPos: hasImage ? computed.backgroundPosition : undefined,
          bgRepeat: hasImage ? computed.backgroundRepeat : undefined,
          bgOrigin: hasImage ? computed.backgroundOrigin : undefined,
          bgClip: hasImage ? computed.backgroundClip : undefined,
        });
        if (
          rect.left <= sourceRect.left + 0.5 &&
          rect.top <= sourceRect.top + 0.5 &&
          rect.right >= sourceRect.right - 0.5 &&
          rect.bottom >= sourceRect.bottom - 0.5
        ) {
          opaque = alpha !== null && alpha >= 0.999;
        }
      }
    }
    if (node === document.documentElement) break;
    node = parentAcrossShadow(node);
  }

  const sourceRadius = window.getComputedStyle(source).borderRadius;
  const backdrop = document.createElement('div');
  backdrop.className = 'preview-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.style.width = `${width}px`;
  backdrop.style.height = `${height}px`;
  backdrop.style.borderRadius = sourceRadius;

  if (!opaque) {
    const canvas = document.createElement('div');
    canvas.style.cssText = 'position:absolute;inset:0;';
    canvas.style.backgroundColor = pageCanvasColor();
    backdrop.append(canvas);
  }

  for (const s of specs) {
    const layer = document.createElement('div');
    layer.style.position = 'absolute';
    layer.style.left = `${s.left}px`;
    layer.style.top = `${s.top}px`;
    layer.style.width = `${s.width}px`;
    layer.style.height = `${s.height}px`;
    if (s.color) layer.style.backgroundColor = s.color;
    if (s.image) {
      layer.style.backgroundImage = s.image;
      layer.style.backgroundSize = s.bgSize!;
      layer.style.backgroundPosition = s.bgPos!;
      layer.style.backgroundRepeat = s.bgRepeat!;
      layer.style.backgroundOrigin = s.bgOrigin!;
      layer.style.backgroundClip = s.bgClip!;
    }
    backdrop.append(layer);
  }

  return backdrop.childElementCount > 0 ? backdrop : null;
}

function parentAcrossShadow(node: Element): Element | null {
  if (node.parentElement) return node.parentElement;
  const root = node.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

function colorAlpha(color: string): number | null {
  const value = color.trim().toLowerCase();
  if (!value || value === 'transparent') return 0;
  const slash = value.match(/\/\s*([0-9.]+)(%?)\s*\)\s*$/);
  if (slash) {
    const n = Number(slash[1]);
    return Number.isFinite(n) ? (slash[2] ? n / 100 : n) : null;
  }
  const comma = value.match(/^(?:rgba|hsla)\([^)]+,\s*([0-9.]+)\s*\)$/);
  if (comma) {
    const n = Number(comma[1]);
    return Number.isFinite(n) ? n : null;
  }
  if (/^(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color)\(/.test(value)) return 1;
  if (value.startsWith('#')) {
    const hex = value.slice(1);
    if (hex.length === 4 || hex.length === 8) {
      const a = Number.parseInt(hex.slice(-2), 16);
      return Number.isFinite(a) ? a / 255 : null;
    }
    return 1;
  }
  return null;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function resolveViewportCropRect(el: Element): {
  left: number;
  top: number;
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
} {
  const rect = el.getBoundingClientRect();
  let offsetX = 0;
  let offsetY = 0;
  let topWin: Window = window;

  while (topWin !== topWin.parent) {
    try {
      const frameEl = topWin.frameElement;
      if (!frameEl) break;
      const frameRect = frameEl.getBoundingClientRect();
      offsetX += frameRect.left;
      offsetY += frameRect.top;
      topWin = topWin.parent;
    } catch {
      break;
    }
  }

  const vw = topWin.innerWidth;
  const vh = topWin.innerHeight;
  const rawLeft = rect.left + offsetX;
  const rawTop = rect.top + offsetY;
  const rawRight = rect.right + offsetX;
  const rawBottom = rect.bottom + offsetY;

  const left = Math.max(0, rawLeft);
  const top = Math.max(0, rawTop);
  const right = Math.min(vw, rawRight);
  const bottom = Math.min(vh, rawBottom);

  return {
    left,
    top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
    viewportWidth: vw,
    viewportHeight: vh,
  };
}

async function writeToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for insecure origins or unfocused documents.
  }

  try {
    const scratch = document.createElement('textarea');
    scratch.value = text;
    scratch.setAttribute('readonly', '');
    scratch.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    (document.body ?? document.documentElement).append(scratch);
    scratch.select();
    const ok = document.execCommand('copy');
    scratch.remove();
    return ok;
  } catch {
    return false;
  }
}
