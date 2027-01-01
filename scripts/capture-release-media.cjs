// Capture the shipped UI with isolated sample weather; never opens the owner's profile.
// NODE_PATH=<Playwright node_modules> node scripts/capture-release-media.cjs
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const STEM = 'stormdesk-4140';

async function openCapture({viewport={width:1440,height:1130},recordVideo}={}) {
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const filename=path.resolve(ROOT,'site',`.${url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)}`);
    if(!filename.startsWith(path.join(ROOT,'site')+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){res.writeHead(404);res.end();return;}
    const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json'}[path.extname(filename)]||'application/octet-stream';
    res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});fs.createReadStream(filename).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const fc=new Function(fs.readFileSync(path.join(ROOT,'.github/ci/fixture.js'),'utf8').split("addEventListener('load'")[0]+'\nreturn fc;')();
  const now=Date.parse('2026-12-21T20:15:00Z')/1000;
  fc.current_conditions.time=now;
  fc._forecastSource='Tempest';
  const day = Math.floor(now/86400)*86400+6*3600;
  fc.current_conditions.sea_level_pressure=29.95;
  fc.current_conditions.station_pressure=29.32;
  const icons=['partly-cloudy-day','partly-cloudy-day','clear-day','thunderstorm','rainy','cloudy','partly-cloudy-day','clear-day','rainy','partly-cloudy-day'];
  const words=['Partly Cloudy','Partly Cloudy','Clear','Thunderstorms','Rain','Cloudy','Partly Cloudy','Clear','Rain','Partly Cloudy'];
  // Example outputs of the station blend, all generated locally. No account or model requests.
  const ranges=[[52,74],[54,76],[56,72],[49,67],[43,58],[39,54],[41,60],[44,63],[47,65],[50,68]];
  fc.forecast.daily.forEach((d,i)=>{
    const [low,high]=ranges[i],start=day+i*86400;
    Object.assign(d,{air_temp_high:i?high+2:high,air_temp_low:i?low-1:low,day_start_local:start,sunrise:start+7*3600+26*60,
      sunset:start+17*3600+27*60,icon:icons[i],conditions:words[i],precip_probability:[5,25,0,70,60,20,10,0,45,15][i],precip_accum:[0,.05,0,.34,.26,.02,0,0,.18,.01][i]});
  });
  // Run the production blend against 30 days of generated forecast / station pairs.
  const {adjustedDays,stationDay}=await import('../site/js/station-blend.js');
  const calendar=stationDay(fc.timezone),run=calendar.date(now);
  const history={observed:{},runs:{}};
  const models=['ncep_nbm_conus','gfs_seamless','ecmwf_ifs025','gem_seamless','icon_seamless'];
  for(let ago=1;ago<=30;ago++){
    const [low,high]=ranges[ago%10];
    history.observed[run-ago]=[high,low];
    for(let lead=1;lead<10;lead++){
      const cycle=history.runs[run-ago-lead]??={};
      const f=history.runs[run]??={};
      const [lo,hi]=ranges[lead];
      const inputs=cycle[lead]={};
      const latest=f[lead]??={};
      models.forEach((model,i)=>{
        if(lead>6 && (i===0||i===4))return;
        const biasHi=[2,1,3,-1,-2][i],biasLo=[-1,0,2,-2,1][i];
        inputs[model]=[high+biasHi+(ago%3-1),low+biasLo+(ago%5-2)];
        latest[model]=[hi+biasHi+i-2,lo+biasLo+2-i];
      });
    }
  }
  fc.forecast.daily=adjustedDays(fc.forecast.daily,history,calendar,run,false);
  assert.ok(fc.forecast.daily[1]._blend);
  fc._blendStatus='Station-adjusted · Tempest hourly';
  fc.forecast.hourly=Array.from({length:240},(_,i)=>{
    const d=fc.forecast.daily[Math.floor(i/24)],hour=i%24,night=hour<7||hour>=18;
    const temp=d.air_temp_low+(d.air_temp_high-d.air_temp_low)*(1+Math.cos(Math.PI*(hour-16)/12))/2;
    const probability=Math.round(d.precip_probability*(.55+.45*Math.cos((hour-14)/5)));
    return {...fc.forecast.hourly[i%72],time:day+i*3600,air_temperature:temp,feels_like:temp+(night?-1:2),
      icon:night?d.icon.replace('-day','-night'):probability>=20&&d.icon==='partly-cloudy-day'?'rainy':d.icon,conditions:d.conditions,
      precip_probability:probability,precip:probability>=40?.04:0,precip_source:'Demo forecast'};
  }).filter(h=>h.time>now);
  const obs=Array.from({length:672},(_,i)=>[now-(671-i)*900,1,2+Math.sin(i/9),4+Math.abs(Math.sin(i/11))*3,180+Math.sin(i/13)*40,3,1012+Math.sin(i/16)*2,22+Math.sin(i/8)*4,60+Math.sin(i/8)*12,20000,3,350,i%50===0?0.4:0,0,0,0,2.71,1,3]);
  let alerts = [];
  const sampleAlerts = [{
    properties: {
      event:'Severe Thunderstorm Warning', severity:'Severe', areaDesc:'Central Tarrant County, TX',
      senderName:'StormDesk demo', sent:new Date(now*1000).toISOString(),
      expires:new Date((now+2700)*1000).toISOString(),
      description:'Sample bulletin. A thunderstorm in this demonstration is producing damaging wind gusts.',
      instruction:'Move indoors and stay away from windows.',
    },
  }, {
    properties: {
      event:'Wind Advisory', severity:'Moderate', areaDesc:'Tarrant County, TX',
      senderName:'StormDesk demo', expires:new Date((now+10800)*1000).toISOString(),
      headline:'West winds 20 to 30 mph with gusts up to 45 mph.',
      description:'Sample bulletin. Gusty winds may move unsecured outdoor items.',
      instruction:'Secure loose outdoor items before winds increase.',
    },
  }];
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport,serviceWorkers:'block',deviceScaleFactor:1,timezoneId:'America/Chicago',...(recordVideo?{recordVideo:{dir:recordVideo,size:viewport}}:{})});
  await context.addInitScript(()=>{if(!localStorage.getItem('wd.settings'))localStorage.setItem('wd.settings',JSON.stringify({token:'demo-not-a-real-token',stationId:'1',deviceId:'1',deviceSerial:'ST-DEMO',serialDeviceId:'1',stationName:'Fort Worth · DEMO DATA',units:'imperial',theme:'dark',palette:'graphite',deskPlanner:true,deskStyle:'observatory',gaugeStyle:'orbit',lat:32.75,lon:-97.33,deskRadar:false,nightDim:false,kioskCycleSec:0,eco:'off',nearbyRadius:0,speakAlerts:false,webNotif:false,notif:{severe:false,wind:false,lightning:false},motion:'full'}));});
  await context.routeWebSocket('wss://ws.weatherflow.com/**',ws=>ws.onMessage(()=>ws.send(JSON.stringify({type:'rapid_wind',ob:[now,3.2,190]}))));
  const radar=fs.readFileSync(path.join(ROOT,'scripts/fixtures/hookecho-kfws-20260926.png')).toString('base64');
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());let body;
    if(u.hostname==='swd.weatherflow.com'){
      if(u.pathname.includes('better_forecast'))body=fc;
      else if(u.pathname.includes('observations/device'))body={obs};
      else if(u.pathname.includes('observations/stn'))body={obs:[{...fc.current_conditions,timestamp:now}]};
      else body={stations:[{station_id:1,name:'Fort Worth · DEMO DATA',latitude:32.75,longitude:-97.33,devices:[{device_id:1,device_type:'ST',serial_number:'ST-DEMO'}]}]};
    } else if(u.hostname==='air-quality-api.open-meteo.com')body={hourly:{time:[new Date(now*1000).toISOString()],us_aqi:[32],pm2_5:[4.2]}};
    else if(u.hostname==='api.weather.gov' && u.pathname==='/alerts/active')
      return route.fulfill({json:{features:alerts},headers:{'Cache-Control':'no-store'}});
    else if(u.hostname==='api.weather.gov')body={features:[],properties:{periods:[]}};
    else if(u.hostname.includes('open-meteo.com'))body={hourly:{time:[]},daily:{time:[],precipitation_sum:[],sunshine_duration:[]}};
    else if(u.origin===origin&&u.pathname==='/history/tuples')body={obs};
    else if(u.origin===origin&&/^\/(config|health|diag|events|udp)/.test(u.pathname))return route.fulfill({status:404,body:''});
    if(body!==undefined)return route.fulfill({json:body});
    if(u.hostname==='app.hookecho.io')return route.fulfill({contentType:'text/html',body:
      `<style>body{margin:0;background:#000;color:#fff;font:600 14px sans-serif}img{width:100%;height:100%;object-fit:contain}strong{position:absolute;bottom:24px;left:24px;padding:12px;background:#000}</style>
       <img src="data:image/png;base64,${radar}"><strong>Recorded radar · KFWS · Sep 26, 2026</strong>`});
    return u.origin===origin ? route.continue() : route.abort();
  });
  // Historical release captures still include the old dashboard. Keep the
  // component harness confined to this temporary origin and browser context.
  await context.addInitScript(host => {
    if (location.origin === host) window.__WD_LEGACY_FIXTURE = true;
  }, origin);
  const videoStartedAt=Date.now();
  const page=await context.newPage();page.setDefaultTimeout(6000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:now*1000});
  await page.goto(origin+'/#desk',{waitUntil:'domcontentloaded'});
  await page.locator('#desk-customize').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelectorAll('#planner-days > button').length===10);
  await page.waitForTimeout(900);
  assert.equal(await page.locator('#hero-temp').textContent(),'72°');
  const reset=async()=>page.evaluate(async()=>{
    const app=await import('./js/app.js'),layout=await import('./js/desk-layout.js');
    document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    app.saveSettings({deskLayout:layout.defaultDeskLayout(),palette:'graphite',theme:'dark',deskStyle:'observatory',gaugeStyle:'orbit',deskRadar:false});app.applyTheme();
    document.querySelector('.tab[data-section="desk"]').click();
  });
  const close=async()=>{await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));};
  const setAlerts = async (show = true) => {
    alerts = show ? sampleAlerts : [];
    await page.evaluate(async () => (await import('./js/desk.js')).refreshAlerts());
    await page.locator('#hero-alerts').waitFor({state:show ? 'visible' : 'hidden'});
  };
  const showActivity = async () => {
    await page.evaluate(async () => {
      const { publishObservation } = await import('./js/api.js');
      const { renderRapid, onStrike } = await import('./js/signals.js');
      const now = () => Math.floor(Date.now()/1000);
      publishObservation([now(),0,3,7,270,3,1013,22.2,68,0,4,520,0,0,null,0,2.71,1,2.1]);
      renderRapid(2,270,now());
      await new Promise(resolve => setTimeout(resolve,1100));
      const at = now();
      publishObservation([at,0,3,7,270,3,1013,22.2,68,0,4,520,.9,1,null,0,2.71,1,3]);
      renderRapid(13,270,at);
      onStrike([at,7.4,100]);
    });
    await page.waitForFunction(() => document.querySelectorAll('#gauges [data-weather-active]').length === 3);
  };
  return {page,context,browser,origin,errors,reset,close,setAlerts,showActivity,forecast:fc,videoStartedAt};
}
module.exports={openCapture,ROOT,STEM};

