// Record the Planner and Wall display for the website's looping GIF.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {openCapture, ROOT, STEM} = require('./capture-release-media.cjs');
(async()=>{
  const out=path.join(ROOT,'shots/release-4140/hero');fs.mkdirSync(out,{recursive:true});
  const c=await openCapture({recordVideo:out}),p=c.page;
  const start=(Date.now()-c.videoStartedAt)/1000;
  const pause=ms=>p.waitForTimeout(ms);
  try {
    await pause(1900);
    await p.locator('#planner-days > button[data-day="1"]').click();await pause(1800);
    await p.locator('#planner-days > button[data-day="3"]').click();await pause(2500);
    await p.locator('#planner-next').click();await pause(2000);
    await p.locator('#wall-enter').click();await pause(2800);
    await p.locator('#wall-exit').click();await pause(1000);
    const duration=(Date.now()-c.videoStartedAt)/1000-start;
    const video=p.video(),filename=await video.path();await c.close();
    fs.writeFileSync(path.join(out,'recording.json'),JSON.stringify({filename,start,duration,errors:c.errors},null,2));
    const destination=path.join(ROOT,'docs',STEM+'-hero.gif');
    const filter='fps=6,scale=960:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle';
    const proc=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss',String(start),'-i',filename,'-t',String(Math.min(duration,15)),'-vf',filter,'-loop','0',destination],{encoding:'utf8'});
    if(proc.status!==0)throw new Error(proc.stderr);
    fs.copyFileSync(destination,path.join(ROOT,'marketing/images',STEM+'-hero.gif'));
    console.log(JSON.stringify({destination,start,duration,bytes:fs.statSync(destination).size,errors:c.errors}));
  } catch(e){await c.close().catch(()=>{});throw e;}
})().catch(e=>{console.error(e);process.exit(1);});
