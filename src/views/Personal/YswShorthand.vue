<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { request } from '../../services/request.js'
import searchIcon from '../../assets/icons/search.svg'
import refreshIcon from '../../assets/icons/refresh.svg'

const route = useRoute()
const router = useRouter()
const language = computed(() => route.params.language === 'tc' ? 'tc' : 'sc')
const base = computed(() => `/${route.params.language}/${route.params.dialect}/ysw/shorthand`)
const activeSearch = computed(() => String(route.query.q || '').trim())
const itemId = computed(() => {
  const id = String(route.query.id || route.params.id || '')
  return /^\d+$/.test(id) ? id : ''
})
const searchInput = ref('')
const items = ref([])
const item = ref(null)
const listLoading = ref(false)
const itemLoading = ref(false)
const listError = ref('')
const itemError = ref('')
const refreshKey = ref(0)

function submitSearch() {
  const keyword = searchInput.value.trim()
  if (keyword === activeSearch.value && !itemId.value) refreshKey.value += 1
  else router.replace({ path: base.value, query: keyword ? { q: keyword } : {} })
}

function clearSearch() {
  searchInput.value = ''
  router.replace({ path: base.value })
}

watch([activeSearch, refreshKey], async ([keyword], _, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  searchInput.value = keyword
  items.value = []
  listError.value = ''
  if (!keyword) { listLoading.value = false; return }
  listLoading.value = true
  try {
    const result = await request(`/api/personal/shorthand?q=${encodeURIComponent(keyword)}`)
    if (active) items.value = result || []
  } catch (e) { if (active) listError.value = e.message }
  finally { if (active) listLoading.value = false }
}, { immediate: true })

watch(itemId, async (id, _, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  item.value = null
  itemError.value = ''
  if (!id) { itemLoading.value = false; return }
  itemLoading.value = true
  try {
    const result = await request(`/api/personal/shorthand/${id}`)
    if (active) item.value = result
  } catch (e) { if (active) itemError.value = e.message }
  finally { if (active) itemLoading.value = false }
}, { immediate: true })
</script>

<template>
  <main class="shorthand-page">
    <div class="panel-head">
      <form class="shorthand-search" role="search" @submit.prevent="submitSearch">
        <input v-model="searchInput" type="search" maxlength="100" :placeholder="language === 'tc' ? '輸入關鍵詞' : '输入关键词'" :aria-label="language === 'tc' ? '搜尋速記' : '搜索速记'" />
        <button v-if="activeSearch" class="search-clear" type="button" :aria-label="language === 'tc' ? '清除搜尋' : '清除搜索'" @click="clearSearch">×</button>
        <button class="search-submit" type="submit" :aria-label="language === 'tc' ? '搜尋速記' : '搜索速记'"><img :src="searchIcon" alt="" /></button>
      </form>
      <button class="refresh" type="button" :disabled="!activeSearch || listLoading" :aria-label="language === 'tc' ? '重新整理' : '刷新列表'" @click="refreshKey += 1"><img :src="refreshIcon" alt="" /></button>
    </div>

    <section v-if="activeSearch" class="list-content" :aria-label="language === 'tc' ? '搜尋結果' : '搜索结果'">
      <p v-if="listLoading" class="status">{{ language === 'tc' ? '載入中…' : '加载中…' }}</p>
      <p v-else-if="listError" class="status" role="alert">{{ listError }}</p>
      <div v-else-if="items.length" class="entry-list">
        <router-link v-for="entry in items" :key="entry.id" class="entry-card" :class="{ selected: String(entry.id) === itemId }" :to="{ path: base, query: { q: activeSearch, id: entry.id } }">
          <span class="entry-title">{{ entry.title }}</span>
        </router-link>
      </div>
      <p v-else class="status">{{ language === 'tc' ? '沒有找到相關速記' : '没有找到相关速记' }}</p>
    </section>

    <section v-if="itemId" class="detail" :aria-label="language === 'tc' ? '速記內容' : '速记内容'">
      <p v-if="itemLoading" class="status">{{ language === 'tc' ? '載入中…' : '加载中…' }}</p>
      <p v-else-if="itemError" class="status" role="alert">{{ itemError }}</p>
      <article v-else-if="item">
        <div class="headword">
          <h1>{{ item.title }}</h1>
          <span v-if="item.writing" class="headword-arrow" aria-hidden="true">→</span>
          <div v-if="item.writing" class="writing">{{ item.writing }}</div>
        </div>
        <p v-if="item.tag" class="tag">{{ item.tag }}</p>
        <p v-if="item.note" class="note">{{ item.note }}</p>
      </article>
      <p v-else class="status">{{ language === 'tc' ? '未找到這篇速記' : '未找到这篇速记' }}</p>
    </section>
  </main>
