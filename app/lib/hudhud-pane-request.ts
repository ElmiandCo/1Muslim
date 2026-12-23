import {hudHudLiveColorCue} from "./hudhud-live-color-intent.ts";
import {hudHudOpenPublicPhotoSubject,visualLock} from "./hudhud-open-visual-intent.ts";

export type PaneItem={name:string;color?:string};
export type PanePair={top:PaneItem;bottom:PaneItem};
const location=String.raw`(?:the )?(top|upper|left|bottom|lower|right)(?:[- ]hand)?(?: (?:pane|panel|place|side|screen|half|window))?`;
const trailing=new RegExp("^(.+?) (?:on|in|at|to) "+location+"$","i");
const leading=new RegExp("^"+location+"(?:\\s*[:,]\\s*| (?:shows?|is|with|gets?|to) | )(.+)$","i");
function parsePart(text:string){
 const words=text.trim().replace(/^(?:(?:hey )?hud ?hud[, ]+)?(?:(?:can|could|would) you )?(?:please )?(?:(?:show|give|put|display|keep|pin|place|make|set|paint|change|replace)(?: me| us)? )?/i,"");
 const after=words.match(trailing),before=after?null:words.match(leading);
 const where=after?.[2]||before?.[1];
 if(!where)return null;
 const part=(after?.[1]||before?.[2]||"").replace(/^(?:show |put |with |to )?(?:a |an |the )?(?:(?:photos?|images?|pictures?|colou?r) (?:of )?)?(?:a |an |the )?/i,"").trim();
 const side:"top"|"bottom"=/^(top|upper|left)$/i.test(where)?"top":"bottom";
 const color=hudHudLiveColorCue(part);
 if(color)return {side,item:{name:color.name,color:color.hex}};
 if(!/^[\p{L}][\p{L} '-]{1,54}$/u.test(part)||part.split(" ").length>5||
   /\b(?:him|her|them|me|us|this|that|nude|naked|graphic|adult|blood|violent|password|account|private|family|prophet|messenger|address|secret|phone|photo|picture|image|name|pin|remove|clear|close)\b/i.test(part))return null;
 const name=hudHudOpenPublicPhotoSubject("Tell me about "+part);
 return name?{side,item:{name:visualLock(name)||name}}:null;
}

// Only final, explicitly positioned requests can change the two pins.
// Top and left share grid track one, bottom and right share track three.
export function paneRequest(input:string,previous:PanePair|null=null,swapped=false):PanePair|"clear"|null{
 const q=input.toLowerCase().replace(/\s+/g," ").trim().replace(/[.!?]+$/,"")
  .replace(/[, ]+(?:and )?(?:leave|keep|hold|pin) (?:them|it|those)(?: right)? (?:there|in place|still|pinned).*$/,"");
 if(!q||q.length>230||/\b(?:my|our|his|her|their|your|private|confidential|medical|personal|password|secret)\b|@|https?:/i.test(q))return null;
 if(/^(?:(?:hey )?hud ?hud[, ]+)?(?:all right[, ]+|okay[, ]+|please |let['’]?s )*(?:clear|remove|unpin|dismiss|close|get rid of|take down) (?:both |these |the |those |all )?(?:pinned )?(?:photos?|images?|pictures?|panes?|colou?rs?|pins|them)$/.test(q))return "clear";
 const parts=q.split(/\s*,?\s+(?:and|then|while|plus)\s+|\s*[,;]\s*(?=(?:show |put |the |a |an |left |right |top |bottom ))/);
 if(parts.length>2||parts.length===1&&!previous)return null;
 const first=parsePart(parts[0]);
 if(!first)return null;
 const firstSlot=swapped?(first.side==="top"?"bottom":"top"):first.side;
 if(parts.length===1&&previous)return {...previous,[firstSlot]:first.item};
 const last=parsePart(parts[1]);
 if(!last||first.side===last.side)return null;
 return firstSlot==="top"?{top:first.item,bottom:last.item}:{top:last.item,bottom:first.item};
}
