// 04 Data — nine boards. Station history from observations/device, forecast
// intelligence from open-meteo + wd.verify, official context from NWS.
import * as api from './api.js';
import { settings, coords, configured, hasSource, U, num, every, expires } from './app.js';
import { chart } from './charts.js';
import { openDetail } from './detail.js';
import { accuracy } from './track.js';
import { forecast as deskForecast, cacheContext } from './desk.js';

const $ = (id) => document.getElementById(id);
const DAY = 86400;
const I = api.OBS;

let history = [];
let historyHours = 168;
let comparison = [], comparisonShift = 0, historyRequest = 0;
const stationContext = () => JSON.stringify([api.stationContext(), settings().units, settings().windUnit]);
let historyContext = '', analysisContext = '';
const analysisRequests = new Map();
const compared = idx => comparison.map(o => ({ x: o[I.time] * 1000 + comparisonShift, sourceX: o[I.time] * 1000, y: o[idx] }));
const comparisonLine = (idx, name = '') => ({ data: compared(idx), color: '#b49be7', dash: [5, 4], name });

function filterBoards() {
  const value = $('history-filter')?.value || 'all';
  $('data-grid').classList.toggle('filtered', value !== 'all');
  document.querySelectorAll('#data-grid > [data-panel]').forEach((card) => {
    card.hidden = value !== 'all' && card.dataset.panel !== value;
  });
  document.querySelectorAll('.snapshot-open').forEach((button) => {
    const selected = value === button.dataset.historySelect;
    button.textContent = selected ? 'Show all' : '↗';
    button.setAttribute('aria-label', selected ? 'Show all measurements' : `Explore ${button.closest('[data-panel]').querySelector('h2').textContent.toLowerCase()} history`);
  });
}

document.addEventListener('change', (event) => {
  if (event.target.id === 'history-filter') { filterBoards(); redrawVisibleCharts(); }
  if (event.target.id === 'history-compare') refreshBoards();
  if (event.target.id === 'history-range') {
    historyHours = Number(event.target.value);
    $('history-title').textContent = historyHours === 24 ? 'Your day at a glance' : 'Your week at a glance';
    refreshBoards();
  }
});
document.addEventListener('click', (event) => {
  const button = event.target.closest('.snapshot-open');
  if (!button) return;
  $('history-filter').value = $('history-filter').value === button.dataset.historySelect ? 'all' : button.dataset.historySelect;
  filterBoards();
  redrawVisibleCharts();
});

function redrawVisibleCharts() {
  if (!history.length) return;
  requestAnimationFrame(() => { drawTemp(); drawRain(); drawWind(); drawPressure(); drawRose(); });
}

const note = (id, msg) => {
  const text = document.createElement('div'); text.className = 'muted'; text.textContent = msg;
  $(id).replaceChildren(text);
};
const values = (idx) => history.map((o) => o[idx]).filter((v) => Number.isFinite(v));
const snapshot = (name, value, caption) => {
  $(`snapshot-${name}`).textContent = value;
  $(`snapshot-${name}-note`).textContent = caption;
};
function clearSnapshot() {
  history = [];
  comparison = [];
  $('history-comparison-status').textContent = '';
  for (const name of ['temp', 'rain', 'wind', 'press']) snapshot(name, '—', 'Station history unavailable');
  for (const [id, label] of [['c-temp', 'Temperature'], ['c-rain', 'Rain'], ['c-wind', 'Wind'], ['c-press', 'Pressure']]) {
    chart($(id), [], { label });
  }
  drawRose();
  $('extremes').textContent = 'Station records unavailable';
  $('history-summary').querySelector('strong').textContent = 'Station history unavailable.';
}

function syncBoardContext() {
  const context = stationContext();
  if (context !== historyContext) {
    historyContext = context;
    ++historyRequest;
    clearSnapshot();
  }
  const forecastContext = cacheContext('forecast');
  if (forecastContext !== analysisContext) {
    analysisContext = forecastContext;
    analysisRequests.clear();
    for (const id of ['c-models', 'c-accuracy', 'c-qpf']) chart($(id), []);
    for (const id of ['board-models', 'board-accuracy', 'board-qpf', 'official']) note(id, 'Forecast analysis unavailable for this selection.');
  }
}

