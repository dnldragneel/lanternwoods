// Story intro: painted 2D scenes, captions and narration. Uses audio/intro.mp3 when present.
import {initAudio,toggleMute} from './audio.js';
const LINES=[
 ['Three nights ago, four children walked into Lanternwood. Not one of them came home.','kids'],
 ['The villagers stopped searching. Some say they stopped being villagers.','masks'],
 ['So it falls to you. Find Pip, Juno, Moss and Tamsin. Every child you bring back will push the fog a little further.','camp'],
 ['Keep the fire fed. Wake the three old shrines.','shrines'],
 ['And when the trees go quiet, do not let the Tall Quiet catch you alone.','tall'],
 ['Hold on until dawn.','dawn']];
// start time in seconds of each line in audio/intro.mp3
const CUES=[0,7.05,12.8,22.1,25.95,30.85];
const $=id=>document.getElementById(id);
let cv,g,raf=0,playing=false,audio=null,line=0,t0=0,began=0,cues=[],timer=0;

const rnd=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
function pine(x,y,h,col){g.fillStyle=col;g.beginPath();for(let i=0;i<4;i++){const top=y-h+i*h*.2,w=h*(.11+i*.055);g.moveTo(x,top);g.lineTo(x+w,top+h*.3);g.lineTo(x-w,top+h*.3)}g.fill();g.fillRect(x-h*.015,y-h*.15,h*.03,h*.15)}
function glow(x,y,r,col){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,col);q.addColorStop(1,'#0000');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}
function person(x,y,h,col){g.fillStyle=col;g.beginPath();g.arc(x,y-h*.82,h*.16,0,7);g.fill();g.beginPath();g.moveTo(x-h*.13,y-h*.66);g.lineTo(x+h*.13,y-h*.66);g.lineTo(x+h*.2,y-h*.22);g.lineTo(x-h*.2,y-h*.22);g.fill();g.fillRect(x-h*.11,y-h*.24,h*.07,h*.24);g.fillRect(x+h*.04,y-h*.24,h*.07,h*.24)}

