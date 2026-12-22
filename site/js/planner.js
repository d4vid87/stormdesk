// Weather planner uses the same feed, units, readings and detail views as the classic desk.
import { settings, saveSettings, U, num } from './app.js';
import { forecast, cacheContext } from './desk.js';
import { forecastCalendarDate } from './forecast-insights.js';

const $ = id => document.getElementById(id);
const finite = Number.isFinite;
const temperature = t => finite(t) ? num(t) + '°' : '—';
const wind = w => finite(w) ? num(w) : '—';
const probability = p => finite(p) ? num(p) + '%' : '—';
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const formatDate = (date, options) => date.toLocaleDateString('en-US', options);

const readingShapes={
  rain:`<path d="M7 20a5.5 5.5 0 0 1-.1-11 8.5 8.5 0 0 1 16.6 1 5 5 0 1 1 1 10Z"/>
    <g class="drops"><path d="M10 23l-1.5 4"/><path d="M17 23l-1.5 4"/><path d="M24 23l-1.5 4"/></g>`,
  bolt:'<path d="M19 2 5 18h10l-2 12 14-17H17Z"/><path class="charge" d="M19 2 5 18h10l-2 12 14-17H17Z" fill="currentColor" stroke="none"/>',
  wind:`<path class="breeze" d="M5 11h10a4 4 0 1 0-4-4"/><path d="M2 16h23a4 4 0 1 0-4-4"/>
    <path class="breeze" d="M6 21h11a4 4 0 1 1-4 4"/>`,
  thermo:`<path d="M9 17.5V7a4 4 0 0 1 8 0v10.5a7 7 0 1 1-8 0ZM21 6h5m-5 5h3m-3 5h5"/>
    <path class="column" d="M13 23V10" stroke-width="2.6"/><circle cx="13" cy="23" r="2.5" fill="currentColor"/>`,
  sun:`<circle cx="16" cy="16" r="7" fill="currentColor" fill-opacity=".18"/>
    <path class="rays" d="M16 2v4m0 20v4M2 16h4m20 0h4M6 6l3 3m14 14 3 3M6 26l3-3M23 9l3-3"/>`,
  dial:`<path d="M5 25a13 13 0 1 1 22 0ZM6.5 18h2M9 11l1.5 1.5M16 8v2m7 1-1.5 1.5m2 5.5h2"/>
    <path class="needle" d="M16 21l4-8" stroke-width="2.2"/><circle cx="16" cy="21" r="1.6" fill="currentColor"/>`,
  drop:`<path d="M16 2C12 8 6 14 6 19a10 10 0 1 0 20 0c0-5-6-11-10-17Z"/>
    <path class="water" d="M10 19q3-3 6 0t6 0a6 6 0 0 1-12 0Z" fill="currentColor" fill-opacity=".42" stroke="none"/>`,
  leaf:`<path d="M7 24C-2 7 17 8 27 3q1 8-2 13M7 24q4 2 8 1M3 29l16-16"/>
    <path class="dew" d="M23 18q-4 5-4 7a4 4 0 0 0 8 0q0-2-4-7Z" fill="currentColor" fill-opacity=".3"/>`
};

