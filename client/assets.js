// Loads the premium GLB pack and bakes each model into coloured parts.
// Anything that fails to load falls back to the built-in shapes in scene.js.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export const NAMES=['survivor_0','survivor_1','survivor_2','survivor_3','rootling','hound','moth','stilt','bench','axe','spear','great','bow','torch','satchel','boots','bark','plate','trap','wall','post','farm','turret','pine','rock','great_lantern','shrine','tent','berry_bush','log'];
const GLOW=new Set(['83f5d8','ff9b51','d9a2ff','ffbd5c']);
export const lib={};
const hex=c=>[c.r,c.g,c.b].map(v=>Math.round(Math.min(1,v)*255).toString(16).padStart(2,'0')).join('');
let pending;
export function loadAssets(){
  const loader=new GLTFLoader();
  return pending||(pending=Promise.all(NAMES.map(async n=>{try{
    const g=await loader.loadAsync('assets/'+n+'.glb'),parts=[];g.scene.updateMatrixWorld(true);
    g.scene.traverse(o=>{if(!o.isMesh)return;let geo=o.geometry.clone().applyMatrix4(o.matrixWorld);geo=geo.index?geo.toNonIndexed():geo;
      const id=hex(o.material.color),col=new THREE.Color().setRGB(o.material.color.r,o.material.color.g,o.material.color.b,THREE.SRGBColorSpace);
      for(const k of Object.keys(geo.attributes))if(k!=='position')geo.deleteAttribute(k);geo.computeVertexNormals();
      const a=new Float32Array(geo.attributes.position.count*3);for(let i=0;i<a.length;i+=3)col.toArray(a,i);geo.setAttribute('color',new THREE.BufferAttribute(a,3));
      geo.computeBoundingBox();const c=geo.boundingBox.getCenter(new THREE.Vector3()),s=geo.boundingBox.getSize(new THREE.Vector3());
      parts.push({geo,id,glow:GLOW.has(id),c,s})});
    lib[n]=parts;
  }catch(e){console.warn('asset fallback',n)}})));
}