function draw(now){
  raf=requestAnimationFrame(draw);
  const W=cv.width=cv.clientWidth,H=cv.height=cv.clientHeight,t=now/1000,scene=playing?LINES[line][1]:'camp',age=(now-t0)/1000,gy=H*.66,u=Math.min(W,H);
  const dawn=scene==='dawn'?Math.min(1,age/3):0;
  const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#04060d');sky.addColorStop(.62,dawn?`rgb(${20+200*dawn},${30+90*dawn},${52+20*dawn})`:'#152038');sky.addColorStop(1,'#05070c');g.fillStyle=sky;g.fillRect(0,0,W,H);
  if(dawn)glow(W/2,gy,u*.9*dawn,'#ffb45a88');else{glow(W*.78,H*.16,u*.22,'#9fb6ff30');g.fillStyle='#d8e0f4';g.beginPath();g.arc(W*.78,H*.16,u*.035,0,7);g.fill()}
  const zoom=1+Math.min(age,12)*.008;g.save();g.translate(W/2,gy);g.scale(zoom,zoom);g.translate(-W/2,-gy);
  for(let layer=0;layer<3;layer++){const col=['#111b30','#0a1120','#05080f'][layer],n=Math.ceil(W/(u*.07))+4;
    for(let i=-2;i<n;i++){const s=layer*97+i,x=i*u*.07+rnd(s)*u*.06;if(layer===2&&Math.abs(x-W/2)<u*.36)continue;pine(x,gy+layer*u*.03,u*(.2+rnd(s+5)*.17+layer*.07),col)}
    for(let i=0;i<4;i++)glow((t*(6+layer*5)*(i%2?1:-1)+rnd(layer*9+i)*W+W*9)%(W*1.4)-W*.2,gy-u*.03+layer*u*.03,u*.25,'#8ea0c412')}
  const by=gy+u*.08;g.fillStyle='#04060b';g.fillRect(-W,by,W*3,H);
  if(scene==='kids')for(let i=0;i<4;i++){const x=W/2-u*.24+i*u*.13+age*u*.008,s=Math.max(.35,1-age*.06);g.globalAlpha=Math.max(.15,1-Math.max(0,age-2.5-i*.5)*.45);person(x,by-(1-s)*u*.2+Math.sin(t*4+i)*2,u*.15*s*(i%2?.9:1),'#8a9cc4');g.globalAlpha=1}
  if(scene==='masks')for(let i=0;i<5;i++){const x=W/2+(i-2)*u*.17,h=u*(.25+rnd(i+3)*.05),a=Math.max(0,Math.min(1,age-.3-i*.35));g.globalAlpha=a;person(x,by,h,'#000');g.fillStyle='#e8e2d2';g.beginPath();g.ellipse(x,by-h*.82,h*.1,h*.135,0,0,7);g.fill();g.fillStyle='#000';for(const s of[-1,1]){g.beginPath();g.ellipse(x+s*h*.04,by-h*.84,h*.022,h*.032,0,0,7);g.fill()}g.globalAlpha=1}
  if(scene==='camp'||scene==='tall'){const f=scene==='tall'?Math.max(.15,1-age*.2):1,r=u*(.28+Math.sin(t*9)*.008+Math.sin(t*23)*.005)*f;glow(W/2,by-u*.04,r,'#ff9a3c99');
    g.fillStyle='#ffd27a';g.beginPath();g.moveTo(W/2-u*.028*f,by);g.quadraticCurveTo(W/2+Math.sin(t*11)*u*.012,by-u*.13*f,W/2+u*.028*f,by);g.fill();
    for(let i=0;i<14;i++){const p=(t*.35+rnd(i))%1;g.fillStyle=`rgba(255,180,90,${(1-p)*f})`;g.fillRect(W/2+Math.sin(t+i*3)*u*.05*p,by-p*u*.28,2,2)}
    for(const s of[-1,1])person(W/2+s*u*.14,by,u*.17,'#000')}
  if(scene==='shrines')for(let i=0;i<3;i++){const x=W/2+(i-1)*u*.27,a=Math.max(0,Math.min(1,(age-.3-i*.6)*1.5));g.fillStyle='#232c42';g.fillRect(x-u*.035,by-u*.15,u*.07,u*.15);g.fillRect(x-u*.055,by-u*.175,u*.11,u*.03);if(a){glow(x,by-u*.22,u*.16*a,'#6fe0ffaa');g.fillStyle='#dff8ff';g.beginPath();g.arc(x,by-u*.22+Math.sin(t*2+i)*3,u*.012*a,0,7);g.fill()}}
  if(scene==='tall'){const h=u*(.55+Math.min(age,6)*.015),x=W/2,a=Math.min(1,age/1.5);g.globalAlpha=a;g.strokeStyle='#000';g.lineCap='round';g.lineWidth=u*.014;g.beginPath();for(const s of[-1,1]){g.moveTo(x+s*u*.01,by-h*.45);g.lineTo(x+s*u*.04,by);g.moveTo(x,by-h*.8);g.quadraticCurveTo(x+s*u*.09,by-h*.6,x+s*u*.075,by-h*.18)}g.stroke();g.lineWidth=u*.035;g.beginPath();g.moveTo(x,by-h*.45);g.lineTo(x,by-h*.82);g.stroke();g.fillStyle='#000';g.beginPath();g.ellipse(x,by-h*.9,u*.022,u*.042,0,0,7);g.fill();
    if(Math.sin(t*1.7)>-.9){g.fillStyle='#fff';for(const s of[-1,1])g.fillRect(x+s*u*.01-1,by-h*.9,2.5,2.5)}g.globalAlpha=1}
  if(scene==='dawn')for(let i=0;i<4;i++)person(W/2+(i-1.5)*u*.1,by,u*(i%2?.12:.14),'#000');
  g.restore();
  glow(W/2,H*.45,0,'#000');const v=g.createRadialGradient(W/2,H/2,u*.2,W/2,H/2,Math.max(W,H)*.7);v.addColorStop(0,'#0000');v.addColorStop(1,'#000d');g.fillStyle=v;g.fillRect(0,0,W,H);
  if(playing&&age<.7){g.fillStyle=`rgba(0,0,0,${1-age/.7})`;g.fillRect(0,0,W,H)}
  if(playing&&audio){const at=audio.currentTime;let i=0;while(i<cues.length-1&&at>=cues[i+1])i++;if(i!==line)show(i)}
}
function show(i){line=i;t0=performance.now();const c=$('caption');c.textContent=LINES[i][0];c.style.animation='none';c.offsetWidth;c.style.animation=''}
// without the recorded narration, the browser's own voice reads each line
function speakFrom(i){
  if(!playing)return;if(i>=LINES.length)return finish();show(i);
  const min=1600+LINES[i][0].length*55,start=performance.now(),next=()=>{clearTimeout(timer);timer=setTimeout(()=>speakFrom(i+1),Math.max(500,min-(performance.now()-start)))};
  const s=window.speechSynthesis;if(!s){next();return}
  const m=new SpeechSynthesisUtterance(LINES[i][0]);m.rate=.85;m.pitch=.7;let done=false;m.onend=m.onerror=()=>{if(!done&&playing&&line===i){done=true;next()}};
  s.speak(m);timer=setTimeout(()=>{done=true;speakFrom(i+1)},min+7000);
}
function begin(){
  initAudio();playing=true;$('begin').hidden=true;$('caption').hidden=false;
  const a=new Audio('audio/intro.mp3');a.preload='auto';
  const fallback=()=>{if(audio!==a||!playing)return;audio=null;speakFrom(0)};
  audio=a;show(0);
  cues=CUES;a.onended=()=>setTimeout(finish,1500);a.onerror=fallback;a.play().catch(fallback);
}
function finish(){
  if($('intro').hidden)return;playing=false;clearTimeout(timer);audio?.pause();audio=null;window.speechSynthesis?.cancel();cancelAnimationFrame(raf);$('intro').hidden=true;
}
export function openIntro(){
  cv=$('introCv');g=cv.getContext('2d');playing=false;line=0;t0=performance.now();
  $('intro').hidden=false;$('begin').hidden=false;$('caption').hidden=true;cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);
}
export function setupIntro(){
  $('beginBtn').onclick=begin;$('skipIntro').onclick=finish;$('story').onclick=openIntro;
  addEventListener('keydown',e=>{if($('intro').hidden)return;if(e.code==='Escape')finish()});
  openIntro();
}
