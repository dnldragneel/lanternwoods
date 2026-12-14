// Original jointed characters: smooth shapes, knees and elbows, one merged mesh per joint.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const V2=THREE.Vector2,TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=k=>k*k*(3-2*k);
function paint(g,hex){g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');const c=new THREE.Color(hex),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)c.toArray(a,i);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
const tf=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);return g};
// shape helpers
const ball=(c,rx,ry=rx,rz=rx,x=0,y=0,z=0)=>paint(tf(new THREE.SphereGeometry(1,14,10).scale(rx,ry,rz),x,y,z),c);
// a rounded, tapered limb hanging down from its joint
function limb(c,r1,r2,len){const p=[];for(let i=0;i<=4;i++){const a=i/4*Math.PI/2;p.push(new V2(Math.sin(a)*r2,-len-Math.cos(a)*r2*.7))}for(let i=4;i>=0;i--){const a=i/4*Math.PI/2;p.push(new V2(Math.sin(a)*r1,Math.cos(a)*r1*.7))}return paint(new THREE.LatheGeometry(p,10),c)}
const lathe=(c,pts,seg=14,sz=1)=>paint(new THREE.LatheGeometry(pts.map(([r,y])=>new V2(r,y)),seg).scale(1,1,sz),c);
const cone=(c,r,h,x=0,y=0,z=0,rx=0,rz=0,s=8)=>paint(tf(new THREE.ConeGeometry(r,h,s),x,y,z,rx,0,rz),c);
const box=(c,w,h,d,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>paint(tf(new THREE.BoxGeometry(w,h,d),x,y,z,rx,ry,rz),c);
const torus=(c,r,t,x=0,y=0,z=0,rx=0,arc=TAU,rz=0)=>paint(tf(new THREE.TorusGeometry(r,t,6,18,arc),x,y,z,rx,0,rz),c);

function kit(){
  const skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,side:THREE.DoubleSide});
  const lit={};const glow=(hex,i=4)=>lit[hex+i]||(lit[hex+i]=new THREE.MeshStandardMaterial({color:0,emissive:hex,emissiveIntensity:i}));
  const joint=(parent,x=0,y=0,z=0,geos)=>{const j=new THREE.Group();j.position.set(x,y,z);parent.add(j);if(geos)shape(j,geos);return j};
  const shape=(j,geos)=>{const m=new THREE.Mesh(mergeGeometries(geos),skin);m.castShadow=true;m.receiveShadow=true;j.add(m);return m};
  const eye=(j,hex,r,x,y,z,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,8,6),glow(hex,i));m.position.set(x,y,z);j.add(m)};
  return{skin,joint,shape,eye};
}

