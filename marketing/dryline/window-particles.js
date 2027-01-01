// Render the air behind the glass and a second, slower layer of beads on it.
// Width and height refer to the native window area above the desk.
const wrap=(x,n)=>(x%n+n)%n;
function bead() {
  const c=document.createElement('canvas');
  c.width=40;c.height=49;
  const ctx=c.getContext('2d');
  ctx.translate(20,25);
  const g=ctx.createRadialGradient(-2,-4,1,0,0,18);
  g.addColorStop(0,'#9cc9eb08');g.addColorStop(.65,'#93bee42a');
  g.addColorStop(.85,'#182e4580');g.addColorStop(1,'#05172a88');
  ctx.beginPath();ctx.ellipse(0,0,16,20,0,0,Math.PI*2);
  ctx.fillStyle=g;ctx.fill();
  ctx.strokeStyle='#ccedffbb';ctx.lineWidth=3;
  ctx.beginPath();ctx.ellipse(0,0,14,18,0,.48,2.4);ctx.stroke();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(-6,-11,4,2,-.7,0,Math.PI*2);ctx.fill();
  return c;
}
function fork(path,x,y,toX,toY,power) {
  path.moveTo(x,y);
  const steps=22+Math.floor(Math.random()*16);
  for(let j=1;j<=steps;j++){
    const f=j/steps, base=x+(toX-x)*f+Math.sin(f*10)*power*3;
    const px=base+(Math.random()-.5)*power*7,py=y+(toY-y)*f;
    path.lineTo(px,py);
    if(power>1.8 && Math.random()<.11) fork(path,px,py,px+(Math.random()-.5)*120,py+35+50*Math.random(),1);
  }
}
export function precipitation(canvas) {
  const W=canvas.width;
  let H=canvas.height;
  const ctx=canvas.getContext('2d'),droplet=bead();
  const particles=Array.from({length:1250},()=>({
    x:Math.random()*W,y:Math.random()*H,z:Math.random(),seed:Math.random()*12
  }));
  let tick=0,previous=0,raf=0,wx,surface,still;
  let strike=null, next=4+5*Math.random();

  function storm() {
    if (still) return;
    if(tick>=next){
      const x=W*(.29+.4*Math.random()),y=surface.spec.h*2.88;
      const path=new Path2D();
      fork(path,x,0,x-80+160*Math.random(),y,3.6);
      strike={x,y,path,start:tick};next=tick+9+Math.random()*19;
    }
    if(!strike)return;
    const {x,y,path,start}=strike;
    const age=tick-start;
    if(age>.8){strike=null;return;}
    ctx.save();
    ctx.globalAlpha=Math.sin(Math.PI*Math.pow(age/.8,.45))*.68;
    const g=ctx.createRadialGradient(x,y*.5,0,x,y*.5,420);
    g.addColorStop(0,'#ded7ffcb');g.addColorStop(1,'#9b9aff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    ctx.shadowColor='#ccc0ff';ctx.shadowBlur=14;
    ctx.strokeStyle='#fbfaff';ctx.lineWidth=1.9;ctx.stroke(path);
    ctx.restore();
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    if(!surface || !wx?.strength)return;
    const {kind,strength,wind,direction}=wx;
    const snow=kind==='snow', mix=kind==='sleet';
    const drift=-Math.sin(direction*Math.PI/180)*wind;
    const slant=Math.max(-.77,Math.min(.77,drift*.052)) + .018*Math.sin(tick*.75);
    const total=Math.round((snow?295:120)+strength*(snow?625:1110));
    if(kind==='thunder')storm();
    if(!snow){
      // Variable shutter length and speed across three depths.
      for(let layer=0;layer<3;layer++){
        const path=new Path2D(),faint=new Path2D();
        for(let j=layer;j<total;j+=3){
          const p=particles[j], depth=.53+.31*layer+p.z*.28;
          const v=(mix?700:895)*depth, length=(mix?5:13+strength*16)*depth;
          const y=wrap(p.y+tick*v,H+70)-35;
          const x=wrap(p.x+tick*v*slant+Math.sin(tick+p.seed)*4,W+100)-50;
          const dx=(slant+.013*Math.cos(p.seed))*length;
          faint.moveTo(x,y);faint.lineTo(x+dx,y+length);
          path.moveTo(x+dx*.38,y+length*.38);path.lineTo(x+dx*.88,y+length*.88);
        }
        ctx.lineWidth=1.1+layer*.56;
        ctx.strokeStyle='rgba(195,222,245,'+(.045+.026*layer)+')';
        ctx.stroke(faint);
        ctx.lineWidth=.54+layer*.4;
        ctx.strokeStyle='rgba(220,241,255,'+(.105+.05*layer+strength*.04)+')';
        ctx.stroke(path);
      }
      // Drops pause on the glass, then accelerate and leave a translucent trail.
      for(let j=0;j<130+strength*398;j++) {
        const p=particles[j], size=1.7+9.7*p.z**3;
        const moving=p.z>.72;
        const age=wrap(tick*(.08+p.z*.07)+p.seed,1);
        const slide=moving?Math.max(0,age-.51)**2*610:0;
        const x=p.x+Math.sin(p.seed+slide*.055)*1.7+slide*slant*.043;
        const y=wrap(p.y+slide,H);
        ctx.globalAlpha=Math.min(1,age*8,(1-age)*9)*.93;
        if(slide>4){
          ctx.fillStyle='rgba(177,211,248,.09)';
          ctx.fillRect(x-1,y-Math.min(47,slide),2,Math.min(47,slide));
        }
        ctx.drawImage(droplet,x-size/2,y-size*.6,size,size*(1.12+slide*.003));
      }
      ctx.globalAlpha=1;
    }
    if(snow||mix) {
      for(let j=0;j<total*(mix ? .45:1);j++){
        const p=particles[j], speed=(mix?155:28)+p.z**2*92;
        const x=wrap(p.x+tick*drift*(1+p.z)*4+Math.sin(tick*1.3+p.seed)*17,W);
        const y=wrap(p.y+tick*speed+Math.sin(1.1*tick+p.seed)*5,H);
        const r=.62+p.z**3*3.15;
        ctx.fillStyle='rgba(240,248,255,'+(.38+p.z*.54)+')';
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(surface.pane,0,0);
    ctx.globalCompositeOperation='source-over';
  }
  function run(now){
    if(now-previous>=32){
      tick+=Math.min(.08,(now-previous)/1000);
      previous=now;draw();
    }
    raf=requestAnimationFrame(run);
  }
  return function update(scene,reading,freeze=false){
    cancelAnimationFrame(raf);
    if(wx?.kind!==reading?.kind){strike=null;next=tick+4+Math.random()*6;}
    if(scene && scene.pane.height!==H) H=canvas.height=scene.pane.height;
    wx=reading;surface=scene;still=freeze;
    draw();
    if(!freeze&&scene&&wx.strength){previous=performance.now();raf=requestAnimationFrame(run);}
  };
}
