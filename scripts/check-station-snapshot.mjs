import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { forecastTime } from '../site/js/weather-context.js';

// Exercise the original conversion constants and adapter without booting the page,
// opening a socket, using storage or creating a profile.
const source = name => readFileSync(new URL('../site/js/' + name + '.js', import.meta.url), 'utf8');
const api = source('api'), app = source('app'), snapshot = source('station-snapshot');
const fixture = {stationName:'Côte du Lac', stationId:'42', stationSource:'', units:'imperial', places:[],
  lat:33,lon:-96, elevationM:0, windUnit:'kt', clock24:'12', activeStationProfile:'private-reference'};
let state = {...fixture}, latest = null, output, calls = 0, revision = 0;
let time = Date.UTC(2026,10,1,5) / 1000;
const window = new EventTarget();
const context = vm.createContext({
  window, queueMicrotask, forecastTime, Date:class extends Date { static now() {return time*1000;} },
  settings:() => state, hasSource:() => !!state.stationId, stationRevision:() => revision,
  coords:() => state.places.find(p => p.id === state.activePlace) || {lat:state.lat,lon:state.lon,name:state.stationName},
  windUnit:() => state.windUnit || (state.units === 'metric' ? 'km/h' : 'mph'),
  deskForecast:() => latest, cacheContext:() => 'current-private-reference',
});
vm.runInContext([
  app.slice(app.indexOf('export const WIND_UNITS'),app.indexOf('export const windUnit')),
  api.slice(api.indexOf('export const OBS ='),api.indexOf('// history:')),
  api.slice(api.indexOf('export function toSeaLevel('),api.indexOf('// 15 °C')),
  snapshot.replace(/^import .*$/gm,''),
].join('\n').replace(/^export /gm,''),context);
const observer = context.observeStation(value => {
  output = structuredClone(value);
  assert.doesNotMatch(JSON.stringify(output), /private-reference|synthetic-secret|stationId|stationSource|_context|_sources/);
  calls++;
});
const emit = async (name,detail) => {
  if (name === 'forecast') latest = detail;
  window.dispatchEvent(new CustomEvent('wd:' + name,{detail}));
  await Promise.resolve();
};
async function change(patch) {
  if (['stationSource','stationId','lacrosseEmail','awnApiKey'].some(key => key in patch && patch[key] !== state[key]))
    revision++;
  state = {...state,...patch};
  await emit('settings',patch);
}
const near = (value,expected) => assert.ok(Math.abs(value-expected)<1e-7, value + ' != ' + expected);
const row = (at,temp) => {
  const r = Array(19).fill(null);
  r[0]=at; r[2]=1; r[3]=3; r[4]=135; r[6]=1004; r[7]=temp; r[8]=81; r[12]=0.5; r[18]=15;
  return Object.freeze(r);
};
const fc = () => ({
  _savedAt:time*1000, _forecastSource:'Tempest', timezone:'America/Chicago', timezone_offset_minutes:-360,
  current_conditions:{time, air_temperature:68, feels_like:71.6, conditions:'Sunny', icon:'clear-day',
    wind_avg:1.94384, forecast_rain_today:2.7, precip_accum_local_day:1, sea_level_pressure:29.53},
  forecast:{
    hourly:[{time:time+3600,air_temperature:77,precip_probability:0}, {time:time+7200,precip_probability:105}],
    daily:[{day_start_local:time,air_temp_low:50,air_temp_high:86,sunrise:time+24000},
      {day_start_local:time+25*3600,air_temp_low:32,air_temp_high:77}],
  },
});
assert.equal(output.nws.status,'pending');
assert.equal(output.reading,null);
await emit('forecast', fc());
assert.equal(output.forecast.name,'Tempest');
assert.equal(output.forecast.hours[0].chance,0);
assert.equal(output.forecast.hours[0].temp,25);
assert.equal(output.forecast.hours[1].chance,null);
assert.equal(output.forecast.hours[1].temp,null);
assert.equal(output.forecast.days[0].low,10);
assert.equal(output.reading.estimated,true);
assert.equal(output.reading.rain,null);
await emit('obs',{timestamp:time,air_temperature:68,wind_avg:1.94384,wind_gust:0,precip_accum_local_day:1,
  sea_level_pressure:29.53,relative_humidity:0, token:'synthetic-secret'});
