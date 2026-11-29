import { request } from '../../services/request.js'
import { formatRichText } from '../textFormatter.js'

const cache = new Map()

export async function hydrateExamplePinyin(root, dialect) {
  if (!root || !dialect) return
  const annotations = [...root.querySelectorAll('rt[data-raw-pinyin], span[data-raw-pinyin]')]
  if (!annotations.length) return
  const raw = [...new Set(annotations.map(element => element.dataset.rawPinyin))]
  const missing = raw.filter(item => !cache.has(`${dialect}:${item}`))
  if (missing.length) {
    try {
      const display = await request(`/api/proofread/display-pinyin/${encodeURIComponent(dialect)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(missing)
      })
      missing.forEach((item, index) => cache.set(`${dialect}:${item}`, display[index] || item))
    } catch { return }
  }
  for (const element of annotations) {
    if (!element.isConnected) continue
    const display = cache.get(`${dialect}:${element.dataset.rawPinyin}`)
    if (!display) continue
    const escaped = display.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    element.innerHTML = formatRichText(`[${escaped}]`)
  }
  const language = window.location.pathname.split('/')[1]
  for (const sentence of root.querySelectorAll('.rt-example-sentence[data-example-pinyin]')) {
    const units = sentence.querySelectorAll('rt[data-raw-pinyin]')
    if (!units.length) continue
    const rawPhrase = [...units].map(unit => unit.dataset.rawPinyin).join(' ')
    const key = `${language}:${dialect}:${rawPhrase}`
    if (!cache.has(key)) {
      try {
        const body = new URLSearchParams({ text: `[${rawPhrase}]` })
        const result = await request(`/api/proofread/check/${language}/${dialect}`, {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
        })
        const html = document.createElement('div')
        html.innerHTML = formatRichText(result.right || '')
        cache.set(key, html.querySelector('.rt-pinyin-trigger[data-pinyin-data]')?.dataset.pinyinData || '')
      } catch { cache.set(key, '') }
    }
    const payload = cache.get(key)
    if (!payload) continue
    for (const unit of units) {
      if (!unit.isConnected) continue
      unit.classList.add('rt-pinyin-trigger')
      unit.dataset.pinyinData = payload
      unit.setAttribute('role', 'button')
      unit.tabIndex = 0
    }
  }
}
