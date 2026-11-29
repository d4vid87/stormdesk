// The Home card and radar ticker share one bulletin reader.
import { coords, settings, setStorm } from './app.js';

const $ = id => document.getElementById(id);
const dialog = $('radar-alert-dialog');
const homeButton = $('home-alert-details'), radarButton = $('radar-banner-details');
const rank = { Extreme: 4, Severe: 3, Moderate: 2, Minor: 1 };
const eventName = p => p.event || 'Weather alert';
const emergency = p => /\bemergency\b/i.test(eventName(p));
const warning = p => /\bwarning\b/i.test(eventName(p));
const kind = p => emergency(p) ? 'Emergency' : warning(p) ? 'Warning'
  : /\bwatch\b/i.test(eventName(p)) ? 'Watch' : /\badvisory\b/i.test(eventName(p)) ? 'Advisory' : 'Weather alert';
const expiry = p => Math.min(Infinity, ...[p.ends, p.expires].map(Date.parse).filter(Number.isFinite));
const dateLabel = time => new Date(time).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const until = p => Number.isFinite(expiry(p)) ? `Until ${dateLabel(expiry(p))}` : 'Expiration unavailable';

let locationRevision = 0;
export const alertRevision = () => locationRevision;

export function alertContext() {
  const { lat, lon } = coords(), s = settings();
  return JSON.stringify([lat, lon, s.activePlace, s.activeStationProfile,
    s.places.find(p => p.id === s.activePlace)?.alertRegion || s.alertRegion]);
}

export function activeAlerts(features, now = Date.now()) {
  return features.filter(feature => {
    const p = feature?.properties;
    return p && (!p.status || p.status === 'Actual') && p.messageType !== 'Cancel' && expiry(p) > now;
  });
}

function prioritize(features) {
  const kindRank = { Emergency: 4, Warning: 3, Watch: 2, Advisory: 1 };
  return [...features].sort(({ properties: a }, { properties: b }) =>
    Number(emergency(b)) - Number(emergency(a)) || (rank[b.severity] || 0) - (rank[a.severity] || 0)
    || (kindRank[kind(b)] || 0) - (kindRank[kind(a)] || 0));
}

function text(id, value) {
  const el = $(id);
  if (el.textContent !== value) el.textContent = value;
  el.hidden = !value;
}

let homeAlerts = null, warnings = [], homeError = '', radarError = '', context = alertContext();
let expiresTimer, opener, renderedDetails = '';

function renderHome() {
  const box = $('hero-alerts'), p = homeAlerts?.[0]?.properties;
  box.hidden = false;
  box.dataset.state = p ? 'active' : homeError ? 'unavailable' : homeAlerts == null ? 'loading' : 'clear';
  box.dataset.severity = p?.severity || '';
  box.dataset.kind = p ? kind(p).toLowerCase() : '';
  const extra = (homeAlerts?.length || 0) - 1;
  text('home-alert-kind', p ? kind(p) + (extra ? ` · +${extra} more` : '') : '');
  text('home-alert-name', p ? eventName(p)
    : homeError || (homeAlerts == null ? 'Checking for weather alerts…' : 'No active watches, warnings or advisories'));
  text('home-alert-meta', p ? [p.areaDesc, until(p)].filter(Boolean).join(' · ') : '');
  const instruction = String(p?.instruction || '').trim().replace(/\s+/g, ' ');
  const excerpt = instruction.length > 170 ? instruction.slice(0, 167).replace(/\s+\S*$/, '') + '…' : instruction;
  const headline = p?.headline && p.headline !== p.event ? p.headline : '';
  text('home-alert-summary', p ? [homeError && 'Last received alert · ' + homeError,
    warning(p) || emergency(p) ? excerpt && 'Official instructions · ' + excerpt : '',
    !excerpt || (!warning(p) && !emergency(p)) ? headline : ''].filter(Boolean).join(' · ') : '');
  const label = extra > 0 ? `Read all ${homeAlerts.length} alerts` : 'Read alert';
  if (homeButton.textContent !== label) homeButton.textContent = label;
  homeButton.hidden = !p;
}

