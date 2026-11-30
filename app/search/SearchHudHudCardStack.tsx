"use client";

import {useMemo} from "react";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {chooseHudHudAmbientVisual} from "../lib/hudhud-presenter-plan";
import {safeGalleryUrl} from "./search-home-gallery-data";

type Props={
  line?:HudHudLine|null;
  storyboard?:HudHudStoryboardPlayback|null;
  speaking?:boolean;
  preparing?:boolean;
  introText?:string;
  night?:boolean;
};

/** A passive visual companion to the EXISTING HudHud voice/player and
 * ProfileImmersiveStage research area. It never fetches, invents scripture,
 * starts voice, or issues AI requests. Both guest and member Home use it.
 */
export default function SearchHudHudCardStack({
 line=null,storyboard=null,speaking=false,preparing=false,
 introText="As-salamu alaykum. Ask HudHud what you would like to explore.",night=false
}:Props){
 const hasReply=Boolean(line?.content.trim());
 const scenes=useMemo(()=>line?buildHudHudStoryboard(line):[],[line]);
 const scene=storyboard&&hasReply?scenes[storyboard.sceneIndex]:null;
 // Only show material actually returned by HudHud or a verified scene.
 const narration=(scene?.narration?.trim()||line?.content?.trim()||introText).slice(0,620);
 const activeChar=speaking&&scene&&storyboard?.playing?Math.max(0,Math.min(narration.length,storyboard.activeChar)):0;
 const provided=line?.images?.[0];
 const photoUrl=safeGalleryUrl(provided?.thumbnailUrl)||safeGalleryUrl(provided?.imageUrl);
 const ambient=chooseHudHudAmbientVisual(narration);
 const imageUrl=photoUrl||(night?ambient.night:ambient.day);
 const imageLabel=photoUrl?"HudHud result image · "+(provided?.source||"Web image"):ambient.label;
 const status=preparing?"HudHud preparing":speaking?"HudHud presenting":hasReply?"HudHud presentation":"HudHud is here";

 return <section className="shcStack" aria-label="HudHud layered visual presentation"
   data-has-reply={hasReply?"true":"false"} data-speaking={speaking?"true":"false"}
   data-preparing={preparing?"true":"false"} data-night={night?"true":"false"}>
   <div className="shcPhotoEntrance" aria-hidden="true">
    <div className="shcPhotoFloat">
     <img src={imageUrl} alt="" loading="eager" referrerPolicy="no-referrer"/>
     <span className="shcImageCredit">{imageLabel}</span>
    </div>
   </div>
   <div className="shcVoiceEntrance">
    <div className="shcVoiceFloat">
     <div className="shcVoiceHeading">
       <span className="shcBars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
       <span>{status}</span>
     </div>
     <div className="shcVoiceCopy">
       {preparing?<p>Finding a thoughtful answer for you…</p>:
        <p>{activeChar>0?<><mark>{narration.slice(0,activeChar)}</mark>{narration.slice(activeChar)}</>:narration}</p>}
     </div>
     <span className="shcVoiceHint">{hasReply?"HudHud's full response and sources appear below":"Ask a question to begin"}</span>
    </div>
   </div>
 </section>;
}
