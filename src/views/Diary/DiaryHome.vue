<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useHead } from '@vueuse/head'
import { useRoute, useRouter } from 'vue-router'
import searchIcon from '../../assets/icons/search.svg'
import refreshIcon from '../../assets/icons/refresh.svg'
import plusIcon from '../../assets/icons/plus-white.svg'
import { User, Connection, View } from '@element-plus/icons-vue'
import './diarySkeleton.css'
import DiaryArchive from './DiaryArchive.vue'
import UnifiedModal from '../../components/Window/UnifiedModal.vue'
import { showError, showSuccess } from '../../services/ToastService.js'
import { getDiaryVisibilityLevel, hasPermission, token } from '../../utils/auth.js'
import {
  createDiary,
  formatDateLabel,
  getDiaryCatalog,
  queryDiaries,
  searchDiaries
} from './diaryApi.js'

const route = useRoute()
const router = useRouter()

const language = computed(() => String(route.params.language || 'sc'))
const dialect = computed(() => String(route.params.dialect || 'lac'))
const diaryLevel = computed(() => getDiaryVisibilityLevel())
const canSelfView = computed(() => diaryLevel.value >= 3)
const canFriendView = computed(() => diaryLevel.value >= 2)
const canStrangerView = computed(() => diaryLevel.value >= 1)
const canEdit = computed(() => hasPermission('diary.edit'))
const viewOptions = computed(() => {
  if (canSelfView.value) {
    return [
      { mode: 'self', label: text.value.self, icon: User },
      { mode: 'friend', label: text.value.friend, icon: Connection },
      { mode: 'stranger', label: text.value.stranger, icon: View }
    ]
  }
  if (canFriendView.value) {
    return [
      { mode: 'friend', label: text.value.friend, icon: Connection },
      { mode: 'stranger', label: text.value.stranger, icon: View }
    ]
  }
  return []
})

const viewMode = computed(() => {
  const raw = String(route.query.view || '').toLowerCase()
  if (raw === 'self' || raw === 'friend' || raw === 'stranger') {
    if (raw === 'self') {
      return canSelfView.value ? raw : (canFriendView.value ? 'friend' : 'stranger')
    }
    if (raw === 'friend') {
      return canFriendView.value ? raw : 'stranger'
    }
    return raw
  }
  return canSelfView.value ? 'self' : (canFriendView.value ? 'friend' : 'stranger')
})

const text = computed(() => (
    language.value === 'tc'
        ? {
          title: '日記',
          list: '日記列表',
          noSummary: '暫無摘要',
          noData: '暫無日記資料',
          view: '視角',
          self: '私人',
          friend: '親友',
          stranger: '公開',
          search: '搜尋日記', searchPlaceholder: '輸入關鍵詞', clearSearch: '清除搜尋', refresh: '重新整理', noSearchResult: '沒有找到相關日記',
          add: '新增日記', create: '建立空白日記', cancel: '取消', date: '日期', dateInput: '手動輸入日期',
          dateHint: '格式：yyyy-mm-dd（也支援 yyyymmdd）', sort: '排序 sort', creating: '建立中……', createSuccess: '日記建立成功',
          invalidDate: '請輸入有效日期（yyyy-mm-dd）', invalidSort: 'sort 必須是大於 0 的整數'
        }
        : {
          title: '日记',
          list: '日记列表',
          noSummary: '暂无摘要',
          noData: '暂无日记资料',
          view: '视角',
          self: '私人',
          friend: '亲友',
          stranger: '公开',
          search: '搜索日记', searchPlaceholder: '输入关键词', clearSearch: '清除搜索', refresh: '刷新日记', noSearchResult: '没有找到相关日记',
          add: '添加日记', create: '创建空白日记', cancel: '取消', date: '日期', dateInput: '手动输入日期',
          dateHint: '格式：yyyy-mm-dd（也支持 yyyymmdd）', sort: '排序 sort', creating: '创建中……', createSuccess: '日记创建成功',
          invalidDate: '请输入有效日期（yyyy-mm-dd）', invalidSort: 'sort 必须是大于 0 的整数'
        }
))

useHead({
  title: () => `${text.value.title}`
})

