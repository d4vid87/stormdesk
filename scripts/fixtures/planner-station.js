// Loaded immediately after the synthetic forecast, before the real app modules.
// One missing day and cycle exercise both services without replaying a month of I/O.
(() => {
  const station = {stationId:'7', deviceId:'42', token:'test-only', lat:32.75, lon:-97.33,
    stationName:'Test station', units:'imperial', motion:'off', eco:'off'};
  localStorage.setItem('wd.settings', JSON.stringify(station));
  localStorage.setItem('wd.setupComplete', '1');
  fc.timezone = 'UTC';
  fc.forecast.hourly = Array.from({length:48}, (_, i) => ({
    ...hourly[i], time:day + i * 3600, air_temperature:61, feels_like:63, precip_probability:0,
  }));
  const run = Math.floor((now - 19*3600)/86400);
  const key = 'wd.blend.v1.' + JSON.stringify(['7','42',station.lat,station.lon,fc.timezone]);
  const models = ['gfs_seamless','gem_seamless','icon_seamless'];
  const replay = location.search.includes('replay');
  if (!replay) {
    const history = {runs:{},observed:{}};
    for (let t = run-40; t < run; t++) {
      if (t !== run-1) history.observed[t] = [81,51];
      const forecast = Object.fromEntries(models.map(name => [name,[74,54]]));
      history.runs[t] = Object.fromEntries(Array.from({length:10},(_,i) => [i+1,forecast]));
    }
    localStorage.setItem(key, JSON.stringify(history));
  }
  // A uniform +7/-3 °F station bias changes 75/55 to 82/52. Tempest supplies
  // 77/57 for tomorrow, 78/58 today, and 61 for each individual hour.
  const time = Array.from({length:264}, (_,i) => run*86400 + 43200 + i*3600);
  const modelRun = {hourly:{time},hourly_units:{time:'unixtime'}};
  for (const id of models) {
    modelRun.hourly['temperature_2m_'+id] = time.map((_,i) => i%2 ? 75 : 55);
    modelRun.hourly_units['temperature_2m_'+id] = '°F';
  }
  let observedDays = 0, pending = false;
  const requests = [], check = (condition, message) => { if (!condition) throw Error(message); };
  const reply = data => new Response(JSON.stringify(data), {headers:{'Content-Type':'application/json'}});
  window.WebSocket = class extends EventTarget {close() {} send() {}};
  window.EventSource = class extends EventTarget {close() {}};
  window.fetch = async input => {
    const url = new URL(input.url || input, location.href);
    if (url.pathname.endsWith('/better_forecast')) return reply(fc);
    if (url.pathname.endsWith('/observations/device/42') && +url.searchParams.get('time_end') === run*86400-1) {
      observedDays++;
      const obs = Array.from({length:288}, (_,i) => [(run-1)*86400+i*300,0,0,0,0,0,1012,((i%2 ? 81 : 51)-32)/1.8]);
      return reply({device_id:42,obs});
    }
    if (url.hostname === 'single-runs-api.open-meteo.com') { requests.push(url); return reply(modelRun); }
    if (url.pathname.endsWith('/alerts/active')) return reply({features:[]});
    if (url.pathname.endsWith('/sites.json')) return reply([]);
    return new Response('{}', {status:503});
  };
  addEventListener('wd:forecast', event => {
    const data = event.detail;
    if (data._blendPending) pending = data.forecast.daily[1].air_temp_high === 77;
    if (data._cached || !data.forecast?.daily?.[1]?._blend) return;
    setTimeout(() => {
      try {
        check(pending === !replay, 'The initial Tempest forecast remains available during learning');
        check(observedDays === (replay ? 0 : 1), 'Only missing station days are fetched');
        check(requests.length === (replay ? 0 : 1), 'Only missing model cycles are fetched');
        check(requests.every(url => !url.href.includes(station.token)), 'Forecast models never receive the station token');
        const saved = JSON.parse(localStorage.getItem(key));
        check(saved.runs[run] && Math.round(saved.observed[run-1][0]) === 81 && Math.round(saved.observed[run-1][1]) === 51,
          'The model run and station extrema converted from SI survive reload');
        check(JSON.stringify(data.forecast.hourly) === JSON.stringify(fc.forecast.hourly), 'The blend preserves the entire Tempest hourly forecast');
        const $ = id => document.getElementById(id);
        const show = index => $('planner-days').querySelector('[data-day="' + index + '"]').click();
        const dialog = $('planner-dialog');
        show(0);
        check($('planner-range').textContent.includes('78°') && $('planner-range').textContent.includes('58°'), 'Today stays on the original forecast');
        show(1);
        check($('planner-range').textContent.includes('82°') && $('planner-range').textContent.includes('52°'), 'The selected date shows learned station highs and lows');
        check($('planner-source').textContent.includes('Tempest hourly'), 'Hourly provenance remains visible');
        $('planner-compare').click();
        check(dialog.open && ['GFS','77°','57°','82°','52°','30 matched days'].every(item => dialog.textContent.includes(item)),
          'Comparison explains the original range, adjusted range, model and training history');
        dialog.close();
        const rows = () => [...$('planner-hours').querySelectorAll('button[data-hour]')];
        check(rows().length === 8 && rows().every(row => row.textContent.includes('61°')), 'Three-hour overview uses unmodified Tempest hours');
        $('planner-all').click();
        check(rows().length === 24, 'All hours expands the selected day only');
        rows()[1].click();
        check(dialog.open && ['Tempest','61°','63°','0%'].every(item => dialog.textContent.includes(item)), 'Hourly detail retains actual provider values including zero rain');
        dialog.close();
        document.body.dataset.stationCheck = 'ok';
      } catch (error) { document.body.dataset.stationCheck = error.message; }
    }, 0);
  });
})();
