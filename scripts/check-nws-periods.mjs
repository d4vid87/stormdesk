import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Drive the same rendering path as the History board with fixed station and NWS feeds.
const source = readFileSync(new URL('../site/js/boards.js', import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const element = () => ({
  children: [], append(...nodes) { this.children.push(...nodes); },
  replaceChildren(...nodes) { this.children = nodes; },
});
const board = element();
const now = Date.parse('2026-10-31T23:00:00Z');
const night = { name: 'Tonight', isDaytime: false, temperature: 39, temperatureUnit: 'F',
  startTime: '2026-10-31T18:00:00-05:00', endTime: '2026-11-01T06:00:00-06:00' };
const day = { name: 'Sunday', isDaytime: true, temperature: 20, temperatureUnit: 'C',
  startTime: night.endTime, endTime: '2026-11-01T18:00:00-06:00' };
const fc = {
  _forecastSource: 'ecmwf_ifs025', _savedAt: now,
  forecast: {
    daily: [{ day_start_local: now / 1000 - 18 * 3600, air_temp_low: 2, air_temp_high: 99 }],
    hourly: [1, 53, 52, 51, 50, 49, 48, 47, 46, 45, 43, 42, 41, 40, 39, 44, 50, 55, 60, 64, 66, 65, 64, 61, 59, 57, 100]
      .map((air_temperature, i) => ({ time: now / 1000 + (i - 1) * 3600, air_temperature })),
  },
};
let periods, forecast;
const context = vm.createContext({
  Date: class extends Date { static now() { return now; } },
  document: { getElementById: () => board, createElement: element, addEventListener() {} },
  window: { addEventListener() {} },
  settings: () => ({ units: 'imperial' }), cacheContext: () => 'home', expires() {},
  num: x => Number.isFinite(x) ? x.toFixed(0) : '--', deskForecast: () => forecast,
  api: { nwsPoint: async () => ({ properties: { forecast: '/nws' } }) },
  fetch: async () => ({ ok: true, json: async () => ({ properties: { periods } }) }),
});
vm.runInContext(source, context);
async function render(rows = [night], input = fc) {
  periods = rows;
  forecast = input;
  await context.drawOfficial();
  return board.children.map(row => row.children[1].textContent);
}
assert.deepEqual(await render([night, day]), ['NWS 39° · ECMWF 40° (-1)', 'NWS 68° · ECMWF 66° (+2)'],
  'A 13-hour autumn night and the following day each exclude adjacent values and ignore daily extrema');
assert.deepEqual(await render([{ ...night, temperature: 0, temperatureUnit: 'C' }]),
  ['NWS 32° · ECMWF 40° (-8)'], 'An official overnight temperature of 0°C converts to 32°F');
const hourly = fc.forecast.hourly;
const withHours = hours => ({ ...fc, forecast: { ...fc.forecast, hourly: hours } });
assert.deepEqual(await render([night], withHours(hourly.toReversed())), ['NWS 39° · ECMWF 40° (-1)']);
assert.deepEqual(await render([night], withHours(hourly.map((h, i) => i === 7 ? { ...h, air_temperature: 0 } : h))),
  ['NWS 39° · ECMWF 0° (+39)'], 'A measured zero is valid');
for (const input of [
  withHours(hourly.filter((_, i) => i !== 7)),
  withHours(hourly.map((h, i) => i === 7 ? hourly[6] : h)),
  withHours(hourly.map((h, i) => i === 7 ? { ...h, air_temperature: null } : h)),
  { ...fc, _cached: true }, { ...fc, _savedAt: now - 3600_000 }, null,
]) assert.deepEqual(await render([night], input), ['NWS 39° · Hourly unavailable'],
  'No comparison against incomplete, invalid, or stale hourly data');
for (const patch of [
  { endTime: undefined }, { isDaytime: undefined }, { startTime: '2026-10-31T18:00:00' },
  { endTime: night.startTime }, { startTime: '2026-10-31T17:00:00-05:00', endTime: night.startTime },
]) assert.deepEqual(await render([{ ...night, ...patch }]), ['NWS 39° · Hourly unavailable']);
assert.deepEqual(await render([{ ...night, temperatureUnit: 'K' }]), ['NWS --°']);
console.log('NWS comparisons passed for daylight saving, day/night bounds, source, units, zero, missing and stale hours.');
