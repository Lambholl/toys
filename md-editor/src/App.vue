<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, watchEffect } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { CopyDocument, Delete, Document, DocumentChecked, Download, FolderOpened, Printer } from '@element-plus/icons-vue'
import { renderMarkdown } from './markdown'
import { SAMPLE_MARKDOWN } from './sample'
import { supportsWriteBack, useLocalFile } from './use-local-file'

type ViewMode = 'edit' | 'split' | 'preview'
type ScrollSource = 'editor' | 'preview'

interface Tool {
  label: string
  tip: string
  style?: string
  run: () => void
}

const STORAGE_KEY = 'md-editor:content'
const SAVE_DELAY_MS = 400
const SCROLL_UNLOCK_MS = 80
const APP_TITLE = 'Markdown 编辑器'

const content = ref(localStorage.getItem(STORAGE_KEY) ?? SAMPLE_MARKDOWN)
const viewMode = ref<ViewMode>('split')
const isSyncScroll = ref(true)
const savedAt = ref<Date | null>(null)
const isDragging = ref(false)

const editorRef = useTemplateRef<HTMLTextAreaElement>('editor')
const previewRef = useTemplateRef<HTMLDivElement>('preview')
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInput')

const html = computed(() => renderMarkdown(content.value))

const localFile = useLocalFile({
  content,
  getDefaultName: () => getTitle(),
  onFallbackOpen: () => fileInputRef.value?.click(),
})
const { fileName, isDirty } = localFile

watchEffect(() => {
  document.title = fileName.value ? `${isDirty.value ? '● ' : ''}${fileName.value} - ${APP_TITLE}` : APP_TITLE
})

const saveTip = supportsWriteBack
  ? '写回当前文件；未关联文件时选择保存位置 (Ctrl+S)'
  : '当前浏览器不支持写回本地文件，将下载为 .md (Ctrl+S)'

// 编辑区左上角的文件名旁显示保存状态
const fileStatusText = computed(() => {
  if (!fileName.value) return null
  if (isDirty.value) return '未保存'
  if (localFile.hasHandle.value) return '已保存'
  return supportsWriteBack ? '未关联文件，保存时需选择位置' : '保存会下载新文件'
})

const stats = computed(() => {
  const text = content.value
  const cjkCount = (text.match(/[一-龥]/g) ?? []).length
  const wordCount = (text.replace(/[一-龥]/g, ' ').match(/[A-Za-z0-9_]+/g) ?? []).length
  return {
    chars: text.length,
    words: cjkCount + wordCount,
    lines: text ? text.split('\n').length : 0,
  }
})

// ---------- 自动保存 ----------
let saveTimer: ReturnType<typeof setTimeout> | undefined
watch(content, (val) => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, val)
    savedAt.value = new Date()
  }, SAVE_DELAY_MS)
})

const savedText = computed(() =>
  savedAt.value ? `已自动保存 ${savedAt.value.toLocaleTimeString()}` : '内容保存在本地浏览器',
)

