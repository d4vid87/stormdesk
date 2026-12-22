// Record genuine UI actions using the same isolated DEMO fixture as the stills.
// NODE_PATH=<Playwright node_modules> node scripts/capture-release-promo.cjs
const fs = require('node:fs');
const path = require('node:path');
const { openCapture, ROOT } = require('./capture-release-media.cjs');
const out = path.join(ROOT, 'shots/release-4140/promo');
fs.mkdirSync(out, { recursive: true });

async function main() {
  const c = await openCapture({ viewport: { width: 1662, height: 1240 }, recordVideo: out });
  const p = c.page, video = p.video(), scenes = [];
  const pause = ms => p.waitForTimeout(ms);
  const scene = async (name, work) => {
    const start = (Date.now() - c.videoStartedAt) / 1000;
    await work();
    scenes.push({ name, start, duration: (Date.now() - c.videoStartedAt) / 1000 - start });
  };
  try {
    await scene('welcome', async () => { await pause(3600); });
    await scene('planner', async () => { await pause(4500); });
    await scene('hours', async () => {
      await p.locator('#planner-days > button[data-day="1"]').click();
      await pause(2600);
      await p.locator('#planner-days > button[data-day="3"]').click();
      await pause(2800);
    });
    await scene('learning', async () => {
      await p.locator('#planner-compare').click(); await pause(5300);
    });
    await p.keyboard.press('Escape');
    await p.locator('#wall-enter').click();
    await scene('wall', async () => { await pause(4400); });
    await p.locator('#wall-exit').click();
    await c.setAlerts();
    await scene('activity', async () => { await c.showActivity(); await pause(2200); });
    await c.setAlerts(false);
    await p.locator('.tab[data-section="lab"]').click();
    await pause(1400);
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
main().catch(e => { console.error(e); process.exit(1); });
