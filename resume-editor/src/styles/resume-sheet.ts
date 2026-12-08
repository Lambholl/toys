import type { ResumeMeta } from '../types/resume'

/** 简历正文与界面的标准字体栈。 */
export const RESUME_FONT_FAMILY = "'Source Han Sans SC', 'Noto Sans SC', 'Noto Sans CJK SC', sans-serif"
export const RESUME_MONOSPACE_FONT_FAMILY = "'JetBrains Mono', 'Source Han Sans SC', 'Noto Sans SC', 'Noto Sans CJK SC', sans-serif"
export const RESUME_MONOSPACE_FONT_FEATURES = "'cv06','cv07','cv11','cv14','ss19'"

/**
 * 计算 Neumorphism 模式在屏幕与 PDF `@page` 中使用的上下页边距（mm）。
 * 外层卡片槽位固定自带 12px（约 3mm）缓冲用于容纳投影，因此纸边留白直接扣除此 3mm，
 * 使滑块上的数值与最终纸面上下边距 1:1 对应。
 */
export function getNeumorphismPageMarginMm(pagePaddingY: number): number {
  return Math.max(2, pagePaddingY - 3)
}

interface NeumorphismTokens {
  surface: string
  sunken: string
  shadowLight: string
  shadowDark: string
  text: string
  muted: string
  accent: string
  accentText: string
}

function isDarkHex(hex: string): boolean {
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i)
  if (!m?.[1]) return false
  const r = parseInt(m[1].slice(0, 2), 16)
  const g = parseInt(m[1].slice(2, 4), 16)
  const b = parseInt(m[1].slice(4, 6), 16)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45
}

function resolveNeumorphismTokens(meta: ResumeMeta): NeumorphismTokens {
  const surface = meta.themeColor || '#ECE6DE'
  const upper = surface.toUpperCase()
  const accent = meta.accentColor || '#C2410C'

  // 精确匹配 la-manager 亮色/暗色主题色值，自定义底色按明暗自动推算阴影
  if (upper === '#ECE6DE') {
    return {
      surface: '#ece6de',
      sunken: `color-mix(in srgb, #000000 2%, ${surface})`,
      shadowLight: '#ffffff',
      shadowDark: '#cbbfb0',
      text: '#3a332c',
      muted: '#675d53',
      accent,
      accentText: accent.toUpperCase() === '#C2410C' ? '#a8390a' : accent,
    }
  }
  if (upper === '#2E2A26') {
    return {
      surface: '#2e2a26',
      sunken: '#28241f',
      shadowLight: '#3b3631',
      shadowDark: '#1d1a17',
      text: '#ece4da',
      muted: '#b3a89b',
      accent,
      accentText: accent.toUpperCase() === '#F0893A' ? '#f5a364' : accent,
    }
  }
  const dark = isDarkHex(surface)
  return {
    surface,
    sunken: dark ? `color-mix(in srgb, ${surface} 86%, #000000)` : `color-mix(in srgb, #000000 2%, ${surface})`,
    shadowLight: dark ? `color-mix(in srgb, ${surface} 88%, #ffffff)` : '#ffffff',
    shadowDark: dark ? `color-mix(in srgb, ${surface} 62%, #000000)` : `color-mix(in srgb, ${surface} 82%, #000000)`,
    text: dark ? '#ece4da' : '#3a332c',
    muted: dark ? '#b3a89b' : '#675d53',
    accent,
    accentText: accent,
  }
}

