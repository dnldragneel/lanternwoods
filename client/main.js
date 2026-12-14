import {Sim,makeWorld,collide,lightRadius,DAY,NIGHT,SHRINE_COST,RECIPES,BENCH,canCraft,NOTES,KIDS,REVEAL} from './sim.js';
import {loadAssets} from './assets.js';
import {createScene} from './scene.js';
import {setupIntro} from './intro.js';
import {initAudio,sfx,ambience,toggleMute,say} from './audio.js';

const $=id=>document.getElementById(id);
const test=window.LW_TEST||{};
const desktop=matchMedia('(hover:hover) and (pointer:fine)').matches;document.body.classList.toggle('pc',desktop);
let ws,sim,view,world,snap,myId,running=false,started=false,netT=0,last=0;
const me={x:3,z:3,yaw:0},input={x:0,z:0,act:false},keys={};
const chopped=new Set();

const status=t=>$('status').textContent=t;
const name=()=>{const n=$('name').value.trim()||'Camper';try{localStorage.setItem('lw-name',n)}catch{}return n};
try{$('name').value=localStorage.getItem('lw-name')||''}catch{}
const busy=b=>['solo','host','join'].forEach(i=>$(i).disabled=b);

async function begin(seed){
  await loadAssets();if(running)return;
  world=makeWorld(seed);view=createScene($('c'),world,$('quality').checked);
  $('menu').hidden=true;$('lobby').hidden=true;$('hud').hidden=false;running=true;last=performance.now();
  requestAnimationFrame(frame);
}
function solo(){initAudio();myId='host';sim=new Sim(Math.random()*1e9|0);sim.add('host',name());const p=sim.players.host;me.x=p.x;me.z=p.z;snap=sim.snapshot();started=true;begin(sim.world.seed)}
// ---- online rooms ----
const serverURL=()=>window.LW_SERVER||((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
const net=m=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))};
function connect(hello){
  initAudio();busy(true);status('Connecting…');
  let seed,joined=false,dead=false;
  const fail=t=>{if(dead)return;dead=true;clearTimeout(slow);clearTimeout(limit);status(t);busy(false);ws.close()};
  try{ws=new WebSocket(serverURL())}catch{status('The server address is not valid.');busy(false);return}
  // free hosting plans sleep when idle, so the first visit can take a while
  const slow=setTimeout(()=>status('Waking the server… this can take about a minute.'),4000);
  const limit=setTimeout(()=>fail('The server did not answer. Try again in a moment.'),90000);
  ws.onopen=()=>ws.send(JSON.stringify(hello));
  ws.onmessage=e=>{const d=JSON.parse(e.data);
    if(d.t==='welcome'){joined=true;clearTimeout(slow);clearTimeout(limit);status('');myId=d.id;seed=d.seed;me.x=d.x;me.z=d.z;$('code').textContent=d.room;
      if(d.started)begin(seed);else{$('menu').hidden=true;$('lobby').hidden=false}}
    else if(d.t==='error')fail(d.msg);
    else if(d.t==='roster'){$('roster').textContent=d.list.join(' · ');$('start').hidden=d.host!==myId;$('wait').hidden=d.host===myId}
    else if(d.t==='start'){if(!running)begin(seed)}
    else if(d.t==='s'){snap=d;events(d.events);if(d.over)joined=false}
  };
  ws.onclose=()=>{if(!joined){fail('Could not reach the server.');return}if(dead)return;
    if(!snap?.over)endScreen('Connection lost','You were disconnected. Rejoin with the same room code if the others are still playing: '+$('code').textContent)};
}
const host=()=>connect({t:'create',name:name()});
function join(){const room=$('room').value.trim().toUpperCase();if(room.length!==5){status('Enter the 5 character room code.');return}connect({t:'join',room,name:name()})}
const startRoom=()=>net({t:'start'});

