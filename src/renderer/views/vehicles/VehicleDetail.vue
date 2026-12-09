<template>
  <div class="vehicle-detail">
    <n-spin :show="loading">
      <template v-if="vehicle">
        <header class="bi-page-header">
          <div class="bi-page-header__titles">
            <button type="button" class="bi-back-link" @click="goTo('VehicleList')">
              <ChevronLeft :size="14" aria-hidden="true" />
              {{ $t('vehicle.title') }}
            </button>
            <div class="bi-page-header__title-row">
              <span class="bi-avatar bi-avatar--lg bi-avatar--square" aria-hidden="true"><Car :size="22" /></span>
              <h1>{{ vehicleName }}</h1>
              <span class="bi-plate plate-lg">{{ vehicle.license_plate }}</span>
            </div>
          </div>
          <div class="bi-page-header__actions">
            <HazardButton size="medium" @click="handleDelete">{{ $t('app.delete') }}</HazardButton>
            <n-button data-testid="vehicle-edit" @click="handleEdit">
              <template #icon><Pencil :size="16" /></template>
              {{ $t('app.edit') }}
            </n-button>
            <n-button @click="handleNewWorkOrder">
              <template #icon><Wrench :size="16" /></template>
              {{ $t('vehicle.view.newWorkOrder') }}
            </n-button>
            <n-button type="primary" data-testid="vehicle-new-quote" @click="handleNewQuote">
              <template #icon><Plus :size="16" /></template>
              {{ $t('vehicle.view.newQuote') }}
            </n-button>
          </div>
        </header>

        <section class="bi-stat-grid stats">
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('vehicle.view.visits') }}</span>
            <span class="bi-stat__value">{{ entries.length }}</span>
          </div>
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('vehicle.view.spent') }}</span>
            <span class="bi-stat__value">{{ formatCurrency(spentTotal) }}</span>
          </div>
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('vehicle.view.lastMileage') }}</span>
            <span class="bi-stat__value">{{ lastMileage === null ? '—' : formatKm(lastMileage) }}</span>
          </div>
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('vehicle.view.lastVisit') }}</span>
            <span class="bi-stat__value">{{ sortedEntries[0] ? formatDate(sortedEntries[0].date_in) : '—' }}</span>
          </div>
        </section>

        <div class="bi-detail-layout">
          <div class="bi-detail-main">
            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('vehicle.view.history') }}</h2>
                <div role="tablist" class="status-tabs" :aria-label="$t('workOrder.list.filterByStatus')">
                  <button
                    v-for="tab in statusTabs"
                    :key="tab.value"
                    type="button"
                    role="tab"
                    class="status-tab"
                    :class="{ 'status-tab--active': selectedStatus === tab.value }"
                    :aria-selected="selectedStatus === tab.value"
                    @click="selectedStatus = tab.value"
                  >
                    {{ tab.label }}
                  </button>
                </div>
              </div>
              <p v-if="filteredEntries.length === 0" class="bi-panel__empty">{{ $t('vehicle.view.noHistory') }}</p>
              <ol v-else class="history">
                <li v-for="entry in filteredEntries" :key="entry.id" class="history-entry">
                  <button type="button" class="history-entry__button" @click="openWorkOrder(entry.id)">
                    <span class="history-entry__marker" aria-hidden="true"></span>
                    <span class="history-entry__date">
                      <span class="bi-mono">{{ formatDate(entry.date_in) }}</span>
                      <span v-if="entry.date_out" class="bi-cell-sub">→ {{ formatDate(entry.date_out) }}</span>
                    </span>
                    <span class="history-entry__body">
                      <span class="history-entry__title">
                        <span class="bi-number-link">{{ entry.order_number }}</span>
                        <StatusLamp
                          :color="paymentStatusColor(entry.payment_status)"
                          size="sm"
                          :label="$t(`workOrder.payment${capitalize(entry.payment_status)}`)"
                        />
                      </span>
                      <span v-if="entry.description" class="history-entry__description">{{ entry.description }}</span>
                      <span v-if="entry.mileage_in !== null || entry.mileage_out !== null" class="bi-cell-sub">
                        <template v-if="entry.mileage_in !== null">{{ formatKm(entry.mileage_in) }}</template>
                        <template v-if="entry.mileage_out !== null"> → {{ formatKm(entry.mileage_out) }}</template>
                      </span>
                    </span>
                    <span class="history-entry__amount bi-mono">{{ formatCurrency(entry.total_cost) }}</span>
                  </button>
                </li>
              </ol>
            </section>
          </div>

          <aside class="bi-detail-side">
            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('vehicle.view.owner') }}</h2>
              </div>
              <div class="bi-panel__body owner">
                <span class="bi-avatar" aria-hidden="true">{{ ownerInitials }}</span>
                <span class="bi-cell-stack">
                  <button type="button" class="owner__name" @click="openCustomer">{{ ownerName }}</button>
                  <span class="bi-cell-sub">{{ owner?.phone || '—' }}</span>
                </span>
              </div>
            </section>

            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('vehicle.view.details') }}</h2>
              </div>
              <div class="bi-panel__body">
                <dl class="bi-facts side-facts">
                  <div>
                    <dt>{{ $t('vehicle.make') }}</dt>
                    <dd>{{ vehicle.make || '—' }}</dd>
                  </div>
                  <div>
                    <dt>{{ $t('vehicle.model') }}</dt>
                    <dd>{{ vehicle.model }}</dd>
                  </div>
                  <div>
                    <dt>{{ $t('vehicle.year') }}</dt>
                    <dd>{{ vehicle.year ?? '—' }}</dd>
                  </div>
                  <div class="full-row">
                    <dt>{{ $t('vehicle.vin') }}</dt>
                    <dd class="bi-mono">{{ vehicle.vin || '—' }}</dd>
                  </div>
                  <div v-if="vehicle.notes" class="notes">
                    <dt>{{ $t('vehicle.notes') }}</dt>
                    <dd>{{ vehicle.notes }}</dd>
                  </div>
                </dl>
              </div>
            </section>
          </aside>
        </div>
      </template>

      <n-empty v-else-if="!loading" :description="$t('app.noResults')" />
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NEmpty, NSpin } from 'naive-ui'
import { Car, ChevronLeft, Pencil, Plus, Wrench } from 'lucide-vue-next'
import HazardButton from '../../components/industrial/HazardButton.vue'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useVehicleStore } from '../../stores/vehicles'
import { useCustomerStore } from '../../stores/customers'
import { useSettingsStore } from '../../stores/settings'
import type { Customer, Vehicle, VehicleTimelineEntry, WorkOrderPaymentStatus } from '../../../shared/types'

