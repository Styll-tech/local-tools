# LocalTools — Project Blueprint

> Brand name: `LocalTools`.
> This file is the **single source of truth**. AI agents (Antigravity etc.) must read it before doing any task.

---

## 1. What this is

An all-in-one web app of **PDF, image, developer, design, text and utility tools** that run **100% in the browser**. Files never leave the user's device. No account, no upload, no server (for most tools).

**Tagline ideas:** "Every tool you need. Nothing leaves your device." / "All your tools. One place. Fully private."

**Targets:** website (PWA) first, then Android APK (Capacitor). iOS via PWA only.

---

## 2. Agent rules (read this first)

1. Do **only** the task named in the prompt. No extra tools, pages, or "improvements".
2. Show a short plan (files to create/edit) **before** writing code.
3. Plain **HTML + CSS + vanilla JavaScript (ES modules)**. No React, no build tools, no frameworks, no Tailwind.
4. One tool = one folder. Keep files small. No giant files.
5. Reuse `/core` and `/components`. Never copy-paste logic between tools.
6. Third-party libraries go in `/vendor` as **local files** (no CDN links). Tell me the library and version.
7. Every tool must handle errors gracefully (bad file, empty input) with a friendly message. Never a blank screen.
8. When finished, report: (a) files created/changed, (b) how to test, (c) the next step. Then **STOP**.
9. Do not refactor or restyle files unrelated to the current task.

---

## 3. Tech stack

| Area | Choice |
|---|---|
| Language | HTML, CSS, vanilla JS (ES modules) |
| Routing | Hash router (`#/`, `#/tool/<id>`) |
| Storage | localStorage via `/core/storage.js` |
| PDF | pdf-lib (edit/create), PDF.js (render/read) |
| Zip | JSZip |
| OCR (later) | Tesseract.js |
| Video/audio (later) | ffmpeg.wasm |
| Offline | Service worker (PWA) |
| Android (later) | Capacitor |
| Local dev | Run `python server.py` and open `http://127.0.0.1:8080`. ES modules do not work from `file://` |

---

## 4. Design system

**Brand colors (from the logo)**

| Token | Value | Use |
|---|---|---|
| `--bg-dark` | `#0B1020` | Dark background, app icon background |
| `--blue` | `#3B82F6` | Primary accent, buttons, links |
| `--violet` | `#8B5CF6` | Gradient secondary |
| `--white` | `#FFFFFF` | Text on dark, ring in logo |

**Rules**
- Dark and light mode using CSS variables. Remember the choice in localStorage.
- Main content container: **max-width 1380px**, centered, comfortable padding.
- Generous spacing between sections. Never cramped.
- Rounded corners, soft shadows, consistent components across all tools.
- Mobile first: touch targets at least 44px, no hover-only features.
- Logo: planet with orbit ring and a small blue dot.
  - Detailed gradient version: header, splash, README.
  - Flat thick version: favicon (16/32px) and app icons.
  - Keep navy padding around the symbol so the white ring is visible.

---

## 5. Folder structure

Create only what the current task needs.

```
/index.html
/manifest.json
/service-worker.js
/css/          base.css, layout.css, components.css, themes.css
/core/         app.js, router.js, registry.js, storage.js, utils.js, pdf.js
/components/   dropzone.js, toast.js, progress.js, download.js,
               copy.js, fileList.js, commandPalette.js
/tools/<category>/<tool-id>/   tool.js, tool.css (if needed)
/vendor/       local third-party libraries
/assets/       icons, logo, images
```

**Categories:** `pdf`, `image`, `creator`, `design`, `text`, `converters`, `utilities`, `developer` (order in `/core/registry.js` controls sidebar and home order; `developer` is last)

---

## 6. Tool module contract

Every tool exports a default object from `/tools/<category>/<tool-id>/tool.js`:

```js
export default {
  id: 'json-formatter',
  name: 'JSON Formatter',
  category: 'developer',
  description: 'Format, minify and validate JSON.',
  keywords: ['json', 'format', 'validate', 'beautify'],
  icon: '{ }',
  render(container) {
    // build the tool UI inside container
  }
};
```

