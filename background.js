// /**
//  * background.js — Contexta Service Worker
//  *
//  * WHY THIS ARCHITECTURE:
//  * The background service worker is the "brain" of the extension. It listens
//  * for the keyboard shortcut and tells the content script to show the popup.
//  *
//  * KEY DESIGN DECISIONS:
//  * 1. We use chrome.scripting.executeScript as a FALLBACK to ensure the content
//  *    script is loaded. This handles the case where the user installs the
//  *    extension on a tab that was already open (content scripts only auto-inject
//  *    on NEW page loads).
//  *
//  * 2. We wrap everything in async/await for cleaner error handling instead of
//  *    nested callbacks.
//  *
//  * 3. We send a simple { type: "SHOW_POPUP" } message. The content script
//  *    handles everything else (getting selected text, positioning, rendering).
//  *    This keeps the background script thin — it only routes commands.
//  */

// chrome.commands.onCommand.addListener(async (command) => {
//   if (command !== "trigger-search") return;

//   try {
//     // Step 1: Get the currently active tab
//     const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

//     if (!tab?.id) {
//       console.warn("⚠️ No active tab found");
//       return;
//     }

//     // Skip chrome:// and other restricted pages where we can't inject
//     if (tab.url?.startsWith("chrome://") || tab.url?.startsWith("chrome-extension://")) {
//       console.warn("⚠️ Cannot inject into restricted page:", tab.url);
//       return;
//     }

//     // Step 2: Ensure content script is injected
//     // This is the FALLBACK for tabs that were open before extension install.
//     // On fresh page loads, manifest.json's content_scripts handles injection.
//     // executeScript is idempotent — if the script is already loaded, our
//     // content.js guards against double-registration.
//     try {
//       await chrome.scripting.executeScript({
//         target: { tabId: tab.id },
//         files: ["content.js"]
//       });
//       await chrome.scripting.insertCSS({
//         target: { tabId: tab.id },
//         files: ["popup.css"]
//       });
//     } catch (injectionError) {
//       // This is expected on pages where injection isn't allowed (e.g. chrome web store)
//       console.warn("⚠️ Script injection failed (page may be restricted):", injectionError.message);
//       return;
//     }

//     // Step 3: Send message to content script
//     // Small delay to let the just-injected script initialize
//     setTimeout(async () => {
//       try {
//         await chrome.tabs.sendMessage(tab.id, { type: "SHOW_POPUP" });
//         console.log("✅ SHOW_POPUP message sent to tab", tab.id);
//       } catch (msgError) {
//         console.error("❌ Message send failed:", msgError.message);
//       }
//     }, 100);

//   } catch (error) {
//     console.error("❌ Command handler error:", error.message);
//   }
// });
/**
 * background.js — Contexta Service Worker (Phase 3)
 *
 * NEW IN PHASE 3:
 * 1. Port-based AI streaming (chrome.runtime.connect keeps SW alive during stream)
 * 2. SSE stream parsers for Claude, OpenAI, Gemini
 * 3. API key validation (TEST_KEY message handler)
 * 4. All API keys read from chrome.storage.local — never exposed to content scripts
 *
 * SECURITY MODEL:
 * Content scripts run inside web pages and can be inspected by any site.
 * Therefore: content.js NEVER sees API keys. It sends a message here,
 * background.js reads the key from storage and makes the fetch call,
 * then streams results back chunk by chunk via the port.
 */

// ─── Provider config ──────────────────────────────────────────────────────────
const PROVIDERS = {
  claude: {
    storageKey: "key_claude",
    chatModel:  "claude-sonnet-4-6",
    testModel:  "claude-haiku-4-5-20251001"
  },
  gpt: {
    storageKey: "key_openai",
    chatModel:  "gpt-4o",
    testModel:  "gpt-4o-mini"
  },
  gemini: {
    storageKey: "key_gemini",
    chatModel:  "gemini-1.5-flash",
    testModel:  "gemini-1.5-flash"
  }
};

