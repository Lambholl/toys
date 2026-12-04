/** 顶栏基本信息项的图标键名。 */
export type HeaderFieldIcon =
  | 'gender'
  | 'age'
  | 'phone'
  | 'email'
  | 'location'
  | 'github'
  | 'link'
  | 'education'
  | 'custom'

/** 模块标题的图标键名。 */
export type SectionIconKey =
  | 'target'
  | 'quote'
  | 'code'
  | 'award'
  | 'briefcase'
  | 'graduation'
  | 'folder'
  | 'wrench'
  | 'user'
  | 'star'
  | 'file'

/** 简历整体渲染风格。 */
export type ResumeStylePreset = 'classic' | 'neumorphism'

/** 简历全局外观与排版参数。 */
export interface ResumeMeta {
  /** 整体视觉风格：classic（经典深色顶栏）或 neumorphism（新拟物卡片）。 */
  stylePreset: ResumeStylePreset
  /** 经典模式为顶栏主背景色；新拟物模式为纸面底色。 */
  themeColor: string
  /** 强调色（标题线/图标/标签高亮）。 */
  accentColor: string
  /** 正文基础字号，单位 px，范围 12-18。 */
  fontSize: number
  /** 正文行高倍数，范围 1.2-2.0。 */
  lineHeight: number
  /** 模块之间的垂直间距，单位 px，范围 8-36。 */
  sectionGap: number
  /** 经历条目之间的垂直间距，单位 px，范围 6-28。 */
  itemGap: number
  /** 页面左右内边距，单位 mm，范围 8-24。 */
  pagePaddingX: number
  /** 页面上下内边距，单位 mm，范围 8-24。 */
  pagePaddingY: number
}

/** 顶栏中的单个基本信息字段。 */
export interface HeaderField {
  id: string
  icon: HeaderFieldIcon
  label: string
  value: string
}

/** 简历顶栏信息。 */
export interface ResumeHeader {
  name: string
  subtitle: string
  showAvatar: boolean
  /** 头像图片 URL 或 Base64 Data URL。 */
  avatar: string
  fields: HeaderField[]
}

/** 键值对网格模块中的单项。 */
export interface GridItem {
  id: string
  label: string
  value: string
}

/** 经历列表模块中的单条经历（工作、项目、教育等）。 */
export interface ExperienceEntry {
  id: string
  visible: boolean
  title: string
  /** 次级标签列表，预览时使用竖线连接（如职位、实习/全职、专业、学历）。 */
  tags: string[]
  dateRange: string
  /** 正文 Markdown 源码。 */
  content: string
}

interface BaseSection {
  id: string
  title: string
  icon: SectionIconKey
  visible: boolean
}

/** 键值对网格模块（如求职意向）。 */
export interface GridSection extends BaseSection {
  type: 'grid'
  columns: 2 | 3
  items: GridItem[]
}

/** 自由 Markdown 文本模块（如自我评价、开发经验、荣誉证书）。 */
export interface MarkdownSection extends BaseSection {
  type: 'markdown'
  /** 正文 Markdown 源码。 */
  content: string
}

/** 结构化经历列表模块（如工作经历、项目经历、教育经历）。 */
export interface EntriesSection extends BaseSection {
  type: 'entries'
  items: ExperienceEntry[]
}

/** 简历主体模块联合类型。 */
export type ResumeSection = GridSection | MarkdownSection | EntriesSection

/** 模块类型标识。 */
export type ResumeSectionType = ResumeSection['type']

/** 完整的简历工程数据结构，对应保存的 `.resume.json` 文件格式。 */
export interface ResumeProject {
  version: 1
  meta: ResumeMeta
  header: ResumeHeader
  sections: ResumeSection[]
}

/** 默认的简历外观与排版配置。 */
export const DEFAULT_META: ResumeMeta = {
  stylePreset: 'classic',
  themeColor: '#2F3B4E',
  accentColor: '#B8976A',
  fontSize: 15,
  lineHeight: 1.5,
  sectionGap: 24,
  itemGap: 16,
  pagePaddingX: 15,
  pagePaddingY: 22,
}

const VALID_HEADER_ICONS = new Set<HeaderFieldIcon>([
  'gender',
  'age',
  'phone',
  'email',
  'location',
  'github',
  'link',
  'education',
  'custom',
])

const VALID_SECTION_ICONS = new Set<SectionIconKey>([
  'target',
  'quote',
  'code',
  'award',
  'briefcase',
  'graduation',
  'folder',
  'wrench',
  'user',
  'star',
  'file',
])

/** 生成模块和条目的唯一标识。 */
export function createId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 8)
  return `${prefix}-${Date.now().toString(36)}-${random}`
}

/** 返回一份默认排版配置副本。 */
export function createDefaultMeta(): ResumeMeta {
  return { ...DEFAULT_META }
}

