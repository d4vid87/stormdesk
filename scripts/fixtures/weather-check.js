import '../js/boot.js?v=console-4154';
import { notifHistory, saveSettings, settings, sharedSettings } from '../js/app.js';
import { forecast, refreshAlerts } from '../js/desk.js';
import { refreshBoards } from '../js/boards.js';
import { chart } from '../js/charts.js';
import { renderRapid } from '../js/signals.js';
const $ = id => document.getElementById(id);
const check = (v, message) => { if (!v) throw Error(message); };
const wait = () => new Promise(resolve => setTimeout(resolve, 100));

async function checkPlanner() {
  const visible = id => !!$(id).getClientRects().length;
  const days = () => [...$('planner-days').querySelectorAll('button[data-day]')];
  const hours = () => [...$('planner-hours').querySelectorAll('button[data-hour]')];
  const selected = i => days()[i]?.getAttribute('aria-pressed') === 'true';
  const publish = detail => dispatchEvent(new CustomEvent('wd:forecast', { detail }));
  const original = forecast();
  check(visible('planner-days') && !visible('daycards') && days().length === 10, 'The default desk opens Planner with all ten saved days');
  check($('planner-source').textContent.includes('Saved'), 'Cached weather is labelled on the Planner itself');
  check($('gauges').getBoundingClientRect().bottom <= $('planner-days').getBoundingClientRect().top, 'Current readings appear above the forecast');
  check($('desk').scrollWidth <= $('desk').clientWidth + 1, 'Planner fits the viewport');
  days()[0].click();
  const title = $('planner-title').textContent;
  check(selected(0) && $('planner-previous').disabled && $('planner-range').textContent.includes('0°'), 'Today retains a zero low and has no previous day');
  $('planner-next').click();
  check(selected(1) && $('planner-title').textContent !== title, 'Next day updates the open forecast');
  $('planner-summary').click();
  check($('forecast-dialog').open && $('forecast-dialog').textContent.includes('77°'), 'Planner day details use the selected day');
  $('forecast-dialog').close();
  $('planner-previous').click();
  check(selected(0) && $('planner-title').textContent === title, 'Previous day restores the prior forecast');
  days().at(-1).click();
  check(selected(9) && $('planner-next').disabled && !hours().length && visible('planner-empty-hours'), 'Dates beyond the hourly horizon do not borrow another day’s hours');
  $('planner-compare').click();
  check($('planner-dialog').open && !$('planner-dialog').textContent.includes('Station-adjusted blend'), 'A date with no learned data does not claim an adjustment');
  $('planner-dialog').close();
  publish({current_conditions:{}, forecast:{daily:[], hourly:[]}});
  check(visible('planner-empty') && !days().length && !hours().length && !$('planner-title').textContent && $('planner-compare').disabled,
    'An empty forecast clears the previous dates, hours and comparison');
  publish(original);
  check(days().length === 10 && !visible('planner-empty'), 'New data restores Planner after an empty forecast');
  $('desk-customize').click();
  const layout = $('planner-layout');
  check(layout.value === 'planner', 'Planner is selected in Customize desk');
  layout.value = 'classic';
  layout.dispatchEvent(new Event('change', {bubbles:true}));
  $('desk-customize-dialog').close();
  await wait();
  check(visible('daycards') && !visible('planner-days') && settings().deskPlanner === false && !('deskPlanner' in sharedSettings()),
    'Classic remains a per-screen layout choice');
}

