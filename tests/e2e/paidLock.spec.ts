import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

test('a paid work order locks its billing fields but keeps notes editable', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: { ...process.env, NODE_ENV: 'production' }
  })
  const page = await electronApp.firstWindow()
  const appBase = page.url().split('#')[0]

  await page.goto(`${appBase}#/customers/new`)
  await page.locator('[data-testid="customer-first-name"]').fill('Mario')
  await page.locator('[data-testid="customer-last-name"]').fill('Rossi')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/customers$/)

  await page.goto(`${appBase}#/vehicles/new?customerId=1`)
  await page.locator('[data-testid="vehicle-license-plate"]').fill('AA123BB')
  await page.locator('[data-testid="vehicle-make"]').fill('Fiat')
  await page.locator('[data-testid="vehicle-model"]').fill('Panda')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/vehicles$/)

  await page.goto(`${appBase}#/quotes/new?customerId=1&vehicleId=1`)
  await page.locator('[data-testid="quote-labor-hours"]').fill('2')
  await page.locator('[data-testid="quote-hourly-rate"]').fill('50')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/quotes$/)
  await page.locator('.quote-table .row-actions button').first().click()
  await page.getByTestId('quote-accept').click()
  await page.getByTestId('quote-convert').click()
  await page.waitForURL(/#\/work-orders\/\d+\/edit$/)

  // Not paid yet: everything is editable
  await expect(page.getByTestId('work-order-paid-lock')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Nuovo', exact: true })).toBeVisible()

  await page.getByTestId('payment-add').click()
  await page.locator('[data-testid="payment-amount"]').fill('100')
  await page.getByTestId('payment-save').click()
  await expect(page.getByText('Pagato', { exact: true })).toBeVisible()

  // Paid: billing fields and line items are locked
  await expect(page.getByTestId('work-order-paid-lock')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nuovo', exact: true })).toHaveCount(0)
  const laborHours = page.locator('.labor-grid input').first()
  await expect(laborHours).toBeDisabled()

  // Notes still save
  await page.getByPlaceholder('Note', { exact: true }).last().fill('Auto ritirata')
  await page.getByTestId('work-order-save').click()
  await page.waitForURL(/#\/work-orders$/)
  await expect(page.locator('.work-order-table').getByText('Pagato', { exact: true })).toBeVisible()
  await expect(page.locator('.work-order-table').getByText('100,00 €').first()).toBeVisible()

  await electronApp.close()
})
