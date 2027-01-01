import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

function checkLink(file, html, href, label) {
  const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) ?? [];
  const matches = anchors.filter(anchor =>
    anchor.match(/\shref=["']([^"']+)["']/i)?.[1] === href &&
    anchor.replace(/<[^>]+>/g, '').trim() === label
  );
  assert.equal(matches.length, 1, `${file} should link "${label}" to ${href} once`);
}

const sources = [
  ['downloads.html', 'Try Station view with sample weather'],
  ['help.html', 'Try a sample first'],
  ['releases.html', 'Try Station view', 'Try sample weather'],
  ['updates/index.html', 'Try sample weather'],
  ['sample/index.html']
];

for (const [file, ...labels] of sources) {
  const html = read(file);
  assert.doesNotMatch(html, /\bhref\s*=\s*["']\/#(?:layouts|watch)["']/i, file);
  for (const label of labels) {
    checkLink(file, html, '/sample/?layout=console', label);
  }
}

const sample = read('sample/index.html');
const fallback = sample.match(/<noscript>([\s\S]*?)<\/noscript>/i);
assert.ok(fallback);
checkLink('sample/index.html', fallback[1], '/watch/', 'Watch the StormDesk tour');

const layout = sample.match(/<select\b[^>]*\bname=["']deskLayout["'][^>]*>([\s\S]*?)<\/select>/);
assert.ok(layout);
assert.match(layout[1], /<option\b[^>]*\bvalue=["']console["'][^>]*>Console<\/option>/);
assert.match(read('watch/index.html'), /<title>Watch the StormDesk (?:[\d.]+ )?tour<\/title>/);