async function checkIdleWall() {
  const visible = () => !!$('wall-display').getClientRects().length;
  const stored = () => JSON.parse(localStorage.getItem('wd.settings'));
  check(settings().wallIdle && !('wallIdle' in sharedSettings()), 'Idle Wall display defaults on for this screen only');
  $('btn-settings').click();
  document.querySelector('[data-settings-category="appearance"]').click();
  const toggle = document.querySelector('#settings-appearance #set-wall-idle');
  check(toggle?.checked, 'Appearance offers a checked idle display setting');
  toggle.click();
  $('btn-save').click();
  await wait();
  check(stored().wallIdle === false, 'Appearance saves an opt-out');

  // Advance only the idle deadline. Weather, the clock and request timeouts keep real time.
  const nativeTimeout = window.setTimeout, nativeClear = window.clearTimeout;
  // Keep exact millisecond deadlines as the fake clock crosses powers of two.
  // A fractional start can leave a sub-nanosecond remainder at 2^21 ms and
  // rearm the real timer outside this fixture's simulated deadline queue.
  let now = Math.trunc(performance.now()), pending;
  try {
    performance.now = () => now;
    window.setTimeout = (callback, ms, ...args) => {
      if (ms !== 300000 && ms !== 240000) return nativeTimeout(callback, ms, ...args);
      pending = { callback, deadline: now + ms };
      return pending;
    };
    window.clearTimeout = id => { if (id === pending) pending = null; else nativeClear(id); };
    const advance = ms => {
      now += ms;
      check(pending?.deadline === now, 'Idle deadline is scheduled for ' + ms + ' ms from the previous step');
      const {callback} = pending;
      pending = null;
      callback();
    };
    const interact = type => window.dispatchEvent(new Event(type, {cancelable:true}));
    interact('keydown');
    check(!pending, 'Opted-out screens do not arm a Wall display timer');
    saveSettings({wallIdle:true});
    $('desk').scrollTop = 50;
    const top = $('desk').scrollTop;
    now += 240000;
    interact('pointermove');
    advance(60000);
    check(!visible(), 'Pointer motion resets the idle countdown');
    window.dispatchEvent(new Event('blur'));
    advance(240000);
    await wait();
    check(visible() && !settings().wallDisplay && !stored().wallDisplay,
      'An unfocused, visible desk enters Wall display after five idle minutes without pinning it');
    check($('wall-time').textContent && $('wall-days').children.length === 10 && $('wall-temp').textContent !== '—',
      'Idle display immediately reuses the current weather and clock');
    check($('desk').scrollTop === 0, 'Idle Wall display starts at the top');
    interact('pointermove');
    check(!visible() && $('desk').scrollTop === top, 'Mouse motion restores the same desk and scroll position');
    window.dispatchEvent(new Event('focus'));
    for (const type of ['keydown','wheel','pointerdown','touchstart']) {
      advance(300000);
      check(visible(), 'Idle display re-arms after returning to the desk');
      check(!interact(type) && !visible(), type + ' wakes the desk and consumes the first action');
      if (type === 'pointerdown' || type === 'touchstart') {
        $('wall-enter').click();
        check(!settings().wallDisplay, 'Wake clicks cannot activate the control underneath');
      }
    }
    $('btn-settings').click();
    advance(300000);
    check(!visible() && $('drawer').classList.contains('open'), 'An open settings drawer blocks idle Wall display');
    $('btn-close').click();
    saveSettings({deskRadar:true});
    await wait();
    check(!pending && !visible(), 'Radar is never covered by the idle wall');
    saveSettings({deskRadar:false});
    await wait();
    check(pending, 'Returning to the forecast restarts the idle timer');
    saveSettings({kioskCycleSec:30});
    check(!pending, 'Kiosk rotation owns the display while enabled');
    saveSettings({kioskCycleSec:0});
    advance(300000);
    check(visible(), 'Turning off kiosk rotation enables automatic Wall display again');
    saveSettings({wallIdle:false});
    check(!pending && !visible(), 'Opting out cancels the timer and wakes an idle screen');
  } finally {
    delete performance.now;
    window.setTimeout = nativeTimeout;
    window.clearTimeout = nativeClear;
    saveSettings({wallIdle:true});
    $('desk').scrollTop = 0;
  }
}