type StatusFilter = WorkOrderPaymentStatus | 'all'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const vehicleStore = useVehicleStore()
const customerStore = useCustomerStore()
const settingsStore = useSettingsStore()

const loading = ref(false)
const vehicle = ref<Vehicle | undefined>(undefined)
const owner = ref<Customer | undefined>(undefined)
const entries = ref<VehicleTimelineEntry[]>([])
const selectedStatus = ref<StatusFilter>('all')

const vehicleId = computed(() => Number(route.params.id))

const vehicleName = computed(() =>
  vehicle.value ? `${vehicle.value.make ?? ''} ${vehicle.value.model}`.trim() : ''
)

const ownerName = computed(() => (owner.value ? `${owner.value.first_name ?? ''} ${owner.value.last_name}`.trim() : ''))

const ownerInitials = computed(() =>
  ownerName.value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
)

const sortedEntries = computed(() =>
  [...entries.value].sort((a, b) => b.date_in.localeCompare(a.date_in) || b.id - a.id)
)

const filteredEntries = computed(() =>
  sortedEntries.value.filter((e) => selectedStatus.value === 'all' || e.payment_status === selectedStatus.value)
)

const spentTotal = computed(() => entries.value.reduce((sum, e) => sum + e.total_cost, 0))

const lastMileage = computed<number | null>(() => {
  const readings = entries.value.flatMap((e) => [e.mileage_in, e.mileage_out]).filter((km): km is number => km !== null)
  return readings.length > 0 ? Math.max(...readings) : null
})

const statusTabs = computed(() => [
  { value: 'all' as StatusFilter, label: t('workOrder.list.all') },
  { value: 'pending' as StatusFilter, label: t('workOrder.paymentPending') },
  { value: 'partial' as StatusFilter, label: t('workOrder.paymentPartial') },
  { value: 'paid' as StatusFilter, label: t('workOrder.paymentPaid') }
])

onMounted(async () => {
  loading.value = true
  try {
    const [found, timeline] = await Promise.all([
      vehicleStore.getById(vehicleId.value),
      vehicleStore.getTimeline(vehicleId.value),
      settingsStore.load()
    ])
    vehicle.value = found
    entries.value = timeline
    if (found) {
      owner.value = await customerStore.getById(found.customer_id)
    }
  } finally {
    loading.value = false
  }
})

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function paymentStatusColor(status: WorkOrderPaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'var(--bi-success)'
    case 'partial':
      return 'var(--bi-primary-container)'
    default:
      return 'var(--bi-warning)'
  }
}

