import { settings, U, num, msToWind, windToMs, timeStr, ecoOn } from './app.js';
import { OBS, stationContext } from './api.js';
import { motionLevel } from './motion.js';

const ids = { rain: 'g-rain', wind: 'g-wind', lightning: 'g-ltg' };
const pickupMs = 5 * 0.44704;
const now = () => Date.now() / 1000;
const valid = value => Number.isFinite(value) && value >= 0;
const fresh = (at, age) => Number.isFinite(at) && at <= now() + 5 && at > now() - age;
const selected = () => JSON.stringify([stationContext(), settings().activePlace]);
let context = selected(), rain = null, lightning = null, timer;
const baselines = new Map(), activity = new Map(), pulses = new Map();

function paint(kind, entry) {
  const card = document.querySelector(`#gauges > [data-panel="${ids[kind]}"]`);
  if (!card) return;
  let badge = card.querySelector('.gauge-activity');
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'gauge-activity';
    card.append(badge);
  }
  const text = entry?.label || '';
  if (badge.textContent !== text) badge.textContent = text;
  const title = entry ? timeStr(entry.at) : '';
  if (badge.title !== title) badge.title = title;
  if (card.hasAttribute('data-weather-active') !== !!entry) card.toggleAttribute('data-weather-active', !!entry);
  if (document.body?.classList.contains('wall-mode')) {
    const reading = document.querySelector(`#wall-readings [data-reading="${ids[kind]}"]`);
    if (reading && reading.getAttribute('aria-description') !== (text || null)) {
      if (text) reading.setAttribute('aria-description', text);
      else reading.removeAttribute('aria-description');
    }
  }
  return card;
}

function stopMotion() {
  for (const pulse of pulses.values()) pulse.animation?.cancel();
}

function update() {
  clearTimeout(timer);
  if (document.hidden) return;
  const t = now();
  let next = Infinity;
  for (const kind of Object.keys(ids)) {
    const entry = activity.get(kind);
    if (entry && entry.until <= t) {
      activity.delete(kind);
      if (kind === 'lightning') window.dispatchEvent(new Event('wd:gauge-strike-expired'));
    }
    const active = activity.get(kind);
    if (active && kind === 'lightning') {
      const minutes = Math.max(0, Math.floor((t - active.at) / 60));
      const age = minutes ? `${minutes}m ago` : 'Just now';
      const distance = valid(lightning?.km) ? ` · ${num(lightning.km * (settings().units === 'metric' ? 1 : .621371), 1)} ${U.dist()}` : '';
      active.label = `Strike${distance} · ${age}`;
      next = Math.min(next, active.at + (minutes + 1) * 60);
    }
    if (active && kind === 'wind') active.label = `${active.event} · ${num(msToWind(active.mps))} ${U.wind()}`;
    if (active) next = Math.min(next, active.until);
    paint(kind, active);
  }
  if (Number.isFinite(next)) timer = setTimeout(update, Math.max(1, (next - t) * 1000));
}

function highlight(kind, entry, animate) {
  activity.set(kind, entry);
  if (document.hidden) return;
  update();
  const t = now(), previous = pulses.get(kind);
  if (!animate || document.body?.classList.contains('wall-mode') || t - (previous?.at ?? -Infinity) < 10 || motionLevel() !== 'full' || ecoOn()
      || !document.getElementById('desk')?.classList.contains('active')) return;
  const card = document.querySelector(`#gauges > [data-panel="${ids[kind]}"]`);
  const icon = card?.querySelector('.wx-icon');
  const badge = card?.querySelector('.gauge-activity');
  const target = icon || badge;
  if (!target?.animate) return;
  previous?.animation?.cancel();
  const animation = target.animate([
    { transform: 'scale(1)', opacity: 1 },
    { transform: 'scale(1.15)', opacity: .78, offset: .24 },
    { transform: 'scale(1)', opacity: 1 },
  ], { duration: 2000, easing: 'ease-out' });
  pulses.set(kind, { at: t, animation });
}

function baseline(key, at, value) {
  const old = baselines.get(key);
  if (!valid(value) || at <= (old?.at ?? -Infinity)) return;
  baselines.set(key, { at, value });
  return old ?? null;
}

function wind(key, at, mps, gust = false) {
  const old = baseline(key, at, mps), current = activity.get('wind');
  if (old === undefined) return;
  const sample = baselines.get(key);
  const threshold = windToMs(settings().windGustAlert);
  const comparable = old && fresh(old.at, key === 'rapid' ? 30 : 300);
  const latched = comparable && old.high && old.threshold === threshold;
  sample.threshold = threshold;
  sample.high = threshold > 0 && (mps >= threshold || (latched && mps >= threshold * .8));
  if (!comparable || !fresh(at, 60) || at < (current?.at ?? 0)) return;
  const crossed = threshold > 0 && !latched && old.value < threshold && mps >= threshold;
  if (!crossed && mps - old.value < pickupMs) return;
  highlight('wind', { at, until: at + 60, event: gust ? 'New gust' : 'Wind picked up', mps }, true);
}

