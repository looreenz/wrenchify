<template>
  <div class="work-order-form">
    <header class="page-header">
      <div class="page-header__titles">
        <button type="button" class="back-link" @click="handleCancel">
          <ChevronLeft :size="14" aria-hidden="true" />
          {{ $t('workOrder.title') }}
        </button>
        <div class="title-row">
          <h1>
            <template v-if="isEdit && orderNumber">
              {{ $t('workOrder.view.title') }} <span class="title-number">{{ orderNumber }}</span>
            </template>
            <template v-else>{{ pageTitle }}</template>
          </h1>
          <StatusLamp
            v-if="isEdit"
            :color="paymentStatusColor"
            size="sm"
            :label="$t(`workOrder.payment${capitalize(paymentStatus)}`)"
          />
          <button v-if="formValue.quote_id" type="button" class="quote-link" @click="openQuote">
            <FileText :size="14" aria-hidden="true" />
            {{ $t('workOrder.view.fromQuote') }}
          </button>
        </div>
      </div>
      <div class="page-header__actions">
        <n-button @click="handleCancel">{{ $t('app.cancel') }}</n-button>
        <n-button v-if="!isReadOnly" type="primary" data-testid="work-order-save" @click="handleSave">
          <template #icon><Save :size="16" /></template>
          {{ $t('app.save') }}
        </n-button>
      </div>
    </header>

    <n-spin :show="loading">
      <div class="detail-layout">
        <div class="detail-main">
          <n-form
            ref="formRef"
            :model="formValue"
            :rules="rules"
            label-placement="top"
            class="form"
          >
            <n-alert v-if="isBillingLocked" type="info" class="paid-lock-alert" data-testid="work-order-paid-lock">
              {{ $t('workOrder.view.paidLocked') }}
            </n-alert>
            <IndustrialCard :title="$t('workOrder.view.customerVehicle')">
              <div class="field-grid field-grid--two">
                <n-form-item :label="$t('workOrder.customer')" path="customer_id">
                  <n-select
                    v-model:value="formValue.customer_id"
                    :disabled="isBillingLocked"
                    :options="customerOptions"
                    :placeholder="$t('workOrder.customer')"
                    filterable
                    @update:value="handleCustomerChange"
                  />
                </n-form-item>
                <n-form-item :label="$t('workOrder.vehicle')" path="vehicle_id">
                  <n-select
                    v-model:value="formValue.vehicle_id"
                    :disabled="isBillingLocked || !formValue.customer_id"
                    :options="vehicleOptions"
                    :placeholder="$t('workOrder.vehicle')"
                  />
                </n-form-item>
              </div>
            </IndustrialCard>

            <IndustrialCard :title="$t('workOrder.view.visit')">
              <div class="field-grid field-grid--four">
                <n-form-item :label="$t('workOrder.dateIn')" path="date_in">
                  <n-date-picker
                    v-model:formatted-value="formValue.date_in"
                    type="date"
                    :disabled="isBillingLocked"
                    :placeholder="$t('workOrder.dateIn')"
                    value-format="yyyy-MM-dd"
                    class="full-width"
                  />
                </n-form-item>
                <n-form-item :label="$t('workOrder.dateOut')" path="date_out">
                  <n-date-picker
                    v-model:formatted-value="formValue.date_out"
                    type="date"
                    :disabled="isReadOnly"
                    :placeholder="$t('workOrder.dateOut')"
                    value-format="yyyy-MM-dd"
                    class="full-width"
                  />
                </n-form-item>
                <n-form-item :label="$t('workOrder.mileageIn')" path="mileage_in">
                  <n-input-number
                    v-model:value="formValue.mileage_in"
                    :disabled="isReadOnly"
                    :min="0"
                    :placeholder="$t('workOrder.mileageIn')"
                    :show-button="false"
                    class="full-width"
                  />
                </n-form-item>
                <n-form-item :label="$t('workOrder.mileageOut')" path="mileage_out">
                  <n-input-number
                    v-model:value="formValue.mileage_out"
                    :disabled="isReadOnly"
                    :min="0"
                    :placeholder="$t('workOrder.mileageOut')"
                    :show-button="false"
                    class="full-width"
                  />
                </n-form-item>
              </div>
            </IndustrialCard>

            <IndustrialCard :title="$t('workOrder.view.work')">
              <n-form-item :label="$t('workOrder.description')" path="description">
                <n-input
                  v-model:value="formValue.description"
                  type="textarea"
                  :disabled="isReadOnly"
                  :placeholder="$t('workOrder.description')"
                  :rows="3"
                />
              </n-form-item>
              <div class="field-grid labor-grid">
                <n-form-item :label="$t('workOrder.laborHours')" path="labor_hours">
                  <n-input-number
                    v-model:value="formValue.labor_hours"
                    :disabled="isBillingLocked"
                    :min="0"
                    :precision="2"
                    class="full-width"
                  />
                </n-form-item>
                <n-form-item :label="$t('workOrder.hourlyRate')" path="hourly_rate">
                  <n-input-number
                    v-model:value="formValue.hourly_rate"
                    :disabled="isBillingLocked"
                    :min="0"
                    :precision="2"
                    class="full-width"
                  />
                </n-form-item>
                <div class="labor-cost">
                  <span class="labor-cost__label">{{ $t('workOrder.laborCost') }} · {{ $t('workOrder.view.laborHint') }}</span>
                  <span class="labor-cost__value">{{ formatCurrency(laborCost) }}</span>
                </div>
              </div>
            </IndustrialCard>
          </n-form>

          <LineItemsEditor
            ref="lineItemsEditorRef"
            :variant="'workOrder'"
            :document-id="workOrderId"
            :vat-rate="vatRate"
            :show-workshop-price="true"
            :read-only="isBillingLocked"
            :labor-hours="formValue.labor_hours"
            :hourly-rate="formValue.hourly_rate"
            @updated="handleLineItemsUpdated"
            @items-changed="handleDraftItemsChanged"
          />

          <IndustrialCard :title="$t('workOrder.notes')">
            <n-input
              v-model:value="formValue.notes"
              type="textarea"
              :disabled="isReadOnly"
              :placeholder="$t('workOrder.notes')"
              :rows="3"
            />
          </IndustrialCard>

          <PaymentSection
            v-if="workOrderId !== null"
            :work-order-id="workOrderId"
            :total-cost="workOrderTotalCost"
            :payment-status="paymentStatus"
            @updated="handlePaymentUpdated"
          />
        </div>

        <aside class="detail-side">
          <section class="summary-card">
            <h2 class="summary-card__title">{{ $t('workOrder.view.summary') }}</h2>
            <dl class="summary-list">
              <dt>{{ $t('workOrder.partsTotal') }}</dt>
              <dd>{{ formatCurrency(displayTotals.parts_total) }}</dd>
              <dt>{{ $t('workOrder.vatAmount') }}</dt>
              <dd>{{ formatCurrency(displayTotals.vat_amount) }}</dd>
              <dt>{{ $t('workOrder.laborCost') }}</dt>
              <dd>{{ formatCurrency(laborCost) }}</dd>
            </dl>
            <div class="summary-total">
              <span>{{ $t('workOrder.list.total') }}</span>
              <span class="summary-total__value" data-testid="work-order-customer-total">
                {{ formatCurrency(displayTotals.customer_total) }}
              </span>
            </div>
            <div class="summary-internal">
              <span>{{ $t('workOrder.workshopTotal') }}</span>
              <span class="mono">{{ formatCurrency(displayTotals.workshop_total) }}</span>
              <span>{{ $t('workOrder.netProfit') }}</span>
              <span class="mono" :class="netProfit >= 0 ? 'positive' : 'negative'">{{ formatCurrency(netProfit) }}</span>
            </div>
          </section>
        </aside>
      </div>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { FormInst, FormRules } from 'naive-ui'
