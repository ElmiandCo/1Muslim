import {isHudHudUsageIntent} from "./hudhud-usage-rewards.mjs";
export type InterfaceAction =
 | {kind:"theme";night:boolean}
 | {kind:"chat";mode:"full"|"half"|"hidden"}
 | {kind:"rotate";angle:number;both:boolean}
 | {kind:"focus";expanded:boolean}
 | {kind:"reset"|"undo"|"discover"|"recap"|"present"|"usage"};

// Anchored commands only. A sentence about a command must never execute it.
export function interfaceAction(raw:string):InterfaceAction|null{
 if(isHudHudUsageIntent(raw))return {kind:"usage"};
 const text=raw.trim().toLowerCase().replace(/[.!?]+$/,"").replace(/[,\s]+/g," ")
  .replace(/^(?:hey )?(?:hud ?hud )?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?/,"")
  .replace(/ (?:for me|please|now)$/,"").trim();
 const s=text.replace(/\b(?:the|this|that|these|those|my) /g,"");
 if(/^(?:(?:go |get |take me |put it )?back to normal|restore (?:original |default )?(?:layout|view|panes)|reset (?:everything|layout|view|panes)|show (?:me )?both (?:screens|panes)|close this)$/.test(s))return {kind:"reset"};
 if(/^(?:undo|undo last change|undo that)$/.test(text.replace("the last","last")))return {kind:"undo"};
 if(/^(?:open|show|expand|bring up|pull up) (?:chat|messages|conversation|chat window)$/.test(s))return {kind:"chat",mode:"full"};
 if(/^(?:close|hide|dismiss|collapse) (?:chat|messages|conversation|chat window)$/.test(s))return {kind:"chat",mode:"hidden"};
 if(/^(?:shrink (?:chat|messages)|make (?:chat|messages) (?:small|smaller|half size))$/.test(s))return {kind:"chat",mode:"half"};
 if(/^(?:(?:expand|enlarge|maximize|zoom in on) (?:image|picture|photo|panel)|make (?:image|picture|photo|panel) (?:big|bigger|larger|full screen))$/.test(s))return {kind:"focus",expanded:true};
 if(/^(?:(?:shrink|minimize|reduce|zoom out of) (?:image|picture|photo|panel)|make (?:image|picture|photo|panel) (?:small|smaller|normal size))$/.test(s))return {kind:"focus",expanded:false};
 const turn=s.match(/^(?:turn|rotate|flip) (both )?(cards?|photos?|pictures?|images?) (?:by )?(sideways|left|right|90|ninety|180|270)(?:°| degrees?)?(?: (clockwise|counterclockwise|to left|to right))?$/);
 if(turn)return {kind:"rotate",both:!!turn[1]||turn[2].endsWith("s"),angle:(Number(turn[3])||90)*(/left|counterclockwise/.test(s)?-1:1)};
 const tone=s.match(/^(?:(?:switch|go|change|set)(?: theme)? to |turn on |enable |use )?(night|day|dark|light) (?:mode|theme)$/);
 if(tone)return {kind:"theme",night:/night|dark/.test(tone[1])};
 if(/^(?:show|tell|teach) me something (?:interesting|new|amazing)$|^surprise me$/.test(s)&&s.split(" ").length<=4)return {kind:"discover"};
 if(/^(?:(?:yes )?(?:show|give) me (?:a )?(?:visual )?presentation|start (?:a )?(?:visual )?presentation)$/.test(s))return {kind:"present"};
 if(/^(?:give me a recap|recap|summarize (?:that|this|our conversation)|what did we discuss)$/.test(text))return {kind:"recap"};
 return null;
}
export function contextualRecap(answer:string){
 const summary=answer.replace(/https?:\/\/\S+|[*_#]/g,"").replace(/\s+/g," ").trim().match(/^.{1,230}?[.!?](?= |$)/u)?.[0];
 return summary?summary+" For more detail, say “show me a visual presentation.”":
  "I can show you photos, explain a topic, or guide you through a verse. Try asking me about the moon.";
}
