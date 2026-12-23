"use client";
import {createWritingSpeechRouter} from "../lib/hudhud-writing-draft";
import {hudHudConversationVisualSubject} from "../lib/hudhud-conversation-visual.mjs";
import {parseParallelResearch} from "../lib/hudhud-parallel-research.mjs";
import {createHomeConversation,homePhotoRequest} from "../lib/hudhud-home-conversation";
import PrivateFileIntake from "../components/PrivateFileIntake";
import {createPrivateVisualRequest,createPrivateVisualSubmission} from "../lib/private-file-handoff.mjs";
import type {HudHudVisualAttachment} from "../lib/hudhud-visual-media";
import {useHudHudQuotaRefresh} from "../lib/use-hudhud-quota-refresh";
import {hudHudShoppingIntent} from "../lib/hudhud-shopping-intent";
import type {HudHudShopVoice} from "../lib/hudhud-shop-presentation";
import {acousticTurn,continuousVoiceEnabled,voiceTimings,shortLocalVoiceTurn,HUDHUD_LOCAL_VOICE_FALLBACK_MS} from "../lib/hudhud-acoustic-turn";
import HudHudHomeTheme from "./HudHudHomeTheme";
import {HomeDrawerHeaderEntry} from "./HomeAccountDrawer";
import {useHomeAccountHistory} from "./useHomeAccountHistory";
import {useHomeRequestActivity} from "./useHomeRequestActivity";
import {jumpToHomeConversationEntry} from "./home-conversation-jump";
import "./home-account-drawer.css";
import {interfaceAction} from "../lib/hudhud-interface";

import {useHudHudArrival} from "./HudHudArrival";
import {actTopic,actSearchTopic,actAcknowledgment,arrivalScript} from "../lib/hudhud-act-first";
import {correctWakeWord,wakeConfidence} from "../lib/hudhud-living-query";
import {hudHudLatestVoiceIntent as finalIntent} from "../lib/hudhud-smart-speech.mjs";
import {useHudHudSpeechFloor} from "../lib/use-hudhud-speech-floor";
import {hudHudLiveColorCue} from "../lib/hudhud-live-color-intent";

import {echoSegments} from "../lib/hudhud-playback-echo";
import {cameraDraft,paneCommand} from "../lib/hudhud-pane-command";
import {fusionIntent,hudHudTitle,type FusionPort} from "../lib/hudhud-fusion";
import Link from "next/link";
import HudHudVisualMode,{type VisualSpeech} from "./HudHudVisualMode";
import {useRouter} from "next/navigation";
import {useEffect,useLayoutEffect,useRef,useState,type FormEvent,type CSSProperties} from "react";
import {createClient} from "../../utils/supabase/client";
import {isHudHudGameLaunchRequest,launchHudHudGame} from "../lib/hudhud-game-intent";
import {normalizeSpokenHudHudQuestion} from "../lib/hudhud-speech";
import {hudHudQuietInterrupt,hudHudVoiceSlideStep,hudHudVoiceSearchQuery,hudHudVoiceCommitPending} from "../lib/hudhud-voice-turn";
import {hudHudVisualConfirmationProposal,hudHudVisualConfirmationFollowup,type HudHudPendingVisual} from "../lib/hudhud-visual-confirmation";
import {hudHudResolveSpokenFollowup,hudHudStripWaitFromRequest} from "../lib/hudhud-live-followup";
import {hudHudExplanationPrompt,hudHudReleaseIntroForAnswer,hudHudCommitRecognizedQuestion} from "../lib/hudhud-explanation-voice-policy";
import {homeReply,photoFailure} from "../lib/hudhud-home-reply";
import {imageQueryFromHudHud} from "../lib/hudhud-presentation";
import {useHomeEntryReady,useHomeEntryMic} from "./HomeIntroBoundary";
import {wantsHomeProfile,clearHomeProfileMarker} from "../lib/home-profile-navigation";
import {HOME_ENTRY_WELCOME,HOME_ENTRY_STORIES_WELCOME,listenForHomeEntryNarration,listenForHomeEntryAudio,publishHomeEntryProgress} from "./hudhud-entry";
import {GUEST_MAINTENANCE} from "../lib/guest-maintenance";
import {useHudHudInPlaceReply} from "./useHudHudInPlaceReply";
import {hudHudOrbMovementIntent} from "../lib/hudhud-orb-movement";
import {pausedSlideFollowup,answerInPlace,interruptSelectedShopNarration} from "../lib/hudhud-in-place-answer";
import {hudHudAnswerVisibleScene,waitForHomePhoto} from "../lib/hudhud-live-screen-context";
import {hudHudBriefChoice,hudHudVoiceConfirmRequest,hudHudPhotoFollowup} from "../lib/hudhud-voice-confirmation";
import {hudHudOfferedFollowup,hudHudResolveOfferedFollowup,hudHudChoiceReply} from "../lib/hudhud-offered-followup.mjs";
import {hudHudImageSubject} from "../lib/hudhud-image-subject";
import {createHudHudAiVoicePlayer} from "../lib/hudhud-ai-voice-player";
import {hudHudConversationalWelcome,welcomeDemo} from "../lib/hudhud-conversational-welcome";
import {hudHudQuickGreeting,hudHudLocalIdentityReply} from "../lib/hudhud-quick-greeting";
import {hudHudExplicitStyle,hudHudRevisionIntent} from "../lib/hudhud-interaction-intelligence";
import {useHudHudBargeIn,hudHudSoundsLikeOwnVoice} from "../lib/use-hudhud-barge-in";
import {beginHudHudGreeting,endHudHudGreeting,newHudHudGreetingGuard,suppressHudHudGreetingResult} from "../lib/hudhud-startup-greeting-guard";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {hudHudSpeechDecision} from "../lib/hudhud-speech-decision";
import {hudHudCitedVerseKey,hudHudQuranCloseIntent,hudHudRequestedVerseKey} from "../lib/hudhud-quran-request";
import {hudHudQuranAnalyticsIntent} from "../lib/hudhud-quran-analytics-intent";
import {hudHudLanguageCommand,hudHudLanguageAck,hudHudRecognitionLang,setHudHudLanguage,HUDHUD_LANGUAGE_EVENT} from "../lib/hudhud-language-preference";
import {hudHudVoiceFloorAction,hudHudAdaptiveSubmitPauseMs,hudHudSpokenSentenceEnded} from "../lib/hudhud-natural-voice-guidance";
import {hudHudMeaningfulInterim,hudHudListeningCue} from "../lib/hudhud-listening-yield";
import {hudHudSmartSpeechPlan} from "../lib/hudhud-smart-speech.mjs";
import {hudHudVoiceLiveDraft,hudHudVoiceMergeRestart,hudHudVoiceSettledPlan} from "../lib/hudhud-voice-live-draft.mjs";
import {hudHudVoiceSearchReview,hudHudSearchReviewPrompt,hudHudSearchPreferenceRead,hudHudSearchPreferenceRecord} from "../lib/hudhud-voice-search-review.mjs";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled,firstHudHudMuteNotice} from "../lib/hudhud-voice-preference";
import AnimatedMuslimBrand from "../components/AnimatedMuslimBrand";
import SearchFeatureRails from "./SearchFeatureRails";
import {homeSearchComposerHeight,homeSearchEnterSubmits,homeSearchLift} from "./home-search-composer";
import FridayOwnershipCelebration from "./FridayOwnershipCelebration";
import SearchHudHudCardStack from "./SearchHudHudCardStack";
import HudHudCardComposer from "./HudHudCardComposer";
import SearchCinematicRipples from "./SearchCinematicRipples";
import SearchDraggableDisplayName from "./SearchDraggableDisplayName";
import HudHudImageStudio,{HudHudCreatedImageCard,type HudHudCreatedImage} from "../components/HudHudImageStudio";
import {parseStoriesLaunch,storiesHandoffKey,type StoriesLaunch} from "./stories-launch";
import {parseStoriesHomeCharacter,type StoriesHomeCommand} from "./stories-home-character.mjs";
import {matchStoriesCharacter} from "./stories-director.mjs";
import {parseLibrary} from "../lib/stories-library-contract";
import {readPortraitVersions} from "../lib/stories-portrait-contract.mjs";
import {StoriesHomeCharacterCard,type StoriesHomeSelection} from "./StoriesHomeCharacterCard";
import HudHudHeardReview,{useHudHudHeardReview} from "../components/HudHudHeardReview";
import {hudHudExplicitImageRequest} from "../lib/hudhud-image-creation";
import ProfileImmersiveStage,{type ProfileSearchRequest} from "../profile/ProfileImmersiveStage";
import HudHudProfileSlide from "./HudHudProfileSlide";
import {hudHudProfileSlideIntent} from "../lib/hudhud-profile-slide-intent.mjs";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import {buildHudHudStoryboard,storySceneHoldMs,approximateStoryWordChar} from "../lib/hudhud-storyboard";
import {hudHudContinuousStory,hudHudStoryVoicePosition,hudHudSafeIllustrationPrompt} from "../lib/hudhud-story-handoff";
import {parseHudHudPointCommand,hudHudReviewSceneIndex} from "../lib/hudhud-presenter-plan";
import {HUDHUD_VOICE_INPUT_EVENT} from "../lib/hudhud-photo-dismiss";
import {paneRequest} from "../lib/hudhud-pane-request";
import {cinemaCommand} from "../lib/hudhud-cinema";
import {nasaCommand,nasaQuestionFollowup} from "../lib/hudhud-nasa";
import {parseHudHudLocalAction} from "../lib/hudhud-member-actions";
import {pulseCommand,stagePulseHandoff} from "../lib/pulse";
import {parseHudHudDirectorDirective} from "../lib/hudhud-director-commands";
import {prefetchMemberResults,getPrefetchedMemberResults,type MemberWebSearchResults} from "../lib/member-search-handoff";
import SearchHomeTopResults from "./SearchHomeTopResults";
import {SEARCH_HOME_LISTEN_MOTION,SEARCH_HOME_AUDIO_MOTION,
 audioTravelFromSpeaker,shouldShowAudioIntro,memberAudioGestureKey,memberAudioLaterKey,
 type SearchHomeListeningPhase,type SearchHomeAudioIntroPhase,type SearchHomeAudioTravel
} from "./search-home-intro";
import "./search-member-home.css";
import "./search-home-autogrow.css";
import "./search-home-editorial-fit.css";
import "./search-hudhud-voice-cascade.css";
import "./search-cinematic-black.css";

