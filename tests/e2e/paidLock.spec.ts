import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

// Launches a fresh app and opens a 100 € work order converted from a quote
async function openFreshWorkOrder(): Promise<{ electronApp: ElectronApplication; page: Page }> {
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

  return { electronApp, page }
}

async function pay(page: Page, amount: string): Promise<void> {
  await page.getByTestId('payment-add').click()
  await page.locator('[data-testid="payment-amount"]').fill(amount)
  await page.getByTestId('payment-save').click()
}

test('a paid work order locks its billing fields but keeps notes editable', async () => {
  const { electronApp, page } = await openFreshWorkOrder()

  // Not paid yet: everything is editable
  await expect(page.getByTestId('work-order-paid-lock')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Nuovo', exact: true })).toBeVisible()

  await pay(page, '100')
  await expect(page.getByText('Pagato', { exact: true })).toBeVisible()

  // Paid: billing fields and line items are locked
  await expect(page.getByTestId('work-order-paid-lock')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nuovo', exact: true })).toHaveCount(0)
  await expect(page.locator('.labor-grid input').first()).toBeDisabled()

  // Notes still save
  await page.getByPlaceholder('Note', { exact: true }).last().fill('Auto ritirata')
  await page.getByTestId('work-order-save').click()
  await page.waitForURL(/#\/work-orders$/)
  await expect(page.locator('.work-order-table').getByText('Pagato', { exact: true })).toBeVisible()
  await expect(page.locator('.work-order-table').getByText('100,00 €').first()).toBeVisible()

  await electronApp.close()
})

test('a partially paid work order cannot drop below the amount already paid', async () => {
  const { electronApp, page } = await openFreshWorkOrder()
  const dialogs: string[] = []
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message())
    void dialog.accept()
  })

  await pay(page, '60')
  await expect(page.getByText('Parziale', { exact: true }).first()).toBeVisible()

  // 1 h × 50 € = 50 € < 60 € paid: refused, the order stays as it was
  await page.locator('.labor-grid input').first().fill('1')
  await page.getByTestId('work-order-save').click()
  await expect(page.locator('.n-message').getByText(/sotto l'importo già pagato/)).toBeVisible()
  expect(dialogs).toHaveLength(0)
  await expect(page).toHaveURL(/#\/work-orders\/\d+\/edit$/)

  await page.reload()
  await expect(page.locator('.labor-grid input').first()).toHaveValue('2.00')

  await electronApp.close()
})
