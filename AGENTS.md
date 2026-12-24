# Agent Rules

Read `PROJECT.md` fully before doing any task. `PROJECT.md` is the single source of truth.

## Mandatory Rules

1. **Scope strictly:** Do **only** the task or phase named in the prompt. No extra tools, pages, or unrequested improvements.
2. **Plan first:** Show a short plan (files to create/edit) **before** writing code.
3. **Stack:** Plain **HTML + CSS + vanilla JavaScript (ES modules)** only. No React, no build tools, no frameworks, no Tailwind.
4. **Modularity:** One tool = one folder (`/tools/<category>/<tool-id>/`). Keep files small. No giant files.
5. **Reuse:** Reuse `/core` and `/components`. Never copy-paste logic between tools.
6. **Dependencies:** Third-party libraries go in `/vendor` as **local files** (no CDN links). Always report the library name and version.
7. **Error handling:** Every tool must handle errors gracefully (bad file, empty input, corrupt data) with a friendly message. Never leave a blank screen.
8. **Report & stop:** When finished, report:
   - (a) files created/changed
   - (b) how to test
   - (c) the next step
   Then **STOP**.
9. **Isolation:** Do not refactor or restyle files unrelated to the current task.

## Architecture & Quality Standards

- **Routing:** Hash router (`#/`, `#/tool/<id>`). Clean up listeners, timers, object URLs, or streams on route change.
- **Tool contract:** Export default `{ id, name, category, description, keywords, icon, render(container) }` (plus optional `destroy()` cleanup) and register in `/core/registry.js`.
- **Design system:** Dark and light mode via CSS variables persisted in `localStorage` via `/core/storage.js`. Max-width `1380px` centered container, generous spacing, mobile-first (`360px` width, `>= 44px` touch targets, no hover-only features).
- **Privacy:** Tools run 100% in the browser; files never leave the device.
- **Local dev:** Serve over HTTP (e.g., `python -m http.server` or `npx serve`); ES modules do not run from `file://`.
