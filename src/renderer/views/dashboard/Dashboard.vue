<template>
  <div class="dashboard-view">
    <header class="page-header">
      <div class="page-header__titles">
        <span class="page-header__eyebrow">{{ todayLabel }}</span>
        <h1>{{ $t('dashboard.title') }}</h1>
      </div>
      <div class="page-header__actions">
        <n-date-picker
          v-model:value="dateRangeValue"
          type="daterange"
          clearable
          class="range-picker"
          @update:value="handleDateRangeChange"
        />
        <n-button type="primary" data-testid="dashboard-new-quote" @click="goTo('QuoteCreate')">
          <template #icon><Plus :size="16" /></template>
          {{ $t('quote.new') }}
        </n-button>
      </div>
    </header>

    <n-spin :show="dashboardStore.loading">
      <n-empty v-if="isEmpty" :description="$t('dashboard.empty')" class="dashboard-empty" />

      <div v-else-if="dashboardStore.error" class="dashboard-error">
        <n-alert type="error" :title="$t('dashboard.error.title')">
          {{ dashboardStore.error }}
        </n-alert>
      </div>

      <div v-else class="dashboard-body">
        <section class="kpi-grid" :aria-label="$t('dashboard.title')">
          <div v-for="card in kpiCards" :key="card.key" class="kpi-card" :data-testid="`kpi-${card.key}`">
            <span class="kpi-card__label">{{ card.label }}</span>
            <span class="kpi-card__value">{{ card.value }}</span>
            <n-tooltip v-if="card.trend" trigger="hover">
              <template #trigger>
                <span class="kpi-card__meta">
                  <span class="mom" :class="card.trend.className">
                    <component :is="card.trend.icon" v-if="card.trend.icon" :size="14" aria-hidden="true" />
                    {{ card.trend.text }}
                  </span>
                  <span>{{ $t('dashboard.vsPrevious') }}</span>
                </span>
              </template>
              <div class="mom-tooltip">
                <div v-for="line in card.trend.tooltip" :key="line">{{ line }}</div>
              </div>
            </n-tooltip>
            <button v-else-if="card.link" type="button" class="kpi-card__link" @click="goTo(card.link.route)">
              {{ card.link.label }}
              <ArrowRight :size="14" aria-hidden="true" />
            </button>
          </div>
        </section>

        <div class="dashboard-row">
          <section class="panel panel--chart trend-card">
            <div class="panel__header">
              <div>
                <h2 class="panel__title trend-title">{{ $t('dashboard.trend.title') }}</h2>
                <span class="panel__subtitle">{{ $t('dashboard.trendSubtitle') }}</span>
              </div>
            </div>
            <div class="chart-container">
              <Bar v-if="chartData.labels.length > 0" :data="chartData" :options="chartOptions" />
            </div>
          </section>

          <section class="panel panel--side">
            <div class="panel__header">
              <h2 class="panel__title">{{ $t('dashboard.drafts.title') }}</h2>
              <button type="button" class="panel__link" @click="goTo('QuoteList')">
                {{ $t('dashboard.viewAll') }}
              </button>
            </div>
            <p v-if="draftQuotes.length === 0" class="panel__empty">{{ $t('dashboard.drafts.empty') }}</p>
            <ul v-else class="draft-list">
              <li v-for="quote in draftQuotes" :key="quote.id">
                <button type="button" class="draft-item" @click="openQuote(quote.id)">
                  <span class="draft-item__dot" aria-hidden="true"></span>
                  <span class="draft-item__text">
                    <span class="draft-item__name">{{ customerName(quote.customer_id) }}</span>
                    <span class="draft-item__meta">{{ quote.quote_number }} · {{ vehicleLabel(quote.vehicle_id) }}</span>
                  </span>
                  <span class="draft-item__amount">{{ formatCurrency(quote.customer_total) }}</span>
                </button>
              </li>
            </ul>
          </section>
        </div>

        <section class="panel panel--table">
          <div class="panel__header">
            <h2 class="panel__title">{{ $t('dashboard.unpaid.title') }}</h2>
            <button type="button" class="panel__link" @click="goTo('WorkOrderList')">
              {{ $t('dashboard.viewAll') }}
            </button>
          </div>
          <p v-if="unpaidOrders.length === 0" class="panel__empty panel__empty--padded">
            {{ $t('dashboard.unpaid.empty') }}
          </p>
          <div v-else class="table-scroll">
            <table class="orders-table">
              <thead>
                <tr>
                  <th scope="col">{{ $t('workOrder.orderNumber') }}</th>
                  <th scope="col">{{ $t('workOrder.customer') }}</th>
                  <th scope="col">{{ $t('workOrder.vehicle') }}</th>
                  <th scope="col">{{ $t('workOrder.paymentStatus') }}</th>
                  <th scope="col" class="num">{{ $t('workOrder.customerTotal') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="order in unpaidOrders" :key="order.id" @click="openWorkOrder(order.id)">
                  <th scope="row">
                    <button type="button" class="order-link" @click.stop="openWorkOrder(order.id)">
                      {{ order.order_number }}
                    </button>
                  </th>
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
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NAlert, NButton, NDatePicker, NEmpty, NSpin, NTooltip } from 'naive-ui'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Plus } from 'lucide-vue-next'
import {
  type ChartOptions,
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js'
import { Bar } from 'vue-chartjs'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useDashboardStore } from '../../stores/dashboard'
import { useSettingsStore } from '../../stores/settings'
import { useQuoteStore } from '../../stores/quotes'
import { useWorkOrderStore } from '../../stores/workOrders'
import { useCustomerStore } from '../../stores/customers'
import { useVehicleStore } from '../../stores/vehicles'
import type {
  ConversionRateValue,
  DateRange,
  KPIValue,
  Quote,
  WorkOrder,
  WorkOrderPaymentStatus
} from '../../../shared/types'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const LIST_LIMIT = 5

