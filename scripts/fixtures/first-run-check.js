// Runs after the real first-run dialog is wired. No provider account or clipboard access.
import '../js/boot.js?v=console-4154';
import { settings } from '../js/app.js';

const $ = id => document.getElementById(id);
function check(value, message) { if (!value) throw new Error(message); }
async function until(predicate, message) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error(message);
}
try {
  const token = $('wiz-token'), wizard = $('wizard'), find = $('btn-wiz-find');
  const step = name => $('step-' + name).getAttribute('aria-current') === 'step' && !$('setup-' + name).hidden;
  await until(() => wizard.open, 'Missing first-run dialog');
  check(step('connect') && token.type === 'password' && token.offsetWidth > 0, 'Direct masked entry');
  check($('wiz-settings').href === 'https://tempestwx.com/settings/tokens' &&
    $('wiz-settings').target === '_blank' && $('wiz-settings').relList.contains('noopener'), 'External settings link');
  check(wizard.scrollWidth <= wizard.clientWidth, 'No horizontal scrolling');
  const sample = 'fixture-only';
  let deny = true, lookup = 'reject', calls = 0, reply;
  const stations = [{station_id: 8, name: 'Garden'}, {station_id: 9, name: 'Lake <b>House</b>', latitude: 33,
    longitude: -97, devices: [{device_type:'ST', device_id:19}]}];
  Object.defineProperty(navigator, 'clipboard', {value: {async readText() {
    if (deny) throw Error('Blocked');
    return '  ' + sample + '  ';
  }}});
  window.fetch = async input => {
    const u = new URL(input.url || input, location.href);
    if (u.hostname === 'swd.weatherflow.com') {
      if (u.pathname.endsWith('/stations')) {
        calls++;
        check(u.searchParams.get('token') === sample, 'Trimmed lookup value');
        if (lookup === 'delay') return new Promise(resolve => { reply = resolve; });
        if (lookup === 'reject') return new Response('{}', {status:401});
        return Response.json({stations});
      }
      if (u.pathname.endsWith('/stations/9')) return Response.json({stations:[stations[1]]});
      if (u.pathname.endsWith('/observations/stn/9')) return Response.json({obs:[{air_temperature:0}]});
      if (u.pathname.endsWith('/better_forecast')) return Response.json({forecast:{hourly:[],daily:[]}});
    }
    if (u.hostname === 'photon.komoot.io') return Response.json({features:[{
      properties:{name:'Fort Worth',city:'Fort Worth'}, geometry:{coordinates:[-97.3,32.75]},
    }]});
    return new Response('{}', {status:503});
  };
  find.click();
  check(!calls && token.getAttribute('aria-invalid') === 'true', 'Reject empty entry locally');
  $('btn-wiz-paste').click();
  await until(() => $('wiz-message').textContent.includes('long press'), 'Blocked clipboard fallback');
  deny = false;
  $('btn-wiz-paste').click();
  await until(() => token.value === sample, 'Paste action');
  $('btn-wiz-reveal').click();
  check(token.type === 'text', 'Reveal on request');
  $('btn-wiz-clear').click();
  check(!token.value && token.type === 'password', 'Clear and mask again');
  token.value = sample;
  token.dispatchEvent(new Event('input'));
  find.click();
  await until(() => !find.disabled && $('wiz-message').textContent.includes('rejected'), 'Retry after rejection');
  check(!settings().token && !wizard.innerText.includes(sample), 'No rejected value saved or echoed');
  lookup = 'delay';
  find.click();
  await until(() => reply, 'Delayed lookup');
  $('btn-wiz-place-mode').click();
  reply(Response.json({stations}));
  await new Promise(resolve => setTimeout(resolve, 20));
  check(!$('setup-alternative').hidden && $('setup-station').hidden, 'Ignore stale results');
  $('btn-wiz-back').click();
  lookup = 'ok';
  find.click();
  await until(() => step('station'), 'Choose a station');
  check(!settings().token && !$('wiz-list').querySelector('b'), 'Station names are text and selection is pending');
  $('wiz-list').querySelector('[data-wiz="1"]').click();
  await until(() => localStorage.getItem('wd.setupComplete') && settings().deviceId === '19', 'Verify reading and forecast');
  check(step('ready') && settings().stationId === '9' && settings().token === sample, 'Chosen station saved');
  $('btn-wiz-choose').click();
  $('btn-wiz-change').click();
  $('btn-wiz-place-mode').click();
  $('wiz-place').value = 'Fort Worth';
  $('btn-wiz-place').click();
  await until(() => $('wiz-place-list').querySelector('button'), 'Location search');
  $('wiz-place-list').querySelector('button').click();
  check(!settings().token && !settings().deviceId && !settings().stationId, 'Location replaces pending station');
  check(!localStorage.getItem('wd.setupComplete'), 'Recheck the replacement location');
  $('btn-wiz-open').click();
  check(!wizard.open && !token.value && location.hash === '#station', 'Finish in Station view');
  document.body.dataset.firstRun = 'ok';
} catch (error) {
  document.body.dataset.firstRun = error.message;
}
