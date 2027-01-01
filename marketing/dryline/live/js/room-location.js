// The room and the dashboard use the same Places collection, weather jobs and storage.
import {activePoint, validPoint} from './radar-link.js';
import {settings, saveSettings, coords, refreshAll, windToMs, U, ROOM_HOME} from './app.js';
import {skyReading} from './window-weather.js';
import {monitorHours} from './monitor-hours.js';
import {OBS, geocode, placeLabel} from './api.js';
import {renderPlaces} from './places.js';

const picker = document.getElementById('room-location');
const form = picker.querySelector('form');
const query = picker.querySelector('input');
const matches = picker.querySelector('[data-results]');
const status = picker.querySelector('[role=status]');
let version = 0;
const valid = validPoint;
const same = (a,b) => Math.abs(a.lat-b.lat)<.001 && Math.abs(a.lon-b.lon)<.001;
function home(){
  const s = settings();
  return {id:null, lat:s.lat, lon:s.lon, name:s.stationName || 'Home station'};
}
function select(place){
  const s = settings();
  const existing = [home(), ...s.places].find(p => valid(p) && same(p,place));
  const change = existing ? {activePlace: existing.id}
    : {activePlace: place.id, places: [...s.places,place]};
  saveSettings(change);
  picker.close();
  renderPlaces();
  refreshAll();
}
function list(places) {
  matches.replaceChildren();
  for (const place of places) {
    if (!valid(place)) continue;
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = place.name;
    if (same(coords(),place)) item.setAttribute('aria-current','true');
    item.addEventListener('click',()=>select(place));
    matches.append(item);
  }
}
function saved(){
  const places=[home(), ...settings().places.slice().reverse()];
  if (!places.some(p=>same(p,ROOM_HOME))) places.push({...ROOM_HOME,id:'room-fw'});
  status.textContent = 'Saved locations';
  list(places);
}
export function changeLocation(){
  if (picker.open) return;
  query.value = '';
  saved();
  picker.showModal();
  query.focus();
}
form.onsubmit = async event => {
  event.preventDefault();
  const id = ++version, text = query.value.trim();
  if (!text) return saved();
  status.textContent = 'Searching…';
  matches.replaceChildren();
  try {
    const result = await geocode(text);
    if (id !== version) return;
    const places = [];
    for(const {properties:p,geometry} of result.features || []) {
      const [lon,lat] = geometry?.coordinates || [];
      const name = [p.city || p.name, p.state || p.country].filter(Boolean).join(', ') || placeLabel(p);
      const place = {name,lat,lon,id:'room-' + lat + '-' + lon,alertRegion:p.countrycode==='CA'?'CA':'US'};
      if (name && valid(place) && !places.some(prev=>same(prev,place)||prev.name===name)) places.push(place);
    }
    status.textContent = places.length ? 'Choose a location' : 'No matches. Try another town or postcode.';
    list(places);
  } catch {
    if (id===version) status.textContent = 'Search unavailable. Try again or clear the search to see saved locations.';
  }
};
query.oninput = () => {
  ++version;
  if (!query.value.trim()) return saved();
  status.textContent = '';
  matches.replaceChildren();
};
picker.querySelector('[data-close]').onclick = () => picker.close();
picker.onclose = () => { ++version; };
window.addEventListener('message',event=>{
  if (event.source===parent && event.origin===location.origin && event.data?.type==='room:location') changeLocation();
});

// Send only the active coordinates and visual weather. Settings and credentials
// stay inside StormDesk. Other settings changes must not undo a manual pan.
let lastPoint;
function sharePoint() {
  const point = coords();
  if (parent === window || !valid(point)) return;
  const {lat,lon} = point;
  if (lastPoint?.lat === lat && lastPoint.lon === lon) return;
  lastPoint = {lat,lon};
  parent.postMessage({type:'stormdesk:point',lat,lon},location.origin);
}
window.addEventListener('wd:settings',sharePoint);
sharePoint();

// Another homepage tab can edit the same saved location.
// Restore that selection without writing the old tab's preferences back.
window.addEventListener('storage',event=>{
  if (event.key !== 'wd.settings' || !event.newValue) return;
  let next;
  try { next = activePoint(JSON.parse(event.newValue)); } catch { return; }
  const current = coords();
  if (next.lat !== current.lat || next.lon !== current.lon) location.reload();
});

// The dashboard validates context and serial before broadcasting wd:forecast.
// Never post a feed, a station identifier, exact place names or credentials.
let forecast, interval;
function publishSky() {
  if (window===parent) return;
  const {lat,lon}=coords();
  if (!valid({lat,lon}) || forecast?.lat!==lat || forecast.lon!==lon) return;
  const {current,at}=forecast;
  const wind=windToMs(current.wind_avg);
  const weather=skyReading(current,wind);
  const sensor=interval && !settings().activePlace && interval.mm>0
    ? {at:interval.at,weather:skyReading(current,wind,interval)} : null;
  parent.postMessage({type:'stormdesk:sky',lat,lon,at,weather,sensor},location.origin);
}
window.addEventListener('wd:settings',()=>{
  const p=coords();
  if(p.lat!==forecast?.lat || p.lon!==forecast?.lon) forecast=interval=null;
});
for(const type of ['wd:forecast','wd:current']) window.addEventListener(type,({detail:fc})=>{
  const current=fc?.current_conditions;
  if (!current) return;
  const {lat,lon}=coords();
  const at=current.time ?? current.timestamp ?? (fc._savedAt/1000);
  forecast={lat,lon,at,current};
  publishSky();
});
window.addEventListener('wd:ws-obs',({detail:o})=>{
  if (settings().activePlace || !Array.isArray(o)) return;
  interval={at:o[OBS.time], mm:o[OBS.rain], minutes:o[OBS.reportInterval]};
  publishSky();
});

// Send one small hourly series when the forecast changes, never on every
// station reading. The center screen follows the same units as StormDesk.
window.addEventListener('wd:forecast',({detail:fc})=>{
  const {lat,lon}=coords();
  if (window===parent || !valid({lat,lon})) return;
  const series=monitorHours(fc,{temp:U.temp(),wind:U.wind(),rain:'%'});
  parent.postMessage({type:'stormdesk:hours',lat,lon,series},location.origin);
});
