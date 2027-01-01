// Synthetic forecast + station report for CI. The Desk paints nothing without one, and a
// screenshot of an empty page proves nothing. Fixed values, moving timestamps: the sun has to be
// up for the day layouts, and every chart wants times near now.
const now = Math.floor(Date.now() / 1000);
const day = Math.floor(now / 86400) * 86400;

const daily = Array.from({ length: 10 }, (_, i) => ({
  day_start_local: day + i * 86400,
  air_temp_high: 78 - i,
  air_temp_low: 58 - i,
  conditions: 'Partly Cloudy',
  icon: i % 3 === 0 ? 'partly-cloudy-day' : i % 3 === 1 ? 'rainy' : 'clear-day',
  precip_probability: (i * 10) % 70,
  precip_accum: i % 3 === 1 ? 0.28 : 0,
  wind_avg: 6 + i % 5,
  sunrise: day + i * 86400 + 6 * 3600 + 40 * 60,
  sunset: day + i * 86400 + 19 * 3600 + 50 * 60,
}));

const hourly = Array.from({ length: 72 }, (_, i) => ({
  time: now - 3600 + i * 3600,
  air_temperature: 70 + 8 * Math.sin(i / 4),
  feels_like: 70 + 8 * Math.sin(i / 4),
  relative_humidity: 55 + (i % 20),
  cloud_cover: 40 + i % 50,
  precip_probability: (i * 7) % 90,
  precip: (i % 9 === 0) ? 0.02 : 0,
  precip_period: 'preceding-hour', precip_source: 'Synthetic CI fixture',
  visibility: i > 3 && i < 7 ? 800 : 10000,
  wind_avg: 6 + (i % 5),
  wind_gust: 12 + (i % 9),
  wind_direction: (i * 17) % 360,
  sea_level_pressure: 1013 + Math.sin(i / 6),
  uv: Math.max(0, 6 - Math.abs(12 - (i % 24))),
  conditions: 'Partly Cloudy',
  icon: 'partly-cloudy-day',
}));

const fc = {
  latitude: 32.75, longitude: -97.33, timezone: 'America/Chicago', elevation: 180,
  current_conditions: {
    time: now, conditions: 'Partly Cloudy', icon: 'partly-cloudy-day',
    air_temperature: 72.4, feels_like: 74.1, dew_point: 61.2, relative_humidity: 68,
    sea_level_pressure: 1014.2, station_pressure: 993.1, pressure_trend: 'steady',
    wind_avg: 7.2, wind_gust: 14.6, wind_direction: 190, uv: 4, brightness: 42000,
    solar_radiation: 520, precip_accum_local_day: 0.12, visibility: 16093,
    cloud_cover: 64, cloud_base_estimate: 780, freezing_level: 3780,
    air_density: 1.18, wet_bulb_temperature: 65.8, lightning_strike_count_last_3hr: 0,
  },
  forecast: { daily, hourly },
};

