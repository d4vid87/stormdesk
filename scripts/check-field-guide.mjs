// Check the relative links used in the GitHub guides without contacting providers.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const read = file => readFileSync(file, 'utf8');
const pages = ['README.md', 'SUPPORT.md', 'SECURITY.md', 'CONTRIBUTING.md',
  'scripts/README.md', 'scripts/fixtures/README.md'];
for (const folder of ['docs', 'design/stormdesk-lite']) {
  for (const name of readdirSync(folder)) {
    if (name.endsWith('.md') && !name.startsWith('audit-')) pages.push(join(folder, name));
  }
}

let checked = 0;
function check(file, url) {
  const [path, anchor] = decodeURIComponent(url).split('#');
  const dest = path ? normalize(join(dirname(file), path)) : file;
  assert(existsSync(dest), file + ' points to missing ' + url);
  if (anchor && dest.endsWith('.md')) {
    // These guides use simple, unique ATX headings and a few explicit legacy IDs.
    const text = read(dest);
    const slugs = [...text.matchAll(/^#{1,6} +(.+)$/gm)].map(([, heading]) =>
      heading.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-'));
    assert(slugs.includes(anchor) || text.includes('id="' + anchor + '"'),
      file + ' points to missing section ' + url);
  }
  checked++;
}

for (const file of pages) {
  const prose = read(file).replace(/^\x60\x60\x60[^\n]*\n[\s\S]*?^\x60\x60\x60\s*$/gm, '');
  for (const [, url] of prose.matchAll(/(?:\]\(|(?:src|href)=")([^"\s)]+)/g)) {
    if (!/^[a-z]+:/i.test(url)) check(file, url);
  }
  for (const [, alt, src] of prose.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)) {
    assert(alt.trim(), 'Describe ' + src + ' in ' + file);
  }
}
const chooser = '.github/ISSUE_TEMPLATE/config.yml';
const links = [...read(chooser).matchAll(/^\s+url: https:\/\/github\.com\/d4vid87\/stormdesk\/blob\/main\/(\S+)/gm)];
assert(links.length > 0, 'The issue chooser must offer a working guide');
for (const [, path] of links) check('README.md', path);
for (const [, name] of read('SUPPORT.md').matchAll(/issues\/new\?template=([\w.-]+)/g)) {
  check(chooser, name);
}
for (const id of read('src-tauri/deny.toml').match(/RUSTSEC-\d{4}-\d{4}/g) || []) {
  assert(read('SECURITY.md').includes(id), 'Missing advisory explanation for ' + id);
}
for (const name of readdirSync('docs/images')) {
  const path = join('docs/images', name);
  assert(statSync(path).size, 'Empty image ' + path);
}
console.log(checked + ' links checked across ' + pages.length + ' guides and the issue chooser.');
