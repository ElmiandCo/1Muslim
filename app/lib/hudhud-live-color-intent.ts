/**
 * Local-only streaming color intent. Real-time ASR can show an exact swatch
 * BEFORE the final query is submitted, without uploading interim speech.
 * "Blue whale", "Red Sea", people and other unrelated text are not colors.
 */
export const HUDHUD_NAMED_COLORS={
 red:"#ff0000",white:"#ffffff",black:"#000000",blue:"#0000ff",
 green:"#008000",yellow:"#ffff00",orange:"#ffa500",purple:"#800080",
 pink:"#ffc0cb",brown:"#a52a2a",gray:"#808080",
 cyan:"#00ffff",magenta:"#ff00ff",gold:"#ffd700",silver:"#c0c0c0",
 teal:"#008080",navy:"#000080",lime:"#00ff00",maroon:"#800000",
 grey:"#808080",turquoise:"#40e0d0",coral:"#ff7f50",lavender:"#e6e6fa",
 royalblue:"#4169e1",skyblue:"#87ceeb",lightblue:"#add8e6",darkblue:"#00008b",
 olive:"#808000",indigo:"#4b0082",violet:"#ee82ee"
} as const;
export type HudHudNamedColor=keyof typeof HUDHUD_NAMED_COLORS;
export type HudHudColorCue={name:HudHudNamedColor;hex:string;source:"explicit"|"standalone"};
const keys=Object.keys(HUDHUD_NAMED_COLORS);
const valid=new Set(keys);
const colorPattern="("+keys.join("|")+")";
const exactColor=new RegExp("^"+colorPattern+"$","i");
const explicitColor=new RegExp(
 "^(?:please\\s+)?(?:(?:show|display)(?:\\s+me)?|(?:make|paint|change|switch)(?:\\s+the)?(?:\\s+screen|\\s+background))"+
 "(?:\\s+(?:me|the|a|solid|pure|exact|full\\s*screen|fullscreen|whole|entire|screen|background|colou?r|of|to|in)){0,8}"+
 "\\s+"+colorPattern+"(?:\\s+colou?r)?$","i"
);
const namedColor=new RegExp(
 "^(?:the\\s+)?(?:colou?r|background|screen)(?:\\s+of)?\\s+"+colorPattern+"$","i"
);
function asCue(name:string,source:HudHudColorCue["source"]):HudHudColorCue|null{
 const canonical=name.toLowerCase();
 if(!valid.has(canonical))return null;
 const key=canonical as HudHudNamedColor;
 return {name:key,hex:HUDHUD_NAMED_COLORS[key],source};
}
export function hudHudLiveColorCue(raw:string):HudHudColorCue|null{
 const trimmed=raw.toLowerCase().replace(/\s+/gu," ").trim().slice(0,400)
  .replace(/[.!?]+$/,"").replace(/[, ]+please$/,"")
  .replace(/^(?:hey[, ]+)?(?:hud\s?hud[, ]+)?(?:(?:can|could|would|will) you |i(?:'d| would) like to |i want to )?(?:please )?(?:show(?: me| us)?|let me see|see|display|give me) (?:what )?/,"show me ")
  .replace(/^show me (?:an? |the )?(?:image|picture|photo|sample|swatch) (?:of )?(?:the )?colou?r /,"show me the color ")
  .replace(/^(?:show me |what does )(?:the colou?r )?([a-z ]+) looks? like$/,"show me $1")
  .replace(/\b(light|dark|sky|royal) blue\b/g,"$1blue");
 if(!trimmed)return null;
 // Repeating the same color is an intentional streaming request;
 // a running list of standalone color names shows the latest one.
 const standaloneParts=trimmed.split(/[\s,;]+/).filter(Boolean);
 if(standaloneParts.length>0&&standaloneParts.length<=20&&
  standaloneParts.every(word=>valid.has(word))){
  return asCue(standaloneParts.at(-1)!,"standalone");
 }
 // Explicit directives may arrive as several independent clauses.
 const phrases=trimmed.split(/(?:[,;]+|\s+then\s+|(?=\bshow me\b))/gi).map(v=>v.trim()).filter(Boolean);
 for(let i=phrases.length-1;i>=0;i--){
  const phrase=phrases[i];
  const match=explicitColor.exec(phrase)||namedColor.exec(phrase);
  if(match)return asCue(match[1],"explicit");
 }
 const single=exactColor.exec(trimmed);
 return single?asCue(single[1],"standalone"):null;
}
/** Explicit cues only. Silence, an old narration beat or interim filler
 * must not automatically remove the current held color swatch.
 */
export function hudHudNextHeldColor(current:HudHudColorCue|null,interim:string):HudHudColorCue|null{
 return hudHudLiveColorCue(interim)||current;
}
