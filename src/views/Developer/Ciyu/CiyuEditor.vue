<!-- CiyuEditor.vue -->

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import LoadingIcon from "../../../components/Status/LoadingIcon.vue";
import ScTcEditorLab from "../../../components/Text/ScTcEditorLab.vue";
import HanziSortable from '../Hanzi/HanziSortable.vue'
import { showError, showSuccess } from "../../../services/ToastService.js";
import RichText from "../../../components/Text/RichText.vue";
import { useHead } from '@vueuse/head'
import CopyButton from "../../../components/Button/CopyButton.vue";
import { getToken } from "../../../utils/auth.js";
import { request } from '../../../services/request.js'

// 路由
const route = useRoute()
const {t} = useI18n()
const id = route.params.id

const language = computed(() => route.params.language)
const dialect = computed(() => route.params.dialect)

// 数据
const updateData = ref({
  id: null,
  ciyu: {sc: '', tc: ''},
  special: 0,
  mainPy: '',
  similar: [],
  note: [],
  mean: [],
  status: 1
})

useHead({
  title: () => {
    if (updateData.value) return `${updateData.value.ciyu.tc}：${t('ciyu_editor.title')}`;
    return t('ciyu_editor.title')
  }
})

const noteTags = [
  'usage', 'pronun', 'struct', 'source', 'history', 'proverb'
]

const isNew = ref(!id || id === 'new')
const isLoading = ref(false)
const isSaving = ref(false)
const pairEditors = new Map()
const openedRichItem = ref(null)
const richDraft = ref(null)
const richEditorRef = ref(null)
const closingRich = ref(false)
const openedSimilar = ref(null)
const similarDraft = ref(null)
const similarEditorRef = ref(null)
const descriptionEditorRef = ref(null)
function openSimilar(item) {
  openedSimilar.value = item
  similarDraft.value = item
  if (Number(similarDraft.value.type) === 1 && !similarDraft.value.mandarinRelation)
    similarDraft.value.mandarinRelation = '='
  if (!similarDraft.value.description || typeof similarDraft.value.description !== 'object')
    similarDraft.value.description = {sc: '', tc: ''}
}
async function closeSimilar() {
  if (similarEditorRef.value?.hasPendingChanges() && !await similarEditorRef.value.synchronize()) return
  if (descriptionEditorRef.value?.hasPendingChanges() && !await descriptionEditorRef.value.synchronize()) return
  openedSimilar.value = null
  similarDraft.value = null
  similarEditorRef.value = null
  descriptionEditorRef.value = null
}
const setRichEditor = editor => { richEditorRef.value = editor }
function openRich(item, field) {
  openedRichItem.value = {item, field}
  richDraft.value = JSON.parse(JSON.stringify(field === 'note' ? item.right : item))
}
async function closeRich() {
  if (closingRich.value) return
  closingRich.value = true
  try {
    if (richEditorRef.value?.hasPendingChanges() && !await richEditorRef.value.synchronize()) return
    if (openedRichItem.value && richDraft.value) {
      const {item, field} = openedRichItem.value
      if (field === 'note') item.right = richDraft.value
      else Object.assign(item, richDraft.value)
    }
    openedRichItem.value = null
    richDraft.value = null
    richEditorRef.value = null
  } finally {
    closingRich.value = false
  }
}
const setPairEditor = (key, editor) => {
  if (editor) pairEditors.set(key, editor)
  else pairEditors.delete(key)
}

// 加载词条详情
const loadCiyu = async (id) => {
  if (isNew.value) return
  isLoading.value = true
  openedRichItem.value = null
  richDraft.value = null
  try {
    const params = new URLSearchParams({id})
    updateData.value = await request(`/api/edit/ciyu/get-info/${dialect.value}?${params}`, {
      headers: {'X-Auth-Token': getToken() || ''}
    })
  } catch (err) {
    console.error(err)
    showError(t('ciyu_editor.load_failed', {message: err.message}))
  }
  finally {
    isLoading.value = false
  }
}