type Member={
 id:string;display_name:string|null;first_name:string|null;last_name:string|null;
 username:string|null;hide_1muslim_id:boolean|null;gender:string|null;
 avatar_gender:string|null;avatar_url:string|null;avatar_config:Record<string,unknown>|null;
 bio?:string|null;profile_background_image_url?:string|null;
 xp_total?:number|null;city?:string|null;state?:string|null;country?:string|null;
};
type SpeechEvent={results:ArrayLike<{isFinal:boolean;0:{transcript:string;confidence?:number}}>} ;
type Recognition={
 lang:string;interimResults:boolean;continuous:boolean;
 onresult:((event:SpeechEvent)=>void)|null;
 onstart:(()=>void)|null;
 onspeechstart?:(()=>void)|null;
 onspeechend?:(()=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;stop:()=>void;abort:()=>void;
};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
type Cursor={text:string;caret:number;visible:boolean};
const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const avatar=(member:Member|null)=>{
 if(!member)return "/assets/hudhud-logo.PNG";
 const options=member.avatar_config||{};
 const url=[options.adminAvatarUrl,options.customAvatarUrl,options.selectedAvatarUrl,options.avatarUrl,member.avatar_url]
  .find(x=>typeof x==="string"&&(/^(https:\/\/|\/assets\/avatars\/)/).test(x));
 return typeof url==="string"?url:(member.avatar_gender==="female"||member.gender==="female")
  ?"/assets/avatars/Default-women.png":"/assets/avatars/default-male.jpg";
};
const MEMBER_HOME_PROFILE_FIELDS="id,display_name,first_name,last_name,username,hide_1muslim_id,gender,avatar_gender,avatar_url,avatar_config,bio,profile_background_image_url,xp_total,city,state,country";
const nameOf=(member:Member|null)=>member?.display_name?.trim()||
 [member?.first_name,member?.last_name].filter(Boolean).join(" ").trim()||
 (member?.username&&!member.hide_1muslim_id?member.username:"Member");

export default function SearchMemberHome({onSignOut,onOpenResults}:{onSignOut:()=>Promise<void>;onOpenResults:(query:string)=>void}){
 const entryReady=useHomeEntryReady();
 const router=useRouter();
 const [member,setMember]=useState<Member|null>(null);
 const [activityOwner,setActivityOwner]=useState<string|undefined>(undefined);
 // Session-only generic status, separate from durable history consent.
 const activity=useHomeRequestActivity(member?.id===activityOwner?activityOwner:undefined,false);
 const [hudhudAuthority,setHudhudAuthority]=useState<{mode:string|null;isOwner:boolean}>({mode:null,isOwner:false});
 useEffect(()=>{
  if(!member?.id){setHudhudAuthority({mode:null,isOwner:false});return}
  let live=true;
  const controller=new AbortController();
  void fetch("/api/admin/hudhud-director",{cache:"no-store",signal:controller.signal})
   .then(async response=>response.ok?await response.json() as {mode:string|null;isOwner:boolean}:null)
   .then(data=>{if(live&&data)setHudhudAuthority({mode:data.mode,isOwner:data.isOwner})})
   .catch(()=>{});
  return()=>{live=false;controller.abort()}
 },[member?.id]);
 const timing=useRef(voiceTimings()).current;
 const [night,setNight]=useState(false);
 const fusionPort:FusionPort=useRef(null);
 const [search,setSearch]=useState("");
 const [manualDraft,setManualDraftState]=useState("");
 const manualDraftRef=useRef("");
 const setManualDraft=(value:string)=>{manualDraftRef.current=value;setManualDraftState(value)};
 const [historyDraftMode,setHistoryDraftMode]=useState(false);
 const historySuggestion=useRef(false);
 const [restoredChat,setRestoredChat]=useState<{id:string;title:string;epoch:number}|null>(null);
 const homeRoot=useRef<HTMLElement>(null);
 const clearHistorySuggestion=()=>{if(!historySuggestion.current)return;historySuggestion.current=false;setManualDraft("");setSearch("")};
 // Each signed-in member teaches HudHud whether they prefer quick automatic
 // searches or a confirmation first. Store only small habit counters, not text.
 const pendingSearchReview=useRef("");
 const searchHabit=useRef({confirmations:0,declines:0});
 useEffect(()=>{
  searchHabit.current=hudHudSearchPreferenceRead(window.localStorage,member?.id||"");
 },[member?.id]);
 const noteSearchChoice=(choice:"confirm"|"decline")=>{
  searchHabit.current=hudHudSearchPreferenceRecord(window.localStorage,member?.id||"",choice);
 };
 const [composerHeight,setComposerHeight]=useState(40);
 const [submitPulse,setSubmitPulse]=useState(false);
 const submitPulseTimer=useRef<number|null>(null);
 const triggerSubmitPulse=()=>{
  if(submitPulseTimer.current!==null)window.clearTimeout(submitPulseTimer.current);
  setSubmitPulse(false);
  requestAnimationFrame(()=>setSubmitPulse(true));
  submitPulseTimer.current=window.setTimeout(()=>{setSubmitPulse(false);submitPulseTimer.current=null},820);
 };
 const {liveTranscript,setLiveTranscript,heardTurns,rememberHeard,clearHeard}=useHudHudHeardReview();
 const [conversation]=useState(createHomeConversation);
 const selectActivity=async(id:string)=>{
  const anchor=activity.completedAnchor(id);if(!anchor||!conversation.resolveAnchor(anchor))return false;
  return jumpToHomeConversationEntry(homeRoot.current,anchor,()=>{const current=activity.completedAnchor(id);return current?.conversationId===anchor.conversationId&&current?.messageId===anchor.messageId&&Boolean(conversation.resolveAnchor(anchor))});
 };
 const accountHistory=useHomeAccountHistory(member?.id,conversation);
 useEffect(()=>{if(liveTranscript.trim())clearHistorySuggestion()},[liveTranscript]);
 useEffect(()=>{if(!restoredChat)return;const frame=requestAnimationFrame(()=>homeRoot.current?.querySelector(".hhPanes")?.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"half"})));return()=>cancelAnimationFrame(frame)},[restoredChat]);
 const [focused,setFocused]=useState(false);
 const [composerOpen,setComposerOpenState]=useState(false);
 const composerOpenRef=useRef(false);
 const setComposerOpen=(value:boolean)=>{composerOpenRef.current=value;setComposerOpenState(value)};
 const [profileSlideOpen,setProfileSlideOpen]=useState(false);
 const [request,updateRequest]=useState<ProfileSearchRequest|null>(null);
 const currentRequest=useRef<ProfileSearchRequest|null>(null);
 const prepareVoice=useRef<((next:ProfileSearchRequest|null)=>void)|null>(null);
 const setRequest=(next:ProfileSearchRequest|null)=>{
  currentRequest.current=next;
  prepareVoice.current?.(next);
  updateRequest(next);
 };
 const [homeWebResults,setHomeWebResults]=useState<MemberWebSearchResults|null>(null);
 useEffect(()=>{
  const query=request?.query?.trim()||"";
  if(!query||request?.mode==="chat"||request?.turn?.photoReference){setHomeWebResults(null);return}
  let active=true;
  setHomeWebResults(null);
  const promise=getPrefetchedMemberResults(query)||prefetchMemberResults(query);
  void promise?.then(result=>{
   if(active&&result?.query.toLocaleLowerCase()===query.toLocaleLowerCase())setHomeWebResults(result);
  }).catch(()=>{});
  return()=>{active=false};
 },[request?.query,request?.mode,request?.turn?.photoReference]);
 const [imageStudioPrompt,setImageStudioPrompt]=useState<string|null>(null);
 const [createdImage,setCreatedImage]=useState<HudHudCreatedImage|null>(null);
 const [storiesSelection,setStoriesSelection]=useState<StoriesHomeSelection|null>(null);
 const [storiesNotice,setStoriesNotice]=useState("");
 const storiesLookup=useRef<AbortController|null>(null);
 useEffect(()=>{setStoriesSelection(null);setStoriesNotice("");return()=>{storiesLookup.current?.abort();storiesLookup.current=null}},[member?.id]);
 const studioMicPausedBefore=useRef(false);
 const [thinking,setThinking]=useState(false);
 const [revisionPending,setRevisionPending]=useState(false);
 const [nameDraft,setNameDraft]=useState("");
 const [nameEditor,setNameEditor]=useState(false);
 const [nameSaving,setNameSaving]=useState(false);
 const [nameError,setNameError]=useState("");
 const [cursor,setCursor]=useState<Cursor>({text:"Search 1Muslim",caret:14,visible:false});
 const [displayedName,setDisplayedName]=useState("");
 const [showHudLabel,setShowHudLabel]=useState(false);
 const [arriving,setArriving]=useState(false);
 const [micPermission,setMicPermission]=useState<"checking"|"granted"|"needs-tap"|"denied"|"unsupported">("checking");
 const [listening,setListening]=useState(false);
 const [pageVisible,setPageVisible]=useState(true);
 const [paused,setPaused]=useState(true);
 const [speaking,setSpeaking]=useState(false);
 const [speechPending,setSpeechPending]=useState(false);
 const [voiceNeedsTap,setVoiceNeedsTap]=useState(false);
 const [micCooldown,setMicCooldown]=useState(false);
 const [autoMicEnabled,setAutoMicEnabled]=useState(true);
 useEffect(()=>{const read=()=>{try{setAutoMicEnabled(localStorage.getItem("1muslim:hudhud:auto-listen")!=="off")}catch{}};read();window.addEventListener("1muslim:hudhud-mic-preference",read);window.addEventListener("storage",read);return()=>{window.removeEventListener("1muslim:hudhud-mic-preference",read);window.removeEventListener("storage",read)}},[]);
 const [spokenChars,setSpokenChars]=useState(0);
 const [voiceOn,setVoiceOn]=useState(true);
 const [voiceError,setVoiceError]=useState("");
 const [answerFailure,setAnswerFailure]=useState("");
 const [freeLimitReached,setFreeLimitReached]=useState(false);
 const accessQuota=useHudHudQuotaRefresh(member?.id?"member:"+member.id:"",setFreeLimitReached);
 const [homeStoryboard,setHomeStoryboard]=useState<HudHudStoryboardPlayback|null>(null);
 // Explicit completion signal: pauses, manual slide selection and voice
 // failures must never be mistaken for the final narrated word.
 const [completedPresentation,setCompletedPresentation]=useState<{line:HudHudLine;at:number}|null>(null);
 const homeImageReply=useRef<{line:HudHudLine;index:number}|null>(null);
 const [galleryReplyImages,setGalleryReplyImages]=useState<HudHudLine["images"]>([]);
 const [cardReply,setCardReply]=useState<HudHudLine|null>(null);
 const conversationVisual=useRef<{line:HudHudLine;session:string;subject:string}|null>(null);
 const [quranAnalytics,setQuranAnalytics]=useState(false);
 const [quranAnalyticsExpanded,setQuranAnalyticsExpanded]=useState(false);
 const [presentationQuestion,setPresentationQuestion]=useState("");
 const pendingVisualConfirmation=useRef<HudHudPendingVisual|null>(null);
 const pendingAssistantOffer=conversation.offer;
 const [visualConfirmation,setVisualConfirmation]=useState("");
 const [visualConfirmationChar,setVisualConfirmationChar]=useState(-1);
 const [closingIllustration,setClosingIllustration]=useState<{src:string;title:string}|null>(null);
 // Reuse the EXISTING user-consented HudHud image studio endpoint, rather
 // than silently requesting costly or historically misleading generated art.
 useEffect(()=>{
  const prompt=hudHudSafeIllustrationPrompt(presentationQuestion);
  if(!member?.id||!cardReply?.content||!prompt)return;
  const controller=new AbortController();
  void (async()=>{
   try{
    const consentResponse=await fetch("/api/hudhud/image-consent",{
     credentials:"same-origin",cache:"no-store",signal:controller.signal});
    if(!consentResponse.ok)return;
    const consent=await consentResponse.json() as {accepted?:boolean};
    if(!consent.accepted||controller.signal.aborted)return;
    const result=await fetch("/api/hudhud/image-generate",{
     method:"POST",credentials:"same-origin",cache:"no-store",signal:controller.signal,
     headers:{"Content-Type":"application/json"},
     body:JSON.stringify({prompt,transparent:false})
    });
    if(!result.ok)return; // Keep authentic retrieved photos on quota/billing errors.
    const payload=await result.json() as {ok?:boolean;image?:string};
    if(controller.signal.aborted||!payload.ok||
     !payload.image?.startsWith("data:image/png;base64,"))return;
    setClosingIllustration({src:payload.image,
     title:"HudHud generated a creative closing illustration for "+presentationQuestion.slice(0,100)});
   }catch{/* Image generation is always optional; never block spoken presentation. */}
  })();
  return()=>controller.abort();
 },[member?.id,cardReply,presentationQuestion]);
 const homeSceneWait=useRef<(()=>void)|null>(null);
 const [storyPaused,setStoryPaused]=useState(false);
 const storyPausedRef=useRef(false);
 const storyResumeGate=useRef<(()=>void)|null>(null);
 const [listeningIntroPhase,setListeningIntroPhase]=useState<SearchHomeListeningPhase>("center");
 const listenIntroStarted=useRef(false);
 const micEnabledByTap=useRef(false);
 const listenIntroTimers=useRef<number[]>([]);
 const [audioIntroPhase,setAudioIntroPhase]=useState<SearchHomeAudioIntroPhase>("hidden");
 const [audioIntroTravel,setAudioIntroTravel]=useState<SearchHomeAudioTravel|null>(null);
 const audioIntroOwner=useRef<string|null>(null);
 const soundIntroGate=useRef(false);
 const headerSpeaker=useRef<HTMLButtonElement>(null);
 const visualSpeech:VisualSpeech=useRef(null);
 const recognition=useRef<Recognition|null>(null);
 // Single current foreground voice destination, never a second TTS engine.
 const liveVoiceSubmit=useRef<(query:string,mode:"search"|"hudhud"|"chat",displayTopic?:string)=>void>(()=>{});
 const queuedVoiceTurn=useRef<{question:string;mode:"hudhud"|"chat"}|null>(null);
 const speechTranscribing=useRef(false);
 const dictationSilence=useRef<ReturnType<typeof setTimeout>|null>(null);
 const requestSequence=useRef(0);
 const userInput=useRef<HTMLTextAreaElement>(null);
 const userInputMeasure=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{
  const node=userInput.current,measure=userInputMeasure.current;if(!node||!measure)return;
  const resize=()=>{
   // Hidden size mirror avoids collapsing the real textarea between words.
   const desired=measure.scrollHeight;
   const height=homeSearchComposerHeight(desired);
   if(node.style.height!==height+"px")node.style.height=height+"px";
   node.style.overflowY=desired>height+1?"auto":"hidden";
   if(document.activeElement!==node)node.scrollTop=node.scrollHeight;
   setComposerHeight(current=>current===height?current:height);
  };
  resize();
  window.visualViewport?.addEventListener("resize",resize);
  window.addEventListener("resize",resize);
  return()=>{window.visualViewport?.removeEventListener("resize",resize);
   window.removeEventListener("resize",resize)};
 },[manualDraft,composerOpen]);

 // Silence starts at page mount, NOT at the end of an authentication fetch.
 const landingSilentUntil=useRef(Date.now()+4000);
 const landingVoiceInterrupted=useRef(false);
 useEffect(()=>{if(member?.id&&wantsHomeProfile()){setProfileSlideOpen(true);landingVoiceInterrupted.current=true;setArriving(false)}},[member?.id]);
 // A browser recognition restart must not discard an unfinished long thought.
 const rawTranscript=useRef("");
 const unfinishedVoice=useRef("");
 const lastVisitAt=useRef<number|null>(null);
 const arrival=useHudHudArrival(member?.id?"member:"+member.id:"");
 const [welcomeText,setWelcomeText]=useState("");
 const [welcomeChars,setWelcomeChars]=useState(0);
 const [welcomeActive,setWelcomeActive]=useState(false);
 const welcomeClear=useRef<number|null>(null);
 useEffect(()=>()=>{if(welcomeClear.current!==null)window.clearTimeout(welcomeClear.current)},[]);
 const resumeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const audioEpoch=useRef(0);
 const voicePlayer=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 // Keep the original presentation paused at its audio position during a reading.
 const readerPlayer=useRef<ReturnType<typeof createHudHudAiVoicePlayer>|null>(null);
 useEffect(()=>()=>{readerPlayer.current?.dispose();readerPlayer.current=null},[]);
 const initialised=useRef(false);
 const speechActive=useRef(false);
 // One existing consented recognizer remains active while the narrator yields.
 const [voiceYielding,setVoiceYielding]=useState(false);
 const voiceYieldingRef=useRef(false);
 const [voiceAckWord,setVoiceAckWord]=useState("");
 const voiceAckSent=useRef(false);
 const voiceLastInterim=useRef("");
 const userSpeaking=useHudHudSpeechFloor(()=>{
  if(voiceAckSent.current)voicePlayer.current?.fadeOut(190);
 });
 const voiceAckTimer=useRef<number|null>(null);
 const cancelVoiceAck=()=>{
  if(voiceAckTimer.current!==null)window.clearTimeout(voiceAckTimer.current);
  voiceAckTimer.current=null;
 };
 const voiceOnRef=useRef(voiceOn);voiceOnRef.current=voiceOn;
 const lastSpokenText=useRef("");
 const greetingGuard=useRef(newHudHudGreetingGuard());
 // Prime WebAudio on a real user gesture before any asynchronous TTS request.
 useEffect(()=>{
  const prime=()=>{if(hudHudVoiceEnabled()){const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));player.prime()}};
  document.addEventListener("pointerdown",prime,{capture:true,passive:true});document.addEventListener("keydown",prime,{capture:true});
  return()=>{document.removeEventListener("pointerdown",prime,true);document.removeEventListener("keydown",prime,true);voicePlayer.current?.dispose();voicePlayer.current=null};
 },[]);
 useEffect(()=>{const sync=()=>setVoiceOn(hudHudVoiceEnabled());sync();window.addEventListener("1muslim:hudhud-voice-preference",sync);window.addEventListener("storage",sync);return()=>{window.removeEventListener("1muslim:hudhud-voice-preference",sync);window.removeEventListener("storage",sync)}},[]);
 // Brief status notices disappear even when voice hardware fails.
 // Cleanup also prevents stale timers from updating an unmounted page.
 useEffect(()=>{
  if(!voiceError||voiceNeedsTap)return;
  const timer=window.setTimeout(()=>setVoiceError(""),answerFailure?7000:2000);
  return()=>window.clearTimeout(timer);
 },[voiceError,voiceNeedsTap,answerFailure]);
 useEffect(()=>{
  const device=window.matchMedia("(prefers-color-scheme: dark)");
  const update=(event?:Event)=>{
   const preview=event instanceof CustomEvent?event.detail?.night:undefined;
   if(typeof preview==="boolean"){setNight(preview);return}
   let mode:string|null=null;
   try{mode=localStorage.getItem("1muslim-theme-mode")||localStorage.getItem("1muslim-theme")}catch{}
   const dark=mode==="night"||mode==="dark"||(mode==="auto"&&device.matches);
   setNight(dark);
   window.dispatchEvent(new CustomEvent("1muslim:route-appearance",{detail:{route:"/search",night:dark}}));
  };
  update();window.addEventListener("1muslim:theme-changed",update);window.addEventListener("hudhud:theme-preview",update);device.addEventListener("change",update);
  return()=>{window.removeEventListener("hudhud:theme-preview",update);window.removeEventListener("1muslim:theme-changed",update);device.removeEventListener("change",update)};
 },[member?.id]);

 useEffect(()=>{
  let live=true,activityRevoked=false;
  let observedActivityOwner:string|undefined;
  const db=createClient();
  // Revoke this status scope on account changes, even before keyed Home remount.
  // Session events never grant owner identity.
  const {data:{subscription:activityAuth}}=db.auth.onAuthStateChange((event,session)=>{
   if(!live)return;
   const next=session?.user;
   if(event==="SIGNED_OUT"||!next||next.is_anonymous===true||
      (observedActivityOwner!==undefined&&observedActivityOwner!==next.id)){
    activityRevoked=true;setActivityOwner(undefined);
   }
   if(next)observedActivityOwner=next.id;
  });
  void db.auth.getUser().then(async ({data:{user}})=>{
   if(!user||!live)return;
   const {data}=await db.from("profiles")
    .select(MEMBER_HOME_PROFILE_FIELDS)
    .eq("id",user.id).maybeSingle();
   if(!live)return;
   try{
    const key="1muslim:hudhud:home-last-visit:"+user.id;
    const previous=Number(localStorage.getItem(key));
    lastVisitAt.current=Number.isFinite(previous)&&previous>0?previous:null;
    localStorage.setItem(key,String(Date.now()));
   }catch{lastVisitAt.current=null}
   setActivityOwner(!activityRevoked&&user.is_anonymous!==true&&(observedActivityOwner===undefined||observedActivityOwner===user.id)?user.id:undefined);
   setMember((data||{id:user.id,display_name:String(user.user_metadata?.display_name||user.user_metadata?.full_name||"Member")}) as Member);
   let fresh=true;
   try{
    const key="1muslim:member-search-visited:"+user.id;
    const stored=sessionStorage.getItem(key)==="1";
    const requested=sessionStorage.getItem("1muslim:member-home-arrival")==="1"||new URLSearchParams(location.search).get("arrival")==="1";
    fresh=requested||!stored;
    sessionStorage.setItem(key,"1");
    sessionStorage.removeItem("1muslim:member-home-arrival");
    sessionStorage.removeItem("1muslim:profile-arrival");
    if(new URLSearchParams(location.search).has("arrival"))history.replaceState(null,"","/search");
   }catch{}
   if(!fresh)landingVoiceInterrupted.current=true;
   // The first greeting stays one-time; the docking choreography now replays
   // whenever the signed-in Home is entered again.
   setArriving(!wantsHomeProfile()&&!reduced());
  }).catch(()=>{});
  return()=>{live=false;activityAuth.unsubscribe()};
 },[]);

 // Refresh the same authenticated member after the existing embedded editor saves.
 // Do not replay the Home arrival or re-request microphone permission.
 useEffect(()=>{
  const memberId=member?.id;
  if(!memberId)return;
  let active=true,revision=0;
  let timer:number|undefined;
  const refresh=()=>{
   if(timer!==undefined)window.clearTimeout(timer);
   timer=window.setTimeout(()=>{
    const current=++revision;
    void (async()=>{
     const db=createClient();
     const {data:{user}}=await db.auth.getUser();
     if(!active||user?.id!==memberId)return;
     const {data,error}=await db.from("profiles").select(MEMBER_HOME_PROFILE_FIELDS).eq("id",memberId).maybeSingle();
     if(!active||current!==revision||error||!data)return;
     setMember(previous=>previous?.id===memberId?data as Member:previous);
    })().catch(()=>{});
   },60);
  };
  const events=["1muslim:profile-saved","1muslim:profile-cover-changed","1muslim:member-id-visibility-changed"];
  events.forEach(event=>window.addEventListener(event,refresh));
  return()=>{active=false;revision++;if(timer!==undefined)window.clearTimeout(timer);events.forEach(event=>window.removeEventListener(event,refresh))};
 },[member?.id]);

 // The arrival class intentionally remains after its animations finish so
 // their final transforms stay applied. Returning to Home replays the class.
 // A browser tab return may preserve this mounted page. In that case,
 // replay only the visual docking, not HudHud's greeting or name typing.
 const hiddenSince=useRef<number|null>(null);
 const dockReplayFrame=useRef<number|null>(null);
 useEffect(()=>{
  if(!member?.id)return;
  const onVisibility=()=>{
   if(document.hidden){hiddenSince.current=Date.now();return}
   if(hiddenSince.current===null)return;
   const elapsed=Date.now()-hiddenSince.current;
   hiddenSince.current=null;
   if(elapsed<500||reduced())return;
   setArriving(false);
   if(dockReplayFrame.current!==null)cancelAnimationFrame(dockReplayFrame.current);
   dockReplayFrame.current=requestAnimationFrame(()=>{
    dockReplayFrame.current=null;
    setArriving(true);
   });
  };
  const onPageShow=(event:PageTransitionEvent)=>{
   // Safari may restore Home from its page cache without a normal remount.
   if(!event.persisted||reduced())return;
   setArriving(false);
   if(dockReplayFrame.current!==null)cancelAnimationFrame(dockReplayFrame.current);
   dockReplayFrame.current=requestAnimationFrame(()=>{
    dockReplayFrame.current=null;
    setArriving(true);
   });
  };
  document.addEventListener("visibilitychange",onVisibility);
  window.addEventListener("pageshow",onPageShow);
  return()=>{
   document.removeEventListener("visibilitychange",onVisibility);
   window.removeEventListener("pageshow",onPageShow);
   if(dockReplayFrame.current!==null)cancelAnimationFrame(dockReplayFrame.current);
  };
 },[member?.id]);

 // Run the listening status's six-second centered hold, two-second glide
 // and one-second-after-arrival collapse just ONCE per signed-in visit.
 // Recognition can restart frequently on Safari, so never restart the
 // animation merely because the recognition session reconnects.
 useEffect(()=>{
  if(!listening||!member?.id||listenIntroStarted.current)return;
  listenIntroStarted.current=true;
  if(reduced()){setListeningIntroPhase("compact");return}
  const {centeredMs,slideMs,collapseDelayMs}=micEnabledByTap.current?
   {centeredMs:420,slideMs:650,collapseDelayMs:420}:SEARCH_HOME_LISTEN_MOTION;
  listenIntroTimers.current=[
   window.setTimeout(()=>setListeningIntroPhase("gliding"),centeredMs),
   window.setTimeout(()=>setListeningIntroPhase("left"),centeredMs+slideMs),
   window.setTimeout(()=>setListeningIntroPhase("compact"),centeredMs+slideMs+collapseDelayMs),
  ];
 },[listening,member?.id]);
 useEffect(()=>()=>{for(const timer of listenIntroTimers.current)clearTimeout(timer)},[]);

 // iOS WebKit needs an actual touch/key gesture to start audible WebAudio.
 // The first-visit flying speaker is a gesture target, not a fake native
 // browser permission dialog. Keep existing voice preference off/on honest.
 useEffect(()=>{
  if(!entryReady||welcomed.current||!member?.id||audioIntroOwner.current===member.id)return;
  audioIntroOwner.current=member.id;
  if(!shouldShowAudioIntro(member.id,localStorage,sessionStorage))return;
  const origin=headerSpeaker.current?.getBoundingClientRect();
  if(!origin)return;
  setAudioIntroTravel(audioTravelFromSpeaker(origin,{width:window.innerWidth,height:window.innerHeight}));
  soundIntroGate.current=true;
  setAudioIntroPhase(reduced()?"ready":"travel");
  if(reduced())return;
  // The user can accept sound on the orb before the speaker finishes moving.
  const timer=window.setTimeout(()=>soundIntroGate.current&&
   setAudioIntroPhase("ready"),SEARCH_HOME_AUDIO_MOTION.travelMs);
  return()=>window.clearTimeout(timer);
 },[member?.id,entryReady]);

 // The typing is presentation only: never place the simulated text in the actual search input.
 useEffect(()=>{
  if(!entryReady||!member||initialised.current)return;
  initialised.current=true;
  let active=true;
  const pause=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));
  const person=nameOf(member).slice(0,48);
  const greeting=person.length>26?person.split(" ")[0]:person;
  let value="",position=0;
  const frame=(visible=true)=>{if(active)setCursor({text:value,caret:position,visible})};
  const insert=async(text:string,ms=44)=>{
   for(const char of text){if(!active)return;value=value.slice(0,position)+char+value.slice(position);position++;frame();await pause(ms)}
  };
  const backspace=async(count:number,ms=20)=>{
   for(let i=0;i<count;i++){if(!active||position===0)return;value=value.slice(0,position-1)+value.slice(position);position--;frame();await pause(ms)}
  };
  const move=async(at:number)=>{
   while(active&&position!==at){position+=position>at?-1:1;frame();await pause(17)}
  };
  const deleteForward=async(count:number)=>{
   for(let i=0;i<count;i++){if(!active)return;value=value.slice(0,position)+value.slice(position+1);frame();await pause(29)}
  };
  const run=async()=>{
   if(reduced()){setCursor({text:"Search 1Muslim.Live",caret:19,visible:false});setDisplayedName(person);return}
   await pause(300);await insert("Search 1Muslim",37);await pause(170);
   await insert(" witg",45);await pause(90);await backspace(1,66);await insert("h HudHud",47);await pause(290);
   await backspace(value.length,14);await insert("Welcome "+greeting,31);await pause(180);
   await move(0);await deleteForward("Welcome ".length);await insert("Search ",31);
   await move(value.length);await backspace(greeting.length,18);await insert("1Muslim.Live",36);
   if(!active)return;
   frame(true);await pause(2040);frame(false);
  };
  void run();
  setDisplayedName("");
  const nameChars=[...person];
  if(reduced()){setDisplayedName(person);return()=>{active=false}}
  let i=0;
  const nameInterval=window.setInterval(()=>{
   if(!active)return;
   i++;
   setDisplayedName(nameChars.slice(0,i).join(""));
   if(i>=nameChars.length){window.clearInterval(nameInterval);setShowHudLabel(true)}
  },55);
  const fade=window.setTimeout(()=>setShowHudLabel(false),4300);
  return()=>{active=false;window.clearInterval(nameInterval);window.clearTimeout(fade)};
 },[member?.id,entryReady]);

 const stopRecognition=()=>{
  if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
  unfinishedVoice.current="";
  speechTranscribing.current=false;
  const rec=recognition.current;recognition.current=null;
  window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
  if(rec){rec.onend=null;rec.onerror=null;rec.onresult=null;rec.onspeechstart=null;rec.onspeechend=null;try{rec.abort()}catch{}}
  setListening(false);
 };
 const stopAudio=()=>{
  inPlace.cancel();
  endHudHudGreeting(greetingGuard.current);
  cancelVoiceAck();
  voiceYieldingRef.current=false;setVoiceYielding(false);
  voiceAckSent.current=false;voiceLastInterim.current="";setVoiceAckWord("");
  queuedVoiceTurn.current=null;
  setCompletedPresentation(null);
  storyPausedRef.current=false;setStoryPaused(false);
  storyResumeGate.current?.();storyResumeGate.current=null;
  homeSceneWait.current?.();homeSceneWait.current=null;
  setHomeStoryboard(current=>current?.playing?{...current,playing:false,activeChar:-1}:current);
  audioEpoch.current++;
  voicePlayer.current?.stop();
  if(resumeTimer.current){window.clearTimeout(resumeTimer.current);resumeTimer.current=null}
  speechActive.current=false;setSpeaking(false);setSpeechPending(false);setMicCooldown(false);
 };
 useEffect(()=>{
  const interruptGreeting=(event:Event)=>{
   if(event.target instanceof Element&&event.target.closest(".hhWelcomeDemo button,.hhEntryOverlay,.hhArrivalBrands button,.hhArrivalBrands a"))return;
   if(!greetingGuard.current.active)return;
   landingVoiceInterrupted.current=true;
   stopAudio();
   setWelcomeActive(false);setLiveTranscript("");setSearch("");
  };
  // An intentional screen gesture cancels the opening greeting immediately;
  // the existing recognizer keeps its permission and discards late echo.
  document.addEventListener("pointerdown",interruptGreeting,true);
  document.addEventListener("keydown",interruptGreeting,true);
  return()=>{document.removeEventListener("pointerdown",interruptGreeting,true);document.removeEventListener("keydown",interruptGreeting,true)};
 });
 /** Start a soft fade on real interim ASR, not an artificial mic restart.
  * Keep the barge-in recognizer alive until it finishes the entire user turn.
  * One neutral static cue may speak after a real pause, never their transcript.
  */
 const yieldVoiceForUser=(words:string)=>{
  if(cameraDraft(words)||!hudHudMeaningfulInterim(words))return;
  if(!voiceYieldingRef.current&&speechActive.current){
   voiceYieldingRef.current=true;setVoiceYielding(true);
   voicePlayer.current?.fadeOut(420);
  }
  if(!speechActive.current&&!thinking&&!storyPausedRef.current&&words.trim().split(/\s+/).length>=10)voiceYieldingRef.current=true;
  if(!voiceYieldingRef.current||voiceLastInterim.current===words)return;
  voiceLastInterim.current=words;
  // A listener who resumes must immediately reclaim the floor from a
  // queued/in-progress "Mm-hmm", not hear the cue spoken over their next words.
  if(voiceAckSent.current)voicePlayer.current?.fadeOut(190);
  cancelVoiceAck();
  const heardAt=Date.now(),snapshot=words;
  voiceAckTimer.current=window.setTimeout(()=>{
   voiceAckTimer.current=null;
   if(!voiceYieldingRef.current||voiceAckSent.current||userSpeaking.current||document.hidden||paused)return;
   const cue=hudHudListeningCue(snapshot,{quietMs:Date.now()-heardAt,
    voiceEnabled:voiceOnRef.current,alreadyAcknowledged:voiceAckSent.current,visible:!document.hidden});
   if(!cue)return;
   voiceAckSent.current=true;
   lastSpokenText.current=cue;setVoiceAckWord(cue);
   voicePlayer.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});
   void voicePlayer.current.play(cue);
  },680);
 };
 const flushQueuedVoice=():boolean=>{
  const pending=queuedVoiceTurn.current;
  if(!pending)return false;
  queuedVoiceTurn.current=null;
  stopAudio();triggerSubmitPulse();
  window.setTimeout(()=>liveVoiceSubmit.current(pending.question,pending.mode),0);
  return true;
 };
 const yieldWhenSentenceEnds=(spokenText:string,spokenOffset:number)=>{
  if(queuedVoiceTurn.current&&hudHudSpokenSentenceEnded(spokenText,spokenOffset))
   flushQueuedVoice();
 };
 // A browser permission is not an instruction to start recording.
 const disarmMic=()=>{
  micEnabledByTap.current=false;
  setPaused(true);stopRecognition();setLiveTranscript("");
 };
 useEffect(()=>{
  if(!member)return;
  let live=true;
  let grant:PermissionStatus|undefined;
  const sync=()=>{
   if(!live||!grant)return;
   if(grant.state==="denied"){disarmMic();setMicPermission("denied")}
   else setMicPermission(grant.state==="granted"?"granted":"needs-tap");
  };
  setMicPermission("needs-tap");
  void navigator.permissions?.query({name:"microphone" as PermissionName}).then(result=>{
   if(!live)return;
   grant=result;grant.addEventListener("change",sync);sync();
  }).catch(()=>{/* Safari can still ask on an explicit tap. */});
  const onHide=()=>{setPageVisible(!document.hidden);if(document.hidden){disarmMic();stopAudio()}};
  document.addEventListener("visibilitychange",onHide);
  return()=>{
   live=false;grant?.removeEventListener("change",sync);
   document.removeEventListener("visibilitychange",onHide);
   disarmMic();stopAudio();
  };
 },[member?.id,autoMicEnabled]);

 // Navigate the actual scene index, not just narrated paragraphs. Navigation
 // stops audio and awaits deliberate Play; it never opens an AI/search turn.
 const moveHomeSlide=(step:-1|1)=>{
  const reply=homeImageReply.current;
  if(!reply)return false;
  const length=buildHudHudStoryboard(reply.line).length;
  if(!length)return false;
  stopAudio();
  setHomeStoryboard(current=>current?{
   ...current,sceneIndex:Math.max(0,Math.min(length-1,current.sceneIndex+step)),
   playing:false,activeChar:-1
  }:current);
  return true;
 };
 const say=(text:string,onEnd?:()=>void,onProgress?:(elapsedMs:number,durationMs:number|null)=>void,startupGreeting=false,onEntryBoundary?:(index:number)=>void,onOutput?:()=>void)=>{
  if(!voiceOnRef.current){onEnd?.();return}
  lastSpokenText.current=text;
  if(soundIntroGate.current){onEnd?.();return}
  // Half duplex: the same microphone must NEVER recognize HudHud's own output.
  // Keep the foreground listener mounted during HudHud narration.
  stopAudio();
  if(startupGreeting)beginHudHudGreeting(greetingGuard.current,text);
  const epoch=++audioEpoch.current;
  const words=text.trim().slice(0,1800);
  speechActive.current=true;setSpeechPending(true);setSpeaking(false);setVoiceNeedsTap(false);setSpokenChars(0);
  const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
  void player.play(words,()=>{if(epoch!==audioEpoch.current)return;setSpeechPending(false);setSpeaking(true)},onProgress?{onProgress,onBoundary:startupGreeting?index=>{
   if(epoch===audioEpoch.current){setWelcomeChars(index);onEntryBoundary?.(index)}
  }:undefined,onOutput}:onOutput?{onOutput}:undefined).then(played=>{
   if(epoch!==audioEpoch.current)return;
   if(startupGreeting)endHudHudGreeting(greetingGuard.current);
   if(voiceYieldingRef.current){speechActive.current=false;setSpeaking(false);setSpeechPending(false);return}
   speechActive.current=false;setSpeaking(false);setSpeechPending(false);setSpokenChars(words.length);
   if(flushQueuedVoice())return;
   if(!played){if(startupGreeting)welcomed.current=false;setVoiceNeedsTap(true);setVoiceError("Tap to hear HudHud. If silent, check iPhone volume or Silent Mode.");}
   else {setVoiceNeedsTap(false);setVoiceError("");}
   onEnd?.();
   // Give iPhone speakers and microphone hardware time to settle after audio.
   setMicCooldown(true);
   resumeTimer.current=setTimeout(()=>setMicCooldown(false),1400);
  }).catch(()=>{
   if(epoch!==audioEpoch.current)return;
   if(startupGreeting)endHudHudGreeting(greetingGuard.current);
   speechActive.current=false;setSpeaking(false);setSpeechPending(false);onEnd?.();
  });
 };
 const narrateShop:HudHudShopVoice=async(text,{gesture,signal,onStart})=>{
  if(signal.aborted||document.hidden||userSpeaking.current||speechTranscribing.current)return "interrupted";
  if(!gesture&&(!voiceOnRef.current||soundIntroGate.current))return "blocked";
  stopAudio();
  const epoch=audioEpoch.current;
  const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
  if(gesture){
   player.prime();voiceOnRef.current=true;setHudHudVoiceEnabled(true);setVoiceOn(true);
   soundIntroGate.current=false;setAudioIntroPhase("hidden");
   if(member?.id){try{localStorage.setItem(memberAudioGestureKey(member.id),"1")}catch{}}
  }
  lastSpokenText.current=text;speechActive.current=true;
  setSpeechPending(true);setVoiceNeedsTap(false);setVoiceError("");
  const played=await player.play(text,()=>{
   if(epoch!==audioEpoch.current||signal.aborted)return;
   setSpeechPending(false);setSpeaking(true);onStart?.();
  },{signal});
  if(epoch!==audioEpoch.current)return "interrupted";
  speechActive.current=false;setSpeaking(false);setSpeechPending(false);
  // The Shop owns its recovery prompt; don't also show the global replay button.
  return signal.aborted?"interrupted":played?"played":"blocked";
 };
  const handleLanguageSwitch=(spoken:string):boolean=>{
   const target=hudHudLanguageCommand(spoken);
   if(!target)return false;
   const wasListening=Boolean(recognition.current);
   stopRecognition();stopAudio();
   setSearch("");setLiveTranscript("");speechTranscribing.current=false;unfinishedVoice.current="";
   soundIntroGate.current=false;setAudioIntroPhase("hidden");
   setHudHudLanguage(target);
   const answer=hudHudLanguageAck(target);
   setCardReply({role:"assistant",content:answer});
   // A language command is a local setting, never an AI/search quota request.
   say(answer,()=>{if(wasListening&&!paused&&!document.hidden)window.setTimeout(()=>startRecognition(true),180)});
   return true;
  };
  const welcomed=useRef(false),entryNarrating=useRef(false);
  const greet=(gesture=false,entry=false)=>{
  if(entry&&hudHudVoiceEnabled()){
   voiceOnRef.current=true;setVoiceOn(true);
   const player=voicePlayer.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});if(gesture)player.prime();
   soundIntroGate.current=false;setAudioIntroPhase("hidden");
  }
  if((!entry&&(!gesture||!arrival.offer||!member||Date.now()<landingSilentUntil.current))||!hudHudVoiceEnabled()||soundIntroGate.current||
   (!entry&&landingVoiceInterrupted.current)||speechTranscribing.current||userSpeaking.current||welcomed.current||document.hidden)return;
  welcomed.current=true;if(entry)entryNarrating.current=true;
  const greeting=hudHudConversationalWelcome(nameOf(member),lastVisitAt.current);
  const text=entry?(!GUEST_MAINTENANCE&&Boolean(member?.id)?HOME_ENTRY_STORIES_WELCOME:HOME_ENTRY_WELCOME):arrivalScript(arrival.stage,greeting.slice(0,greeting.indexOf(". ")+1),welcomeDemo);
  setWelcomeText(text);setWelcomeChars(0);setWelcomeActive(true);
  if(welcomeClear.current!==null)window.clearTimeout(welcomeClear.current);
  // One natural voice take: no clicks or gaps from three separate TTS calls.
  say(text,()=>{
   if(entry&&entryNarrating.current){entryNarrating.current=false;publishHomeEntryProgress(1,true)}
   if(!welcomed.current){setWelcomeActive(false);return}
   setWelcomeChars(text.length);
   welcomeClear.current=window.setTimeout(()=>{setWelcomeActive(false);welcomeClear.current=null},1100);
  },(elapsed,duration)=>{if(greetingGuard.current.active){setWelcomeChars(approximateStoryWordChar(text,elapsed,duration));if(entry&&entryNarrating.current)publishHomeEntryProgress(duration&&duration>0?elapsed/duration:approximateStoryWordChar(text,elapsed,duration)/text.length)}},true,index=>{if(entry&&entryNarrating.current)publishHomeEntryProgress(index/text.length)});
 };
 const entryWelcome=useRef(greet);entryWelcome.current=greet;
 useEffect(()=>listenForHomeEntryNarration(gesture=>entryWelcome.current(gesture,true)),[]);
 const entryAudio=useRef({prime:()=>{},cancel:()=>{}});
 entryAudio.current={prime:()=>{if(hudHudVoiceEnabled()){const player=voicePlayer.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});player.prime();voiceOnRef.current=true;setVoiceOn(true);soundIntroGate.current=false;setAudioIntroPhase("hidden")}},cancel:()=>{if(entryNarrating.current){entryNarrating.current=false;welcomed.current=false;stopAudio();setWelcomeActive(false)}}};
 useEffect(()=>listenForHomeEntryAudio(()=>entryAudio.current.prime(),()=>entryAudio.current.cancel()),[]);
 // Audio activation remains separate from microphone consent.
 const quranReaderOpen=Boolean(hudHudRequestedVerseKey(request?.query||presentationQuestion)||hudHudCitedVerseKey(cardReply?.content||""));
 const [shopSubject,setShopSubject]=useState("");
 const closeQuranPresentation=()=>{
  conversation.reset();clearHeard();rawTranscript.current="";unfinishedVoice.current="";
  if(dictationSilence.current)clearTimeout(dictationSilence.current);
  pendingSearchReview.current="";pendingVisualConfirmation.current=null;
  setVisualConfirmation("");setManualDraft("");setHomeWebResults(null);
  setShopSubject("");
  stopAudio();homeImageReply.current=null;setHomeStoryboard(null);setCardReply(null);setRequest(null);
  setPresentationQuestion("");setGalleryReplyImages([]);setClosingIllustration(null);
  setQuranAnalytics(false);setQuranAnalyticsExpanded(false);
  pendingAssistantOffer.current=null;setAnswerFailure("");setFreeLimitReached(false);
  setThinking(false);setSearch("");setLiveTranscript("");
 };
 const inPlace=useHudHudInPlaceReply({enabled:voiceOn&&!soundIntroGate.current,
  voice:()=>readerPlayer.current??=createHudHudAiVoicePlayer(),setText:setVisualConfirmation,setChar:setVisualConfirmationChar});
 const answerCurrent=(text:string)=>{
  if(hudHudOrbMovementIntent(text)&&fusionPort.current?.(text)){setSearch("");setManualDraft("");setLiveTranscript("");return true}
  const spaceRequest=nasaQuestionFollowup(text);
  if(spaceRequest){inPlace.reply({request:spaceRequest});setSearch("");setManualDraft("");setLiveTranscript("");return true}
  if(quranReaderOpen)return false;
  const narration=cardReply?buildHudHudStoryboard(cardReply)[homeStoryboard?.sceneIndex||0]?.narration||"":"";
  const request=pausedSlideFollowup(text,storyPausedRef.current,narration);
  const answer=request?null:answerInPlace(text,{paused:storyPausedRef.current,narration});
  if(!answer&&!request)return false;
  interruptSelectedShopNarration();
  inPlace.reply({answer:answer||undefined,request:request||undefined});
  setSearch("");setManualDraft("");setLiveTranscript("");return true;
 };
 const canOpenStories=!GUEST_MAINTENANCE&&Boolean(member?.id);
 const openStories=(launch:StoriesLaunch={mode:"studio",prompt:""})=>{
  if(!canOpenStories||!member?.id)return false;
  const params=new URLSearchParams();
  if(launch.mode!=="studio")params.set("mode",launch.mode);
  if(launch.prompt){
   const nonce=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
   try{sessionStorage.setItem(storiesHandoffKey(member.id),JSON.stringify({...launch,nonce,createdAt:Date.now()}));params.set("draft",nonce)}
   catch{showVisualConfirmation("Open Stories from the account shortcuts, then enter your creative prompt there.");return true}
  }
  disarmMic();stopAudio();requestSequence.current++;setThinking(false);setRevisionPending(false);
  setComposerOpen(false);setFocused(false);setManualDraft("");setSearch("");setLiveTranscript("");setProfileSlideOpen(false);
  router.push("/stories"+(params.size?"?"+params.toString():""));return true;
 };
 const clearStoriesSelection=()=>{storiesLookup.current?.abort();storiesLookup.current=null;setStoriesSelection(null);setStoriesNotice("")};
 const showStoriesCharacter=async(command:Exclude<StoriesHomeCommand,{kind:"return"}>,memberId:string)=>{
  storiesLookup.current?.abort();const controller=new AbortController();storiesLookup.current=controller;
  setStoriesSelection(null);setStoriesNotice("Opening your private character…");
  setSearch("");setManualDraft("");setLiveTranscript("");setComposerOpen(false);setFocused(false);userInput.current?.blur();
  if(command.kind==="show"){
   stopAudio();requestSequence.current++;setRequest(null);setThinking(false);setRevisionPending(false);setCardReply(null);setHomeStoryboard(null);homeImageReply.current=null;setGalleryReplyImages([]);setHomeWebResults(null);setCreatedImage(null);setClosingIllustration(null);setAnswerFailure("");setProfileSlideOpen(false);setShopSubject("");setQuranAnalytics(false);setPresentationQuestion("");
  }
  try{
   const opts={headers:{"x-stories-member":memberId},credentials:"same-origin" as const,cache:"no-store" as const,signal:controller.signal};
   const [lib,portraits]=await Promise.all([fetch("/api/hudhud/stories-library",opts),fetch("/api/hudhud/stories-portraits",opts)]);
   if(controller.signal.aborted)return;
   if(!lib.ok)throw Error("Private character library is temporarily unavailable.");
   const data=parseLibrary(await lib.json());if(controller.signal.aborted)return;if(!data)throw Error("Private character library is temporarily unavailable.");
   const matched=matchStoriesCharacter(data.characters,command.name);
   if(matched.kind!=="found"){setStoriesNotice(matched.kind==="ambiguous"?"Several characters have that name. Select the intended one in Stories.":"That character is not in your saved library.");return}
   const character=matched.character;
   const versions:Record<string,string>=portraits.ok?readPortraitVersions((await portraits.json()).portraits):{};
   const version=Object.hasOwn(versions,character.id)?versions[character.id]:null;
   if(controller.signal.aborted)return;
   setStoriesSelection({character,mode:command.kind,portraitUrl:version?"/api/hudhud/stories-portraits?"+new URLSearchParams({character:character.id,version}):null});
   setStoriesNotice("");
  }catch(error){if(!controller.signal.aborted)setStoriesNotice(error instanceof Error?error.message:"Could not load the character.")}
  finally{if(storiesLookup.current===controller)storiesLookup.current=null}
 };
 const openHistory=async(id:string)=>{
  const session=await accountHistory.select(id);if(!session)return false;
  stopAudio();requestSequence.current++;conversation.cancel();
  conversation.restore(session.lines,session.title);
  setRequest(null);setThinking(false);setRevisionPending(false);setAnswerFailure("");setVisualConfirmation("");setVisualConfirmationChar(-1);
  pendingVisualConfirmation.current=null;pendingAssistantOffer.current=null;pendingSearchReview.current="";
  setShopSubject("");setCreatedImage(null);setClosingIllustration(null);setHomeWebResults(null);setQuranAnalytics(false);setQuranAnalyticsExpanded(false);
  setProfileSlideOpen(false);setWelcomeActive(false);clearHeard();setLiveTranscript("");
  const lastUser=session.lines.map(line=>line.role).lastIndexOf("user");
  const answer=session.lines.slice(lastUser+1).filter(line=>line.role==="assistant");
  const line:HudHudLine|null=answer.length?{...answer[0],content:answer.map(item=>item.content).join("")}:null;
  setCardReply(line);setPresentationQuestion(session.title);setCompletedPresentation(null);setGalleryReplyImages(line?.images||[]);
  homeImageReply.current=line?{line,index:0}:null;
  setHomeStoryboard(line&&buildHudHudStoryboard(line).length?{sessionId:"history-"+session.id,index:0,sceneIndex:0,activeChar:-1,playing:false}:null);
  const topic=session.title==="Private conversation"?"":session.title;
  // A history selection may finish after the user starts typing. Never replace
  // their unsent draft or change the already-open composer. Only prefill an
  // empty field or an untouched previous history suggestion.
  if(!composerOpenRef.current&&(!manualDraftRef.current.trim()||historySuggestion.current)){
   historySuggestion.current=Boolean(topic);setHistoryDraftMode(true);setManualDraft(topic);setSearch(topic);
  }
  setRestoredChat(old=>({id:session.id,title:session.title,epoch:(old?.epoch||0)+1}));
  return true;
 };
 // Explicit file Send uses the same Home conversation model and stage.
 const runPrivateAttachment=(text:string,media:HudHudVisualAttachment,owner:string,signal:AbortSignal)=>{
  const message=text.trim().slice(0,900);
  if(signal.aborted||GUEST_MAINTENANCE||!member?.id||member.id!==owner||!message||thinking)return false;
  inPlace.cancel();stopAudio();disarmMic();request?.privateVisual?.cancel();
  pendingAssistantOffer.current=null;pendingVisualConfirmation.current=null;
  setVisualConfirmation("");setVisualConfirmationChar(-1);setRestoredChat(null);setHistoryDraftMode(false);
  setCreatedImage(null);setClosingIllustration(null);setHomeWebResults(null);setGalleryReplyImages([]);setHomeStoryboard(null);homeImageReply.current=null;conversationVisual.current=null;
  setCardReply(null);setCompletedPresentation(null);setShopSubject("");setQuranAnalytics(false);setQuranAnalyticsExpanded(false);setProfileSlideOpen(false);setWelcomeActive(false);
  setAnswerFailure("");setFreeLimitReached(false);setRevisionPending(false);setThinking(true);setPresentationQuestion("Private file");
  const turn=conversation.beginPrivateAttachment(message);
  const token=++requestSequence.current,privateVisual=createPrivateVisualRequest(owner,media);
  const submission=createPrivateVisualSubmission(signal,()=>{
   privateVisual.cancel();
   if(requestSequence.current!==token||!conversation.current(turn)||currentRequest.current?.token!==token)return;
   conversation.cancel();
   setRequest(null);
   setThinking(false);setRevisionPending(false);setPresentationQuestion("");setAnswerFailure("");
  });
  setRequest({query:"Private file",voiceContext:message,mode:"chat",turn,privateVisual,privateVisualSubmission:submission,token});
  return submission.result;
 };
 const runQuestion=(text:string,mode:"search"|"hudhud"|"chat",displayTopic="")=>{
  if(historyDraftMode&&mode!=="search"&&/^(?:hud\s*hud[, ]+)?(?:erase|clear|delete)(?: it| (?:the |this )?(?:query|suggestion|draft))[.!?]*$/i.test(text.trim())){historySuggestion.current=false;setManualDraft("");setSearch("");setLiveTranscript("");return}
  historySuggestion.current=false;setHistoryDraftMode(false);setRestoredChat(null);
  const storiesCommand=canOpenStories?parseStoriesHomeCharacter(text):null;
  if(storiesCommand?.kind==="return"&&(storiesSelection||storiesLookup.current||storiesNotice)){
   clearStoriesSelection();setSearch("");setManualDraft("");setLiveTranscript("");return;
  }
  if(storiesCommand&&storiesCommand.kind!=="return"&&member?.id){void showStoriesCharacter(storiesCommand,member.id);return}
  if(storiesLookup.current||storiesNotice||storiesSelection?.mode==="show")clearStoriesSelection();
  const storiesLaunch=parseStoriesLaunch(text);
  if(storiesLaunch){
   if(canOpenStories&&openStories(storiesLaunch))return;
   setSearch("");setManualDraft("");setLiveTranscript("");
   showVisualConfirmation(GUEST_MAINTENANCE?"Stories is temporarily unavailable during account maintenance.":"Sign in to open your private Stories studio.");return;
  }
  if(parseParallelResearch(text)&&fusionPort.current?.(text)){setSearch("");setManualDraft("");setLiveTranscript("");return}
  if(hudHudProfileSlideIntent(text)){
   inPlace.cancel();stopAudio();stopRecognition();
   setProfileSlideOpen(true);setComposerOpen(false);setManualDraft("");setSearch("");setLiveTranscript("");
   setShopSubject("");setRequest(null);setCardReply(null);setHomeStoryboard(null);
   setCreatedImage(null);setThinking(false);setAnswerFailure("");return;
  }
  if(profileSlideOpen){setProfileSlideOpen(false);clearHomeProfileMarker()}
  if(answerCurrent(text))return;
  inPlace.cancel();
  if((nasaCommand(text)||interfaceAction(text))&&fusionPort.current?.(text)){setSearch("");setManualDraft("");setLiveTranscript("");return}
  if(mode==="search"||!micEnabledByTap.current||!autoMicEnabled||!continuousVoiceEnabled()){
   if(text.trim())disarmMic();
  }
  if(mode==="search")timing.clear();
  if(hudHudLiveColorCue(text)&&fusionPort.current?.(text)){
   setSearch("");setManualDraft("");setLiveTranscript("");return;
  }
  pendingVisualConfirmation.current=null;setVisualConfirmation("");setVisualConfirmationChar(-1);
  let original=text.trim().slice(0,1800);
  if(mode==="search")setManualDraft("");
  const intent=conversation.classify(original);
  if(intent.reset){closeQuranPresentation();return}
  if(fusionPort.current?.(original)){setSearch("");setLiveTranscript("");return}
  if((quranReaderOpen||quranAnalytics)&&hudHudQuranCloseIntent(original)){
   closeQuranPresentation();return; // local exit; never a paid search
  }
  // One-turn answer to HudHud's last actual question: an affirmative runs
  // the previously offered action, not a meaningless "yes" search.
  const followup=hudHudResolveOfferedFollowup(pendingAssistantOffer.current,original);
  if(followup.kind==="clarify"){showVisualConfirmation(followup.reply);return}
  if(followup.kind==="submit"&&pendingAssistantOffer.current?.kind!=="explain"){
   pendingAssistantOffer.current=null;original=followup.query;mode="hudhud";displayTopic="";
  }else if(followup.kind==="decline"){
   pendingAssistantOffer.current=null;
   stopAudio();setSearch("");setLiveTranscript("");setThinking(false);
   setAnswerFailure("");
   const decline:HudHudLine={role:"assistant",content:followup.reply};
   conversation.complete(conversation.begin(original,true),decline.content);
   setRequest(null);setCardReply(decline);setHomeStoryboard(null);homeImageReply.current=null;
   if(voiceOnRef.current)say(followup.reply);
   return;
  }else if(followup.kind==="new-turn")pendingAssistantOffer.current=null;
  if(intent.chat&&original===text.trim())mode="chat";
  if(original)landingVoiceInterrupted.current=true;
  if(original){setWelcomeActive(false);if(welcomeClear.current!==null){clearTimeout(welcomeClear.current);welcomeClear.current=null}}
  if(!original)return;
  const shopping=mode!=="chat"&&!freeLimitReached&&hudHudShoppingIntent(original);
  if(shopping){
   requestSequence.current++;closeQuranPresentation();setCreatedImage(null);
   setHomeWebResults(null);setCompletedPresentation(null);setRevisionPending(false);
   if(hudHudReleaseIntroForAnswer(original,voiceOnRef.current)){
    soundIntroGate.current=false;setAudioIntroPhase("hidden");
   }
   setShopSubject(shopping);userInput.current?.blur();setFocused(false);return;
  }
  setShopSubject("");
  // Launch 1Muslim Games locally for explicit HudHud commands only; avoid a
  // paid AI/search call and retain current Search, Command Center and pricing.
  if(isHudHudGameLaunchRequest(original)){
   stopAudio();setSearch("");setLiveTranscript("");setThinking(false);
   setAnswerFailure("");setFreeLimitReached(false);
   setRequest(null);setCardReply(null);setHomeStoryboard(null);
   userInput.current?.blur();setFocused(false);
   launchHudHudGame();return;
  }
  setAnswerFailure("");setFreeLimitReached(false);
  // A deliberate explanation request must NOT inherit the first-visit
  // welcome/intro mute gate after a user actively spoke or submitted it.
  // Honor an explicit Voice OFF preference; iOS audio restrictions still
  // surface the existing "Tap to hear" affordance if playback is blocked.
  if(hudHudReleaseIntroForAnswer(original,voiceOnRef.current)){
   soundIntroGate.current=false;
   setAudioIntroPhase("hidden");
  }
  // A bare Yes follows the actual previous subject, never a loosely worded
  // answer that accidentally asks for "savannas" instead of Savannah cats.
  const question=mode==="chat"?original:hudHudPhotoFollowup(original,presentationQuestion,cardReply?.content||"")||original;
  if(hudHudQuranAnalyticsIntent(question)){
   stopAudio();requestSequence.current++;
   homeImageReply.current=null;setHomeStoryboard(null);setCardReply(null);
   setGalleryReplyImages([]);setHomeWebResults(null);setClosingIllustration(null);
   setCreatedImage(null);setRequest(null);setThinking(false);setRevisionPending(false);
   setAnswerFailure("");setFreeLimitReached(false);setQuranAnalytics(true);setQuranAnalyticsExpanded(false);
   setPresentationQuestion(question);setSearch("");setLiveTranscript("");
   userInput.current?.blur();setFocused(false);
   if(voiceOnRef.current)say("Here is your Qur’an Journey. Swipe through your reading analytics.");
   return;
  }
  setQuranAnalytics(false);setQuranAnalyticsExpanded(false);
  const greeting=hudHudQuickGreeting(question);
  if(greeting){
   stopAudio();setThinking(false);setAnswerFailure("");setRequest(null);
   setCreatedImage(null);setClosingIllustration(null);setRevisionPending(false);
   setManualDraft("");userInput.current?.blur();setFocused(false);
   setHomeWebResults(null);setGalleryReplyImages([]);setHomeStoryboard(null);
   conversation.complete(conversation.begin(question,true),greeting);
   homeImageReply.current=null;setCardReply({role:"assistant",content:greeting,...(hudHudLocalIdentityReply(greeting)?{homeVisual:"identity" as const}:{})});
   setPresentationQuestion("");setSearch("");setLiveTranscript("");
   timing.textReady();
   if(voiceOnRef.current)say(greeting,undefined,undefined,false,undefined,timing.output("answer"));
   return;
  }
  const globalDirective=hudhudAuthority.mode==="director"?parseHudHudDirectorDirective(question):null;
  if(globalDirective){
   stopRecognition();stopAudio();setSearch("");userInput.current?.blur();
   router.push("/admin/hudhud-director?draft="+encodeURIComponent(globalDirective));
   return;
  }
  if(handleLanguageSwitch(question))return;
  const requestedStyle=hudHudExplicitStyle(question);
  if(requestedStyle){
   stopRecognition();stopAudio();setSearch("");userInput.current?.blur();setFocused(false);
   setThinking(true);setVoiceError("");
   void (async()=>{
    try{
     const res=await fetch("/api/hudhud/context",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"set-style",style:requestedStyle})});
     const saved=await res.json();
     if(!res.ok||!saved.saved)throw Error(saved.error||"Could not save your preference");
     const answer="Got it. I'll use a "+requestedStyle+" style with you. You can change this in HudHud Settings.";
     const line:HudHudLine={role:"assistant",content:answer};
     setCardReply(line);playHomeImageStory(line,0);
    }catch(e){setVoiceError(e instanceof Error?e.message:"Could not update style")}
    finally{setThinking(false)}
   })();
   return;
  }
  const imageRequest=pulseCommand(question)==="/pulse?compose=1"?null:hudHudExplicitImageRequest(question);
  if(imageRequest){
   studioMicPausedBefore.current=paused;setPaused(true);
   stopRecognition();stopAudio();setHomeStoryboard(null);homeImageReply.current=null;
   setCardReply(null);setRequest(null);setGalleryReplyImages([]);
   userInput.current?.blur();setFocused(false);setSearch("");
   setImageStudioPrompt(imageRequest.prompt);
   return;
  }
  setCreatedImage(null);
  setGalleryReplyImages([]);
  const action=parseHudHudLocalAction(question);
  if(action?.kind==="navigate"){
   stopRecognition();stopAudio();setHomeStoryboard(null);homeImageReply.current=null;
   userInput.current?.blur();setFocused(false);setSearch("");setVoiceError("");
   try{sessionStorage.setItem("1muslim:hudhud:return","/search")}catch{}
   if(action.href==="/pulse?compose=1"&&stagePulseHandoff(question,true)){
    const before=paused;setPaused(true);window.addEventListener("1muslim:pulse-closed",()=>setPaused(before),{once:true});return;
   }
   router.push(action.href);return;
  }
  // Review an already-spoken point locally without creating a new paid AI
  // turn; spoken commands use the same runQuestion handler as typed input.
  const pointCommand=parseHudHudPointCommand(question);
  const previous=homeImageReply.current;
  if(pointCommand&&previous){
   const scenes=buildHudHudStoryboard(previous.line);
   const at=hudHudReviewSceneIndex(scenes,homeStoryboard?.sceneIndex??0,pointCommand);
   if(at!==null){
    stopRecognition();stopAudio();userInput.current?.blur();setFocused(false);setSearch("");
    playHomeImageStory(previous.line,previous.index,at);return;
   }
  }
  // Preserve the newer public source-matched visible-scene answer path.
  const shown=hudHudAnswerVisibleScene(question);
  if(shown){
   stopAudio();setThinking(false);setRevisionPending(false);
   setRequest(null);setHomeWebResults(null);setCreatedImage(null);
   userInput.current?.blur();setFocused(false);setSearch("");
   setPresentationQuestion(question);setAnswerFailure("");
   const images=shown.photo?[{title:shown.photo.title,
    imageUrl:shown.photo.imageUrl,thumbnailUrl:shown.photo.imageUrl,
    pageUrl:shown.photo.pageUrl,source:shown.photo.source}]:[];
   const reply:HudHudLine={role:"assistant",content:shown.answer,images,homeVisual:shown.photo?"reference":"unavailable"};
   conversation.complete(conversation.begin(question,mode==="chat"),reply.content);
   setCardReply(reply);setGalleryReplyImages(images);
   if(buildHudHudStoryboard(reply).length)playHomeImageStory(reply,0);
   else if(voiceOnRef.current)say(shown.answer);
   return;
  }
  // Safe, explicit photo follow-ups are visual even when the generic speech
  // planner classified their pronoun as conversational chat.
  if(conversation.classify(question).photoResolution)mode=mode==="search"?"search":"hudhud";
  else if(hudHudVoiceSettledPlan(question).kind==="chat")mode="chat";
  const revising=hudHudRevisionIntent(question)&&Boolean(cardReply);
  setRevisionPending(revising);
  stopAudio();
  // Only a revision belongs to the old answer. New searches must never
  // inherit a finished frame, even while the next provider is still loading.
  if(!revising){
   homeImageReply.current=null;setHomeStoryboard(null);setCardReply(null);
   setGalleryReplyImages([]);setClosingIllustration(null);setHomeWebResults(null);
  }
  // Keep the full committed query in request; clear the input for the next turn.
  userInput.current?.blur();setFocused(false);setSearch("");
  setVoiceError("");setThinking(true);
  // The panes stay mounted while the new topic is prefetched.
  // Fetch the independent web results while HudHud presents the Home answer.
  // They are reused if the member opens the full search results view.
  if(action?.kind==="my-avatar"){
   // Answer from the signed-in user's profile, never from generic photos or
   // a paid AI request. The shared stage can open Avatars directly on tap.
   setRequest({query:question,mode:"profile-avatar",token:++requestSequence.current});
   return;
  }
  const turn=conversation.begin(question,mode==="chat");
  const resolvedPhoto=homePhotoRequest(turn);
  const shortQuery=resolvedPhoto||(turn.photoReference?question:displayTopic.trim().slice(0,90)||question);
  const cue=displayTopic&&mode==="hudhud"&&voiceOnRef.current&&!soundIntroGate.current?
   timing.cue(actAcknowledgment(actTopic(question))):"";
  if(cue&&!userSpeaking.current&&!document.hidden){
   voiceAckSent.current=true;lastSpokenText.current=cue;setVoiceAckWord(cue);
   voicePlayer.current??=createHudHudAiVoicePlayer({allowNativeFallback:true});
   void voicePlayer.current.play(cue,undefined,{onOutput:timing.output("ack")});
  }
  if(mode!=="chat"&&!turn.photoReference)void prefetchMemberResults(shortQuery);
  setRequest({query:shortQuery,voiceContext:resolvedPhoto||(displayTopic&&!turn.photoReference?question:undefined),
   mode,turn,token:++requestSequence.current});
 };
 /** Pause/resume the real audio engine at its current sample or media time;
  * never restart the narration from the beginning for a normal card tap. */
 const toggleHomeStory=()=>{
  inPlace.cancel();
  if(!homeImageReply.current||!homeStoryboard)return;
  if(storyPausedRef.current){
   storyPausedRef.current=false;setStoryPaused(false);
   const wake=storyResumeGate.current;storyResumeGate.current=null;wake?.();
   void voicePlayer.current?.resume();
   setHomeStoryboard(current=>current?{...current,playing:true}:current);
   setSpeaking(true);return;
  }
  if(homeStoryboard.playing){
   storyPausedRef.current=true;setStoryPaused(true);
   voicePlayer.current?.pause();setSpeaking(false);
   setHomeStoryboard(current=>current?{...current,playing:false}:current);
   return;
  }
  // A completed slideshow begins at the selected slide when tapped again.
  const last=homeImageReply.current;
  playHomeImageStory(last.line,last.index,homeStoryboard.sceneIndex);
 };
 /** The current Home and fullscreen assistant use identical source-grounded
  * narrated scenes. Sound-off mode keeps each scene readable. */
 const playHomeImageStory=(line:HudHudLine,index:number,startAt=0)=>{
  const scenes=buildHudHudStoryboard(line);
  if(!scenes.length)return;
  const first=Math.max(0,Math.min(scenes.length-1,startAt));
  homeImageReply.current={line,index};
  lastSpokenText.current=scenes[first]?.narration||"";
  stopRecognition();stopAudio();
  const epoch=++audioEpoch.current;
  const target={sessionId:"profile-search",index};
  setHomeStoryboard({...target,sceneIndex:first,activeChar:-1,playing:true});
  setVoiceNeedsTap(false);
  speechActive.current=true;
  let audible=voiceOnRef.current&&!soundIntroGate.current;
  if(audible)setSpeechPending(true);
  const awaitUnpaused=()=>storyPausedRef.current?new Promise<void>(resolve=>{storyResumeGate.current=resolve}):Promise.resolve();
  const wait=async(ms:number)=>{
   let left=ms;
   while(left>0&&epoch===audioEpoch.current){
    await awaitUnpaused();
    if(epoch!==audioEpoch.current)return;
    const slice=Math.min(left,160),start=performance.now();
    await new Promise<void>(resolve=>{
     const timer=window.setTimeout(()=>{homeSceneWait.current=null;resolve()},slice);
     homeSceneWait.current=()=>{clearTimeout(timer);homeSceneWait.current=null;resolve()};
    });
    left-=Math.max(0,performance.now()-start);
   }
  };
  void (async()=>{
   if(line.homeVisual==="photo"){
    const result=await waitForHomePhoto(line,()=>epoch===audioEpoch.current);
    if(result==="cancelled"||epoch!==audioEpoch.current)return;
    if(result==="failed"){
     const failed=photoFailure();setCardReply(failed);setGalleryReplyImages([]);
     playHomeImageStory(failed,index);return;
    }
    await awaitUnpaused();
    if(epoch!==audioEpoch.current)return;
   }
   // One continuous voice clip for a concise multi-scene story.
   // Images/typed words switch at exact offsets, not separate TTS requests.
   // Falls back to the existing per-scene player for long stories.
   const continuous=audible?hudHudContinuousStory(scenes,first):null;
   let completedNormally=true;
   if(continuous){
    lastSpokenText.current=continuous.text;
    const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
    let nativeBoundary=false;
    const update=(char:number)=>{
     if(epoch!==audioEpoch.current||storyPausedRef.current)return;
     const step=hudHudStoryVoicePosition(continuous.beats,char);
     setHomeStoryboard({...target,sceneIndex:step.sceneIndex,activeChar:step.activeChar,playing:true});
    };
    const played=await player.play(continuous.text,()=>{
     if(epoch!==audioEpoch.current)return;
     setSpeechPending(false);setSpeaking(true);
    },{
     onOutput:timing.output("answer"),
     onBoundary:char=>{nativeBoundary=true;update(char);yieldWhenSentenceEnds(continuous.text,char)},
     onProgress:(elapsed,duration)=>{
      if(!nativeBoundary){
       const char=approximateStoryWordChar(continuous.text,elapsed,duration);
       update(char);yieldWhenSentenceEnds(continuous.text,char);
      }
     }
    });
    if(epoch!==audioEpoch.current)return;
    if(voiceYieldingRef.current)return; // Real mic speech is not a TTS failure.
    if(flushQueuedVoice())return;
    await awaitUnpaused();
    if(epoch!==audioEpoch.current)return;
    const last=continuous.beats.at(-1);
    if(last){
     setHomeStoryboard({...target,sceneIndex:last.index,activeChar:last.end-last.start,playing:true});
     await wait(260);
    }
    if(!played&&voiceOnRef.current&&!soundIntroGate.current){
     completedNormally=false;
     setVoiceNeedsTap(true);setVoiceError("HudHud audio did not start. Tap Play on this slide to retry.");
    }
    setSpeaking(false);setSpeechPending(false);
   }else for(let sceneIndex=first;sceneIndex<scenes.length;sceneIndex++){
    await awaitUnpaused();
    if(epoch!==audioEpoch.current||document.hidden)return;
    const scene=scenes[sceneIndex];
    setHomeStoryboard({...target,sceneIndex,activeChar:-1,playing:true});
    // A photo can expand silently. Never send empty text to TTS and never
    // play a whoosh over a deliberately quiet listening handoff.
    if(!scene.narration.trim()){
     setSpeechPending(false);
     await wait(storySceneHoldMs(scene));
     continue;
    }
    if(audible){
     setSpeechPending(true);
     const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
     await awaitUnpaused();
     if(epoch!==audioEpoch.current||document.hidden)return;
     let nativeBoundary=false;
     const played=await player.play(scene.narration,()=>{
      if(epoch!==audioEpoch.current)return;
      setSpeechPending(false);setSpeaking(true);
     },{
      onOutput:timing.output("answer"),
      onBoundary:char=>{
       if(epoch!==audioEpoch.current||storyPausedRef.current)return;
       nativeBoundary=true;setHomeStoryboard({...target,sceneIndex,activeChar:char,playing:true});
       yieldWhenSentenceEnds(scene.narration,char);
      },
      onProgress:(elapsed,duration)=>{
       if(epoch!==audioEpoch.current||nativeBoundary||storyPausedRef.current)return;
       const char=approximateStoryWordChar(scene.narration,elapsed,duration);
       setHomeStoryboard({...target,sceneIndex,activeChar:char,playing:true});
       yieldWhenSentenceEnds(scene.narration,char);
      }
     });
     if(epoch!==audioEpoch.current)return;
     if(voiceYieldingRef.current)return; // Never continue a scene over captured words.
     if(flushQueuedVoice())return;
     await awaitUnpaused();
     if(epoch!==audioEpoch.current)return;
     // The final word remains highlighted before the next slide replaces it.
     if(played){
      setHomeStoryboard({...target,sceneIndex,activeChar:scene.narration.length,playing:true});
      await wait(220); // Let the last highlighted word settle before the transition.
      if(epoch!==audioEpoch.current)return;
     }
     setSpeaking(false);
     if(!played){
      // Never appear to be narrating through silent slides after a voice
      // transport fails. Keep this point selected for manual Play/Retry.
      audible=false;setSpeechPending(false);setSpeaking(false);
      setHomeStoryboard({...target,sceneIndex,activeChar:-1,playing:false});
      speechActive.current=false;
      if(voiceOnRef.current&&!soundIntroGate.current){setVoiceNeedsTap(true);setVoiceError("HudHud audio did not start. Tap Play on this slide to retry.");}
      return;
     }
    }
    if(!audible){
     setSpeechPending(false);
     await wait(storySceneHoldMs(scene));
    }
   }
   if(epoch!==audioEpoch.current)return;
   setHomeStoryboard({...target,sceneIndex:scenes.length-1,activeChar:-1,playing:false});
   if(completedNormally)setCompletedPresentation({line,at:Date.now()});
   speechActive.current=false;setSpeaking(false);setSpeechPending(false);
   setMicCooldown(true);
   resumeTimer.current=setTimeout(()=>setMicCooldown(false),1400);
  })();
 };
 const retryLastVoice=()=>{
  if(!voiceOnRef.current||!lastSpokenText.current)return;
  const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));player.prime();
  if(homeImageReply.current){
   playHomeImageStory(homeImageReply.current.line,homeImageReply.current.index,homeStoryboard?.sceneIndex??0);
  }else say(lastSpokenText.current);
 };
 const onReply=(answer:string,line:HudHudLine,index:number,access?:{freeLimitReached:boolean})=>{
  if(request?.turn&&!conversation.current(request.turn))return;
  setAnswerFailure("");setFreeLimitReached(access?.freeLimitReached===true);
  // Every completed user answer gets a fresh chance to speak after the
  // first-visit greeting; Voice OFF and photo-only requests stay quiet.
  if(hudHudReleaseIntroForAnswer(request?.query||"",voiceOnRef.current)){
   soundIntroGate.current=false;setAudioIntroPhase("hidden");
  }
  setRevisionPending(false);setThinking(false);setPresentationQuestion(request?.query||"");
  // Only the last completed answer can offer an action, and it expires.
  const prior=request?.voiceContext||request?.query||"";
  const clarification=request?.turn?.photoResolution?.kind==="clarify"?request.turn.photoResolution.question:null;
  if(request?.mode!=="chat")line=homeReply(request?.query||prior,clarification?{...line,content:clarification}:line);
  answer=line.content;
  if(request?.turn)conversation.complete(request.turn,answer,Date.now(),line);
  if(request?.mode!=="chat"){
   if(request?.turn?.photoReference&&!homePhotoRequest(request.turn))pendingAssistantOffer.current=null;
   else pendingAssistantOffer.current=hudHudOfferedFollowup(prior,answer,hudHudImageSubject(prior,answer)||"");
  }
  const chatVisualSubject=request?.mode==="chat"&&!request.privateVisual&&member?.id&&!access?.freeLimitReached?hudHudConversationVisualSubject(request.query):"";
  conversationVisual.current=chatVisualSubject?{line,session:"member-"+member?.id+"-"+(request?.token??0),subject:chatVisualSubject}:null;
  setClosingIllustration(null);setCardReply(line);
  setGalleryReplyImages(request?.privateVisual?[]:hudHudProphetVisual(request?.query||"",answer)?[]:Array.isArray(line.images)?line.images:[]);
  if(request?.privateVisual){homeImageReply.current=null;setHomeStoryboard(null);return} // No automatic private-answer TTS or image discovery.
  // A single TTS/storyboard controls both the image and spoken words.
  if(buildHudHudStoryboard(line).length)playHomeImageStory(line,index);
  else{
   homeImageReply.current=null;setHomeStoryboard(null);
   if(voiceOnRef.current)say(answer);
  }
 };
 const onAnswerError=(error:string,question:string,access?:{freeLimitReached:boolean})=>{
  const exhausted=access?.freeLimitReached===true;
  const reason=error.trim()||"HudHud's explanation is unavailable right now.";
  // A verified tier exhaustion is a membership message; don't show
  // the generic retry error or narrate a provider failure over the offer.
  setFreeLimitReached(exhausted);
  setAnswerFailure(exhausted?"":reason);
  setThinking(false);setRevisionPending(false);
  if(exhausted){
   if(voiceOnRef.current){
    soundIntroGate.current=false;setAudioIntroPhase("hidden");
    say(reason);
   }
   return;
  }
  if(request?.mode!=="chat"&&imageQueryFromHudHud(question)&&/couldn't complete that answer/i.test(reason)){
   const local=homeReply(question,{role:"assistant",content:"",images:[]});
   if(local.homeVisual==="photo"){
    if(request?.turn)conversation.complete(request.turn,local.content);
    setAnswerFailure("");setCardReply(local);playHomeImageStory(local,0);return;
   }
  }
  // Don't leave a completely empty Command Center after a recognized
  // explanation. Narrate an honest retry notice, never an invented answer.
  if(hudHudExplanationPrompt(question)&&voiceOnRef.current){
   soundIntroGate.current=false;setAudioIntroPhase("hidden");
   say("I heard your question, but I couldn't retrieve the explanation right now. Please try again.");
  }
 };
 const onSettled=()=>{setThinking(false);setRevisionPending(false)};
 // One browser recognizer lives for the whole consented foreground session.
 // Its callbacks route via refs instead of capturing the first render.
 const showVisualConfirmation=(prompt:string)=>{
  inPlace.cancel();
  setVisualConfirmation(prompt);
  setVisualConfirmationChar(prompt?0:-1);
  if(!prompt)return;
  if(!voiceOnRef.current||soundIntroGate.current){setVisualConfirmationChar(prompt.length);return}
  // Existing consented voice player remains the only speaker.
  say(prompt,()=>setVisualConfirmationChar(prompt.length),
   (elapsed,duration)=>setVisualConfirmationChar(approximateStoryWordChar(prompt,elapsed,duration)));
 };
 liveVoiceSubmit.current=(words,mode,topic)=>{
  if(hudHudOrbMovementIntent(words)&&answerCurrent(words))return;
  if(conversation.acceptVoice(words))runQuestion(words,mode,topic);
 };
 const conversationTurn=(words:string)=>!!hudHudOrbMovementIntent(words)||!pendingSearchReview.current&&!pendingVisualConfirmation.current&&
  conversation.classify(words).settle;
 const liveVoiceTopic=useRef("");
 liveVoiceTopic.current=presentationQuestion||request?.query||"";
 const startRecognition=(fromTap=false)=>{
  if(!micEnabledByTap.current||recognition.current||document.hidden||(!fromTap&&paused)||(!fromTap&&!autoMicEnabled))return;
  const host=window as SpeechWindow;
  const Voice=host.SpeechRecognition||host.webkitSpeechRecognition;
  if(!Voice){setMicPermission("unsupported");setVoiceError("Voice recognition is unavailable here. You can type.");return}
  try{
   const rec=new Voice();
   const routeWritingSpeech=createWritingSpeechRouter();
   let finalChunk=false;
   let spoken="",consumed="",pendingRecognizedDraft="";
   let carried=unfinishedVoice.current;
   let rawCarry=carried?rawTranscript.current:"";
   const voiceStart=performance.now();let lastBackchannel=voiceStart;
   rec.lang=hudHudRecognitionLang();rec.interimResults=true;rec.continuous=true;
   // A queued Web Speech recognizer can silently stall on iPhone without
   // firing onstart, onerror or onend. Release that abandoned instance so a
   // fresh user gesture can retry; never announce a microphone as live early.
   let nativeStarted=false;
   let launchTimeout:number|null=null;
   const clearLaunchTimeout=()=>{
    if(launchTimeout!==null){window.clearTimeout(launchTimeout);launchTimeout=null;}
   };
   rec.onstart=()=>{
    if(recognition.current!==rec)return;
    nativeStarted=true;clearLaunchTimeout();
    setListening(true);setMicPermission("granted");setVoiceError("");
   };
   const endpoint=acousticTurn(timing);
   rec.onspeechstart=()=>{
    if(recognition.current!==rec||greetingGuard.current.active)return;
    endpoint.start();
    if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
    if(!visualSpeech.current&&routeWritingSpeech.begin(composerOpenRef.current)){
     spoken="";pendingRecognizedDraft="";unfinishedVoice.current=carried=rawCarry="";rawTranscript.current="";
     speechTranscribing.current=false;setLiveTranscript("");
    }
    if(recognition.current===rec&&!greetingGuard.current.active)window.dispatchEvent(new Event("1muslim:hudhud:user-sound-start"));
   };
   rec.onspeechend=()=>{
    if(recognition.current===rec&&!greetingGuard.current.active)endpoint.end();
    if(recognition.current===rec&&!greetingGuard.current.active)window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
   };
   const rememberRecognized=()=>{
    const raw=rawTranscript.current||spoken.trim();
    rememberHeard(raw,"voice");
   };
   const fastLocalTurn=(words:string)=>!speechActive.current&&!greetingGuard.current.active&&!storyPausedRef.current&&!composerOpenRef.current&&!visualSpeech.current&&!pendingSearchReview.current&&!pendingVisualConfirmation.current&&!pendingAssistantOffer.current&&!quranReaderOpen&&!quranAnalytics&&shortLocalVoiceTurn(words);
   const finishRecognized=()=>{
    const raw=normalizeSpokenHudHudQuestion(spoken.trim());
    if(!raw)return;
    carried=rawCarry="";
    if(fastLocalTurn(raw)){
     unfinishedVoice.current=pendingRecognizedDraft="";setLiveTranscript("");speechTranscribing.current=false;
     rememberRecognized();setSearch("");triggerSubmitPulse();
     liveVoiceSubmit.current(raw,"chat");return;
    }
    if(conversationTurn(raw)){
     unfinishedVoice.current=pendingRecognizedDraft="";setLiveTranscript("");speechTranscribing.current=false;
     rememberRecognized();setSearch("");triggerSubmitPulse();
     liveVoiceSubmit.current(raw,"chat");return;
    }
    if(fusionIntent(raw)||hudHudQuranAnalyticsIntent(raw)){
     unfinishedVoice.current="";setLiveTranscript("");rememberRecognized();
     liveVoiceSubmit.current(raw,"hudhud");return;
    }
   if(quranReaderOpen&&hudHudQuranCloseIntent(raw)){
    unfinishedVoice.current="";setLiveTranscript("");setSearch("");
    window.dispatchEvent(new Event("1muslim:hudhud:voice-finish-presentation"));return;
   }
    if(handleLanguageSwitch(raw)){spoken="";return;}
    // An explicit "submit this" commits the current in-memory draft, not
    // those two literal words. Never resubmit a previously completed query.
    const pending=hudHudVoiceCommitPending(raw,pendingRecognizedDraft);
    if(pending){
     pendingRecognizedDraft="";
     setLiveTranscript("");speechTranscribing.current=false;
     rememberHeard(pending,"voice");
     setSearch(pending);triggerSubmitPulse();
     window.setTimeout(()=>liveVoiceSubmit.current(pending,"hudhud"),0);
     return;
    }
    if(pendingVisualConfirmation.current){
     const resolved=hudHudVisualConfirmationFollowup(pendingVisualConfirmation.current,raw);
     if(resolved.kind==="await"){setLiveTranscript("");return}
     pendingVisualConfirmation.current=null;setVisualConfirmation("");setVisualConfirmationChar(-1);
     if(resolved.kind==="submit"){
      unfinishedVoice.current="";setLiveTranscript("");speechTranscribing.current=false;
      rememberRecognized();setSearch(resolved.query);
      window.setTimeout(()=>liveVoiceSubmit.current(resolved.query,"hudhud",resolved.query),80);
      return;
     }
     if(resolved.kind==="cancel"){
      unfinishedVoice.current="";setLiveTranscript("");speechTranscribing.current=false;
      setSearch("");return;
     }
    }
    // A compact recognized subject is an actionable Search suggestion, not
    // a dead-end in the pill. The existing green-arrow request path owns send.
    // While uncertain, ask once; a yes submits and a no clears immediately.
    const review=hudHudVoiceSearchReview(raw,pendingSearchReview.current,searchHabit.current);
    if(review.kind==="clear"){
     pendingSearchReview.current="";unfinishedVoice.current="";
     setLiveTranscript("");speechTranscribing.current=false;setSearch("");
     setVisualConfirmation("");setVisualConfirmationChar(-1);
     noteSearchChoice("decline");showVisualConfirmation("Okay, cleared. What should I search for instead?");
     return;
    }
    if(review.kind==="confirm"){
     pendingSearchReview.current=review.query;unfinishedVoice.current="";
     setLiveTranscript("");speechTranscribing.current=false;
     rememberRecognized();setSearch(review.query);
     showVisualConfirmation(hudHudSearchReviewPrompt(review.query));
     return;
    }
    if(review.kind==="submit"){
     const query=review.query;
     if(review.confirmed)noteSearchChoice("confirm");
     pendingSearchReview.current="";unfinishedVoice.current="";
     setVisualConfirmation("");setVisualConfirmationChar(-1);
     setLiveTranscript("");speechTranscribing.current=false;
     rememberRecognized();setSearch(hudHudVoiceLiveDraft(query));
     triggerSubmitPulse();
     const resolvedTopic=actSearchTopic(query);
     window.setTimeout(()=>{
      if(resolvedTopic)liveVoiceSubmit.current(query,"hudhud",resolvedTopic);
      else liveVoiceSubmit.current(query,"hudhud");
     },80);
     return;
    }
    if(review.dismissPending){
     pendingSearchReview.current="";
     setVisualConfirmation("");setVisualConfirmationChar(-1);
    }
    // Reply words are commands ONLY while an actual assistant offer is pending.
    // Interpret them from completed speech rather than a topic-only planner.
    if(pendingAssistantOffer.current&&hudHudChoiceReply(raw)){
     unfinishedVoice.current="";setLiveTranscript("");speechTranscribing.current=false;
     rememberRecognized();setSearch("");triggerSubmitPulse();
     window.setTimeout(()=>liveVoiceSubmit.current(raw,"hudhud"),80);
     return;
    }
    const proposed=hudHudVisualConfirmationProposal(raw);
    if(proposed){
     pendingVisualConfirmation.current=proposed;
     unfinishedVoice.current="";setLiveTranscript("");speechTranscribing.current=false;
     rememberRecognized();setSearch("");
     showVisualConfirmation(proposed.prompt);
     return; // Wait for explicit Yes, no automatic image request.
    }
    const smart=hudHudVoiceSettledPlan(raw);
    const decision=hudHudSpeechDecision(raw);
    if(smart.kind==="wait"&&decision.kind!=="end"&&decision.kind!=="pause"&&decision.kind!=="slide"){
     unfinishedVoice.current=raw;
     return; // The thought is still open: keep listening, no paid request.
    }
    unfinishedVoice.current="";
    setLiveTranscript("");speechTranscribing.current=false;
    if(decision.kind==="idle"&&!smart.autoSubmit)return;
    pendingRecognizedDraft="";
    if(decision.kind==="end"){
     stopAudio();setLiveTranscript("");setSearch("");
     window.dispatchEvent(new Event("1muslim:hudhud:voice-finish-presentation"));
     return;
    }
    if(decision.kind==="pause"){stopAudio();setSearch("");return}
    if(decision.kind==="slide"){moveHomeSlide(decision.step);setSearch("");return}
    const followed=hudHudResolveSpokenFollowup(raw,liveVoiceTopic.current);
    const route=hudHudSpeechDecision(followed);
    const question=(smart.autoSubmit?smart.context:
     decision.kind==="chat"?decision.query:
     route.kind==="search"||route.kind==="chat"?route.query:decision.query).trim();
    if(!question)return;
    rememberRecognized();
    // One concise search pill, while the entire user request goes to HudHud.
    const mode=smart.autoSubmit?(smart.kind==="chat"?"chat":"hudhud"):
     decision.kind==="chat"?"chat":"hudhud";
    const topic=mode==="chat"?"":actSearchTopic(question)||smart.topic;
    setSearch(topic||hudHudVoiceLiveDraft(question));
    if(speechActive.current&&hudHudVoiceFloorAction(raw)==="finish-sentence"){
     queuedVoiceTurn.current={question,mode};return;
    }
    triggerSubmitPulse();
    window.setTimeout(()=>liveVoiceSubmit.current(question,mode,topic),80);
   };
   // Safari may end a recognition chunk in the middle of a long request.
   // Carry its transcript into the next consented recognizer, rather than
   // interpreting the engine's onend callback as end-of-user-speech.
   const deferBrowserChunk=()=>{
    if(!finalChunk)return;
    const snapshot=spoken.trim();
    if(!snapshot)return;
    unfinishedVoice.current=snapshot;
    const plan=hudHudVoiceSettledPlan(snapshot);
    const review=hudHudVoiceSearchReview(snapshot,pendingSearchReview.current,searchHabit.current);
    const local=fastLocalTurn(snapshot);
    if(!local&&!plan.autoSubmit&&review.kind==="pass"&&!conversationTurn(snapshot)&&!(pendingAssistantOffer.current&&hudHudChoiceReply(snapshot)))return;
    if(dictationSilence.current)clearTimeout(dictationSilence.current);
    dictationSilence.current=setTimeout(()=>{
     if(document.hidden||unfinishedVoice.current!==snapshot)return;
     if(local&&(!micEnabledByTap.current||!fastLocalTurn(snapshot)))return;
     finishRecognized();spoken="";
    },local?HUDHUD_LOCAL_VOICE_FALLBACK_MS:plan.silenceMs);
   };
   const isEcho=echoSegments();
   let reviewedSegment=0;
   rec.onresult=event=>{
    if(recognition.current!==rec)return;
    endpoint.update();
    // The same consented recognizer has one consumer. No interim drill text
    // can enter the ordinary search input, conversation history or AI request.
    if(visualSpeech.current&&!routeWritingSpeech.hasLease()){
     if(!nativeStarted){nativeStarted=true;clearLaunchTimeout();setListening(true);setMicPermission("granted")}
     for(let i=reviewedSegment;i<event.results.length;i++){
      const segment=event.results[i];
      if(segment.isFinal)reviewedSegment=i+1;
      const words=segment[0]?.transcript?.trim();
      if(words&&!isEcho(i,words,segment.isFinal))visualSpeech.current?.(words,segment.isFinal);
     }
     return;
    }
    if(!nativeStarted){
     nativeStarted=true;clearLaunchTimeout();
     setListening(true);setMicPermission("granted");setVoiceError("");
    }
    const segments:{text:string;confidence?:number}[]=[];
    const parts:string[]=[];let allFinal=true;
    for(let i=0;i<event.results.length;i++){
     if(isEcho(i,event.results[i][0]?.transcript||"",event.results[i].isFinal))continue;
     segments.push({text:event.results[i][0].transcript,confidence:event.results[i][0].confidence});
     parts.push(event.results[i][0]?.transcript||"");
     if(!event.results[i].isFinal)allFinal=false;
    }
    finalChunk=allFinal;
    const total=parts.join(" ").trim();
    if(!total||consumed===total)return;
    const heard=total.startsWith(consumed)?total.slice(consumed.length).trim():total;
    if(!heard)return;
    if(suppressHudHudGreetingResult(greetingGuard.current,heard)){
     consumed=total;spoken="";unfinishedVoice.current="";
     if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
     return;
    }
    if(speechActive.current&&hudHudSoundsLikeOwnVoice(heard,lastSpokenText.current||""))return;
    // Only the explicitly opted-in editor may change its private draft.
    // Unclaimed speech while the inline canvas is open is discarded, not
    // appended or submitted. An in-flight turn remains scoped through close.
    if(routeWritingSpeech(heard,allFinal,composerOpenRef.current)){
     if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
     spoken="";pendingRecognizedDraft="";unfinishedVoice.current=carried=rawCarry="";rawTranscript.current="";if(allFinal)consumed=total;
     speechTranscribing.current=false;setLiveTranscript("");return;
    }
    if(consumed||!unfinishedVoice.current){carried="";rawCarry=""}
    rawTranscript.current=hudHudVoiceMergeRestart(rawCarry,heard);
    const fresh=finalIntent(correctWakeWord(heard,wakeConfidence(segments,heard)));
    spoken=normalizeSpokenHudHudQuestion(finalIntent(hudHudVoiceMergeRestart(carried,fresh)));
    if(allFinal&&(nasaCommand(spoken)||interfaceAction(spoken))&&fusionPort.current?.(spoken)){
     if(dictationSilence.current)clearTimeout(dictationSilence.current);
     consumed=total;spoken="";unfinishedVoice.current="";speechTranscribing.current=false;
     setLiveTranscript("");setSearch("");return;
    }
    if(allFinal&&cinemaCommand(spoken)&&fusionPort.current?.(spoken)){
     if(dictationSilence.current)clearTimeout(dictationSilence.current);
     consumed=total;spoken="";unfinishedVoice.current="";speechTranscribing.current=false;
     setLiveTranscript("");setSearch("");disarmMic();return;
    }
    if(hudHudLiveColorCue(spoken)){
     if(dictationSilence.current)clearTimeout(dictationSilence.current);
     if(!allFinal)return;
     if(fusionPort.current?.(spoken)){
      consumed=total;spoken="";unfinishedVoice.current="";
      speechTranscribing.current=false;setLiveTranscript("");setSearch("");return;
     }
    }
    landingVoiceInterrupted.current=true;
    inPlace.cancel(); // This branch follows both playback and greeting echo filters.
    if(greetingGuard.current.active){stopAudio();setWelcomeActive(false)}
    speechTranscribing.current=true;setLiveTranscript(spoken);
    if(!storyPausedRef.current&&(speechActive.current||spoken.trim().split(/\s+/).length>=10))yieldVoiceForUser(spoken);
    const smartInterim=hudHudSmartSpeechPlan(spoken);
    // Keep voice drafts internal for confirmation and corrections. Only typed text is editable.
    // No network request happens here; silence/intent still controls commit.
    const correctedPreview=hudHudVoiceLiveDraft(smartInterim.context||spoken);
    if(pendingSearchReview.current&&/^\\s*(?:no|nope|nah|not that)\\b/i.test(spoken))setSearch("");
    else if(pendingSearchReview.current&&/^(?:yes|yeah|yep|correct|okay|ok|sure|go ahead|submit|click)/i.test(spoken))
     setSearch(pendingSearchReview.current);
    else if(actTopic(spoken)||conversation.classify(spoken).chat)setSearch("");
    else setSearch(correctedPreview);
    if(allFinal&&(fusionIntent(spoken)||hudHudQuranAnalyticsIntent(spoken))){consumed=total;finishRecognized();spoken="";return;}
    if(allFinal&&hudHudLanguageCommand(spoken)){consumed=total;finishRecognized();spoken="";return;}
    if(allFinal&&quranReaderOpen&&hudHudQuranCloseIntent(spoken)){
     consumed=total;finishRecognized();spoken="";return;
    }
    const decision=hudHudSpeechDecision(normalizeSpokenHudHudQuestion(fresh));
    if(!allFinal){
     if(dictationSilence.current)clearTimeout(dictationSilence.current);
     return;
    }
    const explicitPending=hudHudVoiceCommitPending(fresh,pendingRecognizedDraft);
    if(explicitPending){consumed=total;finishRecognized();spoken="";return;}
    // Exact first-party turns bypass long search planning, not mic consent.
    if(fastLocalTurn(spoken)){
     const localText=spoken;
     if(dictationSilence.current)clearTimeout(dictationSilence.current);
     const commit=()=>{
      if(recognition.current!==rec||document.hidden||!micEnabledByTap.current||consumed===total||spoken!==localText||!fastLocalTurn(localText))return false;
      if(dictationSilence.current)clearTimeout(dictationSilence.current);
      consumed=total;finishRecognized();spoken="";return true;
     };
     endpoint.final(localText,commit,true);
     dictationSilence.current=setTimeout(commit,HUDHUD_LOCAL_VOICE_FALLBACK_MS);
     return;
    }
    const recognizedDraft=hudHudVoiceSearchQuery(spoken);
    if(recognizedDraft)pendingRecognizedDraft=recognizedDraft;
    // Only explicit stop/wait interrupts TTS; others wait for sentence boundary.
    if(speechActive.current&&hudHudVoiceFloorAction(fresh)==="yield-now")stopAudio();
    if(spoken)window.dispatchEvent(new CustomEvent(HUDHUD_VOICE_INPUT_EVENT,
     {detail:{text:spoken,source:"member-home"}}));
    if(dictationSilence.current)clearTimeout(dictationSilence.current);
    // These commands take effect immediately, with no API request.
    if(decision.kind==="end"||decision.kind==="pause"||decision.kind==="slide"){
     pendingVisualConfirmation.current=null;setVisualConfirmation("");setVisualConfirmationChar(-1);
      unfinishedVoice.current="";
     spoken=normalizeSpokenHudHudQuestion(fresh);
     consumed=total;finishRecognized();spoken="";return;
    }
    const visualTurn=Boolean(pendingVisualConfirmation.current)||Boolean(hudHudVisualConfirmationProposal(spoken));
    const offerTurn=Boolean(pendingAssistantOffer.current&&hudHudChoiceReply(spoken));
    const contextual=conversationTurn(spoken);
    const searchReviewTurn=contextual||hudHudVoiceSearchReview(spoken,pendingSearchReview.current,searchHabit.current).kind!=="pass";
     if(decision.kind==="idle"&&!visualTurn&&!offerTurn&&!searchReviewTurn&&!hudHudVoiceSettledPlan(spoken).autoSubmit)return;
     // Do not speak filler while the person is formulating a long request.
    // Listening and topic classification are silent, including the intro.
    // Final speech recognition often means a clause, not the whole thought.
    // There is no rec.stop(): the next utterance reuses the same session.
    const snapshot=total;
    const plan=hudHudVoiceSettledPlan(spoken);
    if(!plan.autoSubmit&&!visualTurn&&!offerTurn&&!searchReviewTurn)return; // Search suggestions and yes/no also need the normal silence boundary.
    if(allFinal&&plan.autoSubmit&&plan.kind!=="chat"&&!visualTurn&&!offerTurn&&!searchReviewTurn){
     endpoint.final(spoken,()=>{
      if(recognition.current!==rec||snapshot===consumed||visualSpeech.current||!micEnabledByTap.current)return false;
      if(dictationSilence.current)clearTimeout(dictationSilence.current);
      consumed=snapshot;finishRecognized();spoken="";return true;
     });
    }
    dictationSilence.current=setTimeout(()=>{
     if(recognition.current!==rec||snapshot===consumed)return;
     consumed=snapshot;finishRecognized();spoken="";
    },contextual?1250:Math.max(visualTurn?Math.max(1200,plan.silenceMs)+(allFinal?0:300):plan.silenceMs+(allFinal?0:500),hudHudAdaptiveSubmitPauseMs({words:spoken.match(/\S+/gu)?.length||0,corrections:/\b(?:actually|no wait|i mean|instead)\b/i.test(spoken)?1:0})));
   };
   rec.onerror=event=>{
    endpoint.dispose();
    if(recognition.current!==rec)return;
    window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
    clearLaunchTimeout();
    // Safari sometimes emits onerror instead of onend after a completed
    // phrase. Never schedule the recovery commit and instantly cancel it.
    const recoverable=event.error!=="not-allowed"&&event.error!=="service-not-allowed"&&
     event.error!=="audio-capture"&&event.error!=="aborted";
    recognition.current=null;setListening(false);speechTranscribing.current=false;setLiveTranscript("");
    if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
    if(recoverable&&spoken.trim())deferBrowserChunk();
    if(event.error==="aborted"||event.error==="no-speech")return;
    if(event.error==="not-allowed"||event.error==="service-not-allowed"||event.error==="audio-capture"){
     disarmMic();setMicPermission(event.error==="audio-capture"?"needs-tap":"denied");
     setVoiceError(event.error==="audio-capture"?"Microphone unavailable. Try again or type.":"Microphone access denied. Allow it in browser settings or type instead.");
    }else setVoiceError("Microphone interrupted. Retrying when available.");
   };
   rec.onend=()=>{
    endpoint.dispose();
    if(recognition.current!==rec)return;
    window.dispatchEvent(new Event("1muslim:hudhud:user-sound-end"));
    clearLaunchTimeout();
    recognition.current=null;setListening(false);speechTranscribing.current=false;
    if(dictationSilence.current){clearTimeout(dictationSilence.current);dictationSilence.current=null}
    if(spoken.trim())deferBrowserChunk();
    setLiveTranscript("");
   };
   // Claim the recognizer before Safari may synchronously deliver callbacks.
   // Otherwise a second recognizer can start while the first is opening.
   recognition.current=rec;rec.start();setVoiceError("");
   launchTimeout=window.setTimeout(()=>{
    if(nativeStarted||recognition.current!==rec)return;
    // A stuck mic attempt must never block every future tap.
    recognition.current=null;
    rec.onstart=null;rec.onerror=null;rec.onend=null;rec.onresult=null;
    try{rec.abort()}catch{}
    disarmMic();setMicPermission("needs-tap");
    setVoiceError("Microphone did not start. Tap again to allow access or type your question.");
   },8500);
  }catch{recognition.current=null;disarmMic();setMicPermission("needs-tap");setVoiceError("Tap the microphone to resume listening.");}
 };
 useEffect(()=>{
  const onLanguageChange=()=>{
   if(!recognition.current)return;
   stopRecognition();
   // Browser recognition selects a single locale when the session begins.
   window.setTimeout(()=>{if(!document.hidden&&!paused&&!speechActive.current)startRecognition(true)},230);
  };
  window.addEventListener(HUDHUD_LANGUAGE_EVENT,onLanguageChange);
  return()=>window.removeEventListener(HUDHUD_LANGUAGE_EVENT,onLanguageChange);
 });
 useEffect(()=>{
  // Only ONE recognizer may own iOS audio input. While the voice player is
  // speaking/preparing or the film is running, barge-in owns mic recovery;
  // never start a second foreground recognizer over that live session.
  if(!micEnabledByTap.current||!autoMicEnabled||!member||paused||nameEditor||!pageVisible||micPermission!=="granted"||listening||document.hidden||
   speechPending||speaking||Boolean(homeStoryboard?.playing))return;
  if(storyPaused&&bargeSession.current)return;
  const timer=setTimeout(startRecognition,550);
  return()=>clearTimeout(timer);
 },[autoMicEnabled,member?.id,paused,nameEditor,pageVisible,micPermission,listening,speechPending,speaking,homeStoryboard?.playing]);
 const enableFirstVisitSound=()=>{
  // Must run synchronously in the click handler: awaiting promises first
  // loses transient user activation on iPhone Safari.
  const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));
  player.prime();
  soundIntroGate.current=false;
  voiceOnRef.current=true;setHudHudVoiceEnabled(true);setVoiceOn(true);
  setAudioIntroPhase("hidden");setVoiceNeedsTap(false);setVoiceError("");
  if(member?.id){try{localStorage.setItem(memberAudioGestureKey(member.id),"1")}catch{}}
  window.dispatchEvent(new CustomEvent("1muslim:media-audio-gesture",{detail:{source:"hudhud-member-home"}}));
  if(homeImageReply.current)playHomeImageStory(homeImageReply.current.line,homeImageReply.current.index);
  else if(!welcomed.current&&!landingVoiceInterrupted.current)greet(true);
  else if(lastSpokenText.current)say(lastSpokenText.current);
 };
 const deferFirstVisitSound=()=>{
  soundIntroGate.current=false;
  setAudioIntroPhase("hidden");
  // "Not now" means the page stays muted, not that permission was granted.
  voiceOnRef.current=false;setHudHudVoiceEnabled(false);setVoiceOn(false);
  stopAudio();setVoiceNeedsTap(false);
  if(member?.id){try{sessionStorage.setItem(memberAudioLaterKey(member.id),"1")}catch{}}
 };
 const audioIntroStyle=audioIntroTravel?{
  "--smh-audio-from-x":audioIntroTravel.fromX+"px",
  "--smh-audio-from-y":audioIntroTravel.fromY+"px",
  "--smh-audio-down-x":audioIntroTravel.downX+"px",
  "--smh-audio-down-y":audioIntroTravel.downY+"px",
  "--smh-audio-near-x":audioIntroTravel.nearX+"px",
  "--smh-audio-near-y":audioIntroTravel.nearY+"px",
  "--smh-audio-over-x":audioIntroTravel.overshootX+"px",
  "--smh-audio-over-y":audioIntroTravel.overshootY+"px",
 } as CSSProperties:undefined;
 const toggleVoice=()=>{
  const next=!voiceOnRef.current;
  if(next){
   const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));player.prime();
   soundIntroGate.current=false;setAudioIntroPhase("hidden");
   if(member?.id){try{localStorage.setItem(memberAudioGestureKey(member.id),"1")}catch{}}
   window.dispatchEvent(new CustomEvent("1muslim:media-audio-gesture",{detail:{source:"hudhud-member-speaker"}}));
  }
  voiceOnRef.current=next;setHudHudVoiceEnabled(next);setVoiceOn(next);
  if(!next){stopAudio();setVoiceNeedsTap(false);setVoiceError(firstHudHudMuteNotice()?"HudHud voice is off. Tap the speaker to enable.":"");}
  else {setVoiceError("");if(!shopSubject&&lastSpokenText.current)window.setTimeout(()=>say(lastSpokenText.current),0)}
 };
 const toggleMic=()=>{
  if(listening||bargeSession.current){disarmMic();return}
  // Safari occasionally leaves start() pending with no native onstart.
  // A fresh deliberate tap must abandon that phantom recognizer and retry.
  if(recognition.current)stopRecognition();
  micEnabledByTap.current=true;
  setLiveTranscript("");setPaused(false);
  // Safari requires SpeechRecognition.start() within the gesture, not
  // after a separate getUserMedia permission promise has consumed it.
  startRecognition(true);
 };
 // Panel and inline mic are deliberate ON/recovery gestures. A second
 // touch must NEVER silently turn off a previously authorized microphone.
 // The separate explicit pause control remains available in HeardReview.
 const ensureMicListening=()=>{
  if(listening)return;
  if(bargeSession.current)return;
  if(recognition.current)stopRecognition(); // reset a Safari phantom start
  micEnabledByTap.current=true;
  setPaused(false);setVoiceError("");
  if(speechActive.current)stopAudio();
  startRecognition(true); // browser gesture stays synchronous
 };
 useHomeEntryMic({active:listening,available:!!member&&micPermission!=="unsupported"&&micPermission!=="checking",
  status:voiceError,start:ensureMicListening,stop:disarmMic});
 const bargeSession=useRef(false);
 const bargeInActive=useHudHudBargeIn({
  rawTranscript,
  // Preserve one consented barge-in session across narrated scene boundaries.
  // Keep existing visible mic controls, tab-hide cleanup and explicit pause.
  enabled:micEnabledByTap.current&&autoMicEnabled&&!visualSpeech.current&&!recognition.current&&micPermission==="granted"&&!paused&&!listening&&pageVisible&&
   !greetingGuard.current.active&&
   (speaking||Boolean(homeStoryboard?.playing)||speechPending||(storyPaused&&bargeSession.current)||voiceYielding)&&!thinking&&!nameEditor,
  spokenText:voiceAckWord||lastSpokenText.current||"",
  acceptShortReply:Boolean(pendingAssistantOffer.current),
  isConversation:conversationTurn,
  onDraftCaptured:()=>{speechTranscribing.current=false;setLiveTranscript("")},
  isWritingCanvasOpen:()=>composerOpenRef.current,
  onInterim:words=>{
   if(hudHudLiveColorCue(words))return;
   inPlace.cancel();
   speechTranscribing.current=true;
   setLiveTranscript(words); // Raw transcript is NEVER the search query.
   if(!storyPausedRef.current)yieldVoiceForUser(words);
  },
  onCamera:words=>{
   if(!(nasaCommand(words)||interfaceAction(words)||paneRequest(words)||cinemaCommand(words)||paneCommand(words)||hudHudLiveColorCue(words))||!fusionPort.current?.(words))return false;
   speechTranscribing.current=false;setLiveTranscript("");setSearch("");return true;
  },
  onUtterance:words=>{
   // A canvas may have opened after a normal utterance was scheduled.
   // Do not silently append or submit that earlier speech.
   if(composerOpenRef.current){
    rawTranscript.current="";speechTranscribing.current=false;setLiveTranscript("");return;
   }
   if(hudHudOrbMovementIntent(words)&&answerCurrent(words)){speechTranscribing.current=false;return}
    if((nasaCommand(words)||interfaceAction(words)||paneRequest(words)||paneCommand(words)||hudHudLiveColorCue(words))&&fusionPort.current?.(words)){speechTranscribing.current=false;setLiveTranscript("");setSearch("");return}
   // Complete the audio handoff AFTER the recognizer captures the full turn.
   if(voiceYieldingRef.current)stopAudio();
   const utterance=hudHudStripWaitFromRequest(words);
   if(quranReaderOpen&&hudHudQuranCloseIntent(utterance||words)){
    setLiveTranscript("");setSearch("");
    window.dispatchEvent(new Event("1muslim:hudhud:voice-finish-presentation"));return;
   }
   if(handleLanguageSwitch(utterance||words))return;
   if(rawTranscript.current)rememberHeard(rawTranscript.current,"interruption");
   else rememberHeard(utterance||words,"interruption");
   setLiveTranscript("");
   if(conversationTurn(utterance||words)){
    stopAudio();setSearch("");liveVoiceSubmit.current(utterance||words,"chat");return;
   }
   if(fusionIntent(utterance||words)||hudHudQuranAnalyticsIntent(utterance||words)){
    runQuestion(utterance||words,"hudhud");return;
   }
   const action=hudHudVoiceFloorAction(words);
   if(action==="yield-now"||hudHudQuietInterrupt(words)){
    stopAudio();setSearch("");
    // An explicit wake releases HudHud's floor immediately without an
    // unnecessary acknowledgment. Resume the already-permitted mic.
    window.setTimeout(()=>startRecognition(true),110);
    return;
   }
   const step=hudHudVoiceSlideStep(utterance||words);
   if(step!==null){moveHomeSlide(step);setSearch("");return}
   // Barge-in uses the same yes/no Search confirmation as ordinary speech.
   const searchReview=hudHudVoiceSearchReview(utterance||words,pendingSearchReview.current,searchHabit.current);
   if(searchReview.kind==="clear"){
    pendingSearchReview.current="";noteSearchChoice("decline");
    stopAudio();setSearch("");setVisualConfirmation("");setVisualConfirmationChar(-1);
    showVisualConfirmation("Okay, cleared. What should I search for instead?");
    return;
   }
   if(searchReview.kind==="confirm"){
    pendingSearchReview.current=searchReview.query;
    stopAudio();setSearch(searchReview.query);
    showVisualConfirmation(hudHudSearchReviewPrompt(searchReview.query));
    return;
   }
   if(searchReview.kind==="submit"){
    if(searchReview.confirmed)noteSearchChoice("confirm");
    pendingSearchReview.current="";
    stopAudio();setVisualConfirmation("");setVisualConfirmationChar(-1);
    setSearch(hudHudVoiceLiveDraft(searchReview.query));
    triggerSubmitPulse();runQuestion(searchReview.query,"hudhud",actSearchTopic(searchReview.query));
    return;
   }
   if(searchReview.dismissPending){
    pendingSearchReview.current="";setVisualConfirmation("");setVisualConfirmationChar(-1);
   }
   if(pendingVisualConfirmation.current){
     const resolved=hudHudVisualConfirmationFollowup(pendingVisualConfirmation.current,utterance||words);
     if(resolved.kind==="await")return;
     pendingVisualConfirmation.current=null;setVisualConfirmation("");setVisualConfirmationChar(-1);
     if(resolved.kind==="submit"){setSearch(resolved.query);runQuestion(resolved.query,"hudhud");return}
     if(resolved.kind==="cancel"){setSearch("");return}
    }
    const proposed=hudHudVisualConfirmationProposal(utterance||words);
    if(proposed){
     pendingVisualConfirmation.current=proposed;setSearch("");
     showVisualConfirmation(proposed.prompt);return;
    }
    if(pendingAssistantOffer.current&&hudHudChoiceReply(utterance||words)){
      stopAudio();setSearch("");triggerSubmitPulse();
      runQuestion(utterance||words,"hudhud");return;
    }
    const confirmed=hudHudVoiceConfirmRequest(words,hudHudBriefChoice(search));
   const settled=hudHudVoiceSettledPlan(utterance||words);
   if(!confirmed&&settled.kind==="chat"&&settled.autoSubmit){stopAudio();setSearch("");runQuestion(settled.context,"chat");return}
   if(!confirmed&&hudHudBriefChoice(words)){setSearch(words);return}
   const query=confirmed||hudHudVoiceSearchQuery(hudHudResolveSpokenFollowup(words,
    presentationQuestion||request?.query||""));
   if(!query){setSearch("");return}
   setSearch(query);
   // Spoken scene changes can preview visuals during the sentence, but must
   // never chop HudHud mid-sentence unless the person explicitly says stop.
   // Yield when the complete user phrase is recognized (~one second),
   // rather than waiting through an entire narrated sentence.
   const resolvedTopic=actSearchTopic(query);
   if(resolvedTopic){stopAudio();triggerSubmitPulse();runQuestion(query,"hudhud",resolvedTopic);return}
   stopAudio();triggerSubmitPulse();runQuestion(query,"hudhud");
  }
 });
 bargeSession.current=bargeInActive;
 const submit=(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();setComposerOpen(false);
  if(!(manualDraft.trim()||pendingSearchReview.current)||thinking)return;
  const submitted=manualDraft.trim()||pendingSearchReview.current;
  if(hudHudLiveColorCue(submitted)){runQuestion(submitted,"search");return}
  // A deliberate green-arrow tap also teaches the preferred Search behavior.
  if(pendingSearchReview.current){
   if(search.trim()===pendingSearchReview.current)noteSearchChoice("confirm");
   pendingSearchReview.current="";
   setVisualConfirmation("");setVisualConfirmationChar(-1);
  }
  triggerSubmitPulse();runQuestion(submitted,"search");
 };
 const awaitingConfirmation=Boolean(hudHudBriefChoice(search));
 const title=liveTranscript||thinking?"":quranAnalytics?"Qur’an Journey":cardReply&&!thinking&&request?.mode!=="chat"?hudHudTitle(presentationQuestion):"";
 const showQuerySendCue=Boolean(manualDraft.trim()||pendingSearchReview.current)&&!thinking&&!speaking;
 const gentleSearchMotion=!search.trim()&&!focused&&!thinking&&!speaking&&!speechPending&&!listening;
 const saveName=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(!member||nameSaving)return;
  const next=nameDraft.trim().replace(/\s+/g," ").slice(0,100);
  if(next.length<2){setNameError("Enter at least two characters.");return}
  setNameSaving(true);setNameError("");
  const {data:{user}}=await createClient().auth.getUser();
  if(!user||user.id!==member.id){setNameError("Your session expired. Please sign in again.");setNameSaving(false);return}
  const {error}=await createClient().from("profiles").update({display_name:next}).eq("id",user.id);
  if(error)setNameError("Could not save your name. Please retry.");
  else{setMember(old=>old?{...old,display_name:next}:old);setDisplayedName(next);setNameEditor(false)}
  setNameSaving(false);
 };
 const displayName=nameOf(member);
 const coverSetting=member?.avatar_config?.profileCoverUrl;
 const profileCover=typeof coverSetting==="string"&&/^(https:\/\/|\/assets\/)/.test(coverSetting)?coverSetting:
  member?.profile_background_image_url||"/assets/profile-backgrounds/obsidian.PNG";
 return <main ref={homeRoot} className={"smhPage dsPage dsHomeMode smhEditorialFit "+(night?"smhCinematicNight smhNight":"smhCinematicDay")+(arriving?" smhArriving":"")+(arrival.stage===4&&audioIntroPhase!=="hidden"?" smhVoiceIntroActive":"")} aria-label="Your One Muslim Search Home">
  <SearchCinematicRipples/>
  <header className="smhHeader">
   <div className="smhHeaderLeft">{member?.id&&<HomeDrawerHeaderEntry night={night} account={{id:member.id,name:displayName,avatarUrl:avatar(member)}} requestActivity={activity.requestActivity} requestSessionId={activity.requestSessionId} onSelectActivity={selectActivity}
     onOpenProfile={()=>{if(!profileSlideOpen)runQuestion("show my profile","hudhud")}} onSelectHistory={openHistory} blocked={nameEditor||Boolean(imageStudioPrompt)}/> }<Link className="smhLogo" href="/search" aria-label="One Muslim.Live home"><AnimatedMuslimBrand/><span className="smhLogoLive">.Live</span></Link>
    {member?.id&&<HudHudVisualMode key={member.id} userId={member.id} night={night} listening={listening}
     speaker={voiceOn} onSound={toggleVoice} channel={visualSpeech} silence={stopAudio} pause={disarmMic}
     listen={ensureMicListening} say={text=>say(text)} error={voiceError}/>}
   </div>
   <nav aria-label="Account shortcuts" className="smhUtilities">
    <HudHudHomeTheme night={night}/>
    <button type="button" ref={headerSpeaker} className="smhHeaderSpeaker" aria-label={voiceOn?"Mute HudHud voice":"Enable HudHud voice"} title={voiceOn?"HudHud voice on":"HudHud voice off"} aria-pressed={voiceOn} onClick={toggleVoice}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4"/>{voiceOn?<><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>:<path d="m17 9 5 6m0-6-5 6"/>}</svg></button>
    {(hudhudAuthority.mode==="director"||hudhudAuthority.isOwner)&&
     <Link className="smhOrb" href="/admin/hudhud-director" aria-label="HudHud Director and account relationships" title="HudHud Director">D</Link>}
    {canOpenStories&&<button className="smhOrb" type="button" aria-label="Open Stories by HudHud" title="Stories by HudHud" onClick={()=>openStories()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3Z"/></svg></button>}
    <Link className="smhOrb smhPlus" href="/create" aria-label="Open Creator Studio to add a post" title="Create">+</Link>
    <button className="smhOrb" aria-label="Settings" title="Settings" type="button" onClick={()=>{if(member)runQuestion("show my profile","hudhud");else window.dispatchEvent(new CustomEvent("1muslim:open-settings",{detail:{section:"home"}}))}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M10 2h4l.6 2.4 1.6.9 2.4-.7 2 3.5-1.8 1.7v1.9l1.8 1.7-2 3.5-2.4-.7-1.6.9L14 20h-4l-.6-2.4-1.6-.9-2.4.7-2-3.5 1.8-1.7v-1.9L3.4 8.6l2-3.5 2.4.7 1.6-.9L10 2Z"/></svg></button>
    <button className="smhOrb" type="button" onClick={()=>{if(window.confirm("Sign out of 1Muslim?"))void onSignOut()}} aria-label="Sign out" title="Sign out"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/><path d="M14 8l4 4-4 4M18 12H8"/></svg></button>
   </nav>
  </header>
  {profileSlideOpen&&member&&<HudHudProfileSlide memberId={member.id} name={displayName} username={member.username} hideId={member.hide_1muslim_id}
     avatarUrl={avatar(member)} coverUrl={profileCover} bio={member.bio||null}
     xp={member.xp_total??null} city={member.city} state={member.state} country={member.country} night={night}
     onClose={()=>{setProfileSlideOpen(false);clearHomeProfileMarker()}} onOpenGame={()=>runQuestion("open games","hudhud")}/>}
   <section className="smhWelcome" data-search-expanded={composerHeight>40?"true":"false"}
   style={{"--smh-search-lift":homeSearchLift(composerHeight)+"px"} as CSSProperties}>
    <SearchDraggableDisplayName
     memberId={member?.id||null}
     displayName={displayName}
     visibleName={displayedName}
     showHudLabel={showHudLabel}
     onEdit={()=>{stopRecognition();setNameDraft(displayName);setNameEditor(true);setNameError("")}}
    />
    <div className="smhHeardRow">
      {/* Status and mic permission guidance stay ABOVE Search, beside Say anything. */}
      {voiceError&&!voiceNeedsTap?
       <button type="button" className={"smhMicGuidance smhError smhErrorAction"+(voiceOn?" smhErrorNeutral":"")}
        onClick={()=>{setVoiceError("");if(!voiceOnRef.current)toggleVoice();else toggleMic()}}>{voiceError}</button>:
       (!speechPending&&(micPermission==="denied"||micPermission==="needs-tap"||paused))&&
       <button type="button" className="smhMicGuidance"
        aria-label="Yes, enable HudHud microphone" onClick={ensureMicListening}>
        {micPermission==="denied"||micPermission==="needs-tap"?
          "Yes, enable HudHud microphone":
         "Microphone paused. Tap to resume listening."}
       </button>}
      <HudHudHeardReview compactHomeMenu listening={listening||bargeInActive}
      state={speaking?"speaking":thinking?"thinking":listening?"listening":paused?"paused":
       micPermission==="unsupported"?"unsupported":micPermission!=="granted"?"permission":"ready"}
      interruptionReady={bargeInActive} voiceOn={voiceOn} liveTranscript={liveTranscript} heardTurns={heardTurns}
      onToggleMic={()=>{if(bargeInActive&&!listening){disarmMic();return}toggleMic()}}
      onToggleVoice={toggleVoice}
      onStopSpeaking={()=>{stopAudio();setHomeStoryboard(current=>current?{...current,playing:false}:current)}}/></div>
    <form className={"smhSearchForm"+(awaitingConfirmation||showQuerySendCue?" smhReadyToSend":"")+(gentleSearchMotion?" smhSearchBreathe":"")+(submitPulse?" smhDidSubmit":"")}
      data-expanded={composerHeight>58?"true":"false"} onSubmit={submit} role="search" aria-label="Search with HudHud">
      <button type="button" className="smhAvatar" aria-label="Show my profile presentation" onClick={()=>runQuestion("show my profile","hudhud")}><img src={avatar(member)} alt=""/></button>
      <div className="smhInputWrap">
       <textarea ref={userInput} aria-label="Search 1Muslim with HudHud" value={composerOpen?"":manualDraft} placeholder={composerOpen?"Writing in HudHud…":!focused&&!liveTranscript?title:""} rows={1}
        onChange={e=>{landingVoiceInterrupted.current=true;historySuggestion.current=false;setManualDraft(e.target.value);setSearch(e.target.value)}}
        onKeyDown={e=>{
         if(historyDraftMode&&e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(manualDraft.trim()&&!thinking)e.currentTarget.form?.requestSubmit();return}
         if(homeSearchEnterSubmits(e.key,e.shiftKey,e.nativeEvent.isComposing,
          window.matchMedia("(pointer:fine)").matches)){
          e.preventDefault();if(manualDraft.trim()&&!thinking)e.currentTarget.form?.requestSubmit();
         }
        }}
        onFocus={event=>{setProfileSlideOpen(false);setFocused(true);clearHomeProfileMarker();if(historyDraftMode){if(historySuggestion.current)event.currentTarget.select();return}setComposerOpen(true)}} readOnly={!historyDraftMode}
        onBlur={()=>setFocused(false)} autoComplete="off" spellCheck maxLength={900}/>
       <span className="smhSearchSizeMirror" ref={userInputMeasure} aria-hidden="true">{composerOpen?" ":manualDraft||" "}</span>
       {!composerOpen&&!title&&!manualDraft&&!liveTranscript&&!thinking&&!focused&&<span aria-hidden="true" className="smhTypewriter"><span>{cursor.text.slice(0,cursor.caret)}</span><i className={cursor.visible?"":"smhCaretOff"}/><span>{cursor.text.slice(cursor.caret)}</span></span>}
      </div>
      {historyDraftMode&&manualDraft&&<button type="button" className="smhHistoryClear" aria-label="Clear suggested topic" onClick={()=>{historySuggestion.current=false;setManualDraft("");setSearch("");userInput.current?.focus()}}>×</button>}
      <button className="smhSubmit" type="submit" disabled={!(manualDraft.trim()||pendingSearchReview.current)||thinking}
       aria-label={awaitingConfirmation?"Confirm your spoken answer and send to HudHud":"Ask HudHud"}
       title={awaitingConfirmation?"Tap to confirm, or say HudHud confirm it":"Send to HudHud"}>↗</button>
    </form>
    {awaitingConfirmation&&<span className="smhVoiceConfirmHint" role="status">Heard you · tap ↗ or say “HudHud, confirm it”</span>}
    {(listening||(autoMicEnabled&&micPermission==="granted"&&!paused&&pageVisible))&&<div
      className={"smhVoiceLine smhVoiceLineListening smhListenPhase"+listeningIntroPhase+(micEnabledByTap.current?" smhMicTapGlide":"")}
      data-capture={listening?"live":"ready"}
      aria-label={listening?"HudHud microphone is listening":"HudHud microphone is ready and reconnecting silently"}>
      <div className="smhListeningControls">
       <button className="smhListening smhListenControl" type="button" onClick={toggleMic}
        aria-label="Pause HudHud microphone listening" title="Tap to pause listening">
        <i aria-hidden="true"/><span className="smhListeningLabel" aria-hidden="true">{listening?"Listening…":"Ready"}</span>
       </button>
      </div>
     </div>}
    {voiceNeedsTap&&voiceOn&&<button type="button" className="smhVoiceReplay" onClick={retryLastVoice} aria-label="Tap to hear HudHud reply"><svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true" fill="currentColor"><path d="M7 4v16l13-8Z"/></svg></button>}
  </section>
  <FridayOwnershipCelebration/>
   {revisionPending&&thinking&&<span className="smhSilentBargeHint" role="status">Updating with your new factor…</span>}
   <div className="smhResponseSpace" data-has-request={request||createdImage||storiesSelection?"true":"false"}
   >
      {member?.id&&<PrivateFileIntake key={member.id} ownerId={member.id} destination="hudhud" disabled={thinking} onSubmit={(text,media,owner,signal)=>runPrivateAttachment(text,media,owner,signal)}/>}
      {accountHistory.notice&&<p role="status" className="smhHistoryNotice">{accountHistory.notice}</p>}
      {storiesNotice&&<p role="status" style={{padding:12,textAlign:"center"}}>{storiesNotice}</p>}
      {storiesSelection&&<StoriesHomeCharacterCard key={storiesSelection.character.id+":"+storiesSelection.mode} selection={storiesSelection} night={night} onClose={clearStoriesSelection} hasAnswer={Boolean(cardReply?.content&&request?.mode!=="chat")} onRead={()=>{if(cardReply?.content&&request?.mode!=="chat"){const prior=homeImageReply.current;if(prior)playHomeImageStory(prior.line,prior.index,homeStoryboard?.sceneIndex??0);else say(cardReply.content)}}}/>}
      {createdImage&&<HudHudCreatedImageCard image={createdImage} onRefine={()=>{studioMicPausedBefore.current=paused;setPaused(true);stopRecognition();stopAudio();setImageStudioPrompt(createdImage.prompt);}}/>}
   {!createdImage&&<SearchHudHudCardStack line={cardReply} privateConversation={request?.mode==="chat"||Boolean(restoredChat)} dragStorageKey={member?.id?"member:"+member.id:"member-loading"} quranAnalytics={quranAnalytics} quranAnalyticsUserId={member?.id??null} quranAnalyticsExpanded={quranAnalyticsExpanded} onQuranAnalyticsExpandedChange={setQuranAnalyticsExpanded} errorMessage={answerFailure} freeLimitReached={freeLimitReached} accessTier={accessQuota?.accessTier} welcomeText={welcomeText} welcomeChars={welcomeChars} welcomeActive={welcomeActive} liveTranscript={liveTranscript} heardText={heardTurns[0]?.text||""} closingIllustration={closingIllustration} storyboard={homeStoryboard} completedPresentation={completedPresentation} speaking={speaking} listening={listening||bargeInActive}
     onColorSelected={()=>{
      conversation.reset();setShopSubject("");stopAudio();homeImageReply.current=null;pendingAssistantOffer.current=null;
      setRequest(null);setThinking(false);setCardReply(null);setHomeStoryboard(null);
      setGalleryReplyImages([]);setClosingIllustration(null);setAnswerFailure("");
     }}
     acceptContinuation={()=>{
       const offer=pendingAssistantOffer.current;
       if(offer?.kind!=="explain")return false;
       const next=hudHudResolveOfferedFollowup(offer,"yes");
       if(next.kind!=="submit")return false;
       pendingAssistantOffer.current=null;
       runQuestion(next.query,"hudhud");
       return true;
     }}
     startWelcome={arrival.offer&&!profileSlideOpen&&!manualDraft&&!focused&&!request&&!welcomed.current&&!landingVoiceInterrupted.current?enableFirstVisitSound:undefined}
     deferWelcome={()=>{arrival.dismiss();if(soundIntroGate.current)deferFirstVisitSound()}}
     stopWelcome={()=>{if(greetingGuard.current.active)stopAudio();setWelcomeActive(false)}}
     preparing={thinking} voicePending={speechPending} night={night} editorial forceCommandCenter introPermissionReady={micPermission!=="checking"||!autoMicEnabled}
     settledVoice={request?.mode==="hudhud"?request.voiceContext:""}
     actionQuery={request?.mode==="chat"?"":request?.query} rawSpeech={liveTranscript?rawTranscript.current:""}
     question={request?.mode==="chat"?"":thinking&&cardReply?presentationQuestion:request?.query||""}
     conversationVisualSubject={request?.mode==="chat"&&member?.id&&conversationVisual.current?.line===cardReply&&conversationVisual.current.session==="member-"+member.id+"-"+(request.token??0)?conversationVisual.current.subject:""} speechHistory={conversation.review} historyNavigation={{older:accountHistory.older?()=>{void openHistory(accountHistory.older!)}:undefined,newer:accountHistory.newer?()=>{void openHistory(accountHistory.newer!)}:undefined}} shopSubject={shopSubject} onShopNarrate={narrateShop} onShopInteraction={inPlace.cancel} readerSession={"member-"+(request?.token??0)} readerVoice={()=>readerPlayer.current??=createHudHudAiVoicePlayer()}
     visualConfirmation={visualConfirmation} visualConfirmationChar={visualConfirmationChar} onOrbMovementReply={answer=>inPlace.reply({answer})} onOrbListen={()=>{
       if(bargeInActive||listening||recognition.current||micPermission==="denied")return;
       micEnabledByTap.current=true;setPaused(false);setVoiceError("");startRecognition(true);
      }} onPause={toggleHomeStory} playbackPaused={storyPaused} onStopForReset={()=>{stopAudio()}} onDescribeMedia={description=>say(description)}
      fusionPort={fusionPort} onIdlePhotoQuery={topic=>runQuestion(topic,"hudhud")}
      onMessengerSend={text=>runQuestion(text,"hudhud")}
      onMessengerMicrophone={ensureMicListening} speakerOn={voiceOn} onSpeakerToggle={toggleVoice}
      onCommandCenterTap={ensureMicListening} onMicOff={disarmMic}
     onReset={closeQuranPresentation}
     onSelectSlide={sceneIndex=>{
       stopAudio();
       setHomeStoryboard(previous=>previous?{...previous,sceneIndex,activeChar:-1,playing:false}:previous);
     }}
     onPlayFrom={(sceneIndex,preserveSound)=>{
       if(!homeImageReply.current)return;
       if(!preserveSound){
        voiceOnRef.current=true;setHudHudVoiceEnabled(true);setVoiceOn(true);soundIntroGate.current=false;
       }
       const player=voicePlayer.current||(voicePlayer.current=createHudHudAiVoicePlayer({allowNativeFallback:true}));player.prime();
       playHomeImageStory(homeImageReply.current.line,homeImageReply.current.index,sceneIndex);
     }}
      inlineComposer={{active:composerOpen,draft:manualDraft,speechText:liveTranscript,listening:listening||bargeInActive,
     disabled:thinking,onChange:next=>{historySuggestion.current=false;setManualDraft(next);setSearch(next)},
     onSend:()=>{const message=manualDraft.trim();if(message){setComposerOpen(false);triggerSubmitPulse();runQuestion(message,"search")}},
     onClose:()=>setComposerOpen(false),onMicrophone:ensureMicListening}} introText="Hello! As-salamu alaykum. I'm HudHud. Welcome back. What can I help you explore today?"/>}
   {/* The overlapping two-card presenter is the default answer experience.
       Keep the authoritative complete answer, evidence and media mounted for
       voice synchronization and screen readers; expose it on request instead
       of showing the retired giant passage panel under every new scene. */}
   {!createdImage&&<details className="smhSourceDisclosure">
    <summary>Read full answer &amp; verified sources <span aria-hidden="true">↗</span></summary>
    <ProfileImmersiveStage request={request} onRequestBegin={activity.begin} onReply={onReply} prepareVoice={prepareVoice} onError={onAnswerError} onSettled={onSettled} persist={Boolean(homeStoryboard)} showEmpty={false} speaking={speaking} spokenChars={spokenChars}
     storyboard={homeStoryboard} onStoryboardInterrupt={stopAudio}
     onStoryboardReplay={()=>{if(homeImageReply.current)playHomeImageStory(homeImageReply.current.line,homeImageReply.current.index)}}/>
   </details>}
   {request&&request.mode!=="chat"&&(!request.turn?.photoReference||!!homePhotoRequest(request.turn))&&!createdImage&&!homeWebResults?.results?.length&&<Link className="smhAllResults" href={"/search?q="+encodeURIComponent(request.query)}
    onClick={event=>{
     if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
     // The Home and results screens share /search. Next's client navigation
     // alone won't remount SearchHub, so explicitly commit the selected query.
     event.preventDefault();
     stopRecognition();stopAudio();
     onOpenResults(request.query);
    }}>All search results ↗</Link>}
   {composerOpen&&createdImage&&<div className="smhCompanionComposer">
    <HudHudCardComposer active={composerOpen} draft={manualDraft} speechText={liveTranscript} listening={listening||bargeInActive} disabled={thinking}
     onChange={next=>{historySuggestion.current=false;setManualDraft(next);setSearch(next)}} onSend={()=>{const message=manualDraft.trim();if(message&&!thinking){setComposerOpen(false);triggerSubmitPulse();runQuestion(message,"search")}}}
     onClose={()=>setComposerOpen(false)} onMicrophone={ensureMicListening}/>
   </div>}
  </div>
  {request?.mode!=="chat"&&request?.query&&homeWebResults?.results?.length? <SearchHomeTopResults query={request.query} data={homeWebResults}
   onOpenResults={query=>{stopRecognition();stopAudio();onOpenResults(query)}}/>:null}
  <div className="smhExplore" data-home-drawer-motion-surface="true"><SearchFeatureRails layout="editorial" query={request?.mode==="chat"?"":request?.query||""} images={request?.mode==="chat"?[]:galleryReplyImages} onProfile={()=>runQuestion("show my profile","hudhud")} onPhotoQuery={question=>runQuestion(question,"hudhud")}/></div>
  {imageStudioPrompt&&<HudHudImageStudio key={imageStudioPrompt} request={imageStudioPrompt}
   onClose={()=>{setImageStudioPrompt(null);setPaused(studioMicPausedBefore.current)}}
   onCreated={item=>{setCreatedImage(item);setRequest(null);setCardReply(null);setThinking(false);}}/>}
  {nameEditor&&<div className="smhDialogBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setNameEditor(false)}}>
   <form className="smhNameDialog" onSubmit={saveName} role="dialog" aria-modal="true" aria-label="Edit display name">
    <label htmlFor="smhNameInput">Your name</label>
    <input id="smhNameInput" autoFocus value={nameDraft} maxLength={100} onChange={e=>setNameDraft(e.target.value)} />
    {nameError&&<p role="alert">{nameError}</p>}
    <div><button type="button" onClick={()=>setNameEditor(false)} disabled={nameSaving}>Cancel</button><button type="submit" disabled={nameSaving}>{nameSaving?"Saving…":"Save"}</button></div>
   </form>
  </div>}
  {arrival.stage===4&&audioIntroPhase!=="hidden"&&audioIntroTravel&&<div
   className={"smhAudioIntroOverlay"+(audioIntroPhase==="travel"?" smhAudioIntroTravel":" smhAudioIntroReady")}
   style={audioIntroStyle} role="group" aria-label="Enable HudHud sound on this device">
   <button type="button" className="smhAudioIntroSpeaker" onClick={enableFirstVisitSound}
    disabled={audioIntroPhase==="travel"} aria-label="Enable HudHud voice audio" title="Enable HudHud sound">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
     strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
     <path d="M4 9v6h4l5 4V5L8 9H4"/>
     <path d="M16 9a4 4 0 0 1 0 6"/>
     <path d="M19 6a8 8 0 0 1 0 12"/>
    </svg>
   </button>
   {audioIntroPhase==="ready"&&<div className="smhAudioIntroPrompt" role="status">
    <strong>Enable HudHud sound</strong>
    <p>Tap the speaker to enable audio playback on this device.</p>
    <button type="button" className="smhAudioIntroEnable" onClick={enableFirstVisitSound}>Enable sound</button>
    <button type="button" className="smhAudioIntroLater" onClick={deferFirstVisitSound}>Not now</button>
   </div>}
  </div>}
 </main>;
}
