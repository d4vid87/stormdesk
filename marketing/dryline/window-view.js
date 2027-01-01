import {frames} from './window-frames.js';
import {smooth} from './live/js/window-weather.js';

const width=1672, height=941, sx=width/580, sy=height/326;
const textures={};
export function texture(name) {
  if (!textures[name]) {
    const img=new Image();
    img.src='rooms/'+name+'.webp';
    textures[name]=img;
  }
  return textures[name];
}
const layer=(glassH=638,w=width)=>{
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=glassH;
  return canvas.getContext('2d');
};
function path(ctx,d) {
  ctx.save();
  ctx.scale(sx,sy);
  ctx.fill(new Path2D(d));
  ctx.restore();
}
function mask(ctx,img) {
  ctx.globalCompositeOperation='destination-in';
  ctx.drawImage(img,0,0);
  ctx.globalCompositeOperation='source-over';
}

// Build a reusable matte at the photograph's native resolution. Only the
// silhouette details inside the specified small regions need a pixel read.
export function makeGlass(n,img,screens) {
  const spec=frames[n], create=()=>layer(spec.glassHeight);
  const pane=create(), sky=spec.skyWidth ? null:create();
  path(pane,spec.panes);
  pane.globalCompositeOperation='destination-out';
  if (spec.cut) path(pane,spec.cut);
  if (spec.hardware) pane.fill(new Path2D(spec.hardware));
  else {
    const [x,y]=screens[0], [rx,ry,rw]=screens.at(-1);
    pane.fillRect(x-6,Math.min(y,ry)-7,rx+rw-x+12,450);
  }
  if (spec.skyWidth) {
    const work=layer(Math.ceil(spec.h*sy)+12,spec.skyWidth);
    return {spec,pane:pane.canvas,work,outside:create()};
  }
  if (!spec.orbit) {
    sky.filter='blur('+(spec.soft || 1.55)+'px)';
    path(sky,spec.ridge+'V-2H0Z');
    sky.filter='none';
    sky.globalCompositeOperation='destination-out';
    if(spec.preserve) path(sky,spec.preserve);
    if(spec.detail) sky.fill(new Path2D(spec.detail));
    if(spec.keys || spec.launch) {
      const src=create();
      src.drawImage(img,0,0);
      for(const [a,b,c,d,low,high] of spec.keys||[[89,31,468,105,0,0]]){
        const x=Math.floor(a*sx), y=Math.floor(b*sy), w=Math.ceil((c-a)*sx), h=Math.ceil((d-b)*sy);
        const pixels=src.getImageData(x,y,w,h).data;
        const alpha=sky.getImageData(x,y,w,h);
        for(let i=0;i<pixels.length;i+=4) {
          const r=pixels[i],g=pixels[i+1],bl=pixels[i+2];
          const k=spec.launch?1-smooth(6,64,r-bl+Math.max(0,r-130)):
            smooth(low,high,n===41?bl:g*.65+r*.2+bl*.15);
          // Feather the sampled region to avoid a rectangular remnant of the old sky.
          const col=(i/4)%w, row=Math.floor(i/4/w);
          const feather=smooth(0,18,Math.min(col,w-col,row,h-row));
          alpha.data[i+3]*=1-feather*(1-k);
        }
        sky.putImageData(alpha,x,y);
      }
    }
  }
  return {spec,pane:pane.canvas,sky:sky.canvas,work:create(),outside:create()};
}

function glow(ctx,x,y,size,rgb,amount) {
  const g=ctx.createRadialGradient(x,y,0,x,y,size);
  for(const [pos,a] of [[0,1],[.18,.48],[.49,.17],[1,0]])g.addColorStop(pos,'rgba('+rgb+','+amount*a+')');
  ctx.fillStyle=g;
  ctx.fillRect(x-size,y-size,size*2,size*2);
}
function band(ctx,name,row,alpha,box) {
  const img=texture(name);
  if (alpha<=.001 || !img.naturalWidth) return;
  ctx.globalAlpha=alpha;
  const h=img.naturalHeight/4;
  ctx.drawImage(img,0,h*row+4,img.naturalWidth,h-8,...box);
  ctx.globalAlpha=1;
}
function clouds(ctx,type,amount,box) {
  // Keep small changes in cloud cover continuous around each transition.
  const mix=smooth(.09,.42,amount);
  if (mix<1)band(ctx,type,0,1,box);
  band(ctx,type,1,mix,box);
  band(ctx,type,2,smooth(.53,.87,amount),box);
}