// ─── Keyboard shortcut → show popup ──────────────────────────────────────────
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "trigger-search" && command !== "capture-screenshot") return;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    if (tab.url?.startsWith("chrome://") || tab.url?.startsWith("chrome-extension://")) {
      console.warn("⚠️ Cannot inject into restricted page:", tab.url);
      return;
    }

    let screenshotUrl = null;
    if (command === "capture-screenshot") {
      screenshotUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 80 });
    }

    // Inject content script as a fallback for pre-existing tabs
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
      await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ["popup.css"] });
    } catch (injectionError) {
      console.warn("⚠️ Injection failed:", injectionError.message);
      return;
    }

    setTimeout(async () => {
      try {
        await chrome.tabs.sendMessage(tab.id, { 
          type: "SHOW_POPUP", 
          screenshot: screenshotUrl 
        });
      } catch (e) {
        console.error("❌ Message failed:", e.message);
      }
    }, 100);

  } catch (error) {
    console.error("❌ Command handler error:", error.message);
  }
});

// ─── Port-based streaming ─────────────────────────────────────────────────────
// WHY PORTS, NOT sendMessage?
// chrome.tabs.sendMessage is fire-and-forget — it can't stream multiple chunks.
// chrome.runtime.connect creates a long-lived channel that stays open for
// the entire duration of the API stream. This also keeps the service worker
// alive (SW can be terminated after 30s of inactivity without an open port).
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "ai-stream") return;

  port.onMessage.addListener(async (msg) => {
    if (msg.type !== "START_STREAM") return;

    const { provider, messages, systemPrompt } = msg;

    try {
      await streamFromProvider(provider, messages, systemPrompt, port);
    } catch (err) {
      // Port might be disconnected if user closed the popup mid-stream
      try { port.postMessage({ type: "ERROR", error: err.message }); } catch (_) {}
    }
  });

  port.onDisconnect.addListener(() => {
    // User closed popup — nothing to clean up, fetch will GC naturally
  });
});

// ─── Provider dispatcher ──────────────────────────────────────────────────────
async function streamFromProvider(provider, messages, systemPrompt, port) {
  const cfg = PROVIDERS[provider];
  if (!cfg) throw new Error(`Unknown provider: ${provider}`);

  const data = await chrome.storage.local.get(cfg.storageKey);
  const apiKey = data[cfg.storageKey]?.trim();

  if (!apiKey) {
    port.postMessage({
      type: "ERROR",
      error: `No API key for ${provider}. Open Settings (⚙) and add your key.`
    });
    return;
  }

  if (provider === "claude")  await streamClaude(apiKey, messages, systemPrompt, port, cfg.chatModel);
  if (provider === "gpt")    await streamOpenAI(apiKey, messages, systemPrompt, port, cfg.chatModel);
  if (provider === "gemini") await streamGemini(apiKey, messages, systemPrompt, port, cfg.chatModel);
}

// ─── Claude (Anthropic) ───────────────────────────────────────────────────────
async function streamClaude(apiKey, messages, systemPrompt, port, model) {
  const formattedMessages = messages.map(m => {
    if (m.image) {
      const [meta, data] = m.image.split(",");
      const media_type = meta.split(":")[1].split(";")[0];
      return {
        role: m.role,
        content: [
          { type: "image", source: { type: "base64", media_type, data } },
          { type: "text", text: m.content }
        ]
      };
    }
    return { role: m.role, content: m.content };
  });

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      system: systemPrompt,
      messages: formattedMessages,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `Claude API error ${response.status}`);
  }

  await processSSE(response, port, (parsed) => {
    if (parsed.type === "content_block_delta" && parsed.delta?.type === "text_delta") {
      return parsed.delta.text;
    }
    return null;
  });
}