function buildNeumorphismCss(meta: ResumeMeta, nmPadY: number): string {
  const nm = resolveNeumorphismTokens(meta)
  return `
.resume-sheet.style-neumorphism {
  --nm-surface: ${nm.surface};
  --nm-sunken: ${nm.sunken};
  --nm-shadow-light: ${nm.shadowLight};
  --nm-shadow-dark: ${nm.shadowDark};
  --nm-text: ${nm.text};
  --nm-muted: ${nm.muted};
  --nm-accent: ${nm.accent};
  --nm-accent-text: ${nm.accentText};
  background: var(--nm-surface);
  color: var(--nm-text);
  padding: ${nmPadY}mm max(0px, calc(var(--resume-pad-x) - 10px));
}

.resume-sheet.style-neumorphism .resume-header-slot,
.resume-sheet.style-neumorphism .resume-section-slot {
  display: block;
  padding: calc(var(--resume-section-gap) / 2) 10px;
  break-inside: avoid;
  page-break-inside: avoid;
}

.resume-sheet.style-neumorphism .resume-section-slot:last-child {
  padding-bottom: 14px;
}

.resume-sheet.style-neumorphism .resume-header {
  border-radius: 20px;
  background: var(--nm-surface);
  color: var(--nm-text);
  box-shadow: 5px 6px 14px var(--nm-shadow-dark), inset 1.5px 1.5px 3px var(--nm-shadow-light), inset -1.5px -1.5px 2px var(--nm-shadow-dark);
  margin-bottom: 0;
  overflow: visible;
}

.resume-sheet.style-neumorphism .resume-header-bar {
  display: none;
}

.resume-sheet.style-neumorphism .resume-header-inner {
  padding: 20px 24px;
  gap: 22px;
  align-items: center;
}

.resume-sheet.style-neumorphism .resume-avatar {
  width: 106px;
  height: 126px;
  padding: 4px;
  border: none;
  border-radius: 14px;
  background: var(--nm-surface);
  box-shadow: 3px 3px 7px var(--nm-shadow-dark), -3px -3px 7px var(--nm-shadow-light);
}

.resume-sheet.style-neumorphism .resume-avatar img {
  border-radius: 10px;
}

.resume-sheet.style-neumorphism .resume-title-row {
  gap: 6px 12px;
  margin-bottom: 6px;
}

.resume-sheet.style-neumorphism .resume-name {
  color: var(--nm-text);
  font-size: 1.95em;
  line-height: 1.3;
}

.resume-sheet.style-neumorphism .resume-subtitle {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--nm-sunken);
  box-shadow: inset 1.5px 1.5px 3px var(--nm-shadow-dark), inset -1.5px -1.5px 3px var(--nm-shadow-light);
  color: var(--nm-accent-text);
  font-size: 0.76em;
  font-weight: 600;
  letter-spacing: 0.16em;
}

.resume-sheet.style-neumorphism .resume-header-fields {
  gap: 8px 10px;
  margin-top: 10px;
}

.resume-sheet.style-neumorphism .resume-header-field {

  font-family: ${RESUME_MONOSPACE_FONT_FAMILY};
  font-feature-settings: ${RESUME_MONOSPACE_FONT_FEATURES};
  padding: 4px 12px;
  gap: 6px;
  background: var(--nm-sunken);
  border-radius: 999px;
  box-shadow: inset 1.5px 1.5px 3px var(--nm-shadow-dark), inset -1.5px -1.5px 3px var(--nm-shadow-light);
  color: var(--nm-text);
  font-size: 0.88em;
}

.resume-sheet.style-neumorphism .resume-header-field-icon {
  color: var(--nm-accent-text);
}

.resume-sheet.style-neumorphism .resume-header-field-label {
  color: var(--nm-muted);
}

.resume-sheet.style-neumorphism .resume-body {
  padding: 0;
}

.resume-sheet.style-neumorphism .resume-section {
  padding: 16px 20px;
  border-radius: 20px;
  background: var(--nm-surface);
  box-shadow: 5px 6px 14px var(--nm-shadow-dark), inset 1.5px 1.5px 3px var(--nm-shadow-light), inset -1.5px -1.5px 2px var(--nm-shadow-dark);
  margin-bottom: 0;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}

.resume-sheet.style-neumorphism .resume-section-header {
  position: relative;
  gap: 10px;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: none;
  color: var(--nm-text);
  font-size: 1.2em;
}

.resume-sheet.style-neumorphism .resume-section-header::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  border-radius: 999px;
  box-shadow: inset 1px 1px 2px var(--nm-shadow-dark), inset -1px -1px 2px var(--nm-shadow-light);
}

.resume-sheet.style-neumorphism .resume-section-icon {
  width: 30px;
  height: 30px;
  justify-content: center;
  border-radius: 9px;
  background: var(--nm-surface);
  color: var(--nm-accent-text);
  box-shadow: 3px 3px 7px var(--nm-shadow-dark), -3px -3px 7px var(--nm-shadow-light);
}

.resume-sheet.style-neumorphism .resume-section-icon svg {
  width: 1em;
  height: 1em;
}

.resume-sheet.style-neumorphism .resume-section-title {
  color: var(--nm-text);
  letter-spacing: 0.06em;
}

.resume-sheet.style-neumorphism .resume-grid {
  gap: 10px 14px;
}

.resume-sheet.style-neumorphism .resume-grid-item {
  padding: 7px 14px;
  border-radius: 12px;
  box-shadow: inset 2px 2px 4px var(--nm-shadow-dark), inset -2px -2px 4px var(--nm-shadow-light);
  color: var(--nm-text);
}

.resume-sheet.style-neumorphism .resume-grid-label {
  color: var(--nm-muted);
}

.resume-sheet.style-neumorphism .resume-entry {
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--nm-surface);
  box-shadow: inset 2px 2px 5px var(--nm-shadow-dark), inset -2px -2px 5px var(--nm-shadow-light);
}

.resume-sheet.style-neumorphism .resume-entry-header {
  padding: 0;
  margin-bottom: 6px;
  align-items: center;
}

.resume-sheet.style-neumorphism .resume-entry-title {
  color: var(--nm-text);
}

.resume-sheet.style-neumorphism .resume-entry-sep {
  display: none;
}

.resume-sheet.style-neumorphism .resume-entry-tag {
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--nm-surface);
  box-shadow: 2px 2px 5px var(--nm-shadow-dark), inset 1px 1px 0 var(--nm-shadow-light);
  color: var(--nm-muted);
  font-size: 0.84em;
  font-weight: 600;
}

.resume-sheet.style-neumorphism .resume-entry-date {
  font-feature-settings: ${RESUME_MONOSPACE_FONT_FEATURES};
  font-family: ${RESUME_MONOSPACE_FONT_FAMILY};
  padding: 2px 10px;
  border-radius: 999px;
  box-shadow: inset 1.5px 1.5px 3px var(--nm-shadow-dark), inset -1.5px -1.5px 3px var(--nm-shadow-light);
  color: var(--nm-accent-text);
  font-size: 0.88em;
}

.resume-sheet.style-neumorphism .resume-md {
  padding: 0;
  color: var(--nm-text);
}

.resume-sheet.style-neumorphism .resume-md strong {
  color: var(--nm-text);
}

.resume-sheet.style-neumorphism .resume-md a {
  color: var(--nm-accent-text);
  border-bottom-color: color-mix(in srgb, var(--nm-accent) 38%, transparent);
}

.resume-sheet.style-neumorphism .resume-md code {
  color: var(--nm-accent-text);
  box-shadow: inset 1px 1px 2px var(--nm-shadow-dark), inset -1px -1px 2px var(--nm-shadow-light);
}

.resume-sheet.style-neumorphism .resume-md blockquote {
  border-left-color: var(--nm-accent);
  color: var(--nm-muted);
  gap: 8px;
  display: flex;
  flex-direction: column;
}

.resume-sheet.style-neumorphism .resume-md blockquote p {
  margin: 0px;
}
`
}

