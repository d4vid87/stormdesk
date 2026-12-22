// A fixed, distance-readable view of the same forecast and gauge values as the desk.
// It shares the main desk's weather requests, clock and storage.
import { settings, saveSettings, coords, num, U, timeStr } from './app.js';
import { cacheContext, forecast } from './desk.js';
import { wxSrc } from './icons.js';
import { forecastHours } from './forecast-desk.js';
import { forecastCalendarDate } from './forecast-insights.js';
import { DESK_GROUPS } from './desk-layout.js';

const $ = id => document.getElementById(id);
const text = (el, value) => { if (el.textContent !== value) el.textContent = value; };
const degrees = v => Number.isFinite(v) ? `${num(v)}°` : '—';
const percent = v => Number.isFinite(v) ? `${num(v)}%` : '—';
const wind = v => Number.isFinite(v) ? `${num(v)} ${U.wind()}` : '—';
const paths = {
  'g-rain':'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z',
  'g-ltg':'M14 2 4 14h7l-1 8 10-13h-7Z',
  'g-wind':'M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',
  'g-wbgt':'M14 14V5a3 3 0 0 0-6 0v9a5 5 0 1 0 6 0ZM11 8v10M17 5h3M17 9h2',
  'g-uv':'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  'g-press':'M3 19a10 10 0 1 1 18 0ZM12 15l5-7M6 12h1m5-6v1m6 5h1',
  'g-hum':'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13ZM10 17l4-5M10 12v.5m4 4v.5',
  'g-dew':'M3 21 15 9M6 18C1 8 11 6 20 3c1 13-5 19-14 15Z',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
};
const glyph = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

function weatherIcon(img, key) {
  const src = typeof key === 'string' && wxSrc(key, true);
  if (!src) { img.removeAttribute('src'); img.hidden = true; return; }
  if (img.getAttribute('src') !== src) img.src = src;
  if (img.hidden) img.hidden = false;
}

let context, forecastHour;
const readings = new Map();
let idleWall = false;
export const wallEnabled = () => idleWall || !!settings().wallDisplay;

// A visible window on a second monitor can stay unfocused indefinitely.
// Keep one deadline and only update a timestamp on successive pointer moves.
function watchIdleWall(desk, sync) {
  const delay = 5 * 60 * 1000;
  let timer, lastInput, scrollTop, focus, suppressClick = false;
  const eligible = () => {
    const s = settings();
    return !document.hidden && desk.matches('.active.outlook-view') &&
      s.wallIdle !== false && !s.wallDisplay && !s.kiosk && !s.kioskCycleSec;
  };
  function schedule() {
    if (!eligible()) {
      clearTimeout(timer);
      timer = null;
      if (idleWall) wake();
    } else if (timer == null && !idleWall) {
      lastInput = performance.now();
      timer = setTimeout(check, delay);
    }
  }
  function check() {
    timer = null;
    if (!eligible()) return;
    const remaining = delay - (performance.now() - lastInput);
    if (remaining > 0) {
      timer = setTimeout(check, remaining);
      return;
    }
    if (document.querySelector('dialog[open], #drawer.open, #detail.open, #shortcuts:not([hidden]), body.editing')) {
      schedule();
      return;
    }
    scrollTop = desk.scrollTop;
    focus = document.activeElement;
    idleWall = true;
    // Only a wake gesture needs to cancel scrolling. Normal scrolling stays passive.
    window.addEventListener('wheel', input, {capture:true, passive:false});
    window.addEventListener('touchstart', input, {capture:true, passive:false});
    sync();
    desk.scrollTop = 0;
    window.dispatchEvent(new Event('wd:wall-idle'));
  }
  function wake() {
    idleWall = false;
    window.removeEventListener('wheel', input, true);
    window.removeEventListener('touchstart', input, true);
    sync();
    if (desk.matches('.active.outlook-view') && !settings().wallDisplay) {
      desk.scrollTop = scrollTop;
      if (focus?.isConnected && document.hasFocus()) focus.focus({preventScroll:true});
    }
    focus = null;
    schedule();
  }
  function input(e) {
    // A tap can fire a separate click after the dashboard has replaced the wall.
    if (suppressClick && e.type === 'click') {
      suppressClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (e.type === 'pointerdown' || e.type === 'keydown') suppressClick = false;
    if (!idleWall) {
      lastInput = performance.now();
      return;
    }
    suppressClick = e.type === 'pointerdown' || e.type === 'touchstart';
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
    wake();
  }
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'click']) {
    window.addEventListener(type, input, true);
  }
  for (const type of ['wheel', 'touchstart']) {
    window.addEventListener(type, () => { lastInput = performance.now(); }, {capture:true, passive:true});
  }
  window.addEventListener('wd:settings', schedule);
  document.addEventListener('visibilitychange', schedule);
  new MutationObserver(schedule).observe(desk, {attributes:true, attributeFilter:['class']});
  schedule();
}

