const liveStormDesk='live/'
const photo=(n,tiny=false)=>'rooms/'+(tiny?'s':'')+n+'.webp'
// Keep the appliance profile inside the monitor only. A top-level tab
// should not request a screen wake lock.
// Switching between a composite and a local station changes the radar layer.
// Use separate documents for those modes, and fast fragment jumps within each.
const radarDisplay=target=>hook+'&hub=1'+(target.site?'':'&source=global')+target.fragment
function deskPortrait(){
 return `<span class="deskPortrait">
   <span class="photoMount"><img src="rooms/dogs.webp" draggable="false" alt="A black and white dog sitting behind a tan dog in the sun"></span>
 </span>`
}
function roomMarkup(){
 return `<div class="backdropDesk"><img alt="" id="roomArt" draggable="false"><canvas class="windowView" width="1672" height="941" aria-hidden="true"></canvas><canvas class="windowAir" width="1672" height="638" aria-hidden="true"></canvas><div class="deskKeepsake"></div></div>
 <div class="shadeDesk"></div>
 <div class="deskPane" id="tube0"></div><div class="deskPane" id="tube1"></div>
 <header class="roomHead">
  <div class="roomBrand">
   <img class="deskLogo" src="logos/supercell.svg" alt="StormDesk">
  </div>
  <div class="roomActions">
   ${downloadMarkup()}
   ${aLink(git,`<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#fdc649" d="M8 1h2v2h1v3h6v2h-2v2h-2v3h1v4h-2v-2h-2v-1H8v1H6v2H4v-4h1v-3H3V8H1V6h6V3h1Z"/>
    <path fill="#fff1a3" d="M8 1h2v2H8zm-1 2h2v3H7zM1 6h7v2H1z"/>
   </svg><span>Star on GitHub</span>`,'githubStar')}
   ${aLink(app,'Open StormDesk','primary')}
  </div>
 </header>`
}

function initRoom(n){
 const find=s=>$(s,stage)
 const box=find('.backdropDesk'),art=find('#roomArt')
 const place='North Texas',accent='#ffca78'
 stage.style.setProperty('--accent',accent)
 stage.style.setProperty('--back','url("'+photo(n,true)+'")')
 art.dataset.room=place
 art.alt=place+' weather desk'
 art.src=photo(n)
 find('.deskKeepsake').innerHTML=deskPortrait()

 function monitor(i,side,name,idealWidth){
   const pane=find('#tube'+i),frame=document.createElement('iframe')
   pane.setAttribute('aria-label',side+' monitor')
   frame.className='program'
   frame.title=side+' monitor · '+name
   frame.referrerPolicy='no-referrer'
   pane.append(frame)
   return {pane,frame,idealWidth}
 }
 const station=monitor(0,'Left','StormDesk',1180)
 const map=monitor(1,'Right','HookEcho',1080)
 const rects=roomFrames[n],header=find('.roomHead')
 function fit(){
   const w=stage.clientWidth,h=stage.clientHeight
   if(!w||!h)return
   const mobile=w<=760,[left,top,width,height]=rects[0]
   // Leave room for the Tempest above the monitors and the chair logo below.
   const sensorTop=171,chairBottom=892,headerBottom=header.offsetHeight
   const f=mobile?Math.min(w*.88/width,(h-180)/height):
     Math.min(Math.max(w/1672,h/941),w/1392,(h-headerBottom)/(chairBottom-sensorTop))
   const pw=1672*f,ph=941*f
   // Start narrow screens on StormDesk. The entire scene scrolls to HookEcho.
   const x=mobile?w/2-(left+width/2)*f:(w-pw)/2
   const y=mobile?Math.max(h/2-(top+height/2)*f,headerBottom-sensorTop*f):
     Math.min((h-ph)/2,h-chairBottom*f)
   const put=(el,x,y,w,h)=>Object.assign(el.style,{
     left:Math.round(x)+'px',top:Math.round(y)+'px',width:Math.round(w)+'px',height:Math.round(h)+'px'
   })
   put(box,x,y,pw,ph)
   for(const [i,{pane,frame,idealWidth}] of [station,map].entries()){
     const [X,Y,W,H]=rects[i]
     put(pane,x+X*f,y+Y*f,W*f,H*f)
     const scale=Math.min(1,W*f/idealWidth)
     frame.style.width=Math.ceil(W*f/scale)+'px'
     frame.style.height=Math.ceil(H*f/scale)+'px'
     frame.style.transform='scale('+scale+')'
   }
 }
 const resize=new ResizeObserver(fit)
 resize.observe(stage)
 fit()

 let windows,viewPoint,report,radar,disposed=false
 import('./windows.js').then(({mountWindows})=>{
   if(disposed)return
   windows=mountWindows(box,roomFrames)
   windows.room(n)
   if(viewPoint)windows.point(viewPoint)
   if(report)windows.report(report)
 }).catch(()=>box.classList.add('plainDesk'))

 // Resolve the saved city before loading HookEcho. Preserve manual radar pans
 // on weather updates and ignore late observations for a previous location.
 const linkModule=import('./live/js/radar-link.js').catch(()=>{
   if(!disposed)map.frame.src=hook
 })
 async function sync(data){
   const links=await linkModule
   if(!links||disposed)return
   if(data?.type==='stormdesk:sky'){
     if(viewPoint&&viewPoint.lat===data.lat&&viewPoint.lon===data.lon){
       report=data
       windows?.report(report)
     }
     return
   }
   const point=data||links.savedPoint()
   const next=links.radarTarget(point)
   if(!next||next.fragment===radar?.fragment)return
   radar=next
   viewPoint=point
   report=null
   windows?.point(point)
   map.pane.classList.toggle('outsideMap',!radar.inMap)
   map.frame.src=radarDisplay(radar)
 }
 function update(e){
   if(e.origin!==location.origin||!e.source||e.source!==station.frame.contentWindow)return
   if(e.data?.type==='stormdesk:point'||e.data?.type==='stormdesk:sky')sync(e.data)
 }
 window.addEventListener('message',update)
 sync()
 station.frame.src=liveStormDesk+'?view=monitor#station'

 cleanups.push(()=>{
   disposed=true
   windows?.destroy()
   resize.disconnect()
   window.removeEventListener('message',update)
 })
}
