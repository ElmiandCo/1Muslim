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

// Browser-local storyboard revisions only: never authorize or invoke a provider.
// The selected scene ID, exact source object, and serialized value bind the review.
const pendingSceneEdits=new WeakMap(), appliedSceneEdits=new WeakMap();
const sceneText=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
export function readSceneDirection(value){
 if(!value||typeof value!=="object")return undefined;
 const result={};
 for(const key of ["camera","lighting"])if(sceneText(value[key],240))result[key]=value[key].trim();
 return Object.keys(result).length?result:undefined;
}
function sceneEditError(message){return {kind:"unavailable",message}}
function withinSceneBudget(project,scenes){
 const total=Number(project.duration)*24-(project.branded===true?24:0);
 return Number.isSafeInteger(total)&&total>=0&&scenes.every(s=>Number.isSafeInteger(s.frames)&&s.frames>=12)&&scenes.reduce((n,s)=>n+s.frames,0)<=total;
}
export function proposeStoriesSceneEdit(project,sceneId,raw){
 if(project?.mode!=="video"||!Array.isArray(project.scenes)||typeof sceneId!=="string"||!sceneId||!sceneText(raw,600))return sceneEditError("Select a scene and give a specific direction.");
 let text=raw.trim().replace(/^(?:hey[ ,]+)?hud\s*hud[,:\s]+/i,"").replace(/^please\s+/i,"").replace(/[.!?]+$/,"").trim();
 // Resolve numbered targets against this exact storyboard before review.
 // Never silently reinterpret "scene 2" as the selected scene.
 const keep=text.match(/^keep (?:scene|shot) (\d{1,2}),\s*(.+)$/i);
 if(keep)text=keep[2];
 const targeted=text.match(/^(change|edit|rewrite) (?:scene|shot) (\d{1,2}) to (.+)$/i);
 const cameraTarget=text.match(/^(change|set|make) (?:the )?camera(?: angle)? (?:of|for|in) (?:scene|shot) (\d{1,2}) to (.+)$/i);
 const lightingTarget=text.match(/^(change|set) (?:the )?lighting (?:of|for|in) (?:scene|shot) (\d{1,2}) to (.+)$/i);
 const nightTarget=text.match(/^make (?:scene|shot) (\d{1,2}) nighttime(\s+(?:and|then)\s+(?=(?:change|set|make|shorten|lengthen|rewrite)\b).+)?$/i);
 const durationTarget=text.match(/^(shorten|lengthen|make) (?:scene|shot) (\d{1,2})(?: to)? (\d{1,2}) seconds?(\s+(?:and|then)\s+(?=(?:change|set|make|shorten|lengthen|rewrite)\b).+)?$/i);
 const explicit=targeted||cameraTarget||lightingTarget||nightTarget||durationTarget;
 if(explicit){
  const index=Number(nightTarget?nightTarget[1]:explicit[2])-1;
  const target=project.scenes[index];
  if(!target||typeof target.id!=="string"||!target.id)return sceneEditError("That scene does not exist.");
  if(keep){
   const preserved=project.scenes[Number(keep[1])-1];
   if(!preserved||typeof preserved.id!=="string"||!preserved.id||preserved.id===target.id||
     project.scenes.filter(s=>s.id===preserved.id).length!==1)return sceneEditError("Choose distinct current scenes to keep and edit.");
  }
  sceneId=target.id;
  text=targeted?"change action to "+targeted[3]:cameraTarget?"change camera angle to "+cameraTarget[3]:
   lightingTarget?"change lighting to "+lightingTarget[3]:nightTarget?"make it nighttime"+(nightTarget[2]||""):
   (durationTarget[1].toLowerCase()==="make"?"make it "+durationTarget[3]+" seconds":durationTarget[1]+" that to "+durationTarget[3]+" seconds")+(durationTarget[4]||"");
 }else if(keep)return sceneEditError("Specify which numbered scene to change.");
 const matches=project.scenes.filter(s=>s.id===sceneId);
 if(matches.length!==1)return sceneEditError("Select one current scene first.");
 const scene=matches[0];
 // Recognize an explicit conjunction of two local visual directions. Do not
 // silently put a second instruction into the camera/lighting description.
 // Action prose stays literal; mixed or conflicting scope fails closed.
 const compound=/^(?:change|set|make|shorten|lengthen)\b/i.test(text)&&!/^(?:change|set|rewrite) (?:the )?action to /i.test(text)
  ?text.split(/\s+(?:and|then)\s+(?=(?:change|set|make|shorten|lengthen|rewrite)\b)/i):[text];
 if(compound.length>1){
  if(compound.length!==2)return sceneEditError("Give two compatible directions for the same scene, or review them separately.");
  const first=proposeStoriesSceneEdit(project,sceneId,compound[0]);
  if(first.kind!=="scene-edit"||first.sceneId!==sceneId||first.field==="Action"){
   discardStoriesSceneEdit(first);return sceneEditError("Specify two clear visual directions for one scene.");
  }
  // This intermediate project is private, local and never published or dispatched.
  const intermediate=applyStoriesSceneEdit(project,first,true);
  if(!intermediate)return sceneEditError("The storyboard changed. Try again.");
  const second=proposeStoriesSceneEdit(intermediate.project,sceneId,compound[1]);
  if(second.kind!=="scene-edit"||second.sceneId!==sceneId||second.field==="Action"||second.field===first.field){
   discardStoriesSceneEdit(second);return sceneEditError("Specify two distinct compatible visual directions for the same scene.");
  }
  const final=applyStoriesSceneEdit(intermediate.project,second,true);
  if(!final)return sceneEditError("The storyboard changed. Try again.");
  const next=final.project.scenes.find(s=>s.id===sceneId);
  const proposal=Object.freeze({kind:"scene-edit",sceneId,field:first.field+" + "+second.field,before:first.field+": "+(first.before||"Not set")+"; "+second.field+": "+(second.before||"Not set"),after:first.field+": "+first.after+"; "+second.field+": "+second.after,providerDispatch:false});
  pendingSceneEdits.set(proposal,{project,source:JSON.stringify(project),scene,next});
  return proposal;
 }
 const camera=text.match(/^(?:change|set|make) (?:the )?camera(?: angle)? to (.+)$/i);
 const lighting=text.match(/^(?:change|set) (?:the )?lighting to (.+)$/i);
 const night=/^make (?:it|this scene) nighttime$/i.test(text);
 const action=text.match(/^(?:change|set|rewrite) (?:the )?action to (.+)$/i);
 const timing=text.match(/^(?:(shorten|lengthen) (?:it|that|this scene) to|set (?:the )?scene duration to|make (?:it|this scene)) (\d{1,2}) seconds?$/i);
 let next,field,before,after;
 if(camera&&sceneText(camera[1],240)){
  field="Camera";after=camera[1].trim();before=scene.support?.camera??scene.direction?.camera??"";
  next=scene.support?{...scene,support:{...scene.support,camera:after}}:{...scene,direction:{...readSceneDirection(scene.direction),camera:after}};
 }else if(night||(lighting&&sceneText(lighting[1],240))){
  field="Lighting";after=night?"Nighttime":lighting[1].trim();before=scene.direction?.lighting??"";
  next={...scene,direction:{...readSceneDirection(scene.direction),lighting:after}};
 }else if(action&&sceneText(action[1],600)){
  field="Action";after=action[1].trim();before=scene.description;
  next={...scene,description:after};
 }else if(timing){
  const seconds=Number(timing[2]),frames=seconds*24;
  if(seconds<2||seconds>10)return sceneEditError("Choose 2–10 seconds for a short scene.");
  if((timing[1]?.toLowerCase()==="shorten"&&(!Number.isSafeInteger(scene.frames)||frames>=scene.frames))||(timing[1]?.toLowerCase()==="lengthen"&&(!Number.isSafeInteger(scene.frames)||frames<=scene.frames)))return sceneEditError("The requested timing does not match that change.");
  field="Duration";before=scene.frames===undefined?"Not timed":String(scene.frames/24)+" s";after=seconds+" s";next={...scene,frames};
  const candidate=project.scenes.map(s=>s===scene?next:s);
  if(!withinSceneBudget(project,candidate))return sceneEditError("Time every scene and keep the project within its requested duration, including brand bookends.");
 }else return sceneEditError("Try 'change camera angle to close-up', 'make it nighttime', 'change action to …', or 'shorten that to 3 seconds'. No change made.");
 if(before===after)return sceneEditError("That scene already has this direction.");
 const proposal=Object.freeze({kind:"scene-edit",sceneId,field,before,after,providerDispatch:false});
 pendingSceneEdits.set(proposal,{project,source:JSON.stringify(project),scene,next});
 return proposal;
}
export function applyStoriesSceneEdit(project,proposal,approved){
 const pending=pendingSceneEdits.get(proposal);
 if(approved!==true||!pending||project!==pending.project||JSON.stringify(project)!==pending.source)return null;
 pendingSceneEdits.delete(proposal);
 const next={...project,scenes:project.scenes.map(s=>s===pending.scene?pending.next:s)};
 const applied=Object.freeze({project:next,sceneId:proposal.sceneId,providerDispatch:false});
 appliedSceneEdits.set(applied,{project:next,source:JSON.stringify(next),previous:project});
 return applied;
}
export function discardStoriesSceneEdit(proposal){pendingSceneEdits.delete(proposal);}
export function undoStoriesSceneEdit(project,applied){
 const binding=appliedSceneEdits.get(applied);
 if(!binding||project!==binding.project||JSON.stringify(project)!==binding.source)return null;
 appliedSceneEdits.delete(applied);return binding.previous;
}

 // Review decisions are local, contextual, and deliberately exact. Interim speech
 // may be a prefix, but only a complete submitted command can approve a draft.
const sceneReviewCommands=Object.freeze({"apply edit":"accept","confirm edit":"accept","dismiss edit":"reject","cancel edit":"reject","undo edit":"undo","undo last scene edit":"undo"});
const normalizeReviewText=raw=>typeof raw==="string"&&raw.length<=100?raw.trim().toLowerCase().replace(/[,:.!?]/g," ").replace(/\s+/g," ").trim():null;
export function parseSceneReviewCommand(raw){
 const text=normalizeReviewText(raw);
 if(text===null)return null;
 const command=text.replace(/^(?:hey )?hud ?hud /,"");
 return Object.hasOwn(sceneReviewCommands,command)?sceneReviewCommands[command]:null;
}
export function isSceneReviewCommandPrefix(raw){
 const text=normalizeReviewText(raw);
 if(text===null)return false;
 return ["","hudhud ","hud hud ","hey hudhud ","hey hud hud "].some(prefix=>Object.keys(sceneReviewCommands).some(command=>(prefix+command).startsWith(text)));
}
