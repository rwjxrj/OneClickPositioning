/**
 * Minimal Monochrome Bento styles for the in-page picker overlay.
 * Lives inside an open shadow root with `all: initial` on the host.
 */
export const PICKER_STYLES = /* css */ `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  pointer-events: none;
  color-scheme: light;
  --ocp-accent: #2563eb;
  --ocp-ref: #0d9488;
  --ocp-sans: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --ocp-mono: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

* { box-sizing: border-box; }

/* Spotlight: crisp outline with ultra-light neutral/blue tint. */
.spotlight {
  position: fixed;
  top: 0;
  left: 0;
  will-change: transform, width, height;
  outline: 2px solid var(--ocp-accent);
  outline-offset: 0;
  background: rgba(37, 99, 235, 0.05);
  border-radius: 6px;
  pointer-events: none;
  transition: transform 60ms ease-out, width 60ms ease-out, height 60ms ease-out;
}

.spotlight[data-ref-mode="true"] {
  outline-color: var(--ocp-ref);
  background: rgba(13, 148, 136, 0.06);
}

/* Inspector badge: dark charcoal pill showing component / selector + dimensions. */
.badge {
  position: fixed;
  top: 0;
  left: 0;
  will-change: transform;
  pointer-events: none;
  max-width: min(480px, 90vw);
  padding: 4px 9px;
  border-radius: 8px;
  background: rgba(24, 24, 27, 0.92);
  backdrop-filter: blur(10px);
  color: #fafafa;
  font: 500 11.5px/1.35 var(--ocp-mono);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(255, 255, 255, 0.1);
}

.badge .comp {
  color: #93c5fd;
  font-weight: 600;
}

.badge .ref-prefix {
  color: #5eead4;
  font-weight: 700;
}

.badge .dim {
  color: rgba(244, 244, 245, 0.56);
}

/* Reference picking banner & instant-copy toast */
.banner {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(24, 24, 27, 0.92);
  backdrop-filter: blur(12px);
  color: #fafafa;
  font: 550 12px/1.2 var(--ocp-sans);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(255, 255, 255, 0.12);
  z-index: 4;
  white-space: nowrap;
  max-width: calc(100vw - 32px);
  overflow: hidden;
  text-overflow: ellipsis;
}

.banner.is-toast {
  background: #18181b;
}

/* Dock: dark charcoal frosted pill anchored bottom-center. */
.dock-anchor {
  position: fixed;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  z-index: 2;
  pointer-events: none;
  width: max-content;
}

.toolbar {
  position: relative;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 3px;
  height: 46px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(24, 24, 27, 0.9);
  backdrop-filter: blur(14px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.24), 0 0 0 1px rgba(255, 255, 255, 0.12);
}

.nav-pill {
  position: absolute;
  top: 0;
  right: calc(100% + 8px);
  height: 46px;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(24, 24, 27, 0.9);
  backdrop-filter: blur(14px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.24), 0 0 0 1px rgba(255, 255, 255, 0.12);
  pointer-events: auto;
}

.nav-btn,
.dock-btn,
.dock-mode-btn {
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 10px;
  border-radius: 999px;
  color: rgba(250, 250, 250, 0.78);
  font: 500 12px/1 var(--ocp-sans);
}

.nav-btn svg { display: block; flex: none; }
.nav-btn:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }
.nav-btn:disabled { opacity: 0.35; cursor: default; pointer-events: none; }

.dock-btn {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  color: rgba(250, 250, 250, 0.74);
  display: grid;
  place-items: center;
  padding: 0;
}

.dock-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.dock-btn[data-active="true"] {
  background: #ffffff;
  color: #18181b;
}

.dock-btn:disabled {
  opacity: 0.35;
  cursor: default;
  pointer-events: none;
}

.dock-mode-btn {
  height: 28px;
  padding: 0 10px;
  margin: 0 2px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: #f4f4f5;
  font: 550 11.5px/1 var(--ocp-sans);
  white-space: nowrap;
}

.dock-mode-btn:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}

/* Popover: clean minimal white card above the dock. */
.popover {
  position: fixed;
  left: 50%;
  bottom: 74px;
  transform: translateX(-50%);
  width: 372px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 102px);
  overflow: auto;
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(18px);
  color: #18181b;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 18px;
  box-shadow: 0 20px 44px -12px rgba(0, 0, 0, 0.2), 0 2px 8px rgba(0, 0, 0, 0.04);
  font: 13px/1.4 var(--ocp-sans);
  padding: 10px 12px 12px;
  animation: ocp-in 140ms ease-out;
  user-select: auto;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

@keyframes ocp-in {
  from { opacity: 0; transform: translateX(-50%) translateY(8px); }
  to { opacity: 1; transform: translateX(-50%); }
}

.pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pop-identity {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.fw-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 3px 9px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
  font: 600 11.5px/1.2 var(--ocp-mono);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fw-pill[data-kind="tag"] {
  background: #f4f4f5;
  color: #27272a;
  border-color: #e4e4e7;
}

.icon-btn {
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  background: #f4f4f5;
  color: #71717a;
  display: grid;
  place-items: center;
  padding: 0;
  flex: none;
  cursor: pointer;
}

.icon-btn:hover {
  background: #e4e4e7;
  color: #18181b;
}

/* Stage: compact rounded checkerboard preview with floating copy-image control. */
.stage-wrap {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #e4e4e7;
}

.stage {
  height: 132px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #fff;
  background-image:
    linear-gradient(45deg, #f4f4f5 25%, transparent 25%),
    linear-gradient(-45deg, #f4f4f5 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #f4f4f5 75%),
    linear-gradient(-45deg, transparent 75%, #f4f4f5 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}

.stage-flash {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.86);
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease;
  z-index: 3;
}

.stage-flash.is-active {
  opacity: 1;
}

.stage-copy-btn {
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid rgba(24, 24, 27, 0.12);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(8px);
  color: #18181b;
  font: 600 11px/1 var(--ocp-sans);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
}

.stage-copy-btn:hover {
  background: #18181b;
  color: #ffffff;
  border-color: #18181b;
}

.stage-copy-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.stage-copy-btn[data-copied="true"] {
  background: #16a34a;
  color: #ffffff;
  border-color: #16a34a;
}

.stage-copy-btn[data-failed="true"] {
  background: #dc2626;
  color: #ffffff;
  border-color: #dc2626;
}

.stage-dims {
  position: absolute;
  bottom: 7px;
  left: 8px;
  z-index: 2;
  pointer-events: none;
  font: 500 10px/1 var(--ocp-mono);
  color: #71717a;
  background: rgba(255, 255, 255, 0.86);
  padding: 3px 6px;
  border-radius: 5px;
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.stage-dims:empty {
  display: none;
}

.preview-fit {
  position: relative;
  flex: none;
}

.preview-fit > * {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
  pointer-events: none;
}

.preview-backdrop {
  overflow: hidden;
  z-index: 0;
}

/* Bento meta grid */
.bento-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.bento-cell {
  background: #fafafa;
  border: 1px solid #ececee;
  border-radius: 10px;
  padding: 6px 9px;
  min-width: 0;
}

.bento-k {
  font-size: 10px;
  font-weight: 550;
  color: #a1a1aa;
  margin-bottom: 2px;
}

.bento-v {
  font-family: var(--ocp-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: #18181b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bento-v.is-empty {
  color: #d4d4d8;
  font-weight: 400;
}

/* Mode selector + references */
.mode-pills {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  background: #f4f4f5;
  padding: 3px;
  border-radius: 10px;
}

.mode-btn,
.pill-btn,
.ref-chip-label,
.ref-chip-remove,
button.action {
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.mode-btn {
  height: 28px;
  border-radius: 7px;
  color: #71717a;
  font: 550 11.5px/1 var(--ocp-sans);
}

.mode-btn:hover { color: #18181b; }

.mode-btn[data-active="true"] {
  background: #ffffff;
  color: #18181b;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.ref-section {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.ref-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  height: 25px;
  border-radius: 7px;
  background: #f4f4f5;
  border: 1px solid #e4e4e7;
  overflow: hidden;
}

.ref-chip-label {
  min-width: 0;
  height: 100%;
  padding: 0 5px 0 8px;
  color: #18181b;
  font: 600 11px/1 var(--ocp-mono);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ref-chip-label:hover { background: #e4e4e7; }

.ref-chip-remove {
  width: 22px;
  height: 100%;
  padding: 0;
  display: grid;
  place-items: center;
  flex: none;
  color: #71717a;
}

.ref-chip-remove:hover { background: #e4e4e7; color: #18181b; }

.pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 25px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px dashed #d4d4d8;
  background: #fafafa;
  color: #3f3f46;
  font: 550 11px/1 var(--ocp-sans);
}

.pill-btn:hover {
  background: #f4f4f5;
  border-color: #a1a1aa;
  color: #18181b;
}

textarea {
  display: block;
  width: 100%;
  margin: 0;
  min-height: 52px;
  max-height: 18vh;
  padding: 8px 10px;
  border: 1px solid #e4e4e7;
  border-radius: 10px;
  background: #fafafa;
  color: #18181b;
  font: 12.5px/1.45 var(--ocp-sans);
  resize: vertical;
  outline: none;
}

textarea::placeholder { color: #a1a1aa; }

textarea:focus {
  border-color: #52525b;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(24, 24, 27, 0.08);
}

.actions {
  display: flex;
  gap: 7px;
}

button.action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  font: 600 12.5px/1 var(--ocp-sans);
}

button.action-soft {
  background: #f4f4f5;
  color: #3f3f46;
  flex: none;
}

button.action-soft:hover,
button.action-soft[data-active="true"] {
  background: #e4e4e7;
  color: #18181b;
}

button.action-primary {
  flex: 1;
  background: #18181b;
  color: #ffffff;
}

button.action-primary:hover {
  background: #27272a;
}

button.action-primary[data-copied="true"] {
  background: #16a34a;
}

pre.preview {
  margin: 0;
  padding: 10px 11px;
  max-height: 20vh;
  overflow: auto;
  border: 1px solid #e4e4e7;
  border-radius: 10px;
  background: #fafafa;
  color: #27272a;
  font: 11px/1.5 var(--ocp-mono);
  white-space: pre-wrap;
  word-break: break-word;
}

[hidden] { display: none !important; }
`;

/** Applied to the host page (not the shadow root) while picking is active. */
export const PAGE_STYLES = /* css */ `
html.ocp-picking, html.ocp-picking * {
  cursor: crosshair !important;
  user-select: none !important;
}
`;