Tools register in `/core/registry.js` which exposes `getAll()`, `getById(id)`, `getByCategory(cat)`.

---

## 7. Shared components (build once, reuse everywhere)

- `toast.js`: `showToast(message, type)`
- `dropzone.js`: `createDropzone({ accept, multiple, onFiles })`
- `progress.js`: progress bar with `setProgress(0-100)`
- `download.js`: `downloadBlob(blob, filename)` (single place to later add Capacitor Filesystem/Share logic)
- `copy.js`: `copyToClipboard(text)` with toast
- `fileList.js`: uploaded files with name, size, remove, drag to reorder
- `commandPalette.js`: Ctrl+K / Cmd+K search modal

---

## 8. Global features

- [ ] Sidebar with categories + mobile slide-in menu
- [ ] Home page with tool cards and live search
- [ ] Command palette (Ctrl+K)
- [ ] Dark / light mode
- [ ] Favorites and recently used
- [ ] "Your files never leave your device" badge
- [ ] Drag and drop on every file tool
- [ ] Progress bars for heavy tasks
- [ ] Keyboard shortcuts
- [ ] PWA (installable, works offline)
- [ ] Unique title + meta description per tool (SEO)
- [ ] Optional intro splash (short, skippable, muted by default with a speaker toggle)

---

## 9. Tool master list

Legend: ✅ pure browser · 🟡 doable but limited/harder · 🔴 needs a backend (later)

### PDF
**Organize:** [ ] Merge ✅ · [ ] Split ✅ · [ ] Delete pages ✅ · [ ] Rotate ✅ · [ ] Reorder ✅ · [ ] Extract pages ✅ · [ ] Insert blank page ✅ · [ ] Duplicate pages ✅
**To PDF:** [ ] Images to PDF ✅ · [ ] Text to PDF ✅ · [ ] HTML to PDF ✅ · [ ] Markdown to PDF ✅ · [ ] Word/Excel/PPT to PDF 🔴
**From PDF:** [ ] PDF to images ✅ · [ ] PDF to text ✅ · [ ] Extract images ✅ · [ ] PDF to HTML ✅ · [ ] PDF to Word 🟡 · [ ] PDF to Excel/PPT 🔴
**Edit:** [ ] Add text ✅ · [ ] Add image/logo ✅ · [ ] Watermark ✅ · [ ] Page numbers ✅ · [ ] Header/footer ✅ · [ ] Draw/annotate ✅ · [ ] Crop ✅ · [ ] Resize page ✅ · [ ] Edit metadata ✅ · [ ] Edit existing text 🟡
**Sign and forms:** [ ] Signature ✅ · [ ] Fill forms ✅ · [ ] Flatten ✅ · [ ] Create forms 🟡
**Optimize:** [ ] Compress (basic) 🟡 · [ ] Strong compress 🔴 · [ ] Grayscale ✅ · [ ] Repair 🟡
**Security:** [ ] Add password 🟡 · [ ] Remove password 🟡 · [ ] Redact 🟡
**Smart:** [ ] OCR ✅ · [ ] Compare PDFs ✅ · [ ] PDF viewer ✅ · [ ] Scan to PDF ✅ · [ ] PDF info ✅

### Image
[ ] Compress ✅ · [ ] Resize ✅ · [ ] Crop/rotate/flip ✅ · [ ] Convert (PNG/JPG/WebP/AVIF/BMP) ✅ · [ ] To Base64 ✅ · [ ] Color picker from image ✅ · [ ] Watermark/text ✅ · [ ] Blur/pixelate ✅ · [ ] Meme maker ✅ · [ ] Favicon generator ✅ · [ ] Collage ✅ · [ ] EXIF viewer/remover ✅ · [ ] SVG optimizer ✅ · [ ] Background remover 🟡 · [ ] Upscale 🟡 · [ ] HEIC to JPG 🟡