const loadingCatalog = ref(false)
const loadingList = ref(false)
const showCatalogSkeleton = ref(false)
const showListSkeleton = ref(false)
const listRenderKey = ref(0)

const catalog = ref([])
const listItems = ref([])
const searchInput = ref('')
const refreshSpinCount = ref(0)
const activeSearch = computed(() => String(route.query.q || '').trim())
const showCreateDialog = ref(false)
const creating = ref(false)
const createForm = ref({ date: '', dateText: '', sort: 1 })
let catalogSkeletonTimer = null
let listSkeletonTimer = null

function parseManualDate(value) {
  const normalizedInput = String(value || '').trim().replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1$2$3')
  const match = normalizedInput.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (!match) return ''
  const normalized = `${match[1]}-${match[2]}-${match[3]}`
  const date = new Date(`${normalized}T00:00:00`)
  return !Number.isNaN(date.getTime()) && date.getFullYear() === Number(match[1])
    && date.getMonth() + 1 === Number(match[2]) && date.getDate() === Number(match[3])
    ? normalized : ''
}

function openCreateDialog() {
  const year = String(route.query.year || '')
  const monthNumber = Number(route.query.month)
  const hasValidYearMonth = /^\d{4}$/.test(year)
    && Number.isInteger(monthNumber)
    && monthNumber >= 1
    && monthNumber <= 12
  const today = new Date()
  const defaultYear = hasValidYearMonth ? year : String(today.getFullYear())
  const defaultMonth = hasValidYearMonth ? monthNumber : today.getMonth() + 1
  const dateText = `${defaultYear}-${String(defaultMonth).padStart(2, '0')}-`
  createForm.value = { date: '', dateText, sort: 1 }
  showCreateDialog.value = true
}

function syncCreateDate() {
  createForm.value.dateText = createForm.value.date
}

function syncCreateDateText() {
  const date = parseManualDate(createForm.value.dateText)
  if (date) createForm.value.date = date
}

async function submitCreate() {
  const date = parseManualDate(createForm.value.dateText)
  const sort = Number(createForm.value.sort)
  if (!date) return showError(text.value.invalidDate)
  if (!Number.isInteger(sort) || sort <= 0) return showError(text.value.invalidSort)

  const editorWindow = window.open('', '_blank')
  creating.value = true
  try {
    const created = await createDiary({ date, sort })
    showCreateDialog.value = false
    showSuccess(text.value.createSuccess)
    const editorUrl = router.resolve({
      name: 'DiaryEditor',
      params: { language: language.value, dialect: dialect.value, id: String(created.id) }
    }).href
    if (editorWindow) {
      editorWindow.location.href = editorUrl
    } else {
      window.open(editorUrl, '_blank', 'noopener')
    }
    await Promise.all([loadCatalog(), loadList()])
  } catch (error) {
    if (editorWindow) editorWindow.close()
    console.error(error)
    showError(error.message || text.value.invalidDate)
  } finally {
    creating.value = false
  }
}

const filters = ref({
  year: '',
  month: ''
})

const detailQuery = computed(() => {
  const query = {}
  if (viewMode.value) query.view = viewMode.value
  return query
})

function setView(mode) {
  const nextMode = mode === 'self'
    ? (canSelfView.value ? 'self' : (canFriendView.value ? 'friend' : 'stranger'))
    : mode === 'friend'
      ? (canFriendView.value ? 'friend' : 'stranger')
      : 'stranger'
  router.replace({
    query: {
      ...(route.query.year ? { year: String(route.query.year) } : {}),
      ...(route.query.month ? { month: String(route.query.month) } : {}),
      ...(activeSearch.value ? { q: activeSearch.value } : {}),
      view: nextMode
    }
  })
}

function startCatalogLoading() {
  loadingCatalog.value = true
  showCatalogSkeleton.value = false
  clearTimeout(catalogSkeletonTimer)
  catalogSkeletonTimer = setTimeout(() => {
    if (loadingCatalog.value) {
      showCatalogSkeleton.value = true
    }
  }, 180)
}

function stopCatalogLoading() {
  loadingCatalog.value = false
  showCatalogSkeleton.value = false
  clearTimeout(catalogSkeletonTimer)
}