export async function refreshBoards() {
  syncBoardContext();
  const request = ++historyRequest;
  const context = stationContext();
  const current = () => request === historyRequest && context === stationContext();
  const station = settings();
  const local = api.hasLocalArchive() || !!station.stationSource;
  if (!hasSource() && !local) {
    clearSnapshot();
    note('data-history-status', 'Connect a weather station to explore measured history. Forecast analysis remains available below.');
    drawAnalysis();
    return;
  }
  const end = Math.floor(Date.now() / 1000);
  const hours = historyHours;
  const mode = $('history-compare').value;
  const archive = until => api.localObs(hours, null, until);
  const cloud = until => api.deviceObs(station.deviceId, until - hours * 3600, until);
  let range = local ? archive : cloud, status = '';
  try {
    let j;
    if (local) {
      const fallback = !station.stationSource && configured() && /^\d+$/.test(station.deviceId);
      try { j = await archive(end); }
      catch (error) { if (!fallback) throw error; }
      if (!current()) return;
      if (!j?.obs?.length) {
        const coverage = await api.archiveCoverage();
        if (!current()) return;
        // Empty windows may be intentional exclusions. Use the cloud only for an
        // unavailable archive or a first sync, and compare like sources.
        if (fallback && (!j || !coverage || coverage.count === 0)) {
          range = cloud;
          status = j ? api.archiveStatus(coverage) : 'Local archive unavailable.';
        } else if (!coverage?.count || ['running', 'partial'].includes(coverage.backfill)) {
          status = api.archiveStatus(coverage);
        }
      }
    }
    if (range === cloud) j = await cloud(end);
    if (!current()) return;
    history = (j.obs || []).filter(o => o[I.time] >= end - hours * 3600 && o[I.time] < end);
    window.dispatchEvent(new CustomEvent('wd:station-history', { detail: { rows: history, hours } }));
    comparison = [];
    $('history-comparison-status').textContent = '';
  } catch (e) {
    if (!current()) return;
    clearSnapshot();
    note('data-history-status', `History unavailable: ${e.message}`);
    return;
  }
  if (!history.length) {
    clearSnapshot();
    note('data-history-status', status || 'No station readings in this period.');
    return;
  }

  $('data-history-status').textContent = local && range === cloud ? 'Showing Tempest cloud history. ' + status : status;
  filterBoards();
  drawTemp();
  drawRain();
  drawWind();
  drawRose();
  drawPressure();
  drawExtremes();
  const temperatures = values(I.temp);
  const rainDays = dailyRain();
  const rain = rainDays.reduce((total, day) => total + day.y, 0);
  $('history-summary').querySelector('strong').textContent = temperatures.length
    ? `High ${num(Math.max(...temperatures))}${U.temp()} · ${rainDays.length ? `${num(rain, 2)} ${U.precip()} of rain` : 'rain data unavailable'} in the ${historyHours === 24 ? 'last 24 hours' : 'last 7 days'}.`
    : `Station history for the ${historyHours === 24 ? 'last 24 hours' : 'last 7 days'}.`;
  drawAnalysis();
  if (mode !== 'none') {
    $('history-comparison-status').textContent = 'Loading comparison…';
    const previousEnd = mode === 'previous' ? end - hours * 3600 : Math.floor(new Date(end * 1000).setFullYear(new Date(end * 1000).getFullYear() - 1) / 1000);
    try {
      const j = await range(previousEnd);
      if (!current()) return;
      comparison = (j.obs || []).filter(o => o[I.time] >= previousEnd - hours * 3600 && o[I.time] < previousEnd);
      comparisonShift = (end - previousEnd) * 1000;
      $('history-comparison-status').textContent = comparison.length
        ? `Dashed purple: ${new Date((previousEnd - hours * 3600) * 1000).toLocaleString()} – ${new Date(previousEnd * 1000).toLocaleString()}, aligned to this window. Solid lines: current period.`
        : 'No station readings are available for the comparison period.';
      drawTemp(); drawRain(); drawWind(); drawPressure();
    } catch (e) {
      if (current()) $('history-comparison-status').textContent = `Comparison unavailable: ${e.message}. Current period remains visible.`;
    }
  }
}

const pts = (idx, from = 0) =>
  history.filter((o) => o[I.time] >= from).map((o) => ({ x: o[I.time] * 1000, y: o[idx] }));

function drawTemp() {
  // Clicking a point opens the same slide-over the gauges open, windowed on that moment.
  chart($('c-temp'), [{ data: pts(I.temp), color: '#43cfc3' }, comparisonLine(I.temp)],
    { digits: 0, onPick: (p) => openDetail('temp', p.sourceX ?? p.x) });
  $('board-temp').textContent = 'Temperature';
  const t = values(I.temp);
  snapshot('temp', t.length ? `${num(t.reduce((a, b) => a + b, 0) / t.length)}${U.temp()}` : '—', t.length ? 'average temperature' : 'No temperature readings');
}

