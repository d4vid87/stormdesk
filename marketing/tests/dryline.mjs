import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { activePoint, radarTarget } from '../dryline/live/js/radar-link.js';
import { layoutOptions, themes } from '../dryline/live/station/appearance.js';
import { initAppearance } from '../dryline/live/station/index.js';
import { getStorage } from '../dryline/live/js/storage.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const scripts = ['pages', 'frames', 'downloads', 'rooms'].map(name => read('dryline/' + name + '.js'));
const { roomMarkup, downloadPlatform, packagesFor, readStormRelease, radarDisplay } = runInNewContext(
  [...scripts, '({roomMarkup, downloadPlatform, packagesFor, readStormRelease, radarDisplay})'].join('\n;\n')
);

test('the homepage offers downloads, the StormDesk repository and the full web app', () => {
  assert.match(read('index.html'), /<base\s+href="\/dryline\/"/);
  const header = roomMarkup().match(/<header\b.*?<\/header>/s)?.[0];
  assert.match(header, /<button[^>]*popovertarget="deskDownloads"[^>]*>.*?Download/s);
  assert.match(header, /id="deskDownloads"[^>]*\bpopover\b/);
  const anchors = header.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gs);
  const links = new Map(Array.from(anchors, ([, href, html]) => [html.replace(/<[^>]+>/g, '').trim(), href]));
  assert.equal(links.get('Star on GitHub'), 'https://github.com/d4vid87/stormdesk');
  assert.equal(links.get('Open StormDesk'), 'https://app.mystormdesk.com/');
});

test('both apps have bundled downloads when release metadata is unavailable', () => {
  for (const [device, os, extension] of [
    [{ platform: 'Win32' }, 'Windows', /\.(exe|msi|zip)$/],
    [{ platform: 'MacIntel' }, 'macOS', /\.(dmg|zip)$/],
    [{ userAgentData: { platform: 'Linux' } }, 'Linux', /\.(AppImage|deb)$/],
    [{ platform: 'Linux armv8l', userAgent: 'Android 15' }, 'Android', /\.apk$/]
  ]) {
    assert.equal(downloadPlatform(device), os);
    const [storm, echo] = packagesFor(os);
    assert.ok(storm.length && echo.length, os);
    for (const [url] of storm) assert.ok(url.startsWith('https://github.com/d4vid87/stormdesk/releases/download/v'), url);
    for (const [url] of echo) assert.ok(url.startsWith('https://github.com/d4vid87/hookecho/releases/latest/download/'), url);
    for (const [url] of [...storm, ...echo]) assert.match(url, extension);
  }
  for (const device of [{}, { platform: 'iPhone' }, { platform: 'MacIntel', maxTouchPoints: 5 }]) {
    assert.equal(downloadPlatform(device), 'Web');
  }
  const [storm, echo] = packagesFor('Web');
  assert.equal(storm[0][0], 'https://app.mystormdesk.com/');
  assert.equal(echo[0][0], 'https://app.hookecho.io/');
});

test('a newer release offers only recognized files from StormDesk on GitHub', () => {
  assert.equal(readStormRelease({ message: 'API rate limit exceeded' }), null);
  const release = readStormRelease({ tag_name: 'v5.0.2', assets: [
    { name: 'StormDesk_5.0.2_amd64.deb', browser_download_url: 'https://example.org/fake' },
    { name: 'StormDesk_5.0.2_arm64.deb.sig' }
  ] });
  const [linux] = packagesFor('Linux', release);
  assert.deepEqual(Array.from(linux, ([url]) => url), [
    'https://github.com/d4vid87/stormdesk/releases/download/v5.0.2/StormDesk_5.0.2_amd64.deb'
  ]);
  assert.equal(packagesFor('Windows', release)[0].length, 0);
});

test('the monitor stays on Console and Phosphor even after the full app saves other choices', () => {
  const select = values => ({
    options: values.map(value => ({ value })), selectedIndex: 0, disabled: false,
    get value() { return values[this.selectedIndex]; },
    set value(value) { this.selectedIndex = values.indexOf(value); }
  });
  const layout = select(Array.from(layoutOptions.matchAll(/<option\s+value=['"]([^'"]+)/g), m => m[1]));
  const theme = select(themes.map(t => t.id));
  const preferences = { defaultLayout: 'classic', saved: key => ({ layout: 'wall', theme: 'sonar' })[key] };
  initAppearance(layout, theme, preferences);
  assert.deepEqual([layout.value, theme.value], ['wall', 'sonar']);
  assert.ok(!layout.disabled && !theme.disabled);
  initAppearance(layout, theme, { ...preferences, monitor: true });
  assert.deepEqual([layout.value, theme.value], ['console', 'phosphor']);
  assert.ok(layout.disabled && theme.disabled);
});

test('blocked storage keeps monitor preferences in memory until reload', () => {
  const blocked = { get localStorage() { throw new Error('blocked'); } };
  const store = getStorage(blocked, 'localStorage');
  assert.equal(store.getItem('wd.settings'), null);
  store.setItem('wd.settings', 'test');
  assert.equal(store.getItem('wd.settings'), 'test');
  assert.equal(getStorage(blocked, 'localStorage').getItem('wd.settings'), null);
  store.removeItem('wd.settings');
  assert.equal(store.getItem('wd.settings'), null);
  assert.equal(getStorage({localStorage: store}, 'localStorage'), store);
});

test('HookEcho starts at KFWS and follows the selected place', () => {
  const austin = { id: 'austin', lat: 30.26715, lon: -97.74306 };
  for (const [settings, hash] of [
    [{}, '#goto=KFWS,-97.3308,32.7555,8'],
    [{ places: [austin], activePlace: austin.id }, '#goto=KGRK,-97.74306,30.26715,8']
  ]) {
    const url = new URL(radarDisplay(radarTarget(activePoint(settings))));
    assert.equal(url.origin, 'https://app.hookecho.io');
    assert.equal(url.searchParams.get('dock'), 'focus');
    assert.equal(url.hash, hash);
  }
});
