import highlightCss from 'highlight.js/styles/github.css?inline'
import type { ResumeProject } from '../types/resume'
import { buildResumeSheetCss } from '../styles/resume-sheet'
import { splitNeumorphismCardsForPrint } from './paginate-neumorphism'
import { escapeHtml, renderResumeHtml } from './resume-renderer'

const PRINT_CLEANUP_TIMEOUT_MS = 60_000

async function waitForImages(doc: Document): Promise<void> {
  const pending = [...doc.images]
    .filter((img) => !img.complete)
    .map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true })
          img.addEventListener('error', () => resolve(), { once: true })
        }),
    )
  await Promise.all(pending)
}

/**
 * 用浏览器打印对话框把当前简历输出为 A4 PDF，用户在对话框里选择“另存为 PDF”。
 * 打印期间页面标题临时改为 `title`，浏览器以它作为默认文件名。
 *
 * @param project 简历工程数据。
 * @param title 文档标题，不含扩展名。
 */
export async function printResumeAsPdf(project: ResumeProject, title: string): Promise<void> {
  const iframe = document.createElement('iframe')
  // 不能用 display:none 或 width:0：测量分页并拆分卡片需要按真实 210mm A4 宽度排版
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '210mm',
    height: '297mm',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  })

  const sheetCss = buildResumeSheetCss(project.meta, true)
  const bodyHtml = renderResumeHtml(project)

  iframe.srcdoc = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)}</title>
<style>${highlightCss}</style>
<style>${sheetCss}</style>
<style>
/* 分页测量必须与打印页面同宽：iframe 的竖向滚动条会占掉排版宽度，使正文提前换行 */
html { scrollbar-width: none; }
html::-webkit-scrollbar { display: none; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`

  const loaded = new Promise<void>((resolve) => iframe.addEventListener('load', () => resolve(), { once: true }))
  document.body.append(iframe)
  await loaded

  const win = iframe.contentWindow
  if (!win) {
    iframe.remove()
    throw new Error('无法创建打印页面')
  }
  await waitForImages(win.document)
  await win.document.fonts.ready
  splitNeumorphismCardsForPrint(win.document, project.meta)

  const originalTitle = document.title
  let isCleanedUp = false
  const cleanup = (): void => {
    if (isCleanedUp) return
    isCleanedUp = true
    clearTimeout(fallbackTimer)
    document.title = originalTitle
    iframe.remove()
  }
  // Chromium 和 Firefox 的 print() 阻塞到对话框关闭，afterprint 可能在 print() 返回前触发，
  // 所以监听要在调用前挂上；Safari 的 print() 不阻塞，只能靠 afterprint 清理。
  win.addEventListener('afterprint', cleanup, { once: true })
  const fallbackTimer = setTimeout(cleanup, PRINT_CLEANUP_TIMEOUT_MS)

  document.title = title
  try {
    win.focus()
    win.print()
  } catch (err) {
    cleanup()
    throw err
  }
}
