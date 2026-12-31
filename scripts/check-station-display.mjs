// Offline behavioral checks for the station renderer. Only synthetic values.
import assert from 'node:assert/strict';
import { layoutOptions, themes } from '../site/station/appearance.js';
import { alerts, calendar, clock, comparison, current, daily, history, hour, hourly, units } from '../site/station/display.js';

assert.equal(new Set(themes.map(t => t.id)).size, 15);
const options = [...layoutOptions.matchAll(/<option value='([a-z]+)'/g)];
assert.equal(new Set(options.map(o => o[1])).size, 15);
assert.equal((layoutOptions.match(/<optgroup/g) || []).length, 4);

const us = units(false), metric = units(true);
assert.equal(us.degrees(0), '32°');
assert.equal(metric.degrees(-7), '-7°');
assert.equal(us.degrees(null), '—');
assert.equal(us.rain(25.4), '1.00');
assert.equal(metric.rain(0), '0.00');
assert.equal(metric.rain(null), '—');
assert.equal(us.pressure(1013.25), '29.92');
assert.equal(metric.wind(10), '36');
assert.equal(us.wind(10), '22');
assert.equal(units(false,'kt').wind(10), '19');
assert.equal(units(true,'m/s').wind(10), '10');
assert.equal(units(true,'<script>').speed, 'km/h');

