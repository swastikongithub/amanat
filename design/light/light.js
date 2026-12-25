// One pane is one student. It is filled with light as far as the deposit came back.
const WARM=['#FFF9EE','#FFE6BE','#FFC987'], COOL=['#EEF5FF','#BFD6FF','#8FB2F5']
function rr(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}
function pane(c,x,base,w,h,kind,dim=1){
  const y=base-h, r=Math.min(3,w*.12), fill=typeof kind==='number'?kind:{on:1,late:1,part:.42,none:0,empty:0}[kind], col=kind==='late'?COOL:WARM
  // dark glass
  let g=c.createLinearGradient(x,y,x+w,base)
  g.addColorStop(0,'rgba(150,185,240,.26)');g.addColorStop(.35,'rgba(24,44,96,.34)');g.addColorStop(1,'rgba(10,20,52,.55)')
  rr(c,x,y,w,h,r);c.fillStyle=g;c.globalAlpha=dim;c.fill()
  // a slanted reflection of the sky
  c.save();rr(c,x,y,w,h,r);c.clip()
  g=c.createLinearGradient(x,y,x+w*1.6,y+h*.5);g.addColorStop(0,'rgba(255,255,255,.20)');g.addColorStop(.5,'rgba(255,255,255,.03)');g.addColorStop(.51,'rgba(255,255,255,0)')
  c.fillStyle=g;c.fillRect(x,y,w,h)
  if(fill){
    const fy=base-h*fill
    g=c.createLinearGradient(0,fy,0,base);g.addColorStop(0,col[1]);g.addColorStop(.25,col[0]);g.addColorStop(.75,col[1]);g.addColorStop(1,col[2])
    c.fillStyle=g;c.fillRect(x,fy,w,h*fill)
    // light is stronger in the middle of the glass
    g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,kind==='late'?'rgba(70,110,200,.38)':'rgba(214,130,50,.34)');g.addColorStop(.28,'rgba(255,255,255,0)');g.addColorStop(.62,'rgba(255,255,255,.28)');g.addColorStop(1,kind==='late'?'rgba(70,110,200,.30)':'rgba(214,130,50,.26)')
    c.fillStyle=g;c.fillRect(x,fy,w,h*fill)
    if(fill<1){g=c.createLinearGradient(0,fy-h*.2,0,fy);g.addColorStop(0,'rgba(255,214,150,0)');g.addColorStop(1,'rgba(255,214,150,.42)');c.fillStyle=g;c.fillRect(x,fy-h*.2,w,h*.2);c.fillStyle='rgba(255,252,240,.95)';c.fillRect(x,fy,w,1.4)}
  }
  c.restore()
  // edges of the glass
  c.lineWidth=1;rr(c,x+.5,y+.5,w-1,h-1,r);c.strokeStyle=fill===1?'rgba(255,255,255,.55)':'rgba(205,222,255,.62)';c.stroke()
  c.globalAlpha=1
}
function facade(c,x,base,panes,{w,h,gap,dim=1,bloom=1,floor=1}){
  const W=panes.length*(w+gap)-gap, M=h*.7, S=c.getTransform().a
  const layer=()=>{const o=new OffscreenCanvas((W+2*M)*S,(h+2*M)*S),k=o.getContext('2d');k.scale(S,S);k.translate(M,M);return[o,k]}
  const [o,k]=layer(); panes.forEach((p,i)=>pane(k,i*(w+gap),h,w,h,p,dim))
  const [l,m]=layer(); panes.forEach((p,i)=>{const f=typeof p==='number'?p:{on:1,late:1,part:.42}[p]||0;if(!f)return;m.fillStyle=p==='late'?'#8DB2FF':'#FFC27A';m.fillRect(i*(w+gap),h-h*f,w,h*f)})
  const put=(img,flip)=>{c.save();if(flip){c.translate(0,2*base);c.scale(1,-1)}c.drawImage(img,x-M,base-h-M,W+2*M,h+2*M);c.restore()}
  // light in the air
  c.save();c.globalCompositeOperation='screen'
  c.filter=`blur(${h*.20*S}px)`;c.globalAlpha=.62*bloom*dim;put(l);c.filter=`blur(${h*.05*S}px)`;c.globalAlpha=.5*bloom*dim;put(l);c.restore()
  // the floor gives it back, softer and shorter
  if(floor){
    const r=new OffscreenCanvas((W+2*M)*S,h*S),q=r.getContext('2d');q.scale(S,S)
    q.filter=`blur(${2.2*S}px)`;q.translate(0,0);q.save();q.translate(M,h);q.scale(1,-1);q.drawImage(o,-M,-M,W+2*M,h+2*M);q.restore();q.filter='none'
    q.globalCompositeOperation='destination-in';const g=q.createLinearGradient(0,0,0,h*.62);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(0,0,W+2*M,h)
    c.globalAlpha=floor;c.drawImage(r,x-M,base+1.5,W+2*M,h);c.globalAlpha=1
  }
  put(o);return W
}
function sky(c,W,H,stops,horizon,floorStops,glow){
  let g=c.createLinearGradient(0,0,0,horizon);stops.forEach(([p,v])=>g.addColorStop(p,v));c.fillStyle=g;c.fillRect(0,0,W,horizon)
  g=c.createLinearGradient(0,horizon,0,H);floorStops.forEach(([p,v])=>g.addColorStop(p,v));c.fillStyle=g;c.fillRect(0,horizon,W,H-horizon)
  if(glow){c.save();c.globalCompositeOperation='screen';for(const [x,y,r,col,a] of glow){c.save();c.beginPath();c.rect(0,0,W,horizon);c.clip();c.translate(x,y);c.scale(1,.42);g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');c.globalAlpha=a;c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()}c.restore()}
  // fine grain, so that the gradient has no steps
  const n=new OffscreenCanvas(256,256),k=n.getContext('2d'),d=k.createImageData(256,256);let s=7;for(let i=0;i<d.data.length;i+=4){s=(s*16807)%2147483647;const v=s%255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=9}k.putImageData(d,0,0)
  c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='overlay';c.fillStyle=c.createPattern(n,'repeat');c.fillRect(0,0,c.canvas.width,c.canvas.height);c.restore()
}
const DUSK=[[0,'#0B1634'],[.30,'#17306A'],[.58,'#3C66A8'],[.80,'#8FA9C6'],[.93,'#E3BFA0'],[1,'#F2C99B']], DEEP=[[0,'#0B1634'],[.40,'#17306A'],[.72,'#315596'],[.88,'#8FA9C6'],[.96,'#E3BFA0'],[1,'#F2C99B']], DUSKF=[[0,'#5C6480'],[.10,'#2C3A62'],[.45,'#121D40'],[1,'#0A122B']]
const P={1:'on on on on on on on late late part none none',2:'on on on on late',3:'on on on none',6:'on on on on on on on on',7:'on on on late late part',8:'on on late late late late late part none none',11:'on on on on on on on on on on on on on on late late late late late part none',5:''}
const kinds=(id)=>P[id]?P[id].split(' '):[]
function canvas(id){const e=document.getElementById(id),r=e.getBoundingClientRect(),S=devicePixelRatio;e.width=r.width*S;e.height=r.height*S;const c=e.getContext('2d');c.scale(S,S);return[c,r.width,r.height]}

// A PG with no records: one clear sheet of glass, and no count
function slab(c,x,base,w,h,dim=1,floor=1){
  const y=base-h,r=4,one=(k,a)=>{k.save();k.globalAlpha=a*dim;rr(k,x,y,w,h,r);k.clip()
    let g=k.createLinearGradient(x,y,x+w*.6,base);g.addColorStop(0,'rgba(190,214,255,.34)');g.addColorStop(.45,'rgba(60,96,170,.20)');g.addColorStop(1,'rgba(255,214,170,.30)');k.fillStyle=g;k.fillRect(x,y,w,h)
    g=k.createLinearGradient(x,y,x+w,y+h*.55);g.addColorStop(.18,'rgba(255,255,255,0)');g.addColorStop(.19,'rgba(255,255,255,.16)');g.addColorStop(.40,'rgba(255,255,255,.05)');g.addColorStop(.41,'rgba(255,255,255,0)');g.addColorStop(.47,'rgba(255,255,255,0)');g.addColorStop(.475,'rgba(255,255,255,.10)');g.addColorStop(.53,'rgba(255,255,255,.03)');g.addColorStop(.535,'rgba(255,255,255,0)');k.fillStyle=g;k.fillRect(x,y,w,h)
    k.restore();k.save();k.globalAlpha=a*dim;k.strokeStyle='rgba(232,241,255,.8)';k.lineWidth=1;rr(k,x+.5,y+.5,w-1,h-1,r);k.stroke()
    k.strokeStyle='rgba(255,255,255,.28)';k.beginPath();k.moveTo(x+5.5,y+6);k.lineTo(x+5.5,base-6);k.stroke();k.restore()}
  one(c,1)
  if(floor){c.save();c.beginPath();c.rect(x-2,base+1,w+4,h*.42);c.clip();c.translate(0,2*base+1);c.scale(1,-1);c.filter='blur(3px)';one(c,.34*floor);c.restore()}
}
