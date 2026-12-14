// Minimap, full map and the current target.
import {REVEAL,SHRINE_COST,BENCH,KIDS} from './sim.js';
const $=id=>document.getElementById(id);
let pick=null;
export const clearPick=()=>pick=null;
export function targets(world,s,myId){
  const list=[{id:'lantern',x:0,z:0,label:'Lantern',col:'#ffb347'}];
  world.shrines.forEach((o,i)=>{if(s.shrines[i]<SHRINE_COST&&Math.hypot(o.x,o.z)<REVEAL[s.saved])list.push({id:'shrine'+i,x:o.x,z:o.z,label:'Shrine',col:'#6fe0ff'})});
  const next=s.kids.findIndex(k=>!k.home&&!k.by);
  if(next>=0&&next<=s.saved)list.push({id:'kid'+next,x:s.kids[next].x,z:s.kids[next].z,label:KIDS[next],col:'#ffe9a8'});
  return list;
}
// what to head for now: your own pick, else whatever matters most
export function current(world,s,me,myId){
  const list=targets(world,s,myId),find=p=>list.find(p);
  if(pick){const t=pick.id==='spot'?pick:find(t=>t.id===pick.id);if(t&&Math.hypot(t.x-me.x,t.z-me.z)>4)return t;pick=null}
  const p=s.players.find(p=>p.id===myId);
  if(s.kids.some(k=>k.by===myId))return{...list[0],label:'Take them to the lantern'};
  if(s.fire.fuel<30&&p?.wood>0)return{...list[0],label:'Feed the lantern'};
  const kid=find(t=>t.id.startsWith('kid'));if(kid)return{...kid,label:'Find '+kid.label};
  const shrine=list.filter(t=>t.id.startsWith('shrine')).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];
  if(shrine)return{...shrine,label:'Light the shrine'};
  return{...list[0],label:'Hold the lantern'};
}
function paint(cv,world,s,me,myId,big){
  const size=cv.clientWidth,dpr=Math.min(devicePixelRatio,2);if(!size)return;
  if(cv.width!==Math.round(size*dpr))cv.width=cv.height=Math.round(size*dpr);
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,size,size);
  const R=REVEAL[s.saved],scale=big?size/2/Math.min(96,R+8):size/2/32,c=size/2;
  g.save();g.beginPath();g.arc(c,c,c-1,0,7);g.clip();g.fillStyle='#02040799';g.fillRect(0,0,size,size);
  // the small map turns with you; the full map keeps north at the top
  g.translate(c,c);if(!big){g.rotate(me.yaw-Math.PI);g.scale(scale,scale);g.translate(-me.x,-me.z)}else g.scale(scale,scale);
  g.fillStyle='#1b2a26';g.beginPath();g.arc(0,0,R,0,7);g.fill();g.strokeStyle='#8796a855';g.lineWidth=2/scale;g.stroke();
  const dot=(o,col,r)=>{g.fillStyle=col;g.beginPath();g.arc(o.x,o.z,r/scale,0,7);g.fill()},inside=o=>Math.hypot(o.x,o.z)<R;
  if(!big){const gone=new Set(s.chopped);g.fillStyle='#35503f';world.trees.forEach((t,i)=>{if(!gone.has(i)&&Math.abs(t.x-me.x)<46&&Math.abs(t.z-me.z)<46&&inside(t)){g.beginPath();g.arc(t.x,t.z,.6*t.s,0,7);g.fill()}})}
  world.crates.forEach((o,i)=>{if(!s.opened.includes(i)&&inside(o))dot(o,'#a0763f',2.5)});world.hides.forEach(o=>inside(o)&&dot(o,'#6b7a52',2.5));
  dot(BENCH,'#c9c4b8',3);
  for(const t of targets(world,s,myId))dot(t,t.col,big?6:4.5);
  const now=current(world,s,me,myId);g.strokeStyle='#ff5a48';g.lineWidth=2/scale;g.beginPath();g.arc(now.x,now.z,(big?11:8)/scale,0,7);g.stroke();
  for(const o of s.players)if(o.id!==myId&&!o.dead)dot(o,o.down?'#ff5a48':'#7fd6ff',4);
  g.translate(me.x,me.z);g.rotate(-me.yaw);g.scale(1/scale,1/scale);g.fillStyle='#fff';g.beginPath();g.moveTo(0,8);g.lineTo(5,-5);g.lineTo(0,-2);g.lineTo(-5,-5);g.fill();
  g.restore();g.strokeStyle='#ffffff33';g.beginPath();g.arc(c,c,c-1,0,7);g.stroke();
  if(!big){const d=Math.hypot(now.x-me.x,now.z-me.z)*scale;if(d>c-6){const a=Math.atan2(now.z-me.z,now.x-me.x)+me.yaw-Math.PI;g.fillStyle='#ff5a48';g.beginPath();g.arc(c+Math.cos(a)*(c-5),c+Math.sin(a)*(c-5),3.5,0,7);g.fill()}}
}
let drawn=0;
export function drawMaps(world,s,me,myId){
  const now=performance.now();if(now-drawn<100)return;drawn=now;
  paint($('mini'),world,s,me,myId,false);
  if(!$('bigmap').hidden){paint($('bigcv'),world,s,me,myId,true);$('mapGoal').textContent='Target: '+current(world,s,me,myId).label}
}
// tapping the full map sets your own target
export function setupMap(get,toggle){
  $('mini').onclick=$('mapBtn').onclick=()=>toggle();$('mapClose').onclick=()=>toggle(false);
  $('bigcv').addEventListener('pointerdown',e=>{const{world,s,myId}=get();if(!s)return;const b=e.currentTarget.getBoundingClientRect(),R=REVEAL[s.saved],scale=b.width/2/Math.min(96,R+8),x=(e.clientX-b.left-b.width/2)/scale,z=(e.clientY-b.top-b.height/2)/scale;
    const hit=targets(world,s,myId).find(t=>Math.hypot(t.x-x,t.z-z)*scale<18);
    pick=hit?{...hit}:Math.hypot(x,z)<R?{id:'spot',x,z,label:'Your marker',col:'#ff5a48'}:null;drawn=0});
}