// Chart colours mirror the design tokens (Chart.js cannot read CSS variables)
const CHART_BAR = '#3c4a5e'
const CHART_BAR_CURRENT = '#ff6b00'
const CHART_GRID = '#1f2940'
const CHART_TICK = '#8f9bb8'

interface KpiTrend {
  text: string
  className: string
  icon: Component | null
  tooltip: string[]
}

interface KpiCard {
  key: string
  label: string
  value: string
  trend: KpiTrend | null
  link: { label: string; route: string } | null
}

const { t, locale } = useI18n()
const router = useRouter()
const dashboardStore = useDashboardStore()
const settingsStore = useSettingsStore()
const quoteStore = useQuoteStore()
const workOrderStore = useWorkOrderStore()
const customerStore = useCustomerStore()
const vehicleStore = useVehicleStore()

const kpis = computed(() => dashboardStore.kpis)
const trend = computed(() => dashboardStore.trend)

const isEmpty = computed(() => {
  if (dashboardStore.loading) return false
  if (dashboardStore.error) return false
  if (!kpis.value) return true
  return false
})

const todayLabel = computed(() => {
  const formatted = new Intl.DateTimeFormat(locale.value === 'es' ? 'es-ES' : 'it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date())
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
})

function toTimestamp(dateStr: string): number {
  return new Date(`${dateStr}T00:00:00`).getTime()
}

function fromTimestamp(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10)
}

const dateRangeValue = ref<[number, number]>([
  toTimestamp(dashboardStore.dateRange.start),
  toTimestamp(dashboardStore.dateRange.end)
])

watch(
  () => dashboardStore.dateRange,
  (range) => {
    dateRangeValue.value = [toTimestamp(range.start), toTimestamp(range.end)]
  },
  { immediate: true }
)

function handleDateRangeChange(value: [number, number] | null): void {
  if (!value || value.length !== 2) return
  const range: DateRange = {
    start: fromTimestamp(value[0]),
    end: fromTimestamp(value[1])
  }
  void dashboardStore.fetchKPIs(range)
}

function formatCurrency(value: number): string {
  const currency = settingsStore.settings.currency
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency
  }).format(value)
}