let catalogSequence = 0
let listSequence = 0
async function loadCatalog(fresh = false) {
  const sequence = ++catalogSequence
  const requestToken = token.value
  startCatalogLoading()
  catalog.value = []
  try {
    const data = await getDiaryCatalog(viewMode.value, fresh)
    if (sequence !== catalogSequence || token.value !== requestToken) return
    catalog.value = data
  } catch (error) {
    if (sequence !== catalogSequence || token.value !== requestToken) return
    console.error(error)
    showError(error.message || '加载目录失败')
    catalog.value = []
  }
  finally {
    if (sequence === catalogSequence) stopCatalogLoading()
  }
}

function startListLoading() {
  loadingList.value = true
  showListSkeleton.value = false
  clearTimeout(listSkeletonTimer)
  listSkeletonTimer = setTimeout(() => {
    if (loadingList.value) {
      showListSkeleton.value = true
    }
  }, 180)
}

function stopListLoading() {
  loadingList.value = false
  showListSkeleton.value = false
  clearTimeout(listSkeletonTimer)
  listRenderKey.value += 1
}

async function loadList(fresh = false) {
  const sequence = ++listSequence
  const requestToken = token.value
  startListLoading()
  listItems.value = []
  try {
    const data = activeSearch.value
      ? await searchDiaries(language.value, activeSearch.value, viewMode.value, fresh)
      : await queryDiaries(language.value, filters.value, viewMode.value, fresh)
    if (sequence !== listSequence || token.value !== requestToken) return
    listItems.value = data
  } catch (error) {
    if (sequence !== listSequence || token.value !== requestToken) return
    console.error(error)
    showError(error.message || '加载日记列表失败')
    listItems.value = []
  }
  finally {
    if (sequence === listSequence) stopListLoading()
  }
}

function syncFiltersFromQuery() {
  filters.value = {
    year: route.query.year ? String(route.query.year) : '',
    month: route.query.month ? String(route.query.month) : ''
  }
  searchInput.value = activeSearch.value
}

function submitSearch() {
  const keyword = searchInput.value.trim()
  if (!keyword) {
    clearSearch()
    return
  }
  router.replace({
    query: {
      q: keyword,
      view: viewMode.value
    }
  })
}

function clearSearch() {
  searchInput.value = ''
  router.replace({
    query: {
      ...(filters.value.year ? { year: filters.value.year } : {}),
      ...(filters.value.month ? { month: filters.value.month } : {}),
      view: viewMode.value
    }
  })
}

async function loadPage(fresh = false) {
  syncFiltersFromQuery()
  await Promise.all([loadCatalog(fresh), loadList(fresh)])
}

function refreshPage() {
  refreshSpinCount.value += 1
  loadPage(true)
}

// 标记本页主动推送的 query（由归档点击触发），避免 watcher 重复整页刷新
let skipNextWatch = false

// 点击归档的某年某月：筛选并刷新左侧列表，同时把筛选同步到 URL；
// 再次点击当前月份则清除筛选，URL 回到不带年份/月份的形式
async function applyArchive({ year, month }) {
  searchInput.value = ''
  if (filters.value.year === year && filters.value.month === month) {
    filters.value.year = ''
    filters.value.month = ''
  } else {
    filters.value.year = year
    filters.value.month = month
  }

  // 生成归档 URL：?year=2026&month=7（无筛选时为空 query）
  const query = {}
  if (filters.value.year) query.year = filters.value.year
  if (filters.value.month) query.month = filters.value.month
  if (viewMode.value) query.view = viewMode.value

  skipNextWatch = true
  await router.replace({ query })
  await loadList()
}

function getDetailHref(item) {
  if (!item) return '#'

  if (item.id === null || item.id === undefined) return '#'

  return router.resolve({
    name: 'DiaryDetail',
    params: {
      language: language.value,
      dialect: dialect.value,
      id: String(item.id)
    },
    query: detailQuery.value
  }).href
}

function openDetail(item) {
  if (!item) return

  if (item.id === null || item.id === undefined) return

  router.push({
    name: 'DiaryDetail',
    params: {
      language: language.value,
      dialect: dialect.value,
      id: String(item.id)
    },
    query: detailQuery.value
  })
}

