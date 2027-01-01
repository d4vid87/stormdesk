import { solarAltitude } from './solar.js';

const clamp = x => Math.max(0,Math.min(1,x));
export const smooth = (a,b,x) => {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
};

// Use the provider's *current* code. Some WMO showers have a "possibly"
// icon in StormDesk even when they are falling now. The icon alone on a
// different provider is not evidence of rain.
export function skyReading(current, windMs, interval, now=Date.now()/1000) {
  const c=current || {};
  const code=c.weather_code, words=[c.icon,c.conditions].filter(Boolean).join(' ').toLowerCase();
  const possible=/possibly|chance|possible|likely/.test(words);
  const rate=Math.max(0,c.rain_mm_h || 0);
  const report=interval && now-interval.at>=-60 && now-interval.at<180 && interval.mm>0;
  const reportedRate=report ? 60*interval.mm/Math.max(1,interval.minutes||1) : 0;
  const thunder=[95,96,99].includes(code) || (!possible && /thunder|lightning/.test(words));
  const snow=(code>=71&&code<=77)||[85,86].includes(code)||(!possible&&/snow|flurr/.test(words));
  const sleet=[56,57,66,67].includes(code)||(!possible&&/sleet|freezing rain|ice pellet/.test(words));
  const rain=(code>=51&&code<=67)||(code>=80&&code<=82)||(!possible&&/rain|drizzle|shower/.test(words));
  const fog=[45,48].includes(code)||/fog|mist/.test(words);
  const kind=thunder?'thunder':snow?'snow':sleet?'sleet':(rain||rate>0||report)?'rain':fog?'fog':'dry';
  const wet=kind!=='dry'&&kind!=='fog';
  const amount=Math.max(rate,reportedRate);
  const strength=!wet ? 0 : amount ? .20+.8*smooth(0,3.1,Math.log1p(amount))
    : thunder||[65,67,75,82,86].includes(code)||/heavy/.test(words)?1
    : [51,53,56,61,71,77,80,85].includes(code)||/light |drizzle/.test(words) ? .3:.62;
  const cover=Number.isFinite(c.cloud_cover) ? clamp(c.cloud_cover/100)
    : code===0||/clear|sunny/.test(words)?0:code===1 ? .28:code===2||/partly/.test(words) ? .54:.94;
  const cloud=thunder?1:fog ? .98:wet?Math.max(.64,cover):cover;
  return {
    kind, strength, cloud, mist:fog ? .82:Number.isFinite(c.visibility) ? .67*(1-smooth(100,4500,c.visibility)):0,
    wind:Number.isFinite(windMs)?Math.max(0,Math.min(windMs,50)):0,
    direction:Number.isFinite(c.wind_direction)?c.wind_direction:0
  };
}

export function lightAt({lat,lon}, ms) {
  const elevation=solarAltitude(new Date(ms),lat,lon);
  const rising=solarAltitude(new Date(ms+60000),lat,lon)>elevation;
  const day=smooth(-7,8,elevation);
  const gold=smooth(-9,-1,elevation)*(1-smooth(0,14,elevation));
  const phase=elevation<=-7?'Night':elevation>=8?'Day':rising?'Dawn':'Dusk';
  return {day,gold,rising,phase,elevation};
}

// Only fresh reports for this exact selection may drive the window.
export function conditionsAt(point, reading, ms) {
  const timely=reading && reading.lat===point.lat && reading.lon===point.lon
    && ms-reading.at*1000 < 30*60000 && ms-reading.at*1000 >= -5*60000;
  const age=ms/1000-reading?.sensor?.at;
  const sensor=timely && age>=-60 && age<180;
  const unavailable={kind:'unknown',strength:0,cloud:.46,mist:0,wind:0,direction:0};
  const weather=sensor ? reading.sensor.weather : timely ? reading.weather : unavailable;
  const name=({rain:'Rain',thunder:'Thunderstorms',snow:'Snow',sleet:'Sleet',fog:'Fog',unknown:'Conditions unavailable'})[weather.kind]
    || (weather.cloud<.18?'Clear':weather.cloud<.74?'Partly cloudy':'Cloudy');
  const light=lightAt(point,ms);
  return {...light,...weather,name};
}
