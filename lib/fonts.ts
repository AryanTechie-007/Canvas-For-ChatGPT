import type { SavedFont } from "./types";

export const ACCEPTED_FONT_INPUT =
  ".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf,application/font-woff,application/font-woff2,application/x-font-ttf,application/x-font-opentype";

const ALLOWED_FONT_EXTENSIONS = /\.(woff2|woff|ttf|otf)$/i;

const ALLOWED_FONT_MIME_PREFIXES = [
  "data:font/woff2;",
  "data:font/woff;",
  "data:font/ttf;",
  "data:font/otf;",
  "data:application/font-woff;",
  "data:application/font-woff2;",
  "data:application/x-font-ttf;",
  "data:application/x-font-opentype;",
  "data:application/vnd.ms-opentype;",
  "data:application/font-sfnt;"
];

const MIME_BY_EXT: Record<string, string> = {
  woff2: "font/woff2",
  woff: "font/woff",
  ttf: "font/ttf",
  otf: "font/otf"
};

export function isAcceptedFontFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  if (
    mime === "font/woff2" ||
    mime === "font/woff" ||
    mime === "font/ttf" ||
    mime === "font/otf" ||
    mime === "application/font-woff" ||
    mime === "application/font-woff2" ||
    mime === "application/x-font-ttf" ||
    mime === "application/x-font-opentype" ||
    mime === "application/vnd.ms-opentype" ||
    mime === "application/font-sfnt"
  ) {
    return true;
  }
  return ALLOWED_FONT_EXTENSIONS.test(file.name || "");
}

export function isValidFontDataUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (!lower.includes(";base64,")) return false;
  return ALLOWED_FONT_MIME_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export function deriveFontDisplayName(fileName: string): string {
  const base = (fileName || "")
    .replace(/\.(woff2|woff|ttf|otf)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!base) return "Custom Font";
  return base.slice(0, 36);
}

export function getCanvasFontFamilyName(fontId: string): string {
  const safeId = (fontId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  return `CanvasUserFont_${safeId || "default"}`;
}

export function readFontFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Failed to read font file as data URL"));
        return;
      }

      let dataUrl = reader.result;
      const extMatch = (file.name || "").match(ALLOWED_FONT_EXTENSIONS);
      const ext = extMatch ? extMatch[1].toLowerCase() : "";
      const targetMime = MIME_BY_EXT[ext];

      if (targetMime) {
        if (dataUrl.startsWith("data:application/octet-stream;")) {
          dataUrl = dataUrl.replace(
            "data:application/octet-stream;",
            `data:${targetMime};`
          );
        } else if (dataUrl.startsWith("data:;")) {
          dataUrl = dataUrl.replace("data:;", `data:${targetMime};`);
        }
      }

      if (!isValidFontDataUrl(dataUrl)) {
        reject(new Error("Unsupported font format. Use WOFF2, WOFF, TTF, or OTF."));
        return;
      }

      resolve(dataUrl);
    };
    reader.onerror = () => {
      reject(reader.error || new Error("Failed to read local font file"));
    };
    reader.readAsDataURL(file);
  });
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const commaIdx = (dataUrl || "").indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx).toLowerCase();
  if (!header.includes(";base64")) return null;
  const b64 = dataUrl.slice(commaIdx + 1).trim();
  if (!b64) return null;

  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function probeFontDataUrl(dataUrl: string): Promise<void> {
  if (typeof FontFace === "undefined") return;
  const bytes = dataUrlToUint8Array(dataUrl);
  if (!bytes) {
    throw new Error("Invalid base64 font payload.");
  }
  const probe = new FontFace("CanvasFontProbe", bytes);
  await probe.load();
}

export function sanitizeSavedFonts(raw: unknown): SavedFont[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: SavedFont[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    const dataUrl = typeof obj.dataUrl === "string" ? obj.dataUrl.trim() : "";
    if (!id || seenIds.has(id) || !isValidFontDataUrl(dataUrl)) continue;
    const nameRaw = typeof obj.name === "string" ? obj.name.trim() : "";
    seenIds.add(id);
    result.push({
      id: id.slice(0, 64),
      name: (nameRaw || "Custom Font").slice(0, 36),
      dataUrl
    });
  }

  return result;
}
