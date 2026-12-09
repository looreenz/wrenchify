<template>
  <div class="work-order-list">
    <header class="page-header">
      <h1>{{ $t('workOrder.title') }}</h1>
      <n-button type="primary" data-testid="work-order-new" @click="handleCreate">
        <template #icon><Plus :size="16" /></template>
        {{ $t('workOrder.new') }}
      </n-button>
    </header>

    <section class="summary-grid" :aria-label="$t('workOrder.title')">
      <div v-for="item in summary" :key="item.key" class="summary-card" :title="item.hint">
        <span class="summary-card__label">{{ item.label }}</span>
        <span class="summary-card__value">{{ item.value }}</span>
      </div>
    </section>

    <section class="list-panel">
      <div class="list-panel__toolbar">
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
            <span class="status-tab__count">{{ tab.count }}</span>
          </button>
        </div>
        <div class="toolbar-filters">
          <n-date-picker
            v-model:value="dateRange"
            type="daterange"
            clearable
            class="range-picker"
            :start-placeholder="$t('workOrder.filterDateFrom')"
            :end-placeholder="$t('workOrder.filterDateTo')"
          />
          <n-input
            v-model:value="searchQuery"
            :placeholder="$t('workOrder.list.searchPlaceholder')"
            :aria-label="$t('workOrder.list.searchPlaceholder')"
            clearable
            class="search-input"
          >
            <template #prefix><Search :size="16" aria-hidden="true" /></template>
          </n-input>
        </div>
      </div>

      <n-spin :show="workOrderStore.loading">
        <p v-if="filteredOrders.length === 0" class="list-empty">{{ $t('workOrder.list.empty') }}</p>
        <div v-else class="table-scroll">
          <table class="work-order-table">
            <thead>
              <tr>
                <th scope="col">{{ $t('workOrder.orderNumber') }}</th>
                <th scope="col">{{ $t('workOrder.dateIn') }}</th>
                <th scope="col">{{ $t('workOrder.customer') }}</th>
                <th scope="col">{{ $t('workOrder.vehicle') }}</th>
                <th scope="col">{{ $t('workOrder.paymentStatus') }}</th>
                <th scope="col" class="num">{{ $t('workOrder.list.total') }}</th>
                <th scope="col" class="num">{{ $t('workOrder.list.profit') }}</th>
                <th scope="col" class="actions-col"><span class="sr-only">{{ $t('app.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in pagedOrders" :key="order.id" @click="handleOpen(order)">
                <th scope="row">
                  <button type="button" class="number-link" @click.stop="handleOpen(order)">
                    {{ order.order_number }}
                  </button>
                  <span v-if="order.quote_id" class="row-sub">{{ $t('workOrder.view.fromQuote') }}</span>
                </th>
                <td class="muted">
                  <span class="date-cell">
                    <span>{{ formatDate(order.date_in) }}</span>
                    <span v-if="order.date_out" class="row-sub">→ {{ formatDate(order.date_out) }}</span>
                  </span>
                </td>
                <td>{{ customerName(order.customer_id) }}</td>
                <td>
                  <span class="vehicle-cell">
                    <span>{{ vehicleModel(order.vehicle_id) }}</span>
                    <span class="vehicle-cell__plate">{{ vehiclePlate(order.vehicle_id) }}</span>
                  </span>
                </td>
                <td>
                  <StatusLamp
                    :color="paymentStatusColor(order.payment_status)"
                    size="sm"
                    :label="$t(`workOrder.payment${capitalize(order.payment_status)}`)"
                  />
                </td>
                <td class="num">{{ formatCurrency(order.customer_total) }}</td>
                <td class="num" :class="profitOf(order) >= 0 ? 'positive' : 'negative'">
                  {{ formatCurrency(profitOf(order)) }}
                </td>
                <td class="actions-col" @click.stop>
                  <div class="row-actions">
                    <n-button size="small" quaternary :aria-label="$t('app.edit')" @click="handleOpen(order)">
                      <template #icon><Pencil :size="16" /></template>
                    </n-button>
                    <n-button
                      size="small"
                      quaternary
                      type="error"
                      :aria-label="$t('app.delete')"
                      @click="handleDelete(order)"
                    >
                      <template #icon><Trash2 :size="16" /></template>
                    </n-button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </n-spin>

      <footer v-if="filteredOrders.length > 0" class="list-panel__footer">
        <span>{{ rangeLabel }}</span>
        <div v-if="pageCount > 1" class="pager">
          <n-button size="small" :disabled="page === 1" @click="page--">{{ $t('workOrder.list.previous') }}</n-button>
          <n-button size="small" :disabled="page === pageCount" @click="page++">{{ $t('workOrder.list.next') }}</n-button>
        </div>
      </footer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NDatePicker, NInput, NSpin } from 'naive-ui'
import { Pencil, Plus, Search, Trash2 } from 'lucide-vue-next'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useWorkOrderStore } from '../../stores/workOrders'
import { useCustomerStore } from '../../stores/customers'
import { useVehicleStore } from '../../stores/vehicles'
import { useSettingsStore } from '../../stores/settings'
import type { WorkOrder, WorkOrderPaymentStatus } from '../../../shared/types'

type StatusFilter = WorkOrderPaymentStatus | 'all'

interface SummaryItem {
  key: string
  label: string
  value: string
  hint?: string
}

const PAGE_SIZE = 15
const STATUSES: WorkOrderPaymentStatus[] = ['pending', 'partial', 'paid']

const router = useRouter()
const { t, locale } = useI18n()
const workOrderStore = useWorkOrderStore()
const customerStore = useCustomerStore()
const vehicleStore = useVehicleStore()
const settingsStore = useSettingsStore()

const searchQuery = ref('')
const selectedStatus = ref<StatusFilter>('all')
const dateRange = ref<[number, number] | null>(null)
const page = ref(1)

onMounted(() => {
  void workOrderStore.load()
  void customerStore.load()
  void vehicleStore.load()
  void settingsStore.load()
})

const customerById = computed(() => new Map(customerStore.customers.map((c) => [c.id, c])))
const vehicleById = computed(() => new Map(vehicleStore.vehicles.map((v) => [v.id, v])))

function customerName(id: number): string {
  const customer = customerById.value.get(id)
  return customer ? `${customer.first_name ?? ''} ${customer.last_name}`.trim() : ''
}

function vehicleModel(id: number): string {
  const vehicle = vehicleById.value.get(id)
  return vehicle ? `${vehicle.make ?? ''} ${vehicle.model}`.trim() : ''
}

function vehiclePlate(id: number): string {
  return vehicleById.value.get(id)?.license_plate ?? ''
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function countByStatus(status: WorkOrderPaymentStatus): number {
  return workOrderStore.workOrders.filter((o) => o.payment_status === status).length
}

const summary = computed<SummaryItem[]>(() => {
  const unpaid = workOrderStore.workOrders
    .filter((o) => o.payment_status !== 'paid')
    .reduce((sum, o) => sum + o.customer_total, 0)
  return [
    { key: 'pending', label: t('workOrder.list.pending'), value: String(countByStatus('pending')) },
    { key: 'partial', label: t('workOrder.list.partial'), value: String(countByStatus('partial')) },
    { key: 'paid', label: t('workOrder.list.paid'), value: String(countByStatus('paid')) },
    {
      key: 'unpaid',
      label: t('workOrder.list.unpaidValue'),
      value: formatCurrency(unpaid),
      hint: t('workOrder.list.unpaidValueHint')
    }
  ]
})

const statusTabs = computed(() => [
  { value: 'all' as StatusFilter, label: t('workOrder.list.all'), count: workOrderStore.workOrders.length },
  ...STATUSES.map((status) => ({
    value: status as StatusFilter,
    label: t(`workOrder.payment${capitalize(status)}`),
    count: countByStatus(status)
  }))
])

function toISODate(timestamp: number): string {
  const date = new Date(timestamp)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const filteredOrders = computed<WorkOrder[]>(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const range = dateRange.value ? [toISODate(dateRange.value[0]), toISODate(dateRange.value[1])] : null
  return workOrderStore.workOrders
    .filter((o) => selectedStatus.value === 'all' || o.payment_status === selectedStatus.value)
    .filter((o) => {
      if (!range) return true
      const day = o.date_in.slice(0, 10)
      return day >= range[0] && day <= range[1]
    })
    .filter((o) => {
      if (!query) return true
      const haystack = [
        o.order_number,
        o.description ?? '',
        customerName(o.customer_id),
        vehicleModel(o.vehicle_id),
        vehiclePlate(o.vehicle_id)
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
    .sort((a, b) => b.date_in.localeCompare(a.date_in) || b.id - a.id)
})

const pageCount = computed(() => Math.max(1, Math.ceil(filteredOrders.value.length / PAGE_SIZE)))

const pagedOrders = computed(() => filteredOrders.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

const rangeLabel = computed(() => {
  const total = filteredOrders.value.length
  const from = (page.value - 1) * PAGE_SIZE + 1
  const to = Math.min(page.value * PAGE_SIZE, total)
  return t('workOrder.list.range', { from, to, total })
})

watch([searchQuery, selectedStatus, dateRange], () => {
  page.value = 1
})

watch(pageCount, (count) => {
  if (page.value > count) page.value = count
})

function profitOf(order: WorkOrder): number {
  return order.customer_total - order.workshop_total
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

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: settingsStore.settings.currency || 'EUR'
  }).format(value)
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(locale.value === 'es' ? 'es-ES' : 'it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`))
}

function handleCreate(): void {
  void router.push({ name: 'WorkOrderCreate' })
}

function handleOpen(row: WorkOrder): void {
  void router.push({ name: 'WorkOrderEdit', params: { id: String(row.id) } })
}

async function handleDelete(row: WorkOrder): Promise<void> {
  if (!window.confirm(t('app.confirmDelete'))) return
  try {
    await workOrderStore.remove(row.id)
  } catch {
    window.alert(t('app.error'))
  }
}
</script>

<style scoped>
.work-order-list {
  display: flex;
  flex-direction: column;
  gap: var(--bi-space-3);
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--bi-space-2);
  flex-wrap: wrap;
}

.page-header h1 {
  margin: 0;
}

/* Summary */
.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}

.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  background-color: var(--bi-surface-container);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-lg);
}

.summary-card__label {
  font: 500 13px/18px var(--bi-font-sans);
  color: var(--bi-text-muted);
}

.summary-card__value {
  font: 600 20px/28px var(--bi-font-mono);
  color: var(--bi-on-surface);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Panel */
.list-panel {
  background-color: var(--bi-surface-container);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-lg);
  overflow: hidden;
}

.list-panel__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  border-bottom: var(--bi-border-thin);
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--bi-on-surface-variant);
  font: 500 13px/20px var(--bi-font-sans);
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

