// Only the observations used by the optional hourly panel leave the dashboard document.
export function monitorHours(fc,units,now=Date.now()/1000) {
  const available=new Map()
  for(const h of fc.forecast?.hourly||[]){
    if(Number.isFinite(h.time)&&h.time>now-3600 && h.time<=now+24*3600)available.set(h.time,h)
  }
  const start=Math.min(...available.keys())
  const last=Math.max(...available.keys())
  const hours=[]
  for(let time=start;time<=last&&hours.length<24;time+=3600){
    const h=available.get(time)
    const number=k=>Number.isFinite(h?.[k])?h[k]:null
    hours.push({time,temp:number('air_temperature'),wind:number('wind_avg'),
      rain:number('precip_probability'),humidity:number('relative_humidity'),
      condition:String(h?.conditions||'').slice(0,45),icon:String(h?.icon||'').slice(0,32)})
  }
  return {hours,units,zone:fc.timezone,offset:fc.utc_offset_seconds,cached:!!fc._cached}
}

export function hourClock(data){
  let formatter
  if(data.zone){
    try {formatter=new Intl.DateTimeFormat('en-US',{hour:'numeric',hour12:true,timeZone:data.zone})}catch{}
  }
  if(formatter)return time=>formatter.format(time*1000).replace(/\s/g,'')
  const offset=Number.isFinite(data.offset)?data.offset:0
  return time=>{
    const h=new Date((time+offset)*1000).getUTCHours()
    return (h%12||12)+(h<12?'AM':'PM')+(Number.isFinite(data.offset)?'':' UTC')
  }
}

// Build one continuous trace per run of valid readings. Keep missing hours
// visible as gaps rather than treating them as zero.
export function trace(hourly,metric){
 const values=hourly.map(h=>h[metric]).filter(Number.isFinite)
 const lo=metric==='temp'?Math.min(...values)-1:0
 const hi=metric==='rain'?100:Math.max(lo+2,Math.max(...values)+1)
 const x=i=>50+900*i/Math.max(1,hourly.length-1)
 const points=hourly.map((h,i)=>({x:x(i),y:Number.isFinite(h[metric])?
   141-102*(h[metric]-lo)/(hi-lo):null}))
 let line='',fill='',run='',start=0,last
 for(const p of [...points,{y:null}]){
  if(p.y===null){
   if(run){line+=run;fill+=run+'L'+last.x+' 165H'+start+'Z';run=''}
   continue
  }
  if(!run){start=p.x;run='M'+p.x+' '+p.y}
  else{
   const mid=(last.x+p.x)/2
   run+='C'+mid+' '+last.y+' '+mid+' '+p.y+' '+p.x+' '+p.y
  }
  last=p
 }
 return {line,fill,points}
}
