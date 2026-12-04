<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watchEffect } from 'vue'
import { buildResumeSheetCss, getNeumorphismPageMarginMm } from '../styles/resume-sheet'
import type { ResumeProject } from '../types/resume'
import { getHeaderFieldIconSvg, getSectionIconSvg } from '../utils/icons'
import { renderMarkdown } from '../utils/markdown'
import { sanitizeImageSrc } from '../utils/resume-renderer'

interface Props {
  project: ResumeProject
  /** 缩放比例；为 `null` 时按容器宽度自适应。 */
  zoom?: number | null
  /** 是否显示 A4 分页参考线。 */
  showPageGuide?: boolean
  /** 当前在编辑区选中的模块 ID，用于在预览中展示轻高亮框。 */
  activeSectionId?: string | null
}

// 96 DPI 下 A4 纸尺寸（210mm × 297mm）对应的 CSS 像素
const PX_PER_MM = 96 / 25.4
const A4_WIDTH_PX = 210 * PX_PER_MM
const A4_HEIGHT_PX = 297 * PX_PER_MM
const PREVIEW_STYLE_ID = 'resume-preview-sheet-css'

const { project, zoom = null, showPageGuide = true, activeSectionId = null } = defineProps<Props>()

const emit = defineEmits<{
  /** 点击预览顶栏时触发。 */
  selectHeader: []
  /** 点击预览中的模块时触发。 */
  selectSection: [sectionId: string]
}>()

const stageRef = useTemplateRef<HTMLDivElement>('stage')
const sheetRef = useTemplateRef<HTMLElement>('sheet')

const stageWidth = ref(840)
const sheetHeight = ref(A4_HEIGHT_PX)

let styleEl: HTMLStyleElement | null = null
let resizeObserver: ResizeObserver | null = null
let rafId: number | null = null

watchEffect(() => {
  if (!styleEl) {
    styleEl = document.getElementById(PREVIEW_STYLE_ID) as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = PREVIEW_STYLE_ID
      document.head.append(styleEl)
    }
  }
  styleEl.textContent = buildResumeSheetCss(project.meta, false)
})

onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(() => {
      rafId = null
      if (stageRef.value) stageWidth.value = stageRef.value.clientWidth
      if (sheetRef.value) sheetHeight.value = sheetRef.value.offsetHeight
    })
  })
  if (stageRef.value) resizeObserver.observe(stageRef.value)
  if (sheetRef.value) resizeObserver.observe(sheetRef.value)
})

onBeforeUnmount(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  styleEl?.remove()
  styleEl = null
})

const effectiveScale = computed(() => {
  if (zoom !== null) return zoom
  const available = Math.max(320, stageWidth.value - 48)
  return Math.min(1, Number((available / A4_WIDTH_PX).toFixed(3)))
})

const scaledBoxStyle = computed(() => ({
  width: `${A4_WIDTH_PX * effectiveScale.value}px`,
  height: `${sheetHeight.value * effectiveScale.value}px`,
}))

const sheetTransformStyle = computed(() => ({
  transform: `scale(${effectiveScale.value})`,
  transformOrigin: 'top left',
}))

const safeAvatar = computed(() =>
  project.header.showAvatar ? sanitizeImageSrc(project.header.avatar) : '',
)

const visibleFields = computed(() =>
  project.header.fields.filter((f) => f.label.trim() || f.value.trim()),
)

const visibleSections = computed(() => project.sections.filter((sec) => sec.visible))

const renderedMarkdownMap = computed(() => {
  const map = new Map<string, string>()
  for (const sec of visibleSections.value) {
    if (sec.type === 'markdown') {
      map.set(sec.id, renderMarkdown(sec.content))
    } else if (sec.type === 'entries') {
      for (const entry of sec.items) {
        if (entry.visible && entry.content.trim()) {
          map.set(entry.id, renderMarkdown(entry.content))
        }
      }
    }
  }
  return map
})

const pageBreakPositions = computed(() => {
  const meta = project.meta
  const firstBreakPx =
    meta.stylePreset === 'neumorphism'
      ? (297 - getNeumorphismPageMarginMm(meta.pagePaddingY)) * PX_PER_MM
      : (297 - meta.pagePaddingY) * PX_PER_MM
  const stepPx =
    meta.stylePreset === 'neumorphism'
      ? (297 - 2 * getNeumorphismPageMarginMm(meta.pagePaddingY)) * PX_PER_MM
      : (297 - 2 * meta.pagePaddingY) * PX_PER_MM

  const breaks: Array<{ pageNumber: number; topPx: number }> = []
  let cursor = firstBreakPx
  let pageNumber = 1
  while (cursor < sheetHeight.value - 12 && pageNumber < 20) {
    breaks.push({ pageNumber, topPx: cursor })
    cursor += Math.max(120, stepPx)
    pageNumber++
  }
  return breaks
})

const pageBreaks = computed(() => (showPageGuide ? pageBreakPositions.value : []))

const estimatedPages = computed(() => pageBreakPositions.value.length + 1)

defineExpose({ estimatedPages, effectiveScale })
</script>

