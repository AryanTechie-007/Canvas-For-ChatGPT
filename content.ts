import type { PlasmoCSConfig } from "plasmo";

import { dataUrlToUint8Array, getCanvasFontFamilyName } from "./lib/fonts";
import { isVideoUrl } from "./lib/media";
import { buildBackdropFilterCss } from "./lib/profiles";
import {
  DEFAULT_CONFIG,
  loadConfig,
  mergeConfigPartial,
  updateConfigPartial,
  watchConfig
} from "./lib/storage";
import {
  ANCESTOR_ATTR,
  BACKDROP_ELEMENT_ID,
  COMPOSER_ATTR,
  COMPOSER_BOUND_ATTR,
  COMPOSER_PSEUDO_ATTR,
  COMPOSER_WRAPPER_ATTR,
  GRADIENT_ELEMENT_ID,
  MEDIA_ELEMENT_ID,
  QUICK_TOGGLE_ELEMENT_ID,
  ROOT_CUSTOM_FONT_CLASS,
  ROOT_CUSTOM_TEXT_CLASS,
  ROOT_DARK_CLASS,
  ROOT_ENABLED_CLASS,
  ROOT_LIGHT_CLASS,
  STYLE_ELEMENT_ID,
  TOAST_ELEMENT_ID,
  buildContentCss
} from "./lib/styles";
import type { CanvasConfig, RuntimeMessage } from "./lib/types";

export const config: PlasmoCSConfig = {
  matches: ["https://chatgpt.com/*", "https://chat.openai.com/*"],
  run_at: "document_idle"
};

const HOOKED_FLAG = "__canvasForChatGptHistoryHooked";
const KEYBIND_HOOKED_FLAG = "__canvasForChatGptKeybindHooked";

const COMPOSER_UNBOUND_SELECTOR =
  `textarea:not([${COMPOSER_BOUND_ATTR}]), #prompt-textarea:not([${COMPOSER_BOUND_ATTR}]), [contenteditable="true"]:not([${COMPOSER_BOUND_ATTR}])`;
const COMPOSER_SKIP_SELECTOR =
  "[role='dialog'], [role='menu'], [role='alertdialog'], [role='popover'], [role='tooltip'], article, [data-testid^='conversation-turn'], [data-message-author-role], #stage-slideover-sidebar, #stage-popover-sidebar, nav[aria-label='Chat history']";
const COMPOSER_STOP_SELECTOR =
  "main, [role='main'], [data-testid='ds-document-layout'], [data-app-shell], nav, aside, article, [data-testid^='conversation-turn'], [data-message-author-role], [role='dialog'], [role='menu'], [role='alertdialog'], [role='popover'], [role='tooltip']";
const STREAMING_IGNORE_SELECTOR =
  `#${BACKDROP_ELEMENT_ID}, #${QUICK_TOGGLE_ELEMENT_ID}, #${TOAST_ELEMENT_ID}, [data-message-author-role], article, [data-testid^="conversation-turn"], .markdown, pre, code, [${COMPOSER_BOUND_ATTR}="true"]`;

const SIDEBAR_ROOT_SELECTOR =
  "#stage-slideover-sidebar, [data-testid='sidebar'], [data-testid='stage-sidebar'], nav[aria-label='Chat history']";

let currentConfig: CanvasConfig = {
  ...DEFAULT_CONFIG,
  savedFonts: [],
  savedBackgrounds: [],
  savedProfiles: []
};

let lastKnownHref = typeof location !== "undefined" ? location.href : "";
let isReconciling = false;
let structuralSyncTimer: number | undefined;

// Cached DOM element references for O(1) integrity checks
let styleEl: HTMLStyleElement | null = null;
let backdropEl: HTMLDivElement | null = null;
let mediaEl: HTMLImageElement | HTMLVideoElement | null = null;
let gradientEl: HTMLDivElement | null = null;
let quickToggleEl: HTMLButtonElement | null = null;
let toastEl: HTMLDivElement | null = null;
let toastHideTimer: number | undefined;
let lastVisualSignature = "";
let lastQuickToggleSignature = "";

const loadedFontFaces = new Map<string, FontFace>();
let activeFontToken = 0;
let inFlightFontKey = "";

