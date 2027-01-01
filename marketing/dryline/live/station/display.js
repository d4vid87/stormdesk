// Pure view helpers. All provider strings are escaped before interpolation.
// Measurements enter in °C, m/s, mm and hPa. Missing values are never zero.
export const esc = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const valid = Number.isFinite;
export const time = at => {
  const ms = typeof at === 'string' ? Date.parse(at) : at < 1e11 ? at * 1000 : at;
  return valid(ms) && ms > 0 && ms < 8.64e15 ? ms : 0;
};
export const hour = 3600000;
export const glyph = id => `<svg class="icon ${id}" aria-hidden="true" viewBox="0 0 32 32"><use href="#${id}"/></svg>`;
const chances = n => valid(n) && n >= 0 && n <= 100;
const percent = n => chances(n) ? Math.round(n) + '%' : '—';
const chance = n => `<span class="chance ${n >= 20 ? 'wet' : 'dry'}">${glyph('drop')}${percent(n)}</span>`;
const digit = n => `<svg aria-hidden="true" viewBox="0 0 5 7"><use href="#num${n}"/></svg>`;
const pad = n => String(n).padStart(2,'0');

export function calendar(zone, offset, clock24 = 'auto') {
  const twelve = clock24 === '12' || (clock24 !== '24' &&
    new Intl.DateTimeFormat([], {hour:'numeric'}).resolvedOptions().hour12);
  const options = { hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit',
    weekday:'short', hour:'2-digit', minute:'2-digit', second:'2-digit' };
  let formatter, shift = 0, utc = false;
  try {
    if (!zone) throw new RangeError();
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone:zone });
  } catch {
    utc = !valid(offset) || Math.abs(offset) > 840;
    if (!utc) shift = offset * 60000;
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone:'UTC' });
  }
  return ms => {
    const t = {};
    for (const part of formatter.formatToParts(ms + shift)) t[part.type] = part.value;
    const h = twelve ? Number(t.hour) % 12 || 12 : t.hour;
    const am = !twelve ? '' : Number(t.hour) < 12 ? 'AM' : 'PM';
    // Until the first forecast supplies a zone or an offset, identify UTC in
    // each time label. A known zero offset still represents station time.
    const suffix = (twelve ? ' ' + am : '') + (utc ? ' UTC' : '');
    const label = `${h}:${t.minute}${suffix}`;
    const hourLabel = twelve && t.minute === '00' ? h + suffix : label;
    const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(t.month) - 1];
    return { ...t, h, am, utc, date:month + ' ' + Number(t.day), label, hourLabel,
      key:Date.UTC(+t.year,+t.month - 1,+t.day) };
  };
}

export function clock(t) {
  return `<time class="station-clock" datetime="${t.hour}:${t.minute}:${t.second}"
    aria-label="${t.utc ? '' : 'Station time '}${t.label}">
    <span class="face" aria-hidden="true">${[...pad(t.h)].map(digit).join('')}<i></i>${[...t.minute].map(digit).join('')}</span>
    <span class="clock-side" aria-hidden="true"><b>${t.am}</b><span>${t.second}</span></span></time>
    <div class="clock-date">${t.weekday}, ${t.date}${t.utc ? '<small>UTC</small>' : ''}</div>`;
}

export function units(metric, windUnit) {
  const factors = new Map([['km/h',3.6], ['mph',2.236936], ['kt',1.943844], ['m/s',1]]);
  const speed = factors.has(windUnit) ? windUnit : metric ? 'km/h' : 'mph';
  const temp = n => valid(n) ? Math.round(metric ? n : n*1.8 + 32) : null;
  const degrees = n => valid(n) ? temp(n) + '°' : '—';
  const wind = n => {
    if (!valid(n) || n < 0) return '—';
    const value = Math.round(n * factors.get(speed));
    return n > 0 && !value ? '&lt;1' : String(value);
  };
  return {
    temp, degrees, wind, speed, temperature:metric ? 'Celsius' : 'Fahrenheit',
    rain:n => valid(n) && n >= 0 ? (metric ? n : n/25.4).toFixed(2) : '—',
    amount:metric ? 'mm' : 'in',
    pressure:n => valid(n) && n > 0 ? (metric ? Math.round(n) : (n/33.86389).toFixed(2)) : '—',
    barometer:metric ? 'hPa' : 'inHg'
  };
}

