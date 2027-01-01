import {radarTarget} from './radar-link.js';
import {changeLocation} from './room-location.js';
// The station screen is another view of this host. Keep collection, archives,
// notifications, access checks and saved station configurations in one place.
import { coords, settings, configured } from './app.js';
import { cacheContext } from './desk.js';
import * as api from './api.js';
import { observeStation } from './station-snapshot.js';
import { mount } from '../station/index.js?v=station2';

const byId = id => document.getElementById(id);

export function initStationScreen({unavailable}) {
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

  // The homepage monitor always opens Station view, including after a direct reload.
  function activate() {
    const container = document.createElement('div');
    const fallback = section.querySelector('.monitor-status');
    section.replaceChildren(fallback, container);
    try {
      screen = mount(container, {
        changeLocation, radarLink:()=>radarTarget(coords())?.fragment || '',
        monitor: true, history,
        ready: () => fallback.remove(),
        unavailable,
        units(metric) {
          units = metric ? 'metric' : 'imperial';
          remember('displayUnits', units);
          if (latest) render(latest);
        },
      });
      feed.refresh();
    } catch (error) {
      console.warn('Could not open the station view.', error);
      unavailable();
    }
  }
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
  activate();
}
