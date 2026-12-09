<template>
  <span
    class="status-lamp"
    :class="{
      'status-lamp--sm': size === 'sm',
      'status-lamp--md': size === 'md',
      'status-lamp--lg': size === 'lg',
      'status-lamp--pulse': pulse
    }"
    :style="cssVariables"
  >
    <span class="status-lamp__indicator" aria-hidden="true" />
    <span v-if="label" class="status-lamp__label">{{ label }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

type LampSize = 'sm' | 'md' | 'lg'

interface Props {
  color: string
  size?: LampSize
  label?: string
  pulse?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  label: undefined,
  pulse: false
})

const cssVariables = computed(() => ({
  '--status-lamp-color': props.color
}))
</script>

<style scoped>
/* Status pill: tinted background, coloured dot and label */
.status-lamp {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px 2px 8px;
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--status-lamp-color) 14%, transparent);
  white-space: nowrap;
}

.status-lamp:not(:has(.status-lamp__label)) {
  padding: 0;
  background-color: transparent;
}

.status-lamp__indicator {
  display: inline-block;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: var(--status-lamp-color);
}

.status-lamp--sm .status-lamp__indicator {
  width: 6px;
  height: 6px;
}

.status-lamp--md .status-lamp__indicator {
  width: 8px;
  height: 8px;
}

.status-lamp--lg .status-lamp__indicator {
  width: 10px;
  height: 10px;
}

.status-lamp--pulse .status-lamp__indicator {
  animation: status-lamp-pulse 1.6s ease-in-out infinite;
}

.status-lamp__label {
  font: 600 12px/20px var(--bi-font-sans);
  color: var(--status-lamp-color);
}

.status-lamp--lg .status-lamp__label {
  font-size: 13px;
}

@keyframes status-lamp-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.4;
  }
}

@media (prefers-reduced-motion: reduce) {
  .status-lamp--pulse .status-lamp__indicator {
    animation: none;
  }
}
</style>
