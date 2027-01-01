// Only offer user-facing packages, never signatures or updater bundles.
const stormRelease=git+'/releases/latest'
const hookRelease='https://github.com/d4vid87/hookecho/releases/latest'
const platforms=['Windows','macOS','Linux','Android','Web']
function downloadPlatform({userAgentData,platform,userAgent='',maxTouchPoints=0}){
 const os=userAgentData?.platform||platform||''
 const device=os+' '+userAgent
 if(/iPhone|iPad|iPod|iOS|CrOS|Chrome OS/i.test(device)||(/Mac/i.test(os)&&maxTouchPoints>1))return 'Web'
 if(/Android|Silk\//i.test(device))return 'Android'
 if(/^Win/i.test(os)||/Windows/i.test(userAgent))return 'Windows'
 if(/Mac/i.test(device))return 'macOS'
 if(/Linux/i.test(device))return 'Linux'
 return 'Web'
}

function downloadMarkup(){
 return `<button type="button" class="downloadTrigger" popovertarget="deskDownloads">
   ${icon('download',18)}<span>Download<span class="downloadOS"></span></span>${icon('down',15)}
  </button>
  <section id="deskDownloads" popover="auto" aria-labelledby="downloadsTitle">
   <div class="downloadHeading">
    <h2 id="downloadsTitle">Downloads</h2>
    <button type="button" aria-label="Close downloads" popovertarget="deskDownloads" popovertargetaction="hide">${icon('close',18)}</button>
   </div>
   <label class="downloadChoice">Operating system
    <select autofocus>${platforms.map(os=>`<option value="${os}">${os==='Web'?'Web / iOS':os}</option>`).join('')}</select>
    ${icon('down',16)}
   </label>
   <div class="appDownloads">
    <h3><img src="logos/supercell-icon.svg" alt="" width="21" height="21">StormDesk</h3>
    ${aLink(stormRelease,'GitHub releases ↗')}
    <div class="stormFiles"></div>
   </div>
   <div class="appDownloads">
    <h3>${icon('radar',21)}HookEcho</h3>
    ${aLink(hookRelease,'GitHub releases ↗')}
    <div class="hookFiles"></div>
   </div>
  </section>`
}

// StormDesk embeds the release number in each filename. Keep verified links
// available immediately, including when GitHub's API is blocked or rate-limited.
const bundledRelease={version:'4.15.5'}
function readStormRelease(data){
 const version=/^v(\d+\.\d+\.\d+)$/.exec(data?.tag_name)?.[1]
 if(!version||!Array.isArray(data.assets))return null
 return {version,files:new Set(data.assets.map(asset=>asset.name))}
}
function packagesFor(os,{version,files}=bundledRelease){
 if(os==='Web')return [[[app,'Open StormDesk']], [['https://app.hookecho.io/','Open HookEcho']]]
 const [stormFiles,hookFiles]={
  Windows:[
   [['x64-setup.exe','EXE · x64'],['x64_en-US.msi','MSI · x64']],
   [['HookEcho-setup-x86_64.exe','EXE · x64'],['HookEcho-x86_64.msi','MSI · x64'],['hookecho-windows-x86_64.zip','Portable ZIP']]
  ],
  macOS:[
   [['universal.dmg','DMG · Intel & Apple silicon']],
   [['HookEcho-macos.zip','ZIP · Experimental']]
  ],
  Linux:[
   [['amd64.AppImage','AppImage · x64'],['amd64.deb','DEB · x64'],['arm64.deb','DEB · ARM64']],
   [['HookEcho-x86_64.AppImage','AppImage · x64'],['HookEcho-amd64.deb','DEB · x64']]
  ],
  Android:[
   [['apk','APK']],
   [['HookEcho-arm64-v8a.apk','APK · ARM64 · Android 10+']]
  ]
 }[os]
 const storm=stormFiles.map(([suffix,label])=>[
   suffix==='apk'?`StormDesk_v${version}.apk`:`StormDesk_${version}_${suffix}`,label
 ]).filter(([file])=>!files||files.has(file))
 return [
  storm.map(([file,label])=>[`${git}/releases/download/v${version}/${file}`,label]),
  hookFiles.map(([file,label])=>[`${hookRelease}/download/${file}`,label])
 ]
}

function mountDownloads(root){
 const menu=root.querySelector('#deskDownloads'),trigger=root.querySelector('.downloadTrigger')
 if(typeof menu.showPopover!=='function'){
   const link=document.createElement('a')
   link.href='/downloads'
   link.textContent='Downloads'
   menu.remove()
   trigger.replaceWith(link)
   return
 }
 const select=menu.querySelector('select')
 select.value=downloadPlatform(navigator)
 let release=bundledRelease
 function render(){
   const os=select.value
   trigger.querySelector('.downloadOS').textContent=os==='Web'?'':' for '+os
   const [storm,echo]=packagesFor(os,release)
   function renderFiles(selector,name,links){
     const container=menu.querySelector(selector)
     if(!links.length){
       container.textContent='See GitHub releases for available files.'
       return
     }
     container.innerHTML=links.map(([url,label])=>aLink(url,
       (os==='Web'?'':icon('download',15))+label)).join('')
     for(const link of container.children){
       if(os!=='Web')link.setAttribute('aria-label',`Download ${name} for ${os} · ${link.textContent}`)
     }
   }
   renderFiles('.stormFiles','StormDesk',storm)
   renderFiles('.hookFiles','HookEcho',echo)
 }
 render()
 select.addEventListener('change',()=>{
   render()
   position()
 })
 function position(){
   const {left,bottom}=trigger.getBoundingClientRect()
   menu.style.setProperty('--menu-left',Math.round(left)+'px')
   menu.style.setProperty('--menu-top',Math.round(bottom+10)+'px')
 }
 menu.addEventListener('beforetoggle',e=>{
   if(e.newState==='open'){
     position()
     window.addEventListener('resize',position)
   }else window.removeEventListener('resize',position)
 })
 menu.addEventListener('toggle',async()=>{
   try{
     const response=await fetch('https://api.github.com/repos/d4vid87/stormdesk/releases/latest',
       {credentials:'omit',referrerPolicy:'no-referrer'})
     if(!response.ok)return
     const latest=readStormRelease(await response.json())
     if(!latest||latest.version===release.version)return
     release=latest
     // Updating release links must not steal focus from someone choosing a file.
     if(menu.querySelector('.appDownloads a:focus'))menu.addEventListener('toggle',render,{once:true})
     else render()
   }catch{/* Use the bundled links if release metadata is unavailable. */}
 },{once:true})
}