### Creator
- [x] Resize for Reels, Posts and Stories ✅ (`social-resize` — presets 1080×1920, 1080×1080, 1080×1350, 1280×720; crop-to-fill with drag positioning or fit with background colour; JPG/PNG export)
- [x] Carousel Splitter ✅ (`carousel-splitter` — one wide image into 2–10 slides at 1080×1350 or 1080×1080; crop-to-fill with drag positioning and preview slide dividers; numbered JPG/PNG download one by one or as ZIP via JSZip)
- [x] Thumbnail Maker ✅ (`thumbnail-maker` — 1280×720 canvas with photo or plain colour background; draggable title/subtitle with size, colour, outline, shadow, alignment; 3 layouts; PNG/JPG export)
- [x] Caption and Hashtag Counter ✅ (`caption-hashtag-counter` — live character, word, line and hashtag counts; remaining characters for Instagram caption 2,200 and YouTube title 100; duplicate hashtag warning; copy and clear; 100% on-device)

### Developer
[ ] JSON formatter ✅ · [ ] JSON ⇄ CSV ✅ · [ ] JSON to TypeScript ✅ · [ ] Regex tester ✅ · [ ] Diff checker ✅ · [ ] Base64 ✅ · [ ] URL encode/decode ✅ · [ ] JWT decoder ✅ · [ ] Hash generator ✅ · [ ] UUID generator ✅ · [ ] Minifier/beautifier ✅ · [ ] HTML entities ✅ · [ ] Cron explainer ✅ · [ ] Timestamp converter ✅ · [ ] Snippet Vault ✅ · [ ] Markdown previewer ✅ · [ ] SQL formatter ✅ · [ ] YAML/XML ⇄ JSON ✅ · [ ] Fake data generator ✅ · [ ] HTTP status reference ✅ · [ ] API tester ✅ · [ ] Code to image ✅

### Design
[ ] Color tool ✅ · [ ] Contrast checker ✅ · [ ] Gradient generator ✅ · [ ] Box shadow ✅ · [ ] Border radius ✅ · [ ] Glassmorphism ✅ · [ ] Flexbox/Grid playground ✅ · [ ] CSS animation generator ✅ · [ ] Font pairing ✅ · [ ] Palette from image ✅ · [ ] SVG wave/blob ✅ · [ ] Neumorphism ✅

### Text
[ ] Word/char counter ✅ · [ ] Case converter ✅ · [ ] Remove duplicates/sort lines ✅ · [ ] Find and replace ✅ · [ ] Text diff ✅ · [ ] Slug generator ✅ · [ ] Reading time ✅ · [ ] Text to speech ✅ · [ ] Speech to text ✅ · [ ] Fancy text generator ✅ · [ ] Emoji picker ✅ · [ ] AI writing tools (needs API, later)

### Converters and calculators
[ ] Unit converter ✅ · [ ] Currency converter (free API) ✅ · [ ] Number base ✅ · [ ] Date difference ✅ · [ ] Percentage/EMI/GST ✅ · [ ] Time zones ✅ · [ ] Scientific calculator ✅ · [ ] BMI ✅

### Utilities
[ ] QR generator ✅ · [ ] QR/barcode scanner ✅ · [ ] Password generator + strength ✅ · [ ] Random picker/spinner ✅ · [ ] Zip/unzip ✅ · [ ] Pomodoro ✅ · [ ] Stopwatch/countdown ✅ · [ ] Notes/Todo ✅ · [ ] Screen/webcam recorder ✅ · [ ] Invoice generator ✅ · [ ] Resume maker (link Styll Resume Studio) ✅

### Audio and video (later)
[ ] Audio trim/convert 🟡 · [ ] Video trim/compress/to GIF 🟡 · [ ] Extract audio 🟡 · [ ] Voice recorder ✅

---

## 10. Build phases (one sub-step at a time)

Tick each when it works and is committed to Git.

