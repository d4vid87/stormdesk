// The station view is a reader of the existing dashboard. Only the fields
// projected here cross the display boundary. No settings or raw feed objects do.
import { settings, coords, hasSource, windUnit, WIND_UNITS } from './app.js';
import { OBS, toSeaLevel, stationRevision } from './api.js';
import { forecast as deskForecast, cacheContext } from './desk.js';
import { forecastTime } from './weather-context.js';

const stations = {
  tempest: 'Tempest', ecowitt: 'Ecowitt', ambient: 'Ambient Weather', wu: 'Weather Underground',
  wll: 'Davis WeatherLink Live', awn: 'Ambient Weather Network', lacrosse: 'La Crosse', rtl433: 'rtl_433',
};
const modelNames = {gfs_seamless:'GFS', ecmwf_ifs025:'ECMWF', icon_seamless:'ICON', gem_seamless:'GEM', gfs_hrrr:'HRRR'};
const number = (n, min = -Infinity, max = Infinity) => Number.isFinite(n) && n >= min && n <= max ? n : null;
const text = value => typeof value === 'string' ? value : '';
const epoch = value => number(value, 1, 8640000000000);
const percent = value => number(value, 0, 100);
const list = value => Array.isArray(value) ? value : [];
const now = () => Math.floor(Date.now() / 1000);

// Device tuples arrive in SI, whereas the REST observation, forecast and
// archive views have already been converted to the selected display units.
function fromDisplay() {
  const metric = settings().units === 'metric';
  const factor = WIND_UNITS[windUnit()].fromMs;
  return {
    temp: v => !Number.isFinite(v) ? null : metric ? v : (v - 32) / 1.8,
    wind: v => number(v, 0) === null ? null : v / factor,
    rain: v => number(v, 0) === null ? null : metric ? v : v * 25.4,
    pressure: v => number(v, 0) === null ? null : metric ? v : v / 0.02953,
  };
}

function current(c, at, units, estimated = false) {
  return {
    at, estimated, temp:units.temp(c.air_temperature), feels:units.temp(c.feels_like),
    humidity:percent(c.relative_humidity), wind:units.wind(c.wind_avg), gust:units.wind(c.wind_gust),
    direction:number(c.wind_direction, 0, 360), pressure:units.pressure(c.sea_level_pressure),
    // Never substitute forecast_rain_today or a single report's rainfall.
    rain:estimated ? null : units.rain(c.observed_rain_today ?? c.precip_accum_local_day),
  };
}

function outlook(fc, units) {
  const source = fc._forecastSource || fc.source;
  const name = Object.hasOwn(modelNames, source) ? modelNames[source]
    : source === 'Tempest' ? 'Tempest' : 'Open-Meteo';
  return {
    name, at:epoch(fc._savedAt / 1000) ?? (fc._cached ? null : now()), stale:!!fc._cached,
    hours:list(fc.forecast?.hourly).filter(h => epoch(h?.time)).map(h => ({
      at:h.time, temp:units.temp(h.air_temperature), chance:percent(h.precip_probability), icon:text(h.icon),
    })),
    days:list(fc.forecast?.daily).filter(d => epoch(d?.day_start_local)).map(d => ({
      at:d.day_start_local, low:units.temp(d.air_temp_low), high:units.temp(d.air_temp_high),
      chance:percent(d.precip_probability), conditions:text(d.conditions), icon:text(d.icon),
      sunrise:epoch(d.sunrise), sunset:epoch(d.sunset),
    })),
  };
}

function comparisons(feed, units) {
  const hourly = feed?.hourly;
  const times = list(hourly?.time).map(t => forecastTime(t, feed.utc_offset_seconds));
  const results = [];
  for (const [key,name] of Object.entries(modelNames)) {
    const temps = hourly?.['temperature_2m_' + key];
    if (!Array.isArray(temps)) continue;
    const hours = [];
    times.forEach((at, i) => {
      if (epoch(at)) hours.push({at, temp:units.temp(temps[i]),
        chance:percent(hourly['precipitation_probability_' + key]?.[i]), icon:''});
    });
    if (hours.some(h => h.temp !== null))
      results.push({name, hours, at:epoch(feed._fetchedAt) ?? now(), stale:!!feed._cached});
  }
  return results;
}

