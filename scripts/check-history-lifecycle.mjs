import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = name => readFileSync(new URL(`../site/js/${name}.js`, import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const I = { time: 0, windAvg: 2, windGust: 3, windDir: 4, press: 6, temp: 7, rh: 8, uv: 10, solar: 11, rain: 12, strikes: 15 };
const observation = (value) => { const row = Array(19).fill(0); row[0] = Math.floor(Date.now() / 1000) - 60; row[7] = value; row[8] = 50; return row; };

function harness() {
  const nodes = new Map(), handlers = new Map();
  const listen = (name, fn) => { if (!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(fn); };
  const emit = (name, detail) => handlers.get(name)?.forEach(fn => fn({ detail }));
  const node = id => {
    if (nodes.has(id)) return nodes.get(id);
    const classes = new Set(), attributes = new Map(), listeners = new Map();
    const el = { id, style: {}, dataset: {}, children: [], value: '', textContent: '', innerHTML: '',
      width: 600, height: 180, clientWidth: 600, clientHeight: 180, visible: false,
      classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x), toggle: (x, yes) => yes ? classes.add(x) : classes.delete(x) },
      setAttribute: (k, v) => attributes.set(k, v), getAttribute: k => attributes.get(k), removeAttribute: k => attributes.delete(k),
      addEventListener: (k, fn) => listeners.set(k, fn), fire: (k, event = {}) => listeners.get(k)?.({ preventDefault() {}, ...event }),
      append(...items) { this.children.push(...items); }, prepend(...items) { this.children.unshift(...items); },
      replaceChildren(...items) { this.children = items; }, querySelector: selector => node(id + selector), querySelectorAll: () => [], focus() {},
      getClientRects: () => el.visible ? [{}] : [], getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 100 }),
      getContext: () => new Proxy({ canvas: el, measureText: () => ({ width: 20 }) }, { get: (o, k) => o[k] || (() => {}) }),
    };
    nodes.set(id, el); return el;
  };
  let settings = { stationId: 'A', units: 'imperial', windUnit: 'mph', places: [], lat: 1, lon: 2 };
  const context = vm.createContext({
    console, performance, location: { search: '' }, innerHeight: 900, queueMicrotask,
    document: { hidden: false, getElementById: node, createElement: () => node('created-' + nodes.size), addEventListener: listen,
      querySelector: () => null, querySelectorAll: () => [], documentElement: {}, activeElement: null },
    CustomEvent: class { constructor(type, { detail } = {}) { this.type = type; this.detail = detail; } },
    window: { devicePixelRatio: 1, __WD_SRV: '', addEventListener: listen, dispatchEvent: e => emit(e.type, e.detail) },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), requestAnimationFrame: fn => { fn(); return 1; },
    settings: () => settings, coords: () => ({ lat: settings.lat, lon: settings.lon }),
    cacheContext: kind => JSON.stringify([kind, settings.stationId, settings.lat, settings.lon, settings.units, settings.windUnit]),
    api: { OBS: I, MODELS: 'gfs_seamless', stationContext: () => settings.stationId },
    U: { temp: () => '°F', precip: () => 'in', wind: () => 'mph', press: () => 'inHg' },
    num: (x, digits = 0) => Number.isFinite(x) ? x.toFixed(digits) : '—', msToWind: x => x,
    configured: () => true, hasSource: () => true, accuracy: () => ({ recent: [], n: 0 }),
    deskForecast: () => ({ station: settings.stationId, forecast: { daily: [] } }), openDetail() {}, every() {}, expires() {},
  });
  const helpers = source('api');
  vm.runInContext(helpers.slice(helpers.indexOf('function hasLocalArchive('), helpers.indexOf('async function localObs(')), context);
  Object.assign(context.api, { hasLocalArchive: context.hasLocalArchive, archiveCoverage: context.archiveCoverage, archiveStatus: context.archiveStatus });
  return { context, node, emit, change: patch => { settings = { ...settings, ...patch }; }, state: () => settings };
}

