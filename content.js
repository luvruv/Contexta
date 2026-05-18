// /**
//  * content.js — Contexta Content Script (Phase 2)
//  *
//  * WHAT'S NEW IN PHASE 2:
//  * 1. SVG icons instead of emojis (crisp rendering on all platforms)
//  * 2. Keyboard navigation (Arrow keys + Enter)
//  * 3. Settings integration (reads chrome.storage.sync to show/hide tools)
//  * 4. Close animation before removing DOM
//  * 5. Guard against double-injection
//  */

// // ─── Guard: prevent double-registration ───
// if (window._contextaReady) {
//   // Already loaded — skip.
// } else {
//   window._contextaReady = true;

//   console.log("✅ Contexta content script loaded");

//   // ─── SVG Icon Definitions ───
//   // Using inline SVGs instead of emojis for crisp, consistent rendering.
//   // Emojis look different on Windows/Mac/Linux — SVGs look identical everywhere.
//   const ICONS = {
//     google: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
//     chatgpt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h8"/><path d="M8 14h5"/></svg>`,
//     gemini: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>`,
//     claude: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>`,
//     stackoverflow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/><path d="M7 17h10"/><path d="M7.5 13.5l9 1"/><path d="M8.5 10l8.5 2.5"/><path d="M10 6.5l7.5 4.5"/></svg>`
//   };

//   // ─── Tool Definitions ───
//   // WHY clipboard for AI tools?
//   // Google and StackOverflow support ?q= URL params to pre-fill search.
//   // But Gemini, ChatGPT, and Claude do NOT auto-fill from URL params.
//   // So for AI tools, we copy text to clipboard and open the page — user just pastes.
//   const TOOLS = [
//     { id: "google", label: "Google", clipboard: false, url: (q) => `https://www.google.com/search?q=${q}` },
//     { id: "chatgpt", label: "ChatGPT", clipboard: true, url: () => `https://chatgpt.com/` },
//     { id: "gemini", label: "Gemini", clipboard: true, url: () => `https://gemini.google.com/app` },
//     { id: "claude", label: "Claude", clipboard: true, url: () => `https://claude.ai/new` },
//     { id: "stackoverflow", label: "StackOverflow", clipboard: false, url: (q) => `https://stackoverflow.com/search?q=${q}` }
//   ];

//   // ─── Message Listener ───
//   chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
//     if (request.type !== "SHOW_POPUP") return;

//     const selectedText = window.getSelection().toString().trim();

//     if (!selectedText) {
//       console.log("⚠️ No text selected");
//       sendResponse({ status: "no_selection" });
//       return;
//     }

//     console.log("📩 Showing popup for:", selectedText.substring(0, 50) + "...");

//     // Load settings, then show popup with only enabled tools
//     chrome.storage.sync.get("toolSettings", (data) => {
//       const settings = data.toolSettings || {};
//       // Filter tools: if a tool's setting is explicitly false, hide it. Default = show.
//       const enabledTools = TOOLS.filter((t) => settings[t.id] !== false);
//       showPopup(selectedText, enabledTools);
//     });

//     sendResponse({ status: "popup_shown" });
//     return true; // Keep message channel open for async response
//   });

//   // ─── Popup Logic ───

//   function showPopup(text, tools) {
//     // Step 1: Remove any existing popup immediately to prevent duplicates
//     document.querySelectorAll("#contexta-host").forEach(h => h.remove());

//     // Step 2: Get position of selected text
//     const selection = window.getSelection();
//     if (!selection.rangeCount) return;

//     const range = selection.getRangeAt(0);
//     const rect = range.getBoundingClientRect();

//     // Step 3: Create Shadow DOM host
//     const host = document.createElement("div");
//     host.id = "contexta-host";
//     host.style.position = "fixed";
//     host.style.zIndex = "2147483647";
//     host.style.left = "0";
//     host.style.top = "0";
//     host.style.width = "100vw";
//     host.style.height = "100vh";
//     host.style.pointerEvents = "none";

//     document.body.appendChild(host);
//     const shadow = host.attachShadow({ mode: "open" });

//     // Step 4: Build popup HTML
//     const popup = document.createElement("div");
//     popup.className = "contexta-popup";
//     popup.style.pointerEvents = "auto";