// Only a complete local day can provide model extrema. The day boundaries
// belong to the forecast, including 23- and 25-hour transition days.
function modelDays(hours, days) {
  const byTime = new Map(hours.map(h => [h.at,h.temp]));
  const result = [];
  for (let i = 1; i < days.length; i++) {
    const at = days[i-1].at, count = (days[i].at - at) / 3600;
    if (!Number.isInteger(count) || count < 23 || count > 25) continue;
    const values = Array.from({length:count}, (_, n) => byTime.get(at + n*3600));
    if (values.every(Number.isFinite))
      result.push({at, low:Math.min(...values), high:Math.max(...values), chance:null,
        conditions:'', icon:'', sunrise:days[i-1].sunrise, sunset:days[i-1].sunset});
  }
  return result;
}

function bulletin(feature) {
  const p = feature?.properties;
  if (!p || (p.status && p.status !== 'Actual') || p.messageType === 'Cancel') return null;
  const ends = [p.ends,p.expires].map(Date.parse).filter(Number.isFinite);
  const expires = ends.length ? Math.min(...ends) / 1000 : null;
  const event = text(p.event) || 'Weather alert';
  return {id:text(feature.id) || text(p.id) || event + '-' + expires, event,
    expires, severity:text(p.severity), headline:text(p.headline), area:text(p.areaDesc),
    instruction:text(p.instruction), description:text(p.description), office:text(p.senderName)};
}

