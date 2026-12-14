// Sound design, synthesised live: positional effects, cave reverb, creature voices and a dread score.
let ac,out,dry,wet,noiseBuf,wind,drone,droneFilter,fire,beat=0,pant=0,chirp=0,creak=6,crackle=0,stepT=0,voiceT={};
export let muted=false;
const files={};
async function loadFiles(){try{const list=await(await fetch('audio/list.json',{cache:'no-store'})).json();
  for(const n of list)fetch('audio/'+n+'.mp3').then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(b=>(files[n.replace(/_\d+$/,'')]||=[]).push(b)).catch(()=>{})}catch{}}
const LINES={night:'Night falls. Stay near the lantern.',dawn:'Dawn. You made it through.',tall:'Something very tall is watching you.',down:'A camper is down.',shrine:'A shrine awakens.',escape:'The forest lets you go.',lost:'The forest keeps you.'};
export function say(k){
  if(muted||!LINES[k])return;if(ac&&files['v_'+k]){src(files['v_'+k][0],dry,1);return}
  if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(LINES[k]);u.pitch=.3;u.rate=.78;u.lang='en-GB';speechSynthesis.cancel();speechSynthesis.speak(u);
}
const gain=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g};
const filt=(type,f,to,q=1)=>{const n=ac.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n};
function src(buf,to,vol){const s=ac.createBufferSource();s.buffer=buf;s.connect(gain(vol,to));s.start();return s}
// play a random take, slightly re-pitched so repeats never sound identical
function sample(name,to,vol,jitter=.07){const v=files[name];if(!v||!ac)return false;const s=ac.createBufferSource();s.buffer=v[Math.random()*v.length|0];s.playbackRate.value=1+(Math.random()*2-1)*jitter;s.connect(gain(vol,to));s.start();return true}
export function initAudio(){
  if(ac){ac.resume();return}
  ac=new(window.AudioContext||window.webkitAudioContext)();
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;comp.connect(ac.destination);
  out=gain(.8,comp);dry=gain(1,out);
  const rv=ac.createConvolver(),ir=ac.createBuffer(2,ac.sampleRate*2.6,ac.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3.2)}
  rv.buffer=ir;rv.connect(gain(.5,out));wet=gain(1,rv);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const loop=(f,type,v)=>{const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;const g=gain(v,out);s.connect(filt(type,f,g));s.start();return g};
  wind=loop(260,'lowpass',.1);fire=loop(900,'bandpass',0);
  drone=gain(0,out);droneFilter=filt('lowpass',180,drone,4);
  for(const f of[41.2,43.6,61.9]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f;const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=.07+Math.random()*.1;lg.gain.value=1.2;l.connect(lg).connect(o.frequency);l.start();o.connect(droneFilter);o.start()}
  loadFiles();
}
export function toggleMute(){muted=!muted;if(out)out.gain.value=muted?0:.8;return muted}
// every one-shot goes through a panner and a reverb send
function bus(pan=0,rev=.35){const g=ac.createGain(),p=ac.createStereoPanner?ac.createStereoPanner():ac.createGain();if(p.pan)p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);p.connect(dry);p.connect(gain(rev,wet));return g}
function tone(to,freq,dur,type,vol,end,delay=0,attack=.01){
  const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(to);o.start(t);o.stop(t+dur+.05);return o}
function hiss(to,dur,type,freq,vol,end,delay=0,q=1,attack=.005){
  const t=ac.currentTime+delay,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(freq,t);if(end)f.frequency.exponentialRampToValueAtTime(end,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(g).connect(to);s.start(t,Math.random());s.stop(t+dur+.05)}
function growl(to,base,dur,vol,rate){const t=ac.currentTime,o=ac.createOscillator(),l=ac.createOscillator(),lg=ac.createGain(),g=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(base,t);o.frequency.linearRampToValueAtTime(base*.7,t+dur);
  l.frequency.value=rate;lg.gain.value=base*.35;l.connect(lg).connect(o.frequency);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+dur*.25);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(filt('lowpass',base*7,g,6));g.connect(to);o.start(t);l.start(t);o.stop(t+dur);l.stop(t+dur)}
