<!-- AlphabetIntroCard -->
<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { showError } from '../../services/ToastService.js'
import LoadingIcon from "../../components/Status/LoadingIcon.vue";
import { request } from '../../services/request.js'

const props = defineProps({
  /* 字母表 code */
  code: { type: String, required: true },
  /* 语言 */
  language: { type: String, default: '' }
})

const route = useRoute()
const loading = ref(true)
const data = ref(null)

const lang = computed(() => props.language || route.params.language)

async function fetchIntroduce() {
  try {
    loading.value = true
    data.value = await request(`/api/alphabet/introduce/${props.code}/${lang.value}`)
  } catch (e) {
    console.error(e)
    showError('加载介绍失败')
  } finally {
    loading.value = false
  }
}

watch(() => [props.code, lang.value], fetchIntroduce, { immediate: true })
</script>

<template>
  <section class="alphabet-card-container" :lang="lang === 'tc' ? 'zh-Hant' : 'zh-Hans'">
    <LoadingIcon v-if="loading" class="card-loading"/>

    <template v-else-if="data">
      <header class="card-header">
        <h1 class="header-title">
          <span class="header-name" v-formatted-text="data.left"/>
        </h1>
      </header>
      <div class="card-body">
        <div class="intro-text" v-formatted-text="data.right"/>
      </div>
    </template>
  </section>
</template>

<style scoped>
/* ======== 整体卡片容器 ======== */
.alphabet-card-container {
  position: relative;
  background: #fff;
  border-radius: var(--border-radius-lg);
  overflow: hidden;
  box-shadow: 0 1px 5px rgba(27, 67, 31, .035);
  border: 1px solid #d3ddd5;
  opacity: 0;
  animation: fadeInUp 0.55s ease 0.02s both;
}

.card-loading {
  padding: 40px;
}

/* ======== 标题 ======== */
.card-header {
  padding: 22px 20px 0;
}

.header-title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 19px;
  font-weight: 700;
  color: var(--color-text);
}
.header-title::before { content: ''; width: 6px; height: 22px; border-radius: 4px; background: var(--color-primary); }

/* ======== 白色主体 ======== */
.card-body {
  padding: 16px 20px 22px;
}

.intro-text {
  color: var(--color-text);
  font-size: 15.5px;
  line-height: 1.85;
  letter-spacing: 0.2px;
  text-align: justify;
}
.alphabet-card-container:lang(zh-Hant) .header-name,
.alphabet-card-container:lang(zh-Hant) .intro-text {
  font-family: 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans CJK TC', 'HanaMinB', sans-serif;
}

/* ======== 动画 ======== */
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

/* 移动端适配 */
@media (max-width: 600px) {
  .card-header {
    padding: 22px 20px 45px;
  }
  
  .header-title {
    font-size: 22px;
  }
  
  .card-body {
    padding: 0 20px 22px;
  }
  
  .intro-text {
    font-size: 14.5px;
  }

}
</style>