function detectTheme(): "dark" | "light" {
  const checkEl = (el: Element | null): "dark" | "light" | null => {
    if (!el) return null;
    if (
      el.classList.contains("dark") ||
      el.getAttribute("data-theme") === "dark" ||
      el.getAttribute("data-chat-theme") === "dark" ||
      el.getAttribute("data-mode") === "dark" ||
      el.getAttribute("data-color-mode") === "dark"
    ) {
      return "dark";
    }
    if (
      el.classList.contains("light") ||
      el.getAttribute("data-theme") === "light" ||
      el.getAttribute("data-chat-theme") === "light" ||
      el.getAttribute("data-mode") === "light" ||
      el.getAttribute("data-color-mode") === "light"
    ) {
      return "light";
    }
    return null;
  };

  const htmlTheme = checkEl(document.documentElement);
  if (htmlTheme) return htmlTheme;

  const bodyTheme = checkEl(document.body);
  if (bodyTheme) return bodyTheme;

  if (window.matchMedia?.("(prefers-color-scheme: dark)")?.matches) {
    return "dark";
  }
  return "light";
}

function ensureStyleElement(): void {
  const targetParent = document.head || document.documentElement;
  if (!targetParent) return;

  if (styleEl && styleEl.isConnected) {
    return;
  }

  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing instanceof HTMLStyleElement) {
    styleEl = existing;
    if (!styleEl.isConnected) {
      targetParent.appendChild(styleEl);
    }
    return;
  }

  const created = document.createElement("style");
  created.id = STYLE_ELEMENT_ID;
  created.textContent = buildContentCss();
  targetParent.appendChild(created);
  styleEl = created;
}

function removeStyleElement(): void {
  (styleEl ?? document.getElementById(STYLE_ELEMENT_ID))?.remove();
  styleEl = null;
}

function ensureRootClasses(theme: "dark" | "light"): void {
  const html = document.documentElement;
  if (!html) return;
  if (!html.classList.contains(ROOT_ENABLED_CLASS)) {
    html.classList.add(ROOT_ENABLED_CLASS);
  }
  const wantDark = theme === "dark";
  if (html.classList.contains(ROOT_DARK_CLASS) !== wantDark) {
    html.classList.toggle(ROOT_DARK_CLASS, wantDark);
  }
  if (html.classList.contains(ROOT_LIGHT_CLASS) !== !wantDark) {
    html.classList.toggle(ROOT_LIGHT_CLASS, !wantDark);
  }
}

function removeRootClasses(): void {
  const html = document.documentElement;
  if (!html) return;
  html.classList.remove(
    ROOT_ENABLED_CLASS,
    ROOT_DARK_CLASS,
    ROOT_LIGHT_CLASS,
    ROOT_CUSTOM_TEXT_CLASS,
    ROOT_CUSTOM_FONT_CLASS
  );
}

function tagAncestorChain(el: Element | null): void {
  let ancestor = el?.parentElement ?? null;
  while (
    ancestor &&
    ancestor !== document.body &&
    ancestor !== document.documentElement
  ) {
    // Stop before full-screen modal scrims or Radix portals that do not wrap main
    if (
      ancestor.matches("[role='dialog'], [data-radix-portal]") &&
      !ancestor.querySelector("main, [role='main']")
    ) {
      break;
    }
    if (!ancestor.hasAttribute(ANCESTOR_ATTR)) {
      ancestor.setAttribute(ANCESTOR_ATTR, "true");
    }
    ancestor = ancestor.parentElement;
  }
}

function hasRoundedCornersOnce(el: HTMLElement): boolean {
  const cs = window.getComputedStyle(el);
  const tl = parseFloat(cs.borderTopLeftRadius) || 0;
  const tr = parseFloat(cs.borderTopRightRadius) || 0;
  const bl = parseFloat(cs.borderBottomLeftRadius) || 0;
  const br = parseFloat(cs.borderBottomRightRadius) || 0;
  return Math.min(tl, tr, bl, br) >= 10;
}

/**
 * Binds each newly mounted prompt composer once so outer wrappers and backdrop strips
 * stay transparent while only the rounded pill surface retains its background.
 * Already-bound composers are marked and skipped in O(1) on subsequent ticks.
 */