//     // Position relative to viewport since host is fixed
//     const rects = Array.from(range.getClientRects());
//     const validRects = rects.filter(r => r.width > 0 && r.height > 0);
//     const targetRect = validRects.length > 0 ? validRects[validRects.length - 1] : rect;

//     const popupTop = targetRect.bottom + 8;
//     let popupLeft = targetRect.left;

//     popup.style.position = "absolute";
//     popup.style.top = `${popupTop}px`;
//     popup.style.left = `${popupLeft}px`;

//     const displayText = text.length > 60 ? text.substring(0, 60) + "…" : text;

//     // Build buttons HTML with SVG icons and stagger animation delay
//     const buttonsHtml = tools.map((tool, index) => `
//       <button class="contexta-btn contexta-btn-${tool.id}" data-action="${tool.id}" data-index="${index}" style="animation-delay: ${index * 0.04}s" tabindex="0">
//         <span class="contexta-btn-icon">${ICONS[tool.id]}</span>
//         ${tool.label}
//       </button>
//     `).join("");

//     popup.innerHTML = `
//       <div class="contexta-header">
//         <span class="contexta-logo">◈ Contexta</span>
//         <button class="contexta-close" aria-label="Close" tabindex="0">&times;</button>
//       </div>
//       <div class="contexta-selected-text" title="${escapeAttr(text)}">"${escapeHtml(displayText)}"</div>
//       <div class="contexta-actions">
//         ${buttonsHtml}
//       </div>
//       <div class="contexta-footer">
//         <span class="contexta-hint">↑↓ navigate · Enter select · Esc close</span>
//       </div>
//     `;

//     // Step 5: Inject styles into Shadow DOM
//     const style = document.createElement("link");
//     style.rel = "stylesheet";
//     style.href = chrome.runtime.getURL("popup.css");
//     shadow.appendChild(style);
//     shadow.appendChild(popup);

//     // Step 6: Viewport overflow handling + fade-in
//     requestAnimationFrame(() => {
//       const popupRect = popup.getBoundingClientRect();
//       const vw = window.innerWidth;
//       const vh = window.innerHeight;

//       if (popupRect.right > vw - 16) {
//         popup.style.left = `${popupLeft - (popupRect.right - vw + 16)}px`;
//       }
//       if (popupRect.bottom > vh - 16) {
//         // Place ABOVE the selection instead if it overflows bottom
//         popup.style.top = `${rect.top - popupRect.height - 8}px`;
//       }

//       popup.classList.add("contexta-visible");

//       // Auto-focus first button for keyboard navigation
//       const firstBtn = popup.querySelector(".contexta-btn");
//       if (firstBtn) firstBtn.focus();
//     });

//     // Step 7: Button click handlers
//     const encoded = encodeURIComponent(text);
//     popup.addEventListener("click", async (e) => {
//       const btn = e.target.closest("[data-action]");
//       if (!btn) return;

//       const tool = tools.find((t) => t.id === btn.dataset.action);
//       if (tool) {
//         if (tool.clipboard) {
//           try {
//             await navigator.clipboard.writeText(text);
//             // Optional: Show a quick visual feedback on the button
//             const originalText = btn.innerHTML;
//             btn.innerHTML = `<span class="contexta-btn-icon">📋</span> Copied!`;
//             setTimeout(() => {
//               window.open(tool.url(encoded), "_blank");
//               removePopup();
//             }, 500);
//             return; // Exit early to wait for the timeout
//           } catch (err) {
//             console.error("Failed to copy text: ", err);
//           }
//         }
        
//         window.open(tool.url(encoded), "_blank");
//         removePopup();
//       }
//     });

//     // Close button
//     popup.querySelector(".contexta-close").addEventListener("click", (e) => {
//       e.stopPropagation();
//       removePopup();
//     });

//     // Step 8: Keyboard Navigation
//     // Arrow Up/Down moves focus, Enter activates, Escape closes
//     popup.addEventListener("keydown", (e) => {
//       const buttons = Array.from(popup.querySelectorAll(".contexta-btn"));
//       const currentIndex = buttons.indexOf(shadow.activeElement || document.activeElement);

