export interface SavedFont {
  id: string;
  name: string;
  dataUrl: string;
}

export interface CanvasLookSettings {
  backgroundImageUrl: string;
  mainImageOpacity: number;
  blurAmount: number;
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  gradientOpacity: number;
  sidebarFrosting: number;
  textColor: string;
  activeFontId: string;
}

export interface ThemeProfile extends CanvasLookSettings {
  id: string;
  name: string;
  builtin?: boolean;
  subtitle?: string;
}

export interface CanvasConfig extends CanvasLookSettings {
  enabled: boolean;
  showQuickToggle: boolean;
  savedFonts: SavedFont[];
  savedBackgrounds: string[];
  savedProfiles: ThemeProfile[];
}

export type RuntimeMessage =
  | { type: "GET_CFG" }
  | {
      type: "SET_CFG_PARTIAL";
      payload?: Partial<CanvasConfig>;
      partial?: Partial<CanvasConfig>;
      patch?: Partial<CanvasConfig>;
      cfg?: Partial<CanvasConfig>;
    }
  | { type: "TOGGLE_CANVAS_SHORTCUT" }
  | { type: "CANVAS_TOGGLE_FEEDBACK"; enabled: boolean; source?: string };

export interface GetConfigResponse {
  ok: true;
  cfg: CanvasConfig;
}