export function observeStation(onSnapshot) {
  let identity, alertSource, serial = 0, forecast, models, reading, cached, estimate, conditions, icon, zone, offset;
  let checked, failed, alerts, scheduled = false, disposed = false;
  const history = new Map();
  let samples = [];
  function context() {
    const s = settings(), point = coords();
    const source = s.stationSource || 'tempest';
    const away = !!s.activePlace;
    const place = list(s.places).find(p => p.id === s.activePlace);
    const office = (place?.alertRegion || s.alertRegion) === 'CA' ? 'ECCC' : 'NWS';
    // The host also recognizes account-only changes at the same coordinates.
    // Keep its private station identity on the other side of this boundary.
    const key = JSON.stringify([stationRevision(), s.activePlace, point.lat, point.lon]);
    if (key !== identity) {
      serial++;
      identity = key;
      history.clear();
      samples = models = [];
      reading = forecast = estimate = zone = offset = null;
      conditions = icon = '';
      alertSource = null;
    }
    if (alertSource !== office) {
      alertSource = office;
      checked = null;
      failed = false;
      alerts = [];
    }
    // A public viewer may have a station identifier without a personal token.
    const locationOnly = away || (!s.stationSource && !s.stationId && !s.deviceId && !hasSource() && !reading);
    const provider = Object.hasOwn(stations, source) ? stations[source] : 'Local station';
    return {s, source, away, point, provider, locationOnly};
  }

  function observe(row, saved) {
    if (!epoch(row.at) || row.at > now() + 300 || (reading && row.at < reading.at)) return;
    if (reading?.at === row.at) {
      for (const key of Object.keys(row)) row[key] ??= reading[key];
      saved = cached && saved;
    }
    reading = row;
    cached = saved;
  }

  function receiveForecast(fc, ctx) {
    if (!fc || ((fc._forecastSource || fc.source) === 'Tempest'
      && (ctx.source !== 'tempest' || ctx.locationOnly))) return;
    const units = fromDisplay();
    forecast = outlook(fc,units);
    zone = text(fc.timezone) || null;
    offset = number(fc.timezone_offset_minutes, -840, 840) ??
      (Number.isFinite(fc.utc_offset_seconds) ? number(fc.utc_offset_seconds / 60, -840, 840) : null);
    const c = fc.current_conditions || {};
    conditions = text(c.conditions);
    icon = text(c.icon);
    // A local hub can overlay the host payload even without a configured
    // station. Its measurements do not belong to a forecast-only location.
    if (ctx.locationOnly && c._station) return;
    const at = epoch(c.time ?? c.timestamp);
    estimate = at ? current(c, at, units, true) : null;
    if (ctx.locationOnly || !c._station || !c._sources) return;
    // An overlay may contain measurements from several minutes alongside a
    // model estimate. Only count fields from the newest station report.
    const latest = Math.max(...Object.values(c._sources).map(v => v?.at).filter(Number.isFinite));
    const measured = {};
    for (const [field, src] of Object.entries(c._sources)) if (src?.at === latest) measured[field] = c[field];
    observe(current(measured,latest,units), !!fc._cached && (!fc._savedAt || latest <= fc._savedAt / 1000));
  }

  function refresh() {
    if (disposed) return;
    const {s, point, provider, locationOnly} = context(), time = now();
    const row = reading || estimate;
    const active = alerts.filter(a => a.expires == null || a.expires > time);
    const unavailable = failed || (checked != null && time - checked > 600);
    const status = unavailable ? (active.length ? 'stale' : 'unavailable') : checked == null
      ? (point.lat == null || point.lon == null ? 'unavailable' : 'pending') : active.length ? 'active' : 'clear';
    const outlookStale = !forecast || forecast.stale || time - forecast.at > 1800;
    onSnapshot({
      id:'station-' + serial, name:text(point.name) || (locationOnly ? 'Forecast location' : provider),
      provider:locationOnly ? (forecast?.name || 'Forecast') : provider, zone, offset,
      // Leave the default to the screen when it has its own display units.
      metric:s.units === 'metric', clock24:s.clock24,
      windUnit:Object.hasOwn(WIND_UNITS,s.windUnit) ? s.windUnit : '', locationOnly,
      stale:reading ? cached || time - reading.at >= 300 : outlookStale,
      reading:row ? {...row, conditions, icon, feels:row.feels ?? estimate?.feels ?? null} : null,
      forecast:forecast && {...forecast, stale:outlookStale},
      models:models.filter(m => m.name !== forecast?.name).map(m => ({...m, stale:m.stale || time - m.at > 10800,
        days:modelDays(m.hours, forecast?.days || [])})),
      samples, nws:{source:alertSource,status,checked,failed:unavailable,alerts:active},
    });
  }

  function receive({type, detail}) {
    const ctx = context();
    if (type === 'wd:forecast' || (type === 'wd:current' && detail === deskForecast())) receiveForecast(detail,ctx);
    if (type === 'wd:models' && detail?._context === cacheContext('models')) models = comparisons(detail,fromDisplay());
    if (type === 'wd:alerts' && Array.isArray(detail) && detail.every(f => f?.properties)) {
      alerts = detail.map(bulletin).filter(Boolean);
      checked = now();
      failed = false;
    } else if (type === 'wd:alerts-error' || type === 'wd:alerts') failed = true;
    if (!ctx.locationOnly && type === 'wd:obs' && ctx.source === 'tempest' && detail)
      observe(current(detail,detail.timestamp,fromDisplay()), !!detail._cached);
    // A hub-only installation can receive a tuple before it has a saved location.
    if ((!ctx.locationOnly || (!ctx.away && ctx.point.lat == null)) && type === 'wd:ws-obs' && Array.isArray(detail)) {
      const temp = number(detail[OBS.temp]);
      const elevation = ctx.s.elevationM ?? deskForecast()?.elevation;
      observe({at:detail[OBS.time], estimated:false, temp, feels:null, humidity:percent(detail[OBS.rh]),
        wind:number(detail[OBS.windAvg],0), gust:number(detail[OBS.windGust],0),
        direction:number(detail[OBS.windDir],0,360), rain:number(detail[OBS.dayRain],0),
        pressure:number(toSeaLevel(detail[OBS.press],elevation,temp ?? 15),0)}, false);
    }
    if (!ctx.locationOnly && type === 'wd:station-history' && Array.isArray(detail?.rows)) {
      const time = now(), units = fromDisplay(), cutoff = time - (number(detail.hours,1,168) ?? 168) * 3600;
      for (const at of history.keys()) if (at >= cutoff || at < time - 604800) history.delete(at);
      for (const row of detail.rows) {
        const at = epoch(row?.[OBS.time]);
        if (!at || at < time - 604800 || at > time) continue;
        history.set(at,{at, temp:detail.si ? number(row[OBS.temp]) : units.temp(row[OBS.temp]),
          wind:detail.si ? number(row[OBS.windAvg],0) : units.wind(row[OBS.windAvg]),
          rain:detail.si ? number(row[OBS.rain],0) : units.rain(row[OBS.rain])});
      }
      samples = Array.from(history.values()).sort((a,b) => a.at - b.at);
    }
    if (type === 'wd:archive-change') { history.clear(); samples = []; }
    // A single wire tuple can also cause a synchronous Desk overlay event.
    if (!scheduled) queueMicrotask(() => { scheduled = false; refresh(); });
    scheduled = true;
  }
  const events = ['wd:forecast','wd:current','wd:models','wd:alerts','wd:alerts-error','wd:obs','wd:ws-obs',
    'wd:station-history','wd:archive-change','wd:settings','wd:station-minute'];
  for (const name of events) window.addEventListener(name,receive);
  receiveForecast(deskForecast(),context());
  refresh();
  return {refresh, destroy() {
    disposed = true;
    for (const name of events) window.removeEventListener(name,receive);
  }};
}
