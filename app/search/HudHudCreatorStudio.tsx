"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import HudHudImageStudio,{type HudHudCreatedImage} from "../components/HudHudImageStudio";
import styles from "./hudhud-creator-studio.module.css";

type Mode="message"|"video"|"image";
import {CHARACTER_LIMIT,readCharacters,nextCharacterName,parseCharacterBrief,characterDirection,characterPortraitPrompt,discardPortraitPreview,type StoryCharacter as Character} from "./stories-character-draft";
import {useStoriesCharacterLibrary} from "./useStoriesCharacterLibrary";
import {sameCharacters} from "./stories-library-sync";
import {parseStoriesDirectorCommand,matchStoriesCharacter,readSceneDirection,proposeStoriesSceneEdit,applyStoriesSceneEdit,discardStoriesSceneEdit,undoStoriesSceneEdit,parseSceneReviewCommand,isSceneReviewCommandPrefix,type SceneEditProposal,type SceneEditApplied} from "./stories-director.mjs";
import {StoriesDirectorInput,StoriesModeTitle,modeCopy} from "./StoriesDirectorInput";
import {equipStoriesAvatar} from "./stories-avatar";
import {readStoryDraftIndex,putStoryDraft,type SavedStoryDraft} from "./stories-studio-library";
import {useStoriesPortraits} from "./useStoriesPortraits";
import {prepareStudioScreenplay,parseStudioScreenplay,applyStudioScreenplay,undoStudioScreenplay,canUndoStudioScreenplay,readStudioSupport,type StudioScene as Scene,type StudioSnapshot,type StudioReview,type StudioApplied} from "./stories-screenplay-draft.mjs";
type Project={mode:Mode;fictional:boolean;branded:boolean;story:string;script:string;characters:Character[];cast:string[];scenes:Scene[];location:string;wardrobe:string;props:string;duration:string;style:string;pacing:string;quality:string;aspect:string};
const emptyProject=(story="",mode:Mode="video"):Project=>({mode,fictional:false,branded:false,story,script:"",characters:[],cast:["self"],scenes:[],location:"",wardrobe:"",props:"",duration:"45",style:"Auto",pacing:"Standard",quality:"Normal",aspect:"16:9"});
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const clip=(value:unknown,max:number)=>typeof value==="string"?value.slice(0,max):"";
const choices=(value:unknown,options:string[],fallback:string)=>typeof value==="string"&&options.includes(value)?value:fallback;
function restore(raw:string|null):Project|null{
 try{
  if(!raw)return null;
  const p=JSON.parse(raw) as Partial<Project>;
  if(!p||typeof p!=="object")return null;
  const characters=readCharacters(p.characters);
  const scenes=Array.isArray(p.scenes)?p.scenes.slice(0,20).filter(s=>s&&typeof s.id==="string").map(s=>({id:clip(s.id,80),description:clip(s.description,600),frames:typeof s.frames==="number"&&Number.isSafeInteger(s.frames)&&s.frames>=12&&s.frames<=2880?s.frames:undefined,support:readStudioSupport(s.support),direction:readSceneDirection(s.direction)})):[];
  const cast=Array.isArray(p.cast)?Array.from(new Set(p.cast.filter(id=>id==="self"||characters.some(c=>c.id===id)))):["self"];
  return {mode:choices(p.mode,["message","video","image"],"video") as Mode,fictional:p.fictional===true,branded:p.branded===true,story:clip(p.story,1200),script:clip(p.script,12000),characters,cast,scenes,location:clip(p.location,400),wardrobe:clip(p.wardrobe,400),props:clip(p.props,400),duration:choices(p.duration,["15","30","45","60","120"],"45"),style:choices(p.style,["Auto","Cinematic","Illustrated","Documentary"],"Auto"),pacing:choices(p.pacing,["Quick","Standard","Slow"],"Standard"),quality:choices(p.quality,["Normal","Premium"],"Normal"),aspect:choices(p.aspect,["9:16","16:9","1:1"],"16:9")};
 }catch{return null}
}