assert.equal(output.reading.temp,20);
near(output.reading.feels,22);
near(output.reading.wind,1);
near(output.reading.pressure,1000);
assert.equal(output.reading.gust,0);
assert.equal(output.reading.humidity,0);
assert.equal(output.reading.rain,25.4);
assert.equal(output.windUnit,'kt');
assert.equal(output.clock24,'12');
assert.equal(output.reading.estimated,false);
const oldId = output.id;
await change({units:'metric',windUnit:'',clock24:'24'});
assert.equal(output.id,oldId);
assert.equal(output.clock24,'24');
assert.equal(output.windUnit,'','do not pin the screen to the host default wind unit');
assert.equal(output.reading.temp,20);
assert.equal(output.forecast.hours[0].temp,25);
time+=300; await emit('station-minute');
assert.equal(output.stale,true,'five minute boundary');
await emit('obs',{timestamp:time,air_temperature:20,_cached:true});
assert.equal(output.stale,true);
await emit('obs',{timestamp:time,air_temperature:21});
assert.equal(output.stale,false);
assert.equal(output.reading.rain,null,'old amounts do not fill a new report');

for(const [stationSource, name] of Object.entries({ecowitt:'Ecowitt',ambient:'Ambient Weather',wu:'Weather Underground',
    wll:'Davis WeatherLink Live',awn:'Ambient Weather Network',lacrosse:'La Crosse',rtl433:'rtl_433',tempest:'Tempest'})) {
  latest=null;
  await change({stationSource, token:'synthetic-secret', wllHost:'private-reference'});
  assert.equal(output.provider,name);
  assert.equal(output.reading,null,'no previous station');
  if(stationSource!=='tempest'){
    await emit('obs',{timestamp:time,air_temperature:88});
    assert.equal(output.reading,null,'ignore leftover Tempest REST data');
    await emit('forecast',fc());
    assert.equal(output.forecast,null,'ignore leftover Tempest forecast');
  }
  await emit('ws-obs',row(time,18));
  assert.equal(output.reading.temp,18);
  assert.equal(output.reading.direction,135);
  assert.equal(output.reading.rain,15);
  assert.equal(output.reading.pressure,1004);
  assert.equal(output.reading.wind,1);
  await emit('ws-obs',row(time-10,9));
  await emit('ws-obs',row(time+301,9));
  assert.equal(output.reading.temp,18);
  if (['lacrosse','awn'].includes(stationSource)) {
    await emit('station-history',{rows:[row(time-10,18)],hours:3});
    assert.equal(output.samples.length,1);
    const before=output.id;
    await change({[stationSource === 'awn' ? 'awnApiKey' : 'lacrosseEmail']:'synthetic-secret'});
    assert.notEqual(output.id,before);
    assert.equal(output.reading,null,'new account at unchanged coordinates');
    assert.equal(output.samples.length,0,'new account has its own archive');
  }
}
await change({stationSource:'ecowitt',units:'imperial',windUnit:'kt'});
const overlay = fc();
overlay._forecastSource='Open-Meteo automatic';
overlay.current_conditions._station=true;
overlay.current_conditions._sources={air_temperature:{at:time},wind_avg:{at:time-60}};
await emit('forecast',overlay);
assert.equal(output.reading.temp,20);
assert.equal(output.reading.wind,null,'older station field and modeled gust are not observations');
assert.equal(output.reading.pressure,null);
const history = [row(time-10,68),row(time-86400,32),row(time-10,68),row(time+1,77),row(time-864000,99)];
await emit('station-history',{hours:168,rows:history});
assert.equal(output.samples.length,2);
assert.equal(output.samples[0].temp,0);
assert.equal(output.samples[1].temp,20);
near(output.samples[1].rain,12.7);
await emit('station-history',{hours:3,si:true,rows:[row(time-5,5)]});
assert.deepEqual(output.samples.map(s=>s.temp),[0,5]);
assert.equal(output.samples[1].rain,0.5,'use interval, not day total');
await emit('archive-change');
assert.equal(output.samples.length,0);
const models = {_context:'previous',_fetchedAt:time, hourly:{
  time:Array.from({length:25},(_,i)=>time+3600*i),
  temperature_2m_gfs_seamless:Array(25).fill(68),
  temperature_2m_ecmwf_ifs025:Array(24).fill(50),precipitation_gfs_seamless:Array(25).fill(1)}};