function renderRadar() {
  text('radar-banner-badge', warnings.some(({ properties: p }) => emergency(p)) ? 'EMERGENCY' : warnings.length ? 'WARNING' : 'RADAR');
  text('radar-banner-text', radarError || (warnings.length ? warnings.map(({ properties: p }) =>
    [eventName(p), p.areaDesc, until(p)].filter(Boolean).join(' · ')).join('   ✦   ') : 'No active weather warnings or emergencies'));
  $('radar-banner').classList.toggle('has-warnings', !!warnings.length);
  radarButton.hidden = !warnings.length;
}

function scheduleExpiry() {
  clearTimeout(expiresTimer);
  const next = Math.min(Infinity, ...(homeAlerts || []).map(f => expiry(f.properties)), ...warnings.map(f => expiry(f.properties)));
  if (!Number.isFinite(next)) return;
  expiresTimer = setTimeout(() => {
    if (homeAlerts) {
      homeAlerts = activeAlerts(homeAlerts);
      setStorm(homeAlerts.some(({ properties: p }) => p.severity === 'Severe' || p.severity === 'Extreme'));
    }
    warnings = activeAlerts(warnings);
    renderHome();
    renderRadar();
    if (dialog.open) renderDetails();
    scheduleExpiry();
  }, Math.min(2147483647, Math.max(0, next - Date.now())));
}

export function renderHeroAlerts(features, status = '') {
  homeError = status;
  homeAlerts = features == null ? (status && homeAlerts ? activeAlerts(homeAlerts) : null) : prioritize(activeAlerts(features));
  renderHome();
  if (dialog.open && opener === homeButton) renderDetails();
  scheduleExpiry();
}

function radarPosition({ geometry }) {
  const rings = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const polygon of Array.isArray(rings) ? rings : []) {
    for (const ring of Array.isArray(polygon) ? polygon : []) {
      for (const point of Array.isArray(ring) ? ring : []) {
        if (!Array.isArray(point)) continue;
        const [lon, lat] = point;
        if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) continue;
        west = Math.min(west, lon); east = Math.max(east, lon);
        south = Math.min(south, lat); north = Math.max(north, lat);
      }
    }
  }
  return west === Infinity ? null : { lon: (west + east) / 2, lat: (south + north) / 2 };
}

function element(tag, content, className = '') {
  const node = document.createElement(tag);
  node.textContent = content;
  node.className = className;
  return node;
}

function renderDetails() {
  const fromHome = opener === homeButton;
  const list = $('radar-alert-list');
  const items = activeAlerts(fromHome ? homeAlerts || [] : warnings);
  const status = fromHome ? homeError : radarError;
  const key = JSON.stringify([fromHome, status, items]);
  if (renderedDetails === key) return;
  renderedDetails = key;
  const hadFocus = list.contains(document.activeElement);
  const articles = items.map(feature => {
    const p = feature.properties;
    const article = element('article', '', 'alert-bulletin');
    article.dataset.kind = kind(p).toLowerCase();
    article.append(element('h3', eventName(p)));
    const times = [['Issued', p.sent], ['Effective', p.effective || p.onset]]
      .filter(([, value]) => Number.isFinite(Date.parse(value)))
      .map(([label, value]) => `${label} ${dateLabel(Date.parse(value))}`);
    article.append(element('p', [p.areaDesc, p.senderName, ...times, until(p)].filter(Boolean).join(' · '), 'radar-alert-meta'));
    if (p.headline && p.headline !== p.event) article.append(element('p', p.headline, 'alert-bulletin-headline'));
    if (p.description) article.append(element('p', p.description));
    if (p.instruction) article.append(element('h4', 'Official instructions'), element('p', p.instruction));
    if (!p.description && !p.instruction) article.append(element('p', 'The issuing agency did not include further details.'));
    const area = radarPosition(feature), position = area || coords();
    if (Number.isFinite(position.lat) && Number.isFinite(position.lon)) {
      const radar = element('button', area ? 'Show alert area on radar' : 'Show location on radar', 'alert-radar-action');
      radar.type = 'button';
      radar.onclick = () => {
        opener = null;
        dialog.close();
        window.dispatchEvent(new CustomEvent('wd:radar-focus', { detail: position }));
      };
      article.append(radar);
    }
    return article;
  });
  if (status || !articles.length) articles.unshift(element('p', status
    ? [status, items.length ? 'Showing last received bulletins.' : ''].filter(Boolean).join(' ')
    : 'No active alerts remain for this location.', 'alert-drawer-status'));
  list.replaceChildren(...articles);
  if (hadFocus) dialog.querySelector('form button').focus();
}

