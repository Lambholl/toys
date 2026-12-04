import highlightCss from 'highlight.js/styles/github.css?inline'
import type { ResumeProject } from '../types/resume'
import { buildResumeSheetCss } from '../styles/resume-sheet'
import { escapeHtml, renderResumeHtml } from './resume-renderer'

/**
 * 构建零外部依赖的单文件 HTML 文档，内联所有简历样式、代码高亮和 SVG 图标。
 * 在浏览器打开时居中展示 A4 纸张阴影，直接按 Ctrl+P 打印时自动铺满纸面。
 */
export function buildStandaloneHtml(project: ResumeProject, title: string): string {
  const sheetCss = buildResumeSheetCss(project.meta, true)
  const bodyHtml = renderResumeHtml(project)

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<style>
${highlightCss}
${sheetCss}
@media screen {
  body {
    margin: 0;
    padding: 28px 16px;
    background: #eef1f5;
  }
  .resume-sheet {
    margin: 0 auto;
    box-shadow: 0 12px 40px rgba(15, 23, 42, 0.12);
    border-radius: 6px;
    overflow: hidden;
  }
  .resume-body {
    padding-bottom: var(--resume-pad-y);
  }
}
</style>
</head>
<body>
${bodyHtml}
</body>
</html>
`
}