await emit('models',models);
assert.deepEqual(output.models,[]);
await emit('models',{...models,_context:'current-private-reference'});
assert.equal(output.models[0].name,'GFS');
assert.equal(output.models[0].days[0].high,20);
assert.equal(output.models[1].days.length,0,'a partial DST day has no invented extrema');
assert.equal(output.models[0].hours[0].chance,null,'amount is not probability');
assert.equal(output.forecast.name,'Open-Meteo');
await emit('forecast',{...overlay,_forecastSource:'gfs_seamless'});
assert.deepEqual(output.models.map(m=>m.name),['ECMWF'],'deduplicate the primary model');

const stamp = n => new Date(n*1000).toISOString();
const warning = {id:'A',properties:{event:'Flood Warning',severity:'Severe',expires:stamp(time+900),
  ends:stamp(time+60),instruction:'Go uphill',senderName:'Test',internal:'synthetic-secret'}};
await emit('alerts',[warning,{properties:{status:'Test'}},{properties:{messageType:'Cancel'}},
  {properties:{expires:stamp(time-10)}}]);
assert.equal(output.nws.alerts.length,1);
assert.equal(output.nws.status,'active');
const checked=output.nws.checked;
time+=20; await emit('alerts-error','synthetic-secret');
assert.equal(output.nws.status,'stale');
assert.equal(output.nws.alerts[0].instruction,'Go uphill');
assert.equal(output.nws.checked,checked);
time+=40; observer.refresh();
assert.equal(output.nws.alerts.length,0);
assert.equal(output.nws.status,'unavailable','expiry during failed feed is not all-clear');
await emit('alerts',[]);
assert.equal(output.nws.status,'clear');
await emit('alerts',null);
assert.equal(output.nws.status,'unavailable');
await emit('alerts',[{properties:{event:'Watch',expires:stamp(time+3600)}}]);
time+=601; observer.refresh();
assert.equal(output.nws.status,'stale');
await change({activePlace:'away',places:[{id:'away',name:'Montréal',lat:45,lon:-73,alertRegion:'CA'}]});
assert.equal(output.nws.source,'ECCC');
assert.equal(output.nws.status,'pending');
assert.equal(output.nws.alerts.length,0);
assert.equal(output.locationOnly,true);
assert.equal(output.name,'Montréal');
await emit('ws-obs',row(time,40));
await emit('station-history',{rows:history});
await emit('forecast',overlay);
assert.equal(output.reading,null);
assert.equal(output.samples.length,0);
await emit('forecast',{...fc(),_forecastSource:'gfs_seamless',_cached:true});
assert.equal(output.reading.estimated,true);
assert.equal(output.provider,'GFS');
assert.equal(output.forecast.stale,true);
assert.equal(output.stale,true);
await change({activePlace:null,stationId:'',stationSource:''});
await emit('forecast',{...fc(),_forecastSource:'Open-Meteo automatic'});
await emit('ws-obs',row(time,33));
await emit('forecast',{...overlay,current_conditions:{...overlay.current_conditions,air_temperature:110}});
assert.equal(output.reading.temp,20);
assert.equal(output.locationOnly,true);
assert.equal(output.reading.rain,null);
await change({lat:null,lon:null});
await emit('ws-obs',row(time,33));
assert.equal(output.reading.temp,33,'local hub without a forecast');
assert.equal(output.locationOnly,false);
const before=calls;
observer.destroy();
await emit('station-minute');
observer.refresh();
assert.equal(calls,before,'teardown removes listeners');
console.log('Station snapshot passed Tempest, seven alternate sources, local hub, saved places, units, sparse history, models and official alert failure/expiry checks.');