function tagNewComposers(): void {
  const inputs = document.querySelectorAll<HTMLElement>(
    COMPOSER_UNBOUND_SELECTOR
  );
  if (inputs.length === 0) return;

  inputs.forEach((input) => {
    if (input.closest(COMPOSER_SKIP_SELECTOR)) {
      input.setAttribute(COMPOSER_BOUND_ATTR, "skip");
      return;
    }

    input.setAttribute(COMPOSER_BOUND_ATTR, "true");

    const chain: HTMLElement[] = [];
    let stopContainer: HTMLElement | null = null;
    let cur = input.parentElement;

    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.matches(COMPOSER_STOP_SELECTOR)) {
        stopContainer = cur;
        break;
      }
      chain.push(cur);
      cur = cur.parentElement;
    }

    let boundaryIdx = -1;
    for (let i = 0; i < chain.length; i++) {
      if (
        chain[i].matches("form, [data-composer-surface], [id='composer-background']")
      ) {
        boundaryIdx = i;
      }
    }
    if (boundaryIdx === -1) return;

    let pillIdx = -1;
    for (let i = 0; i <= boundaryIdx; i++) {
      if (
        chain[i].matches("[data-composer-surface], [id='composer-background']")
      ) {
        pillIdx = i;
      }
    }
    if (pillIdx === -1) {
      for (let i = 0; i <= boundaryIdx; i++) {
        if (hasRoundedCornersOnce(chain[i])) {
          pillIdx = i;
        }
      }
    }

    const pillEl = pillIdx >= 0 ? chain[pillIdx] : null;
    if (pillEl) {
      pillEl.removeAttribute(COMPOSER_WRAPPER_ATTR);
      if (
        !pillEl.matches("[data-composer-surface], [id='composer-background']") &&
        !pillEl.hasAttribute(COMPOSER_ATTR)
      ) {
        pillEl.setAttribute(COMPOSER_ATTR, "true");
      }
    }

    const wrapperStartIdx = (pillIdx >= 0 ? pillIdx : boundaryIdx) + 1;
    for (let i = wrapperStartIdx; i < chain.length; i++) {
      const wrapper = chain[i];
      if (!wrapper.hasAttribute(COMPOSER_WRAPPER_ATTR)) {
        wrapper.setAttribute(COMPOSER_WRAPPER_ATTR, "true");
      }
      if (!wrapper.hasAttribute(COMPOSER_PSEUDO_ATTR)) {
        wrapper.setAttribute(COMPOSER_PSEUDO_ATTR, "true");
      }
      if (wrapper.tagName === "FOOTER") {
        wrapper
          .querySelectorAll<HTMLElement>(
            ":scope > span[aria-hidden='true'], :scope > div[aria-hidden='true']"
          )
          .forEach((strip) => {
            if (!pillEl || !strip.contains(pillEl)) {
              strip.setAttribute(COMPOSER_WRAPPER_ATTR, "true");
            }
          });
      }
    }

    if (
      stopContainer &&
      !stopContainer.matches("main, [role='main']") &&
      !stopContainer.hasAttribute(COMPOSER_PSEUDO_ATTR)
    ) {
      stopContainer.setAttribute(COMPOSER_PSEUDO_ATTR, "true");
    }
  });
}

function syncLayoutAncestors(): void {
  const mainEl = document.querySelector("main, [role='main']");
  if (mainEl) {
    tagAncestorChain(mainEl);
  }
  document.querySelectorAll(SIDEBAR_ROOT_SELECTOR).forEach((sidebar) => {
    if (!sidebar.closest("[role='dialog'], [data-radix-portal]")) {
      tagAncestorChain(sidebar);
    }
  });
}

function clearDynamicAttributes(): void {
  document
    .querySelectorAll(
      `[${COMPOSER_ATTR}], [${COMPOSER_BOUND_ATTR}], [${COMPOSER_WRAPPER_ATTR}], [${COMPOSER_PSEUDO_ATTR}], [${ANCESTOR_ATTR}]`
    )
    .forEach((el) => {
      el.removeAttribute(COMPOSER_ATTR);
      el.removeAttribute(COMPOSER_BOUND_ATTR);
      el.removeAttribute(COMPOSER_WRAPPER_ATTR);
      el.removeAttribute(COMPOSER_PSEUDO_ATTR);
      el.removeAttribute(ANCESTOR_ATTR);
    });
}

function ensureBackdropElement(): HTMLDivElement | null {
  const host = document.body || document.documentElement;
  if (!host) return null;

  if (backdropEl && backdropEl.isConnected) {
    return backdropEl;
  }

  const existing = document.getElementById(BACKDROP_ELEMENT_ID);
  if (existing instanceof HTMLDivElement) {
    backdropEl = existing;
  } else {
    existing?.remove();
    const created = document.createElement("div");
    created.id = BACKDROP_ELEMENT_ID;
    created.setAttribute("aria-hidden", "true");
    backdropEl = created;
  }

  if (backdropEl.parentElement !== host) {
    host.insertBefore(backdropEl, host.firstChild);
  }

  return backdropEl;
}

function applySidebarFrosting(
  sidebarFrosting: number,
  theme: "dark" | "light"
): void {
  const html = document.documentElement;
  if (!html) return;

  if (sidebarFrosting <= 0) {
    html.style.setProperty("--canvas-sidebar-bg", "transparent");
    html.style.setProperty("--canvas-sidebar-blur", "none");
    return;
  }

  const ratio = Math.min(1, Math.max(0, sidebarFrosting / 100));
  const blurPx = Math.max(1, Math.round(ratio * 24));
  const alpha = Number((ratio * 0.65).toFixed(2));
  const bg =
    theme === "dark"
      ? `rgba(24, 24, 28, ${alpha})`
      : `rgba(255, 255, 255, ${alpha})`;

  html.style.setProperty("--canvas-sidebar-bg", bg);
  html.style.setProperty("--canvas-sidebar-blur", `blur(${blurPx}px)`);
}

