<template>
  <n-result :title="title ?? $t('app.notFound.title')" :description="description ?? $t('app.notFound.description')" data-testid="not-found">
    <template #icon>
      <SearchX :size="56" :stroke-width="1.5" class="not-found-icon" aria-hidden="true" />
    </template>
    <template #footer>
      <n-button data-testid="not-found-back" @click="router.push({ name: backRoute })">
        <template #icon><ChevronLeft :size="14" /></template>
        {{ backLabel }}
      </n-button>
    </template>
  </n-result>
</template>

<script setup lang="ts">
import { NButton, NResult } from 'naive-ui'
import { ChevronLeft, SearchX } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

defineProps<{
  backRoute: string
  backLabel: string
  title?: string
  description?: string
}>()

const router = useRouter()
</script>

<style scoped>
.not-found-icon {
  color: var(--bi-text-muted, currentColor);
}
</style>
