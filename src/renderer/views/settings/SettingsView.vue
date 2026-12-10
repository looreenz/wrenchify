<template>
  <div class="settings-view">
    <header class="bi-page-header">
      <div class="bi-page-header__titles">
        <h1>{{ $t('settings.title') }}</h1>
        <p class="bi-muted subtitle">{{ $t('settings.view.subtitle') }}</p>
      </div>
      <div class="bi-page-header__actions">
        <span class="saved" :class="{ 'saved--visible': showSaved }" role="status" aria-live="polite">
          <template v-if="showSaved">
            <Check :size="14" aria-hidden="true" />
            {{ $t('settings.view.saved') }}
          </template>
        </span>
      </div>
    </header>

    <n-spin :show="settingsStore.loading">
      <n-form label-placement="top" class="bi-form-stack">
        <div class="settings-grid">
          <IndustrialCard :title="$t('settings.view.shop')">
            <n-form-item :label="$t('settings.shopName')" :feedback="$t('settings.view.shopHint')">
              <n-input
                v-model:value="form.shop_name"
                :maxlength="100"
                :placeholder="$t('settings.shopName')"
                @blur="saveShopName"
              />
            </n-form-item>
            <n-form-item :label="$t('settings.currency')">
              <n-input v-model:value="form.currency" disabled :input-props="{ class: 'mono-input' }" />
            </n-form-item>
          </IndustrialCard>

          <IndustrialCard :title="$t('settings.view.language')">
            <n-form-item :label="$t('settings.defaultLanguage')" :feedback="$t('settings.view.languageHint')">
              <n-select
                v-model:value="form.default_language"
                :options="languageOptions"
                :placeholder="$t('settings.defaultLanguage')"
                @update:value="saveLanguage"
              />
            </n-form-item>
          </IndustrialCard>
        </div>

        <IndustrialCard :title="$t('settings.view.pricing')">
          <div class="bi-field-grid">
            <n-form-item :label="$t('settings.hourlyRate')" :feedback="$t('settings.view.rateHint')">
              <n-input-number
                v-model:value="form.hourly_rate"
                :min="0"
                :precision="2"
                :show-button="false"
                class="number-input"
                @update:value="onRateChange"
              >
                <template #suffix>{{ currencySymbol }}{{ $t('settings.view.perHour') }}</template>
              </n-input-number>
            </n-form-item>

            <n-form-item
              :label="$t('settings.vatRate')"
              :feedback="vatFeedback ?? $t('settings.view.vatHint')"
              :validation-status="vatStatus"
            >
              <n-input-number
                v-model:value="form.vat_rate"
                :min="0"
                :max="100"
                :precision="0"
                :show-button="false"
                class="number-input"
                @update:value="onVatChange"
              >
                <template #suffix>%</template>
              </n-input-number>
            </n-form-item>
          </div>
        </IndustrialCard>

        <IndustrialCard :title="$t('settings.view.backup')">
          <n-alert v-if="backupMessage" :type="backupMessageType" class="backup-alert">
            {{ backupMessage }}
          </n-alert>
          <ul class="backup-list">
            <li class="backup-row">
              <span class="backup-row__icon" aria-hidden="true"><Download :size="18" /></span>
              <span class="bi-cell-stack">
                <span class="backup-row__title">{{ $t('settings.exportBackup') }}</span>
                <span class="bi-cell-sub">{{ $t('settings.view.exportHint') }}</span>
              </span>
              <n-button @click="handleExport">{{ $t('settings.exportBackup') }}</n-button>
            </li>
            <li class="backup-row">
              <span class="backup-row__icon backup-row__icon--danger" aria-hidden="true"><Upload :size="18" /></span>
              <span class="bi-cell-stack">
                <span class="backup-row__title">{{ $t('settings.restoreBackup') }}</span>
                <span class="bi-cell-sub">{{ $t('settings.view.restoreHint') }}</span>
              </span>
              <n-button type="error" ghost @click="handleRestore">{{ $t('settings.restoreBackup') }}</n-button>
            </li>
          </ul>
        </IndustrialCard>
      </n-form>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from '../../composables/useConfirm'
import { NAlert, NButton, NForm, NFormItem, NInput, NInputNumber, NSelect, NSpin } from 'naive-ui'
import { Check, Download, Upload } from 'lucide-vue-next'
import IndustrialCard from '../../components/industrial/IndustrialCard.vue'
import { useSettingsStore } from '../../stores/settings'
import type { SettingKey } from '../../../shared/types'

const { t } = useI18n()
const confirm = useConfirm()
const settingsStore = useSettingsStore()

