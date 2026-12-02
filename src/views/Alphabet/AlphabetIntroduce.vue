<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useHead } from '@vueuse/head'
import { useI18n } from 'vue-i18n'
import AlphabetIntroCard from './AlphabetIntroCard.vue'
import AlphabetTransferPanel from './AlphabetTransferPanel.vue'
import AlphabetTable from './AlphabetTable.vue'
import leftIcon from '../../assets/icons/to-left.svg'
import rightIcon from '../../assets/icons/to-right.svg'
import { request } from '../../services/request.js'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const code = computed(() => route.params.code)
const language = computed(() => route.params.language)
const panels = ['table', 'intro', 'transfer']
const activePanel = computed(() => panels.includes(route.params.panel) ? route.params.panel : 'table')
const alphabetName = ref('')
const panelTitle = computed(() => alphabetName.value ? `${alphabetName.value}${({ table: '符号表', intro: '介绍', transfer: '转换程序' })[activePanel.value]}` : '')
function switchPanel(direction) {
  const panel = panels[(panels.indexOf(activePanel.value) + direction + panels.length) % panels.length]
  router.push({ name: 'AlphabetPanel', params: { ...route.params, panel } })
}
watch([code, language], async () => {
  alphabetName.value = ''
  try {
    const data = await request(`/api/alphabet/introduce/${code.value}/${language.value}`)
    alphabetName.value = data.left || ''
  } catch (error) { console.error(error) }
}, { immediate: true })

useHead({
  title: () => `${t('personal.alphabet_table.title')}`
})
</script>

<template>
  <div class="broaden-layout alphabet-layout">
    <header class="alphabet-hero">
      <h1 class="hero-title">
        <span v-if="panelTitle">{{ panelTitle }}</span>
        <span v-else class="title-placeholder" aria-hidden="true" />
      </h1>
      <nav class="panel-navigation" aria-label="字母页面切换">
        <button type="button" aria-label="上一页" @click="switchPanel(-1)"><img :src="leftIcon" alt="" /></button>
        <button type="button" aria-label="下一页" @click="switchPanel(1)"><img :src="rightIcon" alt="" /></button>
      </nav>
    </header>
    <AlphabetTable v-if="activePanel === 'table'" :code="code" :language="language" />
    <AlphabetIntroCard v-else-if="activePanel === 'intro'" :code="code" :language="language" />
    <AlphabetTransferPanel v-else :code="code" :language="language" />
  </div>
</template>

<style scoped>
.alphabet-layout {
  width: 1088px;
  padding-bottom: 100px;
}
.alphabet-hero {
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
  box-sizing: border-box; min-height: 116px; padding: 28px; margin-bottom: 18px;
  border: 1px solid #b9d8bf; border-radius: var(--border-radius-lg);
  background: #d5ebd8; box-shadow: 0 2px 8px rgba(27, 67, 31, .06);
}
.hero-title { margin: 0; color: #245c35; font-size: 30px; font-weight: 700; line-height: 1.3; }
.title-placeholder { display: block; width: 220px; max-width: 100%; height: 1.3em; border-radius: 6px; background: rgba(36, 92, 53, .12); }
.panel-navigation { display: flex; flex: 0 0 auto; gap: 16px; }
.panel-navigation button { display: grid; place-items: center; width: 42px; height: 42px; padding: 0; border: 0; border-radius: 11px; background: rgba(36, 92, 53, .12); cursor: pointer; }
.panel-navigation button img { width: 16px; height: 16px; opacity: .65; }
.panel-navigation button:hover, .panel-navigation button:focus-visible { background: rgba(36, 92, 53, .28); }
.panel-navigation button:hover img, .panel-navigation button:focus-visible img { opacity: 1; }

@media (max-width: 1105px) {
  .alphabet-layout {
    width: 754px;
  }
}

@media (max-width: 750px) {
  .alphabet-layout {
    width: 500px;
  }
}

@media (max-width: 500px) {
  .alphabet-layout {
    width: 100%;
  }
  .alphabet-hero { display: grid; grid-template-columns: 42px minmax(0, 1fr) 42px; min-height: 108px; padding: 20px 18px; }
  .panel-navigation { grid-column: 1 / -1; grid-row: 1; justify-content: space-between; pointer-events: none; }
  .panel-navigation button { pointer-events: auto; }
  .hero-title { grid-column: 2; grid-row: 1; text-align: center; font-size: clamp(16px, 5.5vw, 24px); }
}
</style>
