<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { request } from '../../services/request.js'

const route = useRoute()
const language = computed(() => route.params.language === 'tc' ? 'tc' : 'sc')
const base = computed(() => `/${route.params.language}/${route.params.dialect}/ysw/shorthand`)
const itemId = computed(() => route.params.id)
const items = ref([])
const item = ref(null)
const loading = ref(false)
const error = ref('')

watch(itemId, async (id, _, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  loading.value = true
  error.value = ''
  item.value = null
  try {
    const result = await request(id ? `/api/personal/shorthand/${id}` : '/api/personal/shorthand')
    if (active) {
      if (id) item.value = result
      else items.value = result || []
    }
  } catch (e) { if (active) error.value = e.message }
  finally { if (active) loading.value = false }
}, { immediate: true })
</script>

<template>
  <main class="shorthand-page" :class="{ 'shorthand-page--list': !itemId }">
    <router-link v-if="itemId" class="back" :to="base">{{ language === 'tc' ? '返回速記' : '返回速记' }}</router-link>
    <p v-if="loading" class="status">{{ language === 'tc' ? '載入中…' : '加载中…' }}</p>
    <p v-else-if="error" class="status">{{ error }}</p>
    <template v-else-if="itemId">
      <article v-if="item" class="entry">
        <h1>{{ item.title }}</h1>
        <div class="writing">{{ item.writing }}</div>
        <p v-if="item.note" class="note">{{ item.note }}</p>
      </article>
      <p v-else class="status">{{ language === 'tc' ? '未找到這篇速記' : '未找到这篇速记' }}</p>
    </template>
    <template v-else>
      <h1 class="list-title">{{ language === 'tc' ? '速記' : '速记' }}</h1>
      <div v-if="items.length" class="entry-list">
        <router-link v-for="entry in items" :key="entry.id" class="entry-link" :to="`${base}/${entry.id}`"><span>{{ entry.title }}</span></router-link>
      </div>
      <p v-else class="status">{{ language === 'tc' ? '暫無速記' : '暂无速记' }}</p>
    </template>
  </main>
</template>

<style scoped>
.shorthand-page { max-width: 760px; min-height: 60vh; margin: 0 auto; padding: 52px 24px 80px; }
h1 { margin: 0 0 28px; font-size: 28px; font-weight: 650; line-height: 1.4; }
.shorthand-page--list { box-sizing: border-box; width: min(100%, 860px); padding-top: clamp(48px, 8vw, 92px); }
.list-title { margin-bottom: 42px; color: var(--color-text); font-size: clamp(30px, 4vw, 42px); font-weight: 650; letter-spacing: .04em; }
.entry-list { border-top: 1px solid #ccd8cf; }
.entry-link { display: flex; align-items: center; min-height: 76px; padding: 16px 4px; border-bottom: 1px solid #dce5dc; color: var(--color-text); font-size: clamp(18px, 2.2vw, 21px); font-weight: 500; line-height: 1.55; text-decoration: none; transition: color .15s, padding-left .15s; }
.entry-link span { overflow-wrap: anywhere; }
.entry-link:hover { padding-left: 12px; color: #287442; }
.entry-link:focus-visible { outline: 2px solid #287442; outline-offset: -2px; color: #287442; }
.back:hover { color: #287442; }
.back { display: inline-block; margin-bottom: 30px; color: #287442; text-decoration: none; }
.writing { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.9; }
.note { margin-top: 32px; color: var(--color-text-secondary, #68736b); white-space: pre-wrap; }
.status { color: var(--color-text-secondary, #68736b); }
@media (max-width: 600px) {
  .shorthand-page--list { padding: 44px 20px 64px; }
  .list-title { margin-bottom: 30px; }
  .entry-link { min-height: 66px; padding-block: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .entry-link { transition: none; }
}
</style>
