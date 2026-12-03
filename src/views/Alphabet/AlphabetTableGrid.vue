<script setup>
import { formatRichText } from '../../utils/textFormatter.js'

const props = defineProps({
  grid: { type: Object, required: true },
  gridIndex: { type: Number, default: 0 },
  displayConfig: { type: Object, required: true }
})

function formatDisplay(item) {
  if (!item.exist) return ''
  const s = item.standard?.trim() || ''

  try {
    return formatRichText(` ${props.displayConfig.ipa ? `[${s}]` : s} `)
  } catch {
    return s
  }
}
</script>

<template>
  <div
    class="attribute-group"
    :class="'accent-' + (gridIndex % 3)"
    :style="{ animationDelay: (gridIndex * 120) + 'ms', '--alphabet-symbol-font': displayConfig.fontFamily }"
  >
    <div class="group-header">
      <h3>{{ grid.name }}</h3>
    </div>

    <div v-for="line in grid.line" :key="line.id" class="pinyin-line">
      <div v-for="group in line.group" :key="group.id" class="pinyin-group">
        <div class="items-grid">
          <div
            v-for="(item, itemIndex) in group.item"
            :key="item.id"
            class="item-box"
            :class="{ invalid: !item.exist }"
            :style="{ animationDelay: (itemIndex * 35) + 'ms' }"
          >
            <div class="main-display" v-html="formatDisplay(item)" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.attribute-group {
  background: #fff;
  border: 1px solid #d3ddd5;
  border-radius: var(--border-radius-lg);
  padding: 22px 20px;
  box-shadow: 0 1px 5px rgba(27, 67, 31, .035);
  animation: fadeInUp 0.55s ease both;
}

.group-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
  padding-bottom: 0;
  border-bottom: 0;
}

.group-header::before {
  content: '';
  width: 6px;
  height: 22px;
  border-radius: 4px;
  background: var(--color-primary);
}

.accent-0 .group-header::before {
  background: var(--color-primary);
}

.accent-1 .group-header::before {
  background: var(--color-secondary);
}

.accent-2 .group-header::before {
  background: var(--color-accent);
}

.group-header h3 {
  margin: 0;
  font-size: 19px;
  color: var(--color-text);
  font-weight: 700;
}
.attribute-group:lang(zh-Hant) .group-header h3 {
  font-family: 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans CJK TC', 'HanaMinB', sans-serif;
}

.pinyin-line {
  display: flex;
  flex-wrap: wrap;
  gap: 30px;
  margin-bottom: 26px;
}

.pinyin-line:last-child {
  margin-bottom: 0;
}

.pinyin-group {
  flex: 0 0 auto;
  display: inline-block;
}

.items-grid {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 76px;
  gap: 6px;
}

.item-box {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  background: #f7faf7;
  border: 1px solid #d6e6d2;
  border-radius: var(--border-radius-md);
  padding: 6px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  animation: itemIn 0.45s ease forwards;
}

.item-box.invalid {
  background: #f0f2f4;
  border: 1px dashed #d3d9df;
  box-shadow: none;
  pointer-events: none;
}

.item-box.invalid .main-display {
  color: #b6bec7;
}

.main-display {
  font-family: var(--alphabet-symbol-font);
  font-size: 22px;
  text-align: center;
  color: var(--color-text);
  line-height: 1;
  user-select: none;
  -webkit-user-select: none;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes itemIn {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 750px) {
  .pinyin-line {
    flex-direction: column;
    gap: 14px;
    align-items: center;
  }

  .pinyin-group {
    width: 70%;
  }

  .item-box {
    width: auto;
  }
}

@media (max-width: 500px) {
  .pinyin-line {
    flex-direction: column;
    gap: 14px;
  }

  .pinyin-group {
    width: 100%;
  }

  .items-grid {
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
  }
}
</style>