// ---------- people (campers, children, the Hollow) ----------
function human(o){
  const k=kit(),g=new THREE.Group(),body=k.joint(g);
  const hipY=o.leg*2+.07,hips=k.joint(body,0,hipY,0,[ball(o.pants,.24*o.w,.15,.17*o.w)]);
  const spine=k.joint(hips,0,.05,0,[lathe(o.shirt,[[0,-.06],[.22*o.w,-.02],[.21*o.w,.18],[.28*o.w,.42],[.27*o.w,.56],[.12,.66],[0,.68]],14,.68),
    torus(o.belt,.215*o.w,.028,0,.02,0,Math.PI/2),...(o.extra?.spine||[])]);
  const neck=k.joint(spine,0,.66,0),head=k.joint(neck,0,.2,0);
  k.shape(head,o.head());o.face&&o.face(k,head);
  const legs=[],shins=[],arms=[],fores=[];
  for(const s of[-1,1]){
    const l=k.joint(body,s*.13*o.w,hipY,0,[limb(o.pants,.12*o.w,.09*o.w,o.leg)]);const sh=k.joint(l,0,-o.leg,0,[limb(o.pants,.095*o.w,.07*o.w,o.leg),limb(o.boot,.1*o.w,.09*o.w,o.leg*.35).translate(0,-o.leg*.65,0),ball(o.boot,.11*o.w,.08,.18*o.w,0,-o.leg-.0,.06)]);
    legs.push(l);shins.push(sh);
    const a=k.joint(spine,s*.33*o.w,.5,0,[ball(o.shirt,.1*o.w),limb(o.shirt,.095*o.w,.07*o.w,o.arm)]);const f=k.joint(a,0,-o.arm,0,[limb(o.shirt,.074*o.w,.06*o.w,o.arm*.75),limb(o.skin,.058*o.w,.05*o.w,o.arm*.25).translate(0,-o.arm*.75,0),ball(o.skin,.08*o.w,.095*o.w,.065*o.w,0,-o.arm-.06,0)]);
    arms.push(a);fores.push(f);
  }
  const held=k.joint(fores[1],0,-o.arm-.06,.04);held.rotation.x=1.45;
  return{g,u:{k,body,hips,spine,neck,head,legs,shins,arms,fores,held,hipY,mats:[k.skin],walk:Math.random()*6,amp:0,swingT:9,time:Math.random()*9}};
}
// walk/run cycle with bending knees and elbows, breathing, chopping, crawling, cowering
function animateHuman(u,dt,s){
  s.speed=s.speed||0;u.time+=dt;const run=clamp((s.speed-4.5)/2.5),move=clamp(s.speed/4);u.amp+=(move-u.amp)*Math.min(1,dt*9);
  u.walk+=dt*(5+s.speed*1.25)*(u.amp>.03?1:0);const a=u.amp,p=u.walk,b=Math.sin(u.time*2.2)*.5+.5,L=Math.min(1,dt*14);
  const to=(o,x,y=0,z=0)=>{o.rotation.x+=(x-o.rotation.x)*L;o.rotation.y+=(y-o.rotation.y)*L;o.rotation.z+=(z-o.rotation.z)*L};
  const leg=[],knee=[],arm=[],elbow=[],armZ=[];
  for(let i=0;i<2;i++){const ph=p+i*Math.PI,side=i?1:-1;
    leg[i]=-Math.sin(ph)*(.55+run*.35)*a;knee[i]=(Math.max(0,Math.cos(ph))*(1+run*.7)+.06)*a;
    arm[i]=Math.sin(ph)*(.5+run*.45)*a;elbow[i]=-.18-a*(.35+run*.9)-b*.03;armZ[i]=side*(.09+b*.025);}
  let lean=a*(.07+run*.2),twist=Math.sin(p)*.13*a,drop=-Math.abs(Math.cos(p))*(.05+run*.04)*a+a*.04,hx=-lean*.6,hy=Math.sin(u.time*.7)*.18*(1-a);
  if(s.swing>(u.last||0)+.05)u.swingT=0;u.last=s.swing;u.swingT+=dt/.45;
  if(u.swingT<1){const t=u.swingT,wind=t<.32?ease(t/.32):1,hit=clamp((t-.32)/.2),back=ease(clamp((t-.6)/.4));
    const x=(-2.7*wind+3.4*ease(hit))*(1-back);arm[1]=x;elbow[1]=(-1.5*wind*(1-hit)-.15)*(1-back)+elbow[1]*back;arm[0]=x*.45;
    twist=(-.55*wind+1.05*ease(hit))*(1-back);lean+=(-.14*wind+.5*ease(hit))*(1-back);drop-=.09*hit*(1-back)}
  if(s.aim){arm[0]=arm[1]=-1.5;elbow[0]=-.1;elbow[1]=-.05;armZ[0]=.25;armZ[1]=-.05;twist=.1}
  if(s.scared){const q=Math.sin(u.time*23)*.02;leg[0]=leg[1]=-1.25;knee[0]=knee[1]=2.2;drop=-u.hipY*.52;lean=.45;arm[0]=-2.1+q;arm[1]=-2.1-q;elbow[0]=elbow[1]=-1.5;armZ[0]=.35;armZ[1]=-.35;hx=.35;hy=q*6}
  if(s.cheer){arm[0]=arm[1]=-2.7+Math.sin(u.time*6)*.3;elbow[0]=elbow[1]=-.3}
  for(let i=0;i<2;i++){to(u.legs[i],leg[i]);to(u.shins[i],knee[i]);to(u.arms[i],arm[i],0,armZ[i]);to(u.fores[i],elbow[i])}
  to(u.spine,lean+b*.015,twist);to(u.hips,0,-twist*.5);to(u.head,hx,hy-twist*.6);
  u.hips.position.y=u.hipY+drop;u.legs[0].position.y=u.legs[1].position.y=u.hipY+drop;
  // knocked down: tip over and crawl
  const down=s.down?1:0;u.down=(u.down||0)+(down-(u.down||0))*Math.min(1,dt*6);
  u.body.rotation.x=u.down*1.45;u.body.position.y=u.down*.3;u.body.position.z=-u.down*.8;
  if(s.down){const c=Math.sin(u.time*3);u.arms[0].rotation.x=-2.6+c*.35;u.arms[1].rotation.x=-2.6-c*.35;u.shins[0].rotation.x=.3+c*.3;u.head.rotation.x=-.7}
}
const eyesHuman=(c,y,z)=>[ball(c,.026,.032,.02,-.075,y,z),ball(c,.026,.032,.02,.075,y,z)];