// Use the actual chart engine: clearing must replace its closures and accessible samples, not only pixels.
const boards = harness();
vm.runInContext(source('charts') + '\n' + source('boards'), boards.context);
boards.node('history-compare').value = 'none';
const canvas = boards.node('c-temp');
boards.context.chart(canvas, [{ data: [{ x: 1, y: 99 }, { x: 2, y: 100 }], color: '#fff' }], { label: 'Old station', onPick() { throw Error('stale pick'); } });
boards.context.clearSnapshot();
canvas._wdDraw(); canvas.fire('keydown', { key: 'Enter' }); canvas.fire('click', { clientX: 100, clientY: 20 });
assert.equal(canvas._wdAccessible.rows.length, 0);
assert.equal(canvas._wdPrepared.high, -Infinity);
assert.equal(canvas.getAttribute('aria-label'), 'Temperature: no data');
assert.equal(canvas._wdAccessible.live.textContent, 'No chart data available.');
const requests = [], stationSamples = [];
boards.context.window.addEventListener('wd:station-history', e => stationSamples.push(e.detail.rows[0]?.[I.temp]));
boards.context.api.localObs = () => { const request = deferred(); requests.push(request); return request.promise; };
const oldHistory = boards.context.refreshBoards();
boards.change({ stationId: 'B' }); boards.emit('wd:settings');
const newHistory = boards.context.refreshBoards();
requests[1].resolve({ obs: [observation(20)] }); await newHistory;
requests[0].resolve({ obs: [observation(99)] }); await oldHistory;
assert.equal(canvas._wdPrepared.high, 20, 'late old-station history cannot repaint the current board');
assert.deepEqual(stationSamples, [20], 'only current station history reaches the station screen');
boards.change({ stationId: 'C' }); boards.emit('wd:settings');
assert.equal(canvas._wdAccessible.rows.length, 0, 'switch clears samples before the replacement request finishes');
const failedHistory = boards.context.refreshBoards(); requests[2].reject(Error('offline')); await failedHistory;
canvas._wdDraw(); assert.equal(canvas._wdAccessible.rows.length, 0, 'failed new station stays empty after resize/hover');

// A normal same-origin LAN page has the server version but no explicit server URL.
const lan = harness(), localWindows = [];
delete lan.context.window.__WD_SRV;
lan.context.window.__WD_VER = 'test';
lan.change({ deviceId: '123' });
lan.node('history-compare').value = 'previous';
let cloudCalls = 0, cover = { backfill: 'off', count: 0 };
lan.context.getJSON = async () => cover;
lan.context.api.deviceObs = async () => { cloudCalls++; return { obs: [observation(41)] }; };
lan.context.api.localObs = async (hours, at, end) => {
  localWindows.push([hours, at, end]);
  const row = observation(42); row[0] = end - 60;
  return { obs: [row] };
};
vm.runInContext(source('charts') + '\n' + source('boards'), lan.context);
await lan.context.refreshBoards();
assert.equal(cloudCalls, 0);
assert.equal(localWindows.length, 2, 'LAN current and comparison both read the local archive');
assert.equal(localWindows[0][0], 168);
assert.equal(localWindows[0][2] - localWindows[1][2], 168 * 3600, 'both windows respect the server cap');
lan.node('history-compare').value = 'none';
lan.context.hasSource = lan.context.configured = () => false;
await lan.context.refreshBoards();
assert.equal(lan.node('c-temp')._wdPrepared.high, 42, 'read-only LAN viewers do not need a cloud token');
lan.context.hasSource = lan.context.configured = () => true;
const populated = lan.context.api.localObs;
lan.context.api.localObs = async () => { throw Error('archive offline'); };
await lan.context.refreshBoards();
assert.equal(lan.node('c-temp')._wdPrepared.high, 41, 'cloud-enabled LAN still works when the host archive is offline');
assert.match(lan.node('data-history-status').textContent, /Tempest/);
lan.context.api.localObs = async () => ({ obs: [] });
await lan.context.refreshBoards();
assert.equal(lan.node('c-temp')._wdPrepared.high, 41, 'bootstrap can display cloud history while the archive is empty');
cover = { count: 10, backfill: 'running' };
await lan.context.refreshBoards();
assert.equal(cloudCalls, 2, 'a month with no usable readings cannot bypass local exclusions');
assert.equal(lan.node('c-temp')._wdAccessible.rows.length, 0);
lan.context.api.localObs = populated;
lan.node('data').classList.add('active');
lan.emit('wd:archive-progress'); await flush();
assert.equal(lan.node('c-temp')._wdPrepared.high, 42, 'newly synced rows replace the empty state without a tab change');
delete lan.context.window.__WD_VER;
await lan.context.refreshBoards();
assert.equal(lan.node('c-temp')._wdPrepared.high, 41, 'static hosted pages still use Tempest');
lan.context.window.__TAURI__ = {}; lan.context.window.__WD_VER = 'test';
assert.equal(lan.context.hasLocalArchive(), false, 'Android does not assume a local server');

