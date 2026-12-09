<template>
  <div class="vehicle-list">
    <header class="bi-page-header">
      <h1>{{ $t('vehicle.title') }}</h1>
      <n-button type="primary" data-testid="vehicle-new" @click="handleCreate">
        <template #icon><Plus :size="16" /></template>
        {{ $t('vehicle.new') }}
      </n-button>
    </header>

    <section class="bi-panel">
      <div class="bi-toolbar">
        <span class="bi-panel__subtitle">{{ $t('vehicle.list.range', { total: filteredVehicles.length }) }}</span>
        <n-input
          v-model:value="searchQuery"
          :placeholder="$t('vehicle.list.searchPlaceholder')"
          :aria-label="$t('vehicle.list.searchPlaceholder')"
          clearable
          class="search-input"
        >
          <template #prefix><Search :size="16" aria-hidden="true" /></template>
        </n-input>
      </div>

      <n-spin :show="vehicleStore.loading">
        <p v-if="filteredVehicles.length === 0" class="bi-panel__empty">{{ $t('vehicle.list.empty') }}</p>
        <div v-else class="bi-table-scroll">
          <table class="bi-table bi-table--clickable vehicle-table">
            <thead>
              <tr>
                <th scope="col">{{ $t('vehicle.list.vehicle') }}</th>
                <th scope="col">{{ $t('vehicle.licensePlate') }}</th>
                <th scope="col">{{ $t('vehicle.year') }}</th>
                <th scope="col">{{ $t('vehicle.list.owner') }}</th>
                <th scope="col" class="actions-col"><span class="bi-sr-only">{{ $t('app.actions') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="vehicle in filteredVehicles" :key="vehicle.id" @click="handleOpen(vehicle)">
                <th scope="row">
                  <span class="bi-name-cell">
                    <span class="bi-avatar bi-avatar--square" aria-hidden="true"><Car :size="18" /></span>
                    <span class="bi-cell-stack">
                      <span class="vehicle-name">{{ vehicleName(vehicle) }}</span>
                      <span v-if="vehicle.vin" class="bi-cell-sub bi-mono">{{ vehicle.vin }}</span>
                    </span>
                  </span>
                </th>
                <td><span class="bi-plate">{{ vehicle.license_plate }}</span></td>
                <td class="bi-muted">{{ vehicle.year ?? '—' }}</td>
                <td>
                  <button type="button" class="owner-link" @click.stop="openCustomer(vehicle.customer_id)">
                    {{ customerName(vehicle.customer_id) }}
                  </button>
                </td>
                <td class="actions-col" @click.stop>
                  <div class="row-actions">
                    <n-button size="small" quaternary :aria-label="$t('app.edit')" @click="handleEdit(vehicle)">
                      <template #icon><Pencil :size="16" /></template>
                    </n-button>
                    <n-button
                      size="small"
                      quaternary
                      type="error"
                      :aria-label="$t('app.delete')"
                      @click="handleDelete(vehicle)"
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
import { NButton, NInput, NSpin } from 'naive-ui'
import { Car, Pencil, Plus, Search, Trash2 } from 'lucide-vue-next'
import { useVehicleStore } from '../../stores/vehicles'
import { useCustomerStore } from '../../stores/customers'
import type { Vehicle } from '../../../shared/types'

const router = useRouter()
const { t } = useI18n()
const vehicleStore = useVehicleStore()
const customerStore = useCustomerStore()

const searchQuery = ref('')

onMounted(() => {
  void vehicleStore.load()
  void customerStore.load()
})

const customerById = computed(() => new Map(customerStore.customers.map((c) => [c.id, c])))

function customerName(id: number): string {
  const customer = customerById.value.get(id)
  return customer ? `${customer.first_name ?? ''} ${customer.last_name}`.trim() : ''
}

function vehicleName(vehicle: Vehicle): string {
  return `${vehicle.make ?? ''} ${vehicle.model}`.trim()
}

const filteredVehicles = computed<Vehicle[]>(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const sorted = [...vehicleStore.vehicles].sort((a, b) => vehicleName(a).localeCompare(vehicleName(b)))
  if (!query) return sorted
  return sorted.filter((v) =>
    [v.license_plate, vehicleName(v), v.vin ?? '', customerName(v.customer_id)].join(' ').toLowerCase().includes(query)
  )
})

function handleCreate(): void {
  void router.push({ name: 'VehicleCreate' })
}

function handleOpen(row: Vehicle): void {
  void router.push({ name: 'VehicleDetail', params: { id: String(row.id) } })
}

function handleEdit(row: Vehicle): void {
  void router.push({ name: 'VehicleEdit', params: { id: String(row.id) } })
}

function openCustomer(id: number): void {
  void router.push({ name: 'CustomerDetail', params: { id: String(id) } })
}

async function handleDelete(row: Vehicle): Promise<void> {
  if (!window.confirm(t('vehicle.messages.deleteConfirm'))) return
  try {
    await vehicleStore.remove(row.id)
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
.search-input {
  width: 340px;
  max-width: 100%;
}

.vehicle-table {
  min-width: 720px;
}

.vehicle-name {
  font-weight: 500;
}

.owner-link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--bi-on-surface);
  text-align: left;
  cursor: pointer;
}

.owner-link:hover {
  color: var(--bi-primary);
}
</style>