async function checkWallDisplay(observation, warning) {
  const visible = id => !!$(id)?.getClientRects().length && getComputedStyle($(id)).visibility !== 'hidden';
  const storedChoice = () => JSON.parse(localStorage.getItem('wd.settings')).wallDisplay;
  check(!settings().wallDisplay && !visible('wall-display'), 'A browser without the desktop preset starts on the regular forecast');
  $('btn-settings').click();
  document.querySelector('[data-settings-category="appearance"]').click();
  const toggle = document.querySelector('#settings-appearance #set-wall-display');
  check(toggle && !toggle.checked, 'Appearance offers the wall display setting');
  const group = toggle.closest('details');
  if (group) group.open = true;
  toggle.click();
  $('btn-save').click();
  await wait();
  window.dispatchEvent(new Event('pointermove'));
  check(visible('wall-display') && settings().wallDisplay, 'Wall display pinned through Appearance stays open during activity');
  check(storedChoice() === true && !('wallDisplay' in sharedSettings()), 'Wall display preference is saved only on this screen');
  const buttons = id => [...$(id).querySelectorAll(':scope > button')];
  const readings = buttons('wall-readings'), days = buttons('wall-days'), hours = buttons('wall-hours');
  check(readings.length === 8 && days.length === 10 && hours.length === 8, 'Wall display includes eight readings, ten days and eight hours');
  check(days[0].textContent.includes('78°') && days[0].textContent.includes('0°'), 'Wall forecast retains both the high and a zero low');
  // The seed starts one hour ago, so the current interval is row 1. Its rain
  // probabilities distinguish consecutive hours from the normal three-hour steps.
  check(hours.every((b, i) => b.textContent.includes(forecast().forecast.hourly[i + 1].precip_probability + '%')), 'Wall hours start with the current hour and advance hourly');
  days[1].click();
  check($('forecast-dialog').open && $('forecast-dialog').textContent.includes('77°'), 'Wall day opens the selected forecast');
  $('forecast-dialog').close();
  hours[2].click();
  check($('wall-hour-dialog')?.open, 'Wall hour opens forecast details');
  $('wall-hour-dialog').close();

  const next = [...observation];
  next[0] = Math.floor(Date.now()/1000); next[2] = 5; next[7] = 25; // SI station packet
  dispatchEvent(new CustomEvent('wd:ws-obs', { detail: next }));
  await wait();
  const wind = document.querySelector('#wall-readings > button[data-reading="g-wind"]');
  check($('wall-temp').textContent.includes('77°') && wind?.textContent.includes('11') && wind.textContent.includes('mph'), 'Wall readings follow live station updates in the chosen units');
  wind.click();
  check($('detail').classList.contains('open') && $('detail').dataset.selectedMetric === 'windAvg', 'Wall wind opens the station wind detail');
  $('detail-close').click();

  window.alertFixture = [warning];
  await refreshAlerts();
  check(visible('wall-display') && visible('hero-alerts') && visible('home-alert-details'), 'A warning remains readable on the wall without forcing radar');
  saveSettings({warningRadarOptIn:true});
  await wait();
  check(!$('desk-radar').hidden && !visible('wall-display'), 'Opted-in warning radar takes precedence over the wall display');
  saveSettings({warningRadarOptIn:false});
  await wait();
  check(visible('wall-display') && visible('wall-exit'), 'Returning to the forecast restores wall display and its exit');
  $('wall-exit').click();
  await wait();
  check(storedChoice() === false && !visible('wall-display') && visible('planner-days'), 'Exit restores Planner and saves the preference');
  check(visible('wall-enter'), 'The regular forecast offers a direct way back to the wall display');
  $('wall-enter').click();
  await wait();
  check(storedChoice() === true && visible('wall-display') && buttons('wall-days').length === 10, 'The wall shortcut restores loaded weather without a settings save');
  $('wall-exit').click();
  await wait();
  window.alertFixture = [];
  await refreshAlerts();
}

