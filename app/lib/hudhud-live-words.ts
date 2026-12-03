/**
 * Pure, ephemeral word-stage view of the existing HudHud storyboard.
 * Character offsets come from the actual TTS boundaries/progress event.
 * This never synthesizes or changes the answer content.
 */
export type HudHudLiveWord={
 text:string;start:number;end:number;word:boolean;current:boolean;
};

export function hudHudLiveWords(
 text:string,spokenChar:number,showComplete=false
):HudHudLiveWord[]{
 if(!showComplete&&(!Number.isFinite(spokenChar)||spokenChar<0))return [];
 const chars=Number.isFinite(spokenChar)?
  Math.max(0,Math.min(text.length,Math.floor(spokenChar))):0;
 const progress=showComplete?text.length:chars;
 const pieces=Array.from(text.matchAll(/\s+|\S+/gu),match=>({
  text:match[0],start:match.index,end:match.index+match[0].length,
  word:/\S/u.test(match[0])
 }));
 // Reveal a word only when actual speech crosses its first character. Never
 // pre-render future words. Preserve whitespace and punctuation exactly.
 const shown=pieces.filter(part=>part.word?part.start<=progress:part.end<=progress);
 const lastWord=[...shown].reverse().find(part=>part.word);
 return shown.map(part=>({...part,current:!showComplete&&part.word&&part===lastWord}));
}
