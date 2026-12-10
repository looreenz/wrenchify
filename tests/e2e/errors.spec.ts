import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

test('errors show as in-app messages and invalid forms raise no page errors', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: { ...process.env, NODE_ENV: 'production' }
  })
  const page = await electronApp.firstWindow()
  const appBase = page.url().split('#')[0]
  const pageErrors: string[] = []
  const dialogs: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message())
    void dialog.dismiss()
  })

  // Invalid form: fields are highlighted, nothing is thrown
  await page.goto(`${appBase}#/customers/new`)
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page.locator('.n-form-item-feedback--error').first()).toBeVisible()
  await expect(page).toHaveURL(/#\/customers\/new$/)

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

  // Same plate again: a specific in-app message, no native dialog
  await page.goto(`${appBase}#/vehicles/new?customerId=1`)
  await page.locator('[data-testid="vehicle-license-plate"]').fill('aa123bb')
  await page.locator('[data-testid="vehicle-make"]').fill('Fiat')
  await page.locator('[data-testid="vehicle-model"]').fill('Uno')
  await page.getByRole('button', { name: 'Salva' }).click()
  await expect(page.locator('.n-message').getByText('Targa già registrata su un altro veicolo.')).toBeVisible()
  await expect(page).toHaveURL(/#\/vehicles\/new/)

  expect(dialogs).toEqual([])
  expect(pageErrors).toEqual([])

  await electronApp.close()
})
