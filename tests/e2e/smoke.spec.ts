import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

function makeUserDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
}

function baseUrl(pageUrl: string): string {
  return pageUrl.split('#')[0]
}

test('critical business flow: customer → vehicle → quote → work order → payment', async () => {
  const userDataDir = makeUserDataDir()
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: {
      ...process.env,
      NODE_ENV: 'production'
    }
  })

  const page = await electronApp.firstWindow()
  await expect(page).toHaveTitle('Wrenchify')

  const appBase = baseUrl(page.url())

  // Create customer
  await page.goto(`${appBase}#/customers/new`)
  await page.locator('[data-testid="customer-first-name"]').fill('Mario')
  await page.locator('[data-testid="customer-last-name"]').fill('Rossi')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/customers$/)
  await expect(page.getByText('Rossi')).toBeVisible()

  // Create vehicle for customer 1
  await page.goto(`${appBase}#/vehicles/new?customerId=1`)
  await page.locator('[data-testid="vehicle-license-plate"]').fill('AA123BB')
  await page.locator('[data-testid="vehicle-make"]').fill('Fiat')
  await page.locator('[data-testid="vehicle-model"]').fill('Panda')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/vehicles$/)
  await expect(page.getByText('AA123BB')).toBeVisible()

  // Create quote for vehicle 1
  await page.goto(`${appBase}#/quotes/new?customerId=1&vehicleId=1`)
  await page.locator('[data-testid="quote-labor-hours"]').fill('2')
  await page.locator('[data-testid="quote-hourly-rate"]').fill('50')
  // Parts are line items (dual pricing); VAT (21% by default) applies to parts only
  await page.getByRole('button', { name: 'Nuovo', exact: true }).click()
  const partRow = page.locator('.line-item-row').last()
  await partRow.getByPlaceholder('Descrizione').fill('Filtro olio')
  await partRow.getByPlaceholder('Prezzo cliente').fill('30')
  await partRow.getByPlaceholder('Prezzo officina').fill('20')
  await partRow.getByRole('button', { name: 'Salva' }).click()
  await expect(partRow.getByRole('button', { name: 'Salva' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/quotes$/)
  await expect(page.locator('.quote-table').getByText('136,30 €')).toBeVisible()

  // Open quote detail, accept and convert
  await page.locator('.quote-table .row-actions button').first().click()
  await page.getByTestId('quote-accept').click()
  await page.getByTestId('quote-convert').click()
  await page.waitForURL(/#\/work-orders\/\d+\/edit$/)
  await expect(page.getByText('136,30 €').first()).toBeVisible()

  // Add payment to mark work order as paid
  await page.getByTestId('payment-add').click()
  await page.locator('[data-testid="payment-amount"]').fill('136.30')
  await page.getByTestId('payment-save').click()
  await expect(page.getByText('Pagato', { exact: true })).toBeVisible()

  // Verify persistence in work order list
  await page.goto(`${appBase}#/work-orders`)
  await page.locator('.work-order-table').waitFor()
  await expect(page.locator('.work-order-table').getByText('Pagato', { exact: true })).toBeVisible()

  await electronApp.close()
})
