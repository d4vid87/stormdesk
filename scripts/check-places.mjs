import { checkSetupFixture } from './setup-fixture.mjs';

const seed = `<script>
localStorage.setItem('wd.settings', JSON.stringify({stationSource:'ecowitt',stationName:'Test station',deskRadar:false,eco:'off',motion:'off'}));
localStorage.setItem('wd.setupComplete', '1');
window.searchRequests = [];
window.fetch = (url) => {
  if (String(url).includes('photon.komoot.io')) return new Promise((resolve, reject) => {
    window.searchRequests.push({resolve: features => resolve({ok:true, status:200, headers:new Headers(), json:async () => ({features})}), reject});
  });
  return Promise.resolve(new Response(String(url).includes('sites.json') ? '[]' : '{}',
    {status:String(url).includes('sites.json') ? 200 : 503}));
};
</script>`;
await checkSetupFixture('places', seed, 'places-check');
console.log('Places: search races, retry, plain-text labels, saving, removal, focus and desktop/mobile layout passed.');
