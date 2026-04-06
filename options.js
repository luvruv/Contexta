// /**
//  * options.js — Contexta Settings Page Logic
//  *
//  * Saves/loads user preferences using chrome.storage.sync.
//  * chrome.storage.sync syncs across devices if the user is signed into Chrome.
//  *
//  * Default: all tools enabled.
//  */

// const DEFAULT_SETTINGS = {
//   google: true,
//   chatgpt: true,
//   gemini: true,
//   claude: true,
//   stackoverflow: true
// };

// // Load saved settings on page open
// document.addEventListener("DOMContentLoaded", async () => {
//   const data = await chrome.storage.sync.get("toolSettings");
//   const settings = data.toolSettings || DEFAULT_SETTINGS;

//   // Apply saved state to each toggle
//   document.querySelectorAll(".tool-toggle").forEach((toggle) => {
//     const tool = toggle.dataset.tool;
//     toggle.checked = settings[tool] !== false; // default to true
//   });

//   // Listen for changes
//   document.querySelectorAll(".tool-toggle").forEach((toggle) => {
//     toggle.addEventListener("change", saveSettings);
//   });

//   // Shortcuts link (can't navigate to chrome:// from extension page directly)
//   document.getElementById("shortcuts-link").addEventListener("click", (e) => {
//     e.preventDefault();
//     // Open the shortcuts page in a new tab
//     chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
//   });
// });

// async function saveSettings() {
//   const settings = {};
//   document.querySelectorAll(".tool-toggle").forEach((toggle) => {
//     settings[toggle.dataset.tool] = toggle.checked;
//   });

//   await chrome.storage.sync.set({ toolSettings: settings });

//   // Show save confirmation
//   const status = document.getElementById("save-status");
//   status.textContent = "✓ Settings saved";
//   status.classList.add("visible");
//   setTimeout(() => status.classList.remove("visible"), 1500);
// }
/**
 * options.js — Contexta Settings Page (Phase 3)
 *
 * WHY chrome.storage.local FOR KEYS (not sync)?
 * chrome.storage.sync roams across devices. API keys should NOT roam —
 * if a user signs into Chrome on a shared computer their keys would sync there.
 * Local storage stays on this device only.
 *
 * WHY chrome.storage.sync FOR TOOL TOGGLES?
 * Tool preferences (which providers to show) are safe to sync — they're
 * preferences, not secrets. Syncing means the popup works the same on all
 * of the user's computers without re-configuring.
 */

// ─── Tool visibility settings ─────────────────────────────────────────────────
const DEFAULT_TOOL_SETTINGS = {
  claude: true,
  gpt: true,
  gemini: true
};

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  await loadApiKeys();
  await loadToolSettings();
  attachApiKeyListeners();
  attachToolToggleListeners();
  attachShortcutLink();
});

// ─── API Key management ───────────────────────────────────────────────────────

async function loadApiKeys() {
  // Retrieve from local storage (not sync — keys stay on this device)
  const data = await chrome.storage.local.get(["key_claude", "key_openai", "key_gemini"]);

  if (data.key_claude) document.getElementById("key-claude").value = data.key_claude;
  if (data.key_openai) document.getElementById("key-openai").value = data.key_openai;
  if (data.key_gemini) document.getElementById("key-gemini").value = data.key_gemini;
}

function attachApiKeyListeners() {
  // Show / hide key toggle
  document.querySelectorAll(".key-show-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      btn.textContent = isHidden ? "Hide" : "Show";
    });
  });

  // Test key button — sends TEST_KEY to background.js
  document.querySelectorAll(".key-test-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const provider = btn.dataset.provider;
      const statusId = btn.dataset.status;
      const statusEl = document.getElementById(statusId);

      // Save first so background reads the freshest value
      await saveApiKeys(true /* silent */);

      statusEl.textContent = "Testing…";
      statusEl.className = "key-status key-testing";
      btn.disabled = true;

      const result = await chrome.runtime.sendMessage({ type: "TEST_KEY", provider });

      btn.disabled = false;
      if (result.success) {
        statusEl.textContent = "✓ Valid";
        statusEl.className = "key-status key-valid";
      } else {
        statusEl.textContent = `✗ ${result.error || "Invalid"}`;
        statusEl.className = "key-status key-invalid";
      }

      // Auto-clear status after 6 seconds
      setTimeout(() => { statusEl.textContent = ""; statusEl.className = "key-status"; }, 6000);
    });
  });

  // Save keys button
  document.getElementById("save-keys-btn").addEventListener("click", () => saveApiKeys(false));
}

async function saveApiKeys(silent = false) {
  const keys = {
    key_claude: document.getElementById("key-claude").value.trim(),
    key_openai: document.getElementById("key-openai").value.trim(),
    key_gemini: document.getElementById("key-gemini").value.trim()
  };

  await chrome.storage.local.set(keys);

  if (!silent) {
    const btn = document.getElementById("save-keys-btn");
    const original = btn.textContent;
    btn.textContent = "✓ Saved!";
    btn.classList.add("saved");
    setTimeout(() => {
      btn.textContent = original;
      btn.classList.remove("saved");
    }, 2000);
  }
}

// ─── Tool visibility settings ─────────────────────────────────────────────────

async function loadToolSettings() {
  const data = await chrome.storage.sync.get("toolSettings");
  const settings = data.toolSettings || DEFAULT_TOOL_SETTINGS;

  document.querySelectorAll(".tool-toggle").forEach(toggle => {
    toggle.checked = settings[toggle.dataset.tool] !== false;
  });
}

function attachToolToggleListeners() {
  document.querySelectorAll(".tool-toggle").forEach(toggle => {
    toggle.addEventListener("change", saveToolSettings);
  });
}

async function saveToolSettings() {
  const settings = {};
  document.querySelectorAll(".tool-toggle").forEach(toggle => {
    settings[toggle.dataset.tool] = toggle.checked;
  });

  await chrome.storage.sync.set({ toolSettings: settings });

  // Show save confirmation
  const status = document.getElementById("save-status");
  status.textContent = "✓ Settings saved";
  status.classList.add("visible");
  setTimeout(() => status.classList.remove("visible"), 1500);
}

// ─── Keyboard shortcut link ───────────────────────────────────────────────────
function attachShortcutLink() {
  const link = document.getElementById("shortcuts-link");
  if (!link) return;
  link.addEventListener("click", (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  });
}