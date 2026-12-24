import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const sample = 'apps/web/public/audio/sample.wav'
function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error })
  await page.goto('/')
  await expect(button(page, 'Play')).toBeEnabled()
})

test('switch presets while playing, compare and export the original clip', async ({ page }) => {
  await button(page, 'Play').click()
  const slider = page.getByRole('slider', { name: 'Playback position' })
  await expect.poll(() => slider.inputValue().then(Number)).toBeGreaterThan(0.25)
  await button(page, 'Deep').click()
  await expect(button(page, 'Download WAV')).toBeEnabled()
  await button(page, 'Pause').click()
  expect(Number(await slider.inputValue())).toBeGreaterThan(0.25)
  const pitch = page.getByRole('slider', { name: 'Pitch' })
  await pitch.press('ArrowRight')
  await expect(pitch).toHaveValue('1')
  await button(page, 'Reset').click()
  await expect(pitch).toHaveValue('0')
  await page.getByRole('switch', { name: 'Hear original' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Original')
  const download = page.waitForEvent('download')
  await button(page, 'Download WAV').click()
  const result = await download
  expect(result.suggestedFilename()).toBe('voicechanger-original.wav')
  const bytes = await readFile(await result.path())
  expect(bytes.subarray(0, 4).toString()).toBe('RIFF')
  expect(bytes.length).toBe((await readFile(sample)).length)
})

test('invalid and valid files stay local and the last valid clip is playable', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => { if (r.method() !== 'GET') requests.push(r.url()) })
  const file = page.getByLabel('Choose audio file')
  await file.setInputFiles({ name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('bad') })
  await expect(page.getByRole('alert')).toContainText('Could not read')
  await file.setInputFiles(sample)
  await expect(page.getByText('sample.wav')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await button(page, 'Play').click()
  await button(page, 'Pause').click()
  await button(page, 'Sample').click()
  await expect(page.getByText('sample.wav')).not.toBeVisible()
  expect(requests).toEqual([])
})

test('records via a simulated microphone and releases its track', async ({ page, context }) => {
  await context.grantPermissions(['microphone'])
  await page.evaluate(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async options => {
      const stream = await get(options)
      Object.assign(window, { testMic: stream.getAudioTracks()[0] })
      return stream
    }
  })
  await button(page, 'Record').click()
  await expect(page.getByText(/Recording 0:01/)).toBeVisible()
  await button(page, 'Stop').click()
  await expect(page.getByText('Recording', { exact: true })).toBeVisible()
  await expect(button(page, 'Play')).toBeEnabled()
  const state = await page.evaluate(() => (window as Window & { testMic?: MediaStreamTrack }).testMic?.readyState)
  expect(state).toBe('ended')
})

test('soundboard handles overlapping clips, custom pads, keyboard and tab changes', async ({ page }) => {
  await button(page, 'Echo').click()
  await page.getByRole('link', { name: 'Soundboard' }).click()
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Add clip to pad 4').click()
  await (await chooser).setFiles(sample)
  await button(page, 'sample.wav').click()
  await expect(button(page, 'sample.wav')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Remove sample.wav').click()
  await button(page, 'Applause').click()
  await page.keyboard.press('2')
  await expect(button(page, 'Applause')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Buzzer')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Stop all')).toBeDisabled()
  await page.getByRole('link', { name: 'Voice studio' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Echo')
})

test('stopping a pad before the first download completes cancels playback', async ({ page }) => {
  await page.getByRole('link', { name: 'Soundboard' }).click()
  await page.route('**/audio/Spring.wav', async route => {
    await button(page, 'Stop all').click()
    await route.continue()
  })
  const loaded = page.waitForResponse('**/audio/Spring.wav')
  await button(page, 'Spring').click()
  await loaded
  await expect(button(page, 'Stop all')).toBeDisabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('small screens show all effects and the desktop setup guide', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 })
  for (const name of ['Radio', 'Robot', 'Helium', 'Deep', 'Echo', 'High', 'Demonic', 'Megaphone']) {
    await button(page, name).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
    await expect(button(page, 'Play')).toBeEnabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  }
  await button(page, 'Windows app').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
})