export function camper(color){
  const coat=new THREE.Color(color),dark=coat.clone().multiplyScalar(.6);
  const r=human({w:1,leg:.42,arm:.36,shirt:coat,pants:0x2c3242,boot:0x231a14,skin:0xd8a078,belt:0x3a2a1c,
    head:()=>[ball(0xd8a078,.2,.23,.2),ball(0x3a2618,.215,.16,.215,0,.09,-.02),ball(dark,.23,.13,.23,0,.14,-.01),torus(coat,.215,.035,0,.11,0,Math.PI/2),ball(coat,.07,.07,.07,0,.28,0),
      ball(0xd8a078,.035,.045,.045,0,-.02,.2),...eyesHuman(0x16161c,.03,.185),box(0x8a4a3a,.08,.016,.02,0,-.1,.18),ball(0xd8a078,.035,.055,.035,-.2,0,0),ball(0xd8a078,.035,.055,.035,.2,0,0)],
    extra:{spine:[ball(0x6b4a30,.2,.25,.14,0,.3,-.24),box(0x4a3320,.26,.12,.08,0,.22,-.37),lathe(0x55402c,[[.055,0],[.055,.34]],8).rotateZ(Math.PI/2).translate(.17,.58,-.24),
      torus(dark,.14,.045,0,.62,.01,Math.PI/2),box(dark,.03,.5,.02,0,.3,.185),box(0x3a2a1c,.05,.55,.03,-.15,.34,.165,0,0,-.25),box(0x3a2a1c,.05,.55,.03,.15,.34,.165,0,0,.25)]}});
  r.u.animate=(dt,s)=>animateHuman(r.u,dt,s);return r;
}
export function kid(i){
  const c=[0xe5c04a,0x6fbf8f,0xd97b9b,0x7ba6e0][i];
  const r=human({w:.72,leg:.25,arm:.23,shirt:c,pants:0x2c2a33,boot:0x40302a,skin:0xe6b592,belt:0x5a3a22,
    head:()=>[ball(0xe6b592,.21,.22,.2),ball([0x5a3a22,0x1c1410,0xa86a30,0x3a2618][i],.23,.17,.22,0,.09,-.03),...eyesHuman(0x16161c,.02,.19),ball(0xe6b592,.028,.03,.03,0,-.035,.2),
      ...(i%2?[ball(0x1c1410,.09,.09,.09,-.2,.1,-.1),ball(0x1c1410,.09,.09,.09,.2,.1,-.1)]:[cone(c,.2,.18,0,.26,-.02)])]});
  r.g.scale.setScalar(1.1);r.u.animate=(dt,s)=>animateHuman(r.u,dt,s);return r;
}
function hollow(){
  const rag=0x241f1d,cloak=0x3b332d,bone=0xd9d0b8;
  const r=human({w:.92,leg:.5,arm:.48,shirt:cloak,pants:rag,boot:0x17120f,skin:0x8d8a7c,belt:0x6b5a3a,
    head:()=>[ball(rag,.18,.22,.18),lathe(cloak,[[.3,-.2],[.27,.05],[.19,.24],[.05,.4],[0,.44]],12).translate(0,0,-.07),
      ball(bone,.155,.225,.06,0,-.015,.175),cone(bone,.035,.12,0,-.01,.245,Math.PI/2),box(0x1a1410,.11,.016,.02,0,-.135,.225),
      ...[-.04,0,.04].map(x=>box(0x1a1410,.01,.05,.012,x,-.135,.232)),box(0x5a4a3a,.014,.17,.012,.07,.1,.222,0,0,.5)],
    face:(k,head)=>{for(const x of[-.065,.065]){k.shape(head,[ball(0x0c0a09,.045,.035,.02,x,.045,.225)]);k.eye(head,0xffb020,.019,x,.045,.246,5)}},
    extra:{spine:[lathe(cloak,[[.46,-.55],[.34,-.2],[.25,.1],[.3,.45],[.2,.62]],12,.7),...[-.3,-.15,0,.15,.3].map((x,i)=>cone(rag,.07,.28,x,-.62,.19-Math.abs(x)*.3,Math.PI,0,4)),
      torus(0x6b5a3a,.2,.02,0,.5,.02,1.2),ball(bone,.04,.055,.03,0,.34,.23)]}});
  const{k,held}=r.u;held.rotation.x=.25;k.shape(held,[lathe(0x4a3624,[[.035,-.75],[.03,.95]],7),torus(0x8b9096,.25,.028,-.25,.95,0,0,Math.PI),cone(0x8b9096,.03,.14,-.5,.89,0,Math.PI)]);
  r.u.animate=(dt,s)=>{const u=r.u;animateHuman(u,dt,{...s,speed:s.speed*.9});const l=s.lunge;
    u.spine.rotation.x+=.22;u.head.rotation.z=Math.sin(u.time*.9)*.28+(Math.random()<.012?(Math.random()-.5)*1.2:0);u.head.rotation.x-=.15;
    if(l>0){u.arms[1].rotation.x=-2.6*l-.2;u.fores[1].rotation.x=-.3;u.arms[0].rotation.x=-1.5*l;u.spine.rotation.x+=l*.3}};
  return r;
}
// ---------- creatures ----------
function hound(){
  const k=kit(),g=new THREE.Group(),body=k.joint(g),mud=0x2b231f,dk=0x191412,moss=0x3d5030,bone=0xd8d0b8;
  const torso=k.joint(body,0,.92,0,[ball(mud,.36,.36,.5,0,.04,.28),ball(mud,.27,.27,.45,0,0,-.38),ball(moss,.3,.2,.5,0,.24,.05),
    ...[0,1,2,3,4,5,6].map(i=>cone(bone,.045,.28-Math.abs(i-3)*.03,0,.42-Math.abs(i-2)*.03,.5-i*.17,-.45)),
    ...[0,1,2].flatMap(i=>[-1,1].map(s=>torus(bone,.2,.018,s*.19,0,.3-i*.16,0,1.4,s>0?-.7:2.5)))]);
  const neck=k.joint(torso,0,.16,.66,[limb(mud,.2,.15,.28).rotateX(-2.2)]),head=k.joint(neck,0,.17,.23,[ball(mud,.23,.2,.24),ball(mud,.13,.09,.27,0,-.02,.25),ball(dk,.07,.05,.05,0,.02,.51),
    cone(mud,.085,.3,-.14,.22,-.05,-.35,.3),cone(mud,.085,.3,.14,.22,-.05,-.35,-.3),...[-.08,-.04,0,.04,.08].map(x=>cone(bone,.018,.09,x,-.09,.45,Math.PI)),cone(bone,.028,.14,-.11,-.1,.38,Math.PI),cone(bone,.028,.14,.11,-.1,.38,Math.PI)]);
  for(const x of[-.1,.1])k.eye(head,0xff2414,.038,x,.07,.19,6);
  const jaw=k.joint(head,0,-.11,.08,[ball(dk,.11,.045,.24,0,-.02,.17),...[-.07,-.02,.03,.07].map(x=>cone(bone,.016,.08,x,.03,.35))]);
  const tail=[k.joint(torso,0,.1,-.74,[limb(mud,.09,.06,.3).rotateX(1.9)])];tail.push(k.joint(tail[0],0,-.1,-.28,[limb(mud,.06,.02,.3).rotateX(1.9)]));
  const legs=[];for(const[x,z]of[[-.26,.55],[.26,.55],[-.22,-.55],[.22,-.55]]){
    const up=k.joint(torso,x,-.05,z,[ball(mud,.13,.17,.15),limb(mud,.12,.07,.38)]),lo=k.joint(up,0,-.38,0,[limb(mud,.07,.045,.42),ball(dk,.09,.06,.13,0,-.45,.05),...[-.05,0,.05].map(c=>cone(bone,.015,.09,c,-.47,.17,Math.PI/2))]);legs.push({up,lo,z})}
  const u={body,mats:[k.skin],walk:0,time:Math.random()*9,amp:0};
  u.animate=(dt,s)=>{u.time+=dt;u.amp+=(clamp(s.speed/3)-u.amp)*Math.min(1,dt*8);u.walk+=dt*(4+s.speed*1.8);const a=u.amp,p=u.walk,l=s.lunge;
    legs.forEach((o,i)=>{const ph=p+[0,.6,Math.PI,Math.PI+.6][i],front=o.z>0;o.up.rotation.x=(front?-.1:.35)-Math.sin(ph)*.75*a-l*(front?1.1:-.5);
      o.lo.rotation.x=front?.12+Math.max(0,Math.cos(ph))*1.1*a:-.65-Math.max(0,Math.cos(ph))*.8*a});
    torso.position.y=.92+Math.abs(Math.sin(p))*.09*a+Math.sin(u.time*2)*.012+l*.18;torso.rotation.x=Math.sin(p+.8)*.11*a-l*.3;
    neck.rotation.x=(1-a)*(.35+Math.sin(u.time*1.3)*.08)-l*.5;head.rotation.y=Math.sin(u.time*.8)*.3*(1-a);
    jaw.rotation.x=.14+Math.max(0,Math.sin(u.time*3))*.1+l*.75;tail.forEach((t,i)=>{t.rotation.y=Math.sin(u.time*4-i)*.35;t.rotation.x=a*.35})};
  g.scale.setScalar(1.12);g.userData=u;return g;
}
function rootling(){
  const k=kit(),g=new THREE.Group(),body=k.joint(g),bark=0x5c4330,dk=0x2e2118,leaf=0x3f5c2c,sharp=0xc9b27e;
  const torso=k.joint(body,0,.5,0,[lathe(bark,[[0,-.08],[.3,0],[.36,.2],[.27,.44],[.33,.7],[.24,.86],[0,.9]],9),
    ...[0,1,2,3,4].map(i=>torus(dk,.3,.022,0,.12+i*.15,0,Math.PI/2+(i%2?.12:-.1))),ball(0x0d0906,.15,.08,.05,0,.38,.3),...[-.1,-.035,.035,.1].map((x,i)=>cone(sharp,.028,.1,x,.44-(i%2)*.12,.33,i%2?0:Math.PI)),
    ball(leaf,.1,.06,.1,-.3,.66,-.1),ball(leaf,.13,.08,.13,.24,.78,-.15)]);
  const head=k.joint(torso,0,.82,0,[ball(bark,.26,.22,.24,0,.08,0),ball(leaf,.2,.1,.2,0,.28,-.04),...[0,1,2,3,4,5,6].flatMap(i=>{const a=i*.9,x=Math.cos(a)*.18,z=Math.sin(a)*.16;return[cone(dk,.04,.45,x,.42,z,Math.sin(a)*.6,-Math.cos(a)*.6,5),cone(dk,.018,.2,x*1.9,.52,z*1.9,Math.sin(a)*1.3,-Math.cos(a)*1.3,4)]})]);
  for(const x of[-.1,.1]){k.shape(head,[ball(0x0d0906,.07,.05,.03,x,.1,.22)]);k.eye(head,0xff6a1f,.033,x,.1,.24,6)}
  const arms=[-1,1].map(s=>{const a=k.joint(torso,s*.32,.62,0,[limb(bark,.085,.055,.36)]),f=k.joint(a,0,-.36,0,[limb(bark,.055,.03,.34),...[-.6,0,.6].map(r=>limb(dk,.028,.006,.22).rotateZ(r).translate(0,-.34,0))]);return{a,f,s}});
  const legs=[-1,1].map(s=>k.joint(body,s*.17,.52,0,[limb(bark,.13,.08,.3),limb(bark,.085,.06,.18).translate(0,-.3,.02),...[-.7,0,.7].map(r=>limb(dk,.05,.012,.2).rotateX(-1.35).rotateY(r).translate(0,-.47,0))]));
  const u={body,mats:[k.skin],walk:0,time:Math.random()*9,amp:0};
  u.animate=(dt,s)=>{u.time+=dt;u.amp+=(clamp(s.speed/2)-u.amp)*Math.min(1,dt*8);u.walk+=dt*(4+s.speed*2.4);const a=u.amp,p=u.walk,l=s.lunge,tw=Math.sin(u.time*17)*.02;
    legs.forEach((o,i)=>o.rotation.x=-Math.sin(p+i*Math.PI)*.8*a);torso.rotation.z=Math.sin(p)*.2*a+tw;torso.rotation.x=.18*a+l*.45;torso.position.y=.5+Math.abs(Math.cos(p))*.07*a;
    head.rotation.z=-Math.sin(p)*.15*a+Math.sin(u.time*1.7)*.12;head.rotation.y=Math.sin(u.time*.9)*.4*(1-a);
    arms.forEach((o,i)=>{o.a.rotation.x=Math.sin(p+i*Math.PI)*.7*a-l*2.5;o.a.rotation.z=o.s*(.35+Math.sin(u.time*3+i)*.1+l*.4);o.f.rotation.x=-.4-l*.6+Math.sin(u.time*5+i*2)*.15})};
  g.userData=u;return g;
}
function moth(){
  const k=kit(),g=new THREE.Group(),body=k.joint(g),fur=0x6f6180,dk=0x2a2136,pale=0xd8c9a4;
  const core=k.joint(body,0,2,0,[ball(fur,.27,.27,.3,0,0,.08),...Array.from({length:26},(_,i)=>{const a=i*2.4,y=1-i/13;const r=Math.sqrt(Math.max(0,1-y*y));return cone(pale,.028,.12,Math.cos(a)*r*.26,y*.26,.14+Math.sin(a)*r*.1,Math.sin(a)*r,-Math.cos(a)*r,4)}),
    ball(dk,.2,.18,.2,0,.03,.4),cone(dk,.035,.22,-.06,-.12,.56,2.3),cone(dk,.035,.22,.06,-.12,.56,2.3)]);
  for(const s of[-1,1]){k.eye(core,0xc77bff,.085,s*.13,.08,.52,3.5);k.shape(core,[torus(pale,.3,.012,s*.14,.32,.5,0,1.6,s>0?.3:1.2),...[0,1,2,3].map(i=>box(pale,.09,.008,.008,s*(.2+i*.07),.55+i*.02,.5,0,0,s*.5))])}
  const abdomen=k.joint(core,0,-.02,-.2,[0,1,2,3].map(i=>ball(i%2?dk:fur,.2-i*.033,.19-i*.033,.16,0,-i*.02,-.14-i*.17)));
  const legs=[];for(const s of[-1,1])for(let i=0;i<3;i++){const a=k.joint(core,s*.14,-.16,.3-i*.2,[limb(dk,.03,.018,.26).rotateZ(s*.8)]),b=k.joint(a,s*.19,-.18,0,[limb(dk,.018,.006,.24).rotateZ(-s*.3)]);legs.push({a,b,i})}
  const wing=(s,pts,col,z)=>{const w=k.joint(core,s*.16,.06,z);const sh=new THREE.Shape();sh.moveTo(0,0);for(const p of pts)sh.quadraticCurveTo(...p);
    const geo=paint(new THREE.ShapeGeometry(sh,8).rotateX(Math.PI/2).scale(s,1,1),col);k.shape(w,[geo,...[[1.3,.3],[1.2,-.12],[.8,-.4]].map(([x,y])=>box(dk,Math.hypot(x,y)*.8,.012,.022,s*x*.4,.006,y*.4,0,s>0?-Math.atan2(y,x):Math.PI+Math.atan2(y,x),0))]);
    k.eye(w,0xd9a2ff,.07,s*1.05,.02,.12,1.6);return{w,s}};
  const front=[-1,1].map(s=>wing(s,[[.5,.9,1.5,.75],[2.1,.6,1.75,.05],[1.5,-.05,1.3,-.25],[.6,-.3,0,-.1]],0x5d4d78,.12)),rear=[-1,1].map(s=>wing(s,[[.7,0,1.15,-.45],[1.25,-.95,.75,-1],[.3,-1,0,-.25]],0x43355a,-.08));
  const u={body,mats:[k.skin],time:Math.random()*9};
  u.animate=(dt,s)=>{u.time+=dt;const t=u.time,l=s.lunge,f=Math.sin(t*14);
    front.forEach(o=>{o.w.rotation.z=o.s*f*.75;o.w.rotation.x=Math.cos(t*14)*.18});rear.forEach(o=>o.w.rotation.z=o.s*Math.sin(t*14-.7)*.6);
    core.position.y=2+Math.sin(t*3)*.3-f*.07-l*.9;core.rotation.x=Math.sin(t*2)*.08+l*.5+clamp(s.speed/6)*.2;core.rotation.z=Math.sin(t*1.6)*.15;
    abdomen.rotation.x=Math.sin(t*5)*.18-l*.6;legs.forEach(o=>{o.a.rotation.x=Math.sin(t*6+o.i)*.25-l*.9;o.b.rotation.x=Math.sin(t*7+o.i*2)*.3})};
  g.userData=u;return g;
}
function stilt(){
  const k=kit(),g=new THREE.Group(),body=k.joint(g),hide=0x131117,hi=0x25222b,bone=0xcfc6ae;
  const torso=k.joint(body,0,4.35,0,[lathe(hide,[[0,-.5],[.2,-.35],[.16,0],[.42,.5],[.46,.85],[.22,1.15],[0,1.2]],10,.6),
    ...[0,1,2,3,4].flatMap(i=>[-1,1].map(s=>torus(bone,.33-Math.abs(i-2.5)*.02,.022,s*.02,.3+i*.15,.03,Math.PI/2,1.9,s>0?.2:1.05))),...[0,1,2,3,4,5,6].map(i=>ball(bone,.05,.06,.05,0,-.35+i*.23,-.2-Math.sin(i*.5)*.08))]);
  const neck=[k.joint(torso,0,1.1,0,[limb(hide,.11,.09,.55).rotateX(2.75)])];neck.push(k.joint(neck[0],0,.5,.2,[limb(hide,.09,.08,.55).rotateX(2.5),ball(bone,.11)]));
  const head=k.joint(neck[1],0,.45,.33,[cone(bone,.56,.5,0,.95,0,0,0,7),torus(bone,.42,.045,0,.72,0,Math.PI/2),torus(bone,.4,.05,0,-.14,0,Math.PI/2),ball(hi,.42,.08,.42,0,-.2,0),
    ...[0,1,2,3,4,5,6,7].map(i=>{const a=i*TAU/8+.4;return box(bone,.045,.9,.045,Math.cos(a)*.39,.29,Math.sin(a)*.39,0,0,Math.cos(a)*.05)}),...[-.25,0,.25].map((x,i)=>cone(bone,.035,.3+(i%2)*.15,x,-.36,.3,Math.PI))]);
  const heart=k.joint(head,0,.28,0);k.eye(heart,0xbfffe8,.17,0,0,0,6);for(const x of[-.09,.09])k.shape(heart,[ball(0x04100c,.04,.065,.02,x,.02,.16)]);k.shape(heart,[box(0x04100c,.16,.025,.02,0,-.09,.15)]);
  const lamp=new THREE.PointLight(0x9fffe0,9,12,1.4);lamp.position.set(0,.3,.3);head.add(lamp);
  const legs=[];for(const[x,z]of[[-1,1],[1,1],[-1,-1],[1,-1]]){const root=k.joint(torso,x*.14,-.35,z*.12);root.rotation.y=Math.atan2(x,z*1.3);
    const up=k.joint(root,0,0,0,[limb(hide,.11,.07,2.15),ball(bone,.085,.1,.085,0,-2.15,0)]),lo=k.joint(up,0,-2.15,0,[limb(hide,.07,.025,2.55),cone(bone,.05,.35,0,-2.65,0,Math.PI)]);legs.push({up,lo})}
  const arms=[-1,1].map(s=>{const a=k.joint(torso,s*.42,.85,0,[ball(hi,.13),limb(hide,.085,.055,1.45)]),f=k.joint(a,0,-1.45,0,[ball(bone,.065),limb(hide,.055,.04,1.4)]),h=k.joint(f,0,-1.42,0,[ball(hide,.09,.11,.05),...[-.45,-.15,.15,.45].flatMap(r=>[limb(hide,.028,.02,.34).rotateZ(r).translate(0,-.03,0),cone(bone,.02,.3,Math.sin(r)*.46,-.5,.02,Math.PI,-r*.6)])]);return{a,f,h,s}});
  const rags=[0,1,2,3,4,5,6].map(i=>k.joint(torso,Math.cos(i*.9)*.2,-.2,Math.sin(i*.9)*.14,[cone(hide,.07,.9+(i%3)*.35,0,-.45-(i%3)*.17,0,Math.PI,0,4)]));
  const u={body,mats:[k.skin],walk:0,time:Math.random()*9,amp:0};
  u.animate=(dt,s)=>{u.time+=dt;u.amp+=(clamp(s.speed/2)-u.amp)*Math.min(1,dt*4);u.walk+=dt*(1.6+s.speed*.9)*(u.amp>.05?1:0);const a=u.amp,p=u.walk,l=s.lunge,t=u.time;
    legs.forEach((o,i)=>{const ph=p+[0,Math.PI,Math.PI*1.5,Math.PI*.5][i],lift=Math.max(0,Math.sin(ph))*a;o.up.rotation.x=-.62-lift*.3+Math.cos(ph)*.14*a;o.lo.rotation.x=.52+lift*.55});
    torso.position.y=4.35+Math.sin(p*2)*.08*a+Math.sin(t*1.1)*.05-l*.9;torso.rotation.set(.1+a*.12+l*.6,Math.sin(t*.5)*.1,Math.sin(p)*.06*a+Math.sin(t*.7)*.025);
    neck[0].rotation.x=Math.sin(t*.9)*.08+l*.3;neck[1].rotation.z=Math.sin(t*.6)*.12;head.rotation.z=Math.sin(t*.43)*.35+(Math.random()<.01?(Math.random()-.5)*.9:0);head.rotation.x=-.1-a*.1-l*.5;
    heart.scale.setScalar(1+Math.sin(t*3)*.08+l*.4);
    arms.forEach((o,i)=>{o.a.rotation.x=Math.sin(p+i*Math.PI)*.25*a-l*2.1+Math.sin(t*.8+i)*.05;o.a.rotation.z=o.s*(.16+l*.25);o.f.rotation.x=-.2-l*.5;o.h.rotation.x=Math.sin(t*2.3+i)*.25-l*.6});
    rags.forEach((r,i)=>{r.rotation.x=Math.sin(t*1.8+i)*.12+a*.3;r.rotation.z=Math.sin(t*1.4+i*2)*.1})};
  g.scale.setScalar(1.12);g.userData=u;return g;
}
export function creature(kind){
  if(kind==='hollow'){const r=hollow();r.g.userData=r.u;return r.g}
  return({hound,rootling,moth,stilt})[kind]();
}
