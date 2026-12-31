import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync,
  renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./verify-appimage-audio.py', import.meta.url));
const plugins = [
  'libgstapp.so',
  'libgstaudioconvert.so',
  'libgstaudioresample.so',
  'libgstautodetect.so',
  'libgstcoreelements.so',
  'libgstpulseaudio.so',
];
const scanner = 'gst-plugin-scanner';
const temporary = mkdtempSync(join(tmpdir(), 'appimage-audio-'));
const marker = join(temporary, 'executed');
const scannerBody = '#!/bin/sh\ntouch "$AUDIO_MARKER"\n';

function fixture(name) {
  const root = join(temporary, name);
  const audio = join(root, 'usr/lib/stormdesk');
  const folder = join(audio, 'gstreamer-1.0');
  const executable = join(audio, scanner);
  mkdirSync(folder, { recursive: true });
  for (const plugin of plugins) writeFileSync(join(folder, plugin), plugin);
  writeFileSync(executable, scannerBody);
  chmodSync(executable, 0o755);
  return { root, folder, executable, file: join(folder, plugins[0]) };
}

function check(args, diagnostic) {
  const result = spawnSync('python3', [checker, ...args], {
    encoding: 'utf8',
    env: { ...process.env, AUDIO_MARKER: marker },
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(existsSync(marker), false);
  if (diagnostic) {
    assert.ok(result.status > 0);
    assert.ok(result.stderr.includes(diagnostic), result.stderr);
  } else {
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /packaging only/);
  }
}

try {
  const complete = fixture('complete');
  check([complete.root]);
  for (const plugin of plugins) {
    assert.equal(readFileSync(join(complete.folder, plugin), 'utf8'), plugin);
    const missing = fixture('missing-' + plugin);
    unlinkSync(join(missing.folder, plugin));
    check([missing.root], plugin);
  }
  assert.equal(readFileSync(complete.executable, 'utf8'), scannerBody);
  const internal = fixture('internal');
  renameSync(internal.file, join(internal.root, 'target'));
  symlinkSync(join(internal.root, 'target'), internal.file);
  check([internal.root]);

  // A second complete directory elsewhere cannot satisfy the app's runtime paths.
  const otherPlugins = fixture('other-plugins');
  const multiarch = join(otherPlugins.root, 'usr/lib/x86_64-linux-gnu');
  mkdirSync(multiarch);
  renameSync(otherPlugins.folder, join(multiarch, 'gstreamer-1.0'));
  check([otherPlugins.root], plugins[0]);
  const otherScanner = fixture('other-scanner');
  const libexec = join(otherScanner.root, 'usr/libexec');
  mkdirSync(libexec);
  renameSync(otherScanner.executable, join(libexec, scanner));
  check([otherScanner.root], scanner);

  const missingScanner = fixture('missing-scanner');
  unlinkSync(missingScanner.executable);
  check([missingScanner.root], scanner);
  const disabled = fixture('disabled');
  chmodSync(disabled.executable, 0o644);
  check([disabled.root], scanner);
  const linkedScanner = fixture('linked-scanner');
  unlinkSync(linkedScanner.executable);
  symlinkSync(complete.executable, linkedScanner.executable);
  check([linkedScanner.root], scanner);

  const cases = {
    empty: ({ file }) => writeFileSync(file, ''),
    directory: ({ file }) => {
      unlinkSync(file);
      mkdirSync(file);
    },
    unreadable: ({ file }) => chmodSync(file, 0),
    misplaced: ({ file, root }) => renameSync(file, join(root, plugins[0])),
    externalFile: ({ file }) => {
      unlinkSync(file);
      symlinkSync(complete.file, file);
    },
    externalFolder: ({ folder }) => {
      rmSync(folder, { recursive: true });
      symlinkSync(complete.folder, folder);
    },
  };
  for (const [name, change] of Object.entries(cases)) {
    const tree = fixture(name);
    change(tree);
    check([tree.root], plugins[0]);
  }
  check([join(temporary, 'absent')], 'Invalid AppDir');
  check([complete.file], 'Invalid AppDir');
  check([], 'Usage');
  check([complete.root, complete.root], 'Usage');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
