<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { request } from '../../../services/request.js'
import { showError, showSuccess } from '../../../services/ToastService.js'
import { confirm } from '../../../services/confirmService.js'
import ReferenceTsvCompare from './ReferenceTsvCompare.vue'
import HorizontalTabs from '../../../components/Layout/HorizontalTabs.vue'
import HanziCreator from '../Hanzi/HanziCreator.vue'
import eyeIcon from '../../../assets/icons/eye-open.svg'
import filterIcon from '../../../assets/icons/import-filter.svg'
import sortIcon from '../../../assets/icons/import-sort.svg'
import arrowUpIcon from '../../../assets/icons/import-arrow-up.svg'
import arrowDownIcon from '../../../assets/icons/import-arrow-down.svg'
import bindIcon from '../../../assets/icons/import-bind.svg'
import uploadIcon from '../../../assets/icons/import-upload.svg'
import detailArrowRight from '../../../assets/icons/to-right.svg'
import detailArrowDown from '../../../assets/icons/to-down.svg'
import compareIcon from '../../../assets/icons/git-branch.svg'
import { attachTableScrollShadow } from '../../../utils/richText/tableScrollShadow.js'

const base = '/api/admin/reference-tsv/versions'
const route = useRoute()
const router = useRouter()
const versions = ref([])
const selectedId = ref('')
const file = ref(null)
const fileInput = ref(null)
const uploadName = ref('')
const dragging = ref(false)
const busyId = ref('')
const editingId = ref('')
const editingName = ref('')
const expandedVersionIds = ref(new Set())
function toggleVersionDetails(id) {
  const next = new Set(expandedVersionIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedVersionIds.value = next
}
const uploading = ref(false)
const loading = ref(false)
const auditing = ref(false)
const audit = ref(null)
const auditVersionId = ref('')
const table = ref({ columns: [], rows: [], total: 0 })
const classification = ref(null)
const classifiedVersionId = ref('')
const column = ref('all')
const classFilter = ref('all')
const auditFilter = ref('all')
const showOriginalTable = ref(false)
const bindOriginalRows = ref(true)
const tableFrame = ref(null)
const tableScroll = ref(null)
let detachTableScrollShadow = null
const tabNames = ['data', 'create', 'source']
const activeTab = ref(['upload', 'compare', 'versions'].includes(route.params.tab) ? 'source' : tabNames.includes(route.params.tab) ? route.params.tab : 'data')
const pageTabs = [
  {value: 'data', label: '汉字数据'},
  {value: 'create', label: '新增汉字'},
  {value: 'source', label: '源文件'},
]
const comparedVersionIds = ref([])
const comparedVersions = computed(() => comparedVersionIds.value
  .map(id => versions.value.find(item => item.id === id)).filter(Boolean)
  .sort((a, b) => new Date(a.uploadedAt) - new Date(b.uploadedAt)))
function toggleComparedVersion(id) {
  comparedVersionIds.value = comparedVersionIds.value.includes(id)
    ? comparedVersionIds.value.filter(value => value !== id)
    : [...comparedVersionIds.value.slice(-1), id]
}
const searchText = ref('')
const query = ref('')
const page = ref(1)
const pageSize = ref(50)
const appendedPages = ref(1)
const columnFilters = ref({})
const openColumnFilter = ref('')
const filterSearch = ref('')
const filterPosition = ref({top: 0, left: 0})
const filterPopup = ref(null)
const sortColumn = ref('')
const sortDirection = ref('asc')
const selectedCharacters = ref(new Set())
const importing = ref(false)
const eligibleRows = computed(() => table.value.rows.filter(group => group.general && missing(group)))
let dragSelection = null
const selectedVersion = computed(() => versions.value.find(item => item.id === selectedId.value))
const hiddenColumns = new Set(['词汇属性', '对应官话词', '官话拼音', '词频', '同义词'])
const visibleColumns = computed(() => table.value.columns
  .map((name, index) => ({name, index}))
  .filter(item => !hiddenColumns.has(item.name)))
const columnValues = computed(() => {
  const index = classification.value?.columns.indexOf(openColumnFilter.value) ?? -1
  if (index < 0) return []
  const counts = new Map()
  for (const row of classification.value?.rows || []) {
    const value = String(row.values[index] || '')
    counts.set(value, (counts.get(value) || 0) + 1)
  }
  return [...counts].map(([value, count]) => ({value, count}))
    .sort((a, b) => a.value.localeCompare(b.value, 'zh-CN', {numeric: true}))
})
const filteredColumnValues = computed(() => columnValues.value
  .filter(item => item.value.includes(filterSearch.value.trim())))
function closeFilterOnOutside(event) {
  if (!openColumnFilter.value) return
  if (filterPopup.value?.contains(event.target) || event.target.closest?.('.column-filter-button')) return
  openColumnFilter.value = ''
}
function toggleColumnFilter(name, event) {
  if (openColumnFilter.value !== name) {
    const rect = event.currentTarget.getBoundingClientRect()
    filterPosition.value = {top: Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 360)),
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 268))}
  }
  openColumnFilter.value = openColumnFilter.value === name ? '' : name
  filterSearch.value = ''
}
function toggleColumnValue(name, value) {
  const current = columnFilters.value[name] || []
  const next = current.includes(value) ? current.filter(item => item !== value) : [...current, value]
  columnFilters.value = {...columnFilters.value, [name]: next}
  resetPage()
}
function clearColumnFilter(name) {
  columnFilters.value = {...columnFilters.value, [name]: []}
  resetPage()
}
function selectColumnValues(name, invert = false) {
  const current = new Set(columnFilters.value[name] || [])
  for (const item of filteredColumnValues.value) {
    if (invert && current.has(item.value)) current.delete(item.value)
    else current.add(item.value)
  }
  columnFilters.value = {...columnFilters.value, [name]: [...current]}
  resetPage()
}
const groupedRows = computed(() => {
  const groups = new Map()
  for (const row of classification.value?.rows || []) {
    const character = row.values[0]
    if (!groups.has(character)) groups.set(character, {
      character, lines: [], rows: [], general: row.general, reasons: row.reasons,
      mandarinReadings: row.mandarinReadings || [],
      formRelations: row.formRelations || [], values: []
    })
    const group = groups.get(character)
    group.lines.push(row.line)
    group.rows.push(row)
  }
  for (const group of groups.values())
    group.values = classification.value.columns.map((_, index) =>
      [...new Set(group.rows.map(row => row.values[index]).filter(Boolean))])
  return [...groups.values()]
})
watch(() => route.params.tab, tab => {
  activeTab.value = ['upload', 'compare', 'versions'].includes(tab) ? 'source' : tabNames.includes(tab) ? tab : 'data'
  showOriginalTable.value = activeTab.value === 'source'
  if (['upload', 'compare', 'versions'].includes(tab)) router.replace({name: 'ReferenceTsvManager', params: {...route.params, tab: 'source'}})
}, {immediate: true})
watch(activeTab, tab => {
  showOriginalTable.value = tab === 'source'
  column.value = 'all'
  classFilter.value = 'all'
  auditFilter.value = 'all'
  searchText.value = ''
  query.value = ''
  columnFilters.value = {}
  sortColumn.value = ''
  openColumnFilter.value = ''
  page.value = 1
  appendedPages.value = 1
  if (classification.value) updateTable()
  if (route.params.tab !== tab) router.push({name: 'ReferenceTsvManager', params: {...route.params, tab}})
})
watch([tableFrame, tableScroll, showOriginalTable], () => {
  detachTableScrollShadow?.()
  detachTableScrollShadow = tableFrame.value && tableScroll.value
    ? attachTableScrollShadow(tableFrame.value, tableScroll.value) : null
}, {flush: 'post'})
const auditLookup = computed(() => {
  const missingLines = new Set()
  const readingsByLine = new Map()
  const formsByCharacter = new Map()
  const surplusByCharacter = new Map()
  if (!audit.value || auditVersionId.value !== selectedId.value)
    return {missingLines, readingsByLine, formsByCharacter, surplusByCharacter}

  audit.value.missingData.forEach(item => missingLines.add(item.line))
  audit.value.readingMismatches.forEach(item => {
    const items = readingsByLine.get(item.line) || []
    items.push(item)
    readingsByLine.set(item.line, items)
  })
  audit.value.formMismatches.forEach(item => {
    const characters = new Set([item.simplified, ...item.expectedTraditional, ...item.actualTraditional])
    characters.forEach(character => {
      const items = formsByCharacter.get(character) || []
      items.push(item)
      formsByCharacter.set(character, items)
    })
  })
  audit.value.backendSurplus?.forEach(item => {
    const items = surplusByCharacter.get(item.character) || []
    items.push(item)
    surplusByCharacter.set(item.character, items)
  })
  return {missingLines, readingsByLine, formsByCharacter, surplusByCharacter}
})

