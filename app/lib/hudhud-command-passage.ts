/**
 * Exact text windows for HudHud's original movable Home Command Center.
 * This uses only scenes already produced by the verified storyboard/voice
 * director. It does not invent a transcript, request new content or mutate
 * the narrated answer.
 */
export type CommandScene={
 kind:string;narration:string;
 fullText?:string;range?:{start:number;end:number};
};
export type CommandWindow={
 before:string;spoken:string;upcoming:string;after:string;
 text:string;isFullAnswer:boolean;start:number;end:number;
};
export function hudHudCommandPassage(scene:CommandScene|null|undefined,activeChar:number):CommandWindow|null{
 if(!scene)return null;
 const narration=scene.narration||"";
 const count=Number.isFinite(activeChar)?Math.max(0,Math.min(narration.length,Math.floor(activeChar))):0;
 // Like the original Key Passages storyboard, mark the currently narrated
 // WORD, not everything previously spoken. Highlight only source-exact text.
 const heard=narration.slice(0,count).trimEnd();
 const last=/\\S+$/u.exec(heard);
 const wordStart=count>0&&last?last.index:count;
 const nextSpace=narration.slice(wordStart).search(/\\s/u);
 const wordEnd=count>0&&last?(nextSpace>=0?wordStart+nextSpace:narration.length):count;
 const range=scene.range;
 const isPassage=scene.kind==="passage"&&typeof scene.fullText==="string"&&range&&
  Number.isInteger(range.start)&&Number.isInteger(range.end)&&range.start>=0&&range.end>range.start&&
  range.end<=scene.fullText.length&&scene.fullText.slice(range.start,range.end)===narration;
 if(isPassage&&range&&scene.fullText){
  const full=scene.fullText;
  return {before:full.slice(0,range.start+wordStart),spoken:full.slice(range.start+wordStart,range.start+wordEnd),
   upcoming:full.slice(range.start+wordEnd,range.end),after:full.slice(range.end),
   text:full,isFullAnswer:true,start:range.start,end:range.end};
 }
 return {before:narration.slice(0,wordStart),spoken:narration.slice(wordStart,wordEnd),upcoming:narration.slice(wordEnd),
  after:"",text:narration,isFullAnswer:false,start:0,end:narration.length};
}
/** Return only the inner-scroll delta. Never scroll the page or a parent
 * container; manual reader scroll takes precedence for five seconds. */
export function hudHudCommandScrollDelta(
 cursorTop:number,cursorBottom:number,viewTop:number,viewBottom:number
):number{
 if(![cursorTop,cursorBottom,viewTop,viewBottom].every(Number.isFinite)||viewBottom<=viewTop)return 0;
 const padding=Math.min(24,Math.max(10,(viewBottom-viewTop)*.12));
 if(cursorBottom>viewBottom-padding)return cursorBottom-viewBottom+padding;
 if(cursorTop<viewTop+padding)return cursorTop-viewTop-padding;
 return 0;
}
