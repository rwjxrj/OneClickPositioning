# Changelog

All notable changes to OneClickPositioning are documented here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-22

### Added
- Locator output now appends an instance anchor: truncated visible text (60 chars max), falling back to `aria-label` / `placeholder` / `alt` / `title` / `data-testid` for textless elements, so agents can tell repeated component instances apart.
- `@RefN` references render as self-describing lines (`- @Ref1: Component (file:line) · selector · "text"`) in Locator, Compact and Full modes.
- Reference-only requests (empty note or only `@RefN` tokens) now render neutral locate-only wording instead of edit instructions.

### Changed
- Compact and Full prompts place `## Referenced elements` directly under the request, before `## Target element`, so definitions sit next to their first use.
- All three modes share one reference formatter built on `formatElementLocator`.

## [1.0.0] - 2026-12-18

### Added
- Initial public release: Chrome MV3 and Firefox builds, three output models (Locator only / Compact / Full context), framework source introspection (React / Vue / Svelte / Angular), instant copy, `@RefN` referencing, bilingual UI, and local-only privacy (zero network requests).

[1.1.0]: https://github.com/rwjxrj/OneClickPositioning/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/rwjxrj/OneClickPositioning/releases/tag/v1.0.0