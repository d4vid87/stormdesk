import assert from 'node:assert/strict';
import { applyMenuTheme, themes } from '../site/station/appearance.js';

const unrelated = { color: 'red', '--bg': 'black' };
const properties = { ...unrelated };
const writes = [];
const target = {
  dataset: { theme: 'custom' },
  style: {
    setProperty(name, value) {
      writes.push([name, value]);
      properties[name] = value;
    }
  }
};

function check(theme, ...args) {
  writes.length = 0;
  assert.equal(applyMenuTheme(target, ...args), theme);
  assert.deepEqual(target.dataset, { theme: 'custom', stationTheme: theme.id });
  const expected = Object.entries(theme.tokens).map(([name, value]) => [
    name.replace(/^--/, '--sd-'), value
  ]);
  assert.equal(expected.length, 9);
  assert.equal(writes.length, expected.length);
  assert.deepEqual(new Map(writes), new Map(expected));
  assert.deepEqual(properties, { ...unrelated, ...Object.fromEntries(expected) });
}

assert.equal(themes.length, 15);
for (const theme of themes) check(theme, theme.id);

const alpine = themes.find(theme => theme.id === 'alpine');
const phosphor = themes.find(theme => theme.id === 'phosphor');
check(alpine, alpine.id);
check(phosphor, phosphor.id);
check(alpine, alpine.id);
check(phosphor);
check(alpine, alpine.id);
check(phosphor, 'unknown');