function formatPercent(value: number | null): string {
  if (value === null) return 'N/A'
  return `${value}%`
}

function formatDeltaValue(value: KPIValue | ConversionRateValue): string {
  if ('rate' in value) {
    return `${value.delta ?? 0}%`
  }
  return formatCurrency(value.delta ?? 0)
}

function formatMoM(value: KPIValue | ConversionRateValue | undefined): string {
  if (!value || value.previous === null) return 'N/A'
  const sign = (value.delta ?? 0) >= 0 ? '+' : ''
  if (value.deltaPercent !== null && value.deltaPercent !== undefined) {
    return `${sign}${value.deltaPercent}%`
  }
  return `${sign}${formatDeltaValue(value)}`
}

function formatPrevious(value: KPIValue | ConversionRateValue | undefined, percent: boolean): string {
  if (!value || value.previous === null) return 'N/A'
  return percent ? `${value.previous}%` : formatCurrency(value.previous)
}

function formatChange(value: KPIValue | ConversionRateValue | undefined): string {
  if (!value || value.delta === null) return 'N/A'
  const sign = value.delta >= 0 ? '+' : ''
  if ('rate' in value) {
    return `${sign}${value.delta}%`
  }
  return `${sign}${formatCurrency(value.delta)}`
}

function momClass(delta: number | null): string {
  if (delta === null) return ''
  return delta >= 0 ? 'positive' : 'negative'
}

function buildTrend(
  value: KPIValue | ConversionRateValue | undefined,
  currentText: string,
  percent: boolean
): KpiTrend {
  const delta = value?.delta ?? null
  return {
    text: formatMoM(value),
    className: momClass(delta),
    icon: delta === null ? null : delta >= 0 ? ArrowUpRight : ArrowDownRight,
    tooltip: [
      `${t('dashboard.mom.current')}: ${currentText}`,
      `${t('dashboard.mom.previous')}: ${formatPrevious(value, percent)}`,
      `${t('dashboard.mom.change')}: ${formatChange(value)}`
    ]
  }
}

const kpiCards = computed<KpiCard[]>(() => {
  const data = kpis.value
  const profit = formatCurrency(data?.profit.current ?? 0)
  const revenue = formatCurrency(data?.revenue.current ?? 0)
  const conversion = formatPercent(data?.conversionRate.current ?? null)
  return [
    {
      key: 'profit',
      label: t('dashboard.kpis.monthlyProfit'),
      value: profit,
      trend: buildTrend(data?.profit, profit, false),
      link: null
    },
    {
      key: 'revenue',
      label: t('dashboard.kpis.monthlyRevenue'),
      value: revenue,
      trend: buildTrend(data?.revenue, revenue, false),
      link: null
    },
    {
      key: 'pending',
      label: t('dashboard.kpis.pendingWorkOrders'),
      value: String(data?.pendingWorkOrders.count ?? 0),
      trend: null,
      link: { label: t('dashboard.viewAll'), route: 'WorkOrderList' }
    },
    {
      key: 'conversion',
      label: t('dashboard.kpis.quoteConversionRate'),
      value: conversion,
      trend: buildTrend(data?.conversionRate, conversion, true),
      link: null
    }
  ]
})

function localizeMonth(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  if (!year || !month) return monthKey
  const label = new Intl.DateTimeFormat(locale.value === 'es' ? 'es-ES' : 'it-IT', { month: 'short' }).format(
    new Date(year, month - 1, 1)
  )
  return label.charAt(0).toUpperCase() + label.slice(1).replace('.', '')
}

const chartData = computed(() => {
  const lastIndex = trend.value.length - 1
  return {
    labels: trend.value.map((point) => localizeMonth(point.month)),
    datasets: [
      {
        label: t('dashboard.trend.title'),
        data: trend.value.map((point) => point.revenue),
        backgroundColor: trend.value.map((_, index) => (index === lastIndex ? CHART_BAR_CURRENT : CHART_BAR)),
        borderRadius: 4,
        maxBarThickness: 32
      }
    ]
  }
})

