import { computed, ref, shallowRef } from 'vue'
import type { ComputedRef, Ref } from 'vue'

const ACCEPTED_FILE_PATTERN = /\.(resume\.json|json)$/i
const PICKER_TYPES: FilePickerAcceptType[] = [
  {
    description: '简历工程文件 (.resume.json / .json)',
    accept: { 'application/json': ['.resume.json', '.json'] },
  },
]

/** 浏览器是否支持文件系统访问接口，即能否把修改直接写回本地文件。 */
export const supportsWriteBack: boolean =
  typeof window.showOpenFilePicker === 'function' && typeof window.showSaveFilePicker === 'function'

/** `useLocalFile` 返回的本地工程文件状态和操作。 */
export interface LocalFile {
  /** 当前关联的文件名；新建或未关联文件时为 null。 */
  fileName: Readonly<Ref<string | null>>
  /** 是否关联了可写回的文件句柄。 */
  hasHandle: ComputedRef<boolean>
  /** 关联了文件，且当前内容和最后一次打开或保存时不同。 */
  isDirty: ComputedRef<boolean>
  /** 弹出系统文件选择器打开工程文件；不支持时触发 `onFallbackOpen`。 */
  pickAndOpen: () => Promise<void>
  /** 读取文件并反序列化，成功时绑定文件句柄以便后续直接写回。 */
  openFile: (file: File, handle?: FileSystemFileHandle | null) => Promise<void>
  /** 在 drop 事件里同步调用以打开拖入的工程文件。 */
  openDropped: (e: DragEvent) => Promise<void>
  /** 写回当前文件；没有关联文件时等同于 `saveAs`。 */
  save: () => Promise<void>
  /** 选择保存位置并写入新工程文件；不支持文件系统访问接口时触发浏览器下载。 */
  saveAs: () => Promise<void>
  /** 解除文件关联，之后的内容视为新工程。 */
  detach: () => void
  /** 有未保存修改时弹窗确认是否丢弃；没有修改或用户确认丢弃时返回 true。 */
  confirmDiscard: () => Promise<boolean>
}

interface UseLocalFileOptions {
  /** 序列化当前工程内容用于写盘和脏状态对比。 */
  serialize: () => string
  /** 校验并应用打开的工程文本；校验失败应抛出 Error。 */
  applyText: (text: string) => void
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

function downloadJson(filename: string, data: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * 管理简历工程与本地 `.resume.json` / `.json` 文件的打开、写回、另存为与未保存检测。
 */
export function useLocalFile({ serialize, applyText, getDefaultName, onFallbackOpen }: UseLocalFileOptions): LocalFile {
  const handle = shallowRef<FileSystemFileHandle | null>(null)
  const fileName = ref<string | null>(null)
  const savedSnapshot = ref<string | null>(null)

  const hasHandle = computed(() => handle.value !== null)
  const isDirty = computed(() => fileName.value !== null && serialize() !== savedSnapshot.value)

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
      // ElMessageBox 在用户取消或关闭弹窗时 reject
      return false
    }
  }

  async function openFile(file: File, fileHandle: FileSystemFileHandle | null = null): Promise<void> {
    if (!ACCEPTED_FILE_PATTERN.test(file.name)) {
      ElMessage.warning('请选择 .resume.json 或 .json 格式的简历工程文件')
      return
    }
    if (!(await confirmDiscard())) return
    try {
      const text = await file.text()
      applyText(text)
      savedSnapshot.value = serialize()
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
    // getAsFileSystemHandle 必须在事件处理期间同步发起
    const handlePromise = item?.getAsFileSystemHandle?.()
    return (async () => {
      if (!file) return
      const dropped = handlePromise ? await handlePromise.catch(() => null) : null
      await openFile(file, dropped?.kind === 'file' ? (dropped as FileSystemFileHandle) : null)
    })()
  }

  async function writeTo(target: FileSystemFileHandle): Promise<void> {
    const writable = await target.createWritable()
    const data = serialize()
    await writable.write(data)
    await writable.close()
    savedSnapshot.value = data
  }

  async function saveAs(): Promise<void> {
    const suggestedName = fileName.value ?? `${getDefaultName()}.resume.json`
    if (!window.showSaveFilePicker) {
      downloadJson(suggestedName, serialize())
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
    savedSnapshot.value = null
  }

  return { fileName, hasHandle, isDirty, pickAndOpen, openFile, openDropped, save, saveAs, detach, confirmDiscard }
}