function symbol(code) {
  const name = String(code || '').toLowerCase();
  if (!name || name === 'unknown') return 'unknown';
  if (/thunder|storm/.test(name)) return 'storm';
  if (/snow|sleet/.test(name)) return 'snow';
  if (/rain|drizzle/.test(name)) return 'rain';
  if (/fog|haze/.test(name)) return 'fog';
  if (name.includes('wind')) return 'wind';
  const night = name.includes('night');
  if (name.includes('partly')) return night ? 'part-night' : 'part-day';
  if (/clear|sun/.test(name)) return night ? 'moon' : 'sun';
  return 'cloud';
}

function nextHours(feed, now, span) {
  return (feed?.hours || []).filter(h => time(h.at) > now && time(h.at) <= now + span*hour)
    .sort((a,b) => time(a.at) - time(b.at));
}

function peak(hours) {
  return hours.reduce((best, h) => chances(h.chance) && (!best || h.chance > best.chance) ? h : best, null);
}

export function current(s, u, local, now) {
  const r = s.reading || {}, f = s.forecast, observed = time(r.at);
  const today = local(now).key;
  const day = f?.days?.find(d => time(d.at) && local(time(d.at)).key === today);
  const estimate = r.estimated || s.locationOnly;
  const stale = s.stale || !observed || now - observed >= (estimate ? 1800000 : 300000);
  const provider = esc(s.provider || f?.name || 'Station');
  const timestamp = observed ? local(observed) : null;
  const stamp = timestamp ? (timestamp.key === today ? '' : timestamp.date + ' ') + timestamp.label : '';
  const unavailable = s.locationOnly ? 'Forecast unavailable' : 'Station unavailable';
  const status = !s.reading ? `<span class="notice">${unavailable}</span>`
    : estimate ? `<span class="${stale ? 'notice' : 'live'}">${stale ? 'Last ' : ''}Estimate ${stamp}</span>`
    : stale ? `<span class="notice">Last reading · ${stamp || 'Time unknown'}</span>`
    : `<span class="live">${provider} live</span><span class="stamp">${stamp}</span>`;
  const sunrise = time(day?.sunrise), sunset = time(day?.sunset);
  const sun = !f?.stale && sunrise && sunset > sunrise
    ? `${glyph('sun')}<span>Sunrise <b>${local(sunrise).label}</b></span><span>Sunset <b>${local(sunset).label}</b></span>` : '';
  const sky = !r.icon && !sun ? 'neutral'
    : ['storm','rain','cloud'].includes(symbol(r.icon)) ? 'overcast'
    : (sun ? now < sunrise || now >= sunset : String(r.icon).endsWith('night')) ? 'night' : 'day';
  const value = u.temp(r.temp);
  const number = value === null ? '—' : `${value}°`;
  const digits = value === null ? '—' : [...String(value)].map(n => n === '-'
    ? '<span class="minus">−</span>' : digit(n)).join('') +
    '<svg class="degree" viewBox="0 0 4 4" aria-hidden="true"><path fill-rule="evenodd" d="M0 0h4v4H0ZM1 1v2h2V1Z"/></svg>';
  const range = day && valid(day.low) && valid(day.high)
    ? `<span class="sd-range">${esc(f.name)} forecast</span><span class="range">↑ ${u.degrees(day.high)} &nbsp; ↓ ${u.degrees(day.low)}</span>` : '';
  const conditions = `<button type="button" data-action="changeLocation" class="place" title="Change location" aria-haspopup="dialog">${glyph('pin')}${esc(s.name || s.provider || 'Station')}</button>
    <div class="reading"><strong aria-label="${value === null ? 'Temperature unavailable' : value + ' degrees ' + u.temperature}" data-number="${number}">${digits}</strong>
    <div class="summary"><h2>${esc(r.conditions || (s.reading ? '' : unavailable))}</h2>
    ${valid(r.feels) ? `<p>Feels like ${u.degrees(r.feels)}</p>` : ''}${range}</div></div>`;

  const speed = u.wind(r.wind), gust = u.wind(r.gust);
  const calm = r.wind === 0;
  const direction = valid(r.wind) && r.wind > 0 && valid(r.direction) && r.direction >= 0 && r.direction <= 360
    ? Math.round(r.direction) % 360 : null;
  const point = direction === null ? '' : ['N','NE','E','SE','S','SW','W','NW'][Math.round(direction/45)%8];
  const origin = calm ? 'Calm' : point ? `From ${point} ${direction}°` : 'Direction —';
  const unit = (n, label) => n === '—' ? n : `${n} <small>${label}</small>`;
  const dial = `<svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="87" pathLength="360" stroke-dasharray="1 4" stroke-width="6"/>
    <circle cx="100" cy="100" r="85" pathLength="360" stroke-dasharray="1.5 28.5" stroke-width="12"/>
    <text x="100" y="36">N</text><text x="167" y="105">E</text><text x="100" y="175">S</text><text x="33" y="105">W</text>
    ${point ? `<path class="sd-mark" transform="rotate(${direction} 100 100)" d="M90 2H110L100 19Z"/>` : ''}</svg>
    <strong>${speed}</strong><small>${calm ? 'Calm' : speed === '—' ? 'No data' : u.speed}</small>`;
  const oldDay = timestamp && timestamp.key !== today && !timestamp.utc;
  const rain = {
    label:oldDay ? 'Rain ' + timestamp.date : stale || !timestamp || timestamp.utc ? 'Daily rain' : 'Rain today',
    value:unit(u.rain(r.rain),u.amount),
    note:estimate ? 'Estimate' : oldDay || stale ? 'Last reading' : 'Since midnight'
  };
  const best = f?.stale ? null : peak(nextHours(f, now, 24));
  const probability = {
    label:'Peak precip.',
    value:best ? unit(percent(best.chance), local(time(best.at)).hourLabel) : '—',
    note:f?.stale ? 'Forecast stale' : best ? esc(f.name || 'Forecast') + ' · Next 24h' : 'No probability'
  };
  const humidity = {label:'Humidity', value:percent(r.humidity), note:'Relative'};
  const pressure = {label:'Pressure', value:unit(u.pressure(r.pressure),u.barometer), note:'Sea level'};
  const measure = (icon, label, value) => `<div class="measure">${glyph(icon)}<div><dt>${label}</dt><dd>${value}</dd></div></div>`;
  const metrics = measure('wind','Wind',calm ? 'Calm' : `${point} ${unit(speed,u.speed)}`) +
    measure('gust','Gust',unit(gust,u.speed)) + measure('drop',humidity.label,humidity.value) +
    measure('gauge',pressure.label,pressure.value) + measure('umbrella',rain.label,rain.value) +
    measure('rain','Peak precip. · 24h',probability.value);
  return { status, sun, sky, conditions, metrics, dial, origin, provider,
    gust:gust === '—' ? gust : gust + ' ' + u.speed, cells:[rain,probability,humidity,pressure] };
}

