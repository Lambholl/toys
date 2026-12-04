// 打印页固定用浅色样式：github-markdown.css 会跟随系统切到深色，打印出来就是黑底
import markdownCss from 'github-markdown-css/github-markdown-light.css?inline'
import highlightCss from 'highlight.js/styles/github.css?inline'

const PRINT_CLEANUP_TIMEOUT_MS = 60_000

const PRINT_CSS = `
@page { margin: 16mm 14mm; }
html, body { margin: 0; background: #fff; }
.markdown-body { box-sizing: border-box; max-width: none; padding: 0; font-size: 11pt; }
.markdown-body pre.hljs { padding: 12px 14px; border-radius: 6px; white-space: pre-wrap; word-break: break-word; }
.markdown-body .task-list-item { list-style: none; }
.markdown-body .task-list-item input { margin: 0 0.4em 0.2em -1.4em; vertical-align: middle; }
/* 打印默认不输出背景色，代码块和表格斑马纹需要显式保留 */
.markdown-body pre, .markdown-body code, .markdown-body table tr { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.markdown-body pre, .markdown-body blockquote, .markdown-body img, .markdown-body tr { break-inside: avoid; }
.markdown-body h1, .markdown-body h2, .markdown-body h3, .markdown-body h4 { break-after: avoid; }
`

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch)
}

// 图片还没加载完就打印会留下空白；加载失败的图片也算完成，不阻塞打印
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
 * 用浏览器打印对话框把渲染好的 HTML 输出为 PDF，用户在对话框里选择“另存为 PDF”。
 * 打印期间页面标题临时改为 title，浏览器以它作为默认文件名。
 *
 * @param html 已清洗的 HTML，例如 renderMarkdown 的结果。
 * @param title 文档标题，不含扩展名。
 */
export async function printAsPdf(html: string, title: string): Promise<void> {
  const iframe = document.createElement('iframe')
  // 不能用 display:none：隐藏的 iframe 在部分浏览器里打印出来是空白页
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  iframe.srcdoc = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)}</title>
<style>${markdownCss}</style>
<style>${highlightCss}</style>
<style>${PRINT_CSS}</style>
</head>
<body><article class="markdown-body">${html}</article></body>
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
  // 少数浏览器不触发 afterprint，定时兜底，避免 iframe 和临时标题残留。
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
