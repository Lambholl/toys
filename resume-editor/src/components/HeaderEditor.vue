<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from '@lucide/vue'
import { createId, type ResumeHeader } from '../types/resume'
import { HEADER_FIELD_ICON_OPTIONS } from '../utils/icons'

const MAX_AVATAR_SIDE_PX = 440

const header = defineModel<ResumeHeader>({ required: true })

const avatarInputRef = useTemplateRef<HTMLInputElement>('avatarInput')

function addField(): void {
  header.value.fields.push({
    id: createId('field'),
    icon: 'custom',
    label: '信息项',
    value: '',
  })
}

function removeField(index: number): void {
  header.value.fields.splice(index, 1)
}

function moveField(index: number, delta: -1 | 1): void {
  const target = index + delta
  const list = header.value.fields
  if (target < 0 || target >= list.length) return
  const current = list[index]
  const neighbor = list[target]
  if (!current || !neighbor) return
  list[index] = neighbor
  list[target] = current
}

function pickAvatarFile(): void {
  avatarInputRef.value?.click()
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片格式不受支持'))
      img.onload = () => {
        const scale = Math.min(1, MAX_AVATAR_SIDE_PX / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
        resolve(canvas.toDataURL(mime, 0.88))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

async function onAvatarPicked(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    header.value.avatar = await compressImageToDataUrl(file)
    header.value.showAvatar = true
    ElMessage.success('头像已嵌入工程')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  }
}
</script>

<template>
  <div class="header-editor">
    <div class="row-2col">
      <label class="field-group">
        <span class="field-label">姓名</span>
        <ElInput v-model="header.name" size="small" placeholder="请输入姓名" />
      </label>
      <label class="field-group">
        <span class="field-label">英文副标题（留空可隐藏）</span>
        <ElInput v-model="header.subtitle" size="small" placeholder="如 PERSONAL RESUME" />
      </label>
    </div>

    <div class="avatar-row">
      <div class="avatar-toggle">
        <span class="field-label">显示头像</span>
        <ElSwitch v-model="header.showAvatar" size="small" />
      </div>
      <template v-if="header.showAvatar">
        <ElInput v-model="header.avatar" size="small" placeholder="图片 URL 或点击右侧上传本地图片" clearable />
        <ElButton size="small" :icon="Upload" @click="pickAvatarFile">本地图片</ElButton>
        <input ref="avatarInput" type="file" accept="image/*" hidden @change="onAvatarPicked" />
      </template>
    </div>

    <div class="fields-block">
      <div class="fields-head">
        <span class="field-label">基本信息字段</span>
        <ElButton size="small" text type="primary" :icon="Plus" @click="addField">添加字段</ElButton>
      </div>

      <div v-for="(field, idx) in header.fields" :key="field.id" class="info-row">
        <ElSelect v-model="field.icon" size="small" class="icon-select">
          <ElOption v-for="opt in HEADER_FIELD_ICON_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
        </ElSelect>
        <ElInput v-model="field.label" size="small" class="label-input" placeholder="标签（如电话）" />
        <ElInput v-model="field.value" size="small" class="value-input" placeholder="内容" />
        <div class="row-actions">
          <ElButton size="small" text :icon="ArrowUp" :disabled="idx === 0" @click="moveField(idx, -1)" />
          <ElButton
            size="small"
            text
            :icon="ArrowDown"
            :disabled="idx === header.fields.length - 1"
            @click="moveField(idx, 1)"
          />
          <ElButton size="small" text type="danger" :icon="Trash2" @click="removeField(idx)" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.header-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.row-2col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.avatar-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.avatar-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.fields-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.fields-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.info-row {
  display: grid;
  grid-template-columns: 108px 92px minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
}

.row-actions {
  display: flex;
  align-items: center;
}

.row-actions .el-button + .el-button {
  margin-left: 0;
}

.row-actions .el-button {
  padding: 4px;
}
</style>