// daily rain totals from the per-minute accumulation column
function dailyRain(rows = history) {
  const byDay = new Map();
  for (const o of rows) {
    if (!Number.isFinite(o[I.rain])) continue;
    const k = new Date(o[I.time] * 1000).setHours(0, 0, 0, 0);
    byDay.set(k, (byDay.get(k) || 0) + o[I.rain]);
  }
  return [...byDay].sort((a, b) => a[0] - b[0]).map(([x, y]) => ({ x, y }));
}

function drawRain() {
  const d = dailyRain();
  // The bars are whole days; noon is the middle of the window the detail panel will read.
  chart($('c-rain'), [{ data: d, type: 'bar', color: '#43cfc3' }, {
    data: dailyRain(comparison).map(p => ({ ...p, sourceX: p.x, x: p.x + comparisonShift })), color: '#b49be7', dash: [5, 4],
  }],
    { yMin: 0, digits: 2, onPick: (p) => openDetail('rain', (p.sourceX ?? p.x) + 12 * 3600 * 1000) });
  const total = d.reduce((a, b) => a + b.y, 0);
  $('board-rain').textContent = 'Rain';
  snapshot('rain', d.length ? `${num(total, 2)} ${U.precip()}` : '—', d.length ? 'total rainfall' : 'No rain readings');
}

function drawWind() {
  const from = Math.floor(Date.now() / 1000) - historyHours * 3600;
  chart($('c-wind'), [
    { data: pts(I.windGust, from), color: '#eea64b', name: 'gust' },
    { data: pts(I.windAvg, from), color: '#43cfc3', name: 'avg' },
    comparisonLine(I.windAvg, 'avg'), comparisonLine(I.windGust, 'gust'),
  ], { yMin: 0, digits: 0, onPick: (p, name) => openDetail(name === 'avg' ? 'windAvg' : 'windGust', p.sourceX ?? p.x) });
  $('board-wind').textContent = 'Wind';
  const gusts = values(I.windGust);
  snapshot('wind', gusts.length ? `${num(Math.max(...gusts))} ${U.wind()}` : '—', gusts.length ? 'peak gust · average shown in teal' : 'No wind readings');
}

// Where the wind actually comes from over the week: 16 sectors, petal length = share of samples,
// fill brightness = that sector's mean speed. charts.js is Cartesian-only, so this draws itself.
function drawRose() {
  const canvas = $('c-rose');
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 300, h = canvas.clientHeight || 150;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);

  const n = new Array(16).fill(0), sum = new Array(16).fill(0);
  let total = 0;
  for (const o of history) {
    const d = o[I.windDir], v = o[I.windAvg];
    if (d == null || !v) continue; // calm samples have no meaningful direction
    const s = Math.round(d / 22.5) % 16;
    n[s]++; sum[s] += v; total++;
  }
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 14;
  if (!total) { c.fillStyle = '#78a989'; c.font = '12px system-ui'; c.fillText('no data', 8, cy); return; }

  const maxShare = Math.max(...n) / total;
  const maxMean = Math.max(...n.map((k, i) => (k ? sum[i] / k : 0)));
  for (let i = 0; i < 16; i++) {
    if (!n[i]) continue;
    const r = R * (n[i] / total / maxShare);
    const a = i * 22.5 * Math.PI / 180 - Math.PI / 2; // 0° = north = straight up
    const half = 11 * Math.PI / 180;
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, r, a - half, a + half);
    c.closePath();
    c.fillStyle = `rgba(57, 255, 136, ${0.25 + 0.75 * (sum[i] / n[i]) / (maxMean || 1)})`;
    c.fill();
  }
  c.strokeStyle = '#174c2d';
  c.beginPath(); c.arc(cx, cy, R, 0, 2 * Math.PI); c.stroke();
  c.fillStyle = '#78a989'; c.font = '10px system-ui'; c.textAlign = 'center';
  [['N', 0, -R - 4], ['E', R + 6, 3], ['S', 0, R + 11], ['W', -R - 6, 3]]
    .forEach(([lab, dx, dy]) => c.fillText(lab, cx + dx, cy + dy));
  c.textAlign = 'left';
  $('board-rose').textContent = `${historyHours === 24 ? '24h' : '7-day'} wind rose (${U.wind()}) — petal length is how often, brightness is how fast`;
}

