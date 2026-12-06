"use client";

import {useEffect,useRef} from "react";

type NanoActivity={
 listening:boolean;userSpeaking:boolean;transcript:string;soundLevel:number;
 speaking:boolean;processing:boolean;hasSearchText:boolean;
};
type Props={
 activity:React.MutableRefObject<NanoActivity>;
 motion:React.MutableRefObject<{mode:"idle"|"user"|"hudhud"|"processing";user:number;hud:number;morph:number;processing:number}>;
 textChangedAt:React.MutableRefObject<number>;
 magneticField:React.MutableRefObject<{x:number;y:number}>;
 birdRef:React.RefObject<HTMLImageElement|null>;
 onReady:()=>void;
 onUnavailable?:()=>void;
};
const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
const fract=(x:number)=>x-Math.floor(x);
const rand=(x:number)=>fract(Math.sin(x*52.38+24.81)*21573.189);
function birdTarget(i:number):[number,number,number]{
 const a=rand(i*3+7)*Math.PI*2,r=Math.sqrt(rand(i*3+4));
 if(i%20<11)return[-.15+Math.cos(a)*r*.49,-.1+Math.sin(a)*r*.45,(rand(i+18)-.5)*.34];
 if(i%20<15){const k=(i%7)/6;return[-.52+k*.7+Math.cos(a)*.07,
  -.42-r*(.45+Math.sin(k*Math.PI)*.3),(rand(i+18)-.5)*.21]}
 if(i%20<18){const f=rand(i*3+1);return[.23+f*.92,-.16+f*.11,(rand(i+18)-.5)*.15]}
 return[-.26+rand(i*3+4)*.35,.26+rand(i*3+6)*.58,(rand(i+18)-.5)*.24];
}

/** The intended visual reference is a milky iridescent LIQUID-GLASS orb:
 * cyan, orchid, blue and pink diffuse ribbons, an almost-white open center,
 * and NO opaque midnight-blue sphere, wires or hard orbit rings.
 * Real 3D geometry and a low-power 2D fallback share the same art direction.
 */