watch(
  () => [
    language.value,
    token.value,
    viewMode.value,
    route.query.year,
    route.query.month,
    route.query.q
  ],
  () => {
    // 本页通过归档点击主动推送的 query：列表已在 applyArchive 中刷新，跳过整页重载
    if (skipNextWatch) {
      skipNextWatch = false
      return
    }
    loadPage()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  catalogSequence += 1
  listSequence += 1
  clearTimeout(catalogSkeletonTimer)
  clearTimeout(listSkeletonTimer)
})
</script>

<template>
  <div class="broaden-layout diary-page">
    <div class="diary-layout">
      <aside class="sidebar">
        <DiaryArchive
            :language="language"
            :catalog="catalog"
            :loading="showCatalogSkeleton"
            :active-year="filters.year"
            :active-month="filters.month"
            @select="applyArchive"
        />
      </aside>

      <section class="content">

        <div class="panel-head">
          <form id="diary-search-form" class="diary-search" role="search" @submit.prevent="submitSearch">
            <input
              v-model="searchInput"
              class="diary-search__input"
              type="search"
              maxlength="100"
              :placeholder="text.searchPlaceholder"
              :aria-label="text.search"
            />
            <button
              v-if="activeSearch"
              class="diary-search__clear"
              type="button"
              :aria-label="text.clearSearch"
              :title="text.clearSearch"
              @click="clearSearch"
            >×</button>
          </form>
          <div class="diary-toolbar">
            <div v-if="viewOptions.length" class="view-switch" :aria-label="text.view">
              <div
                  class="view-switch__track"
                  :class="`is-${viewOptions.length}`"
              >
                <button
                    v-for="option in viewOptions"
                    :key="option.mode"
                    class="view-switch__option"
                    :class="{ active: viewMode === option.mode }"
                    @click="setView(option.mode)"
                >
                  <component :is="option.icon" class="view-switch__icon" aria-hidden="true" />
                  {{ option.label }}
                </button>
              </div>
            </div>
            <div class="diary-actions">
              <button v-if="canEdit" class="diary-action diary-add-button" type="button" :title="text.add" :aria-label="text.add" @click="openCreateDialog">
                <img :src="plusIcon" alt="" aria-hidden="true" />
              </button>
              <button class="diary-action" type="button" :title="text.refresh" :aria-label="text.refresh" :disabled="loadingCatalog || loadingList" @click="refreshPage">
                <span :key="refreshSpinCount" class="diary-refresh-icon" :class="{ 'is-spinning': refreshSpinCount > 0 }" aria-hidden="true">
                  <img :src="refreshIcon" alt="" />
                </span>
              </button>
              <button class="diary-action" type="submit" form="diary-search-form" :title="text.search" :aria-label="text.search">
                <img :src="searchIcon" alt="" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <section class="panel">
          <div v-if="showListSkeleton" class="diary-skeleton" aria-hidden="true">
            <div v-for="index in 5" :key="index" class="diary-skeleton__card">
              <div class="diary-skeleton__line diary-skeleton__line--summary diary-skeleton-shimmer" />
              <div class="diary-skeleton__line diary-skeleton__line--date diary-skeleton-shimmer" />
            </div>
          </div>

          <div
            v-else-if="listItems.length"
            :key="listRenderKey"
            class="card-list"
            :class="{ 'is-loading': loadingList }"
          >
            <article
                v-for="item in listItems"
                :key="item.id ?? item.date"
                class="diary-card recent-item"
            >
              <a
                  :href="getDetailHref(item)"
                  target="_blank"
                  rel="noopener"
                  class="diary-card__link"
              >
                <div class="diary-card__top">
                  <div
                      class="diary-card__summary"
                      v-formatted-text="item.intro || text.noSummary"
                  />

                  <div class="diary-card__date">
                    {{ formatDateLabel(item.date) }}
                  </div>
                </div>
              </a>
            </article>
          </div>

          <div v-else class="empty-box" v-formatted-text="activeSearch ? text.noSearchResult : text.noData"/>
        </section>
      </section>
    </div>

    <UnifiedModal
      v-model="showCreateDialog"
      :title="text.create"
      size="small"
      :busy="creating"
    >
      <form id="diary-create-form" class="diary-create-form" @submit.prevent="submitCreate">
        <label>
          <span>{{ text.date }}</span>
          <input v-model="createForm.date" class="ordinary-input" type="date" required @change="syncCreateDate" />
        </label>
        <label>
          <span>{{ text.dateInput }}</span>
          <input v-model="createForm.dateText" class="ordinary-input" type="text" inputmode="numeric" maxlength="10" placeholder="yyyy-mm-dd" required @input="syncCreateDateText" />
          <small>{{ text.dateHint }}</small>
        </label>
        <label>
          <span>{{ text.sort }}</span>
          <input v-model.number="createForm.sort" class="ordinary-input" type="number" min="1" step="1" required />
        </label>
      </form>

      <template #footer>
        <button class="dev-normal-button dev-btn-small" type="button" :disabled="creating" @click="showCreateDialog = false">{{ text.cancel }}</button>
        <button class="dev-add-btn dev-btn-small" type="submit" form="diary-create-form" :disabled="creating">{{ creating ? text.creating : text.create }}</button>
      </template>
    </UnifiedModal>
  </div>
