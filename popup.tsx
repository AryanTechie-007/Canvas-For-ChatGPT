import React, { useEffect, useRef, useState } from "react";

import "./popup.css";
import {
  ACCEPTED_FONT_INPUT,
  deriveFontDisplayName,
  isAcceptedFontFile,
  probeFontDataUrl,
  readFontFileAsDataUrl
} from "./lib/fonts";
import {
  ACCEPTED_MEDIA_INPUT,
  isAcceptedMediaFile,
  isValidBackdropUrl,
  isVideoUrl,
  readFileAsDataUrl
} from "./lib/media";
import { PRESET_BACKDROPS } from "./lib/presets";
import {
  DEFAULT_FILTER_SETTINGS,
  STARTER_THEME_PROFILES,
  areFilterSettingsDefault,
  doesLookMatchProfile,
  extractLookSettings
} from "./lib/profiles";
import {
  DEFAULT_CONFIG,
  loadConfig,
  mergeConfigPartial,
  updateConfigPartial,
  watchConfig
} from "./lib/storage";
import { TEXT_COLOR_PRESETS, normalizeHexColor } from "./lib/styles";
import type {
  CanvasConfig,
  GetConfigResponse,
  SavedFont,
  ThemeProfile
} from "./lib/types";

type PopupTab = "backdrop" | "style" | "themes";

const POPUP_TABS: Array<{ id: PopupTab; label: string }> = [
  { id: "backdrop", label: "Backdrop" },
  { id: "style", label: "Filters & Style" },
  { id: "themes", label: "Themes" }
];

const FILTER_CONTROLS: Array<{
  key: "brightness" | "contrast" | "saturation" | "grayscale";
  label: string;
  min: number;
  max: number;
  testId: string;
  valueTestId: string;
}> = [
  {
    key: "brightness",
    label: "Brightness",
    min: 0,
    max: 200,
    testId: "slider-brightness",
    valueTestId: "brightness-value"
  },
  {
    key: "contrast",
    label: "Contrast",
    min: 0,
    max: 200,
    testId: "slider-contrast",
    valueTestId: "contrast-value"
  },
  {
    key: "saturation",
    label: "Saturation",
    min: 0,
    max: 200,
    testId: "slider-saturation",
    valueTestId: "saturation-value"
  },
  {
    key: "grayscale",
    label: "Grayscale",
    min: 0,
    max: 100,
    testId: "slider-grayscale",
    valueTestId: "grayscale-value"
  }
];

function sendTabMessage<T>(
  tabId: number,
  message: Record<string, unknown>
): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      const err = chrome.runtime.lastError;
      if (err) {
        reject(new Error(err.message));
        return;
      }
      resolve(response as T);
    });
  });
}

function queryActiveTab(): Promise<chrome.tabs.Tab | null> {
  return new Promise((resolve) => {
    if (!chrome.tabs?.query) {
      resolve(null);
      return;
    }
    const checkTabs = (selfTab?: chrome.tabs.Tab) => {
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        const pickTab = (list: chrome.tabs.Tab[] | undefined) => {
          const current = list?.[0] ?? null;
          if (selfTab && current && current.id === selfTab.id) {
            chrome.tabs.query(
              { url: ["https://chatgpt.com/*", "https://chat.openai.com/*"] },
              (chatTabs) => {
                const sorted = [...(chatTabs || [])].sort(
                  (a, b) =>
                    ((b as chrome.tabs.Tab & { lastAccessed?: number })
                      .lastAccessed ?? 0) -
                    ((a as chrome.tabs.Tab & { lastAccessed?: number })
                      .lastAccessed ?? 0)
                );
                resolve(sorted[0] ?? current);
              }
            );
            return;
          }
          resolve(current);
        };

        if (tabs && tabs.length > 0) {
          pickTab(tabs);
        } else {
          chrome.tabs.query({ active: true, currentWindow: true }, pickTab);
        }
      });
    };

    if (chrome.tabs.getCurrent) {
      chrome.tabs.getCurrent((selfTab) => checkTabs(selfTab));
    } else {
      checkTabs(undefined);
    }
  });
}

