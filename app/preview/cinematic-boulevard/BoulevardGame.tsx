"use client";
import {useEffect,useRef,useState} from "react";
import * as THREE from "three";
import {BOULEVARD,clampWalk} from "../../lib/game-boulevard-configuration";
import {groundVelocity} from "../../lib/game-ground-motion";
import {cadence,playCue} from "../../lib/game-audio-cues";
import styles from "./BoulevardGame.module.css";
type MoveKey="w"|"a"|"s"|"d"|"shift"|"space";
type AvatarRig={group:THREE.Group;arms:[THREE.Group,THREE.Group];legs:[THREE.Group,THREE.Group]};
const ivory=(c:number,rough=.68)=>new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:.02});
const green=new THREE.MeshStandardMaterial({color:0x14513c,roughness:.78,metalness:.03});
const gold=new THREE.MeshStandardMaterial({color:0xe2b85c,roughness:.38,metalness:.58});
const stone=ivory(0xf5e8cd,.73),trim=ivory(0xfff5df,.58),leaf=ivory(0x397346,.85);
function mesh(parent:THREE.Object3D,geometry:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,cast=true){
 const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;
}
function box(parent:THREE.Object3D,w:number,h:number,d:number,mat:THREE.Material,x:number,y:number,z:number){
 return mesh(parent,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
}
function cylinder(parent:THREE.Object3D,top:number,bottom:number,h:number,mat:THREE.Material,x:number,y:number,z:number,radial=16){
 return mesh(parent,new THREE.CylinderGeometry(top,bottom,h,radial),mat,x,y,z);
}
function globe(parent:THREE.Object3D,r:number,mat:THREE.Material,x:number,y:number,z:number){
 return mesh(parent,new THREE.SphereGeometry(r,20,12),mat,x,y,z);
}
function capsule(parent:THREE.Object3D,r:number,length:number,mat:THREE.Material,x:number,y:number,z:number){
 return mesh(parent,new THREE.CapsuleGeometry(r,length,5,10),mat,x,y,z);
}
/** Art-directed human figure with adult proportions, real joint pivots and layered garments.
 * This is original procedural preview geometry, NOT a rigged scanned human or photo model. */
function createExplorer():AvatarRig{
 const group=new THREE.Group();
 const skin=ivory(0xa86d4d,.86),linen=ivory(0xf3ecde,.85),boot=ivory(0x433b33,.9);
 const torso=cylinder(group,.31,.40,.90,linen,0,1.18,0,20);
 const vest=cylinder(group,.315,.385,.83,green,0,1.21,.011,22);
 // Pleated emerald outer coat with broader layered lower panels.
 const robe=mesh(group,new THREE.CylinderGeometry(.38,.59,.90,28,1),green,0,.73,.02);
 const hem=cylinder(group,.595,.60,.045,gold,0,.277,.02,26);
 cylinder(group,.35,.35,.07,gold,0,.90,.03);
 const neck=cylinder(group,.106,.115,.18,skin,0,1.76,0,16);
 globe(group,.198,skin,0,1.94,0);
 // White embroidered kufi and hair line, visible from rear.
 cylinder(group,.210,.205,.115,ivory(0xfaf8ee,.7),0,2.115,0,24);
 cylinder(group,.209,.204,.018,gold,0,2.07,0,24);
 const arms:[THREE.Group,THREE.Group]=[new THREE.Group(),new THREE.Group()];
 for(let side=0;side<2;side++){
  const dir=side===0?-1:1,pivot=arms[side];pivot.position.set(dir*.352,1.60,0);group.add(pivot);
  capsule(pivot,.117,.39,linen,dir*.04,-.35,0);
  cylinder(pivot,.13,.125,.085,gold,dir*.05,-.65,0);
  globe(pivot,.11,skin,dir*.05,-.76,0);
 }
 const legs:[THREE.Group,THREE.Group]=[new THREE.Group(),new THREE.Group()];
 for(let side=0;side<2;side++){
  const dir=side===0?-1:1,pivot=legs[side];pivot.position.set(dir*.17,.50,0);group.add(pivot);
  capsule(pivot,.128,.26,linen,0,-.30,0);
  box(pivot,.26,.16,.40,boot,0,-.70,.08);
 }
 // Back embroidery: tiny gold trails centered on garment, lit and properly attached.
 for(let i=0;i<10;i++){
  const y=1.51-i*.071;const xx=Math.sin(i*2.38)*.035;
  globe(group,.019,gold,xx,y,.328+(1.5-y)*.12);
  if(i%2===0){globe(group,.013,gold,xx-.055,y-.025,.344);globe(group,.013,gold,xx+.055,y-.025,.344);}
 }
 group.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=true});
 return {group,arms,legs};
}
function palmTree(parent:THREE.Object3D,x:number,z:number,seed:number){
 const height=7.7+(seed%5)*.62;
 const bark=ivory(0x806548,.93);
 const trunk=cylinder(parent,.19,.29,height,bark,x,height*.5,z,10);
 for(let ring=1;ring<22;ring++)cylinder(parent,.24,.25,.035,ivory(0x94734f,.93),x,ring*height/23,z,10);
 const palmLeaf=ivory(0x3c7a45,.82);
 const bladeMaterial=new THREE.MeshStandardMaterial({color:0x43804b,side:THREE.DoubleSide,roughness:1});
 for(let n=0;n<11;n++){
  const a=n*Math.PI*2/11,length=3.4+(n%3)*.33;
  const points:THREE.Vector3[]=[];
  for(let i=0;i<=8;i++){const t=i/8;points.push(new THREE.Vector3(x+Math.cos(a)*length*t,height+.35+Math.sin(t*Math.PI)*.60-t*t*1.7,z+Math.sin(a)*length*t))}
  const curve=new THREE.CatmullRomCurve3(points);
  const rib=mesh(parent,new THREE.TubeGeometry(curve,9,.036,5,false),palmLeaf,0,0,0,false);rib.castShadow=false;
  for(let j=1;j<=7;j++){
   const t=j/8,p=curve.getPoint(t),width=.45*(1-Math.abs(t-.48)*1.5);
   const axis=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));
   const geom=new THREE.BufferGeometry();
   const p1=p.clone().addScaledVector(axis,width),p2=p.clone().addScaledVector(axis,-width),tip=curve.getPoint(Math.min(1,t+.105));
   geom.setAttribute("position",new THREE.Float32BufferAttribute([...p1.toArray(),...p2.toArray(),...tip.toArray()],3));geom.setIndex([0,1,2]);geom.computeVertexNormals();
   const blade=mesh(parent,geom,bladeMaterial,0,0,0,false);
   blade.castShadow=false;
  }
 }
}
function arch(parent:THREE.Object3D,x:number,z:number,side:number){
 // Actual passable opening: columns and raised curved voussoir arch instead of a solid facade.
 const xx=x+side*2.5; const column=ivory(0xf1e2c4,.77);
 for(const offset of [-1.55,1.55]){
  cylinder(parent,.18,.22,4.6,column,xx+offset,2.3,z,12);
  cylinder(parent,.36,.38,.21,trim,xx+offset,4.62,z);
  cylinder(parent,.32,.33,.18,stone,xx+offset,.16,z);
 }
 const archMaterial=ivory(0xe5d0a6,.64);
 const upper=mesh(parent,new THREE.TorusGeometry(1.55,.30,8,32,Math.PI),archMaterial,xx,4.50,z);
 upper.rotation.z=0; // upper half ellipse; arcade remains freely traversable.
 box(parent,4,.18,1.2,trim,xx,6.1,z);
 cylinder(parent,.42,.42,.18,gold,xx,6.22,z);
}
function mosque(parent:THREE.Object3D){
 const root=new THREE.Group();root.position.set(0,0,BOULEVARD.mosque.z);parent.add(root);
 const archWhite=ivory(0xfdf3dd,.61),jade=ivory(0x1d7268,.34),roofMat=ivory(0xf3e8d0,.64);
 box(root,45,12,18,archWhite,0,6,-5);
 box(root,50,.8,22,trim,0,12.45,-5);
 // High central facade and deep main portal with ornamental stacked pointed ribs.
 box(root,21,17,5,archWhite,0,8.5,5);
 for(let r=0;r<5;r++){
  const ring=mesh(root,new THREE.TorusGeometry(5.7+r*.52,.14,8,40,Math.PI),r%2?trim:gold,0,8.5+r*.2,8+r*.10);
  ring.scale.y=1.30;
 }
 box(root,8.5,7,.6,ivory(0x926d47,.7),0,3.5,8.1);
 // Main bright green central dome + smaller flank domes.
 cylinder(root,12.2,12.3,2.0,trim,0,13.7,-5,40);
 mesh(root,new THREE.SphereGeometry(12,48,28,0,Math.PI*2,0,Math.PI/2),jade,0,14.7,-5);
 cylinder(root,.16,.20,3.0,gold,0,27.9,-5);
 globe(root,.45,gold,0,29.3,-5);
 for(const x of [-17,17]){
  cylinder(root,5,5.2,1.1,trim,x,13,-5);
  mesh(root,new THREE.SphereGeometry(5.0,32,18,0,Math.PI*2,0,Math.PI/2),jade,x,13.5,-5);
 }
 // Four slender decorative minarets, correctly scaled as distinct 3D volumes.
 for(const x of [-23,23])for(const z of [-8,9]){
  cylinder(root,1.15,1.55,29,archWhite,x,14.5,z,16);
  for(const y of [8.0,18,25])cylinder(root,2.2,2.3,.52,trim,x,y,z,16);
  mesh(root,new THREE.SphereGeometry(2.2,24,14,0,Math.PI*2,0,Math.PI/2),jade,x,29,z);
  cylinder(root,.12,.16,2,gold,x,32.3,z);
 }
 // Colonnades and recessed front window faces.
 for(let n=-5;n<=5;n++){
  if(Math.abs(n)<2)continue;
  const x=n*4;
  cylinder(root,.29,.36,8.6,stone,x,4.3,5,10);
  box(root,2.6,4.3,.3,ivory(0x866c53,.75),x,4,3.8);
  box(root,3.4,.3,.45,gold,x,7,5.1);
 }
}
function makeStonePaverMaterial(){
 // Original procedural stone grain and veins — avoids unlicensed texture files.
 const canvas=document.createElement("canvas");canvas.width=canvas.height=256;
 const ctx=canvas.getContext("2d");
 if(!ctx)return ivory(0xeae1d3,.73);
 ctx.fillStyle="#ece4d6";ctx.fillRect(0,0,256,256);
 let seed=19;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<3200;i++){
  const v=158+Math.floor(random()*91),x=random()*256,y=random()*256;
  ctx.fillStyle=`rgba(${v},${Math.floor(v*.95)},${Math.floor(v*.83)},${.018+random()*.12})`;
  const size=.25+random()*1.4;ctx.fillRect(x,y,size,size);
 }
 for(let vein=0;vein<5;vein++){
  ctx.beginPath();ctx.moveTo(-15,random()*256);
  ctx.bezierCurveTo(40,random()*256,145,random()*256,275,random()*256);
  ctx.strokeStyle=vein%2?"rgba(155,135,112,.10)":"rgba(255,249,232,.23)";
  ctx.lineWidth=.6+random()*1.8;ctx.stroke();
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 texture.anisotropy=4;return new THREE.MeshStandardMaterial({map:texture,roughness:.62,metalness:.015});
}
function createCity(scene:THREE.Scene){
 // Procedural PBR-inspired world: no third-party asset licensing or static backdrop.
 const warmRoad=new THREE.MeshStandardMaterial({color:0xe5d7bb,roughness:.78,metalness:.015});
 const road=mesh(scene,new THREE.PlaneGeometry(110,450),warmRoad,0,-.085,-48,false);road.rotation.x=-Math.PI/2;road.receiveShadow=true;
 const paverGeometry=new THREE.BoxGeometry(1.94,.055,2.55);
 const tileA=new THREE.InstancedMesh(paverGeometry,makeStonePaverMaterial(),BOULEVARD.paverRows*BOULEVARD.paverColumns);
 const dummy=new THREE.Object3D();let index=0;
 for(let row=0;row<BOULEVARD.paverRows;row++)for(let col=0;col<BOULEVARD.paverColumns;col++){
  dummy.position.set((col-7)*2+((row%2)*.6),.018,69-row*2.55);dummy.rotation.y=0;dummy.updateMatrix();
  tileA.setMatrixAt(index,dummy.matrix);
  tileA.setColorAt(index,new THREE.Color().setHSL(.104+(row%5)*.001,.20,.80+(Math.sin(row*13.5+col*7.1)*.034)));
  index++;
 }
 tileA.instanceMatrix.needsUpdate=true;tileA.receiveShadow=true;tileA.castShadow=false;scene.add(tileA);
 const sideMat=ivory(0xf9edd5,.69);
 for(const side of [-1,1]){
  box(scene,2.2,.44,245,sideMat,side*9.5,.12,-48.5);
  for(let i=0;i<BOULEVARD.palmsPerSide;i++){
   const z=59-i*14;
   palmTree(scene,side*13.7,z,i+side*19);
   // Raised planter with real volume, leaves, and clusters of flowers.
   box(scene,2,.68,3,stone,side*10.1,.34,z);
   for(let a=0;a<6;a++){
    const xx=side*10.1+Math.sin(a*2.4)*.63,zz=z+Math.cos(a*1.7)*1;
    globe(scene,.49,leaf,xx,.9,zz);
    globe(scene,.115,ivory(a%2?0xee7994:0xffe6a0,.88),xx+.16,1.11,zz+.2);
   }
   if(i%2===0){
    const x=side*11.5;
    cylinder(scene,.13,.17,4.5,ivory(0x3c3327,.42),x,2.25,z+5);
    box(scene,.72,.72,.72,ivory(0x3c3427,.3),x,4.62,z+5);
    globe(scene,.24,new THREE.MeshStandardMaterial({color:0xffd58e,emissive:0xffd388,emissiveIntensity:.35}),x,4.65,z+5);
   }
  }
  for(let b=0;b<BOULEVARD.buildingsPerSide;b++){
   const z=65-b*18,x=side*(24.5+(b%3)*.3);
   const building=ivory(b%3===0?0xe9d8ba:b%3===1?0xf6e9d2:0xeedfc2,.75);
   box(scene,9,7.5,15,building,x,3.75,z);
   box(scene,10,.45,16,trim,x,7.7,z);
   for(const zOff of [-5,0,5])arch(scene,x-side*4,z+zOff,side);
   for(let j=0;j<2;j++){
    box(scene,.85,1.7,.18,ivory(0x62959c,.30),x-side*4.61,4.4,z+(j?4:-4));
   }
  }
 }
 mosque(scene);
 // Decorative city residents add true scale; no private identity/photo.
 for(let i=0;i<13;i++){
  const z=39-i*15,x=(i%2?1:-1)*(6.8+(i%3)*1.5);
  const npc=new THREE.Group();npc.position.set(x,0,z);scene.add(npc);
  const garment=ivory(i%3===0?0xeadcc3:i%3===1?0x26705c:0xdfceb0,.86);
  cylinder(npc,.26,.40,1.38,garment,0,.75,0,12);
  globe(npc,.16,ivory(0x996d4f,.85),0,1.62,0);
  cylinder(npc,.17,.17,.1,trim,0,1.77,0);
 }
 return {paving:tileA};
}
export default function BoulevardGame(){
 const mount=useRef<HTMLDivElement>(null);
 const inputs=useRef<Record<MoveKey,boolean>>({w:false,a:false,s:false,d:false,space:false,shift:false});
 const sound=useRef<AudioContext|null>(null),audioEnabled=useRef(false);
 const [muted,setMuted]=useState(true),[message,setMessage]=useState(""),[fps,setFps]=useState(0);
 const muteRef=useRef(true);useEffect(()=>{muteRef.current=muted},[muted]);
 useEffect(()=>{
  const holder=mount.current;if(!holder)return;
  let renderer:THREE.WebGLRenderer|null=null,raf=0,observer:ResizeObserver|null=null;
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});
   const isPhone=matchMedia("(pointer:coarse)").matches;
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,isPhone?BOULEVARD.phoneDpr:BOULEVARD.desktopDpr));
   renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.52;
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
   holder.appendChild(renderer.domElement);renderer.domElement.className=styles.canvas;
   const scene=new THREE.Scene();scene.background=new THREE.Color(0xc4e8ff);scene.fog=new THREE.Fog(0xc4e8ff,105,310);
   const hemi=new THREE.HemisphereLight(0xe8f5ff,0xd4b897,2.2);scene.add(hemi);
   const sun=new THREE.DirectionalLight(0xfff1d3,3.2);sun.position.set(-43,68,31);sun.castShadow=true;
   sun.shadow.mapSize.set(isPhone?1024:2048,isPhone?1024:2048);sun.shadow.camera.left=-72;sun.shadow.camera.right=72;sun.shadow.camera.top=72;sun.shadow.camera.bottom=-72;sun.shadow.camera.near=1;sun.shadow.camera.far=240;sun.shadow.bias=-.0002;scene.add(sun);
   const camera=new THREE.PerspectiveCamera(67,1,.08,390);
   createCity(scene);
   const rig=createExplorer();scene.add(rig.group);
   const player:{x:number;z:number;y:number;vy:number;heading:number;onFloor:boolean}={x:BOULEVARD.playerStart.x,z:BOULEVARD.playerStart.z,y:0,vy:0,heading:0,onFloor:true};
   rig.group.position.set(player.x,0,player.z);
   camera.position.set(0,3.5,player.z+8);
   const clock=new THREE.Clock();let stepAt=0,lastFpsAt=performance.now(),frameCount=0,frameAge=0;
   const render=(time:number)=>{
    const dt=Math.min(.05,clock.getDelta());const keys=inputs.current;
    let dx=Number(keys.d)-Number(keys.a),dz=Number(keys.s)-Number(keys.w);
    const length=Math.max(1,Math.hypot(dx,dz));dx/=length;dz/=length;
    const pace=keys.shift?BOULEVARD.runSpeed:BOULEVARD.walkSpeed;
    let velocity=scene.userData.velocity as {x:number;z:number}|undefined;
    velocity=groundVelocity(velocity||{x:0,z:0},{x:dx*pace,z:dz*pace},dt);
    scene.userData.velocity=velocity;
    const proposed=clampWalk(player.x+velocity.x*dt,player.z+velocity.z*dt);
    player.x=proposed.x;player.z=proposed.z;
    if(keys.space&&player.onFloor){player.vy=BOULEVARD.jumpSpeed;player.onFloor=false;keys.space=false;if(!muteRef.current)playCue(sound.current,"jump");}
    player.vy-=BOULEVARD.gravity*dt;player.y=Math.max(0,player.y+player.vy*dt);
    if(player.y<=0){if(!player.onFloor&&player.vy<-.6&&!muteRef.current)playCue(sound.current,"land");player.onFloor=true;player.vy=0;}
    const movement=Math.hypot(velocity.x,velocity.z);
    if(movement>.15){const yaw=Math.atan2(velocity.x,-velocity.z);player.heading+=Math.atan2(Math.sin(yaw-player.heading),Math.cos(yaw-player.heading))*Math.min(1,dt*9);}
    rig.group.rotation.y=player.heading;rig.group.position.set(player.x,player.y+(movement>1&&player.onFloor?Math.sin(time*.013*movement)*.016:0),player.z);
    const swing=player.onFloor?Math.sin(time*.009*movement)*Math.min(.5,movement*.09):0;
    rig.arms[0].rotation.x=swing;rig.arms[1].rotation.x=-swing;
    rig.legs[0].rotation.x=-swing;rig.legs[1].rotation.x=swing;
    if(player.onFloor&&movement>1.3&&!muteRef.current&&time-stepAt>cadence(movement)){
     stepAt=time;playCue(sound.current,"step","stone");
    }
    const look=new THREE.Vector3(player.x,player.y+1.45,player.z-2);
    const desired=new THREE.Vector3(player.x,player.y+3.20,player.z+7.4);
    camera.position.lerp(desired,1-Math.exp(-5*dt));camera.lookAt(look);
    // Frustum-based lighting follows the player, avoiding giant phone shadow maps.
    sun.position.set(player.x-43,68,player.z+31);sun.target.position.set(player.x,0,player.z-40);sun.target.updateMatrixWorld();
    renderer!.render(scene,camera);
    frameCount++;frameAge+=dt;
    if(frameAge>4){setFps(Math.round(frameCount/frameAge));frameAge=0;frameCount=0;}
    raf=requestAnimationFrame(render);
   };
   const resize=()=>{const w=Math.max(holder.clientWidth,1),h=Math.max(holder.clientHeight,1);renderer!.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
   observer=new ResizeObserver(resize);observer.observe(holder);resize();
   raf=requestAnimationFrame(render);
   return ()=>{cancelAnimationFrame(raf);observer?.disconnect();holder.removeChild(renderer!.domElement);scene.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.geometry.dispose();for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){if(mat instanceof THREE.MeshStandardMaterial)mat.map?.dispose();mat.dispose();}}});renderer!.dispose();};
  }catch(e){setMessage(e instanceof Error?e.message:"3D graphics are unavailable.");if(renderer){renderer.dispose();renderer.domElement.remove();}}
 },[]);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;const key=e.key.toLowerCase();if(key==="arrowup"||key==="w")inputs.current.w=true;else if(key==="arrowdown"||key==="s")inputs.current.s=true;else if(key==="arrowleft"||key==="a")inputs.current.a=true;else if(key==="arrowright"||key==="d")inputs.current.d=true;else if(key==="shift")inputs.current.shift=true;else if(key===" ")inputs.current.space=true;else return;e.preventDefault()};
  const up=(e:KeyboardEvent)=>{const key=e.key.toLowerCase();if(key==="arrowup"||key==="w")inputs.current.w=false;else if(key==="arrowdown"||key==="s")inputs.current.s=false;else if(key==="arrowleft"||key==="a")inputs.current.a=false;else if(key==="arrowright"||key==="d")inputs.current.d=false;else if(key==="shift")inputs.current.shift=false;else if(key===" ")inputs.current.space=false;};
  const reset=()=>{for(const key of Object.keys(inputs.current) as MoveKey[])inputs.current[key]=false};
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",reset);
  return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",reset)};
 },[]);
 const toggleSound=async()=>{
  if(!muted){setMuted(true);return;}
  try{
   if(typeof AudioContext==="undefined"){setMessage("Audio unavailable in this browser.");return;}
   sound.current??=new AudioContext();await sound.current.resume();
   if(sound.current.state!=="running"){setMessage("Tap again to enable sound.");return;}
   audioEnabled.current=true;setMuted(false);
  }catch{setMessage("Browser sound permission was not granted.");}
 };
 useEffect(()=>()=>{void sound.current?.close();sound.current=null},[]);
 const touch=(key:MoveKey)=>({
  onPointerDown:(e:React.PointerEvent<HTMLButtonElement>)=>{e.preventDefault();inputs.current[key]=true;e.currentTarget.setPointerCapture(e.pointerId)},
  onPointerUp:(e:React.PointerEvent<HTMLButtonElement>)=>{inputs.current[key]=false;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)},
  onPointerCancel:()=>{inputs.current[key]=false},
  onLostPointerCapture:()=>{inputs.current[key]=false}
 });
 return <main className={styles.root} aria-label="Cinematic 3D adventure boulevard game">
  <div className={styles.canvas} ref={mount} aria-hidden="true"/>
  {message&&<div role="status" className={styles.error}>{message}</div>}
  <header className={styles.hud}>
   <div className={styles.title}><strong>1Muslim.Live · Living Boulevard</strong><small>Bright-day playable 3D concept · imagined mosque-city world</small></div>
   <div className={styles.actions}>
    <button className={styles.button} onClick={()=>void toggleSound()} aria-pressed={!muted}>{muted?"🔇 Sound off":"🔊 Sound on"}</button>
    <button className={styles.button} onClick={()=>{window.location.href="/search"}}>Close ✕</button>
   </div>
  </header>
  <div className={styles.mobile} aria-label="Touch game controls">
   <div className={styles.dpad}><button {...touch("w")} className={`${styles.touch} ${styles.walk}`} aria-label="Walk forward">↑</button><button {...touch("a")} className={`${styles.touch} ${styles.left}`} aria-label="Walk left">←</button><button {...touch("s")} className={`${styles.touch} ${styles.back}`} aria-label="Walk back">↓</button><button {...touch("d")} className={`${styles.touch} ${styles.right}`} aria-label="Walk right">→</button></div>
   <button {...touch("space")} className={`${styles.touch} ${styles.jump}`} aria-label="Jump">JUMP</button>
  </div>
  <div className={styles.help}>WASD / arrows to explore · Shift to run · Space to jump · {fps>0?fps+" FPS":"Cinematic daylight"}</div>
 </main>
}