function auditForRow(row) {
  if (!audit.value || auditVersionId.value !== selectedId.value) return {missing: false, readings: [], forms: []}
  const character = row.values[0]
  return {
    missing: auditLookup.value.missingLines.has(row.line),
    readings: auditLookup.value.readingsByLine.get(row.line) || [],
    forms: auditLookup.value.formsByCharacter.get(character) || []
  }
}

function matchesAuditFilter(group) {
  if (auditFilter.value === 'all') return true
  if (!audit.value || auditVersionId.value !== selectedId.value) return false
  const statuses = group.rows.map(auditForRow)
  if (auditFilter.value === 'available') return statuses.some(status => !status.missing)
  if (auditFilter.value === 'missing') return statuses.every(status => status.missing)
  if (auditFilter.value === 'reading') return statuses.some(status => status.readings.length)
    || surplus(group).length > 0
  if (auditFilter.value === 'surplus') return surplus(group).length > 0
  if (auditFilter.value === 'form') return statuses.some(status => status.forms.length)
  if (auditFilter.value === 'normal') return !surplus(group).length
    && statuses.every(status => !status.missing && !status.readings.length && !status.forms.length)
  return true
}

function uniqueIssues(group, key) {
  return [...new Map(group.rows.flatMap(row => auditForRow(row)[key])
    .map(item => [key === 'forms' ? item.simplified : item.line, item])).values()]
}

function missing(group) {
  return group.rows.every(row => auditForRow(row).missing)
}

function surplus(group) {
  return auditLookup.value.surplusByCharacter.get(group.character) || []
}

function editLink(id) {
  return {name: 'HanziEditor', params: {language: route.params.language, dialect: route.params.dialect, id}}
}

function missingReading(group, value, field) {
  return uniqueIssues(group, 'readings').some(item =>
    item[field] === value && (item.reason.includes(field === 'dialectPinyin' ? '方言拼音' : '汉语拼音')
      || item.reason.includes('格式无法识别')))
}

function mandarinMatched(group, value) {
  return group.mandarinReadings.includes(value.trim())
}

function matchesClassFilter(group) {
  const value = classFilter.value
  if (value === 'all') return true
  if (value === 'general') return group.general
  if (value === 'special') return !group.general
  if (value === 'dialect-multiple') return group.values[2].length > 1
  if (value === 'mandarin-multiple') return group.mandarinReadings.length > 1
  if (value === 'forms') return group.reasons.includes('简繁非一一对应')
  if (value === 'synonym') return group.reasons.includes('存在同义词')
  if (value === 'marker') return group.reasons.includes('存在新旧标记')
  if (value === 'mandarin-missing') return group.reasons.includes('普通话读音未收录')
  if (value === 'mandarin-unmatched') return group.reasons.includes('普通话读音未对应')
  if (value === 'not-character') return group.reasons.includes('不是单字')
  return true
}