function numberLocale(): string {
  return locale.value === 'es' ? 'es-ES' : 'it-IT'
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: settingsStore.settings.currency || 'EUR'
  }).format(value)
}

function formatKm(value: number): string {
  return t('vehicle.view.km', { km: new Intl.NumberFormat(numberLocale()).format(value) })
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(numberLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`))
}

function goTo(name: string): void {
  void router.push({ name })
}

function handleEdit(): void {
  void router.push({ name: 'VehicleEdit', params: { id: String(vehicleId.value) } })
}

function documentQuery(): Record<string, string> {
  return { customerId: String(vehicle.value?.customer_id ?? ''), vehicleId: String(vehicleId.value) }
}

function handleNewQuote(): void {
  void router.push({ name: 'QuoteCreate', query: documentQuery() })
}

function handleNewWorkOrder(): void {
  void router.push({ name: 'WorkOrderCreate', query: documentQuery() })
}

function openCustomer(): void {
  if (!vehicle.value) return
  void router.push({ name: 'CustomerDetail', params: { id: String(vehicle.value.customer_id) } })
}

function openWorkOrder(id: number): void {
  void router.push({ name: 'WorkOrderDetail', params: { id: String(id) } })
}

async function handleDelete(): Promise<void> {
  if (!window.confirm(t('vehicle.messages.deleteConfirm'))) return
  try {
    await vehicleStore.remove(vehicleId.value)
    void router.push({ name: 'VehicleList' })
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    if (errorMessage.includes('Cannot delete vehicle with existing work orders')) {
      window.alert(t('vehicle.messages.cannotDeleteWithWorkOrders'))
    } else {
      window.alert(t('app.error'))
    }
  }
}
</script>

<style scoped>
.plate-lg {
  height: 28px;
  font-size: 14px;
}

.stats {
  margin-bottom: 20px;
}

.status-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 3px;
  background-color: var(--bi-surface);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-md);
}

.status-tab {
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--bi-on-surface-variant);
  font: 500 12px/16px var(--bi-font-sans);
  cursor: pointer;
}

.status-tab:hover {
  color: var(--bi-on-surface);
}

.status-tab:focus-visible {
  outline: 2px solid var(--bi-primary-container);
  outline-offset: 1px;
}

.status-tab--active {
  background-color: var(--bi-surface-hover);
  color: var(--bi-on-surface);
  font-weight: 600;
}

/* History timeline */
.history {
  list-style: none;
  margin: 0;
  padding: 8px 0;
}

.history-entry__button {
  position: relative;
  width: 100%;
  display: grid;
  grid-template-columns: 16px 110px 1fr auto;
  align-items: start;
  gap: 12px;
  padding: 14px 20px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.history-entry__button:hover {
  background-color: var(--bi-surface-hover);
}

/* Vertical rail linking the markers */
.history-entry__button::before {
  content: '';
  position: absolute;
  left: 27px;
  top: 0;
  bottom: 0;
  width: 2px;
  background-color: var(--bi-border-subtle);
}

.history-entry:first-child .history-entry__button::before {
  top: 22px;
}

.history-entry:last-child .history-entry__button::before {
  bottom: calc(100% - 22px);
}

.history-entry__marker {
  position: relative;
  z-index: 1;
  width: 12px;
  height: 12px;
  margin: 4px 0 0 2px;
  border-radius: 50%;
  background-color: var(--bi-surface-container);
  border: 2px solid var(--bi-primary-container);
}

.history-entry__date {
  display: flex;
  flex-direction: column;
  color: var(--bi-on-surface-variant);
}

.history-entry__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.history-entry__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.history-entry__description {
  color: var(--bi-on-surface);
}

.history-entry__amount {
  font-weight: 600;
  white-space: nowrap;
}

/* Side panels */
.owner {
  display: flex;
  align-items: center;
  gap: 12px;
}

.owner__name {
  padding: 0;
  border: 0;
  background: none;
  font: 600 15px/22px var(--bi-font-sans);
  color: var(--bi-on-surface);
  text-align: left;
  cursor: pointer;
}

.owner__name:hover {
  color: var(--bi-primary);
}

.side-facts {
  grid-template-columns: 1fr 1fr;
}

.notes,
.full-row {
  grid-column: 1 / -1;
}

.notes dd {
  white-space: pre-line;
  color: var(--bi-on-surface-variant);
}
</style>