import {
  NAlert,
  NButton,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpin
} from 'naive-ui'
import { ChevronLeft, FileText, Save } from 'lucide-vue-next'
import IndustrialCard from '../../components/industrial/IndustrialCard.vue'
import StatusLamp from '../../components/industrial/StatusLamp.vue'
import { useWorkOrderStore } from '../../stores/workOrders'
import { useCustomerStore } from '../../stores/customers'
import { useVehicleStore } from '../../stores/vehicles'
import { useSettingsStore } from '../../stores/settings'
import LineItemsEditor from '../../components/LineItemsEditor.vue'
import PaymentSection from './PaymentSection.vue'
import { calcTotals } from '../../../shared/calcTotals'
import type { DocumentTotals, WorkOrder, WorkOrderCreate, WorkOrderUpdate } from '../../../shared/types'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const workOrderStore = useWorkOrderStore()
const customerStore = useCustomerStore()
const vehicleStore = useVehicleStore()
const settingsStore = useSettingsStore()

const formRef = ref<FormInst | null>(null)
const lineItemsEditorRef = ref<InstanceType<typeof LineItemsEditor> | null>(null)
const loading = ref(false)
const workOrderId = ref<number | null>(null)
const workOrderTotalCost = ref(0)
const paymentStatus = ref<'pending' | 'partial' | 'paid'>('pending')
const lineItemsTotals = ref<DocumentTotals | null>(null)
const draftItems = ref<Array<{ description: string; quantity: number; customer_price: number; workshop_price: number; item_type: string; vat_exempt?: boolean }>>([])