function paintSky(surface,n,wx) {
  const {work:ctx,spec,sky}=surface, glassH=ctx.canvas.height, span=ctx.canvas.width;
  const {day,gold,rising,cloud,strength,kind,elevation}=wx;
  const storm=kind==='thunder', rain=kind==='rain'||kind==='sleet';
  const w=spec.skyWidth || width*(1+((n*3)%5)*.075), h=spec.h*sy+6;
  const depth=spec.skyWidth ? 328:w/4.85;
  const box=[-(w-span)*((n*7)%9)/9,h-depth,w,depth+3];
  ctx.clearRect(0,0,span,glassH);
  ctx.save();
  if(n%2===0){ctx.translate(width,0);ctx.scale(-1,1);}
  const gradient=ctx.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,'#0b2139'); gradient.addColorStop(1,'#46779a');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,span,h+12);
  if(day>.005){
    clouds(ctx,'day',cloud,box);
    if(storm||rain)band(ctx,'day',3,storm?1:.25+.6*strength,box);
  }
  if(day<.995){
    const night=surface.night||(surface.night=layer(glassH,span));
    night.clearRect(0,0,span,glassH);
    clouds(night,'night',cloud,box);
    ctx.globalAlpha=1-day;ctx.drawImage(night.canvas,0,0);ctx.globalAlpha=1;
  }
  band(ctx,'night',3,gold*(1-cloud*.92),box);
  ctx.restore();
  if(spec.nightSky && day<.95 && cloud<.68){
    ctx.globalAlpha=(1-smooth(-10,-4,elevation))*(1-smooth(.08,.68,cloud));
    ctx.drawImage(surface.photo,0,0);ctx.globalAlpha=1;
  }
  if (cloud<.75 && gold>0) {
    const x=width*(rising ? .32:.69)+(span-width)/2, y=h-elevation*9;
    ctx.save();
    ctx.globalCompositeOperation='screen';
    glow(ctx,x,y,410,'255,133,42',gold*(1-cloud));
    glow(ctx,x,y,81,'255,231,154',gold*(1-cloud));
    if(elevation>0 && cloud<.43) {
      ctx.fillStyle='rgba(255,250,205,'+gold+')';
      ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  if(sky){
    mask(ctx,sky);
    surface.outside.drawImage(ctx.canvas,0,0);
  }
}

function paintOrbit(surface,wx) {
  const ctx=surface.outside,earth=texture('orbit'),glassH=ctx.canvas.height;
  if(earth.naturalWidth)ctx.drawImage(earth,0,0,width,height);
  const {day,cloud,gold}=wx;
  ctx.save();
  ctx.beginPath();ctx.moveTo(0,217);ctx.quadraticCurveTo(width/2,21,width,217);
  ctx.lineTo(width,glassH);ctx.lineTo(0,glassH);ctx.closePath();ctx.clip();
  if(cloud>.13){
    ctx.globalCompositeOperation='screen';
    band(ctx,'day',cloud>.72?2:1,cloud*.68,[0,98,width,515]);
    ctx.globalCompositeOperation='source-over';
  }
  ctx.fillStyle='rgba(0,10,32,'+(.82*(1-day))+')';ctx.fillRect(0,0,width,glassH);
  ctx.restore();
  glow(ctx,855,107,280,'255,164,67',gold);
  glow(ctx,855,107,67,'255,255,228',gold);
}

// Only redraw the scenery when weather or light changes. Moving clouds reuse
// the same sky texture, without a canvas redraw or work in either monitor.
export function paintWindow(canvas,surface,n,photo,wx) {
  const ctx=canvas.getContext('2d'), out=surface.outside, spec=surface.spec, glassH=out.canvas.height;
  surface.photo=photo;
  const {cloud,day,gold,mist,kind,strength}=wx;
  const sun=day*(1-cloud), wet=strength>0;
  const originalDark=[30,33,34,40,42,43,44].includes(n);
  const exposure=originalDark ? .97+day*.17:.78+day*.23;
  if(spec.skyWidth)ctx.clearRect(0,0,width,height);
  ctx.save();
  ctx.filter='brightness('+exposure+') saturate('+(1-.15*cloud)+')';
  ctx.drawImage(photo,0,0,width,height);
  ctx.restore();
  if(spec.skyWidth){
    // Keep only the indoor parts of the plate here. Compositing the yard
    // twice would darken translucent twigs and give them a bright fringe.
    ctx.save();ctx.globalCompositeOperation='destination-out';
    ctx.drawImage(surface.pane,0,0);ctx.restore();
  }
  out.clearRect(0,0,width,glassH);
  if (spec.orbit) paintOrbit(surface,wx);
  else {
    const night=n===36 ? .61:spec.lights ? .95:originalDark ? .79:spec.skyWidth ? .42:.35;
    const daylight=(originalDark?1.5:spec.skyWidth?1.15:1.02)*(1-.22*cloud);
    out.save();
    out.filter='brightness('+(night*(1-day)+daylight*day)+') saturate('+
      (1-.49*(1-day)-.34*cloud-(n===43 ? .28:0))+')';
    out.drawImage(photo,0,0);
    if(n===43)out.drawImage(photo,885,318,51,43,950,318,75,43);
    out.restore();
    if(spec.skyWidth)out.globalCompositeOperation='source-atop';
    // A cold wash cools sunlit ground after dark. Warm practical lights in
    // night scenes and the speckled lights of cities are allowed to show.
    out.fillStyle='rgba(8,26,61,'+((1-day)*(spec.lights ? .09:.37))+')';
    out.fillRect(0,0,width,glassH);
    if(originalDark && day>0) {
      out.fillStyle='rgba(155,192,216,'+(.21*day)+')';
      out.fillRect(0,0,width,glassH);
    }
    if(n===31 && day<1) {
      // Retain the soft light from the cabin on the white outdoor sensor.
      out.save();
      out.clip(new Path2D(spec.detail));
      out.globalAlpha=.40*(1-day);
      out.drawImage(photo,0,0);
      out.restore();
    }
    paintSky(surface,n,wx);
    const haze=Math.min(.85,mist+(wet ? .075+.17*strength:.015)+(kind==='snow' ? .18:0));
    const veil=out.createLinearGradient(0,0,0,glassH);
    const k=day*day;
    const tone=[Math.round(38+k*158),Math.round(55+k*156),Math.round(78+k*145)];
    for(const [stop,a] of [[0,.54],[spec.h*sy/glassH,1],[1,.48]])veil.addColorStop(stop,'rgba('+tone+','+haze*a+')');
    out.fillStyle=veil;
    out.fillRect(0,0,width,glassH);
    if(gold>0)glow(out,(wx.rising ? .32:.69)*width,spec.h*sy,510,'255,164,76',gold*.27*(1-cloud));
    if(sun>.06)glow(out,wx.rising?270:1350,0,805,'255,249,205',sun*.16);
    if(spec.skyWidth){
      out.globalCompositeOperation='source-over';
      const sky=surface.work;
      sky.fillStyle='rgba('+tone+','+haze*.86+')';
      sky.fillRect(0,0,sky.canvas.width,sky.canvas.height);
    }
  }
  mask(out,surface.pane);
  ctx.drawImage(out.canvas,0,0);
  // Faint reflected daylight on the desk below the monitors.
  ctx.save();ctx.globalCompositeOperation='screen';
  ctx.translate(836,743);ctx.scale(1,.18);
  glow(ctx,0,0,800,'153,206,247',.088*day);
  glow(ctx,0,0,730,'255,154,61',gold*.14*(1-cloud));
  ctx.restore();
}