const records = harness(), jobs = {};
let sync = { count: 0, backfill: 'running' }, checks = 0, updates = 0, now = Date.now();
records.context.Date = class extends Date { static now() { return now; } };
records.context.stationContext = records.context.api.stationContext;
records.context.getJSON = async () => { checks++; return sync; };
records.context.every = (name, seconds, fn) => { jobs[name] = fn; };
records.context.CustomEvent = class { constructor(type) { this.type = type; } };
records.context.window.dispatchEvent = e => { if (e.type === 'wd:archive-progress') updates++; };
records.context.dailyHistory = async () => sync.count ? [{ day: '2026-12-01', tempMax: 18, tempMin: 12, rain: 0 }] : [];
records.node('data').classList.add('active');
records.node('ex-metric').selectedOptions = [{ textContent: 'Temp' }];
records.node('ex-metric').value = 'tempMax';
vm.runInContext(source('charts') + '\n' + source('almanac'), records.context);
records.context.initAlmanac();
await records.context.refreshAlmanac();
const message = () => records.node('almanac').innerHTML;
assert.match(message(), /Syncing Tempest history/);
const nextCheck = async () => { now += 31_000; await jobs['archive-progress'](); };
sync = { count: 0, backfill: 'partial', lastError: 'network' };
await nextCheck();
assert.match(message(), /retry automatically/);
sync = { count: 0, backfill: 'partial', lastError: 'authorization' };
await nextCheck();
assert.match(message(), /Check the station and token/);
sync = { count: 1, first: 10, last: 10, backfill: 'running' };
await nextCheck();
assert.match(message(), /Days on record/);
assert.ok(updates > 0, 'the first synced readings notify open charts');
const refreshed = updates;
await nextCheck();
assert.equal(updates, refreshed, 'no repeated chart redraw during an unchanged import');
sync = { count: 2, first: 5, last: 10, backfill: 'complete' };
now += 300_000;
await nextCheck();
assert.match(message(), /Tempest history synced/);
const endChecks = checks;
await nextCheck();
assert.equal(checks, endChecks, 'completed archives stop rapid checks');
records.node('data').classList.remove('active');
now += 3600_000;
await nextCheck();
assert.equal(checks, endChecks, 'hidden History tab does no archive work');