function drawPressure() {
  const from = Math.floor(Date.now() / 1000) - historyHours * 3600;
  chart($('c-press'), [{ data: pts(I.press, from), color: '#aaffc4' }, comparisonLine(I.press)],
    { digits: 2, onPick: (p) => openDetail('press', p.sourceX ?? p.x) });
  const p = pts(I.press, from);
  const delta = p.length > 1 ? p[p.length - 1].y - p[0].y : 0;
  $('board-press').textContent = 'Pressure';
  const pressure = values(I.press);
  snapshot('press', pressure.length ? num(pressure[pressure.length - 1], 2) : '—', pressure.length ? `${U.press()} · ${p.length > 1 ? `change ${delta >= 0 ? '+' : ''}${num(delta, 2)}` : 'latest reading'}` : 'No pressure readings');
}

function drawExtremes() {
  $('board-records').textContent = `Records · ${historyHours === 24 ? '24 hours' : '7 days'}`;
  const col = (i) => history.map((o) => o[i]).filter((v) => v != null);
  const t = col(I.temp), g = col(I.windGust);
  const strikes = col(I.strikes).reduce((a, b) => a + b, 0);
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  $('extremes').innerHTML = [
    ['High', `${num(Math.max(...t), 1)}${U.temp()}`, 'temp'],
    ['Low', `${num(Math.min(...t), 1)}${U.temp()}`, 'temp'],
    ['Mean', `${num(avg(t), 1)}${U.temp()}`, 'temp'],
    ['Peak gust', `${num(Math.max(...g), 1)} ${U.wind()}`, 'windGust'],
    ['Lightning strikes', num(strikes), 'strikes'],
    ['Samples', num(history.length)],
  ].map(([k, v, m]) => `<div${m ? ` data-metric="${m}" role="button" tabindex="0"` : ''}><span>${k}</span><span>${v}</span></div>`).join('');
}

function drawAnalysis() {
  syncBoardContext();
  for (const [id, draw] of [['c-models', drawModels], ['c-accuracy', drawAccuracy], ['official', drawOfficial], ['c-qpf', drawOutlook]]) {
    if ($(id).getClientRects().length) draw();
  }
}
document.addEventListener('toggle', event => {
  if (event.target.open && event.target.closest('#data-grid')) drawAnalysis();
}, true);

async function drawModels() {
  const current = analysisRequest('models');
  const m = await api.multiModel().catch(() => null);
  if (!current()) return;
  if (!m) { chart($('c-models'), []); return note('board-models', 'Open-Meteo unavailable.'); }
  const colors = { gfs_seamless: '#45a7ff', ecmwf_ifs025: '#43cfc3', icon_seamless: '#eea64b', gem_seamless: '#ff4d5a' };
  const series = api.MODELS.split(',').map((k) => ({
    color: colors[k],
    data: (m.hourly[`temperature_2m_${k}`] || []).map((y, i) => ({ x: new Date(m.hourly.time[i]).getTime(), y })),
  }));
  chart($('c-models'), series, { digits: 0, xFormat: (x) => new Date(x).toLocaleString([], { weekday: 'short', hour: 'numeric' }) });
  $('board-models').innerHTML = 'Model temps · <span style="color:#45a7ff">GFS</span> '
    + '<span style="color:#43cfc3">ECMWF</span> <span style="color:#eea64b">ICON</span> <span style="color:#ff4d5a">GEM</span>';
}

function drawAccuracy() {
  const a = accuracy();
  chart($('c-accuracy'), [{
    type: 'bar', color: '#43cfc3',
    data: a.recent.map((v) => ({ x: v.targetHour * 1000, y: v.fTemp - v.obsTemp })),
  }], { digits: 1 });
  $('board-accuracy').textContent = a.n
    ? `24h-lead temp error — MAE ${num(a.mae, 1)}${U.temp()} over ${a.n} checks`
    : '24h-lead temp error — collecting, first score lands 24h after setup';
}