const chartOptions = computed<ChartOptions<'bar'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#171f33',
      borderColor: '#2d3449',
      borderWidth: 1,
      titleColor: '#dae2fd',
      bodyColor: '#b9c7e0',
      padding: 10,
      displayColors: false,
      callbacks: {
        label: (context) => formatCurrency(context.parsed.y ?? 0)
      }
    }
  },
  scales: {
    x: {
      grid: { display: false },
      border: { color: CHART_GRID },
      ticks: { color: CHART_TICK, font: { family: "'Inter Variable', system-ui, sans-serif", size: 12 } }
    },
    y: {
      beginAtZero: true,
      grid: { color: CHART_GRID },
      border: { display: false },
      ticks: {
        color: CHART_TICK,
        maxTicksLimit: 5,
        font: { family: "'JetBrains Mono Variable', ui-monospace, monospace", size: 11 },
        callback: (value) => formatCurrency(Number(value))
      }
    }
  }
}))

const draftQuotes = computed<Quote[]>(() =>
  quoteStore.quotes
    .filter((quote) => quote.status === 'draft')
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .slice(0, LIST_LIMIT)
)

const unpaidOrders = computed<WorkOrder[]>(() =>
  workOrderStore.workOrders
    .filter((order) => order.payment_status !== 'paid')
    .sort((a, b) => b.date_in.localeCompare(a.date_in) || b.id - a.id)
    .slice(0, LIST_LIMIT)
)

function customerName(id: number): string {
  const customer = customerStore.customers.find((c) => c.id === id)
  if (!customer) return ''
  return `${customer.first_name ?? ''} ${customer.last_name}`.trim()
}

function vehicleModel(id: number): string {
  const vehicle = vehicleStore.vehicles.find((v) => v.id === id)
  if (!vehicle) return ''
  return `${vehicle.make ?? ''} ${vehicle.model}`.trim()
}

function vehiclePlate(id: number): string {
  return vehicleStore.vehicles.find((v) => v.id === id)?.license_plate ?? ''
}

function vehicleLabel(id: number): string {
  return [vehicleModel(id), vehiclePlate(id)].filter(Boolean).join(' · ')
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function paymentStatusColor(status: WorkOrderPaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'var(--bi-success)'
    case 'partial':
      return 'var(--bi-error)'
    default:
      return 'var(--bi-warning)'
  }
}

function goTo(name: string): void {
  void router.push({ name })
}

function openQuote(id: number): void {
  void router.push({ name: 'QuoteDetail', params: { id: String(id) } })
}

function openWorkOrder(id: number): void {
  void router.push({ name: 'WorkOrderDetail', params: { id: String(id) } })
}

onMounted(() => {
  void dashboardStore.fetchKPIs()
  void dashboardStore.fetchTrend()
  void settingsStore.load()
  void quoteStore.load()
  void workOrderStore.load()
  void customerStore.load()
  void vehicleStore.load()
})
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--bi-space-2);
  flex-wrap: wrap;
  margin-bottom: var(--bi-space-3);
}

.page-header__titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.page-header__eyebrow {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.page-header h1 {
  margin: 0;
}

.page-header__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.range-picker {
  width: 280px;
}

.dashboard-body {
  display: flex;
  flex-direction: column;
  gap: var(--bi-space-3);
}

/* KPI cards */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--bi-space-2);
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 20px;
  background-color: var(--bi-surface-container);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-lg);
}

.kpi-card__label {
  font: 500 13px/18px var(--bi-font-sans);
  color: var(--bi-text-muted);
}

.kpi-card__value {
  font: var(--bi-data-lg);
  letter-spacing: -0.02em;
  color: var(--bi-on-surface);
  font-variant-numeric: tabular-nums;
}

.kpi-card__meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 400 12px/16px var(--bi-font-sans);
  color: var(--bi-text-muted);
  cursor: default;
}

.mom {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 600;
  color: var(--bi-on-surface-variant);
}

.mom.positive {
  color: var(--bi-success);
}

.mom.negative {
  color: var(--bi-error);
}

