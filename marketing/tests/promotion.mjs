import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path, encoding = 'utf8') => readFile(new URL(`../${path}`, import.meta.url), encoding);
const site = 'https://mystormdesk.com';
const sharedPages = ['index.html', 'colors.html', 'compatibility.html', 'downloads.html', 'features.html',
  'help.html', 'releases.html', 'guides/index.html', 'updates/index.html'];
const preview = 'images/stormdesk-weather-desk-social.jpg?v=4153';
for (const page of sharedPages) {
  const html = await read(page);
  const tags = new Map(Array.from(html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g),
    ([, name, content]) => [name, content]));
  assert.equal(tags.get('og:image'), `${site}/${preview}`, page);
  assert.equal(tags.get('twitter:image'), tags.get('og:image'), page);
  assert.equal(tags.get('twitter:card'), 'summary_large_image', page);
  assert.match(tags.get('og:image:alt'), /StormDesk.*radar/i, page);
  assert.equal(tags.get('twitter:image:alt'), tags.get('og:image:alt'), page);
}
assert.equal((await read(preview, null)).readUInt16BE(0), 0xffd8, 'Weather desk preview is a JPEG');

const sitemap = await read('sitemap.xml');
assert.doesNotMatch(sitemap, /\.html<\/loc>|mystormdesk\.com\/lite\//, 'Sitemap lists canonical marketing pages');
const { records } = JSON.parse(await read('promotion.json'));
assert.equal(records.filter(record => record.format === 'guide').length, 3);
assert.equal(new Set(records.map(record => record.id)).size, records.length);
for (const record of records) {
  const page = new URL(record.url);
  const image = new URL(record.image);
  assert.equal(page.origin, site);
  assert.equal(image.origin, site);
  assert.ok(record.title && record.alt && record.description && record.date);
  assert.ok(sitemap.includes(`<loc>${record.url}</loc>`));
  const html = await read(`${page.pathname.slice(1)}index.html`);
  assert.ok(html.includes(`<link rel="canonical" href="${record.url}">`));
  assert.ok(html.includes('https://hookecho.io/go/desk-dashboard/site/'));
  assert.equal((await read(image.pathname.slice(1), null)).readUInt16BE(0), 0xffd8, 'Share image is a JPEG');
}

const tour = records.find(record => record.format === 'video');
const html = await read('watch/index.html');
const schema = JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]+?)\s*<\/script>/)[1]);
assert.equal(schema['@type'], 'VideoObject');
assert.equal(schema.thumbnailUrl[0], tour.image);
assert.ok(html.includes(new URL(schema.contentUrl).pathname));
const captions = await read(html.match(/<track[^>]+src="\/([^" ]+)"/)[1]);
const words = text => text.toLowerCase().trim().replace(/\s+/g, ' ');
const transcript = words(html.match(/<section[^>]+aria-labelledby="transcript-title">([\s\S]+?)<\/section>/)[1].replace(/<[^>]+>/g, ' '));
for (const cue of captions.trim().split(/\n\n+/).slice(1)) {
  assert.ok(transcript.includes(words(cue.split('\n').slice(1).join(' '))), 'Transcript matches caption cue');
}
const videos = await read('video-sitemap.xml');
for (const url of [tour.url, tour.image, schema.contentUrl]) assert.ok(videos.includes(url));

const stateUrl = 'https://raw.githubusercontent.com/d4vid87/hookecho/promotion-state/state/latest-stormdesk.json';
const worker = (await import('../_worker.js')).default;
const originalFetch = globalThis.fetch;
const [guide] = records;
try {
  const invoke = async (path, state) => {
    globalThis.fetch = async url => {
      assert.equal(String(url), stateUrl);
      return Response.json(state);
    };
    const env = { ASSETS: { fetch: async request => {
      assert.equal(request.url, `${site}/promotion.json`);
      return Response.json({ records });
    } } };
    return worker.fetch(new Request(new URL(path, site)), env);
  };
  const card = await invoke('/updates/latest.svg', { slug: guide.id, day: '2026-11-29' });
  assert.match(card.headers.get('content-type'), /^image\/svg\+xml/);
  assert.ok((await card.text()).includes(guide.title));
  const link = await invoke('/updates/latest?from=card', { slug: guide.id, day: '2026-11-29' });
  assert.equal(link.headers.get('location'), `${guide.url}?from=card`);
  const release = { slug: tour.id, day: '2026-11-30', format: 'release', title: 'StormDesk 4.14.2' };
  const releaseCard = await invoke('/updates/latest.svg', release);
  assert.match(await releaseCard.text(), /StormDesk 4[.]14[.]2/);
  const releaseLink = await invoke('/updates/latest?from=card', release);
  assert.equal(releaseLink.headers.get('location'), `${site}/updates/?from=card&edition=release`);
  const badRelease = await invoke('/updates/latest', { ...release, title: '<script>' });
  assert.equal(badRelease.headers.get('location'), `${tour.url}?from=card`);
  const invalid = await invoke('/updates/latest', { slug: 'https://invalid.example/', day: '2026-11-29' });
  assert.equal(invalid.headers.get('location'), `${tour.url}?from=card`);
} finally {
  globalThis.fetch = originalFetch;
}
console.log('Promotion canonicals, images, caption transcript, video sitemap, and current card routing passed.');