export default function HudHudCreatorStudio({memberId,name,avatar,night,initialStory="",initialMode="video",initialCharacter=false,initialCharacterDescription="",startNewProject=false,onClose}:{memberId:string;name:string;avatar:string;night:boolean;initialStory?:string;initialMode?:Mode;initialCharacter?:boolean;initialCharacterDescription?:string;startNewProject?:boolean;onClose:()=>void}){
 const key="1muslim:hudhud-studio:draft:v1:"+memberId;
 const library=useStoriesCharacterLibrary(memberId,key);
 const characters=library.characters;
 const portraits=useStoriesPortraits(memberId);
 const [failedPortraits,setFailedPortraits]=useState<Record<string,string>>({});
 const [project,setProject]=useState<Project>(()=>emptyProject(initialStory,initialMode));
 const liveProject=useRef(project);liveProject.current=project;
 const [panel,setPanel]=useState<"script"|"cast"|"location"|"wardrobe"|"props"|"settings">("script");
 const [characterEditor,setCharacterEditor]=useState(initialCharacter);
 const [editingId,setEditingId]=useState<string|null>(null);
 const editingOriginal=useRef<Character|null>(null);
 const [characterName,setCharacterName]=useState(()=>parseCharacterBrief(initialCharacterDescription).name);
 const [description,setDescription]=useState(()=>parseCharacterBrief(initialCharacterDescription).description);
 const [personality,setPersonality]=useState("");
 const [backstory,setBackstory]=useState("");
 const [characterWardrobe,setCharacterWardrobe]=useState("");
 const [previewId,setPreviewId]=useState("self");
 const [equippedAvatar,setEquippedAvatar]=useState(avatar);
 const [avatarSaving,setAvatarSaving]=useState(false);
 const avatarFlight=useRef<AbortController|null>(null);
 const [libraryOpen,setLibraryOpen]=useState(false);
 const [libraryView,setLibraryView]=useState<"characters"|"drafts">("characters");
 const [savedDrafts,setSavedDrafts]=useState<SavedStoryDraft[]>([]);
 const [previewRatio,setPreviewRatio]=useState(1);
 const [fitImage,setFitImage]=useState(false);
 const lowerPanel=useRef<HTMLElement|null>(null);
 const draftIndexKey=key+":projects:v1",draftActiveKey=key+":active:v1";
 useEffect(()=>{setEquippedAvatar(avatar);return()=>avatarFlight.current?.abort()},[memberId,avatar]);
 const [artworks,setArtworks]=useState<Record<string,HudHudCreatedImage>>({});
 const [image,setImage]=useState<HudHudCreatedImage|null>(null);
 const [showArtwork,setShowArtwork]=useState(true);
 const [generation,setGeneration]=useState<{id:string;prompt:string;characterId?:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState("");
 const request=useRef<AbortController|null>(null);
 const directorContext=useRef({characterEditor,editingId,description,project});directorContext.current={characterEditor,editingId,description,project};
 useEffect(()=>{if(!characterEditor||!window.matchMedia("(max-width: 849px)").matches)return;const frame=requestAnimationFrame(()=>lowerPanel.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}));return()=>cancelAnimationFrame(frame)},[characterEditor]);
 const screenplayIdentity=useRef("");
 const screenplayRevision=useRef(0);
 const [sceneTarget,setSceneTarget]=useState("");
 const [sceneInstruction,setSceneInstruction]=useState("");
 const [sceneEditReview,setSceneEditReview]=useState<{owner:string;projectId:string;source:Project;proposal:SceneEditProposal}|null>(null);
 const [sceneEditUndo,setSceneEditUndo]=useState<{owner:string;projectId:string;applied:SceneEditApplied<Project>}|null>(null);
 const screenplayFlight=useRef<{controller:AbortController;project:Project;owner:string;signature:string}|null>(null);
 const [screenplayReview,setScreenplayReview]=useState<{snapshot:StudioSnapshot<Project>;review:StudioReview;owner:string;signature:string}|null>(null);
 const [screenplayUndo,setScreenplayUndo]=useState<{applied:StudioApplied<Project>;owner:string;signature:string}|null>(null);
 useEffect(()=>{
  screenplayFlight.current=null;screenplayIdentity.current=uid();screenplayRevision.current=0;setSceneTarget("");setSceneInstruction("");setSceneEditReview(null);setSceneEditUndo(null);setScreenplayReview(null);setScreenplayUndo(null);setBusy(false);
  try{
   const previous=restore(sessionStorage.getItem(key));
   const rows=readStoryDraftIndex(sessionStorage.getItem(draftIndexKey));setSavedDrafts(rows);const active=sessionStorage.getItem(draftActiveKey);
   if(!startNewProject&&!initialStory&&previous&&active&&rows.some(row=>row.id===active))screenplayIdentity.current=active;
   setProject(!startNewProject&&!initialStory&&previous?previous:emptyProject(initialStory,initialMode));
  }catch{}
  return()=>request.current?.abort();
 },[key,initialStory,initialMode,startNewProject,draftIndexKey,draftActiveKey]);
 useEffect(()=>{if(library.ready&&previewId!=="self"&&!characters.some(c=>c.id===previewId))setPreviewId("self")},[characters,library.ready,previewId]);
 const activeCast=project.cast.filter(id=>id==="self"||characters.some(c=>c.id===id));
 const patch=(p:Partial<Project>)=>setProject(old=>({...old,...p}));
 const castLabel=(id:string)=>id==="self"?"My avatar":characters.find(c=>c.id===id)?.name||"Character";
 const toggleCast=(id:string)=>{
  setShowArtwork(false);
  setProject(p=>({...p,cast:activeCast.includes(id)?activeCast.filter(item=>item!==id):[...activeCast,id]}));
  setPreviewId(id);
 };
 const openCharacterEditor=(character?:Character,brief="")=>{
  request.current?.abort();setBusy(false);setStatus("");const parsed=parseCharacterBrief(brief);
  editingOriginal.current=character??null;
  setEditingId(character?.id??null);setCharacterName(character?.name??parsed.name);setDescription(character?.description??parsed.description);
  setPersonality(character?.personality??"");setBackstory(character?.backstory??"");setCharacterWardrobe(character?.wardrobe??"");setCharacterEditor(true);
 };
 const saveCharacter=(generatePortrait:boolean)=>{
  if(!library.ready||!description.trim()||(!editingId&&characters.length>=CHARACTER_LIMIT))return;
  if(editingId){
   const current=characters.find(c=>c.id===editingId);
   if(!current||!editingOriginal.current||!sameCharacters([current],[editingOriginal.current])){
    setStatus("This character changed while editing. Copy your unsaved text if needed, then reopen its profile.");return;
   }
  }
  const parsed=!editingId&&!characterName.trim()?parseCharacterBrief(description):{name:"",description:description.trim()};
  if(!parsed.description){setCharacterName(parsed.name);setDescription("");setStatus("Add an appearance or story description before creating your character.");return}
  const item:Character={id:editingId??uid(),name:(characterName.trim()||parsed.name||nextCharacterName(characters)).slice(0,60),description:parsed.description.slice(0,400),personality:personality.trim().slice(0,400),backstory:backstory.trim().slice(0,400),wardrobe:characterWardrobe.trim().slice(0,200)};
  const nextCharacters=editingId?characters.map(c=>c.id===editingId?item:c):[...characters,item];
  if(!library.replace(nextCharacters)){setStatus("Your library changed before saving. Your form is still open; retry or reopen the character.");return}
  setProject(p=>({...p,characters:nextCharacters,cast:editingId?activeCast:[...activeCast,item.id]}));
  setPreviewId(item.id);setCharacterEditor(false);setEditingId(null);
  setStatus("Character updated. Check the library sync status above.");
  if(generatePortrait)setGeneration({id:uid(),prompt:characterPortraitPrompt(item),characterId:item.id});
 };
 const save=()=>{
  try{
   const draft=JSON.stringify({...project,characters,cast:activeCast}),id=screenplayIdentity.current||uid();
   const rows=putStoryDraft(readStoryDraftIndex(sessionStorage.getItem(draftIndexKey)),id,project.story.trim()||project.script.trim()||"Untitled story",draft,Date.now());
   sessionStorage.setItem(draftIndexKey,JSON.stringify(rows));sessionStorage.setItem(key,draft);sessionStorage.setItem(draftActiveKey,id);
   screenplayIdentity.current=id;setSavedDrafts(rows);setStatus("Text draft saved in My Library for this browser session.");
  }catch(error){setStatus(error instanceof Error?error.message:"Project draft could not be saved in this browser.")}
 };
 const removeDraft=(row:SavedStoryDraft)=>{
  if(!window.confirm("Remove this saved text draft from My Library?"))return;
  try{const next=readStoryDraftIndex(sessionStorage.getItem(draftIndexKey)).filter(item=>item.id!==row.id);sessionStorage.setItem(draftIndexKey,JSON.stringify(next));if(sessionStorage.getItem(draftActiveKey)===row.id){sessionStorage.removeItem(draftActiveKey);sessionStorage.removeItem(key)}setSavedDrafts(next);setStatus("Draft removed.")}catch{setStatus("Could not remove the saved draft.")}
 };
 const reopenDraft=(row:SavedStoryDraft)=>{
  const saved=restore(row.draft);if(!saved){setStatus("Draft unavailable.");return}
  if((project.story.trim()||project.script.trim())&&!window.confirm("Open this saved draft? Unsaved changes will be replaced."))return;
  request.current?.abort();setGeneration(null);setBusy(false);screenplayIdentity.current=row.id;setSceneTarget("");setSceneInstruction("");setSceneEditReview(null);setSceneEditUndo(null);try{sessionStorage.setItem(key,row.draft);sessionStorage.setItem(draftActiveKey,row.id)}catch{}setProject(saved);setCharacterEditor(false);setLibraryOpen(false);setPanel("script");setImage(null);setStatus("Draft reopened.");
 };
 const newDraft=()=>{
  if((project.story.trim()||project.script.trim()||project.scenes.length)&&!window.confirm("Start a new project? Unsaved changes will be replaced."))return;
  request.current?.abort();setGeneration(null);setBusy(false);screenplayIdentity.current=uid();setSceneTarget("");setSceneInstruction("");setSceneEditReview(null);setSceneEditUndo(null);setProject(emptyProject("",project.mode));setCharacterEditor(false);setLibraryOpen(false);setPanel("script");setImage(null);setStatus("");
 };
 const selected=characters.find(c=>c.id===previewId);
 const concept=artworks[previewId];
 const savedPortrait=portraits.url(previewId);
 const portraitSrc=(id:string)=>{const url=portraits.url(id);return artworks[id]?.src||(url&&failedPortraits[id]!==url?url:null)};
 const selectedPortraitSrc=portraitSrc(previewId);
 const displayedArtwork=project.mode==="image"&&showArtwork?image:null;
 const activeImage=displayedArtwork?displayedArtwork.src:previewId==="self"?equippedAvatar:selectedPortraitSrc;
 const avatarSource=displayedArtwork?displayedArtwork.src:previewId!=="self"?selectedPortraitSrc:null;
 const saveAsAvatar=async()=>{
  if(!avatarSource||avatarFlight.current||!window.confirm("Use this image as your public 1Muslim profile avatar? It will be visible to other members. Only continue if you have permission to use this likeness."))return;
  const ctrl=new AbortController();avatarFlight.current=ctrl;setAvatarSaving(true);setStatus("");
  try{const url=await equipStoriesAvatar(memberId,avatarSource,ctrl.signal);if(!ctrl.signal.aborted){setEquippedAvatar(url);setStatus("Avatar saved and equipped.")}}
  catch(error){if(!ctrl.signal.aborted)setStatus(error instanceof Error?error.message:"Avatar could not be saved.")}
  finally{if(avatarFlight.current===ctrl){avatarFlight.current=null;if(!ctrl.signal.aborted)setAvatarSaving(false)}}
 };
 const improvePrompt=async()=>{
  const before=characterEditor?description:project.story;if(busy||!before.trim())return;
  const snapshot=project,editor=characterEditor,target=editingId,controller=new AbortController();request.current?.abort();request.current=controller;setBusy(true);setStatus("Improving your direction…");
  try{
   const limit=editor?400:snapshot.mode==="image"?600:1200;
   const message=("Refine the user's "+(editor?"character description":snapshot.mode+" creative direction")+". Preserve facts, names, character identity, intent and constraints. Return only improved editable prompt text, max "+limit+" characters.\n"+before).slice(0,1800);
   const response=await fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:"Creative writing",message,chat:true,responseLanguage:"auto"}),signal:controller.signal,cache:"no-store"});
   const data=await response.json() as {reply?:string;error?:string};if(!response.ok||!data.reply?.trim())throw Error(data.error||"Could not improve the direction.");
   const latest=directorContext.current;
   if(!controller.signal.aborted&&request.current===controller&&latest.characterEditor===editor&&latest.editingId===target){
    if(editor){if(latest.description!==before)return;setDescription(current=>current===before?data.reply!.trim().slice(0,limit):current)}
    else{if(liveProject.current!==snapshot){setStatus("Direction changed. Improve again when ready.");return}setProject(current=>current===snapshot?{...current,story:data.reply!.trim().slice(0,limit)}:current)}
    setStatus("Review the improved direction before creating.");
   }
  }catch(error){if(!controller.signal.aborted)setStatus(error instanceof Error?error.message:"Could not improve the direction.")}
  finally{if(request.current===controller){request.current=null;if(!controller.signal.aborted)setBusy(false)}}
 };
 const markPortraitError=(id:string,url:string)=>{
  // Generated previews are data URLs; approved references use the private versioned endpoint.
  if(url.startsWith("data:image/")){
   setArtworks(old=>discardPortraitPreview(old,id,url));
   if(previewId===id&&artworks[id]?.src===url)setStatus("Portrait preview could not load. Your saved reference is unchanged. Try again.");
  }else setFailedPortraits(old=>({...old,[id]:url}));
 };
 const approvePortrait=async()=>{if(!selected||!concept||library.phase!=="synced")return;if(!window.confirm("Save this approved character reference privately to your account? Confirm that you have permission to use this likeness."))return;if(await portraits.save(selected.id,concept.src)){setArtworks(old=>discardPortraitPreview(old,selected.id,concept.src))}};
 const direction=()=>[project.location&&"Location: "+project.location,project.wardrobe&&"Wardrobe: "+project.wardrobe,project.props&&"Props: "+project.props].filter(Boolean).join(". ");
 const cast=()=>activeCast.map(id=>id==="self"?"the user's avatar (use as a fictional role, not a real name)":(()=>{const character=characters.find(c=>c.id===id);return character?characterDirection(character):""})()).filter(Boolean).join("; ");
 const screenplayCast=activeCast.map(id=>({id,canon:id==="self"?"Fictional avatar role":characterDirection(characters.find(c=>c.id===id)!)}));
 const screenplaySignature=JSON.stringify({phase:library.phase,cast:screenplayCast});
 const validScreenplayReview=screenplayReview&&screenplayReview.snapshot.source===project&&screenplayReview.owner===memberId&&screenplayReview.signature===screenplaySignature?screenplayReview:null;
 const validScreenplayUndo=screenplayUndo&&screenplayUndo.owner===memberId&&screenplayUndo.signature===screenplaySignature&&canUndoStudioScreenplay(project,screenplayUndo.applied)?screenplayUndo:null;
 useEffect(()=>{
  const flight=screenplayFlight.current;
  if(flight&&(flight.project!==project||flight.owner!==memberId||flight.signature!==screenplaySignature)){
   flight.controller.abort();screenplayFlight.current=null;
   if(request.current===flight.controller){request.current=null;setBusy(false);setStatus("Screenplay changed. Request a fresh supporting-scene review.")}
  }
 },[project,memberId,screenplaySignature]);
 const reviewScreenplay=async()=>{
  if(busy||!library.ready||!memberId||screenplayFlight.current&&!screenplayFlight.current.controller.signal.aborted)return;
  let snapshot:StudioSnapshot<Project>;
  try{
   // Saved supporting scene IDs remain stable after reopening the draft.
   const lastRevision=Math.max(screenplayRevision.current,...project.scenes.map(s=>Number(/^support-r(\d+)-\d+$/.exec(s.id)?.[1]??0)));
   screenplayRevision.current=lastRevision+3;
   if(!screenplayIdentity.current)screenplayIdentity.current=uid();
   snapshot=prepareStudioScreenplay(project,{ownerId:memberId,projectId:screenplayIdentity.current,revision:screenplayRevision.current,cast:screenplayCast});
  }catch(error){setStatus(error instanceof Error?error.message:"Screenplay is not ready for review.");return}
  if(!window.confirm("Send this fictional script and selected character text to HudHud's existing writing service for a scene review? This uses an ordinary HudHud writing request; no image or video will be generated."))return;
  const controller=new AbortController(),flight={controller,project,owner:memberId,signature:screenplaySignature};
  screenplayFlight.current=flight;request.current=controller;setBusy(true);setScreenplayReview(null);setStatus("Reviewing story continuity…");
  try{
   const response=await fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:"Creative writing",message:snapshot.message,chat:true,responseLanguage:"auto"}),signal:controller.signal,cache:"no-store"});
   const payload=await response.json() as {reply?:string;error?:string};
   if(!response.ok||!payload.reply?.trim())throw Error(payload.error||"HudHud could not review this script.");
   const review=parseStudioScreenplay(snapshot,payload.reply);
   if(!controller.signal.aborted&&screenplayFlight.current===flight&&request.current===controller){
    if(liveProject.current!==project){setStatus("Screenplay changed. Request a fresh supporting-scene review.");return}
    setScreenplayReview({snapshot,review,owner:flight.owner,signature:flight.signature});
    setStatus(review.additions.length?"Supporting-scene draft ready. Review before applying.":"No additional scenes proposed. Original unchanged.");
   }
  }catch(error){if(!controller.signal.aborted&&screenplayFlight.current===flight&&request.current===controller)setStatus(error instanceof Error?error.message:"Could not review this script.")}
  finally{if(screenplayFlight.current===flight){screenplayFlight.current=null;if(request.current===controller){request.current=null;if(!controller.signal.aborted)setBusy(false)}}}
 };
 const acceptScreenplay=()=>{
  if(busy||!validScreenplayReview||!validScreenplayReview.review.additions.length)return;
  try{
   const applied=applyStudioScreenplay(project,validScreenplayReview.snapshot,validScreenplayReview.review,true);
   setProject(current=>current===project?applied.project:current);
   setScreenplayUndo({applied,owner:memberId,signature:screenplaySignature});setScreenplayReview(null);
   setStatus("Supporting scenes added as editable drafts. Original script and scenes preserved.");
  }catch(error){setStatus(error instanceof Error?error.message:"Scene review could not be applied.")}
 };
 const undoScreenplay=()=>{
  if(busy||!validScreenplayUndo)return;
  if(project!==validScreenplayUndo.applied.project&&!window.confirm("Undo these added supporting scenes, including your edits to them? Original scenes and script will stay unchanged."))return;
  try{
   const previous=undoStudioScreenplay(project,validScreenplayUndo.applied,true);
   setProject(current=>current===project?previous:current);setScreenplayUndo(null);setScreenplayReview(null);setStatus("Supporting scenes undone.");
  }catch(error){setStatus(error instanceof Error?error.message:"Undo unavailable.")}
 };
 const writePlot=async()=>{
  if(busy||!project.story.trim())return;
  const controller=new AbortController();request.current=controller;setBusy(true);setStatus("");
  const task=project.mode==="message"?"Write a polished, short original social post.":"Write an original fictional screenplay with a clear beginning, middle and ending. Give each scene a short heading, action and dialogue. Target "+project.duration+" seconds.";
  const details=[project.story,cast()&&"Cast: "+cast(),direction(),"Style: "+project.style+"; pacing: "+project.pacing+"; aspect: "+project.aspect].filter(Boolean).join("\n").slice(0,1250);
  const message=(task+" Do not present invented events as facts. Keep content family-friendly, respectful and suitable for a Muslim audience. Do not visually depict Allah or prophets. Return only editable creative text.\nCreative brief:\n"+details).slice(0,1800);
  try{
   const response=await fetch("/api/discover/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:"Creative writing",message,chat:true,responseLanguage:"auto"}),signal:controller.signal,cache:"no-store"});
   const payload=await response.json() as {reply?:string;error?:string};
   if(!response.ok||!payload.reply?.trim())throw Error(payload.error||"HudHud could not write this draft.");
   if(!controller.signal.aborted&&request.current===controller){if(liveProject.current!==project){setStatus("Draft changed. Create again when ready.");return}setProject(p=>p===project?{...p,script:payload.reply!.slice(0,12000)}:p);setPanel("script");setStatus("AI draft ready to review and edit.")}
  }catch(error){if(!controller.signal.aborted)setStatus(error instanceof Error?error.message:"Could not write this draft.")}
  finally{if(!controller.signal.aborted)setBusy(false)}
 };
 const createImage=()=>{
  if(!project.story.trim())return;
  const prompt=[project.story,"Style: "+project.style,direction(),cast()&&"Fictional character descriptions: "+cast()].filter(Boolean).join(". ").slice(0,600);
  setGeneration({id:uid(),prompt});
 };
 const makeConcept=()=>{
  if(!selected)return;
  setGeneration({id:uid(),prompt:characterPortraitPrompt(selected),characterId:selected.id});
 };
 const sceneEditing=!characterEditor&&project.mode==="video"&&panel==="script"&&project.scenes.some(s=>s.id===sceneTarget);
 const currentSceneReview=sceneEditReview?.owner===memberId&&sceneEditReview.projectId===screenplayIdentity.current&&sceneEditReview.source===project&&sceneEditReview.proposal.sceneId===sceneTarget?sceneEditReview:null;
 const currentSceneUndo=sceneEditUndo?.owner===memberId&&sceneEditUndo.projectId===screenplayIdentity.current&&sceneEditUndo.applied.project===project?sceneEditUndo:null;
 const proposeSceneDirection=(text:string)=>{
  const decision=parseSceneReviewCommand(text);
  if(decision==="accept"){if(currentSceneReview)acceptSceneDirection();else{setSceneInstruction("");setStatus("No current scene edit to confirm.")}return}
  if(decision==="reject"){dismissSceneDirection();return}
  if(decision==="undo"){if(currentSceneUndo)undoSceneDirection();else{setSceneInstruction("");setStatus("No current scene edit to undo.")}return}
  if(sceneEditReview)discardStoriesSceneEdit(sceneEditReview.proposal);
  setSceneEditReview(null);
  const result=proposeStoriesSceneEdit(liveProject.current,sceneTarget,text);
  if(result.kind!=="scene-edit"){setStatus(result.message);return}
  setSceneTarget(result.sceneId);
  setSceneEditReview({owner:memberId,projectId:screenplayIdentity.current,source:liveProject.current,proposal:result});
  setSceneInstruction("");
  setStatus("Scene edit ready. Review before applying; no video will be generated.");
 };
 const acceptSceneDirection=()=>{
  if(!currentSceneReview)return;
  const source=liveProject.current,applied=applyStoriesSceneEdit(source,currentSceneReview.proposal,true);
  setSceneEditReview(null);
  if(!applied){setStatus("The scene changed. Request a fresh edit.");return}
  setProject(current=>current===source?applied.project:current);
  setSceneEditUndo({owner:memberId,projectId:screenplayIdentity.current,applied});setSceneInstruction("");setStatus("Storyboard edit applied. Other scenes are unchanged. No video generated.");
 };
 const dismissSceneDirection=()=>{
  if(sceneEditReview)discardStoriesSceneEdit(sceneEditReview.proposal);
  setSceneEditReview(null);setSceneInstruction("");setStatus("Scene edit dismissed.");
 };
 const undoSceneDirection=()=>{
  if(!currentSceneUndo)return;
  if(sceneEditReview)discardStoriesSceneEdit(sceneEditReview.proposal);
  setSceneInstruction("");
  const source=liveProject.current,previous=undoStoriesSceneEdit(source,currentSceneUndo.applied);
  setSceneEditUndo(null);
  if(!previous){setStatus("The storyboard changed. Undo unavailable.");return}
  setProject(current=>current===source?previous:current);setSceneEditReview(null);setStatus("Scene edit undone.");
 };
 const addScene=()=>{if(project.scenes.length<20)patch({scenes:[...project.scenes,{id:uid(),description:""}]})};
 const moveScene=(index:number,delta:number)=>setProject(p=>{const next=[...p.scenes],target=index+delta;if(target<0||target>=next.length)return p;[next[index],next[target]]=[next[target],next[index]];return {...p,scenes:next}});
 const modeChange=(mode:Mode)=>{if(mode===project.mode&&!characterEditor)return;if(characterEditor&&description.trim()&&!window.confirm("Leave character editing? Unsaved character changes will be replaced."))return;request.current?.abort();setGeneration(null);setCharacterEditor(false);setBusy(false);setStatus("");setShowArtwork(true);patch({mode});};
 const direct=(text:string)=>{
  const command=parseStoriesDirectorCommand(text);
  if(!command){if(project.mode==="image")createImage();else void writePlot();return}
  switch(command.kind){
   case "stop":request.current?.abort();setBusy(false);setGeneration(null);setStatus("Current studio request stopped.");return;
   case "save":save();return;
   case "write":if(!project.story.trim()){setStatus("Describe your story first.");return}if(busy){setStatus("A script request is already running.");return}void writePlot();return;
   case "portrait":if(!selected){setStatus("Select a character first.");return}makeConcept();return;
   case "panel":setCharacterEditor(false);setPanel(command.panel);return;
   case "newCharacter":if(!library.ready||characters.length>=CHARACTER_LIMIT){setStatus("Character library is loading or full.");return}openCharacterEditor(undefined,command.description);return;
   case "character":{
    const match=matchStoriesCharacter(characters,command.name);
    if(match.kind!=="found"){setStatus(match.kind==="ambiguous"?"Several characters have that name. Select the intended portrait.":"I couldn't find that character in your library.");return}
    const item=match.character;setPreviewId(item.id);
    if(command.action==="edit")openCharacterEditor(item);
    else{setCharacterEditor(false);if(command.action==="cast"&&!activeCast.includes(item.id))setProject(p=>({...p,cast:[...activeCast,item.id]}));setStatus("Selected "+item.name+".")}
    return;
   }
   case "project":request.current?.abort();setBusy(false);setCharacterEditor(false);patch({mode:command.mode,story:command.story});setPanel("script");setStatus("Creative prompt is ready to edit. Existing scenes are preserved; generate when ready.");return;
   case "setting":patch({[command.field]:command.value});setCharacterEditor(false);setPanel("settings");setStatus("Updated "+command.field+" to "+command.value+".");return;
   case "direction":patch({[command.field]:command.value});setCharacterEditor(false);setPanel(command.field);setStatus("Updated "+command.field+".");return;
   case "scene":if(project.scenes.length>=20){setStatus("The storyboard is full.");return}patch({scenes:[...project.scenes,{id:uid(),description:command.description}]});setCharacterEditor(false);setPanel("script");setStatus("Scene added.");return;
   case "editScene":if(!project.scenes[command.index]){setStatus("That scene does not exist.");return}patch({scenes:project.scenes.map((scene,index)=>index===command.index?{...scene,description:command.description}:scene)});setCharacterEditor(false);setPanel("script");setStatus("Updated scene "+(command.index+1)+". Other scenes are unchanged.");return;
   case "moveScene":if(!project.scenes[command.index]||!project.scenes[command.index+command.delta]){setStatus("That scene cannot move in that direction.");return}moveScene(command.index,command.delta);setCharacterEditor(false);setPanel("script");setStatus("Scene moved.");return;
  }
 };

 return <section className={styles.studio} data-night={night} aria-label="Stories by HudHud">
  <header className={styles.header}><div><small>HUDHUD · CREATIVE STUDIO</small><h1>Stories by HudHud</h1></div><div className={styles.headerActions}><button type="button" aria-label="My Library" aria-expanded={libraryOpen} onClick={()=>setLibraryOpen(v=>!v)}>Library <span aria-hidden="true">▤</span></button><button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close Creator Studio">×</button></div></header>
  {libraryOpen&&<section className={styles.libraryPanel} aria-label="My Library">
   <div className={styles.label}><strong>My Library</strong><button type="button" onClick={()=>setLibraryOpen(false)} aria-label="Close library">×</button></div>
   <div className={styles.libraryTabs} role="group" aria-label="Library categories"><button type="button" aria-pressed={libraryView==="characters"} onClick={()=>setLibraryView("characters")}>Characters · {characters.length}</button><button type="button" aria-pressed={libraryView==="drafts"} onClick={()=>setLibraryView("drafts")}>Projects · {savedDrafts.length}</button></div>
   {libraryView==="characters"?<><div className={styles.libraryPeople}>{characters.map(c=>{const src=portraitSrc(c.id);return <button key={c.id} type="button" onClick={()=>{setShowArtwork(false);setPreviewId(c.id);if(!activeCast.includes(c.id))setProject(p=>({...p,cast:[...activeCast,c.id]}));setCharacterEditor(false);setLibraryOpen(false)}}>{src?<img src={src} alt="" onError={()=>markPortraitError(c.id,src)}/>:<i aria-hidden="true">{c.name.slice(0,1)}</i>}<strong>{c.name}</strong><small>{portraits.versions[c.id]?"Saved portrait":artworks[c.id]?"Unsaved preview":"Character draft"}</small></button>})}<button type="button" disabled={!library.ready||characters.length>=CHARACTER_LIMIT} onClick={()=>{setLibraryOpen(false);openCharacterEditor()}}><i aria-hidden="true">+</i><strong>New character</strong></button></div><small>{library.phase==="synced"?"Characters and approved portraits are saved privately to your account.":"Check the character library sync status."}</small></>:<div className={styles.draftList}>{savedDrafts.map(row=><div className={styles.draftRow} key={row.id}><button type="button" onClick={()=>reopenDraft(row)}><span aria-hidden="true">▤</span><div><strong>{row.title}</strong><small>{new Date(row.savedAt).toLocaleString()}</small></div><span aria-hidden="true">›</span></button><button type="button" aria-label={"Remove draft "+row.title} onClick={()=>removeDraft(row)}>×</button></div>)}{!savedDrafts.length&&<p>No saved text drafts in this browser session.</p>}<button type="button" onClick={newDraft}>+ New project</button><small>Project text stays in this browser session.</small></div>}
   <Link className={styles.libraryLink} href="/hudhud"><span>Saved HudHud conversations</span><span aria-hidden="true">↗</span></Link><small>Exported presentation videos are downloaded to your device; account file storage is not connected yet.</small>
  </section>}
  <nav className={styles.modes} aria-label="Creation modes">{(["message","video","image"] as const).map(mode=><button key={mode} type="button" aria-pressed={project.mode===mode} onClick={()=>modeChange(mode)}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}</nav>
  <div className={styles.panes}>
   <section className={styles.upper} aria-label="Character and artwork preview">
    <div className={styles.label}><div className={styles.stepLabel}><span>01</span><strong>Choose a character</strong></div>{avatarSource&&<button type="button" className={styles.avatarAction} disabled={avatarSaving} onClick={()=>void saveAsAvatar()}>{avatarSaving?"Saving…":"Save as avatar"}</button>}</div>
    <div className={styles.preview} style={{"--portrait-ratio":previewRatio} as React.CSSProperties} data-has-image={Boolean(activeImage)} data-fit={fitImage}>
     {activeImage?<img key={activeImage} src={activeImage} alt={displayedArtwork?displayedArtwork.title:previewId==="self"?"Your avatar":castLabel(previewId)} onLoad={event=>{const img=event.currentTarget;setPreviewRatio(img.naturalHeight?Math.min(2.4,Math.max(.42,img.naturalWidth/img.naturalHeight)):1)}} onError={()=>{if(previewId!=="self"&&selectedPortraitSrc===activeImage)markPortraitError(previewId,activeImage)}}/>:<div className={styles.placeholder}><span aria-hidden="true">✧</span><strong>{selected?.name||"Character"}</strong><small>{savedPortrait?"Portrait unavailable":"Create a portrait"}</small></div>}
    </div>
    <div className={styles.previewCaption}><strong>{displayedArtwork?"Generated artwork":previewId==="self"?name:castLabel(previewId)}</strong>{project.mode==="image"&&image&&!displayedArtwork&&<button type="button" onClick={()=>setShowArtwork(true)}>Artwork</button>}{activeImage&&<button type="button" className={styles.fitAction} aria-label={fitImage?"Fill image frame":"Fit entire image"} aria-pressed={fitImage} onClick={()=>setFitImage(v=>!v)}>{fitImage?"Fill":"Fit"}</button>}
     {displayedArtwork?<a href={displayedArtwork.src} download="hudhud-artwork.png">Download PNG ↓</a>:selected?<div className={styles.actions}><button type="button" onClick={()=>openCharacterEditor(selected)}>Edit character</button><button type="button" onClick={makeConcept}>{concept||savedPortrait?"Regenerate portrait":"Generate portrait"}</button>{concept&&<button type="button" disabled={portraits.busy||portraits.phase!=="ready"||library.phase!=="synced"} onClick={()=>void approvePortrait()}>Approve &amp; save portrait</button>}{savedPortrait&&!concept&&failedPortraits[previewId]===savedPortrait&&<button type="button" onClick={()=>setFailedPortraits(old=>{const next={...old};delete next[previewId];return next})}>Retry saved portrait</button>}{savedPortrait&&!concept&&<button type="button" disabled={portraits.busy||portraits.phase!=="ready"} onClick={()=>{if(window.confirm("Remove this saved portrait from your account?"))void portraits.remove(selected.id)}}>Remove saved portrait</button>}</div>:<span>Your avatar · character 01</span>}
    </div>
    <div className={styles.cast} aria-label="Your character library">
     <button type="button" aria-pressed={activeCast.includes("self")} data-preview={previewId==="self"} onClick={()=>toggleCast("self")}><img src={equippedAvatar} alt=""/><span>My avatar</span><small>{activeCast.includes("self")?"In cast":"Add to cast"}</small></button>
     {characters.map(c=>{const src=portraitSrc(c.id);return <button key={c.id} type="button" aria-pressed={activeCast.includes(c.id)} data-preview={previewId===c.id} onClick={()=>toggleCast(c.id)}>{src?<img src={src} alt="" onError={()=>markPortraitError(c.id,src)}/>:<i aria-hidden="true">{c.name.slice(0,1).toUpperCase()}</i>}<span>{c.name}</span><small>{activeCast.includes(c.id)?"In cast":"Add to cast"}</small></button>})}
     <button type="button" onClick={()=>openCharacterEditor()} disabled={!library.ready||characters.length>=CHARACTER_LIMIT}><i aria-hidden="true">+</i><span>New character</span></button>
    </div>
    <details className={styles.libraryStatus} aria-label="Private account library sync" open={library.phase==="local"||library.phase==="conflict"||portraits.phase==="unavailable"?true:undefined}><summary><span data-sync={library.phase} className={styles.syncDot}/>{library.phase==="synced"?"Private library synced":library.phase==="loading"?"Opening library…":"Library status"}{concept?" · Unsaved preview":""}</summary><div className={styles.form}><p role="status">{library.message}</p><p role="status">{portraits.message||(concept?"Approve the portrait to save it privately.":"")}</p>
     {portraits.phase==="unavailable"&&<button type="button" onClick={()=>void portraits.refresh()}>Refresh saved portraits</button>}
     {(library.phase==="local"||library.phase==="conflict")&&<div className={styles.actions}><button type="button" onClick={library.retry}>Retry sync</button><button type="button" onClick={library.backup} disabled={!characters.length}>Download draft backup</button></div>}
     {library.canResolve&&<div className={styles.actions}>{library.canKeepLocal&&<button type="button" onClick={()=>{if(window.confirm("Keep your browser edits for conflicting characters? Other account characters will be preserved."))library.resolve("local")}}>Keep my edits</button>}<button type="button" onClick={()=>{if(window.confirm("Use account versions for conflicts? If the library is full, this replaces the browser library. Download a backup first if needed."))library.resolve("remote")}}>Use account version</button></div>}
    </div></details>
   </section>
   <section ref={lowerPanel} className={styles.lower} aria-label="Production and creation controls">
    <div className={styles.label}><div className={styles.stepLabel}><span>02</span><StoriesModeTitle title={characterEditor?(editingId?"Edit character":"Create a character"):modeCopy[project.mode].title}/></div>{!characterEditor&&<button type="button" className={styles.quietAction} onClick={save}>Save draft</button>}</div>
    <StoriesDirectorInput key={sceneEditing?"scene:"+sceneTarget:"story"} mode={characterEditor?"character":project.mode} fieldLabel={characterEditor?(editingId?"Edit character description":"Describe your new character"):sceneEditing?"Scene direction":undefined} actionLabel={characterEditor?(editingId?"Save changes":"Create portrait"):sceneEditing?"Preview scene edit":undefined} value={characterEditor?description:sceneEditing?sceneInstruction:project.story} onChange={value=>{if(characterEditor)setDescription(value);else if(sceneEditing){if(!isSceneReviewCommandPrefix(value)){if(sceneEditReview)discardStoriesSceneEdit(sceneEditReview.proposal);setSceneEditReview(null)}setSceneInstruction(value)}else patch({story:value})}} onCommand={text=>{if(characterEditor)saveCharacter(!editingId);else if(sceneEditing)proposeSceneDirection(text);else direct(text)}} onImprove={sceneEditing?undefined:()=>void improvePrompt()} disabled={busy||Boolean(generation)||(characterEditor&&!library.ready)}/>
    {busy&&<button type="button" className={styles.quietAction} onClick={()=>{request.current?.abort();setBusy(false);setStatus("Request stopped.")}}>Stop</button>}
    {characterEditor?<div className={styles.form}><details><summary>Character details (optional)</summary><div className={styles.form}><label>Name<input value={characterName} maxLength={60} onChange={e=>setCharacterName(e.target.value)} placeholder="Give your character a name"/></label><label>Personality<textarea value={personality} maxLength={400} rows={2} onChange={e=>setPersonality(e.target.value)}/></label><label>Backstory<textarea value={backstory} maxLength={400} rows={2} onChange={e=>setBackstory(e.target.value)}/></label><label>Wardrobe<textarea value={characterWardrobe} maxLength={200} rows={2} onChange={e=>setCharacterWardrobe(e.target.value)}/></label></div></details><div className={styles.actions}><button type="button" onClick={()=>{request.current?.abort();setBusy(false);setCharacterEditor(false)}}>Cancel</button>{!editingId&&<button type="button" disabled={!library.ready||!description.trim()||busy} onClick={()=>saveCharacter(false)}>Save without portrait</button>}</div></div>:<>
     {project.mode!=="image"&&<><div className={styles.tools} aria-label="Director tools">{(["script","cast","location","wardrobe","props","settings"] as const).map(tab=><button key={tab} type="button" aria-pressed={panel===tab} onClick={()=>setPanel(tab)}>{tab[0].toUpperCase()+tab.slice(1)}</button>)}</div>
      {panel==="script"&&<div className={styles.form} data-panel="script"><label>{project.mode==="message"?"Editable post":"Editable script"}<textarea value={project.script} maxLength={12000} rows={5} placeholder="Write or generate your draft…" onChange={e=>patch({script:e.target.value})}/></label>
       {project.mode==="video"&&<><div className={styles.form}><label><input type="checkbox" checked={project.fictional} onChange={e=>patch({fictional:e.target.checked})}/> Fictional story (allows invented supporting scenes)</label><label><input type="checkbox" checked={project.branded} onChange={e=>patch({branded:e.target.checked})}/> Reserve 1 second for 1Muslim.Live intro & outro</label><small className={styles.capability}>Scene review uses your current script and timings.</small><div className={styles.actions}><button type="button" onClick={reviewScreenplay} disabled={busy||!library.ready||!project.fictional||project.style==="Documentary"}>Review supporting scenes</button>{validScreenplayUndo&&<button type="button" onClick={undoScreenplay} disabled={busy}>Undo supporting scenes</button>}</div>{validScreenplayReview&&<section aria-label="Proposed supporting scenes"><p>{validScreenplayReview.review.notes}</p><p>{validScreenplayReview.review.usedFrames/24} seconds planned · {validScreenplayReview.review.remainingFrames/24} seconds remaining</p>{validScreenplayReview.review.additions.map(a=><div className={styles.scene} key={a.scene.id}><strong>{a.purpose} · {a.scene.frames/24}s</strong><p>{a.after?"After scene "+(project.scenes.findIndex(s=>s.id===a.after)+1):"Before the opening scene"}</p><p>{a.scene.action}</p>{a.scene.dialogue&&<p>Dialogue: {a.scene.dialogue}</p>}<p>Camera: {a.scene.camera}</p><p>{a.rationale}</p></div>)}<div className={styles.actions}>{validScreenplayReview.review.additions.length>0&&<button type="button" onClick={acceptScreenplay} disabled={busy}>Apply proposed scenes</button>}<button type="button" onClick={()=>setScreenplayReview(null)}>Dismiss review</button></div></section>}</div><div className={styles.label}><strong>Storyboard</strong><button type="button" onClick={addScene} disabled={project.scenes.length>=20}>+ Scene</button></div>{project.scenes.length>0&&<section className={styles.form} aria-label="Direct a single scene"><label>Choose a scene to direct<select value={project.scenes.some(s=>s.id===sceneTarget)?sceneTarget:""} onChange={e=>{if(sceneEditReview)discardStoriesSceneEdit(sceneEditReview.proposal);setSceneEditReview(null);setSceneInstruction("");setSceneTarget(e.target.value)}}><option value="">Whole story (no selected scene)</option>{project.scenes.map((scene,index)=><option key={scene.id} value={scene.id}>Scene {index+1}</option>)}</select></label>{sceneEditing&&<p role="status">Use the director above to preview a change to scene {project.scenes.findIndex(s=>s.id===sceneTarget)+1}.</p>}<small className={styles.capability}>Local storyboard only · Try “make it nighttime”, “shorten that to 3 seconds”, or “change camera angle of scene 2 to close-up”. After preview, say or type “confirm edit”, “dismiss edit” or “undo edit” and submit. No generation or charge.</small>{currentSceneReview&&<div className={styles.scene} aria-label="Proposed scene edit"><strong>{currentSceneReview.proposal.field}</strong><p>Before: {currentSceneReview.proposal.before||"Not set"}</p><p>After: {currentSceneReview.proposal.after}</p><div className={styles.actions}><button type="button" onClick={acceptSceneDirection}>Apply edit</button><button type="button" onClick={dismissSceneDirection}>Dismiss</button></div></div>}{currentSceneUndo&&<button type="button" onClick={undoSceneDirection}>Undo last scene edit</button>}</section>}{project.scenes.map((scene,index)=><div className={styles.scene} key={scene.id}><label>Scene {index+1}<textarea value={scene.description} maxLength={600} rows={2} onChange={e=>patch({scenes:project.scenes.map(s=>s.id===scene.id?{...s,description:e.target.value}:s)})}/></label><label>Duration (seconds)<input type="number" min="0.5" max="120" step="any" value={scene.frames===undefined?"":Math.round(scene.frames/24*1000)/1000} onChange={e=>{const n=e.target.valueAsNumber,nearest=Math.round(n*24),frames=Number.isFinite(n)&&Math.abs(n*24-nearest)<0.013&&n>=0.5&&n<=120?nearest:undefined;patch({scenes:project.scenes.map(s=>s.id===scene.id?{...s,frames}:s)})}}/></label>{scene.direction?.camera&&<p>Camera: {scene.direction.camera}</p>}{scene.direction?.lighting&&<p>Lighting: {scene.direction.lighting}</p>}{scene.support&&<div className={styles.form}><p>{scene.support.purpose} · {scene.support.rationale}</p><label>Supporting dialogue<textarea maxLength={1200} value={scene.support.dialogue} onChange={e=>patch({scenes:project.scenes.map(s=>s.id===scene.id&&s.support?{...s,support:{...s.support,dialogue:e.target.value}}:s)})}/></label><label>Camera<input maxLength={240} value={scene.support.camera} onChange={e=>patch({scenes:project.scenes.map(s=>s.id===scene.id&&s.support?{...s,support:{...s.support,camera:e.target.value}}:s)})}/></label></div>}<div><button type="button" disabled={index===0} onClick={()=>moveScene(index,-1)} aria-label={"Move scene "+(index+1)+" up"}>↑</button><button type="button" disabled={index===project.scenes.length-1} onClick={()=>moveScene(index,1)} aria-label={"Move scene "+(index+1)+" down"}>↓</button><button type="button" onClick={()=>patch({scenes:project.scenes.filter(s=>s.id!==scene.id)})}>Remove</button></div></div>)}</>}
      </div>}
      {panel==="cast"&&<div className={styles.form}><strong>Cast in this project</strong><p>{activeCast.length?activeCast.map(castLabel).join(" · "):"Choose characters in the upper panel."}</p><button type="button" onClick={()=>openCharacterEditor()} disabled={!library.ready||characters.length>=CHARACTER_LIMIT}>+ Create character</button></div>}
      {(panel==="location"||panel==="wardrobe"||panel==="props")&&<label className={styles.prompt}>{panel[0].toUpperCase()+panel.slice(1)}<textarea value={project[panel]} maxLength={400} rows={3} onChange={e=>patch({[panel]:e.target.value})}/></label>}
      {panel==="settings"&&<div className={styles.settings}>{([["duration",["15","30","45","60","120"]],["style",["Auto","Cinematic","Illustrated","Documentary"]],["pacing",["Quick","Standard","Slow"]],["quality",["Normal","Premium"]],["aspect",["9:16","16:9","1:1"]]] as const).map(([field,options])=><label key={field}>{field[0].toUpperCase()+field.slice(1)}<select value={project[field]} onChange={e=>patch({[field]:e.target.value})}>{options.map(option=><option key={option} value={option}>{option}{field==="duration"?" seconds":""}</option>)}</select></label>)}</div>}
     </>}
     <small className={styles.capability}>{project.mode==="video"?"Script & storyboard · video rendering not connected":project.mode==="image"&&activeCast.some(id=>id!=="self")?"Image uses character descriptions, not reference photos":project.mode==="message"?"Private draft · review before publishing":""}</small>
    </>}
    {status&&<p role="status" className={styles.status}>{status}</p>}
   </section>
  </div>
  {generation&&<HudHudImageStudio key={generation.id} request={generation.prompt} onClose={()=>setGeneration(null)} onCreated={result=>{if(generation.characterId){const id=generation.characterId;setArtworks(old=>({...old,[id]:result}))}else{setImage(result);setShowArtwork(true)}setStatus(generation.characterId?"Portrait preview ready. Approve and save it to your private account, or download the original.":"Artwork ready. Download it before closing the studio.")}}/>}
 </section>;
}