function openDetails(event) {
  opener = event.currentTarget;
  dialog.dataset.from = opener === homeButton ? 'home' : 'radar';
  text('radar-alert-title', opener === homeButton ? 'Weather alerts' : 'Weather warnings');
  renderDetails();
  if (!dialog.open) dialog.showModal();
  $('radar-alert-list').scrollTop = 0;
}

homeButton.addEventListener('click', openDetails);
radarButton.addEventListener('click', openDetails);
dialog.addEventListener('close', () => {
  if (opener && !opener.hidden) opener.focus({ preventScroll: true });
  else if (opener === homeButton) $('hero-temp')?.focus({ preventScroll: true });
  else if (opener === radarButton) document.querySelector('[data-section="lab"]')?.focus({ preventScroll: true });
  opener = null;
});

window.addEventListener('wd:alerts', event => {
  warnings = prioritize(activeAlerts(event.detail || [])).filter(({ properties: p }) => warning(p) || emergency(p));
  radarError = '';
  renderRadar();
  if (dialog.open && opener === radarButton) renderDetails();
  scheduleExpiry();
});
window.addEventListener('wd:alerts-error', event => {
  radarError = event.detail || 'Warning feed unavailable · check official sources';
  warnings = [];
  renderRadar();
  if (dialog.open && opener === radarButton) renderDetails();
  scheduleExpiry();
});
window.addEventListener('wd:settings', () => {
  const next = alertContext();
  if (next === context) return;
  context = next;
  locationRevision++;
  if (dialog.open) dialog.close();
  warnings = [];
  radarError = 'Checking for weather warnings…';
  setStorm(false);
  renderHeroAlerts(null);
  renderRadar();
});

if (location.search.includes('radartest')) {
  window.dispatchEvent(new CustomEvent('wd:alerts', { detail: [
    { properties: { event: 'Heat Advisory', severity: 'Moderate' } },
    { properties: { event: 'Tornado Warning', severity: 'Extreme', areaDesc: 'Test county' } },
    { properties: { event: 'Flash Flood Emergency', severity: 'Extreme', areaDesc: 'Test town' } },
  ] }));
  if (warnings.length !== 2 || $('radar-banner-badge').textContent !== 'EMERGENCY'
    || $('radar-banner-details').hidden || !$('radar-banner-text').textContent.startsWith('Flash Flood Emergency'))
    throw new Error('radar: warning filter or priority failed');
  $('radar-banner-details').click();
  if (!$('radar-alert-dialog').open || $('radar-alert-list').children.length !== 2)
    throw new Error('radar: warning details failed');
  $('radar-alert-dialog').close();
  window.dispatchEvent(new CustomEvent('wd:alerts', { detail: [] }));
  if (!$('radar-banner-details').hidden || !$('radar-banner-text').textContent.includes('No active'))
    throw new Error('radar: empty state failed');
  document.documentElement.dataset.radarSelftest = 'ok';
}