function MediaPreview({
  url,
  className
}: {
  url: string;
  className: string;
}) {
  if (isVideoUrl(url)) {
    return (
      <video
        className={className}
        src={url}
        muted
        loop
        autoPlay
        playsInline
      />
    );
  }
  return <img className={className} src={url} alt="" />;
}

function describeProfileLook(
  profile: ThemeProfile,
  savedFonts: SavedFont[]
): string {
  if (profile.subtitle) return profile.subtitle;
  const parts = [
    `${Math.round(profile.mainImageOpacity * 100)}% bg`,
    profile.blurAmount > 0 ? `${profile.blurAmount}px blur` : "sharp",
    profile.sidebarFrosting > 0
      ? `Frosted ${profile.sidebarFrosting}%`
      : "Clean"
  ];
  if (profile.activeFontId) {
    const fontName = savedFonts.find((f) => f.id === profile.activeFontId)?.name;
    if (fontName) parts.push(fontName);
  }
  return parts.join(" • ");
}

export default function IndexPopup() {
  const [activeTab, setActiveTab] = useState<PopupTab>("backdrop");
  const [cfg, setCfg] = useState<CanvasConfig>(DEFAULT_CONFIG);
  const [customUrl, setCustomUrl] = useState("");
  const [hexDraft, setHexDraft] = useState(DEFAULT_CONFIG.textColor);
  const [profileNameDraft, setProfileNameDraft] = useState("");
  const [statusMsg, setStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [fontStatusMsg, setFontStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [profileStatusMsg, setProfileStatusMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPartialRef = useRef<Partial<CanvasConfig> | null>(null);
  const isFlushingRef = useRef(false);
  const activeTabIdRef = useRef<number | null>(null);
  const lastFrostingRef = useRef<number>(DEFAULT_CONFIG.sidebarFrosting);
  const cfgRef = useRef<CanvasConfig>(DEFAULT_CONFIG);
  cfgRef.current = cfg;

  useEffect(() => {
    let mounted = true;

    async function init() {
      const initialCfg = await loadConfig();
      if (!mounted) return;
      setCfg(initialCfg);

      const tab = await queryActiveTab();
      if (!mounted) return;

      if (tab?.id != null) {
        activeTabIdRef.current = tab.id;
        try {
          const cfgRes = await sendTabMessage<GetConfigResponse | CanvasConfig>(
            tab.id,
            { type: "GET_CFG" }
          );
          if (!mounted) return;
          if (cfgRes && "ok" in cfgRes && cfgRes.ok && cfgRes.cfg) {
            setCfg(cfgRes.cfg);
          } else if (
            cfgRes &&
            "backgroundImageUrl" in cfgRes &&
            typeof cfgRes.backgroundImageUrl === "string"
          ) {
            setCfg(mergeConfigPartial(DEFAULT_CONFIG, cfgRes));
          }
        } catch {
          // Active tab may not be chatgpt.com or content script is not injected yet
        }
      }
    }

    void init();

    const unwatch = watchConfig((nextCfg) => {
      if (mounted && !isFlushingRef.current && !pendingPartialRef.current) {
        setCfg(nextCfg);
      }
    });

    return () => {
      mounted = false;
      unwatch();
    };
  }, []);

  useEffect(() => {
    setHexDraft(cfg.textColor);
  }, [cfg.textColor]);

  if (cfg.sidebarFrosting > 0) {
    lastFrostingRef.current = cfg.sidebarFrosting;
  }

  const isSidebarClean = cfg.sidebarFrosting <= 0;
  const areFiltersDefault = areFilterSettingsDefault(cfg);

  async function flushPendingPartials() {
    if (isFlushingRef.current) return;
    isFlushingRef.current = true;

    try {
      while (pendingPartialRef.current) {
        const partial = pendingPartialRef.current;
        pendingPartialRef.current = null;

        const tabId = activeTabIdRef.current;
        let saved: CanvasConfig | null = null;

        if (tabId != null) {
          try {
            const res = await sendTabMessage<GetConfigResponse>(tabId, {
              type: "SET_CFG_PARTIAL",
              payload: partial
            });
            if (res?.ok && res.cfg) {
              saved = res.cfg;
            }
          } catch {
            // Fall through to local storage write if content script isn't reachable
          }
        }

        if (!saved) {
          saved = await updateConfigPartial(partial);
        }

        if (!pendingPartialRef.current) {
          cfgRef.current = saved;
          setCfg(saved);
        }
      }
    } catch {
      // Keep popup responsive even if an individual flush fails
    } finally {
      isFlushingRef.current = false;
      if (pendingPartialRef.current) {
        void flushPendingPartials();
      }
    }
  }

  function commitPartial(partial: Partial<CanvasConfig>) {
    const optimistic = mergeConfigPartial(cfgRef.current, partial);
    cfgRef.current = optimistic;
    setCfg(optimistic);

    pendingPartialRef.current = pendingPartialRef.current
      ? { ...pendingPartialRef.current, ...partial }
      : partial;

    void flushPendingPartials();
  }

  function applyWallpaper(url: string, extraSavedUrl?: string): void {
    const latest = cfgRef.current;
    const nextSaved = extraSavedUrl
      ? [
          extraSavedUrl,
          ...latest.savedBackgrounds.filter((item) => item !== extraSavedUrl)
        ]
      : latest.savedBackgrounds;

    commitPartial({
      backgroundImageUrl: url,
      savedBackgrounds: nextSaved
    });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!isAcceptedMediaFile(file)) {
      setStatusMsg({
        text: "Unsupported file. Choose an image, GIF, or MP4/WEBM/OGG/MOV video.",
        isError: true
      });
      return;
    }

    try {
      setStatusMsg({ text: `Importing ${file.name}...` });
      const dataUrl = await readFileAsDataUrl(file);
      applyWallpaper(dataUrl, dataUrl);
      setStatusMsg({ text: `Applied & saved "${file.name}".` });
    } catch (error) {
      setStatusMsg({
        text:
          error instanceof Error
            ? error.message
            : "Could not read selected media file.",
        isError: true
      });
    }
  }

  function handleApplyCustomUrl(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customUrl.trim();
    if (!isValidBackdropUrl(trimmed)) {
      setStatusMsg({
        text: "Enter a valid http(s)://, data:, or chrome-extension:// media URL.",
        isError: true
      });
      return;
    }

    applyWallpaper(trimmed, trimmed);
    setCustomUrl("");
    setStatusMsg({ text: "Custom URL applied and saved." });
  }

  function handleDeleteSaved(urlToRemove: string) {
    const nextSaved = cfgRef.current.savedBackgrounds.filter(
      (item) => item !== urlToRemove
    );
    commitPartial({ savedBackgrounds: nextSaved });
    setStatusMsg({ text: "Removed from saved backgrounds." });
  }

  function handleSelectTextColor(nextColor: string) {
    const normalized = normalizeHexColor(nextColor);
    setHexDraft(normalized);
    setStatusMsg((prev) => (prev?.isError ? null : prev));
    commitPartial({ textColor: normalized });
  }

  function handleHexInputChange(raw: string) {
    setHexDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setStatusMsg((prev) => (prev?.isError ? null : prev));
      commitPartial({ textColor: "" });
      return;
    }
    if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) {
      const normalized = normalizeHexColor(trimmed);
      if (normalized) {
        setStatusMsg((prev) => (prev?.isError ? null : prev));
        commitPartial({ textColor: normalized });
      }
    }
  }

  function commitHexDraft() {
    const trimmed = hexDraft.trim();
    if (!trimmed) {
      handleSelectTextColor("");
      return;
    }
    const normalized = normalizeHexColor(trimmed);
    if (normalized) {
      handleSelectTextColor(normalized);
      return;
    }
    setHexDraft(cfgRef.current.textColor);
    setStatusMsg({
      text: "Enter a valid hex color like #ffffff or #7ee8c9.",
      isError: true
    });
  }

  async function handleFontUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!isAcceptedFontFile(file)) {
      setFontStatusMsg({
        text: "Unsupported font. Choose a .woff2, .woff, .ttf, or .otf file.",
        isError: true
      });
      return;
    }

    try {
      setFontStatusMsg({ text: `Loading ${file.name}...` });
      const dataUrl = await readFontFileAsDataUrl(file);
      await probeFontDataUrl(dataUrl);

      const latest = cfgRef.current;
      const existing = latest.savedFonts.find((f) => f.dataUrl === dataUrl);
      if (existing) {
        commitPartial({ activeFontId: existing.id });
        setFontStatusMsg({ text: `Applied "${existing.name}".` });
        return;
      }

      const newFont: SavedFont = {
        id: `font-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: deriveFontDisplayName(file.name),
        dataUrl
      };
      commitPartial({
        savedFonts: [newFont, ...latest.savedFonts],
        activeFontId: newFont.id
      });
      setFontStatusMsg({ text: `Applied & saved "${newFont.name}".` });
    } catch (error) {
      setFontStatusMsg({
        text:
          error instanceof Error
            ? error.message
            : "Could not load selected font file.",
        isError: true
      });
    }
  }

  function handleSelectFont(fontId: string) {
    setFontStatusMsg(null);
    commitPartial({ activeFontId: fontId });
  }

  function handleDeleteFont(fontId: string) {
    const latest = cfgRef.current;
    const nextFonts = latest.savedFonts.filter((f) => f.id !== fontId);
    const nextActiveId =
      latest.activeFontId === fontId ? "" : latest.activeFontId;
    commitPartial({
      savedFonts: nextFonts,
      activeFontId: nextActiveId
    });
    setFontStatusMsg({ text: "Removed saved font." });
  }

  function handleResetFilters() {
    commitPartial({ ...DEFAULT_FILTER_SETTINGS });
  }

  function handleApplyProfile(profile: ThemeProfile) {
    commitPartial({
      enabled: true,
      ...extractLookSettings(profile)
    });
    setProfileStatusMsg({ text: `Applied theme "${profile.name}".` });
  }

  function handleSaveCurrentProfile(e: React.FormEvent) {
    e.preventDefault();
    const latest = cfgRef.current;
    const rawName = profileNameDraft.trim();
    const name = (
      rawName || `Custom Theme ${latest.savedProfiles.length + 1}`
    ).slice(0, 36);

    const newProfile: ThemeProfile = {
      id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      ...extractLookSettings(latest)
    };

    commitPartial({
      savedProfiles: [newProfile, ...latest.savedProfiles]
    });
    setProfileNameDraft("");
    setProfileStatusMsg({ text: `Saved profile "${newProfile.name}".` });
  }

  function handleDeleteProfile(profileId: string) {
    const latest = cfgRef.current;
    commitPartial({
      savedProfiles: latest.savedProfiles.filter((p) => p.id !== profileId)
    });
    setProfileStatusMsg({ text: "Removed saved theme profile." });
  }

  function handleOpenOptions() {
    if (chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
      return;
    }
    window.open(chrome.runtime.getURL("options.html"), "_blank");
  }

  return (
    <div className="popup-shell">
      <header className="popup-header">
        <div className="brand-group">
          <div className="brand-dot" aria-hidden="true">
            C
          </div>
          <div className="brand-titles">
            <h1 className="brand-title">Canvas for ChatGPT</h1>
            <span className="brand-subtitle" data-testid="header-status">
              {cfg.enabled
                ? "Active • Alt+Shift+C"
                : "Paused • Alt+Shift+C"}
            </span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-link-btn"
            data-testid="options-link"
            onClick={handleOpenOptions}
            title="Open help & documentation">
            Help
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={cfg.enabled}
            aria-label={
              cfg.enabled
                ? "Disable Canvas for ChatGPT"
                : "Enable Canvas for ChatGPT"
            }
            data-testid="enable-toggle"
            className="switch-btn"
            onClick={() => commitPartial({ enabled: !cfg.enabled })}>
            <span className="switch-thumb" />
          </button>
        </div>
      </header>

      <nav className="popup-tabs" role="tablist" aria-label="Canvas sections">
        {POPUP_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`tab-${tab.id}`}
              className={`popup-tab-btn ${isActive ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}>
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "backdrop" && (
        <div className="tab-panel" role="tabpanel">
          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Backdrop Picker</h2>
              <span className="section-hint">Instant apply</span>
            </div>

            <div className="preset-grid">
              {PRESET_BACKDROPS.map((preset) => {
                const isSelected = cfg.backgroundImageUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`preset-${preset.id}`}
                    className={`preset-card ${isSelected ? "selected" : ""}`}
                    onClick={() => applyWallpaper(preset.url)}>
                    <img
                      className="preset-thumb"
                      src={preset.url}
                      alt={preset.name}
                    />
                    <div className="preset-meta">
                      <span>{preset.name}</span>
                      {preset.kind === "gif" && (
                        <span className="badge-gif">GIF</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="upload-row">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_MEDIA_INPUT}
                data-testid="upload-media-input"
                style={{ display: "none" }}
                onChange={handleFileUpload}
              />
              <button
                type="button"
                className="btn btn-full"
                data-testid="upload-media-btn"
                title="Upload local image, GIF, or MP4/WEBM/OGG/MOV video"
                onClick={() => fileInputRef.current?.click()}>
                Upload Media (Image, GIF, Video)
              </button>
            </div>

            <form className="url-form" onSubmit={handleApplyCustomUrl}>
              <input
                type="text"
                className="url-input"
                data-testid="custom-url-input"
                placeholder="Custom Web URL (image, GIF, or video)..."
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                data-testid="custom-url-apply">
                Apply
              </button>
            </form>

            {statusMsg && (
              <div
                className={`status-msg ${statusMsg.isError ? "error" : ""}`}
                data-testid="status-message">
                {statusMsg.text}
              </div>
            )}

            {cfg.savedBackgrounds.length > 0 && (
              <>
                <div className="section-header" style={{ marginTop: 2 }}>
                  <span className="section-title">Saved Backgrounds</span>
                  <span className="section-hint">
                    {cfg.savedBackgrounds.length} saved
                  </span>
                </div>
                <div className="saved-grid" data-testid="saved-backgrounds-list">
                  {cfg.savedBackgrounds.map((url, idx) => {
                    const isSelected = cfg.backgroundImageUrl === url;
                    return (
                      <div
                        key={url}
                        className={`saved-item ${isSelected ? "selected" : ""}`}
                        data-testid={`saved-item-${idx}`}>
                        <button
                          type="button"
                          className="saved-apply-btn"
                          title="Apply saved background"
                          onClick={() => applyWallpaper(url)}>
                          <MediaPreview url={url} className="saved-media" />
                        </button>
                        <button
                          type="button"
                          className="saved-delete-btn"
                          data-testid={`saved-delete-${idx}`}
                          aria-label="Delete saved background"
                          title="Delete saved background"
                          onClick={() => handleDeleteSaved(url)}>
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Blend &amp; Quick Toggle</h2>
              <span className="section-hint">Real-time</span>
            </div>

            <label className="slider-row">
              <div className="slider-meta">
                <span>Image Opacity</span>
                <span className="slider-value">
                  {cfg.mainImageOpacity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                className="range-input"
                data-testid="slider-opacity"
                min={0}
                max={1}
                step={0.01}
                value={cfg.mainImageOpacity}
                onChange={(e) =>
                  commitPartial({
                    mainImageOpacity: parseFloat(e.target.value)
                  })
                }
              />
            </label>

            <label className="slider-row">
              <div className="slider-meta">
                <span>Image Blur</span>
                <span className="slider-value">{cfg.blurAmount}px</span>
              </div>
              <input
                type="range"
                className="range-input"
                data-testid="slider-blur"
                min={0}
                max={100}
                step={1}
                value={cfg.blurAmount}
                onChange={(e) =>
                  commitPartial({ blurAmount: parseInt(e.target.value, 10) })
                }
              />
            </label>

            <label className="slider-row">
              <div className="slider-meta">
                <span>Gradient Opacity</span>
                <span className="slider-value">
                  {cfg.gradientOpacity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                className="range-input"
                data-testid="slider-gradient"
                min={0}
                max={1}
                step={0.01}
                value={cfg.gradientOpacity}
                onChange={(e) =>
                  commitPartial({ gradientOpacity: parseFloat(e.target.value) })
                }
              />
            </label>

            <div className="quick-toggle-setting-row">
              <div className="quick-toggle-copy">
                <span className="quick-toggle-title">
                  On-Page Quick Toggle
                </span>
                <span className="kbd-pill" title="Keyboard shortcut">
                  Alt+Shift+C
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cfg.showQuickToggle}
                aria-label="Show floating quick toggle button on ChatGPT"
                data-testid="quick-toggle-switch"
                className="switch-btn switch-btn-sm"
                onClick={() =>
                  commitPartial({ showQuickToggle: !cfg.showQuickToggle })
                }>
                <span className="switch-thumb" />
              </button>
            </div>
          </section>
        </div>
      )}

      {activeTab === "style" && (
        <div className="tab-panel" role="tabpanel">
          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Wallpaper Filters</h2>
              <button
                type="button"
                data-testid="filters-reset"
                disabled={areFiltersDefault}
                className="sidebar-mode-btn"
                onClick={handleResetFilters}>
                Reset Filters
              </button>
            </div>

            <div className="filter-grid">
              {FILTER_CONTROLS.map((ctrl) => (
                <label key={ctrl.key} className="slider-row">
                  <div className="slider-meta">
                    <span>{ctrl.label}</span>
                    <span
                      className="slider-value"
                      data-testid={ctrl.valueTestId}>
                      {cfg[ctrl.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    data-testid={ctrl.testId}
                    min={ctrl.min}
                    max={ctrl.max}
                    step={1}
                    value={cfg[ctrl.key]}
                    onChange={(e) =>
                      commitPartial({
                        [ctrl.key]: parseInt(e.target.value, 10)
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="panel-section">
            <div className="sidebar-control-group sidebar-group-first">
              <div className="slider-meta">
                <span>Sidebar Style</span>
                <div
                  className="sidebar-mode-pills"
                  role="group"
                  aria-label="Sidebar style">
                  <button
                    type="button"
                    data-testid="sidebar-mode-clean"
                    className={`sidebar-mode-btn ${isSidebarClean ? "active" : ""}`}
                    onClick={() => commitPartial({ sidebarFrosting: 0 })}>
                    Clean
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-mode-frosted"
                    className={`sidebar-mode-btn ${!isSidebarClean ? "active" : ""}`}
                    onClick={() =>
                      commitPartial({
                        sidebarFrosting:
                          lastFrostingRef.current > 0
                            ? lastFrostingRef.current
                            : DEFAULT_CONFIG.sidebarFrosting
                      })
                    }>
                    Frosted
                  </button>
                </div>
              </div>

              <label className="slider-row">
                <div className="slider-meta">
                  <span>Sidebar Frosting</span>
                  <span
                    className="slider-value"
                    data-testid="sidebar-frosting-value">
                    {isSidebarClean ? "Clean (0%)" : `${cfg.sidebarFrosting}%`}
                  </span>
                </div>
                <input
                  type="range"
                  className="range-input"
                  data-testid="slider-sidebar-frosting"
                  min={0}
                  max={100}
                  step={1}
                  value={cfg.sidebarFrosting}
                  onChange={(e) =>
                    commitPartial({
                      sidebarFrosting: parseInt(e.target.value, 10)
                    })
                  }
                />
              </label>
            </div>

            <div className="text-color-control-group">
              <div className="slider-meta">
                <span>Text Color</span>
                <div className="text-color-meta-actions">
                  <span className="slider-value" data-testid="text-color-value">
                    {cfg.textColor ? cfg.textColor.toUpperCase() : "Auto"}
                  </span>
                  <button
                    type="button"
                    data-testid="text-color-default"
                    className={`sidebar-mode-btn ${!cfg.textColor ? "active" : ""}`}
                    onClick={() => handleSelectTextColor("")}>
                    Default
                  </button>
                </div>
              </div>

              <div className="text-color-controls-row">
                <label
                  className="color-picker-wrap"
                  title="Pick custom page text color">
                  <input
                    type="color"
                    className="color-picker-input"
                    data-testid="text-color-picker"
                    aria-label="Custom page text color picker"
                    value={cfg.textColor || "#ececec"}
                    onChange={(e) => handleSelectTextColor(e.target.value)}
                  />
                </label>

                <input
                  type="text"
                  className="hex-color-input"
                  data-testid="text-color-hex"
                  aria-label="Custom text color hex code"
                  placeholder="#ececec"
                  maxLength={7}
                  value={hexDraft}
                  onChange={(e) => handleHexInputChange(e.target.value)}
                  onBlur={commitHexDraft}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitHexDraft();
                    }
                  }}
                />

                <div
                  className="color-swatch-row"
                  role="group"
                  aria-label="Quick text color presets">
                  {TEXT_COLOR_PRESETS.map((preset) => {
                    const isSelected = cfg.textColor === preset.hex;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`text-color-swatch-${preset.id}`}
                        className={`color-swatch-btn ${isSelected ? "selected" : ""}`}
                        style={{ backgroundColor: preset.hex }}
                        title={`${preset.label} (${preset.hex})`}
                        aria-label={`${preset.label} (${preset.hex})`}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectTextColor(preset.hex)}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="font-control-group">
              <div className="slider-meta">
                <span>Chat Font</span>
                <div className="text-color-meta-actions">
                  <span className="slider-value" data-testid="font-value">
                    {cfg.savedFonts.find((f) => f.id === cfg.activeFontId)
                      ?.name || "Auto"}
                  </span>
                  <button
                    type="button"
                    data-testid="font-default"
                    className={`sidebar-mode-btn ${!cfg.activeFontId ? "active" : ""}`}
                    onClick={() => handleSelectFont("")}>
                    Default
                  </button>
                </div>
              </div>

              <input
                ref={fontInputRef}
                type="file"
                accept={ACCEPTED_FONT_INPUT}
                data-testid="upload-font-input"
                style={{ display: "none" }}
                onChange={handleFontUpload}
              />
              <button
                type="button"
                className="btn btn-full font-upload-btn"
                data-testid="upload-font-btn"
                onClick={() => fontInputRef.current?.click()}>
                Upload Font (.woff2, .woff, .ttf, .otf)
              </button>

              {fontStatusMsg && (
                <div
                  className={`status-msg ${fontStatusMsg.isError ? "error" : ""}`}
                  data-testid="font-status-message">
                  {fontStatusMsg.text}
                </div>
              )}

              {cfg.savedFonts.length > 0 && (
                <div className="saved-fonts-row" data-testid="saved-fonts-list">
                  {cfg.savedFonts.map((font, idx) => {
                    const isSelected = cfg.activeFontId === font.id;
                    return (
                      <div
                        key={font.id}
                        className={`saved-font-chip ${isSelected ? "selected" : ""}`}
                        data-testid={`saved-font-${idx}`}>
                        <button
                          type="button"
                          className="saved-font-apply"
                          data-testid={`saved-font-apply-${idx}`}
                          title={`Apply ${font.name}`}
                          onClick={() => handleSelectFont(font.id)}>
                          {font.name}
                        </button>
                        <button
                          type="button"
                          className="saved-font-delete"
                          data-testid={`saved-font-delete-${idx}`}
                          aria-label={`Remove ${font.name}`}
                          title={`Remove ${font.name}`}
                          onClick={() => handleDeleteFont(font.id)}>
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === "themes" && (
        <div className="tab-panel" role="tabpanel">
          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Starter Themes</h2>
              <span className="section-hint">One-click full look</span>
            </div>

            <div className="starter-profiles-grid">
              {STARTER_THEME_PROFILES.map((profile) => {
                const isSelected = doesLookMatchProfile(cfg, profile);
                return (
                  <button
                    key={profile.id}
                    type="button"
                    data-testid={`profile-${profile.id}`}
                    className={`profile-card ${isSelected ? "selected" : ""}`}
                    onClick={() => handleApplyProfile(profile)}>
                    <div className="profile-preview-wrap">
                      <MediaPreview
                        url={profile.backgroundImageUrl}
                        className="profile-thumb"
                      />
                      <span
                        className="profile-color-dot"
                        style={{
                          backgroundColor: profile.textColor || "#ececec"
                        }}
                        title={
                          profile.textColor
                            ? `Text ${profile.textColor}`
                            : "Auto text color"
                        }
                      />
                    </div>
                    <div className="profile-meta">
                      <span className="profile-name">{profile.name}</span>
                      <span className="profile-sub">
                        {describeProfileLook(profile, cfg.savedFonts)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel-section">
            <div className="section-header">
              <h2 className="section-title">Custom Theme Profiles</h2>
              <span className="section-hint">
                {cfg.savedProfiles.length} saved
              </span>
            </div>

            <form className="url-form" onSubmit={handleSaveCurrentProfile}>
              <input
                type="text"
                className="url-input"
                data-testid="profile-name-input"
                maxLength={36}
                placeholder="Name current look (e.g. Late Night)..."
                value={profileNameDraft}
                onChange={(e) => setProfileNameDraft(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                data-testid="profile-save-btn">
                Save
              </button>
            </form>

            {profileStatusMsg && (
              <div
                className={`status-msg ${profileStatusMsg.isError ? "error" : ""}`}
                data-testid="profile-status-message">
                {profileStatusMsg.text}
              </div>
            )}

            {cfg.savedProfiles.length > 0 ? (
              <div
                className="saved-profiles-list"
                data-testid="saved-profiles-list">
                {cfg.savedProfiles.map((profile, idx) => {
                  const isSelected = doesLookMatchProfile(cfg, profile);
                  return (
                    <div
                      key={profile.id}
                      className={`saved-profile-row ${isSelected ? "selected" : ""}`}
                      data-testid={`saved-profile-${idx}`}>
                      <button
                        type="button"
                        className="saved-profile-apply"
                        data-testid={`saved-profile-apply-${idx}`}
                        onClick={() => handleApplyProfile(profile)}>
                        <MediaPreview
                          url={profile.backgroundImageUrl}
                          className="saved-profile-thumb"
                        />
                        <span
                          className="saved-profile-swatch"
                          style={{
                            backgroundColor: profile.textColor || "#ececec"
                          }}
                        />
                        <div className="saved-profile-info">
                          <span className="profile-name">{profile.name}</span>
                          <span className="profile-sub">
                            {describeProfileLook(profile, cfg.savedFonts)}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="saved-profile-delete"
                        data-testid={`saved-profile-delete-${idx}`}
                        aria-label={`Delete ${profile.name}`}
                        title={`Delete ${profile.name}`}
                        onClick={() => handleDeleteProfile(profile.id)}>
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-profiles-hint">
                Configure any wallpaper, filters, frosting, text color, and font,
                then save it here to switch looks in one click.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
