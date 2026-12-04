<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch, watchEffect } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileCheck,
  FilePlus,
  FileText,
  FolderOpen,
  Plus,
  Printer,
  Settings,
  User,
} from '@lucide/vue'
import HeaderEditor from './components/HeaderEditor.vue'
import ResumePreview from './components/ResumePreview.vue'
import SectionCard from './components/SectionCard.vue'
import ThemePanel from './components/ThemePanel.vue'
import { createSampleResume } from './data/sample-resume'
import {
  applyStylePreset,
  createDefaultMeta,
  createId,
  DEFAULT_META,
  parseResumeProject,
  serializeResumeProject,
  type ResumeProject,
  type ResumeSection,
  type ResumeSectionType,
  type ResumeStylePreset,
} from './types/resume'
import { buildStandaloneHtml } from './utils/export-html'
import { printResumeAsPdf } from './utils/export-pdf'
import { renderResumeAsMarkdown } from './utils/resume-renderer'
import { supportsWriteBack, useLocalFile } from './utils/use-local-file'

type ViewMode = 'edit' | 'split' | 'preview'

const STORAGE_KEY = 'resume-editor:project'
const SAVE_DELAY_MS = 400
const APP_TITLE = '简历编辑器'

function loadInitialProject(): ResumeProject {
  const cached = localStorage.getItem(STORAGE_KEY)
  if (cached) {
    try {
      const parsed = parseResumeProject(cached)
      // 若缓存仍使用初版默认间距，自动升级到 DEFAULT_META 对齐后的参数
      if (
        parsed.meta.fontSize === 14.5 &&
        parsed.meta.sectionGap === 20 &&
        parsed.meta.itemGap === 14 &&
        parsed.meta.pagePaddingY === 16
      ) {
        parsed.meta = {
          ...parsed.meta,
          fontSize: DEFAULT_META.fontSize,
          sectionGap: DEFAULT_META.sectionGap,
          itemGap: DEFAULT_META.itemGap,
          pagePaddingY: DEFAULT_META.pagePaddingY,
        }
      }
      return parsed
    } catch {
      // 缓存损坏时退回默认示例，避免阻塞启动
    }
  }
  return createSampleResume()
}

const project = ref<ResumeProject>(loadInitialProject())
const viewMode = ref<ViewMode>('split')
const zoom = ref<number | 'auto'>('auto')
const showPageGuide = ref(true)
const savedAt = ref<Date | null>(null)
const isDragging = ref(false)

const isThemeOpen = ref(false)
const isHeaderOpen = ref(true)
const expandedIds = ref<Set<string>>(new Set(project.value.sections.map((s) => s.id)))
const activeSectionId = ref<string | null>(null)

const editorScrollRef = useTemplateRef<HTMLDivElement>('editorScroll')
const previewCompRef = useTemplateRef<InstanceType<typeof ResumePreview>>('previewComp')
const projectInputRef = useTemplateRef<HTMLInputElement>('projectInput')

const localFile = useLocalFile({
  serialize: () => serializeResumeProject(project.value),
  applyText: (text) => {
    const parsed = parseResumeProject(text)
    applyLoadedProject(parsed)
  },
  getDefaultName: () => getBaseName(),
  onFallbackOpen: () => projectInputRef.value?.click(),
})
const { fileName, isDirty } = localFile

function applyLoadedProject(next: ResumeProject): void {
  project.value = next
  expandedIds.value = new Set(next.sections.map((s) => s.id))
  activeSectionId.value = null
  void nextTick(() => {
    if (editorScrollRef.value) editorScrollRef.value.scrollTop = 0
  })
}

