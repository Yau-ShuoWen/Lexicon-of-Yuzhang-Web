<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { request } from '../../services/request.js'
import { formatRichText } from '../../utils/textFormatter.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  language: { type: String, required: true },
  dialect: { type: String, required: true }
})
const emit = defineEmits(['update:modelValue'])
const preview = ref('')
const input = ref(null)
let version = 0
const width = computed(() => `${Math.max(14, ...String(props.modelValue || '').split(/\r?\n/).map(line => [...line].length + 4))}ch`)

function resizeInput() {
  const element = input.value
  if (!element) return
  element.style.height = 'auto'
  element.style.height = `${element.scrollHeight}px`
}
watch(() => props.modelValue, () => nextTick(resizeInput), { immediate: true })

watch(() => [props.modelValue, props.language, props.dialect], async () => {
  const current = ++version
  const raw = props.modelValue || ''
  if (!raw.trim()) { preview.value = ''; return }
  await new Promise(resolve => setTimeout(resolve, 250))
  if (current !== version) return
  const text = raw.split(/\r?\n/).map(line => `[${line}]`).join('\n')
  try {
    const result = await request(`/api/proofread/check/${props.language}/${props.dialect}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text })
    })
    if (current !== version) return
    const container = document.createElement('div')
    container.innerHTML = formatRichText(result.right || text)
    container.querySelectorAll('.rt-pinyin-trigger').forEach(trigger => {
      trigger.classList.remove('rt-pinyin-trigger')
      trigger.removeAttribute('role')
      trigger.removeAttribute('tabindex')
      trigger.removeAttribute('data-pinyin-data')
    })
    preview.value = container.innerHTML
  } catch {
    if (current === version) preview.value = raw
  }
}, { immediate: true })

function update(event) {
  emit('update:modelValue', event.target.value.replace(/[^\p{L}\p{M}0-9\s]/gu, ''))
}
</script>

<template>
  <div class="pinyin-only-editor" :style="{ width }">
    <div class="pinyin-only-editor__preview" v-html="preview || modelValue || '&nbsp;'" />
    <textarea ref="input" :value="modelValue" aria-label="拼音" inputmode="latin" rows="1" @input="update" />
  </div>
</template>

<style scoped>
.pinyin-only-editor { box-sizing: border-box; display: grid; gap: 5px; max-width: 100%; min-width: 0; }
.pinyin-only-editor textarea, .pinyin-only-editor__preview { box-sizing: border-box; display: block; width: 100%; min-width: 0; padding: 8px 10px; border-radius: 7px; color: inherit; font: inherit; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.pinyin-only-editor__preview { min-height: 2.5em; background: #f2f5f2; color: #365240; cursor: default; user-select: text; }
.pinyin-only-editor textarea { min-height: 2.5em; border: 1px solid #c8d2ca; outline: 0; background: #fff; resize: none; overflow: hidden; }
.pinyin-only-editor textarea:focus { border-color: #6f8775; }
.pinyin-only-editor__preview :deep(.rt-pinyin) { line-height: inherit; }
</style>
