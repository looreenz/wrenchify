<template>
  <n-layout has-sider class="main-layout">
    <n-layout-sider
      bordered
      collapse-mode="width"
      :collapsed-width="72"
      :width="248"
      show-trigger
      :collapsed="collapsed"
      @collapse="collapsed = true"
      @expand="collapsed = false"
    >
      <div class="sidebar-content" :class="{ 'sidebar-content--collapsed': collapsed }">
        <div class="sidebar-brand">
          <div class="brand-mark">
            <img :src="isotipoImg" alt="" class="brand-mark__img" />
          </div>
          <div v-if="!collapsed" class="brand-text">
            <span class="brand-name">Wrenchify</span>
            <span v-if="shopName" class="brand-shop" :title="shopName">{{ shopName }}</span>
          </div>
        </div>

        <span v-if="!collapsed" class="sidebar-section">{{ $t('nav.section') }}</span>
        <n-menu
          :collapsed="collapsed"
          :collapsed-width="72"
          :collapsed-icon-size="20"
          :icon-size="18"
          :indent="16"
          :options="mainMenuOptions"
          :value="activeKey"
          class="sidebar-menu"
          @update:value="handleMenuSelect"
        />
        <div class="sidebar-footer">
          <n-menu
            :collapsed="collapsed"
            :collapsed-width="72"
            :collapsed-icon-size="20"
            :icon-size="18"
            :indent="16"
            :options="footerMenuOptions"
            :value="activeKey"
            class="sidebar-menu"
            @update:value="handleMenuSelect"
          />
        </div>
      </div>
    </n-layout-sider>
    <n-layout>
      <n-layout-content class="main-content">
        <div class="main-content__inner">
          <router-view />
        </div>
      </n-layout-content>
    </n-layout>
  </n-layout>
</template>

<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NMenu
} from 'naive-ui'
import {
  LayoutDashboard,
  Users,
  Car,
  FileText,
  Wrench,
  Settings
} from 'lucide-vue-next'
import type { MenuOption } from 'naive-ui'
import isotipoImg from '../assets/logo-dark-theme-transparent.png'
import { useSettingsStore } from '../stores/settings'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const settingsStore = useSettingsStore()
const collapsed = ref(false)

// Show the workshop name under the brand, unless it is still the default
const shopName = computed(() => {
  const name = settingsStore.settings.shop_name.trim()
  return name && name !== 'Wrenchify' ? name : ''
})

onMounted(() => {
  void settingsStore.load().catch(() => undefined)
})

const activeKey = computed(() => {
  const segment = route.path.split('/')[1]
  const map: Record<string, string> = {
    dashboard: 'Dashboard',
    customers: 'CustomerList',
    vehicles: 'VehicleList',
    quotes: 'QuoteList',
    'work-orders': 'WorkOrderList',
    settings: 'Settings'
  }
  return map[segment] || 'Dashboard'
})

function handleMenuSelect(key: string): void {
  void router.push({ name: key })
}

function renderIcon(icon: typeof Users) {
  return () => h(icon, { size: 18 })
}

const mainMenuOptions = computed<MenuOption[]>(() => [
  {
    label: t('nav.dashboard'),
    key: 'Dashboard',
    icon: renderIcon(LayoutDashboard)
  },
  {
    label: t('nav.customers'),
    key: 'CustomerList',
    icon: renderIcon(Users)
  },
  {
    label: t('nav.vehicles'),
    key: 'VehicleList',
    icon: renderIcon(Car)
  },
  {
    label: t('nav.quotes'),
    key: 'QuoteList',
    icon: renderIcon(FileText)
  },
  {
    label: t('nav.workOrders'),
    key: 'WorkOrderList',
    icon: renderIcon(Wrench)
  }
])

const footerMenuOptions = computed<MenuOption[]>(() => [
  {
    label: t('nav.settings'),
    key: 'Settings',
    icon: renderIcon(Settings)
  }
])
</script>

<style scoped>
.main-layout {
  height: 100vh;
  overflow: hidden;
}

.main-layout :deep(.n-layout-sider) {
  background-color: var(--bi-surface-sidebar);
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: hidden;
}

.main-layout :deep(.n-layout) {
  overflow-y: auto;
}

.sidebar-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 20px 12px 16px;
  gap: 8px;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 6px 20px;
  min-height: 56px;
}

.sidebar-content--collapsed .sidebar-brand {
  justify-content: center;
  padding-left: 0;
  padding-right: 0;
}

.brand-mark {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: var(--bi-radius-md);
  background-color: var(--bi-surface-raised);
  border: var(--bi-border-strong);
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-mark__img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-name {
  font: 700 16px/22px var(--bi-font-sans);
  letter-spacing: -0.01em;
  color: var(--bi-on-surface);
}

.brand-shop {
  font: var(--bi-body-sm);
  color: var(--bi-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-section {
  font: var(--bi-label-bold);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--bi-text-muted);
  padding: 0 12px 4px;
}

.sidebar-footer {
  margin-top: auto;
  padding-top: 8px;
  border-top: var(--bi-border-thin);
}

/* Active item: subtle surface + orange accent bar */
.sidebar-menu :deep(.n-menu-item-content--selected::before) {
  box-shadow: inset 2px 0 0 var(--bi-primary-container);
}

.sidebar-menu :deep(.n-menu-item-content-header) {
  font-weight: 500;
}

.sidebar-menu :deep(.n-menu-item-content--selected .n-menu-item-content-header) {
  font-weight: 600;
}

.main-content {
  background-color: var(--bi-bg);
}

.main-content__inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 28px 32px 40px;
}
</style>