const chartRows = id => records.node(id)._wdAccessible.rows.length;
assert.ok(chartRows('c-monthly') && chartRows('c-explore'));
const loadRecords = records.context.dailyHistory, inFlight = deferred();
records.context.dailyHistory = () => inFlight.promise;
const oldRecords = records.context.refreshAlmanac();
records.change({ stationId: 'B' }); records.emit('wd:settings');
assert.equal(chartRows('c-monthly'), 0, 'station change clears the old monthly chart immediately');
assert.equal(chartRows('c-explore'), 0);
assert.equal(records.node('ex-summary').textContent, '');
inFlight.resolve(await loadRecords()); await oldRecords;
assert.doesNotMatch(message(), /Days on record/, 'late summaries cannot restore the previous station');
records.node('btn-explore').onclick();
assert.equal(chartRows('c-explore'), 0, 'Explore cannot redraw the previous station');
records.context.dailyHistory = loadRecords;
records.node('data').classList.add('active');
await nextCheck();
assert.ok(chartRows('c-monthly') && chartRows('c-explore'), 'the new station can render even with identical coverage counts');
records.context.dailyHistory = async () => { throw Error('offline'); };
await records.context.refreshAlmanac();
assert.equal(chartRows('c-monthly') + chartRows('c-explore'), 0, 'failed reads clear the charts');
records.context.dailyHistory = loadRecords;
await records.context.refreshAlmanac();
sync = { count: 0, backfill: 'running' };
await records.context.refreshAlmanac();
assert.equal(chartRows('c-monthly') + chartRows('c-explore'), 0, 'empty archives clear the charts');

const modelRequests = [];
boards.context.api.multiModel = () => { const request = deferred(); modelRequests.push(request); return request.promise; };
const oldModels = boards.context.drawModels();
boards.change({ units: 'metric' }); boards.emit('wd:settings');
const newModels = boards.context.drawModels();
const model = value => ({ hourly: { time: ['2026-11-18T12:00:00Z'], temperature_2m_gfs_seamless: [value] } });
modelRequests[1].resolve(model(10)); await newModels; modelRequests[0].resolve(model(90)); await oldModels;
assert.equal(boards.node('c-models')._wdPrepared.high, 10, 'late model analysis cannot restore old units');
const qpfRequests = [];
boards.context.fetch = () => { const request = deferred(); qpfRequests.push(request); return request.promise; };
const oldOutlook = boards.context.drawOutlook();
boards.change({ units: 'imperial', lat: 3 }); boards.emit('wd:settings');
const newOutlook = boards.context.drawOutlook();
const qpf = value => ({ json: async () => ({ daily: { time: ['2026-11-18'], precipitation_sum: [value] } }) });
qpfRequests[1].resolve(qpf(2)); await newOutlook; qpfRequests[0].resolve(qpf(40)); await oldOutlook;
assert.equal(boards.node('c-qpf')._wdPrepared.high, 2, 'late QPF cannot repaint the new location/unit');
const points = [];
boards.context.api.nwsPoint = () => { const request = deferred(); points.push(request); return request.promise; };
const oldOfficial = boards.context.drawOfficial();
boards.change({ lat: 4 }); boards.emit('wd:settings');
const newOfficial = boards.context.drawOfficial();
boards.context.fetch = async () => ({ json: async () => ({ properties: { periods: [{ name: 'New place', temperature: 60, temperatureUnit: 'F' }] } }) });
points[1].resolve({ properties: { forecast: 'new' } }); await newOfficial;
points[0].resolve({ properties: { forecast: 'old' } }); await oldOfficial;
assert.equal(boards.node('official').children[0].children[0].textContent, 'New place', 'late NWS point cannot replace the new place');

const detail = harness();
vm.runInContext(source('charts') + '\n' + source('detail'), detail.context);
const detailRequests = [];
detail.context.api.localObs = () => { const request = deferred(); detailRequests.push(request); return request.promise; };
const first = detail.context.openDetail('temp'); detailRequests[0].resolve({ obs: [observation(65)] }); await first;
assert.equal(detail.node('detail-chart')._wdPrepared.high, 65);
const second = detail.context.openDetail('rh');
assert.equal(detail.node('detail-chart')._wdAccessible.rows.length, 0, 'opening a new metric clears the old plot immediately');
detailRequests[1].resolve({ obs: [] }); await second;
detail.node('detail-chart')._wdDraw(); assert.equal(detail.node('detail-chart')._wdAccessible.rows.length, 0, 'empty archive does not revive another metric');
const failed = detail.context.openDetail('temp'); detailRequests[2].reject(Error('offline')); await failed;
assert.equal(detail.node('detail-chart')._wdAccessible.rows.length, 0, 'failed detail leaves no old samples');
const switched = detail.context.openDetail('temp'); detail.change({ stationId: 'B' }); detail.emit('wd:settings');
detailRequests[3].resolve({ obs: [observation(100)] }); await switched;
assert.equal(detail.node('detail-chart')._wdAccessible.rows.length, 0);
assert.equal(detail.node('detail').classList.contains('open'), false, 'station switch dismisses outdated metric context');

