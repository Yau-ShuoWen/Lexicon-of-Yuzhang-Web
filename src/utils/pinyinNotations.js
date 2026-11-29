export function selectPinyinPairs(pairs) {
    if (!pairs.some(pair => pair.tag)) return pairs

    const available = pairs.filter(pair => pair.tag !== 'putonghua' && pair.tag !== 'keyboard')
    const order = ['standard', 'ganCommon', 'yzcIPA', 'dictIPA', 'other']
    const orderByTag = new Map(order.map((tag, index) => [tag, index]))
    return available.sort((left, right) => (orderByTag.get(left.tag) ?? Infinity) - (orderByTag.get(right.tag) ?? Infinity))
}
