import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const expected = {
  weather: { src: 'images/stormdesk-4131-weather.jpg', caption: /^StormDesk 4\.13\.1 demo weather, captured November 29, 2026; illustrative, not current weather\.$/ },
  radar: { src: 'images/stormdesk-4131-radar.jpg', caption: /^Radar \/ StormDesk 4\.13\.1\..*KFWS near Fort Worth, captured November 29, 2026\. Separate from the demo readings; recorded, not live radar\.$/ },
  history: { src: 'images/stormdesk-4131-history.jpg', caption: /^History \/ StormDesk 4\.13\.1\..*captured November 29, 2026; illustrative, not live readings\.$/ },
  customize: { src: 'images/stormdesk-4131-layout-picker.jpg', caption: /^Customize \/ StormDesk 4\.13\.1\..*captured November 29, 2026 with demo weather\.$/ },
  arrange: { src: 'images/stormdesk-4131-layout-editor.jpg', caption: /^Arrange \/ StormDesk 4\.13\.1\..*captured November 29, 2026 with demo weather\.$/ },
  activity: { src: 'images/stormdesk-4131-alert-activity.jpg', caption: /^Live activity \/ StormDesk 4\.13\.1\..*example warning\.$/ },
  alerts: { src: 'images/stormdesk-4131-alert-drawer.jpg', caption: /^Alert details \/ StormDesk 4\.13\.1\..*official instructions\.$/ }
};
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const previewNames = [...html.matchAll(/data-preview="([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(previewNames, Object.keys(expected), 'Every visible preview control has a release screenshot');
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
  assert.ok(image.alt.startsWith('StormDesk 4.13.1 '), 'Alt text identifies the captured app version');
  assert.equal(full.href, image.src, 'Full-size link follows the selected preview');
  assert.equal(button['aria-pressed'], 'true');
  assert.equal(buttons.filter(item => item['aria-pressed'] === 'true').length, 1);
  assert.match(caption.textContent, preview.caption, 'The caption identifies the view and illustrative or recorded data');
}
console.log('All seven product previews have versioned assets, accurate capture descriptions, and exclusive selection.');
