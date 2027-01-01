// Injected by selftest.sh only. Keep exercising the archived dashboard components.
window.__WD_LEGACY_FIXTURE = true;
// Runs before any module: settings are read once at module eval, so this is the only place a CI
// run can look like a configured install rather than a first-run wizard.
localStorage.setItem('wd.settings', JSON.stringify({
  units: 'imperial', stationName: 'CI Station',
  radarSite: 'KFWS', // the snapshot URL check runs before sites.json can load
  stationSource: 'ecowitt', lat: 32.75, lon: -97.33, deskRadar: false, nightDim: false, kioskCycleSec: 0, eco: 'off',
}));
// Chromium versions differ in whether they include this prefix. selftest.sh uses
// the marker to distinguish failed checks from other messages in the headless log.
console.assert = (passed, ...message) => {
  if (!passed) console.error('Assertion failed:', ...message);
};
// Keep external services out of the synthetic run, including model training.
const isolation = document.createElement('meta');
isolation.httpEquiv = 'Content-Security-Policy';
isolation.content = "connect-src 'self'; frame-src 'self'; img-src 'self' data: blob:";
document.head.append(isolation);
const localFetch = window.fetch.bind(window);
window.fetch = async (input, options) => {
  const url = new URL(input.url || input, location.href);
  if (url.origin === location.origin) return localFetch(input, options);
  if (url.pathname === '/alerts/active') return new Response(JSON.stringify({features:[]}));
  if (url.hostname === 'api.open-meteo.com' && url.searchParams.has('current')) return new Promise(() => {});
  return new Response('{}', {status:503});
};
