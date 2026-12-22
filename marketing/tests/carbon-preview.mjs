import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const expected = {
  weather: { src: 'images/stormdesk-4140-weather.jpg', caption: 'Planner / StormDesk 4.14.1. Demo weather for December 21, 2026. The station and forecast values are simulated.' },
  compare: { src: 'images/stormdesk-4140-compare.jpg', caption: 'Compare models / StormDesk 4.14.1. Simulated daily highs and lows before and after station adjustments.' },
  wall: { src: 'images/stormdesk-4140-wall.jpg', caption: 'Wall display / StormDesk 4.14.1. Demo weather on the large display that opens after five idle minutes.' },
  radar: { src: 'images/stormdesk-4140-radar.jpg', caption: 'Radar / StormDesk 4.14.1. Recorded HookEcho radar for KFWS near Fort Worth on September 26, 2026. The station readings are simulated separately.' },
  history: { src: 'images/stormdesk-4140-history.jpg', caption: 'History / StormDesk 4.14.1. Simulated observations for December 21, 2026.' },
  customize: { src: 'images/stormdesk-4140-layout-picker.jpg', caption: 'Customize / StormDesk 4.14.1. Choose a layout and keep local screen preferences. Demo weather.' },
  arrange: { src: 'images/stormdesk-4140-layout-editor.jpg', caption: 'Arrange / StormDesk 4.14.1. Move gauges, menus and panels to suit your screen. Demo weather.' },
  activity: { src: 'images/stormdesk-4140-alert-activity.jpg', caption: 'Activity / StormDesk 4.14.1. Simulated rain, wind and lightning with an example warning.' },
  alerts: { src: 'images/stormdesk-4140-alert-drawer.jpg', caption: 'Alert details / StormDesk 4.14.1. An example bulletin shows the affected area, expiration and instructions.' }
};
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const previewNames = [...html.matchAll(/data-preview="([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(previewNames, Object.keys(expected), 'Every visible preview control has a release screenshot');
assert.ok(html.includes('id="product-image" fetchpriority="high" src="' + expected.weather.src + '"'));
assert.ok(html.includes('id="product-caption" aria-live="polite">' + expected.weather.caption));
const buttons = previewNames.map(name => ({
  dataset: { preview: name },
  addEventListener(type, handler) { this.click = handler; },
  setAttribute(name, value) { this[name] = value; }
}));
const image = {}, caption = {}, full = {};
runInNewContext(readFileSync(new URL('../assets/carbon-preview.js', import.meta.url), 'utf8'), {
  document: {
    querySelectorAll: () => buttons,
    querySelector: selector => selector === '#product-image' ? image : selector === '#product-full' ? full : caption
  }
});
for (const button of buttons) {
  button.click();
  const preview = expected[button.dataset.preview];
  assert.equal(image.src, preview.src, 'The selected preview uses its versioned screenshot');
  assert.ok(existsSync(new URL('../' + image.src, import.meta.url)));
  assert.ok(image.alt && caption.textContent);
  assert.ok(image.alt.startsWith('StormDesk 4.14.1 '), 'Alt text identifies the captured app version');
  assert.equal(full.href, image.src, 'Full-size link follows the selected preview');
  assert.equal(button['aria-pressed'], 'true');
  assert.equal(buttons.filter(item => item['aria-pressed'] === 'true').length, 1);
  assert.equal(caption.textContent, preview.caption, 'The caption identifies the view and illustrative or recorded data');
}
console.log('All nine product previews have versioned assets, accurate capture descriptions, and exclusive selection.');