function getBaseName(): string {
  const raw = project.value.header.name.trim() || 'resume'
  return `${raw}-简历`.replace(/[\\/:*?"<>|]/g, '_')
}

function getExportBaseName(): string {
  return fileName.value?.replace(/(\.resume)?\.json$/i, '') ?? getBaseName()
}

watchEffect(() => {
  document.title = fileName.value ? `${isDirty.value ? '● ' : ''}${fileName.value} - ${APP_TITLE}` : APP_TITLE
})

const saveTip = supportsWriteBack
  ? '写回当前工程文件；未关联时选择保存位置 (Ctrl+S)'
  : '下载为 .resume.json 工程文件 (Ctrl+S)'

const fileStatusText = computed(() => {
  if (!fileName.value) return null
  if (isDirty.value) return '未保存'
  if (localFile.hasHandle.value) return '已保存'
  return supportsWriteBack ? '未关联文件，保存时需选择位置' : '保存会下载新文件'
})

const estimatedPages = computed(() => previewCompRef.value?.estimatedPages ?? 1)
const displayScalePercent = computed(() => Math.round((previewCompRef.value?.effectiveScale ?? 1) * 100))

const stats = computed(() => {
  const visibleSections = project.value.sections.filter((s) => s.visible)
  const textParts: string[] = [project.value.header.name]
  for (const sec of visibleSections) {
    textParts.push(sec.title)
    if (sec.type === 'grid') {
      sec.items.forEach((it) => textParts.push(it.label, it.value))
    } else if (sec.type === 'markdown') {
      textParts.push(sec.content)
    } else {
      sec.items.filter((e) => e.visible).forEach((e) => textParts.push(e.title, ...e.tags, e.content))
    }
  }
  const merged = textParts.join('')
  return {
    visibleCount: visibleSections.length,
    totalCount: project.value.sections.length,
    chars: merged.replace(/\s+/g, '').length,
  }
})

// ---------- 自动保存草稿 ----------
let saveTimer: ReturnType<typeof setTimeout> | undefined
watch(
  project,
  (val) => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, serializeResumeProject(val))
      savedAt.value = new Date()
    }, SAVE_DELAY_MS)
  },
  { deep: true },
)

const savedText = computed(() =>
  savedAt.value ? `已自动缓存 ${savedAt.value.toLocaleTimeString()}` : '草稿保存在本地浏览器',
)