function clearSidebarFrosting(): void {
  const html = document.documentElement;
  if (!html) return;
  html.style.removeProperty("--canvas-sidebar-bg");
  html.style.removeProperty("--canvas-sidebar-blur");
}

function applyTextColor(textColor: string): void {
  const html = document.documentElement;
  if (!html) return;

  if (!textColor) {
    if (html.classList.contains(ROOT_CUSTOM_TEXT_CLASS)) {
      html.classList.remove(ROOT_CUSTOM_TEXT_CLASS);
    }
    if (html.style.getPropertyValue("--canvas-text-color")) {
      html.style.removeProperty("--canvas-text-color");
    }
    return;
  }

  if (html.style.getPropertyValue("--canvas-text-color") !== textColor) {
    html.style.setProperty("--canvas-text-color", textColor);
  }
  if (!html.classList.contains(ROOT_CUSTOM_TEXT_CLASS)) {
    html.classList.add(ROOT_CUSTOM_TEXT_CLASS);
  }
}

function clearTextColor(): void {
  const html = document.documentElement;
  if (!html) return;
  html.classList.remove(ROOT_CUSTOM_TEXT_CLASS);
  html.style.removeProperty("--canvas-text-color");
}

function clearCustomFont(purgeFaces = false): void {
  activeFontToken++;
  inFlightFontKey = "";
  const html = document.documentElement;
  if (html) {
    html.classList.remove(ROOT_CUSTOM_FONT_CLASS);
    html.style.removeProperty("--canvas-font-family");
  }
  if (purgeFaces && typeof document !== "undefined" && document.fonts) {
    for (const face of loadedFontFaces.values()) {
      try {
        document.fonts.delete(face);
      } catch {
        // Ignore cleanup errors
      }
    }
    loadedFontFaces.clear();
  }
}

function applyCustomFont(cfg: CanvasConfig): void {
  const html = document.documentElement;
  if (!html) return;

  const font = cfg.activeFontId
    ? cfg.savedFonts.find((item) => item.id === cfg.activeFontId)
    : undefined;

  if (!font) {
    clearCustomFont(false);
    return;
  }

  const cacheKey = `${font.id}|${font.dataUrl}`;
  const familyName = getCanvasFontFamilyName(font.id);
  const familyCssValue = `"${familyName}"`;

  const activate = () => {
    if (!currentConfig.enabled || currentConfig.activeFontId !== font.id) {
      return;
    }
    if (html.style.getPropertyValue("--canvas-font-family") !== familyCssValue) {
      html.style.setProperty("--canvas-font-family", familyCssValue);
    }
    if (!html.classList.contains(ROOT_CUSTOM_FONT_CLASS)) {
      html.classList.add(ROOT_CUSTOM_FONT_CLASS);
    }
  };

  const cached = loadedFontFaces.get(cacheKey);
  if (cached) {
    inFlightFontKey = "";
    if (
      typeof document !== "undefined" &&
      document.fonts &&
      !document.fonts.has(cached)
    ) {
      try {
        document.fonts.add(cached);
      } catch {
        // Ignore duplicate FontFace add
      }
    }
    activate();
    return;
  }

  if (inFlightFontKey === cacheKey) {
    return;
  }

  const bytes = dataUrlToUint8Array(font.dataUrl);
  if (!bytes || typeof FontFace === "undefined" || !document.fonts) {
    clearCustomFont(false);
    return;
  }

  const token = ++activeFontToken;
  inFlightFontKey = cacheKey;
  const face = new FontFace(familyName, bytes);
  void face
    .load()
    .then((loaded) => {
      if (inFlightFontKey === cacheKey) {
        inFlightFontKey = "";
      }
      if (
        token !== activeFontToken ||
        !currentConfig.enabled ||
        currentConfig.activeFontId !== font.id
      ) {
        return;
      }
      loadedFontFaces.set(cacheKey, loaded);
      document.fonts.add(loaded);
      activate();
    })
    .catch(() => {
      if (inFlightFontKey === cacheKey) {
        inFlightFontKey = "";
      }
      if (token === activeFontToken) {
        clearCustomFont(false);
      }
    });
}

