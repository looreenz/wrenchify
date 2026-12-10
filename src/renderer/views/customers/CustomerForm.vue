<template>
  <div class="customer-form">
    <header class="bi-page-header">
      <div class="bi-page-header__titles">
        <button type="button" class="bi-back-link" @click="handleCancel">
          <ChevronLeft :size="14" aria-hidden="true" />
          {{ $t('customer.title') }}
        </button>
        <h1>{{ pageTitle }}</h1>
      </div>
      <div class="bi-page-header__actions">
        <n-button @click="handleCancel">{{ $t('app.cancel') }}</n-button>
        <n-button type="primary" data-testid="customer-save" @click="handleSave">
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
        <IndustrialCard :title="$t('customer.view.details')">
          <div class="bi-field-grid">
            <n-form-item :label="$t('customer.firstName')" path="first_name">
              <n-input
                v-model:value="formValue.first_name"
                :disabled="isReadOnly"
                :placeholder="$t('customer.firstName')"
                :input-props="{ 'data-testid': 'customer-first-name' }"
              />
            </n-form-item>
            <n-form-item :label="$t('customer.lastName')" path="last_name">
              <n-input
                v-model:value="formValue.last_name"
                :disabled="isReadOnly"
                :placeholder="$t('customer.lastName')"
                :input-props="{ 'data-testid': 'customer-last-name' }"
              />
            </n-form-item>
            <n-form-item :label="$t('customer.fiscalCode')" path="fiscal_code">
              <n-input
                v-model:value="formValue.fiscal_code"
                :disabled="isReadOnly"
                :placeholder="$t('customer.fiscalCode')"
                :input-props="{ class: 'mono-input' }"
              />
            </n-form-item>
          </div>
        </IndustrialCard>

        <IndustrialCard :title="$t('customer.view.contact')">
          <div class="bi-field-grid">
            <n-form-item :label="$t('customer.phone')" path="phone">
              <n-input v-model:value="formValue.phone" :disabled="isReadOnly" :placeholder="$t('customer.phone')" />
            </n-form-item>
            <n-form-item :label="$t('customer.email')" path="email">
              <n-input v-model:value="formValue.email" :disabled="isReadOnly" :placeholder="$t('customer.email')" />
            </n-form-item>
          </div>
          <n-form-item :label="$t('customer.address')" path="address">
            <n-input v-model:value="formValue.address" :disabled="isReadOnly" :placeholder="$t('customer.address')" />
          </n-form-item>
        </IndustrialCard>

        <IndustrialCard :title="$t('customer.view.preferences')">
          <div class="bi-field-grid">
            <n-form-item :label="$t('customer.preferredLanguage')" path="preferred_language">
              <n-select
                v-model:value="formValue.preferred_language"
                :disabled="isReadOnly"
                :options="languageOptions"
                :placeholder="$t('customer.preferredLanguage')"
              />
            </n-form-item>
          </div>
          <n-form-item :label="$t('customer.notes')" path="notes">
            <n-input
              v-model:value="formValue.notes"
              type="textarea"
              :disabled="isReadOnly"
              :placeholder="$t('customer.notes')"
              :rows="4"
            />
          </n-form-item>
        </IndustrialCard>
      </n-form>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useConfirm } from '../../composables/useConfirm'
import { useNotFound } from '../../composables/useNotFound'
import { useNotify } from '../../composables/useNotify'
import type { FormInst, FormRules } from 'naive-ui'
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSpin
} from 'naive-ui'
import { useCustomerStore } from '../../stores/customers'
import { ChevronLeft, Save } from 'lucide-vue-next'
import IndustrialCard from '../../components/industrial/IndustrialCard.vue'
import type { CustomerCreate, CustomerUpdate, Language } from '../../../shared/types'

const route = useRoute()
const router = useRouter()
const confirm = useConfirm()
const showNotFound = useNotFound()
const { t } = useI18n()
const notify = useNotify()
const customerStore = useCustomerStore()

const formRef = ref<FormInst | null>(null)
const loading = ref(false)
const customerId = computed(() => {
  const id = route.params.id
  return id ? Number(id) : null
})
// The detail route has its own view; this form only creates and edits
const isReadOnly = computed(() => false)
const isEdit = computed(() => route.name === 'CustomerEdit')

const pageTitle = computed(() => (isEdit.value ? t('customer.edit') : t('customer.new')))

const formValue = reactive<CustomerCreate>({
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  address: '',
  fiscal_code: '',
  notes: '',
  preferred_language: 'it'
})

const languageOptions = computed(() => [
  { label: t('settings.languageIt'), value: 'it' },
  { label: t('settings.languageEs'), value: 'es' }
])

const rules: FormRules = {
  last_name: [
    { required: true, message: t('customer.validation.lastNameRequired'), trigger: ['blur', 'input'] }
  ],
  email: [
    {
      validator: (_rule, value: string | null) => {
        if (!value) return true
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      },
      message: t('customer.validation.emailInvalid'),
      trigger: ['blur', 'input']
    }
  ]
}

onMounted(async () => {
  if (customerId.value !== null) {
    loading.value = true
    try {
      const customer = await customerStore.getById(customerId.value)
      if (customer) {
        formValue.first_name = customer.first_name ?? ''
        formValue.last_name = customer.last_name
        formValue.phone = customer.phone ?? ''
        formValue.email = customer.email ?? ''
        formValue.address = customer.address ?? ''
        formValue.fiscal_code = customer.fiscal_code ?? ''
        formValue.notes = customer.notes ?? ''
        formValue.preferred_language = customer.preferred_language
      } else {
        showNotFound()
      }
    } finally {
      loading.value = false
    }
  }
})

function handleCancel(): void {
  if (isEdit.value && customerId.value !== null) {
    void router.push({ name: 'CustomerDetail', params: { id: String(customerId.value) } })
  } else {
    void router.push({ name: 'CustomerList' })
  }
}

// Same first and last name as an existing customer: ask before creating a second one
async function confirmIfDuplicate(payload: CustomerCreate): Promise<boolean> {
  const normalize = (value: string | null | undefined): string => (value ?? '').trim().toLocaleLowerCase()
  await customerStore.load()
  const existing = customerStore.customers.find(
    (c) => normalize(c.first_name) === normalize(payload.first_name) && normalize(c.last_name) === normalize(payload.last_name)
  )
  if (!existing) return true
  const name = `${existing.first_name ?? ''} ${existing.last_name}`.trim()
  return confirm(t('customer.messages.duplicateName', { name }), {
    danger: false,
    positiveText: t('customer.messages.createAnyway')
  })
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
    if (isEdit.value && customerId.value !== null) {
      await customerStore.update(customerId.value, payload as CustomerUpdate)
      void router.push({ name: 'CustomerDetail', params: { id: String(customerId.value) } })
    } else {
      if (!(await confirmIfDuplicate(payload as CustomerCreate))) return
      await customerStore.create(payload as CustomerCreate)
      void router.push({ name: 'CustomerList' })
    }
  } catch (error) {
    notify.error(error)
  }
}

function makePayload(): CustomerCreate {
  return {
    first_name: formValue.first_name || null,
    last_name: formValue.last_name,
    phone: formValue.phone || null,
    email: formValue.email || null,
    address: formValue.address || null,
    fiscal_code: formValue.fiscal_code || null,
    notes: formValue.notes || null,
    preferred_language: formValue.preferred_language as Language
  }
}
</script>

<style scoped>
.customer-form {
  max-width: 880px;
}
</style>