function updateTable() {
  const data = classification.value
  if (!data) return
  const index = data.columns.indexOf(column.value)
  if (showOriginalTable.value && !bindOriginalRows.value) {
    const groups = new Map(groupedRows.value.map(group => [group.character, group]))
    const rows = data.rows.filter(row => {
      const group = groups.get(row.values[0])
      return group && matchesClassFilter(group) && matchesAuditFilter(group)
        && rowMatchesFilters(row, data.columns, index)
    })
    const sortIndex = data.columns.indexOf(sortColumn.value)
    if (sortIndex >= 0) rows.sort((a, b) =>
      String(a.values[sortIndex] || '').localeCompare(String(b.values[sortIndex] || ''), 'zh-CN', {numeric: true})
      * (sortDirection.value === 'asc' ? 1 : -1) || a.line - b.line)
    const start = (page.value - 1) * pageSize.value
    table.value = {columns: data.columns, rows: rows.slice(start, start + pageSize.value * appendedPages.value)
      .map(row => ({...groups.get(row.values[0]), rows: [row]})), total: rows.length}
    return
  }
  const filtered = groupedRows.value.filter(group => {
    if (!matchesClassFilter(group)) return false
    if (!matchesAuditFilter(group)) return false
    return group.rows.some(row => rowMatchesFilters(row, data.columns, index))
  })
  if (sortColumn.value) {
    const sortIndex = data.columns.indexOf(sortColumn.value)
    if (sortIndex >= 0) filtered.sort((a, b) => {
      const left = a.values[sortIndex][0] || ''
      const right = b.values[sortIndex][0] || ''
      return left.localeCompare(right, 'zh-CN', {numeric: true}) * (sortDirection.value === 'asc' ? 1 : -1)
    })
  }
  const start = (page.value - 1) * pageSize.value
  table.value = { columns: data.columns, rows: filtered.slice(start, start + pageSize.value * appendedPages.value), total: filtered.length }
}
function rowMatchesFilters(row, columns, searchIndex) {
  if (Object.entries(columnFilters.value).some(([name, values]) => {
    const columnIndex = columns.indexOf(name)
    return values.length && columnIndex >= 0 && !values.includes(String(row.values[columnIndex] || ''))
  })) return false
  return !query.value || (searchIndex < 0 ? row.values : [row.values[searchIndex]])
    .some(value => String(value || '').includes(query.value))
}
function visibleOriginalRows(group) {
  const columns = classification.value?.columns || []
  const searchIndex = columns.indexOf(column.value)
  return group.rows.filter(row => rowMatchesFilters(row, columns, searchIndex))
}
function toggleSort(name) {
  if (sortColumn.value === name && sortDirection.value === 'desc') sortColumn.value = ''
  else if (sortColumn.value === name) sortDirection.value = 'desc'
  else { sortColumn.value = name; sortDirection.value = 'asc' }
  resetPage()
}
function sortIconFor(name) {
  return sortColumn.value !== name ? sortIcon : sortDirection.value === 'asc' ? arrowUpIcon : arrowDownIcon
}
function toggleRowBinding() {
  bindOriginalRows.value = !bindOriginalRows.value
  sortColumn.value = ''
  resetPage()
}
function resetPage() {
  page.value = 1
  appendedPages.value = 1
  clearSelection()
  loadRows()
}

function setSelection(group, selected) {
  if (!group.general || !missing(group)) return
  if (selectedCharacters.value.has(group.character) === selected) return
  const next = new Set(selectedCharacters.value)
  if (selected) next.add(group.character)
  else next.delete(group.character)
  selectedCharacters.value = next
}

function toggleSelection(group) {
  setSelection(group, !selectedCharacters.value.has(group.character))
}

function selectionClick(event, group) {
  if (event.detail === 0) toggleSelection(group)
}

function startSelectionDrag(event, group) {
  if (event.button !== 0 || importing.value || !group.general || !missing(group)) return
  event.preventDefault()
  dragSelection = {pointerId: event.pointerId, selected: !selectedCharacters.value.has(group.character),
    lastIndex: table.value.rows.findIndex(item => item.character === group.character)}
  setSelection(group, dragSelection.selected)
}

function continueSelectionDrag(event) {
  if (!dragSelection || event.pointerId !== dragSelection.pointerId) return
  if (event.pointerType === 'mouse' && event.buttons === 0) return stopSelectionDrag(event)
  const row = document.elementFromPoint(event.clientX, event.clientY)?.closest('tr[data-select-character]')
  const index = table.value.rows.findIndex(item => item.character === row?.dataset.selectCharacter)
  if (index < 0) return
  for (let position = Math.min(index, dragSelection.lastIndex); position <= Math.max(index, dragSelection.lastIndex); position++)
    setSelection(table.value.rows[position], dragSelection.selected)
  dragSelection.lastIndex = index
}

function stopSelectionDrag(event) {
  if (!event || event.pointerId === dragSelection?.pointerId) dragSelection = null
}

function selectCurrentPage() {
  selectedCharacters.value = new Set(eligibleRows.value.map(group => group.character))
}

function clearSelection() {
  dragSelection = null
  selectedCharacters.value = new Set()
}

function changePage(nextPage) {
  page.value = nextPage
  appendedPages.value = 1
  clearSelection()
  loadRows()
}
function appendPage() {
  appendedPages.value += 1
  updateTable()
}

async function importSelected() {
  const characters = [...selectedCharacters.value]
  if (!characters.length || importing.value) return
  const accepted = await confirm({title: '批量导入汉字', message: `确定将本页选中的 ${characters.length} 个汉字导入数据库吗？`,
    actions: [{key: true, text: '确认导入', class: 'dev-btn-small dev-normal-button'},
      {key: false, text: '取消', class: 'dev-btn-small dev-normal-button'}]})
  if (!accepted) return
  importing.value = true
  try {
    const count = await request(`${base}/${selectedId.value}/import`, {method: 'POST',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify({characters})})
    clearSelection()
    await runAudit()
    showSuccess(`已导入 ${count} 个汉字`)
  } catch (error) {
    showError(`导入失败：${error.message}`)
  } finally {
    importing.value = false
  }
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString('zh-CN') : ''
}

function titleOf(item) {
  return item.name || item.originalName.replace(/\.tsv$/i, '')
}

function displayCell(name, value, row) {
  const text = name === '方言拼音' ? row.dialectDisplay || value
    : name === '汉语拼音' ? row.mandarinDisplay || value : value
  if (!text) return ''
  if (name === '国际音标') return `[-${text}]`
  return ['方言拼音', '官话拼音'].includes(name) ? `[${text}]` : text
}

function chooseFile(candidate) {
  if (!candidate) return
  if (!candidate.name.toLowerCase().endsWith('.tsv') || candidate.size > 20 * 1024 * 1024) {
    showError('请选择不超过 20 MB 的 TSV 文件')
    return
  }
  file.value = candidate
  if (!uploadName.value.trim()) uploadName.value = candidate.name.replace(/\.tsv$/i, '')
}

function onFileChange(event) {
  chooseFile(event.target.files?.[0])
  event.target.value = ''
}

function onDrop(event) {
  dragging.value = false
  chooseFile(event.dataTransfer?.files?.[0])
}

async function loadVersions(preferredId = '') {
  try {
    versions.value = await request(base) || []
    comparedVersionIds.value = comparedVersionIds.value.filter(id => versions.value.some(item => item.id === id))
    const previousId = selectedId.value
    selectedId.value = [preferredId, selectedId.value, versions.value[0]?.id]
      .find(id => versions.value.some(item => item.id === id)) || ''
    if (selectedId.value !== previousId) clearSelection()
    if (auditVersionId.value !== selectedId.value) {
      audit.value = null
      auditVersionId.value = ''
    }
    if (selectedId.value) await loadRows()
    else {
      classification.value = null
      classifiedVersionId.value = ''
      table.value = { columns: [], rows: [], total: 0 }
    }
  } catch (error) {
    showError(`读取版本失败：${error.message}`)
  }
}

