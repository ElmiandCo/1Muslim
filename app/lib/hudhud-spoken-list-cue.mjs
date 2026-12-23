/**
 * Exact, source-text-driven cue for a list beat in the existing spoken scene.
 * Never guesses a number, a heading, a picture, or a time offset.
 */
export function hudHudSpokenListCue(narration,kind="passage"){
 if(kind!=="passage"&&kind!=="answer")return null;
 const text=String(narration||"").trim();
 const found=text.match(/^(?:\*\*\s*)?(?:(\d{1,2})[.)]|([-•*]))(?:\*\*)?[ \t]+([\s\S]{2,})$/u);
 if(!found)return null;
 const order=found[1]||"•";
 const raw=found[3].replace(/\*\*|__|\[(.*?)\]\([^)]+\)/g,"$1").replace(/[ \t]+/g," ").trim();
 const first=raw.split(/(?:\n|(?<!\b(?:Dr|Mr|Mrs|Ms|Prof|Rev|Sr|Jr)\.)(?<=[.!?])\s+)/iu)[0].trim().replace(/[:;.,]+$/u,"");
 const title=(first.length>114?first.slice(0,110).replace(/\s+\S*$/u,"")+"…":first).trim();
 if(!title)return null;
 return {order,title};
}
