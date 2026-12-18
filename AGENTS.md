# AGENTS.md

OneClickPositioning is a WXT 0.21 browser extension (TypeScript, Chrome MV3 by default, Firefox build) that lets the user pick an element on a page and copies a ready-to-paste Markdown prompt or component locator for an AI coding agent. WXT + TypeScript are the only dependencies; package manager is Bun. No network requests are made (privacy promise in `README.md`).

## Setup & commands

- Fresh checkout / after config changes: `bun install` (postinstall runs `wxt prepare`, generating `.wxt/` index types and `.wxt/tsconfig.json` that `tsconfig.json` extends).
- Type-check: `bun run compile` (`tsc --noEmit`).
- Build: `bun run build` (Chrome → `.output/chrome-mv3`), `bun run build:firefox`; `bun run zip` / `bun run zip:firefox` package for stores.
- Dev: `bun run dev` (Chrome, hot reload) or `bun run dev:firefox`.
- No tests, lint, formatter, or CI are configured — `compile` + `build` are the checks.
- `bunfig.toml` sets `minimumReleaseAge = 604800`: installs won't resolve versions published in the last 7 days. Don't hand-bump `bun.lock` to bypass it.

## Code graph

- `.codegraph/` is indexed with CodeGraph. Prefer `codegraph explore "<symbols or question>"` (or MCP `codegraph_codegraph_explore`) before grep/find. The DB is git-ignored by `.codegraph/.gitignore`.
- Sync is automatic: `.opencode/plugins/codegraph-sync.js` runs `codegraph sync` after file-mutating OpenCode tools, and git hooks (`post-commit`, `post-merge`, `post-checkout`) run it after git operations. Manual fallback: `codegraph sync .`.
- Rebuild from scratch: `codegraph index .`.

## Architecture

- `entrypoints/background.ts` — background service worker. Opens no popup listener on icon click (`entrypoints/popup/` serves the built-in console instead); handles the `pick-element` command (`Alt+Shift+E`), `start-tab` messages from the popup, and `toggle-tab` messages from in-page hotkeys via `activeTabs`. Sends `ocp:start`; if a frame doesn't ACK, it injects the built content script (`/content-scripts/content.js`) into all frames with `browser.scripting.executeScript`, which covers tabs open at install time. The injected file path must match WXT's build output. On an `ended` message it clears tab state and sends `stop` to other frames with `exceptFrame`.
- `entrypoints/popup/` — Tactile Glass Bento extension popup (`index.html`, `style.css`, `main.ts`). Triggering pick sends `ocp:start-tab`; hosts settings for language (`zh`/`en`), output model (`locator`/`compact`/`full`), global shortcut navigation (`chrome://extensions/shortcuts`), in-page hotkey recording, instant copy, framework source hints, and recent grab history.
- `entrypoints/content/index.ts` — content script (`<all_urls>`, `allFrames`, `document_idle`). Guards double-injection with `window.__ocpLoaded` (executeScript can re-run it), syncs settings from `browser.storage.local`, listens for the configurable in-page hotkey, creates one `ElementPicker` per frame with a random `frameToken`, and routes `start`/`stop` messages.
- `entrypoints/content/picker.ts` — `ElementPicker` (HOST_TAG `ocp-overlay`): mounts an open shadow-root overlay on `document.documentElement`, owns rAF-batched picking/keyboard navigation, `@RefN` multi-element referencing, instant-copy toast, reused Bento popover, read/write-batched preview clone, and clipboard copy. Picking mode applies the `ocp-picking` class to the page `html` element. Uses `lib/prompt.ts` + `lib/context.ts` + `lib/settings.ts` + `lib/i18n.ts`.
- `entrypoints/content/styles.ts` — Tactile Glass Bento CSS injected into the shadow root and page (cursor/user-select while picking).
- `lib/selector.ts` — `cssSelectorFor`, `xPathFor`, `domPathFor`, `describeElement`, `stableClasses`/`isStableClass`. Prefers test ids/semantic attributes (`STABLE_ATTRS`) over build-generated class hashes (`UNSTABLE_CLASS_PATTERNS`); uniqueness is checked within `el.getRootNode()` so shadow DOM works.
- `lib/context.ts` — `buildElementContext(el, options): ElementContext` and `peekComponentHint(el)`: locators, truncated markup (4000 chars) / text (400), computed styles, framework source hints (React fiber, Vue 3/2, Svelte scope, Angular markers read off DOM node internals), and grep strings.
- `lib/prompt.ts` — `buildPrompt(context, request, options)` and `formatElementLocator(context)`: renders `locator` (component path + selector without prompt boilerplate), `compact`, or `full` Markdown output with `@RefN` references in `zh` or `en`.
- `lib/settings.ts` — `browser.storage.local` persistence for language, output model, instant copy, source hints, in-page shortcut recording/matching, and the 5 most recent grabs.
- `lib/i18n.ts` — Chinese / English UI and prompt dictionary (`getMessages`, `getModelLabel`).
- `lib/messages.ts` — background ↔ content ↔ popup protocol: `MESSAGE_TYPES`, `ACK`, `ExtensionMessage`. Change all ends together.

## Conventions & gotchas

- Path alias `@/*` → repo root (no `src/` dir; WXT `srcDir: '.'`). `tsconfig.json`: `strict` and `noUncheckedIndexedAccess` are on.
- Manifest permissions in `wxt.config.ts` are minimal (`scripting`, `activeTab`, `clipboardWrite`, `storage`) — no network permissions or external requests are made, preserving the stated privacy contract.
- The overlay must stay isolated from page CSS (`:host { all: initial }` + shadow root); page-level cursor styles are intentionally injected into the host document instead.
- `DESIGN.md` documents what the UI actually renders; treat it as source of truth over the README for visual details.