async function loadRows() {
  if (!selectedId.value) return
  if (classifiedVersionId.value === selectedId.value && classification.value) {
    updateTable()
    if (auditVersionId.value !== selectedId.value) await runAudit()
    return
  }
  const versionId = selectedId.value
  loading.value = true
  try {
    const result = await request(`${base}/${versionId}/classify`)
    if (selectedId.value !== versionId) return
    classification.value = result
    classifiedVersionId.value = versionId
    updateTable()
    await runAudit()
  } catch (error) {
    showError(`读取表格失败：${error.message}`)
  } finally {
    loading.value = false
  }
}

function search() {
  query.value = searchText.value.trim()
  resetPage()
}

function viewSourceVersion(id) {
  if (selectedId.value === id) return
  selectedId.value = id
  page.value = 1
  appendedPages.value = 1
  columnFilters.value = {}
  sortColumn.value = ''
  query.value = ''
  searchText.value = ''
  openColumnFilter.value = ''
  loadRows()
}

async function runAudit() {
  if (!selectedId.value) return
  const versionId = selectedId.value
  auditing.value = true
  try {
    const result = await request(`${base}/${versionId}/audit`)
    if (selectedId.value !== versionId) return
    audit.value = result
    auditVersionId.value = versionId
    updateTable()
  } catch (error) {
    showError(`检测失败：${error.message}`)
  } finally {
    auditing.value = false
  }
}

async function upload() {
  if (!file.value) return
  uploading.value = true
  try {
    const form = new FormData()
    form.append('file', file.value)
    form.append('name', uploadName.value.trim())
    const version = await request(base, {method: 'POST', body: form})
    file.value = null
    uploadName.value = ''
    if (fileInput.value) fileInput.value.value = ''
    showSuccess('版本上传成功')
    await loadVersions(version.id)
    activeTab.value = 'source'
  } catch (error) {
    showError(`上传失败：${error.message}`)
  } finally {
    uploading.value = false
  }
}

function startRename(item) {
  editingId.value = item.id
  editingName.value = titleOf(item)
}

async function rename(item) {
  if (!editingName.value.trim()) return showError('请输入版本名称')
  busyId.value = item.id
  try {
    await request(`${base}/${item.id}/name`, {method: 'PATCH',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: editingName.value.trim()})})
    editingId.value = ''
    showSuccess('名称已保存')
    await loadVersions()
  } catch (error) {
    showError(`改名失败：${error.message}`)
  } finally {
    busyId.value = ''
  }
}

async function toggleLock(item) {
  busyId.value = item.id
  try {
    await request(`${base}/${item.id}/lock`, {method: 'PATCH',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify({locked: !item.locked})})
    showSuccess(item.locked ? '已解锁' : '已锁定')
    await loadVersions()
  } catch (error) {
    showError(`操作失败：${error.message}`)
  } finally {
    busyId.value = ''
  }
}

async function remove(item) {
  if (item.locked) return
  const accepted = await confirm({title: '删除版本', message: `确定删除“${titleOf(item)}”及其原始文件吗？`,
    actions: [{key: true, text: '删除版本', class: 'dev-btn-small dev-delete-button'},
      {key: false, text: '取消', class: 'dev-btn-small dev-normal-button'}]})
  if (!accepted) return
  busyId.value = item.id
  try {
    await request(`${base}/${item.id}`, {method: 'DELETE'})
    showSuccess('版本已删除')
    await loadVersions()
  } catch (error) {
    showError(`删除失败：${error.message}`)
  } finally {
    busyId.value = ''
  }
}

onMounted(loadVersions)
onMounted(() => {
  document.addEventListener('pointerdown', closeFilterOnOutside)
  window.addEventListener('pointermove', continueSelectionDrag)
  window.addEventListener('pointerup', stopSelectionDrag)
  window.addEventListener('pointercancel', stopSelectionDrag)
  window.addEventListener('blur', stopSelectionDrag)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeFilterOnOutside)
  detachTableScrollShadow?.()
  window.removeEventListener('pointermove', continueSelectionDrag)
  window.removeEventListener('pointerup', stopSelectionDrag)
  window.removeEventListener('pointercancel', stopSelectionDrag)
  window.removeEventListener('blur', stopSelectionDrag)
})
</script>

