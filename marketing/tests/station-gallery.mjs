import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const home = read('index.html');
const sample = read('sample/index.html');
const headers = read('_headers');
const catalog = read('assets/gallery/layouts.js') + read('assets/gallery/themes.js');
const {layouts, themes} = runInNewContext(catalog + '\n({layouts, themes})');

assert.equal(new Set(layouts.map(l => l.id)).size, 15);
assert.equal(new Set(themes.map(t => t.id)).size, 15);
assert.deepEqual([...new Set(layouts.map(l => l.group))], ['Everyday', 'Station', 'Forecast', 'History']);
assert.equal(layouts[0].id, 'console');
assert.equal(themes[0].id, 'phosphor');
const options = sample.match(/<template id="layout">([\s\S]*?)<\/template>/)[1];
assert.deepEqual([...options.matchAll(/<option value='([^']+)'/g)].map(m => m[1]), Array.from(layouts, l => l.id));
for (const unit of ['imperial', 'metric']) {
  for (const state of ['breeze','alert','calm','missing','offline','delayed']) {
    const view = sample.split('<template id="' + state + '-' + unit + '">')[1]?.split('</template>')[0];
    assert.ok(view, state + ' ' + unit);
    assert.match(view, /<h1><img [^>]*src="\/dryline\/logos\/supercell\.svg"[^>]*alt="StormDesk"/);
    if (state === 'calm') assert.match(view, /<strong>0<\/strong><small>Calm/);
    if (state === 'missing') assert.match(view, /<strong>—<\/strong><small>No data/);
    if (state === 'delayed') {
      assert.match(view, /Update failed.*Last reading.*Last reported.*Forecast stale/s);
      assert.doesNotMatch(view, /Peak rain · 24h<\/dt><dd>80%/);
    }
  }
}

const monitor = read('dryline/live/station/index.js');
assert.match(monitor, /<h1><img [^>]*src="\/dryline\/logos\/supercell\.svg"[^>]*alt="StormDesk"/);
for (const page of [sample, monitor]) {
  assert.match(page, /<a [^>]*data-action="radar"[^>]*href="https:\/\/app\.hookecho\.io\/\?dock=focus"[^>]*target="_blank"/);
  assert.doesNotMatch(page, /All tools|data-action="exit"|mystormdesk\.com\/#desk/i);
}
assert.doesNotMatch(read('dryline/live/index.html') + read('dryline/live/js/station-screen.js'), /All tools/i);
assert.doesNotMatch(read('help.html'), /All tools|Customize desk/i);
assert.doesNotMatch(read('releases.html'), /All tools/i);
assert.match(read('sample/console.js'), /append\(clone\('radar'\)\)/);
assert.match(read('updates/feed.xml'), /mystormdesk\.com\/releases#v4-15-5/);
assert.match(read('releases.html'), /id="v4-15-5"/);
assert.doesNotMatch(home, /\/sample\/|assets\/gallery\/|carbon-preview/);
assert.match(home, /<link rel="canonical" href="https:\/\/mystormdesk\.com\/">/);
assert.match(read('dryline/pages.js'), /https:\/\/app\.hookecho\.io\/\?dock=focus/);
assert.match(read('dryline/rooms.js'), /\?view=monitor#station/);
assert.match(headers, /^\/\n[^]*?frame-src 'self' https:\/\/app\.hookecho\.io/m);
assert.match(headers, /\/dryline\/live\/\*\n[^]*?frame-ancestors 'self'/);
assert.match(headers, /^\/\*\n[^]*?frame-ancestors 'none'/);
assert.match(headers, /\/sample\/\*\n[^]*?connect-src 'none'[^\n]+frame-ancestors 'self'/);
for (const page of [sample, home]) {
  assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)|<style\b|\sstyle=|<input[^>]+type=['"]password/);
}
const [downloads, archive] = read('downloads.html').split('<details id="archive">');
assert.match(downloads, /href="https:\/\/github.com\/d4vid87\/stormdesk\/releases\/latest"/);
assert.doesNotMatch(downloads, /releases\/download\/v/);
assert.equal((archive.match(/releases\/download\/v4\.14\.2\//g) || []).length, 8);
assert.match(read('updates/feed.xml'), /mystormdesk\.com\/releases#v4-15-0/);
assert.match(read('releases.html'), /id="v4-15-0"/);
console.log('Live homepage, station presets, sample states, CSP, public links and installer archive passed.');
