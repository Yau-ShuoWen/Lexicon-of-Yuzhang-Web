import { consumeBlockquote } from './blockquote.js'
import { getRouteContext, parseInline } from './inline.js'
import { consumeTable } from './table.js'
import { consumeExample, examplePinyinHtml, exampleRubyHtml } from './exampleBlock.js'

function renderExample(value) {
    const escape = text => String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    const related = value.related.length
        ? `<div class="rt-example-related">相关词汇：${value.related.map(item => `${escape(item.word)} ${examplePinyinHtml(item.pinyin)}`).join('；')}</div>` : ''
    const supplement = value.supplement ? `<div class="rt-example-supplement">${escape(value.supplement)}</div>` : ''
    return `<div class="rt-example"><div class="rt-table-shadow-frame"><div class="rt-table-wrap"><table class="rt-table rt-table-auto rt-table-left-header rt-example-table"><tbody><tr><th scope="row">例句</th><td class="rt-example-translation">${escape(value.translation)}</td></tr><tr><th scope="row">说法</th><td class="rt-example-sentence" data-example-pinyin="${escape(value.pinyin)}">${exampleRubyHtml(value)}</td></tr></tbody></table></div></div>${supplement}${related}</div>`
}

function splitStructuralLines(text) {
    const lines = []
    let current = ''
    let curlyDepth = 0

    for (let index = 0; index < text.length; index++) {
        const char = text[index]
        if (char === '{' && (curlyDepth > 0 || /^\{[a-z][a-z0-9]*\s/.test(text.slice(index)))) curlyDepth++
        if (char === '}' && curlyDepth > 0) curlyDepth--

        if (char === '\n' && curlyDepth === 0) {
            lines.push(current)
            current = ''
        } else {
            current += char
        }
    }
    lines.push(current)
    return lines
}

function renderLine(line, orderedIndex, context) {
    const picture = line.match(/^\{p (?:(.*?)=>)?([1-9][0-9]*|[0-9a-f-]{36})(?:~([0-9]{2,3}))?}\s*$/)
    if (picture && context.diaryPictures && context.images) {
        const caption = picture[1]?.trim() || ''
        const image = context.images?.[picture[2]]
        const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
        return {
            html: image?.url
                ? `<figure class="rt-picture"><img src="${escape(image.thumbnailUrl || image.url)}" data-image-id="${picture[2]}" alt="${escape(caption)}" loading="lazy" style="${picture[3] ? `width:${Math.min(900, Math.max(80, Number(picture[3])))}px;max-width:100%` : 'max-width:min(400px, 100%)'}">${caption ? `<figcaption>${escape(caption)}</figcaption>` : ''}</figure>`
                : '<span class="rt-picture-missing">图片暂时无法显示</span>',
            orderedIndex: 0, block: true
        }
    }
    if (/^[ \t]*-{5,}[ \t]*$/.test(line)) {
        return {html: '<hr class="rt-hr">', orderedIndex: 0, consumesBreak: true}
    }
    if (line.startsWith('- ')) {
        return {
            html: `<div class="rt-list-item"><span class="rt-list-marker rt-li-dot">●</span><span class="rt-list-content">${parseInline(line.slice(2), context)}</span></div>`,
            orderedIndex: 0,
            block: true,
        }
    }
    if (line.startsWith('+ ')) {
        const next = orderedIndex + 1
        return {
            html: `<div class="rt-list-item"><span class="rt-list-marker rt-list-number">${next}.</span><span class="rt-list-content">${parseInline(line.slice(2), context)}</span></div>`,
            orderedIndex: next,
            block: true,
        }
    }
    const isHeading = /^\s*\{h1\s[\s\S]*}\s*$/.test(line)
    return {
        html: parseInline(line, context),
        orderedIndex: 0,
        ...(isHeading ? {block: true, kind: 'heading'} : {}),
    }
}

function normalizeHeadingWhitespace(parts) {
    return parts.filter((part, index) => {
        if (!part.empty) return true

        let previous = index - 1
        while (previous >= 0 && parts[previous].empty) previous--
        let next = index + 1
        while (next < parts.length && parts[next].empty) next++

        return parts[previous]?.kind !== 'heading' && parts[next]?.kind !== 'heading'
    })
}

function joinParts(parts) {
    let html = ''
    for (let index = 0; index < parts.length; index++) {
        const part = parts[index]
        if (part.empty) continue
        html += part.html
        let blankCount = 0
        let cursor = index + 1
        while (cursor < parts.length && parts[cursor].empty) {
            blankCount++
            cursor++
        }
        const next = parts[cursor]
        if (!next) break

        if (part.kind === 'example' && next.kind === 'example') {
            html += '<div class="rt-example-gap"></div>'
            index += blankCount
            continue
        }
        if (part.kind === 'blockquote' && next.kind === 'blockquote') {
            html += '<div class="rt-blockquote-gap"></div>'
            index += blankCount
            continue
        }
        if (part.block || part.consumesBreak) {
            if (blankCount === 1) html += '<br>'
            if (blankCount > 1) {
                html += `<br><span class="rt-empty-line" style="height:${(blankCount - 1) * 0.8}em"></span>`
            }
            index += blankCount
            continue
        }
        if (blankCount) {
            html += `<br><span class="rt-empty-line" style="height:${blankCount * 0.8}em"></span>`
            index += blankCount
        } else {
            html += '<br>'
        }
    }
    return html
}

export function renderRichText(text, context = getRouteContext()) {
    const lines = splitStructuralLines(text.replace(/\r/g, ''))
    const parts = []
    let index = 0
    let orderedIndex = 0
    const renderContent = value => renderRichText(value, context)
    const inlineContext = {...context, renderContent}
    const renderInline = value => parseInline(value, inlineContext)

    while (index < lines.length) {
        const example = consumeExample(lines, index)
        if (example) {
            parts.push({html: renderExample(example.value), block: true, kind: 'example'})
            index = example.end
            orderedIndex = 0
            continue
        }
        const blockquote = consumeBlockquote(lines, index, renderInline, renderContent)
        if (blockquote) {
            parts.push({html: blockquote.html, block: true, kind: 'blockquote'})
            index = blockquote.nextIndex
            orderedIndex = 0
            continue
        }

        const table = consumeTable(lines, index, value => renderContent(value.replace(/\\\\/g, '\n')))
        if (table) {
            parts.push({html: table.html, block: true, kind: 'table'})
            index = table.nextIndex
            orderedIndex = 0
            continue
        }

        if (lines[index] === '') {
            parts.push({html: '', empty: true})
            index++
            orderedIndex = 0
            continue
        }

        const rendered = renderLine(lines[index], orderedIndex, inlineContext)
        orderedIndex = rendered.orderedIndex
        parts.push(rendered)
        index++
    }

    return joinParts(normalizeHeadingWhitespace(parts))
}
