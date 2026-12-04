<script setup>

import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useHead } from '@vueuse/head'
import { showError } from "../../services/ToastService.js";
import { request } from '../../services/request.js'

const route = useRoute()

const language = computed(() => route.params.language)
const dialect = computed(() => route.params.dialect)

useHead({
  title: '语言字母表',
  meta: [
    { key: 'description', name: 'description', content: '查看不同语言及拼音方案的字母表、读音和转写说明。' }
  ]
})

/* ======== 数据 ======== */

const loading = ref(true)
const catalog = ref([])

/* ======== 前端控制的跳转 ======== */

// 页面类型 → 路由构造器：特殊卡片跳转到独立页面，目标完全由前端决定
// 后端返回的普通卡片没有 type 字段 → 走默认的字母表页面
const PAGE_TYPE_ROUTE = {
    // 简体繁体转换 → 独立界面
    'tc-sc': ({language, dialect}) => `/${language}/${dialect}/ysw/alphabet/tc-sc`,
}

// 默认跳转：统一的字母表页面
function defaultCardRoute(language, dialect, item) {
    return `/${language}/${dialect}/ysw/alphabet/${item.url}/table`
}

// 根据卡片的 type 决定跳转目标
function cardTo(item) {
    const build = PAGE_TYPE_ROUTE[item.type || item.url]
    return build
        ? build({language: language.value, dialect: dialect.value})
        : defaultCardRoute(language.value, dialect.value, item)
}

/* ======== 展示目录 ======== */

// 渲染
const displayCatalog = computed(() => {
  return catalog.value.map(g => ({left: g.left, right: g.right}))
})

const totalCount = ref(0)
const titleRevealed = ref(false)

/* ======== 获取数据 ======== */

async function fetchCatalog() {
  loading.value = true

  try {
    catalog.value = await request(`/api/alphabet/catalog/${language.value}`)

    totalCount.value = catalog.value.reduce((n, g) => n + g.right.length, 0)

    loading.value = false
  } catch (e) {
    loading.value = false
    console.error(e)
    showError("加载目录失败")
  }
}

watch(language, fetchCatalog)

onMounted(fetchCatalog)
</script>

<template>

  <div class="alphabet-page" :lang="language === 'tc' ? 'zh-Hant' : 'zh-Hans'">
    <aside class="catalog-sidebar" aria-label="字母表目录">
      <div v-if="loading" class="catalog-skeleton" aria-hidden="true">
        <div v-for="g in 4" :key="g" class="skeleton-group">
          <div class="skeleton-title shimmer"/>
          <div v-for="c in 5" :key="c" class="skeleton-card shimmer"/>
        </div>
      </div>
      <template v-else>
        <section v-for="(group, gi) in displayCatalog" :key="gi" class="catalog-group">
          <h2 class="catalog-title" v-formatted-text="group.left"/>
          <div class="alphabet-grid">
            <router-link
              v-for="item in group.right"
              :key="item.url || item.type"
              class="alphabet-card"
              :class="{ 'is-selected': route.params.code === item.url || (route.name === 'AlphabetTcSc' && item.url === 'tc-sc') }"
              :to="cardTo(item)"
            >
              <span class="alphabet-name" v-formatted-text="item.name"/>
              <span class="alphabet-example" v-formatted-text="item.example"/>
            </router-link>
          </div>
        </section>
      </template>
    </aside>

    <main class="catalog-content">
      <router-view v-if="route.name !== 'AlphabetCatalog'" />
      <header v-else class="hero">

      <h1 class="big-title">
        <button
          class="title-reveal"
          type="button"
          :aria-label="titleRevealed ? `我会${loading ? '几十' : totalCount}套语言的字母` : `我会${loading ? '几十' : totalCount}门语言的字母，点击揭晓标题`"
          @click="titleRevealed = true"
        >
          <span class="title-line" :class="{ 'is-hidden': titleRevealed }" aria-hidden="true">
            我会<strong class="title-number">{{ loading ? '几十' : totalCount }}</strong>门语言<span class="title-masked">的字母</span>
          </span>
          <span class="title-line title-answer" :class="{ 'is-visible': titleRevealed }" aria-hidden="true">
            我会<strong class="title-number">{{ loading ? '几十' : totalCount }}</strong>套语言的字母
          </span>
        </button>
      </h1>

      </header>
    </main>
  </div>

</template>

<style scoped>
/* ===== 页面 ===== */

