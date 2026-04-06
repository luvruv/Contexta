# Contexta ◈

**Universal AI + Search Assistant for Chrome**

Contexta is an advanced, context-aware Chrome Extension that brings Claude, GPT-4o, and Gemini right to your cursor. Highlight text anywhere on the web to launch a floating, streaming multi-model chat inside a sleek, isolated popup—without ever switching tabs.

## ✨ Features

- **In-Popup Streaming Chat:** Uses Server-Sent Events (SSE) and long-lived Service Worker ports to stream AI responses in real-time, exactly like ChatGPT does. No waiting for long loads!
- **Multi-Model Support:** Seamlessly switch between Anthropic (Claude), OpenAI (GPT-4o), and Google (Gemini) using the built-in tabs. Contexta manages separate conversation histories for each.
- **Context-Aware Prompts:** Automatically detects if your selected text is normal prose, code, or an error stack-trace, sending optimized system instructions to the AI (e.g., automatically asking for a code review or debugging help).
- **Bulletproof UI (Shadow DOM):** The popup is injected using the Web Components Shadow DOM. This means host website CSS (like Tailwind or global resets) will *never* break the popup's design.
- **Secure By Design:** API Keys are stored purely in `chrome.storage.local`. They never sync across your devices, and they are never exposed to the DOM (preventing Cross-Site Scripting theft). All API calls are routed safely through the background Service Worker.
- **Keyboard Native:** Fully navigable via keyboard (`Alt+S` to trigger, `↑`/`↓` arrows to navigate, `Enter` to send, `Esc` to close).

## 🚀 Installation (Developer Mode)

Since Contexta is currently in active development, you can load it directly into Chrome:

1. Clone or download this repository to your machine.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** using the toggle in the top right corner.
4. Click **Load unpacked** in the top left corner.
5. Select the `Contexta` folder you downloaded.
6. Pin the extension to your toolbar!

## ⚙️ Configuration

Before using the chat features, you'll need to configure at least one API key.

1. Right-click the Contexta icon in your Chrome toolbar and select **Options**.
2. Expand the API Keys section.
3. To get keys, visit the provider portals:
   - [Anthropic Console (Claude)](https://console.anthropic.com/)
   - [OpenAI Platform (GPT-4o)](https://platform.openai.com/api-keys)
   - [Google AI Studio (Gemini)](https://aistudio.google.com/app/apikey)
4. Paste your key, click **Test** to ensure it's valid, and then click **Save API Keys**.

*(Note: You can also toggle which AI providers show up in the popup via the Search Tools section in the options menu).*

## 💡 Usage

1. Highlight any text, code snippet, or error message on a webpage.
2. Press `Alt + S` (or click the extension icon).
3. The popup will intelligently analyze the context (`[TEXT]`, `[CODE]`, or `[ERROR]`) and immediately begin streaming an answer.
4. Type in the input box to ask follow-up questions!

## 🗺️ Roadmap

- **Phase 4:** Screenshot / OCR integration (`Win + Shift + S` injection to chat about images).
- **Phase 5:** System-wide Desktop application using Tauri or Electron (like Spotlight/Raycast).

## 🛠️ Tech Stack
- Vanilla JavaScript (ES6+)
- Manifest V3 Service Workers (`background.js`)
- Chrome Extension APIs (`chrome.storage`, `chrome.runtime.connect`, `chrome.scripting`)
- CSS3 (Glassmorphism, CSS Variables, Animations)

---
*Created as part of the Contexta project journey.*
