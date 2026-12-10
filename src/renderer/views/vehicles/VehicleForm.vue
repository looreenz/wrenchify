<template>
  <div class="vehicle-form">
    <header class="bi-page-header">
      <div class="bi-page-header__titles">
        <button type="button" class="bi-back-link" @click="handleCancel">
          <ChevronLeft :size="14" aria-hidden="true" />
          {{ $t('vehicle.title') }}
        </button>
        <h1>{{ pageTitle }}</h1>
      </div>
      <div class="bi-page-header__actions">
        <n-button @click="handleCancel">{{ $t('app.cancel') }}</n-button>
        <n-button type="primary" data-testid="vehicle-save" @click="handleSave">
          <template #icon><Save :size="16" /></template>
          {{ $t('app.save') }}
        </n-button>
      </div>
    </header>

    <n-spin :show="loading">
      <n-form
        ref="formRef"
        :model="formValue"
        :rules="rules"
        label-placement="top"
        class="bi-form-stack"
      >
        <IndustrialCard :title="$t('vehicle.view.owner')">
          <n-form-item :label="$t('vehicle.customer')" path="customer_id">
            <n-select
              v-model:value="formValue.customer_id"
              :disabled="isReadOnly || customerLocked"
              :options="customerOptions"
              :placeholder="$t('vehicle.customer')"
              filterable
            />
          </n-form-item>
        </IndustrialCard>

        <IndustrialCard :title="$t('vehicle.view.identity')">
          <div class="bi-field-grid">
            <n-form-item :label="$t('vehicle.licensePlate')" path="license_plate">
              <n-input
                v-model:value="formValue.license_plate"
                :disabled="isReadOnly"
                :placeholder="$t('vehicle.licensePlate')"
                :input-props="{ 'data-testid': 'vehicle-license-plate', class: 'mono-input' }"
              />
            </n-form-item>
            <n-form-item :label="$t('vehicle.vin')" path="vin">
              <n-input
                v-model:value="formValue.vin"
                :disabled="isReadOnly"
                :placeholder="$t('vehicle.vin')"
                :maxlength="17"
                :input-props="{ class: 'mono-input' }"
              />
            </n-form-item>
          </div>
          <div class="bi-field-grid">
            <n-form-item :label="$t('vehicle.make')" path="make">
              <n-input
                v-model:value="formValue.make"
                :disabled="isReadOnly"
                :placeholder="$t('vehicle.make')"
                :input-props="{ 'data-testid': 'vehicle-make' }"
              />
            </n-form-item>
            <n-form-item :label="$t('vehicle.model')" path="model">
              <n-input
                v-model:value="formValue.model"
                :disabled="isReadOnly"
                :placeholder="$t('vehicle.model')"
                :input-props="{ 'data-testid': 'vehicle-model' }"
              />
            </n-form-item>
            <n-form-item :label="$t('vehicle.year')" path="year">
              <n-input-number
                v-model:value="formValue.year"
                :disabled="isReadOnly"
                :placeholder="$t('vehicle.year')"
                :min="1900"
                :max="currentYear"
                :show-button="false"
                clearable
                class="full-width"
              />
            </n-form-item>
          </div>
        </IndustrialCard>

        <IndustrialCard :title="$t('vehicle.notes')">
          <n-input
            v-model:value="formValue.notes"
            type="textarea"
            :disabled="isReadOnly"
            :placeholder="$t('vehicle.notes')"
            :rows="4"
          />
        </IndustrialCard>
      </n-form>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useNotFound } from '../../composables/useNotFound'
import { useNotify } from '../../composables/useNotify'
import type { FormInst, FormRules } from 'naive-ui'
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpin
} from 'naive-ui'
import { useVehicleStore } from '../../stores/vehicles'
import { useCustomerStore } from '../../stores/customers'
import { ChevronLeft, Save } from 'lucide-vue-next'
import IndustrialCard from '../../components/industrial/IndustrialCard.vue'
import type { VehicleCreate, VehicleUpdate } from '../../../shared/types'

const route = useRoute()
const router = useRouter()
const showNotFound = useNotFound()
const { t } = useI18n()
const notify = useNotify()
const vehicleStore = useVehicleStore()
const customerStore = useCustomerStore()