function applyVisualsToBackdrop(
  backdrop: HTMLDivElement,
  visuals: CanvasConfig,
  theme: "dark" | "light"
): void {
  const wantVideo = isVideoUrl(visuals.backgroundImageUrl);
  const signature = `${wantVideo ? "v" : "i"}|${visuals.backgroundImageUrl}|${visuals.mainImageOpacity}|${visuals.blurAmount}|${visuals.brightness}|${visuals.contrast}|${visuals.saturation}|${visuals.grayscale}|${visuals.gradientOpacity}|${visuals.sidebarFrosting}|${visuals.textColor}|${visuals.activeFontId}|${theme}`;

  if (
    signature === lastVisualSignature &&
    mediaEl?.isConnected &&
    gradientEl?.isConnected
  ) {
    return;
  }

  applySidebarFrosting(visuals.sidebarFrosting, theme);

  const existingMedia =
    mediaEl && mediaEl.isConnected
      ? mediaEl
      : (document.getElementById(MEDIA_ELEMENT_ID) as
          | HTMLImageElement
          | HTMLVideoElement
          | null);

  const tagMatches =
    (wantVideo && existingMedia instanceof HTMLVideoElement) ||
    (!wantVideo && existingMedia instanceof HTMLImageElement);

  if (tagMatches && existingMedia) {
    mediaEl = existingMedia;
  } else {
    existingMedia?.remove();
    if (wantVideo) {
      const video = document.createElement("video");
      video.id = MEDIA_ELEMENT_ID;
      video.autoplay = true;
      video.loop = true;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute("autoplay", "");
      video.setAttribute("loop", "");
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      mediaEl = video;
    } else {
      const img = document.createElement("img");
      img.id = MEDIA_ELEMENT_ID;
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      mediaEl = img;
    }
    backdrop.insertBefore(mediaEl, backdrop.firstChild);
  }

  if (mediaEl.getAttribute("src") !== visuals.backgroundImageUrl) {
    mediaEl.setAttribute("src", visuals.backgroundImageUrl);
    if (mediaEl instanceof HTMLVideoElement) {
      mediaEl.muted = true;
      void mediaEl.play().catch(() => {
        // Ignore autoplay rejection in restricted frames
      });
    }
  }

  const opacityStr = String(visuals.mainImageOpacity);
  if (mediaEl.style.opacity !== opacityStr) {
    mediaEl.style.opacity = opacityStr;
  }

  const filterStr = buildBackdropFilterCss(visuals);
  if (mediaEl.style.filter !== filterStr) {
    mediaEl.style.filter = filterStr;
  }

  if (!gradientEl || !gradientEl.isConnected) {
    const existingGrad = document.getElementById(GRADIENT_ELEMENT_ID);
    if (existingGrad instanceof HTMLDivElement) {
      gradientEl = existingGrad;
    } else {
      existingGrad?.remove();
      const createdGrad = document.createElement("div");
      createdGrad.id = GRADIENT_ELEMENT_ID;
      gradientEl = createdGrad;
    }
  }
  if (gradientEl.parentElement !== backdrop) {
    backdrop.appendChild(gradientEl);
  }

  const gradOpacityStr = String(visuals.gradientOpacity);
  if (gradientEl.style.opacity !== gradOpacityStr) {
    gradientEl.style.opacity = gradOpacityStr;
  }

  lastVisualSignature = signature;
}

function showToggleToast(enabled: boolean): void {
  const host = document.body || document.documentElement;
  if (!host) return;

  if (!toastEl || !toastEl.isConnected) {
    const existing = document.getElementById(TOAST_ELEMENT_ID);
    if (existing instanceof HTMLDivElement) {
      toastEl = existing;
    } else {
      existing?.remove();
      toastEl = document.createElement("div");
      toastEl.id = TOAST_ELEMENT_ID;
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      toastEl.setAttribute("data-testid", "canvas-toggle-toast");
    }
  }

  Object.assign(toastEl.style, {
    position: "fixed",
    right: "16px",
    bottom: currentConfig.showQuickToggle ? "52px" : "16px",
    zIndex: "2147483001",
    padding: "6px 11px",
    borderRadius: "999px",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif',
    fontSize: "11px",
    fontWeight: "600",
    letterSpacing: "0.01em",
    color: enabled ? "#d1fae5" : "#e5e7eb",
    backgroundColor: "rgba(17, 19, 24, 0.88)",
    border: enabled
      ? "1px solid rgba(16, 163, 127, 0.55)"
      : "1px solid rgba(255, 255, 255, 0.16)",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
    backdropFilter: "blur(12px)",
    webkitBackdropFilter: "blur(12px)",
    pointerEvents: "none",
    userSelect: "none"
  });

  toastEl.textContent = enabled
    ? "Canvas On • Alt+Shift+C"
    : "Canvas Off • Alt+Shift+C";

  if (toastEl.parentElement !== host) {
    host.appendChild(toastEl);
  }

  if (toastHideTimer !== undefined) {
    window.clearTimeout(toastHideTimer);
  }
  toastHideTimer = window.setTimeout(() => {
    toastHideTimer = undefined;
    toastEl?.remove();
    toastEl = null;
  }, 1500);
}

