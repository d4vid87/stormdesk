// Compose share and tour covers from the actual Planner screen and local fonts.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { ROOT, STEM } = require('./capture-release-media.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium', headless:true, args:['--no-sandbox']});
  try {
    const page = await browser.newPage({deviceScaleFactor:1});
    const uri = (file,type) => 'data:'+type+';base64,'+fs.readFileSync(path.join(ROOT,file)).toString('base64');
    const weather = uri('docs/'+STEM+'-weather.jpg','image/jpeg');
    const logo = uri('marketing/images/stormdesk-planner.svg','image/svg+xml');
    const serif = uri('marketing/assets/source-serif-4.woff2','font/woff2');
    const sans = uri('marketing/assets/inter.woff2','font/woff2');
    for (const name of ['social','tour-thumbnail']) {
      const tour = name === 'tour-thumbnail';
      await page.setViewportSize({width:1200,height:tour?675:630});
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        @font-face{font-family:Serif;src:url(${serif});font-weight:200 900}
        @font-face{font-family:Inter;src:url(${sans});font-weight:100 900}
        *{box-sizing:border-box}
        body{margin:0;background:#000;color:#fafafa;font:500 18px Inter;letter-spacing:-.02em;height:100vh;padding:44px;display:grid;grid-template-columns:355px 1fr;gap:30px;align-items:center}
        .brand{display:flex;align-items:center;gap:12px;font:700 34px Serif;letter-spacing:-.05em}
        .brand img{width:45px}
        .edition{color:#acacb1;font-size:14px;letter-spacing:.09em}
        .copy{height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:8px 0}
        h1{font:650 60px/1.03 Serif;letter-spacing:-.05em;margin:22px 0}
        p{font-size:19px;line-height:1.5;color:#c9c9ce;margin:0}
        .link{align-self:flex-start;display:flex;align-items:center;gap:14px;font-weight:700;border-radius:9px;background:#ffdc32;color:#070707;padding:14px 20px}
        .play{width:0;height:0;border:9px solid transparent;border-left:14px solid #070707;border-right:0}
        .screen{position:relative}
        .screen img{display:block;width:100%;border:1px solid #39393b;border-radius:12px}
        .note{position:absolute;bottom:-25px;right:0;font-size:12px;color:#a2a2a6}
        span{color:#ffdc32}
        </style>
        <div class="copy">
          <div class="brand"><img src="${logo}">StormDesk</div>
          <div><div class="edition">VERSION 4.14.1</div>
            <h1>Forecast<br><span>Planner</span></h1>
            <p>Daily highs and lows that learn from your Tempest station.</p>
          </div>
          <div class="link">${tour ? '<div class="play"></div>Watch the 30-second tour' : 'mystormdesk.com'}</div>
        </div>
        <div class="screen"><img src="${weather}"><div class="note">StormDesk with simulated weather</div></div>`);
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(img=>img.decode())); });
      const file = STEM+'-'+name+'.jpg', dest = path.join(ROOT,'docs',file);
      await page.screenshot({path:dest,type:'jpeg',quality:93});
      fs.copyFileSync(dest,path.join(ROOT,'marketing/images',file));
      console.log(dest);
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