const timeline = harness(), batches = [];
let latest, built, registered = 0;
timeline.node('timeline-list').visible = true;
timeline.context.savedTimelineSettings = s => ({ precip: 30, ...(s.timeline || {}) });
timeline.context.every = () => { registered++; };
timeline.context.api.localObs = () => { latest = { obs: deferred(), alerts: deferred(), air: deferred(), near: deferred() }; batches.push(latest); return latest.obs.promise; };
timeline.context.api.alerts = () => latest.alerts.promise;
timeline.context.api.aqi = () => latest.air.promise;
timeline.context.api.nowcast = () => latest.near.promise;
timeline.context.recordBuild = input => { built = input; return []; };
vm.runInContext(source('timeline') + '\nbuildTimeline = recordBuild; render = () => {};', timeline.context);
const settle = (batch, value, fail = []) => {
  for (const [name, result] of Object.entries({ obs: { obs: [[value]] }, alerts: { features: [value] }, air: { value }, near: null })) {
    fail.includes(name) ? batch[name].reject(Error('offline')) : batch[name].resolve(result);
  }
};
const a = timeline.context.refresh();
timeline.change({ stationId: 'B', lat: 3 }); timeline.emit('wd:settings');
const b = timeline.context.refresh();
settle(batches[1], 'B'); await b; settle(batches[0], 'A'); await a; await flush();
assert.equal(built.forecast.station, 'B'); assert.equal(built.observations[0][0], 'B', 'stale station A must never land after B');
timeline.change({ stationId: 'C', lat: 5 }); timeline.emit('wd:settings');
const c = timeline.context.refresh(); settle(batches[2], 'C', ['obs', 'alerts', 'air']); await c;
assert.equal(built.observations.length, 0); assert.equal(built.nws.length, 0); assert.equal(built.air, null, 'new place failures cannot borrow previous place air/alerts');
const before = batches.length;
timeline.change({ palette: 'violet', density: 'compact', motion: 'off' }); timeline.emit('wd:settings');
timeline.context.initTimeline(); timeline.context.initTimeline(); await flush();
assert.equal(batches.length, before, 'cosmetic saves do not fetch history/alerts/AQI/nowcast');
assert.equal(registered, 1, 'settings reinitialization cannot reinstall the polling job');
timeline.emit('wd:forecast'); timeline.emit('wd:forecast'); timeline.emit('wd:models', { _context: timeline.context.cacheContext('models') }); await flush();
assert.equal(batches.length, before + 1, 'forecast/model burst is coalesced');
const pending = timeline.context.refresh(); timeline.emit('wd:forecast'); await flush();
assert.equal(batches.length, before + 1, 'same-context in-flight request is shared');
settle(batches.at(-1), 'C'); await pending;
timeline.change({ stationId: 'D' }); timeline.emit('wd:settings');
const sameLocation = timeline.context.refresh(); settle(batches.at(-1), 'D', ['obs', 'alerts', 'air']); await sameLocation;
assert.equal(built.observations.length, 0, 'different station cannot retain station history');
assert.equal(built.nws[0], 'C'); assert.equal(built.air.value, 'C', 'same-location alerts and AQI remain valid during station-only outages');
timeline.node('timeline-list').visible = false;
const hiddenCount = batches.length;
timeline.emit('wd:forecast'); await flush(); await timeline.context.refresh();
assert.equal(batches.length, hiddenCount, 'hidden timeline and strip do no network work');
timeline.node('timeline-strip').visible = true; timeline.emit('wd:section', 'desk'); await flush();
assert.equal(batches.length, hiddenCount + 1, 'visible strip refreshes deferred data');
const visibleWork = timeline.context.refresh(); settle(batches.at(-1), 'D'); await visibleWork;
timeline.emit('wd:models', { _context: 'old place' }); await flush();
assert.equal(batches.length, hiddenCount + 1, 'obsolete model event cannot trigger work');
let awayArchiveRequests = 0;
timeline.context.api.localObs = async () => { awayArchiveRequests++; return { obs: [['home']] }; };
timeline.context.api.alerts = async () => ({ features: [] });
timeline.context.api.aqi = timeline.context.api.nowcast = async () => null;
timeline.change({ activePlace: 'away' }); timeline.emit('wd:settings'); await timeline.context.refresh();
assert.equal(awayArchiveRequests, 0); assert.equal(built.observations.length, 0, 'destination timeline cannot borrow home station measurements');