let toastT;
function toast(t){const el=$('toast');el.textContent=t;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),3200)}
function events(list){
  if(!view)return;
  for(const e of list){
    const vol=Math.max(0,1-Math.hypot(e.x-me.x,e.z-me.z)/45),pan=(e.x-me.x)/14;
    if(e.type==='note'){if(e.msg.id===myId){sfx('note');$('noteText').textContent=NOTES[e.msg.i];$('note').hidden=false}continue}
    if(e.type==='headshot'){if(e.msg.id===myId){view.cutscene(e.x,e.z,e.msg.px,e.msg.pz);sfx('headshot');document.body.classList.add('cine');net({t:'pause',on:true})}else{view.burst(e.x,1.9,e.z,0xffc46b,40);sfx('die',vol,pan)}continue}
    if(e.type==='scare'){if(e.msg===myId){sfx('scare');scare();view.shake(1.4);navigator.vibrate?.([120,40,200])}continue}
    if(e.type==='msg'){toast(e.msg);if(e.msg.includes('is down'))say('down')}
    else if(e.type==='tp'){if(e.msg===myId){me.x=e.x;me.z=e.z;tpHold=.35}}
    else if(e.type==='hurt'){sfx('hurt',vol,pan);view.burst(e.x,1.2,e.z,0xd0303a);if(e.msg===myId){view.shake(.7);$('flash').classList.add('on');setTimeout(()=>$('flash').classList.remove('on'),150);navigator.vibrate?.(80)}}
    else{
      say(e.type==='wail'?'tall':e.type);
      sfx(e.type,['wail','night','dawn','shrine','found','rescue'].includes(e.type)?1:vol,pan);if(e.msg&&e.type!=='die')toast(e.msg);
      const col={chop:0xc89a5a,fall:0x3f7a48,hit:0xffd27a,die:0x9a7bd0,feed:0xffa03c,pick:0xff5a7a,build:0xc7b08a,found:0xffe0a0,rescue:0xffe0a0,crate:0xffd27a,ambush:0x6a4a2e,hide:0x4a5a40,mine:0xaab4c2,shot:0xb6ff5a,shrine:0x7de8ff}[e.type];
      if(col)view.burst(e.x,e.type==='feed'?2:1.2,e.z,col,e.type==='fall'||e.type==='die'?40:14);
    }
  }
}

// ---- fear ----
let lightOn=false,tpHold=0,prevX=0,prevZ=0,moving=false,fast=false,scareT;
function toggleLight(){const p=snap?.players.find(p=>p.id===myId);if(!p||p.hidden)return;lightOn=!lightOn&&p.batt>0;sfx('click')}
function scare(){if(!$('jumps').checked)return;const c=$('scare'),g=c.getContext('2d');c.width=c.height=600;
  g.fillStyle='#000';g.fillRect(0,0,600,600);const gr=g.createRadialGradient(300,300,5,300,300,230);gr.addColorStop(0,'#eafff6');gr.addColorStop(.18,'#83f5d8');gr.addColorStop(1,'#83f5d800');g.fillStyle=gr;g.fillRect(0,0,600,600);
  g.fillStyle='#000';for(const x of[232,368]){g.beginPath();g.ellipse(x,265,34,52,x<300?-.35:.35,0,7);g.fill()}
  g.beginPath();g.moveTo(200,385);for(let i=0;i<=10;i++)g.lineTo(200+i*20,385+(i%2?55:0)+Math.random()*12);g.lineTo(400,385);for(let i=10;i>=0;i--)g.lineTo(200+i*20,470+(i%2?-30:8));g.fill();
  g.strokeStyle='#d8c9a4';g.lineWidth=16;for(let x=80;x<600;x+=110){g.beginPath();g.moveTo(x,0);g.lineTo(x+(x-300)*.08,600);g.stroke()}
  c.classList.add('on');clearTimeout(scareT);scareT=setTimeout(()=>c.classList.remove('on'),650)}
// film grain
{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=Math.random()*255;d.data[i+3]=38}g.putImageData(d,0,0);$('grain').style.backgroundImage=`url(${c.toDataURL()})`}

