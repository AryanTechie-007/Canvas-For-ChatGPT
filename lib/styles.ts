export const ROOT_ENABLED_CLASS = "canvas-for-chatgpt-enabled";
export const ROOT_DARK_CLASS = "canvas-for-chatgpt-dark";
export const ROOT_LIGHT_CLASS = "canvas-for-chatgpt-light";
export const ROOT_CUSTOM_TEXT_CLASS = "canvas-for-chatgpt-custom-text";
export const ROOT_CUSTOM_FONT_CLASS = "canvas-for-chatgpt-custom-font";

export const STYLE_ELEMENT_ID = "canvas-for-chatgpt-styles";
export const BACKDROP_ELEMENT_ID = "canvas-for-chatgpt-backdrop";
export const MEDIA_ELEMENT_ID = "canvas-for-chatgpt-media";
export const GRADIENT_ELEMENT_ID = "canvas-for-chatgpt-gradient";
export const QUICK_TOGGLE_ELEMENT_ID = "canvas-for-chatgpt-quick-toggle";
export const TOAST_ELEMENT_ID = "canvas-for-chatgpt-toast";

export const COMPOSER_ATTR = "data-canvas-chatgpt-composer";
export const COMPOSER_BOUND_ATTR = "data-canvas-chatgpt-composer-bound";
export const COMPOSER_WRAPPER_ATTR = "data-canvas-chatgpt-composer-wrapper";
export const COMPOSER_PSEUDO_ATTR = "data-canvas-chatgpt-composer-pseudo";
export const ANCESTOR_ATTR = "data-canvas-chatgpt-ancestor";

export interface TextColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const TEXT_COLOR_PRESETS: TextColorPreset[] = [
  { id: "white", label: "Pure White", hex: "#ffffff" },
  { id: "cream", label: "Warm Cream", hex: "#f5efe6" },
  { id: "mint", label: "Mint Glow", hex: "#7ee8c9" },
  { id: "sky", label: "Sky Mist", hex: "#93c5fd" },
  { id: "amber", label: "Soft Amber", hex: "#fcd34d" },
  { id: "charcoal", label: "Deep Ink", hex: "#111827" }
];

export function normalizeHexColor(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const withoutHash = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  if (/^[0-9a-fA-F]{3}$/.test(withoutHash)) {
    const expanded = withoutHash
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toLowerCase();
    return `#${expanded}`;
  }

  if (/^[0-9a-fA-F]{6}$/.test(withoutHash)) {
    return `#${withoutHash.toLowerCase()}`;
  }

  return "";
}

