/** One cancellable page camera shared by explicit Home search submits and
 * committed navigation commands. It never reads/captures content or changes
 * the media framing, microphone, or current narration. */
export type HudHudPageDirection="scroll-top"|"scroll-bottom"|"scroll-up"|"scroll-down";
export const HUDHUD_PAGE_RETURN_MS=2000;
export function hudHudPageTarget(direction:HudHudPageDirection,current:number,viewport:number,maximum:number){
 const end=Math.max(0,maximum);
 return Math.max(0,Math.min(end,direction==="scroll-top"?0:direction==="scroll-bottom"?end:
  current+(direction==="scroll-up"?-1:1)*Math.max(1,viewport*.75)));
}
export function hudHudPageProgress(progress:number){const t=Math.max(0,Math.min(1,progress));return t*t*(3-2*t);}
let activeStop:(()=>void)|null=null;
export function animateHudHudPage(direction:HudHudPageDirection){
 if(typeof window==="undefined"||typeof document==="undefined")return;
 activeStop?.();
 const scroller=document.scrollingElement||document.documentElement;
 if(document.hidden||!scroller)return;
 const from=scroller.scrollTop,to=hudHudPageTarget(direction,from,scroller.clientHeight,scroller.scrollHeight-scroller.clientHeight);
 if(Math.abs(to-from)<1)return;
 const scroll=(top:number)=>window.scrollTo({top,behavior:"instant"});
 if(matchMedia("(prefers-reduced-motion: reduce)").matches){scroll(to);return}
 const path=location.pathname;const started=performance.now();let frame=0;
 const interrupts=["wheel","touchstart","pointerdown","keydown"] as const;
 const stop=()=>{
  cancelAnimationFrame(frame);
  for(const name of interrupts)window.removeEventListener(name,stop);
  document.removeEventListener("visibilitychange",stop);
  if(activeStop===stop)activeStop=null;
 };
 const tick=(now:number)=>{
  if(document.hidden||location.pathname!==path){stop();return}
  const t=Math.min(1,(now-started)/HUDHUD_PAGE_RETURN_MS);
  scroll(Math.max(0,Math.min(scroller.scrollHeight-scroller.clientHeight,from+(to-from)*hudHudPageProgress(t))));
  if(t<1)frame=requestAnimationFrame(tick);else stop();
 };
 activeStop=stop;
 for(const name of interrupts)window.addEventListener(name,stop,{once:true,passive:true});
 document.addEventListener("visibilitychange",stop);
 frame=requestAnimationFrame(tick);
}
