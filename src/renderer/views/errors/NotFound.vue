<template>
  <div class="not-found-page">
    <NotFoundState back-route="Dashboard" :back-label="$t('nav.dashboard')" />
  </div>
</template>

<script setup lang="ts">
import NotFoundState from '../../components/NotFoundState.vue'
</script>

<style scoped>
.not-found-page {
  padding: 48px 0;
}
</style>
