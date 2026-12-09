<template>
  <div class="quote-list">
    <header class="page-header">
      <h1>{{ $t('quote.title') }}</h1>
      <n-button type="primary" data-testid="quote-new" @click="handleCreate">
        <template #icon><Plus :size="16" /></template>
        {{ $t('quote.new') }}
      </n-button>
    </header>

    <section class="summary-grid" :aria-label="$t('quote.title')">
      <div v-for="item in summary" :key="item.key" class="summary-card" :title="item.hint">
        <span class="summary-card__label">{{ item.label }}</span>
        <span class="summary-card__value">{{ item.value }}</span>
      </div>
    </section>

    <section class="list-panel">
      <div class="list-panel__toolbar">
        <div role="tablist" class="status-tabs" :aria-label="$t('quote.list.filterByStatus')">
          <button
            v-for="tab in statusTabs"
            :key="tab.value"
            type="button"
            role="tab"
            class="status-tab"
            :class="{ 'status-tab--active': selectedStatus === tab.value }"
            :aria-selected="selectedStatus === tab.value"
            @click="selectStatus(tab.value)"
          >
            {{ tab.label }}
            <span class="status-tab__count">{{ tab.count }}</span>
          </button>
        </div>
        <n-input
          v-model:value="searchQuery"
          :placeholder="$t('quote.list.searchPlaceholder')"
          :aria-label="$t('quote.list.searchPlaceholder')"
          clearable
          class="search-input"
        >
          <template #prefix><Search :size="16" aria-hidden="true" /></template>
        </n-input>
      </div>

      <n-spin :show="quoteStore.loading">
        <p v-if="filteredQuotes.length === 0" class="list-empty">{{ $t('quote.list.empty') }}</p>
        <div v-else class="table-scroll">
          <table class="quote-table">
            <thead>
              <tr>
                <th scope="col">{{ $t('quote.quoteNumber') }}</th>
                <th scope="col">{{ $t('quote.date') }}</th>
                <th scope="col">{{ $t('quote.customer') }}</th>
                <th scope="col">{{ $t('quote.vehicle') }}</th>
                <th scope="col">{{ $t('quote.status') }}</th>
                <th scope="col" class="num">{{ $t('quote.list.total') }}</th>
                <th scope="col" class="num">{{ $t('quote.list.profit') }}</th>
                <th scope="col" class="actions-col"><span class="sr-only">{{ $t('app.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="quote in pagedQuotes" :key="quote.id" @click="handleView(quote)">
                <th scope="row">
                  <button type="button" class="number-link" @click.stop="handleView(quote)">
                    {{ quote.quote_number }}
                  </button>
                </th>
                <td class="muted">{{ formatDate(quote.date) }}</td>
                <td>{{ customerName(quote.customer_id) }}</td>
                <td>
                  <span class="vehicle-cell">
                    <span>{{ vehicleModel(quote.vehicle_id) }}</span>
                    <span class="vehicle-cell__plate">{{ vehiclePlate(quote.vehicle_id) }}</span>
                  </span>
                </td>
                <td>
                  <StatusLamp :color="quoteStatusColor(quote.status)" size="sm" :label="statusLabel(quote.status)" />
                </td>
                <td class="num">{{ formatCurrency(quote.customer_total) }}</td>
                <td class="num" :class="profitClass(quote)">{{ formatProfit(quote) }}</td>
                <td class="actions-col" @click.stop>
                  <div class="row-actions">
                    <n-button size="small" quaternary :aria-label="$t('quote.detail')" @click="handleView(quote)">
                      <template #icon><Eye :size="16" /></template>
                    </n-button>
                    <n-button
                      size="small"
                      quaternary
                      :disabled="quote.status !== 'draft'"
                      :aria-label="$t('app.edit')"
                      @click="handleEdit(quote)"
                    >
                      <template #icon><Pencil :size="16" /></template>
                    </n-button>
                    <n-button
                      size="small"
                      quaternary
                      type="error"
                      :disabled="quote.status === 'converted'"
                      :aria-label="$t('app.delete')"
                      @click="handleDelete(quote)"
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

      <footer v-if="filteredQuotes.length > 0" class="list-panel__footer">
        <span>{{ rangeLabel }}</span>
        <div v-if="pageCount > 1" class="pager">
          <n-button size="small" :disabled="page === 1" @click="page--">{{ $t('quote.list.previous') }}</n-button>
          <n-button size="small" :disabled="page === pageCount" @click="page++">{{ $t('quote.list.next') }}</n-button>
        </div>
      </footer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NInput, NSpin } from 'naive-ui'
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-vue-next'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useQuoteStore } from '../../stores/quotes'
import { useCustomerStore } from '../../stores/customers'
import { useVehicleStore } from '../../stores/vehicles'
import { useSettingsStore } from '../../stores/settings'
import type { Quote, QuoteStatus } from '../../../shared/types'

type StatusFilter = QuoteStatus | 'all'

interface SummaryItem {
  key: string
  label: string
  value: string
  hint?: string
}

const PAGE_SIZE = 15
const STATUSES: QuoteStatus[] = ['draft', 'accepted', 'rejected', 'converted']

const router = useRouter()
const { t, locale } = useI18n()
const quoteStore = useQuoteStore()
const customerStore = useCustomerStore()
const vehicleStore = useVehicleStore()
const settingsStore = useSettingsStore()

const searchQuery = ref('')
const selectedStatus = ref<StatusFilter>('all')
const page = ref(1)

onMounted(() => {
  void quoteStore.load()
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

function statusLabel(status: QuoteStatus): string {
  return t(`quote.status${status.charAt(0).toUpperCase()}${status.slice(1)}`)
}

function countByStatus(status: QuoteStatus): number {
  return quoteStore.quotes.filter((q) => q.status === status).length
}

const summary = computed<SummaryItem[]>(() => {
  const openValue = quoteStore.quotes
    .filter((q) => q.status === 'draft' || q.status === 'accepted')
    .reduce((sum, q) => sum + q.customer_total, 0)
  return [
    { key: 'draft', label: t('quote.list.drafts'), value: String(countByStatus('draft')) },
    { key: 'accepted', label: t('quote.list.accepted'), value: String(countByStatus('accepted')) },
    { key: 'rejected', label: t('quote.list.rejected'), value: String(countByStatus('rejected')) },
    {
      key: 'open',
      label: t('quote.list.openValue'),
      value: formatCurrency(openValue),
      hint: t('quote.list.openValueHint')
    }
  ]
})

const statusTabs = computed(() => [
  { value: 'all' as StatusFilter, label: t('quote.list.all'), count: quoteStore.quotes.length },
  ...STATUSES.map((status) => ({ value: status as StatusFilter, label: statusLabel(status), count: countByStatus(status) }))
])

function selectStatus(value: StatusFilter): void {
  selectedStatus.value = value
}

const filteredQuotes = computed<Quote[]>(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return quoteStore.quotes
    .filter((q) => selectedStatus.value === 'all' || q.status === selectedStatus.value)
    .filter((q) => {
      if (!query) return true
      const haystack = [
        q.quote_number,
        q.description ?? '',
        customerName(q.customer_id),
        vehicleModel(q.vehicle_id),
        vehiclePlate(q.vehicle_id)
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
})

const pageCount = computed(() => Math.max(1, Math.ceil(filteredQuotes.value.length / PAGE_SIZE)))

const pagedQuotes = computed(() => filteredQuotes.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

const rangeLabel = computed(() => {
  const total = filteredQuotes.value.length
  const from = (page.value - 1) * PAGE_SIZE + 1
  const to = Math.min(page.value * PAGE_SIZE, total)
  return t('quote.list.range', { from, to, total })
})

watch([searchQuery, selectedStatus], () => {
  page.value = 1
})

watch(pageCount, (count) => {
  if (page.value > count) page.value = count
})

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

function profitOf(quote: Quote): number {
  return quote.customer_total - quote.workshop_total
}

function formatProfit(quote: Quote): string {
  if (quote.status === 'rejected') return '—'
  return formatCurrency(profitOf(quote))
}

function profitClass(quote: Quote): string {
  if (quote.status === 'rejected') return 'muted'
  return profitOf(quote) >= 0 ? 'positive' : 'negative'
}

function quoteStatusColor(status: QuoteStatus): string {
  switch (status) {
    case 'accepted':
      return 'var(--bi-success)'
    case 'rejected':
      return 'var(--bi-error)'
    case 'converted':
      return 'var(--bi-primary-container)'
    default:
      return 'var(--bi-on-surface-variant)'
  }
}

function handleCreate(): void {
  void router.push({ name: 'QuoteCreate' })
}

function handleView(row: Quote): void {
  void router.push({ name: 'QuoteDetail', params: { id: String(row.id) } })
}

function handleEdit(row: Quote): void {
  void router.push({ name: 'QuoteEdit', params: { id: String(row.id) } })
}

async function handleDelete(row: Quote): Promise<void> {
  if (!window.confirm(t('app.confirmDelete'))) return
  try {
    await quoteStore.remove(row.id)
  } catch {
    window.alert(t('app.error'))
  }
}
</script>

<style scoped>
.quote-list {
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

.search-input {
  width: 300px;
  max-width: 100%;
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

.quote-table {
  width: 100%;
  min-width: 900px;
  border-collapse: separate;
  border-spacing: 0;
  font: var(--bi-body-md);
}

.quote-table th[scope='col'] {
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

.quote-table tbody th,
.quote-table td {
  padding: 12px;
  text-align: left;
  border-bottom: var(--bi-border-thin);
  color: var(--bi-on-surface);
}

.quote-table th:first-child {
  padding-left: 20px;
}

.quote-table th:last-child,
.quote-table td:last-child {
  padding-right: 20px;
}

.quote-table tbody tr:last-child th,
.quote-table tbody tr:last-child td {
  border-bottom: 0;
}

.quote-table tbody tr {
  cursor: pointer;
}

.quote-table tbody tr:hover th,
.quote-table tbody tr:hover td {
  background-color: var(--bi-surface-hover);
}

.quote-table th[scope='col'].num {
  text-align: right;
}

.quote-table td.num {
  text-align: right;
  font: var(--bi-data-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.quote-table td.muted {
  color: var(--bi-on-surface-variant);
}

.quote-table td.num.muted {
  color: var(--bi-text-muted);
}

.quote-table td.positive {
  color: var(--bi-success);
}

.quote-table td.negative {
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
