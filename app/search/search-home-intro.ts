/** Signed-in Search Home intro timings. Keep them synchronized with CSS
 * and scoped to this UI; do not change mic or sound permissions here. */
export const SEARCH_HOME_LISTEN_MOTION={
 centeredMs:6000,
 slideMs:2000,
 collapseDelayMs:1000,
 collapseMs:650,
} as const;
export const SEARCH_HOME_AUDIO_MOTION={travelMs:4000} as const;
export type SearchHomeListeningPhase="center"|"gliding"|"left"|"compact";
export type SearchHomeAudioIntroPhase="hidden"|"travel"|"ready";

export function memberAudioGestureKey(memberId:string):string{
 return "1muslim:hudhud:audio-gesture:"+memberId;
}
export function memberAudioLaterKey(memberId:string):string{
 return "1muslim:hudhud:audio-later:"+memberId;
}
export function shouldShowAudioIntro(memberId:string,
 persistent:Pick<Storage,"getItem">,
 tab:Pick<Storage,"getItem">):boolean{
 if(!memberId||memberId.length>100)return false;
 try{
  return persistent.getItem(memberAudioGestureKey(memberId))!=="1"
   &&tab.getItem(memberAudioLaterKey(memberId))!=="1";
 }catch{
  // Browser privacy mode must not break Search Home.
  return false;
 }
}
export type SearchHomeAudioTravel={
 fromX:number;fromY:number;downX:number;downY:number;nearX:number;nearY:number;
 overshootX:number;overshootY:number;
};
/** Compute all CSS waypoints in px (no CSS multiply on Safari). The button
 * first drops, then drifts right, overshoots a little, and settles center. */
export function audioTravelFromSpeaker(
 rect:Pick<DOMRect,"left"|"top"|"width"|"height">,
 viewport:{width:number;height:number}
):SearchHomeAudioTravel{
 const destinationX=viewport.width/2;
 const destinationY=viewport.height*.44;
 const x=rect.left+rect.width/2-destinationX;
 const y=rect.top+rect.height/2-destinationY;
 return {fromX:x,fromY:y,downX:x*.94,downY:y*.42,
  nearX:x*.12,nearY:y*.04,
  overshootX:Math.max(-13,Math.min(13,-x*.06)),
  overshootY:Math.max(-8,Math.min(8,-y*.045))};
}
