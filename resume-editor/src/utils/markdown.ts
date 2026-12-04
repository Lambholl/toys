import MarkdownIt from 'markdown-it'
import taskLists from 'markdown-it-task-lists'
// lib/common 只含约 40 种常用语言；完整包会让产物膨胀到 2 MB 左右
import hljs from 'highlight.js/lib/common'
import DOMPurify from 'dompurify'

const md = new MarkdownIt({ html: true, linkify: true, typographer: true, breaks: true }).use(taskLists, {
  enabled: true,
  label: true,
})

// highlight 要用到 md.utils，放在构造之后设置，避免 md 在自己的初始化表达式里被引用
md.set({
  highlight(code, lang) {
    if (lang && hljs.getLanguage(lang)) {
      const highlighted = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
      return `<pre class="hljs"><code>${highlighted}</code></pre>`
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(code)}</code></pre>`
  },
})

const defaultLinkOpen = md.renderer.rules.link_open
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  // 预览里点链接时在新标签页打开，避免离开编辑器
  tokens[idx]?.attrSet('target', '_blank')
  tokens[idx]?.attrSet('rel', 'noopener noreferrer')
  return defaultLinkOpen
    ? defaultLinkOpen(tokens, idx, options, env, self)
    : self.renderToken(tokens, idx, options)
}

/**
 * 把 Markdown 源码渲染成可直接插入简历页面的 HTML。
 * 支持换行转 `<br>`、内联 HTML、GFM 表格、任务列表和代码高亮；结果经 DOMPurify 清洗。
 *
 * @returns 清洗后的 HTML。
 */
export function renderMarkdown(source: string): string {
  return DOMPurify.sanitize(md.render(source), { ADD_ATTR: ['target'] })
}
