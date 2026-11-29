import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { shiftClock, shiftTo } from '../scripts/lib/clock.mts';

const loaded = await import('playwright-core').catch(() => null);

export const chromium = loaded?.chromium ?? null;

export async function launch() {
  try {
    return await chromium.launch();
  } catch (err) {
    try { return await chromium.launch({ channel: 'chrome' }); } catch { throw err; }
  }
}

export const DAY = '2026-11-25';

export function clockOn(day = DAY) {
  const shift = shiftTo(day);
  return { day, shift, pin: (context) => context.addInitScript(shiftClock, shift) };
}

export async function serve(port, { shift = 0 } = {}, ...args) {
  const child = spawn(process.execPath, ['scripts/serve.mjs', '--port', String(port), '--shift', String(shift), ...args], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  return child;
}

export const visibleText = (page) => page.evaluate(() => window.map.getStyle().layers
  .filter((l) => l.type === 'symbol' && l.id !== 'focus-label')
  .filter((l) => (window.map.getLayoutProperty(l.id, 'visibility') ?? 'visible') !== 'none')
  .map((l) => l.id));

export async function guess(page, x, y) {
  await page.mouse.click(x, y);
  await page.click('#guessbutton');
}

export async function playThrough(page, viewport, count = 10) {
  const prompts = [];
  for (let i = 0; i < count; i++) {
    await underway(page);
    prompts.push(await page.textContent('#prompt'));
    assert.deepEqual(await visibleText(page), [], 'a label is visible during a question');
    if (await page.isVisible('#choices')) {
      await page.locator('#choices button').first().click();
    } else {
      await guess(page, viewport.width / 2, viewport.height / 2);
    }
    await page.waitForSelector('#result:not([hidden])');
    assert.match(await page.textContent('#points'), /^\d+$/);
    await page.click('#next');
  }
  return prompts;
}

export async function underway(page, options) {
  await page.waitForSelector(':is(#question, #guest):not([hidden])', options);
  if (await page.isVisible('#guest')) await page.click('#begin');
  await page.waitForSelector('#question:not([hidden])', options);
}

const FIREFOX = ['/usr/bin/firefox', '/snap/bin/firefox', '/Applications/Firefox.app/Contents/MacOS/firefox'];
const headless = !process.env.HEADED;

async function launchFirefox() {
  const options = { headless, firefoxUserPrefs: { 'webgl.force-enabled': true } };
  try {
    return await loaded.firefox.launch(options);
  } catch (err) {
    const executablePath = process.env.FIREFOX ?? FIREFOX.find((path) => existsSync(path));
    if (!executablePath) throw err;
    try { return await loaded.firefox.launch({ ...options, channel: 'moz-firefox', executablePath }); } catch { throw err; }
  }
}

export const ENGINES = {
  chromium: launch,
  firefox: launchFirefox,
  webkit: () => loaded.webkit.launch({ headless }),
};