- [x] **Phase 0** Master rules saved (this file + agent rules)
- [x] **Phase 1** App shell, router, registry, theme toggle, dummy "Hello Tool"
- [ ] **Phase 2** Home page, live search, Ctrl+K command palette
- [ ] **Phase 3** Shared components (toast, dropzone, progress, download, copy, fileList)
- [ ] **Phase 4** First dev tools: 4A JSON formatter · 4B Base64 + URL encoder · 4C Password + UUID · 4D QR generator
- [ ] **Phase 5** PDF tools: 5A Merge · 5B Split · 5C Organize · 5D Images to PDF · 5E PDF to images · 5F Watermark + page numbers · 5G Compress (basic)
- [ ] **Phase 6** Image tools: 6A Compress · 6B Resize/convert · 6C Crop
- [ ] **Phase 7** Design tools: 7A Color · 7B Gradient · 7C Shadow/radius
- [ ] **Phase 8** Text tools: 8A Text utilities · 8B Regex tester · 8C Markdown previewer
- [ ] **Phase 9** Snippet Vault integration (localStorage add/edit/delete)
- [ ] **Phase 10** Polish: 10A Favorites/recent · 10B PWA · 10C SEO · 10D Cleanup review
- [ ] **Phase 11** Mobile: 11A Mobile UI polish · 11B Platform-safe download/share · 11C Capacitor Android setup
- [ ] **Later** Signature, annotate, fill forms, OCR, compare PDFs, background remover, remaining tools, audio/video, Python backend (Word to PDF)

**Launch target:** about 25 solid tools, not 120 half-working ones.

---

## 11. Mobile and app plan

1. Finish web version (Phases 1-9).
2. PWA: manifest + service worker caching app files and `/vendor`. Test install on a real phone.
3. Fix mobile UI: bottom navigation on small screens, 44px touch targets, test at 360px width.
4. Capacitor Android: wrap the same code. Replace download logic in `download.js` with Filesystem + Share plugins.
5. Debug APK for testing, then AAB for the Play Store (one-time developer fee).
6. iOS: PWA only (Add to Home Screen). Native iOS needs a Mac, Xcode and a yearly fee.

**Heads up:** large PDFs use a lot of RAM on phones. Add file-size warnings and process page by page. Decide the final app name **before** setting the Android app ID (e.g. `com.styll.<appname>`); it is hard to change after publishing.

**Icon files needed:** `favicon.svg`, `favicon-32.png`, `favicon-16.png`, `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`.

---

## 12. SEO

- `<title>` format: `Merge PDF – LocalTools`. Home: `LocalTools – Free online tools that run on your device`.
- Unique meta description per tool, updated on route change.
- Open Graph tags, `sitemap.xml` listing every tool, `robots.txt`.
- Later: generate real static pages per tool so Google can index them.

---

## 12B. Local Server & No-Auth Architecture (`server.py`)

- **No authentication required:** LocalTools runs 100% locally in the browser with no login, no sign-up, no external auth dependencies, and no database.
- **Run locally:** Start the local static server from the project root:
  ```bash
  python server.py
  ```
  Then open `http://127.0.0.1:8080` (do not open `index.html` via `file://`).

---

## 13. Definition of done (every tool)

- [ ] Follows the tool module contract and is registered
- [ ] Uses shared components (no duplicated logic)
- [ ] Works on mobile width (360px) and desktop
- [ ] Works in dark and light mode
- [ ] Handles empty input, wrong file type and corrupt files with a friendly message
- [ ] Large files do not freeze the page (progress bar / lazy work)
- [ ] No data leaves the device
- [ ] Added to the master list above and committed to Git

---

## 14. How to use this file with Antigravity

Start each session with:

```
Read PROJECT.md fully. Follow the Agent rules in section 2.
Now do ONLY: Phase <number/letter>. Show your plan first,
then implement, then report and STOP.
```

If it builds extra things: *"Stop. Only do what the task said. Revert the extra changes."*
If a session gets messy: start a new chat, paste the line above, and name the phase you are continuing from.
Commit to Git after every working sub-step, e.g. `git commit -m "phase 4A json formatter"`.
