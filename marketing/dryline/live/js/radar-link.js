import {SITES} from './radar-sites.js';

export const ROOM_HOME = {name:'Fort Worth, TX', lat:32.7555, lon:-97.3308};
export const validPoint = p => Number.isFinite(p?.lat) && Math.abs(p.lat) <= 90
  && Number.isFinite(p?.lon) && Math.abs(p.lon) <= 180;

export function activePoint(config) {
  const place = Array.isArray(config?.places) && config.places.find(p=>p && p.id === config.activePlace);
  if (validPoint(place)) return place;
  return validPoint(config) ? config : ROOM_HOME;
}

export function savedPoint() {
  try { return activePoint(JSON.parse(localStorage.getItem('wd.settings'))); }
  catch { return ROOM_HOME; }
}

// HookEcho's nominal ranges (crates/hookecho/src/geo.rs). A nearby airport
// radar can be closer but outside its shorter range. Compare great-circle
// distances only among radars that can reach the requested coordinates.
const rangeKm = {nexrad:460, tdwr:90, dwd:250, opera:250};
const rad = Math.PI / 180;
export function nearestRadar(point,sites=SITES) {
  if (!validPoint(point)) return null;
  const {lat,lon} = point;
  let nearest = null, best = Infinity;
  for (const site of sites) {
    const h = Math.sin((lat-site.lat)*rad/2)**2
      + Math.cos(lat*rad)*Math.cos(site.lat*rad)*Math.sin((lon-site.lon)*rad/2)**2;
    const km = 2 * 6371.0088 * Math.asin(Math.sqrt(Math.min(1,h)));
    if (km <= rangeKm[site.network] && km < best) {
      best = km;
      nearest = site;
    }
  }
  return nearest;
}

// A camera-only link would retain the old station. Request the worldwide
// precipitation composite instead when no single site can cover the point.
export function radarTarget(point) {
  if (!validPoint(point)) return null;
  const site = nearestRadar(point)?.id || '';
  const {lon,lat} = point;
  const view = site ? [site,lon,lat,8] : ['',lon,lat,7,'bm:rainviewer-global'];
  // The hosted HookEcho build limits its viewport to these bounds, even
  // with a worldwide layer (render/mercator.rs). Include the Aleutians.
  const inMap = lat >= 5 && lat <= 84 && (lon <= -10 || lon >= 170);
  return {site, inMap, fragment:'#goto=' + view.join(',')};
}
