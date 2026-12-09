<template>
  <div class="quote-detail">
    <n-spin :show="loading">
      <template v-if="quote">
        <header class="page-header">
          <div class="page-header__titles">
            <button type="button" class="back-link" @click="handleBack">
              <ChevronLeft :size="14" aria-hidden="true" />
              {{ $t('quote.title') }}
            </button>
            <div class="title-row">
              <h1>
                {{ $t('quote.view.title') }}
                <span class="title-number">{{ quote.quote_number }}</span>
              </h1>
              <StatusLamp
                :color="statusColor(quote.status)"
                size="sm"
                :label="$t(`quote.status${capitalize(quote.status)}`)"
              />
              <span class="title-meta">{{ $t('quote.view.createdOn', { date: formatDate(quote.date) }) }}</span>
            </div>
          </div>
          <div class="page-header__actions">
            <n-button v-if="quote.status === 'draft'" @click="handleEdit">
              <template #icon><Pencil :size="16" /></template>
              {{ $t('app.edit') }}
            </n-button>
            <n-button data-testid="quote-send-whatsapp" @click="handleSendWhatsApp">
              <template #icon><MessageCircle :size="16" class="whatsapp-icon" /></template>
              {{ $t('quote.message.sendWhatsApp') }}
            </n-button>
            <n-button v-if="quote.status === 'draft'" data-testid="quote-reject" @click="handleReject">
              <template #icon><X :size="16" /></template>
              {{ $t('quote.view.reject') }}
            </n-button>
            <n-button v-if="quote.status === 'draft'" type="primary" data-testid="quote-accept" @click="handleAccept">
              <template #icon><Check :size="16" /></template>
              {{ $t('quote.view.accept') }}
            </n-button>
            <n-button v-if="quote.status === 'accepted'" type="primary" data-testid="quote-convert" @click="handleConvert">
              <template #icon><ArrowRight :size="16" /></template>
              {{ $t('quote.convert') }}
            </n-button>
          </div>
        </header>

        <div class="detail-layout">
          <div class="detail-main">
            <section class="panel party-card">
              <div class="party">
                <span class="party__avatar" aria-hidden="true">{{ customerInitials }}</span>
                <div class="party__text">
                  <span class="party__label">{{ $t('quote.customer') }}</span>
                  <button type="button" class="party__name" @click="openCustomer">{{ customerName }}</button>
                  <span class="party__meta">{{ customerMeta }}</span>
                </div>
              </div>
              <div class="party">
                <span class="party__avatar party__avatar--square" aria-hidden="true"><Car :size="20" /></span>
                <div class="party__text">
                  <span class="party__label">{{ $t('quote.vehicle') }}</span>
                  <button type="button" class="party__name" @click="openVehicle">{{ vehicleModel }}</button>
                  <span class="party__meta">
                    <span class="mono">{{ vehicle?.license_plate }}</span>
                    <template v-if="vehicle?.year"> · {{ vehicle.year }}</template>
                  </span>
                </div>
              </div>
            </section>

            <section class="panel">
              <div class="panel__header">
                <div>
                  <h2 class="panel__title">{{ $t('quote.view.itemsTitle') }}</h2>
                  <span class="panel__subtitle">{{ $t('quote.view.itemsHint', { rate: vatPercent }) }}</span>
                </div>
              </div>
              <n-empty v-if="lineItems.length === 0" :description="$t('app.empty')" class="panel__empty" />
              <div v-else class="table-scroll">
                <table class="items-table">
                  <thead>
                    <tr>
                      <th scope="col">{{ $t('lineItem.description') }}</th>
                      <th scope="col" class="num">{{ $t('lineItem.quantity') }}</th>
                      <th scope="col">{{ $t('lineItem.vat') }}</th>
                      <th scope="col" class="num">{{ $t('lineItem.workshopPrice') }}</th>
                      <th scope="col" class="num">{{ $t('lineItem.customerPrice') }}</th>
                      <th scope="col" class="num">{{ $t('lineItem.total') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in lineItems" :key="item.id">
                      <th scope="row">
                        <span class="item-name">{{ item.description }}</span>
                        <span v-if="item.item_type === 'labor'" class="item-sub">{{ $t('lineItem.typeLabor') }}</span>
                      </th>
                      <td class="num">{{ formatQuantity(item.quantity) }}</td>
                      <td>
                        <span
                          class="vat-chip"
                          :class="{ 'vat-chip--exempt vat-exempt-tag': item.vat_exempt && item.item_type !== 'labor' }"
                        >
                          {{ vatLabel(item) }}
                        </span>
                      </td>
                      <td class="num muted">
                        {{ item.item_type === 'labor' ? '—' : formatCurrency(item.workshop_price) }}
                      </td>
                      <td class="num">
                        {{ formatCurrency(item.item_type === 'labor' ? quote.hourly_rate : item.customer_price) }}
                      </td>
                      <td class="num">{{ formatCurrency(rowCustomerTotal(item)) }}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colspan="3">{{ $t('quote.view.subtotal') }}</th>
                      <td class="num muted">{{ formatCurrency(itemsWorkshopSubtotal) }}</td>
                      <td></td>
                      <td class="num strong">{{ formatCurrency(itemsCustomerSubtotal) }}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            <section class="panel labor-card">
              <div class="labor-card__head">
                <h2 class="panel__title">{{ $t('quote.view.laborTitle') }}</h2>
                <span class="panel__subtitle">
                  <template v-if="quote.description">{{ quote.description }} · </template>{{ $t('quote.view.laborHint') }}
                </span>
              </div>
              <dl class="labor-facts">
                <div>
                  <dt>{{ $t('quote.laborHours') }}</dt>
                  <dd>{{ formatQuantity(quote.labor_hours) }}</dd>
                </div>
                <div>
                  <dt>{{ $t('quote.hourlyRate') }}</dt>
                  <dd>{{ formatCurrency(quote.hourly_rate) }}</dd>
                </div>
                <div class="labor-facts__total">
                  <dt>{{ $t('quote.laborCost') }}</dt>
                  <dd>{{ formatCurrency(documentLaborCost) }}</dd>
                </div>
              </dl>
            </section>

            <section v-if="quote.notes" class="panel notes-card">
              <h2 class="panel__title">{{ $t('quote.notes') }}</h2>
              <p>{{ quote.notes }}</p>
            </section>
          </div>

          <aside class="detail-side">
            <section class="panel summary-card">
              <h2 class="panel__title summary-card__title">{{ $t('quote.view.summary') }}</h2>
              <dl class="summary-list">
                <dt>{{ $t('quote.view.taxable') }}</dt>
                <dd>{{ formatCurrency(taxableSubtotal) }}</dd>
                <dt>{{ $t('quote.view.vatLine', { rate: vatPercent }) }}</dt>
                <dd>{{ formatCurrency(vatAmount) }}</dd>
                <template v-if="exemptSubtotal > 0">
                  <dt>{{ $t('quote.vatExemptTotal') }}</dt>
                  <dd>{{ formatCurrency(exemptSubtotal) }}</dd>
                </template>
                <dt>{{ $t('quote.view.laborTitle') }}</dt>
                <dd>{{ formatCurrency(documentTotals.labor_subtotal) }}</dd>
              </dl>
              <div class="summary-total">
                <span>{{ $t('quote.list.total') }}</span>
                <span class="summary-total__value" data-testid="quote-customer-total">
                  {{ formatCurrency(quote.customer_total) }}
                </span>
              </div>
              <div class="summary-internal">
                <span>{{ $t('quote.workshopTotal') }}</span>
                <span class="mono">{{ formatCurrency(quote.workshop_total) }}</span>
                <span>{{ $t('quote.netProfit') }}</span>
                <span class="mono" :class="netProfit >= 0 ? 'positive' : 'negative'">{{ formatCurrency(netProfit) }}</span>
              </div>
            </section>

            <section class="panel message-card">
              <div class="message-card__head">
                <h2 class="panel__title">{{ $t('quote.view.messageTitle') }}</h2>
                <span class="lang-badge">{{ customerLanguage.toUpperCase() }}</span>
              </div>
              <p class="message-preview" data-testid="quote-message-preview">{{ messagePreview }}</p>
              <n-button block data-testid="quote-copy-message" @click="handleCopyMessage">
                <template #icon><Copy :size="16" /></template>
                {{ $t('quote.message.copy') }}
              </n-button>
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
import { ArrowRight, Car, Check, ChevronLeft, Copy, MessageCircle, Pencil, X } from 'lucide-vue-next'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useQuoteStore } from '../../stores/quotes'
import { useCustomerStore } from '../../stores/customers'
import { useVehicleStore } from '../../stores/vehicles'
import { useSettingsStore } from '../../stores/settings'
import type { Customer, Quote, QuoteItem, QuoteStatus, Vehicle, WorkOrderItemType } from '../../../shared/types'
import { buildQuoteMessage } from '../../../shared/buildQuoteMessage'
import { calcTotals } from '../../../shared/calcTotals'
import { buildWhatsAppUrl } from '../../../shared/buildWhatsAppUrl'
import { i18n } from '../../../i18n'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const quoteStore = useQuoteStore()
const customerStore = useCustomerStore()
const vehicleStore = useVehicleStore()
const settingsStore = useSettingsStore()

const loading = ref(false)
const quote = ref<Quote | undefined>(undefined)
const lineItems = ref<QuoteItem[]>([])

const quoteId = computed(() => Number(route.params.id))
const vatRate = computed(() => quote.value?.vat_rate ?? settingsStore.vatRate)

const documentTotals = computed(() =>
  calcTotals(lineItems.value, quote.value?.labor_hours ?? 0, quote.value?.hourly_rate ?? 0, vatRate.value)
)

const vatAmount = computed(() => documentTotals.value.vat_amount)
const exemptSubtotal = computed(() => documentTotals.value.exempt_subtotal)

const netProfit = computed(() => {
  if (!quote.value) return 0
  return Math.round((quote.value.customer_total - quote.value.workshop_total) * 100) / 100
})

const customer = computed<Customer | undefined>(() =>
  customerStore.customers.find((c) => c.id === quote.value?.customer_id)
)

const customerName = computed(() => {
  if (!customer.value) return ''
  return `${customer.value.first_name ?? ''} ${customer.value.last_name}`.trim()
})

const vehicle = computed<Vehicle | undefined>(() =>
  vehicleStore.vehicles.find((v) => v.id === quote.value?.vehicle_id)
)

const vehicleModel = computed(() => {
  if (!vehicle.value) return ''
  return `${vehicle.value.make ?? ''} ${vehicle.value.model}`.trim()
})

const vehicleName = computed(() => {
  if (!vehicle.value) return ''
  return `${vehicleModel.value} · ${vehicle.value.license_plate}`
})

const customerInitials = computed(() =>
  customerName.value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
)

const customerLanguage = computed(() => customer.value?.preferred_language ?? 'it')

const customerMeta = computed(() => {
  const parts: string[] = []
  if (customer.value?.phone) parts.push(customer.value.phone)
  parts.push(t('quote.view.language', { lang: t(`quote.view.languages.${customerLanguage.value}`) }))
  return parts.join(' · ')
})

const vatPercent = computed(() => Math.round(vatRate.value * 10000) / 100)

const partsItems = computed(() => lineItems.value.filter((item) => item.item_type !== 'labor'))
const laborItems = computed(() => lineItems.value.filter((item) => item.item_type === 'labor'))

const itemsCustomerSubtotal = computed(() =>
  round2(lineItems.value.reduce((sum, item) => sum + rowNetPrice(item), 0))
)

const itemsWorkshopSubtotal = computed(() =>
  round2(partsItems.value.reduce((sum, item) => sum + item.quantity * item.workshop_price, 0))
)

const taxableSubtotal = computed(() =>
  round2(documentTotals.value.customer_subtotal - documentTotals.value.exempt_subtotal)
)

const documentLaborCost = computed(() => round2((quote.value?.labor_hours ?? 0) * (quote.value?.hourly_rate ?? 0)))

const messagePreview = computed(() => (quote.value ? createMessage(quote.value) : ''))

onMounted(async () => {
  loading.value = true
  try {
    await Promise.all([
      loadQuote(),
      customerStore.load(),
      vehicleStore.load(),
      settingsStore.load()
    ])
  } finally {
    loading.value = false
  }
})

async function loadQuote(): Promise<void> {
  quote.value = await quoteStore.getById(quoteId.value)
  if (quote.value) {
    lineItems.value = await quoteStore.getLineItems(quote.value.id)
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function rowNetPrice(item: QuoteItem): number {
  const unit = item.item_type === 'labor' ? (quote.value?.hourly_rate ?? 0) : item.customer_price
  return round2(item.quantity * unit)
}

function vatLabel(item: QuoteItem): string {
  if (item.item_type === 'labor') return t('lineItem.noVatLabor')
  if (item.vat_exempt) return t('lineItem.vatExempt')
  return `${vatPercent.value}%`
}

function rowCustomerTotal(item: QuoteItem): number {
  if (item.item_type === 'labor') {
    // No VAT on labor
    return Math.round(item.quantity * (quote.value?.hourly_rate ?? 0) * 100) / 100
  }
  const vatFactor = item.vat_exempt ? 1 : 1 + vatRate.value
  return Math.round(item.quantity * item.customer_price * vatFactor * 100) / 100
}

function handleBack(): void {
  void router.push({ name: 'QuoteList' })
}

function handleEdit(): void {
  void router.push({ name: 'QuoteEdit', params: { id: String(quoteId.value) } })
}

async function handleAccept(): Promise<void> {
  await updateStatus('accepted')
}

async function handleReject(): Promise<void> {
  await updateStatus('rejected')
}

async function updateStatus(status: QuoteStatus): Promise<void> {
  if (!quote.value) return
  try {
    await quoteStore.update(quote.value.id, { status })
    await loadQuote()
  } catch {
    window.alert(t('app.error'))
  }
}

async function handleConvert(): Promise<void> {
  if (!quote.value) return
  try {
    const workOrder = await quoteStore.convert(quote.value.id)
    void router.push({ name: 'WorkOrderEdit', params: { id: String(workOrder.id) } })
  } catch {
    window.alert(t('app.error'))
  }
}

function createMessage(currentQuote: Quote): string {
  const locale = customer.value?.preferred_language ?? 'it'
  const tc = (key: string, params?: Record<string, string | number>) =>
    i18n.global.t(key, params ?? {}, { locale })

  const firstName = customer.value?.first_name ?? ''
  const greeting = firstName
    ? tc('quote.message.greeting', { name: firstName })
    : tc('quote.message.greetingGeneric')

  return buildQuoteMessage(currentQuote, lineItems.value, vehicleName.value, {
    greeting,
    intro: tc('quote.message.intro', { vehicle: vehicleName.value }),
    workLabel: tc('quote.message.workLabel'),
    partsHeader: tc('quote.message.partsHeader'),
    laborLabel: tc('quote.message.laborLabel'),
    laborUnitHours: tc('quote.message.laborUnitHours'),
    laborUnitRate: tc('quote.message.laborUnitRate'),
    totalLabel: tc('quote.message.totalLabel'),
    notesLabel: tc('quote.message.notesLabel'),
    closing: tc('quote.message.closing')
  })
}

async function handleCopyMessage(): Promise<void> {
  if (!quote.value) return
  const message = createMessage(quote.value)
  try {
    await navigator.clipboard.writeText(message)
    window.alert(t('quote.message.copied'))
  } catch {
    window.alert(t('quote.message.copyError'))
  }
}

function handleSendWhatsApp(): void {
  if (!quote.value) return
  // The main process denies the popup and opens the URL in the default browser
  window.open(buildWhatsAppUrl(customer.value?.phone, createMessage(quote.value)), '_blank', 'noopener')
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(locale.value === 'es' ? 'es-ES' : 'it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`))
}

function formatQuantity(value: number): string {
  return new Intl.NumberFormat(locale.value === 'es' ? 'es-ES' : 'it-IT', { maximumFractionDigits: 2 }).format(value)
}

function openCustomer(): void {
  if (!quote.value) return
  void router.push({ name: 'CustomerDetail', params: { id: String(quote.value.customer_id) } })
}

function openVehicle(): void {
  if (!quote.value) return
  void router.push({ name: 'VehicleDetail', params: { id: String(quote.value.vehicle_id) } })
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: settingsStore.settings.currency || 'EUR'
  }).format(value)
}

function capitalize(value: QuoteStatus | WorkOrderItemType): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function statusColor(status: QuoteStatus): string {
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
</script>

<style scoped>
.page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--bi-space-2);
  margin-bottom: var(--bi-space-3);
}

.page-header__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.back-link {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  font: 500 12px/16px var(--bi-font-sans);
  color: var(--bi-text-muted);
  cursor: pointer;
}

.back-link:hover {
  color: var(--bi-on-surface);
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.title-row h1 {
  margin: 0;
}

.title-number {
  font-family: var(--bi-font-mono);
  font-weight: 500;
}

.title-meta {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.whatsapp-icon {
  color: var(--bi-success);
}

/* Layout */
.detail-layout {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
}

.detail-main {
  flex: 999 1 560px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-side {
  flex: 1 1 320px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.panel {
  background-color: var(--bi-surface-container);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-lg);
  overflow: hidden;
}

.panel__header {
  padding: 16px 20px;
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

.panel__empty {
  padding: 24px;
}

.mono {
  font-family: var(--bi-font-mono);
}

/* Customer / vehicle */
.party-card {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.party {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px 20px;
}

.party + .party {
  border-left: var(--bi-border-thin);
}

.party__avatar {
  flex: none;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: var(--bi-surface-hover);
  color: var(--bi-on-surface);
  font-weight: 600;
}

.party__avatar--square {
  border-radius: var(--bi-radius-md);
  border: var(--bi-border-strong);
  background-color: var(--bi-surface-raised);
  color: var(--bi-on-surface-variant);
}

.party__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.party__label {
  font: var(--bi-label-bold);
  letter-spacing: var(--bi-label-bold-letter-spacing);
  text-transform: uppercase;
  color: var(--bi-text-muted);
}

.party__name {
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  font: 600 15px/22px var(--bi-font-sans);
  color: var(--bi-on-surface);
  text-align: left;
  cursor: pointer;
}

.party__name:hover {
  color: var(--bi-primary);
}

.party__meta {
  font: var(--bi-body-sm);
  color: var(--bi-on-surface-variant);
}

/* Items table */
.table-scroll {
  overflow-x: auto;
}

.items-table {
  width: 100%;
  min-width: 680px;
  border-collapse: separate;
  border-spacing: 0;
  font: var(--bi-body-md);
}

.items-table th[scope='col'] {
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

.items-table tbody th,
.items-table td {
  padding: 12px;
  text-align: left;
  border-bottom: var(--bi-border-thin);
  color: var(--bi-on-surface);
  vertical-align: middle;
}

.items-table tbody th {
  font-weight: 500;
}

.items-table th:first-child {
  padding-left: 20px;
}

.items-table th:last-child,
.items-table td:last-child {
  padding-right: 20px;
}

.items-table tbody tr:last-child th,
.items-table tbody tr:last-child td {
  border-bottom: 0;
}

.items-table tfoot th,
.items-table tfoot td {
  padding: 12px;
  text-align: left;
  font-weight: 600;
  background-color: var(--bi-surface-raised);
  border-top: var(--bi-border-strong);
}

.items-table th[scope='col'].num {
  text-align: right;
}

.items-table td.num {
  text-align: right;
  font: var(--bi-data-mono);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.items-table td.muted {
  color: var(--bi-text-muted);
}

.items-table td.strong {
  font-weight: 600;
}

.item-name {
  display: block;
}

.item-sub {
  display: block;
  font: 400 12px/16px var(--bi-font-sans);
  color: var(--bi-text-muted);
}

.vat-chip {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border: var(--bi-border-strong);
  border-radius: 6px;
  font: 500 12px/16px var(--bi-font-mono);
  color: var(--bi-on-surface-variant);
  white-space: nowrap;
}

.vat-chip--exempt {
  border-color: rgba(253, 224, 71, 0.45);
  background-color: rgba(253, 224, 71, 0.1);
  color: #fde047;
  font-weight: 600;
}

/* Labor */
.labor-card {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 16px 32px;
  padding: 16px 20px;
}

.labor-card__head {
  flex: 1 1 100%;
  display: flex;
  flex-direction: column;
}

.labor-facts {
  flex: 1 1 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 16px 32px;
  margin: 0;
}

.labor-facts dt {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.labor-facts dd {
  margin: 2px 0 0;
  font: var(--bi-data-mono);
  color: var(--bi-on-surface);
}

.labor-facts__total {
  margin-left: auto;
  text-align: right;
}

.labor-facts__total dd {
  font: 600 20px/28px var(--bi-font-mono);
}

.notes-card {
  padding: 16px 20px;
}

.notes-card p {
  margin: 8px 0 0;
  color: var(--bi-on-surface-variant);
  white-space: pre-line;
}

/* Summary */
.summary-card__title {
  padding: 16px 20px;
  border-bottom: var(--bi-border-thin);
}

.summary-list {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px 12px;
  margin: 0;
  padding: 16px 20px;
}

.summary-list dt {
  color: var(--bi-on-surface-variant);
}

.summary-list dd {
  margin: 0;
  text-align: right;
  font: var(--bi-data-mono);
  font-variant-numeric: tabular-nums;
}

.summary-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0 20px;
  padding: 16px 0;
  border-top: var(--bi-border-strong);
  font-weight: 600;
}

.summary-total__value {
  font: 600 26px/32px var(--bi-font-mono);
  color: var(--bi-primary-container);
  font-variant-numeric: tabular-nums;
}

.summary-internal {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px 12px;
  padding: 14px 20px;
  background-color: var(--bi-surface-raised);
  border-top: var(--bi-border-thin);
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.summary-internal .mono {
  text-align: right;
  color: var(--bi-on-surface-variant);
}

.summary-internal .positive {
  color: var(--bi-success);
  font-weight: 600;
}

.summary-internal .negative {
  color: var(--bi-error);
  font-weight: 600;
}

/* Message */
.message-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
}

.message-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.lang-badge {
  padding: 2px 8px;
  border: var(--bi-border-strong);
  border-radius: 4px;
  font: 500 11px/16px var(--bi-font-mono);
  color: var(--bi-on-surface-variant);
}

.message-preview {
  margin: 0;
  padding: 14px;
  max-height: 320px;
  overflow-y: auto;
  background-color: var(--bi-surface);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-md);
  font: var(--bi-body-sm);
  color: var(--bi-on-surface-variant);
  white-space: pre-line;
}
</style>
