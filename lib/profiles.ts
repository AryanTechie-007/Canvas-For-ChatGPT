import { clampNumber, isValidBackdropUrl } from "./media";
import { DEFAULT_PRESET_URL, PRESET_BACKDROPS } from "./presets";
import { normalizeHexColor } from "./styles";
import type { CanvasLookSettings, SavedFont, ThemeProfile } from "./types";

export const DEFAULT_FILTER_SETTINGS = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0
} as const;

export const DEFAULT_LOOK_SETTINGS: CanvasLookSettings = {
  backgroundImageUrl: DEFAULT_PRESET_URL,
  mainImageOpacity: 0.72,
  blurAmount: 0,
  brightness: DEFAULT_FILTER_SETTINGS.brightness,
  contrast: DEFAULT_FILTER_SETTINGS.contrast,
  saturation: DEFAULT_FILTER_SETTINGS.saturation,
  grayscale: DEFAULT_FILTER_SETTINGS.grayscale,
  gradientOpacity: 0.65,
  sidebarFrosting: 45,
  textColor: "",
  activeFontId: ""
};

function presetUrlById(id: string): string {
  return (
    PRESET_BACKDROPS.find((preset) => preset.id === id)?.url ??
    DEFAULT_PRESET_URL
  );
}

/**
 * Bundled starter theme profiles pairing preset wallpapers, optical filters,
 * sidebar frosting modes, and accent text colors.
 */
export const STARTER_THEME_PROFILES: ThemeProfile[] = [
  {
    id: "starter-frosted-minimal",
    name: "Frosted Minimal",
    builtin: true,
    subtitle: "Soft blur • 60% Frosted • Auto ink",
    backgroundImageUrl: presetUrlById("mountain"),
    mainImageOpacity: 0.62,
    blurAmount: 14,
    brightness: 95,
    contrast: 105,
    saturation: 90,
    grayscale: 0,
    gradientOpacity: 0.7,
    sidebarFrosting: 60,
    textColor: "",
    activeFontId: ""
  },
  {
    id: "starter-neon-glass",
    name: "Neon Glass",
    builtin: true,
    subtitle: "Vivid cosmos • 45% Frosted • Mint",
    backgroundImageUrl: presetUrlById("space"),
    mainImageOpacity: 0.85,
    blurAmount: 4,
    brightness: 108,
    contrast: 118,
    saturation: 145,
    grayscale: 0,
    gradientOpacity: 0.55,
    sidebarFrosting: 45,
    textColor: "#7ee8c9",
    activeFontId: ""
  },
  {
    id: "starter-warm-paper",
    name: "Warm Paper",
    builtin: true,
    subtitle: "Soft blur • 52% Frosted • Cream",
    backgroundImageUrl: presetUrlById("forest"),
    mainImageOpacity: 0.55,
    blurAmount: 20,
    brightness: 92,
    contrast: 96,
    saturation: 75,
    grayscale: 20,
    gradientOpacity: 0.74,
    sidebarFrosting: 52,
    textColor: "#f5efe6",
    activeFontId: ""
  },
  {
    id: "starter-aurora-mono",
    name: "Aurora Mono",
    builtin: true,
    subtitle: "Animated GIF • Clean 0% • Sky",
    backgroundImageUrl: presetUrlById("aurora"),
    mainImageOpacity: 0.75,
    blurAmount: 6,
    brightness: 102,
    contrast: 115,
    saturation: 80,
    grayscale: 65,
    gradientOpacity: 0.62,
    sidebarFrosting: 0,
    textColor: "#93c5fd",
    activeFontId: ""
  }
];

