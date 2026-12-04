<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Eye, EyeOff, Plus, Trash2 } from '@lucide/vue'
import { createId, type ResumeSection } from '../types/resume'
import { SECTION_ICON_OPTIONS } from '../utils/icons'
import MarkdownTextarea from './MarkdownTextarea.vue'

interface Props {
  index: number
  total: number
  expanded: boolean
  highlighted?: boolean
}

const section = defineModel<ResumeSection>({ required: true })

const { index, total, expanded, highlighted = false } = defineProps<Props>()

const emit = defineEmits<{
  toggleExpand: []
  moveUp: []
  moveDown: []
  duplicate: []
  remove: []
}>()

const typeLabel = computed(() => {
  if (section.value.type === 'grid') return '信息网格'
  if (section.value.type === 'markdown') return 'Markdown'
  return '经历列表'
})

function addGridItem(): void {
  if (section.value.type !== 'grid') return
  section.value.items.push({ id: createId('grid'), label: '标签', value: '' })
}

function removeGridItem(idx: number): void {
  if (section.value.type !== 'grid') return
  section.value.items.splice(idx, 1)
}

function moveGridItem(idx: number, delta: -1 | 1): void {
  if (section.value.type !== 'grid') return
  const list = section.value.items
  const target = idx + delta
  if (target < 0 || target >= list.length) return
  const cur = list[idx]
  const next = list[target]
  if (!cur || !next) return
  list[idx] = next
  list[target] = cur
}

function addEntry(): void {
  if (section.value.type !== 'entries') return
  section.value.items.push({
    id: createId('entry'),
    visible: true,
    title: '名称',
    tags: ['职位 / 专业'],
    dateRange: '2026.01 - 至今',
    content: '- 负责核心模块开发与性能优化。',
  })
}

function removeEntry(idx: number): void {
  if (section.value.type !== 'entries') return
  section.value.items.splice(idx, 1)
}

function moveEntry(idx: number, delta: -1 | 1): void {
  if (section.value.type !== 'entries') return
  const list = section.value.items
  const target = idx + delta
  if (target < 0 || target >= list.length) return
  const cur = list[idx]
  const next = list[target]
  if (!cur || !next) return
  list[idx] = next
  list[target] = cur
}

function addTag(entryIndex: number): void {
  if (section.value.type !== 'entries') return
  section.value.items[entryIndex]?.tags.push('标签')
}

function removeTag(entryIndex: number, tagIndex: number): void {
  if (section.value.type !== 'entries') return
  section.value.items[entryIndex]?.tags.splice(tagIndex, 1)
}
</script>