<template>
  <div ref="stage" class="preview-stage">
    <div class="paper-slot" :style="scaledBoxStyle">
      <div class="paper-shadow" :style="sheetTransformStyle">
        <article ref="sheet" class="resume-sheet" :class="`style-${project.meta.stylePreset}`">
          <div class="resume-header-slot">
            <header class="resume-header clickable-block" title="点击定位顶栏编辑" @click="emit('selectHeader')">
              <div class="resume-header-bar" />
              <div class="resume-header-inner">
                <div v-if="safeAvatar" class="resume-avatar">
                  <img :src="safeAvatar" alt="avatar" />
                </div>
                <div class="resume-header-info">
                  <div class="resume-title-row">
                    <h1 class="resume-name">{{ project.header.name || '姓名' }}</h1>
                    <span v-if="project.header.subtitle.trim()" class="resume-subtitle">
                      {{ project.header.subtitle.trim() }}
                    </span>
                  </div>
                  <div class="resume-header-fields">
                    <div v-for="field in visibleFields" :key="field.id" class="resume-header-field">
                      <!-- eslint-disable-next-line vue/no-v-html -- 图标来自内置静态 SVG 表 -->
                      <span class="resume-header-field-icon" v-html="getHeaderFieldIconSvg(field.icon)" />
                      <span v-if="field.label" class="resume-header-field-label">{{ field.label }}：</span>
                      <span>{{ field.value }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </header>
          </div>

          <main class="resume-body">
            <div v-for="sec in visibleSections" :key="sec.id" class="resume-section-slot">
              <section
                class="resume-section clickable-block"
                :class="{ 'resume-section-grid': sec.type === 'grid', 'is-active': activeSectionId === sec.id }"
                title="点击定位编辑该模块"
                @click="emit('selectSection', sec.id)"
              >
                <div class="resume-section-header">
                  <!-- eslint-disable-next-line vue/no-v-html -- 图标来自内置静态 SVG 表 -->
                  <span class="resume-section-icon" v-html="getSectionIconSvg(sec.icon)" />
                  <h2 class="resume-section-title">{{ sec.title }}</h2>
                </div>

                <div v-if="sec.type === 'grid'" class="resume-grid" :style="{ '--grid-cols': sec.columns }">
                  <div
                    v-for="item in sec.items.filter((it) => it.label.trim() || it.value.trim())"
                    :key="item.id"
                    class="resume-grid-item"
                  >
                    <span v-if="item.label" class="resume-grid-label">{{ item.label }}：</span>
                    <span>{{ item.value }}</span>
                  </div>
                </div>

                <!-- eslint-disable-next-line vue/no-v-html -- 内容经过 DOMPurify 清洗 -->
                <div v-else-if="sec.type === 'markdown'" class="resume-md" v-html="renderedMarkdownMap.get(sec.id) ?? ''" />

                <template v-else>
                  <div v-for="entry in sec.items.filter((e) => e.visible)" :key="entry.id" class="resume-entry">
                    <div class="resume-entry-header">
                      <h3 class="resume-entry-heading">
                        <span class="resume-entry-title">{{ entry.title }}</span>
                        <template v-for="(tag, tIdx) in entry.tags.map((t) => t.trim()).filter(Boolean)" :key="tIdx">
                          <span class="resume-entry-sep">|</span>
                          <span class="resume-entry-tag">{{ tag }}</span>
                        </template>
                      </h3>
                      <div v-if="entry.dateRange.trim()" class="resume-entry-date">{{ entry.dateRange.trim() }}</div>
                    </div>
                    <!-- eslint-disable-next-line vue/no-v-html -- 内容经过 DOMPurify 清洗 -->
                    <div
                      v-if="entry.content.trim()"
                      class="resume-md"
                      v-html="renderedMarkdownMap.get(entry.id) ?? ''"
                    />
                  </div>
                </template>
              </section>
            </div>
          </main>
        </article>

        <div
          v-for="guide in pageBreaks"
          :key="guide.pageNumber"
          class="page-break-guide"
          :style="{ top: `${guide.topPx}px` }"
        >
          <span>第 {{ guide.pageNumber }} 页结束 / A4 分页参考线</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-stage {
  flex: 1;
  overflow: auto;
  padding: 24px;
  background: var(--el-fill-color-dark);
}

.paper-slot {
  margin: 0 auto;
  position: relative;
}

.paper-shadow {
  position: relative;
  width: 210mm;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.16);
  border-radius: 4px;
  overflow: hidden;
  background: #ffffff;
}

.clickable-block {
  cursor: pointer;
  transition: outline-color 0.15s;
}

.resume-section.clickable-block {
  border-radius: 4px;
}

.resume-section.clickable-block:hover {
  outline: 1.5px dashed rgba(59, 130, 246, 0.45);
  outline-offset: 4px;
}

.resume-section.is-active {
  outline: 2px solid rgba(59, 130, 246, 0.65);
  outline-offset: 4px;
}

.page-break-guide {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 2px dashed rgba(239, 68, 68, 0.72);
  pointer-events: none;
  display: flex;
  justify-content: flex-end;
}

.page-break-guide span {
  transform: translateY(-50%);
  margin-right: 12px;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.9);
  color: #ffffff;
  font-size: 11px;
  font-weight: 500;
}
</style>
