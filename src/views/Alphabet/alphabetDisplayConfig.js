// 字母表的展示规则集中在前端；未列出的方案使用通用字体。
const latin = { fontFamily: "'Cambria', 'Cambria Math', 'Charis SIL', serif", ipa: true }
const symbols = { fontFamily: "'Zhuyin Symbols', 'Pinyin AG', 'Cambria', 'Charis SIL', serif", ipa: false }
const traditionalCjk = "'Zhuyin Symbols', 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans CJK TC', 'HanaMinB', sans-serif"

const displayByCode = {
  bopomofo: symbols,
  'middle-chinese': symbols,
  hiragana: symbols,
  katakana: symbols,
  gairaigo: symbols,
  hangul: symbols,
  jungse: symbols,
  'suzhou-code': symbols,
}

export function alphabetDisplayConfig(code, language) {
  const base = displayByCode[code] || latin
  return language === 'tc' && !base.ipa ? { ...base, fontFamily: traditionalCjk } : base
}
