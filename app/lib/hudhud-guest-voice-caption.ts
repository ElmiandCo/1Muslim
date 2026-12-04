/**
 * Short-lived, in-memory spoken captions for HudHud guest Search Home.
 * This module never reads microphone audio, user storage or private fields.
 */
export function hudHudGuestCleanCaption(raw:string):string{
 return raw.replace(/\s+/gu," ").trim().slice(0,1400);
}
export function hudHudGuestWaitCount(raw:string):number{
 return [...raw.matchAll(/\bwait\b/gi)].length;
}
export function hudHudGuestSecondWaitParts(raw:string):{before:string;red:string;after:string}{
 const caption=hudHudGuestCleanCaption(raw);
 const occurrences=[...caption.matchAll(/\bwait\b/gi)];
 const second=occurrences[1];
 if(!second||second.index===undefined)return {before:caption,red:"",after:""};
 return {before:caption.slice(0,second.index),red:caption.slice(second.index,second.index+second[0].length),
  after:caption.slice(second.index+second[0].length)};
}
export function hudHudGuestPureStop(raw:string):boolean{
 return /^(?:(?:hey\s+)?hud\s?hud[\s,.:!]+)?(?:stop|pause|hold on|wait)(?:[.,!?\s]+)?$/i.test(raw.trim());
}
export function hudHudGuestCanSubmit(raw:string):boolean{
 const value=raw.trim();
 return Boolean(value&&!hudHudGuestPureStop(value)&&
  (value.match(/\S+/gu)?.length||0)<=200&&value.length<=1600);
}
