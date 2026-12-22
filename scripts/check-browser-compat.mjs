import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { safeMode } from '../site/js/compat.js';
assert.equal(safeMode('Mozilla/5.0 (Linux; Tizen 6.0; SAMSUNG Family Hub 9.0)', ''), true);
assert.equal(safeMode('Mozilla/5.0 SMART-TV', '?motion=full'), true);
assert.equal(safeMode('Mozilla/5.0 Android SamsungBrowser/25.0', ''), false);
assert.equal(safeMode('Mozilla/5.0 Chrome/130', '?safe=1'), true);
assert.equal(safeMode('Mozilla/5.0 Chrome/130', '?safe=0'), false);
assert.equal(safeMode('Mozilla/5.0 (X11; CrOS x86_64) Chrome/130', ''), false);

const html = readFileSync('site/index.html', 'utf8');
const bootstrap = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(bootstrap, 'compatibility bootstrap loads before the dashboard modules');
let fileTarget;
runInNewContext(bootstrap, {URL, URLSearchParams, window:{}, navigator:{userAgent:'Desktop'}, location: {
  protocol:'file:', pathname:'/my copy/site/index.html', search:'?token=private', hash:'#debug',
  replace: target => { fileTarget = String(target); },
}});
assert.equal(fileTarget, 'http://127.0.0.1:8088/', 'Direct file opens the desktop server without pinning a view or forwarding local paths or parameters');
function start(userAgent, search = '', pending = null, capacity = {}, publicView = false) {
  const memory = new Map(pending ? [['wd.boot.pending', JSON.stringify(pending)]] : []);
  let destination = '';
  const pathname = publicView ? '/public/' : '/';
  const location = { pathname, search, href: `https://app.mystormdesk.com${pathname}${search}`,
    replace: (url) => { destination = String(url); } };
  runInNewContext(bootstrap, { URL, URLSearchParams, Date, JSON, location, navigator: { userAgent, ...capacity },
    localStorage: { getItem: (key) => memory.get(key) || null, setItem: (key, value) => memory.set(key, value),
      removeItem: (key) => memory.delete(key) }, window: { __WD_PUBLIC: publicView } });
  return { destination, memory };
}
assert.match(start('Mozilla/5.0 (Linux; Tizen) Family Hub').destination, /\/lite\//);
assert.equal(start('Mozilla/5.0 (Linux; Tizen) Family Hub', '', null, {}, true).destination, '', 'Public displays keep their read-only route');
assert.equal(start('Mozilla/5.0 (X11; CrOS x86_64)').destination, '', 'Chromebooks open the full dashboard');
assert.equal(start('Mozilla/5.0 Android SamsungBrowser/25.0').destination, '');
const interrupted = start('Mozilla/5.0 Chrome/130', '', { started: Date.now() });
assert.equal(interrupted.destination, '', 'An interrupted or concurrent load must not force Lite');
assert.equal(interrupted.memory.has('wd.boot.pending'), false, 'Clear the obsolete recovery flag');
assert.equal(start('Mozilla/5.0 Chrome/130').memory.has('wd.boot.pending'), false, 'Do not mark every load as a failure');
assert.equal(start('Mozilla/5.0 Chrome/130', '', null, { deviceMemory: 2, hardwareConcurrency: 4 }).destination, '', 'Memory estimates must not force Lite');
assert.equal(start('Mozilla/5.0 (Linux; Tizen)', '?full=1').destination, '');
console.log('Browser compatibility checks passed');