// ---------- 文本插入 ----------
function replaceSelection(text: string, selectStart?: number, selectEnd?: number): void {
  const el = editorRef.value
  if (!el) return
  el.focus()
  const start = el.selectionStart
  // execCommand('insertText') 会进入浏览器原生撤销栈，Ctrl+Z 可以撤销工具栏的插入；
  // 直接改 v-model 会清空撤销历史。不支持该命令的浏览器退回 setRangeText。
  const isInserted = document.execCommand('insertText', false, text)
  if (!isInserted) {
    el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  if (selectStart !== undefined) {
    el.setSelectionRange(start + selectStart, start + (selectEnd ?? selectStart))
  }
}

function wrapSelection(before: string, after: string, placeholder: string): void {
  const el = editorRef.value
  if (!el) return
  const selected = el.value.slice(el.selectionStart, el.selectionEnd) || placeholder
  replaceSelection(before + selected + after, before.length, before.length + selected.length)
}

function prefixLines(prefix: string, isOrdered = false): void {
  const el = editorRef.value
  if (!el) return
  const value = el.value
  const lineStart = value.lastIndexOf('\n', el.selectionStart - 1) + 1
  let lineEnd = value.indexOf('\n', el.selectionEnd)
  if (lineEnd === -1) lineEnd = value.length
  el.setSelectionRange(lineStart, lineEnd)
  const lines = value.slice(lineStart, lineEnd).split('\n')
  const result = lines.map((line, i) => (isOrdered ? `${i + 1}. ` : prefix) + line).join('\n')
  replaceSelection(result, result.length)
}

function insertBlock(text: string, cursorOffset = text.length): void {
  const el = editorRef.value
  if (!el) return
  const before = el.value.slice(0, el.selectionStart)
  // 块级元素前需要空行，否则 Markdown 会把它并进上一段
  const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  replaceSelection(lead + text, lead.length + cursorOffset)
}

const insertBold = (): void => wrapSelection('**', '**', '粗体')
const insertItalic = (): void => wrapSelection('*', '*', '斜体')
const insertLink = (): void => wrapSelection('[', '](https://)', '链接文字')

const tools: (Tool | null)[] = [
  { label: 'H1', tip: '一级标题', run: () => prefixLines('# ') },
  { label: 'H2', tip: '二级标题', run: () => prefixLines('## ') },
  { label: 'H3', tip: '三级标题', run: () => prefixLines('### ') },
  null,
  { label: 'B', tip: '粗体 (Ctrl+B)', style: 'font-weight:700', run: insertBold },
  { label: 'I', tip: '斜体 (Ctrl+I)', style: 'font-style:italic', run: insertItalic },
  { label: 'S', tip: '删除线', style: 'text-decoration:line-through', run: () => wrapSelection('~~', '~~', '删除线') },
  { label: '`', tip: '行内代码', run: () => wrapSelection('`', '`', 'code') },
  null,
  { label: '“”', tip: '引用', run: () => prefixLines('> ') },
  { label: '•', tip: '无序列表', run: () => prefixLines('- ') },
  { label: '1.', tip: '有序列表', run: () => prefixLines('', true) },
  { label: '☑', tip: '任务列表', run: () => prefixLines('- [ ] ') },
  null,
  { label: '🔗', tip: '链接 (Ctrl+K)', run: insertLink },
  { label: '🖼', tip: '图片', run: () => wrapSelection('![', '](https://)', '图片描述') },
  // 光标停在 ```js\n 之后，即代码块内部
  { label: '{ }', tip: '代码块', run: () => insertBlock('```js\n\n```\n', 6) },
  {
    label: '▦',
    tip: '表格',
    run: () => insertBlock('| 列 1 | 列 2 | 列 3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n'),
  },
  { label: '—', tip: '分割线', run: () => insertBlock('---\n') },
]

// ---------- 键盘 ----------
// 只在编辑区生效的格式快捷键
const editorShortcuts: Record<string, () => void> = {
  b: insertBold,
  i: insertItalic,
  k: insertLink,
}

function onEditorKeydown(e: KeyboardEvent): void {
  if (e.key === 'Tab') {
    e.preventDefault()
    replaceSelection('  ')
    return
  }
  if (!(e.ctrlKey || e.metaKey)) return
  const action = editorShortcuts[e.key.toLowerCase()]
  if (action) {
    e.preventDefault()
    action()
  }
}

// 文件快捷键挂在 window 上，焦点不在编辑区（例如纯预览模式）时也能保存
function onWindowKeydown(e: KeyboardEvent): void {
  if (!(e.ctrlKey || e.metaKey)) return
  const key = e.key.toLowerCase()
  if (key === 's') {
    e.preventDefault()
    void (e.shiftKey ? localFile.saveAs() : localFile.save())
  } else if (key === 'o') {
    e.preventDefault()
    void localFile.pickAndOpen()
  } else if (key === 'p') {
    // 浏览器默认的打印会把编辑器界面一起打出来，这里换成只打印渲染结果
    e.preventDefault()
    void exportPdf()
  }
}

// ---------- 同步滚动 ----------
// 按滚动比例对齐两侧。设置对侧 scrollTop 会触发对侧的 scroll 事件，
// scrollLeader 记录本轮由哪一侧发起，短时间内忽略另一侧的回传，避免来回抖动。
let scrollLeader: ScrollSource | null = null
let unlockTimer: ReturnType<typeof setTimeout> | undefined
function syncFrom(source: ScrollSource): void {
  if (!isSyncScroll.value || viewMode.value !== 'split') return
  if (scrollLeader && scrollLeader !== source) return
  const editor = editorRef.value
  const preview = previewRef.value
  if (!editor || !preview) return
  scrollLeader = source
  clearTimeout(unlockTimer)
  unlockTimer = setTimeout(() => (scrollLeader = null), SCROLL_UNLOCK_MS)

  const [from, to] = source === 'editor' ? [editor, preview] : [preview, editor]
  const max = from.scrollHeight - from.clientHeight
  const ratio = max > 0 ? from.scrollTop / max : 0
  to.scrollTop = ratio * (to.scrollHeight - to.clientHeight)
}

// ---------- 文件 ----------
function download(filename: string, data: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

function getTitle(): string {
  const heading = content.value.match(/^#\s+(.+)$/m)?.[1]
  return (heading ?? 'untitled').trim().replace(/[\\/:*?"<>|]/g, '_')
}

// 打开过本地文件时沿用原文件名导出，否则用一级标题命名
function getExportBaseName(): string {
  return fileName.value?.replace(/\.[^.]+$/, '') ?? getTitle()
}

function downloadHtml(): void {
  const page = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${getTitle()}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/github-markdown-css@5/github-markdown.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/highlight.js@11/styles/github.min.css">
<style>.markdown-body{box-sizing:border-box;max-width:860px;margin:0 auto;padding:45px}</style>
</head>
<body>
<article class="markdown-body">
${html.value}
</article>
</body>
</html>`
  download(`${getExportBaseName()}.html`, page, 'text/html;charset=utf-8')
  ElMessage.success('已导出 HTML')
}

async function exportPdf(): Promise<void> {
  try {
    // 打印模块内联了一整套浅色样式，按需加载，不占首屏体积
    const { printAsPdf } = await import('./export-pdf')
    await printAsPdf(html.value, getExportBaseName())
  } catch (err) {
    ElMessage.error(`导出 PDF 失败：${err instanceof Error ? err.message : String(err)}`)
  }
}

async function copyHtml(): Promise<void> {
  try {
    await navigator.clipboard.writeText(html.value)
    ElMessage.success('HTML 已复制到剪贴板')
  } catch (err) {
    ElMessage.error(`复制失败：${err instanceof Error ? err.message : String(err)}`)
  }
}

// 打开新文件后从头显示，而不是停在上一个文件的滚动位置
watch(fileName, () => {
  void nextTick(() => {
    if (editorRef.value) editorRef.value.scrollTop = 0
    if (previewRef.value) previewRef.value.scrollTop = 0
  })
})

async function onFilePicked(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  // 清空后再次选择同一个文件也能触发 change
  input.value = ''
  if (file) await localFile.openFile(file)
}

function onDrop(e: DragEvent): void {
  isDragging.value = false
  void localFile.openDropped(e)
}

async function clearAll(): Promise<void> {
  if (isDirty.value) {
    if (!(await localFile.confirmDiscard())) return
  } else {
    try {
      await ElMessageBox.confirm('清空后无法恢复，确定继续吗？', '清空内容', {
        type: 'warning',
        confirmButtonText: '清空',
        cancelButtonText: '取消',
      })
    } catch {
      // ElMessageBox 在用户点取消或关闭弹窗时 reject，这是正常操作，不需要提示
      return
    }
  }
  content.value = ''
  localFile.detach()
  editorRef.value?.focus()
}

async function loadSample(): Promise<void> {
  if (!(await localFile.confirmDiscard())) return
  content.value = SAMPLE_MARKDOWN
  localFile.detach()
}

function onBeforeUnload(e: BeforeUnloadEvent): void {
  // 防抖定时器可能还没触发，这里立即写入 localStorage，避免丢失最后一次输入
  localStorage.setItem(STORAGE_KEY, content.value)
  // localStorage 里的草稿不会写回磁盘文件，所以有未写回的修改时让浏览器弹出离开确认
  if (isDirty.value) e.preventDefault()
}
onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onWindowKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onWindowKeydown)
  clearTimeout(saveTimer)
  clearTimeout(unlockTimer)
})
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <div class="app">
      <header class="topbar">
        <div class="brand">
          <ElIcon :size="20"><Document /></ElIcon>
          <span>Markdown 编辑器</span>
        </div>

        <div class="actions">
          <ElRadioGroup v-model="viewMode" size="small">
            <ElRadioButton value="edit">编辑</ElRadioButton>
            <ElRadioButton value="split">分屏</ElRadioButton>
            <ElRadioButton value="preview">预览</ElRadioButton>
          </ElRadioGroup>

          <ElTooltip content="分屏时两侧同步滚动" placement="bottom">
            <ElSwitch v-model="isSyncScroll" size="small" inline-prompt active-text="同步" inactive-text="独立" />
          </ElTooltip>

          <ElTooltip content="打开本地 .md 文件 (Ctrl+O)" placement="bottom">
            <ElButton size="small" :icon="FolderOpened" @click="localFile.pickAndOpen">打开</ElButton>
          </ElTooltip>

          <ElTooltip :content="saveTip" placement="bottom">
            <ElButton size="small" type="primary" :icon="DocumentChecked" @click="localFile.save">保存</ElButton>
          </ElTooltip>

          <ElDropdown trigger="click">
            <ElButton size="small">
              更多<ElIcon class="el-icon--right"><Download /></ElIcon>
            </ElButton>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem :icon="DocumentChecked" @click="localFile.saveAs">另存为… (Ctrl+Shift+S)</ElDropdownItem>
                <ElDropdownItem :icon="Printer" @click="exportPdf">导出 PDF (Ctrl+P)</ElDropdownItem>
                <ElDropdownItem :icon="Download" @click="downloadHtml">导出 HTML</ElDropdownItem>
                <ElDropdownItem :icon="CopyDocument" @click="copyHtml">复制 HTML</ElDropdownItem>
                <ElDropdownItem :icon="Document" divided @click="loadSample">载入示例</ElDropdownItem>
                <ElDropdownItem :icon="Delete" @click="clearAll">清空</ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
          <input ref="fileInput" type="file" accept=".md,.markdown,.txt" hidden @change="onFilePicked" />
        </div>
      </header>

      <!-- 格式工具栏单独占一行：和顶栏挤在一行时，窄窗口下会被压成一列 -->
      <nav v-show="viewMode !== 'preview'" class="tools">
        <template v-for="(tool, i) in tools" :key="i">
          <ElDivider v-if="!tool" direction="vertical" />
          <ElTooltip v-else :content="tool.tip" placement="bottom" :show-after="300">
            <!-- mousedown.prevent 让点击按钮时编辑区不失焦，选区得以保留 -->
            <ElButton text size="small" class="tool-btn" @mousedown.prevent @click="tool.run">
              <span :style="tool.style">{{ tool.label }}</span>
            </ElButton>
          </ElTooltip>
        </template>
      </nav>

      <main class="workspace" :class="viewMode">
        <section
          v-show="viewMode !== 'preview'"
          class="pane editor-pane"
          :class="{ dragging: isDragging }"
          @dragover.prevent="isDragging = true"
          @dragleave="isDragging = false"
          @drop.prevent="onDrop"
        >
          <div class="pane-title">
            <span>{{ fileName ?? 'MARKDOWN' }}</span>
            <span v-if="fileStatusText" class="file-status" :class="{ dirty: isDirty }">{{ fileStatusText }}</span>
          </div>
          <textarea
            ref="editor"
            v-model="content"
            class="editor"
            spellcheck="false"
            placeholder="在这里输入 Markdown，或点击「打开」/ 拖入 .md 文件"
            @keydown="onEditorKeydown"
            @scroll="syncFrom('editor')"
          />
          <div v-if="isDragging" class="drop-hint">松开以打开文件</div>
        </section>

        <section v-show="viewMode !== 'edit'" class="pane preview-pane">
          <div class="pane-title">预览</div>
          <div ref="preview" class="preview" @scroll="syncFrom('preview')">
            <!-- eslint-disable-next-line vue/no-v-html -- html 来自 renderMarkdown，已经过 DOMPurify 清洗 -->
            <article class="markdown-body" v-html="html" />
          </div>
        </section>
      </main>

      <footer class="statusbar">
        <span>{{ stats.words }} 字</span>
        <span>{{ stats.chars }} 字符</span>
        <span>{{ stats.lines }} 行</span>
        <span class="spacer" />
        <span>{{ savedText }}</span>
      </footer>
    </div>
  </ElConfigProvider>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 8px 16px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  flex-wrap: wrap;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 15px;
  white-space: nowrap;
}

/* 放不下时横向滚动，不换行 */
.tools {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  overflow-x: auto;
  padding: 4px 12px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  scrollbar-width: thin;
}

.tool-btn {
  flex-shrink: 0;
  min-width: 30px;
  padding: 5px 6px;
  margin: 0 !important;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 13px;
}

.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.actions .el-button + .el-button {
  margin-left: 0;
}

.workspace {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 0;
}

.workspace.edit,
.workspace.preview {
  grid-template-columns: 1fr;
}

.pane {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.editor-pane {
  border-right: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-lighter);
}

.workspace.edit .editor-pane {
  border-right: none;
}

.preview-pane {
  background: var(--el-bg-color);
}

.pane-title {
  padding: 6px 16px;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--el-text-color-secondary);
  border-bottom: 1px solid var(--el-border-color-lighter);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-status {
  margin-left: 10px;
  letter-spacing: 0;
  color: var(--el-color-success);
}

.file-status.dirty {
  color: var(--el-color-warning);
}

.file-status.dirty::before {
  content: '● ';
}

.editor {
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  padding: 20px 24px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--el-text-color-primary);
  font-family: ui-monospace, 'Cascadia Code', Consolas, 'Courier New', monospace;
  font-size: 14px;
  line-height: 1.7;
  tab-size: 2;
}

.editor-pane.dragging {
  outline: 2px dashed var(--el-color-primary);
  outline-offset: -8px;
}

.drop-hint {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 18px;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-bg-color) 80%, transparent);
  pointer-events: none;
}

.preview {
  flex: 1;
  overflow: auto;
  padding: 20px 32px 48px;
}

.preview .markdown-body {
  max-width: 860px;
  margin: 0 auto;
}

.statusbar {
  display: flex;
  gap: 16px;
  padding: 4px 16px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background: var(--el-bg-color);
  border-top: 1px solid var(--el-border-color-light);
}

.spacer {
  flex: 1;
}

@media (max-width: 768px) {
  .workspace.split {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr 1fr;
  }
  .editor-pane {
    border-right: none;
    border-bottom: 1px solid var(--el-border-color-light);
  }
}
</style>