export function initWallDisplay() {
  if ($('wall-display')) return;
  const desk = $('desk'), wall = document.createElement('section');
  wall.id = 'wall-display';
  wall.setAttribute('aria-label', 'Wall display');
  wall.innerHTML = `
    <div class="wall-overview">
      <div class="wall-place"><div id="wall-source">Connecting</div><h2 id="wall-place"></h2><span id="wall-date"></span></div>
      <div class="wall-current">
        <button type="button" id="wall-briefing" aria-label="Hear today’s weather"><img alt="" hidden></button>
        <button type="button" id="wall-temp" aria-label="Temperature details">—</button>
        <div><strong id="wall-condition">Waiting for weather</strong><span id="wall-range"></span></div>
      </div>
      <div class="wall-clock"><div role="timer"><span id="wall-time"></span> <small id="wall-period"></small></div><span id="wall-zone"></span></div>
    </div>
    <div id="wall-readings" role="group" aria-label="Current readings"></div>
    <section class="wall-forecast" aria-labelledby="wall-title">
      <div class="wall-heading"><h2 id="wall-title">Daily forecast</h2>
        <div class="wall-key"><span>High</span><span>Low</span><span>${glyph('g-rain')} Rain chance</span></div></div>
      <div id="wall-days">Waiting for forecast</div>
    </section>
    <div id="wall-hours" role="group" aria-label="Hourly forecast">Waiting for hourly weather</div>
    <div class="wall-footer"><span id="wall-status"></span><span id="wall-location"></span><button type="button" id="wall-exit">Full dashboard ↗</button></div>
    <dialog id="wall-hour-dialog" aria-labelledby="wall-hour-title">
      <h2 id="wall-hour-title"></h2><p></p><dl></dl><form method="dialog"><button>Close</button></form>
    </dialog>`;
  $('observatory-heading').after(wall);
  for (const [id, label] of Object.entries(DESK_GROUPS.gauges)) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.reading = id;
    button.innerHTML = `<span>${glyph(id)}<span>${label}</span></span><span><b>—</b><small></small></span>`;
    button.onclick = () => $(id).closest('[data-metric]').click();
    $('wall-readings').append(button);
    readings.set(id, {button, label:button.firstElementChild.lastElementChild, value:button.querySelector('b'), unit:button.querySelector('small')});
  }
  const header = document.querySelector('body > header');
  header.insertAdjacentHTML('afterbegin', `<div class="wall-brand"><svg viewBox="0 0 35 32" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M11 23H8a6 6 0 0 1-.5-12A10 10 0 0 1 27 12a5.5 5.5 0 1 1 0 11h-4"/><path d="m19 10-7 8h9l-7 11"/></svg>StormDesk</div>`);
  header.insertAdjacentHTML('beforeend', `<div class="wall-tools"><button type="button" id="wall-units" title="Region and units"><span>°F</span> / <span>°C</span></button><button type="button" id="wall-places" title="Weather location">${glyph('pin')}<span></span></button></div>`);
  // Units affect thresholds and other devices. Use the normal Settings save flow.
  for (const [id, field] of [['wall-units','set-units'], ['wall-places','place-q']]) {
    $(id).onclick = () => {
      if ($('btn-settings').hidden) return;
      $('btn-settings').click();
      document.querySelector('[data-settings-category="everyday"]').click();
      $(field).closest('details')?.setAttribute('open','');
      $(field).focus();
    };
  }
  $('wall-briefing').onclick = () => $('hero-icon').click();
  $('wall-temp').onclick = () => $('hero-temp').click();
  const enter = document.createElement('button');
  enter.id = 'wall-enter'; enter.type = 'button';
  enter.innerHTML = '<span class="view-glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M9 21h6m-3-3v3"/></svg></span><span>Wall display</span>';
  desk.querySelector('.weather-view').append(enter);
  enter.onclick = () => {
    saveSettings({wallDisplay:true, deskRadar:false});
    requestAnimationFrame(() => $('wall-temp').focus({preventScroll:true}));
  };
  $('wall-exit').onclick = () => {
    saveSettings({wallDisplay:false});
    enter.focus({preventScroll:true});
  };
  const sync = () => {
    const enabled = wallEnabled();
    const active = enabled && desk.classList.contains('outlook-view') && desk.classList.contains('active');
    if (active !== document.body.classList.contains('wall-mode')) {
      document.body.classList.toggle('wall-mode', active);
      window.dispatchEvent(new Event('wd:desk-motion'));
    }
    if (!enabled) return;
    const name = coords().name || 'Your location';
    text($('wall-place'), name);
    $('wall-place').title = name;
    text($('wall-places').lastElementChild, name.split(',')[0]);
    $('wall-units').dataset.units = settings().units;
    $('wall-units').setAttribute('aria-label', `Region and units, currently ${U.temp()}`);
    const next = cacheContext('forecast');
    if (context !== next) {
      context = next;
      renderWallCurrent({});
      renderWallForecast(null);
      for (const id of readings.keys()) renderWallReading(id, {}, '');
    }
  };
  new MutationObserver(sync).observe(desk,{attributes:true,attributeFilter:['class']});
  window.addEventListener('wd:settings', () => { $('wall-hour-dialog').close(); sync(); });
  window.addEventListener('wd:section', () => $('wall-hour-dialog').close());
  sync();
  watchIdleWall(desk, sync);
}

