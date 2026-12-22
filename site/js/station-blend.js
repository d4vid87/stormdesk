// Each UTC cycle is reduced once to station-local daily extrema in °F. Only
// these pairs survive in browser storage. Never send station history to a model.
const DAY = 86400, WINDOW = 30, MIN_DAYS = 25, MIN_MODELS = 3, LEADS = 10;
const models = {
  ncep_nbm_conus: 'NOAA NBM', gfs_seamless: 'GFS', ecmwf_ifs025: 'ECMWF 0.25°',
  gem_seamless: 'GEM', icon_seamless: 'ICON', ecmwf_ifs: 'ECMWF IFS',
  ecmwf_aifs025_single: 'ECMWF AIFS', ukmo_global_deterministic_10km: 'UK Met Office',
};
export const blendModels = Object.keys(models);
export const isoDay = day => new Date(day * DAY * 1000).toISOString().slice(0, 10);
const temperature = n => Number.isFinite(n) && n >= -150 && n <= 150;
const pair = v => Array.isArray(v) && v.length === 2 && v.every(temperature) && v[0] >= v[1];
function median(values) {
  values.sort((a, b) => a - b);
  const i = Math.floor(values.length / 2);
  return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
}

// Day numbers represent civil dates, not 24-hour increments from local midnight.
export function stationDay(timeZone) {
  const clock = new Intl.DateTimeFormat('en-US', { timeZone, year:'numeric', month:'numeric', day:'numeric' });
  const starts = new Map();
  const date = seconds => {
    const parts = Object.fromEntries(clock.formatToParts(seconds*1000).map(p => [p.type,p.value]));
    return Date.UTC(+parts.year, +parts.month-1, +parts.day) / 86400000;
  };
  function start(day) {
    if (!starts.has(day)) {
      let lo = day*DAY - DAY, hi = day*DAY + DAY;
      while (hi - lo > 1) {
        const middle = Math.floor((lo + hi) / 2);
        if (date(middle) < day) lo = middle;
        else hi = middle;
      }
      starts.set(day, hi);
    }
    return starts.get(day);
  }
  return { date, start };
}

export function observationRange(records, start, end) {
  const slots = new Set();
  let high = -Infinity, low = Infinity;
  for (const row of records) {
    const t = row?.[0], c = row?.[7];
    if (!Number.isFinite(t) || t < start || t >= end || !Number.isFinite(c)) continue;
    const f = c * 1.8 + 32;
    if (!temperature(f)) continue;
    high = Math.max(high, f); low = Math.min(low, f);
    slots.add(Math.floor((t-start) / 300));
  }
  const count = (end-start)/300;
  if (count < 276 || count > 300 || slots.size < count*.95) return null;
  let gap=0;
  for (let i=0; i<count; i++) {
    gap = slots.has(i) ? 0 : gap+1;
    if (gap > 2) return null;
  }
  return [high,low];
}

export function modelRanges(data, run, calendar) {
  const hourly=data?.hourly, times=hourly?.time, first=run*DAY+43200;
  if (data?.hourly_units?.time !== 'unixtime' || !Array.isArray(times) || times[0] !== first
    || !times.every((t,i)=>t === first + i*3600)) throw Error('Missing or mismatched forecast cycle');
  const result={};
  for (let lead=1;lead<=LEADS;lead++) {
    const a=Math.ceil((calendar.start(run+lead)-first)/3600);
    const b=Math.ceil((calendar.start(run+lead+1)-first)/3600);
    if (a<0 || b>times.length || b-a<23 || b-a>25) continue;
    const day={};
    for (const id of blendModels) {
      const field='temperature_2m_'+id;
      if (data.hourly_units[field] !== '°F' || !Array.isArray(hourly[field])) continue;
      const values=hourly[field].slice(a,b);
      if (values.length === b-a && values.every(temperature)) day[id]=[Math.max(...values),Math.min(...values)];
    }
    if (Object.keys(day).length) result[lead]=day;
  }
  if (!Object.keys(result).length) throw Error('Forecast cycle has no complete days');
  return result;
}

export function adjustedDays(daily, history, calendar, run, metric) {
  const convert = f => metric ? (f-32)/1.8 : f;
  return daily.map((day,index)=>{
    if (!index || !Number.isFinite(day.day_start_local)) return day;
    const lead=calendar.date(day.day_start_local)-run;
    const forecast=history.runs[run]?.[lead];
    if (!forecast || lead<1 || lead>LEADS) return day;
    const qualified=[];
    for (const id of blendModels) {
      const target=forecast[id];
      if (!pair(target)) continue;
      const high=[], low=[];
      // Compare only earlier forecasts at the SAME lead. No observation from
      // the run date or later can influence this estimate.
      for (let t=run-WINDOW;t<run;t++) {
        const observed=history.observed[t], predicted=history.runs[t-lead]?.[lead]?.[id];
        if (!pair(observed) || !pair(predicted)) continue;
        high.push(observed[0]-predicted[0]); low.push(observed[1]-predicted[1]);
      }
      if (high.length<MIN_DAYS) continue;
      const hi=target[0]+median(high), lo=target[1]+median(low);
      if (!pair([hi,lo])) continue;
      qualified.push({ name:models[id], days:high.length, high:convert(target[0]), low:convert(target[1]),
        adjustedHigh:convert(hi), adjustedLow:convert(lo) });
    }
    if (qualified.length<MIN_MODELS) return day;
    const high=median(qualified.map(m=>m.adjustedHigh)), low=median(qualified.map(m=>m.adjustedLow));
    return { ...day, air_temp_high:high, air_temp_low:low, _blend:{ high,low,
      originalHigh:day.air_temp_high, originalLow:day.air_temp_low, models:qualified,
      days:Math.min(...qualified.map(m=>m.days)), run:isoDay(run) } };
  });
}

