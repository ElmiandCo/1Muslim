"use client";
import {useLayoutEffect,useRef,useState} from "react";
import {hudHudChooseThreeQueuedPhotos,type HudHudDirectedPhoto,type HudHudQueuedPhoto} from "./hudhud-single-photo-director";

type DirectorProps={presentationKey:string;sceneKey:string;contenders:readonly HudHudQueuedPhoto[];spokenContext:string;playing:boolean;pinned:HudHudDirectedPhoto|null;blocked?:readonly string[];manualScene?:boolean;narrationChar?:number;narrationLength?:number};
type DirectorState={key:string;scene:string;current:HudHudDirectedPhoto|null;pinned:boolean};

/** Narration and deliberate selection own the image. Keep a still-eligible
 * decoded subject stable, and never start a wall-clock photo rotation.
 * Render-time eligibility also prevents obsolete metadata or a previous
 * request from briefly appearing before the layout reconciliation. */
export function useHudHudSinglePhotoDirector({
 presentationKey,sceneKey,contenders,spokenContext,playing,pinned,blocked=[],manualScene=false,
 narrationChar=-1,narrationLength=0
}:DirectorProps):HudHudDirectedPhoto|null{
 const [displayed,setDisplayed]=useState<HudHudDirectedPhoto|null>(null);
 const state=useRef<DirectorState>({key:"",scene:"",current:null,pinned:false});
 const eligible=contenders.filter(item=>!blocked.includes(item.photo.src)&&
  Boolean(hudHudChooseThreeQueuedPhotos([item],null,spokenContext)));
 const signature=JSON.stringify(eligible.map(x=>[x.lane,x.order,x.photo.src,x.photo.title,x.photo.source,x.photo.pageUrl]));
 const safePin=pinned&&/^https:\/\//i.test(pinned.src)&&!blocked.includes(pinned.src)?pinned:null;
 useLayoutEffect(()=>{
  const st=state.current;
  const newPresentation=st.key!==presentationKey;
  if(newPresentation){st.key=presentationKey;st.scene=sceneKey;st.current=null;st.pinned=false}
  const changedScene=st.scene!==sceneKey;
  st.scene=sceneKey;
  const safe=eligible;
  const retained=st.current?safe.find(item=>item.photo.src===st.current?.src)?.photo:null;
  // A changed exact subject supplies a different eligible pool. A repeated
  // cue for the same subject holds the image; explicit browsing may re-rank.
  // Documentary/school presentation pacing follows the *existing narrated*
  // character cursor. No wall-clock slideshow, new search, or audio seek.
  // Start with the strongest topic-matched source, briefly show ONE other
  // approved explanatory angle in a long passage, then return to the key
  // image. The hero gets more screen time than incidental illustrations.
  const hero=hudHudChooseThreeQueuedPhotos(safe,null,spokenContext)?.photo||null;
  const other=hero?hudHudChooseThreeQueuedPhotos(safe,hero.src,spokenContext)?.photo||null:null;
  const documentary=playing&&!manualScene&&narrationLength>=180&&
   Number.isFinite(narrationChar)&&narrationChar>=0;
  const progress=changedScene?0:Math.min(1,Math.max(0,narrationChar/Math.max(1,narrationLength)));
  const editorial=progress>=.46&&progress<.78?other||hero:hero;
  const next=safePin||(documentary?editorial:
   (!st.pinned&&!(changedScene&&manualScene)?retained:null)||hero)||null;
  st.current=next;st.pinned=Boolean(safePin);
  setDisplayed(previous=>previous?.src===next?.src&&previous?.title===next?.title&&
   previous?.source===next?.source&&previous?.pageUrl===next?.pageUrl?previous:next);
 },[presentationKey,sceneKey,signature,spokenContext,playing,manualScene,narrationChar,narrationLength,safePin?.src,safePin?.title,safePin?.source,safePin?.pageUrl,blocked.join("|")]);
 if(state.current.key!==presentationKey)return null;
 if(safePin)return safePin;
 if(!displayed||blocked.includes(displayed.src))return null;
 return eligible.find(item=>item.photo.src===displayed.src)?.photo??null;
}
