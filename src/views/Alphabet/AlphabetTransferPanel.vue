<script setup>
import { ref, watch } from 'vue'
import { showError } from '../../services/ToastService.js'
import LoadingIcon from '../../components/Status/LoadingIcon.vue'
import AlphabetTransferItem from './AlphabetTransferItem.vue'
import { request } from '../../services/request.js'

const props = defineProps({
  code: { type: String, required: true },
  language: { type: String, required: true }
})

const loading = ref(false)
const transferList = ref([])

async function fetchTransfers() {
  try {
    loading.value = true
    const data = await request(`/api/alphabet/trans/${props.code}/${props.language}`)
    transferList.value = data.map(item => ({
      name: item.left,
      funName: item.right
    }))
  } catch (e) {
    console.error(e)
    transferList.value = []
    showError('加载转换器失败')
  } finally {
    loading.value = false
  }
}

watch(() => [props.code, props.language], fetchTransfers, { immediate: true })
</script>

<template>
  <section v-if="loading || transferList.length" class="transfer-box">
    <LoadingIcon v-if="loading" key="loading" class="transfer-loading" />

    <div v-else key="content" class="transfer-grid">
      <AlphabetTransferItem
        v-for="item in transferList"
        :key="item.funName"
        :code="code"
        :language="language"
        :name="item.name"
        :fun-name="item.funName"
      />
    </div>
  </section>
</template>

<style scoped>
.transfer-box {
  padding: 22px 20px;
  border: 1px solid #d3ddd5;
  border-radius: var(--border-radius-lg);
  background: #fff;
  box-shadow: 0 1px 5px rgba(27, 67, 31, .035);
  opacity: 0;
  animation: fadeInUp 0.55s ease 0.1s both;
}

.transfer-loading {
  padding: 24px 0 8px;
}

.transfer-grid {
  display: grid;
  gap: 0;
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

@media (max-width: 750px) {
  .transfer-box {
    padding: 18px;
  }

}

@media (max-width: 500px) {
  .transfer-box {
    padding: 16px;
  }

}
</style>