export function blendContext(fc, s) {
  if (fc?._forecastSource!=='Tempest' || !fc.timezone || !s.token || s.activePlace
    || (s.stationSource && s.stationSource!=='tempest') || (s.forecastProvider || 'auto')!=='auto'
    || !/^\d+$/.test(s.stationId) || !/^\d+$/.test(s.deviceId)
    || !Number.isFinite(s.lat) || !Number.isFinite(s.lon) || Math.abs(s.lat)>90 || Math.abs(s.lon)>180) return null;
  return 'wd.blend.v1.'+JSON.stringify([s.stationId,s.deviceId,s.lat,s.lon,fc.timezone]);
}

const validMap = value => value && typeof value === 'object' && !Array.isArray(value);
function historyFor(value,run) {
  const history={observed:{},runs:{}};
  for (const field of ['observed','runs']) {
    const map=value?.[field];
    if (!validMap(map)) continue;
    for (let t=run-WINDOW-LEADS;t<=run;t++) {
      // null represents a known gap, distinct from a date never fetched.
      if (map[t]===null || (field==='runs' ? validMap(map[t]) : pair(map[t]))) history[field][t]=map[t];
    }
  }
  return history;
}

function forecastWith(fc, history, calendar, run, metric, status) {
  const daily=adjustedDays(fc.forecast.daily,history,calendar,run,metric);
  const n=daily.filter(day=>day._blend).length;
  return { ...fc, forecast:{...fc.forecast,daily}, _blendStatus:n ? 'Station-adjusted · Tempest hourly' : status };
}

// Use one fixed cycle for a fair comparison. Allow time for model publication.
// A just-published cycle must never block current conditions or hourly detail.
const cycle = now => Math.floor((now-19*3600)/DAY);
export async function learnForecast(fc,s,io) {
  const key=blendContext(fc,s);
  if (!key || !io.valid()) return null;
  const calendar=stationDay(fc.timezone), run=cycle(io.now), history=historyFor(io.read(key),run);
  const metric=s.units==='metric';
  const result = label => forecastWith(fc,history,calendar,run,metric,label);
  if (calendar.date(io.now)!==calendar.date(fc.forecast.daily[0]?.day_start_local)) return null;
  // A cycle initialized on tomorrow's civil date (near the date line) may
  // only be trained against days that have actually ended.
  const until=Math.min(run,calendar.date(io.now));
  let needed=0;
  try {
    for (let end=until;end>run-WINDOW;) {
      if (!io.valid()) return null;
      if (history.observed[end-1]!==undefined) { end--; continue; }
      let from=end-1;
      while (from>run-WINDOW && end-from<4 && history.observed[from-1]===undefined) from--;
      await io.wait(250);
      if (!io.valid()) return null;
      const obs=await io.getObservations(calendar.start(from)-300,calendar.start(end));
      if (!Array.isArray(obs)) throw Error('Station history unavailable');
      for (let day=from;day<end;day++) history.observed[day]=observationRange(obs,calendar.start(day),calendar.start(day+1));
      if (!io.valid()) return null;
      io.write(key,history);
      end=from;
    }
    for (let day=run-WINDOW;day<until;day++) if (pair(history.observed[day])) needed++;
    if (needed < MIN_DAYS) return result('Learning · '+needed+' of '+MIN_DAYS+' complete station days');
    // A cold start may require 41 model cycles. Pace requests, persist each
    // reduced result and resume on a later visit. A warm refresh needs none.
    for (let day=run;day>=run-WINDOW-LEADS;day--) {
      if (!io.valid()) return null;
      if (history.runs[day]!==undefined) continue;
      await io.wait(1450);
      if (!io.valid()) return null;
      try {
        history.runs[day]=modelRanges(await io.getRun(day),day,calendar);
      } catch (err) {
        // One absent model can invalidate the combined request. Skip missing
        // historical cycles only; outages and today's run should be retried.
        if (day===run || !/^400 /.test(err.message)) throw err;
        history.runs[day]=null;
      }
      if (!io.valid()) return null;
      io.write(key,history);
    }
    return result('Learning · Waiting for matched model days');
  } catch {
    return io.valid() ? result('Tempest forecast · Learning data unavailable') : null;
  }
}