</template>

<style scoped>
.diary-page {
  padding-top: 20px;
  padding-bottom: 32px;
}

.diary-search { position: relative; width: 100%; }
.diary-search__input { box-sizing: border-box; display: block; width: 100%; height: 66px; padding: 14px 42px 14px 18px; border: 0; color: var(--color-text); background: transparent; outline: none; font-size: var(--font-size-base); }
.diary-search__input::-webkit-search-cancel-button { appearance: none; }
.diary-search__clear { position: absolute; top: 50%; right: 8px; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: transparent; cursor: pointer; transform: translateY(-50%); color: var(--color-text-light); font-size: 20px; line-height: 1; }
.diary-search__clear:hover { color: var(--color-primary-dark); background: rgba(46, 125, 50, .08); }
.diary-toolbar { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 12px; }
.diary-actions { display: flex; align-items: center; gap: 4px; margin-left: auto; }
.diary-action { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 10px; background: transparent; cursor: pointer; }
.diary-action:hover { background: #e2e6ea; }
.diary-action:disabled { opacity: .5; cursor: default; }
.diary-action img { width: 22px; height: 22px; }
.diary-refresh-icon { display: grid; place-items: center; }
.diary-refresh-icon.is-spinning img { transform-origin: 50% 50%; animation: diary-refresh-spin .8s cubic-bezier(.16, .82, .28, 1) both; }
@keyframes diary-refresh-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .diary-refresh-icon.is-spinning img { animation: none; } }
.diary-add-button img { filter: brightness(0); opacity: .75; }
.diary-create-form { display: grid; gap: 14px; }
.diary-create-form label { display: flex; flex-direction: column; gap: 7px; color: var(--color-text); font-size: .84rem; font-weight: 600; }
.diary-create-form small { color: var(--color-text-light); font-weight: 400; }
.diary-create-form .ordinary-input { box-sizing: border-box; width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid #cad8cc; border-radius: 8px; outline: none; }
.diary-create-form .ordinary-input:focus { border-color: var(--color-primary); box-shadow: 0 0 0 3px rgba(46, 125, 50, .1); }

.diary-layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 18px;
  align-items: stretch;
}

/*
 * 桌面端新布局：整页锁定为视口高度（扣除固定导航栏高度），
 * 内容列与归档边栏各自独立滚动，归档栏是固定区域，完全不会随页面滑动。
 * 窄屏（<=900px）仍回退为下方原有的单列堆叠布局。
 */
