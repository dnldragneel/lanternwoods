// Host-authoritative game rules. Pure data: no rendering here.
export const MAP = 90, DAY = 75, NIGHT = 70, SHRINE_COST = 15, TRAP_COST = 6;
export const COLORS = [0xe8873a, 0x4ab3c9, 0xb56ad6, 0x8fcf5a];
export const RECIPES=[
 ['bench','Workbench upgrade','🛠️','Camp',{wood:20,stone:10},1,'Unlocks better recipes'],
 ['axe','Stone-bit Axe','🪓','Tools',{wood:6,stone:6},1,'Chops and mines twice as fast'],
 ['spear','Flint Spear','🔱','Tools',{wood:10,stone:6,fang:2},2,'Longer reach, harder hits'],
 ['great','Warden Axe','⚒️','Tools',{wood:18,stone:18,fang:5},3,'Heavy damage, fells trees in one swing'],
 ['bow','Crossbow','🏹','Tools',{wood:16,stone:8,fang:4},2,'Shoots monsters from afar'],
 ['torch','Hand Lantern','🔦','Gear',{wood:8,stone:4},1,'Your own circle of safe light'],
 ['satchel','Forager Satchel','🎒','Gear',{wood:10,fang:2},1,'Gather 50% more'],
 ['boots','Trail Boots','🥾','Gear',{wood:4,fang:4},2,'Move faster'],
 ['bark','Bark Armour','🛡️','Gear',{wood:16,fang:2},1,'Take 25% less damage'],
 ['plate','Warden Plate','🦺','Gear',{wood:10,stone:20,fang:6},3,'Take 50% less damage'],
 ['bandage','Moss Bandage','🩹','Supplies',{wood:2,fang:1},1,'Heals 45'],
 ['stew','Berry Stew','🍲','Supplies',{wood:2,berry:3},1,'Fills your hunger'],
 ['trap','Spike Trap','🪤','Build',{wood:6},1,'Hurts and stops ground monsters'],
 ['wall','Log Wall','🧱','Build',{wood:8},1,'Blocks ground monsters'],
 ['post','Lamp Post','🏮','Build',{wood:10,stone:4},2,'Light that keeps hunters out'],
 ['farm','Berry Patch','🌱','Build',{wood:8,berry:2},2,'Grows berries to harvest'],
 ['turret','Thorn Turret','🎯','Build',{wood:20,stone:15,fang:4},3,'Fires at nearby monsters'],
];
export const KIDS=['Pip','Juno','Moss','Tamsin'];
export const REVEAL=[30,49,68,88,132];
export const BENCH={x:-5,z:3.5};
export const NOTES=[
 "Third night. The tall one does not like my lamp. It stands very still while I hold the beam on it. My battery does not like that either.",
 "We hid in the old tents. It walked right past. I could hear its cage creaking above the canvas. Do NOT move while it is near.",
 "Supply crates from the last expedition are still out here. Open them, but listen first. Something has been nesting in some.",
 "The three shrines are older than the lantern. Feed all of them and hold on until sunrise. That is the only road out.",
 "The moths come to the light you carry, not the light you keep. Switch it off when you hear wings.",
 "If you are reading this in the dark, turn around.",
];
export const has=(p,g)=>p.gear.includes(g);
export function canCraft(p,id,bench){
  const r=RECIPES.find(r=>r[0]===id);if(!r)return 'no';
  if(id==='bench'&&bench>=3)return 'Max level';
  if(bench<r[5])return 'Workbench level '+r[5];
  if((r[3]==='Tools'||r[3]==='Gear')&&has(p,id))return 'Owned';
  if(r[3]!=='Build'&&Math.hypot(p.x-BENCH.x,p.z-BENCH.z)>6)return 'Go to the workbench';
  for(const k in r[4])if(p[k]<r[4][k]*(id==='bench'?bench:1))return 'Need materials';
  return '';
}
export function lit(fire,builds,x,z,pad=0){
  const R=lightRadius(fire);return(R>0&&Math.hypot(x,z)<R+pad)||builds.some(b=>b.k==='post'&&Math.hypot(x-b.x,z-b.z)<5.5+pad);
}
export function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function makeWorld(seed){
  const r=rng(seed),trees=[],bushes=[],shrines=[];
  const a0=r()*7;
  for(let i=0;i<3;i++){const a=a0+i*2.094+(r()-.5)*.6,d=54+r()*18;shrines.push({x:Math.cos(a)*d,z:Math.sin(a)*d})}
  const free=(x,z,p)=>Math.hypot(x,z)>11&&shrines.every(s=>Math.hypot(x-s.x,z-s.z)>7)&&p.every(o=>Math.hypot(x-o.x,z-o.z)>2.6);
  for(let i=0;i<4000&&trees.length<430;i++){const x=(r()*2-1)*MAP,z=(r()*2-1)*MAP;if(free(x,z,trees))trees.push({x,z,s:.8+r()*.8,rot:r()*6.3})}
  for(let i=0;i<900&&bushes.length<70;i++){const x=(r()*2-1)*MAP*.85,z=(r()*2-1)*MAP*.85;if(free(x,z,trees)&&free(x,z,bushes))bushes.push({x,z})}
  const rocks=[];for(let i=0;i<1500&&rocks.length<80;i++){const x=(r()*2-1)*MAP*.85,z=(r()*2-1)*MAP*.85;if(free(x,z,trees)&&free(x,z,bushes)&&free(x,z,rocks))rocks.push({x,z,s:.8+r()*.5})}
  const spot=(n,min,max,avoid)=>{const out=[];for(let i=0;i<3000&&out.length<n;i++){const a=r()*6.3,d=min+r()*(max-min),x=Math.cos(a)*d,z=Math.sin(a)*d;if(Math.abs(x)<MAP&&Math.abs(z)<MAP&&free(x,z,trees)&&free(x,z,rocks)&&free(x,z,avoid)){const o={x,z,rot:r()*6.3};out.push(o);avoid.push(o)}}return out};
  const taken=[...bushes],crates=spot(24,18,82,taken),hides=spot(12,20,70,taken),notes=spot(NOTES.length,14,60,taken);
  const kids=[[17,26],[34,44],[52,62],[70,80]].map(([a,b])=>spot(1,a,b,taken)[0]);
  return{seed,trees,bushes,shrines,rocks,crates,hides,notes,kids};
}
export function lightRadius(fire){return fire.fuel<=0?0:7+fire.fuel*.1+fire.level*3}
export function collide(world,chopped,x,z,builds=[],reveal=999){
  {const d=Math.hypot(x,z);if(d>reveal){x*=reveal/d;z*=reveal/d}}
  for(const b of builds){if(b.k!=='wall'&&b.k!=='turret')continue;const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz)||.01,m=b.k==='wall'?1.35:.9;if(d<m){x=b.x+dx/d*m;z=b.z+dz/d*m}}
  for(let i=0;i<world.trees.length;i++){if(chopped.has(i))continue;const t=world.trees[i],dx=x-t.x,dz=z-t.z,m=.45*t.s+.4;
    if(Math.abs(dx)<m&&Math.abs(dz)<m){const d=Math.hypot(dx,dz)||.01;if(d<m){x=t.x+dx/d*m;z=t.z+dz/d*m}}}
  const d=Math.hypot(x,z);if(d<1.7){x=x/(d||1)*1.7;z=z/(d||1)*1.7}
  return[Math.max(-MAP,Math.min(MAP,x)),Math.max(-MAP,Math.min(MAP,z))];
}
export const KINDS={
  rootling:{hp:30,speed:3.1,dmg:7,reach:1.4,cd:1.3},
  hound:{hp:60,speed:5.4,dmg:14,reach:1.7,cd:1.5},
  moth:{hp:36,speed:4.6,dmg:9,reach:1.5,cd:2},
  hollow:{hp:55,speed:2.9,dmg:12,reach:1.6,cd:1.6},
  stilt:{hp:1e9,speed:3.4,dmg:34,reach:2.6,cd:2.4},
};
export class Sim{
  constructor(seed){
    this.world=makeWorld(seed);this.kids=this.world.kids.map(k=>({x:k.x,z:k.z,yaw:0,by:null,home:false}));this.opened=new Set();this.saved=0;this.guarded=new Set();this.players={};this.monsters=[];this.builds=[];this.bench=1;this.mined={};this.rockHp={};this.events=[];
    this.fire={fuel:70,level:0,fed:0};this.shrines=[0,0,0];this.time=0;this.day=1;this.night=false;
    this.chopped=new Set();this.treeHp={};this.picked={};this.over=null;this.nextId=1;this.spawnT=4;this.finale=false;
  }
  add(id,name){
    const n=Object.keys(this.players).length;
    this.players[id]={id,name:String(name||'Camper').slice(0,12),c:n%4,x:Math.cos(n*1.6)*3.5,z:Math.sin(n*1.6)*3.5,yaw:0,hp:100,food:100,wood:0,stone:0,fang:0,berry:2,gear:[],bandage:0,stew:0,
      down:0,dead:false,rev:0,cd:0,swing:0,act:false,eat:false,light:false,batt:100,hidden:false,wind:true,stam:100,winded:false,run:false};
  }
  ev(type,x,z,msg){this.events.push({type,x:+(x||0).toFixed(1),z:+(z||0).toFixed(1),msg})}
  spawn(kind){
    const ps=Object.values(this.players).filter(p=>!p.dead);if(!ps.length)return;
    const p=ps[Math.random()*ps.length|0];let x,z,i=0;
    do{const a=Math.random()*6.3,d=kind==='stilt'?38:24+Math.random()*14;x=p.x+Math.cos(a)*d;z=p.z+Math.sin(a)*d;i++}
    while(i<20&&(Math.hypot(x,z)<lightRadius(this.fire)+8||Math.abs(x)>MAP||Math.abs(z)>MAP));
    this.monsters.push({id:this.nextId++,k:kind,x,z,yaw:0,hp:KINDS[kind].hp,cd:1,stun:0,flash:0,wa:Math.random()*6});
    this.ev(kind==='stilt'?'wail':'spawn',x,z,kind==='stilt'?'Something very tall is watching…':undefined);
  }
  get reveal(){return REVEAL[this.saved]}
  hurt(p,dmg){
    if(p.safe>0||p.down||p.dead)return;p.hidden=false;p.hp-=dmg*(has(p,'plate')?.5:has(p,'bark')?.75:1);this.ev('hurt',p.x,p.z,p.id);
    if(p.hp<=0){p.hp=0;
      if(Object.keys(this.players).length===1&&p.wind){p.wind=false;p.hp=40;this.ev('msg',0,0,'Second wind! It only happens once.');return}
      p.down=45;p.rev=0;this.ev('msg',0,0,p.name+' is down! Hold ACT beside them.')}
  }
  update(dt){
    if(this.over)return;
    this.time+=dt;const len=this.night?NIGHT:DAY;
    if(this.time>=len){this.time=0;this.night=!this.night;this.spawnT=3;
      if(this.night)this.ev('night',0,0,'Night '+this.day+' falls. Stay near the lantern.');
      else{if(this.finale){this.over='win';return}
        this.day++;this.monsters=[];this.ev('dawn',0,0,'Dawn. Day '+this.day+'.');
        for(const p of Object.values(this.players)){if(p.dead||p.down){p.dead=false;p.down=0;p.hp=50;p.food=Math.max(p.food,40);p.x=2;p.z=2;this.ev('tp',2,2,p.id)}}}}
    const R=lightRadius(this.fire);
    this.fire.fuel=Math.max(0,this.fire.fuel-dt*(this.night?.62:.18));
    const all=Object.values(this.players),n=all.length;
    for(const p of all){
      p.cd-=dt;p.safe=Math.max(0,(p.safe||0)-dt);p.swing=Math.max(0,p.swing-dt);
      if(p.dead)continue;
      if(p.down){
        const helper=all.find(o=>o!==p&&!o.down&&!o.dead&&o.act&&Math.hypot(o.x-p.x,o.z-p.z)<2.8);
        if(helper){p.rev+=dt/3;if(p.rev>=1){p.down=0;p.hp=45;this.ev('msg',0,0,helper.name+' revived '+p.name)}}
        else{p.rev=0;p.down-=dt;if(p.down<=0){p.down=0;p.dead=true;this.ev('msg',0,0,p.name+' is lost until dawn.')}}
        continue;}
      if(p.hidden&&!this.world.hides.some(h=>Math.hypot(h.x-p.x,h.z-p.z)<2.4))p.hidden=false;
      if(p.light&&(p.batt<=0||p.hidden))p.light=false;
      if(Math.hypot(p.x,p.z)<R)p.batt=Math.min(100,p.batt+dt*12);else if(p.light)p.batt=Math.max(0,p.batt-dt*3.5);
      p.food=Math.max(0,p.food-dt*.55);
      // stamina: running burns it, empty leaves you winded until it is back to a third
      if(p.run&&!p.winded&&!p.hidden)p.stam=Math.max(0,p.stam-dt*22);else p.stam=Math.min(100,p.stam+dt*(p.hidden?18:11)*(p.food<25?.5:1));
      if(p.stam<=0)p.winded=true;else if(p.stam>=35)p.winded=false;
      if(p.food<=0){p.hp-=dt*2;if(p.hp<=0)this.hurt(p,1)}
      else if(p.food>40&&Math.hypot(p.x,p.z)<R)p.hp=Math.min(100,p.hp+dt*2.5);
      if(p.eat){p.eat=false;
        if(p.bandage>0&&p.hp<60){p.bandage--;p.hp=Math.min(100,p.hp+45);this.ev('eat',p.x,p.z)}
        else if(p.stew>0&&p.food<60){p.stew--;p.food=100;p.stam=100;p.winded=false;p.hp=Math.min(100,p.hp+15);this.ev('eat',p.x,p.z)}
        else if(p.berry>0){p.berry--;p.food=Math.min(100,p.food+28);p.hp=Math.min(100,p.hp+8);this.ev('eat',p.x,p.z)}}
      if(p.act&&p.cd<=0)this.action(p);
    }
    this.kids.forEach((k,i)=>{
      if(k.home)return;const p=k.by&&this.players[k.by];
      if(k.by&&(!p||p.down||p.dead)){k.by=null;this.ev('msg',0,0,KIDS[i]+' is scared and waiting. Go back for them.')}
      if(k.by){const dx=p.x-k.x,dz=p.z-k.z,d=Math.hypot(dx,dz);if(d>1.6){const s=Math.min(d-1.6,dt*(d>5?9:6));k.x+=dx/d*s;k.z+=dz/d*s;k.yaw=Math.atan2(dx,dz)}
        if(Math.hypot(k.x,k.z)<6){k.home=true;k.by=null;k.x=Math.cos(2+i*.7)*4.6;k.z=Math.sin(2+i*.7)*4.6;k.yaw=Math.atan2(-k.x,-k.z);this.saved++;this.ev('rescue',k.x,k.z,KIDS[i]+' is safe! The fog pulls back.  '+this.saved+'/4');this.checkFinale()}}
      else if(!this.guarded.has(i)&&all.some(q=>Math.hypot(q.x-k.x,q.z-k.z)<14)){this.guarded.add(i);
        for(let n=0;n<1+(i>1)+(all.length>2);n++)this.monsters.push({id:this.nextId++,k:'hollow',x:k.x+(n?-4:4),z:k.z+(n%2?3:-3),yaw:0,hp:KINDS.hollow.hp,cd:1,stun:0,flash:0,wa:0});this.ev('ambush',k.x,k.z,'The Hollow are guarding someone.')}
    });
    for(const k in this.picked){this.picked[k]-=dt;if(this.picked[k]<=0)delete this.picked[k]}
    // waves
    this.spawnT-=dt;
    const cap=(this.night?4+this.day*2:1)+n*2-2;
    if(this.spawnT<=0){this.spawnT=this.night?Math.max(2.2,7-this.day*.6-n*.4):22;
      const live=this.monsters.filter(m=>m.k!=='stilt').length;
      if(this.night&&live<cap){const r=Math.random();this.spawn(r<.34?'rootling':r<.58?'hollow':r<.8?'hound':'moth')}
      else if(!this.night&&this.day>1&&live<cap&&this.time>10)this.spawn('hound');
      if(this.night&&(this.day>1||this.time>30)&&!this.monsters.some(m=>m.k==='stilt'))this.spawn('stilt');}
    for(const m of this.monsters)this.think(m,dt,R);
    for(const k in this.mined){this.mined[k]-=dt;if(this.mined[k]<=0)delete this.mined[k]}
    for(const b of this.builds){b.cd-=dt;
      if(b.k==='farm'){if(b.cd<=0){b.cd=25;b.stock=Math.min(5,b.stock+1)}continue}
      if(b.cd>0)continue;
      if(b.k==='trap'){const m=this.monsters.find(m=>m.k!=='moth'&&m.k!=='stilt'&&Math.hypot(m.x-b.x,m.z-b.z)<1.5);
        if(m){m.hp-=30;m.stun=1.2;m.flash=.2;b.hp--;b.cd=1;this.ev('hit',m.x,m.z)}}
      else if(b.k==='turret'){const m=this.monsters.find(m=>m.k!=='stilt'&&Math.hypot(m.x-b.x,m.z-b.z)<11);
        if(m){m.hp-=12;m.flash=.2;b.cd=1.1;this.ev('shot',m.x,m.z)}}}
    this.builds=this.builds.filter(b=>b.hp>0);
    this.monsters=this.monsters.filter(m=>{if(m.hp>0)return true;if(!m.gone)this.ev('die',m.x,m.z,m.k);return false});
    if(n&&all.every(p=>p.down||p.dead))this.over='lose';
  }
  checkFinale(){
    if(this.finale||this.saved<4||this.shrines.some(v=>v<SHRINE_COST))return;this.finale=true;
    this.ev('msg',0,0,'Everyone is home and the shrines burn. Survive until dawn!');if(!this.night)this.time=DAY-3}
  craft(p,id){
    if(!p||p.down||p.dead)return;const why=canCraft(p,id,this.bench);
    if(why){if(why!=='no')this.ev('msg',0,0,why);return}
    const r=RECIPES.find(r=>r[0]===id),mult=id==='bench'?this.bench:1;
    if(r[3]==='Build'){if(this.builds.length>=40){this.ev('msg',0,0,'Too many structures.');return}
      const d=id==='wall'?1.9:id==='turret'?1.8:.3,x=p.x+Math.sin(p.yaw)*d,z=p.z+Math.cos(p.yaw)*d;
      if(Math.hypot(x,z)<3||Math.hypot(x-BENCH.x,z-BENCH.z)<2){this.ev('msg',0,0,'Build a little further out.');return}
      this.builds.push({id:this.nextId++,k:id,x,z,yaw:p.yaw,hp:id==='wall'?140:id==='trap'?4:999,cd:id==='farm'?25:0,stock:0})}
    for(const k in r[4])p[k]-=r[4][k]*mult;
    if(id==='bench'){this.bench++;this.ev('msg',0,0,'Workbench is now level '+this.bench)}
    else if(r[3]==='Tools'||r[3]==='Gear')p.gear.push(id);
    else if(r[3]==='Supplies')p[id]++;
    this.ev('build',p.x,p.z);
  }
  tire(p,n){p.stam=Math.max(0,p.stam-n);if(p.stam<=0)p.winded=true}
  action(p){
    const near=(o,d)=>Math.hypot(o.x-p.x,o.z-p.z)<d;
    if(p.hidden){p.cd=.6;p.hidden=false;this.ev('hide',p.x,p.z);return}
    if(Object.values(this.players).some(o=>o!==p&&o.down&&near(o,2.8)))return;
    const power=has(p,'great')?3:has(p,'axe')?2:1,bonus=n=>has(p,'satchel')?Math.ceil(n*1.5):n;
    const reach=has(p,'spear')?4.2:3,dmg=has(p,'great')?36:has(p,'spear')?28:has(p,'axe')?23:18;
    let m=this.monsters.find(m=>m.k!=='stilt'&&near(m,reach)),shot=false;
    if(!m&&has(p,'bow')&&p.light)m=this.monsters.find(m=>m.k==='hollow'&&near(m,13)&&((m.x-p.x)*Math.sin(p.yaw)+(m.z-p.z)*Math.cos(p.yaw))>0.8*Math.hypot(m.x-p.x,m.z-p.z));
    if(!m&&has(p,'bow')){m=this.monsters.find(m=>m.k!=='stilt'&&near(m,11));shot=!!m}
    if(m&&has(p,'bow')&&m.k==='hollow'&&p.light){const dx=m.x-p.x,dz=m.z-p.z,d=Math.hypot(dx,dz)||1;
      if(d<13&&(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))/d>.8){this.tire(p,12);p.cd=1.2;p.swing=.3;p.yaw=Math.atan2(dx,dz);m.hp=0;m.gone=true;p.fang+=2;p.safe=3;this.ev('headshot',m.x,m.z,{id:p.id,px:p.x,pz:p.z});return}}
    if(m){p.cd=(shot?.9:.55)*(p.winded?1.8:1);this.tire(p,shot?9:13);p.swing=.3;m.hp-=shot?22:dmg;m.flash=.2;m.stun=.35;const dx=m.x-p.x,dz=m.z-p.z,d=Math.hypot(dx,dz)||1;m.x+=dx/d;m.z+=dz/d;p.yaw=Math.atan2(dx,dz);
      if(m.hp<=0){p.fang+=m.k==='rootling'?1:2}this.ev(shot?'shot':'hit',m.x,m.z);return}
    if(Math.hypot(p.x,p.z)<4.2&&p.wood>0){p.cd=.18;p.wood--;const f=this.fire;f.fuel=Math.min(100,f.fuel+7);f.fed++;
      const lv=Math.min(3,f.fed/25|0);if(lv>f.level){f.level=lv;this.ev('msg',0,0,'The Great Lantern grows brighter! (level '+(lv+1)+')')}this.ev('feed',0,0);return}
    const si=this.world.shrines.findIndex((s,i)=>this.shrines[i]<SHRINE_COST&&near(s,4.5));
    if(si>=0&&p.wood>0){p.cd=.2;p.wood--;this.shrines[si]++;const s=this.world.shrines[si];this.ev('feed',s.x,s.z);
      if(this.shrines[si]===SHRINE_COST){const c=this.shrines.filter(v=>v>=SHRINE_COST).length;this.ev('shrine',s.x,s.z,'Shrine lit! '+c+'/3');
        this.checkFinale();if(c===3&&this.saved<4)this.ev('msg',0,0,'The shrines burn, but children are still out there.')}
      return}
    const k=this.kids.findIndex(k=>!k.home&&!k.by&&near(k,2.4));
    if(k>=0){p.cd=.6;this.kids[k].by=p.id;this.ev('found',this.kids[k].x,this.kids[k].z,'You found '+KIDS[k]+'! Walk them back to the lantern.');return}
    const ci=this.world.crates.findIndex((c,i)=>!this.opened.has(i)&&near(c,2.2));
    if(ci>=0){p.cd=.6;p.swing=.3;this.opened.add(ci);const c=this.world.crates[ci],q=Math.random();let got;
      if(q<.3){const n=bonus(8);p.wood+=n;got=n+' wood'}else if(q<.55){const n=bonus(6);p.stone+=n;got=n+' stone'}
      else if(q<.75){p.fang+=2;got='2 fangs'}else if(q<.9){p.bandage++;got='a bandage'}else{p.stew++;got='berry stew'}
      p.batt=Math.min(100,p.batt+40);this.ev('crate',c.x,c.z,p.name+' found '+got+' and a battery');
      if(Math.random()<(this.night?.4:.18)){for(let i=0;i<2;i++)this.monsters.push({id:this.nextId++,k:'rootling',x:c.x+(i?1.8:-1.8),z:c.z-1.5,yaw:0,hp:30,cd:1.2,stun:.6,flash:0,wa:0});this.ev('ambush',c.x,c.z,'Something was nesting inside!')}
      return}
    const ni=this.world.notes.findIndex(n=>near(n,2.2));
    if(ni>=0){p.cd=1;this.ev('note',p.x,p.z,{id:p.id,i:ni});return}
    const hi=this.world.hides.findIndex(h=>near(h,2.4));
    if(hi>=0){p.cd=.6;const h=this.world.hides[hi];p.x=h.x;p.z=h.z;p.hidden=true;p.light=false;this.ev('hide',h.x,h.z);this.ev('tp',h.x,h.z,p.id);return}
    const farm=this.builds.find(b=>b.k==='farm'&&b.stock>0&&near(b,2.2));
    if(farm){p.cd=.5;p.swing=.3;p.berry+=bonus(farm.stock);farm.stock=0;this.ev('pick',p.x,p.z);return}
    const bi=this.world.bushes.findIndex((b,i)=>!this.picked[i]&&near(b,2.4));
    if(bi>=0){p.cd=.5;p.swing=.3;p.berry+=bonus(2);this.picked[bi]=90;this.ev('pick',p.x,p.z);return}
    const ri=this.world.rocks.findIndex((b,i)=>!this.mined[i]&&near(b,2.3));
    if(ri>=0){const o=this.world.rocks[ri];p.cd=p.winded?.9:.45;this.tire(p,7);p.swing=.3;this.rockHp[ri]=(this.rockHp[ri]??3)-power;this.ev('mine',o.x,o.z);
      if(this.rockHp[ri]<=0){delete this.rockHp[ri];this.mined[ri]=90;p.stone+=bonus(4)}return}
    const ti=this.world.trees.findIndex((t,i)=>!this.chopped.has(i)&&near(t,.45*t.s+1.7));
    if(ti>=0){const t=this.world.trees[ti];p.cd=p.winded?.9:.45;this.tire(p,7);p.swing=.3;this.treeHp[ti]=(this.treeHp[ti]??3)-power;this.ev('chop',t.x,t.z);
      if(this.treeHp[ti]<=0){this.chopped.add(ti);p.wood+=bonus(4);this.ev('fall',t.x,t.z)}return}
    p.cd=.4;p.swing=.3;
  }
  think(m,dt,R){
    const K=KINDS[m.k];m.cd-=dt;m.flash=Math.max(0,m.flash-dt);
    if(m.stun>0){m.stun-=dt;return}
    let tgt=null,best=1e9;
    for(const p of Object.values(this.players)){if(p.down||p.dead||p.hidden)continue;const d=Math.hypot(p.x-m.x,p.z-m.z);if(d<best){best=d;tgt=p}}
    let tx=tgt?tgt.x:0,tz=tgt?tgt.z:0,speed=K.speed;
    const fd=Math.hypot(m.x,m.z);
    const chew=m.k==='rootling'&&(!tgt||best>9);
    if(chew){tx=0;tz=0}
    const shy=m.k==='stilt'||m.k==='hound';
    const lamp=shy&&this.builds.find(b=>b.k==='post'&&Math.hypot(m.x-b.x,m.z-b.z)<6.5);
    const torch=shy&&Object.values(this.players).find(p=>!p.down&&!p.dead&&has(p,'torch')&&Math.hypot(m.x-p.x,m.z-p.z)<3.6);
    if(shy&&R>0&&fd<R+1){tx=m.x*2;tz=m.z*2}
    else if(lamp){tx=m.x*2-lamp.x;tz=m.z*2-lamp.z}
    else if(torch&&m.k==='hound'){tx=m.x*2-torch.x;tz=m.z*2-torch.z}
    else if(shy&&tgt&&Math.hypot(tgt.x,tgt.z)<R){
      // circle the edge of the light
      const a=Math.atan2(m.z,m.x)+.5;tx=Math.cos(a)*(R+3);tz=Math.sin(a)*(R+3);speed*=.6}
    // flashlight beams
    for(const p of Object.values(this.players)){if(!p.light||p.down||p.dead)continue;
      const dx=m.x-p.x,dz=m.z-p.z,d=Math.hypot(dx,dz);if(d>11||d<.1||(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))/d<.9)continue;
      if(m.k==='stilt'){speed*=.08;m.cd=Math.max(m.cd,.3);p.batt=Math.max(0,p.batt-dt*5)}
      else if(m.k==='rootling'){tx=m.x+dx;tz=m.z+dz}
      else if(m.k==='moth'){tx=p.x;tz=p.z;speed*=1.25}
      else speed*=.5}
    if(m.k==='moth'){m.wa+=dt*3;tx+=Math.cos(m.wa)*3;tz+=Math.sin(m.wa)*3}
    const dx=tx-m.x,dz=tz-m.z,d=Math.hypot(dx,dz);
    if(d>(chew?1.9:.8)){const s=Math.min(d,speed*dt);let x=m.x+dx/d*s,z=m.z+dz/d*s;
      if(m.k==='rootling'||m.k==='hound'||m.k==='hollow')[x,z]=collide(this.world,this.chopped,x,z,this.builds);
      m.x=x;m.z=z;m.yaw=Math.atan2(dx,dz)}
    if(m.cd<=0&&(m.k==='rootling'||m.k==='hound'||m.k==='hollow')){const w=this.builds.find(b=>b.k==='wall'&&Math.hypot(b.x-m.x,b.z-m.z)<1.7);
      if(w){m.cd=1.2;w.hp-=K.dmg;this.ev('chop',w.x,w.z);return}}
    if(m.cd<=0){
      if(tgt&&Math.hypot(tgt.x-m.x,tgt.z-m.z)<K.reach){m.cd=K.cd;m.bite=(m.bite||0)+1;this.hurt(tgt,K.dmg);if(m.k==='stilt')this.ev('scare',tgt.x,tgt.z,tgt.id)}
      else if(chew&&fd<2.3){m.cd=1.4;this.fire.fuel=Math.max(0,this.fire.fuel-3);this.ev('hit',m.x,m.z)}}
  }
  snapshot(){
    const r=v=>Math.round(v*100)/100;
    const s={t:'s',time:r(this.time),day:this.day,night:this.night,over:this.over,fire:{fuel:r(this.fire.fuel),level:this.fire.level},shrines:this.shrines,
      chopped:[...this.chopped],picked:Object.keys(this.picked).map(Number),builds:this.builds.map(b=>({id:b.id,k:b.k,x:r(b.x),z:r(b.z),yaw:r(b.yaw),stock:b.stock})),bench:this.bench,mined:Object.keys(this.mined).map(Number),opened:[...this.opened],
      players:Object.values(this.players).map(p=>({id:p.id,name:p.name,c:p.c,x:r(p.x),z:r(p.z),yaw:r(p.yaw),hp:r(p.hp),food:r(p.food),wood:p.wood,stone:p.stone,fang:p.fang,berry:p.berry,gear:p.gear,bandage:p.bandage,stew:p.stew,down:r(p.down),dead:p.dead,rev:r(p.rev),swing:r(p.swing),light:p.light,batt:r(p.batt),hidden:p.hidden,stam:r(p.stam),winded:p.winded})),
      monsters:this.monsters.map(m=>({id:m.id,k:m.k,x:r(m.x),z:r(m.z),yaw:r(m.yaw),flash:r(m.flash),bite:m.bite||0})),saved:this.saved,kids:this.kids.map(k=>({x:r(k.x),z:r(k.z),yaw:r(k.yaw),by:k.by,home:k.home})),events:this.events};
    this.events=[];return s;
  }
}
