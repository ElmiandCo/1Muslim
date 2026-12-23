import {hudHudSoundsLikeOwnVoice} from "./use-hudhud-barge-in";

/** Browser speech recognition cannot identify the source of a voice. During
 * the opening greeting, a tap is the explicit way to take the floor. */
export type HudHudGreetingGuard={active:boolean;text:string;drainUntil:number};
export const newHudHudGreetingGuard=():HudHudGreetingGuard=>({active:false,text:"",drainUntil:0});
export function beginHudHudGreeting(guard:HudHudGreetingGuard,text:string):void{
 guard.text=text;guard.active=true;guard.drainUntil=0;
}
export function endHudHudGreeting(guard:HudHudGreetingGuard,now=Date.now()):void{
 if(!guard.active)return;
 guard.active=false;guard.drainUntil=now+1800;
}
export function suppressHudHudGreetingResult(guard:HudHudGreetingGuard,heard:string,now=Date.now()):boolean{
 if(guard.active)return true;
 if(now>=guard.drainUntil)return false;
 const clean=(value:string)=>value.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
 const fragment=clean(heard),greeting=clean(guard.text);
 // Safari sometimes delivers only the first word after the speaker stops.
 return hudHudSoundsLikeOwnVoice(heard,guard.text)||Boolean(fragment&&
  fragment.split(" ").length<=2&&greeting.startsWith(fragment));
}
