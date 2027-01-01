import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const weather = (await readFile(join(root, '.github/ci/fixture.js'), 'utf8')).split("addEventListener('load'")[0];
const station = await readFile(join(root, 'scripts/fixtures/planner-station.js'), 'utf8');
// The archived Planner, Wall and forecast tests need their original component
// navigation. Owner and public-viewer checks below use the shipping router.
const componentMode = '<script>window.__WD_LEGACY_FIXTURE = true;</script>';
const seed = `<script>${weather}
fc.current_conditions.wind_gust = 150;
fc.forecast.daily[0].air_temp_low = 0;
['clear-day','rainy','cloudy','thunderstorm'].forEach((icon,i) => { fc.forecast.daily[i].icon = icon; });
window.__WD_SOFTWARE_RENDERER = true;
fc.forecast.hourly[0].conditions = 'Snow';
window.fixtureForecast = fc;
localStorage.setItem('wd.settings', JSON.stringify({wallDisplay:false,stationSource:'ecowitt',stationName:'Test station',lat:32.75,lon:-97.33,units:'imperial',deskRadar:false,stormAuto:true,eco:'off',motion:'off'}));
localStorage.setItem('wd.setupComplete', '1');
localStorage.setItem('wd.cache.forecast:ecowitt::32.75:-97.33:imperial::auto:["","","","",""]',JSON.stringify(fc));
window.requests = [];
if (window.__WD_PUBLIC) {
  localStorage.setItem('stormdesk.public.home','desk');
  const owner = JSON.parse(localStorage.getItem('wd.settings'));
  localStorage.setItem('wd.settings', JSON.stringify({...owner, token:'owner-token'}));
  localStorage.setItem('wd.editorToken','stored-editor-token');
  window.ownerSettings = localStorage.getItem('wd.settings');
}
window.fetch = async (input) => {
  const url = new URL(input, location.href); requests.push(url.href);
  const reply = j => new Response(JSON.stringify(j), {headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  if(url.pathname === '/config-public') return reply({settings:{stationName:'Shared station',lat:32.75,lon:-97.33}});
  if(url.pathname === '/alerts/active') return window.failAlerts ? new Response('{}',{status:503}) : reply({features:window.alertFixture || []});
  if(url.pathname.endsWith('sites.json')) return reply([]);
  if(url.pathname === '/history/tuples') {
    if(window.failHistory && +url.searchParams.get('to') < now - 180*86400) return new Response('{}',{status:503});
    const end = +(url.searchParams.get('to') || now), start = +(url.searchParams.get('from') || end-10800);
    return reply({obs:Array.from({length:12},(_,i)=>[start+(end-start)*i/12,0,3,6,180,60,1010,20+i,60,0,2,100,.1,0,0,0,2.6,1,2])});
  }
  if(url.hostname === 'api.open-meteo.com' && url.searchParams.has('current')) return new Promise(()=>{});
  if(url.hostname === 'ensemble-api.open-meteo.com') return reply({hourly:{time:[new Date(now*1000).toISOString()],temperature_2m_member01:[70],temperature_2m_member02:[74]}});
  if(url.hostname === 'api.open-meteo.com' && url.searchParams.has('models')) return reply({hourly:{time:[new Date((day+3600)*1000).toISOString()],temperature_2m_gfs_seamless:[70],temperature_2m_ecmwf_ifs025:[78]}});
  return new Response('{}', {status:503});
};</script>`;
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    const file = ['/fixtures/weather-check.js','/fixtures/station-menus.js'].includes(path) ? join(root, 'scripts', path) : join(root, 'site', ['/', '/wall', '/owner', '/public', '/station', '/native'].includes(path) ? 'index.html' : path);
    let body = await readFile(file);
    if (['/', '/wall', '/station'].includes(path)) body = Buffer.from(body.toString().replace('<head>', '<head>'+componentMode));
    if(path === '/') body = Buffer.from(body.toString().replace('</head>',seed+'</head>').replace('</body>','<script type="module" src="/fixtures/weather-check.js"></script></body>'));
    if(path === '/wall') body = Buffer.from(body.toString().replace('</head>', '<script>window.__WD_WALL_DISPLAY=!location.search; window.wallErrors=[]; addEventListener("error", e=>wallErrors.push(e.message));</script>'+seed+'</head>'));
    if(path === '/public') body = Buffer.from(body.toString().replace('</head>','<script>window.__WD_PUBLIC=true;</script>'+seed+'</head>'));
    if(path === '/owner') body = Buffer.from(body.toString().replace('</head>',seed+'</head>'));
    if(path === '/native') body = Buffer.from(body.toString().replace('</head>', seed + `<script>
      window.__TAURI__ = {core: {invoke: async () => {}}};
      const prefs = JSON.parse(localStorage.getItem('wd.settings'));
      prefs.savedStations = [{id:'one',name:'Home'}, {id:'two',name:'Lake'}];
      prefs.radarSite = 'KFWS';
      localStorage.setItem('wd.settings',JSON.stringify(prefs));
    </script></head>`));
    if(path === '/station') body = Buffer.from(body.toString().replace('</head>', '<script>'+weather+station+'</script></head>'));
    res.setHeader('Content-Security-Policy', "connect-src 'self'; frame-src 'self'; img-src 'self' data: blob:");
    res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':'text/html');
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const profile = await mkdtemp(join(tmpdir(),'stormdesk-weather-'));
try {
  await mkdir(join(root,'shots'),{recursive:true});
  for(const size of ['1280,900','996,1132','412,915']) {
    const browser = spawn(process.env.CHROME || 'chromium', ['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
      '--user-data-dir='+join(profile,size),'--remote-debugging-port=0','about:blank']);
    let errors = '', socket;
    browser.stderr.on('data', chunk => { errors += chunk; });
    const timer = setTimeout(() => browser.kill(), 30000);
    const pause = () => new Promise(resolve => setTimeout(resolve, 100));
    try {
      for (let i=0; i<100 && !errors.includes('DevTools listening on'); i++) await pause();
      const endpoint = errors.match(/DevTools listening on (ws:\/\/[^\s]+)/)?.[1];
      assert.ok(endpoint, errors);
      const port = new URL(endpoint).port;
      const pages = await (await fetch('http://127.0.0.1:'+port+'/json')).json();
      socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
      await new Promise((resolve,reject) => { socket.addEventListener('open',resolve); socket.addEventListener('error',reject); });
      let id=0; const pending=new Map();
      socket.addEventListener('message', event => {
        const message=JSON.parse(event.data), task=pending.get(message.id);
        if(task) { pending.delete(message.id); message.error ? task.reject(Error(JSON.stringify(message.error))) : task.resolve(message.result); }
      });
      const send=(method,params={})=>new Promise((resolve,reject)=>{
        const key=++id; pending.set(key,{resolve,reject}); socket.send(JSON.stringify({id:key,method,params}));
      });
      const [width,height]=size.split(',').map(Number);
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      const origin = 'http://127.0.0.1:'+server.address().port;
      await send('Page.navigate',{url:origin+'/?full=1#station'});
      let status;
      for(let i=0;i<150;i++) {
        const result=await send('Runtime.evaluate',{expression:'document.body?.dataset.weatherCheck',returnByValue:true});
        status=result.result.value;
        if(status) break;
        await pause();
      }
      const shot=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(join(root,'shots','weather-'+size.replace(',','x')+'.png'),Buffer.from(shot.data,'base64'));
      assert.equal(status,'ok');
      // Desktop can request wall mode before any UI is mounted. The saved
      // forecast arrives synchronously while the network request is pending.
      if (width === 1280 || width === 996) {
        const launch = width === 1280 ? '/wall' : '/wall?wall=1&full=1';
        await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+launch});
        let startup;
        for (let i=0; i<100; i++) {
          startup = (await send('Runtime.evaluate',{expression:`(() => {
            if (!window.wallErrors) return;
            if (wallErrors.length) return {errors:wallErrors};
            if (!document.getElementById('wall-display')?.getClientRects().length) return;
            return {
              search: location.search,
              temperature: document.getElementById('wall-temp')?.textContent,
              rain: document.querySelector('#wall-readings [data-reading="g-rain"]')?.firstElementChild.textContent,
              days: document.querySelectorAll('#wall-days > button').length,
              hours: document.querySelectorAll('#wall-hours > button').length
            };
          })()`,returnByValue:true})).result.value;
          if (startup?.errors || (startup?.days && startup?.hours && startup.temperature?.includes('72°'))) break;
          await pause();
        }
        assert.deepEqual(startup,{search:width === 1280 ? '' : '?full=1',temperature:'72°',rain:'Rain today',days:10,hours:8},'Explicit wall launches restore saved weather and consume only the wall parameter');
        const totals = await send('Runtime.evaluate',{expression:`(() => {
          const rain = document.querySelector('#wall-readings [data-reading="g-rain"]');
          const read = measured => {
            const data = structuredClone(window.fixtureForecast);
            data.current_conditions.precip_accum_local_day = measured;
            data.current_conditions.forecast_rain_today = 1.25;
            dispatchEvent(new CustomEvent('wd:forecast',{detail:data}));
            return [rain.firstElementChild.textContent, rain.querySelector('b').textContent];
          };
          return [read(0), read(null)];
        })()`,returnByValue:true});
        assert.deepEqual(totals.result.value,[['Rain today','0.00'],['Rain forecast','1.25']],'Zero observed rain takes precedence over a model estimate');
      }
      // Exercise the shipping router with a saved dashboard preference on a
      // bare launch as well as old bookmarks.
      await send('Runtime.evaluate',{expression:`
        localStorage.setItem('stormdesk.home','desk');
        localStorage.setItem('stormdesk.layout','wind');
        localStorage.setItem('stormdesk.theme','sonar');
      `});
      const ownerLaunch = width === 1280 ? '/owner#desk' : width === 996 ? '/owner' : '/owner?full=1#signals';
      await send('Page.navigate',{url:origin+ownerLaunch});
      let owner;
      for (let i=0;i<80;i++) {
        owner = (await send('Runtime.evaluate',{expression:`(() => {
          if (location.pathname !== '/owner') return;
          const panel = document.querySelector('#station > div')?.shadowRoot;
          const settings = panel?.querySelector('[data-action=settings]');
          if (!settings?.getClientRects().length) return;
          const drawer = document.getElementById('drawer');
          settings.focus();
          settings.click();
          const opened = drawer.classList.contains('open');
          document.getElementById('btn-close').click();
          return {
            fixture: !!window.__WD_LEGACY_FIXTURE,
            hash: location.hash,
            layout: panel.querySelector('[name=deskLayout]').value,
            theme: panel.querySelector('[name=deskTheme]').value,
            actions: [...panel.querySelectorAll('.actions > *')].map(node => node.dataset.action),
            exit: !!panel.querySelector('[data-action=exit]') || panel.textContent.includes('All tools'),
            settings: opened && !drawer.classList.contains('open') && panel.activeElement === settings
          };
        })()`,returnByValue:true})).result.value;
        if (owner) break;
        await pause();
      }
      assert.deepEqual(owner, {fixture:false,hash:'#station',layout:'wind',theme:'sonar',actions:['radar'],exit:false,settings:true},
        'Saved dashboard and old bookmark open Station with the chosen layout, Radar and working Settings');
      const menus = await send('Runtime.evaluate', {
        expression: "import('/fixtures/station-menus.js').then(m => m.checkStationMenus())",
        awaitPromise:true, returnByValue:true,
      });
      assert.equal(menus.result.value, true, menus.exceptionDetails?.exception?.description || 'Station menus');
      await send('Runtime.evaluate',{expression:`
        document.activeElement.blur();
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'2'}));
        location.hash = 'data';
      `});
      await pause();
      const active = await send('Runtime.evaluate',{expression:`[
        location.hash,
        ...[...document.querySelectorAll('section.page')].filter(el => el.getClientRects().length).map(el => el.id)
      ]`,returnByValue:true});
      assert.deepEqual(active.result.value,['#station','station'],'Number keys and old hashes cannot reopen the dashboard');
      const stationShot = await send('Page.captureScreenshot',{format:'png'});
      await writeFile(join(root,'shots','station-'+size.replace(',','x')+'.png'),Buffer.from(stationShot.data,'base64'));
      if (width === 412) {
        await send('Page.navigate',{url:origin+'/native?wall=1#desk'});
        let native;
        for (let i=0;i<80;i++) {
          native = (await send('Runtime.evaluate',{expression:`(async () => {
            if (location.pathname !== '/native') return;
            const panel = document.querySelector('#station > div')?.shadowRoot;
            const action = panel?.querySelector('button[data-action=radar]');
            if (!action?.getClientRects().length) return;
            const picker = document.getElementById('station-switch');
            const available = !picker.hidden && picker.options.length === 2;
            panel.querySelector('[data-action=settings]').click();
            const inert = picker.inert;
            document.getElementById('btn-close').click();
            const dialog = document.getElementById('station-radar');
            action.focus();
            action.click();
            const open = dialog.open && !!dialog.querySelector('#lab-radar-still:not([hidden])');
            dialog.querySelector('button').click();
            await new Promise(resolve => setTimeout(resolve,50));
            return [location.hash, panel.querySelector('[name=deskLayout]').value,
              localStorage.getItem('stormdesk.layout'), available, inert, !picker.inert,
              open, !dialog.open, panel.activeElement === action, !document.getElementById('lab-frame').src];
          })()`,awaitPromise:true,returnByValue:true})).result.value;
          if (native) break;
          await pause();
        }
        assert.deepEqual(native,['#station','wall','wind',true,true,true,true,true,true,true],
          'Native Wall uses Station, preserves preferences, isolates Settings and closes Radar back to the same action');
      }
      await send('Page.navigate',{url:origin+'/public#lab'});
      let viewer;
      for(let i=0;i<100;i++) {
        const result=await send('Runtime.evaluate',{expression:`(() => {
          if (!window.__WD_PUBLIC || !document.body?.classList.contains('public')) return;
          const saved = JSON.parse(localStorage.getItem('wd.publicSettings') || '{}');
          const panel = document.querySelector('#station > div')?.shadowRoot;
          if (saved.stationName !== 'Shared station' || !panel?.querySelector('[data-action=radar]')?.getClientRects().length) return;
          return {
            station: location.hash === '#station' && !window.__WD_LEGACY_FIXTURE,
            settingsHidden: document.getElementById('btn-settings').hidden && !panel.querySelector('[data-action=settings]'),
            pairingHidden: document.getElementById('pair-viewer').hidden,
            ownerUnchanged: localStorage.getItem('wd.settings') === ownerSettings,
            publicReads: requests.filter(url => new URL(url).pathname === '/config-public').length,
            privateReads: requests.filter(url => new URL(url).pathname === '/config').length
          };
        })()`,returnByValue:true});
        viewer=result.result.value;
        if(viewer) break;
        await pause();
      }
      assert.deepEqual(viewer,{station:true,settingsHidden:true,pairingHidden:true,ownerUnchanged:true,publicReads:1,privateReads:0});
      if (width === 1280) {
        for (const query of ['?full=1', '?full=1&replay']) {
          await send('Page.navigate',{url:origin+'/station'+query+'#desk'});
          let stationCheck;
          for(let i=0;i<80;i++) {
            const state = await send('Runtime.evaluate', {expression:'location.search === '+JSON.stringify(query)+' && document.body?.dataset.stationCheck', returnByValue:true});
            stationCheck = state.result.value;
            if (stationCheck) break;
            await pause();
          }
          assert.equal(stationCheck,'ok');
        }
      }
    } finally {
      clearTimeout(timer); socket?.close();
      const closed = new Promise(resolve => browser.once('close', resolve));
      if (browser.exitCode == null) { browser.kill(); await closed; }
    }
  }
  console.log('Weather UI: Station-only navigation, Radar, Settings and read-only sharing passed at three viewport sizes. Planner, Classic, saved boot, alerts, radar opt-in, gauge events, customization, pinned and idle Wall display, station blend and Tempest hours also passed.');
} finally { server.close(); await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100}); }