// The detail route opens the same form for an existing order
const isEdit = computed(() => route.name === 'WorkOrderEdit' || route.name === 'WorkOrderDetail')
const orderNumber = ref<string | null>(null)

const paymentStatusColor = computed(() => {
  switch (paymentStatus.value) {
    case 'paid':
      return 'var(--bi-success)'
    case 'partial':
      return 'var(--bi-primary-container)'
    default:
      return 'var(--bi-warning)'
  }
})
const isReadOnly = computed(() => false)
// A paid order keeps its amount: only exit data, description and notes change
const isBillingLocked = computed(() => isEdit.value && paymentStatus.value === 'paid')

const pageTitle = computed(() => {
  if (isEdit.value) return t('workOrder.edit')
  return t('workOrder.new')
})

const formValue = reactive<WorkOrderCreate & { date_in: string }>({
  customer_id: null as unknown as number,
  vehicle_id: null as unknown as number,
  quote_id: null,
  date_in: new Date().toISOString().slice(0, 10),
  date_out: null,
  mileage_in: null,
  mileage_out: null,
  description: '',
  labor_hours: 0,
  hourly_rate: settingsStore.hourlyRate,
  notes: ''
})

const customerOptions = computed(() =>
  customerStore.customers.map((c) => ({
    label: `${c.first_name ?? ''} ${c.last_name}`.trim(),
    value: c.id
  }))
)

const vehicleOptions = computed(() =>
  vehicleStore.vehicles
    .filter((v) => v.customer_id === formValue.customer_id)
    .map((v) => ({
      label: `${v.make ?? ''} ${v.model} · ${v.license_plate}`,
      value: v.id
    }))
)

const vatRate = computed(() => settingsStore.vatRate)

const laborCost = computed(() => {
  const hours = formValue.labor_hours ?? 0
  const rate = formValue.hourly_rate ?? 0
  return hours * rate
})

const netProfit = computed(() => {
  return laborCost.value + displayTotals.value.parts_total - displayTotals.value.workshop_total
})

const displayTotals = computed<DocumentTotals>(() => {
  if (lineItemsTotals.value) {
    return lineItemsTotals.value
  }
  return calcTotals(
    [],
    formValue.labor_hours ?? 0,
    formValue.hourly_rate ?? 0,
    vatRate.value
  )
})

const rules: FormRules = {
  customer_id: [
    {
      required: true,
      type: 'number',
      message: t('workOrder.validation.vehicleRequired'),
      trigger: ['blur', 'change']
    }
  ],
  vehicle_id: [
    {
      required: true,
      type: 'number',
      message: t('workOrder.validation.vehicleRequired'),
      trigger: ['blur', 'change']
    }
  ],
  mileage_out: [
    {
      validator: (_rule, value: number | null) => {
        if (value === null || formValue.mileage_in === null) return true
        return value >= formValue.mileage_in
      },
      message: t('workOrder.validation.mileageOutGreater'),
      trigger: ['blur', 'change']
    }
  ]
}

onMounted(async () => {
  await customerStore.load()
  await vehicleStore.load()
  void settingsStore.load()

  const quoteIdParam = route.query.quoteId
  const customerIdParam = route.query.customerId
  const vehicleIdParam = route.query.vehicleId

  if (quoteIdParam && !isEdit.value) {
    formValue.quote_id = Number(quoteIdParam)
  } else if (!isEdit.value && customerIdParam) {
    formValue.customer_id = Number(customerIdParam)
    handleCustomerChange()
    if (vehicleIdParam) {
      formValue.vehicle_id = Number(vehicleIdParam)
    }
  }

  if (isEdit.value) {
    workOrderId.value = Number(route.params.id)
    loading.value = true
    try {
      const workOrder = await workOrderStore.getById(workOrderId.value)
      if (workOrder) {
        populateForm(workOrder)
        orderNumber.value = workOrder.order_number
        workOrderTotalCost.value = workOrder.customer_total
        paymentStatus.value = workOrder.payment_status
      }
    } finally {
      loading.value = false
    }
  }
})

watch(() => settingsStore.hourlyRate, (rate) => {
  if (!isEdit.value && rate !== undefined) {
    formValue.hourly_rate = rate
  }
})

