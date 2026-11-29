import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { playThrough, site, underway } from './browser.mjs';

const { skip, open } = site();

describe('a day can be played start to finish', { concurrency: true, skip }, () => {
  for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) {
    test(`on ${name}`, { skip }, async () => {
      const { page, context, errors } = await open(viewport);
      const asked = [];
      page.on('request', (r) => {
        const { pathname } = new globalThis.URL(r.url());
        if (pathname === '/api/result') asked.push('post');
        else if (pathname.startsWith('/live/')) asked.push('file');
      });
      const prompts = await playThrough(page, viewport);

      await page.waitForSelector('#end:not([hidden])');
      assert.equal(await page.evaluate(() => new Set(window.map.getSource('scored-labels').serialize().data.features.map((f) => f.properties.name)).size), 10);
      assert.match(await page.textContent('#endverdict'), /imorgon\.$/);
      assert.match(await page.textContent('#endscore'), /^\d+$/);
      assert.equal(await page.textContent('#endmax'), 'av 1000');
      await page.waitForSelector('#crowd:not([hidden])');
      assert.match(await page.textContent('#crowd .wait'), /till har spelat\./);

      await page.click('#share');
      const shared = await page.evaluate(() => navigator.clipboard.readText());
      assert.match(shared, /^Malmödle \d{4}-\d{2}-\d{2}\n\d+\/1000\n/);
      assert.equal([...shared.split('\n')[2]].length, 10);

      await page.waitForTimeout(800);
      await page.evaluate(() => { document.querySelector('#end .sheet').style.visibility = 'hidden'; });
      const spot = await page.evaluate(() => window.map.getSource('scored-labels').serialize().data.features
        .map((f) => ({ ...window.map.project(f.geometry.coordinates), name: f.properties.name }))
        .find(({ x, y }) => document.elementFromPoint(x, y) === window.map.getCanvas()));
      await page.mouse.click(spot.x, spot.y);
      await page.evaluate(() => { document.querySelector('#end .sheet').style.visibility = ''; });
      await page.waitForSelector('#info:not([hidden])');
      assert.ok(await page.isVisible('#infoscore'));
      await page.click('#infoclose');
      assert.ok(await page.isHidden('#info'));

      assert.equal(asked[0], 'post');
      asked.length = 0;
      await page.click('#again');
      await underway(page);
      assert.equal(await page.textContent('#prompt'), prompts[0]);
      await playThrough(page, viewport);

      await page.waitForSelector('#end:not([hidden])');
      await page.waitForSelector('#crowd:not([hidden])');
      assert.equal(asked[0], 'file');
      await page.click('#practise');
      assert.equal(await page.locator('#kinds button').count(), 9);
      await page.locator('#kinds button').nth(2).click();
      await underway(page);
      assert.equal(await page.locator('#dots li').count(), 10);
      await playThrough(page, viewport);
      await page.waitForSelector('#end:not([hidden])');
      assert.match(await page.textContent('#enddate'), /^Övning · /);
      assert.ok(await page.isHidden('#sharecard'));

      assert.deepEqual(errors, []);
      await context.close();
    });
  }
});
