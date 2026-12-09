import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { isProxy } from 'vue'
import { useDashboardStore } from '../../src/renderer/stores/dashboard'

const kpis = {
  profit: { current: 0, previous: null, delta: null, deltaPercent: null },
  revenue: { current: 0, previous: null, delta: null, deltaPercent: null },
  pendingWorkOrders: { count: 0 },
  conversionRate: { current: null, previous: null, delta: null, deltaPercent: null }
}

describe('dashboard store', () => {
  let getKPIs: ReturnType<typeof vi.fn>

  beforeEach(() => {
    setActivePinia(createPinia())
    getKPIs = vi.fn().mockResolvedValue(kpis)
    vi.stubGlobal('window', {
      wrenchifyAPI: { dashboard: { getKPIs, getRevenueTrend: vi.fn().mockResolvedValue([]) } }
    })
  })

  it('sends a plain (non-reactive) date range over IPC, which cannot clone proxies', async () => {
    const store = useDashboardStore()

    await store.fetchKPIs()

    const sent = getKPIs.mock.calls[0][0]
    expect(isProxy(sent)).toBe(false)
    expect(sent).toEqual(store.dateRange)
    expect(store.kpis).toEqual(kpis)
  })
})