// ---- thick fog that closes in around you ----
const fogC=$('fog'),fg=fogC.getContext('2d');let fogT=0,sight=1;
const puffs=Array.from({length:26},()=>({x:Math.random(),y:Math.random(),r:.14+Math.random()*.22,v:(Math.random()-.5)*.02,a:.1+Math.random()*.16}));
const puff=document.createElement('canvas');puff.width=puff.height=128;{const g=puff.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(150,166,180,1)');gr.addColorStop(1,'rgba(150,166,180,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}
function hole(x,y,r,squash=.78){fg.save();fg.translate(x,y);fg.scale(1,squash);const g=fg.createRadialGradient(0,0,r*.35,0,0,r);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');fg.fillStyle=g;fg.beginPath();fg.arc(0,0,r,0,7);fg.fill();fg.restore()}
function drawFog(dt){
  const w=Math.ceil(innerWidth/4),h=Math.ceil(innerHeight/4);if(fogC.width!==w||fogC.height!==h){fogC.width=w;fogC.height=h}
  const p=snap.players.find(p=>p.id===myId);if(!p)return;fogT+=dt;sight+=((snap.night?.82:1.12)-sight)*Math.min(1,dt*.6);
  const big=Math.max(w,h),base=snap.night?'6,9,15':'70,84,86';fg.globalCompositeOperation='source-over';fg.clearRect(0,0,w,h);fg.fillStyle=`rgba(${base},.93)`;fg.fillRect(0,0,w,h);
  for(const q of puffs){q.x=(q.x+q.v*dt+1)%1;const r=q.r*big;fg.globalAlpha=q.a*(snap.night?.45:1);fg.drawImage(puff,q.x*(w+r*2)-r*1.5,(q.y+Math.sin(fogT*.15+q.x*9)*.03)*h-r*.6,r*2,r*1.2)}
  fg.globalAlpha=1;fg.globalCompositeOperation='destination-out';
  const at=(x,y,z)=>{const s=view.project(x,y,z);return{x:s.x/4,y:s.y/4,v:s.v}},c=at(me.x,1,me.z),edge=at(me.x+7.5*sight,1,me.z),R=Math.max(20,Math.abs(edge.x-c.x));
  hole(c.x,c.y,R*(1+Math.sin(fogT*.8)*.025));
  const fire=at(0,1,0),r0=Math.abs(at(lightRadius(snap.fire)*.8,1,0).x-fire.x);if(fire.v&&r0>2)hole(fire.x,fire.y,r0);
  for(const b of snap.builds)if(b.k==='post'){const q=at(b.x,1,b.z);if(q.v)hole(q.x,q.y,R*.6)}
  for(const o of snap.players)if(o.light&&!o.dead){const x=o.id===myId?me.x:o.x,z=o.id===myId?me.z:o.z,yaw=o.id===myId?me.yaw:o.yaw;
    for(const[d,k]of[[4,.4],[7,.55],[10,.65]]){const q=at(x+Math.sin(yaw)*d,.6,z+Math.cos(yaw)*d);if(q.v)hole(q.x,q.y,R*k)}}
}

// ---- controls ----
let eatQ=false;
addEventListener('keydown',e=>{if(!running)return;keys[e.code]=true;if(e.code==='KeyQ')eatQ=true;if(e.code==='KeyF')craft('trap');if(e.code==='KeyC')toggleCraft();if(e.code==='KeyR'&&!e.repeat)toggleLight();if(e.code==='Escape'){if(!$('help').hidden)showHelp(false);else if(!$('note').hidden)$('note').hidden=true;else if(!$('craft').hidden)$('craft').hidden=true;else showHelp(true)}
  if(e.code==='KeyH'&&!e.repeat)showHelp($('help').hidden);if(e.code==='KeyM'&&!e.repeat)$('mute').click();if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;input.act=false;input.x=input.z=0});
const pad=$('stick'),knob=$('knob');let pid=null,ox=0,oy=0;
$('touch').addEventListener('pointerdown',e=>{
  if(desktop&&e.pointerType==='mouse'){if(e.button===0){input.act=true;$('touch').setPointerCapture(e.pointerId)}else if(e.button===2)toggleLight();return}
  if(pid!==null)return;pid=e.pointerId;ox=e.clientX;oy=e.clientY;pad.style.cssText=`left:${ox}px;top:${oy}px;display:block`;$('touch').setPointerCapture(pid)});
$('touch').addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;let dx=e.clientX-ox,dy=e.clientY-oy;const d=Math.hypot(dx,dy),m=55;if(d>m){dx*=m/d;dy*=m/d}knob.style.transform=`translate(${dx}px,${dy}px)`;input.x=dx/m;input.z=dy/m});
const lift=e=>{if(e.pointerType==='mouse'&&desktop)input.act=false;if(e.pointerId!==pid)return;pid=null;input.x=input.z=0;pad.style.display='none';knob.style.transform=''};
$('touch').addEventListener('pointerup',lift);$('touch').addEventListener('pointercancel',lift);
const hold=$('act');hold.addEventListener('pointerdown',e=>{e.preventDefault();input.act=true;hold.setPointerCapture(e.pointerId)});
['pointerup','pointercancel','lostpointercapture'].forEach(n=>hold.addEventListener(n,()=>input.act=false));
$('eat').addEventListener('pointerdown',e=>{e.preventDefault();eatQ=true});$('open').onclick=()=>toggleCraft();$('close').onclick=()=>$('craft').hidden=true;
function craft(id){if(sim){sim.craft(sim.players.host,id)}else net({t:'craft',id})}
let craftKey='';
function toggleCraft(){$('craft').hidden=!$('craft').hidden;craftKey=''}
$('list').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled)craft(b.dataset.id)});
function drawCraft(p){
  if($('craft').hidden)return;const me2={...p,x:me.x,z:me.z},icons={wood:'🪵',stone:'🪨',fang:'🦷',berry:'🫐'};
  const key=JSON.stringify([p.wood,p.stone,p.fang,p.berry,p.gear,snap.bench,p.bandage,p.stew,Math.hypot(me.x-BENCH.x,me.z-BENCH.z)<6]);
  if(key===craftKey)return;craftKey=key;$('level').textContent=snap.bench;
  let cat='',h='';for(const r of RECIPES){const[id,nm,ic,c,cost,,desc]=r;if(c!==cat){cat=c;h+=`<h3>${c}</h3>`}
    const why=canCraft(me2,id,snap.bench),m=id==='bench'?snap.bench:1,have=p[id]>0&&c==='Supplies'?` ×${p[id]}`:'';
    h+=`<button data-id="${id}" ${why?'disabled':''}><b>${ic} ${nm}${have}</b><small>${desc}</small><small>${Object.entries(cost).map(([k,v])=>icons[k]+v*m).join(' ')}${why?' · '+why:''}</small></button>`}
  $('list').innerHTML=h;
}
$('light').addEventListener('pointerdown',e=>{e.preventDefault();toggleLight()});$('skip').onclick=()=>view.skip();$('noteClose').onclick=()=>$('note').hidden=true;
$('mute').onclick=()=>$('mute').textContent=toggleMute()?'🔇':'🔊';