const svg = (content, size = 24, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 ${size} ${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`;
const chevron = svg('<path d="m9 5 7 7-7 7"/>');
const droplet = svg('<path d="M12 2 6 11a7 7 0 1 0 12 0Z"/>');
const breeze = svg('<path d="M3 8h8a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3"/>');
const sun = '<path fill="currentColor" d="M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>';
const moon = '<path fill="currentColor" d="M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z"/>';
function weather(key) {
  if (!key || typeof key !== 'string') return svg('', 46, 'pl-wx');
  const disk = key.includes('night') ? moon : sun;
  const parts = [];
  if (key === 'windy') parts.push(`<g transform="translate(2 1) scale(1.35)">${readingShapes.wind}</g>`);
  else if (key.startsWith('clear')) parts.push(`<g transform="translate(5 5) scale(1.55)">${disk}</g>`);
  else {
    if (key.includes('partly') || key.includes('possibly')) parts.push(`<g transform="translate(2 1) scale(1.25)">${disk}</g>`);
    parts.push('<path class="pl-cloud" transform="translate(5 3) scale(1.58 1.45)" d="M5 19a4.5 4.5 0 0 1-.4-9 6.4 6.4 0 0 1 12.7 1A4 4 0 1 1 19 19Z"/>');
    if (/rain|thunder|sleet/.test(key)) parts.push('<path stroke-width="2.5" d="M16 34l-2 5m17-5-2 5"/>');
    if (key.includes('thunder')) parts.push('<path fill="currentColor" transform="translate(15 26) scale(.65)" d="M14 2 4 14h7l-1 8 10-13h-7Z"/>');
    else if (key.includes('rain')) parts.push('<path stroke-width="2.5" d="M24 34l-3 7"/>');
    else if (/snow|sleet/.test(key)) parts.push('<path stroke-width="2.7" d="M18 35v.5m5 4v.5m4-6v.5"/>');
    else if (key.includes('fog')) parts.push('<path stroke-width="2.4" d="M8 34h30M12 39h21"/>');
  }
  return svg(parts.join(''), 46, 'pl-wx');
}

const forecastLayout = `
  <section class="pl-panel pl-list" aria-labelledby="planner-heading">
    <div class="pl-heading">
      <h2 id="planner-heading">10-day forecast</h2>
      <button id="planner-compare" type="button" aria-haspopup="dialog">Compare models ↗</button>
      <button id="planner-changes" type="button" aria-haspopup="dialog">Changes &amp; normals ↗</button>
    </div>
    <div class="pl-row pl-caption" aria-hidden="true">
      <span>Date</span><span>Outlook</span><span id="planner-scale"></span><span>Rain</span><span>Wind</span><span></span>
    </div>
    <div id="planner-days"></div>
    <p id="planner-empty">Waiting for forecast</p>
  </section>
  <section class="pl-panel pl-detail" aria-labelledby="planner-title">
    <div class="pl-heading">
      <div aria-live="polite"><span id="planner-label"></span><h2 id="planner-title"></h2></div>
      <button id="planner-previous" type="button" aria-label="Previous day">${chevron}</button>
      <button id="planner-next" type="button" aria-label="Next day">${chevron}</button>
    </div>
    <button type="button" id="planner-summary" aria-label="Open full day details" aria-haspopup="dialog">
      <span id="planner-icon"></span>
      <span><span id="planner-range"></span><span id="planner-conditions"></span></span>
      <span id="planner-outlook"></span>
    </button>
    <div class="pl-hour pl-caption" aria-hidden="true">
      <span>Time</span><span>Temp.</span><span>Feels</span><span>Rain</span><span>Wind</span><span>Gusts</span>
    </div>
    <div id="planner-hours"></div>
    <p id="planner-empty-hours"></p>
    <div class="pl-foot"><span id="planner-source"></span><button type="button" id="planner-all">All hours</button></div>
    <div class="pl-foot"><span id="planner-zone"></span><button type="button" id="planner-chart" aria-expanded="false" aria-controls="forecast-hourly">Hourly outlook</button></div>
  </section>`;

// Use local day boundaries supplied by the provider, including short or long DST days.
function forecastDays(fc) {
  const daily = (fc?.forecast?.daily || []).filter(d => finite(d?.day_start_local));
  const hourly = (fc?.forecast?.hourly || []).filter(h => finite(h?.time));
  const now = Date.now()/1000;
  const today = forecastCalendarDate(fc, now) || new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  return daily.slice(0,10).map((day,i) => {
    const start = day.day_start_local;
    const date = forecastCalendarDate(fc, start) || new Date(start * 1000);
    const end = daily[i + 1]?.day_start_local;
    const hours = hourly.filter(h => h.time >= start && (end ? h.time < end
      : (forecastCalendarDate(fc,h.time) || new Date(h.time * 1000)).toDateString() === date.toDateString()));
    const winds = hours.map(h => h.wind_avg).filter(finite);
    return {
      day, date, hours, wind: day.wind_avg ?? (winds.length ? Math.max(...winds) : null),
      name: formatDate(date,{weekday:'short'}),
      relative: date.toDateString() === today.toDateString() ? 'Today' :
        date.toDateString() === tomorrow.toDateString() ? 'Tomorrow' : '',
      short:formatDate(date,{month:'short',day:'numeric'}),
      long:formatDate(date,{weekday:'long',month:'long',day:'numeric'})
    };
  });
}

function dayRow({day,name,relative,short,wind:speed}, index, min, span) {
  const {air_temp_low:low,air_temp_high:high,precip_probability:rain} = day;
  const bar = finite(low) && finite(high) ?
    `<i style="left:${(low-min)*100/span}%;width:${Math.max(0,high-low)*100/span}%"></i>` : '';
  return `<button type="button" data-day="${index}" class="pl-row" aria-controls="planner-title planner-hours">
    <span class="pl-date"><b>${relative === 'Today' ? relative : name}</b>${short}</span>
    <span class="pl-description">${weather(day.icon)}<span>${escape(day.conditions || 'Unavailable')}</span></span>
    <span class="pl-range"><span>${temperature(low)}</span><span class="pl-bar">${bar}</span><b>${temperature(high)}</b></span>
    <span class="pl-chance ${rain > 0 ? 'pl-wet' : ''}">${droplet}${probability(rain)}</span>
    <span>${wind(speed)} <small>${escape(U.wind())}</small></span>${chevron}
  </button>`;
}

function stationClock(fc) {
  const clock = settings().clock24;
  const format = {hour:'numeric',minute:'2-digit', ...(clock && clock !== 'auto' ? {hour12:clock==='12'} : {})};
  let offset = 0, zone = fc.timezone;
  try {
    if (zone) new Intl.DateTimeFormat('en-US',{timeZone:zone});
  } catch { zone = null; }
  if (!zone && finite(fc.utc_offset_seconds)) { offset = fc.utc_offset_seconds; zone = 'UTC'; }
  const formatter = new Intl.DateTimeFormat('en-US', {...format,timeZone:zone || undefined,timeZoneName:'short'});
  return time => {
    const parts = formatter.formatToParts((time+offset)*1000);
    const label = parts.filter(p => p.type !== 'timeZoneName').map(p=>p.value).join('').trim();
    const zoneLabel = offset ? 'Local forecast time' : parts.find(p=>p.type==='timeZoneName')?.value;
    return {label,zone:zoneLabel};
  };
}

function hourRow(h,i,label) {
  const rain = h.precip_probability;
  return `<button type="button" class="pl-hour" data-hour="${i}" aria-haspopup="dialog">
    <span>${escape(label)}</span><span>${weather(h.icon)}<b>${temperature(h.air_temperature)}</b></span>
    <span>${temperature(h.feels_like)}</span><span class="${rain > 0 ? 'pl-wet' : ''}">${probability(rain)}</span>
    <span>${wind(h.wind_avg)}</span><span>${wind(h.wind_gust)}</span>
  </button>`;
}

function provider(fc) {
  const source = fc?._forecastSource || fc?._provider || 'Forecast';
  return ({gfs_seamless:'GFS',ecmwf_ifs025:'ECMWF',icon_seamless:'ICON',gem_seamless:'GEM'})[source] || source;
}

function daySource(fc,day) {
  if (day._blend) return 'Station-adjusted · ' + provider(fc) + ' hourly';
  // The feed-wide success message belongs only to dates that actually qualified.
  return fc._blendStatus && !fc._blendStatus.startsWith('Station-adjusted') ? fc._blendStatus : provider(fc) + ' forecast';
}

function modelComparison(fc, {day,long,relative}) {
  const blend = day._blend, source = escape(provider(fc));
  const pair = (low,high) => `<td>${temperature(low)}</td><td>${temperature(high)}</td>`;
  const unit = escape(U.temp());
  const models = blend?.models || [];
  const status = escape(daySource(fc,day));
  const explanation = relative === 'Today' && source === 'Tempest'
    ? 'Today keeps the Tempest range because the day has already started.'
    : fc._blendStatus
      ? 'The blend needs at least three models, each with 25 matched days at this forecast lead over the past 30 days. Dates without enough coverage keep the Tempest range.'
      : 'The blend is available for the primary Tempest station with the automatic provider and enough recorded history.';
  return `<p>${long} · ${fc._cached ? 'Saved · ' : ''}${status}</p>
    <table><thead><tr><th>Daily forecast</th><th>Low ${unit}</th><th>High ${unit}</th></tr></thead>
    <tbody>${blend ? `<tr><th>Station-adjusted blend</th>${pair(blend.low, blend.high)}</tr>` : ''}
    <tr><th>${source}</th>${pair(blend ? blend.originalLow : day.air_temp_low,blend ? blend.originalHigh : day.air_temp_high)}</tr></tbody></table>
    ${blend ? `<p>Based on at least ${num(blend.days)} matched days at this station. ${blend.run ? 'Model run ' + escape(blend.run) + ' at 12 UTC.' : ''}</p>
      <table><thead><tr><th>Model</th><th>Low</th><th>High</th><th>Adjusted low</th><th>Adjusted high</th></tr></thead>
      <tbody>${models.map(model => `<tr><th>${escape(model.name)}</th>${pair(model.low,model.high)}${pair(model.adjustedLow,model.adjustedHigh)}</tr>`).join('')}</tbody></table>
      <p>StormDesk adjusts each model using the median difference between its forecasts and your station’s highs and lows at the same lead time. The blend takes the median of those adjusted forecasts. It updates as more complete days are recorded.</p>
      <p>Archived model runs from <a href="https://open-meteo.com/en/docs/single-runs-api" rel="noopener noreferrer" target="_blank">Open-Meteo ↗</a>.</p>`
      : `<p>Showing ${source} daily highs and lows for this date. ${explanation}</p>`}
    <p>Hourly values come directly from ${source}. They may differ from the daily range. Each date runs from local midnight to midnight.</p>`;
}


export function initPlanner() {
  const desk = $('desk'), head = $('observatory-heading');
  const planner = document.createElement('div');
  planner.id = 'planner';
  planner.innerHTML = forecastLayout;
  $('observatory-grid').append(planner);
  const dialog = document.createElement('dialog');
  dialog.id = 'planner-dialog';
  dialog.setAttribute('aria-labelledby','planner-dialog-title');
  dialog.innerHTML = '<form method="dialog"><button aria-label="Close">×</button></form><h2 id="planner-dialog-title"></h2><div></div>';
  document.body.append(dialog);
  function open(title,contents) {
    $('planner-dialog-title').textContent = title;
    dialog.lastElementChild.innerHTML = contents;
    dialog.showModal();
  }
  const layout = document.createElement('label');
  layout.className = 'customize-field pl-choice';
  layout.innerHTML = '<span>Forecast layout</span><select id="planner-layout"><option value="planner">Planner</option><option value="classic">Classic</option></select><small hidden>Restore default layout to use Planner with the standard panel and header order.</small>';
  $('customize-layout').prepend(layout);
  $('planner-layout').onchange = e => saveSettings({deskPlanner:e.target.value === 'planner'});

  const place = head.querySelector('.observatory-place');
  place.insertAdjacentHTML('beforeend','<span class="pl-trail">/ &nbsp; Forecast planner</span><strong id="planner-month"></strong>');
  const clock = document.createElement('div');
  clock.id = 'planner-clock';
  clock.setAttribute('role','timer');
  clock.setAttribute('aria-live','off');
  clock.innerHTML = '<b></b><small></small>';
  const syncClock = () => {
    const time = $('clock-time').textContent;
    if (clock.firstChild.textContent !== time) clock.firstChild.textContent = time;
    const zone = $('clock-zone').textContent;
    if (clock.title !== zone) { clock.lastChild.textContent = zone.split(' · ').pop(); clock.title = zone; }
  };
  const clockObserver = new MutationObserver(syncClock);
  const wall = $('wall-enter'), wallHome = wall.parentElement;
  const controls = desk.querySelector('.gauge-style-control');
  const radar = document.createElement('button');
  radar.id = 'planner-radar'; radar.type = 'button';
  radar.innerHTML = head.querySelector('[data-weather-view="radar"]').innerHTML;
  radar.title = 'Local radar'; radar.setAttribute('aria-label','Local radar');
  radar.onclick = () => saveSettings({deskRadar:true});
  controls.prepend(radar);
  const pause = document.createElement('button');
  pause.id = 'planner-motion'; pause.type = 'button';
  function setPaused(paused) {
    desk.classList.toggle('pl-paused', paused);
    pause.innerHTML = svg(paused ? '<path d="M7 4v16l13-8Z" fill="currentColor"/>' : '<path d="M8 6v12m8-12v12" stroke-width="3"/>');
    pause.title = paused ? 'Resume icon motion' : 'Pause icon motion';
    pause.setAttribute('aria-label',pause.title);
  }
  setPaused(false);
  pause.onclick = () => setPaused(!desk.classList.contains('pl-paused'));
  desk.querySelector('.fd-gauge-title').append(pause);
  for (const [id,shape] of Object.entries({rain:'rain',ltg:'bolt',wind:'wind',wbgt:'thermo',uv:'sun',press:'dial',hum:'drop',dew:'leaf'})) {
    $('g-'+id).parentElement.insertAdjacentHTML('beforeend',svg(readingShapes[shape],32,'reading-glyph'));
  }

  let fc, days = [], index = 0, allHours = false, context, clockAt;
  const selected = () => days[index];
  const showDay = next => {
    index = next;
    const item = selected();
    for (const row of $('planner-days').children) row.setAttribute('aria-pressed',String(Number(row.dataset.day) === index));
    $('planner-next').disabled = index >= days.length - 1;
    $('planner-previous').disabled = index <= 0;
    $('planner-compare').disabled = !item;
    $('planner-empty').hidden = !!item;
    $('planner-title').textContent = item?.long || '';
    if (!item) {
      $('planner-hours').replaceChildren();
      for (const id of ['planner-label','planner-icon','planner-range','planner-conditions','planner-outlook','planner-zone','planner-source']) $(id).replaceChildren();
      $('planner-empty-hours').textContent = 'Hourly forecast unavailable';
      $('planner-all').hidden = $('planner-summary').hidden = true;
      return;
    }
    $('planner-summary').hidden = false;
    const {day,hours,wind:speed} = item;
    $('planner-label').textContent = item.relative || item.name;
    $('planner-icon').innerHTML = weather(day.icon);
    $('planner-range').innerHTML = `<b>${temperature(day.air_temp_high)}</b> / ${temperature(day.air_temp_low)}`;
    $('planner-conditions').textContent = day.conditions || 'Unavailable';
    $('planner-outlook').innerHTML = `<span class="${day.precip_probability > 0 ? 'pl-wet' : ''}">${droplet}${probability(day.precip_probability)}</span><span>${breeze}${wind(speed)} ${escape(U.wind())}</span>`;
    const source = provider(fc);
    const status = daySource(fc,day);
    $('planner-source').textContent = (fc._cached ? 'Saved · ' : '') + status;
    $('planner-source').title = day._blend ? `${day._blend.days} matched days minimum` : fc._forecastFallback || status;
    const times = hours.map(h => clockAt(h.time));
    const zones = [...new Set(times.map(t => t.zone))];
    const step = allHours || hours.length <= 8 ? 1 : 3;
    $('planner-hours').innerHTML = hours.map((h,i) => {
      if (i % step) return '';
      const {label,zone} = times[i];
      return hourRow(h,i,zones.length > 1 ? label + ' ' + zone : label);
    }).join('');
    $('planner-hours').scrollTop = 0;
    $('planner-empty-hours').textContent = hours.length ? '' : `No hourly forecast from ${source} for this date.`;
    $('planner-zone').textContent = hours.length ? `${step === 1 ? 'Hourly' : '3-hour steps'} · ${zones.join(' / ')} · Wind in ${U.wind()}` : '';
    $('planner-all').hidden = hours.length <= 8;
    $('planner-all').textContent = allHours ? '3-hour steps' : 'All hours';
  };
  const render = data => {
    const old = selected()?.day.day_start_local;
    fc = data;
    days = forecastDays(fc);
    const date = days[0]?.date || new Date();
    $('planner-month').textContent = formatDate(date,{month:'long',year:'numeric'});
    $('planner-heading').textContent = days.length && days.length < 10 ? `${days.length}-day forecast` : '10-day forecast';
    $('planner-scale').textContent = 'Low / high ' + U.temp();
    $('planner-empty').textContent = data ? 'No daily forecast available' : 'Waiting for forecast';
    clockAt = fc ? stationClock(fc) : null;
    const temps = days.flatMap(d => [d.day.air_temp_high,d.day.air_temp_low]).filter(finite);
    const min = Math.min(...temps), span = Math.max(1, Math.max(...temps)-min);
    const focused = document.activeElement?.dataset.day;
    $('planner-days').innerHTML = days.map((item,i) => dayRow(item,i,min,span)).join('');
    const previous = days.findIndex(d => d.day.day_start_local === old);
    showDay(previous < 0 ? (days.length > 1 ? 1 : 0) : previous);
    if (focused != null) $('planner-days').children[focused]?.focus({preventScroll:true});
  };
  $('planner-days').onclick = e => {
    const row = e.target.closest('[data-day]');
    if (row) {
      showDay(Number(row.dataset.day));
      if (matchMedia('(max-width:950px)').matches) $('planner-title').closest('section').scrollIntoView({block:'start'});
    }
  };
  $('planner-next').onclick = () => showDay(index+1);
  $('planner-previous').onclick = () => showDay(index-1);
  $('planner-all').onclick = () => { allHours = !allHours; showDay(index); };
  $('planner-compare').onclick = () => open('Compare forecasts',modelComparison(fc, selected()));
  $('planner-changes').onclick = () => $('observatory-forecast').querySelector('.balanced-detail-link')?.click();
  $('planner-summary').onclick = () => {
    const day = selected().day.day_start_local;
    const card = [...$('daycards').children].find(el => Number(el.dataset.dayStart) === day);
    if (card && forecast() === fc) card.click();
    else $('planner-compare').click();
  };
  $('planner-chart').onclick = () => {
    const visible = desk.classList.toggle('pl-chart-open');
    $('planner-chart').setAttribute('aria-expanded',String(visible));
    if (visible) $('forecast-hourly').scrollIntoView({block:'nearest'});
  };
  $('planner-hours').onclick = e => {
    const row = e.target.closest('[data-hour]');
    if (!row) return;
    const {hours,long} = selected();
    const h = hours[Number(row.dataset.hour)];
    const {label,zone} = clockAt(h.time);
    const unit = escape(U.wind());
    open(`${label} ${zone} · ${long}`, `<p>${escape(provider(fc))} hourly · ${escape(h.conditions || 'Conditions unavailable')}</p>
      <div class="pl-hour-hero">${weather(h.icon)}${temperature(h.air_temperature)}</div>
      <table><tbody><tr><th>Feels like</th><td>${temperature(h.feels_like)}</td></tr>
      <tr><th>Rain chance</th><td>${probability(h.precip_probability)}</td></tr>
      <tr><th>Wind</th><td>${wind(h.wind_avg)} ${unit}</td></tr>
      <tr><th>Gusts</th><td>${wind(h.wind_gust)} ${unit}</td></tr>
      <tr><th>Humidity</th><td>${probability(h.relative_humidity)}</td></tr>
      <tr><th>UV index</th><td>${finite(h.uv) ? num(h.uv) : '—'}</td></tr></tbody></table>`);
  };

  const sync = () => {
    const s = settings();
    const custom = desk.matches('.desk-panels-custom,.desk-header-custom');
    const enabled = s.deskPlanner !== false && desk.classList.contains('outlook-view') && !custom
      && !document.body.classList.contains('wall-mode');
    const active = enabled && desk.classList.contains('active');
    const header = document.querySelector('body > header');
    $('planner-layout').value = s.deskPlanner === false ? 'classic' : 'planner';
    layout.lastElementChild.hidden = !custom || s.deskPlanner === false;
    desk.classList.toggle('planner-view', enabled);
    desk.classList.toggle('pl-line-icons', enabled && (!s.gaugeStyle || s.gaugeStyle === 'orbit'));
    document.body.classList.toggle('planner-open',active);
    document.body.classList.toggle('planner-yellow',active && !s.accent);
    if (active && wall.parentElement !== header) {
      header.append(clock,wall);
      clockObserver.observe(head.querySelector('.observatory-clock'),{childList:true,subtree:true,characterData:true});
      syncClock();
    }
    if (!active && wall.parentElement === header) { clockObserver.disconnect(); clock.remove(); wallHome.append(wall); }
    if (!active) dialog.close();
    const next = cacheContext('forecast');
    if (context !== next) { context = next; allHours = false; render(forecast()); }
  };
  new MutationObserver(sync).observe(desk,{attributes:true,attributeFilter:['class']});
  window.addEventListener('wd:desk-motion',sync);
  window.addEventListener('wd:forecast',e => render(e.detail));
  window.addEventListener('wd:settings',e => {
    dialog.close();
    sync();
    if (Object.hasOwn(e.detail || {}, 'clock24') && fc) render(fc);
  });
  sync();
}
