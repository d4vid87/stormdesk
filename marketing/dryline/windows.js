import {conditionsAt} from './live/js/window-weather.js';
import {validPoint,savedPoint} from './live/js/radar-link.js';
import {texture, makeGlass, paintWindow} from './window-view.js';
import {precipitation} from './window-particles.js';

// Only transparent landscapes need a separate, moving sky behind the glass.
function movingSky(view,scene) {
  const sky=scene.work.canvas, clip=document.createElement('div');
  const strip=document.createElement('canvas'), edge=(sky.width-view.width)/2;
  const span=sky.width-edge, duration=780000;
  strip.width=view.width+span;
  strip.height=sky.height;
  const ctx=strip.getContext('2d');
  const blend=ctx.createLinearGradient(view.width,0,span,0);
  blend.addColorStop(0,'#0000');blend.addColorStop(1,'#000');
  clip.className='skyTrack';
  clip.setAttribute('aria-hidden','true');
  strip.style.width=100*strip.width/view.width+'%';
  clip.append(strip);
  view.before(clip);
  const drift=strip.animate?.([{transform:'translateX(0)'},{transform:'translateX(-'+100*span/strip.width+'%)'}],
    {duration,iterations:Infinity});
  drift?.pause();
  let reverse=false;
  return {
    paint(){
      // Feather the overlap once per weather change. The compositor can
      // scroll indefinitely in either direction without a visible reversal.
      ctx.clearRect(0,0,strip.width,strip.height);
      ctx.drawImage(sky,-edge,0);
      ctx.save();
      ctx.globalCompositeOperation='destination-out';
      ctx.fillStyle=blend;ctx.fillRect(view.width,0,edge,strip.height);
      ctx.globalCompositeOperation='destination-over';
      ctx.drawImage(sky,view.width,0);
      ctx.restore();
    },
    update(wx,paused){
      if(!drift)return;
      if(paused||!wx){drift.pause();return;}
      // Keep stars and the solar disc anchored, even in strong wind.
      if(wx.cloud<(wx.day<1 ? .42:.12)||wx.gold>0||wx.mist>.65){
        drift.pause();drift.currentTime=0;return;
      }
      if(wx.wind<.2){drift.pause();return;}
      const crosswind=Math.sin(wx.direction*Math.PI/180)*wx.wind;
      if(reverse!==(crosswind<0)){
        reverse=crosswind<0;
        drift.effect.updateTiming({direction:reverse?'reverse':'normal'});
        drift.currentTime=duration-drift.currentTime%duration;
      }
      drift.updatePlaybackRate(.42+.14*Math.min(20,Math.abs(crosswind)));
      drift.play();
    },
    destroy(){drift?.cancel();clip.remove();}
  };
}

export function mountWindows(box,frames) {
  const img=box.querySelector('img'), view=box.querySelector('.windowView');
  const effects=precipitation(box.querySelector('.windowAir'));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let point=savedPoint(), n, reading=null, scene=null, last='', focused=false, dead=false;
  let wx, cloudTrack, pending=false;
  const freeze=()=>document.hidden||focused||motion.matches;
  const resume=()=>{
    cloudTrack?.update(wx,freeze());
    effects(scene,wx,freeze());
  };

  function repaint(){
    pending=false;
    if(dead||!scene)return;
    const now=Date.now();
    wx=conditionsAt(point,reading,now);
    // Rebuild the scenery as light changes at sunrise and sunset. Skip
    // identical daylight, deep night and wind-only updates.
    const key=[n,wx.day,wx.gold,wx.rising,wx.phase,wx.kind,wx.cloud,wx.strength,
      wx.mist,point.lat,point.lon].join('/');
    if(last!==key){
      paintWindow(view,scene,n,img,wx);
      cloudTrack?.paint();
      last=key;
      box.classList.add('weatherReady');
      box.dataset.sky=wx.kind;
      box.dataset.phase=wx.phase;
      img.alt=img.dataset.room+' weather desk. '+wx.name+' · '+wx.phase.toLowerCase()+'.';
      box.dispatchEvent(new CustomEvent('skychange',{detail:wx}));
    }
    resume();
  }
  function queue(){
    if(pending||dead)return;
    pending=true;queueMicrotask(repaint);
  }
  function ready(){
    if(dead||!n||!img.complete||!img.naturalWidth||scene)return;
    scene=makeGlass(n,img,frames[n]);
    if(scene.spec.skyWidth)cloudTrack=movingSky(view,scene);
    queue();
  }
  function load(name){
    const tex=texture(name);
    if(!tex.complete)tex.addEventListener('load',()=>{last='';queue();},{once:true});
  }
  function visibility(){
    if(document.hidden) resume();
    else queue();
  }
  img.addEventListener('load',ready);
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',visibility);
  const timer=setInterval(()=>{if(!document.hidden)queue();},30000);
  load('night'); load('day');
  return {
    room(id) {
      if(n===id&&scene)return;
      cloudTrack?.destroy();cloudTrack=null;
      n=id;last='';scene=null;
      box.classList.remove('weatherReady');
      effects(null);
      ready();
    },
    point(p){
      if(!validPoint(p)||p.lat===point.lat&&p.lon===point.lon)return;
      point=p;reading=null;queue();
    },
    report(data){
      if(data.lat!==point.lat||data.lon!==point.lon||!Number.isFinite(data.at)||!data.weather)return;
      if(reading && data.at<reading.at)return;
      reading=data;queue();
    },
    focus(value){
      if(value===focused)return;
      focused=value;resume();
    },
    destroy(){
      dead=true;
      clearInterval(timer);effects(null);cloudTrack?.destroy();
      img.removeEventListener('load',ready);
      motion.removeEventListener('change',resume);
      document.removeEventListener('visibilitychange',visibility);
    }
  };
}