try {
  // Verify the current Station controls before exercising archived components.
  let panel;
  for (let attempt = 0; attempt < 35; attempt++) {
    await wait();
    panel = $('station').querySelector('div')?.shadowRoot;
    if (panel?.querySelector('.forecast-status')?.textContent.includes('Update delayed')
      && !panel.querySelector('.station').hidden) break;
  }
  check($('station').classList.contains('active') && panel?.querySelector('[name=deskLayout]')?.value === 'classic',
    'An existing uncustomized screen starts with Classic');
  check(panel.querySelector('.forecast-status').textContent.includes('Update delayed'),
    'Station view labels a saved forecast while the network is pending');
  const radar = panel.querySelector('.sd-layout .actions [data-action=radar]');
  check(radar?.href === 'https://app.hookecho.io/?dock=focus' && radar.target === '_blank' &&
    radar.relList.contains('noopener') && radar.relList.contains('noreferrer') &&
    radar.parentElement.children.length === 1 && radar.getClientRects().length,
    'Radar is the only layout action and opens HookEcho separately');
  check(!panel.querySelector('[data-action=exit]') && !panel.textContent.includes('All tools') &&
    panel.querySelector('[data-action=settings]')?.getClientRects().length,
    'Station keeps Settings and offers no exit to the old dashboard');
  // The hidden tab is wired only inside the isolated component harness.
  document.querySelector('.tab[data-section="desk"]').click();
  await wait();
  check($('desk').classList.contains('active') && localStorage.getItem('stormdesk.home') !== 'desk',
    'The fixture can exercise Planner without changing the saved start screen');
  check(!notifHistory().some(n => /High wind|Frost expected|Snow \/ ice/.test(n.title)), 'Saved weather does not trigger fresh warnings');
  check(forecast()?._cached, 'Saved forecast paints while network is pending');
  check($('hero-live').textContent.includes('Saved data'), 'Saved weather is labelled');
  check($('forecast-coverage').textContent.includes('Saved forecast'), 'Saved forecast label is visible outside details');
  check(!requests.some(u => u.includes('ensemble-api')), 'Closed advanced outlook makes no ensemble request');
  check(!requests.some(u => u.includes('models=') && u.includes('ensemble-api')), 'No hidden ensemble work');
  await checkPlanner();
  document.querySelector('#daycards .daycard').scrollIntoView();
  await wait(); await wait();
  const day = document.querySelector('#daycards .daycard');
  check(day.querySelector('.dc-agreement').textContent.includes('Wide'), `Model differences appear beside the day: ${day.dataset.agreement}; requests=${requests.filter(u=>u.includes('models=')).length}; forecastTop=${$('observatory-forecast').getBoundingClientRect().top}`);
  day.click();
  check($('forecast-dialog').textContent.includes('not accuracy'), 'Agreement explains its limits');
  $('forecast-dialog').close();
  check(document.querySelector('#daycards .daycard:last-child').dataset.agreement.includes('unavailable'), 'Days outside model coverage say unavailable');
  const fc = forecast(), now = Math.floor(Date.now()/1000);
  const skyRow = $('outlook-sky-times').firstElementChild, moon = $('status-moon-icon').firstElementChild;
  dispatchEvent(new CustomEvent('wd:device-status', {detail:{voltage:2.77,sensor_status:0}}));
  await Promise.resolve();
  check(document.querySelector('.status-device').dataset.state === 'reporting', 'Device reports update the sensor card');
  check(skyRow && skyRow === $('outlook-sky-times').firstElementChild && moon && moon === $('status-moon-icon').firstElementChild, 'Device reports preserve unrelated astronomy content');
  const windRow = $('observatory-local').lastElementChild;
  const o = [now,0,3,6,180,60,1010,20,60,0,2,100,.1,0,0,0,2.6,1,2];
  dispatchEvent(new CustomEvent('wd:ws-obs',{detail:o}));
  await wait();
  check(windRow === $('observatory-local').lastElementChild && windRow.textContent.includes(' S '), 'Station wind updates the existing local row');
  document.querySelector('[data-metric="windAvg"]').click();
  check($('detail-blurb').textContent.includes('Station observation'), 'Reading detail identifies station source');
  $('detail-close').click();
  document.querySelector('[data-metric="dew"]').click();
  check($('detail-blurb').textContent.includes('Forecast estimate'), 'Unmeasured fields retain forecast provenance');
  $('detail-close').click();
  check(['advanced-outlook','observatory-signals','activity-planner'].every(id => getComputedStyle($(id)).display === 'none'), 'Retired Weather sections are not displayed');
  check(!requests.some(u=>u.includes('ensemble-api')), 'Removed model section performs no hidden ensemble work');
  document.querySelector('.tab[data-section="data"]').click();
  $('history-range').value='24'; $('history-range').dispatchEvent(new Event('change',{bubbles:true}));
  $('history-compare').value='previous'; await refreshBoards();
  check($('history-comparison-status').textContent.includes('Dashed purple'), 'Previous-period comparison is labelled');
  const ranges = requests.filter(u=>u.includes('/history/tuples?from=')).map(u=>new URL(u));
  check(ranges.some(u=>+u.searchParams.get('to')- +u.searchParams.get('from') === 86400), 'Comparison requests only selected range');
  check($('snapshot-temp').textContent !== '—', 'Current readings survive comparison load');
  const canvas = $('c-temp'), pick = canvas._wdOpts.onPick, at = Date.now();
  const series = [
    {name:'current', color:'#43cfc3', data:[{x:at,y:0},{x:at+3600000,y:0}]},
    {name:'previous', color:'#b49be7', dash:[5,4], data:[{x:at,y:10,sourceX:at-86400000},{x:at+3600000,y:10,sourceX:at+3600000-86400000}]},
  ];
  canvas.scrollIntoView(); await wait();
  chart(canvas, series, {onPick:pick});
  const clickReading = (x, y) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('click', {bubbles:true,clientX:rect.left+x,clientY:rect.top+y}));
  };
  const highY = 8 + (canvas.clientHeight - 24) / 12;
  const lowY = 8 + (canvas.clientHeight - 24) * 11 / 12;
  clickReading(35, highY);
  check($('detail-title').textContent.includes(new Date(at-86400000).toLocaleString([],{weekday:'short',month:'short',day:'numeric'})), 'Clicking comparison line opens original timestamp');
  $('detail-close').click();
  clickReading(35, lowY);
  check($('detail-title').textContent.includes(new Date(at).toLocaleString([],{weekday:'short',month:'short',day:'numeric'})), 'Clicking current line opens current timestamp');
  $('detail-close').click();
  let selected = null;
  chart(canvas, series, {onPick:(p,name)=>{selected={p,name};}});
  clickReading(34 + (canvas.clientWidth - 40) / 2, highY);
  check(selected?.name === 'previous' && Number.isFinite(selected.p.sourceX), 'Sparse comparison line selects a real historical sample between endpoints');
  selected = null;
  clickReading(5, highY);
  check(selected === null, 'Clicks outside the plot do not select readings');
  chart(canvas, [{...series[0],type:'bar',data:series[0].data.map(p=>({...p,y:5}))}, series[1]], {onPick:(p,name)=>{selected={p,name};}});
  clickReading(35, lowY);
  check(selected?.name === 'current', 'Clicking inside a rain bar selects that series');
  chart(canvas, [], {onPick:pick});
  clickReading(35, highY);
  check(!$('detail').classList.contains('open'), 'Empty charts cannot select an old reading');
  $('history-compare').value='year'; await refreshBoards();
  check($('history-comparison-status').textContent.includes('Dashed purple'), 'Previous-year comparison loads');
  window.failHistory=true;
  $('history-range').value='168'; $('history-range').dispatchEvent(new Event('change',{bubbles:true}));
  await refreshBoards();
  check($('history-comparison-status').textContent.includes('Comparison unavailable'), 'Missing earlier history has an explicit error');
  check($('snapshot-temp').textContent !== '—', 'Comparison failure preserves primary period');
  window.failHistory=false;
  document.querySelector('.tab[data-section="desk"]').click();
  $('desk').scrollTop = 0;
  const readAlerts = $('home-alert-details'), drawer = $('radar-alert-dialog');
  const alert = {
    properties: {event:'Tornado Warning', headline:'Warning for test county',
      description:'A complete weather bulletin. <img src=x onerror=alert(1)>', instruction:'Take shelter.',
      severity:'Extreme', senderName:'Test weather service', areaDesc:'Test County', expires:new Date(Date.now()+600000).toISOString()},
    geometry:{type:'Polygon',coordinates:[[[-98,35],[-97,35],[-97,36],[-98,35]]]},
  };
  const advisory = {properties:{event:'Wind Advisory',description:'Gusty conditions.', severity:'Moderate'}};
  window.alertFixture = [advisory];
  await refreshAlerts();
  readAlerts.click();
  check(drawer.open && drawer.dataset.from === 'home' && drawer.textContent.includes('Gusty conditions.'), 'Home opens actual advisory details');
  window.alertFixture = [advisory, alert, {properties:{event:'Expired alert',expires:new Date(0).toISOString()}}];
  await refreshAlerts();
  check(drawer.querySelector('article h3').textContent === 'Tornado Warning', 'Open drawer updates and prioritizes warning');
  check(drawer.querySelectorAll('article').length === 2 && !drawer.querySelector('img'), 'Expired alert excluded and provider text stays inert');
  check(drawer.textContent.includes('Take shelter.') && drawer.textContent.includes('Test weather service'), 'Complete instructions and issuing agency are readable');
  check($('hero-alerts').textContent.includes('Take shelter.'), 'Home card shows official warning instructions');
  check($('desk').classList.contains('active') && !$('desk-radar-frame').getAttribute('src') && !$('lab-frame').getAttribute('src'), 'Warning defaults to Home, including an old saved radar preference');
  check(settings().warningRadarOptIn === false && !('warningRadarOptIn' in sharedSettings()), 'Warning radar requires an explicit screen-local opt-in');
  const rect = drawer.getBoundingClientRect();
  check(rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight + 1, 'Alert drawer fits its viewport');
  drawer.querySelector('form button').click(); await wait();
  check(!drawer.open && document.activeElement === readAlerts, 'Closing the panel restores focus to Read alert');
  check(!drawer.open && $('desk').classList.contains('active'), 'Warning does not auto-open the popup or switch to Radar');
  saveSettings({warningRadarOptIn:true, deskRadar:false});
  check(!$('desk-radar').hidden, 'Explicit opt-in can reveal desk radar during the warning');
  saveSettings({warningRadarOptIn:false});
  check($('desk-radar').hidden, 'Disabling warning radar restores forecast view');
  readAlerts.click();
  drawer.querySelector('.alert-radar-action').click();
  check(!drawer.open && $('lab').classList.contains('active'), 'Explicit alert action opens radar');
  check($('lab-frame').src.includes('-97.5,35.5,7'), 'Radar centers the warning geometry');
  $('radar-banner-details').click();
  check(drawer.open && drawer.querySelectorAll('article').length === 1, 'Radar warning reader retains warning-only scope');
  drawer.close(); await wait();
  document.querySelector('.tab[data-section="desk"]').click();
  window.alertFixture = [];
  await refreshAlerts();
  check($('hero-alerts').dataset.state === 'clear', 'A successful empty result clears the alert');
  const gaugeBadge = id => document.querySelector(`[data-panel="${id}"] .gauge-activity`)?.textContent;
  const emit = (type, detail) => dispatchEvent(new CustomEvent(type, { detail }));
  const t = Math.floor(Date.now()/1000);
  const dry = [...o], wet = [...o];
  dry[0] = t - 2; dry[12] = 0;
  wet[0] = t - 1; wet[12] = .4;
  emit('wd:ws-obs', dry);
  emit('wd:ws-obs', wet);
  const oldWind = $('signal-wind').textContent;
  renderRapid(2, 90, t-2);
  renderRapid(11, 270, t-1);
  check($('signal-wind').textContent === oldWind, 'Wind packets skip the inactive Local signals page');
  emit('wd:ws-strike', [t, 10, 100]);
  await wait();
  check(gaugeBadge('g-rain') === 'Rain detected', 'Measured interval rain visibly accents the rain gauge');
  check(gaugeBadge('g-wind')?.includes('Wind picked up'), 'Rapid wind pickup is visible on Home');
  check(gaugeBadge('g-ltg')?.includes('6.2 mi') && $('g-ltg').textContent.includes('6.2 mi'), 'Lightning distance appears immediately on Home');
  check(document.querySelectorAll('#gauges [data-weather-active]').length === 3, 'Only the active gauges get emphasis');
  check(!document.querySelector('[data-panel="g-wind"]').getAnimations({subtree:true}).some(a => a.playState === 'running'), 'Motion-off mode keeps highlights still');
  document.querySelector('[data-view="signals"]').click();
  check($('signal-wind').textContent === '24.6 mph' && $('signal-wind-sub').textContent === 'W 270°', 'Opening Local signals paints the latest wind packet');
  const windText = $('signal-wind').firstChild;
  renderRapid(11, 270, t);
  check($('signal-wind').firstChild === windText, 'Unchanged wind preserves the displayed text node');
  document.querySelector('.tab[data-section="desk"]').click();
  const choose = (label, value) => {
    const select = document.querySelector(`#desk-customize-dialog select[aria-label="${label}"]`);
    check(!!select, `Missing customization control ${label}`);
    select.value = value;
    select.dispatchEvent(new Event('change', {bubbles:true}));
  };
  $('desk-customize').click();
  choose('Display for Winter impact', 'hidden');
  check(getComputedStyle($('balanced-winter')).display === 'none', 'A hidden panel leaves the layout');
  choose('Display for Precipitation outlook', 'expanded');
  check($('forecast-precip').getBoundingClientRect().height >= 288, 'Expanded panels gain room');
  choose('Arrange', 'gauges');
  choose('Display for Wind', 'expanded');
  check(getComputedStyle(document.querySelector('[data-panel="g-wind"]')).gridColumnStart === 'span 2', 'Expanded gauge spans two columns');
  choose('Display for Humidity', 'hidden');
  check(getComputedStyle(document.querySelector('[data-panel="g-hum"]')).display === 'none', 'A hidden gauge leaves the layout');
  check(settings().deskLayout.display['g-hum'] === 'hidden', 'The display preference is saved');
  [...$('desk-customize-dialog').querySelectorAll('button')].find(b => b.textContent === 'Restore default layout').click();
  check(getComputedStyle($('balanced-winter')).display !== 'none', 'Reset restores hidden weather panels');
  $('desk-customize-dialog').close();
  const firstScene = document.querySelector('#daycards .daycard:first-child .sf-scene');
  const rainScene = document.querySelector('#daycards .daycard:nth-child(2) .sf-scene');
  const thirdScene = document.querySelector('#daycards .daycard:nth-child(3) .sf-scene');
  const laterRain = document.querySelector('#daycards .daycard:nth-child(4) .sf-rainfall');
  const stormCard = laterRain.closest('.daycard');
  const bolt = stormCard.querySelector('.sf-lightning');
  const gaugeIcon = document.querySelector('#gauges .wx-icon:not(.wx-unavailable)');
  const anim = (scene, selector) => getComputedStyle(scene.querySelector(selector)).animationName;
  rainScene.closest('.daycard').scrollIntoView();
  // A headless tab can start unfocused. Exercise both desktop window states.
  window.dispatchEvent(new Event('focus'));
  saveSettings({motion:'full'});
  await wait();
  check(anim(firstScene,'.sf-sun') === 'st-compat-sun', 'Compatibility renderer visibly animates the sun in the first forecast');
  const rainLayer = $('forecast-rain');
  // The observer fires before the animation frame that sizes the canvas.
  // Give both a chance to run on a busy headless renderer.
  for (let attempt = 0; attempt < 10 && rainLayer?.hidden; attempt++) await wait();
  check(rainLayer && !rainLayer.hidden, 'Compatibility renderer starts a shared rain layer');
  const rainCanvas = rainLayer.querySelector('canvas');
  const pixels = rainCanvas.getContext('2d');
  for (const [group, condition] of [[rainScene.querySelector('.sf-rainfall'), 'rain'], [laterRain, 'thunderstorms']]) {
    check(getComputedStyle(group.querySelector('.sf-drop')).visibility === 'hidden', 'Animated drops replace the static artwork');
    const source = group.getBoundingClientRect(), layer = rainCanvas.getBoundingClientRect();
    const scale = rainCanvas.width / layer.width;
    const capture = () => pixels.getImageData(Math.round((source.left - layer.left) * scale), Math.round((source.top - layer.top) * scale),
      Math.round(source.width * scale), Math.round(source.height * scale)).data;
    const before = capture();
    await wait();
    const after = capture();
    check(before.some((sample, i) => sample !== after[i]), `Falling drops visibly move on ${condition} days`);
  }
  const waitForBolt = async (flashing, limit) => {
    const start = performance.now();
    do {
      await new Promise(requestAnimationFrame);
      if ((Number(getComputedStyle(bolt).opacity) > 0.8) === flashing) return performance.now();
    } while (performance.now() - start < limit);
    throw Error(flashing ? 'The forecast bolt should flash promptly' : 'The forecast bolt should dim within 250ms');
  };
  await waitForBolt(false, 1200);
  const flash = await waitForBolt(true, 2000);
  check((await waitForBolt(false, 250)) - flash < 250, 'Lightning is a short flash');
  check((await waitForBolt(true, 2000)) - flash < 2000, 'The next flash arrives within two seconds');
  check(anim(thirdScene,'.sf-cloud') === 'none', 'Compatibility renderer avoids parallel forecast layers');
  check(getComputedStyle(gaugeIcon,'::after').animationName === 'none', 'Compatibility renderer avoids idle gauge effects');
  gaugeIcon.closest('.gauge').focus({preventScroll:true});
  check(anim(gaugeIcon,'svg') === 'wx-compat-accent' && anim(firstScene,'.sf-sun') === 'none', 'A focused gauge animates in place of the forecast');
  thirdScene.closest('button').focus({preventScroll:true});
  check(anim(thirdScene,'.sf-cloud') === 'st-compat-drift', 'Keyboard focus brings the selected forecast to life');
  check(anim(firstScene,'.sf-sun') === 'none' && !rainLayer.hidden, 'A focused forecast still shows wet days moving');
  thirdScene.closest('button').blur();
  window.dispatchEvent(new Event('blur'));
  await wait();
  check(rainLayer.hidden && !stormCard.hasAttribute('data-storm-lit'), 'Unfocused WebKit windows stop the rain loop and release the bolt');
  check(!$('hero-icon').querySelector('img[src*="icons/anim/"]'), 'Unfocused WebKit does not run an independent SVG timeline');
  check(!$('desk').getAnimations({subtree:true}).some(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity), 'No endless animations in the background desk');
  window.dispatchEvent(new Event('focus'));
  await wait();
  check(!rainLayer.hidden && anim(firstScene,'.sf-sun') === 'st-compat-sun', 'Focus restores full motion without waiting for a new forecast');
  saveSettings({motion:'off'});
  await wait();
  check(anim(firstScene,'.sf-sun') === 'none' && rainLayer.hidden && !stormCard.hasAttribute('data-storm-lit'), 'Turning off motion stops the compatibility animations');
  window.__WD_SOFTWARE_RENDERER = false;
  window.__WD_LINUX_WEBKIT = true;
  saveSettings({motion:'full'});
  await wait();
  check(!rainLayer.hidden && anim(firstScene,'.sf-sun') === 'st-compat-sun', 'Accelerated Linux WebKit shares the forecast canvas too');
  // Drive just the inactivity deadline without sleeping for 12 seconds.
  const nativeTimeout = window.setTimeout;
  let idle;
  try {
    window.setTimeout = (callback, ms, ...args) => {
      if (ms === 12000) { idle = callback; return 0; }
      return nativeTimeout(callback, ms, ...args);
    };
    window.dispatchEvent(new Event('pointerdown'));
    check(idle, 'Linux desktop arms an idle deadline after interaction');
    idle();
  } finally { window.setTimeout = nativeTimeout; }
  await wait();
  check(rainLayer.hidden && document.documentElement.dataset.motion === 'full', 'Inactivity rests decoration without changing motion or radar policy');
  window.dispatchEvent(new Event('keydown'));
  await wait();
  check(!rainLayer.hidden, 'Keyboard input resumes the forecast immediately');
  saveSettings({motion:'continuous'});
  window.dispatchEvent(new Event('blur'));
  await wait();
  check(!rainLayer.hidden, 'Continuous motion keeps a visible wall display moving');
  window.dispatchEvent(new Event('focus'));
  saveSettings({motion:'off'});
  window.__WD_LINUX_WEBKIT = false;
  saveSettings({motion:'full'});
  check(getComputedStyle(thirdScene.querySelector('.sf-cloud')).animationName === 'st-cloud-drift', 'Full motion keeps layered forecasts on other renderers');
  saveSettings({motion:'off'});
  $('desk').scrollTop = 0;
  check(document.documentElement.scrollWidth <= innerWidth, 'Weather layout fits the viewport');
  saveSettings({deskPlanner:true});
  await wait();
  await checkIdleWall();
  await checkWallDisplay(o, alert);
  // A failed request starts the source backoff, so exercise it after the wall warning.
  window.failAlerts = true;
  await refreshAlerts().catch(() => {});
  check($('hero-alerts').dataset.state === 'unavailable', 'An unavailable feed cannot claim that alerts are clear');
  document.body.dataset.weatherCheck='ok';
} catch(error) { document.body.dataset.weatherCheck=error.message; console.error(error); }
