import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const repoRoot = resolve(__dirname, '../..')

test('quote detail opens WhatsApp with the customer chat and message', async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'wrenchify-e2e-'))
  const electronApp = await electron.launch({
    args: [repoRoot, `--user-data-dir=${userDataDir}`],
    env: { ...process.env, NODE_ENV: 'production' }
  })

  try {
    const page = await electronApp.firstWindow()
    await expect(page).toHaveTitle('Wrenchify')
    const appBase = page.url().split('#')[0]

    await page.goto(`${appBase}#/customers/new`)
    await page.locator('[data-testid="customer-first-name"]').fill('Mario')
    await page.locator('[data-testid="customer-last-name"]').fill('Rossi')
    await page.getByPlaceholder('Telefono', { exact: true }).fill('+39 333 1234567')
    await page.getByRole('button', { name: 'Salva' }).click()
    await page.waitForURL(/#\/customers$/)

    await page.goto(`${appBase}#/vehicles/new?customerId=1`)
    await page.locator('[data-testid="vehicle-license-plate"]').fill('AA123BB')
    await page.locator('[data-testid="vehicle-make"]').fill('Fiat')
    await page.locator('[data-testid="vehicle-model"]').fill('Panda')
    await page.getByRole('button', { name: 'Salva' }).click()
    await page.waitForURL(/#\/vehicles$/)

    await page.evaluate(() =>
      (
        window as unknown as {
          wrenchifyAPI: { quotes: { create(data: object): Promise<unknown> } }
        }
      ).wrenchifyAPI.quotes.create({
        customer_id: 1,
        vehicle_id: 1,
        labor_hours: 2,
        hourly_rate: 50
      })
    )
    await page.goto(`${appBase}#/quotes/1`)
    await expect(page.getByTestId('quote-copy-message')).toBeVisible()

    // Capture the external URL so the test never opens a real browser
    await electronApp.evaluate(({ shell }) => {
      shell.openExternal = async (url: string): Promise<void> => {
        ;(globalThis as { openedUrl?: string }).openedUrl = url
      }
    })
    await page.getByTestId('quote-send-whatsapp').click({ timeout: 5000 })
    await expect
      .poll(() =>
        electronApp.evaluate(() => (globalThis as { openedUrl?: string }).openedUrl ?? '')
      )
      .toContain('https://wa.me/393331234567?text=Ciao%20Mario')
  } finally {
    await electronApp.close()
  }
})
