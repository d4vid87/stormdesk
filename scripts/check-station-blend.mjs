import assert from 'node:assert/strict';
import { stationDay, observationRange, modelRanges, adjustedDays, learnForecast, blendContext } from '../site/js/station-blend.js';

const midnight = iso => Date.parse(iso+'T00:00Z') / 1000;
const today = midnight('2026-12-21') / 86400;
const zone = 'America/Chicago';
const calendar = stationDay(zone);
assert.equal(calendar.start(today), midnight('2026-12-21')+21600);
for (const [date, count] of [['2026-11-01',25],['2026-03-08',23],['2026-11-02',24]]) {
  const day = midnight(date)/86400, start=calendar.start(day), end=calendar.start(day+1);
  assert.equal(end-start, count*3600);
  const records=Array.from({length:count*12},(_,i)=>[start+i*300,,,,,,,i===0?0:10]);
  assert.deepEqual(observationRange(records,start,end),[50,32]);
  records.push([end,,,,,,,85]);
  assert.deepEqual(observationRange(records,start,end),[50,32],'following midnight excluded');
  records.splice(80,4);
  assert.equal(observationRange(records,start,end),null,'a long gap cannot verify an extreme');
}
const names=['gfs_seamless','gem_seamless','ecmwf_ifs025'];
function run(day) {
  const hourly={time:Array.from({length:264},(_,i)=>day*86400+43200+i*3600)},hourly_units={time:'unixtime'};
  names.forEach((name,i)=>{
    const key='temperature_2m_'+name;
    hourly[key]=hourly.time.map(t=>new Date(t*1000).getUTCHours()===19?46+i:36+i);
    hourly_units[key]='°F';
  });
  return {hourly,hourly_units};
}
const model=run(today);
const complete=modelRanges(model,today,calendar);
assert.deepEqual(complete[1].gfs_seamless,[46,36]);
model.hourly.temperature_2m_gfs_seamless[22]=null;
model.hourly_units.temperature_2m_gem_seamless='°C';
const partial=modelRanges(model,today,calendar);
assert.ok(!partial[1].gfs_seamless && !partial[1].gem_seamless);
const hist={observed:{},runs:{}};
for(let ago=0;ago<=40;ago++){
  hist.runs[today-ago]=complete;
  if(ago) hist.observed[today-ago]=[50,32];
}
const daily=Array.from({length:10},(_,i)=>({day_start_local:calendar.start(today+i),air_temp_high:61,air_temp_low:43}));
const hourly=[{time:calendar.start(today+1),air_temperature:59}];
const fc={timezone:zone,_forecastSource:'Tempest',forecast:{daily,hourly}};
const cfg={lat:33,lon:-96,token:'secret',stationId:'8888',deviceId:'111',units:'imperial',forecastProvider:'auto'};
const key=blendContext(fc,cfg);
assert.ok(key && !key.includes(cfg.token));
assert.notEqual(key,blendContext(fc,{...cfg,deviceId:'112'}));
for(const override of [{forecastProvider:'gem'},{forecastProvider:'tempest'},{activePlace:'city'},{stationSource:'ambient'},{token:''},{deviceId:''},{lat:null}])
  assert.equal(blendContext(fc,{...cfg,...override}),null);
const result=adjustedDays(daily,hist,calendar,today,false);
assert.equal(result[0],daily[0]);
assert.equal(result[1].air_temp_high,50);
assert.equal(result[1].air_temp_low,32);
assert.equal(result[1]._blend.originalHigh,61);
assert.equal(result[9]._blend.days,30);
assert.equal(result[9]._blend.models.length,3);
assert.equal(daily[1].air_temp_high,61,'input untouched');
assert.equal(adjustedDays(daily,hist,calendar,today,true)[2].air_temp_low,0);
hist.observed[today]=[99,10]; hist.observed[today+1]=[100,15];
for(let n=1;n<=6;n++)delete hist.observed[today-n];
assert.equal(adjustedDays(daily,hist,calendar,today,false)[1],daily[1],'no lookahead or insufficient matches');
let calls=0, observations=0;
const db=new Map();
const io={
  read:k=>db.get(k), write:(k,v)=>db.set(k,structuredClone(v)), wait:async()=>{},
  getRun:async (day)=>{calls++;return run(day);},
  getObservations:async (first,end)=>{
    observations++;
    return Array.from({length:Math.floor((end-first)/300)},(_,i)=>[first+300*i,,,,,,,i%2===0?0:10]);
  }, now:today*86400+82800, valid:()=>true,
};
const trained=await learnForecast(fc,cfg,io);
assert.equal(trained.forecast.hourly,hourly);
assert.equal(trained.forecast.daily[1].air_temp_high,50);
assert.equal(trained.forecast.daily[1].air_temp_low,32);
assert.ok(calls<=41&&observations<=9);
assert.ok(!JSON.stringify([...db]).includes(cfg.token));
const budget=[calls,observations];
const cached=await learnForecast(fc,cfg,io);
assert.deepEqual(cached.forecast.daily,trained.forecast.daily);
assert.deepEqual([calls,observations],budget,'no duplicate archive requests across refreshes');
const tomorrow={...fc,forecast:{hourly,daily:daily.map((d,i)=>({...d,day_start_local:calendar.start(today+1+i)}))}};
const updated=await learnForecast(tomorrow,cfg,{...io,now:io.now+86400});
assert.equal(updated.forecast.daily[1]._blend.run,'2026-12-22');
assert.deepEqual([calls,observations],[budget[0]+1,budget[1]+1],'one new observation day and model run');
assert.equal(Object.keys(db.get(key).runs).length,41,'rolling window stays bounded');
assert.equal(db.get(key).runs[today-40],undefined);
assert.equal(updated.forecast.hourly,hourly);
const moved={...cfg,deviceId:'112'};
const offline=await learnForecast(fc,moved,{...io,getObservations:async()=>{throw Error('offline')}});
assert.equal(offline.forecast.daily[1],daily[1]);
assert.equal(await learnForecast(fc,cfg,{...io,valid:()=>false}),null);
console.log('Station calibration passed local dates, missing data, no lookahead, units, isolation, caching and unchanged hourly forecasts.');