<template>
  <section class="sec-card" :class="{ muted: !section.visible, highlighted }">
    <header class="sec-head">
      <button type="button" class="collapse-btn" :title="expanded ? '收起' : '展开'" @click="emit('toggleExpand')">
        <ChevronDown v-if="expanded" :size="15" />
        <ChevronRight v-else :size="15" />
      </button>

      <ElTag size="small" effect="plain" class="type-tag">{{ typeLabel }}</ElTag>

      <ElInput v-model="section.title" size="small" class="title-input" placeholder="模块名称" />

      <ElSelect v-model="section.icon" size="small" class="icon-select">
        <ElOption v-for="opt in SECTION_ICON_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
      </ElSelect>

      <div class="sec-actions">
        <ElTooltip :content="section.visible ? '点击隐藏该模块' : '点击显示该模块'" placement="top">
          <ElButton
            size="small"
            text
            :type="section.visible ? 'primary' : 'info'"
            :icon="section.visible ? Eye : EyeOff"
            @click="section.visible = !section.visible"
          />
        </ElTooltip>
        <ElTooltip content="上移模块" placement="top">
          <ElButton size="small" text :icon="ArrowUp" :disabled="index === 0" @click="emit('moveUp')" />
        </ElTooltip>
        <ElTooltip content="下移模块" placement="top">
          <ElButton size="small" text :icon="ArrowDown" :disabled="index === total - 1" @click="emit('moveDown')" />
        </ElTooltip>
        <ElTooltip content="复制模块" placement="top">
          <ElButton size="small" text :icon="Copy" @click="emit('duplicate')" />
        </ElTooltip>
        <ElTooltip content="删除模块" placement="top">
          <ElButton size="small" text type="danger" :icon="Trash2" @click="emit('remove')" />
        </ElTooltip>
      </div>
    </header>

    <div v-if="expanded" class="sec-body">
      <template v-if="section.type === 'grid'">
        <div class="grid-toolbar">
          <span class="sub-label">每行列数</span>
          <ElRadioGroup v-model="section.columns" size="small">
            <ElRadioButton :value="2">2 列</ElRadioButton>
            <ElRadioButton :value="3">3 列</ElRadioButton>
          </ElRadioGroup>
          <ElButton size="small" text type="primary" :icon="Plus" class="ml-auto" @click="addGridItem">
            添加信息项
          </ElButton>
        </div>

        <div v-for="(item, idx) in section.items" :key="item.id" class="grid-row">
          <ElInput v-model="item.label" size="small" placeholder="标签（如意向岗位）" />
          <ElInput v-model="item.value" size="small" placeholder="内容" />
          <div class="compact-actions">
            <ElButton size="small" text :icon="ArrowUp" :disabled="idx === 0" @click="moveGridItem(idx, -1)" />
            <ElButton
              size="small"
              text
              :icon="ArrowDown"
              :disabled="idx === section.items.length - 1"
              @click="moveGridItem(idx, 1)"
            />
            <ElButton size="small" text type="danger" :icon="Trash2" @click="removeGridItem(idx)" />
          </div>
        </div>
      </template>

      <template v-else-if="section.type === 'markdown'">
        <MarkdownTextarea v-model="section.content" :rows="6" />
      </template>

      <template v-else>
        <div class="entries-list">
          <div
            v-for="(entry, eIdx) in section.items"
            :key="entry.id"
            class="entry-card"
            :class="{ muted: !entry.visible }"
          >
            <div class="entry-top">
              <ElInput v-model="entry.title" size="small" class="entry-title-input" placeholder="公司 / 学校 / 项目名" />
              <ElInput v-model="entry.dateRange" size="small" class="entry-date-input" placeholder="2025.09 - 2026.06" />
              <div class="compact-actions">
                <ElTooltip :content="entry.visible ? '隐藏该条目' : '显示该条目'" placement="top">
                  <ElButton
                    size="small"
                    text
                    :type="entry.visible ? 'primary' : 'info'"
                    :icon="entry.visible ? Eye : EyeOff"
                    @click="entry.visible = !entry.visible"
                  />
                </ElTooltip>
                <ElButton size="small" text :icon="ArrowUp" :disabled="eIdx === 0" @click="moveEntry(eIdx, -1)" />
                <ElButton
                  size="small"
                  text
                  :icon="ArrowDown"
                  :disabled="eIdx === section.items.length - 1"
                  @click="moveEntry(eIdx, 1)"
                />
                <ElButton size="small" text type="danger" :icon="Trash2" @click="removeEntry(eIdx)" />
              </div>
            </div>

            <div class="tags-row">
              <span class="sub-label">副标：</span>
              <div v-for="(_tag, tIdx) in entry.tags" :key="tIdx" class="tag-chip">
                <ElInput v-model="entry.tags[tIdx]" size="small" class="tag-input" placeholder="职位/专业/学历" />
                <button type="button" class="tag-del" title="移除标签" @click="removeTag(eIdx, tIdx)">×</button>
              </div>
              <ElButton size="small" text type="primary" :icon="Plus" @click="addTag(eIdx)">标签</ElButton>
            </div>

            <MarkdownTextarea
              v-model="entry.content"
              :rows="4"
              placeholder="输入职责描述、成果亮点或主修课程（支持 Markdown）"
            />
          </div>

          <ElButton size="small" plain type="primary" :icon="Plus" class="add-entry-btn" @click="addEntry">
            添加一条经历
          </ElButton>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.sec-card {
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: var(--el-bg-color);
  transition: border-color 0.2s, opacity 0.2s, box-shadow 0.2s;
}

.sec-card.highlighted {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--el-color-primary) 18%, transparent);
}

.sec-card.muted,
.entry-card.muted {
  opacity: 0.58;
}

.sec-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px 8px 0 0;
}

.collapse-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--el-text-color-secondary);
  cursor: pointer;
}

.collapse-btn:hover {
  background: var(--el-fill-color);
  color: var(--el-text-color-primary);
}

.type-tag {
  flex-shrink: 0;
}

.title-input {
  flex: 1;
  min-width: 90px;
}

.icon-select {
  width: 118px;
  flex-shrink: 0;
}

.sec-actions,
.compact-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.sec-actions .el-button + .el-button,
.compact-actions .el-button + .el-button {
  margin-left: 0;
}

.sec-actions .el-button,
.compact-actions .el-button {
  padding: 4px;
}

.sec-body {
  padding: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.grid-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ml-auto {
  margin-left: auto;
}

.sub-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.grid-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
}

.entries-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.entry-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-blank);
}

.entry-top {
  display: flex;
  align-items: center;
  gap: 6px;
}

.entry-title-input {
  flex: 1;
  min-width: 120px;
}

.entry-date-input {
  width: 145px;
  flex-shrink: 0;
}

.tags-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.tag-input {
  width: 124px;
}

.tag-del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--el-text-color-secondary);
  cursor: pointer;
}

.tag-del:hover {
  color: var(--el-color-danger);
  background: var(--el-fill-color);
}

.add-entry-btn {
  align-self: flex-start;
}
</style>