function populateForm(workOrder: WorkOrder): void {
  formValue.customer_id = workOrder.customer_id
  formValue.vehicle_id = workOrder.vehicle_id
  formValue.quote_id = workOrder.quote_id
  formValue.date_in = workOrder.date_in
  formValue.date_out = workOrder.date_out
  formValue.mileage_in = workOrder.mileage_in
  formValue.mileage_out = workOrder.mileage_out
  formValue.description = workOrder.description ?? ''
  formValue.labor_hours = workOrder.labor_hours
  formValue.hourly_rate = workOrder.hourly_rate
  formValue.notes = workOrder.notes ?? ''
}

function handleCustomerChange(): void {
  formValue.vehicle_id = null as unknown as number
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function openQuote(): void {
  if (!formValue.quote_id) return
  void router.push({ name: 'QuoteDetail', params: { id: String(formValue.quote_id) } })
}

function handleCancel(): void {
  void router.push({ name: 'WorkOrderList' })
}

async function handleSave(): Promise<void> {
  await formRef.value?.validate()
  const payload = makePayload()
  try {
    if (isEdit.value && workOrderId.value !== null) {
      try {
        await workOrderStore.update(workOrderId.value, payload as WorkOrderUpdate)
      } catch (error) {
        if (String(error).includes('WORK_ORDER_PAID_LOCKED')) {
          window.alert(t('workOrder.view.paidLocked'))
          return
        }
        if (String(error).includes('TOTAL_BELOW_PAID')) {
          window.alert(t('workOrder.view.totalBelowPaid'))
          return
        }
        throw error
      }
      void router.push({ name: 'WorkOrderList' })
    } else {
      const created = await workOrderStore.create(payload as WorkOrderCreate)
      for (const item of draftItems.value) {
        await workOrderStore.addLineItem(created.id, {
          description: item.description,
          quantity: item.quantity,
          customer_price: item.customer_price,
          workshop_price: item.workshop_price,
          item_type: item.item_type as 'parts' | 'labor',
          vat_exempt: item.vat_exempt === true
        })
      }
      void router.push({ name: 'WorkOrderList' })
    }
  } catch {
    window.alert(t('app.error'))
  }
}

function makePayload(): WorkOrderCreate {
  return {
    customer_id: formValue.customer_id,
    vehicle_id: formValue.vehicle_id,
    quote_id: formValue.quote_id,
    date_in: formValue.date_in,
    date_out: formValue.date_out || null,
    mileage_in: formValue.mileage_in ?? null,
    mileage_out: formValue.mileage_out ?? null,
    description: formValue.description || null,
    labor_hours: formValue.labor_hours ?? 0,
    hourly_rate: formValue.hourly_rate ?? 0,
    notes: formValue.notes || null
  }
}

function handleLineItemsUpdated(totals: DocumentTotals): void {
  lineItemsTotals.value = totals
  if (workOrderId.value !== null) {
    void refreshWorkOrder()
  }
}

function handleDraftItemsChanged(items: Array<{ description: string; quantity: number; customer_price: number; workshop_price: number; item_type: string; vat_exempt?: boolean }>): void {
  draftItems.value = items
}

function handlePaymentUpdated(): void {
  if (workOrderId.value !== null) {
    void refreshWorkOrder()
  }
}

async function refreshWorkOrder(): Promise<void> {
  if (workOrderId.value === null) return
  const workOrder = await workOrderStore.getById(workOrderId.value)
  if (workOrder) {
    workOrderTotalCost.value = workOrder.customer_total
    paymentStatus.value = workOrder.payment_status
  }
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: settingsStore.settings.currency || 'EUR'
  }).format(value)
}
</script>

<style scoped>
.paid-lock-alert {
  margin-bottom: var(--bi-space-2);
}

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

.back-link,
.quote-link {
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

.back-link {
  align-self: flex-start;
}

.back-link:hover {
  color: var(--bi-on-surface);
}

.quote-link {
  font-size: 13px;
  color: var(--bi-primary);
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

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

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

.form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-side {
  flex: 1 1 300px;
  min-width: 0;
  position: sticky;
  top: 0;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  column-gap: var(--bi-space-2);
}

.field-grid--four {
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
}

.field-grid--two {
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.labor-grid {
  align-items: end;
}

.full-width {
  width: 100%;
}

.labor-cost {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  padding-bottom: 24px;
}

.labor-cost__label {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
}

.labor-cost__value {
  font: 600 20px/28px var(--bi-font-mono);
  color: var(--bi-on-surface);
}

/* Summary */
.summary-card {
  background-color: var(--bi-surface-container);
  border: var(--bi-border-thin);
  border-radius: var(--bi-radius-lg);
  overflow: hidden;
}

.summary-card__title {
  margin: 0;
  padding: 16px 20px;
  font: var(--bi-headline-md);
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
  font-family: var(--bi-font-mono);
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
</style>
