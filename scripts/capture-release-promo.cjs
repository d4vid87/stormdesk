// Record genuine UI actions using the same isolated DEMO fixture as the stills.
// NODE_PATH=<Playwright node_modules> node scripts/capture-release-promo.cjs
const fs = require('node:fs');
const path = require('node:path');
const { openCapture, ROOT } = require('./capture-release-media.cjs');
const out = path.join(ROOT, 'shots/release-4131/promo');
fs.mkdirSync(out, { recursive: true });

async function main() {
  const c = await openCapture({ viewport: { width: 1920, height: 1080 }, recordVideo: out });
  const p = c.page, video = p.video(), scenes = [];
  const pause = ms => p.waitForTimeout(ms);
  const scene = async (name, work) => {
    const start = (Date.now() - c.videoStartedAt) / 1000;
    await work();
    scenes.push({ name, start, duration: (Date.now() - c.videoStartedAt) / 1000 - start });
  };
  try {
    await scene('welcome', async () => { await pause(3600); });
    await c.setAlerts();
    await scene('warning', async () => { await pause(4400); });
    await p.locator('#home-alert-details').click();
    await scene('bulletin', async () => { await pause(5400); });
    await p.getByRole('button', { name:'Close weather alerts' }).click();
    await scene('activity', async () => { await c.showActivity(); await pause(4400); });
    await c.setAlerts(false);
    await p.locator('#desk-customize').click();
    await scene('customize', async () => {
      await p.getByLabel('Arrange', { exact:true }).selectOption('gauges');
      await p.getByLabel('Move Wind earlier', { exact:true }).click();
      await p.getByLabel('Move Wind earlier', { exact:true }).click();
      await p.getByLabel('Navigation location', { exact:true }).selectOption('left');
      await pause(1400);
      await p.locator('[data-customize-tab="themes"]').click();
      await p.locator('[data-theme-choice="abyss"]').click(); await pause(1800);
      await p.getByRole('button', { name:'Done', exact:true }).click(); await pause(950);
    });
    await p.locator('#gauge-style').click();
    await scene('gauges', async () => { await pause(2900); });
    await p.getByRole('button', { name:'Close gauge styles' }).click();
    await p.locator('.tab[data-section="lab"]').click();
    await pause(16000);
    await scene('radar', async () => { await pause(4500); });
    await c.reset();
    await scene('outro', async () => { await pause(4500); });
  } finally {
    await c.close();
  }
  const filename = await video.path();
  fs.writeFileSync(path.join(out, 'scenes.json'), JSON.stringify({ video: filename, scenes, errors: c.errors }, null, 2));
  console.log(JSON.stringify({ video: filename, scenes, errors: c.errors }, null, 2));
}
main().catch(e => { console.error(e); process.exitCode = 1; });