const local = calendar('America/Chicago',-360,'12');
const local24 = calendar('America/Chicago',-360,'24');
const midnight = Date.parse('2026-03-08T06:00:00Z');
assert.equal(local(midnight - 1000).date, 'Mar 7');
assert.equal(local(midnight).date, 'Mar 8');
assert.equal(local(midnight + 2*hour).label, '3:00 AM');
assert.equal(local(midnight + 23*hour).date, 'Mar 9');
const fall = Date.parse('2026-11-01T05:00:00Z');
assert.equal(local(fall + 24*hour).date, 'Nov 1');
assert.equal(local(fall + 25*hour).date, 'Nov 2');
assert.equal(calendar('Invalid',-360,'12')(midnight).label, '12:00 AM');
assert.equal(calendar('Invalid',-360,'24')(midnight).label, '00:00');
const locale12 = new Intl.DateTimeFormat([], {hour:'numeric'}).resolvedOptions().hour12;
assert.equal(calendar('America/Chicago',-360,'auto')(midnight).label, locale12 ? '12:00 AM' : '00:00');
assert.equal(local24(midnight + 2*hour).label, '03:00');
const afternoon = clock(local24(midnight + 13*hour));
assert.match(afternoon, /aria-label="Station time 14:00"/);
assert.match(afternoon, /#num1.*#num4.*#num0.*#num0/);
assert.doesNotMatch(afternoon, /AM|PM/);
assert.match(clock(local(midnight+13*hour)), /Station time 2:00 PM/);
assert.match(clock(calendar()(midnight)), /UTC/);
const fallback = calendar(null,null,'24');
assert.equal(fallback(midnight).label,'06:00 UTC');
assert.equal(calendar('Invalid',841,'24')(midnight).label,'06:00 UTC');
assert.equal(calendar(null,0,'24')(midnight).label,'06:00');
assert.equal(calendar(null,330,'24')(midnight).hourLabel,'11:30');
assert.equal(calendar('America/Chicago',0,'24')(midnight).label,'00:00');
assert.match(clock(fallback(midnight)), /aria-label="06:00 UTC"/);
assert.match(clock(fallback(midnight)), /<small>UTC<\/small>/);

const hours = Array.from({length:26}, (_,i) => ({
  at:(midnight + i*hour)/1000, temp:10+i, icon:'rain', chance:i===0 || i===25 ? 100 : i===2 ? 80 : 0,
}));
const days = [
  {at:midnight,low:0,high:10,chance:42,icon:'clear-day',conditions:'<img onerror=bad>'},
  {at:midnight+23*hour,low:5,high:9,chance:null}
];
const forecast = { name:'Tempest',hours,days };
const reading = { at:midnight/1000 - 1, temp:20, wind:10, direction:135, gust:12, rain:25.4, pressure:1013.25 };
const snapshot = { name:'São João & 千葉市 <b>', provider:'Tempest', reading, forecast };
const screen = current(snapshot,us,local,midnight);
assert.match(screen.conditions, /São João &amp; 千葉市 &lt;b&gt;/);
assert.match(screen.dial, /rotate\(135 100 100\)/);
assert.equal(screen.origin, 'From SE 135°');
assert.equal(screen.cells[0].label, 'Rain Mar 7');
assert.equal(screen.cells[0].value, '1.00 <small>in</small>');
assert.match(screen.cells[1].value, /80% <small>3 AM/);
const screen24 = current({...snapshot,forecast:{...forecast,days:[{...days[0],
  sunrise:midnight+6*hour,sunset:midnight+17*hour}]}},us,local24,midnight);
assert.match(screen24.cells[1].value, /80% <small>03:00/);
assert.match(screen24.sun,/07:00.*18:00/);
assert.match(screen24.status,/23:59/);
assert.match(current(snapshot,us,fallback,midnight).status,/05:59 UTC/);
assert.match(current(snapshot,us,fallback,midnight).cells[1].value,/08:00 UTC/);
assert.match(hourly(forecast,us,fallback,midnight), /<time>07:00 UTC<\/time>/);
assert.match(hourly(forecast,us,local24,midnight), /<time>03:00<\/time>/);
assert.match(screen.cells[1].note, /Tempest/);
assert.match(current(snapshot,us,local,midnight+299000).status, /Last reading/);
assert.match(current({...snapshot,stale:true},us,local,midnight).status, /Last reading/);
assert.equal(current({...snapshot,forecast:{...forecast,stale:true}},us,local,midnight).cells[1].value, '—');
const view = patch => current({...snapshot,reading:{...reading,...patch}},metric,local,midnight);
assert.equal(view({wind:0}).origin, 'Calm');
assert.doesNotMatch(view({wind:0}).dial, /sd-mark/);
assert.match(view({wind:.01,direction:null}).dial, /&lt;1/);
assert.doesNotMatch(view({direction:null}).dial, /sd-mark/);
assert.equal(view({gust:null}).gust, '—');
assert.match(view({estimated:true}).status, /Estimate/);
assert.doesNotMatch(view({estimated:true}).status, /Observed|live</);
assert.equal((hourly(forecast,us,local,midnight).match(/<time>/g) || []).length,12);
const ten = daily(forecast,metric,local,midnight);
assert.equal((ten.match(/class="day"/g) || []).length,10);
assert.equal((ten.match(/No forecast/g) || []).length,8);
assert.match(ten,/Mar 9/);
assert.doesNotMatch(ten,/<img/);
const table = comparison([forecast,{name:'<script>',hours:[]}],metric,midnight);
assert.match(table,/80%/);
assert.doesNotMatch(table,/<script>|100%/);
assert.match(table,/Unavailable/);

const warning = { id:'a" onclick="bad()', event:'Test warning',severity:'Severe', expires:midnight+hour, instruction:'<script>bad()</script>' };
const feed = {source:'NWS',checked:midnight,status:'stale',failed:true,alerts:[warning]};
const partial = alerts(feed,local,midnight);
assert.match(alerts(feed,local24,midnight).detail,/00:00/);
assert.match(alerts(feed,local24,midnight).banners,/01:00/);
assert.match(alerts(feed,fallback,midnight).banners,/07:00 UTC/);
assert.match(alerts(feed,fallback,midnight).detail,/06:00 UTC/);
assert.doesNotMatch(alerts(feed,calendar(null,0,'24'),midnight).banners,/UTC/);
assert.match(partial.badge,/Update failed/);
assert.match(partial.banners,/Last reported · Test warning/);
assert.doesNotMatch(partial.banners,/<script>|" onclick="/);
const expired = alerts(feed,local,midnight+hour);
assert.equal(expired.banners,'');
assert.doesNotMatch(expired.badge,/No active/);
assert.doesNotMatch(alerts({status:'clear',checked:null},local,midnight).badge,/No active/);
assert.match(alerts({status:'clear',source:'ECCC',checked:midnight},local,midnight).badge,/ECCC.*No active/);

const now = midnight + 600000;
const samples = [
  {at:now-hour, temp:2, wind:null, rain:0},
  {at:now-10000, temp:4, wind:.01, rain:1},
  {at:now, temp:10, wind:.01, rain:2},
  {at:now+1000, temp:20, wind:10, rain:90}
];
const chart = (kind,span='day') => history(samples,kind,span,metric,local,now);
assert.match(history(samples,'temp','day',metric,local24,now).tips.at(-1), /00:10/);
assert.match(history(samples,'temp','day',metric,fallback,now).tips.at(-1), /06:10 UTC/);
assert.equal(chart('temp').tips.length,48);
assert.equal(chart('temp','week').tips.length,56);
assert.match(chart('temp').tips.at(-1), /7°/);
assert.match(chart('temp').tips.at(-2), /No observation/);
assert.doesNotMatch(chart('temp').svg,/M\d+ \d+L/);
assert.match(chart('rain').tips.at(-1), /3\.00 mm/);
assert.match(chart('rain').tips.at(-3), /0\.00 mm/);
assert.match(chart('rain').summary,/30-minute totals/);
assert.match(chart('wind','week').summary,/3-hour averages/);
assert.match(chart('wind').tips.at(-1), /<1 km\/h/);
assert.equal(history([], 'rain','week',metric,local,now).svg,'');
console.log('Station display checks passed');
