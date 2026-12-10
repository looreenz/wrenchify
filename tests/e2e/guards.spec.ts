import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

test('overpayment is refused and a customer with history cannot be deleted', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: { ...process.env, NODE_ENV: 'production' }
  })
  const page = await electronApp.firstWindow()
  const appBase = page.url().split('#')[0]
  const dialogs: string[] = []
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message())
    void dialog.accept()
  })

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

  // A 100 € order: the amount is capped at the remaining balance
  await page.getByTestId('payment-add').click()
  await page.locator('[data-testid="payment-amount"]').fill('9999')
  await page.locator('[data-testid="payment-amount"]').blur()
  await expect(page.locator('[data-testid="payment-amount"]')).toHaveValue('100.00')
  await page.getByTestId('payment-save').click()
  await expect(page.getByText('Pagato', { exact: true })).toBeVisible()
  await expect(page.getByText(/9\.999/)).toHaveCount(0)

  // Deleting the customer is blocked with a clear message, before any confirm
  await page.goto(`${appBase}#/customers/1`)
  await page.getByRole('button', { name: 'Elimina' }).first().click()
  await expect(page.locator('.n-message').getByText(/Impossibile eliminare il cliente/)).toBeVisible()
  // Blocked up front: no confirm dialog is shown
  expect(dialogs).toHaveLength(0)
  await expect(page).toHaveURL(/#\/customers\/1$/)

  await electronApp.close()
})
