/**
 * Exact, source-text-driven cue for a list beat in the existing spoken scene.
 * Never guesses a number, a heading, a picture, or a time offset.
 */
export function hudHudSpokenListCue(narration,kind="passage"){
 if(kind!=="passage"&&kind!=="answer")return null;
 const text=String(narration||"").trim();
 const found=text.match(/^(?:\*\*\s*)?(?:([0-9\u0660-\u0669\u06f0-\u06f9]{1,2})[.)]|([-•*]))(?:\*\*)?[ \t]+([\s\S]+)$/u);
 if(!found)return null;
 const order=found[1]||"•";
 const raw=found[3].replace(/\*\*|__|\[(.*?)\]\([^)]+\)/g,"$1").replace(/[ \t]+/g," ").trim();
 // The Command Center already narrates this exact source line. Keep the same
 // heading in its upper presentation card: "Dr." is not a sentence boundary.
 const first=raw.split(/\r?\n/u)[0].trim().replace(/[:;.,]+$/u,"");
 const title=(first.length>114?first.slice(0,110).replace(/\s+\S*$/u,"")+"…":first).trim();
 if(!title)return null;
 return {order,title};
}
