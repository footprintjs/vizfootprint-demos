import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME })
try {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 930 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(8000)
    await page.goto(process.argv[2])
    const east = page.getByRole('button', { name: 'East, 26 orders' })
    const step = number => page.getByText(number, { exact: true }).waitFor()
    await east.waitFor()
    await step('Step 0 of 0')
    const color = () => east.evaluate(e => getComputedStyle(e).fill)
    const initial = await color()
    await page.check('#night')
    assert.notEqual(await color(), initial)
    await step('Step 0 of 0')
    await east.click()
    await step('Step 1 of 1')
    assert.equal(await east.getAttribute('aria-pressed'), 'true')
    await page.check('#filter')
    await step('Step 2 of 2')
    assert.equal(await page.locator('#marks').innerText(), '2')
    assert.equal(await page.locator('#selected').innerText(), 'East (filtered out)')
    assert.equal(await east.count(), 0)
    await page.getByRole('button', { name: '1. East' }).click()
    await step('Step 1 of 2')
    assert.equal(await east.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('#marks').innerText(), '4')
    await page.getByRole('button', { name: '2. At least 30 orders' }).press('Enter')
    await step('Step 2 of 2')
    await page.getByRole('button', { name: 'South, 35 orders' }).press('Space')
    await step('Step 3 of 3')
    assert.equal(await page.locator('#selected').innerText(), 'South')
    assert.equal(await page.locator('#error').innerText(), '')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    assert.deepEqual(errors, [])
    console.log(width, 'D3 palette, mark selection, filtering, replay and keyboard passed')
    await page.close()
  }
} finally {
  await browser.close()
}
