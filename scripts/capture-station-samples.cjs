// Capture the same sample presets the guides link to, using only the bundled fixtures.
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');

const presets = [
  ['console', 'phosphor', 1140],
  ['wind', 'sonar', 412],
  ['comfort', 'bauhaus', 341],
  ['rain', 'blueprint', 341],
  ['models', 'copper', 1140]
];

async function capture() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium' });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const session = await page.context().newCDPSession(page);
    const root = join(__dirname, '..', 'marketing');
    const files = ['/sample/index.html', '/sample/day.svg', '/sample/console.css', '/sample/console.js',
      '/assets/gallery/themes.js', '/dryline/logos/supercell.svg', '/dryline/logos/supercell-icon.svg'];
    await page.route('**/*', route => {
      const { origin, pathname } = new URL(route.request().url());
      const file = pathname === '/sample/' ? '/sample/index.html' : pathname;
      if (origin !== 'https://mystormdesk.com' || !files.includes(file)) return route.abort();
      return route.fulfill({ path: join(root, file) });
    });
    for (const [layout, theme, width] of presets) {
      await page.setViewportSize({ width, height: 1200 });
      await page.goto('https://mystormdesk.com/sample/?layout=' + layout + '&theme=' + theme);
      assert.equal(await page.locator('[name=deskLayout]').inputValue(), layout);
      assert.equal(await page.getByLabel('Visual theme').inputValue(), theme);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.querySelectorAll('main img'), image => image.decode()));
      });
      const box = await page.locator('main .hero').boundingBox();
      assert(box && box.height > 0 && box.y >= 6);
      const end = layout === 'models' ? await page.locator('main .comparison').boundingBox() : box;
      assert(end && end.height > 0);
      const y = Math.floor(box.y) - 6;
      const clip = { x: 0, y, width, height: Math.ceil(end.y + end.height) - y + 6, scale: 1 };
      const { data } = await session.send('Page.captureScreenshot', { format: 'webp', quality: 99, clip });
      const name = layout + '-' + theme + '.webp';
      writeFileSync(join(__dirname, '..', 'docs', 'images', name), Buffer.from(data, 'base64'));
      console.log(name, width, clip.height);
    }
  } finally {
    await browser.close();
  }
}

capture().catch(error => { console.error(error); process.exitCode = 1; });