// Consume the final gauge specification so lightning distance, estimated WBGT,
// local-only observations and the user's selected units follow the desktop.
export function renderWallReading(id, spec, source) {
  const reading = readings.get(id);
  if (!reading) return;
  const {button, value, unit} = reading;
  const known = Number.isFinite(spec.value);
  if (id === 'g-rain') text(reading.label, known && spec.field === 'forecast_rain_today' ? 'Rain forecast' : 'Rain today');
  const digits = id === 'g-rain' || (id === 'g-press' && settings().units !== 'metric') ? 2 :
    id === 'g-ltg' && known && !Number.isInteger(spec.value) ? 1 : 0;
  const units = {'g-ltg':U.dist(), 'g-wind':U.wind(), 'g-wbgt':U.temp(), 'g-dew':U.temp(), 'g-hum':'%'};
  const countOnly = id === 'g-ltg' && !known && spec.count > 0;
  text(value, known ? num(spec.value, digits) : countOnly ? num(spec.count) : spec.text === 'None' ? 'None' : '—');
  text(unit, known ? units[id] || spec.unit || '' : countOnly ? spec.count === 1 ? 'strike' : 'strikes' : '');
  const hint = [spec.sub, source].filter(Boolean).join(' · ');
  if (button.title !== hint) button.title = hint;
}

export function renderWallCurrent(fc) {
  const c = fc.current_conditions || {}, today = fc.forecast?.daily?.[0];
  const station = !settings().activePlace && (c._station || fc._forecastSource === 'Tempest');
  const source = station ? (fc._forecastSource === 'Tempest' ? 'Tempest station' : 'Local station') : 'Local forecast';
  text($('wall-source'), !fc.current_conditions ? 'Connecting' : fc._cached ? 'Saved forecast' : source);
  text($('wall-status'), !fc.current_conditions ? 'Waiting for readings' : fc._cached ? 'Saved weather' : station ? 'Station readings' : 'Forecast estimates');
  $('wall-display').classList.toggle('wall-saved', !!fc._cached);
  text($('wall-temp'), degrees(c.air_temperature));
  weatherIcon($('wall-briefing').firstElementChild, c.icon);
  $('wall-briefing').hidden = $('wall-briefing').firstElementChild.hidden;
  text($('wall-condition'), c.conditions || (station ? 'Station readings' : fc.current_conditions ? 'Conditions unavailable' : 'Waiting for weather'));
  const range = [];
  if (Number.isFinite(c.feels_like)) range.push(`Feels like ${degrees(c.feels_like)}`);
  if (today) range.push(`High ${degrees(today.air_temp_high)}  Low ${degrees(today.air_temp_low)}`);
  text($('wall-range'), range.join('  ·  '));
}

