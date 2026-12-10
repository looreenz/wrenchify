<template>
  <div class="customer-list">
    <header class="bi-page-header">
      <h1>{{ $t('customer.title') }}</h1>
      <n-button type="primary" data-testid="customer-new" @click="handleCreate">
        <template #icon><Plus :size="16" /></template>
        {{ $t('customer.new') }}
      </n-button>
    </header>

    <section class="bi-panel">
      <div class="bi-toolbar">
        <span class="bi-panel__subtitle">{{ $t('customer.list.range', { total: filteredCustomers.length }) }}</span>
        <n-input
          v-model:value="searchQuery"
          :placeholder="$t('customer.list.searchPlaceholder')"
          :aria-label="$t('customer.list.searchPlaceholder')"
          clearable
          class="search-input"
        >
          <template #prefix><Search :size="16" aria-hidden="true" /></template>
        </n-input>
      </div>

      <n-spin :show="customerStore.loading">
        <p v-if="filteredCustomers.length === 0" class="bi-panel__empty">{{ $t('customer.list.empty') }}</p>
        <div v-else class="bi-table-scroll">
          <table class="bi-table bi-table--clickable customer-table">
            <thead>
              <tr>
                <th scope="col">{{ $t('customer.list.name') }}</th>
                <th scope="col">{{ $t('customer.list.contact') }}</th>
                <th scope="col">{{ $t('customer.list.language') }}</th>
                <th scope="col" class="num">{{ $t('customer.vehicleCount') }}</th>
                <th scope="col" class="actions-col"><span class="bi-sr-only">{{ $t('app.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="customer in filteredCustomers" :key="customer.id" @click="handleOpen(customer)">
                <th scope="row">
                  <span class="bi-name-cell">
                    <span class="bi-avatar" aria-hidden="true">{{ initials(customer) }}</span>
                    <span class="bi-cell-stack">
                      <span class="customer-name">{{ fullName(customer) }}</span>
                      <span v-if="customer.fiscal_code" class="bi-cell-sub bi-mono">{{ customer.fiscal_code }}</span>
                    </span>
                  </span>
                </th>
                <td>
                  <span class="bi-cell-stack">
                    <span>{{ customer.phone || '—' }}</span>
                    <span v-if="customer.email" class="bi-cell-sub">{{ customer.email }}</span>
                  </span>
                </td>
                <td><span class="bi-badge">{{ customer.preferred_language.toUpperCase() }}</span></td>
                <td class="num">{{ customer.vehicle_count }}</td>
                <td class="actions-col" @click.stop>
                  <div class="row-actions">
                    <n-button size="small" quaternary :aria-label="$t('app.edit')" @click="handleEdit(customer)">
                      <template #icon><Pencil :size="16" /></template>
                    </n-button>
                    <n-button
                      size="small"
                      quaternary
                      type="error"
                      :aria-label="$t('app.delete')"
                      @click="handleDelete(customer)"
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
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useConfirm } from '../../composables/useConfirm'
import { useNotify } from '../../composables/useNotify'
import { NButton, NInput, NSpin } from 'naive-ui'
import { Pencil, Plus, Search, Trash2 } from 'lucide-vue-next'
import { useCustomerStore } from '../../stores/customers'
import type { Customer, CustomerWithVehicleCount } from '../../../shared/types'

const router = useRouter()
const { t } = useI18n()
const notify = useNotify()
const confirm = useConfirm()
const customerStore = useCustomerStore()

const searchQuery = ref('')

onMounted(() => {
  void customerStore.load()
})

function fullName(customer: Customer): string {
  return `${customer.first_name ?? ''} ${customer.last_name}`.trim()
}

function initials(customer: Customer): string {
  return fullName(customer)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

const filteredCustomers = computed<CustomerWithVehicleCount[]>(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const sorted = [...customerStore.customers].sort((a, b) =>
    a.last_name.localeCompare(b.last_name) || (a.first_name ?? '').localeCompare(b.first_name ?? '')
  )
  if (!query) return sorted
  return sorted.filter((c) =>
    [fullName(c), c.phone ?? '', c.email ?? '', c.fiscal_code ?? ''].join(' ').toLowerCase().includes(query)
  )
})

function handleCreate(): void {
  void router.push({ name: 'CustomerCreate' })
}

function handleOpen(row: CustomerWithVehicleCount): void {
  void router.push({ name: 'CustomerDetail', params: { id: String(row.id) } })
}

function handleEdit(row: CustomerWithVehicleCount): void {
  void router.push({ name: 'CustomerEdit', params: { id: String(row.id) } })
}

async function handleDelete(row: CustomerWithVehicleCount): Promise<void> {
  if (!(await confirm(t('customer.messages.deleteConfirm', { count: row.vehicle_count }, row.vehicle_count)))) return
  try {
    await customerStore.remove(row.id)
  } catch (error) {
    notify.error(error)
  }
}
</script>

<style scoped>
.customer-list {
  display: flex;
  flex-direction: column;
}

.search-input {
  width: 320px;
  max-width: 100%;
}

.customer-table {
  min-width: 720px;
}

.customer-name {
  font-weight: 500;
}
</style>
