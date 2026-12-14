// Lanternwood online server: serves the game and runs every co-op room authoritatively.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomInt} from 'node:crypto';
import {WebSocketServer} from 'ws';
import {Sim} from './sim.js';

const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','public');
const PORT=process.env.PORT||3000,MAX_ROOMS=+process.env.MAX_ROOMS||60;
// Set ALLOWED_ORIGINS (comma separated) only if the game page is hosted somewhere else, e.g. Netlify.
const ALLOWED=(process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.glb':'model/gltf-binary','.mp3':'audio/mpeg'};
const rooms=new Map();

const server=http.createServer(async(req,res)=>{
  try{
    let p=decodeURIComponent(req.url.split('?')[0]);
    if(p==='/healthz'){res.writeHead(200);return res.end('ok '+rooms.size)}
    if(p.endsWith('/'))p+='index.html';
    const file=path.join(ROOT,path.normalize(p));
    if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end()}
    const data=await readFile(file);
    res.writeHead(200,{'content-type':TYPES[path.extname(file)]||'application/octet-stream','cache-control':/\/(sw\.js|index\.html)$/.test(p)?'no-cache':'public, max-age=300','x-content-type-options':'nosniff'});
    res.end(data);
  }catch{res.writeHead(404);res.end('Not found')}
});

const wss=new WebSocketServer({server,path:'/ws',maxPayload:2048,
  verifyClient:({origin,req})=>{if(!origin)return true;try{return new URL(origin).host===req.headers.host||ALLOWED.includes(origin)}catch{return false}}});
const send=(ws,msg)=>{if(ws.readyState===1&&ws.bufferedAmount<256000)ws.send(typeof msg==='string'?msg:JSON.stringify(msg))};
const broadcast=(room,msg)=>{const s=JSON.stringify(msg);for(const ws of room.clients.keys())send(ws,s)};
const roster=room=>broadcast(room,{t:'roster',list:Object.values(room.sim.players).map(p=>p.name),host:room.hostId});
function newCode(){let c;do c=Array.from({length:5},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('');while(rooms.has(c));return c}
const clean=n=>String(n||'').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,12)||'Camper';

function enter(ws,room,name){
  const id='p'+(++room.seq);room.sim.add(id,clean(name));room.clients.set(ws,{id,last:Date.now(),paused:false});ws.room=room;
  if(!room.hostId)room.hostId=id;
  const p=room.sim.players[id];
  send(ws,{t:'welcome',id,room:room.code,seed:room.sim.world.seed,x:p.x,z:p.z,started:room.started,host:room.hostId});roster(room);
}
function leave(ws){
  const room=ws.room;if(!room)return;const c=room.clients.get(ws);room.clients.delete(ws);ws.room=null;if(!c)return;
  const p=room.sim.players[c.id];if(p){for(const k of room.sim.kids)if(k.by===c.id)k.by=null;room.sim.ev('msg',0,0,p.name+' left');delete room.sim.players[c.id]}
  if(!room.clients.size){rooms.delete(room.code);return}
  if(room.hostId===c.id)room.hostId=room.clients.values().next().value.id;
  roster(room);
}
wss.on('connection',ws=>{
  ws.alive=true;ws.tokens=60;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
  ws.on('message',raw=>{
    if(--ws.tokens<0)return;
    let d;try{d=JSON.parse(raw)}catch{return}
    if(!d||typeof d!=='object')return;
    const room=ws.room;
    if(!room){
      if(d.t==='create'){if(rooms.size>=MAX_ROOMS)return send(ws,{t:'error',msg:'The server is full. Try again soon.'});
        const code=newCode(),r={code,sim:new Sim(randomInt(1e9)),clients:new Map(),started:false,hostId:null,seq:0,tick:0};rooms.set(code,r);enter(ws,r,d.name)}
      else if(d.t==='join'){const r=rooms.get(String(d.room||'').toUpperCase());
        if(!r)return send(ws,{t:'error',msg:'No room with that code.'});
        if(r.sim.over)return send(ws,{t:'error',msg:'That game has ended.'});
        if(r.clients.size>=4)return send(ws,{t:'error',msg:'That room is full (4 players).'});
        enter(ws,r,d.name)}
      return;
    }
    const c=room.clients.get(ws),p=room.sim.players[c.id];if(!p)return;
    if(d.t==='start'){if(c.id===room.hostId&&!room.started){room.started=true;broadcast(room,{t:'start'})}}
    else if(d.t==='craft'){if(room.started)room.sim.craft(p,String(d.id))}
    else if(d.t==='pause')c.paused=!!d.on;
    else if(d.t==='in'&&room.started){
      const now=Date.now(),dt=Math.min(1,(now-c.last)/1000);
      // reject moves faster than a sprinting player could make (with slack for jittery networks)
      if(!p.down&&!p.dead&&Number.isFinite(d.x)&&Number.isFinite(d.z)&&Math.hypot(d.x-p.x,d.z-p.z)<=10*dt+1.5&&Math.hypot(d.x,d.z)<=room.sim.reveal+.5){p.x=d.x;p.z=d.z;p.yaw=+d.yaw||0;c.last=now}
      p.act=!!d.act;p.run=!!d.run;p.light=!!d.light&&p.batt>0&&!p.hidden;if(d.eat)p.eat=true;
    }
  });
  ws.on('close',()=>leave(ws));
});

let last=Date.now();
setInterval(()=>{
  const now=Date.now(),dt=Math.min(.25,(now-last)/1000);last=now;
  for(const room of rooms.values()){
    if(!room.started)continue;
    const solo=room.clients.size===1&&[...room.clients.values()][0].paused;
    if(!solo&&!room.sim.over){let left=dt;while(left>0){const h=Math.min(.05,left);room.sim.update(h);left-=h}}
    if(++room.tick%2===0){const snap=room.sim.snapshot();broadcast(room,snap);
      if(snap.over){for(const ws of room.clients.keys())ws.room=null;rooms.delete(room.code)}}
  }
},33);
setInterval(()=>{for(const ws of wss.clients)ws.tokens=Math.min(60,ws.tokens+40)},1000);
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},25000);
server.listen(PORT,()=>console.log('Lanternwood on port '+PORT));