const form = reactive({
  hourly_rate: settingsStore.settings.hourly_rate,
  vat_rate: Math.round(settingsStore.settings.vat_rate * 100),
  default_language: settingsStore.settings.default_language,
  shop_name: settingsStore.settings.shop_name,
  currency: settingsStore.settings.currency
})

const languageOptions = [
  { label: t('settings.languageIt'), value: 'it' },
  { label: t('settings.languageEs'), value: 'es' }
]

const currencySymbol = computed(() => {
  const parts = new Intl.NumberFormat('it-IT', { style: 'currency', currency: form.currency || 'EUR' }).formatToParts(0)
  return parts.find((part) => part.type === 'currency')?.value ?? ''
})

const backupMessage = ref<string | null>(null)
const backupMessageType = ref<'success' | 'error'>('success')

const vatStatus = computed<"error" | undefined>(() => {
  const value = form.vat_rate
  return value === null || value < 0 || value > 100 ? 'error' : undefined
})

const vatFeedback = computed(() => {
  return vatStatus.value === 'error' ? t('settings.validation.vatRateRange') : undefined
})

onMounted(() => {
  void settingsStore.load()
})

watch(
  () => settingsStore.settings,
  (s) => {
    form.hourly_rate = s.hourly_rate
    form.vat_rate = Math.round(s.vat_rate * 100)
    form.default_language = s.default_language
    form.shop_name = s.shop_name
    form.currency = s.currency
  },
  { deep: true }
)

const showSaved = ref(false)
let savedTimeout: ReturnType<typeof setTimeout> | null = null

async function save(key: SettingKey, value: string): Promise<void> {
  await settingsStore.update(key, value)
  showSaved.value = true
  if (savedTimeout) clearTimeout(savedTimeout)
  savedTimeout = setTimeout(() => {
    showSaved.value = false
  }, 2000)
}

let rateTimeout: ReturnType<typeof setTimeout> | null = null

function onRateChange(value: number | null): void {
  if (rateTimeout) {
    clearTimeout(rateTimeout)
  }
  rateTimeout = setTimeout(() => {
    void save('hourly_rate', String(value ?? 0))
  }, 300)
}

let vatTimeout: ReturnType<typeof setTimeout> | null = null

function onVatChange(value: number | null): void {
  if (vatTimeout) {
    clearTimeout(vatTimeout)
  }
  vatTimeout = setTimeout(() => {
    const numeric = value ?? 0
    if (numeric < 0 || numeric > 100) return
    void save('vat_rate', String(numeric / 100))
  }, 300)
}

function saveShopName(): void {
  void save('shop_name', form.shop_name)
}

function saveLanguage(value: string): void {
  void save('default_language', value)
}

function showBackupMessage(message: string, type: 'success' | 'error'): void {
  backupMessage.value = message
  backupMessageType.value = type
  setTimeout(() => {
    backupMessage.value = null
  }, 4000)
}

async function handleExport(): Promise<void> {
  try {
    const result = await window.wrenchifyAPI.backup.exportManual()
    if (result.success && result.path) {
      showBackupMessage(t('settings.exportSuccess', { path: result.path }), 'success')
    } else if (result.error) {
      showBackupMessage(result.error, 'error')
    }
  } catch {
    showBackupMessage(t('app.error'), 'error')
  }
}

async function handleRestore(): Promise<void> {
  if (!(await confirm(t('settings.view.restoreConfirm'), { positiveText: t('app.confirm') }))) return
  try {
    const result = await window.wrenchifyAPI.backup.restore()
    if (result.success) {
      showBackupMessage(t('settings.restoreSuccess'), 'success')
    } else if (result.error) {
      showBackupMessage(result.error, 'error')
    }
  } catch {
    showBackupMessage(t('app.error'), 'error')
  }
}
</script>

<style scoped>
.settings-view {
  max-width: 880px;
}

.subtitle {
  margin: 4px 0 0;
}

.saved {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 20px;
  color: var(--bi-success);
  font: 500 13px/20px var(--bi-font-sans);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.saved--visible {
  opacity: 1;
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 20px;
}

.number-input {
  width: 100%;
}

/* Hints sit in the feedback slot: keep the gap before the next field */
.settings-view :deep(.n-form-item-feedback-wrapper) {
  padding-bottom: 16px;
}

.backup-alert {
  margin-bottom: 16px;
}

.backup-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.backup-row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 14px;
  padding: 14px 0;
}

.backup-row + .backup-row {
  border-top: var(--bi-border-thin);
}

.backup-row:first-child {
  padding-top: 0;
}

.backup-row:last-child {
  padding-bottom: 0;
}

.backup-row__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--bi-radius-md);
  background-color: var(--bi-surface-hover);
  color: var(--bi-on-surface-variant);
}

.backup-row__icon--danger {
  color: var(--bi-error);
}

.backup-row__title {
  font-weight: 500;
}
</style>
