# Contexta Phase 2: Polish & Features

## Overview
5 enhancements to make Contexta feel production-ready: professional icons, animations, keyboard navigation, and a settings page.

---

## Proposed Changes

### Feature 1: SVG Icons (Replace Emojis)

#### [MODIFY] [content.js](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/content.js)
- Replace emoji strings (`🔍`, `🤖`, etc.) with inline SVG icons
- SVGs render crisply at any size, work on all OS/browsers (emojis look different per OS)

#### [MODIFY] [popup.css](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/popup.css)
- Style SVG icons (size, color matching the brand accents)

---

### Feature 2: Extension Toolbar Icon

#### [NEW] [icons/](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/icons/)
- Generate `icon16.png`, `icon48.png`, `icon128.png` using image generation
- Professional logo for the Chrome toolbar and extensions page

#### [MODIFY] [manifest.json](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/manifest.json)
- Add `"icons"` field pointing to the 3 sizes

---

### Feature 3: Smooth Animations & Micro-interactions

#### [MODIFY] [popup.css](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/popup.css)
- Button hover: subtle glow + slight lift (translateY)
- Button press: spring-down effect
- Staggered fade-in for each button (cascading animation)
- Smooth close animation (fade-out + scale-down)

#### [MODIFY] [content.js](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/content.js)
- Add close animation before removing DOM (wait for animation to finish)

---

### Feature 4: Keyboard Navigation

#### [MODIFY] [content.js](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/content.js)
- Arrow Up/Down to move focus between buttons
- Enter to activate the focused button
- Visual focus ring on the active button
- Auto-focus first button when popup opens

#### [MODIFY] [popup.css](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/popup.css)
- Focus ring styles for keyboard navigation

---

### Feature 5: Settings Page

#### [NEW] [options.html](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/options.html)
- Clean dark-themed settings page
- Toggle switches for each AI tool (enable/disable)
- Shows the current keyboard shortcut with link to Chrome shortcuts page

#### [NEW] [options.js](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/options.js)
- Save/load preferences via `chrome.storage.sync`
- Default: all tools enabled

#### [NEW] [options.css](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/options.css)
- Dark theme matching the popup aesthetic

#### [MODIFY] [manifest.json](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/manifest.json)
- Add `"options_page": "options.html"`
- Add `"storage"` permission for saving preferences

#### [MODIFY] [content.js](file:///c:/Users/Acer/OneDrive/Desktop/Contexta/content.js)
- Read settings from `chrome.storage.sync` to show/hide tools based on user preferences

---

## Verification Plan

### Manual Verification
1. Reload extension → Verify toolbar shows the new icon
2. Select text + Alt+S → Popup shows SVG icons (not emojis)
3. Hover buttons → See glow/lift animation
4. Use Arrow keys → Focus moves between buttons, Enter activates
5. Right-click extension → Options → Settings page opens
6. Toggle off "Claude" → Popup no longer shows Claude button
7. Re-enable → Claude button reappears
