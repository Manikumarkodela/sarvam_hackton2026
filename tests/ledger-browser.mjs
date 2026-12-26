// Run after npm run build, with FastAPI running at BASE_URL.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  await page.route('**/api/assistant/intent', route => route.fulfill({ json: { intent: 'log' } }))
  await page.route('**/api/assistant/speak', route => route.fulfill({ status: 503 }))
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8000')
  async function review() {
    await page.getByLabel('Type a question').click()
    await page.getByText('Log urea use', { exact: true }).click()
    await page.getByRole('spinbutton').fill('5')
    await page.getByRole('button', { name: 'Review', exact: true }).click()
    await page.getByText('Stock after use · 35 kg').waitFor()
  }
  await review()
  await page.getByText('Cancel', { exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.match(await page.locator('.summaries').innerText(), /40 kg/)
  await review()
  await page.getByText('Confirm', { exact: true }).click()
  await page.getByText('Saved to sample farm.').waitFor()
  await page.reload()
  const summary = await page.locator('.summaries').innerText()
  assert.match(summary, /35 kg/)
  assert.match(summary, /₹5,670/)
  await page.getByText('₹140', { exact: true }).waitFor()
  console.log('PASS Chrome: cancel, confirm, reload, history and totals')
} finally {
  await browser.close()
}