.status-tab__count {
  font: 500 11px/16px var(--bi-font-mono);
  color: var(--bi-text-muted);
}

.toolbar-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.range-picker {
  width: 280px;
  max-width: 100%;
}

.search-input {
  width: 280px;
  max-width: 100%;
}

.row-sub {
  display: block;
  font: 400 12px/16px var(--bi-font-sans);
  color: var(--bi-text-muted);
}

.date-cell {
  display: flex;
  flex-direction: column;
}

.list-empty {
  margin: 0;
  padding: 32px 20px;
  text-align: center;
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

/* Table */
.table-scroll {
  overflow-x: auto;
}

.work-order-table {
  width: 100%;
  min-width: 900px;
  border-collapse: separate;
  border-spacing: 0;
  font: var(--bi-body-md);
}

.work-order-table th[scope='col'] {
  padding: 10px 12px;
  text-align: left;
  font: var(--bi-label-bold);
  letter-spacing: var(--bi-label-bold-letter-spacing);
  text-transform: uppercase;
  color: var(--bi-text-muted);
  background-color: var(--bi-surface-raised);
  border-bottom: var(--bi-border-thin);
  white-space: nowrap;
}

.work-order-table tbody th,
.work-order-table td {
  padding: 12px;
  text-align: left;
  border-bottom: var(--bi-border-thin);
  color: var(--bi-on-surface);
}

.work-order-table th:first-child {
  padding-left: 20px;
}

.work-order-table th:last-child,
.work-order-table td:last-child {
  padding-right: 20px;
}

.work-order-table tbody tr:last-child th,
.work-order-table tbody tr:last-child td {
  border-bottom: 0;
}

.work-order-table tbody tr {
  cursor: pointer;
}

.work-order-table tbody tr:hover th,
.work-order-table tbody tr:hover td {
  background-color: var(--bi-surface-hover);
}

.work-order-table th[scope='col'].num {
  text-align: right;
}

.work-order-table td.num {
  text-align: right;
  font: var(--bi-data-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.work-order-table td.muted {
  color: var(--bi-on-surface-variant);
}

.work-order-table td.num.muted {
  color: var(--bi-text-muted);
}

.work-order-table td.positive {
  color: var(--bi-success);
}

.work-order-table td.negative {
  color: var(--bi-error);
}

.actions-col {
  width: 1%;
  cursor: default;
}

.number-link {
  padding: 0;
  border: 0;
  background: none;
  font: 500 14px/20px var(--bi-font-mono);
  color: var(--bi-primary);
  cursor: pointer;
  white-space: nowrap;
}

.vehicle-cell {
  display: flex;
  flex-direction: column;
}

.vehicle-cell__plate {
  font: 400 12px/16px var(--bi-font-mono);
  color: var(--bi-text-muted);
}

.row-actions {
  display: flex;
  justify-content: flex-end;
  gap: 2px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* Footer */
.list-panel__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  border-top: var(--bi-border-thin);
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.pager {
  display: flex;
  gap: 6px;
}
</style>
