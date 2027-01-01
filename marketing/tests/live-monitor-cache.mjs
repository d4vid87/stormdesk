import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const live = new URL('../dryline/live/', import.meta.url);
const page = new URL('index.html', live);
const boot = new URL('js/boot.js', live);
const screen = new URL('js/station-screen.js', live);
const station = new URL('station/index.js', live);
const read = file => readFileSync(file, 'utf8');
const html = read(page);

function resource(source, pattern, expected) {
  const match = source.match(pattern);
  assert.equal(match?.[1], expected);
  return match[1];
}

resource(html, /<script type="module" src="([^"]+)"><\/script>/, 'js/boot.js?v=station2');
const screenPreload = resource(html, /<link rel="modulepreload" href="([^"]*station-screen\.js[^"]*)">/, 'js/station-screen.js?v=station2');
const stylePreload = resource(html, /<link rel="preload" href="([^"]*weather\.css[^"]*)" as="style">/, 'station/weather.css?v=station2');

const screenImport = resource(read(boot), /import\('([^']*station-screen\.js[^']*)'\)/, './station-screen.js?v=station2');
resource(read(screen), /import \{ mount \} from '([^']+)'/, '../station/index.js?v=station2');
const styleUrl = resource(read(station), /new URL\('([^']*weather\.css[^']*)', import\.meta\.url\)/, './weather.css?v=station2');

assert.equal(new URL(screenPreload, page).href, new URL(screenImport, boot).href);
assert.equal(new URL(stylePreload, page).href, new URL(styleUrl, station).href);
