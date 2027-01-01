import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyWindowsIcons } from './verify-windows-icons.mjs';

function read(file) {
  return readFileSync(new URL('../' + file, import.meta.url), 'utf8');
}

function cargoVersion(file, header) {
  const sections = read(file).split(/^\[/m);
  const stormdesk = sections.find(section =>
    section.startsWith(header) && /^name\s*=\s*"stormdesk"\s*$/m.test(section)
  );
  return stormdesk?.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
}

const manifest = 'src-tauri/Cargo.toml';
const version = cargoVersion(manifest, 'package]');
assert.match(version ?? '', /^\d+\.\d+\.\d+$/, `${manifest} needs a stormdesk package version`);

function check(file, actual, expected = version) {
  assert.equal(actual, expected, `${file} expected ${expected}, found ${actual ?? 'missing'}`);
}

const lock = 'src-tauri/Cargo.lock';
check(lock, cargoVersion(lock, '[package]]'));

const tauri = 'src-tauri/tauri.conf.json';
let config;
try {
  config = JSON.parse(read(tauri));
} catch (error) {
  throw new Error(`${tauri} ${error.message}`);
}
check(tauri, config?.version);
verifyWindowsIcons(config.bundle);
const ico = readFileSync(new URL('../src-tauri/icons/icon.ico', import.meta.url));
assert.ok(ico.length >= 6 && ico.readUInt32LE(0) === 0x00010000 && ico.readUInt16LE(4) > 1,
  'Windows setup needs an ICO with multiple icon sizes');

check('PKGBUILD', read('PKGBUILD').match(/^pkgver=([^\s]+)/m)?.[1]);

const flatpak = 'flatpak/io.github.davidmay87.stormdesk.yml';
const source = read(flatpak).split(/^\s*- type:/m).find(block =>
  /^\s*url: https:\/\/github\.com\/d4vid87\/stormdesk\.git\s*$/m.test(block)
);
check(flatpak, source?.match(/^\s*tag:\s*(\S+)/m)?.[1], 'v' + version);

const metainfo = 'flatpak/io.github.davidmay87.stormdesk.metainfo.xml';
const xml = read(metainfo).replace(/<!--[\s\S]*?-->/g, '');
const release = xml.match(/<release\b[^>]*>/)?.[0];
check(metainfo, release?.match(/\bversion="([^"]+)"/)?.[1]);

const changelog = 'CHANGELOG.md';
const [, latest] = read(changelog).split(/^##[ \t]+/m);
const [heading, ...body] = (latest ?? '').split(/\r?\n/);
check(changelog, heading.match(/^\[([^\]]+)\]/)?.[1]);
assert.ok(body.some(line => !/^\s*#/.test(line) && /\p{L}{2}/u.test(line)),
  'CHANGELOG.md needs release text in the first section');
