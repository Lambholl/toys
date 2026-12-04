<script setup lang="ts">
import { useTemplateRef, type Component } from 'vue'
import { Bold, Code, Italic, Link, List, ListOrdered } from '@lucide/vue'

interface Props {
  /** 文本域占位提示。 */
  placeholder?: string
  /** 默认可见行数，默认 5。 */
  rows?: number
}

interface ToolItem {
  key: string
  icon: Component
  tip: string
  run: () => void
}

const model = defineModel<string>({ required: true })

const { placeholder = '支持 Markdown 格式：**粗体**、*斜体*、- 列表、[链接](https://)', rows = 5 } =
  defineProps<Props>()

const textareaRef = useTemplateRef<HTMLTextAreaElement>('textarea')

function replaceSelection(text: string, selectStart?: number, selectEnd?: number): void {
  const el = textareaRef.value
  if (!el) return
  el.focus()
  const start = el.selectionStart
  // execCommand('insertText') 会进入浏览器原生撤销栈，Ctrl+Z 可直接撤销工具栏插入
  const isInserted = document.execCommand('insertText', false, text)
  if (!isInserted) {
    el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  if (selectStart !== undefined) {
    el.setSelectionRange(start + selectStart, start + (selectEnd ?? selectStart))
  }
}

function wrapSelection(before: string, after: string, fallbackText: string): void {
  const el = textareaRef.value
  if (!el) return
  const selected = el.value.slice(el.selectionStart, el.selectionEnd) || fallbackText
  replaceSelection(before + selected + after, before.length, before.length + selected.length)
}

function prefixLines(prefix: string, isOrdered = false): void {
  const el = textareaRef.value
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

const insertBold = (): void => wrapSelection('**', '**', '重点内容')
const insertItalic = (): void => wrapSelection('*', '*', '斜体文字')
const insertLink = (): void => wrapSelection('[', '](https://)', '链接文字')

const tools: ToolItem[] = [
  { key: 'bold', icon: Bold, tip: '粗体 (Ctrl+B)', run: insertBold },
  { key: 'italic', icon: Italic, tip: '斜体 (Ctrl+I)', run: insertItalic },
  { key: 'code', icon: Code, tip: '行内代码', run: () => wrapSelection('`', '`', 'code') },
  { key: 'ul', icon: List, tip: '无序列表', run: () => prefixLines('- ') },
  { key: 'ol', icon: ListOrdered, tip: '有序列表', run: () => prefixLines('', true) },
  { key: 'link', icon: Link, tip: '链接 (Ctrl+K)', run: insertLink },
]

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Tab') {
    e.preventDefault()
    replaceSelection('  ')
    return
  }
  if (!(e.ctrlKey || e.metaKey)) return
  const key = e.key.toLowerCase()
  if (key === 'b') {
    e.preventDefault()
    insertBold()
  } else if (key === 'i') {
    e.preventDefault()
    insertItalic()
  } else if (key === 'k') {
    e.preventDefault()
    insertLink()
  }
}
</script>

<template>
  <div class="md-box">
    <div class="md-toolbar">
      <ElTooltip v-for="tool in tools" :key="tool.key" :content="tool.tip" placement="top" :show-after="300">
        <!-- mousedown.prevent 防止点击工具按钮导致文本域失焦而丢失选区 -->
        <button type="button" class="md-tool-btn" @mousedown.prevent @click="tool.run">
          <component :is="tool.icon" :size="14" />
        </button>
      </ElTooltip>
      <span class="md-hint">支持 Markdown</span>
    </div>
    <textarea
      ref="textarea"
      v-model="model"
      class="md-textarea"
      :rows
      :placeholder
      spellcheck="false"
      @keydown="onKeydown"
    />
  </div>
</template>

<style scoped>
.md-box {
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  background: var(--el-bg-color);
  overflow: hidden;
  transition: border-color 0.2s;
}

.md-box:focus-within {
  border-color: var(--el-color-primary);
}

.md-toolbar {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 8px;
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.md-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 24px;
  padding: 0 6px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--el-text-color-regular);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12px;
  cursor: pointer;
}

.md-tool-btn:hover {
  background: var(--el-fill-color);
  color: var(--el-color-primary);
}

.md-hint {
  margin-left: auto;
  font-size: 11px;
  color: var(--el-text-color-placeholder);
}

.md-textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border: none;
  outline: none;
  resize: vertical;
  background: transparent;
  color: var(--el-text-color-primary);
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
  tab-size: 2;
}
</style>