// ---- controls screen ----
function showHelp(on){net({t:'pause',on});$('help').hidden=!on;for(const k in keys)keys[k]=false;input.act=false}
$('helpMenu').onclick=$('helpHud').onclick=()=>showHelp(true);$('helpClose').onclick=()=>showHelp(false);
$('touch').addEventListener('contextmenu',e=>e.preventDefault());
// keycaps double as clickable buttons
const tap=(id,fn)=>$(id).addEventListener('click',e=>{fn();e.currentTarget.blur()});
tap('kLight',toggleLight);tap('kEat',()=>eatQ=true);tap('kTrap',()=>craft('trap'));tap('kCraft',toggleCraft);tap('kHelp',()=>showHelp(true));
function drawKeys(p){if(!desktop)return;
  $('kAct').classList.toggle('on',!!(input.act||keys.KeyE||keys.Space));$('kRun').classList.toggle('on',!!(keys.ShiftLeft||keys.ShiftRight));
  $('kLight').classList.toggle('on',p.light);$('kEat').classList.toggle('off',p.berry+p.bandage+p.stew<1);$('kTrap').classList.toggle('off',p.wood<6)}

// ---- loop ----
function step(dt){
  const self=snap.players.find(p=>p.id===myId);if(!self)return;
  let x=input.x+((keys.KeyD||keys.ArrowRight)?1:0)-((keys.KeyA||keys.ArrowLeft)?1:0),z=input.z+((keys.KeyS||keys.ArrowDown)?1:0)-((keys.KeyW||keys.ArrowUp)?1:0);
  const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}
  const running_=keys.ShiftLeft||keys.ShiftRight||Math.hypot(input.x,input.z)>.95;
  if(self.batt<=0)lightOn=false;if(self.hidden)lightOn=false;tpHold-=dt;if(tpHold>0){x=0;z=0}
  if(view.cine||!$('help').hidden){x=z=0;input.act=false;keys.KeyE=keys.Space=false}
  moving=!self.down&&!self.dead&&Math.hypot(x,z)>.12;fast=running_;
  // if the server disagrees about where we are by a long way, trust the server
  if(!sim&&tpHold<=0&&Math.hypot(self.x-me.x,self.z-me.z)>6){me.x=self.x;me.z=self.z}
  chopped.clear();for(const i of snap.chopped)chopped.add(i);
  if(!self.down&&!self.dead&&l>.12){const sp=(running_?7.2:5.2)*(self.food<=0?.6:1)*(self.gear.includes('boots')?1.2:1);[me.x,me.z]=collide(world,chopped,me.x+x*sp*dt,me.z+z*sp*dt,snap.builds,REVEAL[snap.saved]);me.yaw=Math.atan2(x,z)}
  const act=input.act||!!keys.KeyE||!!keys.Space;
  if(sim){const p=sim.players.host;if(!p.down&&!p.dead){p.x=me.x;p.z=me.z;p.yaw=me.yaw}p.act=act;p.light=lightOn&&p.batt>0&&!p.hidden;if(eatQ)p.eat=true;eatQ=false}
  else{netT+=dt;if(netT>.05||eatQ){netT=0;net({t:'in',x:me.x,z:me.z,yaw:me.yaw,act,light:lightOn,eat:eatQ});eatQ=false}}
}
// The host simulates on a timer so a briefly hidden tab does not freeze the room.
let simLast=performance.now(),sendT=0;
setInterval(()=>{
  const now=performance.now();let dt=Math.min(1,(now-simLast)/1000);simLast=now;
  if(!sim||!running||!started)return;
  if((view?.cine||!$('help').hidden)&&Object.keys(sim.players).length===1)return; // solo: the world holds still during a cutscene
  while(dt>0){const h=Math.min(.05,dt);sim.update(h);dt-=h}
  sendT+=33;if(sendT>=66){sendT=0;snap=sim.snapshot();events(snap.events)}
},33);

