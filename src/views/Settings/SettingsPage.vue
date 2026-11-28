<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useHead } from '@vueuse/head'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { saveUserSettings, useUserSettings } from '../../utils/userSettings.js'
import { accountSettings, setLacKeyboardScheme } from '../../utils/accountSettings.js'
import { formatRichText } from '../../utils/textFormatter.js'
import { getLanguageFromPath } from '../../utils/languageSwitcher.js'
import UnifiedModal from '../../components/Window/UnifiedModal.vue'
import languageIcon from '../../assets/icons/LanguageAndDialect/transfer_sc_tc.svg'
import soundIcon from '../../assets/icons/audio.svg'
import calendarIcon from '../../assets/icons/calendar/book.svg'
import pinyinIcon from '../../assets/icons/settings/pinyin.svg'

const settings = useUserSettings()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const currentLanguageInRoute = () => getLanguageFromPath(route.path)
const pendingLanguageStyle = ref(currentLanguageInRoute() || settings.languageStyle)
const languageConfirmVisible = ref(false)
useHead({title: computed(() => `${t('settingsPage.title')}｜${t('settingsPage.brand')}`)})

const languageOptions = [
  {value: 'sc', labelKey: 'simplifiedChinese'},
  {value: 'tc', labelKey: 'traditionalChinese'}
]
const mandarinOptions = [
  {value: 'pinyin', labelKey: 'pinyin'},
  {value: 'zhuyin', labelKey: 'zhuyin'},
  {value: 'parallel', labelKey: 'parallel'}
]
const weekdayOptions = [
  {value: 'weekday', labelKey: 'weekday', preview: ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']},
  {value: 'youbi', labelKey: 'youbi', preview: ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日']}
]

const languageChanged = computed(() => pendingLanguageStyle.value !== currentLanguageInRoute())
const todayIndex = (new Date().getDay() + 6) % 7
const todayPreview = computed(() => weekdayOptions.find(item => item.value === settings.weekdayStyle).preview[todayIndex])
const generalPinyinPreview = computed(() => settings.generalDialectPinyin === 'ganCommon'
  ? '豫章：[yu5 zong1]'
  : '豫章：[ü̉ zòng]')
const dictionaryPinyinPreview = computed(() => settings.dictionaryPinyin === 'dictIPA'
  ? '豫章：[-y˨˩ tsɔŋ˦˨]'
  : generalPinyinPreview.value)
const inputSchemePreview = computed(() => accountSettings.lacKeyboardScheme === 'yzc'
  ? 'dën → den　cẹn → ceen'
  : 'dën → deen　cẹn → cen')

watch(settings, value => saveUserSettings({...value}), {deep: true})

function saveLanguageStyle() {
  if (!languageChanged.value) return
  languageConfirmVisible.value = true
}

async function confirmLanguageStyle() {
  if (!languageChanged.value) return
  const language = pendingLanguageStyle.value
  languageConfirmVisible.value = false
  settings.languageStyle = language
  await nextTick()
  localStorage.setItem('user-language', language)
  window.location.assign(router.resolve({
    name: 'Settings',
    params: {language, dialect: route.params.dialect || 'lac'}
  }).href)
}
</script>

<template>
  <main class="settings-page">
    <div class="settings-content">
      <section id="display-settings" class="settings-group">
        <div class="group-header">
          <span class="group-icon"><img :src="languageIcon" alt=""></span>
          <div><h2>{{ t('settingsPage.display') }}</h2></div>
        </div>
        <div class="setting-row setting-row--compact">
          <div class="setting-copy"><h3>{{ t('settingsPage.websiteLanguage') }}</h3></div>
          <div class="setting-control setting-control--language">
            <div class="language-choice-line">
              <div class="radio-options">
                <label v-for="option in languageOptions" :key="option.value">
                  <input v-model="pendingLanguageStyle" type="radio" name="language-style" :value="option.value">
                  <span>{{ t(`settingsPage.${option.labelKey}`) }}</span>
                </label>
              </div>
              <button class="save-button" type="button" :disabled="!languageChanged" @click="saveLanguageStyle">{{ t('settingsPage.saveLanguage') }}</button>
            </div>
          </div>
        </div>
        <div id="pronunciation-settings" class="setting-row setting-row--compact">
          <div class="setting-copy"><h3>{{ t('settingsPage.mandarinNotation') }}</h3></div>
          <div class="setting-control">
            <div class="mandarin-choice-line">
              <div class="radio-options">
                <label v-for="option in mandarinOptions" :key="option.value">
                  <input v-model="settings.mandarinNotation" type="radio" name="mandarin-notation" :value="option.value">
                  <span>{{ t(`settingsPage.${option.labelKey}`) }}</span>
                </label>
              </div>
              <div class="mandarin-preview"><span>豫章：</span>
                <span v-if="settings.mandarinNotation !== 'zhuyin'" class="mandarin-preview-pinyin">yù zhāng</span>
                <span v-if="settings.mandarinNotation === 'parallel'" aria-hidden="true">/</span>
                <span v-if="settings.mandarinNotation !== 'pinyin'" class="mandarin-preview-zhuyin">ㄩˋ ㄓㄤ</span>
              </div>
            </div>
          </div>
        </div>
      </section>
        <section id="dialect-pinyin-settings" class="settings-group">
          <div class="group-header dialect-group-header">
            <span class="group-icon"><img :src="pinyinIcon" alt=""></span>
            <h2>{{ t('settingsPage.dialectPinyin') }}</h2>
          </div>
          <div class="setting-row setting-row--stacked dialect-heading"><h3>{{ t('settingsPage.nanchang') }}</h3></div>
          <div class="setting-row setting-row--compact dialect-setting-row">
            <div class="setting-copy"><h3>{{ t('settingsPage.generalText') }}</h3></div>
            <div class="dialect-choice-line">
              <div class="radio-options">
                <label><input v-model="settings.generalDialectPinyin" type="radio" name="general-dialect-pinyin" value="standard"><span>{{ t('settingsPage.standardPinyin') }}</span></label>
                <label><input v-model="settings.generalDialectPinyin" type="radio" name="general-dialect-pinyin" value="ganCommon"><span>{{ t('settingsPage.ganCommonPinyin') }}</span></label>
              </div>
              <div class="dialect-preview" v-html="formatRichText(generalPinyinPreview)"></div>
            </div>
          </div>
          <div class="setting-row setting-row--compact dialect-setting-row">
            <div class="setting-copy"><h3>{{ t('settingsPage.dictionaryText') }}</h3></div>
            <div class="dialect-choice-line">
              <div class="radio-options">
                <label><input v-model="settings.dictionaryPinyin" type="radio" name="dictionary-pinyin" value="selected"><span>{{ t(settings.generalDialectPinyin === 'ganCommon' ? 'settingsPage.ganCommonPinyin' : 'settingsPage.standardPinyin') }}</span></label>
                <label><input v-model="settings.dictionaryPinyin" type="radio" name="dictionary-pinyin" value="dictIPA"><span>{{ t('settingsPage.dictionaryIPA') }}</span></label>
              </div>
              <div class="dialect-preview" v-html="formatRichText(dictionaryPinyinPreview)"></div>
            </div>
          </div>
          <div id="input-method-settings" class="setting-row setting-row--compact dialect-setting-row">
            <div class="setting-copy"><h3>{{ t('settingsPage.specialInput') }}</h3></div>
            <div class="dialect-choice-line">
              <div class="radio-options input-scheme-control">
                <label>
                  <input type="radio" name="input-scheme" :checked="accountSettings.lacKeyboardScheme === 'yzc'" @change="setLacKeyboardScheme('yzc')">
                  <span>{{ t('settingsPage.standardPinyin') }}</span>
                </label>
                <label>
                  <input type="radio" name="input-scheme" :checked="accountSettings.lacKeyboardScheme === 'gon'" @change="setLacKeyboardScheme('gon')">
                  <span>{{ t('settingsPage.ganCommonInput') }}</span>
                </label>
              </div>
              <div class="dialect-preview input-scheme-preview">{{ inputSchemePreview }}</div>
            </div>
          </div>
        </section>

        <section id="general-settings" class="settings-group">
          <div class="group-header">
            <span class="group-icon group-icon--amber"><img :src="calendarIcon" alt=""></span>
            <div><h2>{{ t('settingsPage.generalSettings') }}</h2></div>
          </div>
          <div class="setting-row setting-row--simple">
            <div class="setting-copy setting-copy--icon">
              <span class="row-icon"><img :src="soundIcon" alt=""></span>
              <div><h3>{{ t('settingsPage.sound') }}</h3></div>
            </div>
            <label class="switch-control">
              <input v-model="settings.soundEnabled" type="checkbox">
              <span class="switch-track"><span class="switch-thumb"></span></span>
            </label>
          </div>
          <div class="setting-row setting-row--stacked">
            <div class="setting-copy"><h3>{{ t('settingsPage.calendarName') }}</h3></div>
            <div class="setting-control setting-control--calendar">
              <div class="control-line">
              <div class="radio-options">
                <label v-for="option in weekdayOptions" :key="option.value">
                  <input v-model="settings.weekdayStyle" type="radio" name="weekday-style" :value="option.value">
                  <span>{{ t(`settingsPage.${option.labelKey}`) }}</span>
                </label>
              </div>
              <div class="inline-preview today-preview"><strong>{{ todayPreview }}</strong></div>
              </div>
            </div>
          </div>
        </section>
    </div>
  </main>
  <UnifiedModal v-model="languageConfirmVisible" :title="t('settingsPage.confirmTitle')" size="small" :backdrop-blur="false">
    <p class="language-confirm-message">{{ t('settingsPage.confirmMessage') }}</p>
    <template #footer>
      <button class="modal-cancel-button" type="button" @click="languageConfirmVisible = false">{{ t('settingsPage.cancel') }}</button>
      <button class="modal-confirm-button" type="button" @click="confirmLanguageStyle">{{ t('settingsPage.confirm') }}</button>
    </template>
  </UnifiedModal>
</template>

<style scoped>
.settings-page{width:min(1100px,calc(100% - 40px));margin:0 auto;padding:38px 0 80px;color:#202622}.page-header{display:flex;align-items:flex-start;gap:16px;margin-bottom:28px}.back-button{flex:0 0 auto;margin-top:4px}.page-eyebrow{margin:0 0 4px;color:#2f6a43;font-size:.78rem;font-weight:700;letter-spacing:0}.page-header h1{margin:0;color:#18201a;font-size:2rem;line-height:1.2;letter-spacing:0}.page-summary{margin:7px 0 0;color:#68716a;font-size:.95rem;line-height:1.55}.settings-layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:28px;align-items:start}.settings-sidebar{position:sticky;top:94px;padding:18px 12px 14px;border:1px solid #dfe4e0;border-radius:8px;background:#fff;box-shadow:0 4px 16px rgba(24,32,26,.04)}.sidebar-title{margin:0 10px 10px;color:#8a918c;font-size:.75rem;font-weight:700}.settings-nav{display:grid;gap:3px}.settings-nav a{display:block;padding:10px 12px;border-radius:6px;color:#3e4740;font-size:.92rem;font-weight:600;text-decoration:none;transition:background .18s ease,color .18s ease}.settings-nav a:hover,.settings-nav a:focus-visible{color:#21643b;background:#edf6f0;outline:none}.save-status{display:flex;align-items:center;gap:8px;margin:16px 10px 0;padding-top:14px;border-top:1px solid #edf0ed;color:#778079;font-size:.74rem;line-height:1.4}.status-dot{width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:#3c8f55;box-shadow:0 0 0 3px #e5f3e9}.settings-content{display:grid;gap:20px;min-width:0}.settings-group{scroll-margin-top:96px;overflow:hidden;border:1px solid #dfe4e0;border-radius:8px;background:#fff;box-shadow:0 4px 16px rgba(24,32,26,.04)}.group-header{display:flex;align-items:center;gap:13px;padding:20px 22px;border-bottom:1px solid #e8ece9;background:#fbfcfb}.group-icon{display:grid;place-items:center;width:38px;height:38px;flex:0 0 38px;border-radius:8px;background:#e8f4eb}.group-icon--blue{background:#e9f0f8}.group-icon--amber{background:#f8f0df}.group-icon img{width:21px;height:21px;object-fit:contain}.group-header h2{margin:0 0 3px;color:#202622;font-size:1.08rem;line-height:1.3;letter-spacing:0}.group-header p,.setting-copy p{margin:0;color:#747d76;font-size:.84rem;line-height:1.55}.setting-row{display:grid;grid-template-columns:minmax(170px,.7fr) minmax(340px,1.3fr);gap:28px;padding:24px 22px}.setting-row+.setting-row{border-top:1px solid #edf0ed}.setting-row--stacked{grid-template-columns:1fr;gap:16px}.setting-row--simple{align-items:center}.setting-copy h3{margin:0 0 5px;color:#2d342f;font-size:.95rem;line-height:1.4;letter-spacing:0}.setting-control{min-width:0}.segmented-control{display:grid;gap:6px;padding:5px;border:1px solid #d9dfda;border-radius:8px;background:#f3f5f3}.segmented-control--two{grid-template-columns:repeat(2,minmax(0,1fr))}.segmented-control--three{grid-template-columns:repeat(3,minmax(0,1fr))}.segmented-control label{position:relative;display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:7px 10px;border:1px solid transparent;border-radius:6px;color:#4d5650;font-size:.88rem;font-weight:600;cursor:pointer;transition:.18s ease}.segmented-control label:hover{color:#215f37;background:#fff}.segmented-control label.selected{border-color:#cbd7ce;color:#1d5c33;background:#fff;box-shadow:0 1px 4px rgba(26,44,31,.08)}.segmented-control input,.pin-label input,.switch-control input{position:absolute;opacity:0;pointer-events:none}.option-icon{display:grid;place-items:center;width:26px;height:26px;flex:0 0 26px;border-radius:6px;background:#E4F1E8}.option-icon img{width:19px;height:19px;object-fit:contain}.option-icon--double{display:flex}.option-icon--double img+img{width:14px;margin-left:-5px}.inline-preview{display:flex;align-items:center;justify-content:space-between;gap:18px;min-height:46px;margin-top:10px;padding:8px 13px;border-left:3px solid #77a585;border-radius:0 6px 6px 0;background:#f6f8f6}.inline-preview span,.preview-panel>p{margin:0;color:#7a827c;font-size:.75rem;font-weight:600}.inline-preview strong{color:#344038;font-size:.9rem;text-align:right}.phonetic,.preview-row strong{font-family:'Cambria','Charis SIL',serif}.dialect-layout{display:grid;grid-template-columns:minmax(300px,1fr) minmax(270px,.85fr);gap:18px;align-items:start}.dialect-options{overflow:hidden;border:1px solid #dfe4e0;border-radius:7px}.dialect-option{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:54px;padding:7px 9px 7px 13px;background:#fff}.dialect-option+.dialect-option{border-top:1px solid #edf0ed}.dialect-option.disabled{color:#a2aaa4;background:#fbfcfb}.check-label{display:flex;align-items:center;gap:11px;min-width:0;cursor:pointer}.check-label input{width:18px;height:18px;flex:0 0 auto;margin:0;accent-color:#2e7245}.check-label span{display:flex;align-items:baseline;gap:7px;min-width:0}.check-label strong{font-size:.86rem;line-height:1.35}.check-label small{color:#858d87;font-size:.72rem;white-space:nowrap}.pin-label{position:relative;display:grid;place-items:center;width:36px;height:36px;flex:0 0 36px;border-radius:6px;color:#9aa29c;cursor:pointer;transition:.18s ease}.pin-label:hover{color:#2e7245;background:#edf6f0}.pin-label:has(input:checked){color:#24673b;background:#e4f1e8}.pin-label:has(input:disabled){opacity:.35;cursor:not-allowed}.pin-label svg{width:20px;height:20px;fill:currentColor;transform:rotate(-8deg)}.preview-panel{overflow:hidden;border:1px solid #dfe4e0;border-radius:7px;background:#fbfcfb}.preview-panel>p{padding:12px 13px;border-bottom:1px solid #e5e9e6}.preview-list{padding:6px}.preview-row{display:grid;grid-template-columns:minmax(105px,.9fr) 1fr;gap:10px;align-items:baseline;padding:9px 8px;border-radius:5px}.preview-row span{color:#747d76;font-size:.73rem}.preview-row strong{color:#333b35;font-size:.9rem}.preview-row.pinned{background:#e8f3eb}.preview-row.pinned span:after{content:' · 置顶';color:#2b7243}.setting-copy--icon{display:flex;align-items:center;gap:12px}.row-icon{display:grid;place-items:center;width:36px;height:36px;flex:0 0 36px;border-radius:7px;background:#f0f3f1}.row-icon img{width:20px;height:20px;object-fit:contain}.switch-control{display:flex;align-items:center;justify-content:flex-end;gap:10px;color:#515a53;font-size:.82rem;font-weight:600;cursor:pointer}.switch-track{position:relative;width:46px;height:26px;flex:0 0 46px;border-radius:999px;background:#bdc5bf;transition:.2s ease}.switch-thumb{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:.2s ease}.switch-control input:checked+.switch-track{background:#2e7245}.switch-control input:checked+.switch-track .switch-thumb{transform:translateX(20px)}.setting-control--calendar{max-width:520px}.today-preview strong{color:#2a6740}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
@media(max-width:820px){.settings-page{width:min(100% - 28px,760px);padding:28px 0 56px}.settings-layout{grid-template-columns:1fr;gap:14px}.settings-sidebar{position:static;padding:7px;overflow-x:auto}.sidebar-title,.save-status{display:none}.settings-nav{display:flex;min-width:max-content}.settings-nav a{padding:9px 13px}.setting-row{grid-template-columns:1fr;gap:14px}}
@media(max-width:560px){.settings-page{width:min(100% - 20px,520px);padding-top:22px}.page-header{margin-bottom:20px}.page-header h1{font-size:1.65rem}.page-summary{font-size:.86rem}.group-header,.setting-row{padding:18px 15px}.segmented-control--three{grid-template-columns:1fr}.dialect-layout{grid-template-columns:1fr}.check-label span{display:grid;gap:1px}.setting-row--simple{grid-template-columns:1fr auto}.setting-row--simple .setting-copy p{display:none}.switch-control>span:last-child{display:none}.preview-row{grid-template-columns:1fr;gap:3px}}
.page-header{margin-bottom:22px}
.home-button{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:6px 12px;border:1px solid #ccd3ce;border-radius:4px;color:#58615a;background:#f8f9f8;font-size:.875rem;text-decoration:none;white-space:nowrap;transition:background .18s ease,border-color .18s ease,color .18s ease}
.home-button:hover{border-color:#9fb7a6;color:#27683d;background:#edf5ef}
.control-line{display:flex;align-items:stretch;gap:12px}
.radio-options{display:flex;align-items:center;flex-wrap:wrap;gap:12px 22px;min-height:40px}
.radio-options label{display:inline-flex;align-items:center;gap:9px;min-height:36px;padding:2px 4px;color:#344b3a;font-size:1rem;cursor:pointer}
.radio-options input{width:20px;height:20px;flex:0 0 20px;margin:0;accent-color:#315e40;cursor:pointer}
.radio-options input:focus-visible{outline:2px solid #315e40;outline-offset:3px}
.radio-options label:has(input:disabled){color:#858d87;cursor:not-allowed}
.radio-options input:disabled{cursor:not-allowed}
.control-line .inline-preview{flex:1;justify-content:center;min-width:180px;margin-top:0;border-left:0;border-radius:6px}
.language-choice-line{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px}
.mandarin-choice-line{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.mandarin-preview{display:flex;align-items:center;gap:4px;padding:8px 12px;border-radius:6px;background:#f6f8f6;color:#344038;white-space:nowrap}
.mandarin-preview-pinyin{font-family:'Pinyin AG','Cambria','Cambria Math',serif}
.mandarin-preview-zhuyin{font-family:'Zhuyin Symbols','DFKai-SB','PMingLiU','MingLiU',serif}
.mandarin-preview,.dialect-preview{font-size:1.1rem}
.dialect-heading{padding-top:14px;padding-bottom:14px}
.dialect-heading h3{margin:0;font-size:1.05rem}
.dialect-choice-line{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0;overflow-x:auto}
.dialect-choice-line .radio-options{flex-wrap:nowrap;flex:0 0 auto}
.dialect-choice-line .radio-options label{white-space:nowrap}
.dialect-preview{padding:8px 12px;border-radius:6px;background:#f6f8f6;color:#344038;white-space:nowrap}
.dialect-preview :deep(.rt-pinyin),.dialect-preview :deep(.rt-ipa-syllable),.dialect-preview :deep(.rt-ipa){font-size:1em}
.dialect-choice-line .dialect-preview{flex:0 0 auto;margin-left:auto}
.dialect-setting-row .setting-copy h3{white-space:nowrap}
.input-scheme-preview{font-family:'Pinyin AG','Cambria',serif}
.setting-row--compact{grid-template-columns:170px minmax(0,1fr);align-items:center;gap:18px;padding-top:12px;padding-bottom:12px}
.setting-row--compact .setting-copy h3{margin:0}
.save-button{display:block;margin:0;padding:8px 15px;border:0;border-radius:6px;color:#fff;background:#2e7245;font-size:.82rem;font-weight:600;cursor:pointer;transition:background .18s ease}
.save-button:disabled{color:#929994;background:#e5e9e6;cursor:not-allowed}
.setting-row--simple{grid-template-columns:1fr auto}
.setting-control--calendar{max-width:none}
.control-line .inline-preview{flex:0 1 250px;width:250px;min-width:150px}
.control-line .inline-preview strong{font-size:1rem}
.settings-content{width:min(920px,100%);margin:0 auto}
.page-header{width:min(920px,100%);margin-left:auto;margin-right:auto}
.control-line .inline-preview{margin-left:auto;justify-content:flex-end;text-align:right}
@media(max-width:680px){.control-line{display:grid;grid-template-columns:1fr}.control-line .inline-preview{width:auto;min-width:0;margin-left:0;justify-content:flex-end;text-align:right}.setting-row--simple{grid-template-columns:1fr auto}}
@media(max-width:680px){.setting-row--compact{grid-template-columns:1fr;gap:6px}.language-choice-line{align-items:flex-start}}
@media(max-width:680px){.mandarin-preview{margin-left:auto}}
.pinyin-block-preview{min-width:0}
.dialect-selector{display:grid;gap:10px}.dialect-options--active .dialect-option{justify-content:flex-start;padding-left:9px;cursor:grab;transition:opacity .15s ease,background .15s ease}.dialect-options--active .dialect-option:active{cursor:grabbing}.dialect-options--active .dialect-option.dragging{opacity:.45;background:#edf5ef}.drag-handle{width:22px;flex:0 0 22px;color:#9aa39c;font-size:1.2rem;line-height:1;text-align:center}.dialect-option-copy{display:flex;align-items:baseline;gap:7px;min-width:0;flex:1}.dialect-option-copy strong{color:#343c36;font-size:.86rem;line-height:1.35}.dialect-option-copy small{color:#858d87;font-size:.72rem;white-space:nowrap}.notation-action{display:grid;place-items:center;width:32px;height:32px;flex:0 0 32px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;font-size:1.25rem;line-height:1;cursor:pointer;transition:.15s ease}.notation-action--remove{color:#8b615f}.notation-action--remove:hover:not(:disabled){border-color:#e2cfcd;background:#fbf1f0}.notation-action--remove:disabled{color:#c8cdca;cursor:not-allowed}.notation-action--add{color:#276c3e}.notation-action--add:hover{border-color:#c9ddcf;background:#edf6f0}.dialect-disabled{overflow:hidden;border:1px solid #d8ddda;border-radius:7px;background:#eef0ef}.dialect-disabled>p{margin:0;padding:8px 12px;border-bottom:1px solid #dadddb;color:#858c87;font-size:.72rem;font-weight:600}.dialect-option--disabled{justify-content:flex-start;min-height:48px;padding-left:13px;background:transparent}.dialect-option--disabled+.dialect-option--disabled{border-top:1px solid #dadddb}.dialect-option--disabled .dialect-option-copy strong{color:#818984}.dialect-disabled--empty{display:none}
.preview-popup{overflow:hidden;border:1px solid #dfe4e0;border-radius:8px;background:#fff}
.preview-popup :deep(.pinyin-result-label),
.preview-popup :deep(.pinyin-result-value),
.preview-popup :deep(.pinyin-result-copy){height:50px;min-height:50px;padding-top:0;padding-bottom:0}
.dialect-group-header h2{margin:0;font-size:1.2rem}.dialect-group-header .reset-notations-button{margin-left:auto}.reset-notations-button{min-height:36px;padding:6px 12px;border:1px solid #b8cdbd;border-radius:6px;color:#1e5721;background:#fff;font-size:.84rem;cursor:pointer;transition:background .15s ease,border-color .15s ease}.reset-notations-button:hover{border-color:#78a384;background:#f2f7f3}.reset-notations-button:focus-visible{outline:2px solid #1e5721;outline-offset:2px}.dialect-layout{grid-template-columns:minmax(300px,1fr) minmax(270px,.85fr);gap:18px}.dialect-options--active .dialect-option{min-height:50px}.dialect-option-note{color:#858d87;font-size:.86rem;font-weight:400;white-space:nowrap}
@media(max-width:820px){.dialect-layout{grid-template-columns:1fr;gap:20px}}
.settings-page{padding-top:20px}
.input-method-header h2{margin:0}
.input-method-help{display:grid;place-items:center;width:30px;height:30px;padding:3px;border:0;border-radius:50%;background:transparent;cursor:pointer}
.input-method-help img{display:block;width:22px;height:22px}
.input-method-help:focus-visible{outline:2px solid #1e5721;outline-offset:2px}
.input-scheme-control{box-sizing:border-box}
.input-method-status{margin:0;color:#858d87;font-size:.82rem}
.language-confirm-message{margin:0;line-height:1.7}
.modal-cancel-button,.modal-confirm-button{min-height:36px;padding:7px 16px;border:1px solid #b8cdbd;border-radius:6px;background:#fff;color:#1e5721;font-size:.88rem;cursor:pointer}
.modal-confirm-button{border-color:#1e5721;background:#1e5721;color:#fff}
@media(max-width:560px){.settings-page{padding-top:12px}}
</style>