// everyday noises stay low so the forest can be heard
const QUIET={chop:.22,fall:.3,mine:.25,build:.35,pick:.45,hit:.6,eat:.5,feed:.45,click:.6,die:.6,crate:.6};
let lastBreak=0;
export function sfx(type,vol=1,pan=0){
  if(type==='chop'||type==='mine'){const n=performance.now();if(n-lastBreak<380)return;lastBreak=n}
  vol*=QUIET[type]??1;
  if(vol<=.02||!ac)return;if(sample(type,bus(pan,.2),vol,['night','dawn','shrine','rescue','found','headshot','scare'].includes(type)?0:.07))return;
  const b=bus(pan),v=vol;
  switch(type){
    case'chop':hiss(b,.09,'bandpass',1100,.9*v,500);tone(b,170,.14,'triangle',.4*v,60);hiss(b,.25,'highpass',3000,.12*v,0,.05);break;
    case'fall':for(let i=0;i<6;i++)hiss(b,.07,'bandpass',900+Math.random()*900,.5*v,0,i*.09);hiss(b,1.1,'lowpass',700,.9*v,90,.5);tone(b,70,.8,'sine',.7*v,30,.55);break;
    case'mine':hiss(b,.05,'highpass',2500,.6*v);tone(b,1250,.12,'square',.07*v,800);tone(b,2630,.09,'sine',.1*v);break;
    case'hit':hiss(b,.12,'lowpass',1800,.9*v,200);tone(b,190,.16,'square',.14*v,60);break;
    case'shot':tone(b,240,.12,'sawtooth',.25*v,90);hiss(b,.18,'highpass',1500,.45*v,6000);break;
    case'die':growl(b,220,.7,.35*v,31);hiss(b,.6,'bandpass',1400,.4*v,120);break;
    case'feed':hiss(b,.5,'lowpass',500,.8*v,2400,0,1,.1);break;
    case'pick':tone(b,520,.09,'sine',.2*v,700);tone(b,780,.12,'sine',.14*v,0,.07);break;
    case'eat':for(let i=0;i<3;i++)hiss(b,.07,'bandpass',700,.5*v,0,i*.13,3);break;
    case'build':for(let i=0;i<3;i++){hiss(b,.07,'bandpass',800,.8*v,0,i*.16);tone(b,200,.09,'triangle',.3*v,80,i*.16)}break;
    case'hurt':tone(b,150,.35,'sawtooth',.4*v,45);hiss(b,.25,'lowpass',900,.8*v,100);break;
    case'crate':growl(b,95,.5,.18*v,48);hiss(b,.12,'bandpass',600,.8*v,0,.45);tone(b,880,.5,'sine',.1*v,0,.55);break;
    case'ambush':hiss(b,.7,'bandpass',2800,.9*v,500,0,4);growl(b,160,.8,.5*v,44);break;
    case'note':hiss(b,.35,'highpass',4000,.35*v,2000,0,1,.08);break;
    case'hide':hiss(b,.5,'bandpass',500,.5*v,200,0,1,.1);break;
    case'click':tone(b,2400,.025,'square',.12*v);hiss(b,.02,'highpass',5000,.25*v);break;
    case'wail':{const w=bus(pan,1);for(const[f,d]of[[196,0],[207,.1],[293,.5]]){tone(w,f,3.4,'sawtooth',.07,f*.45,d,1.2)}hiss(w,3,'bandpass',900,.16,200,.4,8,1);break}
    case'scare':{const w=bus(0,.8);hiss(w,.9,'bandpass',2600,1.2,700,0,2);for(const f of[466,493,622,740])tone(w,f,.9,'sawtooth',.13,f*.55);tone(w,55,1.1,'sine',.9,28);break}
    case'night':{const w=bus(0,1);for(let i=0;i<3;i++){tone(w,98,2.6,'sine',.4,92,i*1.1);tone(w,233,2,'sine',.08,220,i*1.1);tone(w,331,1.4,'sine',.05,0,i*1.1)}break}
    case'headshot':{const w=bus(0,.9);tone(w,900,.18,'sawtooth',.25,120);hiss(w,.9,'highpass',900,.25,5000,0,1,.4);hiss(w,.25,'bandpass',2400,1.1,600,1.15,2);for(let i=0;i<7;i++)tone(w,1400+Math.random()*2200,.5,'sine',.06,0,1.2+i*.05);tone(w,60,1.2,'sine',.8,28,1.15);break}
    case'found':case'rescue':{const w=bus(0,.9);(type==='rescue'?[330,415,494,659,831]:[494,659]).forEach((f,i)=>tone(w,f,1.6,'sine',.13,0,i*.16,.08));break}
    case'dawn':case'shrine':{const w=bus(0,.9);[220,277,330,440].forEach((f,i)=>tone(w,f,2.2,'triangle',.11,0,i*.22,.3));break}
  }
}
// ambience: {night, danger 0..1, fire (distance), moving, fast, hidden, monsters:[{k,id,vol,pan}]}
export function ambience(dt,a){
  if(!ac)return;const t=ac.currentTime,d=a.danger;
  wind.gain.setTargetAtTime((a.night?.09:.05)+Math.sin(t*.23)*.03+Math.sin(t*.61)*.015,t,.6);
  drone.gain.setTargetAtTime((a.night?.03:.016)+d*.12,t,.8);droneFilter.frequency.setTargetAtTime(130+d*700,t,.5);
  const near=Math.max(0,1-a.fire/14);fire.gain.setTargetAtTime(near*.02,t,.2);
  crackle-=dt;if(crackle<=0&&near>0){crackle=.25+Math.random()*.7;hiss(bus(0,.1),.02+Math.random()*.03,'highpass',1800+Math.random()*3000,near*(.1+Math.random()*.25))}
  stepT-=dt;if(a.moving&&stepT<=0){stepT=a.fast?.27:.36;sample('step',bus(Math.random()*.3-.15,.15),.22,.12)||hiss(bus(Math.random()*.3-.15,.15),.09,'lowpass',500+Math.random()*500,.22,150)}
  creak-=dt;if(creak<=0){creak=(a.night?11:20)+Math.random()*14;const b=bus(Math.random()*2-1,1),q=Math.random();
    if(sample(q<.3?'branch':q<.55?'cry':a.night?(q<.75?'knock':'whisper'):'branch',b,.7,.12)){}
    else if(q<.3){hiss(b,.06,'bandpass',1400,.5);hiss(b,.12,'bandpass',800,.3,0,.09)}                       // snapped branch
    else if(q<.55){tone(b,620,1.6,'sine',.05,380,0,.4);tone(b,630,1.6,'sine',.035,370,.05,.4)}          // distant cry
    else if(q<.75&&a.night)for(let i=0;i<3;i++)tone(b,75,.16,'sine',.35,50,i*.34)                       // knocking
    else if(a.night){hiss(b,1.4,'bandpass',1900,.09,900,0,9,.6);hiss(b,.9,'bandpass',2600,.07,1500,.5,9,.3)} // whisper
  }
  for(const m of a.monsters){if(m.vol<.08)continue;voiceT[m.id]=(voiceT[m.id]??Math.random()*3)-dt*.5;if(voiceT[m.id]>0)continue;const b=bus(m.pan,.5),v=m.vol;
    if(sample(m.k,b,v*.8,.1)){voiceT[m.id]=({hound:2,rootling:1.2,moth:.7,hollow:2.8,stilt:3.2}[m.k]||2)+Math.random()*(m.k==='moth'?.1:2)}
    else if(m.k==='hound'){voiceT[m.id]=1.8+Math.random()*2;growl(b,78,1,.3*v,23)}
    else if(m.k==='hollow'){voiceT[m.id]=2+Math.random()*3;for(let i=0;i<3;i++)growl(b,110-i*14,.35,.16*v,5)}
    else if(m.k==='rootling'){voiceT[m.id]=1+Math.random()*2;for(let i=0;i<4;i++)hiss(b,.035,'bandpass',2200+Math.random()*1200,.35*v,0,i*.06,6)}
    else if(m.k==='moth'){voiceT[m.id]=.7;for(let i=0;i<9;i++)hiss(b,.04,'lowpass',900,.2*v,0,i*.065)}
    else{voiceT[m.id]=2.6+Math.random()*2;growl(b,48,2,.45*v,7);hiss(b,.5,'bandpass',3200,.12*v,1800,.6,14)}}
  if(a.winded){pant-=dt;if(pant<=0){pant=.8;const b=bus(0,.05);hiss(b,.3,'bandpass',900,.22,600,0,2,.1);hiss(b,.35,'bandpass',600,.16,350,.38,2,.08)}}
  if(d>0||a.hidden){beat-=dt;const k=Math.max(d,a.hidden?.5:0);if(beat<=0){beat=1.15-k*.75;const b=bus(0,.05);tone(b,62,.18,'sine',.7*k,38);tone(b,55,.18,'sine',.55*k,34,.19)}}
}
