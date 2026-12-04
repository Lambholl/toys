import type { ResumeProject, ResumeSection } from '../types/resume'
import { getHeaderFieldIconSvg, getSectionIconSvg } from './icons'
import { renderMarkdown } from './markdown'

/** 转义 HTML 特殊字符，防止文本字段注入标记。 */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch)
}

/**
 * 校验头像地址是否安全可用（仅允许 http(s)、相对路径与 `data:image/`）。
 * 不安全或空地址返回空字符串。
 */
export function sanitizeImageSrc(src: string): string {
  const trimmed = src.trim()
  if (!trimmed) return ''
  if (/^(https?:\/\/|\/|data:image\/)/i.test(trimmed)) return trimmed
  return ''
}

function renderSectionBody(section: ResumeSection): string {
  if (section.type === 'grid') {
    const itemsHtml = section.items
      .filter((item) => item.label.trim() || item.value.trim())
      .map(
        (item) => `<div class="resume-grid-item">
          ${item.label ? `<span class="resume-grid-label">${escapeHtml(item.label)}：</span>` : ''}<span>${escapeHtml(item.value)}</span>
        </div>`,
      )
      .join('')
    return `<div class="resume-grid" style="--grid-cols: ${section.columns};">${itemsHtml}</div>`
  }

  if (section.type === 'markdown') {
    return `<div class="resume-md">${renderMarkdown(section.content)}</div>`
  }

  return section.items
    .filter((entry) => entry.visible)
    .map((entry) => {
      const cleanTags = entry.tags.map((t) => t.trim()).filter(Boolean)
      const tagsHtml = cleanTags
        .map(
          (tag) =>
            `<span class="resume-entry-sep">|</span><span class="resume-entry-tag">${escapeHtml(tag)}</span>`,
        )
        .join('')
      const dateHtml = entry.dateRange.trim()
        ? `<div class="resume-entry-date">${escapeHtml(entry.dateRange.trim())}</div>`
        : ''
      const bodyHtml = entry.content.trim()
        ? `<div class="resume-md">${renderMarkdown(entry.content)}</div>`
        : ''
      return `<div class="resume-entry">
        <div class="resume-entry-header">
          <h3 class="resume-entry-heading">
            <span class="resume-entry-title">${escapeHtml(entry.title)}</span>${tagsHtml}
          </h3>
          ${dateHtml}
        </div>
        ${bodyHtml}
      </div>`
    })
    .join('')
}

/**
 * 将完整简历工程渲染为结构化 HTML 字符串（含顶栏与所有可见模块）。
 * 供导出 PDF 与独立 HTML 使用，渲染结果与预览视图保持一致。
 */
export function renderResumeHtml(project: ResumeProject): string {
  const { header, sections } = project
  const safeAvatar = header.showAvatar ? sanitizeImageSrc(header.avatar) : ''
  const avatarHtml = safeAvatar
    ? `<div class="resume-avatar"><img alt="avatar" src="${escapeHtml(safeAvatar)}" /></div>`
    : ''

  const fieldsHtml = header.fields
    .filter((f) => f.label.trim() || f.value.trim())
    .map(
      (f) => `<div class="resume-header-field">
        <span class="resume-header-field-icon">${getHeaderFieldIconSvg(f.icon)}</span>
        ${f.label ? `<span class="resume-header-field-label">${escapeHtml(f.label)}：</span>` : ''}<span>${escapeHtml(f.value)}</span>
      </div>`,
    )
    .join('')

  const subtitleHtml = header.subtitle.trim()
    ? `<span class="resume-subtitle">${escapeHtml(header.subtitle.trim())}</span>`
    : ''

  const sectionsHtml = sections
    .filter((sec) => sec.visible)
    .map(
      (sec) => `<div class="resume-section-slot">
        <section class="resume-section${sec.type === 'grid' ? ' resume-section-grid' : ''}">
          <div class="resume-section-header">
            <span class="resume-section-icon">${getSectionIconSvg(sec.icon)}</span>
            <h2 class="resume-section-title">${escapeHtml(sec.title)}</h2>
          </div>
          ${renderSectionBody(sec)}
        </section>
      </div>`,
    )
    .join('')

  return `<article class="resume-sheet style-${project.meta.stylePreset}">
    <div class="resume-header-slot">
      <header class="resume-header">
        <div class="resume-header-bar"></div>
        <div class="resume-header-inner">
          ${avatarHtml}
          <div class="resume-header-info">
            <div class="resume-title-row">
              <h1 class="resume-name">${escapeHtml(header.name)}</h1>
              ${subtitleHtml}
            </div>
            <div class="resume-header-fields">${fieldsHtml}</div>
          </div>
        </div>
      </header>
    </div>
    <main class="resume-body">${sectionsHtml}</main>
  </article>`
}

/** 将当前简历中的可见内容导出为可读的纯 Markdown 文档。 */
export function renderResumeAsMarkdown(project: ResumeProject): string {
  const lines: string[] = []
  lines.push(`# ${project.header.name}`)
  if (project.header.subtitle.trim()) {
    lines.push(`> ${project.header.subtitle.trim()}`)
  }
  const info = project.header.fields
    .filter((f) => f.label.trim() || f.value.trim())
    .map((f) => (f.label ? `**${f.label}**：${f.value}` : f.value))
  if (info.length > 0) {
    lines.push('', info.join(' | '))
  }

  for (const sec of project.sections) {
    if (!sec.visible) continue
    lines.push('', `## ${sec.title}`, '')
    if (sec.type === 'grid') {
      for (const item of sec.items) {
        if (!item.label.trim() && !item.value.trim()) continue
        lines.push(`- ${item.label ? `**${item.label}**：` : ''}${item.value}`)
      }
    } else if (sec.type === 'markdown') {
      lines.push(sec.content.trim())
    } else {
      for (const entry of sec.items) {
        if (!entry.visible) continue
        const parts = [entry.title, ...entry.tags.map((t) => t.trim()).filter(Boolean)]
        const dateSuffix = entry.dateRange.trim() ? `（${entry.dateRange.trim()}）` : ''
        lines.push(`### ${parts.join(' | ')}${dateSuffix}`, '')
        if (entry.content.trim()) {
          lines.push(entry.content.trim(), '')
        }
      }
    }
  }

  return lines.join('\n').trim() + '\n'
}
