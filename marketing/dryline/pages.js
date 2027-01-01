const paths={
  "down": "M6 9l6 6 6-6",
  "close": "M5 5l14 14M5 19L19 5",
  "radar": "M20.1 6.1a10 10 0 1 1-3.2-2.8M17 9a6 6 0 1 1-4-3M12 12l8-10M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  "download": "M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"
}
function icon(k,size=20){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${k==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`}
const aLink=(u,t,c='')=>`<a target="_blank" rel="noopener noreferrer" href="${u}" class="${c}">${t}</a>`
const git='https://github.com/d4vid87/stormdesk',app='https://app.mystormdesk.com/',hook='https://app.hookecho.io/?dock=focus'
