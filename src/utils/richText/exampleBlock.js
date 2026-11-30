export function emptyExample() {
  return { translation: '', word: '', pinyin: '', supplement: '', related: [] }
}

export function encodeExample(value) {
  const readable = text => /[\r\n]/.test(text) || text.startsWith('"') ? JSON.stringify(text) : text
  const pinyin = /[\r\n\[\]]/.test(value.pinyin)
    ? value.pinyin.replace(/[\[\]]/g, '') : `[${value.pinyin}]`
  return ['{ex}',
    '|---$|---|',
    `|lj|${readable(value.translation)}|`,
    `|sf|${readable(value.word)}|`,
    `|dy|${readable(pinyin)}|`,
    `|bc|${readable(value.supplement || '')}|`,
    '|#>| |',
    '{/ex}'].join('\n')
}

export function decodeExample(source) {
  if (source.startsWith('{ex}\n') && source.endsWith('\n{/ex}')) {
    try {
      const value = emptyExample()
      for (const line of source.split('\n').slice(1, -1)) {
        if (line === '|---$|---|' || line.startsWith('|#>|')) continue
        const row = line.match(/^\|(lj|sf|dy|bc)\|([\s\S]*)\|$/)
        if (row) {
          const raw = row[2]
          const parsed = raw.startsWith('"') ? JSON.parse(raw) : raw
          if (row[1] === 'lj') value.translation = parsed
          if (row[1] === 'sf') value.word = parsed
          if (row[1] === 'dy') value.pinyin = parsed.replace(/^\[|\]$/g, '')
          if (row[1] === 'bc') value.supplement = parsed
          continue
        }
        return null
      }
      return [value.translation, value.word, value.pinyin, value.supplement].every(item => typeof item === 'string')
        ? value : null
    } catch { return null }
  }
  return null
}

export function consumeExample(lines, start) {
  if (lines[start].trim() === '{ex}') {
    const end = lines.indexOf('{/ex}', start + 1)
    if (end < 0) return null
    const value = decodeExample(lines.slice(start, end + 1).join('\n'))
    return value ? { value, end: end + 1 } : null
  }
  return null
}

export function protectExampleBlocks(text) {
  const blocks = []
  const masked = text.replace(/^\{ex}\r?\n[\s\S]*?^\{\/ex}(?=\r?\n|$)/gm, block => {
    blocks.push(block)
    return `\uE000EX${blocks.length - 1}\uE001`
  })
  return { masked, restore: value => blocks.reduce((result, block, index) =>
    result.replace(`\uE000EX${index}\uE001`, block), value) }
}

export function checkExample(value) {
  const issues = []
  const check = (item, label) => {
    const chars = [...item.word].filter(char => /\p{Script=Han}/u.test(char))
    const pinyin = item.pinyin.match(/[A-Za-z\p{Letter}\p{Mark}]+[0-9]*/gu) || []
    if (chars.length !== pinyin.length)
      issues.push(`${label}：${chars.length} 字对应 ${pinyin.length} 个读音`)
  }
  check(value, '说法')
  value.related.forEach((item, index) => check(item, `相关词汇 ${index + 1}`))
  return issues
}

export function recognizeExample(source) {
  const rows = source.replace(/\r/g, '').split('\n').reduce((result, line) => {
    const cells = line.trim().startsWith('|') ? line.trim().split('|').slice(1, -1)
      : line.includes('\t') ? line.split('\t') : null
    if (cells?.length === 2) result.push({ key: cells[0].trim(), value: cells[1].trim() })
    else if (result.length && line.trim()) result[result.length - 1].value += `\n${line.trim()}`
    return result
  }, [])
    .filter(row => !/^:?-{2,}/.test(row.key))
  if (!rows.some(row => ['说法', '說法', '读音', '讀音'].includes(row.key))) return null
  const result = emptyExample()
  result.translation = rows.find(row => ['例句', '例句翻译'].includes(row.key))?.value || ''
  result.supplement = rows.find(row => ['补充', '補充'].includes(row.key))?.value || ''
  result.word = rows.find(row => ['说法', '說法'].includes(row.key))?.value || ''
  result.pinyin = (rows.find(row => ['读音', '讀音'].includes(row.key))?.value || '').replace(/^\[|\]$/g, '')
  return result
}

export function exampleSegments(word, related) {
  const keywords = related.map(row => row.word).filter(Boolean).sort((a, b) => b.length - a.length)
  const result = []
  for (let index = 0; index < word.length;) {
    const keyword = keywords.find(item => word.startsWith(item, index))
    if (keyword) { result.push({ text: keyword, keyword: true }); index += keyword.length }
    else { result.push({ text: word[index], keyword: false }); index++ }
  }
  return result
}

export function exampleRubyHtml(value) {
  const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const syllables = value.pinyin.match(/[A-Za-z\p{Letter}\p{Mark}]+[0-9]*/gu) || []
  const count = [...value.word].filter(char => /\p{Script=Han}/u.test(char)).length
  if (count !== syllables.length) return `<div class="rt-example-reading">${examplePinyinHtml(value.pinyin)}</div><div class="rt-example-word">${escape(value.word)}</div>`
  let index = 0
  return exampleSegments(value.word, value.related).map(segment => [...segment.text].map(char => {
    const base = segment.keyword ? `<span class="rt-example-keyword">${escape(char)}</span>` : escape(char)
    if (char === '\n') return '<br>'
    if (!/\p{Script=Han}/u.test(char)) return base
    const raw = syllables[index++]
    return `<ruby>${base}<rt data-raw-pinyin="${escape(raw)}">${escape(raw)}</rt></ruby>`
  }).join('')).join('')
}

export function examplePinyinHtml(value) {
  const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const pattern = /[A-Za-z\p{Letter}\p{Mark}]+[0-9]*/gu
  let html = ''
  let offset = 0
  for (const match of value.matchAll(pattern)) {
    html += escape(value.slice(offset, match.index))
    html += `<span data-raw-pinyin="${escape(match[0])}">${escape(match[0])}</span>`
    offset = match.index + match[0].length
  }
  return html + escape(value.slice(offset))
}