async function capture() {
  const c=await openCapture(),p=c.page;
  const out=path.join(ROOT,'shots','release-4140');fs.mkdirSync(out,{recursive:true});
  const manifest=[];
  const shot=async(name,locator)=>{
    const file=`${STEM}-${name}.jpg`,dest=path.join(ROOT,'docs',file);
    await p.waitForTimeout(250);
    if(locator)await p.locator(locator).screenshot({path:dest,type:'jpeg',quality:88});
    else await p.screenshot({path:dest,type:'jpeg',quality:88});
    fs.copyFileSync(dest,path.join(ROOT,'marketing/images',file));manifest.push(file);
  };
  try {
    await p.locator('#planner-days > button[data-day="1"]').click();
    await shot('weather');
    await p.locator('#planner-compare').click();
    await p.locator('#planner-dialog').getByText('Station-adjusted blend',{exact:true}).waitFor();
    await shot('compare');
    await p.keyboard.press('Escape');
    await p.locator('#wall-enter').click();await shot('wall');
    await p.locator('#wall-exit').click();
    await p.locator('#desk-customize').click();await shot('layout-picker');
    await p.getByLabel('Arrange',{exact:true}).selectOption('gauges');
    await p.getByLabel('Move Wind earlier',{exact:true}).click();await p.getByLabel('Move Wind earlier',{exact:true}).click();
    await shot('layout-editor');
    await p.getByLabel('Navigation location',{exact:true}).selectOption('left');
    await p.getByLabel('Icon position',{exact:true}).selectOption('above');
    await p.getByRole('button',{name:'Done',exact:true}).click();await shot('arranged');
    await p.locator('#desk-customize').click();await p.locator('[data-customize-tab="themes"]').click();await shot('themes-picker');
    await p.locator('[data-customize-tab="style"]').click();await shot('desk-styles');
    await c.reset();await p.waitForTimeout(400);
    for(const [name,key]of [['violet','violet'],['abyss','abyss'],['copper','copper'],['light','light']]){
      await p.locator('#desk-customize').click();await p.locator('[data-customize-tab="themes"]').click();await p.locator(`[data-theme-choice="${key}"]`).click();await p.getByRole('button',{name:'Done',exact:true}).click();await shot(`theme-${name}`);
    }
    await c.reset();await p.waitForTimeout(400);
    await p.locator('#gauge-style').click();await shot('gauge-picker');await p.getByLabel('Close gauge styles',{exact:true}).click();
    for(const [name,key] of [['orbit','orbit'],['liquid','chrome'],['neon','neon'],['dial','dial'],['pixel','pixel']]){
      await p.locator('#gauge-style').click();await p.locator(`[data-gauge-style="${key}"]`).click();await shot(`gauge-${name}`,'#gauges');
    }
    await c.reset();await p.locator('.tab[data-section="data"]').click();await p.waitForTimeout(900);await shot('history');
    await p.locator('#btn-settings').click();await shot('settings');await p.locator('[data-settings-category="appearance"]').click();await shot('appearance');await p.locator('.settings-close').click();
    await c.reset();await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);await shot('mobile');
    await p.setViewportSize({width:1440,height:1130});await c.reset();
    await p.locator('.tab[data-section="lab"]').click();await p.waitForTimeout(1400);await shot('radar');
    await c.reset();
    await c.setAlerts(); await c.showActivity();
    await shot('alert-activity');
    await p.locator('#home-alert-details').click();
    await shot('alert-drawer');
    assert.deepEqual(c.errors, []);
    fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({files:manifest,errors:c.errors},null,2));
    console.log(JSON.stringify({files:manifest,errors:c.errors},null,2));
  } finally { await c.close(); }
}
if(require.main===module)capture().catch(e=>{console.error(e);process.exit(1);});
