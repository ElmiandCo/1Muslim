"use client";

import {useEffect,useRef} from "react";
import {fitOrbCamera} from "../lib/hudhud-orb-camera";

type Props={
 motion:React.MutableRefObject<{mode:"idle"|"user"|"hudhud"|"processing";user:number;hud:number;processing:number}>;
 magneticField:React.MutableRefObject<{x:number;y:number}>;
 onReady:()=>void;
 onUnavailable?:()=>void;
};
const clamp01=(x:number)=>Math.max(0,Math.min(1,x));
const fract=(x:number)=>x-Math.floor(x);
const rand=(x:number)=>fract(Math.sin(x*52.38+24.81)*21573.189);
/** An illuminated spectral sphere on a transparent canvas. The same voice
 * motion drives the GPU and the low-power Canvas2D fallback. */
export default function HudHudNanoWebGL({motion,magneticField,onReady,onUnavailable}:Props){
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
   renderer.setClearColor(0x000000,0);
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(39,1,.1,30);
   camera.position.set(0,0,4.35);
   const orbUniforms={
    uNight:{value:0},uTime:{value:0},uEnergy:{value:0},uUser:{value:0},uNarrator:{value:0}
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
       float breathe=1.0+0.006*sin(uTime*1.1+position.y*5.4);
       vec3 p=position*breathe;
       p+=normal*(uUser*.009*sin(uTime*4.0+position.y*7.0)
          +uNarrator*.011*sin(uTime*4.5+position.x*8.0));
       p.y*=1.0+uUser*.035;
       vec4 mv=modelViewMatrix*vec4(p,1.0);
       gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader:`
      precision highp float;
      uniform float uTime;uniform float uEnergy;uniform float uNight;
      uniform float uUser;uniform float uNarrator;
      varying vec3 vPosition;varying vec3 vViewNormal;
      float bell(float x,float width){float a=x/width;return exp(-a*a*1.6);}
      void main(){
       vec2 p=vPosition.xy/0.91;
       float radius=length(p);
       float a=atan(p.y,p.x);
       float t=uTime*.42;
       float edge=pow(1.0-abs(normalize(vViewNormal).z),1.7);
       // Narrow traveling isobars follow the sphere rather than floating as
       // flat stripes. Derivative smoothing keeps their width stable on iOS.
       float flow=p.y+.14*sin(p.x*5.0+t)+.065*sin(p.x*11.0-p.y*3.0-t*.7);
       float phase=flow*102.0+3.0*sin(p.x*3.0+t*.65);
       float filament=pow(.5+.5*cos(phase),7.0);
       float band=bell(p.x+.39+.12*sin(t+p.y*2.0),.43)
                 +bell(p.y+.65-.11*sin(t*.7),.25);
       float cool=clamp(.51-.43*p.x+.16*sin(t+p.y*2.0),0.0,1.0);
       vec3 cyan=vec3(.25,.96,1.0);
       vec3 violet=vec3(.67,.35,.99);
       vec3 pink=vec3(1.0,.43,.83);
       // Antialiased twill over a softly reflective white shell.
       vec3 n=normalize(vViewNormal);
       vec2 uv=vec2(n.x+n.y,n.y-n.x)*29.0+vec2(t*.24,0.0);
       vec2 yarn=cos(uv*3.14159);
       float weave=yarn.x*yarn.y*(1.0-smoothstep(.25,.85,length(fwidth(uv))));
       float light=max(0.0,dot(n,normalize(vec3(-.46,.65,.77))));
       vec3 pearl=mix(vec3(.71,.75,.88),vec3(.99,1.0,1.0),light)+.032*weave;
       pearl+=.10*pow(light,18.0);
       vec3 carbon=vec3(.009,.013,.027)+.042*light+.018*weave+.115*pow(light,20.0);
       pearl=mix(pearl,carbon,uNight);
       vec3 spectral=mix(pink,cyan,cool);
       spectral=mix(spectral,violet,.28+.2*sin(p.y*3.0+t));
       float contour=filament*(.28+1.07*clamp(band,0.0,1.0)+.3*edge);
       vec3 color=mix(pearl,spectral,min(.72,contour*.54+band*.09));
       // Broad light paths frame the moving threads without adding geometry.
       float cyanRibbon=bell(p.x+.73-.10*sin(p.y*3.0+t),.19)
                        *smoothstep(-.85,.12,p.y);
       float roseRibbon=bell(p.y+.72+.12*sin(p.x*4.0-t),.14)
                        *smoothstep(-.85,.7,p.x);
       color=mix(mix(color,cyan,cyanRibbon*.60),pink,roseRibbon*.54);
       color=mix(color,spectral,edge*(.56+.42*sin(a*3.0-t)*sin(a*3.0-t)));
       color+=mix(cyan,pink,.5+.5*sin(a*2.0+t))*pow(edge,4.0)*.32;
       float sweep=bell(p.y-.63-.12*sin(p.x*3.0+t*1.4),.08)
                   *bell(p.x+.2,.66);
       color+=mix(cyan,pink,.5+.5*sin(t+p.x*2.0))*sweep*.3;
       float voiceWave=.5+.5*sin(flow*18.0-uTime*12.0);
       color+=mix(violet,cyan,uNarrator)*voiceWave*(uUser+uNarrator)*.13;
       color+=spectral*uEnergy*.08;
       gl_FragColor=vec4(clamp(color,0.0,1.0),.98);
      }
    `
   });
   const sphereGeometry=new THREE.SphereGeometry(.91,64,48);
   const sphere=new THREE.Mesh(sphereGeometry,orbMaterial);
   scene.add(sphere);
   // A spectral shell provides dimensional rim light without a UI backdrop.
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
      uniform float uTime;
      varying vec3 vNormal;varying vec3 vPosition;
      void main(){
       float rim=pow(1.0-abs(vNormal.z),2.2);
       float tint=.5+.5*sin(atan(vPosition.y,vPosition.x)*2.0+uTime*.22);
       vec3 color=mix(vec3(.18,.91,.98),vec3(.95,.34,.87),tint);
       gl_FragColor=vec4(color,rim*.72);
      }
    `
   });
   const shellGeometry=new THREE.SphereGeometry(.995,48,36);
   const shell=new THREE.Mesh(shellGeometry,shellMaterial);scene.add(shell);
   // Sparse satellites give depth while the fine filaments stay on the orb.
   const count=window.innerWidth<460?190:340;
   const positions=new Float32Array(count*3),home=new Float32Array(count*3),
    velocity=new Float32Array(count*3),
    colors=new Float32Array(count*3),sizes=new Float32Array(count);
   for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,angle=i*2.3999632297;
    const rad=Math.sqrt(Math.max(0,1-y*y)),r=1.01+rand(i+5)*.11;
    const x=Math.cos(angle)*rad*r,z=Math.sin(angle)*rad*r;
    home.set([x,y*r,z],i*3);positions.set([x,y*r,z],i*3);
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
      precision mediump float;uniform float uEnergy;varying vec3 vColor;
      void main(){float d=length(gl_PointCoord-vec2(.5));
       float alpha=(1.0-smoothstep(.08,.5,d))*(.11+uEnergy*.28);
       gl_FragColor=vec4(vColor,alpha);}
    `
   });
   const particles=new THREE.Points(particleGeometry,particleMaterial);scene.add(particles);
   let previous=performance.now(),lost=false;
   const resize=()=>{
    if(disposed)return;
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    fitOrbCamera(camera,width,height);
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
    const {user,hud}=motion.current;
    const energy=clamp01(hud+user*.5);
    const f=magneticField.current,spin=now*.00011,c=Math.cos(spin),si=Math.sin(spin);
    for(let i=0;i<count;i++){
     const o=i*3,t=now*.0012+i*.009;
     const x=home[o]*c-home[o+2]*si,z=home[o]*si+home[o+2]*c;
     const destX=x+f.x*.12;
     const destY=home[o+1]+
      Math.sin(t)*.012+f.y*.12;
     const destZ=z;
     const k=dt/16.7; // bounded per-frame spring for 60/120Hz mobile screens
     velocity[o]=(velocity[o]+(destX-positions[o])*.024*k)*Math.pow(.78,k);
     velocity[o+1]=(velocity[o+1]+(destY-positions[o+1])*.024*k)*Math.pow(.78,k);
     velocity[o+2]=(velocity[o+2]+(destZ-positions[o+2])*.024*k)*Math.pow(.78,k);
     positions[o]+=velocity[o];positions[o+1]+=velocity[o+1];positions[o+2]+=velocity[o+2];
    }
    particleGeometry.attributes.position.needsUpdate=true;
    orbUniforms.uNight.value=canvas.closest('.hhPanes[data-night="true"],.smhNight,[data-visual-night="true"]')?1:0;
    orbUniforms.uTime.value=now*.001;
    orbUniforms.uEnergy.value=energy;
    orbUniforms.uUser.value=user;orbUniforms.uNarrator.value=hud;
    const buoy=Math.sin(now*.00115)*.035+energy*.052;
    sphere.position.y=buoy;shell.position.y=buoy;particles.position.y=buoy;
    sphere.rotation.y=now*.00015;shell.rotation.y=-now*.00009;
    sphere.scale.set(1+hud*.042+user*.03,1+user*.045+hud*.04,1+hud*.03+user*.025);
    shell.scale.copy(sphere.scale);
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
 },[magneticField,motion]);
 return <canvas ref={canvasRef} className="hnOrbWebGL" aria-hidden="true"/>;
}
