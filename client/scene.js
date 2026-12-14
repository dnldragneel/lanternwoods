import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {lib} from './assets.js';
import * as rigs from './rigs.js';
import {MAP,COLORS,SHRINE_COST,BENCH,REVEAL,rng,lightRadius} from './sim.js';

const V=THREE.Vector3;
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.9,flatShading:true,...o});
const glow=(color,i=2)=>new THREE.MeshStandardMaterial({color:0x000000,emissive:color,emissiveIntensity:i});
function mesh(geo,m,x=0,y=0,z=0,parent){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;parent&&parent.add(o);return o}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),cyl=(a,b,h,s=7)=>new THREE.CylinderGeometry(a,b,h,s),ico=(r,d=0)=>new THREE.IcosahedronGeometry(r,d),cone=(r,h,s=7)=>new THREE.ConeGeometry(r,h,s);
function dotTexture(soft){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(soft?.5:.25,'rgba(255,255,255,'+(soft?.35:.9)+')');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}
function paint(geo,hex){const c=new THREE.Color(hex),n=geo.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(a,i*3);geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo}

export function createScene(canvas,world,high){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:high,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,high?1.6:1));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=high;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x8fa8a0,.02);scene.background=new THREE.Color(0x8fa8a0);
  const camera=new THREE.PerspectiveCamera(72,1,.08,300);
  let composer=null,bloom=null;
  if(high){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.7,.6,.8);composer.addPass(bloom);composer.addPass(new OutputPass())}
  const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);composer&&composer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.fov=innerWidth<innerHeight?82:72;camera.updateProjectionMatrix()};
  addEventListener('resize',resize);resize();
  const hemi=new THREE.HemisphereLight(0xbfd8ff,0x39452c,1.2);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff0d0,1.6);sun.position.set(20,40,10);scene.add(sun);
  // premium models: merged, vertex coloured, glowing parts kept separate
  const glowMat=new THREE.MeshBasicMaterial({vertexColors:true});glowMat.color.setScalar(2.4);
  const geoOf=list=>list.length?mergeGeometries(list.map(p=>p.geo)):null;
  function add(parent,parts,m,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);parent&&parent.add(g);
    for(const[list,mm]of[[parts.filter(p=>!p.glow),m||vc],[parts.filter(p=>p.glow),glowMat]]){const geo=geoOf(list);if(!geo)continue;const o=new THREE.Mesh(geo,mm);o.castShadow=mm!==glowMat;o.receiveShadow=true;g.add(o)}return g}
  const vc=mat(0xffffff,{vertexColors:true});
  const model=(name,parent,x,y,z,filter)=>lib[name]?add(parent,filter?lib[name].filter(filter):lib[name],null,x,y,z):null;
  const r=rng(world.seed+7),dot=dotTexture(false),soft=dotTexture(true);

  // ground with mottled vertex colours
  {const g=new THREE.PlaneGeometry(MAP*2+60,MAP*2+60,150,150);g.rotateX(-Math.PI/2);const p=g.attributes.position,col=[],a=new THREE.Color(0x3c5a34),b=new THREE.Color(0x58693a),d=new THREE.Color(0x6b5436),c=new THREE.Color();
   for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),n=Math.sin(x*.13)*Math.cos(z*.11)+Math.sin((x+z)*.31)*.5;c.copy(a).lerp(b,Math.max(0,Math.min(1,n*.6+r()*.5)));
     const camp=Math.max(0,1-Math.hypot(x,z)/11);c.lerp(d,Math.min(1,camp*1.7));c.offsetHSL(0,0,(r()-.5)*.035);col.push(c.r,c.g,c.b);p.setY(i,(r()-.5)*.14-.04)}
   g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();const m=mesh(g,mat(0xffffff,{vertexColors:true}),0,0,0,scene);m.castShadow=false;m.receiveShadow=true}

  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new V(),P=new V(),UP=new V(0,1,0);
  const put=(im,i,x,y,z,rot,s,tall=1)=>{M.compose(P.set(x,y,z),Q.setFromAxisAngle(UP,rot),S.set(s,s*tall,s));im.setMatrixAt(i,M)};
  const inst=(geo,m,n,shadow)=>{const im=new THREE.InstancedMesh(geo,m,n);im.castShadow=shadow&&high;im.receiveShadow=true;scene.add(im);return im};
  // pines
  const treeGeo=mergeGeometries([paint(cyl(.2,.34,2.2).translate(0,1.1,0),0x4a3524),paint(cone(1.7,2.4).translate(0,2.6,0),0x1f4a35),paint(cone(1.35,2.1).translate(0,3.8,0),0x27573b),paint(cone(.9,1.8).translate(0,4.95,0),0x316642)].map(g=>g.index?g.toNonIndexed():g));
  const vmat=vc,pineGeo=lib.pine?geoOf(lib.pine):treeGeo;
  const trees=inst(pineGeo,vmat,world.trees.length,true),stumps=inst(cyl(.3,.38,.5).translate(0,.25,0),mat(0x8a6a42),world.trees.length);
  const gone=new Set(),TALL=1.75;
  const setTree=(i,cut)=>{const t=world.trees[i];put(trees,i,t.x,0,t.z,t.rot,cut?0:t.s,TALL);put(stumps,i,t.x,0,t.z,t.rot,cut?t.s:0);trees.instanceMatrix.needsUpdate=stumps.instanceMatrix.needsUpdate=true};
  world.trees.forEach((_,i)=>setTree(i,false));
  // boundary wall of dark trees
  {const n=520,im=inst(pineGeo,vmat,n);for(let i=0;i<n;i++){const side=i%4,t=r()*2-1,d=MAP+3+r()*22,x=side<2?t*(MAP+20):(side===2?d:-d),z=side<2?(side?d:-d):t*(MAP+20);put(im,i,x,0,z,r()*6,1.4+r(),TALL)}}
  // ground details
  const scatter=(geo,m,n,y,s0,s1)=>{const im=inst(geo,m,n);for(let i=0;i<n;i++){let x,z;do{x=(r()*2-1)*MAP;z=(r()*2-1)*MAP}while(Math.hypot(x,z)<6);put(im,i,x,y,z,r()*6,s0+r()*(s1-s0))}return im};
  scatter(mergeGeometries([0,1,2,3].map(i=>cone(.05,.5,3).translate(Math.cos(i*1.7)*.14,.2,Math.sin(i*1.7)*.14))),mat(0x6f8f48),high?3200:900,0,.6,1.5);
  scatter(lib.rock?geoOf(lib.rock.filter(p=>!p.glow)):ico(.55),lib.rock?vc:mat(0x6d7270),180,0,.3,.9);
  scatter(cyl(.04,.06,.25).translate(0,.12,0),mat(0xd8d2b8),160,0,.6,1.4);
  {const n=160,cap=new THREE.SphereGeometry(.14,7,4,0,6.3,0,1.6),im=inst(cap,glow(0x46e0c0,1.3),n),stem=inst(cyl(.03,.04,.22),mat(0xcfe8da),n);
   for(let i=0;i<n;i++){const t=world.trees[i*2%world.trees.length],a=r()*6.3,x=t.x+Math.cos(a)*(.7*t.s),z=t.z+Math.sin(a)*(.7*t.s),s=.5+r();put(im,i,x,.22*s,z,0,s);put(stem,i,x,.11*s,z,0,s)}}
  {const n=40,im=inst(lib.log?geoOf(lib.log).scale(2,1.6,1.6):cyl(.32,.4,3).rotateZ(Math.PI/2),lib.log?vc:mat(0x54402c),n,true);for(let i=0;i<n;i++){const a=r()*6.3,d=14+r()*(MAP-20);put(im,i,Math.cos(a)*d,lib.log?0:.3,Math.sin(a)*d,r()*6,.7+r())}}
  // berry bushes
  const bushes=world.bushes.map(b=>{const g=new THREE.Group();g.position.set(b.x,0,b.z);scene.add(g);const berries=new THREE.Group();g.add(berries);
    if(lib.berry_bush){model('berry_bush',g,0,0,0,p=>p.id!=='d64b62');const red=new THREE.Mesh(geoOf(lib.berry_bush.filter(p=>p.id==='d64b62')),new THREE.MeshStandardMaterial({color:0x200006,emissive:0xd6203c,emissiveIntensity:.7}));berries.add(red)}
    else{for(let i=0;i<3;i++)mesh(ico(.55,1),mat(0x2f6b3a),Math.cos(i*2.1)*.35,.4,Math.sin(i*2.1)*.35,g);for(let i=0;i<9;i++){const a=r()*6.3;mesh(ico(.09),glow(0xff3b5c,.8),Math.cos(a)*.7,.35+r()*.55,Math.sin(a)*.7,berries)}}
    return berries});

  const rockMeshes=world.rocks.map(o=>{const g=new THREE.Group();g.position.set(o.x,0,o.z);g.scale.setScalar(o.s);if(model('rock',g)){scene.add(g);return g}mesh(ico(.75),mat(0x848a92),0,.45,0,g);mesh(ico(.42),mat(0x6e747d),.65,.25,.3,g);mesh(ico(.16),glow(0x9fc8ff,.6),-.2,.95,.25,g);scene.add(g);return g});
  {const g=new THREE.Group();g.position.set(BENCH.x,0,BENCH.z);g.rotation.y=.6;scene.add(g);if(!model('bench',g)){mesh(box(2,.18,1),mat(0x9a7245),0,.95,0,g);for(const x of[-.85,.85])for(const z of[-.35,.35])mesh(box(.15,.9,.15),mat(0x5a3f28),x,.45,z,g);
   mesh(box(.5,.18,.25),mat(0x9aa0a8,{metalness:.6}),-.4,1.13,0,g);mesh(box(.08,.08,.6),mat(0x6b4a30),.4,1.1,0,g);mesh(box(.14,.3,.14),glow(0xffc76b,2),.8,1.2,-.3,g)}}
  // flames
  function flames(parent,n,color,size,rise,spread){const pos=new Float32Array(n*3),life=new Float32Array(n);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const pts=new THREE.Points(g,new THREE.PointsMaterial({map:dot,color,size,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));pts.frustumCulled=false;parent.add(pts);
    for(let i=0;i<n;i++)life[i]=Math.random();
    return{pts,update(dt,k){pts.visible=k>0;for(let i=0;i<n;i++){life[i]+=dt*(1.1+(i%5)*.15);if(life[i]>1){life[i]=0;pos[i*3]=(Math.random()-.5)*spread*k;pos[i*3+1]=0;pos[i*3+2]=(Math.random()-.5)*spread*k}
      pos[i*3]*=1-dt;pos[i*3+2]*=1-dt;pos[i*3+1]+=dt*rise*k}g.attributes.position.needsUpdate=true}}}
  // the Great Lantern (camp fire in an iron cage)
  const camp=new THREE.Group();scene.add(camp);
  if(lib.great_lantern){model('great_lantern',camp,0,0,0,p=>!p.glow);for(let i=0;i<10;i++){const a=i/10*6.283;model('rock',camp,Math.cos(a)*2.1,0,Math.sin(a)*2.1,p=>!p.glow)?.scale.setScalar(.4)}}
  else{
  mesh(cyl(1.5,1.8,.4,10),mat(0x55585a),0,.2,0,camp);
  for(let i=0;i<10;i++){const a=i/10*6.283;mesh(ico(.34),mat(0x777b78),Math.cos(a)*1.9,.2,Math.sin(a)*1.9,camp)}
  for(let i=0;i<4;i++){const a=i*1.571+.785;mesh(box(.14,3.2,.14),mat(0x222428,{metalness:.6}),Math.cos(a)*1.15,1.9,Math.sin(a)*1.15,camp)}
  mesh(cone(1.75,.9,4).rotateY(.785),mat(0x2b2d31,{metalness:.6}),0,3.9,0,camp);
  }
  for(let i=0;i<5;i++){const l=mesh(cyl(.13,.13,1.5),mat(0x3b2a1c),0,.55,0,camp);l.rotation.set(1.2,i*1.256,0,'YXZ')}
  const fireA=flames(camp,90,0xff7a1c,1.15,2.6,1.4),fireB=flames(camp,40,0xffd66b,.7,2,.7),embers=flames(camp,40,0xff9a3c,.14,5,1.6);
  fireA.pts.position.y=fireB.pts.position.y=embers.pts.position.y=.7;
  const fireLight=new THREE.PointLight(0xff9b45,60,40,1.4);fireLight.position.set(0,2.6,0);scene.add(fireLight);
  if(high){fireLight.castShadow=true;fireLight.shadow.mapSize.set(512,512);fireLight.shadow.bias=-.004}
  const ring=new THREE.Mesh(new THREE.RingGeometry(.985,1,96).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffa94d,transparent:true,opacity:.18,depthWrite:false}));ring.position.y=.12;scene.add(ring);
  // tents around camp
  for(const a of[.6,2.7,4.6]){const t=new THREE.Group();t.position.set(Math.cos(a)*7.5,0,Math.sin(a)*7.5);t.lookAt(0,0,0);scene.add(t);if(model('tent',t))continue;mesh(cone(1.8,1.9,4).rotateY(.785),mat(0x7d5a44),0,.95,0,t);mesh(box(.7,.9,.1),mat(0x15110e),0,.45,1.2,t)}
  // shrines
  const shrines=world.shrines.map(s=>{const g=new THREE.Group();g.position.set(s.x,0,s.z);if(!model('shrine',g)){mesh(cyl(2.6,3,.3,8),mat(0x646a66),0,.15,0,g);
    for(let i=0;i<5;i++){const a=i*1.2566,m=mesh(box(.55,2.6+(i%2),.4),mat(0x7a807c),Math.cos(a)*2.5,1.4,Math.sin(a)*2.5,g);m.rotation.y=-a;m.rotation.z=(r()-.5)*.2;mesh(box(.1,.5,.45),glow(0x7df0ff,.7),0,.5,0,m)}
    mesh(cyl(.9,.5,1,8),mat(0x50545a),0,.8,0,g)}const f=flames(g,60,0x5ad8ff,.9,3,1);f.pts.position.y=1.4;
    const beam=new THREE.Mesh(cyl(.35,.9,70,8),new THREE.MeshBasicMaterial({color:0x6adfff,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));beam.position.y=36;g.add(beam);
    const l=new THREE.PointLight(0x6adfff,0,26,1.4);l.position.y=3;g.add(l);scene.add(g);return{f,beam,l}});

  // ground mist, fireflies, stars, moon
  const mists=[];for(let i=0;i<(high?70:30);i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:soft,color:0xaebfd0,transparent:true,opacity:.08,depthWrite:false}));
    s.userData={ox:(r()-.5)*60,oz:(r()-.5)*60,p:r()*6};const k=9+r()*10;s.scale.set(k,k*.4,1);scene.add(s);mists.push(s)}
  const cloud=(n,rx,y0,y1,color,size,fog)=>{const a=new Float32Array(n*3);for(let i=0;i<n;i++){a.set([(r()-.5)*rx,y0+r()*(y1-y0),(r()-.5)*rx],i*3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));
    const p=new THREE.Points(g,new THREE.PointsMaterial({map:dot,color,size,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog}));p.frustumCulled=false;scene.add(p);return p};
  const flies=cloud(220,70,.3,3,0xd8ff7a,.22,true),stars=cloud(500,240,60,110,0xdfe8ff,.9,false);
  const moon=new THREE.Mesh(new THREE.SphereGeometry(5,20,16),new THREE.MeshBasicMaterial({color:0xe8efff,fog:false}));scene.add(moon);

  // ---- characters ----
  function camper(c){const{g,u}=rigs.camper(COLORS[c]);const l=new THREE.PointLight(0xffd29a,0,9,1.5);l.position.set(0,2.2,.6);g.add(l);u.light=l;g.userData=u;scene.add(g);return g}
  function monster(k){const g=rigs.creature(k);scene.add(g);return g}
  function build(d){
    if(d.k==='trap'){if(!lib.trap)return trap();const t=new THREE.Group();model('trap',t);scene.add(t);return t}
    const g=new THREE.Group();g.rotation.y=d.yaw;scene.add(g);
    if(lib[d.k]){
      if(d.k==='farm'){model('farm',g,0,0,0,p=>p.id!=='c84459');g.userData.crop=lib.farm.filter(p=>p.id==='c84459').map(p=>add(g,[p]));return g}
      if(d.k==='turret'){model('turret',g,0,0,0,p=>p.c.y<.8);const h=new THREE.Group();h.position.y=1.1;g.add(h);model('turret',h,0,-1.1,0,p=>p.c.y>=.8);g.userData.head=h;return g}
      model(d.k,g);if(d.k==='post'){const l=new THREE.PointLight(0xffb057,22,14,1.4);l.position.y=2.8;g.add(l);mesh(new THREE.RingGeometry(5.4,5.5,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffa94d,transparent:true,opacity:.12,depthWrite:false}),0,.12,0,g)}return g}
    if(d.k==='wall'){for(let i=-2;i<=2;i++){mesh(cyl(.24,.26,1.7),mat(0x6d4c2f),i*.48,.85,0,g);mesh(cone(.24,.4),mat(0xb18a58),i*.48,1.9,0,g)}mesh(box(2.4,.16,.14),mat(0x3b2a1c),0,1.1,.26,g)}
    else if(d.k==='post'){mesh(cyl(.09,.13,2.6),mat(0x3b2a1c),0,1.3,0,g);mesh(box(.42,.5,.42),glow(0xffbd5c,2.2),0,2.8,0,g);mesh(cone(.45,.3,4),mat(0x2b2d31),0,3.2,0,g);
      const l=new THREE.PointLight(0xffb057,22,14,1.4);l.position.y=2.8;g.add(l);mesh(new THREE.RingGeometry(5.4,5.5,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffa94d,transparent:true,opacity:.15,depthWrite:false}),0,.12,0,g)}
    else if(d.k==='farm'){mesh(box(2,.2,2),mat(0x4a3322),0,.1,0,g);const crop=new THREE.Group();g.add(crop);g.userData.crop=[];for(let i=0;i<5;i++){const x=(i%3-1)*.6,z=(i/3|0)*.8-.4;mesh(cone(.2,.5,5),mat(0x4f8a3a),x,.45,z,crop);const b=mesh(ico(.14),glow(0xff3b5c,1),x,.75,z,crop);g.userData.crop.push(b)}}
    else{mesh(cyl(.7,.85,.6,8),mat(0x646a66),0,.3,0,g);const h=new THREE.Group();h.position.y=1.1;g.add(h);mesh(ico(.45),mat(0x3f6b34),0,0,0,h);for(let i=0;i<8;i++){const a=i*.785,s=mesh(cone(.08,.6,4),mat(0xd8cfa8),Math.cos(a)*.55,0,Math.sin(a)*.55,h);s.rotation.z=-Math.PI/2;s.rotation.y=-a}mesh(ico(.14),glow(0xb6ff5a,3),0,.4,.2,h);g.userData.head=h}
    return g}
  function trap(){const g=new THREE.Group();mesh(cyl(1,1,.08,10),mat(0x4a3826),0,.05,0,g);for(let i=0;i<9;i++){const a=i*.7,d=i?.65:0;mesh(cone(.11,.55,5),mat(0xc7b08a),Math.cos(a)*d,.33,Math.sin(a)*d,g)}scene.add(g);return g}

  // crates, hiding tents and notes
  const crates=world.crates.map(c=>{const g=new THREE.Group();g.position.set(c.x,0,c.z);g.rotation.y=c.rot;mesh(box(1,.75,.8),mat(0x6b4a2c),0,.38,0,g);for(const x of[-.36,.36])mesh(box(.1,.8,.86),mat(0x2b2d31,{metalness:.5}),x,.38,0,g);mesh(box(.16,.16,.05),glow(0xffd27a,1.6),0,.55,.43,g);
    const lid=mesh(box(1.04,.14,.84),mat(0x7d5833),0,.82,0,g);scene.add(g);return{g,lid}});
  for(const h of world.hides){const g=new THREE.Group();g.position.set(h.x,0,h.z);g.rotation.y=h.rot;scene.add(g);if(!model('tent',g)){mesh(cone(1.8,1.9,4).rotateY(.785),mat(0x5a4a38),0,.95,0,g)}g.scale.setScalar(.95)}
  const notes=world.notes.map(n=>{const g=new THREE.Group();g.position.set(n.x,0,n.z);mesh(cyl(.35,.42,.6),mat(0x54402c),0,.3,0,g);const p=mesh(box(.5,.02,.36),glow(0xfff0c8,1.1),0,.63,0,g);p.rotation.y=n.rot;scene.add(g);return p});
  // flashlights: a fixed pool so shaders never need rebuilding mid-game
  const beams=[0,1,2,3].map(i=>{const l=new THREE.SpotLight(0xdfe9ff,0,22,.42,.55,1.1);scene.add(l,l.target);if(high&&i===0){l.castShadow=true;l.shadow.mapSize.set(512,512)}
    const cg=cone(2.6,9,18).translate(0,-4.5,0).rotateX(-Math.PI/2),c=new THREE.Mesh(cg,new THREE.MeshBasicMaterial({color:0x9fb4d8,transparent:true,opacity:.035,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));scene.add(c);return{l,c}});
  // eyes that watch from beyond the light
  const watchers=[0,1,2,3,4].map(()=>{const g=new THREE.Group();for(const x of[-.14,.14]){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:dot,color:0xff3020,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));s.scale.setScalar(.22);s.position.x=x;g.add(s)}g.visible=false;scene.add(g);return{g,t:Math.random()*6}});

  // lost children
  const kidMeshes=world.kids.map((k,i)=>{const{g,u}=rigs.kid(i);const lamp=mesh(ico(.09),glow(0xffe0a0,3),0,1.6,0,g);g.position.set(k.x,0,k.z);scene.add(g);return{g,u,lamp}});
  // the wall of fog around the unexplored forest
  const cloudTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');for(let i=0;i<420;i++){const x=Math.random()*512,y=Math.random()*512,rad=18+Math.random()*60;
    for(const dx of[-512,0,512])for(const dy of[-512,0,512]){const gr=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,rad);gr.addColorStop(0,'rgba(255,255,255,.22)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x+dx-rad,y+dy-rad,rad*2,rad*2)}}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();
  const wallU={uR:{value:REVEAL[0]},uC:{value:new THREE.Color()},uT:{value:0},uMap:{value:cloudTex}};
  const wallMat=(alpha,drift,edge)=>new THREE.ShaderMaterial({uniforms:{...wallU,uA:{value:alpha},uD:{value:drift},uE:{value:edge}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'uniform float uR,uT,uA,uD,uE;uniform vec3 uC;uniform sampler2D uMap;varying vec3 w;void main(){float n=texture2D(uMap,w.xz*.028+vec2(uT*uD,uT*uD*.6)).a;float n2=texture2D(uMap,w.xz*.011-vec2(uT*uD*.7,0.)).a;float d=length(w.xz)-uR-uE+(n-.5)*7.;float a=smoothstep(-2.5,3.5,d)*uA*(.75+.5*n2);gl_FragColor=vec4(uC*(.85+.5*n),clamp(a,0.,1.));\n#include <colorspace_fragment>\n}'});
  const fogPlanes=[[0,.55,.012],[2.5,.65,-.009],[6,.9,.006]].map(([e,a,d],i)=>{
    const m=new THREE.ShaderMaterial({uniforms:{...wallU,uA:{value:a},uD:{value:d},uE:{value:e}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
      vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:'uniform float uR,uT,uA,uD,uE;uniform vec3 uC;uniform sampler2D uMap;varying vec3 w;void main(){float u=atan(w.z,w.x)*6.;float n=texture2D(uMap,vec2(u*.16+uT*uD,w.y*.07-uT*uD*.5+uE*.3)).a;float a=uA*(.6+n)*(1.-smoothstep(5.,13.,w.y+n*4.));gl_FragColor=vec4(uC*(.8+.5*n),clamp(a,0.,1.));\n#include <colorspace_fragment>\n}'});
    const p=new THREE.Mesh(new THREE.CylinderGeometry(1,1,14,96,1,true),m);p.position.y=7;p.userData.e=e;p.renderOrder=2+(2-i);p.frustumCulled=false;scene.add(p);return p});
  // smooth pop-in, falling trees and monsters that fade away instead of vanishing
  const fx=[];const tween=(dur,fn,done)=>fx.push({t:0,dur,fn,done});
  const easeOut=k=>1-Math.pow(1-k,3),back=k=>1+2.7*Math.pow(k-1,3)+1.7*Math.pow(k-1,2);
  function fell(i,me){const t=world.trees[i],o=new THREE.Mesh(pineGeo,vc);o.position.set(t.x,0,t.z);o.scale.set(t.s,t.s*TALL,t.s);const dir=Math.atan2(t.x-me.x,t.z-me.z);o.rotation.order='YXZ';o.rotation.y=dir;scene.add(o);
    tween(1.5,k=>{o.rotation.x=Math.min(1,k/.7)**2*1.52;if(k>.7){const f=t.s*(1-(k-.7)/.3);o.scale.set(f,f*TALL,f)}},()=>scene.remove(o))}
  // headshot cutscene
  let cine=null;const CINE=2.8;
  function cutscene(tx,tz,px,pz){
    if(cine)return;const v=monster('hollow');v.position.set(tx,0,tz);const yaw=Math.atan2(px-tx,pz-tz);v.rotation.y=yaw;
    const bolt=new THREE.Group();mesh(box(.05,.05,.9),mat(0x7a5230),0,0,0,bolt);mesh(cone(.09,.22,4).rotateX(Math.PI/2),glow(0xdfe9ff,3),0,0,.55,bolt);scene.add(bolt);
    const key=new THREE.PointLight(0xaec4ff,9,14,1.4),rim=new THREE.PointLight(0xff8a3c,13,12,1.4);scene.add(key,rim);
    const dir=new V(px-tx,0,pz-tz).normalize(),side=new V(-dir.z,0,dir.x);
    key.position.set(tx+side.x*2+dir.x,3,tz+side.z*2+dir.z);rim.position.set(tx-dir.x*2.5-side.x,2.6,tz-dir.z*2.5-side.z);
    // clear the set: no trees or fog sheets between the camera and the mask
    const cleared=[];world.trees.forEach((t,i)=>{if(!gone.has(i)&&Math.hypot(t.x-tx,t.z-tz)<9){cleared.push(i);put(trees,i,t.x,0,t.z,t.rot,0)}});trees.instanceMatrix.needsUpdate=true;
    fogPlanes.forEach(p=>p.visible=false);const fogWas=scene.fog.density;
    const moved=crates.filter(o=>o.g.visible&&Math.hypot(o.g.position.x-tx,o.g.position.z-tz)<7);moved.forEach(o=>o.g.visible=false);
    cine={moved,cleared,fogWas,t:0,v,bolt,key,rim,dir,side,head:new V(tx,1.95,tz),from:new V(tx+dir.x*6,1.8,tz+dir.z*6),shards:null};
  }
  function playCine(dt){
    const c=cine;c.v.userData.animate(dt*(c.t>.45&&c.t<1.5?.45:1),{speed:0,swing:0,lunge:0});scene.fog.density=.045;bloom&&(bloom.strength=.35);beams.forEach(b=>{b.l.intensity=0;b.c.visible=false});watchers.forEach(w=>w.g.visible=false);
    const slow=c.t>.45&&c.t<1.5?.45:1;c.t+=dt*slow;const hit=1.05;
    const k=Math.min(1,c.t/hit);c.bolt.visible=c.t<hit;c.bolt.position.lerpVectors(c.from,c.head,k);c.bolt.lookAt(c.head.x,c.head.y,c.head.z);
    if(c.t>=hit&&!c.shards){c.v.userData.head.visible=false;c.shards=[];for(let i=0;i<46;i++){const big=i<10,o=mesh(big?new THREE.TetrahedronGeometry(.11):ico(.028),big?mat(0xd9d0b8):glow(i%3?0xffc46b:0xbfffe8,4),c.head.x,c.head.y,c.head.z,scene);o.castShadow=false;
        c.shards.push({o,v:new V((Math.random()-.5)*2.6-c.dir.x*2,Math.random()*2.6-.4,(Math.random()-.5)*2.6-c.dir.z*2)})}shake=Math.max(shake,.12)}
    if(c.shards)for(const s of c.shards){const d=dt*slow;s.v.y-=3.2*d;s.o.position.addScaledVector(s.v,d);s.o.rotation.x+=d*5;s.o.rotation.z+=d*3;s.o.scale.setScalar(Math.max(0,1-(c.t-hit)/1.5))}
    if(c.t>hit){const f=Math.min(1,(c.t-hit)/1.1);c.v.userData.body.rotation.x=-easeOut(f)*1.45;c.v.position.y=-Math.max(0,c.t-2.35)*1.4}
    const sw=Math.min(1,c.t/CINE),ang=easeOut(sw)*.7,sx=c.side.x*Math.cos(ang)+c.dir.x*Math.sin(ang),sz=c.side.z*Math.cos(ang)+c.dir.z*Math.sin(ang),dist=4.6-easeOut(sw)*1.5;
    camera.position.set(c.head.x+sx*dist+c.dir.x*.6,1.9-sw*.25,c.head.z+sz*dist+c.dir.z*.6);
    const aim=c.t<hit?c.bolt.position.clone().lerp(c.head,.55):c.head.clone();aim.y=1.75-Math.max(0,Math.min(1,(c.t-1.35)/1))*.85;camera.lookAt(aim);
    if(c.t>=CINE){scene.remove(c.v,c.bolt,c.key,c.rim);c.shards?.forEach(s=>scene.remove(s.o));fogPlanes.forEach(p=>p.visible=true);scene.fog.density=c.fogWas;for(const i of c.cleared)if(!gone.has(i))setTree(i,false);c.moved.forEach(o=>o.g.visible=true);hidden.clear();cine=null;camera.position.set(0,0,0)}
  }

  // short-lived particle bursts
  const bursts=[];
  function burst(x,y,z,color,n=14){const a=new Float32Array(n*3),v=[];for(let i=0;i<n;i++){a.set([x,y,z],i*3);v.push([(Math.random()-.5)*5,Math.random()*4,(Math.random()-.5)*5])}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));const p=new THREE.Points(g,new THREE.PointsMaterial({color,size:.18,map:dot,transparent:true,depthWrite:false}));p.frustumCulled=false;scene.add(p);bursts.push({p,v,t:.8})}

  const players=new Map(),mons=new Map(),traps=new Map();
  const dayFog=new THREE.Color(0x222c2c),duskFog=new THREE.Color(0x241014),nightFog=new THREE.Color(0x010204),fogC=new THREE.Color(),tmp=new V(),look=new V();
  let dark=0,clock=0,shake=0;
  function sync(map,list,make,fn){const seen=new Set();for(const d of list){let o=map.get(d.id);if(!o){o=make(d);o.position.set(d.x,0,d.z);map.set(d.id,o)}seen.add(d.id);fn(o,d)}
    for(const[id,o]of map)if(!seen.has(id)){map.delete(id);const sc=o.scale.x;
      if(map===mons&&!cine)tween(.55,k=>{o.scale.setScalar(sc*(1-k*k));o.rotation.z=k*1.3;o.position.y=-k*.4},()=>scene.remove(o));else scene.remove(o)}}
  function update(dt,s,me,meId){
    clock+=dt;
    const len=s.night?70:75,left=len-s.time;
    const target=s.night?(left<6?left/6:1):(left<10?1-left/10:0);dark+=(target-dark)*Math.min(1,dt*.8);
    const dusk=Math.max(0,1-Math.abs(dark-.45)*2.4);
    fogC.copy(dayFog).lerp(nightFog,dark).lerp(duskFog,dusk*.6);scene.fog.color.copy(fogC);scene.background.copy(fogC);
    scene.fog.density=.048+.022*dark+Math.sin(clock*.2)*.003;
    hemi.intensity=.8-.62*dark;sun.intensity=.75-.6*dark;sun.color.set(0xfff0d0).lerp(tmpC.set(0x6c86d8),dark);
    renderer.toneMappingExposure=.98;bloom&&(bloom.strength=.22+.48*dark);
    stars.material.opacity=dark;flies.material.opacity=dark*(.6+.4*Math.sin(clock*3));
    flies.position.set(me.x+Math.sin(clock*.3)*2,Math.sin(clock)*.2,me.z+Math.cos(clock*.23)*2);
    stars.position.set(me.x,0,me.z);moon.position.set(me.x-60,55-(1-dark)*90,me.z-120);
    for(const m of mists){const u=m.userData,w=(v,c)=>((v-c+30)%60+60)%60-30+c;m.position.set(w(u.ox+clock*.5,me.x),1,w(u.oz+Math.sin(clock*.1+u.p)*4,me.z));m.material.opacity=(.025+.035*dark)*(.7+.3*Math.sin(clock*.4+u.p))}
    const k=Math.max(0,s.fire.fuel/100),R=lightRadius(s.fire),lit=s.fire.fuel>0?.45+k*.55+s.fire.level*.12:0;
    fireA.update(dt,lit);fireB.update(dt,lit);embers.update(dt,lit);
    fireLight.intensity=lit*(13+26*dark)*(1+Math.sin(clock*11)*.07+Math.sin(clock*23)*.05);fireLight.distance=Math.max(1,R*2.3);
    ring.visible=R>0;ring.scale.set(R,1,R);ring.material.opacity=.05+.2*dark;
    shrines.forEach((o,i)=>{const p=s.shrines[i]/SHRINE_COST;o.f.update(dt,p>=1?1.5:p*.8);o.beam.visible=p>=1;o.l.intensity=p>=1?60:p*14;o.beam.rotation.y=clock});
    const cut=new Set(s.chopped);for(const i of cut)if(!gone.has(i)){gone.add(i);setTree(i,true);const t=world.trees[i];if(Math.hypot(t.x-me.x,t.z-me.z)<30)fell(i,me)}
    wallU.uR.value+=(REVEAL[s.saved]-wallU.uR.value)*Math.min(1,dt*.9);wallU.uT.value=clock;for(const p of fogPlanes){const q=wallU.uR.value+p.userData.e;p.scale.set(q,1,q)}wallU.uC.value.copy(fogC).lerp(tmpC.set(0x8796a8),.22-.14*dark);
    kidMeshes.forEach((o,i)=>{const d=s.kids[i],px=o.g.position.x,pz=o.g.position.z,a=Math.min(1,dt*12);o.g.position.x+=(d.x-px)*a;o.g.position.z+=(d.z-pz)*a;
      const speed=Math.hypot(o.g.position.x-px,o.g.position.z-pz)/Math.max(dt,.001);o.g.rotation.y=turn(o.g.rotation.y,d.yaw,dt*10);
      o.u.animate(dt,{speed,swing:0,scared:!d.home&&!d.by,cheer:d.home&&Math.sin(clock*.9+i*1.7)>.8});o.lamp.visible=!d.home;o.lamp.position.y=1.6+Math.sin(clock*3+i)*.1});
    sync(traps,s.builds,d=>{const o=build(d);tween(.45,k=>o.scale.setScalar(Math.max(.01,back(k))));return o},(o,d)=>{const u=o.userData;u.crop&&u.crop.forEach((b,i)=>b.visible=i<d.stock);if(u.head)u.head.rotation.y=clock*1.5});
    const open=new Set(s.opened);crates.forEach((c,i)=>{const o=open.has(i);c.lid.position.set(0,o?.55:.82,o?-.55:0);c.lid.rotation.x=o?-1.3:0});
    notes.forEach((p,i)=>p.position.y=.66+Math.sin(clock*2+i)*.04);
    beams.forEach((b,i)=>{const d=s.players[i],on=d&&d.light&&!d.dead&&!d.down,o=d&&players.get(d.id);b.c.visible=!!(on&&o)&&d.id!==meId;
      if(!on||!o){b.l.intensity=0;return}const yaw=d.id===meId?me.yaw:d.yaw,sx=Math.sin(yaw),sz=Math.cos(yaw),x=o.position.x,z=o.position.z;
      const flicker=d.batt<20&&Math.random()<.25?.15:1;b.l.intensity=(d.id===meId?22+40*dark:60+90*dark)*flicker;if(d.id===meId){const cp=Math.cos(me.pitch),ey=eye(d);b.l.position.set(x-Math.cos(yaw)*.25,ey-.15,z+Math.sin(yaw)*.25);b.l.target.position.set(x+sx*cp*9,ey+Math.sin(me.pitch)*9,z+sz*cp*9)}else{b.l.position.set(x+sx*.3,1.7,z+sz*.3);b.l.target.position.set(x+sx*9,.3,z+sz*9)}
      b.c.position.set(x+sx*.5,1.4,z+sz*.5);b.c.lookAt(x+sx*9,.7,z+sz*9);b.c.material.opacity=.05*dark*flicker});
    for(const w of watchers){w.t-=dt;if(w.t<=0){w.t=w.g.visible?3+Math.random()*7:1.5+Math.random()*2.5;w.g.visible=!w.g.visible&&dark>.6;
        if(w.g.visible){const a=Math.random()*Math.PI*2,d=8+Math.random()*7;w.g.position.set(me.x+Math.cos(a)*d,.8+Math.random()*1.6,me.z+Math.sin(a)*d)}}
      if(w.g.visible){const x=w.g.position.x,z=w.g.position.z;if(Math.hypot(x-me.x,z-me.z)<6||Math.hypot(x,z)<R+2)w.g.visible=false;w.g.scale.y=Math.sin(clock*1.3+x)>.96?.1:1}}
    const mined=new Set(s.mined);rockMeshes.forEach((o,i)=>o.visible=!mined.has(i));
    sync(players,s.players,d=>camper(d.c),(o,d)=>{const u=o.userData,isMe=d.id===meId,x=isMe?me.x:d.x,z=isMe?me.z:d.z;
      const px=o.position.x,pz=o.position.z,a=isMe?1:Math.min(1,dt*14);o.position.x+=(x-px)*a;o.position.z+=(z-pz)*a;
      const speed=Math.min(8,Math.hypot(o.position.x-px,o.position.z-pz)/Math.max(dt,.001));o.rotation.y=turn(o.rotation.y,isMe?me.yaw:d.yaw,dt*14);
      const has=n=>d.gear.includes(n),aim=has('bow')&&d.light&&!d.down&&s.monsters.some(m=>m.k==='hollow'&&Math.hypot(m.x-x,m.z-z)<13);
      u.animate(dt,{speed,swing:d.swing,down:d.down>0,aim});u.light.intensity=d.down?3:isMe?(has('torch')?8+22*dark:2+5*dark):dark*(has('torch')?26:5);if(isMe){u.light.position.set(0,2.2,.6);for(const c of o.children)if(!c.isLight)c.visible=false}
      const key=d.gear.join()+aim;if(u.key!==key){u.key=key;u.worn?.forEach(w=>w.removeFromParent());u.worn=[];
        const wear=(n,parent,px,py,pz,sc=1,ry=0,filter)=>{const m=model(n,parent,px,py,pz,filter);if(m){m.scale.setScalar(sc);m.rotation.y=ry;u.worn.push(m)}return m};
        wear(has('great')?'great':has('spear')?'spear':'axe',u.held,0,-.3,0,.8,-1.57);u.held.visible=!aim;
        if(has('bow')){if(aim){const w=wear('bow',u.fores[1],0,-.55,.12,.85);if(w)w.rotation.set(1.57,0,0)}else wear('bow',u.spine,0,-.1,-.42,.85)}
        if(has('torch'))wear('torch',u.fores[0],0,-.75,.08,.5);if(has('satchel'))wear('satchel',u.hips,.32,-.3,0,.7,1.57);
        if(has('plate'))wear('plate',u.spine,0,-.02,.05,1.1);else if(has('bark'))wear('bark',u.spine,0,-.02,.05,1.05);
        if(has('boots'))u.shins.forEach((sh,i)=>{const side=i?1:-1;wear('boots',sh,-side*.16,-.47,0,1,0,p=>Math.sign(p.c.x)===side)})}
      o.visible=!d.dead&&!d.hidden;});
    sync(mons,s.monsters,d=>monster(d.k),(o,d)=>{const u=o.userData,px=o.position.x,pz=o.position.z,a=Math.min(1,dt*12);
      o.position.x+=(d.x-px)*a;o.position.z+=(d.z-pz)*a;o.rotation.y=turn(o.rotation.y,d.yaw,dt*8);
      const speed=Math.min(9,Math.hypot(o.position.x-px,o.position.z-pz)/Math.max(dt,.001));
      if(u.bite!==undefined&&d.bite>u.bite)u.lt=0;u.bite=d.bite;u.lt=(u.lt??1)+dt/(d.k==='stilt'?.8:.45);
      u.animate(dt,{speed,swing:0,lunge:u.lt<1?Math.sin(u.lt*Math.PI):0});
      if(d.flash>(u.lf||0))u.flinch=1;u.lf=d.flash;u.flinch=Math.max(0,(u.flinch||0)-dt*4);u.body.position.z=-u.flinch*.3+(u.lt<1?Math.sin(u.lt*Math.PI)*.6:0);
      for(const m of u.mats)m.emissive.setHex(d.flash>0?0x8a1c1c:0);
      if(u.born===undefined)u.born=0;if(u.born<1){u.born=Math.min(1,u.born+dt/.7);u.body.position.y=-(1-easeOut(u.born))*(d.k==='stilt'?5:1.6)}});
    for(let i=bursts.length-1;i>=0;i--){const b=bursts[i],a=b.p.geometry.attributes.position;b.t-=dt;
      b.v.forEach((v,j)=>{v[1]-=12*dt;a.setXYZ(j,a.getX(j)+v[0]*dt,Math.max(.05,a.getY(j)+v[1]*dt),a.getZ(j)+v[2]*dt)});a.needsUpdate=true;b.p.material.opacity=Math.min(1,b.t*2);
      if(b.t<=0){scene.remove(b.p);b.p.geometry.dispose();b.p.material.dispose();bursts.splice(i,1)}}
    for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t+=dt;const k=Math.min(1,f.t/f.dur);f.fn(k);if(k>=1){f.done&&f.done();fx.splice(i,1)}}
    hands.visible=!cine;
    if(cine){playCine(dt);return}
    const p=s.players.find(p=>p.id===meId);if(!p)return;
    const walked=Math.hypot(me.x-lastX,me.z-lastZ);lastX=me.x;lastZ=me.z;if(walked<1)bob+=walked*2.1;
    const step=Math.min(1,walked/Math.max(dt,.001)/5),ey=eye(p);camY+=(ey-camY)*Math.min(1,dt*9);
    shake=Math.max(0,shake-dt*2);
    camera.position.set(me.x+(Math.random()-.5)*shake*.25,camY+Math.sin(bob*2)*.05*step+(Math.random()-.5)*shake*.25,me.z+(Math.random()-.5)*shake*.25);
    const cp=Math.cos(me.pitch);camera.lookAt(look.set(camera.position.x+Math.sin(me.yaw)*cp,camera.position.y+Math.sin(me.pitch),camera.position.z+Math.cos(me.yaw)*cp));
    drawHands(dt,p,step);
  }
  const eye=p=>p.down>0?.5:p.hidden?1:1.65;
  let camY=1.65,lastX=0,lastZ=0,bob=0,swingT=1,wasSwing=0;
  // what you see of yourself: the tool in your right hand, the torch in your left
  scene.add(camera);const hands=new THREE.Group();camera.add(hands);
  const skin=mat(0xb98a68),wood=mat(0x5a3f28),steel=mat(0x8d949c,{metalness:.6,roughness:.4});
  const right=new THREE.Group(),bow=new THREE.Group(),left=new THREE.Group();hands.add(right,bow,left);right.scale.setScalar(.68);
  const arm=(g,side)=>{const a=mesh(cyl(.05,.07,.45),mat(0x33404a),side*.04,-.2,.14,g);a.rotation.x=.9;mesh(box(.09,.09,.11),skin,0,0,0,g)};
  arm(right,1);mesh(cyl(.028,.034,.72),wood,0,.22,0,right);
  const axe=new THREE.Group(),spear=new THREE.Group();right.add(axe,spear);
  mesh(box(.04,.17,.24),steel,0,.53,-.1,axe);mesh(box(.06,.09,.09),steel,0,.53,.04,axe);
  mesh(cone(.055,.28,4),steel,0,.7,0,spear);mesh(box(.08,.04,.08),wood,0,.56,0,spear);
  mesh(box(.09,.08,.6),wood,0,0,-.2,bow);mesh(box(.7,.04,.05),steel,0,.03,-.46,bow);mesh(box(.02,.02,.5),mat(0xdfe9ff),0,.07,-.22,bow);mesh(box(.09,.09,.11),skin,0,-.07,0,bow);
  arm(left,-1);const torch=mesh(cyl(.045,.035,.26),mat(0x20242a,{metalness:.7}),0,.04,-.08,left);torch.rotation.x=-Math.PI/2;const lens=mesh(cyl(.04,.04,.02),glow(0xdfe9ff,1.5),0,.04,-.22,left);lens.rotation.x=-Math.PI/2;
  hands.traverse(o=>{o.castShadow=false;o.receiveShadow=false});
  function drawHands(dt,p,step){
    hands.visible=!p.hidden&&!p.down&&!p.dead;
    if(p.swing>wasSwing+.05)swingT=0;wasSwing=p.swing;swingT=Math.min(1,swingT+dt/.36);
    const has=n=>p.gear.includes(n),aim=has('bow')&&p.light,sw=Math.sin(swingT*Math.PI),n=camera.aspect<1,
      x=n?.2:.36,by=Math.sin(bob)*.012*step,bx=Math.cos(bob)*.015*step;
    right.visible=!aim;bow.visible=aim;left.visible=p.light&&!aim;
    spear.visible=has('spear')||has('great');axe.visible=!spear.visible;
    right.position.set(x+bx-sw*.12,-.38+by+sw*.06,-.62-sw*.18);
    if(spear.visible)right.rotation.set(-.5-sw*1,0,-.12);else right.rotation.set(-.25-sw*1.35,0,-.18+sw*.45);
    bow.position.set(.08+bx,-.24+by,-.5+sw*.08);bow.rotation.set(sw*.12,0,0);
    left.position.set(-x+bx,-.34-by,-.6);
  }
  const tmpC=new THREE.Color();
  function turn(a,b,k){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*Math.min(1,k)}
  const render=()=>composer?composer.render():renderer.render(scene,camera);
  return{update,render,burst,cutscene,get cine(){return !!cine},skip(){cine&&(cine.t=CINE)},shake:v=>shake=Math.max(shake,v),project(x,y,z){tmp.set(x,y,z).project(camera);return{x:(tmp.x+1)/2*innerWidth,y:(1-tmp.y)/2*innerHeight,v:tmp.z<1}}};
}
