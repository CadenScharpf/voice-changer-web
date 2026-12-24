import { expect, test } from '@playwright/test'

test('About introduces Discord setup and links to both browser tools', async ({ page }) => {
  page.on('pageerror', error => { throw error })
  let requestedSample = false
  page.on('request', request => {
    if (request.url().endsWith('/audio/sample.wav')) requestedSample = true
  })
  await page.goto('/')
  const nav = page.getByRole('navigation')
  await expect(nav.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('live on Discord')
  await expect(page.getByText('CABLE Output', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Windows setup guide' })).toHaveAttribute('href', /VoiceChanger#run-from-source$/)
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0)
  expect(requestedSample).toBe(false)

  await page.getByRole('link', { name: 'Try browser demo' }).click()
  await expect(page).toHaveURL('/?tab=studio')
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Radio', exact: true }).click()
  await nav.getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL('/')
  await nav.getByRole('link', { name: 'Soundboard' }).click()
  await expect(page).toHaveURL('/?tab=soundboard')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Soundboard')
  await nav.getByRole('link', { name: 'Voice studio' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Radio')
})
