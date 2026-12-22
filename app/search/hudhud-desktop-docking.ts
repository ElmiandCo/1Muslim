/** Desktop-only drop geometry; both existing live surfaces remain mounted. */
export type DesktopDockTarget={mode:"side"|"stack";slot:"top"|"bottom";width:number;start:number;align:"left"|"center"|"right"};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function desktopDockTarget(x:number,y:number):DesktopDockTarget{
 x=clamp(Number.isFinite(x)?x:.5,0,1);y=clamp(Number.isFinite(y)?y:.5,0,1);
 const align=x<.34?"left":x>.66?"right":"center";
 if(y<=.25)return {mode:"stack",slot:"top",width:100,start:1,align:"center"};
 if(y>=.75&&x>=.68)return {mode:"stack",slot:"bottom",width:56,start:45,align:"right"};
 if(y>=.75&&x<=.32)return {mode:"stack",slot:"bottom",width:56,start:1,align:"left"};
 if(y>.25&&y<.75&&(x<.2||x>.8))return {mode:"side",slot:x<.5?"top":"bottom",width:100,start:1,align:"center"};
 const width=Math.round(clamp(100-Math.abs(x-.5)*100,56,100));
 const start=1+Math.round(clamp(x*100-width/2,0,100-width));
 return {mode:"stack",slot:y<.5?"top":"bottom",width,start,align};
}
export function desktopDockEnabled(host:HTMLElement){
 return !!host.dataset.desktopLayout&&matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)").matches&&
 !host.dataset.cinema&&host.dataset.nasa!=="true"&&host.dataset.pinned!=="true"&&host.dataset.chartFull!=="true"&&host.dataset.chatFull!=="true"&&!host.dataset.full;
}
export function desktopDockAt(host:HTMLElement,x:number,y:number){
 const r=host.getBoundingClientRect();
 if(!r.width||!r.height||x<r.left-16||x>r.right+16||y<r.top-16||y>r.bottom+16)return null;
 return desktopDockTarget((x-r.left)/r.width,(y-r.top)/r.height);
}
export function paintDesktopDock(host:HTMLElement,target:DesktopDockTarget|null){
 if(!target){delete host.dataset.desktopDrop;return}
 host.dataset.desktopDrop=target.mode;
 host.style.setProperty("--hh-drop-left",(target.mode==="side"?(target.slot==="top"?0:50):target.start-1)+"%");
 host.style.setProperty("--hh-drop-top",(target.mode==="side"?0:target.slot==="top"?0:50)+"%");
 host.style.setProperty("--hh-drop-width",(target.mode==="side"?50:target.width)+"%");
 host.style.setProperty("--hh-drop-height",(target.mode==="side"?100:50)+"%");
}
