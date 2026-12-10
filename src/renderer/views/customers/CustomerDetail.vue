<template>
  <div class="customer-detail">
    <n-spin :show="loading">
      <template v-if="customer">
        <header class="bi-page-header">
          <div class="bi-page-header__titles">
            <button type="button" class="bi-back-link" @click="goTo('CustomerList')">
              <ChevronLeft :size="14" aria-hidden="true" />
              {{ $t('customer.title') }}
            </button>
            <div class="bi-page-header__title-row">
              <span class="bi-avatar bi-avatar--lg" aria-hidden="true">{{ initials }}</span>
              <h1>{{ fullName }}</h1>
              <span class="bi-badge">{{ customer.preferred_language.toUpperCase() }}</span>
            </div>
          </div>
          <div class="bi-page-header__actions">
            <HazardButton size="medium" @click="handleDelete">{{ $t('app.delete') }}</HazardButton>
            <n-button data-testid="customer-edit" @click="handleEdit">
              <template #icon><Pencil :size="16" /></template>
              {{ $t('app.edit') }}
            </n-button>
            <n-button type="primary" data-testid="customer-new-quote" @click="handleNewQuote()">
              <template #icon><Plus :size="16" /></template>
              {{ $t('customer.view.newQuote') }}
            </n-button>
          </div>
        </header>

        <section class="bi-stat-grid stats">
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('customer.view.vehicles') }}</span>
            <span class="bi-stat__value">{{ vehicles.length }}</span>
          </div>
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('customer.view.orders') }}</span>
            <span class="bi-stat__value">{{ workOrders.length }}</span>
          </div>
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('customer.view.billed') }}</span>
            <span class="bi-stat__value">{{ formatCurrency(billedTotal) }}</span>
          </div>
          <div class="bi-stat">
            <span class="bi-stat__label">{{ $t('customer.view.unpaid') }}</span>
            <span class="bi-stat__value" :class="{ 'stat-warning': unpaidTotal > 0 }">
              {{ formatCurrency(unpaidTotal) }}
            </span>
          </div>
        </section>

        <div class="bi-detail-layout">
          <div class="bi-detail-main">
            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('customer.view.vehicles') }}</h2>
                <button type="button" class="bi-link-button" @click="handleAddVehicle">
                  <Plus :size="14" aria-hidden="true" />
                  {{ $t('customer.view.addVehicle') }}
                </button>
              </div>
              <p v-if="vehicles.length === 0" class="bi-panel__empty">{{ $t('customer.view.noVehicles') }}</p>
              <div v-else class="bi-table-scroll">
                <table class="bi-table bi-table--clickable">
                  <thead>
                    <tr>
                      <th scope="col">{{ $t('vehicle.list.vehicle') }}</th>
                      <th scope="col">{{ $t('vehicle.licensePlate') }}</th>
                      <th scope="col">{{ $t('vehicle.year') }}</th>
                      <th scope="col" class="actions-col"><span class="bi-sr-only">{{ $t('app.actions') }}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="vehicle in vehicles" :key="vehicle.id" @click="openVehicle(vehicle.id)">
                      <th scope="row">{{ vehicleModel(vehicle.id) }}</th>
                      <td><span class="bi-plate">{{ vehicle.license_plate }}</span></td>
                      <td class="bi-muted">{{ vehicle.year ?? '—' }}</td>
                      <td class="actions-col" @click.stop>
                        <div class="row-actions">
                          <n-button size="small" quaternary @click="handleNewQuote(vehicle.id)">
                            {{ $t('customer.view.newQuote') }}
                          </n-button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('customer.view.workOrders') }}</h2>
              </div>
              <p v-if="workOrders.length === 0" class="bi-panel__empty">{{ $t('customer.view.noWorkOrders') }}</p>
              <div v-else class="bi-table-scroll">
                <table class="bi-table bi-table--clickable">
                  <thead>
                    <tr>
                      <th scope="col">{{ $t('workOrder.orderNumber') }}</th>
                      <th scope="col">{{ $t('workOrder.dateIn') }}</th>
                      <th scope="col">{{ $t('workOrder.vehicle') }}</th>
                      <th scope="col">{{ $t('workOrder.paymentStatus') }}</th>
                      <th scope="col" class="num">{{ $t('workOrder.list.total') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="order in workOrders" :key="order.id" @click="openWorkOrder(order.id)">
                      <th scope="row"><span class="bi-number-link">{{ order.order_number }}</span></th>
                      <td class="bi-muted">{{ formatDate(order.date_in) }}</td>
                      <td><span class="bi-plate">{{ vehiclePlate(order.vehicle_id) }}</span></td>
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

            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('customer.view.quotes') }}</h2>
              </div>
              <p v-if="quotes.length === 0" class="bi-panel__empty">{{ $t('customer.view.noQuotes') }}</p>
              <div v-else class="bi-table-scroll">
                <table class="bi-table bi-table--clickable">
                  <thead>
                    <tr>
                      <th scope="col">{{ $t('quote.quoteNumber') }}</th>
                      <th scope="col">{{ $t('quote.date') }}</th>
                      <th scope="col">{{ $t('quote.vehicle') }}</th>
                      <th scope="col">{{ $t('quote.status') }}</th>
                      <th scope="col" class="num">{{ $t('quote.list.total') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="quote in quotes" :key="quote.id" @click="openQuote(quote.id)">
                      <th scope="row"><span class="bi-number-link">{{ quote.quote_number }}</span></th>
                      <td class="bi-muted">{{ formatDate(quote.date) }}</td>
                      <td><span class="bi-plate">{{ vehiclePlate(quote.vehicle_id) }}</span></td>
                      <td>
                        <StatusLamp
                          :color="quoteStatusColor(quote.status)"
                          size="sm"
                          :label="$t(`quote.status${capitalize(quote.status)}`)"
                        />
                      </td>
                      <td class="num">{{ formatCurrency(quote.customer_total) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <aside class="bi-detail-side">
            <section class="bi-panel">
              <div class="bi-panel__header">
                <h2 class="bi-panel__title">{{ $t('customer.view.contact') }}</h2>
              </div>
              <div class="bi-panel__body">
                <ul class="contact-list">
                  <li>
                    <Phone :size="16" aria-hidden="true" />
                    <span class="bi-sr-only">{{ $t('customer.phone') }}</span>
                    <span>{{ customer.phone || '—' }}</span>
                  </li>
                  <li>
                    <Mail :size="16" aria-hidden="true" />
                    <span class="bi-sr-only">{{ $t('customer.email') }}</span>
                    <span>{{ customer.email || '—' }}</span>
                  </li>
                  <li>
                    <MapPin :size="16" aria-hidden="true" />
                    <span class="bi-sr-only">{{ $t('customer.address') }}</span>
                    <span>{{ customer.address || '—' }}</span>
                  </li>
                </ul>
                <dl class="bi-facts side-facts">
                  <div>
                    <dt>{{ $t('customer.fiscalCode') }}</dt>
                    <dd class="bi-mono">{{ customer.fiscal_code || '—' }}</dd>
                  </div>
                  <div>
                    <dt>{{ $t('customer.preferredLanguage') }}</dt>
                    <dd>{{ languageLabel }}</dd>
                  </div>
                  <div v-if="customer.notes" class="notes">
                    <dt>{{ $t('customer.notes') }}</dt>
                    <dd>{{ customer.notes }}</dd>
                  </div>
                </dl>
              </div>
            </section>
          </aside>
        </div>
      </template>

      <NotFoundState v-else-if="!loading" back-route="CustomerList" :back-label="$t('customer.title')" />
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import NotFoundState from '../../components/NotFoundState.vue'
import { useConfirm } from '../../composables/useConfirm'
import { useNotify } from '../../composables/useNotify'
import { NButton, NSpin } from 'naive-ui'
import { ChevronLeft, Mail, MapPin, Pencil, Phone, Plus } from 'lucide-vue-next'
import HazardButton from '../../components/industrial/HazardButton.vue'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useCustomerStore } from '../../stores/customers'
import { useVehicleStore } from '../../stores/vehicles'
import { useQuoteStore } from '../../stores/quotes'
import { useWorkOrderStore } from '../../stores/workOrders'
import { useSettingsStore } from '../../stores/settings'
import type { Customer, QuoteStatus, WorkOrderPaymentStatus } from '../../../shared/types'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const notify = useNotify()
const confirm = useConfirm()
const customerStore = useCustomerStore()
const vehicleStore = useVehicleStore()
const quoteStore = useQuoteStore()
const workOrderStore = useWorkOrderStore()
const settingsStore = useSettingsStore()

const loading = ref(false)
const customer = ref<Customer | undefined>(undefined)
const customerId = computed(() => Number(route.params.id))

const vehicles = computed(() => vehicleStore.vehicles.filter((v) => v.customer_id === customerId.value))
const quotes = computed(() =>
  quoteStore.quotes
    .filter((q) => q.customer_id === customerId.value)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
)
const workOrders = computed(() =>
  workOrderStore.workOrders
    .filter((o) => o.customer_id === customerId.value)
    .sort((a, b) => b.date_in.localeCompare(a.date_in) || b.id - a.id)
)

const billedTotal = computed(() => workOrders.value.reduce((sum, o) => sum + o.customer_total, 0))
const unpaidTotal = computed(() =>
  workOrders.value.filter((o) => o.payment_status !== 'paid').reduce((sum, o) => sum + o.customer_total, 0)
)

const fullName = computed(() =>
  customer.value ? `${customer.value.first_name ?? ''} ${customer.value.last_name}`.trim() : ''
)

const initials = computed(() =>
  fullName.value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
)

const languageLabel = computed(() =>
  customer.value?.preferred_language === 'es' ? t('settings.languageEs') : t('settings.languageIt')
)

onMounted(async () => {
  loading.value = true
  try {
    const [found] = await Promise.all([
      customerStore.getById(customerId.value),
      vehicleStore.load({ customer_id: customerId.value }),
      quoteStore.load({ customer_id: customerId.value }),
      workOrderStore.load({ customer_id: customerId.value }),
      settingsStore.load()
    ])
    customer.value = found
  } finally {
    loading.value = false
  }
})

function vehicleModel(id: number): string {
  const vehicle = vehicleStore.vehicles.find((v) => v.id === id)
  return vehicle ? `${vehicle.make ?? ''} ${vehicle.model}`.trim() : ''
}

function vehiclePlate(id: number): string {
  return vehicleStore.vehicles.find((v) => v.id === id)?.license_plate ?? ''
}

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

function goTo(name: string): void {
  void router.push({ name })
}

function handleEdit(): void {
  void router.push({ name: 'CustomerEdit', params: { id: String(customerId.value) } })
}

function handleAddVehicle(): void {
  void router.push({ name: 'VehicleCreate', query: { customerId: String(customerId.value) } })
}

function handleNewQuote(vehicleId?: number): void {
  const query: Record<string, string> = { customerId: String(customerId.value) }
  const target = vehicleId ?? (vehicles.value.length === 1 ? vehicles.value[0].id : undefined)
  if (target !== undefined) query.vehicleId = String(target)
  void router.push({ name: 'QuoteCreate', query })
}

function openVehicle(id: number): void {
  void router.push({ name: 'VehicleDetail', params: { id: String(id) } })
}

function openQuote(id: number): void {
  void router.push({ name: 'QuoteDetail', params: { id: String(id) } })
}

function openWorkOrder(id: number): void {
  void router.push({ name: 'WorkOrderDetail', params: { id: String(id) } })
}

async function handleDelete(): Promise<void> {
  if (quotes.value.length > 0 || workOrders.value.length > 0) {
    notify.errorText(t('customer.messages.deleteBlocked'))
    return
  }
  if (!(await confirm(t('customer.messages.deleteConfirm', { count: vehicles.value.length }, vehicles.value.length)))) return
  try {
    await customerStore.remove(customerId.value)
    void router.push({ name: 'CustomerList' })
  } catch (error) {
    notify.error(error)
  }
}
</script>

<style scoped>
.stats {
  margin-bottom: 20px;
}

.stat-warning {
  color: var(--bi-warning);
}

.contact-list {
  list-style: none;
  margin: 0 0 20px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.contact-list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: var(--bi-on-surface);
  overflow-wrap: anywhere;
}

.contact-list svg {
  flex: none;
  margin-top: 2px;
  color: var(--bi-text-muted);
}

.side-facts {
  grid-template-columns: 1fr;
  padding-top: 16px;
  border-top: var(--bi-border-thin);
}

.notes dd {
  white-space: pre-line;
  color: var(--bi-on-surface-variant);
}
</style>
