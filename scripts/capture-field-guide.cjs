// Run from the repo root with Playwright on NODE_PATH and CHROME set to Chromium.
// openCapture serves site/ on loopback, routes weather requests to the demo
// station and blocks other origins. Only the live app renders these screens.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { openCapture, ROOT } = require('./capture-release-media.cjs');

async function seedModels(page, forecast) {
  // Supply hourly measurements through the same comparison request as the UI.
  // The request has no rain probabilities, so Model lab shows dashes for those.
  const hours = forecast.forecast.hourly.slice(0, 72);
  const hourly = { time: hours.map(h => new Date(h.time * 1000).toISOString()) };
  const models = await page.evaluate(async () => (await import('./js/api.js')).MODELS.split(','));
  models.forEach((name, i) => {
    hourly['temperature_2m_' + name] = hours.map((h, j) => h.air_temperature + (i - 2) * 1.6 + Math.sin(j / 3 + i));
    hourly['wind_speed_10m_' + name] = hours.map(h => h.wind_avg + i - 2);
    hourly['precipitation_' + name] = hours.map(h => h.precip);
  });
  await page.route('https://api.open-meteo.com/v1/forecast?*', route => {
    const params = new URL(route.request().url()).searchParams;
    return params.get('models') === models.join(',') ? route.fulfill({ json: { hourly } }) : route.fallback();
  });
  await page.locator('#station-open').click();
  await page.locator('select[name=deskLayout]').waitFor();
  await page.evaluate(async () => (await import('./js/intel.js')).refreshModels());
  await page.locator('.station .comparison tr').filter({ hasText: 'HRRR' }).waitFor({ state: 'attached' });
}

function stationWeek(now) {
  // Seven days of synthetic SI readings at 15-minute intervals in Tempest order.
  return Array.from({ length: 7 * 96 }, (_, i) => {
    const t = i / 96;
    const day = Math.cos(2 * Math.PI * t);
    const wind = 3 + day + Math.sin(t * 7.7) + 0.6 * Math.cos(i);
    const temp = 17 + 5 * day + 3 * Math.sin(1.8 * t) + 0.6 * Math.sin(14 * t);
    const pressure = 1013 + 5 * Math.cos(2.5 * t) + Math.sin(9 * t);
    const rain = [0, 0.2, 0.55, 0.1, 0, 0.3, 0.19][Math.floor(t)] * (i % 96 >= 80);
    return [now - (671 - i) * 900, 0, wind, wind * 1.8, 190 + day * 35, 3,
      pressure, temp, 68, 20000, 3, 350, rain, 0, 0, 0, 2.71, 1, 3];
  });
}

async function capture() {
  const output = path.join(ROOT, 'docs', 'images');
  fs.mkdirSync(output, { recursive: true });
  const desktop = { width: 1360, height: 1000 };
  const { page, context, origin, forecast, errors, close } = await openCapture({ viewport: desktop });
  try {
    const cdp = await context.newCDPSession(page);
    const now = forecast.current_conditions.time;
    await page.clock.setFixedTime((now + 15) * 1000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    async function shot(name, last, padding = 0) {
      await page.mouse.move(0, 0);
      await page.evaluate(async () => {
        await document.fonts.ready;
        const station = document.querySelector('#station')?.shadowRoot;
        const transitions = [...document.getAnimations(), ...station?.getAnimations() ?? []]
          .filter(a => a.effect.getTiming().iterations === 1);
        await Promise.allSettled(transitions.map(a => a.finished));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const { width, height } = page.viewportSize();
      const bottom = last ? await page.locator(last).evaluate(el => el.getBoundingClientRect().bottom) : height;
      const clip = { x: 0, y: 0, width, height: Math.round(bottom + padding), scale: 1 };
      assert.ok(clip.height > 0 && clip.height <= height, name + ' must fit the viewport');
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 100, clip });
      fs.writeFileSync(path.join(output, name + '.webp'), Buffer.from(data, 'base64'));
      console.log(name, width, clip.height);
    }

    await page.locator('#planner-days > button[data-day="3"]').click();
    await page.locator('#planner-conditions').getByText('Thunderstorms').waitFor();
    await page.locator('#planner-clock').getByText(/:15:15/).waitFor();
    await shot('planner', '.pl-detail', 7);
    await seedModels(page, forecast);
    async function select(layout, theme, height, width = desktop.width) {
      await page.setViewportSize({ width, height });
      await page.selectOption('select[name=deskLayout]', layout);
      await page.selectOption('select[name=deskTheme]', theme);
    }
    await select('console', 'phosphor', 760);
    await page.locator('.station .scene img').evaluate(img => img.decode());
    await shot('console', '.station .hourly', 7);
    await page.setViewportSize(desktop);
    await page.locator('.station [data-action="settings"]').click();
    await page.locator('[data-settings-category="alerts"]').click();
    await page.locator('#settings-alerts summary').filter({hasText:'Notification categories'}).click();
    await shot('settings');
    await page.locator('.settings-close').click();
    await select('wall', 'broadcast', 850);
    await shot('wall', '.station .hourly', 7);
    await select('models', 'sonar', 1150);
    await shot('models', '.station');
    await select('pocket', 'lagoon', 844, 412);
    await shot('phone', '.station');

    await page.setViewportSize(desktop);
    // Only the historical capture harness can select the hidden dashboard tabs.
    await page.locator('.tab[data-section="desk"]').evaluate(tab => tab.click());
    const obs = stationWeek(now);
    await page.route('https://swd.weatherflow.com/**/observations/device/**', route => route.fulfill({ json: { obs } }));
    await page.locator('.tab[data-section="data"]').click();
    await page.locator('#c-press[width]').waitFor();
    await shot('history', '#c-press + .chart-accessibility', 12);

    await page.setViewportSize({ width: 430, height: 700 });
    // Give the sample station a name that fits Lite's compact location picker.
    await page.route('https://swd.weatherflow.com/**/stations/1?*', route => route.fulfill({
      json: { stations: [{ station_id: 1, name: 'Demo', latitude: 32.75, longitude: -97.33 }] }
    }));
    await page.goto(origin + '/lite/index.html?theme=light');
    await page.locator('#readingBadge[data-state=Live]').waitFor();
    await page.locator('#todayHourly > :first-child').waitFor();
    await shot('lite');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
}

capture().catch(error => { console.error(error); process.exit(1); });