/** 切换简历版式风格，并在当前颜色仍是另一风格的默认配色时自动切换为对应风格配色。 */
export function applyStylePreset(meta: ResumeMeta, next: ResumeStylePreset): void {
  meta.stylePreset = next
  const upper = meta.themeColor.toUpperCase()
  if (next === 'neumorphism') {
    if (upper === '#2F3B4E' || upper === '#1E293B' || upper === '#1E3A34') {
      meta.themeColor = '#ECE6DE'
      meta.accentColor = '#C2410C'
    }
    return
  }
  if (upper === '#ECE6DE' || upper === '#2E2A26') {
    meta.themeColor = DEFAULT_META.themeColor
    meta.accentColor = DEFAULT_META.accentColor
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function normalizeHeaderField(raw: unknown): HeaderField | null {
  if (!isRecord(raw)) return null
  const iconRaw = asString(raw.icon, 'custom') as HeaderFieldIcon
  return {
    id: asString(raw.id) || createId('field'),
    icon: VALID_HEADER_ICONS.has(iconRaw) ? iconRaw : 'custom',
    label: asString(raw.label),
    value: asString(raw.value),
  }
}

function normalizeSection(raw: unknown): ResumeSection | null {
  if (!isRecord(raw)) return null
  const type = raw.type
  const iconRaw = asString(raw.icon, 'file') as SectionIconKey
  const base = {
    id: asString(raw.id) || createId('sec'),
    title: asString(raw.title, '未命名模块'),
    icon: VALID_SECTION_ICONS.has(iconRaw) ? iconRaw : 'file',
    visible: asBoolean(raw.visible, true),
  }

  if (type === 'grid') {
    const items = Array.isArray(raw.items)
      ? raw.items
          .map((item): GridItem | null => {
            if (!isRecord(item)) return null
            return {
              id: asString(item.id) || createId('grid'),
              label: asString(item.label),
              value: asString(item.value),
            }
          })
          .filter((item): item is GridItem => item !== null)
      : []
    return {
      ...base,
      type: 'grid',
      columns: raw.columns === 3 ? 3 : 2,
      items,
    }
  }

  if (type === 'markdown') {
    return {
      ...base,
      type: 'markdown',
      content: asString(raw.content),
    }
  }

  if (type === 'entries') {
    const items = Array.isArray(raw.items)
      ? raw.items
          .map((entry): ExperienceEntry | null => {
            if (!isRecord(entry)) return null
            const tags = Array.isArray(entry.tags)
              ? entry.tags.filter((tag): tag is string => typeof tag === 'string')
              : []
            return {
              id: asString(entry.id) || createId('entry'),
              visible: asBoolean(entry.visible, true),
              title: asString(entry.title),
              tags,
              dateRange: asString(entry.dateRange),
              content: asString(entry.content),
            }
          })
          .filter((entry): entry is ExperienceEntry => entry !== null)
      : []
    return {
      ...base,
      type: 'entries',
      items,
    }
  }

  return null
}

/**
 * 解析并规范化外部读入的 JSON 文本为 `ResumeProject`。
 * 缺失的可选字段会回退到默认值，结构不符合基本要求时抛出 `Error`。
 *
 * @throws Error JSON 语法错误或缺少核心对象结构时抛出。
 */
export function parseResumeProject(jsonText: string): ResumeProject {
  const parsed: unknown = JSON.parse(jsonText)
  if (!isRecord(parsed) || !isRecord(parsed.header) || !Array.isArray(parsed.sections)) {
    throw new Error('文件不是有效的简历工程格式（缺少 header 或 sections）')
  }

  const metaRaw = isRecord(parsed.meta) ? parsed.meta : {}
  const fieldsRaw = Array.isArray(parsed.header.fields) ? parsed.header.fields : []

  const sections = parsed.sections
    .map(normalizeSection)
    .filter((section): section is ResumeSection => section !== null)

  return {
    version: 1,
    meta: {
      stylePreset: metaRaw.stylePreset === 'neumorphism' ? 'neumorphism' : 'classic',
      themeColor: asString(metaRaw.themeColor, DEFAULT_META.themeColor),
      accentColor: asString(metaRaw.accentColor, DEFAULT_META.accentColor),
      fontSize: clampNumber(metaRaw.fontSize, 12, 18, DEFAULT_META.fontSize),
      lineHeight: clampNumber(metaRaw.lineHeight, 1.2, 2.0, DEFAULT_META.lineHeight),
      sectionGap: clampNumber(metaRaw.sectionGap, 8, 36, DEFAULT_META.sectionGap),
      itemGap: clampNumber(metaRaw.itemGap, 6, 28, DEFAULT_META.itemGap),
      pagePaddingX: clampNumber(metaRaw.pagePaddingX, 8, 24, DEFAULT_META.pagePaddingX),
      pagePaddingY: clampNumber(metaRaw.pagePaddingY, 8, 24, DEFAULT_META.pagePaddingY),
    },
    header: {
      name: asString(parsed.header.name, '姓名'),
      subtitle: asString(parsed.header.subtitle),
      showAvatar: asBoolean(parsed.header.showAvatar, true),
      avatar: asString(parsed.header.avatar),
      fields: fieldsRaw
        .map(normalizeHeaderField)
        .filter((field): field is HeaderField => field !== null),
    },
    sections,
  }
}

/** 将简历工程序列化为格式化 JSON 文本。 */
export function serializeResumeProject(project: ResumeProject): string {
  return JSON.stringify(project, null, 2) + '\n'
}
