<template>
  <n-config-provider :theme="theme" :theme-overrides="themeOverrides">
    <n-message-provider placement="top-right">
      <n-dialog-provider>
        <router-view />
        <update-notification />
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup lang="ts">
import { NConfigProvider, NDialogProvider, NMessageProvider } from 'naive-ui'
import { onMounted } from 'vue'
import { useTheme } from './composables/useTheme'
import { useAutoUpdater } from './composables/useAutoUpdater'
import UpdateNotification from './components/UpdateNotification.vue'
import './styles/theme.css'

const { theme, themeOverrides } = useTheme()
const { checkForUpdates } = useAutoUpdater()

onMounted(() => {
  checkForUpdates()
})
</script>

<style>
body {
  margin: 0;
  font: var(--bi-body-md);
  background-color: var(--bi-bg);
  color: var(--bi-text);
  -webkit-font-smoothing: antialiased;
  font-feature-settings: 'cv11', 'ss01';
}

/* Figures line up in columns */
.n-data-table td,
.n-statistic-value {
  font-variant-numeric: tabular-nums;
}

/* Page headers shared by all views */
.page-header h1 {
  font: var(--bi-headline-lg);
  letter-spacing: var(--bi-headline-lg-letter-spacing);
  color: var(--bi-on-surface);
}

* {
  box-sizing: border-box;
}

/* Override Naive UI error buttons with intense red */
.n-button--error-type {
  --n-text-color: #ef4444 !important;
  --n-border: 1px solid #ef4444 !important;
  --n-border-hover: 1px solid #ef4444 !important;
  --n-border-pressed: 1px solid #ef4444 !important;
  --n-border-focus: 1px solid #ef4444 !important;
  --n-color-hover: rgba(239, 68, 68, 0.08) !important;
  --n-color-pressed: rgba(239, 68, 68, 0.12) !important;
}
</style>
