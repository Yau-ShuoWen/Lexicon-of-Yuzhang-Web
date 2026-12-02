<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {
  getValidatedSearchConfig,
  saveSearchConfig
} from '../../utils/searchConfig.js'

const router = useRouter()
const route = useRoute()
const language = computed(() => route.params.language)
const dialect = computed(() => route.params.dialect)

const hanziInput = ref('')
const maxSearchLength = 50

const normalizeSearchInput = (value) => value.replace(/[\r\n\u2028\u2029]+/g, ' ')
const limitSearchInput = (value) => normalizeSearchInput(value).slice(0, maxSearchLength)

const handleInput = (event) => {
  const normalized = limitSearchInput(event.target.value)
  if (normalized !== event.target.value) event.target.value = normalized
  hanziInput.value = normalized
}

const handlePaste = (event) => {
  const pasted = event.clipboardData?.getData('text/plain')
  if (!pasted || !/[\r\n\u2028\u2029]/.test(pasted)) return

  event.preventDefault()
  const input = event.target
  const start = input.selectionStart
  const end = input.selectionEnd
  const available = maxSearchLength - (input.value.length - (end - start))
  const replacement = normalizeSearchInput(pasted).slice(0, Math.max(0, available))
  input.setRangeText(replacement, start, end, 'end')
  hanziInput.value = input.value
}

const config = getValidatedSearchConfig()

/**
 * 保留旧配置
 */
const tone = ref(config.toneStyle)
const syllable = ref(config.syllableStyle)
const vague = ref(config.vague)

/**
 * 搜索历史
 */
const saveSearchHistory = (query) => {
  try {
    localStorage.setItem(
        'search_history_temp',
        JSON.stringify({
          query,
          timestamp: Date.now(),
          expiresAt: Date.now() + 60 * 1000
        })
    )
  } catch {
  }
}

const loadSearchHistory = () => {
  try {
    const data = localStorage.getItem('search_history_temp')

    if (!data) return ''

    const history = JSON.parse(data)

    if (Date.now() < history.expiresAt) {
      return history.query
    }

    localStorage.removeItem('search_history_temp')
  } catch {
  }

  return ''
}

/**
 * 保存配置
 */
const saveConfig = () => {
  saveSearchConfig({
    toneStyle: tone.value,
    syllableStyle: syllable.value,
    vague: vague.value
  })
}

/**
 * 搜索
 */
const handleSearch = () => {
  const query = hanziInput.value.trim()

  if (!query) return

  saveSearchHistory(query)

  router.push({
    path: `/${language.value}/${dialect.value}/dict/search`,
    query: {
      q: query
    }
  })
}

/**
 * 随机
 */
const handleRandom = () => {
  let draw
  do {
    draw = String(Math.floor(Math.random() * 900) + 100)
  } while (draw === route.query.draw)
  router.push({
    path: `/${language.value}/${dialect.value}/dict/search`,
    query: {
      q: 'random',
      draw
    }
  })
}

const handleSettings = () => {
  router.push(`/${language.value}/${dialect.value}/dict/settings`)
}

/**
 * 历史（预留）
 */
const handleHistory = () => {
  console.log('TODO history')
}

/**
 * 指南（预留）
 */
const handleGuide = () => {
  console.log('TODO guide')
}

onMounted(() => {
  const lastSearch = loadSearchHistory()

  if (lastSearch) {
    hanziInput.value = limitSearchInput(lastSearch)
  }

  saveConfig()
})
</script>

<template>
  <div class="search-bar">

    <div class="search-container ">

      <input
          :value="hanziInput"
          class="search-input"
          :placeholder="$t('search.hint')"
          :maxlength="maxSearchLength"
          type="text"
          @input="handleInput"
          @paste="handlePaste"
          @keydown.enter.prevent="handleSearch"
      />

      <div class="toolbar">

        <div class="toolbar-actions">
          <button class="search-action-btn settings-entry" type="button" :aria-label="$t('nav.settings')" :title="$t('nav.settings')" @click="handleSettings">
            <img src="../../assets/icons/set.svg" alt="" class="toolbar-icon">
          </button>
          <button class="search-action-btn" type="button" :aria-label="$t('search.random')" :title="$t('search.random')" @click="handleRandom">
            <img src="../../assets/icons/random.svg" alt="" class="toolbar-icon">
          </button>
          <button
              class="search-action-btn"
              type="button"
              :aria-label="$t('search.hint')"
              :title="$t('search.hint')"
              @click="handleSearch"
          >
            <img src="../../assets/icons/search.svg" alt="" class="toolbar-icon">
          </button>

        </div>

      </div>

    </div>

  </div>
</template>

<style>
.search-bar {
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
  padding: var(--spacing-md) var(--spacing-md);
}

.search-container {
  position: relative;
  height: 120px;
  display: flex;
  flex-direction: column;
  background: var(--color-background);
  border: 2px solid var(--color-border);
  border-radius: var(--border-radius-lg);
  transition: border-color var(--transition-base),
  box-shadow var(--transition-base);
  overflow: hidden;
}

.search-container:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px rgba(46, 125, 50, 0.2);
}

/* 输入框 */

.search-input {
  display: block;
  width: 100%;
  height: 32px;
  margin-top: 18px;
  border: none;
  outline: none;
  background: transparent;
  font-size: var(--font-size-base);
  padding: 0 18px;
}

/* 底部工具栏 */

.toolbar {
  height: 46px;
  margin-top: auto;
  padding: 0 6px 6px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
}

.toolbar-actions {
  display: flex;
  gap: 4px;
}

.search-action-btn {
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color .2s ease;
}

.search-action-btn:hover {
  background: #e2e6ea;
}

.toolbar-icon {
  width: 22px;
  height: 22px;
}

/* 手机 */

@media (max-width: 576px) {

  .search-bar {
    padding-left: 0;
    padding-right: 0;
  }

  .search-action-btn {
    width: 36px;
    height: 36px;
  }

  .toolbar-icon {
    width: 20px;
    height: 20px;
  }

  .toolbar-actions {
    gap: 2px;
  }
}

</style>