// ─── OpenAI (GPT-4o) ──────────────────────────────────────────────────────────
async function streamOpenAI(apiKey, messages, systemPrompt, port, model) {
  const formattedMessages = [
    { role: "system", content: systemPrompt },
    ...messages.map(m => {
      if (m.image) {
        return {
          role: m.role,
          content: [
            { type: "text", text: m.content },
            { type: "image_url", image_url: { url: m.image } }
          ]
        };
      }
      return { role: m.role, content: m.content };
    })
  ];

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      messages: formattedMessages,
      stream: true
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI API error ${response.status}`);
  }

  await processSSE(response, port, (parsed) => {
    return parsed.choices?.[0]?.delta?.content || null;
  });
}

// ─── Gemini ───────────────────────────────────────────────────────────────────
async function streamGemini(apiKey, messages, systemPrompt, port, model) {
  const contents = messages.map(m => {
    const parts = [{ text: m.content }];
    if (m.image) {
      const [meta, data] = m.image.split(",");
      const mimeType = meta.split(":")[1].split(";")[0];
      parts.unshift({ inlineData: { mimeType, data } });
    }
    return {
      role: m.role === "assistant" ? "model" : "user",
      parts
    };
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${apiKey}&alt=sse`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { maxOutputTokens: 1024 }
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `Gemini API error ${response.status}`);
  }

  await processSSE(response, port, (parsed) => {
    return parsed.candidates?.[0]?.content?.parts?.[0]?.text || null;
  });
}

// ─── Generic SSE stream processor ────────────────────────────────────────────
// All three providers send Server-Sent Events: lines starting with "data: "
// followed by JSON. We read the stream chunk by chunk, split on newlines,
// parse each data line, extract the text delta, and relay it to the port.
async function processSSE(response, port, extractText) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      // Keep the last (possibly incomplete) line in the buffer
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const raw = line.slice(6).trim();
        if (raw === "[DONE]" || raw === "") continue;

        try {
          const parsed = JSON.parse(raw);
          const text = extractText(parsed);
          if (text) {
            // Guard: port might be disconnected if popup was closed
            try { port.postMessage({ type: "CHUNK", text }); } catch (_) { return; }
          }
        } catch (_) {
          // Skip malformed JSON lines (heartbeats, comments, etc.)
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  try { port.postMessage({ type: "DONE" }); } catch (_) {}
}

// ─── API key tester ───────────────────────────────────────────────────────────
// Called from the settings page to validate a key before saving.
// Uses cheaper/smaller models to avoid unnecessary cost.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== "TEST_KEY") return false;

  testApiKey(msg.provider)
    .then(result => sendResponse(result))
    .catch(err => sendResponse({ success: false, error: err.message }));

  return true; // Keep channel open for async response
});

async function testApiKey(provider) {
  const cfg = PROVIDERS[provider];
  if (!cfg) return { success: false, error: "Unknown provider" };

  const data = await chrome.storage.local.get(cfg.storageKey);
  const apiKey = data[cfg.storageKey]?.trim();
  if (!apiKey) return { success: false, error: "No key saved" };

  try {
    if (provider === "claude") {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: cfg.testModel,
          max_tokens: 5,
          messages: [{ role: "user", content: "Hi" }]
        })
      });
      if (r.ok) return { success: true };
      const err = await r.json().catch(() => ({}));
      return { success: false, error: err.error?.message || `Status ${r.status}` };
    }

    if (provider === "gpt") {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: cfg.testModel,
          max_tokens: 5,
          messages: [{ role: "user", content: "Hi" }]
        })
      });
      if (r.ok) return { success: true };
      const err = await r.json().catch(() => ({}));
      return { success: false, error: err.error?.message || `Status ${r.status}` };
    }

    if (provider === "gemini") {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${cfg.testModel}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: "Hi" }] }] })
        }
      );
      if (r.ok) return { success: true };
      const err = await r.json().catch(() => ({}));
      return { success: false, error: err.error?.message || `Status ${r.status}` };
    }

  } catch (e) {
    return { success: false, error: e.message };
  }

  return { success: false, error: "Unknown provider" };
}