//       if (e.key === "ArrowDown") {
//         e.preventDefault();
//         const next = currentIndex < buttons.length - 1 ? currentIndex + 1 : 0;
//         buttons[next].focus();
//       } else if (e.key === "ArrowUp") {
//         e.preventDefault();
//         const prev = currentIndex > 0 ? currentIndex - 1 : buttons.length - 1;
//         buttons[prev].focus();
//       } else if (e.key === "Enter") {
//         e.preventDefault();
//         const focused = shadow.activeElement;
//         if (focused && focused.dataset.action) {
//           focused.click();
//         }
//       } else if (e.key === "Escape") {
//         e.preventDefault();
//         removePopup();
//       }
//     });

//     // Step 9: Dismiss on click outside
//     setTimeout(() => {
//       document.addEventListener("mousedown", handleOutsideClick);
//     }, 50);

//     document.addEventListener("keydown", handleGlobalEscape);
//     window.addEventListener("scroll", handleScroll, { capture: true, once: true });
//   }

//   function removePopup() {
//     const hosts = document.querySelectorAll("#contexta-host");
//     hosts.forEach(host => {
//       // Animate out before removing
//       const shadow = host.shadowRoot;
//       const popup = shadow?.querySelector(".contexta-popup");
//       if (popup) {
//         popup.classList.remove("contexta-visible");
//         popup.classList.add("contexta-closing");
//         // Wait for animation to finish, then remove
//         setTimeout(() => { if (host.parentNode) host.remove(); }, 180);
//       } else {
//         host.remove();
//       }
//     });
//     document.removeEventListener("mousedown", handleOutsideClick);
//     document.removeEventListener("keydown", handleGlobalEscape);
//     window.removeEventListener("scroll", handleScroll, { capture: true });
//   }

//   function handleScroll() {
//     removePopup();
//   }

//   function handleOutsideClick(e) {
//     const host = document.getElementById("contexta-host");
//     if (host && !host.contains(e.target)) {
//       removePopup();
//     }
//   }

//   function handleGlobalEscape(e) {
//     if (e.key === "Escape") {
//       removePopup();
//     }
//   }

//   // ─── Utilities ───
//   function escapeHtml(str) {
//     const d = document.createElement("div");
//     d.textContent = str;
//     return d.innerHTML;
//   }

//   function escapeAttr(str) {
//     return str.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
//   }
// }
/**
 * content.js — Contexta Content Script (Phase 3)
 *
 * ARCHITECTURE SHIFT:
 * Phase 2: Redirect popup — click a button, open a new tab
 * Phase 3: Chat panel — AI response streams directly inside the popup
 *
 * HOW STREAMING WORKS:
 * 1. User triggers popup → we connect a long-lived port to background.js
 * 2. We send { type: "START_STREAM", provider, messages } through the port
 * 3. Background.js makes the API call and sends chunks back: { type: "CHUNK", text }
 * 4. We append each chunk to the current message bubble in real time
 * 5. Background sends { type: "DONE" } — we finalize and save to storage
 *
 * STATE:
 * - In-memory: conversationsByProvider (cleared when page navigates)
 * - Persistent: chrome.storage.local (survives page navigations and Chrome restart)
 * - Loaded from storage on each popup open
 */

