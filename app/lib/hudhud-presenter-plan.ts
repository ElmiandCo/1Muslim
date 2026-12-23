/**
 * One first-party HudHud visual and point-revisit policy, shared by the
 * fullscreen assistant and signed-in Search Home. Decorative artwork is NOT
 * a historical photograph or evidence for a religious statement. Never derive
 * these assets from private profile fields or unseen screen contents.
 */
export type HudHudAmbientVisual={day:string;night:string;label:string;role:"decorative"};
const ART={
 nature:{day:"/assets/decorations/background-nature-day.PNG",night:"/assets/decorations/background-nature-night.PNG",label:"Decorative nature photograph",role:"decorative"},
 valley:{day:"/assets/decorations/background-valley-day.PNG",night:"/assets/decorations/background-valley-night.PNG",label:"Decorative landscape photograph",role:"decorative"},
 mosque:{day:"/assets/decorations/background-mosque-day.PNG",night:"/assets/decorations/background-mosque-night.PNG",label:"Decorative mosque artwork, not an image of a historical event",role:"decorative"},
 technology:{day:"/assets/profile-backgrounds/sapphire-home.PNG",night:"/assets/profile-backgrounds/obsidian.PNG",label:"Decorative abstract technology-themed artwork",role:"decorative"},
 business:{day:"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",night:"https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",label:"Decorative office photography, not evidence of a particular business",role:"decorative"}
} as const satisfies Record<string,HudHudAmbientVisual>;

/** Locally hosted, known artwork guarantees a visual when live photo search
 * has no source-backed result. Never invent a scene or upload Qur'an art. */
export function chooseHudHudAmbientVisual(answer:string):HudHudAmbientVisual{
 const text=answer.slice(0,7000).toLowerCase();
 if(/\b(?:business|startup|company|entrepreneur|llc|revenue|marketing|sales|profit|invest|finance|budget|pricing|customer|clients?|branding|logo|accounting|small enterprise)\b/u.test(text))return ART.business;
 if(/\b(?:qur['’]?an|quran|allah|salah|mosque|prayer|hadith|prophet|surah|sunnah|islam)\b/u.test(text))return ART.mosque;
 if(/\b(?:code|software|powerapps|technology|computer|ai|artificial intelligence|robot|digital|internet|science)\b/u.test(text))return ART.technology;
 if(/\b(?:car|road|travel|mountain|journey|adventure|drive|driving|city)\b/u.test(text))return ART.valley;
 return ART.nature;
}

export type HudHudPointCommand={kind:"again"|"previous"|"next"|"ordinal";ordinal?:number};

/** Only short, unambiguous *review controls* are intercepted locally.
 * Questions that ask for NEW explanations must still go to the grounded AI. */
export function parseHudHudPointCommand(input:string):HudHudPointCommand|null{
 const text=input.trim().replace(/^(?:(?:hey|wait|hold on|okay|ok|please)[, ]+)*(?:hud\s?hud[, :]+)?(?:please[, ]+)?/i,"").replace(/[?.!,\s]+$/g,"").toLowerCase();
 if(text.length>94)return null;
 if(/^(?:repeat|replay|say) (?:that|this|the) (?:part|point|explanation|bit)(?: again)?$|^(?:explain|show) that (?:part|point|bit) again$|^say that again$|^one more time$/.test(text))return {kind:"again"};
 if(/^(?:go back|back|previous|go to the previous)(?: (?:to )?(?:the )?(?:that |last |previous )?(?:point|part|bit|section))?$/.test(text))return {kind:"previous"};
 if(/^(?:continue to |go to |show |move to )?(?:the )?next (?:point|part|section)$/.test(text))return {kind:"next"};
 const match=/^(?:go back to |return to |show |repeat |replay |go to )?(?:the )?(first|second|third|fourth|fifth|[1-5](?:st|nd|rd|th)?)(?: (?:point|part|section))$/.exec(text);
 if(match){
  const numerals:Record<string,number>={first:1,second:2,third:3,fourth:4,fifth:5};
  return {kind:"ordinal",ordinal:numerals[match[1]]||Number.parseInt(match[1],10)};
 }
 return null;
}

/** Replay an exact previously narrated passage, never a fabricated reference
 * or a hidden source. Visual media precedes narration only on explicit replay. */
export function hudHudReviewSceneIndex(
 scenes:readonly {kind:string;narration:string}[],current:number,command:HudHudPointCommand
):number|null{
 if(!scenes.length)return null;
 const points=scenes.flatMap((scene,index)=>scene.kind==="passage"||scene.kind==="answer"?[index]:[]);
 const available=points.length?points:scenes.map((_,index)=>index);
 const active=Math.max(0,Math.min(scenes.length-1,Number.isSafeInteger(current)?current:0));
 if(command.kind==="ordinal")return command.ordinal&&command.ordinal>=1?available[command.ordinal-1]??null:null;
 if(command.kind==="again")return available.find(index=>index===active)??[...available].reverse().find(index=>index<active)??available[0];
 if(command.kind==="previous")return [...available].reverse().find(index=>index<active)??available[0];
 return available.find(index=>index>active)??null;
}
