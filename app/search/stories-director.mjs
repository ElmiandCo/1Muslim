// Strict, local director commands: never execute arbitrary model-generated actions.
export function parseStoriesDirectorCommand(raw){
 if(typeof raw!=="string"||raw.length>1600)return null;
 const text=raw.trim().replace(/^(?:hey[ ,]+)?hud\s*hud[,:\s]+/i,"").replace(/^please\s+/i,"").replace(/[.!?]+$/,"").trim();
 if(!text)return null;
 if(/^(?:stop|cancel)(?: generation| writing| recording)?$/i.test(text))return {kind:"stop"};
 if(/^(?:save|save draft|save project)$/i.test(text))return {kind:"save"};
 if(/^(?:generate|write|draft)(?: the| a)? (?:script|screenplay|plot)$/i.test(text))return {kind:"write"};
 if(/^(?:generate|create)(?: the| a)? portrait$/i.test(text))return {kind:"portrait"};
 const open=text.match(/^(?:open|show)(?: the)? (script|cast|location|wardrobe|props|settings)$/i);
 if(open)return {kind:"panel",panel:open[1].toLowerCase()};
 const newCharacter=text.match(/^(?:create|make|add)(?: me)?(?: a| an)?(?: new)? character(?: (.+))?$/i);
 if(newCharacter)return {kind:"newCharacter",description:(newCharacter[1]||"").slice(0,400)};
 const character=text.match(/^(show|select|edit|cast)(?: me)?(?: my| the)?(?: character)? (.+)$/i);
 if(character)return {kind:"character",action:character[1].toLowerCase(),name:character[2].trim().slice(0,60)};
 const project=text.match(/^(?:make|create|start)(?: me)?(?: a| an)?(?: new)?(?: ai)? (video|movie|film|image|post)(?: (?:about )?(.+))?$/i);
 if(project)return {kind:"project",mode:project[1].toLowerCase()==="image"?"image":project[1].toLowerCase()==="post"?"message":"video",story:(project[2]||"").slice(0,1200)};
 const duration=text.match(/^(?:set (?:the )?duration to|make it) (15|30|45|60|120) seconds?$/i);
 if(duration)return {kind:"setting",field:"duration",value:duration[1]};
 const setting=text.match(/^set (?:the )?(style|pacing|quality|aspect ratio) to (.+)$/i);
 if(setting){
  const field=setting[1].toLowerCase()==="aspect ratio"?"aspect":setting[1].toLowerCase();
  const values={style:["Auto","Cinematic","Illustrated","Documentary"],pacing:["Quick","Standard","Slow"],quality:["Normal","Premium"],aspect:["9:16","16:9","1:1"]};
  const normalized=setting[2].toLowerCase().replace(/\s+(?:by|to)\s+/g,":");
  const value=values[field]?.find(v=>v.toLowerCase()===normalized);
  return value?{kind:"setting",field,value}:null;
 }
 const direction=text.match(/^set (?:the )?(location|wardrobe|props) to (.+)$/i);
 if(direction)return {kind:"direction",field:direction[1].toLowerCase(),value:direction[2].slice(0,400)};
 const scene=text.match(/^add (?:a )?scene(?: (.+))?$/i);
 if(scene)return {kind:"scene",description:(scene[1]||"").slice(0,600)};
 const rewrite=text.match(/^(?:change|edit|rewrite) scene (\d{1,2}) to (.+)$/i);
 if(rewrite&&Number(rewrite[1])>=1)return {kind:"editScene",index:Number(rewrite[1])-1,description:rewrite[2].slice(0,600)};
 const move=text.match(/^move scene (\d{1,2}) (up|down)$/i);
 if(move&&Number(move[1])>=1)return {kind:"moveScene",index:Number(move[1])-1,delta:move[2].toLowerCase()==="up"?-1:1};
 return null;
}
export function matchStoriesCharacter(characters,name){
 const needle=name.normalize("NFKC").trim().toLocaleLowerCase();
 const hits=characters.filter(c=>c.name.normalize("NFKC").trim().toLocaleLowerCase()===needle);
 return hits.length===1?{kind:"found",character:hits[0]}:{kind:hits.length?"ambiguous":"missing"};
}
