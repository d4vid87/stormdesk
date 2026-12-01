import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const file = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(file(path), 'utf8');
assert.ok(existsSync(file('display/dfw/index.html')), 'The public wallboard is available at /display/dfw/');
const html = read('display/dfw/index.html');
const embed = html.match(/<iframe[^>]+src="([^"]+)"/)?.[1];
assert.equal(new URL(embed).origin, 'https://app.hookecho.io');
assert.equal(new URL(embed).search, '?embed');
assert.match(new URL(embed).hash, /^#goto=KFWS,/);
assert.match(html, /<link rel="canonical" href="https:\/\/mystormdesk\.com\/display\/dfw\/">/);
assert.match(read('sitemap.xml'), /<loc>https:\/\/mystormdesk\.com\/display\/dfw\/<\/loc>/);
assert.match(read('guides/weather-wallboard/index.html'), /href="\/display\/dfw\/\?view=conditions"/);
assert.match(read('guides/weather-wallboard/index.html'), /href="\/display\/dfw\/"/);
assert.match(read('_headers'), /\/display\/dfw\/\*\n[\s\S]+?connect-src 'self' https:\/\/api\.weather\.gov[\s\S]+?frame-src https:\/\/app\.hookecho\.io/);
assert.match(html, /href="https:\/\/hookecho\.io\/go\/dfw-observation\/signage"/);

const observed = '2026-11-30T16:53:00+00:00';
const now = Date.parse('2026-11-30T17:20:00+00:00');
const measure = (unitCode, value) => ({ unitCode: `wmoUnit:${unitCode}`, value });
const sample = {
  stationId: 'KDFW',
  timestamp: observed,
  textDescription: 'Clear',
  temperature: measure('degC', 0),
  windDirection: measure('degree_(angle)', 355),
  windSpeed: measure('km_h-1', 16.09344),
  windGust: measure('km_h-1', null),
  relativeHumidity: measure('percent', 49.7)
};
const code = read('assets/dfw-display.js');
const initialRender = async (search, initial = Response.json({ properties: sample }), clock = now) => {
  const ids = ['temperature', 'description', 'wind', 'gust', 'humidity', 'timestamp', 'observed', 'status'];
  const elements = Object.fromEntries(ids.map(id => [`#dfw-${id}`, {}]));
  const radar = { hidden: /<div id="dfw-radar" hidden>/.test(html) };
  elements['#dfw-radar'] = radar;
  elements['#dfw-radar-frame'] = { content: { cloneNode: () => ({ embed }) } };
  radar.append = fragment => { radar.frame = fragment; };
  const root = { dataset: {} };
  let reply = initial;
  let nextRefresh;
  runInNewContext(code, {
    Date: class extends Date { static now() { return clock; } },
    AbortSignal,
    URLSearchParams,
    location: { search },
    document: { documentElement: root, querySelector: selector => elements[selector] },
    fetch: async url => {
      assert.equal(url, 'https://api.weather.gov/stations/KDFW/observations/latest');
      return reply;
    },
    setTimeout: (callback, delay) => {
      assert.equal(delay, 300_000);
      nextRefresh = callback;
    }
  });
  await new Promise(setImmediate);
  return {
    root, radar,
    text: id => elements[`#dfw-${id}`].textContent,
    timestamp: elements['#dfw-timestamp'],
    status: elements['#dfw-status'],
    refresh: async response => { reply = response; await nextRefresh(); }
  };
};

const board = await initialRender('');
assert.equal(board.radar.frame.embed, embed, 'The full wallboard mounts the KFWS radar');
assert.equal(board.text('description'), 'Clear');
assert.equal(board.text('temperature'), '32 °F', 'Zero Celsius is a valid observation');
assert.equal(board.text('wind'), 'N 10 mph');
assert.equal(board.text('gust'), '—', 'A missing gust must never render as zero');
assert.equal(board.text('humidity'), '50%');
assert.match(board.timestamp.textContent, /10:53 AM CST/, 'Airport time stays Central on remote screens');
assert.equal(board.timestamp.dateTime, '2026-11-30T16:53:00.000Z');
assert.equal(board.status.hidden, true);

await board.refresh(new Response(null, { status: 503 }));
assert.match(board.status.textContent, /Showing the last observation/);
assert.equal(board.text('temperature'), '32 °F', 'A fetch failure leaves the last valid reading visible');
await board.refresh(Response.json({ properties: { ...sample, timestamp: '2026-11-30T17:15:00+00:00' } }));
assert.equal(board.status.hidden, true, 'A successful retry clears the stale request status');
assert.equal(board.timestamp.dateTime, '2026-11-30T17:15:00.000Z');

const panel = await initialRender('?view=conditions');
assert.equal(panel.root.dataset.view, 'conditions');
assert.equal(panel.radar.frame, undefined, 'An OBS Browser Source never loads radar');
assert.equal(panel.radar.hidden, true);
assert.equal(panel.text('temperature'), '32 °F', 'OBS displays the same public observation');

const delayed = await initialRender('', Response.json({ properties: sample }), now + 3 * 60 * 60 * 1000);
assert.match(delayed.status.textContent, /delayed/i);
const invalid = await initialRender('', Response.json({ properties: { ...sample, timestamp: null } }));
assert.match(invalid.status.textContent, /unavailable/i);
assert.equal(invalid.timestamp.dateTime, undefined, 'Invalid records are never presented as observations');
console.log('DFW wallboard, OBS mode, source contracts, timestamps, and failure recovery passed.');