function toggleEnabledFromPage(showFeedback = true): void {
  const nextEnabled = !currentConfig.enabled;
  currentConfig = mergeConfigPartial(currentConfig, { enabled: nextEnabled });
  reconcileDom();
  if (showFeedback) {
    showToggleToast(nextEnabled);
  }
  void updateConfigPartial({ enabled: nextEnabled }).then((saved) => {
    currentConfig = saved;
    reconcileDom();
  });
}

function removeQuickToggle(): void {
  (quickToggleEl ?? document.getElementById(QUICK_TOGGLE_ELEMENT_ID))?.remove();
  quickToggleEl = null;
  lastQuickToggleSignature = "";
}

function syncQuickToggle(theme: "dark" | "light"): void {
  if (!currentConfig.showQuickToggle) {
    removeQuickToggle();
    return;
  }

  const host = document.body || document.documentElement;
  if (!host) return;

  const signature = `${currentConfig.enabled ? "1" : "0"}|${theme}`;
  if (
    signature === lastQuickToggleSignature &&
    quickToggleEl?.isConnected &&
    quickToggleEl.parentElement === host
  ) {
    return;
  }

  if (!quickToggleEl) {
    const existing = document.getElementById(QUICK_TOGGLE_ELEMENT_ID);
    if (existing instanceof HTMLButtonElement) {
      quickToggleEl = existing;
    } else {
      existing?.remove();
      const btn = document.createElement("button");
      btn.id = QUICK_TOGGLE_ELEMENT_ID;
      btn.type = "button";
      btn.setAttribute("data-testid", "canvas-quick-toggle");
      btn.title = "Toggle Canvas for ChatGPT (Alt+Shift+C)";
      btn.addEventListener("mouseenter", () => {
        btn.style.opacity = "1";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.opacity = "0.8";
      });
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleEnabledFromPage(true);
      });
      quickToggleEl = btn;
    }
  }

  const isEnabled = currentConfig.enabled;
  quickToggleEl.setAttribute("aria-pressed", String(isEnabled));
  quickToggleEl.setAttribute(
    "aria-label",
    isEnabled
      ? "Disable Canvas for ChatGPT (Alt+Shift+C)"
      : "Enable Canvas for ChatGPT (Alt+Shift+C)"
  );

  Object.assign(quickToggleEl.style, {
    position: "fixed",
    right: "16px",
    bottom: "16px",
    zIndex: "2147483000",
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "28px",
    padding: "0 10px",
    borderRadius: "999px",
    border: isEnabled
      ? "1px solid rgba(16, 163, 127, 0.55)"
      : theme === "light"
        ? "1px solid rgba(15, 23, 42, 0.16)"
        : "1px solid rgba(255, 255, 255, 0.16)",
    backgroundColor:
      theme === "light"
        ? "rgba(255, 255, 255, 0.84)"
        : "rgba(18, 20, 26, 0.82)",
    color: theme === "light" ? "#111827" : "#f3f5f8",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif',
    fontSize: "11px",
    fontWeight: "600",
    lineHeight: "1",
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.25)",
    backdropFilter: "blur(12px)",
    webkitBackdropFilter: "blur(12px)",
    cursor: "pointer",
    opacity: "0.8",
    transition: "opacity 140ms ease, border-color 140ms ease",
    userSelect: "none"
  });

  quickToggleEl.textContent = "";
  const dot = document.createElement("span");
  Object.assign(dot.style, {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
    backgroundColor: isEnabled ? "#10a37f" : "#9aa3b4",
    boxShadow: isEnabled ? "0 0 8px rgba(16, 163, 127, 0.7)" : "none",
    flexShrink: "0"
  });
  const label = document.createElement("span");
  label.textContent = isEnabled ? "Canvas On" : "Canvas Off";
  quickToggleEl.appendChild(dot);
  quickToggleEl.appendChild(label);

  if (quickToggleEl.parentElement !== host) {
    host.appendChild(quickToggleEl);
  }

  lastQuickToggleSignature = signature;
}

