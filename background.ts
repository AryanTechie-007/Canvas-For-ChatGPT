import {
  parseRawConfigObject,
  readRawConfig,
  watchRawConfig,
  writeRawConfig
} from "./lib/raw-storage";
import type { RuntimeMessage } from "./lib/types";

const TOGGLE_COMMAND = "toggle-canvas";
const CHATGPT_TAB_PATTERNS = [
  "https://chatgpt.com/*",
  "https://chat.openai.com/*"
];
const SHORTCUT_DEDUP_MS = 180;

let lastShortcutToggleAt = 0;
let toggleQueue: Promise<boolean> = Promise.resolve(true);

interface ActionBadgeApi {
  setBadgeText?: (details: { text: string }) => Promise<void> | void;
  setBadgeBackgroundColor?: (details: {
    color: string;
  }) => Promise<void> | void;
  setBadgeTextColor?: (details: { color: string }) => Promise<void> | void;
  setTitle?: (details: { title: string }) => Promise<void> | void;
}

function getActionApi(): ActionBadgeApi | undefined {
  const g = globalThis as {
    chrome?: {
      action?: ActionBadgeApi;
      browserAction?: ActionBadgeApi;
    };
  };
  return g.chrome?.action ?? g.chrome?.browserAction;
}

function readEnabledFlag(raw: unknown): boolean {
  const obj = parseRawConfigObject(raw);
  return typeof obj?.enabled === "boolean" ? obj.enabled : true;
}

function syncActionState(enabled: boolean): void {
  const api = getActionApi();
  if (!api) return;

  try {
    void api.setTitle?.({
      title: enabled
        ? "Canvas for ChatGPT (Active — Alt+Shift+C)"
        : "Canvas for ChatGPT (Paused — Alt+Shift+C)"
    });
    void api.setBadgeText?.({ text: enabled ? "" : "OFF" });
    if (!enabled) {
      void api.setBadgeBackgroundColor?.({ color: "#374151" });
      void api.setBadgeTextColor?.({ color: "#f3f5f8" });
    }
  } catch {
    // Ignore unsupported badge API calls
  }
}

function notifyChatGptTabs(enabled: boolean, source: string): void {
  try {
    chrome.tabs?.query?.({ url: CHATGPT_TAB_PATTERNS }, (tabs) => {
      if (chrome.runtime?.lastError || !tabs) return;
      for (const tab of tabs) {
        if (tab.id == null) continue;
        try {
          chrome.tabs.sendMessage(
            tab.id,
            {
              type: "CANVAS_TOGGLE_FEEDBACK",
              enabled,
              source
            } satisfies RuntimeMessage,
            () => {
              // Consume lastError for tabs without content script ready
              void chrome.runtime?.lastError;
            }
          );
        } catch {
          // Ignore unreachable tab
        }
      }
    });
  } catch {
    // Ignore tabs API errors
  }
}

function toggleCanvasViaShortcut(source: string): Promise<boolean> {
  const now = Date.now();
  if (now - lastShortcutToggleAt < SHORTCUT_DEDUP_MS) {
    return toggleQueue;
  }
  lastShortcutToggleAt = now;

  toggleQueue = toggleQueue
    .catch(() => true)
    .then(async () => {
      const raw = await readRawConfig();
      const obj = parseRawConfigObject(raw) ?? {};
      const currentEnabled = readEnabledFlag(obj);
      const nextEnabled = !currentEnabled;

      await writeRawConfig({
        ...obj,
        enabled: nextEnabled
      });
      syncActionState(nextEnabled);
      notifyChatGptTabs(nextEnabled, source);
      return nextEnabled;
    });

  return toggleQueue;
}

chrome.commands?.onCommand?.addListener((command) => {
  if (command !== TOGGLE_COMMAND) return;
  void toggleCanvasViaShortcut("command");
});

chrome.runtime?.onMessage?.addListener(
  (message: RuntimeMessage, _sender, sendResponse) => {
    if (!message || message.type !== "TOGGLE_CANVAS_SHORTCUT") {
      return false;
    }

    void toggleCanvasViaShortcut("keydown")
      .then((enabled) => sendResponse({ ok: true, enabled }))
      .catch((error) =>
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : String(error)
        })
      );
    return true;
  }
);

chrome.runtime?.onInstalled?.addListener(() => {
  void readRawConfig().then((raw) => syncActionState(readEnabledFlag(raw)));
});

watchRawConfig((raw) => {
  syncActionState(readEnabledFlag(raw));
});

void readRawConfig().then((raw) => syncActionState(readEnabledFlag(raw)));
