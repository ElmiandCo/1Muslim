import {viewportBox} from "../lib/hudhud-continuity";

/** Keep the actual media elements mounted. The top layer escapes transformed
 * Search ancestors and tracks the visible iOS viewport, including the keyboard. */
export function watchHomeViewport(root:HTMLElement){
 const vp=window.visualViewport;
 let opened=false,frame=0,scrollX=0,scrollY=0;
 const page=document.documentElement,body=document.body;
 let unlock=()=>{};
 const fit=()=>{
  const box=viewportBox(vp?.width||innerWidth,vp?.height||innerHeight,vp?.offsetLeft||0,vp?.offsetTop||0);
  for(const [key,value] of Object.entries(box))root.style.setProperty("--hh-view-"+key,value+"px");
 };
 const resize=()=>{if(opened){cancelAnimationFrame(frame);frame=requestAnimationFrame(fit)}};
 const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&opened)delete root.dataset.full};
 function sync(){
  if(opened===!!root.dataset.full)return;
  opened=!!root.dataset.full;
  if(!opened){unlock();return}
  scrollX=window.scrollX;scrollY=window.scrollY;
  const prior=page.style.overflow,position=body.style.position,top=body.style.top,width=body.style.width;
  page.style.overflow="hidden";body.style.position="fixed";body.style.top=-scrollY+"px";body.style.width="100%";
  fit();
  if(typeof root.showPopover==="function"){
   try{root.setAttribute("popover","manual");root.showPopover()}catch{root.removeAttribute("popover")}
  }
  unlock=()=>{
   cancelAnimationFrame(frame);
   if(root.hasAttribute("popover")){
    try{root.hidePopover()}catch{/* already closed by navigation */}
    root.removeAttribute("popover");
   }
   page.style.overflow=prior;body.style.position=position;body.style.top=top;body.style.width=width;
   for(const key of ["width","height","left","top"])root.style.removeProperty("--hh-view-"+key);
   window.scrollTo({left:scrollX,top:scrollY,behavior:"instant"});unlock=()=>{};
  };
 }
 const observer=new MutationObserver(sync);
 observer.observe(root,{attributes:true,attributeFilter:["data-full"]});sync();
 window.addEventListener("resize",resize);window.addEventListener("keydown",escape);
 vp?.addEventListener("resize",resize);vp?.addEventListener("scroll",resize);
 return()=>{
  observer.disconnect();unlock();window.removeEventListener("resize",resize);window.removeEventListener("keydown",escape);
  vp?.removeEventListener("resize",resize);vp?.removeEventListener("scroll",resize);
 };
}
