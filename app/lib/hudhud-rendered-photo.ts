import type {HudHudVisibleScene} from "./hudhud-live-screen-context";

/** A load event, a preloader, a hidden duplicate, and the outgoing slide
 * are not proof that the viewer can see the new source. */
export function photoInView(img:HTMLImageElement){
 if(document.hidden||!img.isConnected||!img.complete||!img.naturalWidth||!img.naturalHeight)return false;
 const rect=img.getBoundingClientRect();
 if(!rect.width||!rect.height||rect.bottom<=0||rect.top>=innerHeight||rect.right<=0||rect.left>=innerWidth)return false;
 // Each clipping ancestor further restricts the same visible area.
 let left=Math.max(0,rect.left),right=Math.min(innerWidth,rect.right),
  top=Math.max(0,rect.top),bottom=Math.min(innerHeight,rect.bottom);
 for(let el:HTMLElement|null=img;el;el=el.parentElement){
  const style=getComputedStyle(el);
  if(style.visibility==="hidden"||style.display==="none"||Number(style.opacity)<.05||el.hidden||el.inert)return false;
  if(style.overflow==="hidden"||style.overflow==="clip"){
   const bounds=el.getBoundingClientRect();
   if(bounds.width<=0||bounds.height<=0)return false;
   left=Math.max(left,bounds.left);right=Math.min(right,bounds.right);
   top=Math.max(top,bounds.top);bottom=Math.min(bottom,bounds.bottom);
   if(right<=left||bottom<=top)return false;
  }
  if(el.classList.contains("shcStoryOverlay")&&el.dataset.active!=="true")return false;
 }
 return true;
}

// A loaded DOM image can still stall during browser decoding. Release the
// existing Home failure/recovery path instead of leaving a frame pending.
export async function decodeHomePhoto(img:HTMLImageElement,src:string){
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  if(img.decode){
   const ready=await Promise.race([
    img.decode().then(()=>true,()=>false),
    new Promise<boolean>(resolve=>{timer=setTimeout(()=>resolve(false),4000)})
   ]);
   if(!ready)return false;
  }
  return img.complete&&img.naturalWidth>0&&img.naturalHeight>0&&
    (img.currentSrc||img.src)===src&&img.isConnected;
 }catch{return false}
 finally{if(timer!==undefined)clearTimeout(timer)}
}

export function watchHomePhoto(stage:HTMLElement,sources:HudHudVisibleScene[],
 publish:(scene:HudHudVisibleScene|null,valid?:()=>boolean)=>void){
 let alive=true,frame=0;
 const decoded=new WeakMap<HTMLImageElement,string>();
 const pending=new WeakMap<HTMLImageElement,string>();
 const selector=".shcStoryOverlay[data-active=true] img.hldPhotoCurrent, .shcPhotoFloat>img[data-home-photo], .hhTopicImpactStage>img[data-home-photo]";
 const check=()=>{
  if(!alive)return;
  const images=Array.from(stage.querySelectorAll<HTMLImageElement>(selector)).reverse();
  for(const img of images){
   const src=img.currentSrc||img.src;
   const scene=sources.find(photo=>photo.imageUrl===src);
   if(!scene||img.dataset.ready==="false"||!img.complete||!img.naturalWidth)continue;
   if(decoded.get(img)!==src){
    if(pending.get(img)!==src){
     pending.set(img,src);
     void decodeHomePhoto(img,src).then(ok=>{
      if(!alive||!ok)return;
      decoded.set(img,src);schedule();
     });
    }
    continue;
   }
   const visible=()=>alive&&stage.contains(img)&&(img.currentSrc||img.src)===src&&
     img.dataset.ready!=="false"&&photoInView(img);
   if(visible()){publish(scene,visible);return}
  }
  publish(null);
 };
 const schedule=()=>{
  if(!frame&&alive)frame=requestAnimationFrame(()=>{frame=0;check()});
 };
 // Observe image swaps, not word highlights or the audio animation.
 const observer=new MutationObserver(changes=>{
  if(changes.some(change=>change.attributeName==="data-media"||change.target instanceof HTMLImageElement||
   Array.from([...change.addedNodes,...change.removedNodes]).some(node=>
    node instanceof Element&&(node.matches(selector)||node.querySelector(selector)))))schedule();
 });
 observer.observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:["data-ready","src","data-media"]});
 const events=["load","error","transitionend","animationend"];
 for(const event of events)stage.addEventListener(event,schedule,true);
 document.addEventListener("visibilitychange",schedule);
 window.addEventListener("scroll",schedule,true);window.addEventListener("resize",schedule);
 schedule();
 return ()=>{
  alive=false;observer.disconnect();cancelAnimationFrame(frame);
  for(const event of events)stage.removeEventListener(event,schedule,true);
  document.removeEventListener("visibilitychange",schedule);
  window.removeEventListener("scroll",schedule,true);window.removeEventListener("resize",schedule);
  publish(null);
 };
}