// ---------- 模块增删改排 ----------
function toggleSectionExpand(id: string): void {
  const next = new Set(expandedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedIds.value = next
}

function expandAllSections(): void {
  expandedIds.value = new Set(project.value.sections.map((s) => s.id))
}

function collapseAllSections(): void {
  expandedIds.value = new Set()
}

function addSection(type: ResumeSectionType, presetTitle?: string): void {
  const id = createId('sec')
  let section: ResumeSection
  if (type === 'grid') {
    section = {
      id,
      type: 'grid',
      title: presetTitle ?? '求职意向',
      icon: 'target',
      visible: true,
      columns: 2,
      items: [
        { id: createId('grid'), label: '意向岗位', value: '' },
        { id: createId('grid'), label: '意向城市', value: '' },
      ],
    }
  } else if (type === 'markdown') {
    section = {
      id,
      type: 'markdown',
      title: presetTitle ?? '自由文本模块',
      icon: presetTitle?.includes('证书') ? 'award' : presetTitle?.includes('技能') ? 'wrench' : 'code',
      visible: true,
      content: '- 支持 **Markdown** 语法，自由分条记录要点。',
    }
  } else {
    const isEdu = presetTitle?.includes('教育')
    section = {
      id,
      type: 'entries',
      title: presetTitle ?? '工作经历',
      icon: isEdu ? 'graduation' : presetTitle?.includes('项目') ? 'folder' : 'briefcase',
      visible: true,
      items: [
        {
          id: createId('entry'),
          visible: true,
          title: isEdu ? '学校名称' : '公司 / 项目名称',
          tags: isEdu ? ['专业', '本科'] : ['职位 / 角色', '全职 / 实习'],
          dateRange: '2025.09 - 2026.06',
          content: '- 描述核心职责、技术方案与量化成果。',
        },
      ],
    }
  }
  project.value.sections.push(section)
  expandedIds.value = new Set([...expandedIds.value, id])
  activeSectionId.value = id
  void nextTick(() => scrollToEditorCard(id))
}

function moveSection(index: number, delta: -1 | 1): void {
  const list = project.value.sections
  const target = index + delta
  if (target < 0 || target >= list.length) return
  const cur = list[index]
  const next = list[target]
  if (!cur || !next) return
  list[index] = next
  list[target] = cur
}

function duplicateSection(index: number): void {
  const source = project.value.sections[index]
  if (!source) return
  const clone = JSON.parse(JSON.stringify(source)) as ResumeSection
  clone.id = createId('sec')
  clone.title = `${clone.title} (副本)`
  if (clone.type === 'grid') {
    clone.items.forEach((item) => {
      item.id = createId('grid')
    })
  } else if (clone.type === 'entries') {
    clone.items.forEach((entry) => {
      entry.id = createId('entry')
    })
  }
  project.value.sections.splice(index + 1, 0, clone)
  expandedIds.value = new Set([...expandedIds.value, clone.id])
}

async function removeSection(index: number): Promise<void> {
  const target = project.value.sections[index]
  if (!target) return
  try {
    await ElMessageBox.confirm(`确定删除「${target.title}」模块吗？删除后也可通过 Ctrl+Z 以外的方式从工程恢复。`, '删除模块', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  project.value.sections.splice(index, 1)
}

function scrollToEditorCard(sectionId: string): void {
  const el = document.querySelector(`[data-editor-section-id="${sectionId}"]`)
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

function handlePreviewSelectHeader(): void {
  if (viewMode.value === 'preview') viewMode.value = 'split'
  isHeaderOpen.value = true
  activeSectionId.value = null
  void nextTick(() => {
    if (editorScrollRef.value) editorScrollRef.value.scrollTo({ top: 0, behavior: 'smooth' })
  })
}

function handlePreviewSelectSection(sectionId: string): void {
  if (viewMode.value === 'preview') viewMode.value = 'split'
  activeSectionId.value = sectionId
  expandedIds.value = new Set([...expandedIds.value, sectionId])
  void nextTick(() => scrollToEditorCard(sectionId))
}

// ---------- 文件导入、导出与新建 ----------
function downloadText(filename: string, data: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: mime }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

async function exportPdf(): Promise<void> {
  try {
    await printResumeAsPdf(project.value, getExportBaseName())
  } catch (err) {
    ElMessage.error(`导出 PDF 失败：${err instanceof Error ? err.message : String(err)}`)
  }
}

function exportHtml(): void {
  const html = buildStandaloneHtml(project.value, getExportBaseName())
  downloadText(`${getExportBaseName()}.html`, html, 'text/html;charset=utf-8')
  ElMessage.success('已导出独立 HTML 简历')
}

function exportMarkdown(): void {
  const md = renderResumeAsMarkdown(project.value)
  downloadText(`${getExportBaseName()}.md`, md, 'text/markdown;charset=utf-8')
  ElMessage.success('已导出 Markdown 文本')
}

async function copyProjectJson(): Promise<void> {
  try {
    await navigator.clipboard.writeText(serializeResumeProject(project.value))
    ElMessage.success('工程 JSON 已复制到剪贴板')
  } catch (err) {
    ElMessage.error(`复制失败：${err instanceof Error ? err.message : String(err)}`)
  }
}

async function onProjectFilePicked(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await localFile.openFile(file)
}

function onDrop(e: DragEvent): void {
  isDragging.value = false
  void localFile.openDropped(e)
}

async function loadSample(): Promise<void> {
  if (!(await localFile.confirmDiscard())) return
  localFile.detach()
  applyLoadedProject(createSampleResume())
  ElMessage.success('已载入示例模板')
}

async function createBlank(): Promise<void> {
  if (!(await localFile.confirmDiscard())) return
  localFile.detach()
  applyLoadedProject({
    version: 1,
    meta: createDefaultMeta(),
    header: {
      name: '姓名',
      subtitle: 'PERSONAL RESUME',
      showAvatar: false,
      avatar: '',
      fields: [
        { id: createId('field'), icon: 'phone', label: '电话', value: '' },
        { id: createId('field'), icon: 'email', label: '邮箱', value: '' },
      ],
    },
    sections: [
      {
        id: createId('sec'),
        type: 'grid',
        title: '求职意向',
        icon: 'target',
        visible: true,
        columns: 2,
        items: [
          { id: createId('grid'), label: '意向岗位', value: '' },
          { id: createId('grid'), label: '意向城市', value: '' },
        ],
      },
      {
        id: createId('sec'),
        type: 'entries',
        title: '工作经历',
        icon: 'briefcase',
        visible: true,
        items: [],
      },
      {
        id: createId('sec'),
        type: 'entries',
        title: '教育经历',
        icon: 'graduation',
        visible: true,
        items: [],
      },
    ],
  })
}

function switchStyleQuick(next: ResumeStylePreset): void {
  applyStylePreset(project.value.meta, next)
}

// ---------- 全局快捷键与离开保护 ----------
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
    e.preventDefault()
    void exportPdf()
  }
}

function onBeforeUnload(e: BeforeUnloadEvent): void {
  localStorage.setItem(STORAGE_KEY, serializeResumeProject(project.value))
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
})
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <div class="app">
      <header class="topbar">
        <div class="brand">
          <FileText :size="18" />
          <span>简历编辑器</span>
          <span v-if="fileName" class="file-badge">
            {{ fileName }}
            <span v-if="fileStatusText" class="file-status" :class="{ dirty: isDirty }">{{ fileStatusText }}</span>
          </span>
        </div>

        <div class="actions">
          <ElRadioGroup v-model="viewMode" size="small">
            <ElRadioButton value="edit">编辑</ElRadioButton>
            <ElRadioButton value="split">分屏</ElRadioButton>
            <ElRadioButton value="preview">预览</ElRadioButton>
          </ElRadioGroup>

          <ElTooltip content="打开 .resume.json 工程 (Ctrl+O)" placement="bottom">
            <ElButton size="small" :icon="FolderOpen" @click="localFile.pickAndOpen">打开工程</ElButton>
          </ElTooltip>

          <ElTooltip :content="saveTip" placement="bottom">
            <ElButton size="small" type="primary" :icon="FileCheck" @click="localFile.save">保存工程</ElButton>
          </ElTooltip>

          <ElTooltip content="打印并另存为 A4 PDF (Ctrl+P)" placement="bottom">
            <ElButton size="small" type="success" plain :icon="Printer" @click="exportPdf">导出 PDF</ElButton>
          </ElTooltip>

          <ElDropdown trigger="click">
            <ElButton size="small">
              更多<Download :size="14" class="el-icon--right" />
            </ElButton>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem :icon="FileCheck" @click="localFile.saveAs">
                  工程另存为… (Ctrl+Shift+S)
                </ElDropdownItem>
                <ElDropdownItem :icon="Download" @click="exportHtml">导出独立 HTML</ElDropdownItem>
                <ElDropdownItem :icon="FileText" @click="exportMarkdown">导出纯 Markdown (.md)</ElDropdownItem>
                <ElDropdownItem :icon="Copy" @click="copyProjectJson">复制工程 JSON</ElDropdownItem>
                <ElDropdownItem :icon="FileText" divided @click="loadSample">载入示例模板</ElDropdownItem>
                <ElDropdownItem :icon="FilePlus" @click="createBlank">新建空白简历</ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>

          <input ref="projectInput" type="file" accept=".json,.resume.json" hidden @change="onProjectFilePicked" />
        </div>
      </header>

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
            <span>模块编排</span>
            <div class="pane-title-actions">
              <ElButton size="small" text @click="expandAllSections">全部展开</ElButton>
              <ElButton size="small" text @click="collapseAllSections">全部折叠</ElButton>
            </div>
          </div>

          <div ref="editorScroll" class="editor-scroll">
            <div class="editor-stack">
              <section class="panel-card">
                <button type="button" class="panel-toggle" @click="isThemeOpen = !isThemeOpen">
                  <ChevronDown v-if="isThemeOpen" :size="15" />
                  <ChevronRight v-else :size="15" />
                  <Settings :size="15" />
                  <span class="panel-title">外观配色与 A4 排版微调</span>
                  <span class="panel-meta">{{ project.meta.fontSize }}px / 行高 {{ project.meta.lineHeight }}</span>
                </button>
                <div v-if="isThemeOpen" class="panel-body">
                  <ThemePanel v-model="project.meta" />
                </div>
              </section>

              <section class="panel-card">
                <button type="button" class="panel-toggle" @click="isHeaderOpen = !isHeaderOpen">
                  <ChevronDown v-if="isHeaderOpen" :size="15" />
                  <ChevronRight v-else :size="15" />
                  <User :size="15" />
                  <span class="panel-title">顶栏与基本信息</span>
                  <span class="panel-meta">{{ project.header.name || '未填姓名' }}</span>
                </button>
                <div v-if="isHeaderOpen" class="panel-body">
                  <HeaderEditor v-model="project.header" />
                </div>
              </section>

              <div v-for="(sec, idx) in project.sections" :key="sec.id" :data-editor-section-id="sec.id">
                <SectionCard
                  v-model="project.sections[idx]!"
                  :index="idx"
                  :total="project.sections.length"
                  :expanded="expandedIds.has(sec.id)"
                  :highlighted="activeSectionId === sec.id"
                  @toggle-expand="toggleSectionExpand(sec.id)"
                  @move-up="moveSection(idx, -1)"
                  @move-down="moveSection(idx, 1)"
                  @duplicate="duplicateSection(idx)"
                  @remove="removeSection(idx)"
                />
              </div>

              <div class="add-section-bar">
                <span class="add-label">添加模块：</span>
                <ElButton size="small" plain :icon="Plus" @click="addSection('grid', '求职意向')">信息网格</ElButton>
                <ElButton size="small" plain :icon="Plus" @click="addSection('markdown', '个人技能')">
                  Markdown 文本
                </ElButton>
                <ElButton size="small" plain :icon="Plus" @click="addSection('entries', '项目经历')">
                  经历列表
                </ElButton>
              </div>
            </div>
          </div>

          <div v-if="isDragging" class="drop-hint">松开以打开 .resume.json 工程文件</div>
        </section>

        <section v-show="viewMode !== 'edit'" class="pane preview-pane">
          <div class="pane-title">
            <div class="preview-title-left">
              <span>A4 实时预览</span>
              <ElTag size="small" :type="estimatedPages > 1 ? 'warning' : 'success'" effect="light">
                预估 {{ estimatedPages }} 页
              </ElTag>
            </div>

            <div class="preview-controls">
              <ElRadioGroup
                :model-value="project.meta.stylePreset"
                size="small"
                @change="(val) => switchStyleQuick(val as ResumeStylePreset)"
              >
                <ElRadioButton value="classic">经典</ElRadioButton>
                <ElRadioButton value="neumorphism">新拟物</ElRadioButton>
              </ElRadioGroup>
              <ElTooltip content="在预览页上标注每页 A4 底部边界" placement="bottom">
                <ElSwitch
                  v-model="showPageGuide"
                  size="small"
                  inline-prompt
                  active-text="分页线"
                  inactive-text="隐藏线"
                />
              </ElTooltip>
              <ElSelect v-model="zoom" size="small" class="zoom-select">
                <ElOption label="自适应" value="auto" />
                <ElOption label="75%" :value="0.75" />
                <ElOption label="90%" :value="0.9" />
                <ElOption label="100%" :value="1" />
              </ElSelect>
            </div>
          </div>

          <ResumePreview
            ref="previewComp"
            :project
            :zoom="zoom === 'auto' ? null : zoom"
            :show-page-guide
            :active-section-id
            @select-header="handlePreviewSelectHeader"
            @select-section="handlePreviewSelectSection"
          />
        </section>
      </main>

      <footer class="statusbar">
        <span>可见模块 {{ stats.visibleCount }} / {{ stats.totalCount }}</span>
        <span>约 {{ stats.chars }} 字</span>
        <span>缩放 {{ displayScalePercent }}%</span>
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

.file-badge {
  margin-left: 8px;
  font-size: 12px;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}

.file-status {
  margin-left: 6px;
  color: var(--el-color-success);
}

.file-status.dirty {
  color: var(--el-color-warning);
}

.file-status.dirty::before {
  content: '● ';
}

.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
}

.actions .el-button + .el-button {
  margin-left: 0;
}

.workspace {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(420px, 48%) 1fr;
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
  background: var(--el-fill-color-dark);
}

.pane-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 14px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.pane-title-actions,
.preview-title-left,
.preview-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pane-title-actions .el-button + .el-button {
  margin-left: 0;
}

.zoom-select {
  width: 92px;
}

.editor-scroll {
  flex: 1;
  overflow: auto;
  padding: 14px;
}

.editor-stack {
  max-width: 780px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 24px;
}

.panel-card {
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: var(--el-bg-color);
  overflow: hidden;
}

.panel-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: none;
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.panel-toggle:hover {
  background: var(--el-fill-color);
}

.panel-meta {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}

.panel-body {
  padding: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.add-section-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--el-border-color);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.add-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.add-section-bar .el-button + .el-button {
  margin-left: 0;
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
  font-size: 16px;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-bg-color) 85%, transparent);
  pointer-events: none;
  z-index: 10;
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

@media (max-width: 900px) {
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
