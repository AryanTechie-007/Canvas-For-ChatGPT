<p align="center">
  <img src="assets/icon.png" width="128" height="128" alt="Canvas for ChatGPT Icon" />
</p>

# Canvas for ChatGPT

Transform [ChatGPT](https://chatgpt.com/) into a calm, ultra-responsive workspace with zero-lag rendering, bundled offline presets, wallpaper filters, one-click theme profiles, an `Alt+Shift+C` keyboard shortcut & floating quick toggle, custom page text colors, custom uploaded chat fonts, and customizable sidebar frosting.

---

## Features

- **Zero-Lag CSS-First Engine (`v4.4.0`)**: Streamlined pure-CSS rendering pipeline that eliminates `getComputedStyle` and `getBoundingClientRect` DOM walks, attribute-thrashing observers, and heavy `:has()` layout scans during ChatGPT streaming and typing.
- **Cross-Browser Compatibility**: Full-parity packages for **Chromium** (Chrome, Brave, Edge, Opera, Vivaldi, Arc) and **Mozilla Firefox** (with `browser_specific_settings.gecko`, `commands`, and `data_collection_permissions`).
- **Bundled Offline Presets**: Four built-in client-side wallpapers ready instantaneously with zero network delay — *Twilight Peaks*, *Cosmic Nebula*, *Misty Pines*, and *Northern Aurora (Animated GIF)*.
- **Local Media Uploads & Custom URLs**: Upload static images, animated GIFs, or looping videos (`MP4`, `WEBM`, `OGG`, `MOV`) directly from your computer, or paste any direct image/video URL with a live saved gallery.
- **Wallpaper Filters (Real-Time)**: Tune **Brightness** (`0%–200%`), **Contrast** (`0%–200%`), **Saturation** (`0%–200%`), and **Grayscale** (`0%–100%`) alongside **Image Opacity** (`0–1`), **Image Blur** (`0px–100px`), and **Gradient Opacity** (`0–1`), with a one-click **Reset Filters** control.
- **`Alt+Shift+C` Shortcut & On-Page Quick Toggle**: Press `Alt+Shift+C` anywhere or click the subtle floating **Canvas On / Off** glass pill directly on ChatGPT to toggle Canvas Mode without opening the popup (plus a popup switch to show or hide the floating pill).
- **Theme Profiles & Starter Themes**: Includes four curated one-click starter looks (**Frosted Minimal**, **Neon Glass**, **Warm Paper**, **Aurora Mono**) plus custom saved profiles that capture and restore your complete setup (wallpaper, filters, opacity, blur, gradient, sidebar frosting, text color, and font) in one click.
- **Sidebar Style & Frosting**: Switch between a completely transparent **Clean (`0%`)** sidebar or **Frosted (`1%–100%`)** glass tint & blur.
- **Custom Page Text Color & Uploaded Fonts**: Choose any page text hex color (preserving dialogs, code blocks, and the composer) and upload `.woff2`, `.woff`, `.ttf`, or `.otf` font files loaded safely via binary `FontFace` (preserving monospace `<pre>`/`<code>` blocks and KaTeX math).
- **SPA & DOM Resilience**: Detects client-side route transitions (`pushState`, `replaceState`, `popstate`, Navigation API) and recovers automatically from React DOM updates via `MutationObserver`.

---

## Privacy & Permissions

**Canvas for ChatGPT runs 100% client-side.**

- Zero telemetry, zero analytics, and zero external backend API calls.
- All preferences, saved backgrounds, uploaded fonts, and theme profiles are stored locally in `chrome.storage.local` / `browser.storage.local` (backed by `@plasmohq/storage` with a direct `storage.local` fallback, preserving existing `chatgpt-custom-bg:cfg` data across upgrades).
- **Manifest permissions**:
  - `storage`: Stores settings, saved media, fonts, and theme profiles locally.
  - `unlimitedStorage`: Allows storing large uploaded wallpapers, GIFs, and looping videos without hitting the standard 10 MB local quota.
  - Host permissions `https://chatgpt.com/*` and `https://chat.openai.com/*`: Injects the content script (`document_idle`) exclusively on ChatGPT.

---

## Browser Installation Guide

Download **`canvas-for-chatgpt-v4.4.0.zip`** (for Chromium browsers) or **`canvas-for-chatgpt-v4.4.0-firefox.zip`** (for Firefox) from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-For-ChatGPT/releases) and **extract the ZIP** into a permanent folder on your computer (do not delete that folder afterward—or if updating locally, replace/extract into your folder and click **Reload** (`↻`) on the extension card).