function reconcileDom(): void {
  if (isReconciling) return;
  isReconciling = true;

  try {
    lastKnownHref = location.href;
    const theme = detectTheme();

    if (!currentConfig.enabled) {
      removeRootClasses();
      clearSidebarFrosting();
      clearTextColor();
      clearCustomFont(true);
      (backdropEl ?? document.getElementById(BACKDROP_ELEMENT_ID))?.remove();
      removeStyleElement();
      clearDynamicAttributes();
      backdropEl = null;
      mediaEl = null;
      gradientEl = null;
      lastVisualSignature = "";
      syncQuickToggle(theme);
      return;
    }

    ensureStyleElement();
    ensureRootClasses(theme);
    applyTextColor(currentConfig.textColor);
    applyCustomFont(currentConfig);

    const backdrop = ensureBackdropElement();
    if (backdrop) {
      applyVisualsToBackdrop(backdrop, currentConfig, theme);
    }

    syncLayoutAncestors();
    tagNewComposers();
    syncQuickToggle(theme);
  } finally {
    isReconciling = false;
  }
}

function scheduleStructuralSync(): void {
  if (structuralSyncTimer !== undefined) return;
  structuralSyncTimer = window.setTimeout(() => {
    structuralSyncTimer = undefined;
    if (!currentConfig.enabled) {
      if (currentConfig.showQuickToggle && !quickToggleEl?.isConnected) {
        syncQuickToggle(detectTheme());
      }
      return;
    }
    if (
      !backdropEl?.isConnected ||
      !mediaEl?.isConnected ||
      !gradientEl?.isConnected ||
      !styleEl?.isConnected ||
      (currentConfig.showQuickToggle && !quickToggleEl?.isConnected) ||
      !document.documentElement.classList.contains(ROOT_ENABLED_CLASS) ||
      Boolean(currentConfig.textColor) !==
        document.documentElement.classList.contains(ROOT_CUSTOM_TEXT_CLASS) ||
      (!inFlightFontKey &&
        Boolean(currentConfig.activeFontId) !==
          document.documentElement.classList.contains(ROOT_CUSTOM_FONT_CLASS))
    ) {
      reconcileDom();
      return;
    }
    syncLayoutAncestors();
    tagNewComposers();
  }, 120);
}

function handleLocationChange(): void {
  if (location.href !== lastKnownHref) {
    lastKnownHref = location.href;
  }
  reconcileDom();
}

function installNavigationHooks(): void {
  const win = window as unknown as Record<string, unknown>;
  if (!win[HOOKED_FLAG]) {
    win[HOOKED_FLAG] = true;

    const origPushState = history.pushState.bind(history);
    history.pushState = function (
      data: unknown,
      unused: string,
      url?: string | URL | null
    ) {
      const result = origPushState(data, unused, url);
      window.dispatchEvent(new Event("cg-spa-navigate"));
      handleLocationChange();
      return result;
    };

    const origReplaceState = history.replaceState.bind(history);
    history.replaceState = function (
      data: unknown,
      unused: string,
      url?: string | URL | null
    ) {
      const result = origReplaceState(data, unused, url);
      window.dispatchEvent(new Event("cg-spa-navigate"));
      handleLocationChange();
      return result;
    };
  }

  window.addEventListener("popstate", handleLocationChange);
  window.addEventListener("hashchange", handleLocationChange);

  const navApi = (
    window as unknown as {
      navigation?: {
        addEventListener?: (type: string, listener: () => void) => void;
      };
    }
  ).navigation;
  navApi?.addEventListener?.("navigatesuccess", handleLocationChange);

  window.setInterval(() => {
    if (location.href !== lastKnownHref) {
      handleLocationChange();
    }
  }, 400);
}

