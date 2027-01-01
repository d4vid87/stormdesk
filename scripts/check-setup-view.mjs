import assert from 'node:assert/strict';
import { showSetupView } from '../site/js/setup-view.js';

assert.equal(typeof showSetupView, 'function');

function element(id, className) {
  const classes = new Set([className, 'retained']);
  const attributes = new Map();
  return {
    id, classes, attributes, hidden: false,
    classList: {
      toggle(name, enabled) {
        if (enabled) classes.add(name);
        else classes.delete(name);
      },
    },
    setAttribute(name, value) { attributes.set(name, value); },
    removeAttribute(name) { attributes.delete(name); },
  };
}

const names = ['connect', 'station', 'ready'];
const panels = [...names, 'alternative'].map(name => element('setup-' + name, 'setup-panel'));
const steps = names.map(name => element('step-' + name, 'setup-step'));
const unrelated = element('help', 'control');
const inside = [...panels, ...steps, unrelated];
const root = {
  querySelectorAll(selector) {
    return inside.filter(item => item.classes.has(selector.slice(1)));
  },
};
const untouched = [unrelated, element('setup-ready', 'setup-panel'), element('step-ready', 'setup-step')];
const original = untouched.map(({ hidden, classes, attributes }) =>
  ({ hidden, classes: new Set(classes), attributes: new Map(attributes) }));

function checkView(name, active) {
  assert.deepEqual(panels.filter(panel => !panel.hidden).map(panel => panel.id), ['setup-' + name]);
  steps.forEach((step, index) => {
    assert.equal(step.attributes.get('aria-current'), index === active ? 'step' : undefined);
    assert.equal(step.classes.has('past'), index < active);
  });
  for (const item of inside) assert.ok(item.classes.has('retained'));
  untouched.forEach(({ hidden, classes, attributes }, index) => {
    assert.deepEqual({ hidden, classes, attributes }, original[index]);
  });
}

function navigate(name, active) {
  let calls = 0;
  showSetupView(root, name, {
    focus() {
      calls++;
      checkView(name, active);
    },
  });
  assert.equal(calls, 1);
  checkView(name, active);
}

showSetupView(root, 'connect');
checkView('connect', 0);
navigate('station', 1);
navigate('ready', 2);
navigate('station', 1);
navigate('alternative', 0);
navigate('connect', 0);