addEventListener('load', async () => {
  document.documentElement.dataset.fixtureStage = 'controls';
  console.assert(document.querySelector('#settings-alerts #btn-voice-test') && document.querySelector('#settings-alerts #voice-status'), 'Voice test and status stay beside the speech setting');
  const sections = [...document.querySelectorAll('[data-settings-category]')];
  console.assert(sections.length === 6, 'Settings home has six categories');
  const retained = document.getElementById('set-units');
  const retainedValue = retained.value;
  sections.forEach(section => {
    section.click();
    console.assert(!document.getElementById(`settings-${section.dataset.settingsCategory}`).hidden, 'Each section opens its category');
    document.getElementById('settings-back').click();
  });
  console.assert(retained === document.getElementById('set-units') && retained.value === retainedValue, 'Category navigation preserves original controls and unsaved values');
  for(const [category,ids] of Object.entries({everyday:['place-q','set-units','set-clock'],appearance:['menu-theme-phosphor','menu-layout','set-palette','set-font','set-motion'],alerts:['set-speak','set-quiet-start','rule-list'],station:['set-source','set-token','set-device','set-elev','health-center'],radar:['set-desk-radar','set-radar-site'],tools:['set-retention','btn-backup','set-mqtt-url','set-legacy-lan','btn-diag']})) {
    console.assert(ids.every(id => document.querySelector(`#settings-${category} #${id}`)), `Settings controls assigned: ${category}`);
  }
  const settingsSearch = document.getElementById('settings-search');
  settingsSearch.value = 'backup'; settingsSearch.dispatchEvent(new Event('input'));
  const matches = document.querySelectorAll('#settings-results button');
  console.assert(matches.length === 1 && matches[0].textContent.includes('Data & backups'), 'Search finds one matching submenu');
  matches[0].click();
  console.assert(!document.getElementById('settings-tools').hidden && document.getElementById('btn-backup').closest('details').open,
    'Selecting the search result opens More tools and expands the backup controls');
  settingsSearch.value = 'xyz-no-such-setting'; settingsSearch.dispatchEvent(new Event('input'));
  console.assert(!document.getElementById('settings-empty').hidden && !document.querySelector('#settings-results button'),
    'Unmatched search clears previous results');
  document.getElementById('drawer').dispatchEvent(new Event('settings:home'));
  // Use the same source as the day-detail dialog, which reads the active
  // forecast to guard against showing data from a previous station.
  const {cacheContext, refreshDesk} = await import('./js/desk.js');
  localStorage.setItem('wd.cache.' + cacheContext('forecast'), JSON.stringify(fc));
  refreshDesk(); // publishes cached data synchronously while the provider is pending
  document.documentElement.dataset.fixtureStage = 'planner';
  const bounds = selector => document.querySelector(selector).getBoundingClientRect();
  const glyphs = [...document.querySelectorAll('#gauges .reading-glyph')];
  const readings = glyphs.map(icon => icon.getBoundingClientRect());
  const page = bounds('#desk'), list = bounds('#planner .pl-list'), details = bounds('#planner .pl-detail');
  console.assert(document.querySelector('#desk.planner-view') && list.width > 0 && details.width > 0,
    'Planner is visible by default before any custom layout');
  console.assert(readings.length === 8 && readings.every(icon => icon.width > 0 && icon.bottom <= list.top),
    'All eight readings have visible icons above the forecast');
  const motionOn = document.documentElement.dataset.motion === 'full' && matchMedia('(prefers-reduced-motion: no-preference)').matches;
  console.assert(glyphs.every(icon => icon.getAnimations({subtree:true}).some(a => a.effect.getTiming().iterations === Infinity) === motionOn),
    'Each Planner icon respects the chosen motion level');
  if (motionOn) {
    document.getElementById('planner-motion').click();
    console.assert(glyphs.every(icon => icon.getAnimations({subtree:true}).every(a => a.playState === 'paused')),
      'Pause stops all reading animations');
    document.getElementById('planner-motion').click();
  }
  const rows = [...document.querySelectorAll('#planner-days > button')];
  console.assert(rows.length === 10 && rows.every(row => row.getBoundingClientRect().height > 0),
    'All ten Planner days are visible controls');
  console.assert(innerWidth >= 1200 ? list.right <= details.left + 1 && Math.abs(list.top - details.top) <= 1 :
    list.right <= details.left + 1 || list.bottom <= details.top + 1, 'Forecast and detail panels do not overlap');
  // The desk can still be sliding in. Check against its own edges during that transition.
  console.assert(page.width <= innerWidth + 1 && [list,details].every(rect => rect.left >= page.left - 1 && rect.right <= page.right + 1),
    'Planner fits the viewport');
  // Continue the original instrument, Sky Theater and custom panel checks in Classic.
  const {saveSettings} = await import('./js/app.js');
  saveSettings({deskPlanner:false});
  await Promise.resolve();
  console.assert(document.getElementById('hero-apparent').textContent === '74°' && document.getElementById('hero-temp').textContent === '72°', 'Header separates current feels-like from actual temperature');
  const heroIconPath = document.documentElement.dataset.motion === 'full' ? 'icons/anim/' : 'icons/static/';
  console.assert(document.querySelector('#hero-icon img')?.getAttribute('src').includes(heroIconPath), 'Known current weather uses artwork matching the motion setting');
  // Storm watch shares the same feed; missing readings must not become reassuring zeroes.
  const pressureCard = document.querySelector('[data-panel="g-press"]');
  console.assert(getComputedStyle(pressureCard).display !== 'none', 'Observatory shows pressure in the eight-reading rail');
  const gauges = [...document.querySelectorAll('#gauges > .gauge')].filter(el => getComputedStyle(el).display !== 'none');
  console.assert(gauges.length === 8, 'Observatory overview has exactly eight readings');
  console.assert(gauges.at(-2).dataset.panel === 'g-hum' && gauges.at(-1).dataset.panel === 'g-dew', 'Dew point follows humidity in the readings rail');
  console.assert(document.querySelector('#g-dew .ginner b').textContent === '61°', 'Dew point retains the live forecast value');
  console.assert(gauges.every(el => el.querySelector('.wx-orbit svg')), 'All eight readings default to Orbit Glass');
  console.assert(document.querySelector('#observatory-radar #gauges'), 'Gauges are integrated into radar');
  const stylePicker = document.getElementById('gauge-style');
  const styleDialog = document.getElementById('gauge-style-dialog');
  const styleChoices = [...styleDialog.querySelectorAll('[data-gauge-style]')];
  console.assert(styleChoices.length === 5 && styleChoices.every(button => button.querySelectorAll('.wx-icon').length === 2), 'All five styles have live icon previews');
  stylePicker.click();
  console.assert(styleDialog.open && styleDialog.querySelector('[aria-pressed=true]').dataset.gaugeStyle === 'orbit', 'Chooser opens with saved default selected');
  console.assert(styleDialog.getBoundingClientRect().width <= innerWidth && styleDialog.getBoundingClientRect().height <= innerHeight, 'Style chooser fits the viewport');
  styleDialog.querySelector('[aria-label="Close gauge styles"]').click();
  console.assert(!styleDialog.open, 'Style chooser closes without changing the style');
  const outlookButton = document.querySelector('[data-weather-view="outlook"]');
  const radarButton = document.querySelector('[data-weather-view="radar"]');
  outlookButton.click();
  console.assert(document.getElementById('desk').classList.contains('outlook-view') && document.getElementById('desk-radar').hidden, 'Outlook replaces radar');
  console.assert(!document.getElementById('desk-radar-frame').getAttribute('src'), 'Outlook unloads radar document');
  console.assert(!document.getElementById('outlook-astronomy').hidden && outlookButton.getAttribute('aria-pressed') === 'true', 'Outlook exposes astronomy and selected view');
  console.assert(JSON.parse(localStorage.getItem('wd.settings')).deskRadar === false && !document.getElementById('set-desk-radar').checked, 'View choice persists and syncs Settings');
  console.assert(document.getElementById('observatory-radar').getBoundingClientRect().height <= document.getElementById('radar-shelf').getBoundingClientRect().height + 2, 'Radar off leaves only the gauges, without an empty map area');
  console.assert(document.querySelectorAll('#forecast-hourly .fd-hour').length > 0, 'Forecast desk shows live hourly data');
  const currentApparent = document.getElementById('hero-apparent').textContent;
  [...document.querySelectorAll('#forecast-hourly .fd-hour')].at(-1).click();
  console.assert(document.getElementById('hero-apparent').textContent === currentApparent, 'Selecting a forecast hour never changes the current feels-like temperature');
  document.querySelector('#forecast-hourly .fd-hour').click();
  const sidebarOrder = [...document.getElementById('forecast-sidebar').children].map(el => el.id);
  console.assert(sidebarOrder.join(',') === 'forecast-precip,outlook-astronomy', 'Precipitation and astronomy share the hourly sidebar');
  console.assert(['forecast-insights','forecast-hazards','forecast-environment'].every(id => document.getElementById(id)), 'Forecast context, hazards and environment mount once');
  console.assert(/\d+:\d{2}:\d{2}/.test(document.getElementById('clock-time').textContent), 'Clock includes seconds');
  radarButton.click();
  console.assert(!document.getElementById('desk-radar').hidden && document.getElementById('outlook-astronomy').hidden && radarButton.getAttribute('aria-pressed') === 'true', 'Radar view restores map');
  const rainBeforeStyle = document.querySelector('#g-rain .ginner b').textContent;
  for (const style of ['chrome','neon','dial','pixel','orbit']) {
    stylePicker.click();
    styleChoices.find(button => button.dataset.gaugeStyle === style).click();
    console.assert(!styleDialog.open && styleDialog.querySelector('[aria-pressed=true]').dataset.gaugeStyle === style, 'Choosing a style closes the dialog and updates selection');
    console.assert(document.activeElement === stylePicker && stylePicker.querySelector('.wx-' + style), 'Focus and current preview return to the chooser button');
    console.assert(gauges.every(el => el.querySelector('.wx-' + style)), 'Style updates all live icons: ' + style);
    console.assert(JSON.parse(localStorage.getItem('wd.settings')).gaugeStyle === style, 'Style is saved: ' + style);
    console.assert(document.querySelector('#g-rain .ginner b').textContent === rainBeforeStyle, 'Style preserves readings');
  }
  console.assert(gauges.every(el => getComputedStyle(el.querySelector('.gwrap > span')).display !== 'none'), 'Instrument faces are visible');
  console.assert(document.getElementById('g-ltg').dataset.unavailable === 'false', 'Zero reported strikes is known data');
  console.assert(document.querySelector('#g-wet svg') && document.querySelector('#g-ltg svg'), 'Wet bulb and lightning have instrument faces');
  console.assert(document.getElementById('hero-alerts').parentElement.id === 'observatory-heading', 'Alert banner sits beside the clock');
  console.assert(/\d+:\d{2}/.test(document.getElementById('clock-time').textContent), 'Local clock shows hours and minutes');
  console.assert(document.querySelectorAll('#daycards > .daycard').length === 10, 'All ten available days render');
  const firstDay = document.querySelector('#daycards > .daycard');
  console.assert(firstDay.querySelector('.dc-temp b').textContent === '78°' && firstDay.querySelector('.dc-temp span').textContent === '58°', 'Clear list separates high and low without a slash');
  console.assert(firstDay.querySelector('.dc-pop').textContent === '0%', 'Clear list keeps rain chance uncluttered and preserves zero');
  console.assert(getComputedStyle(firstDay.querySelector('.dc-date')).display !== 'none' && document.querySelectorAll('.forecast-columns > span').length === 5, 'Clear list shows dates and labeled columns');
  console.assert(firstDay.getAttribute('aria-label').includes('high 78') || firstDay.getAttribute('aria-label').includes('High 78'), 'Forecast row describes its readings for screen readers');
  console.assert(firstDay.tagName === 'BUTTON' && firstDay.tabIndex === 0, 'Forecast days are native keyboard controls');
  firstDay.focus({preventScroll:true}); firstDay.click();
  const forecastDialog = document.getElementById('forecast-dialog');
  console.assert(forecastDialog.open && forecastDialog.contains(document.activeElement), 'Forecast day opens modal details with focus inside');
  console.assert(document.getElementById(forecastDialog.getAttribute('aria-labelledby'))?.textContent, 'Forecast details have an accessible title');
  forecastDialog.close();
  console.assert(document.activeElement === firstDay, 'Closing forecast details returns focus to the selected day');
  console.assert(['severe','winter','tropical','alerts'].every(id => document.querySelector(`#observatory-signals [data-panel="${id}"]`)), 'Safety cards stay outside collapsed analysis');
  dispatchEvent(new CustomEvent('wd:forecast', { detail: { current_conditions: {}, forecast: { daily: [{}], hourly: [] } } }));
  console.assert(document.getElementById('hero-apparent').textContent === '—' && document.getElementById('hero-apparent').title.includes('unavailable'), 'Missing feels-like is unavailable, not zero or actual temperature');
  console.assert(document.getElementById('hero-cond').textContent === 'Conditions unavailable' && !document.querySelector('#hero-icon img, #hero-icon svg'), 'Missing current conditions do not imply sunshine');
  console.assert(document.querySelector('#daycards .dc-pop').textContent === '—', 'Unavailable rain chance is not zero');
  console.assert(document.querySelector('#daycards .sf-scene.unknown'), 'Missing day conditions do not imply clear weather');
  console.assert(document.querySelector('#g-ltg').textContent.includes('unavailable'), 'Missing lightning is unavailable, not no strikes');
  console.assert(document.querySelector('#g-wet').dataset.unavailable === 'true', 'Missing wet bulb hides its needle');
  console.assert(document.querySelector('#g-rain').dataset.unavailable === 'true', 'Missing rain is not dry');
  console.assert(document.querySelector('#g-rain .wx-unavailable'), 'Missing rain has a muted, stationary icon');
  console.assert(!document.querySelector('#g-rain .fi-fill, #g-dew .fi-needle, #g-wbgt .fi-fill'), 'Unavailable values have no filled instrument indicators');
  dispatchEvent(new CustomEvent('wd:forecast', { detail: { ...fc, current_conditions: { ...fc.current_conditions, feels_like: 0, icon: 'rainy', conditions: 'Rain' } } }));
  console.assert(document.getElementById('hero-apparent').textContent === '0°', 'Zero feels-like remains a valid reading');
  console.assert(document.getElementById('hero-cond').textContent === 'Rain' && document.querySelector('#hero-icon img')?.getAttribute('src').endsWith('/rain.svg'), 'Current rain has an explicit label and rain artwork');
  dispatchEvent(new CustomEvent('wd:forecast', { detail: fc }));
  dispatchEvent(new CustomEvent('wd:alerts', { detail: [{ properties: {
    event: '<b>Test advisory</b>', severity: 'Severe', description: '<img src=x onerror=alert(1)>',
  } }] }));
  dispatchEvent(new CustomEvent('wd:alerts', { detail: [] }));
  // api.OBS order: time, temp, rh, press, ... — index by name off the module the page already
  // loaded rather than hard-coding a shape that moves.
  import('./js/api.js').then(async ({ OBS }) => {
    const o = [];
    o[OBS.time] = now; o[OBS.temp] = 22.4; o[OBS.rh] = 68; o[OBS.press] = 993.1;
    o[OBS.windAvg] = 3.2; o[OBS.windGust] = 6.5; o[OBS.windDir] = 190;
    o[OBS.uv] = 4; o[OBS.solar] = 520; o[OBS.dayRain] = 3; o[OBS.battery] = 2.71;
    dispatchEvent(new CustomEvent('wd:ws-obs', { detail: o }));
    console.assert(document.getElementById('observatory-local').textContent.includes('gusts'), 'Local signals refresh with station observations');
    // These checks await MutationObserver updates, not animation frames, which headless virtual time can starve.
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    document.documentElement.dataset.fixtureStage = 'astronomy';
    await settle();
    console.assert(['observatory-signals','advanced-outlook','activity-planner'].every(id => getComputedStyle(document.getElementById(id)).display === 'none'), 'Removed sections no longer appear on Weather');
    console.assert(getComputedStyle(document.getElementById('daycards')).display === 'grid', 'Forecast uses glass tile layout');
    console.assert(getComputedStyle(document.querySelector('#daycards .dc-cond')).display !== 'none', 'Forecast tiles show condition labels');
    console.assert(document.querySelector('#outlook-moon-orb svg') && document.querySelectorAll('.twilight-card').length === 3, 'Astronomy renders a moon phase and three twilight cards');
    const animatedSky = document.documentElement.dataset.motion === 'full' && matchMedia('(prefers-reduced-motion: no-preference)').matches;
    console.assert((getComputedStyle(document.querySelector('.solar-trace')).animationName !== 'none') === animatedSky, 'Sky animation respects motion preference');
    const skySource = document.getElementById('sky');
    console.assert(['Sunrise','Sunset','Astronomical dawn','Astronomical dusk','Moonrise','Moonset'].every(label => skySource.textContent.includes(label)), 'Astronomy includes sun, twilight and moon events');
    console.assert(document.getElementById('outlook-sky-times').textContent === skySource.textContent.replaceAll('--','—'), 'Outlook mirrors current astronomy readings');
    console.assert(document.querySelector('[data-sky-value="Sunrise"]').textContent !== '—', 'Sunrise is promoted into the solar scene');
    const savedSky = skySource.innerHTML;
    skySource.innerHTML = '<div>Sun and twilight times unavailable for this location</div>';
    document.documentElement.dataset.fixtureStage = 'astronomy-unavailable';
    await settle();
    console.assert(document.getElementById('outlook-sky-times').textContent === skySource.textContent, 'Unavailable source replaces old astronomy times with an explanation');
    console.assert([...document.querySelectorAll('[data-sky-value]')].every(el => el.textContent === '—'), 'Missing astronomy clears every visual reading');
    skySource.innerHTML = savedSky;
    document.documentElement.dataset.fixtureStage = 'astronomy-restore';
    await settle();
    document.documentElement.dataset.fixtureStage = 'context-view';
    outlookButton.click(); await settle();
    const contexts = [...document.querySelectorAll('#balanced-contexts > .balanced-card')];
    console.assert(contexts.length === 4 && contexts.every(card => getComputedStyle(card).display !== 'none'), 'All four Balanced context cards remain visible');
    console.assert(!document.getElementById('balanced-river') && document.getElementById('balanced-changes')?.dataset.status === 'ok', 'Live Weather Changes replaces the river card');
    console.assert(document.querySelectorAll('#balanced-changes .change-timeline time').length === 3, 'Weather Changes uses three dated hourly forecast snapshots');
    const balancedDialog = document.getElementById('balanced-dialog');
    document.documentElement.dataset.fixtureStage = 'modal-close-reopen';
    const originalAqi = document.getElementById('aqi-val');
    const lifecycleSources = [originalAqi.closest('[data-panel="aqi"]'), ...['forecast-environment', 'forecast-hazards', 'forecast-atmosphere'].map(id => document.getElementById(id))];
    const lifecycleHomes = lifecycleSources.map(el => ({el, parent:el.parentElement, hidden:el.hidden}));
    const airTrigger = document.querySelector('#balanced-air button'), hazardTrigger = document.querySelector('#balanced-hazards button');
    airTrigger.click();
    balancedDialog.close(); hazardTrigger.click();
    balancedDialog.dispatchEvent(new Event('close'));
    console.assert(originalAqi.isConnected && document.getElementById('aqi-val') === originalAqi, 'Immediate detail reopen preserves the original live AQI node');
    console.assert(lifecycleHomes.slice(0, 2).every(({el, parent, hidden}) => el.parentElement === parent && el.hidden === hidden), 'Immediate detail reopen restores both previous live sources');
    console.assert(balancedDialog.open && balancedDialog.contains(lifecycleSources[2]) && balancedDialog.contains(lifecycleSources[3]), 'Queued close event leaves the newly opened detail intact');
    // A native close event is queued for the next frame, which a headless
    // virtual clock may skip. Flush that event before inspecting the restored DOM.
    const closeDetails = async () => {
      balancedDialog.close();
      balancedDialog.dispatchEvent(new Event('close'));
      await settle();
    };
    await closeDetails();
    console.assert(lifecycleHomes.every(({el, parent, hidden}) => el.isConnected && el.parentElement === parent && el.hidden === hidden), 'Rapidly switched detail sources return to their original homes and visibility');
    console.assert(document.activeElement === hazardTrigger, 'Rapidly switched details return focus to the latest trigger');
    for (const [label, selector] of [
      ['Hazards & atmosphere details', '#forecast-hazards'],
      ['Air & ground details', '#forecast-environment'],
      ['Upcoming weather changes', '#weather-change-details'],
      ['Winter impact details', null],
      ['Forecast changes & normals', '#forecast-insights'],
      ['Hourly detail', '.fd-hour-timeline'],
      ['Sun & moon details', '.sky-details'],
    ]) {
      document.documentElement.dataset.fixtureStage = 'modal: ' + label;
      const button = [...document.querySelectorAll('#desk button')].find(el => el.getAttribute('aria-label') === label || el.textContent.trim() === label);
      const source = selector && document.querySelector(selector), home = source?.parentElement;
      console.assert(button?.tagName === 'BUTTON' && button.tabIndex === 0, label + ' is a named keyboard control');
      button.focus({preventScroll:true}); button.click();
      console.assert(balancedDialog.open && balancedDialog.contains(document.activeElement), label + ' opens a modal with focus inside');
      console.assert(document.getElementById(balancedDialog.getAttribute('aria-labelledby'))?.textContent, label + ' has an accessible dialog title');
      console.assert(balancedDialog.getBoundingClientRect().width <= innerWidth && balancedDialog.getBoundingClientRect().height <= innerHeight, label + ' fits the viewport');
      if (source) console.assert(balancedDialog.contains(source), label + ' exposes the original live source');
      if (selector === '#weather-change-details') console.assert(source.querySelectorAll('tbody tr').length >= 10 && source.textContent.includes('Changes compare forecast hours'), 'Weather Changes details show the underlying forecast hours and comparison basis');
      if (selector === '.fd-hour-timeline') {
        source.open = true; source.dispatchEvent(new Event('toggle'));
        console.assert(source.querySelectorAll('.fd-weather-table tbody tr').length > 20, 'Every hour is available beyond the three-hour overview');
        console.assert(source.textContent.includes('Running total'), 'Precipitation timeline identifies its accumulation period');
        console.assert(source.querySelector('.fd-weather-table thead').textContent.includes('Visibility'), 'Hourly detail retains visibility for every hour');
        source.open = false;
      }
      const nested = source?.querySelector('details'); if (nested) nested.open = true;
      await closeDetails();
      if (nested) console.assert(!nested.open, label + ' collapses nested details so their next toggle refreshes data');
      console.assert(!balancedDialog.open && document.activeElement === button, label + ' returns focus to its trigger');
      if (source) console.assert(source.parentElement === home && source.closest('#balanced-details'), label + ' restores its live source after closing');
    }
    const aqi = document.getElementById('aqi-val'), oldAqi = aqi.textContent;
    document.documentElement.dataset.fixtureStage = 'aqi';
    aqi.textContent = '--'; await settle();
    console.assert(document.getElementById('status-aqi-label').textContent === 'Reading unavailable' && document.querySelector('#balanced-air .balanced-reading').textContent === 'Air quality unavailable', 'Missing AQI never shows Good in the shared source or Balanced card');
    aqi.textContent = oldAqi;
    document.documentElement.dataset.fixtureStage = 'device-unknown';
    dispatchEvent(new CustomEvent('wd:device-status', {detail:{voltage:2.77}})); await settle();
    console.assert(document.querySelector('.status-device').dataset.state === 'unknown', 'Unknown sensor status is not reporting');
    document.documentElement.dataset.fixtureStage = 'device-reporting';
    dispatchEvent(new CustomEvent('wd:device-status', {detail:{voltage:2.77,sensor_status:0}})); await settle();
    console.assert(document.querySelector('.status-device').dataset.state === 'reporting', 'Reported healthy sensors update the device card');
    document.documentElement.dataset.fixtureStage = 'device-low-battery';
    dispatchEvent(new CustomEvent('wd:device-status', {detail:{voltage:2.2,sensor_status:0}})); await settle();
    console.assert(document.querySelector('.status-device').dataset.state === 'attention', 'Low battery stays visible on the device card');
    document.documentElement.dataset.fixtureStage = 'device-restore';
    dispatchEvent(new CustomEvent('wd:device-status', {detail:{voltage:2.77,sensor_status:0}})); await settle();
    // Dismiss the low-battery notification before measuring the normal desk.
    document.querySelector('#notif-stack button')?.click();
    outlookButton.click();
    document.documentElement.dataset.fixtureStage = 'fonts';
    await document.fonts.ready;
    document.documentElement.dataset.fixtureStage = 'layout';
    await settle();
    const desk = document.getElementById('desk');
    const temperatureType = getComputedStyle(document.getElementById('hero-temp'));
    const clockType = getComputedStyle(document.getElementById('clock-time'));
    console.assert(parseFloat(temperatureType.fontSize) >= 32 && Number(temperatureType.fontWeight) >= 600 && Number(clockType.fontWeight) >= 600, 'Actual temperature and clock retain prominent bold typography');
    const currentBounds = document.querySelector('.hero-now').getBoundingClientRect();
    const clockBounds = document.querySelector('.observatory-clock').getBoundingClientRect();
    const apparentBounds = document.getElementById('hero-apparent').getBoundingClientRect();
    const actualBounds = document.getElementById('hero-temp').getBoundingClientRect();
    console.assert(apparentBounds.top >= actualBounds.bottom - 1 && parseFloat(temperatureType.fontSize) > parseFloat(getComputedStyle(document.getElementById('hero-apparent')).fontSize), 'Actual temperature leads above the smaller feels-like reading');
    console.assert(document.getElementById('hero-temp').compareDocumentPosition(document.getElementById('hero-apparent')) & Node.DOCUMENT_POSITION_FOLLOWING, 'Actual temperature also precedes feels-like in reading order');
    console.assert(currentBounds.right <= clockBounds.left + 1 || currentBounds.bottom <= clockBounds.top + 1, 'Current conditions and clock never overlap');
    console.assert(document.getElementById('hero-icon').getBoundingClientRect().width >= 48 && parseFloat(getComputedStyle(document.getElementById('hero-cond')).fontSize) >= 16, 'Current weather artwork and label remain prominent');
    console.assert([...document.querySelectorAll('body > header nav .tab, body > header #btn-settings, .weather-view button')].every(button => {
      const box = button.getBoundingClientRect();
      return box.width > 0 && box.left >= 0 && box.right <= innerWidth + 1 && button.querySelector('svg[aria-hidden="true"]');
    }), 'Navigation, Settings and view buttons stay visible with decorative vector icons');
    const thumbnails = [...document.querySelectorAll('#daycards .dc-icon img, #forecast-hourly .fd-icon img, #forecast-precip .fd-icon img')];
    console.assert(thumbnails.length >= 10 && thumbnails.every(img => img.getAttribute('src').includes('icons/static/')), 'Forecast thumbnails do not run separate SVG animation timelines');
    console.assert((getComputedStyle(document.querySelector('#daycards .sf-cloud')).animationName !== 'none') === animatedSky, 'Sky Theater condition layers respect motion preference');
    console.assert(getComputedStyle(document.querySelector('#daycards .dc-icon')).display === 'none', 'Sky Theater replaces the old thumbnail in Forecast and sky');
    const theaterDays = [...document.querySelectorAll('#daycards > .daycard')];
    console.assert(theaterDays.every(card => card.querySelector('.dc-pop').getBoundingClientRect().bottom <= card.querySelector('.dc-scene').getBoundingClientRect().top + 1), 'Rain probability leads above each sky scene');
    console.assert(theaterDays.every(card => parseFloat(getComputedStyle(card.querySelector('.dc-pop')).fontSize) >= 27), 'Rain chances remain prominent');
    console.assert(theaterDays.every(card => getComputedStyle(card.querySelector('.sf-unknown')).display === 'none'), 'Known weather hides unavailable artwork');
    const clearScene = document.querySelector('#daycards .sf-scene.sunny');
    console.assert(clearScene && getComputedStyle(clearScene.querySelector('.sf-cloud')).display === 'none' && getComputedStyle(clearScene.querySelector('.sf-rainfall')).display === 'none', 'Clear days do not show clouds or rain layers');
    console.assert((getComputedStyle(document.querySelector('.fd-hour[aria-pressed="true"] .fd-icon')).animationName !== 'none') === animatedSky, 'Selected hour animation respects motion preference');
    console.assert(desk.scrollWidth <= desk.clientWidth + 1, 'Forecast desk stays within the browser width');
    if (innerWidth >= 1200 && innerHeight >= 1100) {
      const bounds = id => document.getElementById(id).getBoundingClientRect();
      const grid = bounds('observatory-grid'), forecast = bounds('observatory-forecast');
      const hourly = bounds('forecast-hourly'), sidebar = bounds('forecast-sidebar'), context = bounds('balanced-contexts');
      // Complete the staggered entrance before comparing the final positions.
      for (const card of theaterDays) for (const animation of card.getAnimations()) {
        if (Number.isFinite(animation.effect.getTiming().iterations)) animation.finish();
      }
      const days = theaterDays.map(card => card.getBoundingClientRect());
      const readings = gauges.map(gauge => gauge.getBoundingClientRect());
      const cards = contexts.map(card => card.getBoundingClientRect());
      console.assert(days.every(day => Math.abs(day.top - days[0].top) < 2), 'All ten forecast days share one desktop row');
      console.assert(days.every(day => day.bottom <= bounds('daycards').bottom + 1), 'Sky Theater cards remain fully visible');
      console.assert(document.querySelector('#forecast-hourly .fd-hour-detail').getBoundingClientRect().bottom <= hourly.bottom, 'Hourly details remain inside their panel');
      console.assert([...document.querySelectorAll('#daycards .dc-pop')].every(label => label.getBoundingClientRect().height >= 10), 'Every forecast rain chance retains readable height');
      console.assert(readings.every(reading => Math.abs(reading.top - readings[0].top) < 2), 'All eight readings share one desktop row');
      console.assert([forecast, context].every(row => Math.abs(row.left - grid.left) < 2 && Math.abs(row.right - grid.right) < 2), 'Forecast and context rows span the desk');
      console.assert(forecast.top >= Math.max(...readings.map(reading => reading.bottom)) - 1, 'Forecast follows the readings without overlap');
      console.assert(hourly.top >= forecast.bottom - 1 && sidebar.top >= forecast.bottom - 1 && hourly.right <= sidebar.left + 1, 'Hourly sits left of precipitation and sky below the forecast');
      console.assert(context.top >= Math.max(hourly.bottom, sidebar.bottom) - 1 && cards.every(card => Math.abs(card.top - cards[0].top) < 2), 'Four context cards share the bottom row without overlap');
      console.assert(context.bottom <= innerHeight + 1, 'Every context card remains above the fold');
      console.assert(desk.scrollHeight <= desk.clientHeight + 2 && document.documentElement.scrollHeight <= innerHeight + 2 && document.body.scrollHeight <= innerHeight + 2, 'Balanced desktop needs no page or desk scrolling');
    } else if (innerWidth <= 1100 || innerHeight < 1100) {
      console.assert(document.documentElement.scrollWidth <= innerWidth + 1, 'Narrow and short screens reflow without horizontal page overflow');
      console.assert(document.documentElement.scrollHeight > innerHeight || desk.scrollHeight > desk.clientHeight, 'Narrow and short screens allow vertical scrolling for all content');
    }
    document.documentElement.dataset.fixtureStage = 'custom-layout';
    const {defaultDeskLayout, moveDeskPanel, applyDeskLayout} = await import('./js/desk-layout.js');
    const personal = defaultDeskLayout();
    moveDeskPanel(personal, 'changes', 'side');
    applyDeskLayout(personal);
    await settle();
    const toolbar = document.getElementById('radar-shelf').getBoundingClientRect();
    console.assert(document.getElementById('gauges').getBoundingClientRect().top >= toolbar.bottom - 1,
      'Custom layout reserves space for its toolbar above readings');
    for (const zone of document.querySelectorAll('.desk-zone:not(.desk-zone-bottom)')) {
      const boxes = [...zone.children].map(card => card.getBoundingClientRect());
      console.assert(boxes.every((box, i) => box.height > 0 && (!i || box.top >= boxes[i - 1].bottom - 1)),
        'Rearranged panels retain intrinsic height without overlapping');
    }
    console.assert(document.getElementById('outlook-astronomy').getBoundingClientRect().height >= 100,
      'Extra sidebar cards never collapse astronomy');
    applyDeskLayout(defaultDeskLayout());
    await settle();
    console.assert(document.getElementById('gauges').parentElement.id === 'radar-shelf' &&
      document.getElementById('balanced-changes').parentElement.id === 'balanced-contexts',
      'Reset restores original balanced containers');
    // Capture the shipping layout after exercising Classic and custom panels.
    saveSettings({deskPlanner:true});
    await settle();
    console.assert(document.getElementById('planner-days').getClientRects().length &&
      !document.getElementById('daycards').getClientRects().length, 'Switching back restores Planner');
    document.documentElement.dataset.fixtureStage = 'complete';
    document.documentElement.dataset.fixture = 'ok';
  });
});
