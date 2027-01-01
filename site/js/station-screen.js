// Station is the main view of this host. Keep collection, archives,
// notifications, access checks and saved station configurations in one place.
import { FIRST_RUN, settings, configured, hasSource, hasLocation } from './app.js';
import { cacheContext } from './desk.js';
import * as api from './api.js';
import { observeStation } from './station-snapshot.js';
import { mount } from '../station/index.js?v=menus-4155';

const byId = id => document.getElementById(id);

export function initStationScreen({showSection, initialHash, radar, bindAppearance}) {
  const section = byId('station');
  const viewer = window.__WD_PUBLIC || document.body.classList.contains('public');
  const prefix = viewer ? 'stormdesk.public.' : 'stormdesk.';
  const saved = key => {
    try { return localStorage.getItem(prefix + key); } catch { return null; }
  };
  function remember(key, value) {
    try { localStorage.setItem(prefix + key, value); } catch { /* Session only. */ }
  }

  let screen, latest, historyHours = 0, request = 0, lastHistory = '';
  let units = saved('displayUnits'), hostUnits = settings().units;
  function render(snapshot) {
    latest = snapshot;
    if (screen) screen.update(units === 'metric' || units === 'imperial'
      ? { ...snapshot, metric: units === 'metric', windUnit: settings().windUnit || undefined } : snapshot);
  }
  const feed = observeStation(render);

  // Follow the existing History page's archive precedence. An intentional
  // exclusion in a populated archive must not reappear from cloud history.
  async function history(hours) {
    historyHours = hours;
    const s = settings();
    if (s.activePlace || (!s.stationSource && !s.stationId && !s.deviceId) || !(hours === 24 || hours === 168)) return;
    const context = cacheContext('forecast'), revision = api.stationRevision();
    const stamp = revision + '/' + context + '/' + hours + '/' + Math.floor(Date.now() / 300000);
    if (lastHistory === stamp) return;
    const local = api.hasLocalArchive() || !!s.stationSource;
    const cloud = configured() && /^\d+$/.test(s.deviceId);
    if (!local && !cloud) return;
    lastHistory = stamp;
    const serial = ++request;
    const current = () => serial === request && revision === api.stationRevision() && context === cacheContext('forecast');
    const end = Math.floor(Date.now() / 1000);
    try {
      let rows;
      if (local) {
        const archive = await api.localObs(hours, null, end).catch(() => null);
        if (!current()) return;
        rows = archive?.obs;
        if (!rows?.length && cloud) {
          const coverage = await api.archiveCoverage();
          if (!current()) return;
          if (archive && coverage?.count > 0) {
            window.dispatchEvent(new CustomEvent('wd:station-history', {detail: {rows: [], hours}}));
            return;
          }
        }
      }
      if (!rows?.length && cloud) rows = (await api.deviceObs(s.deviceId, end - hours * 3600, end)).obs;
      if (current() && Array.isArray(rows)) {
        window.dispatchEvent(new CustomEvent('wd:station-history', {detail: {rows, hours}}));
      }
    } catch { if (current()) lastHistory = ''; }
  }

  if (window.__WD_LEGACY_FIXTURE) {
    const launch = document.createElement('button');
    launch.id = 'station-open';
    launch.type = 'button';
    launch.textContent = 'Station view';
    launch.onclick = () => {
      remember('home', 'station');
      showSection('station');
      section.focus({preventScroll:true});
    };
    const controls = document.querySelector('.gauge-style-control');
    (controls || byId('desk')).prepend(launch);
  }
  section.tabIndex = -1;
  let attempt;
  function invalidateHistory() {
    ++request;
    lastHistory = '';
  }
  function activate(id) {
    const on = id === 'station';
    document.body.classList.toggle('station-open', on);
    if (!on) {
      invalidateHistory();
      attempt = null;
      const previous = screen;
      screen = null;
      previous?.destroy();
      return;
    }
    if (attempt) return;
    const current = {};
    attempt = current;
    const container = document.createElement('div');
    const fallback = document.createElement('p');
    fallback.setAttribute('role', 'status');
    fallback.textContent = 'Loading Station view…';
    section.replaceChildren(fallback, container);
    function unavailable() {
      if (attempt !== current) return;
      invalidateHistory();
      attempt = null;
      const previous = screen;
      screen = null;
      previous?.destroy();
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Retry';
      retry.onclick = () => {
        if (retry.parentNode === section && document.body.classList.contains('station-open')) {
          activate('station');
        }
      };
      section.replaceChildren('Station view unavailable. ', retry);
      retry.focus({preventScroll:true});
    }
    try {
      const instance = mount(container, {
        prefix, defaultLayout: FIRST_RUN ? 'console' : 'classic',
        radar,
        // Older cached renderers may still call exit. Keep focus in Station.
        exit: () => { if (attempt === current) section.focus({preventScroll:true}); },
        history: hours => { if (attempt === current) return history(hours); },
        ready: () => {
          if (attempt !== current) return;
          // Completing setup creates host settings. Preserve the first layout
          // so the next visit doesn't inherit the upgrade default.
          if (FIRST_RUN && !saved('layout')) remember('layout', 'console');
          fallback.remove();
        },
        unavailable,
        settings: byId('btn-settings').hidden ? undefined : () => {
          if (attempt === current) byId('btn-settings').click();
        },
        units(metric) {
          if (attempt !== current) return;
          units = metric ? 'metric' : 'imperial';
          remember('displayUnits', units);
          if (latest) render(latest);
        },
      });
      if (attempt !== current) {
        instance.destroy();
        return;
      }
      screen = instance;
      bindAppearance?.(container.shadowRoot);
      feed.refresh();
    } catch (error) {
      console.warn('Could not open the station view.', error);
      unavailable();
    }
  }
  window.addEventListener('wd:section', e => activate(e.detail));
  window.addEventListener('wd:station-minute', () => {
    if (screen && historyHours && !document.hidden) history(historyHours);
  });
  window.addEventListener('wd:settings', event => {
    if (event.detail?.units && event.detail.units !== hostUnits) {
      hostUnits = event.detail.units;
      units = '';
      remember('displayUnits', '');
      feed.refresh();
    }
    if (screen && historyHours) history(historyHours);
  });
  window.addEventListener('wd:archive-change', () => {
    lastHistory = '';
    if (screen && historyHours) history(historyHours);
  });
  const s = settings();
  const keepDesk = s.wallDisplay || s.kiosk || s.kioskCycleSec;
  const start = () => {
    if (section.classList.contains('active')) activate('station');
    else if (!initialHash && !keepDesk && !new URLSearchParams(location.search).has('selftest') && byId('desk').classList.contains('active') &&
      (hasLocation() || hasSource() || s.stationSource || window.__WD_PUBLIC)) {
      // Replace the initial hash so Back returns to the previous site.
      window.history.replaceState(window.history.state, '', '#station');
      showSection('station');
    }
  };
  const wizard = byId('wizard');
  if (wizard.open) wizard.addEventListener('close', start, {once:true});
  else start();
}
