"use client";
import {useEffect,useRef} from "react";

type NanoActivity={
 listening:boolean;userSpeaking:boolean;transcript:string;soundLevel:number;
 speaking:boolean;processing:boolean;hasSearchText:boolean
};
type Props={
 activity:React.MutableRefObject<NanoActivity>;
 textChangedAt:React.MutableRefObject<number>;
 magneticField:React.MutableRefObject<{x:number;y:number}>;
 birdRef:React.RefObject<HTMLImageElement|null>;
 onReady:()=>void;
};
const saturate=(n:number)=>Math.max(0,Math.min(1,n));
const unit=(n:number)=>n-Math.floor(n);
const rand=(n:number)=>unit(Math.sin(n*52.38+24.81)*21573.189);
const eagle=(i:number):[number,number,number]=>{
 const t=rand(i*3+7)*Math.PI*2,r=Math.sqrt(rand(i*3+4));
 if(i%20<11)return[-.15+Math.cos(t)*r*.49,-.1+Math.sin(t)*r*.45,(rand(i+18)-.5)*.34];
 if(i%20<15){
  const k=(i%7)/6;
  return[-.52+k*.7+Math.cos(t)*.07,-.42-r*(.45+Math.sin(k*Math.PI)*.3),(rand(i+18)-.5)*.21];
 }
 if(i%20<18){
  const f=rand(i*3+1);
  return[.23+f*.92,-.16+f*.11+(rand(i+8)-.5)*.09,(rand(i+18)-.5)*.15];
 }
 return[-.26+rand(i*3+4)*.35,.26+rand(i*3+6)*.58,(rand(i+18)-.5)*.24];
};
/**
 * GPU scene, with a strict low-memory/2D fallback in the parent component.
 * Real 3D geometry, per-particle magnetic springs and multiple orbit layers.
 * The feather colors are a visual treatment, not a claim of real bird footage.
 */
