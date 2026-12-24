const SKIES={
 dusk:[[[0,'#0C1838'],[.34,'#19346F'],[.62,'#4069AA'],[.82,'#94ACC7'],[.94,'#E4C1A2'],[1,'#F2CA9D']],[[0,'#565F7E'],[.14,'#26345C'],[.6,'#101A3A'],[1,'#0B142E']],'#FFCF9A'],
 night:[[[0,'#070C1D'],[.4,'#0F1C42'],[.75,'#223C76'],[1,'#4A659C']],[[0,'#2A3C6A'],[.2,'#152448'],[1,'#080E22']],'#8FB0F0'],
 dawn:[[[0,'#2F5688'],[.35,'#6C98C2'],[.66,'#B9CBD6'],[.86,'#F1D8BC'],[1,'#FBE2C2']],[[0,'#A39A98'],[.16,'#5B6C8A'],[.6,'#2F486F'],[1,'#22395E']],'#FFDDB0'],
 teal:[[[0,'#07212B'],[.36,'#0E454F'],[.64,'#3B8286'],[.84,'#9DBFAE'],[1,'#EFD7A6']],[[0,'#4E6B6A'],[.16,'#1B4249'],[.6,'#0A2A32'],[1,'#071F27']],'#FFDFA0'],
 plum:[[[0,'#17132F'],[.36,'#352B5E'],[.64,'#7C6594'],[.84,'#D0A09A'],[1,'#F6C79C']],[[0,'#6D5C72'],[.16,'#352E55'],[.6,'#1A1636'],[1,'#120F29']],'#FFC79A'],
 ember:[[[0,'#130D1D'],[.40,'#371A31'],[.70,'#843837'],[.88,'#D67649'],[1,'#F4AE70']],[[0,'#7A4038'],[.14,'#3B1D2C'],[.6,'#1C0F20'],[1,'#130A18']],'#FFB070'],
 morning:[[[0,'#8DBFF1'],[.40,'#C2DDF5'],[.75,'#F1EDE2'],[1,'#FFF1D8']],[[0,'#B9C3CC'],[.12,'#5B7BA2'],[.5,'#3F608E'],[1,'#2C4A76']],'#FFF6E4'],
 soft:[[[0,'#A9CBF0'],[.36,'#CFE1F3'],[.70,'#F3E6D6'],[.9,'#FFD5A5'],[1,'#FFC288']],[[0,'#5C6480'],[.10,'#2C3A62'],[.45,'#121D40'],[1,'#0A122B']],'#FFB66E'],
 slate:[[[0,'#1B2B3F'],[.38,'#3C5A78'],[.68,'#86A2B5'],[.88,'#D3D2C6'],[1,'#EAD9BE']],[[0,'#7C8688'],[.16,'#3A5064'],[.6,'#1E3044'],[1,'#162536']],'#FFE3BB']}
function sheet(c,x,base,w,h){ // no records yet: one clear sheet of glass, no count
  const y=base-h,r=4,one=(k,a)=>{k.save();k.globalAlpha=a;rr(k,x,y,w,h,r);k.clip()
   let g=k.createLinearGradient(0,y,0,base);g.addColorStop(0,'rgba(214,230,255,.30)');g.addColorStop(.5,'rgba(214,230,255,.10)');g.addColorStop(1,'rgba(255,236,206,.34)');k.fillStyle=g;k.fillRect(x,y,w,h)
   g=k.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'rgba(255,255,255,.26)');g.addColorStop(.05,'rgba(255,255,255,0)');g.addColorStop(.93,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.18)');k.fillStyle=g;k.fillRect(x,y,w,h);k.restore()
   k.save();k.globalAlpha=a;k.lineWidth=1;k.strokeStyle='rgba(240,246,255,.75)';rr(k,x+.5,y+.5,w-1,h-1,r);k.stroke();k.restore()}
  one(c,1);const S=c.getTransform().a,o=new OffscreenCanvas((w+20)*S,h*.6*S),q=o.getContext('2d');q.scale(S,S);q.save();q.filter=`blur(${2*S}px)`;q.translate(10-x,base);q.scale(1,-1);one(q,.42);q.restore();q.globalCompositeOperation='destination-in';const f=q.createLinearGradient(0,0,0,h*.55);f.addColorStop(0,'#000');f.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=f;q.fillRect(0,0,w+20,h*.6);c.drawImage(o,x-10,base+1,w+20,h*.6)
}
// draws the picture of a PG into a canvas. o: ground, height of the lights, width used, left
function scene(el,id,skyName,o={}){
  const r=el.getBoundingClientRect(),S=devicePixelRatio;el.width=r.width*S;el.height=r.height*S;const c=el.getContext('2d');c.scale(S,S)
  const W=r.width,H=r.height,G=Math.round(H*(o.ground||.78)),[a,b,glow]=SKIES[skyName];sky(c,W,H,a,G,b,[[W*(o.gx||.5),G,W*.7,glow,.5]])
  const k=o.launch?[]:o.kinds||kinds(id),h=Math.round(H*(o.h||.52)),use=W*(o.use||.66)
  if(!k.length){const w=o.sw||Math.min(use*.62,h*1.25);sheet(c,o.x??(W-w)/2,G,w,h);return{G,h}}
  const u=Math.min(use/(k.length*1.26),o.max||W*.05),w=u,gap=u*.26,T=k.length*(w+gap)-gap,x=o.x??(W-T)/2
  facade(c,x,G,k,{w,h,gap,bloom:o.bloom??.9,floor:o.floor??.9});return{x,w,gap,G,h,T}
}
const I={plus:'<svg width=20 height=20 viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg>',find:'<svg width=18 height=18 viewBox="0 0 18 18" stroke-width=2><circle cx=8 cy=8 r=5.2 /><path d="M12 12l3.6 3.6"/></svg>',back:'<svg width=20 height=20 viewBox="0 0 20 20"><path d="M12.5 4.5L7 10l5.5 5.5"/></svg>',share:'<svg width=20 height=20 viewBox="0 0 20 20"><path d="M10 12.5V3.5M6.5 6.5L10 3l3.5 3.5M4 11v5h12v-5"/></svg>',ok:'<svg width=20 height=20 viewBox="0 0 20 20"><path d="M4.5 10.5l3.6 3.6 7.4-8"/></svg>',home:'<svg width=24 height=24 viewBox="0 0 24 24"><circle cx=11 cy=11 r=6.5 /><path d="M16 16l4 4"/></svg>',key:'<svg width=24 height=24 viewBox="0 0 24 24"><circle cx=8 cy=15.5 r=4 /><path d="M11 12.5L19.5 4M16 7.5l2.5 2.5"/></svg>',me:'<svg width=24 height=24 viewBox="0 0 24 24"><circle cx=12 cy=8.5 r=3.8 /><path d="M4.8 20c.8-3.8 3.6-5.8 7.2-5.8s6.4 2 7.2 5.8"/></svg>',chev:'<svg width=16 height=16 viewBox="0 0 16 16"><path d="M4 6l4 4 4-4"/></svg>'}
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=I[e.dataset.i]+(e.dataset.t||''))
