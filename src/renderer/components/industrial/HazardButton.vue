<template>
  <button
    type="button"
    class="hazard-button"
    :class="{
      'hazard-button--small': size === 'small',
      'hazard-button--medium': size === 'medium',
      'hazard-button--large': size === 'large',
      'hazard-button--disabled': disabled
    }"
    :disabled="disabled"
    @click="handleClick"
  >
    <slot />
  </button>
</template>

<script setup lang="ts">
type ButtonSize = 'small' | 'medium' | 'large'

interface Props {
  size?: ButtonSize
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  size: 'medium',
  disabled: false
})

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void
}>()

function handleClick(event: MouseEvent): void {
  if (props.disabled) return
  emit('click', event)
}
</script>

<style scoped>
/* Destructive action: quiet outline that fills on hover */
.hazard-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--bi-space-1);
  border: 1px solid rgba(239, 68, 68, 0.55);
  border-radius: var(--bi-radius-md);
  font: 500 14px/20px var(--bi-font-sans);
  color: #f87171;
  background-color: transparent;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.hazard-button:hover:not(:disabled) {
  background-color: rgba(239, 68, 68, 0.1);
  border-color: #ef4444;
}

.hazard-button:focus-visible {
  outline: 2px solid #ef4444;
  outline-offset: 2px;
}

.hazard-button--small {
  min-height: 28px;
  padding: 0 10px;
  font-size: 13px;
}

.hazard-button--medium {
  min-height: 40px;
  padding: 0 var(--bi-space-2);
}

.hazard-button--large {
  min-height: 44px;
  padding: 0 20px;
  font-size: 15px;
}

.hazard-button:disabled,
.hazard-button--disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
