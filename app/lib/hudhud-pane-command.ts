import {nasaCommandDraft} from "./hudhud-nasa.ts";

export function paneCommand(words:string){
 const s=words.toLowerCase().replace(/[.,!?]/g," ").replace(/['’]/g,"").trim().replace(/\s+/g," ")
  .replace(/^(?:hey )?(?:hud ?hud )?(?:(?:can|could) you )?(?:please )?/,"").replace(/ please$/,"");
 if(/^(?:(?:go )?back to normal|show (?:me )?both (?:screens|panes)|reset (?:the )?zoom|restore both screens)$/.test(s))return "reset";
 if(/^(?:expand|enlarge|zoom (?:in on|into)) (?:the )?(?:quran|koran|ayah|verse)$/.test(s))return "verse";
 if(/^(?:zoom (?:in on|into)|show me) (?:the )?(?:kaa?ba[h]?s? door|door of (?:the )?kaa?ba[h]?)(?: closer)?$/.test(s))return "door";
 if(/^(?:zoom in|show (?:me )?(?:that|this|it) closer|move closer|closer|zoom into (?:that|this|the (?:photo|image|diagram)))$/.test(s))return "in";
 if(s==="zoom out")return "out";
 if(/^(?:expand|enlarge) (?:the )?(?:lower|bottom|second|right) (?:pane|screen)$/.test(s))return "bottom";
 if(/^(?:expand|enlarge) (?:the )?(?:upper|top|first|left) (?:pane|screen)$/.test(s))return "top";
 return null;
}

// Keep partial camera instructions from triggering the normal barge-in fade.
export function cameraDraft(words:string){
 if(nasaCommandDraft(words))return true;
 const s=words.toLowerCase().replace(/[.,!?]/g," ").trim().replace(/\s+/g," ")
  .replace(/^(?:hey )?(?:hud ?hud )?(?:(?:can|could) you )?(?:please )?/,"");
 return /^(?:hey )?hud ?hud$/.test(s)||!!paneCommand(words)||/^(?:zoom|expand|enlarge|reset zoom|restore both|move closer|go back to normal)\b/.test(s)||
  ["show me that closer","show me this closer","show me it closer","show both screens","show me both screens","go back to normal","back to normal","move closer","reset zoom","restore both screens"].some(cmd=>cmd.startsWith(s));
}