@media (min-width: 901px) {
  .diary-page {
    box-sizing: border-box;
    height: calc(100vh - var(--header-height) - 24px);
    height: calc(100dvh - var(--header-height) - 24px);
    padding-bottom: 10px;
  }

  .diary-layout {
    height: 100%;
    overflow: hidden;
    /* 关键：单行锁定为容器高度（minmax(0,1fr) 允许收缩），
       否则 auto 行会按内容高度撑开，列内容超出视口被裁剪 */
    grid-template-rows: minmax(0, 1fr);
  }

  .content {
    min-height: 0;
    overflow-y: auto;
    /* 隐藏滚动条 */
    scrollbar-width: none; /* Firefox */
    -ms-overflow-style: none; /* IE/Edge */
  }

  /* 归档面板自身负责滚动，外层不能再裁切它的悬停阴影 */
  .sidebar {
    padding:10px;
    min-height: 0;
    overflow: visible;
  }

  .content::-webkit-scrollbar {
    display: none; /* Chrome/Safari */
  }

  /* 面板边框固定占满所在列，内部内容独立滚动 */
  .panel {
    height: 100%;
    overflow-y: auto;
    /* 隐藏滚动条 */
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  .panel::-webkit-scrollbar {
    display: none;
  }
}

.sidebar,
.content {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.panel {
  background: transparent;/*var(--color-background);*/
  /*border: 1px solid var(--color-border);*/
  /*border-radius: var(--border-radius-xl);*/
  /* 给卡片 hover 阴影留出空间，避免被 panel 的滚动边界裁切 */
  padding: 12px 13px 18px;
  /*box-shadow: var(--shadow-sm);*/
  transition: box-shadow var(--transition-base), border-color var(--transition-base);
}
/*
.panel:hover {
  box-shadow: var(--shadow-md);
  border-color: var(--color-primary-light);
}*/

.panel-head {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  margin:10px 10px 0px ;
  border: 2px solid var(--color-border);
  border-radius: var(--border-radius-lg);
  background: var(--color-background);
  transition: border-color var(--transition-base), box-shadow var(--transition-base);
}
.panel-head:focus-within { border-color: var(--color-primary); box-shadow: 0 0 0 2px rgba(46, 125, 50, .2); }
.diary-toolbar { padding: 0 6px 6px 12px; box-sizing: border-box; }

.view-switch {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
}

.view-switch__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-light);
}

.view-switch__track {
  display: inline-grid;
  align-items: center;
  gap: 8px;
}

.view-switch__track.is-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.view-switch__track.is-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.view-switch__option {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid transparent;
  background: var(--color-background);
  color: var(--color-text-light);
  min-width: 76px;
  padding: 7px 12px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: color .15s ease, background .15s ease;
}

.view-switch__option.active {
  color: var(--color-primary-dark);
  background: #eaf4e9;
}
.view-switch__icon { width: 16px; height: 16px; }

.view-switch__option:hover {
  color: var(--color-primary-dark);
}

.view-switch__option.active:hover { color: var(--color-primary-dark); }

.card-list.is-loading {
  opacity: 0.72;
  transition: opacity 0.18s ease;
}

.card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  opacity: 0;
  animation: diaryRiseIn 0.42s ease 0.04s both;
}

.diary-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.diary-skeleton__card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-radius: var(--border-radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-background);
}

.diary-skeleton__line {
  border-radius: 4px;
}

.diary-skeleton__line--summary {
  width: 55%;
  height: 18px;
}

.diary-skeleton__line--date {
  width: 112px;
  height: 20px;
  flex: none;
}

@keyframes diaryRiseIn {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.diary-card {
  background: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--border-radius-md);
  padding: 16px;
  transition: background-color .16s ease, border-color .16s ease;
}

.diary-card:hover {
  background: #f7fbf7;
  border-color: var(--color-primary-light);
}

.diary-card:focus-within {
  border-color: var(--color-primary);
}

.diary-card__top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  margin-top: 0px;
  margin-bottom: 0px;
}

.diary-card__date {
  font-size: 20px;
  font-weight: 600;
  color: var(--color-primary-dark);
  flex-shrink: 0
}

.diary-card__link {
  display: block;
  color: inherit;
  text-decoration: none;
  width: 100%;
  height: 100%;
}

.diary-card__summary {
  margin: 0;
  color: var(--color-text);
  font-weight: bold;
  line-height: 1.8;
}

.empty-box {
  color: var(--color-text-light);
  line-height: 1.7;
}

@media (max-width: 800px) {
  .diary-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 500px) {
  .diary-toolbar { flex-wrap: wrap; }
  .diary-actions { margin-left: auto; }
  .diary-skeleton__card { flex-direction: column; align-items: stretch; }
  .diary-skeleton__line--date { align-self: flex-end; }
  .diary-card__top {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .diary-card__date {
    font-size: 16px;
    align-self: flex-end;
  }
}
</style>
