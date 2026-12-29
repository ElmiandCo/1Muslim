"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import * as THREE from "three";
import styles from "./OneWordFlight.module.css";

const MISSIONS=["WHAT IS THE MESSAGE","LEARN TO FLY","REACH FOR THE STARS","ONE WORD AT A TIME","KNOWLEDGE IS POWER"];
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
type Shot={x:number;y:number;z:number};
export default function OneWordFlight(){
 const mount=useRef<HTMLDivElement>(null);
 const keys=useRef(new Set<string>());
 const state=useRef({x:0,y:0,shots:[] as Shot[],enemyShots:[] as Shot[],phase:0,health:100,score:0,accuracy:0,attempts:0,done:0});
 const [mission,setMission]=useState(0),[progress,setProgress]=useState(0),[health,setHealth]=useState(100),[score,setScore]=useState(0),[status,setStatus]=useState("Fly, aim and type the highlighted letter."),[running,setRunning]=useState(false);
 const runningRef=useRef(false),missionRef=useRef(0),progressRef=useRef(0);
 const start=useCallback(()=>{state.current={x:0,y:0,shots:[],enemyShots:[],phase:0,health:100,score:0,accuracy:0,attempts:0,done:0};progressRef.current=0;missionRef.current=0;setMission(0);setProgress(0);setHealth(100);setScore(0);setStatus("Type the highlighted letters to fire. Dodge incoming energy bolts.");runningRef.current=true;setRunning(true)},[]);
 const typeLetter=useCallback((letter:string)=>{
  if(!runningRef.current)return;
  const text=MISSIONS[missionRef.current];let p=progressRef.current;
  while(text[p]===" ")p++;
  if(p>=text.length)return;
  state.current.attempts++;
  if(letter.toUpperCase()!==text[p]){setStatus("Try "+text[p]+" — keep flying!");return}
  state.current.accuracy++;state.current.score+=100;state.current.shots.push({x:state.current.x,y:state.current.y,z:0});
  p++;while(text[p]===" ")p++;
  progressRef.current=p;setProgress(p);setScore(state.current.score);setStatus("Direct hit! "+text[p%text.length]);
  if(p>=text.length){if(missionRef.current===MISSIONS.length-1){runningRef.current=false;setRunning(false);setStatus("Mission complete! Score: "+state.current.score+" · Accuracy: "+Math.round(100*state.current.accuracy/Math.max(1,state.current.attempts))+"%");}else{missionRef.current++;progressRef.current=0;setMission(missionRef.current);setProgress(0);setStatus("New mission: "+MISSIONS[missionRef.current]);}}
 },[]);
 useEffect(()=>{const down=(e:KeyboardEvent)=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," "].includes(e.key)){e.preventDefault();keys.current.add(e.key)}else if(/^[a-z]$/i.test(e.key)){typeLetter(e.key)}};const up=(e:KeyboardEvent)=>keys.current.delete(e.key);window.addEventListener("keydown",down);window.addEventListener("keyup",up);return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up)}},[typeLetter]);
 useEffect(()=>{
  const host=mount.current;if(!host)return;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x070e2c);scene.fog=new THREE.FogExp2(0x080d2b,.008);
  const camera=new THREE.PerspectiveCamera(62,1,.1,1500);camera.position.set(0,10,28);camera.lookAt(0,2,-85);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0x9bc8ff,0x142048,2.2));const light=new THREE.DirectionalLight(0xffedcd,3);light.position.set(-40,65,40);scene.add(light);
  const mat=(c:number,metalness=.15)=>new THREE.MeshStandardMaterial({color:c,metalness,roughness:.36});
  const ship=new THREE.Group();scene.add(ship);
  const body=new THREE.Mesh(new THREE.ConeGeometry(1.5,10,12),mat(0xdce8f8,.8));body.rotation.x=-Math.PI/2;ship.add(body);
  const wing=new THREE.Mesh(new THREE.BoxGeometry(15,.22,3.3),mat(0x8dc8f7,.7));wing.position.z=1;ship.add(wing);
  const cockpit=new THREE.Mesh(new THREE.SphereGeometry(1.1,16,12),mat(0x2f79b8,.4));cockpit.scale.set(.9,.55,1.6);cockpit.position.set(0,.8,-.8);ship.add(cockpit);
  for(const x of [-4,4]){const engine=new THREE.Mesh(new THREE.CylinderGeometry(.65,.9,3,12),mat(0x667eaa,.8));engine.rotation.x=Math.PI/2;engine.position.set(x,-.3,2);ship.add(engine);const glow=new THREE.PointLight(0x54c9ff,3,20);glow.position.set(x,-.3,3);ship.add(glow)}
  const targets:THREE.Group[]=[];for(let i=0;i<7;i++){const g=new THREE.Group();const hull=new THREE.Mesh(new THREE.SphereGeometry(2.4,12,8),mat(0x8957e9,.6));hull.scale.set(1.6,.45,1);g.add(hull);const dome=new THREE.Mesh(new THREE.SphereGeometry(1.3,12,8),mat(0x60e6f3,.4));dome.position.y=.8;g.add(dome);g.position.set((i-3)*9,4+Math.sin(i)*4,-65-i*13);scene.add(g);targets.push(g)}
  const stars=new THREE.BufferGeometry(),positions=new Float32Array(1500*3);for(let i=0;i<1500;i++){positions[i*3]=(Math.random()-.5)*550;positions[i*3+1]=(Math.random()-.5)*240;positions[i*3+2]=-Math.random()*700}stars.setAttribute("position",new THREE.BufferAttribute(positions,3));const starField=new THREE.Points(stars,new THREE.PointsMaterial({color:0xc9e7ff,size:.85,sizeAttenuation:true}));scene.add(starField);
  const bullets:THREE.Mesh[]=[];const bulletMat=new THREE.MeshBasicMaterial({color:0x7cfaff});const enemyMat=new THREE.MeshBasicMaterial({color:0xff8b73});
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix()};resize();const observer=new ResizeObserver(resize);observer.observe(host);
  let frame=0,last=performance.now(),lastShot=0,alive=true;const animate=(now:number)=>{if(!alive)return;frame=requestAnimationFrame(animate);const dt=Math.min(.04,(now-last)/1000);last=now;const s=state.current;
   if(runningRef.current){const k=keys.current;const dx=Number(k.has("ArrowRight")||k.has("d"))-Number(k.has("ArrowLeft")||k.has("a"));const dy=Number(k.has("ArrowUp")||k.has("w"))-Number(k.has("ArrowDown")||k.has("s"));s.x=clamp(s.x+dx*22*dt,-19,19);s.y=clamp(s.y+dy*15*dt,-8,13);
    if(now-lastShot>1800){lastShot=now;const from=targets[Math.floor(Math.random()*targets.length)];const shot=new THREE.Mesh(new THREE.SphereGeometry(.65,8,8),enemyMat);shot.position.copy(from.position);scene.add(shot);bullets.push(shot)}
   }
   ship.position.set(s.x,s.y,8);ship.rotation.z+=(clamp((Number(keys.current.has("ArrowLeft"))-Number(keys.current.has("ArrowRight")))*.3,-.3,.3)-ship.rotation.z)*.12;ship.rotation.x=Math.sin(now*.002)*.025;
   for(let i=0;i<targets.length;i++){const t=targets[i];t.position.y=4+Math.sin(now*.0015+i)*3;t.rotation.y+=dt*.3;t.position.z+=dt*(runningRef.current?8:1);if(t.position.z>15)t.position.z=-135}
   for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.position.z+=dt*24;b.position.x+=(s.x-b.position.x)*dt*.2;if(b.position.z>7){if(runningRef.current&&Math.abs(b.position.x-s.x)<3&&Math.abs(b.position.y-s.y)<4){s.health=Math.max(0,s.health-10);setHealth(s.health);if(!s.health){runningRef.current=false;setRunning(false);setStatus("Shields down. Try again!")}}scene.remove(b);b.geometry.dispose();bullets.splice(i,1)}}
   renderer.render(scene,camera)
  };frame=requestAnimationFrame(animate);
  return()=>{alive=false;cancelAnimationFrame(frame);observer.disconnect();host.removeChild(renderer.domElement);scene.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.geometry.dispose();if(Array.isArray(obj.material))obj.material.forEach(m=>m.dispose());else obj.material.dispose()}});stars.dispose();renderer.dispose()};
 },[]);
 const text=MISSIONS[mission];const current=text.slice(progress).trimStart()[0]||"✓";
 return <main className={styles.page}><header className={styles.header}><Link href="/onekid/games">‹ Game Labs</Link><strong>ONE WORD</strong><span>Key Me Adventures</span></header><div className={styles.stage} ref={mount} role="img" aria-label="Three-dimensional aircraft flying among alien spaceships"/><div className={styles.hud}><span>⭐ {score}</span><span>🛡 {health}%</span><span>Mission {mission+1}/{MISSIONS.length}</span></div><div className={styles.phrase} aria-live="polite"><span>{text.slice(0,progress)}</span><strong>{current}</strong>{text.slice(progress+1)}</div><p className={styles.status} role="status">{status}</p>{!running&&<button type="button" className={styles.start} onClick={start}>{health===0?"Retry flight":score?"Play again":"Start flight"}</button>}<div className={styles.controls}><div className={styles.steering}>{[["↑","ArrowUp"],["←","ArrowLeft"],["↓","ArrowDown"],["→","ArrowRight"]].map(([label,key])=><button key={key} type="button" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);keys.current.add(key)}} onPointerUp={()=>keys.current.delete(key)} onPointerCancel={()=>keys.current.delete(key)}>{label}</button>)}</div><div className={styles.keyboard}>{Array.from(new Set(MISSIONS[mission].replaceAll(" ","").split(""))).map(letter=><button key={letter} type="button" onClick={()=>typeLetter(letter)} aria-label={"Type "+letter}>{letter}</button>)}</div></div><p className={styles.tip}>Use arrow keys or touch steering to dodge. Type matching letters to fire. No accounts or purchases required.</p></main>
}