<template>
  <main class="tsv-manager">
    <HorizontalTabs v-model="activeTab" :items="pageTabs" label="导入汉字页面" id-prefix="hanzi-import" />

    <section v-if="activeTab === 'create'" id="hanzi-import-panel-create" class="panel create-panel" role="tabpanel" aria-labelledby="hanzi-import-tab-create">
      <HanziCreator />
    </section>

    <section v-if="activeTab === 'source'" id="hanzi-import-panel-source" class="versions-panel" role="tabpanel" aria-labelledby="hanzi-import-tab-source">
      <div class="versions-layout">
      <div class="version-upload">
      <input ref="fileInput" class="file-input" type="file" accept=".tsv,text/tab-separated-values"
             aria-label="选择 TSV 文件" @change="onFileChange" />
      <div class="drop-zone" :class="{'drop-zone--active': dragging}" role="button" tabindex="0"
           @click="fileInput?.click()" @keydown.enter.prevent="fileInput?.click()"
           @keydown.space.prevent="fileInput?.click()" @dragover.prevent="dragging = true"
           @dragleave.prevent="dragging = false" @drop.prevent="onDrop">
        <span class="drop-icon" aria-hidden="true">＋</span>
        <strong>{{ file ? file.name : '上传新版本' }}</strong>
        <span v-if="!file">点击选择 TSV 文件，或拖到这里</span>
        <span>UTF-8 编码、10 列，最大 20 MB</span>
      </div>
      <div class="controls upload-actions">
        <input id="upload-name" v-model="uploadName" maxlength="80" aria-label="版本名称" placeholder="版本名称" />
        <button class="primary upload-icon-button" type="button" :disabled="!file || !uploadName.trim() || uploading"
                :aria-label="uploading ? '上传中' : '上传版本'" :title="uploading ? '上传中' : '上传版本'" @click="upload">
          <img :src="uploadIcon" alt="" />
        </button>
      </div>
      </div>
      <div class="versions-main">
      <div class="version-list">
      <p v-if="!versions.length">还没有上传版本。</p>
      <template v-else>
        <div class="version-items">
        <div v-for="item in versions" :key="item.id" class="version-item" :class="{'version-item--compared': comparedVersionIds.includes(item.id)}">
          <div class="version-info">
            <div v-if="editingId === item.id" class="controls rename-controls">
              <input v-model="editingName" maxlength="80" aria-label="版本名称" @keyup.enter="rename(item)" />
              <button class="primary" :disabled="busyId === item.id" @click="rename(item)">保存</button>
              <button @click="editingId = ''">取消</button>
            </div>
            <strong v-else>{{ titleOf(item) }}</strong>
          </div>
          <button type="button" class="version-view" :class="{'version-view--active': item.id === selectedId}" :aria-label="`查看${titleOf(item)}源文件`" :title="`查看${titleOf(item)}源文件`" @click="viewSourceVersion(item.id)"><img :src="eyeIcon" alt="" /></button>
          <button type="button" class="version-compare-button" :class="{'version-compare-button--selected': comparedVersionIds.includes(item.id)}" :disabled="versions.length < 2" :aria-pressed="comparedVersionIds.includes(item.id)" :aria-label="`${comparedVersionIds.includes(item.id) ? '取消比较' : '选择比较'}${titleOf(item)}`" title="比较版本" @click="toggleComparedVersion(item.id)"><img :src="compareIcon" alt="" /></button>
          <button type="button" class="version-detail-toggle" :aria-expanded="expandedVersionIds.has(item.id)" :aria-label="`${expandedVersionIds.has(item.id) ? '收起' : '展开'}${titleOf(item)}详细信息`" @click="toggleVersionDetails(item.id)"><img :src="expandedVersionIds.has(item.id) ? detailArrowDown : detailArrowRight" alt="" /></button>
          <div v-if="expandedVersionIds.has(item.id)" class="version-details">
          <dl class="version-meta"><div><dt>上传时间</dt><dd>{{ formatDate(item.uploadedAt) }}</dd></div><div><dt>源文件</dt><dd>{{ item.originalName }}</dd></div><div><dt>行数</dt><dd>{{ item.rowCount }} 行</dd></div></dl>
          <div class="controls version-actions">
            <button class="version-edit-button" type="button" :disabled="busyId === item.id" :aria-label="`编辑${titleOf(item)}名称`" title="编辑名称" @click="startRename(item)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4.5-1 10-10a2.8 2.8 0 0 0-4-4l-10 10L4 20Z" /></svg></button>
            <button :disabled="busyId === item.id" @click="toggleLock(item)">{{ item.locked ? '解锁' : '锁定' }}</button>
            <button class="danger" :disabled="item.locked || busyId === item.id" @click="remove(item)">删除</button>
          </div>
          </div>
        </div>
        </div>
      </template>
      </div>
      </div>
      <div v-if="comparedVersions.length === 2" class="version-comparison panel">
        <p class="hint">旧版：{{ titleOf(comparedVersions[0]) }} → 新版：{{ titleOf(comparedVersions[1]) }}</p>
        <ReferenceTsvCompare :from-id="comparedVersions[0].id" :to-id="comparedVersions[1].id" />
      </div>
      </div>
      <div v-if="selectedVersion && comparedVersions.length !== 2" class="panel source-panel">
        <h2>{{ titleOf(selectedVersion) }}</h2>
        <div class="controls search-controls">
          <select v-model="column" aria-label="查询列"><option value="all">全部列</option><option v-for="name in table.columns" :key="name" :value="name">{{ name }}</option></select>
          <input v-model="searchText" type="search" placeholder="输入要查找的文字" @keyup.enter="search" />
          <button class="primary" :disabled="loading" @click="search">查询</button>
        </div>
        <div ref="tableFrame" class="table-frame" v-loading="loading"><div ref="tableScroll" class="table-scroll">
          <table>
            <thead><tr><th>行号</th><th v-for="name in table.columns" :key="name" class="filter-heading"><span>{{ name }}</span><span class="column-actions"><button type="button" class="column-sort" :aria-label="`按${name}排序`" @click="toggleSort(name)"><img :src="sortIconFor(name)" alt="" /></button><button v-if="name === '本词'" type="button" class="bind-button" :class="{'bind-button--active': bindOriginalRows}" :aria-label="bindOriginalRows ? '取消按字绑定行' : '按字绑定行'" :aria-pressed="bindOriginalRows" @click="toggleRowBinding"><img :src="bindIcon" alt="" /></button><button v-else type="button" class="column-filter-button" :class="{'column-filter-button--active': columnFilters[name]?.length}" :aria-label="`筛选${name}`" @click="toggleColumnFilter(name, $event)"><img :src="filterIcon" alt="" /></button></span></th></tr></thead>
            <tbody><template v-for="group in table.rows" :key="group.rows[0]?.line"><tr v-for="row in visibleOriginalRows(group)" :key="row.line"><td>{{ row.line }}</td><td v-for="(value, index) in row.values" :key="index" v-formatted-text="displayCell(table.columns[index], value, row)"></td></tr></template></tbody>
          </table>
          <p v-if="!loading && !table.rows.length">没有符合条件的汉字。</p>
        </div></div>
        <div class="controls pagination">
          <span>共 {{ table.total }} {{ bindOriginalRows ? '字' : '行' }} · 第 {{ page }}{{ appendedPages > 1 ? `—${page + appendedPages - 1}` : '' }} / {{ Math.max(1, Math.ceil(table.total / pageSize)) }} 页</span>
          <label for="source-page-size">每页</label><select id="source-page-size" v-model.number="pageSize" @change="resetPage"><option :value="50">50 条</option><option :value="100">100 条</option><option :value="200">200 条</option><option :value="500">500 条</option><option :value="1000">1000 条</option></select>
          <button :disabled="loading || page <= 1" @click="changePage(page - 1)">上一页</button><button :disabled="loading || page * pageSize >= table.total" @click="changePage(page + 1)">下一页</button><button :disabled="loading || (page - 1 + appendedPages) * pageSize >= table.total" @click="appendPage">加入下面</button>
        </div>
      </div>
    </section>

    <section v-if="activeTab === 'data'" id="hanzi-import-panel-data" class="panel" role="tabpanel" aria-labelledby="hanzi-import-tab-data">
      <template v-if="selectedVersion">
        <h2>{{ titleOf(selectedVersion) }}</h2>
        <p v-if="classification && classifiedVersionId === selectedId" class="hint">共 {{ groupedRows.length }} 个汉字</p>
        <div class="controls search-controls">
          <select v-model="column" aria-label="查询列">
            <option value="all">全部列</option>
            <option v-for="name in table.columns" :key="name" :value="name">{{ name }}</option>
          </select>
          <select v-model="classFilter" aria-label="汉字分类" @change="resetPage">
            <option value="all">全部汉字</option>
            <option value="general">一般汉字</option>
            <option value="special">非一般汉字</option>
            <option value="dialect-multiple">方言拼音有多个读音</option>
            <option value="mandarin-multiple">普通话有多个读音</option>
            <option value="forms">简繁非一一对应</option>
            <option value="synonym">存在同义词</option>
            <option value="marker">存在新旧标记</option>
            <option value="mandarin-missing">普通话读音未收录</option>
            <option value="mandarin-unmatched">普通话读音未对应</option>
            <option value="not-character">不是单字</option>
          </select>
          <select v-model="auditFilter" aria-label="数据库数据" :disabled="auditing"
                  @change="resetPage">
            <option value="all">全部数据库状态</option>
            <option value="available">数据库有数据</option>
            <option value="normal">数据库无异常</option>
            <option value="missing">数据库缺该字</option>
            <option value="reading">读音问题</option>
            <option value="surplus">数据库多读音</option>
            <option value="form">简繁问题</option>
          </select>
          <input v-model="searchText" type="search" placeholder="输入要查找的文字" @keyup.enter="search" />
          <button class="primary" :disabled="loading" @click="search">查询</button>
        </div>
        <p v-if="auditing" class="hint">正在核对数据库字表…</p>
        <p v-else-if="audit && auditVersionId === selectedId" class="hint">
          已匹配数据库字表 {{ audit.matchedBackendRows }} 条；数据库缺 {{ new Set(audit.missingData.map(item => item.character)).size }} 字、数据库缺读音 {{ audit.readingMismatches.length }} 条、数据库多读音 {{ audit.backendSurplus?.length || 0 }} 条、简繁问题 {{ audit.formMismatches.length }} 条。
        </p>
        <div class="controls selection-controls">
          <button :disabled="auditing || importing || !eligibleRows.length" @click="selectCurrentPage">全选本页可导入汉字</button>
          <button :disabled="importing || !selectedCharacters.size" @click="clearSelection">取消本页选择</button>
          <span>已选 {{ selectedCharacters.size }} 字</span>
          <button class="primary" :disabled="auditing || importing || !selectedCharacters.size" @click="importSelected">{{ importing ? '导入中…' : '导入所选汉字' }}</button>
        </div>
        <p class="hint selection-hint">按住选择框拖过多行，可以连续选中或取消选中。</p>
        <div ref="tableFrame" class="table-frame" v-loading="loading">
        <div ref="tableScroll" class="table-scroll">
          <table>
            <thead><tr><th>选择</th><th>行号</th><th v-for="item in visibleColumns" :key="item.name" class="filter-heading"><span>{{ item.name }}</span><span class="column-actions"><button type="button" class="column-sort" :aria-label="`按${item.name}排序`" @click="toggleSort(item.name)"><img :src="sortIconFor(item.name)" alt="" /></button><button v-if="item.name !== '本词'" type="button" class="column-filter-button" :class="{'column-filter-button--active': columnFilters[item.name]?.length}" :aria-label="`筛选${item.name}`" @click="toggleColumnFilter(item.name, $event)"><img :src="filterIcon" alt="" /></button></span></th><th>说明</th><th>编辑数据库字表</th></tr></thead>
            <tbody>
              <tr v-for="group in table.rows" :key="group.character" :data-select-character="group.character">
                <td><button type="button" class="selection-toggle" role="checkbox" :aria-label="`选择 ${group.character}`" :aria-checked="selectedCharacters.has(group.character)" :class="{'selection-toggle--selected': selectedCharacters.has(group.character)}" :disabled="importing || !group.general || !missing(group)" @pointerdown="startSelectionDrag($event, group)" @click="selectionClick($event, group)" @keydown.space.prevent="toggleSelection(group)" @keydown.enter.prevent="toggleSelection(group)"><span aria-hidden="true">{{ selectedCharacters.has(group.character) ? '✓' : '' }}</span></button></td>
                <td><div class="cell-list"><span v-for="line in group.lines" :key="line" class="cell-entry">{{ line }}</span></div></td>
                <td v-for="item in visibleColumns" :key="item.index">
                  <div v-if="item.name === '方言拼音'" class="cell-list">
                    <div v-for="row in group.rows" :key="row.line" class="cell-entry">
                      <span class="reading-tag" :class="{'reading-tag--issue': missingReading(group, row.values[item.index], 'dialectPinyin'), 'reading-tag--multiple': group.values[item.index].length > 1}"><span v-formatted-text="displayCell(item.name, row.values[item.index], row)"></span><small v-if="missingReading(group, row.values[item.index], 'dialectPinyin')">数据库缺</small></span>
                    </div>
                  </div>
                  <div v-else-if="item.name === '汉语拼音'" class="cell-list">
                    <div v-for="row in group.rows" :key="row.line" class="cell-entry">
                      <span class="reading-tag" :class="{'reading-tag--issue': missingReading(group, row.values[item.index], 'mandarinPinyin'), 'reading-tag--unmatched': !mandarinMatched(group, row.values[item.index]), 'reading-tag--multiple': group.values[item.index].length > 1}"><span v-formatted-text="displayCell(item.name, row.values[item.index], row)"></span><small v-if="!mandarinMatched(group, row.values[item.index])">字典未对应</small><small v-if="missingReading(group, row.values[item.index], 'mandarinPinyin')">数据库缺</small></span>
                    </div>
                  </div>
                  <div v-else class="cell-list"><span v-for="row in group.rows" :key="row.line" class="cell-entry" v-formatted-text="displayCell(item.name, row.values[item.index], row)"></span></div>
                </td>
                <td class="annotation-cell">
                  <span v-if="missing(group)" class="missing-tag">数据库缺该字</span>
                  <span v-if="group.reasons.includes('简繁非一一对应')" class="audit-tag">简繁非一一对应</span>
                  <span v-for="relation in group.formRelations" :key="relation" class="reason">{{ relation }}</span>
                  <span v-for="reason in group.reasons.filter(value => value !== '多音字' && value !== '简繁非一一对应')" :key="reason" class="reason">{{ reason }}</span>
                  <template v-for="item in uniqueIssues(group, 'readings')" :key="`reading-${item.line}`">
                    <span class="reason" v-formatted-text="`${item.reason}；数据库已有：${item.backendReadings.join('、') || '无读音'}`"></span>
                  </template>
                  <span v-for="item in surplus(group)" :key="`${item.type}-${item.pinyin}`" class="reason" v-formatted-text="`数据库多${item.type} [${item.pinyin}]`"></span>
                  <template v-for="item in uniqueIssues(group, 'forms')" :key="`form-${item.simplified}`">
                    <span class="audit-tag">简繁不完整</span>
                    <span v-if="item.missingTraditional.length" class="reason">数据库缺繁体 {{ item.missingTraditional.join('、') }}</span>
                    <span v-if="item.unexpectedTraditional.length" class="reason">数据库多繁体 {{ item.unexpectedTraditional.join('、') }}</span>
                  </template>
                </td>
                <td class="edit-cell">
                  <router-link v-for="entry in audit?.backendEntries?.[group.character] || []" :key="entry.id"
                               :to="editLink(entry.id)" target="_blank">编辑 {{ entry.simplified }}／{{ entry.traditional }}</router-link>
                  <router-link v-if="missing(group)" :to="{name: 'ReferenceTsvManager', params: {language: route.params.language, dialect: route.params.dialect, tab: 'create'}}" target="_blank">新增该字</router-link>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="!loading && !table.rows.length">没有符合条件的汉字。</p>
        </div>
        </div>
        <div class="controls pagination">
          <span>共 {{ table.total }} 字 · 已显示第 {{ page }}{{ appendedPages > 1 ? `—${page + appendedPages - 1}` : '' }} / {{ Math.max(1, Math.ceil(table.total / pageSize)) }} 页</span>
          <label for="page-size">每页</label>
          <select id="page-size" v-model.number="pageSize" aria-label="每页字数" @change="resetPage">
            <option :value="50">50 条</option>
            <option :value="100">100 条</option>
            <option :value="200">200 条</option>
            <option :value="500">500 条</option>
            <option :value="1000">1000 条</option>
          </select>
          <button :disabled="loading || importing || page <= 1" @click="changePage(page - 1)">上一页</button>
          <button :disabled="loading || importing || page * pageSize >= table.total" @click="changePage(page + 1)">下一页</button>
          <button :disabled="loading || importing || (page - 1 + appendedPages) * pageSize >= table.total" @click="appendPage">加入下面</button>
        </div>
      </template>
      <p v-else>还没有可查看的字表版本，请先上传新版本。</p>
    </section>
    <Teleport to="body">
      <div v-if="openColumnFilter" ref="filterPopup" class="column-filter-popup" :style="{top: `${filterPosition.top}px`, left: `${filterPosition.left}px`}">
        <strong>{{ openColumnFilter }}的筛选器</strong>
        <input v-model="filterSearch" type="search" placeholder="查找值" :aria-label="`查找${openColumnFilter}的值`" />
        <div class="column-filter-list">
          <label v-for="item in filteredColumnValues" :key="item.value">
            <input type="checkbox" :checked="columnFilters[openColumnFilter]?.includes(item.value)" @change="toggleColumnValue(openColumnFilter, item.value)" />
            <span>{{ item.value || '（空白）' }}</span><span>{{ item.count }}</span>
          </label>
        </div>
        <div class="column-filter-actions">
          <button type="button" @click="clearColumnFilter(openColumnFilter)">清除筛选</button>
          <button type="button" @click="selectColumnValues(openColumnFilter)">全选</button>
          <button type="button" @click="selectColumnValues(openColumnFilter, true)">反向选择</button>
        </div>
      </div>
    </Teleport>
  </main>
