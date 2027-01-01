// The desk stays mounted even when an old gallery link changes the fragment.
const $=(s,root=document)=>root.querySelector(s)
const stage=$('#stage'), cleanups=[]

function resolveDeskLink(){
 const hash=location.hash
 if(!hash||hash==='#31')return
 history.replaceState(null,'',location.pathname+location.search+'#31')
}

stage.innerHTML=roomMarkup()
mountDownloads(stage)
initRoom(31)
resolveDeskLink()
window.addEventListener('hashchange',resolveDeskLink)
window.addEventListener('pagehide',e=>{
 if(!e.persisted)for(const cleanup of cleanups)cleanup()
})