async function drawOfficial() {
  const current = analysisRequest('official');
  try {
    const p = await api.nwsPoint();
    if (!current()) return;
    const response = await fetch(p.properties.forecast, { signal: expires(15000) });
    if (response.ok === false) throw new Error(`HTTP ${response.status}`);
    const nws = await response.json();
    if (!current()) return;
    const periods = nws?.properties?.periods;
    if (!Array.isArray(periods) || !periods.length) return note('official', 'NWS forecast periods unavailable.');
    const fc = deskForecast(), now = Date.now();
    const source = fc?._forecastSource || fc?._provider;
    const names = { gfs_seamless: 'GFS', ecmwf_ifs025: 'ECMWF', icon_seamless: 'ICON', gem_seamless: 'GEM' };
    const label = names[source] || source || 'Hourly forecast';
    // Match the desk's stale indicator after three missed five-minute refreshes.
    const fresh = !fc?._cached && Number.isFinite(fc?._savedAt) && fc._savedAt <= now && now - fc._savedAt <= 900_000;
    const metric = settings().units === 'metric';
    $('official').replaceChildren(...periods.slice(0, 6).map((pd) => {
      const temperature = !Number.isFinite(pd.temperature) ? null
        : pd.temperatureUnit === 'F' ? (metric ? (pd.temperature - 32) * 5 / 9 : pd.temperature)
        : pd.temperatureUnit === 'C' ? (metric ? pd.temperature : pd.temperature * 9 / 5 + 32) : null;
      const ref = fresh ? periodTemperature(pd, fc.forecast?.hourly, now / 1000) : null;
      const row = document.createElement('div'), name = document.createElement('span'), value = document.createElement('span');
      name.textContent = pd.name || 'Forecast period';
      value.textContent = `NWS ${num(temperature)}°`;
      if (temperature != null && ref == null) value.textContent += ' · Hourly unavailable';
      else if (temperature != null) {
        const delta = Number(num(temperature)) - Number(num(ref));
        value.textContent += ` · ${label} ${num(ref)}° (${delta >= 0 ? '+' : ''}${delta})`;
      }
      row.append(name, value); return row;
    }));
  } catch (e) {
    if (current()) note('official', `NWS gridpoint unavailable: ${e.message}`);
  }
}

// A nighttime minimum spans two calendar dates. Use the actual offset-bearing
// interval so both occurrences of a repeated autumn hour are counted.
function periodTemperature(period, hourly, now) {
  const epoch = text => typeof text === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(text) ? Date.parse(text) / 1000 : NaN;
  const start = epoch(period.startTime), end = epoch(period.endTime);
  const count = (end - start) / 3600;
  if (!Array.isArray(hourly) || typeof period.isDaytime !== 'boolean' || end <= now
    || !Number.isInteger(count) || count < 1 || count > 25) return null;
  const hours = hourly.filter(h => h?.time >= start && h.time < end).sort((a, b) => a.time - b.time);
  if (hours.length !== count || !hours.every((h, i) => h.time === start + i * 3600 && Number.isFinite(h.air_temperature))) return null;
  const temperatures = hours.map(h => h.air_temperature);
  return period.isDaytime ? Math.max(...temperatures) : Math.min(...temperatures);
}

async function drawOutlook() {
  const current = analysisRequest('outlook');
  const s = coords();
  const imperial = settings().units !== 'metric';
  try {
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}`
      + `&daily=precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=auto`
      + (imperial ? '&precipitation_unit=inch' : ''), { signal: expires(15000) })).json();
    if (!current()) return;
    // 'YYYY-MM-DD' parses as UTC midnight, which is the previous day west of Greenwich — noon
    // local is the same trick almanac.js uses.
    const data = j.daily.time.map((t, i) => ({ x: new Date(`${t}T12:00`).getTime(), y: j.daily.precipitation_sum[i] }));
    chart($('c-qpf'), [{ data, type: 'bar', color: '#43cfc3' }], { yMin: 0, digits: 2 });
    const total = data.reduce((a, b) => a + (b.y || 0), 0);
    $('board-qpf').textContent = `7-day precip outlook — ${num(total, 2)} ${U.precip()} total`;
  } catch (e) {
    if (current()) { chart($('c-qpf'), []); note('board-qpf', `Outlook unavailable: ${e.message}`); }
  }
}

function analysisRequest(name) {
  const token = {}, context = cacheContext('forecast');
  analysisRequests.set(name, token);
  return () => analysisRequests.get(name) === token && context === cacheContext('forecast');
}

// history is heavy; refresh on tab entry and hourly, not on the desk cadence. Module level so a
// re-init doesn't stack listeners.
window.addEventListener('wd:section', (e) => { if (e.detail === 'data') refreshBoards().catch(() => {}); });
window.addEventListener('wd:settings', syncBoardContext);
window.addEventListener('wd:archive-progress', () => {
  if ($('data').classList.contains('active')) refreshBoards();
});

export function initBoards() {
  every('boards', 3600, () => {
    if (document.getElementById('data').classList.contains('active')) refreshBoards();
  });
}
