<script setup lang="ts">
import { applyStylePreset, createDefaultMeta, type ResumeMeta, type ResumeStylePreset } from '../types/resume'

interface ColorPreset {
  name: string
  stylePreset: ResumeStylePreset
  themeColor: string
  accentColor: string
}

const meta = defineModel<ResumeMeta>({ required: true })

const presets: ColorPreset[] = [
  { name: '深蓝雅金', stylePreset: 'classic', themeColor: '#2F3B4E', accentColor: '#B8976A' },
  { name: '炭黑科技蓝', stylePreset: 'classic', themeColor: '#1E293B', accentColor: '#3B82F6' },
  { name: '墨绿琥珀', stylePreset: 'classic', themeColor: '#1E3A34', accentColor: '#C08A3E' },
  { name: 'Neumorphism 浅', stylePreset: 'neumorphism', themeColor: '#ECE6DE', accentColor: '#C2410C' },
  { name: 'Neumorphism 深', stylePreset: 'neumorphism', themeColor: '#2E2A26', accentColor: '#F0893A' },
]

function onStylePresetChange(next: ResumeStylePreset): void {
  applyStylePreset(meta.value, next)
}

function applyPreset(preset: ColorPreset): void {
  meta.value.stylePreset = preset.stylePreset
  meta.value.themeColor = preset.themeColor
  meta.value.accentColor = preset.accentColor
}

function resetLayout(): void {
  const defaults = createDefaultMeta()
  meta.value.fontSize = defaults.fontSize
  meta.value.lineHeight = defaults.lineHeight
  meta.value.sectionGap = defaults.sectionGap
  meta.value.itemGap = defaults.itemGap
  meta.value.pagePaddingX = defaults.pagePaddingX
  meta.value.pagePaddingY = defaults.pagePaddingY
}
</script>

<template>
  <div class="theme-panel">
    <div class="style-row">
      <span class="field-label">版式风格</span>
      <ElRadioGroup v-model="meta.stylePreset" size="small" @change="(val) => onStylePresetChange(val as ResumeStylePreset)">
        <ElRadioButton value="classic">经典商务</ElRadioButton>
        <ElRadioButton value="neumorphism">Neumorphism 新拟物</ElRadioButton>
      </ElRadioGroup>
    </div>

    <div class="preset-row">
      <span class="field-label">主题配色</span>
      <div class="preset-list">
        <button
          v-for="preset in presets"
          :key="preset.name"
          type="button"
          class="preset-chip"
          :class="{
            active:
              meta.stylePreset === preset.stylePreset &&
              meta.themeColor.toUpperCase() === preset.themeColor &&
              meta.accentColor.toUpperCase() === preset.accentColor,
          }"
          @click="applyPreset(preset)"
        >
          <span class="swatch" :style="{ background: preset.themeColor }" />
          <span class="swatch" :style="{ background: preset.accentColor }" />
          <span>{{ preset.name }}</span>
        </button>
      </div>
    </div>

    <div class="color-row">
      <label class="color-item">
        <span class="field-label">{{ meta.stylePreset === 'neumorphism' ? '纸面底色' : '顶栏主色' }}</span>
        <ElColorPicker v-model="meta.themeColor" size="small" />
      </label>
      <label class="color-item">
        <span class="field-label">强调色</span>
        <ElColorPicker v-model="meta.accentColor" size="small" />
      </label>
      <ElButton size="small" text type="primary" class="reset-btn" @click="resetLayout">恢复默认间距</ElButton>
    </div>

    <div class="sliders-grid">
      <div class="slider-item">
        <div class="slider-head">
          <span>基础字号</span>
          <span>{{ meta.fontSize }} px</span>
        </div>
        <ElSlider v-model="meta.fontSize" :min="12" :max="17.5" :step="0.5" size="small" />
      </div>

      <div class="slider-item">
        <div class="slider-head">
          <span>行高倍数</span>
          <span>{{ meta.lineHeight }}</span>
        </div>
        <ElSlider v-model="meta.lineHeight" :min="1.25" :max="1.9" :step="0.05" size="small" />
      </div>

      <div class="slider-item">
        <div class="slider-head">
          <span>模块间距</span>
          <span>{{ meta.sectionGap }} px</span>
        </div>
        <ElSlider v-model="meta.sectionGap" :min="8" :max="34" :step="2" size="small" />
      </div>

      <div class="slider-item">
        <div class="slider-head">
          <span>经历条目间距</span>
          <span>{{ meta.itemGap }} px</span>
        </div>
        <ElSlider v-model="meta.itemGap" :min="6" :max="26" :step="2" size="small" />
      </div>

      <div class="slider-item">
        <div class="slider-head">
          <span>左右页边距</span>
          <span>{{ meta.pagePaddingX }} mm</span>
        </div>
        <ElSlider v-model="meta.pagePaddingX" :min="8" :max="24" :step="1" size="small" />
      </div>

      <div class="slider-item">
        <div class="slider-head">
          <span>上下页边距</span>
          <span>{{ meta.pagePaddingY }} mm</span>
        </div>
        <ElSlider v-model="meta.pagePaddingY" :min="8" :max="24" :step="1" size="small" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.theme-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.style-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.preset-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.preset-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font-size: 12px;
  cursor: pointer;
}

.preset-chip.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.swatch {
  width: 11px;
  height: 11px;
  border-radius: 3px;
  border: 1px solid rgba(0, 0, 0, 0.12);
}

.color-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.color-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.reset-btn {
  margin-left: auto;
}

.sliders-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
}

.slider-item {
  display: flex;
  flex-direction: column;
}

.slider-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--el-text-color-regular);
}
</style>