const intel = harness(), intelRequests = [], modelEvents = [];
intel.context.CustomEvent = class { constructor(type, { detail }) { this.type = type; this.detail = detail; } };
intel.context.window.dispatchEvent = event => modelEvents.push(event.detail);
intel.context.api.multiModel = () => { const request = deferred(); intelRequests.push(request); return request.promise; };
vm.runInContext(source('intel') + '\nrenderAgreement = renderTiming = renderEdge = () => {};', intel.context);
const olderModel = intel.context.refreshModels(), newerModel = intel.context.refreshModels();
intelRequests[1].resolve(model(20)); await newerModel; intelRequests[0].resolve(model(10)); await olderModel;
assert.equal(modelEvents.length, 1, 'out-of-order same-context model requests publish only the newest response');
assert.equal(modelEvents[0]._context, intel.context.cacheContext('models'), 'model events identify their source context');
const changedWind = intel.context.refreshModels(); intel.change({ windUnit: 'kmh' });
intelRequests[2].resolve(model(50)); await changedWind;
assert.equal(modelEvents.length, 1, 'old wind units cannot publish model guidance');

const fx = harness(), frames = new Map(); let frame = 0, draws = 0, resized, motion = 'full';
const hero = fx.node('hero'), weatherCanvas = fx.node('weather-canvas');
weatherCanvas.getContext = () => new Proxy({ canvas: weatherCanvas, clearRect: () => { draws++; } }, { get: (o, k) => o[k] || (() => {}) });
fx.context.document.createElement = () => weatherCanvas;
fx.context.motionLevel = () => motion; fx.context.addEventListener = () => {};
fx.context.requestAnimationFrame = fn => { frames.set(++frame, fn); return frame; };
fx.context.cancelAnimationFrame = id => frames.delete(id);
fx.context.window.ResizeObserver = fx.context.ResizeObserver = class { constructor(fn) { resized = fn; } observe() {} };
vm.runInContext(source('fx'), fx.context);
fx.context.setScene('rainy'); const cleared = draws;
for (let i = 0; i < 300; i++) { const queued = [...frames.values()]; frames.clear(); queued.forEach(fn => fn(i * 1000 / 60)); }
assert.equal(frames.size, 0); assert.equal(draws, cleared, 'CSS-hidden legacy hero has no drawing loop');
weatherCanvas.visible = true; resized(); assert.equal(frames.size, 1, 'visible legacy hero still animates');
weatherCanvas.visible = false; resized(); assert.equal(frames.size, 0, 'layout hiding the hero immediately stops frames');
weatherCanvas.visible = true; fx.context.document.hidden = true; fx.context.setScene('rainy');
assert.equal(frames.size, 0); fx.context.document.hidden = false; fx.emit('visibilitychange'); assert.equal(frames.size, 1);
motion = 'off'; fx.emit('wd:motion', 'off'); assert.equal(frames.size, 0, 'resolved OS motion policy stops visible legacy particles');
motion = 'full'; fx.emit('wd:motion', 'full'); assert.equal(frames.size, 1);
fx.emit('wd:section', 'data'); assert.equal(frames.size, 0, 'other tabs stop legacy hero animation');

console.log('History lifecycle: chart/detail empty states, source/analysis races, timeline context isolation/coalescing/visibility and hidden hero animation passed.');
