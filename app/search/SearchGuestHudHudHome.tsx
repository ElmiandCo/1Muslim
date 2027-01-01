"use client";
import {hudHudConversationVisualSubject} from "../lib/hudhud-conversation-visual.mjs";
import {parseParallelResearch} from "../lib/hudhud-parallel-research.mjs";
import {publishImageQuotaNotice} from "../lib/hudhud-image-quota-notice";
import {HOME_ENTRY_WELCOME,listenForHomeEntryNarration,listenForHomeEntryAudio,publishHomeEntryProgress} from "./hudhud-entry";
import {useHomeEntryMic} from "./HomeIntroBoundary";
import {GUEST_MAINTENANCE} from "../lib/guest-maintenance";
import {guestStoriesAction,storiesGuestNotice} from "./stories-launch";
import {hudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import {useHudHudInPlaceReply} from "./useHudHudInPlaceReply";
import {hudHudOrbMovementIntent} from "../lib/hudhud-orb-movement";
import {pausedSlideFollowup,answerInPlace,registerHudHudInPlaceAnswer,interruptSelectedShopNarration} from "../lib/hudhud-in-place-answer";
import {createHomeConversation,homeAskPayload,homePhotoRequest} from "../lib/hudhud-home-conversation";
import type {HomeConversationAnchor} from "../lib/hudhud-conversation-metadata.mjs";
import {hudHudShoppingIntent} from "../lib/hudhud-shopping-intent";
import type {HudHudShopVoice} from "../lib/hudhud-shop-presentation";
import {continuousVoiceEnabled} from "../lib/hudhud-acoustic-turn";
import {useHudHudArrival} from "./HudHudArrival";
import {actTopic,actSearchTopic,actAcknowledgment,arrivalScript} from "../lib/hudhud-act-first";
import {useHudHudSpeechFloor} from "../lib/use-hudhud-speech-floor";
import {hudHudVoiceSettledPlan} from "../lib/hudhud-voice-live-draft.mjs";
import {welcomeDemo} from "../lib/hudhud-conversational-welcome";
import {cinemaCommand} from "../lib/hudhud-cinema";
import {nasaCommand,nasaQuestionFollowup} from "../lib/hudhud-nasa";
import {hudHudLiveColorCue} from "../lib/hudhud-live-color-intent";

import {cameraDraft,paneCommand} from "../lib/hudhud-pane-command";
import {hudHudTitle,type FusionPort} from "../lib/hudhud-fusion";
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {useHudHudGuestVoiceCaption} from "../lib/use-hudhud-guest-voice-caption";
import "./hudhud-guest-live-voice.css";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {setHudHudVoiceAccount} from "../lib/hudhud-voice-speed";
import {hudHudMeaningfulInterim,hudHudListeningCue} from "../lib/hudhud-listening-yield";
import {hudHudQuickGreeting,hudHudLocalIdentityReply} from "../lib/hudhud-quick-greeting";
import {hudHudLanguageCommand,hudHudLanguageAck,hudHudResponseLanguage,setHudHudLanguage} from "../lib/hudhud-language-preference";
import {buildHudHudStoryboard,storySceneHoldMs,approximateStoryWordChar} from "../lib/hudhud-storyboard";
import {getPrefetchedMemberResults,prefetchMemberResults,type MemberWebSearchResults} from "../lib/member-search-handoff";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import SearchHudHudCardStack from "./SearchHudHudCardStack";
import SearchHomeTopResults from "./SearchHomeTopResults";
import {homeReply,photoFailure} from "../lib/hudhud-home-reply";
import {imageQueryFromHudHud} from "../lib/hudhud-presentation";
import {captureHomeReference,hudHudAnswerVisibleScene,waitForHomePhoto} from "../lib/hudhud-live-screen-context";
import {isHudHudFreeLimitError} from "../lib/hudhud-limit-upgrade.mjs";
import {publishHudHudUsage,isHudHudUsageIntent} from "../lib/hudhud-usage-rewards.mjs";
import {useHudHudQuotaRefresh} from "../lib/use-hudhud-quota-refresh";
import {isHudHudGameLaunchRequest,launchHudHudGame} from "../lib/hudhud-game-intent";
import {hudHudDirectionScene} from "../lib/hudhud-direction-intent.mjs";
import {hudHudOfferedFollowup,hudHudResolveOfferedFollowup} from "../lib/hudhud-offered-followup.mjs";
import {hudHudImageSubject} from "../lib/hudhud-image-subject";
import {hudHudCitedVerseKey,hudHudQuranCloseIntent,hudHudRequestedVerseKey} from "../lib/hudhud-quran-request";
import {useRouter} from "next/navigation";
import {parseHudHudLocalAction} from "../lib/hudhud-member-actions";
import {pulseCommand,stagePulseHandoff} from "../lib/pulse";
import {hudHudProfileSlideIntent} from "../lib/hudhud-profile-slide-intent.mjs";

import type {HomeRequestLease} from "./home-request-controller.mjs";

type GuestCanvas={active:boolean;draft:string;onChange:(text:string)=>void;onSend:()=>void;onClose:()=>void;onVoiceResult:(text:string)=>void;onProfileRequest:()=>void};
type Props={night?:boolean;question:string;requestId:number;voiceOn:boolean;onSpeakerToggle?:()=>void;onOpenResults:(query:string)=>void;
 composer?:GuestCanvas;
 onRequestBegin?:(eligible:boolean,anchor?:HomeConversationAnchor|null)=>HomeRequestLease|null;
 onVoiceQuestion?:(text:string)=>void;
 onPublicSearch?:(topic:string)=>void;
 localCommands?:FusionPort;
 submittedScene?:{current:ReturnType<typeof captureHomeReference>};
 registerMicStop?:(stop:(()=>void)|null)=>void;
 registerMicToggle?:(toggle:(()=>void)|null)=>void;
 registerMicListen?:(listen:(()=>void)|null)=>void;
 registerMicPowerToggle?:(toggle:(()=>void)|null)=>void;
 onMicPowerStateChange?:(armed:boolean,active:boolean,available:boolean)=>void;
 registerMicDecline?:(decline:(()=>void)|null)=>void;
 onMicStateChange?:(active:boolean,status:string,resolved:boolean)=>void;};

/**
 * Guest Search stays on the same Mustang Home canvas. A submitted question
 * gets real HudHud output via the existing guest-capable /api/discover/ask
 * route; the separate classic results view opens only through an explicit
 * "All search results" action. No invented images, links or search results.
 */
export default function SearchGuestHudHudHome({night=false,localCommands,submittedScene,question,requestId,voiceOn,onSpeakerToggle,onOpenResults,onVoiceQuestion,onPublicSearch,registerMicStop,registerMicToggle,registerMicListen,registerMicPowerToggle,registerMicDecline,onMicStateChange,onMicPowerStateChange,composer,onRequestBegin}:Props){
 const router=useRouter();
 useEffect(()=>{setHudHudVoiceAccount(null)},[]);
 const [conversation]=useState(createHomeConversation);
 const fallbackPort:FusionPort=useRef(null);
 const fusionPort=localCommands??fallbackPort;
 const localScene=useRef<ReturnType<typeof captureHomeReference>>(null);
 const sceneAtSubmit=submittedScene??localScene;
 const activeAsk=useRef<AbortController|null>(null);
 const [line,setLine]=useState<HudHudLine|null>(null);
 const conversationVisual=useRef<{line:HudHudLine;session:string;subject:string}|null>(null);
 // Voice requests stay in this visit only. The existing Search Home keyboard
 // retains exclusive ownership of typed questions and account navigation.
 const [voiceRequest,setVoiceRequest]=useState<{text:string;topic?:string;id:number;origin:number;kind:"search"|"chat"}|null>(null);
 const [endedRequestId,setEndedRequestId]=useState<number|null>(null);
 const voiceSequence=useRef(0);
 const activeVoice=voiceRequest?.origin===requestId?voiceRequest:null;
 const activeQuestion=endedRequestId===requestId?"":activeVoice?.text??question;
 const [settledPhoto,setSettledPhoto]=useState<{requestId:number;voiceId:number|null;message:string;request:string}|null>(null);
 const canonicalPhoto=settledPhoto&&settledPhoto.requestId===requestId&&settledPhoto.voiceId===(activeVoice?.id??null)&&settledPhoto.message===activeQuestion.trim()?settledPhoto.request:"";
 const quranActive=Boolean(hudHudRequestedVerseKey(activeVoice?.topic||activeQuestion)||hudHudCitedVerseKey(line?.content||""));
 const wasQuranOpen=useRef(false);
 if(!hudHudQuranCloseIntent(activeVoice?.topic||activeQuestion))wasQuranOpen.current=quranActive;
 // Native compass requests remain visual even when a voice planner labels them chat.
 // Freeze the decision for this submission. Its own answer must never reclassify it.
 const intent=useMemo(()=>conversation.classify(activeQuestion),[conversation,requestId,activeVoice?.id,activeQuestion]);
 const isPersonalChat=!intent.photoResolution&&(intent.chat||activeVoice?.kind==="chat"||hudHudVoiceSettledPlan(activeQuestion).kind==="chat")&&!hudHudDirectionScene(activeQuestion);
 const visualQuestion=canonicalPhoto||(intent.photoReference?activeQuestion:activeVoice?.topic||activeQuestion);
 const [storyboard,setStoryboard]=useState<HudHudStoryboardPlayback|null>(null);
 const [completedPresentation,setCompletedPresentation]=useState<{line:HudHudLine;at:number}|null>(null);
 const [speaking,setSpeaking]=useState(false);
 const [thinking,setThinking]=useState(false);
 const [paused,setPaused]=useState(false);
 const [error,setError]=useState("");
 const [freeLimitReached,setFreeLimitReached]=useState(false);
 const accessQuota=useHudHudQuotaRefresh("guest-home",setFreeLimitReached);
 const shopSubject=(!isPersonalChat&&!freeLimitReached&&hudHudShoppingIntent(activeQuestion))||"";
 const [visualConfirmation,setVisualConfirmation]=useState("");
 const [visualConfirmationChar,setVisualConfirmationChar]=useState(-1);
 const [webData,setWebData]=useState<MemberWebSearchResults|null>(null);
 const player=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 const shopSpeech=useRef("");
 // Keep the original presentation paused at its audio position during a reading.
 const readerPlayer=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 useEffect(()=>()=>{readerPlayer.current?.dispose();readerPlayer.current=null},[]);
 const epoch=useRef(0);
 const pauseRef=useRef(false);
 const resumeGate=useRef<(()=>void)|null>(null);
 const lastLine=useRef<HudHudLine|null>(null);
 const pendingAssistantOffer=conversation.offer;
 const voiceYielding=useRef(false);
 const voiceAckSent=useRef(false);
 const voiceLastInterim=useRef("");
 const userSpeaking=useHudHudSpeechFloor(()=>{
  if(voiceAckSent.current)player.current?.fadeOut(190);
 });
 const voiceAckTimer=useRef<number|null>(null);
 const [voiceAckWord,setVoiceAckWord]=useState("");
 const [welcomeActive,setWelcomeActive]=useState(false);
 const [welcomeChars,setWelcomeChars]=useState(0);
 const arrival=useHudHudArrival("guest");
 useEffect(()=>{
  try{if(sessionStorage.getItem("1muslim:guest-welcome"))greeted.current=true}catch{}
 },[]);
 const welcomeInterrupted=useRef(false);
 const greeted=useRef(false);
 const [entryGreeting,setEntryGreeting]=useState("");
 const entryStarted=useRef(false),entryNarrating=useRef(false);
 const greeting=entryGreeting||arrivalScript(arrival.stage,"Hello! As-salamu alaykum.",welcomeDemo);
 const cancelVoiceAck=()=>{
  if(voiceAckTimer.current!==null)window.clearTimeout(voiceAckTimer.current);
  voiceAckTimer.current=null;
 };
 const stop=()=>{
  inPlace.cancel();
  shopSpeech.current="";
  setWelcomeActive(false);
  cancelVoiceAck();voiceYielding.current=false;
  voiceAckSent.current=false;voiceLastInterim.current="";setVoiceAckWord("");
  setCompletedPresentation(null);
  ++epoch.current;pauseRef.current=false;resumeGate.current?.();resumeGate.current=null;
  player.current?.stop();setPaused(false);setSpeaking(false);
  setStoryboard(previous=>previous?{...previous,playing:false,activeChar:-1}:previous);
 };
 // A mobile browser can suspend its audio route while another app or call
 // owns it. Keep the selected scene; require a deliberate Play on return.
 const stopOnHide=useRef(stop);stopOnHide.current=stop;
 useEffect(()=>{
  const hidden=()=>{if(document.hidden&&lastLine.current)stopOnHide.current()};
  document.addEventListener("visibilitychange",hidden);
  return()=>document.removeEventListener("visibilitychange",hidden);
 },[]);
 const welcome=(entry=false,gesture=true)=>{
  if(entry&&gesture)player.current?.prime();
  if(entry&&entryStarted.current)return;
  if(userSpeaking.current||welcomeInterrupted.current||(!entry&&greeted.current)||activeQuestion||line||document.hidden||(!entry&&(!greeting||!arrival.offer))||(!entry&&!voiceOn&&!onSpeakerToggle)||entry&&!hudHudVoiceEnabled())return;
  if(!entry){try{if(sessionStorage.getItem("1muslim:guest-welcome")){greeted.current=true;return}}catch{}}
  const narration=entry?HOME_ENTRY_WELCOME:greeting;
  if(entry){entryStarted.current=true;entryNarrating.current=true;setEntryGreeting(narration)}
  greeted.current=true;
  const voice=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
  if(gesture)voice.prime();
  if(!entry&&!voiceOn)onSpeakerToggle?.();
  setWelcomeActive(true);setWelcomeChars(0);
  const turn=epoch.current;
  void voice.play(narration,()=>{
   if(epoch.current!==turn)return;
   try{sessionStorage.setItem("1muslim:guest-welcome","1")}catch{}
  },{onProgress:(elapsed,duration)=>{
   if(turn===epoch.current){const index=approximateStoryWordChar(narration,elapsed,duration);setWelcomeChars(index);if(entry&&entryNarrating.current)publishHomeEntryProgress(duration&&duration>0?elapsed/duration:index/narration.length)}
  },onBoundary:index=>{if(turn===epoch.current){setWelcomeChars(index);if(entry&&entryNarrating.current)publishHomeEntryProgress(index/narration.length)}}}).then(played=>{
   if(turn!==epoch.current)return;
   if(entry&&entryNarrating.current){entryNarrating.current=false;publishHomeEntryProgress(1,true)}
   if(!played){
    // Keep the visual intro on screen when autoplay is blocked; a later tap primes audio.
    greeted.current=false;if(entry)entryStarted.current=false;
    return;
   }
   setWelcomeActive(false);
  });
 };
 const resetGuestPresentation=()=>{
  conversation.reset();activeAsk.current?.abort();onPublicSearch?.("");
  stop();lastLine.current=null;pendingAssistantOffer.current=null;setLine(null);setStoryboard(null);
  setWebData(null);setError("");setFreeLimitReached(false);setThinking(false);
  setVoiceRequest(null);setEndedRequestId(requestId);
  onVoiceQuestion?.("");setVisualConfirmation("");setVisualConfirmationChar(-1);
  wasQuranOpen.current=false;
 };
 const unpause=()=>pauseRef.current?new Promise<void>(resolve=>{resumeGate.current=resolve}):Promise.resolve();
 const entryWelcome=useRef(welcome);entryWelcome.current=welcome;
 useEffect(()=>listenForHomeEntryNarration(gesture=>entryWelcome.current(true,gesture)),[]);
 const entryAudio=useRef({prime:()=>{if(hudHudVoiceEnabled()){const voice=player.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});voice.prime()}},cancel:()=>{if(entryNarrating.current){entryNarrating.current=false;entryStarted.current=false;stop()}}});
 entryAudio.current={prime:()=>{if(hudHudVoiceEnabled()){const voice=player.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});voice.prime()}},cancel:()=>{if(entryNarrating.current){entryNarrating.current=false;entryStarted.current=false;stop()}}};
 useEffect(()=>listenForHomeEntryAudio(()=>entryAudio.current.prime(),()=>entryAudio.current.cancel()),[]);
 const play=async(answer:HudHudLine,startAt=0,enableFromGesture=false)=>{
  stop();
  const run=epoch.current;
  const scenes=buildHudHudStoryboard(answer);
  if(!scenes.length)return;
  const base={sessionId:"guest-home",index:0};
  const enabled=voiceOn||enableFromGesture;
  if(answer.homeVisual==="photo"){
   setStoryboard({...base,sceneIndex:0,activeChar:-1,playing:true});
   const result=await waitForHomePhoto(answer,()=>run===epoch.current);
   if(result==="cancelled"||run!==epoch.current)return;
   if(result==="failed"){
    const failed=photoFailure();lastLine.current=failed;setLine(failed);
    return void play(failed);
   }
  }
  const holdScene=async(ms:number)=>{
   let remaining=ms;
   while(remaining>0&&run===epoch.current){
    await unpause();
    if(run!==epoch.current||document.hidden)return;
    const portion=Math.min(remaining,150);
    const start=performance.now();
    await new Promise<void>(resolve=>setTimeout(resolve,portion));
    remaining-=Math.max(0,performance.now()-start);
   }
  };
  for(let i=startAt;i<scenes.length;i++){
   await unpause();
   if(run!==epoch.current||document.hidden)return;
   const scene=scenes[i];
   setStoryboard({...base,sceneIndex:i,activeChar:-1,playing:true});
   if(!scene.narration.trim()){await holdScene(storySceneHoldMs(scene));continue}
   if(enabled){
    const voice=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
    const played=await voice.play(scene.narration,()=>{if(run===epoch.current)setSpeaking(true)},{
     onOutput:dictation.timing.output("answer"),
     onBoundary:char=>{if(run===epoch.current&&!pauseRef.current)
      setStoryboard({...base,sceneIndex:i,activeChar:char,playing:true})},
     onProgress:(elapsed,duration)=>{if(run===epoch.current&&!pauseRef.current)
      setStoryboard({...base,sceneIndex:i,
       activeChar:approximateStoryWordChar(scene.narration,elapsed,duration),playing:true})}
    });
    if(run!==epoch.current)return;
    await unpause();
    if(run!==epoch.current)return;
    setSpeaking(false);
    if(played){setStoryboard({...base,sceneIndex:i,activeChar:scene.narration.length,playing:true});continue}
    // A voice failure must not leave Play/Pause active through silent scenes.
    setStoryboard({...base,sceneIndex:i,activeChar:-1,playing:false});
    setSpeaking(false);
    return;
   }
   await holdScene(storySceneHoldMs(scene));
  }
  if(run===epoch.current){
   setStoryboard({...base,sceneIndex:scenes.length-1,activeChar:-1,playing:false});
   setCompletedPresentation({line:answer,at:Date.now()});
   setSpeaking(false);
  }
 };
 const languageReply=(reply:string,onOutput?:()=>void,localIdentity=false)=>{
  stop();setError("");setThinking(false);setFreeLimitReached(false);
  const next:HudHudLine={role:"assistant",content:reply,...(localIdentity?{homeVisual:"identity" as const}:{})};lastLine.current=next;setLine(next);
  if(voiceOn){
   const voice=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
   const run=epoch.current;
   const finish=()=>{if(run===epoch.current)setSpeaking(false)};
   void voice.play(reply,()=>{if(run===epoch.current)setSpeaking(true)},onOutput?{onOutput}:undefined).then(finish,finish);
  }
 };
 const inPlace=useHudHudInPlaceReply({enabled:voiceOn,
  voice:()=>readerPlayer.current??=createHudHudAiVoicePlayer(),setText:setVisualConfirmation,setChar:setVisualConfirmationChar});
 const answerCurrent=(text:string)=>{
  if(hudHudOrbMovementIntent(text)&&fusionPort.current?.(text)){
   cancelVoiceAck();voiceYielding.current=false;voiceAckSent.current=false;setVoiceAckWord("");onVoiceQuestion?.("");return true;
  }
  const spaceRequest=nasaQuestionFollowup(text);
  if(spaceRequest){inPlace.reply({request:spaceRequest});onVoiceQuestion?.("");return true}
  if(quranActive)return false;
  const narration=lastLine.current?buildHudHudStoryboard(lastLine.current)[storyboard?.sceneIndex||0]?.narration||"":"";
  const request=pausedSlideFollowup(text,pauseRef.current,narration);
  const answer=request?null:answerInPlace(text,{paused:pauseRef.current,narration});
  if(!answer&&!request)return false;
  interruptSelectedShopNarration();
  inPlace.reply({answer:answer||undefined,request:request||undefined});onVoiceQuestion?.("");return true;
 };
 useEffect(()=>registerHudHudInPlaceAnswer(answerCurrent));
 const dictation=useHudHudGuestVoiceCaption({
  fastLocalAllowed:!composer?.active&&!paused&&!quranActive,
  spokenText:welcomeActive?greeting:voiceAckWord||visualConfirmation||(speaking?shopSpeech.current||line?.content:"")||"",
  isConversation:words=>!!hudHudOrbMovementIntent(words)||conversation.classify(words).settle,
  onInterim:words=>{
   if(composer?.active)return; // Keep interim transcript inside the editable lower card.
   inPlace.cancel(); // Already filtered against actual output by the existing recognizer.
   welcomeInterrupted.current=true;
   if(welcomeActive)stop();
   if(activeVoice?.topic)onVoiceQuestion?.("");
   if(cameraDraft(words)||!hudHudMeaningfulInterim(words))return;
   if(!voiceYielding.current&&(speaking||Boolean(storyboard?.playing))){
    voiceYielding.current=true;
    player.current?.fadeOut(420);
   }
   if(!voiceYielding.current&&words.trim().split(/\s+/).length>=10&&!paused&&!thinking)voiceYielding.current=true;
   if(!voiceYielding.current||voiceLastInterim.current===words)return;
   voiceLastInterim.current=words;
   // Never let a synthetic reassurance overlap resumed real user dictation.
   if(voiceAckSent.current)player.current?.fadeOut(190);
   cancelVoiceAck();
   const snapshot=words,heardAt=Date.now();
   voiceAckTimer.current=window.setTimeout(()=>{
    voiceAckTimer.current=null;
    if(!voiceYielding.current||voiceAckSent.current||userSpeaking.current||document.hidden)return;
    const cue=hudHudListeningCue(snapshot,{quietMs:Date.now()-heardAt,
     voiceEnabled:voiceOn,alreadyAcknowledged:voiceAckSent.current,visible:!document.hidden});
    if(!cue)return;
    voiceAckSent.current=true;setVoiceAckWord(cue);
    player.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});
    void player.current.play(cue);
   },680);
  },
  onLanguageCommand:languageReply,
  onVisualPrompt:prompt=>{
   inPlace.cancel();
   setVisualConfirmation(prompt);
   setVisualConfirmationChar(prompt?0:-1);
   if(!prompt)return;
   stop(); // Reuse the same speaker, pause old presentation without duplicate audio.
   if(!voiceOn){setVisualConfirmationChar(prompt.length);return}
   const voice=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
   const run=epoch.current;
   void voice.play(prompt,undefined,{
    onBoundary:char=>{if(run===epoch.current)setVisualConfirmationChar(char)},
    onProgress:(elapsed,duration)=>{if(run===epoch.current)setVisualConfirmationChar(approximateStoryWordChar(prompt,elapsed,duration))}
   }).then(()=>{if(run===epoch.current)setVisualConfirmationChar(prompt.length)});
  },
  priorQuestion:activeQuestion,
  quranActive,
  followupExpected:Boolean(pendingAssistantOffer.current),

  onCinema:words=>{
   if(!fusionPort.current?.(words))return false;
   cancelVoiceAck();voiceYielding.current=false;voiceAckSent.current=false;setVoiceAckWord("");
   onVoiceQuestion?.("");return true;
  },
  onQuestion:(text,kind,topic)=>{
   if(!composer?.active&&!guestStoriesAction(text,lastLine.current?.content||"")&&parseParallelResearch(text)&&fusionPort.current?.(text))return;
   if(hudHudProfileSlideIntent(text)){composer?.onProfileRequest();return}
   if(composer?.active){composer.onVoiceResult(text);return}
   if(!guestStoriesAction(text,lastLine.current?.content||"")&&answerCurrent(text))return;
   if(!conversation.acceptVoice(text))return;
   if(conversation.classify(text).reset){resetGuestPresentation();return}
   if(nasaCommand(text)&&fusionPort.current?.(text))return;
   if(hudHudLiveColorCue(text)&&fusionPort.current?.(text))return;
   if(paneCommand(text)&&fusionPort.current?.(text))return;
   cancelVoiceAck();voiceYielding.current=false;voiceAckSent.current=false;voiceLastInterim.current="";setVoiceAckWord("");
   setVisualConfirmation("");setVisualConfirmationChar(-1);
   player.current?.stop();
   // Display only the verified short topic in the original search bar.
   // The entire recognized conversation is sent separately to HudHud.
   setEndedRequestId(null);
   if(fusionPort.current?.(text))return;
   sceneAtSubmit.current=captureHomeReference(text);
   setVoiceRequest({text,topic:kind==="chat"?undefined:actSearchTopic(text)||topic,
    id:++voiceSequence.current,origin:requestId,kind:kind==="chat"?"chat":"search"});
  },
  onEnd:()=>{
   conversation.reset();activeAsk.current?.abort();
   // Stop speaking instantly; stage performs its normal 1.5s fade.
   // Keep the already permitted microphone alive for the next utterance.
   stop();
   window.dispatchEvent(new Event("1muslim:hudhud:voice-finish-presentation"));
  },
  onStop:()=>stop(),
  onSlide:step=>{
   stop();
   const item=lastLine.current;
   const count=item?buildHudHudStoryboard(item).length:0;
   if(count)setStoryboard(previous=>previous?{...previous,
    sceneIndex:Math.max(0,Math.min(count-1,previous.sceneIndex+step)),
    activeChar:-1,playing:false
   }:previous);
  }
 });
 // Gate taps invoke this exact guest recognizer, not a separate stream.
 useHomeEntryMic({active:dictation.active,available:dictation.available,status:dictation.status,
  start:dictation.ensureListening,stop:dictation.deferPermission});
 // Landing starts the Home intro automatically. Touch, tap and scroll must not cancel it.
 const welcomeRef=useRef(welcome);welcomeRef.current=welcome;
 const autoWelcomeStarted=useRef(false);
 useEffect(()=>{
  if(autoWelcomeStarted.current||welcomeActive||welcomeInterrupted.current||greeted.current||!arrival.offer)return;
  autoWelcomeStarted.current=true;
  welcomeRef.current(false,false);
 },[arrival.offer,welcomeActive]);
 // Explicit Tap to stop still ends the tour. Incidental pointer and scroll do not.
 useEffect(()=>{
  if(!welcomeActive)return;
  const stopFromKeyboard=(event:KeyboardEvent)=>{
   if(event.key!=="Escape")return;
   welcomeInterrupted.current=true;stop();
  };
  document.addEventListener("keydown",stopFromKeyboard,true);
  return()=>document.removeEventListener("keydown",stopFromKeyboard,true);
 },[welcomeActive]);
 // Register the ACTUAL mic handler with the shared guest header. The browser
 // requires recognition.start() to run synchronously during the tap gesture,
 // not from an effect after a state update.
 useEffect(()=>{
  registerMicToggle?.(dictation.active?dictation.toggle:dictation.ensureListening);
  return()=>registerMicToggle?.(null);
 },[registerMicToggle,dictation.active,dictation.toggle,dictation.ensureListening]);
 // The dock is an explicit start/recovery gesture, never a power toggle.
 useEffect(()=>{
  registerMicListen?.(dictation.ensureListening);
  return()=>registerMicListen?.(null);
 },[registerMicListen,dictation.ensureListening]);
 // Unlike a recovery tap, the drawer's power toggle must disarm even
 // while native recognition is starting or reconnecting.
 useEffect(()=>{
  registerMicPowerToggle?.(dictation.toggle);
  return()=>registerMicPowerToggle?.(null);
 },[registerMicPowerToggle,dictation.toggle]);
 useEffect(()=>{
  onMicPowerStateChange?.(dictation.armed,dictation.active,dictation.available);
 },[onMicPowerStateChange,dictation.armed,dictation.active,dictation.available]);
 useEffect(()=>{
  registerMicStop?.(dictation.stopListening);
  return()=>registerMicStop?.(null);
 },[registerMicStop,dictation.stopListening]);
 useEffect(()=>{
  registerMicDecline?.(dictation.deferPermission);
  return()=>registerMicDecline?.(null);
 },[registerMicDecline,dictation.deferPermission]);
 useEffect(()=>{
  onMicStateChange?.(dictation.active,dictation.status,dictation.permissionResolved);
 },[dictation.active,dictation.status,dictation.permissionResolved,onMicStateChange]);
 const clearVoiceRequest=()=>{
  setVoiceRequest(null);
 };
 useEffect(()=>{clearVoiceRequest();setEndedRequestId(null)},[requestId]);
 const toggle=()=>{
  inPlace.cancel();
  if(!storyboard)return;
  if(pauseRef.current){
   pauseRef.current=false;setPaused(false);
   const wake=resumeGate.current;resumeGate.current=null;wake?.();
   void player.current?.resume();
   setStoryboard(old=>old?{...old,playing:true}:old);setSpeaking(true);
  }else if(storyboard.playing){
   pauseRef.current=true;setPaused(true);player.current?.pause();
   setStoryboard(old=>old?{...old,playing:false}:old);setSpeaking(false);
  }else if(lastLine.current)void play(lastLine.current,storyboard.sceneIndex);
 };
 useLayoutEffect(()=>{
  const spokenQuestion=activeQuestion.trim();
  setSettledPhoto(null);
  const captured=sceneAtSubmit.current;
  sceneAtSubmit.current=null;
  if(!activeVoice||!continuousVoiceEnabled()){
   if(spokenQuestion)dictation.stopListening();
   if(!activeVoice)dictation.timing.clear();
  }
  if(guestStoriesAction(spokenQuestion,lastLine.current?.content||"")){
   activeAsk.current?.abort();pendingAssistantOffer.current=null;setStoryboard(null);setWebData(null);setVisualConfirmation("");setVisualConfirmationChar(-1);
   const reply=storiesGuestNotice(GUEST_MAINTENANCE);conversation.complete(conversation.begin(spokenQuestion,true),reply);languageReply(reply);return;
  }
  if(parseParallelResearch(spokenQuestion)&&fusionPort.current?.(spokenQuestion)){setThinking(false);return}
  if(hudHudOrbMovementIntent(spokenQuestion)&&answerCurrent(spokenQuestion))return;
  if(isHudHudUsageIntent(spokenQuestion)&&fusionPort.current?.(spokenQuestion))return;
  if(intent.reset){resetGuestPresentation();return}
  if(nasaCommand(spokenQuestion)&&fusionPort.current?.(spokenQuestion))return;
  if(hudHudLiveColorCue(spokenQuestion)&&fusionPort.current?.(spokenQuestion))return;
  if(wasQuranOpen.current&&hudHudQuranCloseIntent(spokenQuestion)){
   resetGuestPresentation();return; // local close, no new AI request
  }
  if(isPersonalChat){onVoiceQuestion?.("");onPublicSearch?.("")}
  const offered=hudHudResolveOfferedFollowup(pendingAssistantOffer.current,spokenQuestion);
  if(offered.kind==="clarify"){languageReply(offered.reply);return}
  if(offered.kind==="submit"&&pendingAssistantOffer.current?.kind!=="explain"){
   pendingAssistantOffer.current=null;
   // Submit the offered subject as a real follow-up, with the normal image
   // provider and its safety/source checks; never search for the word YES.
   setVoiceRequest({text:offered.query,topic:offered.query,
    id:++voiceSequence.current,origin:requestId,kind:"search"});
   return;
  }
  if(offered.kind==="decline"){
   pendingAssistantOffer.current=null;
   setEndedRequestId(requestId);
   conversation.complete(conversation.begin(spokenQuestion,true),offered.reply);
   setWebData(null);setStoryboard(null);languageReply(offered.reply);return;
  }
  if(offered.kind==="new-turn")pendingAssistantOffer.current=null;
  const q=spokenQuestion;
  if(!isPersonalChat&&!intent.photoReference&&activeVoice?.topic)onVoiceQuestion?.(hudHudTitle(activeVoice.topic));
  // App pages are real allowlisted actions, not keyword-only web searches.
  // A natural "Can you open Analytics?" navigates immediately, while a
  // general question "What is Analytics?" remains an ordinary AI answer.
  if(shopSubject){
   activeAsk.current?.abort();stop();lastLine.current=null;setLine(null);setStoryboard(null);
   setCompletedPresentation(null);setWebData(null);setThinking(false);setError("");setWelcomeActive(false);
   return;
  }
  const localAction=parseHudHudLocalAction(q);
  if(localAction?.kind==="navigate"){
   stop();setError("");setThinking(false);setWebData(null);
   if(localAction.href==="/pulse?compose=1")stagePulseHandoff(q);
   router.push(localAction.href);
   return;
  }
  if(isHudHudGameLaunchRequest(q)){
   stop();setLine(null);setStoryboard(null);setWebData(null);
   setThinking(false);setError("");setFreeLimitReached(false);
   launchHudHudGame();return; // No paid request, sign-in or search required.
  }
  const languageCommand=hudHudLanguageCommand(q);
  if(languageCommand){setHudHudLanguage(languageCommand);languageReply(hudHudLanguageAck(languageCommand));setWebData(null);return}
  if(!q){stop();setLine(null);setStoryboard(null);setWebData(null);setError("");setFreeLimitReached(false);setThinking(false);return}
  const greeting=hudHudQuickGreeting(q);
  if(greeting){
   conversation.complete(conversation.begin(q,true),greeting);
   setStoryboard(null);setWebData(null);dictation.timing.textReady();languageReply(greeting,dictation.timing.output("answer"),hudHudLocalIdentityReply(greeting));return
  }
  // This is an on-screen reference, not a research request. Answer the
  // already displayed source title immediately, while keeping its photo.
  const shown=captured?.query===q?captured.shown:hudHudAnswerVisibleScene(q);
  if(shown){
   stop();setError("");setThinking(false);setWebData(null);
   const photo=shown.photo;
   const images=photo?[{title:photo.title,imageUrl:photo.imageUrl,
    thumbnailUrl:photo.imageUrl,pageUrl:photo.pageUrl,source:photo.source}]:[];
   const next:HudHudLine={role:"assistant",content:shown.answer,images,homeVisual:shown.photo?"reference":"unavailable"};
   conversation.complete(conversation.begin(q,isPersonalChat),next.content);
   lastLine.current=next;setLine(next);void play(next);
   return;
  }
  const turn=conversation.begin(q,isPersonalChat);
  const resolvedPhoto=homePhotoRequest(turn);
  const replyQuestion=resolvedPhoto||q;
  const shortQuery=resolvedPhoto||(turn.photoReference?q:(activeVoice?.topic||q).trim().slice(0,90));
  if(resolvedPhoto)setSettledPhoto({requestId,voiceId:activeVoice?.id??null,message:q,request:resolvedPhoto});
  if(!isPersonalChat)onPublicSearch?.(turn.photoReference?resolvedPhoto||"":shortQuery);
  const controller=new AbortController();activeAsk.current=controller;
  // Only the actual submitted foreground request, not a draft, speculative
  // image lookup or personal chat. Bind every outcome to this original lease.
  const activity=onRequestBegin?.(!isPersonalChat,turn.recentAnchor)??null;
  if(activity)controller.signal.addEventListener("abort",()=>activity.finish("cancelled"),{once:true});
  let active=true;
  // Retire the old visual owner before paint, even when the next request fails.
  stop();lastLine.current=null;setLine(null);setStoryboard(null);
  setError("");setFreeLimitReached(false);setThinking(true);setWebData(null);
  const cue=activeVoice&&!isPersonalChat&&voiceOn?dictation.timing.cue(actAcknowledgment(actTopic(q))):"";
  if(cue&&!voiceAckSent.current&&!userSpeaking.current&&!document.hidden){
   voiceAckSent.current=true;setVoiceAckWord(cue);
   player.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});
   void player.current.play(cue,undefined,{onOutput:dictation.timing.output("ack")});
  }
  const result=isPersonalChat||turn.photoReference?null:getPrefetchedMemberResults(shortQuery)||prefetchMemberResults(shortQuery);
  void result?.then(data=>{if(active&&data?.query.toLowerCase()===shortQuery.toLowerCase())setWebData(data)}).catch(()=>{});
  void (async()=>{
   try{
    const response=await fetch("/api/discover/ask",{
     method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,
     body:JSON.stringify(homeAskPayload(turn,shortQuery,hudHudResponseLanguage()))
    });
    const data=await response.json() as Record<string,unknown>;
    if(active&&!controller.signal.aborted&&data.imageQuota){
     const quotaMessage=publishImageQuotaNotice(data,controller.signal);
     if(quotaMessage&&!response.ok)data.error=quotaMessage;
    }
    if(isHudHudFreeLimitError(data,response.status)){
     if(active&&!controller.signal.aborted){activity?.finish("failed");publishHudHudUsage(data,false);setFreeLimitReached(true);setError("");setThinking(false)}
     return;
    }
    if(!response.ok&&!isPersonalChat&&data.code==="HUDHUD_REPLY_UNAVAILABLE"&&imageQueryFromHudHud(replyQuestion)){
     if(!active||controller.signal.aborted)return;
     const local=homeReply(replyQuestion,{role:"assistant",content:"",images:[]});
     if(local.homeVisual==="photo"){
      conversation.complete(turn,local.content);activity?.finish("completed");lastLine.current=local;setLine(local);setThinking(false);void play(local);return;
     }
    }
    if(!response.ok)throw Error(typeof data.error==="string"?data.error:"HudHud couldn't answer. Try again.");
    const answer=typeof data.reply==="string"?data.reply.trim():"";
    if(!answer)throw Error("HudHud sent an empty reply.");
    if(!active||controller.signal.aborted)return;
    const received:HudHudLine={
     role:"assistant",content:answer,
     images:!isPersonalChat&&Array.isArray(data.images)?data.images.slice(0,30) as HudHudLine["images"]:[],
     matches:Array.isArray(data.matches)?data.matches as HudHudLine["matches"]:[],
     presentation:data.presentation as HudHudLine["presentation"]
    };
    const clarification=turn.photoResolution?.kind==="clarify"?turn.photoResolution.question:null;
    const next:HudHudLine=data.maintenance===true?{...received,homeVisual:"answer",verses:Array.isArray(data.verses)?data.verses as HudHudLine["verses"]:undefined}:isPersonalChat?received:homeReply(replyQuestion,clarification?{...received,content:clarification}:received);
    if(!conversation.complete(turn,next.content,Date.now(),data.maintenance===true?undefined:next)){activity?.finish("cancelled");return}
    activity?.finish(data.maintenance===true?"failed":"completed");
    if(data.maintenance!==true)publishHudHudUsage(data,!isPersonalChat);
    if(activeVoice&&!isPersonalChat&&(!activeVoice.topic||turn.photoReference))onVoiceQuestion?.(turn.photoReference&&!resolvedPhoto?"":hudHudTitle(shortQuery));
    lastLine.current=next;
    const chatVisualSubject=isPersonalChat&&data.maintenance!==true&&!(data.limitReached===true&&data.unlocked!==true)?hudHudConversationVisualSubject(q):"";
    conversationVisual.current=chatVisualSubject?{line:next,session:"guest-"+requestId+"-"+(activeVoice?.id??0),subject:chatVisualSubject}:null;
    pendingAssistantOffer.current=isPersonalChat||turn.photoReference&&!resolvedPhoto?null:hudHudOfferedFollowup(replyQuestion,next.content,hudHudImageSubject(replyQuestion,next.content)||"");
    setLine(next);setFreeLimitReached(data.limitReached===true&&data.unlocked!==true);setThinking(false);
    void play(next);
   }catch(e){
    if(!active||controller.signal.aborted)return;
    activity?.finish("failed");setError(e instanceof Error?e.message:"HudHud is unavailable.");setThinking(false);
   }
  })();
  return()=>{active=false;controller.abort();conversation.cancel();stop()};
 // Each explicitly submitted query is one request, including a repeated
 // identical query. Typing only edits the pill and never sends a turn.
 },[requestId,activeVoice?.id]);
 useEffect(()=>{if(!voiceOn){setWelcomeActive(false);cancelVoiceAck();voiceYielding.current=false;voiceAckSent.current=false;voiceLastInterim.current="";setVoiceAckWord("");player.current?.stop();setSpeaking(false);setPaused(false);pauseRef.current=false;resumeGate.current?.();resumeGate.current=null}},[voiceOn]);
 useEffect(()=>{
  const prime=()=>{
   if(!voiceOn)return;
   const p=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
   p.prime();
   if(welcomeActive&&!welcomeInterrupted.current&&!greeted.current)welcomeRef.current(false,true);
  };
  document.addEventListener("pointerdown",prime,{capture:true,passive:true});
  document.addEventListener("keydown",prime,{capture:true});
  return()=>{
   document.removeEventListener("pointerdown",prime,true);
   document.removeEventListener("keydown",prime,true);
  };
 },[voiceOn,welcomeActive]);
 useEffect(()=>()=>{++epoch.current;player.current?.dispose()},[]);
 // Reuse the ONE existing microphone for the extra blank touch surface.
 const activateCommandMic=()=>{
  if(dictation.active)return;
  // Arming the microphone is independent of the landing intro.
  if(!welcomeActive&&(speaking||storyboard?.playing))stop();
  dictation.ensureListening();
 };
 const narrateShop:HudHudShopVoice=async(text,{gesture,signal,onStart})=>{
  if(signal.aborted||document.hidden||userSpeaking.current)return "interrupted";
  if(!voiceOn&&!gesture)return "blocked";
  stop();
  const run=epoch.current;
  shopSpeech.current=text;
  const voice=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
  if(gesture){voice.prime();if(!voiceOn)onSpeakerToggle?.()}
  const played=await voice.play(text,()=>{
   if(run!==epoch.current||signal.aborted)return;
   setSpeaking(true);onStart?.();
  },{signal,onOutput:dictation.timing.output("answer")});
  if(run!==epoch.current)return "interrupted";
  shopSpeech.current="";setSpeaking(false);
  return signal.aborted?"interrupted":played?"played":"blocked";
 };
 return <section className="dsGuestHudHome" aria-label="HudHud home presentation">
  <SearchHudHudCardStack line={line} freeLimitReached={freeLimitReached} privateConversation={isPersonalChat} question={!isPersonalChat&&(line||thinking||error)?visualQuestion:""} accessTier={accessQuota?.accessTier} storyboard={storyboard} completedPresentation={completedPresentation}
    conversationVisualSubject={isPersonalChat&&conversationVisual.current?.line===line&&conversationVisual.current.session==="guest-"+requestId+"-"+(activeVoice?.id??0)?conversationVisual.current.subject:""} speechHistory={conversation.review} shopSubject={shopSubject} onShopNarrate={narrateShop} onShopInteraction={inPlace.cancel} readerSession={"guest-"+requestId+"-"+(activeVoice?.id??0)}
    readerVoice={()=>readerPlayer.current??=createHudHudAiVoicePlayer()}
    settledVoice={!isPersonalChat&&activeVoice&&activeQuestion?canonicalPhoto||(intent.photoReference||activeVoice.kind!=="search"?"":activeVoice.text):""}
    actionQuery={isPersonalChat?"":visualQuestion} rawSpeech={dictation.caption.visible?dictation.rawTranscript.current:""}
    speaking={speaking} preparing={thinking} playbackPaused={paused}
    listening={dictation.active} liveTranscript={dictation.caption.visible?dictation.caption.text:""} heardText={activeVoice?.text||""} introPermissionReady={dictation.permissionResolved}
    liveSecondWait={dictation.caption.secondWait}
    speakerOn={voiceOn} onSpeakerToggle={onSpeakerToggle} onMessengerMicrophone={activateCommandMic}
    onCommandCenterTap={activateCommandMic} onMicOff={dictation.stopListening} inlineComposer={composer?{
    active:composer.active,draft:composer.draft,speechText:dictation.caption.visible?dictation.caption.text:"",
    listening:dictation.active,onChange:composer.onChange,onSend:composer.onSend,onClose:composer.onClose,
    onMicrophone:dictation.toggle}:undefined}
    night={night} forceCommandCenter allowCardDrag={false}
    onColorSelected={()=>{
     conversation.reset();activeAsk.current?.abort();stop();lastLine.current=null;pendingAssistantOffer.current=null;
     setLine(null);setStoryboard(null);setThinking(false);setError("");setWebData(null);
    }}
    welcomeActive={welcomeActive} welcomeText={greeting} welcomeChars={welcomeChars}
    acceptContinuation={()=>{
       const offer=pendingAssistantOffer.current;
       if(offer?.kind!=="explain")return false;
       const next=hudHudResolveOfferedFollowup(offer,"yes");
       if(next.kind!=="submit")return false;
       pendingAssistantOffer.current=null;
       setVoiceRequest({text:next.query,id:++voiceSequence.current,origin:requestId,kind:"search"});
       return true;
     }}
     startWelcome={arrival.offer&&!activeQuestion&&!greeted.current&&!welcomeInterrupted.current?welcome:undefined}
    deferWelcome={arrival.dismiss} stopWelcome={stop}
    editorial onPause={toggle} onOrbListen={dictation.ensureListening} onStopForReset={stop} onReset={resetGuestPresentation} onSelectSlide={index=>{
     stop();
     setStoryboard(previous=>previous?{...previous,sceneIndex:index,activeChar:-1,playing:false}:previous);
    }} onPlayFrom={(index,preserveSound)=>{
     if(!lastLine.current)return;
     const p=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
     p.prime();
     if(!preserveSound&&!voiceOn)onSpeakerToggle?.();
     void play(lastLine.current,index,!preserveSound);
    }}
    visualConfirmation={visualConfirmation} visualConfirmationChar={visualConfirmationChar}
    onOrbMovementReply={answer=>inPlace.reply({answer})}
    onDescribeMedia={summary=>{
     if(!voiceOn)return;
     stop();
     const voice=player.current||(player.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
     const run=epoch.current;
     const finish=()=>{if(epoch.current===run)setSpeaking(false)};
     void voice.play(summary,()=>{if(epoch.current===run)setSpeaking(true)}).then(finish,finish);
    }}
    onMessengerSend={text=>{
     if(!guestStoriesAction(text,lastLine.current?.content||"")&&(answerCurrent(text)||fusionPort.current?.(text)))return;
     setVoiceRequest({text,id:++voiceSequence.current,origin:requestId,kind:"search"});
    }}
    fusionPort={fusionPort} onIdlePhotoQuery={topic=>setVoiceRequest({text:topic,id:++voiceSequence.current,origin:requestId,kind:"search"})}
    introText="Hello! As-salamu alaykum! Hey, good to have you here. I'm HudHud. What's on your mind today?"/>
  <div className="dsGuestLiveVoice" role="group" aria-label="HudHud live speech input">
   <button type="button" className={"dsGuestLiveMic"+(dictation.active?" isListening":"")}
    onClick={dictation.toggle} aria-pressed={dictation.active}
    aria-label={dictation.active?"Pause HudHud guest microphone":"Enable HudHud guest microphone"}
    title={dictation.active?"Pause microphone":"Listen to my question"}>
    <span aria-hidden="true">{dictation.active?"Ⅱ":"◉"}</span>
   </button>
   {dictation.status&&<span className="dsGuestLiveVoiceStatus" role="status">{dictation.status}</span>}
  </div>
  {!line&&!thinking&&!error&&!dictation.active&&
   <button type="button" className="dsGuestExtendedTalkSurface"
    aria-label="Tap the lower HudHud area to enable the microphone"
    title="Tap here to talk" onClick={activateCommandMic}/>}
  {thinking&&<p className="dsGuestStatus" role="status">HudHud is finding your answer…</p>}
  {error&&<p className="dsGuestStatus dsGuestError" role="alert">{error}</p>}
  {line&&<details className="dsGuestSources">
   <summary>Read full answer &amp; sources <span aria-hidden="true">↗</span></summary>
   <div className="dsGuestFullAnswer"><p>{line.content}</p>
    {line.matches?.filter(match=>match.href&&match.title).map((match,index)=>
     <a key={match.href+index} href={match.href} target="_blank" rel="noopener noreferrer">{match.title} ↗</a>)}
   </div>
  </details>}
  {activeQuestion&&!isPersonalChat&&(!intent.photoReference||!!canonicalPhoto)&&<button type="button" className="dsGuestAllResults" onClick={()=>onOpenResults(visualQuestion)}>
    All search results ↗
   </button>}
  {activeQuestion&&!isPersonalChat&&webData?.results?.length?<SearchHomeTopResults query={visualQuestion} data={webData} onOpenResults={onOpenResults}/>:null}
 </section>;
}