const formRef = ref<FormInst | null>(null)
const loading = ref(false)
const customerLocked = ref(false)
const currentYear = new Date().getFullYear()

const vehicleId = computed(() => {
  const id = route.params.id
  return id ? Number(id) : null
})
// The detail route has its own view; this form only creates and edits
const isReadOnly = computed(() => false)
const isEdit = computed(() => route.name === 'VehicleEdit')

const pageTitle = computed(() => (isEdit.value ? t('vehicle.edit') : t('vehicle.new')))

const formValue = reactive<VehicleCreate>({
  customer_id: null as unknown as number,
  license_plate: '',
  make: '',
  model: '',
  year: null,
  vin: '',
  notes: ''
})

const customerOptions = computed(() =>
  customerStore.customers.map((c) => ({
    label: `${c.first_name ?? ''} ${c.last_name}`.trim(),
    value: c.id
  }))
)

const rules: FormRules = {
  customer_id: [
    {
      required: true,
      type: 'number',
      message: t('vehicle.validation.customerRequired'),
      trigger: ['blur', 'change']
    }
  ],
  license_plate: [
    {
      required: true,
      message: t('vehicle.validation.licensePlateRequired'),
      trigger: ['blur', 'input']
    }
  ],
  model: [
    {
      required: true,
      message: t('vehicle.validation.modelRequired'),
      trigger: ['blur', 'input']
    }
  ],
  year: [
    {
      validator: (_rule, value: number | null) => {
        if (value === null || value === undefined) return true
        return value >= 1900 && value <= currentYear
      },
      message: t('vehicle.validation.yearRange'),
      trigger: ['blur', 'change']
    }
  ],
  vin: [
    {
      validator: (_rule, value: string | null) => {
        if (!value) return true
        return value.length <= 17
      },
      message: t('vehicle.validation.vinLength'),
      trigger: ['blur', 'input']
    }
  ]
}

onMounted(async () => {
  void customerStore.load()

  const customerIdParam = route.query.customerId
  if (customerIdParam && !isEdit.value && !isReadOnly.value) {
    formValue.customer_id = Number(customerIdParam)
    customerLocked.value = true
  }

  if (vehicleId.value !== null) {
    loading.value = true
    try {
      const vehicle = await vehicleStore.getById(vehicleId.value)
      if (vehicle) {
        formValue.customer_id = vehicle.customer_id
        formValue.license_plate = vehicle.license_plate
        formValue.make = vehicle.make ?? ''
        formValue.model = vehicle.model
        formValue.year = vehicle.year
        formValue.vin = vehicle.vin ?? ''
        formValue.notes = vehicle.notes ?? ''
      } else {
        showNotFound()
      }
    } finally {
      loading.value = false
    }
  }
})

function handleCancel(): void {
  if (isEdit.value && vehicleId.value !== null) {
    void router.push({ name: 'VehicleDetail', params: { id: String(vehicleId.value) } })
  } else if (customerLocked.value) {
    void router.push({ name: 'CustomerDetail', params: { id: String(formValue.customer_id) } })
  } else {
    void router.push({ name: 'VehicleList' })
  }
}

async function handleSave(): Promise<void> {
  try {
    await formRef.value?.validate()
  } catch {
    // Invalid fields are already highlighted by the form
    return
  }
  const payload = makePayload()
  try {
    if (isEdit.value && vehicleId.value !== null) {
      await vehicleStore.update(vehicleId.value, payload as VehicleUpdate)
      void router.push({ name: 'VehicleDetail', params: { id: String(vehicleId.value) } })
    } else {
      await vehicleStore.create(payload as VehicleCreate)
      void router.push({ name: 'VehicleList' })
    }
  } catch (error) {
    notify.error(error)
  }
}

function makePayload(): VehicleCreate {
  return {
    customer_id: formValue.customer_id,
    license_plate: formValue.license_plate.toUpperCase(),
    make: formValue.make || null,
    model: formValue.model,
    year: formValue.year ?? null,
    vin: formValue.vin || null,
    notes: formValue.notes || null
  }
}
</script>

<style scoped>
.vehicle-form {
  max-width: 880px;
}

.full-width {
  width: 100%;
}
</style>