function hud(){
  const s=snap,p=s.players.find(p=>p.id===myId);if(!p)return;
  $('hp').style.width=p.hp+'%';$('food').style.width=p.food+'%';$('fuel').style.width=s.fire.fuel+'%';
  $('wood').textContent=p.wood;$('berry').textContent=p.berry;$('stone').textContent=p.stone;$('fang').textContent=p.fang;drawCraft(p);drawKeys(p);$('batt').style.width=p.batt+'%';$('light').classList.toggle('lit',p.light);$('hidden').hidden=!p.hidden;
  const lit=s.shrines.filter(v=>v>=SHRINE_COST).length;
  $('when').textContent=(s.night?'🌙 Night ':'☀️ Day ')+s.day+' · '+Math.ceil((s.night?NIGHT:DAY)-s.time)+'s';
  $('goal').textContent=lit===3&&s.saved===4?'Survive until dawn!':'Kids '+s.saved+'/4 · Shrines '+lit+'/3';
  $('eat').classList.toggle('off',p.berry+p.bandage+p.stew<1);
  // context hint
  const near=(o,d)=>Math.hypot(o.x-me.x,o.z-me.z)<d;let h='';
  const si=world.shrines.findIndex((o,i)=>s.shrines[i]<SHRINE_COST&&near(o,5));
  if(p.dead)h='You are lost. You return at dawn.';
  else if(p.down)h=p.rev>0?'Being revived… '+Math.round(p.rev*100)+'%':'You are down. '+Math.ceil(p.down)+'s';
  else if(s.players.some(o=>o.id!==myId&&o.down&&near(o,2.8)))h='Hold ACT to revive';
  else if(p.gear.includes('bow')&&s.monsters.some(m=>m.k==='hollow'&&near(m,13)))h=p.light?'Aim the beam at the mask, then ACT':'Turn your light on a Hollow for a headshot';
  else if(s.monsters.some(m=>m.k!=='stilt'&&near(m,p.gear.includes('bow')?11:3.2)))h='ACT: attack';
  else if(p.hidden)h='Hidden. Stay still. ACT or move to leave.';
  else if(s.kids.some(k=>!k.home&&!k.by&&near(k,2.4)))h='ACT: take their hand';
  else if(s.kids.some(k=>k.by===myId))h='Bring them back to the lantern';
  else if(Math.hypot(me.x,me.z)>REVEAL[s.saved]-2)h='The fog is too thick. Rescue a child to push it back.';
  else if(world.crates.some((o,i)=>!s.opened.includes(i)&&near(o,2.2)))h='ACT: open crate';
  else if(world.notes.some(o=>near(o,2.2)))h='ACT: read the note';
  else if(world.hides.some(o=>near(o,2.4)))h='ACT: hide in the tent';
  else if(s.monsters.some(m=>m.k==='stilt'&&near(m,13)))h='Shine your light on it, or hide';
  else if(near(BENCH,3))h='Workbench: tap CRAFT';
  else if(world.rocks.some((b,i)=>!s.mined.includes(i)&&near(b,2.3)))h='ACT: mine stone';
  else if(s.builds.some(b=>b.k==='farm'&&b.stock&&near(b,2.2)))h='ACT: harvest';
  else if(near({x:0,z:0},4.2))h=p.wood?'ACT: feed the Great Lantern':'Chop trees for wood, then feed the lantern';
  else if(si>=0)h='Shrine '+s.shrines[si]+'/'+SHRINE_COST+(p.wood?' · ACT to add wood':' · bring wood');
  else if(world.bushes.some((b,i)=>!s.picked.includes(i)&&near(b,2.4)))h='ACT: pick berries';
  else if(world.trees.some((t,i)=>!chopped.has(i)&&near(t,.45*t.s+1.7)))h='ACT: chop';
  if(desktop)h=h.replace('Hold ACT','Hold E').replace('ACT:','E ·').replace('then ACT','then press E').replace('ACT or move','E or move').replace('ACT to add','E to add').replace('tap CRAFT','press C');
  $('hint').textContent=h;
  // compass arrows and name tags
  const marks=[{x:0,z:0,t:'🏮'}];world.shrines.forEach((o,i)=>s.shrines[i]<SHRINE_COST&&Math.hypot(o.x,o.z)<REVEAL[s.saved]&&marks.push({...o,t:'⛩️'}));
  const next=s.kids.findIndex(k=>!k.home&&!k.by);if(next>=0&&next<=s.saved)marks.push({x:s.kids[next].x,z:s.kids[next].z,t:'🧒 '+KIDS[next]});
  for(const o of s.players)if(o.id!==myId&&!o.dead)marks.push({x:o.x,z:o.z,t:(o.down?'❗':'')+o.name,tag:true});
  const box=$('marks');while(box.children.length<marks.length)box.appendChild(document.createElement('span'));
  [...box.children].forEach((el,i)=>{const m=marks[i];if(!m){el.hidden=true;return}
    const q=view.project(m.x,2.8,m.z),on=q.v&&q.x>0&&q.x<innerWidth&&q.y>0&&q.y<innerHeight;
    let {x,y}=q;if(!on){const a=Math.atan2(m.z-me.z,m.x-me.x);x=innerWidth/2+Math.cos(a)*innerWidth*.42;y=innerHeight/2+Math.sin(a)*innerHeight*.34}
    el.hidden=on&&!m.tag;el.textContent=m.tag?m.t:m.t+' '+Math.round(Math.hypot(m.x-me.x,m.z-me.z))+'m';el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`});
}
function endScreen(title,text){running=false;$('hud').hidden=true;$('end').hidden=false;$('endTitle').textContent=title;$('endText').textContent=text}
function frame(now){
  if(!running)return;
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(snap){
    step(dt);view.update(dt,snap,me,myId);if(!test.noRender)view.render();hud();drawFog(dt);
    if(!view.cine&&document.body.classList.contains('cine')){document.body.classList.remove('cine');net({t:'pause',on:false})}
    const st=snap.monsters.find(m=>m.k==='stilt'),self=snap.players.find(p=>p.id===myId),dist=m=>Math.hypot(m.x-me.x,m.z-me.z);
    ambience(dt,{night:snap.night,danger:st?Math.max(0,1-dist(st)/32):0,fire:Math.hypot(me.x,me.z),moving,fast,hidden:self?.hidden,
      monsters:snap.monsters.map(m=>({k:m.k,id:m.id,vol:Math.max(0,1-dist(m)/22),pan:(m.x-me.x)/14}))});
    $('vignette').style.opacity=snap.night?1:.75;
    if(snap.over){say(snap.over==='win'?'escape':'lost');$('craft').hidden=true}
    if(snap.over)endScreen(snap.over==='win'?'You escaped Lanternwood':'The forest keeps you',snap.over==='win'?'All three shrines burned until dawn, on day '+snap.day+'.':'You lasted until '+(snap.night?'night ':'day ')+snap.day+'.');
  }
  requestAnimationFrame(frame);
}
setupIntro();$('solo').onclick=solo;$('host').onclick=host;$('join').onclick=join;$('start').onclick=startRoom;
$('again').onclick=()=>location.reload();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
window.__lw={get sim(){return sim},get snap(){return snap},me,view:()=>view};