// 保存
const saveData = async () => {
  isSaving.value = true

  try {
    if (openedRichItem.value) {
      await closeRich()
      if (openedRichItem.value) return
    }
    if (openedSimilar.value) {
      await closeSimilar()
      if (openedSimilar.value) return
    }
    for (const editor of pairEditors.values()) {
      if (editor.hasPendingChanges() && !await editor.synchronize()) return
    }
    const payload = {
      ...updateData.value,
      id: isNew.value ? null : updateData.value.id
    }

    await request(`/api/edit/ciyu/submit/${dialect.value}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Token': getToken() || ''
      },
      body: JSON.stringify(payload)
    })

    showSuccess(t('ciyu_editor.save_success'))

  } catch (err) {
    showError(err.message)
    console.error(err)
  }
  finally {
    isSaving.value = false
  }
}

onMounted(() => {
  loadCiyu(id)
})
</script>

<template>
  <div class="edit-page">

    <div class="nav-buttons">
      <button @click="saveData" :disabled="isSaving" class="dev-add-btn dev-btn-small">
        {{ isSaving ? t('ciyu_editor.saving') : isNew ? t('ciyu_editor.save_new') : t('ciyu_editor.save') }}
      </button>
    </div>


    <LoadingIcon v-if="isLoading" :show-text="true"/>

    <div v-else class="edit-form">


      <!-- 繁简字 & special -->
      <div class="form-section">
        <div class="form-grid">
          <div class="form-field">
            <h4>
              {{ t('ciyu_editor.traditional') }}
              <router-link
                  :to="`/tc/${dialect}/dict/c/${updateData.ciyu.tc}`"
                  class="word-link" target="_blank"
              >
                {{ updateData.ciyu.tc }}
              </router-link>
            </h4>

            <h4>
              {{ t('ciyu_editor.simplified') }}
              <router-link
                  :to="`/sc/${dialect}/dict/c/${updateData.ciyu.sc}`"
                  class="word-link" target="_blank"
              >
                {{ updateData.ciyu.sc }}
              </router-link>
            </h4>
          </div>
          <div class="form-field">
            <label>{{ t('ciyu_editor.special') }}</label>
            <select v-model="updateData.special" class="short-input">
              <option value="0">{{ t('ciyu_editor.normal') }}</option>
              <option value="1">{{ t('ciyu_editor.special_word') }}</option>
              <option value="2">{{ t('ciyu_editor.fixed_usage') }}</option>
              <option value="4">{{ t('ciyu_editor.encyclopedia') }}</option>
            </select>
          </div>

          <div class="form-field">
            <label>{{ t('ciyu_editor.status') }}</label>
            <select v-model="updateData.status" class="short-input">

              <option value="0">{{ t('ciyu_editor.no_more_content') }}</option>
              <option value="1">{{ t('ciyu_editor.needs_content') }}</option>
              <option value="2">{{ t('ciyu_editor.uncertain') }}</option>
              <option value="3">{{ t('ciyu_editor.complete') }}</option>
            </select>

          </div>
        </div>
      </div>

      <div class="form-section">
        <h3>{{ t('ciyu_editor.pinyin') }}</h3>
        <div class="array-item pinyin-input-row">
          <input class="form-control pinyin-input" type="text" v-model="updateData.mainPy" :aria-label="t('ciyu_editor.pinyin')">
          <span v-if="updateData.mainPy" class="pinyin-arrow" aria-hidden="true">→</span>
          <div v-if="updateData.mainPy" class="pinyin-preview">
            <RichText :language="language.toString()" :dialect="dialect.toString()" :all-pinyin="true"
                      :model-value="updateData.mainPy.toString()" :plain="true"/>
          </div>
        </div>
      </div>

      <!-- 相似词语 -->
      <div class="form-section">
        <div class="section-header">
          <h3>{{ t('ciyu_editor.similar') }}</h3>
        </div>
        <HanziSortable
            v-model="updateData.similar"
            :item-label="t('ciyu_editor.similar')" :auto-sort="true" layout="grid" class="similar-sortable"
            :create-item="() => ({type:1, mandarinRelation:'=', description:{sc:'', tc:''}, text: { sc: '', tc: '' }})"
        >
          <template #default="{ item, index }">
            <div class="similar-preview" role="button" tabindex="0" @dblclick="openSimilar(item)" @keydown.enter="openSimilar(item)">
              <span class="similar-preview__type">{{ t(`ciyu_editor.${({1:'mandarin_equivalent',2:'search_word',3:'common_misspelling',4:'dialect_synonym',5:'dialect_related'})[Number(item.type)] || 'similar'}`) }}</span>
              <span>{{ item.text?.tc || item.text?.sc || '新词语' }}</span>
              <span v-if="Number(item.type) === 1">{{ item.mandarinRelation || '=' }}</span>
              <span v-if="item.description?.[language]" class="similar-preview__description">{{ item.description[language] }}</span>
              <button type="button" @click.stop="openSimilar(item)">编辑</button>
            </div>
          </template>
        </HanziSortable>
      </div>

      <div class="form-section">
        <h3>{{ t('ciyu_editor.notes') }}</h3>

        <CopyButton text="__既可以读作[]（__音），也可以读作[]（__音），原因是___。" :hint="t('ciyu_editor.copy_multiple_pronunciations')"
                    class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="- 新派的南昌話除了少數漢字，大部分陽入（第七聲[at7]）都可以讀作陰入（第六聲[at6]）"
                    :hint="t('ciyu_editor.copy_entering_tone')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="「」單獨讀作[]，這裡讀作[]。
變調規則：兩個3聲{n 上聲}連讀的時候，前一個字變為第2聲{n 陽平}，這個特點和普通話類似。"
                    :hint="t('ciyu_editor.copy_tone_33')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="「」單獨讀作[]，這裡讀作[]。
變調規則：3聲{n 上聲}、5聲{n 陽去}連讀的時候，前一個字變為第2聲{n 陽平}"
                    :hint="t('ciyu_editor.copy_tone_35')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="「」單獨讀作[]，這裡讀作[]。
變調規則：3聲{n 上聲}、7聲{n 陽去}連讀的時候，前一個字變為第2聲{n 陽平}"
                    :hint="t('ciyu_editor.copy_tone_37')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="書既可以读作[_]（老派音），也可以读作[_]（新派音），原因是新派更接近普通話
相關的規則是：一部分漢字老派讀作[jyu qyu xyu]的時候，新派讀作[zu cu su]，比如：
|字|老派音|新派音|
|---|---|---|
|豬|[jyu1]|[zu1]|
|主|[jyu3]|[zu3]|
|處|[qyu3]|[cu3]|
|住|[qyu3]|[cu3]|
|書|[xyu1]|[su1]|
|樹|[xyu5]|[su5]|
{b 本字典作為當下的方言詞典，以現代讀法（新派音）為主。}" :hint="t('ciyu_editor.copy_old_new')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="
「___」是同音替代/自創__字，本字待考。
- 選擇的理由是：
- 不符合的部分：
其他相關研究：
|寫法|理由|
|---|---|
|||
|||
|||
" :hint="t('ciyu_editor.copy_special_hanzi')" class="dev-normal-button dev-btn-middle"/>


        <HanziSortable
            v-model="updateData.note"
            :item-label="t('ciyu_editor.notes')" :auto-sort="true"
            :create-item="() => ({ left: 'usage', right: { sc: '', tc: '' }})"
        >
          <template #default="{ item }">
            <div class="rich-item">

              <select v-model="item.left" class="short-input">
                <option v-if="!noteTags.includes(item.left)" :value="item.left">
                  {{ t('ciyu_editor.unresolved_tag', {tag: item.left || t('ciyu_editor.empty_tag')}) }}
                </option>
                <option
                    v-for="tag in noteTags"
                    :key="tag"
                    :value="tag"
                >
                  {{ t(`ciyu_editor.${tag}`) }}
                </option>
              </select>

              <div class="rich-preview" role="button" tabindex="0" :aria-label="`${t('ciyu_editor.notes')}：打开编辑`"
                   @click="openRich(item, 'note')" @keydown.enter.prevent="openRich(item, 'note')" @keydown.space.prevent="openRich(item, 'note')">
                <RichText :language="language.toString()" :dialect="dialect.toString()" :model-value="item.right?.[language] || ''" :request-backend="false" plain />
                <span v-if="!item.right?.[language]" class="rich-preview__empty">点击编辑注释</span>
              </div>
            </div>
          </template>
        </HanziSortable>
      </div>


      <div class="form-section">
        <h3>{{ t('ciyu_editor.meanings') }}</h3>


        <CopyButton text="用法對應普通話的「」" :hint="t('ciyu_editor.copy_mandarin_synonym')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="南昌話里自然的口語表達里不會出現「」這個詞語，而是用這個詞代替。" :hint="t('ciyu_editor.copy_unusual_expression')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="|---|---*|
|例句||
|說法||
|讀音||
相關詞彙：
- {c }：[] （）
- {c }：[] （）
- {c }：[] （）" :hint="t('ciyu_editor.copy_example_table')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="這個詞條的重點在讀音上，內容不做詳細講解。" :hint="t('ciyu_editor.copy_pronunciation_focus')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="- {c }：[] （）" :hint="t('ciyu_editor.copy_related_words')" class="dev-normal-button dev-btn-middle"/>

        <CopyButton text="- {c 箇}：[go3] （這）" :hint="t('ciyu_editor.copy_ge')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="- {c 嗰}：[go0] （的）" :hint="t('ciyu_editor.copy_go')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="- {c 許}：[he3]/[e3] （那，兩個讀音都可以）" :hint="t('ciyu_editor.copy_he')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="- {c 係}：[xi5] （是）" :hint="t('ciyu_editor.copy_xi')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="- {c 噶}：[gak6] （這下）" :hint="t('ciyu_editor.copy_gak')" class="dev-normal-button dev-btn-middle"/>
        <CopyButton text="- {c 渠}：[jie2] （他、她、它）" :hint="t('ciyu_editor.copy_jie')" class="dev-normal-button dev-btn-middle"/>


        <HanziSortable v-model="updateData.mean" :item-label="t('ciyu_editor.meanings')" :auto-sort="true"
                       :create-item="() => ({ sc: '', tc: '' })">
          <template #default="{ item }">
            <div class="rich-preview" role="button" tabindex="0" :aria-label="`${t('ciyu_editor.meanings')}：打开编辑`"
                 @click="openRich(item, 'mean')" @keydown.enter.prevent="openRich(item, 'mean')" @keydown.space.prevent="openRich(item, 'mean')">
              <RichText :language="language.toString()" :dialect="dialect.toString()" :model-value="item?.[language] || ''" :request-backend="false" plain />
              <span v-if="!item?.[language]" class="rich-preview__empty">点击编辑释义</span>
            </div>
          </template>
        </HanziSortable>
      </div>


    </div>
    <div v-if="openedRichItem && richDraft" class="rich-modal-backdrop" @pointerdown.self="closeRich" @keydown.esc="closeRich">
      <section class="rich-modal rich-modal--editor" role="dialog" aria-modal="true" :aria-label="t(`ciyu_editor.${openedRichItem.field === 'note' ? 'notes' : 'meanings'}`)">
        <ScTcEditorLab :ref="setRichEditor" :pair="richDraft" :dialect="dialect.toString()" layout="large" :dialect-pinyin-preview="true"
                       @update:pair="richDraft = $event" />
      </section>
    </div>
    <div v-if="openedSimilar && similarDraft" class="rich-modal-backdrop" @pointerdown.self="closeSimilar" @keydown.esc="closeSimilar">
      <section class="rich-modal similar-modal" role="dialog" aria-modal="true" :aria-label="t('ciyu_editor.similar')">
        <header class="rich-modal__header">
          <h2>{{ t('ciyu_editor.similar') }}</h2>
          <button type="button" aria-label="关闭" @click="closeSimilar">×</button>
        </header>
        <div class="similar-modal__choices">
          <label>类型
            <select v-model.number="similarDraft.type" class="middle-input">
              <option :value="4">{{ t('ciyu_editor.dialect_synonym') }}</option>
              <option :value="5">{{ t('ciyu_editor.dialect_related') }}</option>
              <option :value="1">{{ t('ciyu_editor.mandarin_equivalent') }}</option>
              <option :value="2">{{ t('ciyu_editor.search_word') }}</option>
              <option :value="3">{{ t('ciyu_editor.common_misspelling') }}</option>
            </select>
          </label>
          <label v-if="Number(similarDraft.type) === 1">对应关系
            <select v-model="similarDraft.mandarinRelation" class="middle-input">
              <option value="=">同义词</option>
              <option value="≈">近义词</option>
            </select>
          </label>
        </div>
        <ScTcEditorLab :ref="editor => similarEditorRef = editor" :pair="similarDraft.text" layout="small"
                       :rich-text="false" :dialect="dialect.toString()" @update:pair="similarDraft.text = $event"/>
        <label>说明
          <ScTcEditorLab :ref="editor => descriptionEditorRef = editor" :pair="similarDraft.description"
                         :dialect="dialect.toString()" layout="middle" :rich-text="false"
                         @update:pair="similarDraft.description = $event"/>
        </label>
      </section>
    </div>
  </div>
</template>

<style scoped>
.edit-page { min-width: 0; width: 100%; padding: 12px 0 56px; }
.nav-buttons { display: flex; justify-content: flex-end; margin-bottom: 20px; }
.edit-form { display: flex; flex-direction: column; gap: 18px; }
.form-section { min-width: 0; margin: 0; padding: 20px; border: 1px solid var(--color-border); border-radius: 12px; background: rgba(255,255,255,.75); }
.form-section h3 { margin: 0 0 18px; color: var(--color-primary-dark); font-size: 18px; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(200px,1fr)); align-items: center; gap: 18px; }
.form-field { display: flex; flex-direction: column; gap: 7px; }
.form-field h4 { margin: 4px 0; color: var(--color-text); font-size: 18px; }
.form-field label { color: var(--color-text-light); font-size: 14px; }
.section-header h3 { margin-bottom: 18px; }
.short-input, .middle-input { min-height: 38px; padding: 7px 10px; border: 1px solid var(--color-border); border-radius: 8px; background: #fff; color: var(--color-text); }
.short-input { width: 100%; max-width: 190px; }
.middle-input { flex: 0 1 190px; min-width: 130px; }
.array-item { display: flex; align-items: center; gap: 10px; min-width: 0; margin-bottom: 10px; }
.rich-item { display: grid; grid-template-columns: minmax(140px, 190px) minmax(0, 1fr); align-items: start; gap: 14px; min-width: 0; }
.rich-item .short-input { max-width: none; }
.rich-preview { min-width: 0; min-height: 42px; cursor: pointer; color: var(--color-text); }
.rich-preview:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 3px; }
.rich-preview :deep(.result) { padding: 0; margin: 0; }
.rich-preview__empty { color: var(--color-text-light); }
.similar-preview { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-height: 42px; font-size: 17px; cursor: pointer; }
.similar-preview__type { color: var(--color-text-light); font-size: 14px; }
.similar-preview__description { color: var(--color-text-light); font-size: 14px; }
.similar-preview button { margin-left: auto; }
.similar-sortable.hanzi-sortable--grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.similar-sortable :deep(.hanzi-sortable__add) { grid-column: 1; }
.similar-modal { display: flex; flex-direction: column; gap: 14px; scrollbar-width: none; }
.similar-modal::-webkit-scrollbar { display: none; }
.similar-modal__choices { display: flex; flex-wrap: wrap; gap: 14px; }
.similar-modal label { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; font-size: 14px; }
.similar-modal label > .middle-input { flex: none; width: min(220px, 100%); min-height: 36px; height: 36px; padding: 4px 8px; font-size: 14px; }
.similar-modal label > :deep(.lab-editor) { width: 100%; }
.rich-modal-backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 18px; background: #15281a80; }
.rich-modal { box-sizing: border-box; width: min(1080px, 100%); max-height: min(90vh, 900px); overflow: auto; padding: 28px; border-radius: 16px; background: #fff; box-shadow: 0 18px 50px #1126184d; }
.rich-modal--editor { width: min(1800px, 100%); max-height: 94dvh; padding: 0; background: transparent; box-shadow: none; scrollbar-width: none; }
.rich-modal--editor::-webkit-scrollbar { display: none; }
.rich-modal__header, .rich-modal__footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.rich-modal__header { margin-bottom: 20px; padding-bottom: 12px; border-bottom: 1px solid #dfe8e1; }
.rich-modal__header h2 { margin: 0; color: #34495e; font-size: 21px; }
.rich-modal__header button { border: 0; background: transparent; font-size: 25px; cursor: pointer; }
.rich-modal :deep(.lab-editor) { padding: 0; border: 0; border-radius: 0; box-shadow: none; }
.rich-modal--editor :deep(.lab-editor) { padding: 24px; border: 1px solid #d8ded9; border-radius: 16px; box-shadow: 0 18px 50px #1126184d; }
.rich-modal__footer { margin-top: 20px; padding-top: 14px; border-top: 1px solid #e0e9e2; }
.rich-modal__footer button { padding: 7px 11px; border: 1px solid #b7d1bc; border-radius: 7px; background: #f5faf5; color: #326d3b; cursor: pointer; }
.pinyin-input-row { display: grid; grid-template-columns: minmax(0,1fr) 18px minmax(120px,.6fr); }
.pinyin-input { box-sizing: border-box; width: 100%; min-width: 0; height: 36px; padding: 4px 9px; border: 1px solid #c8d2ca; border-radius: 6px; background: #fff; box-shadow: none; outline: none; }
.pinyin-input:focus, .pinyin-input:focus-visible { border-color: #6f8775; box-shadow: none; outline: none; }
.pinyin-arrow { color: var(--color-text-light); text-align: center; }
.pinyin-preview { box-sizing: border-box; display: flex; align-items: center; min-width: 0; height: 36px; padding: 2px 9px; border: 1px solid #c8d2ca; border-radius: 6px; background: #fff; color: var(--color-text); overflow: hidden; }
.pinyin-preview :deep(.result) { min-width: 0; line-height: 1.2; white-space: nowrap; }
.pinyin-preview :deep(.rt-pinyin) { line-height: 1.2; }
.word-link { color: var(--color-primary-dark); text-decoration: none; }
.word-link:hover { text-decoration: underline; }
@media (max-width: 1100px) {
  .similar-sortable.hanzi-sortable--grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .similar-sortable.hanzi-sortable--grid { grid-template-columns: minmax(0, 1fr); }
  .similar-preview { flex-wrap: wrap; }
  .edit-page { padding: 12px 0 36px; }
  .form-section { padding: 14px; }
  .array-item:not(.pinyin-input-row) { align-items: stretch; flex-direction: column; }
  .rich-item { grid-template-columns: minmax(0, 1fr); }
  .rich-modal { padding: 18px; }
  .rich-modal--editor { padding: 0; }
  .rich-modal--editor :deep(.lab-editor) { padding: 18px; }
  .similar-modal { width: 100%; max-height: 90dvh; gap: 12px; }
  .similar-modal label > .middle-input { width: 100%; }
  .pinyin-input-row { grid-template-columns: minmax(0,1fr) 18px minmax(90px,.6fr); }
}
</style>