.alphabet-page {
  display: grid;
  grid-template-columns: clamp(250px, 23vw, 330px) minmax(0, 1fr);
  min-height: calc(100vh - 64px);
  width: 100%;
}
.catalog-sidebar {
  position: sticky;
  top: 64px;
  height: calc(100vh - 64px);
  box-sizing: border-box;
  padding: 20px 12px 32px;
  overflow-y: auto;
  border-right: 1px solid var(--color-border);
  background: var(--color-background);
  scrollbar-width: thin;
}
.catalog-content {
  min-width: 0;
  padding: 40px clamp(20px, 4vw, 70px) 80px;
}
.catalog-content :deep(.broaden-layout) {
  box-sizing: border-box;
  width: min(100%, 1088px);
  max-width: 100%;
  padding: 0;
  margin: 0 auto;
}

/* ===== 标题区 ===== */

.hero {
  text-align: center;
  display: grid;
  place-items: center;
  min-height: calc(100vh - 184px);
  padding: 0 10px;
}

.big-title {
  margin: 0;
  color: var(--color-text);
  font-size: clamp(1.75rem, 4vw, 2.4rem);
  font-weight: 700;
  line-height: 1.4;
}

.title-reveal {
  position: relative;
  display: inline-grid;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  line-height: inherit;
  cursor: pointer;
}

.title-reveal:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 5px;
}

.title-line {
  grid-area: 1 / 1;
  white-space: nowrap;
  transition: opacity .6s ease-in-out;
}

.title-line.is-hidden { opacity: 0; }
.title-answer { opacity: 0; }
.title-answer.is-visible { opacity: 1; }

.title-number { color: var(--color-primary); }

.title-masked {
  display: inline-block;
  filter: blur(2.5px);
  opacity: .8;
}

/* ===== 骨架屏 ===== */

.catalog-skeleton {
  margin-top: 6px;
}

.skeleton-group {
  margin-bottom: 24px;
}

.skeleton-title {
  width: 150px;
  height: 26px;
  border-radius: 8px;
  margin-bottom: 15px;
}

.skeleton-card {
  height: 54px;
  border-radius: 6px;
  margin-bottom: 6px;
}

.shimmer {
  background: linear-gradient(90deg, #ececec 25%, #f7f7f7 40%, #ececec 55%);
  background-size: 300% 100%;
  animation: shimmer 1s linear infinite;
}

@keyframes shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: -100% 0;
  }
}

/* ===== group ===== */

.catalog-group {
  margin-bottom: 25px;
}

.catalog-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 8px 12px;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-text);
}
.catalog-title::before {
  content: '';
  flex: 0 0 6px;
  width: 6px;
  height: 22px;
  border-radius: 4px;
  background: var(--color-primary);
}

/* ===== grid ===== */

.alphabet-grid {
  display: grid;
  gap: 8px;
  padding-left: 24px;
}

/* ===== card ===== */

.alphabet-card {
  background: var(--color-background-card);
  border: 1px solid #c7d6ca;
  border-radius: var(--border-radius-md);
  padding: 12px 14px;
  cursor: pointer;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, auto);
  align-items: center;
  gap: 10px;
  min-height: 58px;
  text-decoration: none;
  transition: background-color .16s ease, border-color .16s ease;
}

.alphabet-card:hover {
  background: #f7fbf7;
  border-color: var(--color-primary-light);
}
.alphabet-card.is-selected {
  background: #eaf4ec;
  border-color: var(--color-primary-light);
  color: var(--color-primary);
}
.alphabet-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

/* ===== example ===== */

.alphabet-example {
  min-width: 0;
  max-width: 140px;
  overflow: hidden;
  font-size: 17px;
  font-weight: 700;
  text-align: right;
  color: var(--color-text-light);
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ===== name ===== */

.alphabet-name {
  min-width: 0;
  font-size: 17px;
  font-weight: 600;
  color: var(--color-text);
  text-align: left;
  line-height: 1.4;
}
.alphabet-page:lang(zh-Hant) .catalog-title,
.alphabet-page:lang(zh-Hant) .alphabet-name {
  font-family: 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans CJK TC', 'HanaMinB', sans-serif;
}
.alphabet-card.is-selected .alphabet-name { color: var(--color-primary); }

/* ===== mobile ===== */

@media (max-width: 700px) {
  .alphabet-page { grid-template-columns: minmax(125px, 32vw) minmax(0, 1fr); }
  .catalog-sidebar { padding: 14px 6px 24px; }
  .catalog-content { padding: 24px 12px 60px; }
  .catalog-title { margin-left: 6px; font-size: 19px; }
  .alphabet-grid { padding-left: 12px; }
  .alphabet-card { grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 9px 8px; }
  .alphabet-example { max-width: 100%; font-size: 13px; text-align: left; }
  .alphabet-name { font-size: 15px; }
  .big-title { font-size: clamp(1.2rem, 4vw, 1.8rem); }
  .title-line { white-space: normal; }
}

</style>