if (window._contextaReady) {
  // Guard: prevent double-injection on tabs where content script already loaded
} else {
  window._contextaReady = true;
  console.log("✅ Contexta v3 loaded");

  // ─── Context detection ───────────────────────────────────────────────────────
  // Detects whether the selected text looks like an error, code, or regular text.
  // This drives the system prompt — different contexts get different AI personas.
  const ERROR_SIGNALS  = /\b(error|exception|traceback|undefined is not|null reference|failed|cannot read|TypeError|SyntaxError|ReferenceError|ENOENT|ECONNREFUSED|404|500|403|unhandled|uncaught)\b/i;
  const CODE_SIGNALS   = /\b(function|const|let|var|def |class |import |return|console\.|=>|async |await |#include|public |private |interface |struct |fn |pub )\b/;

  function detectContext(text) {
    if (ERROR_SIGNALS.test(text) && (text.includes(" at ") || CODE_SIGNALS.test(text))) return "error";
    if (CODE_SIGNALS.test(text) && text.length > 30) return "code";
    return "text";
  }

  // ─── System prompts per context type ────────────────────────────────────────
  const SYSTEM_PROMPTS = {
    error: `You are a senior debugging expert. The user selected an error message or stack trace from a webpage.
Analyze it and respond with:
1. Root cause (1 sentence)
2. What went wrong (plain language, 2-3 sentences)
3. Concrete fix with code if applicable
Be direct and concise. Format code in backtick blocks.`,

    code: `You are a senior software engineer doing a code review. The user selected a code snippet.
Respond with:
1. What it does (1 sentence)
2. Any bugs, edge cases, or performance issues
3. Suggested improvement (with code if helpful)
Be concise and direct. Format code in backtick blocks.`,

    text: `You are a knowledgeable assistant. The user selected text from a webpage and wants to understand it.
Explain it clearly, define key terms in context, and provide useful background.
Be conversational and concise — max 3 paragraphs. Offer to go deeper on any aspect.`,

    image: `You are a helpful AI assistant with vision capabilities. The user has provided an image (such as a screenshot).
Analyze the image carefully. If the user asks a specific question, answer it directly and concisely.
If there is no specific question, describe what you see, highlight any errors, code, or interesting details.`
  };

  // ─── Session state ───────────────────────────────────────────────────────────
  let activeProvider = "claude";
  let conversationsByProvider = { claude: [], gpt: [], gemini: [] };
  let selectedText = "";
  let contextType = "text";
  let attachedImage = null;
  let streamingPort = null;
  let isStreaming = false;
  let currentShadow = null;

  // ─── Message listener ────────────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type !== "SHOW_POPUP") return;

    const text = window.getSelection().toString().trim();
    if (!text && !request.screenshot) {
      sendResponse({ status: "no_selection" });
      return;
    }

    selectedText = text;
    contextType = text ? detectContext(text) : "image";
    attachedImage = request.screenshot || null;

    // Load persisted conversations, then show panel
    chrome.storage.local.get(["chat_claude", "chat_gpt", "chat_gemini"], (data) => {
      conversationsByProvider = {
        claude: data.chat_claude || [],
        gpt:    data.chat_gpt    || [],
        gemini: data.chat_gemini || []
      };
      showChatPanel();
    });

    sendResponse({ status: "popup_shown" });
    return true;
  });

  // ─── Panel entry point ───────────────────────────────────────────────────────
  function showChatPanel() {
    document.querySelectorAll("#contexta-host").forEach(h => h.remove());

    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    const rects = Array.from(range.getClientRects()).filter(r => r.width > 0);
    const targetRect = rects[rects.length - 1] || range.getBoundingClientRect();

    // Shadow DOM host — fixed position, full viewport, pointer-events:none
    // so it doesn't block page interaction outside the panel
    const host = document.createElement("div");
    host.id = "contexta-host";
    host.style.cssText = "position:fixed;z-index:2147483647;left:0;top:0;width:100vw;height:100vh;pointer-events:none";
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: "open" });
    currentShadow = shadow;

    // Load CSS into shadow (shadow DOM is isolated — page CSS doesn't leak in)
    const styleLink = document.createElement("link");
    styleLink.rel = "stylesheet";
    styleLink.href = chrome.runtime.getURL("popup.css");
    shadow.appendChild(styleLink);

    const panel = buildPanel();
    shadow.appendChild(panel);

    // Position: below selection by default
    const panelTop = targetRect.bottom + 10;
    let panelLeft = targetRect.left;
    panel.style.cssText = `position:absolute;top:${panelTop}px;left:${panelLeft}px;pointer-events:auto`;

    // Viewport clamping + entry animation after first paint
    requestAnimationFrame(() => {
      const pr = panel.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (pr.right  > vw - 12) panel.style.left = `${panelLeft - (pr.right - vw + 12)}px`;
      if (pr.bottom > vh - 12) panel.style.top  = `${targetRect.top - pr.height - 10}px`;

      panel.classList.add("ctx-visible");

      // Auto-trigger first AI response if this provider has no history yet
      if (conversationsByProvider[activeProvider].length === 0) {
        triggerInitialAnalysis(panel);
      }
    });

    // Global dismiss handlers
    setTimeout(() => document.addEventListener("mousedown", handleOutsideClick), 50);
    document.addEventListener("keydown", handleGlobalEsc);
  }

  // ─── Panel HTML builder ──────────────────────────────────────────────────────
  function buildPanel() {
    const panel = document.createElement("div");
    panel.className = "ctx-panel";

    const displayText = selectedText.length > 80
      ? selectedText.substring(0, 80) + "…"
      : selectedText;

    panel.innerHTML = `
      <div class="ctx-header">
        <span class="ctx-logo">◈ Contexta</span>
        <div class="ctx-tabs" role="tablist">
          <button class="ctx-tab ${activeProvider === "claude"  ? "active" : ""}" data-p="claude"  role="tab">Claude</button>
          <button class="ctx-tab ${activeProvider === "gpt"     ? "active" : ""}" data-p="gpt"     role="tab">GPT-4o</button>
          <button class="ctx-tab ${activeProvider === "gemini"  ? "active" : ""}" data-p="gemini"  role="tab">Gemini</button>
        </div>
        <div class="ctx-header-actions">
          <button class="ctx-icon-btn ctx-clear-btn" title="Clear chat and re-analyze">↺</button>
          <button class="ctx-icon-btn ctx-close-btn" title="Close (Esc)">✕</button>
        </div>
      </div>

      <div class="ctx-context-strip">
        <span class="ctx-badge ctx-badge-${contextType}">${contextType}</span>
        <span class="ctx-ctx-text" title="${escapeAttr(selectedText)}">"${escapeHtml(displayText)}"</span>
      </div>

      <div class="ctx-messages" id="ctx-msgs"></div>

      <div class="ctx-input-row">
        <div class="ctx-input-wrapper">
          <div class="ctx-attachment-preview" style="display: ${attachedImage ? 'flex' : 'none'}">
            <img class="ctx-attachment-img" src="${attachedImage || ''}" alt="Attached image preview">
            <button class="ctx-attachment-clear" title="Remove image">×</button>
          </div>
          <textarea
            class="ctx-textarea"
            placeholder="Ask a follow-up... (or paste an image)"
            rows="1"
            aria-label="Follow-up question"
          ></textarea>
        </div>
        <button class="ctx-send-btn" title="Send (Enter)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"/>
            <polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>

      <div class="ctx-footer">
        <span class="ctx-hint">Enter send · Shift+Enter newline · Esc close</span>
        <button class="ctx-settings-link" title="API Key Settings">⚙ Settings</button>
      </div>
    `;

    attachListeners(panel);
    renderMessages(panel);
    return panel;
  }

  // ─── Event listeners ─────────────────────────────────────────────────────────
  function attachListeners(panel) {
    // Tab switching
    panel.querySelectorAll(".ctx-tab").forEach(tab => {
      tab.addEventListener("click", () => {
        if (isStreaming) return; // Don't switch tabs while streaming
        activeProvider = tab.dataset.p;
        panel.querySelectorAll(".ctx-tab").forEach(t => t.classList.toggle("active", t === tab));
        renderMessages(panel);
        if (conversationsByProvider[activeProvider].length === 0) {
          triggerInitialAnalysis(panel);
        }
      });
    });

    // Close
    panel.querySelector(".ctx-close-btn").addEventListener("click", removePanel);

    // Clear + re-analyze
    panel.querySelector(".ctx-clear-btn").addEventListener("click", () => {
      if (isStreaming) return;
      conversationsByProvider[activeProvider] = [];
      saveHistory();
      renderMessages(panel);
      triggerInitialAnalysis(panel);
    });

    // Settings
    panel.querySelector(".ctx-settings-link").addEventListener("click", () => {
      chrome.runtime.openOptionsPage();
    });

    // Input textarea
    const textarea = panel.querySelector(".ctx-textarea");
    const sendBtn  = panel.querySelector(".ctx-send-btn");
    const attachmentPreview = panel.querySelector(".ctx-attachment-preview");
    const attachmentImg = panel.querySelector(".ctx-attachment-img");
    const attachmentClear = panel.querySelector(".ctx-attachment-clear");

    attachmentClear.addEventListener("click", () => {
      attachedImage = null;
      attachmentPreview.style.display = "none";
      attachmentImg.src = "";
    });

    textarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendUserMessage(panel);
      }
      if (e.key === "Escape") removePanel();
    });

    // Paste event to capture images
    textarea.addEventListener("paste", (e) => {
      const items = (e.clipboardData || e.originalEvent.clipboardData).items;
      for (let item of items) {
        if (item.type.indexOf("image") === 0) {
          const blob = item.getAsFile();
          const reader = new FileReader();
          reader.onload = (event) => {
            attachedImage = event.target.result;
            attachmentImg.src = attachedImage;
            attachmentPreview.style.display = "flex";
            textarea.focus();
          };
          reader.readAsDataURL(blob);
          e.preventDefault(); // stop textarea from trying to read it as text
          break;
        }
      }
    });

    // Auto-resize textarea as user types
    textarea.addEventListener("input", () => {
      textarea.style.height = "auto";
      textarea.style.height = Math.min(textarea.scrollHeight, 100) + "px";
    });

    sendBtn.addEventListener("click", () => sendUserMessage(panel));
  }

  // ─── Message rendering ───────────────────────────────────────────────────────
  function renderMessages(panel) {
    const container = panel.querySelector("#ctx-msgs");
    if (!container) return;

    const msgs = conversationsByProvider[activeProvider];

    if (msgs.length === 0) {
      container.innerHTML = `
        <div class="ctx-empty-state">
          <div class="ctx-empty-icon">◈</div>
          <div class="ctx-empty-text">Analyzing with ${providerLabel(activeProvider)}...</div>
        </div>`;
      return;
    }

    container.innerHTML = msgs.map(m => `
      <div class="ctx-msg ctx-msg-${m.role}">
        ${m.role === "assistant"
          ? `<div class="ctx-msg-provider">${providerLabel(activeProvider)}</div>`
          : ""}
        <div class="ctx-msg-content">
          ${m.image ? `<img src="${m.image}" class="ctx-msg-img" alt="Attached image">` : ""}
          ${m.role === "assistant" ? formatMarkdown(m.content) : escapeHtml(m.content)}
        </div>
      </div>
    `).join("");

    container.scrollTop = container.scrollHeight;
  }

  // ─── Initial auto-analysis ───────────────────────────────────────────────────
  function triggerInitialAnalysis(panel) {
    if (!panel) panel = currentShadow?.querySelector(".ctx-panel");
    if (!panel) return;

    if (contextType === "image" && !selectedText) {
      // Do not auto-analyze if it's just an image; let the user type
      return;
    }

    const labels = { error: "debug this error", code: "review this code", text: "explain this" };
    const prompt = `Please ${labels[contextType]}:\n\n${selectedText}`;
    sendMessage(panel, prompt, true);
  }

  // ─── User-typed message ──────────────────────────────────────────────────────
  function sendUserMessage(panel) {
    const textarea = panel.querySelector(".ctx-textarea");
    const text = textarea.value.trim();
    if ((!text && !attachedImage) || isStreaming) return;

    textarea.value = "";
    textarea.style.height = "auto";
    sendMessage(panel, text, false);
  }

  // ─── Core send + streaming logic ─────────────────────────────────────────────
  function sendMessage(panel, text, isAutomatic) {
    if (isStreaming) return;
    isStreaming = true;

    const msgs = conversationsByProvider[activeProvider];

    // Add user turn to history
    const payload = { role: "user", content: text || "Please analyze this image." };
    if (attachedImage) {
      payload.image = attachedImage;
      // Clear attachment UI right after sending
      attachedImage = null;
      panel.querySelector(".ctx-attachment-preview").style.display = "none";
      panel.querySelector(".ctx-attachment-img").src = "";
    }
    
    msgs.push(payload);

    // For automatic analysis, hide the "user" bubble (it's just context setup)
    if (!isAutomatic) {
      renderMessages(panel);
    }

    // Append streaming placeholder for AI response
    const container = panel.querySelector("#ctx-msgs");
    const streamEl = document.createElement("div");
    streamEl.className = "ctx-msg ctx-msg-assistant ctx-streaming";
    streamEl.innerHTML = `
      <div class="ctx-msg-provider">${providerLabel(activeProvider)}</div>
      <div class="ctx-msg-content" id="ctx-stream-content"><span class="ctx-cursor"></span></div>
    `;
    container.appendChild(streamEl);
    container.scrollTop = container.scrollHeight;

    const contentEl = streamEl.querySelector("#ctx-stream-content");
    let accumulated = "";

    // Open long-lived port to background service worker
    streamingPort = chrome.runtime.connect({ name: "ai-stream" });

    streamingPort.onMessage.addListener((msg) => {
      if (msg.type === "CHUNK") {
        accumulated += msg.text;
        // Render markdown in real-time as chunks arrive
        contentEl.innerHTML = formatMarkdown(accumulated) + '<span class="ctx-cursor"></span>';
        container.scrollTop = container.scrollHeight;

      } else if (msg.type === "DONE") {
        streamEl.classList.remove("ctx-streaming");
        contentEl.innerHTML = formatMarkdown(accumulated);
        msgs.push({ role: "assistant", content: accumulated });
        saveHistory();
        isStreaming = false;
        streamingPort.disconnect();
        streamingPort = null;
        // Return focus to textarea for follow-up
        panel.querySelector(".ctx-textarea")?.focus();

      } else if (msg.type === "ERROR") {
        streamEl.classList.remove("ctx-streaming");
        contentEl.innerHTML = `<span class="ctx-error">${escapeHtml(msg.error)}</span>`;
        // Remove the failed user turn from history
        msgs.pop();
        isStreaming = false;
        if (streamingPort) { streamingPort.disconnect(); streamingPort = null; }
      }
    });

    streamingPort.onDisconnect.addListener(() => {
      isStreaming = false;
    });

    // Cap history at 20 messages to stay within port message size limits
    const historyToSend = msgs.slice(-20).slice(0, -1); // exclude the message we just added

    streamingPort.postMessage({
      type: "START_STREAM",
      provider: activeProvider,
      messages: [...historyToSend, payload],
      systemPrompt: SYSTEM_PROMPTS[contextType]
    });
  }

  // ─── Storage ─────────────────────────────────────────────────────────────────
  function saveHistory() {
    chrome.storage.local.set({
      chat_claude: conversationsByProvider.claude,
      chat_gpt:    conversationsByProvider.gpt,
      chat_gemini: conversationsByProvider.gemini
    });
  }

  // ─── Panel removal ───────────────────────────────────────────────────────────
  function removePanel() {
    if (streamingPort) {
      streamingPort.disconnect();
      streamingPort = null;
    }
    isStreaming = false;

    document.querySelectorAll("#contexta-host").forEach(host => {
      const shadow = host.shadowRoot;
      const panel  = shadow?.querySelector(".ctx-panel");
      if (panel) {
        panel.classList.remove("ctx-visible");
        panel.classList.add("ctx-closing");
        setTimeout(() => host.remove(), 200);
      } else {
        host.remove();
      }
    });

    document.removeEventListener("mousedown", handleOutsideClick);
    document.removeEventListener("keydown", handleGlobalEsc);
  }

  function handleOutsideClick(e) {
    const host = document.getElementById("contexta-host");
    if (host && !host.contains(e.target)) removePanel();
  }

  function handleGlobalEsc(e) {
    if (e.key === "Escape") removePanel();
  }

  // ─── Markdown formatter ──────────────────────────────────────────────────────
  // Handles code blocks, inline code, and bold.
  // IMPORTANT: We split by code blocks FIRST before HTML-escaping regular text,
  // so that code content is escaped separately (preserving < > & inside code).
  function formatMarkdown(text) {
    if (!text) return "";

    const segments = [];
    const codeBlockRe = /```([\w]*)\n?([\s\S]*?)```/g;
    let lastIndex = 0;
    let match;

    while ((match = codeBlockRe.exec(text)) !== null) {
      // Regular text before this code block
      if (match.index > lastIndex) {
        segments.push({ type: "text", content: text.slice(lastIndex, match.index) });
      }
      segments.push({ type: "code", content: match[2] });
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < text.length) {
      segments.push({ type: "text", content: text.slice(lastIndex) });
    }

    return segments.map(seg => {
      if (seg.type === "code") {
        return `<pre><code>${escapeHtml(seg.content.trim())}</code></pre>`;
      }
      // Regular text: escape HTML, then apply inline formatting
      let html = escapeHtml(seg.content);
      // Inline code: `code`
      html = html.replace(/`([^`\n]+)`/g, "<code>$1</code>");
      // Bold: **text**
      html = html.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
      // Newlines → line breaks
      html = html.replace(/\n/g, "<br>");
      return html;
    }).join("");
  }

  // ─── Utilities ───────────────────────────────────────────────────────────────
  function escapeHtml(str) {
    if (!str) return "";
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }

  function escapeAttr(str) {
    return String(str).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function providerLabel(p) {
    return { claude: "Claude", gpt: "GPT-4o", gemini: "Gemini" }[p] || p;
  }
}