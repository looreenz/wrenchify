import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

test('a vehicle opens from the list, and a missing one offers a way back', async () => {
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
  await page.locator('[data-testid="vehicle-license-plate"]').fill('5014GWY')
  await page.locator('[data-testid="vehicle-make"]').fill('Opel')
  await page.locator('[data-testid="vehicle-model"]').fill('Corsa')
  await page.getByRole('button', { name: 'Salva' }).click()
  await page.waitForURL(/#\/vehicles$/)

  // The user's path: click the row in the list
  await page.locator('tbody tr').first().click()
  await page.waitForURL(/#\/vehicles\/1$/)
  await expect(page.getByRole('heading', { name: 'Opel Corsa' })).toBeVisible()
  await page.getByTestId('vehicle-edit').click()
  await page.waitForURL(/#\/vehicles\/1\/edit$/)
  await expect(page.locator('[data-testid="vehicle-license-plate"]')).toHaveValue('5014GWY')

  // A vehicle that does not exist: clear message and a way back
  await page.goto(`${appBase}#/vehicles/999`)
  await expect(page.getByTestId('vehicle-not-found')).toContainText('Veicolo non trovato')
  await page.getByTestId('vehicle-not-found').getByRole('button', { name: 'Veicoli' }).click()
  await page.waitForURL(/#\/vehicles$/)

  await electronApp.close()
})