export function buildContentCss(): string {
  return `
/* Canvas for ChatGPT v3.0 - Zero-Lag Pure-CSS Workspace Engine */
html.${ROOT_ENABLED_CLASS} {
  --bg-primary: transparent !important;
  --main-surface-primary: transparent !important;
  --main-surface-secondary: transparent !important;
  --main-surface-tertiary: transparent !important;
  --bg-elevated-primary: transparent !important;
  --bg-elevated-secondary: transparent !important;
  --sidebar-surface-primary: transparent !important;
  --sidebar-surface: transparent !important;
  --sidebar-bg: transparent !important;
  --color-background-panel: transparent !important;
  --color-background-surface: transparent !important;
  --color-surface-primary: transparent !important;
  --color-surface-secondary: transparent !important;
  --color-surface-tertiary: transparent !important;
  --app-color-background-surface: transparent !important;
  --app-color-background-surface-under: transparent !important;
  --surface-primary: transparent !important;
  --surface-secondary: transparent !important;
  --surface-tertiary: transparent !important;
  --x1qg12x5: transparent !important;
  --xxsqvjy: transparent !important;
}

html.${ROOT_ENABLED_CLASS},
html.${ROOT_ENABLED_CLASS} body {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

#${BACKDROP_ELEMENT_ID} {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 0 !important;
  pointer-events: none !important;
  overflow: hidden !important;
  contain: strict;
}

#${MEDIA_ELEMENT_ID} {
  position: absolute !important;
  inset: -24px !important;
  width: calc(100% + 48px) !important;
  height: calc(100% + 48px) !important;
  max-width: none !important;
  max-height: none !important;
  object-fit: cover !important;
  transform: scale(1.03);
  pointer-events: none !important;
  user-select: none !important;
}

#${GRADIENT_ELEMENT_ID} {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  pointer-events: none !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} #${GRADIENT_ELEMENT_ID} {
  background: radial-gradient(
    ellipse at 50% 25%,
    rgba(18, 19, 24, 0.28) 0%,
    rgba(12, 13, 18, 0.56) 62%,
    rgba(8, 9, 13, 0.74) 100%
  ) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_LIGHT_CLASS} #${GRADIENT_ELEMENT_ID} {
  background: radial-gradient(
    ellipse at 50% 25%,
    rgba(255, 255, 255, 0.36) 0%,
    rgba(246, 247, 250, 0.64) 62%,
    rgba(236, 239, 245, 0.80) 100%
  ) !important;
}

/* Keep React shell above backdrop without trapping Radix portals or modals */
html.${ROOT_ENABLED_CLASS} body > div:not(#${BACKDROP_ELEMENT_ID}):not(#${QUICK_TOGGLE_ELEMENT_ID}):not(#${TOAST_ELEMENT_ID}):not([data-radix-portal]):not([role="dialog"]),
html.${ROOT_ENABLED_CLASS} body > main,
html.${ROOT_ENABLED_CLASS} body > section {
  position: relative;
  z-index: 1;
}

/* Transparent structural layout shells and traced layout ancestors (no heavy :has() scans) */
html.${ROOT_ENABLED_CLASS} :where(
  #__next,
  #root,
  [data-testid="root"],
  [data-testid="ds-document-layout"],
  [data-app-shell],
  #web-mobile-root,
  main,
  [role="main"],
  [${ANCESTOR_ATTR}="true"]
) {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  body > div,
  #__next > div,
  div#root > div,
  [data-app-shell] > div,
  [data-testid="ds-document-layout"] > div
):not(
  #${BACKDROP_ELEMENT_ID},
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  [role="dialog"],
  [role="menu"],
  [role="alertdialog"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-radix-portal]
) {
  background-color: transparent !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  header,
  #page-header,
  [data-testid="page-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *),
html.${ROOT_ENABLED_CLASS} :where(
  header,
  #page-header,
  [data-testid="page-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *) :where(div, span):not(
  button,
  button *,
  a,
  a *,
  [role="button"],
  [role="button"] *,
  [role="menu"],
  [role="menu"] *,
  [role="dialog"],
  [role="dialog"] *,
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *
),
html.${ROOT_ENABLED_CLASS} :where(
  header,
  #page-header,
  [data-testid="page-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *)::before,
html.${ROOT_ENABLED_CLASS} :where(
  header,
  #page-header,
  [data-testid="page-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *)::after,
html.${ROOT_ENABLED_CLASS} :where(
  header,
  #page-header,
  [data-testid="page-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *) :where(div, span)::before,
html.${ROOT_ENABLED_CLASS} :where(
  header,
  #page-header,
  [data-testid="page-header"]
):not([role="dialog"] *):not([role="menu"] *):not([role="alertdialog"] *) :where(div, span)::after,
html.${ROOT_ENABLED_CLASS} :where(main, [role="main"])::before,
html.${ROOT_ENABLED_CLASS} :where(main, [role="main"])::after,
html.${ROOT_ENABLED_CLASS} :where(main, [role="main"]) :where(
  [class*="sticky"],
  [class*="scroll"],
  [class*="fade"],
  [class*="gradient"],
  [class*="bg-linear"],
  [class^="from-"],
  [class*=" from-"],
  [class*="pointer-events-none"],
  [aria-hidden="true"]
):not(
  [data-composer-surface],
  [data-composer-surface] *,
  [id="composer-background"],
  [id="composer-background"] *,
  [${COMPOSER_ATTR}="true"],
  [${COMPOSER_ATTR}="true"] *,
  [role="dialog"],
  [role="dialog"] *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *,
  pre,
  pre *,
  code,
  button,
  button *,
  a,
  a *,
  [role="button"],
  [role="button"] *,
  article,
  article *,
  .markdown,
  .markdown *,
  .prose,
  .prose *
),
html.${ROOT_ENABLED_CLASS} :where(main, [role="main"]) :where(
  [class*="sticky"],
  [class*="scroll"],
  [class*="fade"],
  [class*="gradient"],
  [class*="bg-linear"],
  [class^="from-"],
  [class*=" from-"],
  [class*="pointer-events-none"],
  [aria-hidden="true"]
):not(
  [data-composer-surface] *,
  [id="composer-background"] *,
  [${COMPOSER_ATTR}="true"] *,
  [role="dialog"] *,
  [role="alertdialog"] *,
  [role="menu"] *,
  [data-radix-popper-content-wrapper] *,
  pre *,
  article *,
  .markdown *,
  .prose *
)::before,
html.${ROOT_ENABLED_CLASS} :where(main, [role="main"]) :where(
  [class*="sticky"],
  [class*="scroll"],
  [class*="fade"],
  [class*="gradient"],
  [class*="bg-linear"],
  [class^="from-"],
  [class*=" from-"],
  [class*="pointer-events-none"],
  [aria-hidden="true"]
):not(
  [data-composer-surface] *,
  [id="composer-background"] *,
  [${COMPOSER_ATTR}="true"] *,
  [role="dialog"] *,
  [role="alertdialog"] *,
  [role="menu"] *,
  [data-radix-popper-content-wrapper] *,
  pre *,
  article *,
  .markdown *,
  .prose *
)::after {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

html.${ROOT_ENABLED_CLASS} footer[data-ds-composer],
html.${ROOT_ENABLED_CLASS} footer[data-ds-composer] > span[aria-hidden="true"],
html.${ROOT_ENABLED_CLASS} footer[data-ds-composer] > div[aria-hidden="true"] {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

/* Clear ChatGPT background surface tokens while preserving pills, buttons, code blocks, and dialogs */
html.${ROOT_ENABLED_CLASS} :where(
  [class*="main-surface"],
  [class*="bg-token-main-surface"],
  [class*="bg-token-surface"],
  [class*="bg-surface-primary"],
  [class*="bg-surface-secondary"],
  [class*="bg-token-bg-primary"],
  [class*="bg-token-bg-secondary"],
  [class*="bg-token-bg-elevated"],
  [class*="bg-token-sidebar-surface"]
):not(
  [data-composer-surface],
  [id="composer-background"],
  [${COMPOSER_ATTR}="true"],
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  [role="dialog"],
  [role="dialog"] *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *,
  pre,
  pre *,
  code,
  a,
  a *,
  button,
  button *
) {
  background-color: transparent !important;
  background-image: none !important;
}

/* Configurable sidebar surface: Clean (0% / transparent) or Frosted Glass (1%–100%) */
html.${ROOT_ENABLED_CLASS} :where(
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"]
),
html.${ROOT_ENABLED_CLASS} :where(nav[aria-label="Chat history"]):not(#stage-slideover-sidebar *):not(#stage-popover-sidebar *):not([data-testid="sidebar"] *):not([data-testid="stage-sidebar"] *) {
  --sidebar-surface-primary: transparent !important;
  --sidebar-surface: transparent !important;
  --sidebar-bg: transparent !important;
  --bg-elevated-secondary: transparent !important;
  --bg-elevated-primary: transparent !important;
  --bg-secondary: transparent !important;
  background: none !important;
  background-image: none !important;
  background-color: var(--canvas-sidebar-bg, transparent) !important;
  backdrop-filter: var(--canvas-sidebar-blur, none) !important;
  -webkit-backdrop-filter: var(--canvas-sidebar-blur, none) !important;
}

/* Inner structural sidebar layers stay transparent (no opaque slabs, header seams, or nested blur) */
html.${ROOT_ENABLED_CLASS} :where(
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  nav[aria-label="Chat history"]
) :where(
  nav,
  aside,
  header,
  footer,
  #sidebar-header,
  #history,
  #stage-sidebar-tiny-bar,
  [class*="sidebar-"],
  [class*="sticky"],
  [class*="bg-gradient"]
):not(a):not(button):not([role="button"]):not([role="menu"]):not([role="dialog"]) {
  --sidebar-surface-primary: transparent !important;
  --sidebar-surface: transparent !important;
  --sidebar-bg: transparent !important;
  --bg-elevated-secondary: transparent !important;
  --bg-elevated-primary: transparent !important;
  --bg-secondary: transparent !important;
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  #stage-slideover-sidebar > div,
  #stage-slideover-sidebar > div > div,
  #stage-popover-sidebar > div,
  nav[aria-label="Chat history"] > div
):not([role="menu"]):not([role="dialog"]):not(a):not(button):not([role="button"]) {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  nav[aria-label="Chat history"]
) :where([class*="scroll"], [class*="fade"])::before,
html.${ROOT_ENABLED_CLASS} :where(
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  nav[aria-label="Chat history"]
) :where([class*="scroll"], [class*="fade"])::after {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

/* Prompt composer: readable rounded pill surface without rectangular outer wrapper boxes */
html.${ROOT_ENABLED_CLASS} :where(
  [data-composer-surface],
  [id="composer-background"],
  [${COMPOSER_ATTR}="true"]
):not([${COMPOSER_WRAPPER_ATTR}="true"]) {
  background-color: #ffffff !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_DARK_CLASS} :where(
  [data-composer-surface],
  [id="composer-background"],
  [${COMPOSER_ATTR}="true"]
):not([${COMPOSER_WRAPPER_ATTR}="true"]) {
  background-color: #303030 !important;
}

html.${ROOT_ENABLED_CLASS} [${COMPOSER_WRAPPER_ATTR}="true"] {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

html.${ROOT_ENABLED_CLASS} form[${COMPOSER_WRAPPER_ATTR}="true"] {
  border-color: transparent !important;
  box-shadow: none !important;
}

html.${ROOT_ENABLED_CLASS} [${COMPOSER_PSEUDO_ATTR}="true"]::before,
html.${ROOT_ENABLED_CLASS} [${COMPOSER_PSEUDO_ATTR}="true"]::after {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

html.${ROOT_ENABLED_CLASS} :where(
  #prompt-textarea,
  [data-composer-surface] textarea,
  [${COMPOSER_ATTR}="true"] textarea,
  [data-composer-surface] [contenteditable="true"],
  [${COMPOSER_ATTR}="true"] [contenteditable="true"]
) {
  background-color: transparent !important;
}

/* Custom page text color (v4.0): O(1) CSS override while keeping composer, code blocks, and dialogs readable */
html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS} body {
  color: var(--canvas-text-color) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS} :where(
  main,
  [role="main"],
  header,
  #page-header,
  [data-testid="page-header"],
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  nav[aria-label="Chat history"]
):not(
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="dialog"]:not(#stage-popover-sidebar) *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [role="tooltip"] *,
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *
) {
  color: var(--canvas-text-color) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS} :where(
  #__next,
  #root,
  [data-testid="root"],
  [data-testid="ds-document-layout"],
  [data-app-shell],
  #web-mobile-root,
  main,
  [role="main"],
  header,
  #page-header,
  [data-testid="page-header"],
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  nav[aria-label="Chat history"]
) :where(
  p,
  h1,
  h2,
  h3,
  h4,
  h5,
  h6,
  li,
  ol,
  ul,
  dt,
  dd,
  blockquote,
  figcaption,
  label,
  span,
  a,
  strong,
  em,
  b,
  i,
  small,
  th,
  td,
  button,
  time,
  summary,
  code,
  article,
  section
):not(
  #${BACKDROP_ELEMENT_ID},
  :empty,
  [aria-hidden="true"],
  [aria-hidden="true"] *,
  [role="presentation"],
  [role="presentation"] *,
  [class*="pointer-events-none"]:not(article *, .markdown *, .prose *),
  [class*="text-token-bg-"],
  [class*="text-token-main-surface"],
  [class*="text-token-surface"],
  [class*="text-token-sidebar"],
  [class*="text-bg-"],
  [class*="text-surface-"],
  [class*="gradient"],
  [class*="bg-linear"],
  [class^="from-"],
  [class*=" from-"],
  [class^="via-"],
  [class*=" via-"],
  [class^="to-"],
  [class*=" to-"],
  [class*="fade"],
  [class*="scrim"],
  [class*="mask"],
  [class*="shadow"],
  svg,
  svg *,
  pre,
  pre *,
  [data-composer-surface],
  [data-composer-surface] *,
  [id="composer-background"],
  [id="composer-background"] *,
  [${COMPOSER_ATTR}="true"],
  [${COMPOSER_ATTR}="true"] *,
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="dialog"]:not(#stage-popover-sidebar) *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [role="tooltip"] *,
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *
),
html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS} :where(
  article,
  [data-message-author-role],
  [data-testid^="conversation-turn"],
  .markdown,
  .prose,
  footer[data-ds-composer],
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  nav[aria-label="Chat history"]
) div:not(
  :empty,
  [aria-hidden="true"],
  [aria-hidden="true"] *,
  [role="presentation"],
  [role="presentation"] *,
  [class*="text-token-bg-"],
  [class*="text-token-main-surface"],
  [class*="text-token-surface"],
  [class*="text-token-sidebar"],
  [class*="gradient"],
  [class*="bg-linear"],
  [class^="from-"],
  [class*=" from-"],
  [class^="via-"],
  [class*=" via-"],
  [class^="to-"],
  [class*=" to-"],
  [class*="fade"],
  [class*="scrim"],
  [class*="mask"],
  [class*="shadow"],
  pre,
  pre *,
  [data-composer-surface],
  [data-composer-surface] *,
  [id="composer-background"],
  [id="composer-background"] *,
  [${COMPOSER_ATTR}="true"],
  [${COMPOSER_ATTR}="true"] *,
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="dialog"]:not(#stage-popover-sidebar) *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [role="tooltip"] *,
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *
) {
  color: var(--canvas-text-color) !important;
}

html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS} :where(.markdown, .prose) {
  --tw-prose-body: var(--canvas-text-color) !important;
  --tw-prose-headings: var(--canvas-text-color) !important;
  --tw-prose-lead: var(--canvas-text-color) !important;
  --tw-prose-links: var(--canvas-text-color) !important;
  --tw-prose-bold: var(--canvas-text-color) !important;
  --tw-prose-counters: var(--canvas-text-color) !important;
  --tw-prose-bullets: var(--canvas-text-color) !important;
  --tw-prose-quotes: var(--canvas-text-color) !important;
  --tw-prose-code: var(--canvas-text-color) !important;
  --tw-prose-captions: var(--canvas-text-color) !important;
  --tw-prose-th-borders: currentColor !important;
}

/* Zero-specificity break of inherited page text color on native preserved surfaces */
:where(html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS}.${ROOT_DARK_CLASS}) :where(
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="alertdialog"],
  [role="menu"],
  [role="listbox"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-composer-surface],
  [id="composer-background"],
  [${COMPOSER_ATTR}="true"],
  pre
) {
  color: var(--text-primary, #ececec);
}

:where(html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_TEXT_CLASS}.${ROOT_LIGHT_CLASS}) :where(
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="alertdialog"],
  [role="menu"],
  [role="listbox"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper],
  [data-composer-surface],
  [id="composer-background"],
  [${COMPOSER_ATTR}="true"],
  pre
) {
  color: var(--text-primary, #0d0d0d);
}

/* Custom uploaded chat font (v4.3.0): O(1) CSS override preserving code blocks, math, and modals */
html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_FONT_CLASS} body,
html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_FONT_CLASS} :where(
  #__next,
  #root,
  [data-testid="root"],
  [data-testid="ds-document-layout"],
  [data-app-shell],
  #web-mobile-root,
  main,
  [role="main"],
  header,
  #page-header,
  [data-testid="page-header"],
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  nav[aria-label="Chat history"],
  article,
  [data-message-author-role],
  [data-testid^="conversation-turn"],
  .markdown,
  .prose,
  footer[data-ds-composer],
  #prompt-textarea,
  [data-composer-surface] textarea,
  [data-composer-surface] [contenteditable="true"],
  [${COMPOSER_ATTR}="true"] textarea,
  [${COMPOSER_ATTR}="true"] [contenteditable="true"]
):not(
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="dialog"]:not(#stage-popover-sidebar) *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [role="tooltip"] *,
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *
),
html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_FONT_CLASS} :where(
  #__next,
  #root,
  main,
  [role="main"],
  header,
  #page-header,
  [data-testid="page-header"],
  #stage-slideover-sidebar,
  #stage-popover-sidebar,
  [data-testid="sidebar"],
  [data-testid="stage-sidebar"],
  nav[aria-label="Chat history"],
  article,
  [data-message-author-role],
  [data-testid^="conversation-turn"],
  .markdown,
  .prose,
  footer[data-ds-composer]
) :where(
  p,
  h1,
  h2,
  h3,
  h4,
  h5,
  h6,
  li,
  ol,
  ul,
  dt,
  dd,
  blockquote,
  figcaption,
  label,
  span,
  div,
  a,
  strong,
  em,
  b,
  i,
  small,
  th,
  td,
  button,
  textarea,
  input,
  time,
  summary,
  article,
  section
):not(
  #${BACKDROP_ELEMENT_ID},
  pre,
  pre *,
  code,
  code *,
  kbd,
  samp,
  .katex,
  .katex *,
  [class*="katex"],
  [class*="katex"] *,
  .MathJax,
  .MathJax *,
  svg,
  svg *,
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="dialog"]:not(#stage-popover-sidebar) *,
  [role="alertdialog"],
  [role="alertdialog"] *,
  [role="menu"],
  [role="menu"] *,
  [role="listbox"],
  [role="listbox"] *,
  [role="tooltip"],
  [role="tooltip"] *,
  [data-radix-popper-content-wrapper],
  [data-radix-popper-content-wrapper] *
) {
  font-family: var(--canvas-font-family), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
}

/* Zero-specificity break of inherited custom font on preserved dialogs, menus, and monospace code */
:where(html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_FONT_CLASS}) :where(
  [role="dialog"]:not(#stage-popover-sidebar),
  [role="alertdialog"],
  [role="menu"],
  [role="listbox"],
  [role="tooltip"],
  [data-radix-popper-content-wrapper]
) {
  font-family: var(--font-sans, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
}

:where(html.${ROOT_ENABLED_CLASS}.${ROOT_CUSTOM_FONT_CLASS}) :where(pre, code, kbd, samp) {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace);
}
`.trim();
}
