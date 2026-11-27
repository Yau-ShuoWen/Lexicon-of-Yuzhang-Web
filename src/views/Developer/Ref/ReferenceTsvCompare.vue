<script setup>
import { ref, watch } from 'vue'
import { request } from '../../../services/request.js'
import { showError } from '../../../services/ToastService.js'

const props = defineProps({fromId: {type: String, required: true}, toId: {type: String, required: true}})
const base = '/api/admin/reference-tsv/compare'
const result = ref(null)
const loading = ref(false)
const type = ref('changes')
const searchText = ref('')
const query = ref('')
const page = ref(1)
let requestNumber = 0

const categories = [
  {value: 'all', label: '全部'},
  {value: 'changes', label: '全部差异'},
  {value: 'modified', label: '修改'},
  {value: 'added', label: '新增'},
  {value: 'removed', label: '移除'},
  {value: 'unchanged', label: '未变化'},
]
const labels = Object.fromEntries(categories.map(item => [item.value, item.label]))
const shortLabels = {modified: '修改', added: '新增', removed: '移除', unchanged: '相同'}

watch(() => [props.fromId, props.toId], () => {
  resetComparison()
  if (props.fromId && props.toId) compare()
}, {immediate: true})

async function compare() {
  if (!props.fromId || !props.toId || props.fromId === props.toId) {
    showError('请选择两个不同版本')
    return
  }
  const current = ++requestNumber
  loading.value = true
  try {
    const params = new URLSearchParams({from: props.fromId, to: props.toId,
      type: type.value, query: query.value, size: '100'})
    const response = await request(`${base}?${params}&page=${page.value}`)
    if (current === requestNumber) result.value = response
  } catch (error) {
    if (current === requestNumber) showError(`比较失败：${error.message}`)
  } finally {
    if (current === requestNumber) loading.value = false
  }
}

function resetComparison() {
  result.value = null
  requestNumber++
  loading.value = false
  type.value = 'changes'
  query.value = ''
  searchText.value = ''
  page.value = 1
}

function selectType(value) {
  type.value = value
  page.value = 1
  compare()
}

function search() {
  query.value = searchText.value.trim()
  page.value = 1
  compare()
}

function changePage(next) {
  page.value = next
  compare()
}

function countFor(value) {
  const counts = result.value?.counts || {}
  if (value === 'all') return Object.values(counts).reduce((sum, count) => sum + count, 0)
  if (value === 'changes') return Object.entries(counts).reduce((sum, [key, count]) => sum + (key === 'unchanged' ? 0 : count), 0)
  return counts[value] || 0
}

function displayValuesOf(rows, column, name) {
  return rows.map(row => {
    const value = row.values[column]
    if (!value) return '（空）'
    if (name === '国际音标') return `[-${value}]`
    return ['方言拼音', '汉语拼音', '官话拼音'].includes(name) ? `[${value}]` : value
  }).join('、')
}

function hasChange(item, column) {
  return item.before.length && item.after.length && item.changedColumns.includes(result.value.columns[column])
}

function lineNumbers(rows) {
  return rows.map(row => row.line).join('、')
}
</script>

<template>
  <div class="compare-panel">
    <p v-if="loading" class="hint">正在比较版本…</p>

    <template v-if="result">
      <div class="filters">
        <button v-for="item in categories" :key="item.value" :class="{active: type === item.value}"
                :disabled="loading" @click="selectType(item.value)">{{ item.label }} {{ countFor(item.value) }}</button>
        <input v-model="searchText" type="search" placeholder="在差异中查找文字" @keyup.enter="search" />
        <button class="primary" :disabled="loading" @click="search">查询</button>
      </div>
      <p v-if="!loading && !result.items.length" class="hint">这一类没有符合条件的记录。</p>
      <div v-loading="loading" class="table-area">
        <table v-if="result.items.length" class="diff-table">
          <thead>
            <tr><th class="type-column">差异</th><th class="line-column">行号</th><th v-for="name in result.columns" :key="name">{{ name }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in result.items" :key="index" :class="`row--${item.type}`">
              <th class="type-cell"><span class="status" :class="`status--${item.type}`" :title="labels[item.type]">{{ shortLabels[item.type] }}</span></th>
              <td class="line-cell">
                <span v-if="item.before.length && (!item.after.length || lineNumbers(item.before) !== lineNumbers(item.after))">旧 {{ lineNumbers(item.before) }}</span>
                <span v-if="item.after.length && (!item.before.length || lineNumbers(item.before) !== lineNumbers(item.after))">新 {{ lineNumbers(item.after) }}</span>
                <span v-if="item.before.length && item.after.length && lineNumbers(item.before) === lineNumbers(item.after)">{{ lineNumbers(item.before) }}</span>
              </td>
              <td v-for="(name, cell) in result.columns" :key="name" :class="{'changed-cell': hasChange(item, cell)}">
                <template v-if="hasChange(item, cell)">
                  <span class="before-value" v-formatted-text="`− ${displayValuesOf(item.before, cell, name)}`"></span>
                  <span class="after-value" v-formatted-text="`＋ ${displayValuesOf(item.after, cell, name)}`"></span>
                </template>
                <span v-else-if="item.after.length" v-formatted-text="displayValuesOf(item.after, cell, name)"></span>
                <span v-else v-formatted-text="displayValuesOf(item.before, cell, name)"></span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="result.total > 100" class="page-controls">
        <button :disabled="loading || page === 1" @click="changePage(page - 1)">上一页</button>
        <span>{{ page }} / {{ Math.ceil(result.total / 100) }}</span>
        <button :disabled="loading || page * 100 >= result.total" @click="changePage(page + 1)">下一页</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hint { color: var(--el-text-color-secondary, #66736b); font-size: .9rem; }
.filters { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
select, input { min-height: 36px; padding: 7px; border: 1px solid #ccd9ce; border-radius: 7px; max-width: 100%; }
button { padding: 8px 14px; border: 1px solid #9bb8a1; border-radius: 7px; background: white; color: #2d6840; cursor: pointer; }
button.primary, .filters button.active { background: #397a48; border-color: #397a48; color: white; }
button:disabled { opacity: .5; cursor: default; }
.filters { margin: 16px 0; }
.filters input { min-width: 200px; }
.page-controls { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 14px; }
.status { display: inline-block; padding: 3px 5px; border-radius: 6px; background: #edf5ee; color: #386e44; font-size: .78rem; font-weight: 500; white-space: nowrap; }
.status--removed { background: #fae8e8; color: #a43f3f; }
.status--added { background: #e6f2e9; color: #2c7540; }
.table-area { width: 100%; min-width: 0; margin-top: 14px; }
.diff-table { border-collapse: collapse; width: 100%; table-layout: fixed; }
.diff-table th, .diff-table td { border: 1px solid #e0e7e1; padding: 7px 5px; text-align: left; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; }
.diff-table thead th { background: #f3f7f3; }
.diff-table tbody th { font-weight: normal; }
.diff-table .type-column { width: 52px; }
.diff-table .line-column { width: 68px; }
.diff-table .row--added { background: #f1faf3; }
.diff-table .row--removed { background: #fff3f3; }
.diff-table .changed-cell { background: #fff9e9; }
.line-cell { color: #66736b; font-size: .78rem; }
.line-cell span { display: block; }
.before-value, .after-value { display: block; }
.before-value { color: #a43f3f; text-decoration: line-through; }
.after-value { color: #24723b; }
</style>
