// What every walk of a page about a network needs: a browser that notes each fault, and a few ways to read the page.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

/** `home` is the address of the built page. A page that asks for anything beside it has a fault. */
export async function visitor(home) {
  const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
  const faults = [];

  async function open(address = '', { font = 16, ...options } = {}) {
    const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => faults.push(error.message));
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) faults.push(message.text()); });
    page.on('request', (request) => { if (new URL(request.url()).origin !== new URL(home).origin) faults.push(`asked for ${request.url()}`); });
    // the size a person sets in the browser, which the page's media queries follow too
    await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: font, fixed: font } });
    await page.goto(home + address);
    await page.locator('.map').waitFor();

    const steps = page.locator('.history li');
    return {
      page,
      at: (text) => page.locator('#at').getByText(text, { exact: true }).waitFor(),
      now: (text) => page.locator('#now').getByText(text, { exact: true }).waitFor(),
      press: (name) => page.getByRole('button', { name, exact: true }).click(),
      /** Two presses of a person who does not wait. A double click is too fast: both come before anything has begun. */
      twice: async (name) => {
        const button = page.getByRole('button', { name, exact: true });
        await button.click();
        await page.waitForTimeout(150);
        await button.click();
      },
      history: async () => (await steps.allTextContents()).map((text) => text.replace(/^\d+ /, '')),
      fits: async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the window'),
      /** The box of this name comes to stand whole in the frame of the map, from side to side. */
      inFrame: (name) => page.waitForFunction((key) => {
        const [frame, box] = ['.room, .vzf-net-scroll', `[data-node="${key}"]`].map((one) => document.querySelector(one)?.getBoundingClientRect());
        return !!box && box.left >= frame.left && box.right <= frame.right;
      }, name).catch(async (error) => { throw new Error(`${name} is not whole in the frame of the map`, { cause: error }); }),
      /** From now on, every line under the map, one after another. */
      told: async () => {
        await page.evaluate(() => {
          const line = document.querySelector('#now'), lines = (window.told = [line.textContent]);
          new MutationObserver(() => { if (lines.at(-1) !== line.textContent) lines.push(line.textContent); }).observe(line, { childList: true, characterData: true, subtree: true });
        });
        return () => page.evaluate(() => window.told);
      },
      /** Whether the keyboard is on the button of this name. */
      isOn: (name) => page.evaluate((text) => document.activeElement.textContent === text, name),
      /** Presses Tab until the test holds of the page. */
      tabTo: async (test) => {
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press('Tab');
          if (await page.evaluate(test)) return;
        }
        assert.fail(`the Tab key does not reach ${test}`);
      },
      /** What the keyboard is on comes to rest whole in the part of the map that shows, with its ring, and above the bar. */
      seen: (mark) => page.waitForFunction((one) => {
        const [box, room, bar] = [one, '.room, .vzf-net-scroll', '.bar'].map((each) => document.querySelector(each).getBoundingClientRect());
        return box.left - 4 >= room.left && box.right + 4 <= room.right && box.top >= 4 && box.bottom + 4 <= Math.min(bar.top, innerHeight);
      }, mark).catch(async (error) => { throw new Error(`${await page.locator(mark).textContent()} is not whole in view`, { cause: error }); }),
    };
  }
  /** Walks the parts, `{ name: walk }`, a few side by side (each opens a page of its own), and tells every one that failed. */
  async function walkAll(parts) {
    const waiting = Object.entries(parts), failed = [];
    try {
      await Promise.all([0, 1, 2].map(async () => {
        for (let part = waiting.shift(); part; part = waiting.shift()) await part[1]().catch((error) => { failed.push(`${part[0]}: ${error.stack}`); });
      }));
    } finally {
      await browser.close();
    }
    if (failed.length) throw new Error(failed.join('\n\n'));
    assert.deepEqual(faults, []);
  }
  return { open, walkAll };
}