function wetReading(at, wet, window) {
  if (rain && (at < rain.at || (at === rain.at && (rain.wet || !wet)))) return;
  const previous = rain;
  const wasWet = previous?.wet && previous.at + previous.window > at;
  rain = { at, wet, window };
  if (wet) {
    highlight('rain', { at, until: at + window, label: 'Rain detected' }, !wasWet && !!previous && fresh(at, 120));
  } else if (wasWet) {
    highlight('rain', { at: previous.at, until: at + 300, label: 'Recent rain' }, false);
  }
}

function rainTotal(key, at, total) {
  const old = baseline(key, at, total);
  if (!old || total <= old.value || !fresh(old.at, 600) || !fresh(at, 120)
      || (rain && rain.at + rain.window > at) || at <= (activity.get('rain')?.at ?? 0)) return;
  highlight('rain', { at, until: at + 300, label: 'New rain reported' }, true);
}

function strike(at, km, interval = 0, animate = true) {
  if (!fresh(at, 1800)) return;
  const last = lightning;
  if (last && interval && !last.interval && at >= last.at && at - interval < last.at) return;
  // A later-delivered strike can give an exact time to a report we already highlighted.
  const enrich = last?.interval && !interval && at <= last.at && at > last.at - last.interval;
  const gainsDistance = last && at === last.at && !valid(last.km) && valid(km);
  if (last && at <= last.at && !enrich && !gainsDistance) return;
  lightning = { at, km, interval };
  highlight('lightning', { at, until: at + 1800, label: 'Strike reported' }, !enrich && !gainsDistance && animate && fresh(at, 120));
}

export const recentGaugeStrike = () => lightning && fresh(lightning.at, 1800) ? lightning : null;

window.addEventListener('wd:ws-obs', ({ detail: o }) => {
  const at = o?.[OBS.time];
  if (settings().activePlace || !fresh(at, 600)) return;
  const interval = Math.min(600, Math.max(60, (o[OBS.reportInterval] || 1) * 60));
  const precipType = o[OBS.precipType];
  if (fresh(at, interval + 60) && (valid(o[OBS.rain]) || valid(precipType))) {
    wetReading(at, precipType === 1 || ((precipType == null || precipType === 0) && o[OBS.rain] > 0), interval + 60);
  }
  rainTotal('tuple-rain', at, o[OBS.dayRain]);
  wind('tuple-wind', at, o[OBS.windAvg]);
  wind('tuple-gust', at, o[OBS.windGust], true);
  // Ignore pre-existing counts from the first report as an arrival animation.
  const prior = baseline('strike-interval', at, o[OBS.strikes]);
  if (o[OBS.strikes] > 0 && fresh(at, interval + 60)) strike(at, o[OBS.strikeDist], interval, !!prior);
});

window.addEventListener('wd:obs', ({ detail: o }) => {
  if (!o || o._cached || settings().activePlace || !fresh(o.timestamp, 600)) return;
  const at = o.timestamp;
  wind('station-wind', at, windToMs(o.wind_avg));
  wind('station-gust', at, windToMs(o.wind_gust), true);
  if (valid(o.precip_accum_local_day)) {
    rainTotal('station-rain', at, o.precip_accum_local_day * (settings().units === 'metric' ? 1 : 25.4));
  }
  if (Number.isFinite(o.lightning_strike_last_epoch) && o.lightning_strike_last_epoch <= at + 5) {
    const km = valid(o.lightning_strike_last_distance) ? o.lightning_strike_last_distance * (settings().units === 'metric' ? 1 : 1.609344) : null;
    const prior = baseline('station-strike', at, o.lightning_strike_last_epoch);
    strike(o.lightning_strike_last_epoch, km, 0, !!prior);
  }
});

window.addEventListener('wd:rapid-wind', ({ detail: [at, mps] }) => {
  if (!settings().activePlace && fresh(at, 15)) wind('rapid', at, mps);
});
window.addEventListener('wd:ws-strike', ({ detail: [at, km] }) => {
  if (!settings().activePlace && fresh(at, 120)) strike(at, km);
});

window.addEventListener('wd:settings', () => {
  const next = selected();
  if (next !== context) {
    context = next;
    rain = lightning = null;
    baselines.clear();
    activity.clear();
    stopMotion();
    pulses.clear();
  }
  if (ecoOn() || motionLevel() !== 'full') stopMotion();
  update();
});
window.addEventListener('wd:motion', () => { if (motionLevel() !== 'full') stopMotion(); });
window.addEventListener('wd:wall-idle', update);
window.addEventListener('wd:section', ({ detail }) => { if (detail !== 'desk') stopMotion(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopMotion();
  update();
});
