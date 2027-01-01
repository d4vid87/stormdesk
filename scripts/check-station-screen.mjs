import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export const source = readFileSync(new URL('../site/js/station-screen.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '')
  .replace('export function initStationScreen', 'function initStationScreen');

function element() {
  const classes = new Set();
  return Object.assign(new EventTarget(), {
    children: [],
    classList: {
      contains: name => classes.has(name),
      toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
    },
    setAttribute(name, value) { this[name] = value; },
    prepend(child) { this.children.unshift(child); },
    replaceChildren(...children) {
      for (const child of this.children) if (typeof child !== 'string') child.parentNode = null;
      this.children = children;
      for (const child of children) if (typeof child !== 'string') child.parentNode = this;
    },
    remove() {
      const parent = this.parentNode;
      parent.replaceChildren(...parent.children.filter(child => child !== this));
    },
    focus() {},
    click() { this.onclick(); },
  });
}

function launch({viewer = false, hash = '', search = '', host = {}, configured = true,
  setup = false, failure, home = 'desk'} = {}) {
  const window = new EventTarget();
  window.__WD_PUBLIC = viewer;
  const hashes = [], routes = [], mounts = [];
  window.history = {replaceState: (_, url, value) => hashes.push(value)};
  const station = element(), desk = element(), wizard = element();
  const nodes = {station, desk, wizard, 'btn-settings': element()};
  const document = {
    body: element(), createElement: element, getElementById: id => nodes[id],
    querySelector: () => null,
  };
  station.classList.toggle('active', hash === '#station');
  desk.classList.toggle('active', hash !== '#station');
  wizard.open = setup;
  const prefix = viewer ? 'stormdesk.public.' : 'stormdesk.';
  const preferences = new Map(Object.entries({home, theme: 'dark', displayUnits: 'metric',
    ...(setup ? {} : {layout: 'classic'})}).map(([key, value]) => [prefix + key, value]));
  const original = new Map(preferences);
  const settings = {units: 'imperial', ...host};
  const initialSettings = structuredClone(settings);
  let publish;
  const requests = [], events = [];
  window.addEventListener('wd:station-history', event => events.push(event.detail));
  const dependencies = {
    configured: () => configured, cacheContext: () => 'forecast',
    api: {
      stationRevision: () => 1,
      hasLocalArchive: () => true,
      localObs: () => new Promise(resolve => requests.push(resolve)),
    },
    window, document, location: {search}, FIRST_RUN: setup, settings: () => settings,
    hasLocation: () => configured, hasSource: () => false,
    localStorage: {getItem: key => preferences.get(key), setItem: (key, value) => preferences.set(key, value)},
    observeStation(render) {
      publish = render;
      return {refresh: () => render({})};
    },
    mount(container, actions) {
      if (failure === 'throw') {
        failure = null;
        throw new Error('Mount failed');
      }
      const instance = {actions, updates: [], destroyed: 0,
        update(snapshot) { this.updates.push(snapshot); },
        destroy() { this.destroyed++; }};
      mounts.push(instance);
      if (failure === 'sync' && mounts.length === 1) actions.unavailable();
      return instance;
    },
  };
  function activate(detail) {
    window.dispatchEvent(Object.assign(new Event('wd:section'), {detail}));
  }
  function showSection(id) {
    routes.push(id);
    activate(id);
  }
  const init = Function(...Object.keys(dependencies), source + '\nreturn initStationScreen')(...Object.values(dependencies));
  init({showSection, initialHash: hash});
  return {routes, hashes, mounts, station, activate, publish, preferences, original, settings, initialSettings,
    requests, events,
    complete() {
      configured = true;
      wizard.dispatchEvent(new Event('close'));
    }};
}

const savedDesk = launch();
assert.deepEqual(savedDesk.routes, ['station']);
for (const viewer of [false, true]) {
  for (const host of [{}, {deskLayout: 'legacy'}, {deskPlanner: false}]) {
    const app = launch({viewer, host, home: Object.keys(host).length ? null : 'desk', configured: !viewer});
    assert.deepEqual(app.routes, ['station']);
    assert.deepEqual(app.hashes, ['#station']);
    assert.equal(app.mounts[0].actions.prefix, viewer ? 'stormdesk.public.' : 'stormdesk.');
    app.mounts[0].actions.ready();
    assert.deepEqual(app.preferences, app.original);
    assert.deepEqual(app.settings, app.initialSettings);
  }
}
for (const options of [{hash: '#desk'}, {hash: '#history'}, {host: {wallDisplay: true}},
  {host: {kiosk: true}}, {host: {kioskCycleSec: 30}}, {search: '?selftest'}, {configured: false}]) {
  const app = launch(options);
  assert.deepEqual(app.routes, []);
  assert.deepEqual(app.hashes, []);
  assert.equal(app.mounts.length, 0);
}
const selected = launch({hash: '#station'});
assert.deepEqual(selected.routes, []);
assert.deepEqual(selected.hashes, []);
assert.equal(selected.mounts.length, 1);
const setup = launch({setup: true, configured: false});
assert.deepEqual(setup.routes, []);
setup.complete();
assert.deepEqual(setup.routes, ['station']);
assert.deepEqual(setup.hashes, ['#station']);
assert.equal(setup.mounts[0].actions.defaultLayout, 'console');
setup.mounts[0].actions.ready();
assert.equal(setup.preferences.get('stormdesk.layout'), 'console');

function pending(app) {
  const [status, container] = app.station.children;
  assert.equal(status.role, 'status');
  assert.match(status.textContent, /Loading Station/);
  assert.equal(status.onclick, undefined);
  assert.equal(app.station.children.length, 2);
  assert.equal(container.onclick, undefined);
}
pending(savedDesk);
savedDesk.mounts[0].actions.ready();
assert.equal(savedDesk.station.children.length, 1);

const archive = launch({host: {stationSource: 'local'}});
const first = archive.mounts[0].actions;
const delayed = first.history(24);
first.unavailable();
archive.requests[0]({obs: [{temperature: 10}]});
await delayed;
assert.deepEqual(archive.events, []);
archive.station.children[1].click();
const second = archive.mounts[1].actions;
const fresh = second.history(24);
assert.equal(archive.requests.length, 2);
second.ready();
const rows = [{temperature: 20}];
archive.requests[1]({obs: rows});
await fresh;
assert.deepEqual(archive.events, [{rows, hours: 24}]);

for (const failure of ['unavailable', 'throw', 'sync']) {
  const app = launch({failure});
  const old = app.mounts[0];
  if (failure === 'unavailable') {
    pending(app);
    old.actions.unavailable();
  }
  if (old) assert.equal(old.destroyed, 1);
  const [message, retry] = app.station.children;
  assert.match(message, /unavailable/);
  assert.equal(retry.type, 'button');
  assert.equal(retry.textContent, 'Retry');
  retry.click();
  app.activate('station');
  const live = app.mounts.at(-1);
  assert.equal(app.mounts.length, old ? 2 : 1);
  if (old) {
    old.actions.ready();
    old.actions.unavailable();
    old.actions.exit();
    old.actions.units(false);
  }
  pending(app);
  assert.equal(live.destroyed, 0);
  live.actions.ready();
  assert.equal(app.station.children.length, 1);
  app.publish({temperature: 20});
  assert.equal(live.updates.at(-1).temperature, 20);
  assert.equal(live.updates.at(-1).metric, true);
  app.activate('desk');
  assert.equal(live.destroyed, 1);
  live.actions.unavailable();
  assert.deepEqual(app.routes, ['station']);
}