### Google Chrome
1. Go to `chrome://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder (containing `manifest.json`).
4. Pin **Canvas for ChatGPT** from the Extensions toolbar menu and refresh `chatgpt.com`.

### Brave
1. Go to `brave://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Pin it from the Extensions toolbar menu and refresh `chatgpt.com`.

### Microsoft Edge
1. Go to `edge://extensions`
2. Enable **Developer mode** (left sidebar / top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Show it on the toolbar via the Extensions menu and refresh `chatgpt.com`.

### Opera / Opera GX
1. Go to `opera://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Pin it via the Extensions cube icon and refresh `chatgpt.com`.

### Vivaldi
1. Go to `vivaldi://extensions`
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Refresh `chatgpt.com` and open the extension from the address bar.

### Arc (Chromium)
1. Go to `arc://extensions` (or `chrome://extensions`).
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the extracted folder.
4. Refresh `chatgpt.com` and open the extension from the toolbar / Site Control menu.

### Mozilla Firefox
1. Download **`canvas-for-chatgpt-v4.4.0-firefox.zip`** from [GitHub Releases](https://github.com/AryanTechie-007/Canvas-For-ChatGPT/releases) (or build locally via `npm run build:firefox`).
2. Open `about:debugging#/runtime/this-firefox` in Firefox (for local unpacked testing) or install the signed add-on via Firefox Add-ons (AMO).
3. Click **Load Temporary Add-on…** and select `canvas-for-chatgpt-v4.4.0-firefox.zip` (or `build/firefox-mv2-prod/manifest.json`).
4. Open or refresh `chatgpt.com`.

### Safari
- Not supported directly: the packaged builds target Chromium Manifest V3 (`chrome-mv3`) and Firefox WebExtension (`firefox-mv2`).

---

## Development & Verification

### Prerequisites

- Node.js 18 or later
- npm or pnpm

### Commands

```bash
# Install dependencies
npm install

# Start Plasmo dev server with live reload
npm run dev

# Type-check TypeScript sources
npm run typecheck

# Build production bundles (Chromium & Firefox)
npm run build
npm run build:firefox

# Run headless Chromium CDP verification & streaming lag benchmark suite
npm test

# Package release zips (Chromium + Firefox)
npm run package:all
```

### Architecture

- `background.ts`: Lightweight background service worker (MV3) / script (MV2) handling the `Alt+Shift+C` (`toggle-canvas`) browser command and syncing toolbar badge state.
- `content.ts`: Zero-lag content script managing backdrop injection, optical filters, floating quick toggle pill & toast feedback, `Alt+Shift+C` key listener, O(1) DOM recovery, one-time composer pill binding, SPA route persistence, and theme synchronization.
- `lib/types.ts`: Shared TypeScript contracts for config, theme profiles, fonts, and runtime messages.
- `lib/presets.ts`: Bundled offline WebP/GIF preset wallpapers.
- `lib/profiles.ts`: Bundled starter theme profiles (*Frosted Minimal*, *Neon Glass*, *Warm Paper*, *Aurora Mono*), CSS backdrop filter builder, and profile sanitization/matching helpers.
- `lib/fonts.ts`: Font file validation, MIME normalization, `FileReader` data URL conversion, base64 decoding, and `FontFace` verification.
- `lib/media.ts`: Media validation, video detection, and local `FileReader` data URL conversion.
- `lib/raw-storage.ts` & `lib/storage.ts`: Normalized configuration persistence via `@plasmohq/storage` and `chrome.storage.local`.
- `lib/styles.ts`: Pure-CSS transparency, configurable sidebar frosting, custom page text color overrides, custom uploaded font styling, rounded composer pill, and dark/light gradient definitions.
- `popup.tsx` & `popup.css`: Tabbed toolbar popup UI (**Backdrop**, **Filters & Style**, **Themes**) with coalesced real-time sliders, quick toggle setting, text color picker, custom font uploader, and theme profile manager.
- `options.tsx` & `options.css`: Options and documentation viewer rendering `README.md`.
- `test/run-browser-tests.js`: End-to-end headless Chromium CDP suite validating Manifest V3 & Firefox MV2 build compliance, popup + content integration, filters, keyboard shortcut + quick toggle, theme profiles, SPA stability, desktop/mobile sidebar & composer styling, streaming performance, and Options page rendering.

---

## License

Licensed under the MIT License. Copyright (c) 2026 AryanTechie-007.