export function renderWallClock(d, h12, date, zone) {
  const parts = new Intl.DateTimeFormat([], {hour:'numeric',minute:'2-digit', ...h12}).formatToParts(d);
  text($('wall-time'), parts.filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim());
  text($('wall-period'), parts.find(p => p.type === 'dayPeriod')?.value || '');
  text($('wall-date'), date);
  const longZone = new Intl.DateTimeFormat([], {timeZoneName:'long'}).formatToParts(d).find(p => p.type === 'timeZoneName');
  text($('wall-zone'), longZone?.value || zone);
  text($('wall-location'), `${coords().name || 'Local'}  /  ${zone}`);
  if (forecastHour !== Math.floor(d.getTime()/3600000)) {
    const fc = forecast();
    if (fc && $('daycards').children.length) renderWallForecast(fc);
  }
}

function cells(row, count, markup, empty) {
  if (!count) { text(row, empty); return; }
  if (row.children.length !== count) row.innerHTML = `<button type="button" aria-haspopup="dialog">${markup}</button>`.repeat(count);
}

export function renderWallForecast(fc) {
  forecastHour = Math.floor(Date.now()/3600000);
  const days = fc?.forecast?.daily?.slice(0, 10) || [];
  const row = $('wall-days');
  text($('wall-title'), days.length ? `${days.length}-day forecast` : 'Daily forecast');
  cells(row, days.length, `<b></b><img alt=""><span class="wall-pair"><strong></strong><span></span></span><span class="wall-prob">${glyph('g-rain')}<span></span></span>`, 'Daily forecast unavailable');
  days.forEach((day, i) => {
    const button = row.children[i];
    const date = forecastCalendarDate(fc, day.day_start_local) || new Date(day.day_start_local * 1000);
    const today = day.day_start_local <= Date.now()/1000 && Date.now()/1000 < (days[i+1]?.day_start_local ?? day.day_start_local + 86400);
    const name = today ? 'Today' : date.toLocaleDateString([], {weekday:'short'});
    button.classList.toggle('today', today);
    text(button.firstElementChild, name);
    weatherIcon(button.querySelector('img'),day.icon);
    text(button.querySelector('strong'), degrees(day.air_temp_high));
    text(button.querySelector('.wall-pair span'), degrees(day.air_temp_low));
    text(button.querySelector('.wall-prob span'), percent(day.precip_probability));
    button.lastElementChild.classList.toggle('likely', day.precip_probability >= 30);
    const card = $('daycards').children[i];
    button.setAttribute('aria-label', card?.getAttribute('aria-label') || name);
    button.onclick = () => card?.click();
  });
  const hours = forecastHours(fc, false, 24).slice(0, 8);
  const hourly = $('wall-hours');
  cells(hourly, hours.length, '<time></time><span><img alt=""><b></b></span><span><span></span><span></span></span>', 'Hourly forecast unavailable');
  const clock = settings().clock24;
  const format = new Intl.DateTimeFormat([], {hour:'numeric', ...(clock === 'auto' || !clock ? {} : {hour12:clock === '12'})});
  hours.forEach((h,i) => {
    const button = hourly.children[i], at = new Date(h.time*1000);
    const label = at.getMinutes() || !format.resolvedOptions().hour12 ? timeStr(h.time) : format.format(at);
    text(button.firstElementChild, label);
    weatherIcon(button.querySelector('img'), h.icon);
    text(button.querySelector('b'), degrees(h.air_temperature));
    text(button.lastElementChild.firstElementChild, percent(h.precip_probability));
    text(button.lastElementChild.lastElementChild, wind(h.wind_avg));
    button.setAttribute('aria-label', `${label}, ${h.conditions || 'Conditions unavailable'}, ${degrees(h.air_temperature)}. Rain chance ${percent(h.precip_probability)}, wind ${wind(h.wind_avg)}`);
    button.onclick = () => showHour(h);
  });
}

function showHour(h) {
  const dialog = $('wall-hour-dialog');
  text($('wall-hour-title'), `${new Date(h.time*1000).toLocaleDateString([], {weekday:'long'})} · ${timeStr(h.time)}`);
  text(dialog.querySelector('p'), h.conditions || 'Conditions unavailable');
  const list = dialog.querySelector('dl');
  list.replaceChildren();
  for (const [name, value] of [['Temperature', degrees(h.air_temperature)], ['Feels like', degrees(h.feels_like)],
      ['Rain chance', percent(h.precip_probability)], ['Wind',wind(h.wind_avg)], ['Gusts',wind(h.wind_gust)],
      ['Humidity',percent(h.relative_humidity)], ['Cloud cover',percent(h.cloud_cover)]]) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = name; dd.textContent = value; list.append(dt,dd);
  }
  dialog.showModal();
}
