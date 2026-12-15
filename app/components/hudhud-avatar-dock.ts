import {avoidEdge,exitEdge,type Edge} from "../lib/hudhud-continuity";

type Point={x:number;y:number};
/** A reversible handoff to the current Home avatar. No media or speech commands. */
export function avatarDock(root:HTMLElement,handle:HTMLButtonElement){
 let target:HTMLElement|null=null,timer=0;
 let avoided:{edge:Edge;session:string}|null=null;
 let restore=()=>{};
 function release(event?:Event){
  event?.preventDefault();event?.stopImmediatePropagation();
  clearTimeout(timer);restore();restore=()=>{};
  delete root.dataset.avatarDock;target=null;
  if(event)handle.focus({preventScroll:true});
 }
 function key(event:KeyboardEvent){
  if(event.key==="Enter"||event.key===" ")release(event);
 }
 return {
  throwOut(p:Point,v:Point,w:number,h:number){
   const edge=exitEdge(p,v,w,h);
   const avatar=root.closest(".smhPage,.dsPage")?.querySelector<HTMLElement>(".smhSearchForm .smhAvatar");
   if(!edge||!avatar||target||root.dataset.cinema||root.dataset.full)return false;
   target=avatar;avoided={edge,session:root.dataset.flightSession||""};
   root.dataset.avatarDock="away";
   const prior=["aria-label","role","tabindex","title"].map(name=>[name,avatar.getAttribute(name)] as const);
   const ring=document.createElement("span");ring.className="hhAvatarPulse";ring.setAttribute("aria-hidden","true");
   avatar.addEventListener("click",release,true);avatar.addEventListener("keydown",key,true);
   avatar.setAttribute("aria-label","Return HudHud to the presentation");avatar.title="Return HudHud";
   if(avatar.tagName!=="BUTTON"){avatar.tabIndex=0;avatar.setAttribute("role","button")}
   handle.setAttribute("inert","");
   timer=window.setTimeout(()=>{
    if(!avatar.isConnected||!root.isConnected){release();return}
    root.dataset.avatarDock="avatar";avatar.append(ring);avatar.dataset.orbDock="true";
   },1000);
   restore=()=>{
    ring.remove();delete avatar.dataset.orbDock;avatar.style.removeProperty("--dock-level");
    avatar.removeEventListener("click",release,true);avatar.removeEventListener("keydown",key,true);
    for(const [name,value] of prior)if(value===null)avatar.removeAttribute(name);else avatar.setAttribute(name,value);
    handle.removeAttribute("inert");
   };
   return true;
  },
  obstacle(w:number,h:number){
   if(avoided&&avoided.session!==(root.dataset.flightSession||""))avoided=null;
   return avoided?avoidEdge(avoided.edge,w,h):null;
  },
  update(){
   if(!target)return;
   if(!target.isConnected||root.dataset.full){release();return}
   // The ribbon already measures the consented microphone. Never use TTS as input.
   const value=root.dataset.micLive==="true"&&root.dataset.voicePresent==="true"?
    root.style.getPropertyValue("--hh-amplitude")||"0":"0";
   if(target.style.getPropertyValue("--dock-level")!==value)target.style.setProperty("--dock-level",value);
  },
  returnToFlight(){release();avoided=null},
  dispose:()=>release()
 };
}
