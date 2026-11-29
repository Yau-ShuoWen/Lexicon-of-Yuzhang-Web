import { reactive, ref } from 'vue'
import router from '../router/index.js'
import { getLocalLacKeyboardScheme, LAC_KEYBOARD_SCHEME_KEY } from './lacKeyboardScheme.js'

const LINGUISTIC_ROUTES = new Set([
  'PinyinTable', 'Search', 'HanziDetail', 'CiyuDetail', 'StudyQuestion',
  'TestPinyinAndIPA', 'HanziCreator', 'HanziFilter', 'HanziEditor',
  'CiyuCreator', 'CiyuFilter', 'CiyuEditor', 'PinyinEditor',
  'ReferenceFilter', 'ReferenceEditor', 'StudyWordCardFilter', 'StudyWordCardEditor'
])

export const pinyinSchemeRevision = ref(0)
export const accountSettings = reactive({ lacKeyboardScheme: getLocalLacKeyboardScheme() })

function refreshCurrentLinguisticView() {
  const route = router.currentRoute.value
  if (route.params.dialect === 'lac' && LINGUISTIC_ROUTES.has(route.name))
    pinyinSchemeRevision.value += 1
}

export function setLacKeyboardScheme(value) {
  if (!['gon', 'yzc'].includes(value) || value === accountSettings.lacKeyboardScheme) return
  localStorage.setItem(LAC_KEYBOARD_SCHEME_KEY, value)
  accountSettings.lacKeyboardScheme = value
  refreshCurrentLinguisticView()
}

window.addEventListener('storage', event => {
  if (event.key !== LAC_KEYBOARD_SCHEME_KEY) return
  const value = getLocalLacKeyboardScheme()
  if (value === accountSettings.lacKeyboardScheme) return
  accountSettings.lacKeyboardScheme = value
  refreshCurrentLinguisticView()
})
