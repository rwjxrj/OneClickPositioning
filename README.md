<p align="center">
  <img width="128" src="public/icon/128.png" alt="OneClickPositioning Icon">
</p>
<h1 align="center">OneClickPositioning</h1>
<p align="center">
  <strong>Precision UI Context &amp; Component Locator for AI Coding Agents</strong>
</p>
<p align="center">
  Point at any element on a live web page and copy its component path, stable selector, or structured Markdown prompt in one click.
</p>

---

Stop describing UI changes in vague words like _"the secondary button under the pricing card"_. **OneClickPositioning** lets you click any rendered DOM element — including inside **iframes** and **Shadow DOM** — and immediately extracts the exact context an AI coding agent (Cursor, Claude Code, Codex, GitHub Copilot, etc.) needs to locate and edit the source code.

## Screenshots

<table>
  <tr>
    <td align="center" width="38%">
      <img src="docs/screenshot-popup.png" alt="OneClickPositioning Popup Control Center" width="300">
      <br>
      <sub><b>Control Center Popup</b> — Output models, shortcuts &amp; recent grabs</sub>
    </td>
    <td align="center" width="62%">
      <img src="docs/screenshot-picker.jpg" alt="OneClickPositioning In-Page Element Picker" width="520">
      <br>
      <sub><b>In-Page Picker &amp; Bento Popover</b> — Live highlight, stage snapshot &amp; DOM navigation</sub>
    </td>
  </tr>
</table>

## Key Features

- **Three Output Models**
  - **Locator only (`仅组件名`)**: Outputs a concise one-line locator (`Component (src/path/file.tsx:42) · selector · "visible text"`) with zero prompt boilerplate; textless elements fall back to a semantic attribute (`aria-label` / `placeholder` / `alt` / `title` / `data-testid`).
  - **Compact (`精简提示`)**: High-signal Markdown prompt tailored for fast, focused UI edits.
  - **Full context (`完整上下文`)**: Complete diagnostic context including XPath, DOM path, rendered box metrics, attributes, computed styles, parent/child structure, and grep hints.
- **Framework Source Introspection**
  - Detects **React** (Fiber & `_debugSource` / `_debugInfo`), **Vue 3 / Vue 2** (`__vueParentComponent` / `__vue__`), **Svelte** scoped classes, and **Angular** host/content markers.
- **Instant Copy Mode (`选中即复制`)**
  - Copy directly on click with a non-intrusive toast notification — ideal for rapid component-by-component grabbing without opening the popover.
- **Multi-Element `@RefN` Referencing**
  - Attach additional page elements as `@Ref1`, `@Ref2`, … and insert them directly into your change request.
- **DOM Hierarchy Navigation & Live Visual Snapshot**
  - Step up/down the DOM tree with `↑` / `↓` (or the Dock navigation pill) and inspect a sanitized, scaled preview of the selected element.
- **Tactile Glass Bento Popup & Bilingual UI**
  - Built-in extension popup with **中文 / EN** live switching, customizable **in-page hotkey** recording (default `Alt+G`), global browser shortcut (`Alt+Shift+E`), and the 5 most recent grabs.
- **Privacy First**
  - 100% local execution. **Zero network requests**, zero telemetry, and minimal manifest permissions (`scripting`, `activeTab`, `clipboardWrite`, `storage`).

## Usage & Shortcuts

| Shortcut / Action | Description |
| --- | --- |
| `Alt+Shift+E` | Global browser shortcut to toggle picking (customizable at `chrome://extensions/shortcuts`) |
| `Alt+G` | Configurable in-page hotkey (record or clear in the extension popup) |
| `↑` / `↓` | Step to parent / child element while picking or editing |
| `Enter` / Click | Select the highlighted element |
| `Ctrl+Enter` / `Cmd+Enter` | Copy the generated output |
| `Esc` | Cancel reference picking or exit the picker |

## Development

Built with [WXT](https://wxt.dev) and TypeScript using [Bun](https://bun.sh).

```bash
bun install
bun run dev            # Chrome dev mode with hot reload
bun run dev:firefox    # Firefox dev mode
bun run compile        # TypeScript type-check (tsc --noEmit)
bun run build          # Production Chrome MV3 build -> .output/chrome-mv3
bun run build:firefox  # Production Firefox build
bun run zip            # Package extension zip
```

To load manually in Chrome: open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `.output/chrome-mv3`.

## Project Structure

```text
entrypoints/
  background.ts          Tab/frame coordination, command & hotkey routing, dynamic script injection
  content/
    index.ts             Content script entry, settings sync, in-page hotkey listener
    picker.ts            Shadow-DOM overlay, rAF-batched highlighter, popover, stage snapshot
    styles.ts            Isolated shadow-root & picking cursor styles
  popup/
    index.html           Control center markup
    main.ts              Settings binding, hotkey recorder, recent grabs list
    style.css            Popup Bento styles
lib/
  context.ts             Element metadata, styles, and framework source introspection
  i18n.ts                Chinese / English dictionary
  messages.ts            Background <-> Content <-> Popup message protocol
  prompt.ts              Markdown & locator output formatter
  selector.ts            Stable CSS selector, XPath, and DOM path generator
  settings.ts            browser.storage.local persistence and shortcut helpers
public/icon/             Extension icons (16, 32, 48, 96, 128 px)
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for release history.

## License

[MIT](LICENSE)