/**
 * 生成简历纸张的核心 CSS（供实时预览、导出 PDF 与导出独立 HTML 共用）。
 *
 * @param meta 排版与配色参数。
 * @param forPrint 为 true 时附带 `@page` 分页边距和 `print-color-adjust` 规则。
 */
export function buildResumeSheetCss(meta: ResumeMeta, forPrint = false): string {
  const baseCss = `
.resume-sheet {
  --resume-theme: ${meta.themeColor};
  --resume-accent: ${meta.accentColor};
  --resume-font-size: ${meta.fontSize}px;
  --resume-line-height: ${meta.lineHeight};
  --resume-section-gap: ${meta.sectionGap}px;
  --resume-item-gap: ${meta.itemGap}px;
  --resume-pad-x: ${meta.pagePaddingX}mm;
  --resume-pad-y: ${meta.pagePaddingY}mm;
  width: 210mm;
  box-sizing: border-box;
  background: #ffffff;
  color: #111827;
  font-family: ${RESUME_FONT_FAMILY};
  // font-family: ${RESUME_MONOSPACE_FONT_FAMILY};
  // font-feature-settings: ${RESUME_MONOSPACE_FONT_FEATURES};
  text-autospace: normal;
  text-spacing-trim: normal; 
  font-size: var(--resume-font-size);
  line-height: var(--resume-line-height);
  overflow-wrap: anywhere;
}

.resume-sheet *,
.resume-sheet *::before,
.resume-sheet *::after {
  box-sizing: border-box;
}

.resume-header-slot,
.resume-section-slot {
  display: contents;
}

.resume-header {
  position: relative;
  background-color: var(--resume-theme);
  color: #ffffff;
  overflow: hidden;
}

.resume-header-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6px;
  background-color: var(--resume-accent);
}

.resume-header-inner {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  padding: 24px 32px 24px 40px;
}

.resume-avatar {
  width: 110px;
  height: 130px;
  flex-shrink: 0;
  border-radius: 12px;
  overflow: hidden;
  border: 3px solid var(--resume-accent);
  background: rgba(255, 255, 255, 0.08);
}

.resume-avatar img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.resume-header-info {
  flex: 1;
  min-width: 0;
}

.resume-title-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 4px;
}

.resume-name {
  margin: 0;
  font-size: 2.1em;
  font-weight: 700;
  line-height: 1.5;
  color: #ffffff;
}

.resume-subtitle {
  font-family: ${RESUME_MONOSPACE_FONT_FAMILY};
  font-feature-settings: ${RESUME_MONOSPACE_FONT_FEATURES};
  font-size: 0.85em;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.45);
}

.resume-header-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 32px;
  margin-top: 12px;
}

.resume-header-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 2px 20px 2px 4px;
  font-size: 0.92em;
  color: rgba(255, 255, 255, 0.8);
  white-space: nowrap;
}

.resume-header-field-icon {
  display: inline-flex;
  align-items: center;
  color: rgba(255, 255, 255, 0.5);
  flex-shrink: 0;
}

.resume-header-field-icon svg {
  width: 1.1em;
  height: 1.1em;
  display: block;
}

.resume-header-field-label {
  color: rgba(255, 255, 255, 0.6);
}

.resume-body {
  padding: 24px var(--resume-pad-x) var(--resume-pad-y);
}

.resume-section {
  margin-bottom: var(--resume-section-gap);
  padding: 0 4px;
}

.resume-section-slot:last-child .resume-section {
  margin-bottom: 0;
}

.resume-section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 8px;
  margin-bottom: 12px;
  border-bottom: 2px solid var(--resume-accent);
  color: var(--resume-accent);
  font-size: 1.285em;
  font-weight: 700;
  break-after: avoid;
  page-break-after: avoid;
}

.resume-section-icon {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.resume-section-icon svg {
  width: 1.3em;
  height: 1.3em;
  display: block;
}

.resume-section-title {
  margin: 0;
  font-size: 1em;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.1em;
  color: var(--resume-accent);
}

.resume-grid {
  display: grid;
  grid-template-columns: repeat(var(--grid-cols, 2), minmax(0, 1fr));
  gap: 10px 40px;
}

.resume-grid-item {
  min-width: 0;
  padding: 4px 24px 4px 8px;
  color: #1f2937;
}

.resume-grid-label {
  color: #6b7280;
}

.resume-entry {
  margin-bottom: var(--resume-item-gap);
  break-inside: avoid;
  page-break-inside: avoid;
}

.resume-entry:last-child {
  margin-bottom: 0;
}

.resume-entry-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding: 0 4px;
  margin-bottom: 2px;
  break-after: avoid;
  page-break-after: avoid;
}

.resume-entry-heading {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  font-size: 1em;
  min-width: 0;
}

.resume-entry-title {
  font-size: 1.07em;
  font-weight: 700;
  color: #333333;
}

.resume-entry-sep {
  margin: 0 2px;
  color: inherit;
  opacity: 0.8;
  font-weight: 400;
}

.resume-entry-tag {
  font-size: 1em;
  font-weight: 700;
  color: #555555;
}

.resume-entry-date {
  flex-shrink: 0;
  font-size: 1.07em;
  font-weight: 700;
  color: #374151;
  white-space: nowrap;
}

.resume-md {
  padding: 0 4px;
  color: #111827;
  text-align: justify;
  font-size: 1em;
}

.resume-md > :first-child {
  margin-top: 0;
}

.resume-md > :last-child {
  margin-bottom: 0;
}

.resume-md p {
  margin: 0 0 0.5rem;
}

.resume-md ul {
  margin: 0.2em 0 0.45em;
  padding-left: 1.25em;
  list-style: disc;
}

.resume-md ol {
  margin: 0.2em 0 0.45em;
  padding-left: 0;
  list-style: decimal;
  list-style-position: inside;
}

.resume-md li {
  margin: 0.25em 0;
}

.resume-md li > p {
  margin: 0;
}

/* list-style-position: inside 下，松散列表首段需行内显示，避免序号独自占一行 */
.resume-md ol > li > p:first-child {
  display: inline;
}

.resume-md strong {
  color: #111827;
  font-weight: 700;
}

.resume-md a {
  color: #4a6583;
  text-decoration: none;
  border-bottom: 1px solid rgba(74, 101, 131, 0.35);
}

.resume-md a:hover {
  color: #354c66;
  border-bottom-color: rgba(53, 76, 102, 0.75);
}

.resume-md code {
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 0.9em;
  padding: 0.1em 0.35em;
  border-radius: 3px;
  background: #f3f4f6;
  color: #1f2937;
}

.resume-md pre.hljs {
  padding: 10px 12px;
  border-radius: 6px;
  background: #f6f8fa;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0.4em 0;
}

.resume-md pre.hljs code {
  padding: 0;
  background: transparent;
}

.resume-md blockquote {
  margin: 0.4em 0;
  padding: 2px 0 2px 10px;
  border-left: 3px solid var(--resume-accent);
  color: #6b7280;
}

.resume-md table {
  width: 100%;
  border-collapse: collapse;
  margin: 0.4em 0;
  font-size: 0.95em;
}

.resume-md th,
.resume-md td {
  border: 1px solid #e5e7eb;
  padding: 5px 8px;
  text-align: left;
}

.resume-md th {
  background: #f9fafb;
  font-weight: 600;
  color: #374151;
}

.resume-md hr {
  border: none;
  border-top: 1px solid #e5e7eb;
  margin: 0.6em 0;
}
`

  const isNeumorphism = meta.stylePreset === 'neumorphism'
  const nmPadY = getNeumorphismPageMarginMm(meta.pagePaddingY)
  const neumorphismCss = isNeumorphism ? buildNeumorphismCss(meta, nmPadY) : ''
  const printBg = isNeumorphism ? resolveNeumorphismTokens(meta).surface : '#ffffff'

  if (!forPrint) return baseCss + neumorphismCss

  const pageCss = isNeumorphism
    ? `
@page {
  size: A4;
  margin: ${nmPadY}mm 0;
  background: ${printBg};
}

html,
body {
  margin: 0;
  padding: 0;
  background: ${printBg};
}

.resume-sheet {
  width: 100%;
  min-height: 0;
}

.resume-sheet.style-neumorphism {
  padding: 0 max(0px, calc(var(--resume-pad-x) - 10px));
}

.resume-sheet.style-neumorphism .resume-body {
  padding: 0;
}
`
    : `
@page {
  size: A4;
  margin: ${meta.pagePaddingY}mm 0;
  background: #ffffff;
}

@page:first {
  margin-top: 0;
}

html,
body {
  margin: 0;
  padding: 0;
  background: #ffffff;
}

.resume-sheet {
  width: 100%;
  min-height: 0;
}

/* 第二页起由 @page 提供上下边距，第一页正文只留顶部 24px 和左右内边距 */
.resume-body {
  padding: 24px var(--resume-pad-x) 0;
}
`

  return `${baseCss}${neumorphismCss}${pageCss}
* {
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
`
}
