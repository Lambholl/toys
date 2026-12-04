import { computed, ref, shallowRef } from 'vue'
import type { ComputedRef, Ref } from 'vue'

const ACCEPTED_FILE_PATTERN = /\.(md|markdown|txt)$/i
const PICKER_TYPES: FilePickerAcceptType[] = [
  {
    description: 'Markdown',
    accept: { 'text/markdown': ['.md', '.markdown'], 'text/plain': ['.txt'] },
  },
]

/** 浏览器是否支持文件系统访问接口，即能否把修改直接写回本地文件。 */
export const supportsWriteBack: boolean =
  typeof window.showOpenFilePicker === 'function' && typeof window.showSaveFilePicker === 'function'

/** useLocalFile 返回的本地文件状态和操作。 */
export interface LocalFile {
  /** 当前关联的文件名；新建或未关联文件时为 null。 */
  fileName: Readonly<Ref<string | null>>
  /** 是否关联了可写回的文件句柄。 */
  hasHandle: ComputedRef<boolean>
  /** 关联了文件，且编辑内容和最后一次打开或保存时不同。 */
  isDirty: ComputedRef<boolean>
  /**
   * 弹出系统文件选择器打开文件。
   * 不支持文件系统访问接口时调用 onFallbackOpen，由调用方用 `<input type="file">` 选择后交给 openFile。
   */
  pickAndOpen: () => Promise<void>
  /** 读取一个文件到编辑区；带 handle 时之后可以写回该文件。扩展名不在 .md、.markdown、.txt 之内时只提示，不读取。 */
  openFile: (file: File, handle?: FileSystemFileHandle | null) => Promise<void>
  /**
   * 打开拖入的第一个文件。必须在 drop 事件处理函数里同步调用：
   * 事件结束后 DataTransfer 会被清空，拿不到文件句柄。
   */
  openDropped: (e: DragEvent) => Promise<void>
  /** 写回当前文件；没有关联文件时等同于 saveAs。 */
  save: () => Promise<void>
  /** 选择保存位置后写入并关联到新文件；不支持文件系统访问接口时下载为 .md。 */
  saveAs: () => Promise<void>
  /** 解除文件关联，之后的内容视为新文档。 */
  detach: () => void
  /** 有未保存修改时弹窗确认是否丢弃；没有修改或用户确认丢弃时返回 true。 */
  confirmDiscard: () => Promise<boolean>
}

interface UseLocalFileOptions {
  content: Ref<string>
  /** 生成默认文件名（不含扩展名）。 */
  getDefaultName: () => string
  onFallbackOpen: () => void
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

function describeError(err: unknown): string {
  if (err instanceof DOMException && err.name === 'NotAllowedError') return '没有该文件的写入权限'
  return err instanceof Error ? err.message : String(err)
}

function downloadText(filename: string, data: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: 'text/markdown;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * 管理编辑内容和本地文件的关联：打开、写回、另存为，以及未保存修改的检测。
 * 打开和保存的结果通过 ElMessage 提示；用户在选择器里取消时不提示。
 */
export function useLocalFile({ content, getDefaultName, onFallbackOpen }: UseLocalFileOptions): LocalFile {
  // 文件句柄是浏览器内部对象，不需要深层响应式
  const handle = shallowRef<FileSystemFileHandle | null>(null)
  const fileName = ref<string | null>(null)
  const savedContent = ref<string | null>(null)

  const hasHandle = computed(() => handle.value !== null)
  const isDirty = computed(() => fileName.value !== null && content.value !== savedContent.value)

  async function confirmDiscard(): Promise<boolean> {
    if (!isDirty.value) return true
    try {
      await ElMessageBox.confirm(`${fileName.value} 有未保存的修改，继续会丢弃这些修改。`, '未保存的修改', {
        type: 'warning',
        confirmButtonText: '丢弃并继续',
        cancelButtonText: '取消',
      })
      return true
    } catch {
      // ElMessageBox 在用户点取消或关闭弹窗时 reject
      return false
    }
  }

  async function openFile(file: File, fileHandle: FileSystemFileHandle | null = null): Promise<void> {
    if (!ACCEPTED_FILE_PATTERN.test(file.name)) {
      ElMessage.warning('只支持 .md / .markdown / .txt 文件')
      return
    }
    if (!(await confirmDiscard())) return
    try {
      const text = await file.text()
      content.value = text
      savedContent.value = text
      fileName.value = file.name
      handle.value = fileHandle
      ElMessage.success(`已打开 ${file.name}`)
    } catch (err) {
      ElMessage.error(`读取 ${file.name} 失败：${describeError(err)}`)
    }
  }

  async function pickAndOpen(): Promise<void> {
    if (!window.showOpenFilePicker) {
      onFallbackOpen()
      return
    }
    try {
      const [picked] = await window.showOpenFilePicker({ types: PICKER_TYPES })
      if (picked) await openFile(await picked.getFile(), picked)
    } catch (err) {
      if (!isAbortError(err)) ElMessage.error(`打开失败：${describeError(err)}`)
    }
  }

  function openDropped(e: DragEvent): Promise<void> {
    const item = e.dataTransfer?.items[0]
    const file = e.dataTransfer?.files[0]
    // getAsFileSystemHandle 必须在事件处理期间同步发起，所以放在第一个 await 之前
    const handlePromise = item?.getAsFileSystemHandle?.()
    return (async () => {
      if (!file) return
      const dropped = handlePromise ? await handlePromise.catch(() => null) : null
      await openFile(file, dropped?.kind === 'file' ? (dropped as FileSystemFileHandle) : null)
    })()
  }

  async function writeTo(target: FileSystemFileHandle): Promise<void> {
    // 第一次写入时 Chromium 会弹出授权提示；用户拒绝时 createWritable 抛 NotAllowedError
    const writable = await target.createWritable()
    const text = content.value
    await writable.write(text)
    await writable.close()
    savedContent.value = text
  }

  async function saveAs(): Promise<void> {
    const suggestedName = fileName.value ?? `${getDefaultName()}.md`
    if (!window.showSaveFilePicker) {
      downloadText(suggestedName, content.value)
      ElMessage.success(`已下载 ${suggestedName}`)
      return
    }
    try {
      const target = await window.showSaveFilePicker({ suggestedName, types: PICKER_TYPES })
      await writeTo(target)
      handle.value = target
      fileName.value = target.name
      ElMessage.success(`已保存到 ${target.name}`)
    } catch (err) {
      if (!isAbortError(err)) ElMessage.error(`保存失败：${describeError(err)}`)
    }
  }

  async function save(): Promise<void> {
    const target = handle.value
    if (!target) {
      await saveAs()
      return
    }
    try {
      await writeTo(target)
      ElMessage.success(`已保存 ${target.name}`)
    } catch (err) {
      if (!isAbortError(err)) ElMessage.error(`保存失败：${describeError(err)}`)
    }
  }

  function detach(): void {
    handle.value = null
    fileName.value = null
    savedContent.value = null
  }

  return { fileName, hasHandle, isDirty, pickAndOpen, openFile, openDropped, save, saveAs, detach, confirmDiscard }
}