export default function HudHudNanoWebGL({activity,textChangedAt,magneticField,birdRef,onReady}:Props){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const readyRef=useRef(onReady);readyRef.current=onReady;
 useEffect(()=>{
  const canvas=canvasRef.current;
  if(!canvas||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let disposed=false,frame=0,observer:ResizeObserver|null=null;
  let rendererCleanup=()=>{};
  void import("three").then(THREE=>{
   if(disposed||!canvas)return;
   const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
   if(!gl)return; // Never flash a blank stage on a device without WebGL2.
   let renderer:InstanceType<typeof THREE.WebGLRenderer>;
   try{renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,powerPreference:"high-performance"});}
   catch{return}
   renderer.setClearColor(0x000000,0);
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   const scene=new THREE.Scene();
   const camera=new THREE.PerspectiveCamera(40,1,.1,30);camera.position.set(0,0,4.7);
   scene.add(new THREE.AmbientLight(0xc7d8ff,1.4));
   const blueLight=new THREE.PointLight(0x6ddaff,27,8);blueLight.position.set(-1.8,-1.5,2.9);scene.add(blueLight);
   const lilacLight=new THREE.PointLight(0xae7df2,24,8);lilacLight.position.set(2.3,1.5,2);scene.add(lilacLight);
   const nucleusMaterial=new THREE.MeshPhysicalMaterial({
    color:0x263c99,metalness:.48,roughness:.21,clearcoat:1,clearcoatRoughness:.13,
    transparent:true,opacity:.89,depthWrite:false
   });
   const nucleus=new THREE.Mesh(new THREE.SphereGeometry(.84,48,32),nucleusMaterial);
   scene.add(nucleus);
   const innerMaterial=new THREE.MeshPhysicalMaterial({color:0x9bb8ff,metalness:.35,
    roughness:.28,transparent:true,opacity:.15,depthWrite:false});
   const inner=new THREE.Mesh(new THREE.IcosahedronGeometry(.93,2),innerMaterial);scene.add(inner);
   const rings:Array<InstanceType<typeof THREE.Mesh>>=[];
   for(let i=0;i<5;i++){
    const geometry=new THREE.TorusGeometry(1.03+i*.067,.011-i*.001,6,160);
    const material=new THREE.MeshBasicMaterial({color:[0x69e2fc,0xa09bfd,0xffffff,0x9c7eef,0x88cdff][i],
     transparent:true,opacity:.24+i*.07,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
    const ring=new THREE.Mesh(geometry,material);
    ring.rotation.set(.52+i*.43,.2+i*.48,.15+i*.18);rings.push(ring);scene.add(ring);
   }
   const count=window.innerWidth<460?1550:2450;
   const points=new Float32Array(count*3),base=new Float32Array(count*3),
    targets=new Float32Array(count*3),velocity=new Float32Array(count*3),
    colors=new Float32Array(count*3),sizes=new Float32Array(count);
   for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,angle=i*2.3999632297,radius=Math.sqrt(Math.max(0,1-y*y));
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
    base.set([x,y,z],i*3);
    points.set([x,y,z],i*3);
    const bird=eagle(i);targets.set([bird[0],bird[1],bird[2]],i*3);
    const color=new THREE.Color(["#6ec8ff","#9d86f6","#effaff","#bbc7ff","#dfbaf4"][i%5]);
    colors.set([color.r,color.g,color.b],i*3);
    sizes[i]=4.4+rand(i+68)*6.7;
   }
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute("position",new THREE.BufferAttribute(points,3).setUsage(THREE.DynamicDrawUsage));
   geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
   geometry.setAttribute("size",new THREE.BufferAttribute(sizes,1));
   const shader=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute float size;attribute vec3 color;varying vec3 vColor;
      void main(){vColor=color;vec4 view=modelViewMatrix*vec4(position,1.);
       gl_PointSize=clamp(size*6.6/-view.z,1.0,11.0);
       gl_Position=projectionMatrix*view;}
    `,
    fragmentShader:`
      precision mediump float;varying vec3 vColor;
      void main(){float d=length(gl_PointCoord-vec2(.5));
       float a=smoothstep(.52,.09,d)*.86;
       gl_FragColor=vec4(vColor,a);}
    `
   });
   const cloud=new THREE.Points(geometry,shader);scene.add(cloud);
   let prev=performance.now(),morph=0;
   const resize=()=>{
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
   };
   observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;
   observer?.observe(canvas);resize();
   let lost=false;
   const contextLost=(event:Event)=>{event.preventDefault();lost=true;cancelAnimationFrame(frame)};
   canvas.addEventListener("webglcontextlost",contextLost);
   rendererCleanup=()=>{
    cancelAnimationFrame(frame);observer?.disconnect();
    canvas.removeEventListener("webglcontextlost",contextLost);
    geometry.dispose();shader.dispose();nucleus.geometry.dispose();nucleusMaterial.dispose();
    inner.geometry.dispose();innerMaterial.dispose();
    rings.forEach(ring=>{ring.geometry.dispose();(ring.material as InstanceType<typeof THREE.MeshBasicMaterial>).dispose()});
    renderer.dispose();
   };
   const render=(now:number)=>{
    if(disposed||lost)return;
    const dt=Math.min(35,Math.max(0,now-prev));prev=now;
    const state=activity.current,energy=saturate(state.soundLevel);
    const wordsFresh=state.userSpeaking&&
     (state.transcript.trim()?now-textChangedAt.current<500:true);
    morph=saturate(morph+(wordsFresh&&!state.processing?dt/1700:-dt/700));
    const mix=morph*morph*(3-2*morph);
    const spin=now*.00012,rotCos=Math.cos(spin),rotSin=Math.sin(spin);
    const field=magneticField.current;
    const spring=.022,damping=.81;
    for(let i=0;i<count;i++){
     const o=i*3,depth=i%5,t=now*.0014+i*.008;
     const xr=base[o]*rotCos-base[o+2]*rotSin,
      zr=base[o]*rotSin+base[o+2]*rotCos;
     const bx=targets[o],by=targets[o+1],bz=targets[o+2];
     const wobble=Math.sin(t)*.019*(1+depth*.15);
     const destX=(xr*(1-mix)+bx*mix)*(1+depth*.026)+field.x*.16;
     const destY=(base[o+1]*(1-mix)+by*mix)+wobble+field.y*.16;
     const destZ=(zr*(1-mix)+bz*mix)+Math.cos(t)*.016;
     const dx=destX-points[o],dy=destY-points[o+1],dz=destZ-points[o+2];
     velocity[o]=(velocity[o]+dx*spring)*damping;
     velocity[o+1]=(velocity[o+1]+dy*spring)*damping;
     velocity[o+2]=(velocity[o+2]+dz*spring)*damping;
     points[o]+=velocity[o];points[o+1]+=velocity[o+1];points[o+2]+=velocity[o+2];
    }
    geometry.attributes.position.needsUpdate=true;
    const buoy=Math.sin(now*.0013)*.075;
    cloud.position.y=buoy;nucleus.position.y=buoy;inner.position.y=buoy;
    nucleus.rotation.y+=dt*.00018;inner.rotation.set(now*.00011,now*.0002,now*.00005);
    nucleus.scale.setScalar((1+energy*.13)*(1-mix*.2));
    nucleusMaterial.opacity=.89-mix*.79;
    innerMaterial.opacity=.16-mix*.12;
    for(let i=0;i<rings.length;i++){
     const ring=rings[i];ring.position.y=buoy;
     ring.rotation.y+=dt*(.00019+i*.00004);
     ring.rotation.z+=dt*(i%2?-.00011:.00013);
     (ring.material as InstanceType<typeof THREE.MeshBasicMaterial>).opacity=(.23+i*.065)*(1-mix*.58);
    }
    if(birdRef.current){
     birdRef.current.style.opacity=String(Math.max(0,(mix-.15)/.85));
     birdRef.current.style.transform="translate3d(0,"+(buoy*10)+"px,0) rotateY("+
      (Math.sin(now*.00075)*10+field.x*7)+"deg) rotateZ("+
      (Math.sin(now*.0005)*2.6)+"deg) scale("+(1+energy*.05)+")";
    }
    renderer.render(scene,camera);
    if(!document.hidden)frame=requestAnimationFrame(render);
   };
   render(performance.now());
   canvas.style.opacity="1";
   readyRef.current();
   const show=()=>{if(!document.hidden&&!disposed&&!lost){prev=performance.now();frame=requestAnimationFrame(render)}};
   document.addEventListener("visibilitychange",show);
   const priorCleanup=rendererCleanup;
   rendererCleanup=()=>{document.removeEventListener("visibilitychange",show);priorCleanup()};
  }).catch(()=>{/* Canvas-2D fallback remains available. */});
  return()=>{disposed=true;cancelAnimationFrame(frame);rendererCleanup()};
 },[activity,birdRef,magneticField,textChangedAt]);
 return <canvas ref={canvasRef} className="hnOrbWebGL" aria-hidden="true"/>;
}