</template>

<style scoped>
.shorthand-page { box-sizing: border-box; width: min(100%, 1000px); min-height: 60vh; margin: 0 auto; padding: 32px 24px 80px; }
.panel-head { display: flex; align-items: center; gap: 10px; margin-bottom: 24px; }
.shorthand-search { position: relative; width: min(360px, 100%); }
.shorthand-search input { box-sizing: border-box; width: 100%; height: 36px; padding: 7px 70px 7px 11px; border: 1px solid #cad8cc; border-radius: 8px; background: var(--color-background); color: var(--color-text); outline: none; }
.shorthand-search input:focus { border-color: var(--color-primary); box-shadow: 0 0 0 3px rgba(46, 125, 50, .1); }
.shorthand-search input::-webkit-search-cancel-button { appearance: none; }
.search-clear, .search-submit { position: absolute; top: 50%; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: transparent; cursor: pointer; transform: translateY(-50%); }
.search-clear { right: 35px; color: var(--color-text-light); font-size: 20px; }
.search-submit { right: 4px; }
.search-submit img { width: 17px; height: 17px; opacity: .68; }
.search-clear:hover, .search-submit:hover { background: rgba(46, 125, 50, .08); }
.refresh { display: grid; place-items: center; width: 36px; height: 36px; padding: 8px; border: 1px solid #cad8cc; border-radius: 8px; background: var(--color-background); cursor: pointer; }
.refresh:hover { border-color: var(--color-primary); }
.refresh:disabled { opacity: .5; cursor: default; }
.refresh img { width: 18px; height: 18px; }
.entry-list { display: flex; flex-direction: column; gap: 12px; }
.entry-card { display: flex; align-items: center; min-height: 62px; padding: 16px; border: 1px solid var(--color-border); border-radius: var(--border-radius-md); background: var(--color-background); color: var(--color-text); text-decoration: none; }
.entry-card:hover, .entry-card.selected { border-color: var(--color-primary-light); background: #f7fbf7; }
.entry-card:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.entry-title { min-width: 0; font-weight: 700; line-height: 1.8; overflow-wrap: anywhere; }
.detail { margin-top: 32px; padding: 28px 32px; border: 1px solid var(--color-border); border-radius: var(--border-radius-md); background: var(--color-background); }
.headword { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 16px; row-gap: 4px; font-size: clamp(32px, 4vw, 46px); line-height: 1.45; }
.headword h1 { margin: 0; font-size: inherit; font-weight: 650; line-height: inherit; overflow-wrap: anywhere; }
.headword-arrow { color: var(--color-text-light); font-weight: 400; }
.writing { font-weight: 500; white-space: pre-wrap; overflow-wrap: anywhere; }
.tag { margin: 20px 0 0; color: var(--color-text-light); white-space: pre-wrap; }
.note { margin: 24px 0 0; white-space: pre-wrap; line-height: 1.8; }
.status { color: var(--color-text-secondary, #68736b); }
@media (max-width: 600px) {
  .shorthand-page { padding: 28px 18px 64px; }
  .shorthand-search { flex: 1; }
  .detail { padding: 22px 20px; }
}
</style>
