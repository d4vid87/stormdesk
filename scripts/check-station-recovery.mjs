import './check-station-screen.mjs';
import { source } from './check-station-screen.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const fixture = `<!doctype html>
<meta charset="utf-8">
<title>Station recovery</title>
<style>
  body { margin: 48px; background: #101923; color: #eff6ff; font: 20px system-ui;
    display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  article { background: #203042; padding: 32px; min-height: 180px; border-radius: 12px; }
  h2 { font-size: 18px; color: #b7cee6; margin: 0 0 32px; }
  button { font: inherit; padding: 10px 22px; background: #9adeff; color: #102233;
    border: none; border-radius: 6px; }
  button:focus { outline: 3px solid white; outline-offset: 4px; }
</style>
<article><h2>Waiting for Station</h2><section id="pending" class="active"></section></article>
<article><h2>Stylesheet failed to load</h2><section id="failed" class="active"></section></article>
<script>
function panel(id) {
  const station = document.getElementById(id);
  const nodes = {station, desk: document.createElement('div'), wizard: {}, 'btn-settings': {hidden: true}};
  const documentStub = {
    body: document.createElement('div'),
    getElementById: key => nodes[key],
    createElement: tag => document.createElement(tag),
    querySelector: () => null,
  };
  const windowStub = new EventTarget();
  const localStorage = {getItem: () => null};
  const FIRST_RUN = false;
  const settings = () => ({});
  const observeStation = () => ({refresh() {}});
  const attempts = [];
  function mount(container, actions) {
    const instance = {actions, destroyed: false, destroy() { this.destroyed = true; }};
    attempts.push(instance);
    return instance;
  }
  function initialize(document, window) {
    ${source}
    initStationScreen({initialHash: '#station', showSection() { throw Error('Unexpected route'); }});
  }
  initialize(documentStub, windowStub);
  return attempts;
}
panel('pending');
const attempts = panel('failed');
attempts[0].actions.unavailable();
if (location.search) {
  const retry = document.querySelector('#failed button');
  if (!document.querySelector('#pending [role="status"]') || retry.textContent !== 'Retry') throw Error();
  retry.focus();
  if (document.activeElement !== retry) throw Error();
  retry.click();
  if (attempts.length !== 2 || !attempts[0].destroyed || !document.querySelector('#failed [role="status"]')) throw Error();
  attempts[1].actions.ready();
  if (document.querySelector('#failed [role="status"], #failed button') || attempts[1].destroyed) throw Error();
  document.title = 'Station recovery passed';
}
</script>`;

const directory = mkdtempSync(join(tmpdir(), 'station-recovery-'));
try {
  const file = join(directory, 'station.html');
  writeFileSync(file, fixture);
  mkdirSync('shots', {recursive: true});
  const url = pathToFileURL(file).href;
  const chrome = process.env.CHROME || 'chromium';
  const flags = ['--headless', '--no-sandbox', '--disable-gpu'];
  execFileSync(chrome, [...flags, '--window-size=1100,420',
    '--screenshot=' + resolve('shots/station-recovery.png'), url]);
  const dom = execFileSync(chrome, [...flags, '--dump-dom', url + '?retry'], {encoding: 'utf8'});
  assert.match(dom, /<title>Station recovery passed<\/title>/);
} finally {
  rmSync(directory, {recursive: true, force: true});
}
