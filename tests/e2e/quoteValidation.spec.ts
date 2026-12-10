import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

test('an empty quote or a line item without description cannot be saved', async () => {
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

  // No labor, no parts: refused
  await page.goto(`${appBase}#/quotes/new?customerId=1&vehicleId=1`)
  await page.locator('[data-testid="quote-labor-hours"]').fill('0')
  await page.getByRole('button', { name: 'Salva' }).last().click()
  await expect(page.locator('.n-message').getByText(/Il preventivo è vuoto/)).toBeVisible()
  await expect(page).toHaveURL(/#\/quotes\/new/)

  // A priced line without description: the row is not accepted
  await page.getByRole('button', { name: 'Nuovo', exact: true }).click()
  const row = page.locator('.line-item-row').last()
  await row.getByPlaceholder('Prezzo cliente').fill('30')
  await row.getByRole('button', { name: 'Salva' }).click()
  await expect(page.locator('.n-message').getByText('Inserisci una descrizione per la riga.')).toBeVisible()
  await expect(row.getByRole('button', { name: 'Salva' })).toBeVisible()

  // With a description it saves
  await row.getByPlaceholder('Descrizione').fill('Filtro olio')
  await row.getByRole('button', { name: 'Salva' }).click()
  await expect(row.getByRole('button', { name: 'Salva' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Salva' }).last().click()
  await page.waitForURL(/#\/quotes$/)
  await expect(page.locator('.quote-table').getByText('36,30 €').first()).toBeVisible()

  await electronApp.close()
})
