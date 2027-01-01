import { settings, saveSettings, refreshAll, num, U } from './app.js';
import * as api from './api.js';
import { showSetupView } from './setup-view.js';

const $ = id => document.getElementById(id);

export function initSetup({ hydrateStation, fillDrawer, markViewer, ingestUrl, canIngest, findWll, openStation }) {
  const dialog = $('wizard'), input = $('wiz-token'), message = $('wiz-message');
  const source = $('wiz-source'), place = $('wiz-place'), hits = $('wiz-place-list');
  const hint = message.textContent;
  const hasReceiver = canIngest() && location.hostname !== 'app.mystormdesk.com';
  let placeOnly = true, pickedTempest = false;
  const clearDevice = { deviceId: '', deviceSerial: '', hubSerial: '', serialDeviceId: '' };
  // Invalidate pending clipboard reads, searches and retries on navigation or edits.
  // In particular, an older successful lookup must never select a newer token.
  let generation = 0, discovery = 0;
  function invalidate() {
    generation++;
    $('btn-wiz-find').disabled = false;
    $('wiz-tempest-fields').removeAttribute('aria-busy');
    hits.setAttribute('aria-busy', 'false');
  }
  function show(panel, focus) {
    discovery++;
    invalidate();
    showSetupView(dialog, panel, $(focus));
    $('btn-wiz-close').hidden = panel === 'ready';
    dialog.scrollTop = 0;
  }
  function close() {
    discovery++;
    invalidate();
    input.value = '';
    mask();
    $('wiz-list').replaceChildren();
    dialog.close();
    dialog.hidden = true;
  }
  $('btn-wiz-close').onclick = close;
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  $('btn-wiz-host').onclick = () => { close(); markViewer(); $('pair-host').focus(); };
  $('btn-wiz-open').onclick = () => { close(); openStation(); };

  // Keep the original web link usable with a keyboard and leave the app open.
  $('wiz-settings').onclick = async event => {
    if (!window.__TAURI__) return;
    event.preventDefault();
    const help = $('wiz-open-help');
    const fallback = 'Open tempestwx.com/settings/tokens in your browser.';
    help.textContent = '';
    try {
      if (window.StormDeskSetup) {
        window.StormDeskSetup.onmessage = reply => {
          if (reply.data === 'unavailable') help.textContent = fallback;
        };
        window.StormDeskSetup.postMessage('open');
      } else {
        await window.__TAURI__.core.invoke('open_tempest_settings');
      }
    } catch {
      help.textContent = fallback;
    }
  };

  function mask(hidden = true) {
    input.type = hidden ? 'password' : 'text';
    $('btn-wiz-reveal').setAttribute('aria-label', hidden ? 'Show token' : 'Hide token');
  }
  function status(text, error = false) {
    message.classList.toggle('fail', error);
    message.textContent = text;
  }
  function edited() {
    invalidate();
    const filled = !!input.value.trim();
    $('btn-wiz-paste').hidden = filled;
    $('btn-wiz-reveal').hidden = $('btn-wiz-clear').hidden = !filled;
    if (!filled) mask();
    input.removeAttribute('aria-invalid');
    status(hint);
  }
  input.oninput = edited;
  $('btn-wiz-reveal').onclick = () => mask(input.type === 'text');
  $('btn-wiz-clear').onclick = () => { input.value = ''; edited(); input.focus(); };
  $('btn-wiz-paste').onclick = async () => {
    const version = ++generation;
    input.focus();
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (generation !== version) return;
      if (!text) return status('Copy your token from Tempest first, then paste it here.', true);
      input.value = text;
      edited();
      $('btn-wiz-find').focus();
    } catch {
      if (generation === version) status('Paste directly into the field with Ctrl+V, ⌘V or a long press.', true);
    }
  };

  function connect(focus) {
    mask();
    edited();
    $('wiz-list').replaceChildren();
    show('connect', focus);
  }
  $('btn-wiz-change').onclick = () => { connect('wiz-token'); input.select(); };
  $('btn-wiz-choose').onclick = () => show('station', 'wiz-pick-title');

  $('wiz-tempest-fields').onsubmit = async event => {
    event.preventDefault();
    const token = input.value.trim();
    mask();
    if (!token) {
      input.setAttribute('aria-invalid', 'true');
      status('Enter your Tempest token to find stations.', true);
      input.focus();
      return;
    }
    if ($('btn-wiz-find').disabled) return;
    const version = ++generation;
    $('btn-wiz-find').disabled = true;
    $('wiz-tempest-fields').setAttribute('aria-busy', 'true');
    status('Looking for stations…');
    try {
      // This lookup is the only request made before a station is configured.
      // Use the shared transport without persisting or memoizing a trial token.
      const url = new URL('https://swd.weatherflow.com/swd/rest/stations');
      url.searchParams.set('token', token);
      const response = await api.getJSON(url.href, { cache: 'no-store' });
      if (generation !== version) return;
      const list = (response.stations || []).filter(st => st?.station_id != null);
      if (!list.length) {
        status('No stations found. Check that this token belongs to the account that owns your station.', true);
        return;
      }
      $('wiz-list').replaceChildren(...list.map((st, i) => {
        const button = document.createElement('button');
        button.className = 'place-hit';
        button.dataset.wiz = i;
        const label = document.createElement('span'), detail = document.createElement('small');
        label.textContent = st.name || 'Tempest';
        detail.textContent = st.location_item?.[0]?.name || 'Station ' + st.station_id;
        label.append(detail);
        button.append(label);
        button.onclick = () => {
          // Keep speculative or rejected lookups out of the saved settings.
          pickedTempest = true;
          saveSettings({
            ...clearDevice, token, stationId: String(st.station_id), stationSource: '',
            stationName: st.name || 'Tempest', lat: st.latitude ?? null, lon: st.longitude ?? null,
          });
          ready('tempest');
          hydrateStation().then(refreshAll);
        };
        return button;
      }));
      show('station', 'wiz-pick-title');
    } catch (err) {
      if (generation !== version) return;
      if (/^(401|403)\b/.test(err.message)) {
        input.setAttribute('aria-invalid', 'true');
        status('Tempest rejected this token. Check the token or create a new one and try again.', true);
      } else {
        status('Could not reach Tempest. Check your connection and try again.', true);
      }
    } finally {
      if (generation === version) invalidate();
    }
  };

  source.innerHTML = $('set-source').innerHTML;
  source.options[0].remove(); // Tempest is already the first screen.
  function target() {
    discovery++;
    const v = source.value;
    $('wiz-station-fields').hidden = placeOnly;
    $('wiz-wll').hidden = placeOnly || !hasReceiver || v !== 'wll';
    $('wiz-location-fields').hidden = !placeOnly && !hasReceiver;
    if (!placeOnly && !hasReceiver) {
      $('wiz-target').textContent = 'Connect this station on your desktop or server. Then go back and choose Join my home, or Use a location for forecasts.';
      return;
    }
    $('wiz-target').textContent = ['ecowitt', 'ambient', 'wu', 'rtl433'].includes(v)
      ? 'Point the console at ' + ingestUrl()
      : v === 'wll' ? 'Find your console or enter its address below.'
      : 'Finish connecting this station in Settings after setup.';
  }
  source.onchange = target;
  $('btn-wiz-wll').onclick = () => {
    const version = ++discovery;
    findWll($('wiz-wll-host'), $('wiz-target'), () => version === discovery);
  };
  function alternative(station) {
    placeOnly = !station;
    hits.replaceChildren();
    mask();
    $('wiz-setup-title').textContent = station ? 'Other stations' : 'Where’s home?';
    target();
    show('alternative', station ? 'wiz-source' : 'wiz-place');
  }
  $('btn-wiz-place-mode').onclick = () => alternative(false);
  $('btn-wiz-station').onclick = () => alternative(true);
  $('btn-wiz-back').onclick = () => connect(placeOnly ? 'btn-wiz-place-mode' : 'btn-wiz-station');
  place.oninput = () => { invalidate(); hits.replaceChildren(); };
  place.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) findPlace(); };
  $('btn-wiz-place').onclick = findPlace;
  async function findPlace() {
    const version = ++generation, q = place.value.trim();
    hits.textContent = q ? 'Searching…' : 'Enter a city or postcode.';
    hits.setAttribute('aria-busy', String(!!q));
    if (!q) return;
    try {
      const matches = (await api.geocode(q)).features || [];
      if (generation !== version) return;
      hits.replaceChildren(...matches.map((h, i) => {
        const button = document.createElement('button');
        button.className = 'place-hit';
        button.dataset.hit = i;
        button.textContent = api.placeLabel(h.properties);
        button.onclick = () => {
          const [lon, lat] = h.geometry.coordinates;
          const wllHost = $('wiz-wll-host').value.trim();
          saveSettings({
            ...(pickedTempest ? { ...clearDevice, token: '', stationId: '' } : {}),
            stationSource: placeOnly ? '' : source.value, lat, lon,
            stationName: h.properties.city || h.properties.name || q,
            ...(!placeOnly && source.value === 'wll' && wllHost ? { wllHost } : {}),
          });
          fillDrawer();
          ready(placeOnly ? 'location' : 'other');
          refreshAll();
        };
        return button;
      }));
      if (!matches.length) hits.textContent = 'No matches. Try a nearby town or postcode.';
      hits.scrollIntoView({ block: 'nearest' });
    } catch {
      if (generation === version) hits.textContent = 'Search failed. Try again after checking your connection.';
    } finally {
      if (generation === version) hits.setAttribute('aria-busy', 'false');
    }
  }

  // Leave the dashboard available even if the sensor has not uploaded yet.
  async function ready(kind) {
    const locationOnly = kind === 'location', tempest = kind === 'tempest';
    localStorage.removeItem('wd.setupComplete');
    const title = $('wiz-ready-title'), reading = $('wiz-step-reading'), forecast = $('wiz-step-forecast');
    const out = $('wiz-first'), retry = $('btn-wiz-retry');
    title.textContent = 'Checking your weather';
    $('wiz-connected').textContent = locationOnly ? 'Location saved' : 'Station selected';
    $('wiz-step-source').textContent = settings().stationName;
    $('btn-wiz-choose').hidden = !tempest;
    retry.hidden = true;
    retry.onclick = () => ready(kind);
    reading.className = forecast.className = '';
    reading.textContent = locationOnly ? 'not required' : 'checking…';
    forecast.textContent = locationOnly ? 'checking…' : 'waiting';
    out.textContent = locationOnly ? 'Loading your local forecast…' : 'Waiting for the first reading…';
    for (const id of ['tenday', 'alerts', 'story', 'agree-verdict', 'changes', 'verify']) {
      const node = $(id);
      if (node?.textContent.includes('Needs a station')) node.textContent = 'Loading…';
    }
    show('ready', 'wiz-ready-title');
    const version = generation;
    if (!locationOnly) {
      for (let i = 0; i < 15; i++) {
        let t;
        try {
          t = tempest ? (await api.stationObs()).obs?.[0]?.air_temperature
            : (await api.localObs(1)).obs?.at(-1)?.[api.OBS.temp];
        } catch { /* Allow time for a newly connected console to report. */ }
        if (generation !== version) return;
        if (t != null) {
          reading.textContent = num(t, 1) + U.temp();
          break;
        }
        if (i === 14) {
          title.textContent = 'Waiting for a reading';
          reading.className = 'fail';
          reading.textContent = 'needs attention';
          out.textContent = 'Your station is saved. Check that it is reporting, then retry or open Station view.';
          retry.hidden = false;
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (generation !== version) return;
      }
    }
    forecast.textContent = 'checking…';
    out.textContent = 'Loading your local forecast…';
    try {
      await api.betterForecast();
      if (generation !== version) return;
      localStorage.setItem('wd.setupComplete', '1');
      title.textContent = locationOnly ? 'Your weather is ready' : settings().stationName + ' is ready';
      $('wiz-connected').textContent = 'Setup complete';
      forecast.textContent = 'Ready';
      out.textContent = '';
    } catch {
      if (generation !== version) return;
      title.textContent = 'Forecast unavailable';
      forecast.textContent = 'needs attention';
      forecast.className = 'fail';
      out.textContent = 'Your selection is saved. Retry when you have a connection or open Station view.';
      retry.hidden = false;
    }
  }
}
