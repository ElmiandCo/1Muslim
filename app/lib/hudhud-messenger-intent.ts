/** A deliberately narrow command grammar; never send a message from these words. */
export function hudHudMessageRecipient(utterance:string):string|null{
 const input=utterance.trim().replace(/[.!?]+$/,"").replace(/^(?:hey[, ]+)?(?:hud\s*hud|hudhud)[,:]?\s*/i,"");
 const match=/^(?:(?:please\s+)?(?:open\s+)?(?:a\s+)?(?:message|dm|text|chat\s+with)\s+|(?:i\s+want\s+to|can\s+you|could\s+you|please)\s+(?:message|dm|text)\s+)(?:to\s+)?(.+)$/i.exec(input);
 const value=match?.[1]?.trim().replace(/^(?:the\s+user|member|person)\s+/i,"").slice(0,90);
 return value&&value.length>=2?value:null;
}
export function parseHudHudDictation(utterance:string):{text:string;sendRequested:boolean}{
 let text=utterance.trim();
 let sendRequested=false;
 const pre=/^(?:please\s+)?(?:send\s+it|send\s+(?:this|the\s+message))[,.:]?\s*/i;
 const post=/[,;.!?]?\s+(?:(?:and|then)\s+)?(?:please\s+)?(?:send\s+it|send\s+(?:this|the\s+message))[.!?]*$/i;
 if(pre.test(text)){sendRequested=true;text=text.replace(pre,"").trim();}
 if(post.test(text)){sendRequested=true;text=text.replace(post,"").trim();}
 return {text,sendRequested};
}
export function hudHudVoiceAffirmation(text:string):"yes"|"no"|null{
 const value=text.trim().toLowerCase().replace(/[,.!?]+/g,"").replace(/\s+/g," ").trim();
 if(/^(?:yes|yes send|yes send it|send it|confirm|confirm send|go ahead|go ahead and send)(?: please)?$/.test(value))return "yes";
 if(/^(?:no|don't|do not|cancel|stop|keep editing|edit it)(?: please)?$/.test(value))return "no";
 return null;
}