// A failed request can retain a non-expired bulletin. It never proves that
// no warnings are active, even when the last known warning has expired.
export function alerts(nws, local, now) {
  const source = nws?.source === 'ECCC' ? 'ECCC' : 'NWS';
  const items = (nws?.alerts || []).filter(item => !time(item.expires) || time(item.expires) > now);
  const checked = time(nws?.checked);
  const failed = nws?.failed || nws?.status === 'stale' || (checked && now - checked > 10 * 60000);
  const alarm = items.some(a => /severe|extreme/i.test(a.severity));
  let label = 'Unavailable';
  if (failed) label = 'Update failed';
  else if (items.length) label = `${items.length} active alert${items.length === 1 ? '' : 's'}`;
  else if (nws?.status === 'clear' && checked) label = 'No active alerts';
  else if (nws?.status === 'pending') label = 'Checking';
  const tone = alarm ? 'danger' : items.length || failed || label === 'Unavailable' ? 'caution' : 'quiet';
  const last = checked && local(checked);
  const detail = `<b>${source === 'NWS' ? 'National Weather Service' : 'Environment and Climate Change Canada'}</b>
    ${last ? `<p>Last checked ${last.date} · ${last.label}</p>` : ''}
    ${failed || label === 'Unavailable' ? '<p>Check official sources for current warnings.</p>' : ''}
    <a href="${source === 'NWS' ? 'https://www.weather.gov/alerts' : 'https://weather.gc.ca/warnings/index_e.html'}" target="_blank" rel="noreferrer">${source} alerts ↗</a>`;
  const banners = items.map(a => {
    const expiry = time(a.expires) && local(time(a.expires));
    const until = expiry ? `Until ${expiry.date} ${expiry.label}` : 'Expiry unknown';
    const key = esc(a.id || `${a.event} ${a.expires}`);
    return `<details class="bulletin ${/severe|extreme/i.test(a.severity) ? 'danger' : 'caution'}" data-key="${key}">
      <summary>${glyph('warning')}<b>${failed ? 'Last reported · ' : ''}${esc(a.event || 'Weather alert')}</b><span>${until}</span></summary>
      <div><h3>${esc(a.headline || a.event)}</h3><p>${[a.office,a.severity,a.area].filter(Boolean).map(esc).join(' · ')}</p>
      ${a.instruction ? `<p class="action">${esc(a.instruction)}</p>` : ''}<p>${esc(a.description)}</p></div></details>`;
  }).join('');
  return { tone, detail, banners, badge:`${glyph(tone === 'quiet' ? 'shield' : 'warning')}${source}<span>${label}</span>` };
}