</template>

<style scoped>
.tsv-manager { max-width: 1400px; margin: 0 auto; padding: 0 20px 60px; }
.version-upload { box-sizing: border-box; width: 100%; padding: 18px; border: 1px solid #dce6dd; border-radius: 12px; background: #fff; }
.versions-panel { margin-top: 20px; }
.versions-layout { display: grid; grid-template-columns: minmax(300px, 390px) minmax(0, 1fr); align-items: start; gap: 18px; }
.versions-main { min-width: 0; }
.version-list { min-width: 0; border: 1px solid #dce6dd; border-radius: 12px; background: #fff; }
.version-view { display: grid; place-items: center; width: 32px; height: 32px; padding: 5px; border: 1px solid transparent; border-radius: 6px; background: transparent; cursor: pointer; }
.version-view:hover, .version-view--active { border-color: #9bb8a1; background: #f5faf6; }
.version-view img { display: block; width: 18px; height: 18px; }
.version-view:disabled { opacity: .55; cursor: default; }
.version-list > p { margin: 16px 18px; }
.version-comparison { grid-column: 1 / -1; min-width: 0; margin-top: 0; }
.source-panel { margin-top: 18px; }
.versions-panel > p { margin: 0; }
.column-actions { display: flex; align-items: center; gap: 4px; margin-top: 6px; }
.column-sort, .column-filter-button { display: grid; place-items: center; width: 24px; height: 24px; padding: 3px; border: 1px solid transparent; border-radius: 4px; background: transparent; cursor: pointer; }
.column-sort img, .column-filter-button img { display: block; width: 16px; height: 16px; }
.bind-button { width: 24px; height: 24px; padding: 3px; border: 1px solid transparent; border-radius: 4px; background: transparent; cursor: pointer; }
.bind-button img { width: 16px; height: 16px; }
.bind-button--active { border-color: #b6c9b9; background: #e5f0e7; }
.filter-heading { white-space: nowrap; }
.column-sort:hover, .column-filter-button:hover, .column-filter-button--active { background: #e5f0e7; border-color: #b6c9b9; }
.column-filter-popup { position: fixed; z-index: 1000; box-sizing: border-box; width: 260px; max-width: 80vw; padding: 12px; border: 1px solid #b6c9b9; border-radius: 6px; background: white; box-shadow: 0 6px 18px #0002; font-weight: normal; }
.column-filter-popup strong { display: block; margin-bottom: 8px; }
.column-filter-popup > input { box-sizing: border-box; width: 100%; padding: 6px; margin-bottom: 8px; }
.column-filter-list { max-height: 260px; overflow-y: auto; }
.column-filter-list label { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 6px; padding: 4px 0; align-items: center; font-size: 13px; cursor: pointer; }
.column-filter-list label span:nth-child(2) { overflow-wrap: anywhere; }
.column-filter-actions { display: flex; gap: 5px; margin-top: 8px; }
.column-filter-actions button { padding: 5px 8px; border: 1px solid #b6c9b9; border-radius: 5px; background: #fff; color: #2d6840; cursor: pointer; }
.panel { margin-top: 20px; padding: 20px; border: 1px solid #dce6dd; border-radius: 12px; background: var(--el-bg-color, white); }
.panel h2 { margin: 0 0 16px; }
.create-panel :deep(.narrow-layout) { max-width: 800px; padding: 0; }
.controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 12px 0; }
.controls input, .controls select { padding: 8px; min-height: 36px; max-width: 100%; border: 1px solid #ccd9ce; border-radius: 7px; }
.controls button { padding: 8px 16px; border: 1px solid #9bb8a1; border-radius: 7px; background: #fff; color: #2d6840; cursor: pointer; }
.controls button.primary { background: #397a48; border-color: #397a48; color: white; }
.controls button.danger { color: #b23c3c; border-color: #d9abab; }
.controls button:disabled { cursor: default; opacity: .5; }
.selection-controls { gap: 12px; }
.selection-controls button { min-height: 42px; padding: 9px 18px; }
.selection-hint { margin: 4px 0 12px; }
.selection-toggle { display: grid; place-items: center; width: 38px; height: 38px; padding: 0; border: 1px solid #9bb8a1; border-radius: 7px; background: #fff; color: #fff; cursor: pointer; touch-action: none; }
.selection-toggle span { display: grid; place-items: center; width: 20px; height: 20px; border: 2px solid #6c8f73; border-radius: 4px; font-weight: bold; line-height: 1; }
.selection-toggle--selected span { border-color: #397a48; background: #397a48; }
.selection-toggle:disabled { opacity: .4; cursor: default; }
.selection-toggle:focus-visible { outline: 3px solid #82b98d; outline-offset: 2px; }
.file-input { display: none; }
.drop-zone { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9px; min-height: 160px; padding: 20px; border: 2px dashed #a9c6b0; border-radius: 12px; background: #fff; text-align: center; cursor: pointer; }
.drop-zone:hover, .drop-zone--active { border-color: #397a48; background: #f5faf6; }
.drop-zone:focus-visible { outline: 3px solid #82b98d; outline-offset: 3px; }
.drop-zone strong { color: #284c32; overflow-wrap: anywhere; }
.drop-zone span:last-child { color: #66736b; font-size: .88rem; }
.drop-icon { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; background: #dceee0; color: #397a48; font-size: 2rem; line-height: 1; }
.upload-actions { flex-wrap: nowrap; }
.upload-actions input { min-width: 0; flex: 1; }
.controls .upload-icon-button { display: grid; place-items: center; flex: none; box-sizing: border-box; width: 44px; height: 38px; min-height: 38px; padding: 7px; }
.upload-icon-button img { display: block; width: 24px; height: 24px; filter: brightness(0) invert(1); }
.version-item { display: flex; align-items: center; gap: 8px 12px; flex-wrap: wrap; padding: 8px 16px; border-bottom: 1px solid #e5ebe6; }
.version-item:last-child { border-bottom: 0; }
.version-item--compared { background: #e7f1e9; box-shadow: inset 3px 0 #397a48; }
.version-info { min-width: 0; flex: 1; }
.version-info strong, .version-info .hint { display: block; overflow-wrap: anywhere; }
.version-info .hint { margin: 5px 0 0; }
.version-compare-button { display: grid; place-items: center; flex: none; width: 32px; height: 32px; padding: 6px; border: 1px solid transparent; border-radius: 6px; background: transparent; cursor: pointer; }
.version-compare-button:hover, .version-compare-button--selected { border-color: #9bb8a1; background: #f5faf6; }
.version-compare-button:disabled { opacity: .4; cursor: default; }
.version-compare-button img { display: block; width: 18px; height: 18px; }
.version-detail-toggle { display: grid; place-items: center; flex: none; width: 32px; height: 32px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.version-detail-toggle img { display: block; width: 11px; height: 11px; }
.version-details { flex-basis: 100%; color: #56665a; }
.version-meta { display: grid; gap: 6px; margin: 8px 0 12px; }
.version-meta > div { display: flex; gap: 12px; }
.version-meta dt { flex: none; width: 4em; color: #66736b; }
.version-meta dd { min-width: 0; margin: 0; overflow-wrap: anywhere; }
.version-actions { margin: 0; }
.version-actions .version-edit-button { display: grid; place-items: center; width: 38px; height: 36px; padding: 7px; }
.version-edit-button svg { display: block; width: 18px; height: 18px; }
.rename-controls { margin: 0; }
.search-controls input { min-width: 240px; }
.hint { color: var(--el-text-color-secondary, #666); }
.audit-tag { display: inline-block; padding: 2px 6px; border-radius: 5px; background: #fbe3dd; color: #9a3f2d; font-size: .8rem; white-space: nowrap; }
.missing-tag { display: inline-block; padding: 2px 6px; border-radius: 5px; background: #eceff2; color: #4f5964; font-size: .8rem; white-space: nowrap; }
.annotation-cell { min-width: 190px; white-space: normal; }
.annotation-cell > span { display: table; margin: 2px 0 6px; }
.reason { display: inline-block; white-space: normal; }
.cell-list { display: flex; flex-direction: column; align-items: flex-start; }
.cell-entry { display: flex; align-items: center; min-height: 34px; }
.reading-tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 5px; background: #f0f2f0; }
.reading-tag--multiple { background: #e7efff; color: #244b83; }
.reading-tag--unmatched { background: #fff0cf; color: #865600; }
.reading-tag--issue { background: #fbe3dd; color: #9a3f2d; }
.reading-tag small { font-size: .75rem; }
.edit-cell a { display: block; width: fit-content; margin-bottom: 6px; color: #2765a8; text-decoration: underline; text-underline-offset: 3px; white-space: nowrap; }
.edit-cell a:hover { color: #174777; }
.edit-cell a:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.table-frame { position: relative; min-width: 0; max-width: 100%; }
.table-frame::before, .table-frame::after { position: absolute; inset: 0; z-index: 2; border-radius: inherit; pointer-events: none; content: ''; }
.table-frame::before { opacity: var(--table-shadow-left, 0); box-shadow: inset 8px 0 9px -5px rgb(0 0 0 / 12%); }
.table-frame::after { opacity: var(--table-shadow-right, 0); box-shadow: inset -8px 0 9px -5px rgb(0 0 0 / 12%); }
.table-scroll { overflow: auto; min-height: 80px; }
.pagination { justify-content: flex-end; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #ddd; padding: 7px 10px; text-align: left; vertical-align: top; }
th { background: var(--el-fill-color-light, #f5f5f5); position: sticky; top: 0; }
@media (max-width: 700px) {
  .versions-layout { grid-template-columns: minmax(0, 1fr); }
}
</style>
