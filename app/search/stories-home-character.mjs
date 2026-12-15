export function parseStoriesHomeCharacter(raw){
 if(typeof raw!=="string"||raw.length>300)return null;
 const t=raw.trim().replace(/^(?:hey[ ,]+)?hud\s*hud[,:\s]+/i,"").replace(/^please\s+/i,"").replace(/[.!?]+$/,"").trim();
 if(/^(?:back to hud\s*hud|return to hud\s*hud|dismiss character|close character|stop character presentation)$/i.test(t))return {kind:"return"};
 const show=t.match(/^(?:show|display)(?: me)? (?:my |the )?character (.{1,60})$/i);
 if(show)return {kind:"show",name:show[1].trim()};
 const present=t.match(/^(?:let|have) (?:my character |character )?(.{1,60}?) (?:present|explain|narrate) (?:this|this topic|the current (?:answer|presentation))$/i);
 if(present)return {kind:"present",name:present[1].trim()};
 return null;
}
