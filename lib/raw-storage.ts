import { Storage } from "@plasmohq/storage";

// Preserve existing storage key so upgrades retain saved backgrounds and visual settings
export const CONFIG_STORAGE_KEY = "chatgpt-custom-bg:cfg";

const plasmoLocalStorage = new Storage({ area: "local" });

export function parseRawConfigObject(
  raw: unknown
): Record<string, unknown> | null {
  let parsed = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  return parsed as Record<string, unknown>;
}

function chromeStorageLocalGet(key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const localArea = globalThis.chrome?.storage?.local;
    if (!localArea) {
      reject(new Error("chrome.storage.local is unavailable"));
      return;
    }
    localArea.get([key], (items) => {
      const err = globalThis.chrome?.runtime?.lastError;
      if (err) {
        reject(new Error(err.message));
        return;
      }
      resolve(items?.[key]);
    });
  });
}

function chromeStorageLocalSet(key: string, value: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const localArea = globalThis.chrome?.storage?.local;
    if (!localArea) {
      reject(new Error("chrome.storage.local is unavailable"));
      return;
    }
    localArea.set({ [key]: value }, () => {
      const err = globalThis.chrome?.runtime?.lastError;
      if (err) {
        reject(new Error(err.message));
        return;
      }
      resolve();
    });
  });
}

export async function readRawConfig(): Promise<unknown> {
  try {
    const value = await plasmoLocalStorage.get<unknown>(CONFIG_STORAGE_KEY);
    if (value !== undefined) {
      return value;
    }
  } catch {
    // Fall back to chrome.storage.local directly when @plasmohq/storage fails
  }

  try {
    return await chromeStorageLocalGet(CONFIG_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

export async function writeRawConfig(value: unknown): Promise<void> {
  try {
    await plasmoLocalStorage.set(CONFIG_STORAGE_KEY, value);
    return;
  } catch {
    await chromeStorageLocalSet(CONFIG_STORAGE_KEY, JSON.stringify(value));
  }
}

export function watchRawConfig(onChange: (raw: unknown) => void): () => void {
  let active = true;
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string
  ) => {
    if (!active || areaName !== "local") return;
    if (!(CONFIG_STORAGE_KEY in changes)) return;
    onChange(changes[CONFIG_STORAGE_KEY]?.newValue);
  };

  try {
    globalThis.chrome?.storage?.onChanged?.addListener(listener);
  } catch {
    // Ignore in non-extension contexts
  }

  return () => {
    active = false;
    try {
      globalThis.chrome?.storage?.onChanged?.removeListener(listener);
    } catch {
      // Ignore cleanup errors
    }
  };
}