function plot(values, { rain=false, hourly=false } = {}) {
  const width = 1200, height = hourly ? 68 : 210, pad = hourly ? 10 : 15;
  const samples = values.filter(valid);
  if (!samples.length) return '';
  const low = rain ? 0 : Math.min(...samples), high = Math.max(...samples);
  const step = width / values.length;
  let line = '', fill = '', marks = '', previous = '';
  values.forEach((v,i) => {
    if (!valid(v)) { previous = ''; return; }
    const x = Math.round(step * (i + .5));
    const y = Math.round(pad + (height - 2*pad) * (low === high ? .5 : (high-v)/(high-low)));
    if (rain) {
      const top = v === 0 ? height - 4 : y;
      marks += `<rect x="${Math.round(i*step)+2}" y="${top}" width="${Math.round(step)-4}" height="${height-top}"/>`;
    } else {
      if (previous) {
        line += `M${previous}L${x} ${y}`;
        fill += `M${previous}L${x} ${y}V${height}H${Math.round(step*(i-.5))}Z`;
      }
      previous = `${x} ${y}`;
      marks += `<rect x="${x-4}" y="${y-4}" width="8" height="8"/>`;
    }
  });
  return `<svg aria-hidden="true" class="plot ${rain ? 'rainplot' : 'curve'}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <path d="${fill}" fill="url(#trace)"/><path d="${line}" vector-effect="non-scaling-stroke" stroke="currentColor" stroke-width="2" fill="none"/>
    <g fill="currentColor">${marks}</g></svg>`;
}

export function hourly(feed, u, local, now) {
  const hours = nextHours(feed, now, 12).slice(0,12);
  if (!hours.length) return '';
  const cells = hours.map(h => `<div class="hour" title="${esc(h.conditions || h.icon)}">
    <time>${local(time(h.at)).hourLabel}</time>${glyph(symbol(h.icon))}<b>${u.degrees(h.temp)}</b>${chance(h.chance)}</div>`);
  return cells.join('') + plot(hours.map(h => h.temp), { hourly:true });
}

const utcDate = calendar('UTC');

