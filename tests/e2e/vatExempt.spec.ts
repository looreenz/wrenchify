import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')
const shots = process.env.VAT_E2E_SHOTS

interface TestAPI {
  wrenchifyAPI: {
    customers: { create(data: object): Promise<{ id: number }> }
    vehicles: { create(data: object): Promise<{ id: number }> }
    quotes: {
      create(data: object): Promise<{ id: number }>
      getById(id: number): Promise<{ customer_total: number; workshop_total: number }>
    }
  }
}

test('a VAT-exempt line item is added to the quote total without VAT', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: { ...process.env, NODE_ENV: 'production' }
  })

  try {
    const page = await electronApp.firstWindow()
    await expect(page).toHaveTitle('Wrenchify')
    const appBase = page.url().split('#')[0]

    const quoteId = await page.evaluate(async () => {
      const api = (window as unknown as TestAPI).wrenchifyAPI
      const customer = await api.customers.create({ first_name: 'Giorgio', last_name: 'Bianchi', phone: '+39 333 4821190' })
      const vehicle = await api.vehicles.create({ customer_id: customer.id, license_plate: 'EK905PL', make: 'Alfa Romeo', model: 'Giulietta' })
      const quote = await api.quotes.create({ customer_id: customer.id, vehicle_id: vehicle.id, labor_hours: 0, hourly_rate: 40 })
      return quote.id
    })

    await page.goto(`${appBase}#/quotes/${quoteId}/edit`)

    async function addItem(description: string, customerPrice: string, workshopPrice: string, exempt: boolean): Promise<void> {
      await page.getByRole('button', { name: 'Nuovo', exact: true }).click()
      const row = page.locator('.line-item-row').last()
      await row.getByPlaceholder('Descrizione').fill(description)
      await row.getByPlaceholder('Prezzo cliente').fill(customerPrice)
      await row.getByPlaceholder('Prezzo officina').fill(workshopPrice)
      if (exempt) {
        await row.getByText('Esente IVA').click()
      }
      await row.getByRole('button', { name: 'Salva' }).click()
      await expect(row.getByRole('button', { name: 'Salva' })).toHaveCount(0)
    }

    await addItem('Pastiglie freno', '100', '70', false)
    await addItem('Convergenza esterna', '60', '50', true)

    if (shots) await page.screenshot({ path: join(shots, 'vat-editor.png'), fullPage: true })

    const totals = await page.evaluate(
      (id) => (window as unknown as TestAPI).wrenchifyAPI.quotes.getById(id),
      quoteId
    )
    const settingsVat = await page.evaluate(() =>
      (window as unknown as { wrenchifyAPI: { settings: { getAll(): Promise<{ vat_rate: number }> } } }).wrenchifyAPI.settings.getAll()
    )
    const rate = settingsVat.vat_rate
    expect(totals.customer_total).toBeCloseTo(100 * (1 + rate) + 60, 2)
    expect(totals.workshop_total).toBeCloseTo(70 * (1 + rate) + 50, 2)

    await page.goto(`${appBase}#/quotes/${quoteId}`)
    await expect(page.locator('.vat-exempt-tag')).toHaveCount(1)
    await expect(page.getByText('Voci esenti IVA')).toBeVisible()
    if (shots) await page.screenshot({ path: join(shots, 'vat-detail.png'), fullPage: true })
  } finally {
    await electronApp.close()
  }
})
