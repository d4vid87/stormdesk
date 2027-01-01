import { readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(resolve(root, file), 'utf8');
const install = 'docs/install.md';
const contribute = 'CONTRIBUTING.md';
const workflow = '.github/workflows/release.yml';
const release = read(workflow);
const config = JSON.parse(read('src-tauri/tauri.conf.json'));

function expect(condition, file, expected) {
  if (!condition) throw new Error(file + ': expected ' + expected);
}

function checkFile(path, source) {
  expect(statSync(path, { throwIfNoEntry: false })?.isFile(), source, path);
}

function guide(file) {
  const source = read(file);
  const links = [...source.matchAll(/\]\(([^)]+)\)/g)].map(match => match[1]);
  for (const link of links) {
    if (/^(https?:\/\/|#)/.test(link)) continue;
    const target = decodeURIComponent(link.split(/[?#]/)[0]);
    checkFile(resolve(root, dirname(file), target), file);
  }
  return { links, code: source.split('`').filter((_, index) => index % 2) };
}

const downloads = guide(install);
const contributions = guide(contribute);
for (const url of [
  'https://app.mystormdesk.com/',
  'https://app.mystormdesk.com/lite/',
  'https://github.com/d4vid87/stormdesk/releases/latest',
  'technical-reference.md',
]) {
  expect(downloads.links.includes(url), install, url);
}

const product = config.productName;
// The public downloads can lag the version being prepared in the source tree.
const releases = 'https://github.com/d4vid87/stormdesk/releases';
const tagPrefix = releases + '/tag/';
const tag = downloads.links.find(url => url.startsWith(tagPrefix))?.slice(tagPrefix.length);
expect(/^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(tag), install, 'a versioned release tag');
const base = `${releases}/download/${tag}/`;
const desktop = `${product}_${tag.slice(1)}`;
const buttons = {
  windows: desktop + '_x64-setup.exe',
  macos: desktop + '_universal.dmg',
  linux: desktop + '_amd64.AppImage',
  android: `${product}_${tag}.apk`,
};
for (const file of [
  ...Object.values(buttons), desktop + '_x64_en-US.msi', desktop + '_amd64.deb', desktop + '_arm64.deb',
  `${product}_${tag}_browser_amd64.tar.gz`, `${product}_${tag}_browser_arm64.tar.gz`, 'SHA256SUMS.txt',
]) {
  expect(downloads.links.includes(base + file), install, base + file);
}
const buttonPattern = /<a\s+href="([^"]+)">\s*<img\s+src="docs\/downloads\/(\w+)\.svg"[^>]*>\s*<\/a>/g;
const readme = read('README.md');
expect(readme.includes(`href="${tagPrefix}${tag}">${tag}</a>`), 'README.md', tag);
const links = [...readme.matchAll(buttonPattern)];
for (const [platform, file] of Object.entries(buttons)) {
  checkFile(resolve(root, 'docs/downloads', platform + '.svg'), 'README.md');
  const matches = links.filter(([, , icon]) => icon === platform);
  expect(matches.length === 1 && matches[0][1] === base + file, 'README.md', platform + ' button for ' + file);
}

for (const [target, suffix] of [
  ['nsis', '_x64-setup.exe'],
  ['msi', '.msi'],
  ['dmg', '_universal.dmg'],
  ['deb', '_amd64.deb'],
  ['deb', '_arm64.deb'],
  ['appimage', '_amd64.AppImage'],
]) {
  expect(config.bundle.targets.includes(target), 'src-tauri/tauri.conf.json', target);
  const pattern = product + '_*' + suffix;
  expect(downloads.code.includes(pattern), install, pattern);
}

for (const asset of [
  'SHA256SUMS.txt',
  product + '_${{ github.ref_name }}.apk',
  product + '_${GITHUB_REF_NAME}_browser_${{ matrix.arch }}.tar.gz',
  '--target universal-apple-darwin',
]) {
  expect(release.includes(asset), workflow, asset);
}
for (const arch of ['amd64', 'arm64']) {
  expect(release.includes('arch: ' + arch), workflow, arch);
  const pattern = product + '_v*_browser_' + arch + '.tar.gz';
  expect(downloads.code.includes(pattern), install, pattern);
}
for (const command of [
  product + '_v*.apk',
  'SHA256SUMS.txt',
  './stormdesk-browser.sh',
  'WD_RENDER=safe stormdesk',
  'stormdesk --browser',
]) {
  expect(downloads.code.includes(command), install, command);
}
const launcher = 'scripts/stormdesk-browser.sh';
expect(release.includes(launcher), workflow, launcher);
expect(read(launcher).includes('stormdesk" --browser'), launcher, 'stormdesk --browser');

const preview = 'python3 -m http.server 8088 --bind 127.0.0.1 --directory site';
const lines = read(contribute).split(/\r?\n/).map(line => line.trim());
const servers = lines.filter(line => line.includes('http.server'));
expect(servers.length === 1 && servers[0] === preview, contribute, preview);
for (const path of ['', 'lite/']) {
  checkFile(resolve(root, 'site', path, 'index.html'), contribute);
  const url = 'http://127.0.0.1:8088/' + path;
  expect(contributions.links.includes(url), contribute, url);
}
for (const script of ['check-stormdesk-lite.mjs', 'check-community-guides.mjs']) {
  const command = 'node scripts/' + script;
  expect(lines.includes(command), contribute, command);
}
for (const line of lines.filter(line => line.startsWith('node '))) {
  const script = line.split(/\s+/)[1];
  checkFile(resolve(root, script), contribute);
}

console.log('Community guide links, downloads and commands verified.');
