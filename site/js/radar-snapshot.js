export function hookEchoSnapshot({site, zoom = 6.5, basemap = 'dark'}) {
  const query = new URLSearchParams({site, size: '768', zoom, basemap, t: Math.floor(Date.now() / 300000)});
  return `https://img.hookecho.io/snapshot.png?${query}`;
}

export function loadRadarSnapshot(img, preferred, site, status) {
  const station = /^[KP][A-Z0-9]{3}$/.test(site) ? site : 'CONUS';
  const fallback = `https://radar.weather.gov/ridge/standard/${station}_0.gif?t=${Math.floor(Date.now() / 300000)}`;
  let nws = !preferred;
  img.style.objectFit = nws ? 'contain' : '';
  img.onload = () => status(nws ? `NWS ${station} radar · scan time on image` : 'HookEcho snapshot · scan time unavailable');
  img.onerror = () => {
    if (nws) return status(null);
    nws = true;
    img.style.objectFit = 'contain';
    img.src = fallback;
  };
  img.src = preferred || fallback;
}
