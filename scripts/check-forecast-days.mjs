import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = name => readFileSync(new URL(`../site/js/${name}.js`, import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const start = Date.parse('2026-11-01T00:00:00-05:00') / 1000;
const end = start + 25 * 3600;
const now = end - 300;
const day = {day_start_local:start, air_temp_high:60, air_temp_low:0, conditions:'Clear', precip_probability:0};
const hours = Array.from({length:25}, (_, i) => ({time:start + 3600*i, air_temperature:i === 0 ? 60 : i === 24 ? 0 : 32}));
const fc = {_forecastSource:'Tempest', _cached:true, timezone:'America/Chicago', forecast:{
  daily:[{...day, day_start_local:start-86400}, day, {...day,day_start_local:end}],
  hourly:[...hours, {time:end, air_temperature:-12}],
}};
const cards = fc.forecast.daily.map(() => {
  const fields = new Map();
  return {dataset:{},setAttribute(){},querySelector(key) {
    if (!fields.has(key)) fields.set(key, {dataset:{}});
    return fields.get(key);
  }};
});
const context = vm.createContext({
  Date:class extends Date { static now() { return now * 1000; } },
  Intl, document:{addEventListener() {}}, window:{addEventListener() {}},
  settings:() => ({clock24:'12', units:'imperial'}), U:{temp:()=>'°F',wind:()=>'mph'},
  num:value=>Number.isFinite(value) ? value.toFixed(0) : '--',
  modelAgreement:()=>'', agreement:null, qpf:null, $:()=>({children:cards}),
  setArc(){}, setWx(){}, wallEnabled:()=>false, setText:(el,v)=>{el.textContent=v;},
  tweenNumber:el=>{el.textContent='999°';}, icon:{forecastScene(){},forecastSceneType(){}},
});
vm.runInContext(read('forecast-insights'), context);
const pro = read('pro');
vm.runInContext(pro.slice(pro.indexOf('function renderDays('), pro.indexOf('// An icon written only')), context);
context.renderDays(fc);
assert.notEqual(cards[0].querySelector('.dc-name').textContent, 'Today', 'A stale first day is not today');
assert.equal(cards[1].querySelector('.dc-name').textContent, 'Today', 'Late on a 25-hour day still belongs to today');
assert.equal(cards[1].querySelector('.dc-date').textContent, new Date(2026,10,1).toLocaleDateString([], {month:'short',day:'numeric'}));
const observatory = read('observatory');
vm.runInContext(observatory, context);
// Open the actual card while the two displayed temperatures are mid-animation.
let click;
const paragraph = {};
context.document.getElementById = () => ({addEventListener(type, listener) { click = listener; }});
context.document.createElement = () => ({});
context.deskForecast = () => fc;
context.dialog = {
  dataset:{}, showModal() {}, querySelector(selector) {
    return selector === 'p' ? paragraph : {before() {},remove() {}};
  },
};
context.updateRange = () => {};
vm.runInContext(observatory.slice(observatory.indexOf("$('daycards').addEventListener('click'"), observatory.indexOf('let lightningValue')), context);
click({target:{closest:()=>cards[1]}});
const summary = (overrides = {}, hourly = hours, d = day, until = end) =>
  context.dailyTemperatures({...fc, ...overrides, forecast:{hourly}}, d, until);
const full = paragraph.textContent;
assert.match(full, /Saved.*Tempest/);
const clock = new Intl.DateTimeFormat([], {timeZone:fc.timezone,hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'short'});
assert.ok(full.includes('High 60°F at ' + clock.format(start * 1000)));
assert.ok(full.includes('Low 0°F at ' + clock.format((end-3600) * 1000)));
assert.match(full, /midnight/i);
assert.doesNotMatch(full, /999°/);
for (const invalid of [hours.slice(1), [...hours, hours[0]], hours.map((h,i)=>i===5 ? {...h, air_temperature:null} : h)]) {
  assert.doesNotMatch(summary({}, invalid), /°F at /, 'Incomplete hourly series cannot establish times');
}
assert.doesNotMatch(summary({}, hours, {...day, air_temp_high:61}), /High 61°F at/, 'Provider daily values override hourly extrema');
assert.doesNotMatch(summary({timezone:'unknown'}), /°F at /);
assert.match(summary({_forecastSource:'gem_seamless', _cached:false}), /GEM/);
const spring = Date.parse('2026-03-08T00:00:00-06:00') / 1000;
const short = hours.slice(0,23).map((h,i)=>({...h,time:spring + 3600 * i,air_temperature:i===22 ? 0 : h.air_temperature}));
assert.ok(summary({}, short, {...day,day_start_local:spring}, spring + 23*3600)
  .includes('Low 0°F at ' + clock.format((spring + 22*3600) * 1000)));
console.log('Forecast card dates, provider temperatures and hourly timing passed');