.mom-tooltip {
  font-size: 13px;
  line-height: 1.5;
}

.kpi-card__link {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  font: 500 12px/16px var(--bi-font-sans);
  color: var(--bi-primary);
  cursor: pointer;
}

.kpi-card__link:hover {
  color: var(--bi-primary-fixed);
}

/* Panels */
.dashboard-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--bi-space-2);
}

.panel {
  background-color: var(--bi-surface-container);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-lg);
  min-width: 0;
}

.panel--chart {
  flex: 2 1 520px;
  padding: 20px 24px;
}

.panel--side {
  flex: 1 1 300px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel--table {
  overflow: hidden;
}

.panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.panel--table .panel__header {
  align-items: center;
  padding: 16px 24px;
  border-bottom: var(--bi-border-thin);
}

.panel__title {
  margin: 0;
  font: var(--bi-headline-md);
  color: var(--bi-on-surface);
}

.panel__subtitle {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.panel__link {
  padding: 0;
  border: 0;
  background: none;
  font: 500 13px/20px var(--bi-font-sans);
  color: var(--bi-primary);
  cursor: pointer;
  white-space: nowrap;
}

.panel__link:hover {
  color: var(--bi-primary-fixed);
}

.panel__empty {
  margin: 0;
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.panel__empty--padded {
  padding: 20px 24px;
}

.chart-container {
  position: relative;
  height: 260px;
  margin-top: var(--bi-space-2);
}

/* Draft quotes */
.draft-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.draft-item {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border: 0;
  border-radius: var(--bi-radius-md);
  background-color: var(--bi-surface-raised);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.draft-item:hover {
  background-color: var(--bi-surface-hover);
}

.draft-item__dot {
  width: 8px;
  height: 8px;
  margin-top: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background-color: var(--bi-primary-container);
}

.draft-item__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.draft-item__name {
  font-weight: 600;
  color: var(--bi-on-surface);
}

.draft-item__meta {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.draft-item__amount {
  font: var(--bi-data-mono);
  color: var(--bi-on-surface);
  white-space: nowrap;
}

/* Unpaid work orders table */
.table-scroll {
  overflow-x: auto;
}

.orders-table {
  width: 100%;
  min-width: 680px;
  border-collapse: separate;
  border-spacing: 0;
  font: var(--bi-body-md);
}

.orders-table th[scope='col'] {
  padding: 10px 12px;
  text-align: left;
  font: var(--bi-label-bold);
  letter-spacing: var(--bi-label-bold-letter-spacing);
  text-transform: uppercase;
  color: var(--bi-text-muted);
  background-color: var(--bi-surface-raised);
  border-bottom: var(--bi-border-thin);
}

.orders-table tbody th,
.orders-table td {
  padding: 12px;
  text-align: left;
  border-bottom: var(--bi-border-thin);
  color: var(--bi-on-surface);
}

.orders-table th:first-child {
  padding-left: 24px;
}

.orders-table th:last-child,
.orders-table td:last-child {
  padding-right: 24px;
}

.orders-table tbody tr:last-child th,
.orders-table tbody tr:last-child td {
  border-bottom: 0;
}

.orders-table tbody tr {
  cursor: pointer;
}

.orders-table tbody tr:hover th,
.orders-table tbody tr:hover td {
  background-color: var(--bi-surface-hover);
}

.orders-table th[scope='col'].num {
  text-align: right;
}

.orders-table td.num {
  text-align: right;
  font: var(--bi-data-mono);
  font-variant-numeric: tabular-nums;
}

.order-link {
  padding: 0;
  border: 0;
  background: none;
  font: 500 14px/20px var(--bi-font-mono);
  color: var(--bi-primary);
  cursor: pointer;
}

.vehicle-cell {
  display: flex;
  flex-direction: column;
}

.vehicle-cell__plate {
  font: 400 12px/16px var(--bi-font-mono);
  color: var(--bi-text-muted);
}

.dashboard-empty {
  padding: var(--bi-space-4);
}

.dashboard-error {
  padding: var(--bi-space-3);
}
</style>