export function sanitizeLookSettings(
  raw: Record<string, unknown>,
  savedFonts: SavedFont[] = [],
  fallback: CanvasLookSettings = DEFAULT_LOOK_SETTINGS
): CanvasLookSettings {
  const backgroundImageUrl =
    typeof raw.backgroundImageUrl === "string" &&
    isValidBackdropUrl(raw.backgroundImageUrl)
      ? raw.backgroundImageUrl.trim()
      : fallback.backgroundImageUrl;

  const rawFontId =
    typeof raw.activeFontId === "string" ? raw.activeFontId.trim() : "";
  const activeFontId =
    rawFontId && savedFonts.some((font) => font.id === rawFontId)
      ? rawFontId
      : "";

  return {
    backgroundImageUrl,
    mainImageOpacity: clampNumber(
      Number(raw.mainImageOpacity),
      0,
      1,
      fallback.mainImageOpacity
    ),
    blurAmount: clampNumber(
      Number(raw.blurAmount),
      0,
      100,
      fallback.blurAmount
    ),
    brightness: clampNumber(
      Number(raw.brightness),
      0,
      200,
      fallback.brightness
    ),
    contrast: clampNumber(
      Number(raw.contrast),
      0,
      200,
      fallback.contrast
    ),
    saturation: clampNumber(
      Number(raw.saturation),
      0,
      200,
      fallback.saturation
    ),
    grayscale: clampNumber(
      Number(raw.grayscale),
      0,
      100,
      fallback.grayscale
    ),
    gradientOpacity: clampNumber(
      Number(raw.gradientOpacity),
      0,
      1,
      fallback.gradientOpacity
    ),
    sidebarFrosting: clampNumber(
      Number(raw.sidebarFrosting),
      0,
      100,
      fallback.sidebarFrosting
    ),
    textColor: normalizeHexColor(raw.textColor),
    activeFontId
  };
}

export function extractLookSettings(
  source: CanvasLookSettings
): CanvasLookSettings {
  return {
    backgroundImageUrl: source.backgroundImageUrl,
    mainImageOpacity: source.mainImageOpacity,
    blurAmount: source.blurAmount,
    brightness: source.brightness,
    contrast: source.contrast,
    saturation: source.saturation,
    grayscale: source.grayscale,
    gradientOpacity: source.gradientOpacity,
    sidebarFrosting: source.sidebarFrosting,
    textColor: source.textColor,
    activeFontId: source.activeFontId
  };
}

export function sanitizeSavedProfiles(
  raw: unknown,
  savedFonts: SavedFont[]
): ThemeProfile[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: ThemeProfile[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim().slice(0, 64) : "";
    const nameRaw =
      typeof obj.name === "string" ? obj.name.trim().slice(0, 36) : "";
    if (!id || !nameRaw || seenIds.has(id)) continue;

    seenIds.add(id);
    result.push({
      id,
      name: nameRaw,
      ...sanitizeLookSettings(obj, savedFonts)
    });
  }

  return result;
}

export function buildBackdropFilterCss(
  look: Pick<
    CanvasLookSettings,
    "blurAmount" | "brightness" | "contrast" | "saturation" | "grayscale"
  >
): string {
  const parts: string[] = [];
  if (look.blurAmount > 0) {
    parts.push(`blur(${look.blurAmount}px)`);
  }
  if (look.brightness !== 100) {
    parts.push(`brightness(${look.brightness}%)`);
  }
  if (look.contrast !== 100) {
    parts.push(`contrast(${look.contrast}%)`);
  }
  if (look.saturation !== 100) {
    parts.push(`saturate(${look.saturation}%)`);
  }
  if (look.grayscale > 0) {
    parts.push(`grayscale(${look.grayscale}%)`);
  }
  return parts.length > 0 ? parts.join(" ") : "none";
}

export function areFilterSettingsDefault(
  look: Pick<
    CanvasLookSettings,
    "brightness" | "contrast" | "saturation" | "grayscale"
  >
): boolean {
  return (
    look.brightness === DEFAULT_FILTER_SETTINGS.brightness &&
    look.contrast === DEFAULT_FILTER_SETTINGS.contrast &&
    look.saturation === DEFAULT_FILTER_SETTINGS.saturation &&
    look.grayscale === DEFAULT_FILTER_SETTINGS.grayscale
  );
}

export function doesLookMatchProfile(
  look: CanvasLookSettings,
  profile: ThemeProfile
): boolean {
  return (
    look.backgroundImageUrl === profile.backgroundImageUrl &&
    Math.abs(look.mainImageOpacity - profile.mainImageOpacity) < 0.001 &&
    look.blurAmount === profile.blurAmount &&
    look.brightness === profile.brightness &&
    look.contrast === profile.contrast &&
    look.saturation === profile.saturation &&
    look.grayscale === profile.grayscale &&
    Math.abs(look.gradientOpacity - profile.gradientOpacity) < 0.001 &&
    look.sidebarFrosting === profile.sidebarFrosting &&
    look.textColor === profile.textColor &&
    look.activeFontId === profile.activeFontId
  );
}
