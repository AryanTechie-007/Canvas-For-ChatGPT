import { sanitizeSavedFonts } from "./fonts";
import { isValidBackdropUrl } from "./media";
import {
  DEFAULT_LOOK_SETTINGS,
  sanitizeLookSettings,
  sanitizeSavedProfiles
} from "./profiles";
import {
  CONFIG_STORAGE_KEY,
  parseRawConfigObject,
  readRawConfig,
  watchRawConfig,
  writeRawConfig
} from "./raw-storage";
import type { CanvasConfig } from "./types";

export { CONFIG_STORAGE_KEY };

export const DEFAULT_CONFIG: CanvasConfig = {
  enabled: true,
  showQuickToggle: true,
  ...DEFAULT_LOOK_SETTINGS,
  savedFonts: [],
  savedBackgrounds: [],
  savedProfiles: []
};

export function normalizeConfig(raw: unknown): CanvasConfig {
  const obj = parseRawConfigObject(raw);
  if (!obj) {
    return {
      ...DEFAULT_CONFIG,
      savedFonts: [],
      savedBackgrounds: [...DEFAULT_CONFIG.savedBackgrounds],
      savedProfiles: []
    };
  }

  const savedSet = new Set<string>();
  if (Array.isArray(obj.savedBackgrounds)) {
    for (const item of obj.savedBackgrounds) {
      if (typeof item === "string" && isValidBackdropUrl(item)) {
        savedSet.add(item.trim());
      }
    }
  }

  const savedFonts = sanitizeSavedFonts(obj.savedFonts);
  const savedProfiles = sanitizeSavedProfiles(obj.savedProfiles, savedFonts);
  const look = sanitizeLookSettings(obj, savedFonts, DEFAULT_LOOK_SETTINGS);

  return {
    enabled:
      typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_CONFIG.enabled,
    showQuickToggle:
      typeof obj.showQuickToggle === "boolean"
        ? obj.showQuickToggle
        : DEFAULT_CONFIG.showQuickToggle,
    ...look,
    savedFonts,
    savedBackgrounds: Array.from(savedSet),
    savedProfiles
  };
}

export async function loadConfig(): Promise<CanvasConfig> {
  const raw = await readRawConfig();
  return normalizeConfig(raw);
}

export async function saveConfig(next: CanvasConfig): Promise<CanvasConfig> {
  const normalized = normalizeConfig(next);
  await writeRawConfig(normalized);
  return normalized;
}

export function mergeConfigPartial(
  current: CanvasConfig,
  partial: Partial<CanvasConfig>
): CanvasConfig {
  return normalizeConfig({
    ...current,
    ...partial,
    savedFonts:
      partial.savedFonts !== undefined
        ? partial.savedFonts
        : current.savedFonts,
    savedBackgrounds:
      partial.savedBackgrounds !== undefined
        ? partial.savedBackgrounds
        : current.savedBackgrounds,
    savedProfiles:
      partial.savedProfiles !== undefined
        ? partial.savedProfiles
        : current.savedProfiles
  });
}

export async function updateConfigPartial(
  partial: Partial<CanvasConfig>
): Promise<CanvasConfig> {
  const current = await loadConfig();
  const merged = mergeConfigPartial(current, partial);
  return saveConfig(merged);
}

export function watchConfig(onChange: (cfg: CanvasConfig) => void): () => void {
  return watchRawConfig((raw) => {
    onChange(normalizeConfig(raw));
  });
}
