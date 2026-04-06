# Contexta — Full Walkthrough

## Project Structure

```
Contexta/
├── manifest.json        ← Extension config (icons, permissions, options page)
├── background.js        ← Service worker (shortcut → message → content script)
├── content.js           ← Popup logic (Shadow DOM, SVG icons, keyboard nav, settings)
├── popup.css            ← Popup styles (animations, focus rings, brand colors)
├── options.html         ← Settings page (toggle tools, shortcut info)
├── options.js           ← Settings logic (chrome.storage.sync)
├── options.css          ← Settings page styles (dark theme)
└── icons/
    ├── icon.svg         ← Extension icon (purple-blue gem)
    └── generate_icons.html  ← Helper to generate PNGs (optional)
```

## Features Implemented

| # | Feature | Implementation |
|---|---------|---------------|
| 1 | **SVG Icons** | Inline SVGs in [content.js](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/content.js) — crisp on all OS, no emoji inconsistency |
| 2 | **Toolbar Icon** | SVG gem icon in `icons/` — purple-blue gradient on dark background |
| 3 | **Animations** | Staggered slide-in, hover lift+glow, press spring-down, fade-out close |
| 4 | **Keyboard Nav** | ↑↓ to move focus, Enter to activate, Escape to close, auto-focus first |
| 5 | **Settings Page** | Toggle switches per tool, saved via `chrome.storage.sync`, auto-save |

## How to Test

1. **Reload extension**: `chrome://extensions/` → reload ↻ (or Load unpacked)
2. **Popup**: Select text → **Alt+S** → popup with SVG icons appears
3. **Animations**: Watch buttons slide in sequentially, hover for glow effect
4. **Keyboard**: Press ↓/↑ to navigate buttons, Enter to open, Escape to close
5. **Settings**: Right-click extension icon → Options → toggle tools off/on → try popup again
6. **Icon**: Check the Chrome toolbar — Contexta should show the gem icon

> [!TIP]
> If you want PNG icons instead of SVG, open [icons/generate_icons.html](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/icons/generate_icons.html) in Chrome, click the button, and move the downloaded PNGs into the `icons/` folder. Then update [manifest.json](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/manifest.json) to point to `icon16.png`, `icon48.png`, `icon128.png`.