export default function HudHudNanoWebGL({activity,motion,textChangedAt,magneticField,birdRef,onReady,onUnavailable}:Props){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const ready=useRef(onReady);ready.current=onReady;
 const unavailable=useRef(onUnavailable);unavailable.current=onUnavailable;
 useEffect(()=>{
  const canvas=canvasRef.current;
  if(!canvas||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let disposed=false,frame=0,clean=()=>{};
  void import("three").then(THREE=>{
   if(disposed||!canvas)return;
   const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
   if(!gl)return;
   let renderer:InstanceType<typeof THREE.WebGLRenderer>;
   try{
    renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,
     powerPreference:"high-performance",premultipliedAlpha:false});
   }catch{return}
   renderer.setClearColor(0xffffff,0);
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(39,1,.1,30);
   camera.position.set(0,0,4.35);
   const orbUniforms={
    uTime:{value:0},uEnergy:{value:0},uMorph:{value:0},uUser:{value:0},uNarrator:{value:0}
   };
   const orbMaterial=new THREE.ShaderMaterial({
    uniforms:orbUniforms,transparent:true,depthWrite:false,
    side:THREE.FrontSide,
    vertexShader:`
      uniform float uTime;uniform float uUser;uniform float uNarrator;
      varying vec3 vPosition;varying vec3 vViewNormal;
      void main(){
       vPosition=position;
       vViewNormal=normalize(normalMatrix*normal);
       float breathe=1.0+0.008*sin(uTime*1.5+position.y*5.4);
       vec3 p=position*breathe;
       p+=normal*(uUser*.027*sin(uTime*14.0+position.y*7.0)
          +uNarrator*.026*sin(uTime*11.0+position.x*8.0));
       p.y*=1.0+uUser*.055;
       vec4 mv=modelViewMatrix*vec4(p,1.0);
       gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader:`
      precision highp float;
      uniform float uTime;uniform float uEnergy;uniform float uMorph;
      uniform float uUser;uniform float uNarrator;
      varying vec3 vPosition;varying vec3 vViewNormal;
      float bell(float x,float width){float a=x/width;return exp(-a*a*1.6);}
      void main(){
       vec2 p=vPosition.xy/0.91;
       float radius=length(p);
       float a=atan(p.y,p.x);
       float t=uTime*0.32;
       float warp=0.18*sin(3.1*p.y+t)+0.12*sin(4.3*p.x-t*.71);
       float swirl=a+0.48*sin(radius*4.0-t)+warp;
       // Wide, feathered organic color streams rather than orbital strokes.
       float stream1=bell(sin(swirl*1.15+radius*2.7-t*.8),0.72);
       float stream2=bell(sin(swirl*1.43-radius*3.2+t*.65+1.8),0.68);
       float stream3=bell(sin(swirl*1.23+radius*3.7+t*.48+3.7),0.84);
       float cyanPatch=bell(p.x-.43-.11*sin(p.y*3.8+t),.63);
       float orchidPatch=bell(p.y-.57+.15*sin(p.x*4.2-t*.65),.53);
       float violetPatch=bell(p.x+.59-.15*sin(p.y*4.5+t*.57),.48);
       float lowerPink=bell(p.y+.72-.18*sin(p.x*4.3+t),.5);
       // A bright open pearlescent center is essential to the reference.
       float center=1.0-smoothstep(.15,.77,radius);
       float edge=pow(1.0-abs(normalize(vViewNormal).z),1.35);
       vec3 pearl=vec3(.983,.989,1.0);
       vec3 cyan=vec3(.21,.85,.92);
       vec3 electric=vec3(.31,.51,.99);
       vec3 pink=vec3(.97,.54,.85);
       vec3 lilac=vec3(.75,.59,.95);
       vec3 color=pearl;
       float aqua=clamp(cyanPatch*.32+stream1*.31,0.0,.66);
       float blue=clamp(violetPatch*.32+stream2*.31,0.0,.57);
       float rose=clamp(orchidPatch*.32+lowerPink*.17+stream3*.19,0.0,.56);
       color=mix(color,cyan,aqua);
       color=mix(color,electric,blue);
       color=mix(color,pink,rose);
       color=mix(color,lilac,stream2*stream3*.14);
       // The rim carries reflected rainbow light; never a dark boundary.
       vec3 iridescence=mix(cyan,pink,.5+.5*sin(a*2.4+t*.7));
       color=mix(color,iridescence,edge*.32);
       color=mix(color,vec3(1.0),center*.67);
       float glint=bell(p.x+.21,.11)*bell(p.y-.54,.17);
       color+=vec3(glint*.16);
       float voiceWave=.5+.5*sin(radius*16.0-uTime*16.0+swirl*2.0);
       color=mix(color,vec3(.42,.59,.98),uUser*voiceWave*.28);
       color=mix(color,vec3(.32,.92,.96),uNarrator*voiceWave*.25);
       color=mix(color,vec3(1.0),uEnergy*.045);
       float alpha=(.93-edge*.2)*(1.0-uMorph*.88);
       gl_FragColor=vec4(clamp(color,0.0,1.0),alpha);
      }
    `
   });
   const sphereGeometry=new THREE.SphereGeometry(.91,64,48);
   const sphere=new THREE.Mesh(sphereGeometry,orbMaterial);
   scene.add(sphere);
   // A broad translucent shell softens the silhouette: no wireframe torus.
   const shellMaterial=new THREE.ShaderMaterial({
    uniforms:orbUniforms,transparent:true,depthWrite:false,
    side:THREE.BackSide,blending:THREE.NormalBlending,
    vertexShader:`
      varying vec3 vNormal;varying vec3 vPosition;
      void main(){vNormal=normalize(normalMatrix*normal);vPosition=position;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
    `,
    fragmentShader:`
      precision mediump float;
      uniform float uTime;uniform float uMorph;
      varying vec3 vNormal;varying vec3 vPosition;
      void main(){
       float rim=pow(1.0-abs(vNormal.z),2.2);
       float tint=.5+.5*sin(atan(vPosition.y,vPosition.x)*2.0+uTime*.22);
       vec3 color=mix(vec3(.34,.9,.95),vec3(.96,.64,.96),tint);
       gl_FragColor=vec4(color,rim*.17*(1.0-uMorph*.85));
      }
    `
   });
   const shellGeometry=new THREE.SphereGeometry(.995,48,36);
   const shell=new THREE.Mesh(shellGeometry,shellMaterial);scene.add(shell);
   // Magnetic nanoparticles remain, but only as quiet light specks around
   // the liquid surface: no bright wreath or distracting orbital line work.
   const count=window.innerWidth<460?340:610;
   const positions=new Float32Array(count*3),home=new Float32Array(count*3),
    targets=new Float32Array(count*3),velocity=new Float32Array(count*3),
    colors=new Float32Array(count*3),sizes=new Float32Array(count);
   for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,angle=i*2.3999632297;
    const rad=Math.sqrt(Math.max(0,1-y*y)),r=.98+rand(i+5)*.1;
    const x=Math.cos(angle)*rad*r,z=Math.sin(angle)*rad*r;
    home.set([x,y*r,z],i*3);positions.set([x,y*r,z],i*3);
    targets.set(birdTarget(i),i*3);
    const color=new THREE.Color(["#9ceff7","#bdabfa","#ffffff","#f4b8ee"][i%4]);
    colors.set([color.r,color.g,color.b],i*3);
    sizes[i]=2.1+rand(i+65)*2.7;
   }
   const particleGeometry=new THREE.BufferGeometry();
   particleGeometry.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
   particleGeometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
   particleGeometry.setAttribute("size",new THREE.BufferAttribute(sizes,1));
   const particleMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:orbUniforms,
    vertexShader:`
      attribute float size;attribute vec3 color;
      varying vec3 vColor;
      void main(){vColor=color;vec4 view=modelViewMatrix*vec4(position,1.);
       gl_PointSize=clamp(size*5.8/-view.z,1.0,6.4);
       gl_Position=projectionMatrix*view;}
    `,
    fragmentShader:`
      precision mediump float;uniform float uMorph;varying vec3 vColor;
      void main(){float d=length(gl_PointCoord-vec2(.5));
       float alpha=(1.0-smoothstep(.08,.5,d))*(.13+uMorph*.6);
       gl_FragColor=vec4(vColor,alpha);}
    `
   });
   const particles=new THREE.Points(particleGeometry,particleMaterial);scene.add(particles);
   let previous=performance.now(),lost=false;
   const resize=()=>{
    if(disposed)return;
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
   };
   const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;
   observer?.observe(canvas);resize();
   const contextLost=(event:Event)=>{
    event.preventDefault();lost=true;cancelAnimationFrame(frame);
    canvas.style.opacity="0";unavailable.current?.();
   };
   canvas.addEventListener("webglcontextlost",contextLost);
   clean=()=>{
    cancelAnimationFrame(frame);observer?.disconnect();
    canvas.removeEventListener("webglcontextlost",contextLost);
    sphereGeometry.dispose();shellGeometry.dispose();orbMaterial.dispose();shellMaterial.dispose();
    particleGeometry.dispose();particleMaterial.dispose();renderer.dispose();
   };
   const render=(now:number)=>{
    if(disposed||lost)return;
    const dt=Math.min(40,Math.max(0,now-previous));previous=now;
    const {user,hud,morph:rawMorph}=motion.current;
    const energy=clamp01(hud+user*.5);
    const mix=rawMorph*rawMorph*(3-2*rawMorph);
    const f=magneticField.current,spin=now*.00011,c=Math.cos(spin),si=Math.sin(spin);
    for(let i=0;i<count;i++){
     const o=i*3,t=now*.0012+i*.009;
     const x=home[o]*c-home[o+2]*si,z=home[o]*si+home[o+2]*c;
     const destX=(x*(1-mix)+targets[o]*mix)+f.x*.12;
     const destY=(home[o+1]*(1-mix)+targets[o+1]*mix)+
      Math.sin(t)*.012+f.y*.12;
     const destZ=z*(1-mix)+targets[o+2]*mix;
     const k=dt/16.7; // bounded per-frame spring for 60/120Hz mobile screens
     velocity[o]=(velocity[o]+(destX-positions[o])*.024*k)*Math.pow(.78,k);
     velocity[o+1]=(velocity[o+1]+(destY-positions[o+1])*.024*k)*Math.pow(.78,k);
     velocity[o+2]=(velocity[o+2]+(destZ-positions[o+2])*.024*k)*Math.pow(.78,k);
     positions[o]+=velocity[o];positions[o+1]+=velocity[o+1];positions[o+2]+=velocity[o+2];
    }
    particleGeometry.attributes.position.needsUpdate=true;
    orbUniforms.uTime.value=now*.001;
    orbUniforms.uEnergy.value=energy;orbUniforms.uMorph.value=mix;
    orbUniforms.uUser.value=user;orbUniforms.uNarrator.value=hud;
    const buoy=Math.sin(now*.00115)*.045;
    sphere.position.y=buoy;shell.position.y=buoy;particles.position.y=buoy;
    sphere.rotation.y=now*.00015;shell.rotation.y=-now*.00009;
    sphere.scale.set(1+hud*.08-user*.025,1+user*.105+hud*.08,1+hud*.05);
    shell.scale.copy(sphere.scale);
    if(birdRef.current){
     birdRef.current.style.opacity=String(Math.max(0,(mix-.15)/.85));
     birdRef.current.style.transform="translate3d(0,"+(buoy*10)+"px,0) rotateY("+
      (Math.sin(now*.00075)*10+f.x*7)+"deg) rotateZ("+
      (Math.sin(now*.0005)*2.6)+"deg) scale("+(1+energy*.05)+")";
    }
    renderer.render(scene,camera);
    if(!document.hidden)frame=requestAnimationFrame(render);
   };
   render(performance.now());
   canvas.style.opacity="1";ready.current();
   const visible=()=>{if(!document.hidden&&!disposed&&!lost){
    previous=performance.now();cancelAnimationFrame(frame);frame=requestAnimationFrame(render);
   }};
   document.addEventListener("visibilitychange",visible);
   const previousClean=clean;clean=()=>{
    document.removeEventListener("visibilitychange",visible);previousClean();
   };
  }).catch(()=>{/* The parent's Canvas 2D pearl orb remains visible. */});
  return()=>{disposed=true;cancelAnimationFrame(frame);clean()};
 },[activity,textChangedAt,magneticField,birdRef]);
 return <canvas ref={canvasRef} className="hnOrbWebGL" aria-hidden="true"/>;
}