export function daily(feed, u, local, now) {
  const today = local(now).key;
  const days = new Map();
  for (const d of feed?.days || []) {
    if (!time(d.at) || !valid(d.low) || !valid(d.high) || d.low > d.high) continue;
    const date = local(time(d.at));
    const index = (date.key - today) / (24*hour);
    if (index >= 0 && index < 10 && !days.has(index)) days.set(index, { ...d, date });
  }
  const header = `<h2>${glyph('calendar')}10-day outlook <small>${esc(feed?.name)}</small></h2>`;
  if (!days.size) return header + '<p class="muted">Daily forecast unavailable</p>';
  const lo = Math.min(...Array.from(days.values(),d => d.low));
  const hi = Math.max(...Array.from(days.values(),d => d.high));
  const rows = Array.from({length:10},(_,i) => {
    const d = days.get(i);
    // Step through calendar dates, not 24-hour intervals at a DST boundary.
    const date = d?.date || utcDate(today + i*24*hour);
    const day = `<b>${i === 0 ? 'Today' : date.weekday} <small>${date.date}</small></b>`;
    if (!d) return `<div class="day">${day}<span class="no-day">No forecast</span></div>`;
    const left = hi === lo ? 50 : Math.round(100*(d.low-lo)/(hi-lo));
    const right = hi === lo ? 50 : Math.round(100*(hi-d.high)/(hi-lo));
    return `<div class="day">${day}<span class="condition" title="${esc(d.conditions)}">${glyph(symbol(d.icon))}<span>${esc(d.conditions)}</span></span>
      ${chance(d.chance)}<div class="temps"><span>${u.degrees(d.low)}</span><i><i style="left:${left}%;right:${right}%"></i></i><b>${u.degrees(d.high)}</b></div></div>`;
  });
  return header + '<div class="day-head"><span>Date</span><span>Conditions</span><span>Rain</span><span>Low / High</span></div>' + rows.join('');
}

export function comparison(feeds, u, now) {
  const rows = feeds.map(f => {
    const hours = nextHours(f,now,24), temps = hours.map(t => t.temp).filter(valid);
    const partial = temps.length < 24 ? `<sup title="${temps.length} available hours">*</sup>` : '';
    return `<tr><th scope="row">${esc(f.name)}${partial}${f.stale ? ' (stale)' : ''}</th>${temps.length ?
      `<td>${u.degrees(Math.min(...temps))}</td><td>${u.degrees(Math.max(...temps))}</td><td>${percent(peak(hours)?.chance)}</td>`
      : '<td colspan="3">Unavailable</td>'}</tr>`;
  });
  return `<h2>${glyph('stack')}Models <small>Next 24h</small></h2>
    <table><thead><tr><th>Model</th><th>Low</th><th>High</th><th>Peak rain</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    ${feeds.length < 2 ? '<p class="muted">Comparison models unavailable</p>' : ''}`;
}

// Rain samples are interval totals. Temperature and wind are means. Missing
// intervals remain null so the plot has gaps even when a provider goes down.
export function history(samples, kind, span, u, local, now) {
  const week = span === 'week', count = week ? 56 : 48;
  const step = week ? 3 * hour : hour / 2;
  const start = now - count*step;
  const rain = kind === 'rain', wind = kind === 'wind';
  const bins = Array.from({length:count}, () => ({n:0,total:0}));
  for (const row of samples) {
    const i = Math.ceil((time(row.at)-start)/step)-1;
    const v = row[kind];
    if (!bins[i] || !valid(v) || (rain || wind) && v < 0) continue;
    bins[i].n++;
    bins[i].total += v;
  }
  const values = bins.map(b => b.n ? b.total / (rain ? 1 : b.n) : null);
  const available = values.filter(valid);
  const format = v => rain ? u.rain(v) + ' ' + u.amount : wind ? u.wind(v) + ' ' + u.speed : u.degrees(v);
  const tips = values.map((v,i) => {
    const date = local(start+(i+1)*step);
    const value = valid(v) ? format(v).replace('&lt;', '<') : 'No observation';
    return `${date.weekday} ${date.label} · ${value}`;
  });
  const stats = rain ? `<span>Recorded <b>${format(available.reduce((a,b)=>a+b,0))}</b></span>`
    : `<span>Low <b>${format(Math.min(...available))}</b></span><span>High <b>${format(Math.max(...available))}</b></span>`;
  const ticks = week ? ['7d ago','5d','3d','1d','Now'] : ['−24h','−18h','−12h','−6h','Now'];
  return {
    svg:plot(values, { rain }), tips,
    summary:available.length ? `<div class="axis">${ticks.map(t=>`<span>${t}</span>`).join('')}</div>
      <div class="hist-stats">${stats}${available.length < count ? '<span class="partial">Partial</span>' : ''}</div>
      <small class="muted">${week ? '3-hour' : '30-minute'} ${rain ? 'totals' : 'averages'}</small>`
      : '<p class="muted">No observations in this interval.</p>'
  };
}
