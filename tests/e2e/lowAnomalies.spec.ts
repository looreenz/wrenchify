import { test, expect, _electron as electron, type Page } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

async function createCustomer(page: Page, appBase: string, first: string, last: string): Promise<void> {
  await page.goto(`${appBase}#/customers/new`)
  await page.locator('[data-testid="customer-first-name"]').fill(first)
  await page.locator('[data-testid="customer-last-name"]').fill(last)
  await page.getByTestId('customer-save').click()
}

test('confirmations are in-app, missing pages have a way back, duplicates are flagged', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: { ...process.env, NODE_ENV: 'production' }
  })
  const page = await electronApp.firstWindow()
  const appBase = page.url().split('#')[0]
  const nativeDialogs: string[] = []
  const pageErrors: string[] = []
  page.on('dialog', (dialog) => {
    nativeDialogs.push(dialog.message())
    void dialog.dismiss()
  })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  const appDialog = page.locator('.n-dialog')

  // A14: a second "Mario Rossi" asks first; cancelling creates nothing
  await createCustomer(page, appBase, 'Mario', 'Rossi')
  await page.waitForURL(/#\/customers$/)
  await createCustomer(page, appBase, ' mario ', 'ROSSI')
  await expect(appDialog).toContainText('Esiste già un cliente di nome Mario Rossi')
  await appDialog.getByRole('button', { name: 'Annulla' }).click()
  await expect(page).toHaveURL(/#\/customers\/new$/)
  await page.getByTestId('customer-save').click()
  await appDialog.getByRole('button', { name: 'Crea comunque' }).click()
  await page.waitForURL(/#\/customers$/)
  expect(await page.evaluate(() => window.wrenchifyAPI.customers.list().then((c) => c.length))).toBe(2)

  // A8 + A9: one vehicle, singular wording, in-app dialog
  await page.goto(`${appBase}#/vehicles/new?customerId=2`)
  await page.locator('[data-testid="vehicle-license-plate"]').fill('AB123CD')
  await page.locator('[data-testid="vehicle-model"]').fill('Panda')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/vehicles$/)
  await page.goto(`${appBase}#/customers/2`)
  await page.reload()
  await page.getByRole('button', { name: 'Elimina' }).click()
  await expect(appDialog).toContainText('Verrà eliminato anche 1 veicolo associato.')
  await appDialog.getByRole('button', { name: 'Annulla' }).click()
  await expect(appDialog).toHaveCount(0)
  await expect(page).toHaveURL(/#\/customers\/2$/)
  await page.getByRole('button', { name: 'Elimina' }).click()
  await appDialog.getByRole('button', { name: 'Elimina' }).click()
  await page.waitForURL(/#\/customers$/)

  // A11: a closed quote opened for editing lands on its detail page
  const quoteId = await page.evaluate(async () => {
    const api = window.wrenchifyAPI
    const vehicle = await api.vehicles.create({ customer_id: 1, license_plate: 'ZZ999ZZ', model: 'Punto' })
    const quote = await api.quotes.create({ customer_id: 1, vehicle_id: vehicle.id, labor_hours: 1, hourly_rate: 50 })
    await api.quotes.update(quote.id, { status: 'accepted' })
    return quote.id
  })
  await page.goto(`${appBase}#/quotes/${quoteId}/edit`)
  await page.waitForURL(new RegExp(`#/quotes/${quoteId}$`))

  // A10: unknown ids and unknown routes show a 404 with a way back
  for (const [path, back] of [
    ['/customers/999', /#\/customers$/],
    ['/quotes/999', /#\/quotes$/],
    ['/work-orders/999', /#\/dashboard$/],
    ['/nonexistent', /#\/dashboard$/]
  ] as const) {
    await page.goto(`${appBase}#${path}`)
    await page.reload()
    await expect(page.getByTestId('not-found')).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`#${path}$`))
    await page.getByTestId('not-found-back').click()
    await page.waitForURL(back)
  }

  expect(nativeDialogs).toEqual([])
  expect(pageErrors).toEqual([])
  await electronApp.close()
})