function installObservers(): void {
  const root = document.documentElement;
  if (!root) return;

  // Observer 1: Root theme attribute changes only (subtree: false -> zero streaming noise)
  const themeObserver = new MutationObserver(() => {
    if (!currentConfig.enabled || isReconciling) return;
    const theme = detectTheme();
    const wantDark = theme === "dark";
    if (
      root.classList.contains(ROOT_DARK_CLASS) !== wantDark ||
      !root.classList.contains(ROOT_ENABLED_CLASS) ||
      Boolean(currentConfig.textColor) !==
        root.classList.contains(ROOT_CUSTOM_TEXT_CLASS) ||
      (!inFlightFontKey &&
        Boolean(currentConfig.activeFontId) !==
          root.classList.contains(ROOT_CUSTOM_FONT_CLASS))
    ) {
      reconcileDom();
    }
  });

  themeObserver.observe(root, {
    attributes: true,
    attributeFilter: [
      "class",
      "data-theme",
      "data-chat-theme",
      "data-mode",
      "data-color-mode"
    ]
  });

  if (document.body) {
    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "data-chat-theme"]
    });
  }

  // Observer 2: Structural DOM additions/removals (no attribute observation; ignores streaming turns & typing)
  const domObserver = new MutationObserver((mutations) => {
    if (isReconciling) return;

    if (location.href !== lastKnownHref) {
      handleLocationChange();
      return;
    }

    if (!currentConfig.enabled) {
      if (currentConfig.showQuickToggle && !quickToggleEl?.isConnected) {
        syncQuickToggle(detectTheme());
      }
      return;
    }

    if (
      !backdropEl?.isConnected ||
      !mediaEl?.isConnected ||
      !gradientEl?.isConnected ||
      !styleEl?.isConnected ||
      (currentConfig.showQuickToggle && !quickToggleEl?.isConnected) ||
      !root.classList.contains(ROOT_ENABLED_CLASS) ||
      Boolean(currentConfig.textColor) !==
        root.classList.contains(ROOT_CUSTOM_TEXT_CLASS) ||
      (!inFlightFontKey &&
        Boolean(currentConfig.activeFontId) !==
          root.classList.contains(ROOT_CUSTOM_FONT_CLASS))
    ) {
      reconcileDom();
      return;
    }

    let needsSync = false;
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      if (m.addedNodes.length === 0) continue;

      const target = m.target;
      if (
        target instanceof Element &&
        target.closest(STREAMING_IGNORE_SELECTOR)
      ) {
        continue;
      }

      for (let j = 0; j < m.addedNodes.length; j++) {
        const added = m.addedNodes[j];
        if (
          added instanceof Element &&
          added.id !== BACKDROP_ELEMENT_ID &&
          added.id !== STYLE_ELEMENT_ID &&
          added.id !== QUICK_TOGGLE_ELEMENT_ID &&
          added.id !== TOAST_ELEMENT_ID
        ) {
          needsSync = true;
          break;
        }
      }
      if (needsSync) break;
    }

    if (needsSync) {
      scheduleStructuralSync();
    }
  });

  domObserver.observe(root, {
    childList: true,
    subtree: true
  });
}

function installKeyboardShortcut(): void {
  const win = window as unknown as Record<string, unknown>;
  if (win[KEYBIND_HOOKED_FLAG]) return;
  win[KEYBIND_HOOKED_FLAG] = true;

  window.addEventListener(
    "keydown",
    (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.isComposing ||
        !e.altKey ||
        !e.shiftKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.code !== "KeyC"
      ) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      if (chrome.runtime?.sendMessage) {
        try {
          chrome.runtime.sendMessage(
            { type: "TOGGLE_CANVAS_SHORTCUT" } satisfies RuntimeMessage,
            (
              response: { ok?: boolean; enabled?: boolean } | undefined
            ) => {
              if (
                chrome.runtime?.lastError ||
                !response?.ok ||
                typeof response.enabled !== "boolean"
              ) {
                toggleEnabledFromPage(true);
                return;
              }
              currentConfig = mergeConfigPartial(currentConfig, {
                enabled: response.enabled
              });
              reconcileDom();
              showToggleToast(response.enabled);
            }
          );
          return;
        } catch {
          // Fall through to local page toggle
        }
      }

      toggleEnabledFromPage(true);
    },
    { capture: true }
  );
}

function installMessageListener(): void {
  globalThis.chrome?.runtime?.onMessage?.addListener(
    (message: RuntimeMessage, _sender, sendResponse) => {
      if (!message || typeof message.type !== "string") {
        return false;
      }

      if (message.type === "CANVAS_TOGGLE_FEEDBACK") {
        void loadConfig().then((cfg) => {
          currentConfig = cfg;
          reconcileDom();
          showToggleToast(cfg.enabled);
        });
        sendResponse({ ok: true });
        return false;
      }

      if (message.type === "GET_CFG") {
        void loadConfig()
          .then((cfg) => {
            currentConfig = cfg;
            reconcileDom();
            sendResponse({ ok: true, cfg });
          })
          .catch((error) => {
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : String(error)
            });
          });
        return true;
      }

      if (message.type === "SET_CFG_PARTIAL") {
        const partial =
          message.payload ??
          message.partial ??
          message.patch ??
          message.cfg ??
          {};
        void updateConfigPartial(partial)
          .then((saved) => {
            currentConfig = saved;
            reconcileDom();
            sendResponse({ ok: true, cfg: saved });
          })
          .catch((error) => {
            sendResponse({
              ok: false,
              error: error instanceof Error ? error.message : String(error)
            });
          });
        return true;
      }

      return false;
    }
  );
}

async function bootstrap(): Promise<void> {
  installNavigationHooks();
  installMessageListener();
  installKeyboardShortcut();

  currentConfig = await loadConfig();
  reconcileDom();

  installObservers();

  watchConfig((nextCfg) => {
    currentConfig = nextCfg;
    reconcileDom();
  });
}

void bootstrap();
