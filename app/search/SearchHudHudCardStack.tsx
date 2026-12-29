"use client";
import HudHudConversationStill from "./HudHudConversationStill";
import {hudHudConversationVisualQueryAllowed} from "../lib/hudhud-conversation-visual.mjs";
import HudHudShopHero from "./HudHudShopHero";
import HudHudShopHome from "./HudHudShopHome";
import type {HudHudShopVoice} from "../lib/hudhud-shop-presentation";
import {useHudHudNasa} from "./useHudHudNasa";
import {useHomeEntryLaunch} from "./HomeIntroBoundary";
import {ENTRY_KAABA_QUERY} from "../lib/hudhud-entry-launch";
import HudHudEntryKaaba from "./HudHudEntryKaaba";
import HudHudNasaConversation from "./HudHudNasaConversation";
import "./hudhud-entry-launch.css";
import {useHudHudAdaptive} from "./useHudHudAdaptive";
import {sentenceSubject,matchesContext,publicTarget} from "../lib/hudhud-visual-training";
import {emptyReel,settleCandidate,visibleArtwork} from "../lib/hudhud-idle-reel";
import {useHudHudAmbient} from "./useHudHudAmbient";
import {africaRequest,topicalTitle,planHomeFrames,photoContinuation} from "../lib/hudhud-continuity";
import {imageQueryFromHudHud} from "../lib/hudhud-presentation";
import "./hudhud-continuity.css";
import {historicalImageEvidence,historicalTopic,homeFrameKey} from "../lib/hudhud-home-media";
import {visualLock,visualEvidence} from "../lib/hudhud-open-visual-intent";
import {paneRequest,type PanePair} from "../lib/hudhud-pane-request";
import HudHudPinnedScenes from "./HudHudPinnedScenes";
import HudHudDualMedia from "./HudHudDualMedia";
import type {HudHudClipTransport} from "../components/HudHudClipPlayer";
import {useHudHudCinema} from "./useHudHudCinema";
import HudHudLivingQuery from "./HudHudLivingQuery";
import "./hudhud-living.css";
import HudHudWelcomeCue from "./HudHudWelcomeCue";
import HudHudGuidedIntro from "./HudHudGuidedIntro";
import {guidedIntroCue,guidedIntroSpoken} from "./hudhud-guided-intro";
import HudHudCanvasMicCue from "./HudHudCanvasMicCue";
import HudHudArrival from "./HudHudArrival";
import HudHudIntroShowcase,{useHudHudIntroShowcase} from "./HudHudIntroShowcase";
import {introFeatureSeeds,introTopicFor,introRelatedIndex,type IntroGalleryPhoto} from "./hudhud-intro-topics";
import HudHudActPhoto from "./HudHudActPhoto";
import HudHudUsageRewards from "./HudHudUsageRewards";
import {actTopic} from "../lib/hudhud-act-first";
import {liveVisualIntent} from "../lib/hudhud-visual-learning";
import {useHomeOrbTransport} from "../lib/use-hudhud-orb-presentation";

import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from "react";
import {fusionIntent,resolveFusion,type FusionPort} from "../lib/hudhud-fusion";
import Link from "next/link";
import {hudHudLimitOffer,type HudHudAccessTier} from "../lib/hudhud-access-ladder.mjs";
import {HUDHUD_UNLOCKED_URL,HUDHUD_UNLOCKED_HEADING,HUDHUD_UNLOCKED_MESSAGE,HUDHUD_UNLOCKED_PRICE,HUDHUD_UNLOCKED_CTA} from "../lib/hudhud-limit-upgrade.mjs";
import type {HudHudLine,HudHudStoryboardPlayback} from "../hudhud/HudHudFocusStage";
import {buildHudHudStoryboard} from "../lib/hudhud-storyboard";
import {hudHudSalahGuideIntent,SALAH_ILLUSTRATIONS} from "../lib/hudhud-salah-guide";
import HudHudSalahStage from "./HudHudSalahStage";
import {hudHudCommandFocusedPassage,hudHudCommandScrollDelta} from "../lib/hudhud-command-passage";
import {hudHudTwoWordCaption} from "../lib/hudhud-visual-confirmation";
import {hudHudCinematicSpeech} from "../lib/hudhud-cinematic-speech.mjs";
import {hudHudMessengerCaptionWords} from "../lib/hudhud-messenger-caption-trail";
import {hudHudMessengerSpokenLines} from "../lib/hudhud-messenger-spoken-lines.mjs";
import {useNarrationRows} from "./useCaptionRows";
import HudHudSpokenLine from "./HudHudSpokenLine";
import HudHudParallelResearch,{useHudHudParallelResearch} from "./HudHudParallelResearch";
import {publishEmptyMediaStageSignal,singleHeroEmptyMode,singleHeroPhotoUnavailable,homePhotoAttemptMatches,revalidateRetainedHeroPhoto,retainScopedHeroPhoto,type HomePhotoAttempt} from "../lib/hudhud-empty-media-policy.mjs";
import {hudHudVoiceEnabled,setHudHudVoiceEnabled} from "../lib/hudhud-voice-preference";
import HudHudMessengerComposer from "./HudHudMessengerComposer";
import HudHudLightKeyboard from "./HudHudLightKeyboard";
import HudHudQuickReaction from "./HudHudQuickReaction";
import {hudHudQuickReactionBeats} from "../lib/hudhud-quick-reaction.mjs";
import HudHudCardComposer,{type HudHudInlineComposer} from "./HudHudCardComposer";
import {hudHudTapClick} from "../lib/hudhud-tap-click.mjs";
import HudHudTapStateIcon from "./HudHudTapStateIcon";
import HudHudSpeechShelf from "./HudHudSpeechShelf";
import HudHudInCardGame from "./HudHudInCardGame";
import {hudHudAdmitGame,type HudHudGameAccess} from "../lib/hudhud-game-session";
import HudHudGameControls from "../components/HudHudGameControls";
import {HUDHUD_GAME_OPEN_EVENT,isHudHudGameLaunchRequest} from "../lib/hudhud-game-intent";
import {type HudHudSpeechEntry,hudHudSpeechPauseLabel,hudHudUnexpiredTopWords} from "../lib/hudhud-command-speech-review";
import {hudHudQuietNudgeAt,hudHudQuietNudgeText,type HudHudQuietNudge} from "../lib/hudhud-quiet-command-nudge";
import {hudHudLiveWords} from "../lib/hudhud-live-words";
import {hudHudGuestSecondWaitParts} from "../lib/hudhud-guest-voice-caption";
import {HUDHUD_COMPLETED_STORY_HOLD_MS,HUDHUD_CINEMATIC_IMAGE_FADE_MS,HUDHUD_HOME_TOPIC_IMAGE_FADE_MS,hudHudMayRestoreOriginal} from "../lib/hudhud-cinematic-timing";
import {hudHudCinematicTransitionFor} from "../lib/hudhud-single-photo-director";
import {hudHudPreviewRailClearance} from "../lib/hudhud-preview-rail-clearance.mjs";
import {chooseHudHudAmbientVisual} from "../lib/hudhud-presenter-plan";
import {HOME_GALLERY_PHOTOS,HOME_AMBIENT_PHOTOS,photoQuickHudHudQuery,safeGalleryUrl,homeHeroPhotoUrl} from "./search-home-gallery-data";
import type {InterestSlide} from "./home-interest-engine";
import {useHudHudPortraits} from "./useHudHudPortraits";
import {useHudHudTopicImages} from "./useHudHudTopicImages";
import {useHudHudLiveVoicePhotos} from "./useHudHudLiveVoicePhotos";
import {selectHudHudNarratedPhoto} from "../lib/hudhud-narrated-scene-photo";
import {hudHudPublicBeatFocus} from "../lib/hudhud-public-scene-topics";
import {hudHudVisualKeywordCues} from "../lib/hudhud-visual-keyword-timeline";
import {hudHudPhotoMatchesSpokenCue,hudHudSpokenCueAtChar} from "../lib/hudhud-spoken-photo-sync";
import {hudHudPhotoIsRelevant} from "../lib/hudhud-media-relevance";
import {hudHudConversationNeedsNoWebPhotos,hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";
import {hudHudPublicPersonMention,hudHudPublicPersonCaptionMatches} from "../lib/hudhud-live-followup";
import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import HudHudLayeredPresentation from "../components/HudHudLayeredPresentation";
import {HudHudNarrationTrack} from "./HudHudPresentationTracks";
import type {NarrationPhoto} from "./HudHudNarrationBackdrop";
import HudHudContinuousQuranReader from "./HudHudContinuousQuranReader";
import HudHudQuranAnalyticsSlideshow from "../components/HudHudQuranAnalyticsSlideshow";
import {HudHudDirectionLayer,useHudHudDirectionPreview} from "./HudHudDirectionPreview";
import HudHudNanoOrb from "../components/HudHudNanoOrb";
import {requestHudHudFlightMovement} from "../components/hudhud-flight-binding";
import {hudHudOrbMovementIntent,hudHudMovementAcknowledgment} from "../lib/hudhud-orb-movement";
import HudHudProphetCalligraphy from "../components/HudHudProphetCalligraphy";
import {hudHudProphetVisual} from "../lib/hudhud-prophet-visual";
import {useHudHudAudioBands} from "../components/HudHudSpectralWaves";
import HudHudVoiceRibbon from "../components/HudHudVoiceRibbon";
import {VISUALIZER_CHANGE} from "../components/hudhud-visualizer-preference";

import {hudHudCitedVerseKey,hudHudRequestedVerseKey} from "../lib/hudhud-quran-request";
import {adjacentHomeQuranVerseKey} from "../lib/quran-verse-navigation";
import HudHudQuranPlayerControls,{QuranReturnButton} from "./HudHudQuranPlayerControls";
import {useHomeQuranSession,type ReaderVoice} from "./useHomeQuranSession";
import HudHudPillarStage from "../components/HudHudPillarStage";
import HudHudLiveColorStage from "../components/HudHudLiveColorStage";
import HudHudMotionOverlay from "../components/HudHudMotionOverlay";
import {hudHudTrustedIdleGif} from "../lib/hudhud-trusted-idle-gifs";
import {HUDHUD_AESTHETIC_STILLS} from "../lib/hudhud-aesthetic-stills.mjs";
import {HUDHUD_IDLE_HISTORY_KEY,HUDHUD_IDLE_TAB_KEY,
 beginHudHudIdleSession,readHudHudIdleHistory,recordHudHudIdleArtwork,
 chooseHudHudIdleArtwork} from "../lib/hudhud-idle-history.mjs";
import {planHudHudMedia} from "../lib/hudhud-media-director";
import {hudHudTopicTitle,hudHudTopicEmoji} from "../lib/hudhud-presentation-topic";
import {hudHudMayPresentPublicMotion} from "../lib/hudhud-motion-policy";
import {hudHudIdleMotionSubject,HUDHUD_IDLE_MOTION_SUBJECTS} from "../lib/hudhud-idle-motion-deck.mjs";
import {hudHudLiveColorCue,type HudHudColorCue} from "../lib/hudhud-live-color-intent";
import {hudHudProvisionalVisualSubject} from "../lib/hudhud-voice-turn-coordinator";
import HudHudPhotoBrandOverlay from "../components/HudHudPhotoBrandOverlay";
import {decodeHomePhoto,watchHomePhoto} from "../lib/hudhud-rendered-photo";
import {hudHudHeelEvidence} from "../lib/hudhud-footwear-visuals";
import {setHudHudVisibleScene,currentHudHudVisibleScene,isHudHudSceneQuestion,trackHomePhotoWork} from "../lib/hudhud-live-screen-context";
import SearchLandingVideoIntro from "./SearchLandingVideoIntro";
import {UnsplashPhotoCredit,trackUnsplashPhotoSelection} from "../components/UnsplashPhotoCredit";
import {hudHudPillarCard} from "../lib/hudhud-pillar-card";
import {useHudHudCardPositions} from "../components/useHudHudCardPositions";
import HudHudUserIntentCanvas from "./HudHudUserIntentCanvas";
import HudHudImageCredits from "./HudHudImageCredits";
import {creditBook,slideCursor,needsVisibleCredit} from "../lib/hudhud-slide-entry";
import HudHudNumberedBeat from "./HudHudNumberedBeat";
import {hudHudSpokenListCue} from "../lib/hudhud-spoken-list-cue.mjs";
import "./search-magnetic-home.css";
import "./hudhud-tap-confirmation.css";
import "./search-fixed-home-media.css";
import "./search-hudhud-game-integration.css";
import "./search-command-center-resize.css";
import "./search-hudhud-live-words.css";
import "./search-hudhud-cinematic-return.css";
import "./hudhud-live-voice-command.css";
import "./search-hudhud-stable-presentation.css";
import "./hudhud-transparent-command-captions.css";
import "./hudhud-cinematic-speech-info.css";
import "./hudhud-messenger-home.css";
import "./search-qibla-preview.css";

import "./search-hudhud-tight-photo-pricing.css";
import "./search-hudhud-speech-shelf.css";
import "./search-hudhud-idle-motion.css";
import "./search-hudhud-voice-yield.css";
import "./hudhud-user-intent-canvas.css";
import "./hudhud-mic-waterbed.css";
import "./hudhud-calm-game.css";
import "./hudhud-extended-spoken-3d-beats.css";
import "./hudhud-spoken-full-lines.css";
import "./hudhud-voice-magnetic-upgrade.css";
import "./search-hudhud-quran-reader.css";
import "./search-hudhud-quran-layout.css";
import "./hudhud-voice-visual-refresh.css";
import "./search-hudhud-quran-analytics.css";
import HudHudPaneControls,{useHomePanes} from "./HudHudPaneControls";
import "./hudhud-dual-home.css";
import {useThreeHomeCards,ThreeCardReorderGrip,HudHudHomeThirdCard} from "./HudHudHomeThreeCards";
import HudHudHomeVisualizer from "./HudHudHomeVisualizer";
import "./hudhud-home-three-cards.css";

type Props={
  inlineComposer?:HudHudInlineComposer;
  fusionPort?:FusionPort;
  quranAnalytics?:boolean;
  quranAnalyticsUserId?:string|null;
  quranAnalyticsExpanded?:boolean;
  onQuranAnalyticsExpandedChange?:(expanded:boolean)=>void;
  line?:HudHudLine|null;
  errorMessage?:string;
  /** True only after server-verified tier exhaustion, never after a 503. */
  freeLimitReached?:boolean;
  accessTier?:HudHudAccessTier;
  dragStorageKey?:string;
  welcomeText?:string;
  welcomeChars?:number;
  welcomeActive?:boolean;
  closingIllustration?:{src:string;title:string}|null;
  storyboard?:HudHudStoryboardPlayback|null;
  /** Emitted only by a fully finished, uncancelled storyboard run. */
  completedPresentation?:{line:HudHudLine;at:number}|null;
  speaking?:boolean;
  listening?:boolean;
  preparing?:boolean;
  /** Voice audio is fetching; keep a readable Command Center without changing image geometry. */
  voicePending?:boolean;
  /** Exact interim recognition, not generated text or saved audio. */
  liveTranscript?:string;
  /** In-memory unsubmitted picture-request confirmation from the current session. */
  visualConfirmation?:string;
  visualConfirmationChar?:number;
  /** Guest interrupt captions emphasize only the second recognized wait. */
  liveSecondWait?:boolean;
  /** Latest completed voice request (in memory for this visit only). */
  heardText?:string;
  speechHistory?:readonly (HudHudSpeechEntry&{conversationId?:string;turnId?:number})[];
  historyNavigation?:{older?:()=>void;newer?:()=>void};
  actionQuery?:string;
  rawSpeech?:string;
  playbackPaused?:boolean;
  introText?:string;
  night?:boolean;
  question?:string;
  shopSubject?:string;
  onShopNarrate?:HudHudShopVoice;
  onShopInteraction?:()=>void;
  /** Personal chat must never start a public media/web lookup. */
  privateConversation?:boolean;
  /** Separate allowlisted public companion, never raw conversation text. */
  conversationVisualSubject?:string;
  editorial?:boolean;
  /** Guests use the same always-visible compact Command Center as the member landing. */
  forceCommandCenter?:boolean;
  /** All Search Home media stays anchored; no magnetic controls for members or guests. */
  allowCardDrag?:boolean;
  /** Browser microphone Allow/Cancel has completed; never start film under the permission sheet. */
  introPermissionReady?:boolean;
  onPause?:()=>void;
  onOrbListen?:()=>void;
  onMicOff?:()=>void;
  readerVoice?:ReaderVoice;
  readerSession?:string;
  stopWelcome?:()=>void;
  startWelcome?:()=>void;
  deferWelcome?:()=>void;
  settledVoice?:string;
  acceptContinuation?:()=>boolean;
  onPlayFrom?:(index:number,preserveSound?:boolean)=>void;
  onSelectSlide?:(index:number)=>void;
  onReset?:()=>void;
  /** Immediately silence narration when the movie Reset button is pressed. */
  onStopForReset?:()=>void;
  onColorSelected?:()=>void;
  onDescribeMedia?:(description:string)=>void;
  onOrbMovementReply?:(message:string)=>void;
  /** Optional tap-through from an idle slide to an actual search. */
  onIdlePhotoQuery?:(query:string)=>void;
  /** Starts the existing speech recognizer from the user's tap gesture. */
  onCommandCenterTap?:()=>void;
  /** Send typed Home Messenger text through the existing search pipeline. */
  onMessengerSend?:(text:string)=>void;
  /** Composer mic is deliberate and may stop or start the existing recognizer. */
  onMessengerMicrophone?:()=>void;
  onSpeakerToggle?:()=>void;
  speakerOn?:boolean;
};

/** The three intended tiers are informational until verified Stripe checkout
 * and entitlements are ready. These cards never initiate a charge. */
const MEMBERSHIPS=[
 {id:"security",name:"Security Access",rate:"$1",period:"for life",
  summary:"One-time admission. Lifetime basic access and 100 additional HudHud responses.",photo:"Qibla",atmosphere:"Prayer and community"},
 {id:"unlocked",name:"Unlocked",rate:"$5.99",period:"eligible first month",
  summary:"Then $10.99/month. Full HudHud presentations, more styles, and lifetime Security Access included.",photo:"Technology",atmosphere:"Modern technology and science"},
 {id:"pro",name:"Pro",rate:"$100",period:"per year",
  summary:"Annual premium membership. Save $31.88/year vs monthly.",photo:"Cities",atmosphere:"Nature and journeys"}
] as const;

/** Home tabs are voluntary explanations, not a purchase flow.
 * Pricing and limits mirror the membership checkout PREVIEW. */
const MEMBERSHIP_GUIDE={
 security:"One 1Muslim.Live ID and lifetime basic access. A single $1 admission, not a monthly plan.",
 unlocked:"Includes Security Access, expanded HudHud presentations and presentation/style preferences. Eligible first month $5.99, then $10.99/month.",
 pro:"Includes lifetime Security Access and an annual premium HudHud membership for $100 per year."
} as const;

function sceneIllustration(text:string){
 const topic=/\b(?:cars?|vehicles?|driv|road)\b/i.test(text)?"Cars":
  /\b(?:science|ai|code|technology|computer|digital)\b/i.test(text)?"Technology":
  /\b(?:mosque|qur|prayer|salah|islam)\b/i.test(text)?"Qibla":
  /\b(?:city|community|business|people)\b/i.test(text)?"Cities":
  /\b(?:animal|cat|dog)\b/i.test(text)?"Wildlife":"Nature";
 return HOME_GALLERY_PHOTOS.find(photo=>photo.topic===topic)??HOME_GALLERY_PHOTOS[0];
}

/** The shared HudHud Home keeps its voice/player untouched. Verified
 * scripture replaces standard visual storytelling ONLY when the user
 * explicitly requests a Qur’an verse or the narrator cites a verified verse.
 * The idle Home must never force a default verse or start speech/recording.
 */
export default function SearchHudHudCardStack({
 line=null,shopSubject="",onShopNarrate,onShopInteraction,errorMessage="",freeLimitReached=false,accessTier,voicePending=false,dragStorageKey="guest-home",welcomeText="",welcomeChars=0,welcomeActive=false,closingIllustration=null,storyboard=null,completedPresentation=null,speaking=false,listening=false,preparing=false,liveTranscript="",visualConfirmation="",visualConfirmationChar=-1,liveSecondWait=false,heardText="",speechHistory=[],historyNavigation,actionQuery="",rawSpeech="",playbackPaused=false,
 introText="As-salamu alaykum. Ask HudHud what you would like to explore.",night=false,question="",privateConversation=false,conversationVisualSubject="",editorial=false,forceCommandCenter=false,allowCardDrag=false,introPermissionReady=true,stopWelcome,startWelcome,deferWelcome,settledVoice="",onOrbListen,onMicOff,readerVoice,readerSession="",onPause,acceptContinuation,onPlayFrom,onSelectSlide,onReset,onStopForReset,onColorSelected,onDescribeMedia,onOrbMovementReply,onIdlePhotoQuery,fusionPort,onCommandCenterTap,onMessengerSend,onMessengerMicrophone,onSpeakerToggle,speakerOn=true,quranAnalytics=false,quranAnalyticsUserId=null,quranAnalyticsExpanded=false,onQuranAnalyticsExpandedChange,inlineComposer
}:Props){
 const limitOffer=hudHudLimitOffer(accessTier??null);
 const drag=useHudHudCardPositions(dragStorageKey,allowCardDrag);
 const audioBands=useHudHudAudioBands();
 // The live production Home remains unchanged until an explicit request.
 // A game occupies only the existing photo and pricing regions; no old Home
 // Search, Messenger, Command Center or Explore components get copied.
 const [gamePhase,setGamePhase]=useState<"off"|"intro"|"playing"|"closing">("off");
 const [gameAccess,setGameAccess]=useState<HudHudGameAccess>("preview");
 const [gameTrialPrompt,setGameTrialPrompt]=useState(false);
 const gameSeenThisMount=useRef(false);
 const gameIsOpen=useRef(false);
 const gameTimer=useRef<number|null>(null);
 const lastGameCommand=useRef("");
 const openRequestedGame=()=>{
  if(gameIsOpen.current)return;
  gameIsOpen.current=true;
  let store:Storage|null=null;
  try{store=window.sessionStorage}catch{}
  const access=hudHudAdmitGame(store,gameSeenThisMount.current);
  gameSeenThisMount.current=true;
  setGameAccess(access);
  setGameTrialPrompt(false);
  if(gameTimer.current)window.clearTimeout(gameTimer.current);
  setGamePhase("intro");
  gameTimer.current=window.setTimeout(()=>setGamePhase("playing"),1850);
 };
 const exitRequestedGame=()=>{
  if(!gameIsOpen.current)return;
  gameIsOpen.current=false;
  if(gameTimer.current)window.clearTimeout(gameTimer.current);
  setGamePhase("closing");
  gameTimer.current=window.setTimeout(()=>setGamePhase("off"),1050);
 };
 const finishGameTrial=()=>{
  setGameTrialPrompt(true);
  exitRequestedGame();
 };
 // The optional post-game invitation gently disappears if not tapped.
 useEffect(()=>{
  if(!gameTrialPrompt)return;
  const timer=window.setTimeout(()=>setGameTrialPrompt(false),9_000);
  return()=>window.clearTimeout(timer);
 },[gameTrialPrompt]);
 const hearGameInvitation=()=>{
  // Route the opt-in tap through the EXISTING HudHud response/voice path.
  // Never create a parallel browser speech engine or enable microphone.
  if(!onMessengerSend)return;
  if(!speakerOn)onSpeakerToggle?.();
  setGameTrialPrompt(false);
  onMessengerSend("Tell me briefly about optional one-dollar lifetime One Muslim access or donating for the sake of Allah. Please reassure me there is no obligation to contribute.");
 };
 useEffect(()=>{
  const open=()=>openRequestedGame();
  window.addEventListener(HUDHUD_GAME_OPEN_EVENT,open);
  return()=>{window.removeEventListener(HUDHUD_GAME_OPEN_EVENT,open);
   if(gameTimer.current)window.clearTimeout(gameTimer.current)};
 },[]);
 useEffect(()=>{
  // A final submitted explicit phrase is valid for either guest or member.
  // An incidental mention or a caption from a lesson is never enough.
  const final=(question||heardText).trim();
  if(isHudHudGameLaunchRequest(final)){
   if(lastGameCommand.current!==final){lastGameCommand.current=final;openRequestedGame();}
  }else if(!final)lastGameCommand.current="";
 },[question,heardText]);
 const [micTapNotice,setMicTapNotice]=useState("");
 const [micNoticeEpoch,setMicNoticeEpoch]=useState(0);
 const expectedMicState=useRef<boolean|null>(null);
 const firstCanvasTap=useRef(true);
 const [micBounce,setMicBounce]=useState(false);
 const micBounceTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(micBounceTimer.current!==null)window.clearTimeout(micBounceTimer.current)},[]);
 const pulseMicCanvas=()=>{
  if(micBounceTimer.current!==null)window.clearTimeout(micBounceTimer.current);
  setMicBounce(false);
  // Restart the soft waterbed impulse without reflowing the white panel.
  window.requestAnimationFrame(()=>setMicBounce(true));
  micBounceTimer.current=window.setTimeout(()=>{setMicBounce(false);micBounceTimer.current=null},1040);
 };
 const [speakerTapNotice,setSpeakerTapNotice]=useState("");
 const [speakerTapEpoch,setSpeakerTapEpoch]=useState(0);
 const announceMic=(message:string)=>{setMicTapNotice(message);setMicNoticeEpoch(epoch=>epoch+1)};
 const togglePanelMicrophone=(canvasTap=false)=>{
  const action=canvasTap?(onCommandCenterTap||onMessengerMicrophone):
   (onMessengerMicrophone||onCommandCenterTap);
  if(!canvasTap&&listening&&onMicOff){
   expectedMicState.current=false;onMicOff();return;
  }
  if(!action)return;
  firstCanvasTap.current=false;
  pulseMicCanvas();hudHudTapClick(speakerOn);
  // A tap inside the Command Center is a SAFE re-arm, not a toggle-off.
  // The mic's explicit pause/off control still turns recognition off.
  expectedMicState.current=true;
  if(listening){announceMic("Mic on");return}
  announceMic(""); // Tell the truth: only native recognition onstart means ON.
  action();
 };
 useEffect(()=>{
  if(expectedMicState.current!==null&&expectedMicState.current===listening){
   expectedMicState.current=null;
   announceMic(listening?"Mic on":"Mic off");
  }
 },[listening]);
 useEffect(()=>{
  if(!micTapNotice)return;
  const timer=window.setTimeout(()=>{
   if(expectedMicState.current===true&&!listening){
    expectedMicState.current=null;announceMic("Microphone not active. Check browser permission.");
   }else setMicTapNotice("");
  },expectedMicState.current===true?2600:2200);
  return()=>window.clearTimeout(timer);
 },[micTapNotice,micNoticeEpoch,listening]);
 // The first actual interim result supersedes the one-shot mic notice.
 // It must never reappear behind/above the user's live spoken words.
 useEffect(()=>{
  if(!liveTranscript.trim())return;
  expectedMicState.current=null;
  setMicTapNotice("");
 },[liveTranscript]);
 useEffect(()=>{
  if(!speakerTapNotice)return;
  const timer=window.setTimeout(()=>setSpeakerTapNotice(""),1600);
  return()=>window.clearTimeout(timer);
 },[speakerTapNotice]);
 const togglePhotoSpeaker=()=>{
  if(!onSpeakerToggle&&!editorial)return;
  // In guest/unauthenticated Home the shared voice preference is an
  // independent, safe fallback even if an upper route omits the callback.
  if(onSpeakerToggle)onSpeakerToggle();
  else setHudHudVoiceEnabled(!hudHudVoiceEnabled());
  setSpeakerTapNotice(speakerOn?"Speaker off.":"Speaker on.");
  setSpeakerTapEpoch(epoch=>epoch+1);
 };

 // Direct requests and actual verse/citation scenes use ONE white reader.
 // Exact verse text comes ONLY from our existing first-party verified route.
 const hasReply=Boolean(line?.content.trim());
 // Both local dispatchers explicitly mark the canonical identity reply. This
 // visual-only exception never changes the private-chat classification.
 const localIdentity=Boolean(hasReply&&!preparing&&line?.homeVisual==="identity");
 const scenes=useMemo(()=>line?buildHudHudStoryboard(line):[],[line]);
 const sceneIndex=storyboard&&hasReply?Math.max(0,Math.min(storyboard.sceneIndex,scenes.length-1)):-1;
 const scene=sceneIndex>=0?scenes[sceneIndex]:null;
 const salahGuide=Boolean(line?.salahGuide&&!privateConversation);
 const salahRequest=!privateConversation&&hudHudSalahGuideIntent(question);
 const prayerScene=scene||scenes[0];
 const prayerStep=salahGuide&&prayerScene?.kind==="passage"?prayerScene.prayerStep:null;
 // Warm just the six fixed local files while the ordinary request is preparing.
 useEffect(()=>{if(!salahRequest&&!salahGuide)return;for(const pose of Object.values(SALAH_ILLUSTRATIONS)){const img=new Image();img.src=pose.src}},[salahRequest,salahGuide]);
 const quranScene=scene||(hasReply?scenes[0]:null);
 const verseCandidate=salahGuide?null:hudHudRequestedVerseKey(question)||(quranScene?.kind==="verse"?quranScene.verse.key:hudHudCitedVerseKey(quranScene?.narration||""));
 // Dismiss only this citation in this turn. Later references can still open.
 const [dismissedVerse,setDismissedVerse]=useState<{line:typeof line;session:string;key:string|null}|null>(null);
 const dismissed=dismissedVerse?.line===line&&dismissedVerse?.session===readerSession&&dismissedVerse?.key===verseCandidate;
 const requestedVerseKey=editorial&&!allowCardDrag&&!privateConversation?
  (dismissed?null:verseCandidate):null;
 const canToggleNarration=Boolean(hasReply&&!requestedVerseKey&&onPause&&
  (storyboard?.playing||playbackPaused));
 // The chapter and both playback controls belong to this one Home session.
 // New requests receive fresh tokens even when the same ayah is requested twice.
 const presentationSession=readerSession||storyboard?.sessionId||question;
 const [followState,setFollowState]=useState({session:presentationSession,following:true});
 const followNarration=followState.session!==presentationSession||followState.following;
 const updateFollow=(following:boolean)=>setFollowState({session:presentationSession,following});
 // One dock follows the active physical pane. The movie editor keeps its
 // own controls, audio callbacks, slide cursor and one-second visibility.
 const [editorHost,setEditorHost]=useState<HTMLDivElement|null>(null);
 const [creditHost,setCreditHost]=useState<HTMLDivElement|null>(null);
 const [creditFooterHost,setCreditFooterHost]=useState<HTMLDivElement|null>(null);
 const [narrationReel,setNarrationReel]=useState<{session:string;photos:NarrationPhoto[]}|null>(null);
 const acceptNarrationPhotos=useCallback((photos:NarrationPhoto[])=>setNarrationReel(previous=>previous?.session===presentationSession&&JSON.stringify(previous.photos)===JSON.stringify(photos)?previous:{session:presentationSession,photos}),[presentationSession]);
 const creditHistory=useMemo(creditBook,[presentationSession,hasReply]);
 const readerIdentity=readerSession+"|"+(requestedVerseKey||"");
 const reader=useHomeQuranSession(requestedVerseKey,readerIdentity,readerVoice,speakerOn,
  preparing||freeLimitReached,()=>{
   if(storyboard?.playing&&!playbackPaused)onPause?.();
   else if(!playbackPaused&&(speaking||voicePending))onStopForReset?.();
  });
 const verseLookupKey=reader.key,recitation=reader.arabic;
 const queryVerseVisible=reader.ready&&!!verseLookupKey;
 const selectQuranVerse=(key:string)=>reader.select(key);
 const playQuranVerse=reader.toggleArabic;
 // The header X ends the whole session. Only the center control resumes a story.
 const closeEntirePresentation=()=>{
  reader.stop();onStopForReset?.();onReset?.();
 };
 const embeddedStory=Boolean(hasReply&&storyboard&&line?.presentation?.kind!=="verse"&&
  (quranScene?.kind!=="verse"||sceneIndex+1<scenes.length));
 const returnToStory=()=>{
  if(!embeddedStory){closeEntirePresentation();return}
  reader.stop();
  setDismissedVerse({line,session:readerSession,key:requestedVerseKey});
  if(quranScene?.kind==="verse")onPlayFrom?.(sceneIndex+1,true);
  else if(playbackPaused)onPause?.();
  else if(!storyboard?.playing)onPlayFrom?.(Math.max(0,sceneIndex),true);
 };
 const explanation=reader.explanation;
 const explaining=explanation?.status==="loading"||explanation?.status==="speaking";
 useEffect(()=>{if(!playbackPaused&&(speaking||voicePending))reader.stop()},[speaking,voicePending,playbackPaused,reader.stop]);
 const [selectedPlan,setSelectedPlan]=useState(0);
 // Nothing is advertised until someone explicitly taps a membership tab.
 const [openedOffer,setOpenedOffer]=useState<number|null>(null);
 const [magnetTour,setMagnetTour]=useState(false);
 const magnetReset=useRef(drag.reset);
 const magnetNarrate=useRef(onDescribeMedia);
 magnetReset.current=drag.reset;
 magnetNarrate.current=onDescribeMedia;
 // Introduce the new tactile layout only once per visitor/device. This
 // never triggers a search, charges anyone, or starts recording the user.
 // HudHud's existing audio player may decline autoplay until permitted.
 useEffect(()=>{
  if(!editorial||!allowCardDrag||dragStorageKey==="member-loading"||hasStorageTour()||typeof window==="undefined")return;
  let start=0,end=0,stopped=false;
  const launch=()=>{
   if(document.hidden||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   const key="1muslim:hudhud:magnet-tour:v1:"+dragStorageKey;
   try{if(localStorage.getItem(key)==="1")return;localStorage.setItem(key,"1")}catch{}
   setMagnetTour(true);
   magnetNarrate.current?.("MashaAllah! This is your new HudHud presentation. You can move the small image and the talk box around. Tap the image again to restore the beautiful layout.");
   end=window.setTimeout(()=>{setMagnetTour(false);magnetReset.current()},8300);
  };
  // A scene is introduced after its initial paint, not before it appears.
  start=window.setTimeout(()=>{if(!stopped)launch()},1800);
  return()=>{stopped=true;window.clearTimeout(start);window.clearTimeout(end);setMagnetTour(false)};
  function hasStorageTour(){
   if(typeof window==="undefined")return true;
   try{return localStorage.getItem("1muslim:hudhud:magnet-tour:v1:"+dragStorageKey)==="1"}catch{return false}
  }
 },[editorial,dragStorageKey]);

 // The original Key Passages reader now lives INSIDE the existing glass
 // Command Center. The photo, membership row and card geometry do not change.
 const commandScroll=useRef<HTMLDivElement>(null);
 // The currently speaking person owns one permanently visible stage;
 // history has its own scroll area below, never under their words.
 const activeSpeechScroll=useRef<HTMLDivElement>(null);
 const speechHistoryScroll=useRef<HTMLElement>(null);
 const [resetFading,setResetFading]=useState(false);
 const resetFadeTimer=useRef<number|null>(null);
 const [departingScene,setDepartingScene]=useState<string|null>(null);
 const departingTimer=useRef<number|null>(null);
 const previousScene=useRef<{line:HudHudLine|null;index:number;text:string}|null>(null);
 const previousCinema=useRef<{key:string;phrase:string;motion:string}|null>(null);
 const [outgoingCinema,setOutgoingCinema]=useState<{key:string;phrase:string;motion:string}|null>(null);
 const outgoingCinemaTimer=useRef<number|null>(null);
 // The Command Center's height is a LOCAL, in-session presentation choice.
 // Do not move/resize the visual hero or the three membership tiles.
 const COMMAND_HEIGHT_DEFAULT=218;
 const [commandHeight,setCommandHeight]=useState(COMMAND_HEIGHT_DEFAULT);
 const commandHeightManuallySet=useRef(false);
 const [commandResizing,setCommandResizing]=useState(false);
 const resizeGesture=useRef<{id:number;y:number;height:number;moved:boolean}|null>(null);
 const resizeMax=()=>typeof window==="undefined"?510:Math.max(310,Math.min(510,Math.floor(window.innerHeight*.68)));
 const clampResize=(height:number)=>Math.max(175,Math.min(resizeMax(),Math.round(height)));
 const toggleCommandHeight=()=>{commandHeightManuallySet.current=true;setCommandHeight(old=>old>=390?COMMAND_HEIGHT_DEFAULT:resizeMax())};
 const resizeStart=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  if(event.button!==0&&event.pointerType==="mouse")return;
  event.preventDefault();event.stopPropagation();
  commandHeightManuallySet.current=true;
  resizeGesture.current={id:event.pointerId,y:event.clientY,height:commandHeight,moved:false};
  setCommandResizing(true);
  try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}
 };
 const resizeMove=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  const gesture=resizeGesture.current;
  if(!gesture||gesture.id!==event.pointerId)return;
  const delta=event.clientY-gesture.y;
  if(Math.abs(delta)>=5)gesture.moved=true;
  if(gesture.moved)setCommandHeight(clampResize(gesture.height+delta));
  event.stopPropagation();
 };
 const resizeEnd=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  const gesture=resizeGesture.current;
  if(!gesture||gesture.id!==event.pointerId)return;
  resizeGesture.current=null;setCommandResizing(false);
  if(!gesture.moved)toggleCommandHeight();
  try{event.currentTarget.releasePointerCapture(event.pointerId)}catch{}
  event.stopPropagation();
 };
 const resizeCancel=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  resizeGesture.current=null;setCommandResizing(false);event.stopPropagation();
 };
 const resizeKey=(event:ReactKeyboardEvent<HTMLButtonElement>)=>{
  const step=event.shiftKey?64:24;
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();event.stopPropagation();
   setCommandHeight(value=>clampResize(value+(event.key==="ArrowDown"?step:-step)));
  }else if(event.key==="Home"){
   event.preventDefault();setCommandHeight(COMMAND_HEIGHT_DEFAULT);
  }else if(event.key==="End"){
   event.preventDefault();setCommandHeight(resizeMax());
  }
 };
 const narratedWord=useRef<HTMLSpanElement>(null);
 const manualReadUntil=useRef(0);
 const autoReturnInteracted=useRef(false);
 const nasaOpen=useRef(false);
 // A real completed narration (not Reset, Pause, or a short interruption)
 // may play the brand film ONCE, after its final frame and fade-out.
 const [postStoryAdAt,setPostStoryAdAt]=useState<number|null>(null);
 const lastBrandedStory=useRef<number|null>(null);
 const readerInteracted=()=>{
  manualReadUntil.current=Date.now()+5000;
  // Explicit review/scrolling after a finished story keeps that story
  // available; automated idle return must not interrupt a reader.
  if(completedPresentation?.line===line)autoReturnInteracted.current=true;
 };
 // The fee description is an onboarding-only speech. From the first real
 // search onward this exact glass card becomes HudHud's speech/overview box.
 const [searchedBefore,setSearchedBefore]=useState(false);
 const firstSearchKey="1muslim:hudhud:home-first-search:v1:"+dragStorageKey;
 useEffect(()=>{
  try{setSearchedBefore(localStorage.getItem(firstSearchKey)==="1")}
  catch{setSearchedBefore(false)}
 },[firstSearchKey]);
 // A manual switch is attached to the exact answer. A new answer always
 // displays its own presentation immediately, regardless of the old toggle.
 const [membershipChoice,setMembershipChoice]=useState<{line:HudHudLine|null;open:boolean}>({line:null,open:false});
 // After a member explicitly opens the story for review, keep it available
 // for swipes. Normal first-run narration ALWAYS returns to membership.
 // Manual story review is controlled solely by membershipChoice; no duplicate state.
 const [galleryPage,setGalleryPage]=useState(0);
 // The ambient reel replaces ONLY idle imagery: narration, tier cards, and
 // Command Center keep their existing geometry and behavior.
 const [galleryCycle,setGalleryCycle]=useState<{current:number;previous:InterestSlide|null}>({current:0,previous:null});
 const [reel,setReel]=useState(emptyReel);
 const lastIdleInteraction=useRef(0);
 const idleClipStarted=useRef(false);
 const idleSessionId=useRef("");
 const idleHistoryRef=useRef<ReturnType<typeof readHudHudIdleHistory>>([]);
 const idleDeckExhausted=useRef(false);
 const [idleHistoryReady,setIdleHistoryReady]=useState(false);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const topWordFirstSeen=useRef<Map<string,number>>(new Map());
 const [liveTopWords,setLiveTopWords]=useState<ReturnType<typeof hudHudMessengerCaptionWords>>([]);
 const [gridViewRequest,setGridViewRequest]=useState(0);
 const captionLineBirths=useRef<Map<string,number>>(new Map());
 const captionOwner=useRef<{line:HudHudLine|null;scene:number}>({line:null,scene:-1});
 const captionProgress=useRef(-1);
 const [captionClock,setCaptionClock]=useState(0);
 // TypeX movement uses an elapsed-time clock that excludes presentation pause.
 // CSS animation is also paused, so a long photo tap never ages out captions.
 const captionPauseClock=useRef({pausedAt:0,totalPaused:0});
 const speechReviewGesture=useRef<{x:number;y:number}|null>(null);
 // Temporary mic-state handoffs do not change the true user-inactivity clock.
 const quietSince=useRef<number|null>(null);
 const micListeningNow=useRef(listening);
 micListeningNow.current=listening;
 const [quietNudge,setQuietNudge]=useState<HudHudQuietNudge>("none");
 const [quietEpoch,setQuietEpoch]=useState(0);
 // Only confirmed public topics can trigger media retrieval.
 const voiceLabel=actTopic(settledVoice);
 const fastPhoto=useHudHudLiveVoicePhotos({
  liveTranscript:"",question,
  enabled:Boolean(preparing&&editorial&&!allowCardDrag&&!privateConversation&&!requestedVerseKey&&!visualConfirmation.trim()&&!voiceLabel&&!salahRequest&&!salahGuide)
 });
 const rapidPhotoSubject=localIdentity?"":fastPhoto.subject;
 // Interim speech is local. Only committed, public subjects may leave Home.
 const livePerson=!privateConversation&&!rapidPhotoSubject&&preparing&&!hudHudProphetVisual(question)&&!/(?:text[- ]only|no (?:images|pictures|photos)|my |our |your )/i.test(question)?hudHudPublicPersonMention(question):null;
 const [personPreview,setPersonPreview]=useState<{subject:string;photo:HudHudImage|null}|null>(null);
 useEffect(()=>{
  if(!livePerson)return;
  const controller=new AbortController();
  let active=true;
  void fetch("/api/web-search/images?q="+encodeURIComponent("portrait::"+livePerson),{
   cache:"no-store",signal:controller.signal
  }).then(async res=>res.ok?await res.json() as {results?:HudHudImage[]}:null)
   .then(payload=>{
    if(!active||controller.signal.aborted)return;
    const photo=payload?.results?.find(item=>
     hudHudPublicPersonCaptionMatches(item.title,livePerson)&&
     hudHudFamilyPhotoMetadataAllowed(item)&&hudHudPhotoIsSuitableDisplayFormat(item,question)&&
     Boolean(safeGalleryUrl(item.imageUrl)&&safeGalleryUrl(item.pageUrl)))||null;
    setPersonPreview({subject:livePerson,photo});
   }).catch(()=>{/* Keep the existing image if an upstream lookup fails. */});
  return()=>{active=false;controller.abort()};
 },[livePerson]);
 const quickPersonPhoto=livePerson&&personPreview?.subject===livePerson?personPreview.photo:null;
 const quickPersonActive=Boolean(quickPersonPhoto);
 // Keep the same auto-expanded panel for the ENTIRE presentation, including
 // silent slides, pauses, manual navigation and the final held frame. It
 // returns to its original size only when the movie Reset clears the answer.
 // Owner-approved monotonic expansion: new scenes or transcript growth never
 // implicitly shrink the Command Center; only the user can manually resize.
 useEffect(()=>{
  if((!editorial||allowCardDrag)&&(hasReply||Boolean(liveTranscript.trim())))
   setCommandHeight(current=>Math.max(current,clampResize(COMMAND_HEIGHT_DEFAULT*2)));
 },[line,hasReply,liveTranscript]);
 useEffect(()=>{
  // A NEW spoken query interrupts the old cinematic reset. Do not let an
  // earlier delayed Reset erase a newer chat/search turn mid-presentation.
  if(resetFadeTimer.current!==null){window.clearTimeout(resetFadeTimer.current);resetFadeTimer.current=null}
  setResetFading(false);
 },[line,question,preparing]);
 useEffect(()=>()=>{if(resetFadeTimer.current!==null)window.clearTimeout(resetFadeTimer.current);
  if(departingTimer.current!==null)window.clearTimeout(departingTimer.current)},[]);
 const requestPresentationReset=()=>{
  if(resetFadeTimer.current!==null)return;
  reader.stop();
  onStopForReset?.(); // Stop audio immediately, not after the visual fade.
  setResetFading(true);
  resetFadeTimer.current=window.setTimeout(()=>{
   resetFadeTimer.current=null;
   onReset?.(); // Clear the presentation, restoring clean white HudHud.
  },HUDHUD_CINEMATIC_IMAGE_FADE_MS);
 };
 // Voice exit and on-screen Reset share one film fade; voice does NOT turn
 // the microphone off. The parent handles clearing its own conversation.
 useEffect(()=>{
  const finish=()=>{if(requestedVerseKey)closeEntirePresentation();
   else if(hasReply)requestPresentationReset();
   else {onStopForReset?.();onReset?.()}};
  window.addEventListener("1muslim:hudhud:voice-finish-presentation",finish);
  return()=>window.removeEventListener("1muslim:hudhud:voice-finish-presentation",finish);
 },[hasReply,line,onStopForReset,onReset,requestedVerseKey,reader.stop]);
 // Do not guess completion from playing=false (also used by Pause, Next,
 // failed TTS and background tabs). Only the owner audio engine emits this
 // marker after finishing the actual last narration scene. Leave the final
 // frame visible for SIX full seconds, then dissolve to the original Home.
 useEffect(()=>{
  autoReturnInteracted.current=false;
 },[line,completedPresentation?.at]);
 // A new question/voice command always interrupts a post-story brand film.
 // During the final 1s Reset fade, the previous question is still mounted:
 // don't cancel the ad until that answered turn has actually been reset.
 useEffect(()=>{
  if(postStoryAdAt!==null&&(preparing||Boolean(liveTranscript.trim())||
   Boolean(question.trim()&&!resetFading)))setPostStoryAdAt(null);
 },[postStoryAdAt,preparing,liveTranscript,question,resetFading]);

 // Real HudHud questions, speech and errors ALWAYS supersede an optional
 // membership explanation. A tab is informational, not a voice command.
 const showingOffer=openedOffer!==null&&!hasReply&&!preparing&&!question.trim()&&
  !liveTranscript.trim()&&!errorMessage.trim();
 // Keep one mounted speech surface from landing through the full presentation.
 // Text changes must never remount the card or push pricing into a second row.
 const commandCenter=searchedBefore||hasReply||preparing||Boolean(question.trim())||
  Boolean(liveTranscript.trim())||Boolean(visualConfirmation.trim())||listening||Boolean(errorMessage.trim())||forceCommandCenter||voicePending||showingOffer||
  (editorial&&!allowCardDrag);
 useEffect(()=>{
  if(hasReply||preparing||question.trim()||liveTranscript.trim())setOpenedOffer(null);
 },[hasReply,preparing,question,liveTranscript]);
 useEffect(()=>{
  if(!hasReply&&!preparing&&!question.trim())return;
  setSearchedBefore(true);
  try{localStorage.setItem(firstSearchKey,"1")}catch{}
 },[hasReply,preparing,question,firstSearchKey]);
 // Two physical cards always stay mounted. Narration overlays them only
 // while active; the original photo and pricing return after the last word.
 const isAnswerMode=false;
 const live=preparing||speaking||Boolean(storyboard?.playing)||playbackPaused;
 const showingMembership=hasReply&&membershipChoice.open&&membershipChoice.line===line;
 // HudHud owns the presentation stage after an answer completes. Never
 // automatically replace the final relevant image with a membership offer.
 // The existing voluntary "View memberships" action remains available, and
 // the choice can still be reversed with "Review HudHud's story".
 // A future Settings preference can make this optional; no persisted toggle
 // or payment/access behavior is introduced in this release.
 // Automated transitions and manual swipes use ONE two-session exclusion
 // ledger. On exhaustion, hold a beautiful breathing still rather than
 // quietly repeating a photo or GIF from this or the last two visits.
 const plan=MEMBERSHIPS[selectedPlan]??MEMBERSHIPS[0];
 useEffect(()=>{if(commandScroll.current)commandScroll.current.scrollTop=0},[openedOffer]);
 // One opening photo cannot satisfy an entire narrated list. Allow the
 // existing image provider to resolve each numbered beat independently.
 const hasSceneBeats=scenes.filter(item=>item.kind==="passage").length>1;
 const keywordCues=useMemo(()=>hudHudVisualKeywordCues(question,line?.content||"",20),
  [question,line?.content]);
 // One text slide can mention many different landmarks. Do not let a single
 // earlier result prevent a bounded public topic-specific image fetch.
 const multiKeywordSpeech=keywordCues.length>1;
 // Unrelated image-provider thumbnails cannot suppress an exact named title.
 const africa=africaRequest(question);
 const usablePrimaryImageCount=!hudHudConversationNeedsNoWebPhotos(question)?(line?.images||[]).filter(image=>
  hudHudFamilyPhotoMetadataAllowed(image)&&hudHudPhotoIsSuitableDisplayFormat(image,question)&&hudHudPhotoIsRelevant(image.title,question,"")).length:0;
 // A three-photo initial response must NOT suppress gathering more verified
 // choices. Narration may use up to eight unique relevant photos per search.
 const compound=privateConversation?null:visualLock(question);
 const hasMatchingPrimaryImage=usablePrimaryImageCount>=8&&!compound;
 // Direction is a transient, scene-scoped overlay, not the presentation
 // owner. Never use the full assistant response as a direction trigger.
 const directionPreview=useHudHudDirectionPreview({
  enabled:editorial&&!allowCardDrag&&!privateConversation&&!requestedVerseKey&&!quranAnalytics&&!freeLimitReached&&!shopSubject&&!resetFading&&gamePhase==="off"&&!salahGuide,
  session:presentationSession,question,
  narration:!preparing&&(scene?.kind==="passage"||scene?.kind==="answer")?scene.narration:"",
  activeChar:storyboard?.activeChar??-1,sceneIndex
 });
 const directionMode=directionPreview.mode;
 const directDirectionRequest=directionPreview.direct;
 const prophetVisual=!salahGuide&&!requestedVerseKey&&!directionMode?
  hudHudProphetVisual(question,preparing?"":scene?.narration||"",storyboard?.activeChar??-1):null;
 // A direct request has one visible hero. A second independently animated
 // copy could hide it just as the speaker begins. Keep the layered director
 // for narrated stories, which still have multiple timed scenes.
 const reactionBeats=editorial&&!allowCardDrag&&!freeLimitReached&&!preparing&&!resetFading&&!welcomeActive&&!liveTranscript.trim()&&
  !requestedVerseKey&&!quranAnalytics&&!salahRequest&&!salahGuide&&!directionMode&&!prophetVisual&&!localIdentity&&!shopSubject&&!inlineComposer?.active&&gamePhase==="off"&&
  !errorMessage.trim()&&!hudHudLiveColorCue(question)&&!quickPersonActive&&line?.role==="assistant"&&
  (!line.homeVisual||line.homeVisual==="answer")&&(!line.presentation||line.presentation.kind==="text")&&
  !line.verses?.length&&!line.verifiedHadith&&!line.profileAvatar&&!line.matches?.length&&!line.webResult?
  hudHudQuickReactionBeats(question,line.content):[];
 const quickReaction=reactionBeats.length>0;
 const singleHero=salahGuide||quickReaction||line?.homeVisual==="photo"||line?.homeVisual==="reference"||line?.homeVisual==="unavailable"||localIdentity;
 const noWebPhotos=salahRequest||salahGuide||quickReaction||isHudHudSceneQuestion(question)||line?.homeVisual==="reference"||line?.homeVisual==="unavailable"||hudHudConversationNeedsNoWebPhotos(question)||localIdentity;
 const topicSearching=useRef(false);
 const topicImages=useHudHudTopicImages(privateConversation||requestedVerseKey||directDirectionRequest||noWebPhotos?"private":question,
  privateConversation||requestedVerseKey||directDirectionRequest||noWebPhotos?"":line?.content||"",
  Boolean(privateConversation||requestedVerseKey||directDirectionRequest||noWebPhotos)||hasMatchingPrimaryImage&&!hasSceneBeats&&!multiKeywordSpeech,0,topicSearching);
 // Never keep showing an unrelated idle photo for "invention of computers".
 // Use the exact source-backed image from the already running topic search
 // as soon as it resolves, without waiting for the AI narration response.
 const pendingPhoto=!salahRequest&&!salahGuide&&preparing&&!rapidPhotoSubject&&!requestedVerseKey&&!directionMode&&!hudHudConversationNeedsNoWebPhotos(question)?topicImages.find(photo=>
  topicalTitle(photo.title,question)&&hudHudFamilyPhotoMetadataAllowed(photo)&&hudHudPhotoIsSuitableDisplayFormat(photo,question)&&(compound?visualEvidence(photo.title,compound):africa||hudHudPhotoIsRelevant(photo.title,question,""))&&safeGalleryUrl(photo.imageUrl))||null:null;
 // One media director at a time: a live explicit photo request temporarily
 // suppresses the old full-story visual overlay, not its audio or Command Center.
 const [heldColorCue,setHeldColorCue]=useState<HudHudColorCue|null>(null);
 const conversationVisualActive=Boolean(privateConversation&&editorial&&!allowCardDrag&&!preparing&&hasReply&&!freeLimitReached&&!showingMembership&&!requestedVerseKey&&!directionMode&&!quranAnalytics&&!prophetVisual&&!salahRequest&&!salahGuide&&!resetFading&&!heldColorCue&&!localIdentity&&!quickReaction&&gamePhase==="off"&&!line?.verses?.length&&!line?.verifiedHadith&&!errorMessage.trim()&&hudHudConversationVisualQueryAllowed(conversationVisualSubject));
 const presentationVisible=hasReply&&!showingMembership&&!quickPersonActive&&!pendingPhoto&&!rapidPhotoSubject&&!heldColorCue&&line?.homeVisual!=="unavailable"&&!quickReaction&&!conversationVisualActive;
 useEffect(()=>{setGalleryPage(0);setPromotedPhoto(null)},[question,line]);
 // Only actual spoken numbered/bulleted passages get a matching 3D beat.
 // Only one stage owns the count and provider label for a given frame.
 const layeredMedia=!singleHero&&presentationVisible&&!requestedVerseKey&&!directDirectionRequest;
 const lastSlide=useRef({session:presentationSession,index:0});
 const slideIndex=slideCursor(lastSlide.current,presentationSession,storyboard?.sceneIndex,scenes.length);
 useLayoutEffect(()=>{lastSlide.current={session:presentationSession,index:slideIndex}},[presentationSession,slideIndex]);
 const spokenBeat=scene?hudHudSpokenListCue(scene.narration,scene.kind):null;
 // Show a clearly labeled educational card until a specific verified
 // photograph becomes available, rather than leaving a giant white frame.
 const pillarCard=localIdentity?null:hudHudPillarCard(question,scene?.narration||line?.content||"");
 // Only this existing guest Search Home Command Center can grow downward;
 // keep Qur'an/hadith media and the picture/tier geometry unchanged.
 const [commandGrowthUnlocked,setCommandGrowthUnlocked]=useState(false);
 useEffect(()=>{if(Boolean(liveTranscript.trim())||hasReply)setCommandGrowthUnlocked(true)},
  [liveTranscript,hasReply]);
 const commandResizable=Boolean(commandCenter&&!showingOffer&&(editorial||hasReply||commandGrowthUnlocked));
 const narration=(scene?.narration?.trim()||line?.content?.trim()||introText).slice(0,620);
 const activeChar=scene&&(speaking||playbackPaused||Boolean(storyboard?.playing))
  ?Math.max(0,Math.min(scene.narration.length,storyboard?.activeChar??0)):0;
 const exactBeat=sentenceSubject(question,scene?.narration||"",activeChar);
 const [rejected,setRejected]=useState<{line:typeof line;urls:string[]}|null>(null);
 const blockedByOwner=rejected?.line===line?rejected?.urls:undefined;
 const [failedSources,setFailedSources]=useState<{turn:typeof line;session:string;urls:string[]}|null>(null);
 const failedUrls=failedSources?.turn===line&&failedSources?.session===readerSession?failedSources?.urls:undefined;
 const sourceImages=useMemo(()=>{
  const seen=new Set<string>();
  if(line?.homeVisual==="unavailable"||salahGuide||salahRequest||localIdentity)return [];
  if(line?.homeVisual==="reference")return (line.images||[]).filter(photo=>
   safeGalleryUrl(photo.imageUrl)&&safeGalleryUrl(photo.pageUrl)&&hudHudFamilyPhotoMetadataAllowed(photo)&&
   !failedUrls?.includes(photo.imageUrl));
  return requestedVerseKey||hudHudConversationNeedsNoWebPhotos(question)?[]:[...(line?.images||[]),...topicImages].filter(image=>{
   const src=safeGalleryUrl(image.imageUrl)||safeGalleryUrl(image.thumbnailUrl);
   const page=safeGalleryUrl(image.pageUrl);
   // A precise later beat may not occur in the first words of the full
   // overview. Validate its title against EACH bounded spoken passage.
   const relevant=compound?visualEvidence(image.title,compound):africa||hudHudPhotoIsRelevant(image.title,question,"")||
    keywordCues.some(cue=>hudHudPhotoMatchesSpokenCue(image.title,cue))||
    scenes.some(part=>hudHudPhotoIsRelevant(image.title,question,part.narration));
   if(blockedByOwner?.includes(image.imageUrl)||blockedByOwner?.includes(image.thumbnailUrl||""))return false;
   if(!src||!page||!topicalTitle(image.title,question)||hudHudHeelEvidence(image.title,question)===false||historicalImageEvidence(image.title,question)===false||!hudHudFamilyPhotoMetadataAllowed(image)||!hudHudPhotoIsSuitableDisplayFormat(image,question)||
    seen.has(src)||!image.title?.trim()||!relevant)return false;
   seen.add(src);return true;
  }).flatMap(image=>{
   if(!failedUrls?.includes(image.imageUrl))return [image];
   const alt=safeGalleryUrl(image.thumbnailUrl);
   return alt&&!failedUrls.includes(alt)?[{...image,imageUrl:alt}]:[];
  });
 },[line?.images,topicImages,question,scenes,keywordCues,requestedVerseKey,failedUrls,noWebPhotos,blockedByOwner,salahGuide,salahRequest,localIdentity]);
 // Each slide has its own source-caption-verified photograph. Never allow
 // the last manual swipe or an old generic result to override the next bullet.
 const visualPlan=useMemo(()=>planHomeFrames(sourceImages,question,scenes.map(s=>s.narration)),
  [sourceImages,question,scenes]);
 const scenePhotos=useMemo(()=>{
  const used=new Set<string>();
  return scenes.map(part=>{
   const beat=part.narration||question;
   const preferred=part.kind==="image"||part.kind==="image-expanded"?part.image:
    part.kind==="gallery"?part.images[0]:null;
   const selected=preferred&&!used.has(preferred.imageUrl)&&sourceImages.some(item=>item.imageUrl===preferred.imageUrl)?
    preferred:selectHudHudNarratedPhoto(visualPlan,beat,question,used)||
     (!africa&&used.size<5?selectHudHudNarratedPhoto(sourceImages,beat,question,used):null)||
     (africa?visualPlan.find(item=>!used.has(item.imageUrl)):null);
   if(selected)used.add(selected.imageUrl);
   return selected;
  });
 },[scenes,sourceImages,question,visualPlan,africa]);
 // First-party TTS/storyboard tracks char offsets from browser speech
 // boundaries when available; its existing fallback is best-effort only.
 // Do not create more slides or audio for visual transitions.
 const spokenCueEnabled=Boolean(!singleHero&&scene&&storyboard&&
  scene.kind!=="verse"&&scene.kind!=="hadith"&&!showingMembership);
 const sceneCues=useMemo(()=>hudHudVisualKeywordCues(question,scene?.narration||"",20),
  [question,scene?.narration]);
 const activeCue=spokenCueEnabled?hudHudSpokenCueAtChar(sceneCues,activeChar):null;
 const matchedCuePhoto=activeCue?
  sourceImages.find(image=>hudHudPhotoMatchesSpokenCue(image.title,activeCue))||null:null;
 // Warm exactly one next sourced image before the corresponding phrase.
 useEffect(()=>{
  if(!spokenCueEnabled)return;
  const upcoming=sceneCues.find(cue=>cue.start>activeChar&&cue.start-activeChar<=180);
  if(!upcoming)return;
  const next=sourceImages.find(photo=>hudHudPhotoMatchesSpokenCue(photo.title,upcoming));
  const url=next&&(safeGalleryUrl(next.imageUrl)||safeGalleryUrl(next.thumbnailUrl));
  if(url){const image=new Image();image.referrerPolicy="no-referrer";image.src=url;}
 },[spokenCueEnabled,sceneCues,activeChar,sourceImages]);
 const frameKey=homeFrameKey(readerSession,question,compound||line?.homeVisual==="photo"?0:sceneIndex,
  line?.homeVisual==="photo"?"":activeCue?.query||"");
 const [promotedPhoto,setPromotedPhoto]=useState<{frameKey:string;photo:NonNullable<HudHudLine["images"]>[number]}|null>(null);
 // Visible Home media follows the SAME image decisions as the voice story.
 // No duplicate photo director or separate narration slideshow in front.
 type StagePhoto={src:string;title?:string;source?:string;pinned?:boolean};
 const [directedPresentationPhoto,setDirectedPresentationPhoto]=useState<{
  line:HudHudLine;frameKey:string;photo:StagePhoto|null
 }|null>(null);
 const acceptDirectedPhoto=useCallback((photo:StagePhoto|null)=>{
  if(!line)return;
  setDirectedPresentationPhoto(previous=>
   previous?.line===line&&previous.frameKey===frameKey&&previous.photo?.src===photo?.src&&previous.photo?.pinned===photo?.pinned?previous:{line,frameKey,photo});
 },[line,frameKey]);
 const activeDirectedPhoto=directedPresentationPhoto?.line===line&&directedPresentationPhoto.frameKey===frameKey?
  directedPresentationPhoto.photo:null;
 const paintedHomePhoto=useRef<{line:HudHudLine|null;frameKey:string;src:string|null}>({line:null,frameKey:"",src:null});
 const [settledHomePhoto,setSettledHomePhoto]=useState<{line:HudHudLine|null;frameKey:string;src:string}|null>(null);
 const [departingHomePhoto,setDepartingHomePhoto]=useState<{line:HudHudLine|null;frameKey:string;src:string}|null>(null);
 const homeFadeTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(homeFadeTimer.current!==null)clearTimeout(homeFadeTimer.current)},[]);
 const currentFrame=useRef(frameKey);
 useLayoutEffect(()=>{currentFrame.current=frameKey},[frameKey]);
 const homePhotoAttempt=useRef<HomePhotoAttempt<typeof line>|null>(null);
 const homePhotoElement=useRef<HTMLImageElement|null>(null);
 const homePhotoDecode=useRef<{attempt:HomePhotoAttempt<typeof line>;img:HTMLImageElement}|null>(null);
 // The exact DOM attachment owns its own decode lease, even when a pane
 // swap or conditional renderer mounts an image with the identical URL.
 const [mountedHomePhoto,setMountedHomePhoto]=useState<{node:HTMLImageElement}|null>(null);
 const commitHomePhotoElement=useCallback((node:HTMLImageElement|null)=>{
  if(homePhotoElement.current===node)return;
  homePhotoElement.current=node;
  homePhotoAttempt.current=null;
  homePhotoDecode.current=null;
  if(node?.dataset.ready==="true")node.dataset.ready="false";
  setMountedHomePhoto(node?{node}:null);
 },[]);
 const isCurrentHomePhoto=(attempt:HomePhotoAttempt<typeof line>|null,src:string)=>
  homePhotoAttemptMatches(homePhotoAttempt.current,attempt,line,frameKey,src);
 const homePhotoReady=(src:string,attempt:HomePhotoAttempt<typeof line>|null)=>{
  if(!attempt||!line||!src||currentFrame.current!==frameKey||!isCurrentHomePhoto(attempt,src))return;
  // A returned URL must earn readiness under its NEW mounted attempt, even
  // when the previous painted frame has the same URL.
  setSettledHomePhoto(attempt);
  const previous=paintedHomePhoto.current.line===line&&(portraitActive||africa||paintedHomePhoto.current.frameKey===frameKey)?paintedHomePhoto.current.src:null;
  if(previous===src&&paintedHomePhoto.current.frameKey===frameKey)return;
  paintedHomePhoto.current={line,frameKey,src};
  setDepartingHomePhoto(previous&&previous!==src?{line,frameKey,src:previous}:null);
  if(homeFadeTimer.current!==null)clearTimeout(homeFadeTimer.current);
  homeFadeTimer.current=window.setTimeout(()=>{
   setDepartingHomePhoto(null);homeFadeTimer.current=null;
  },(voiceLabel?HUDHUD_CINEMATIC_IMAGE_FADE_MS:HUDHUD_HOME_TOPIC_IMAGE_FADE_MS)+100);
 };
 const manualPhoto=promotedPhoto?.frameKey===frameKey&&sourceImages.some(item=>item.imageUrl===promotedPhoto.photo.imageUrl)?promotedPhoto.photo:null;
 // The current beat may temporarily lack a newly sourced picture. Retain
 // the most recent verified photo from THIS answer while its next image
 // loads. Never carry an image across unrelated searches.
 const beatSubject=scene?.narration?hudHudPublicBeatFocus(scene.narration):null;
 // Never recycle the prior lion for a new volcano or dinosaur beat.
 // If no verified matching source exists, the stage stays neutral.
 const recentBeatPhoto=sceneIndex>=0?
  scenePhotos.slice(0,sceneIndex+1).reverse().find(photo=>
   Boolean(photo&&beatSubject&&beatSubject.caption.test(photo.title)))||null:null;
 // Advance a plural request only through already vetted sources for this turn.
 // A swipe, scene change or pause always supersedes the automatic selection.
 const [tour,setTour]=useState({frame:"",index:0});
 const rotating=!compound&&line?.homeVisual==="photo"&&hasReply&&!preparing&&!privateConversation&&!activeCue&&
  !manualPhoto&&!galleryPage&&!resetFading&&!requestedVerseKey&&!directionMode&&sourceImages.length>1&&
  /\b(?:pictures|images|photos|gallery)\b/i.test(actionQuery||question);
 const index=tour.frame===frameKey?tour.index:0;
 useEffect(()=>{
  if(!rotating||playbackPaused||index>=Math.min(5,visualPlan.length)-1||
     matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let timer=0;
  const schedule=()=>{
   clearTimeout(timer);
   if(!document.hidden)timer=window.setTimeout(()=>setTour({frame:frameKey,index:index+1}),3600);
  };
  schedule();document.addEventListener("visibilitychange",schedule);
  return()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",schedule)};
 },[frameKey,rotating,playbackPaused,index,visualPlan.length]);
 const extraPhoto=rotating?visualPlan[index]:null;
 const narrationPosition=Math.max(0,sceneIndex)+(scene?.narration.length?activeChar/scene.narration.length:0);
 const primarySlot=Math.min(visualPlan.length-1,Math.floor(narrationPosition*Math.min(visualPlan.length,Math.max(1,scenes.length))/Math.max(1,scenes.length)));
 const plannedPhoto=africa&&visualPlan.length?visualPlan[Math.max(0,primarySlot)]:null;
 const [pinned,setPinned]=useState<PanePair|null>(null);
 // Both Home renderers follow one decoded portrait and the existing speech clock.
 const portraits=useHudHudPortraits(Boolean(hasReply&&!pinned&&!singleHero&&!privateConversation&&!requestedVerseKey&&
  !directionMode&&!prophetVisual&&!line?.profileAvatar&&!heldColorCue&&!quranAnalytics&&gamePhase==="off"&&
  !showingMembership&&!rapidPhotoSubject&&!preparing&&!resetFading&&!hudHudConversationNeedsNoWebPhotos(question)),
  readerSession,question,scenes,Math.max(0,sceneIndex),storyboard?.activeChar??0);
 const portraitActive=portraits.active&&!pinned&&!manualPhoto&&!activeDirectedPhoto?.pinned&&!galleryPage;
 const portrait=portraitActive&&portraits.photo&&!failedUrls?.includes(portraits.photo.imageUrl)?portraits.photo:null;
 const lastInAnswer=paintedHomePhoto.current.line===line?paintedHomePhoto.current.src:null;
 const heldSource=portraitActive&&!portrait?sourceImages.find(item=>item.imageUrl===lastInAnswer):null;
 const matchingBeat=exactBeat?[extraPhoto,matchedCuePhoto,...sourceImages].find(p=>p&&matchesContext(p.title,exactBeat)):null;
 // Keep the existing decoded single hero mounted if the selector temporarily
 // has no successor. Revalidate the exact painted URL against the current
 // turn/frame, active beat, source approvals and failures.
 const retainedHeroSource=hasReply&&!preparing&&!privateConversation&&!salahGuide&&!salahRequest&&
  line?.homeVisual==="photo"&&!galleryPage&&!resetFading?
  retainScopedHeroPhoto(paintedHomePhoto.current,line,frameKey,sourceImages
   .filter(photo=>!exactBeat||matchesContext(photo.title,exactBeat))
   .flatMap(photo=>[safeGalleryUrl(photo.imageUrl),safeGalleryUrl(photo.thumbnailUrl)])
   .filter((url):url is string=>typeof url==="string"&&url.length>0&&!failedUrls?.includes(url))):null;
 const retainedHeroMetadata=retainedHeroSource?sourceImages.find(photo=>
  (!exactBeat||matchesContext(photo.title,exactBeat))&&
  (safeGalleryUrl(photo.imageUrl)===retainedHeroSource||safeGalleryUrl(photo.thumbnailUrl)===retainedHeroSource)):null;
 const retainedHeroPhoto=retainedHeroMetadata&&retainedHeroSource?{...retainedHeroMetadata,imageUrl:retainedHeroSource}:null;
 const currentPhoto=hasReply?(
  manualPhoto||(portraitActive&&(portrait||heldSource))||
  (exactBeat?matchingBeat:(compound?sourceImages[0]:null)||extraPhoto||plannedPhoto||(activeCue?matchedCuePhoto:null)||
  scenePhotos[sceneIndex]||recentBeatPhoto||(beatSubject||sceneIndex>0?null:sourceImages[0]))||retainedHeroPhoto||null
 ):null;
 const photoUrl=safeGalleryUrl(currentPhoto?.imageUrl)||safeGalleryUrl(currentPhoto?.thumbnailUrl);
 // One real motion query per public subject; an exact spoken cue wins over
 // the overview. The Layered director owns motion when it is on-screen.
 const motionPlan=useMemo(()=>planHudHudMedia(question,line?.content||""),[question,line?.content]);
 const illustration=HOME_GALLERY_PHOTOS.find(photo=>photo.topic===plan.photo)??HOME_GALLERY_PHOTOS[0];
 const ambient=chooseHudHudAmbientVisual(hasReply?(line?.content||narration):plan.atmosphere);
 // Only the idle deck alternates automatically. Narrated subjects own their own clock.
 const [introDiscovered,setIntroDiscovered]=useState<IntroGalleryPhoto[]>([]);
 const baseGallerySlides=useMemo(()=>{
  // Public Muslim community images have individually verified licensed pages.
  // Do not infer religion from appearance or pull anyone's private pictures.
  const community=HOME_GALLERY_PHOTOS.filter(photo=>photo.topic==="Community"&&
   /\bMuslim\b/i.test(photo.title)&&/\/photo\//.test(photo.pageUrl));
  const original=HOME_AMBIENT_PHOTOS.filter(photo=>photo.topic==="Qibla");
  const artwork=["background-mosque-day","islamic-gold-ornament","background-mosque-night","islamic-white-ornament"].map((file,i)=>({
   topic:"Art",photographerUrl:undefined,title:i%2?"Islamic geometric art":"Mosque architecture",source:"1Muslim.Live",
   imageUrl:"/assets/decorations/"+file+".PNG",pageUrl:"https://1muslim.live/"
  }));
  const scenic=HUDHUD_AESTHETIC_STILLS.filter(photo=>/mountain|dunes|northern lights|waves|night sky|sunrise|waterfall|star|forest|sky|valley|garden/i.test(photo.title));
  const explore=HOME_GALLERY_PHOTOS.filter(photo=>/Qibla|Nature|Travel|Mosque|Architecture|Qur.an|Islam/i.test(photo.topic+" "+photo.title)&&
   hudHudFamilyPhotoMetadataAllowed(photo)&&hudHudPhotoIsSuitableDisplayFormat(photo,photo.topic));
  // Feature the real, already-reviewed photo library instead of alternating
   // decorative artwork with community images. Keep artwork as a fallback.
   const reviewed=[...HOME_GALLERY_PHOTOS,...scenic];
   const highlights=["Architecture and Qibla stories","Mist over evergreen mountains","Space and astronomy","Muslim women praying together outdoors","Still mountain lake","Stars and galaxies","Muslim men praying together at a mosque","Northern lights","Flowers and gardens","Cities and discovery"];
   const opening=highlights.flatMap(title=>reviewed.filter(photo=>photo.title===title));
   return [...introFeatureSeeds(reviewed),...opening,...community,...explore,...scenic,...original,...artwork].filter((p,i,list)=>!needsVisibleCredit(p)&&list.findIndex(other=>other.imageUrl.split("?")[0]===p.imageUrl.split("?")[0])===i).map(photo=>({
   ...photo,imageUrl:homeHeroPhotoUrl(photo.imageUrl)||photo.imageUrl,origin:"original" as const,query:photoQuickHudHudQuery(photo),
   idleType:"still" as const,assetId:"still:"+photo.imageUrl.split("?")[0]
  }));
 },[]);
 const gallerySlides=useMemo(()=>[...baseGallerySlides,...introDiscovered.filter(photo=>!baseGallerySlides.some(item=>item.imageUrl.split("?")[0]===photo.imageUrl.split("?")[0])).map(photo=>({...photo,origin:"original" as const,query:photoQuickHudHudQuery(photo),idleType:"still" as const,assetId:"still:"+photo.imageUrl.split("?")[0]}))],[baseGallerySlides,introDiscovered]);

 // Open the visit ledger here. Only actually revealed images count as seen.
 useEffect(()=>{
  let session="";
  try{
   session=sessionStorage.getItem(HUDHUD_IDLE_TAB_KEY)||"";
   if(!session){
    session=typeof crypto!=="undefined"&&"randomUUID" in crypto?
     crypto.randomUUID():"hudhud-"+Date.now()+"-"+Math.random().toString(36).slice(2);
    sessionStorage.setItem(HUDHUD_IDLE_TAB_KEY,session);
   }
  }catch{session="private-"+Date.now()}
  idleSessionId.current=session;
  let records:ReturnType<typeof readHudHudIdleHistory>=[];
  try{records=readHudHudIdleHistory(localStorage.getItem(HUDHUD_IDLE_HISTORY_KEY))}catch{}
  records=beginHudHudIdleSession(records,session);
  const first=chooseHudHudIdleArtwork(baseGallerySlides,records,session,{current:-1,preferMotion:false});
  if(first>=0)setGalleryCycle({current:first,previous:null});
  idleHistoryRef.current=records;
  try{localStorage.setItem(HUDHUD_IDLE_HISTORY_KEY,JSON.stringify(records))}catch{}
  setIdleHistoryReady(true);
 },[baseGallerySlides]);

 const galleryPhoto=gallerySlides[reel.current]||gallerySlides[galleryCycle.current%gallerySlides.length]||{
  ...illustration,query:"Tell me about "+illustration.topic.toLowerCase(),origin:"original" as const,
  idleType:"still" as const,assetId:"still:"+illustration.imageUrl.split("?")[0]};
 const dockedCommand=editorial&&!allowCardDrag;
 const dual=dockedCommand&&gamePhase==="off";
 const threeCards=useThreeHomeCards(dragStorageKey);
 const panes=useHomePanes(dual,freeLimitReached,requestedVerseKey||question+"|"+sceneIndex);
 const [sourcePlayer,setSourcePlayer]=useState<HudHudClipTransport|null>(null);
 const cinema=useHudHudCinema({
  host:panes.root,session:readerSession,question,enabled:dual&&!freeLimitReached&&!requestedVerseKey&&
   !directionMode&&!quranAnalytics&&!preparing&&!resetFading,answered:hasReply&&!privateConversation,
  playing:!!storyboard?.playing&&!playbackPaused,paused:playbackPaused,speaking:speaking||welcomeActive,
  scene:sceneIndex,speaker:speakerOn,pause:onPause,stop:onStopForReset,replay:onPlayFrom,say:onDescribeMedia
 });
 useLayoutEffect(()=>{
  if(!cinema.open)return;
  autoReturnInteracted.current=true;
  panes.camera.current?.cancelLowerTap();
  if(welcomeActive)stopWelcome?.();
 },[cinema.open,welcomeActive,completedPresentation?.at]);
 const entryLaunch=useHomeEntryLaunch();
 const entryShop=entryLaunch.topic==="shop"&&dual&&!shopSubject&&!privateConversation&&!freeLimitReached&&!cinema.open&&!hasReply&&!preparing&&!question.trim();
 const shopping=Boolean(dual&&(shopSubject||entryShop)&&!privateConversation&&!freeLimitReached&&!cinema.open);
 const nasa=useHudHudNasa({
  host:panes.root,session:readerSession||presentationSession,owner:line,question:question||actionQuery,
  narration:scene?.narration||"",answered:hasReply&&!sourcePlayer,preparing,
  enabled:dual&&!freeLimitReached&&!privateConversation&&!shopping&&!cinema.open&&!requestedVerseKey&&
   !directionMode&&!quranAnalytics&&!prophetVisual&&!pinned&&!heldColorCue&&!resetFading,
  playing:!!storyboard?.playing&&!playbackPaused,paused:playbackPaused,pause:onPause,
  welcome:welcomeActive,stopWelcome,player:sourcePlayer
 });
 const [entryKaabaStarting,setEntryKaabaStarting]=useState(false);
 const entryQuestion=question.trim().toLowerCase().startsWith("tell me about the kaaba");
 const entryPreview=entryLaunch.topic==="kaaba"&&dual&&!freeLimitReached&&!hasReply&&!nasa.open&&!shopping&&!cinema.open&&!errorMessage&&(entryKaabaStarting?(!question.trim()||entryQuestion):!preparing&&!question.trim());
 const lastEntryLaunch=useRef<string|null>(null);
 useEffect(()=>{
  const topic=entryLaunch.topic;
  if(!topic){lastEntryLaunch.current=null;setEntryKaabaStarting(false);return}
  if(!dual||freeLimitReached)return;
  if(topic==="shop"){if(shopSubject||hasReply||preparing||question.trim()||freeLimitReached)entryLaunch.clear();return}
  if(topic==="kaaba"){if(hasReply||errorMessage||freeLimitReached||(!entryKaabaStarting&&(preparing||question.trim()))||(entryKaabaStarting&&question.trim()&&!entryQuestion))entryLaunch.clear();return}
  if(lastEntryLaunch.current===topic)return;
  if(topic==="space"){if(!nasa.command("expand NASA map"))return;lastEntryLaunch.current=topic;entryLaunch.clear()}
  else if(topic==="nature"){if(!onIdlePhotoQuery)return;lastEntryLaunch.current=topic;entryLaunch.clear();onIdlePhotoQuery("Show me photos of mountain landscapes and forests")}
  else {lastEntryLaunch.current=topic;entryLaunch.clear()}
 },[entryLaunch.topic,dual,freeLimitReached,hasReply,preparing,question,nasa.open,errorMessage,entryKaabaStarting,entryQuestion,shopSubject]);
 nasaOpen.current=nasa.open;
 useLayoutEffect(()=>{
  if(!nasa.open)return;
  panes.camera.current?.cancelLowerTap();
 },[nasa.open,completedPresentation?.at]);
 useEffect(()=>{
  // A completed story must not dismiss an open map, including an expansion
  // after its last narration. Start a fresh hold only after the map exits.
  if(nasa.open)return;
  if(!privateConversation&&(hudHudProvisionalVisualSubject(question)||directionMode))return;
  if(requestedVerseKey)return;
  if(!hasReply||!hudHudMayRestoreOriginal({line,completedPresentation,
   preparing,speaking,storyboardPlaying:Boolean(storyboard?.playing),
   playbackPaused,resetFading}))return;
  const timer=window.setTimeout(()=>{
   if(nasaOpen.current)return;
   if(document.hidden||autoReturnInteracted.current)return;
   if(completedPresentation?.at&&lastBrandedStory.current!==completedPresentation.at){
    lastBrandedStory.current=completedPresentation.at;
    setPostStoryAdAt(completedPresentation.at);
   }
   requestPresentationReset();
  },HUDHUD_COMPLETED_STORY_HOLD_MS);
  return()=>window.clearTimeout(timer);
 },[nasa.open,line,completedPresentation?.at,hasReply,preparing,speaking,storyboard?.playing,playbackPaused,resetFading,question,privateConversation,requestedVerseKey,directionMode]);
 // Idle is a dedicated silent set of curated educational subjects.
 // Never search the visitor's previous prompts, nor play the brand ad here.
 const idleMotionActive=Boolean(!nasa.open&&!shopping&&!hasReply&&!preparing&&!question.trim()&&!liveTranscript.trim()&&
  idleHistoryReady&&!showingOffer&&!requestedVerseKey&&!cinema.open&&
  !directionMode&&gamePhase==="off"&&postStoryAdAt===null);
 // Freeze the current frame during a guest or member's utterance. Only
 // the opposite pane updates while speech recognition is in progress.
 const holdingIdle=Boolean(!nasa.open&&!shopping&&!hasReply&&!preparing&&!question.trim()&&liveTranscript.trim()&&
  idleHistoryReady&&!showingOffer&&!requestedVerseKey&&!cinema.open&&!directionMode&&gamePhase==="off"&&postStoryAdAt===null);
 const idleDeck=(idleMotionActive||holdingIdle)&&dual&&!pinned&&!heldColorCue&&!welcomeActive&&!freeLimitReached;
 const guidedCue=dual&&!hasReply&&!preparing&&!freeLimitReached&&!liveTranscript.trim()&&!question.trim()&&!privateConversation&&!nasa.open&&!shopping&&!cinema.open&&!pinned?guidedIntroCue(welcomeText,welcomeChars,welcomeActive):null;
 const guided=Boolean(guidedCue);
 // Keep the decoded DOM node mounted across the swap. The hidden successor
 // is never a visible source, a credited photo, or a visit-history entry.
 const ambientImage=idleDeck&&!quickPersonPhoto&&!fastPhoto.photo&&!rapidPhotoSubject&&!privateConversation&&!quranAnalytics&&!prophetVisual;
 const idleRequest=useRef(0);
 useEffect(()=>()=>{idleRequest.current++},[idleMotionActive,dual]);
 const cycleIdlePhoto=(direction:number)=>{
  if(ambientImage){
   setReel(state=>({...state,manual:direction}));
   return;
  }
  if(dual)return;
  const session=idleSessionId.current;
  const next=chooseHudHudIdleArtwork(gallerySlides,idleHistoryRef.current,session,
   {current:galleryCycle.current,direction});
  if(next<0)return;
  const token=++idleRequest.current;
  const decoded=new Image();
  decoded.referrerPolicy="no-referrer";
  decoded.src=gallerySlides[next].imageUrl;
  void decoded.decode().then(()=>{
   if(token===idleRequest.current&&!document.hidden&&decoded.naturalWidth)
    setGalleryCycle({current:next,previous:galleryPhoto});
  }).catch(()=>{/* Keep the previous still on the single-card layout. */});
 };
 const commitIdle=()=>setReel(state=>state.decoded?
  {...state,current:state.pending,pending:-1,decoded:false,manual:0}:state);
 const ambientPhase=useHudHudAmbient(panes.root,idleDeck,!!startWelcome,
  Boolean(listening&&actTopic(liveTranscript)),reel.current,
  ()=>reel.decoded&&!holdingIdle&&!reel.manual&&Date.now()-lastIdleInteraction.current>=2800,commitIdle);
 const showingIdle=visibleArtwork(reel,ambientPhase);
 const idlePhoto=gallerySlides[reel.current];
 const introTour=useHudHudIntroShowcase(panes.root,dual&&!freeLimitReached&&!hasReply&&!preparing&&!question.trim()&&!liveTranscript.trim()&&!privateConversation&&!nasa.open&&!shopping&&!cinema.open&&gamePhase==="off",ambientImage&&showingIdle,idlePhoto,setIntroDiscovered);
 const introTopic=!guided&&introTour&&ambientImage&&showingIdle&&idlePhoto?introTopicFor(idlePhoto):null;
 useLayoutEffect(()=>{
  if(!ambientImage){
   idleDeckExhausted.current=false;
   setReel(emptyReel);
  }
  if(ambientImage&&showingIdle&&idlePhoto||!dual&&idleMotionActive){
   const session=idleSessionId.current;
   idleHistoryRef.current=recordHudHudIdleArtwork(idleHistoryRef.current,session,galleryPhoto.assetId);
   try{localStorage.setItem(HUDHUD_IDLE_HISTORY_KEY,JSON.stringify(idleHistoryRef.current))}catch{}
  }
 },[ambientImage,showingIdle,idlePhoto,dual,idleMotionActive,galleryPhoto]);
 useEffect(()=>{
  if(!ambientImage||idleDeckExhausted.current)return;
  if(reel.current>=0&&(!showingIdle||(!reel.manual&&
   (matchMedia("(prefers-reduced-motion: reduce)").matches||
   (navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData))))return;
  const session=idleSessionId.current;
  // Only replace an uncommitted next frame, never a fading frame or a manual selection.
  const related=introTour&&ambientPhase==="show"&&!reel.manual?introRelatedIndex(gallerySlides,reel.current,reel.failed,idleHistoryRef.current.flatMap(s=>s.seen)):-1;
  if(reel.pending>=0&&reel.manual>=0&&(related<0||related===reel.pending)){
   if(reel.manual&&reel.decoded)commitIdle();
   return;
  }
  // Timeouts and failures apply only to this reel. Do not mark them as seen.
  const candidates=gallerySlides.map((item,i)=>reel.failed.includes(i)?{...item,assetId:""}:item);
  const next=related>=0?related:chooseHudHudIdleArtwork(candidates,idleHistoryRef.current,session,
   {current:reel.current,direction:reel.manual||1,preferMotion:false});
  if(next<0){
   idleDeckExhausted.current=true;
   // With the entire visit ledger exhausted, hold the site's own decoration
   // on a fresh mount. Never start a second pass through the photo providers.
   if(reel.current<0){
    const still=gallerySlides.findIndex((item,i)=>item.imageUrl.startsWith("/assets/decorations/")&&!reel.failed.includes(i));
    if(still>=0){idleDeckExhausted.current=false;setReel(state=>({...state,pending:still}))}
   }
   return;
  }
  if(next===reel.pending){
   if(reel.manual&&reel.decoded)commitIdle();
   return;
  }
  setReel(state=>({...state,pending:next,decoded:false}));
 },[ambientImage,reel,showingIdle,gallerySlides,introTour,ambientPhase]);
 useEffect(()=>{
  if(!ambientImage||reel.pending<0||reel.decoded)return;
  const timer=window.setTimeout(()=>setReel(state=>settleCandidate(state,reel.pending,false)),5000);
  return()=>clearTimeout(timer);
 },[ambientImage,reel.pending,reel.decoded]);
 useEffect(()=>{if(!idleMotionActive)idleClipStarted.current=false},[idleMotionActive]);
 const previousGalleryUrl=dual?null:galleryCycle.previous?.imageUrl||null;
 // No automatic carousel: one photo until the visitor scrolls.
 // The first layout transform is after 30s of foreground quiet for EVERY tier.
 const [idleCalmExpanded,setIdleCalmExpanded]=useState(false);
 useEffect(()=>{
  setIdleCalmExpanded(false);
  if(!idleMotionActive)return;
  let elapsed=0,last=performance.now();
  const timer=window.setInterval(()=>{
   const now=performance.now();
   if(!document.hidden)elapsed+=now-last;
   last=now;
   if(elapsed>=30_000){setIdleCalmExpanded(true);window.clearInterval(timer)}
  },250);
  return()=>window.clearInterval(timer);
 },[idleMotionActive]);
 const lastIdleWheelAt=useRef(0);
 // While HudHud explains a response, NEVER return to the idle carousel.
 // The car shown during a rocket story was a stale unrelated idle photo.
 const displayedPreview=localIdentity?null:(!directionMode&&fastPhoto.photo)||quickPersonPhoto||pendingPhoto;
 const requestedDirectedUrl=hasReply?safeGalleryUrl(activeDirectedPhoto?.src):null;
 const directedSourceImage=requestedDirectedUrl?sourceImages.find(item=>
  safeGalleryUrl(item.thumbnailUrl)===requestedDirectedUrl||
  safeGalleryUrl(item.imageUrl)===requestedDirectedUrl)||null:null;
 // Do not let a stale director frame override the exact active spoken
 // species/beat. The existing sourced-photo list and current narration
 // must both agree; a missing exact image uses the neutral fallback stage.
 const directedUrl=requestedDirectedUrl&&directedSourceImage&&matchesContext(directedSourceImage.title,exactBeat)&&!portraitActive&&!plannedPhoto&&visualEvidence(directedSourceImage.title,compound)&&
  (activeCue?hudHudPhotoMatchesSpokenCue(directedSourceImage.title,activeCue):
   !scene?.narration||hudHudPhotoIsRelevant(directedSourceImage.title,question,scene.narration))
  ?requestedDirectedUrl:null;
 // The photo credit MUST follow the exact displayed director frame, not a
 // different answer/beat that happened to be in the Search image list.
 const creditedHeroPhoto=manualPhoto||(directedUrl?directedSourceImage:null)||currentPhoto;
 const basePhotoUrl=displayedPreview?(safeGalleryUrl(displayedPreview.imageUrl)||safeGalleryUrl(displayedPreview.thumbnailUrl)||directedUrl||photoUrl):
  hasReply?(manualPhoto?photoUrl:directedUrl||photoUrl):
   preparing||question.trim()||privateConversation||rapidPhotoSubject?null:galleryPhoto.imageUrl;
 // A decoded hold may only belong to the same verified subject.
 const idleMotionSubjects=useMemo(()=>Array.from(new Set(Object.values(HUDHUD_IDLE_MOTION_SUBJECTS))),[]);
 const [idleMotionIndex,setIdleMotionIndex]=useState(0);
 useEffect(()=>{
  if(!idleMotionActive||inlineComposer?.active)return;
  const timer=window.setInterval(()=>{if(!document.hidden)setIdleMotionIndex(old=>(old+1)%idleMotionSubjects.length)},45000);
  return()=>window.clearInterval(timer);
 },[idleMotionActive,inlineComposer?.active,idleMotionSubjects]);
 const motionSubject=hasReply?(activeCue?.query||motionPlan.subject):
  idleMotionSubjects[idleMotionIndex]||hudHudIdleMotionSubject(galleryPhoto.title);
 const motionAllowed=Boolean(!salahRequest&&!salahGuide&&!compound&&!pinned&&!portraitActive&&!singleHero&&!historicalTopic(question)&&!privateConversation&&!directionMode&&!requestedVerseKey&&
  !hudHudLiveColorCue(liveTranscript)&&!hudHudLiveColorCue(question)&&
  gamePhase==="off"&&!preparing&&!resetFading&&postStoryAdAt===null&&
  !cinema.open&&!hudHudConversationNeedsNoWebPhotos(question)&&hudHudMayPresentPublicMotion(question));
 const waitingForIdle=dual&&!hasReply&&!displayedPreview&&!rapidPhotoSubject&&(!ambientImage||!showingIdle);
 const imageUrl=localIdentity?null:!prophetVisual&&!directionMode&&!fastPhoto.photo&&rapidPhotoSubject&&fastPhoto.holdUrl?
  fastPhoto.holdUrl:waitingForIdle?null:prayerStep?SALAH_ILLUSTRATIONS[prayerStep.pose].src:basePhotoUrl;
 // Commit a new lease even if an earlier answer used exactly the same URL.
 // An obsolete decode/timeout cannot settle or fail a successor attempt.
 const renderPhotoAttempt=useMemo(()=>imageUrl&&mountedHomePhoto?{line,frameKey,src:imageUrl,node:mountedHomePhoto.node}:null,[line,frameKey,imageUrl,mountedHomePhoto]);
 useLayoutEffect(()=>{
  const attempt=renderPhotoAttempt;
  homePhotoAttempt.current=attempt?.node===homePhotoElement.current?attempt:null;
  return ()=>{if(homePhotoAttempt.current===attempt)homePhotoAttempt.current=null};
 },[renderPhotoAttempt]);
 const failHomePhoto=(url:string,attempt:HomePhotoAttempt<typeof line>|null)=>{
  if(currentFrame.current!==frameKey||!hasReply||!isCurrentHomePhoto(attempt,url))return;
  setFailedSources(old=>{
   if(!isCurrentHomePhoto(attempt,url))return old;
   const urls=old?.turn===line&&old?.session===readerSession?old?.urls||[]:[];
   return urls.includes(url)?old:{turn:line,session:readerSession,urls:[...urls,url]};
  });
 };
 // Reused DOM images may not emit a second load event for a repeated answer.
 // Recheck actual pixels under the newly committed attempt.
 const settleMountedHomePhoto=async(img:HTMLImageElement,url:string,attempt:HomePhotoAttempt<typeof line>|null)=>{
  if(!attempt||homePhotoElement.current!==img||!isCurrentHomePhoto(attempt,url))return;
  if(homePhotoDecode.current?.attempt===attempt&&homePhotoDecode.current.img===img)return;
  homePhotoDecode.current={attempt,img};
  const ready=await decodeHomePhoto(img,url);
  if(!img.isConnected||homePhotoElement.current!==img||currentFrame.current!==frameKey||!isCurrentHomePhoto(attempt,url))return;
  if(!ready){failHomePhoto(url,attempt);return}
  if(!presentationVisible)fastPhoto.onPhotoLoaded(url);
  if(hasReply)homePhotoReady(url,attempt);
 };
 useLayoutEffect(()=>{
  const img=homePhotoElement.current;
  if(imageUrl&&img?.complete&&img.naturalWidth>0&&img.naturalHeight>0)
   void settleMountedHomePhoto(img,imageUrl,homePhotoAttempt.current);
 },[line,frameKey,imageUrl,mountedHomePhoto]);
 const downloading=Boolean(imageUrl&&hasReply&&line?.homeVisual==="photo"&&
  !(settledHomePhoto?.line===line&&settledHomePhoto.frameKey===frameKey&&settledHomePhoto.src===imageUrl&&settledHomePhoto===renderPhotoAttempt));
 useLayoutEffect(()=>{
  if(line?.homeVisual!=="photo")return;
  return trackHomePhotoWork(line,()=>topicSearching.current||downloading);
 },[line,downloading]);
 useEffect(()=>{
  if(!downloading||!imageUrl)return;
  // Rotate a stalled candidate quickly when an alternative exists. Give
  // the last source its full network budget, including the decode step.
  const attempt=homePhotoAttempt.current;
  const timer=window.setTimeout(()=>failHomePhoto(imageUrl,attempt),sourceImages.length>1?2200:20000);
  return ()=>clearTimeout(timer);
 },[imageUrl,frameKey,line,sourceImages.length,downloading]);
 const lastPainted=portraitActive||africa?lastInAnswer:paintedHomePhoto.current.line===line&&paintedHomePhoto.current.frameKey===frameKey?paintedHomePhoto.current.src:null;
 const previousPaintedCandidate=hasReply&&imageUrl&&galleryPage===0&&(!exactBeat||matchesContext(sourceImages.find(p=>p.imageUrl===lastPainted)?.title||"",exactBeat))?
  (imageUrl!==lastPainted?lastPainted:
   departingHomePhoto?.line===line&&departingHomePhoto.frameKey===frameKey?departingHomePhoto.src:null):null;
 // The outgoing single-hero image must itself remain verified for this turn.
 // A rejected/failed source may still exist in the painted ref or fade timer.
 // Revalidate the exact outgoing URL (including the actual thumbnail), never
 // use the successor's caption to authorize it. Dedicated illustrations keep
 // their existing renderer and are outside this public-photo fallback lane.
 const previousPresentedUrl=!salahGuide&&!salahRequest&&(line?.homeVisual==="photo"||line?.homeVisual==="unavailable")?
  revalidateRetainedHeroPhoto(previousPaintedCandidate,sourceImages
   .filter(photo=>!exactBeat||matchesContext(photo.title,exactBeat))
   .flatMap(photo=>[safeGalleryUrl(photo.imageUrl),safeGalleryUrl(photo.thumbnailUrl)])
   .filter((url):url is string=>typeof url==="string"&&url.length>0&&!failedUrls?.includes(url))):
  previousPaintedCandidate;
 // Replace the THREE idle price cells with ONE connected image information
 // rail only while an actual sourced image is on the Home media stage.
 // Only the legacy non-editorial surface uses this information rail.
 const mediaInfoTitle=(displayedPreview?.title||
  creditedHeroPhoto?.title||activeDirectedPhoto?.title||"").trim().slice(0,150);
 const mediaInfoSource=(displayedPreview?.source||
  creditedHeroPhoto?.source||activeDirectedPhoto?.source||"Image source").trim().slice(0,75);
 const mediaInfoMode=Boolean(!freeLimitReached&&!requestedVerseKey&&!directionMode&&hasReply&&presentationVisible&&!preparing&&!resetFading&&
  imageUrl&&mediaInfoTitle&&!showingMembership&&!editorial);
 const heldScene=scenes[slideIndex];
 const homeBeat=spokenBeat||(heldScene?hudHudSpokenListCue(heldScene.narration,heldScene.kind):null);
 const creditPhoto=displayedPreview||(hasReply?creditedHeroPhoto:galleryPhoto);
 // One small, ephemeral source-aware snapshot: a recognized "Do you see
 // this photo?" can be answered directly from the actual visible media.
 const visibleSceneTitle=displayedPreview?.title||(hasReply?
  creditedHeroPhoto?.title||activeDirectedPhoto?.title:galleryPhoto.title)||"";
 const pageCount=sourceImages.length>1?1+Math.ceil((sourceImages.length-1)/3):1;
 const selectedGallery=galleryPage>0?sourceImages.slice(1+(galleryPage-1)*3,1+galleryPage*3):[];
 const goGallery=(direction:number)=>setGalleryPage(old=>Math.min(pageCount-1,Math.max(0,old+direction)));
 const onTouchEnd=(endX:number,endY:number)=>{
  const initial=touchStart.current;touchStart.current=null;
  if(!initial||requestedVerseKey)return;
  const dx=endX-initial.x,dy=endY-initial.y;
  if(Math.abs(dx)<=46||Math.abs(dx)<Math.abs(dy)*1.25)return;
  const direction=dx<0?1:-1;
  stepPhoto(direction);
 };
 const stepPhoto=(direction:1|-1)=>{
  if(!hasReply||!sourceImages.length){lastIdleInteraction.current=Date.now();cycleIdlePhoto(direction);return}
  if(galleryPage>0){goGallery(direction);return}
  if(sourceImages.length>1){
   const current=sourceImages.findIndex(item=>item.imageUrl===currentPhoto?.imageUrl);
   const next=(Math.max(0,current)+direction+sourceImages.length)%sourceImages.length;
   setPromotedPhoto({frameKey,photo:sourceImages[next]});setGalleryPage(0);
  }
 };
 const parallelEnabled=dual&&!freeLimitReached&&!privateConversation&&!salahRequest&&!salahGuide&&!entryPreview&&!cinema.open&&!nasa.open&&!directionMode&&!requestedVerseKey&&!quranAnalytics&&!prophetVisual&&gamePhase==="off"&&!shopping;
 const parallelBusy=Boolean(preparing||speaking||voicePending||storyboard?.playing||reader.playing||recitation.playing||explaining||welcomeActive||liveTranscript.trim()||sourcePlayer||visualConfirmation.trim()||inlineComposer?.active);
 const parallel=useHudHudParallelResearch({enabled:parallelEnabled,busy:parallelBusy,speaker:speakerOn,foreground:preparing,say:onDescribeMedia});
 const parallelDock=parallelEnabled&&!parallelBusy&&parallel.running>0;
 const adaptive=useHudHudAdaptive({
  root:panes.root,camera:panes.camera,enabled:dual&&!freeLimitReached&&!cinema.open&&!nasa.open,
  busy:!!(preparing||speaking||voicePending||storyboard?.playing||reader.playing||recitation.playing||explaining||
   welcomeActive||liveTranscript.trim()||sourcePlayer||commandResizing||visualConfirmation.trim()),
  night,demo:welcomeActive,spoken:welcomeText.slice(0,welcomeChars),stopDemo:stopWelcome,
  say:onDescribeMedia,request:onIdlePhotoQuery,subject:question.trim().slice(0,160),answer:privateConversation||requestedVerseKey?"":line?.content||"",
  reset:()=>{if(shopping)onReset?.();setPinned(null);setZoomedScene("");setCommandHeight(COMMAND_HEIGHT_DEFAULT);
   commandHeightManuallySet.current=false;onQuranAnalyticsExpandedChange?.(false)}
 });
 const [conversationOrb,setConversationOrb]=useState(false);
 const [movementNotice,setMovementNotice]=useState<{text:string;at:number}|null>(null);
 useEffect(()=>{if(!movementNotice)return;const timer=window.setTimeout(()=>setMovementNotice(null),4200);return()=>window.clearTimeout(timer)},[movementNotice]);
 const chartStep=useRef<((step:number)=>void)|null>(null);
 const [zoomedScene,setZoomedScene]=useState("");
 const zoomKey=verseLookupKey||prophetVisual?.id||imageUrl||"";
 const zoomed=Boolean(zoomKey&&zoomedScene===zoomKey);
 useEffect(()=>{setZoomedScene("")},[zoomKey,question]);
 useLayoutEffect(()=>{
  if(!fusionPort)return;
  fusionPort.current=words=>{
   const movement=hudHudOrbMovementIntent(words);
   if(movement&&editorial&&requestHudHudFlightMovement(panes.root.current,movement)){
    // A private chat never becomes a public photo or search request.
    const directed=movement!=="roam"&&movement!=="nearby"&&movement!=="fixed";
    setConversationOrb(true);orb.releaseFlight(directed);
    const waiting=!dual||freeLimitReached||!!directionMode||!!requestedVerseKey||quranAnalytics||!!prophetVisual||shopping||nasa.open||cinema.open||!directed&&orb.mode==="listening"||quickPersonActive||postStoryAdAt!==null;
    const reply=hudHudMovementAcknowledgment(movement,waiting);
    setMovementNotice({text:reply,at:Date.now()});
    if(!speaking&&!storyboard?.playing&&!preparing&&!voicePending&&!welcomeActive)onOrbMovementReply?.(reply);
    return true;
   }
   if(directionMode&&/^(?:(?:hud\s*hud)[, ]*)?(?:please )?(?:(?:close|hide|dismiss) (?:the )?(?:qibla|compass|direction guide)|continue (?:the )?presentation|resume (?:the )?presentation)[.!? ]*$/i.test(words.trim())){directionPreview.dismiss();return true}
   if(parallel.command(words))return true;
   if(nasa.command(words))return true;
   if(adaptive(words))return true;
   if(dual&&!freeLimitReached&&!privateConversation&&!directionMode&&!requestedVerseKey&&!quranAnalytics&&!prophetVisual&&!cinema.open){
    const instruction=paneRequest(words,pinned,!!pinned&&panes.root.current?.dataset.mediaPane==="bottom");
    if(instruction==="clear"&&pinned){setPinned(null);return true}
    if(instruction&&instruction!=="clear"){
     if(!pinned&&(storyboard?.playing&&!playbackPaused||activePlayer?.snapshot().playing)){
      if(activePlayer)activePlayer.pause();else onPause?.();
     }
     if(welcomeActive)stopWelcome?.();
     setHeldColorCue(null);setPinned(instruction);return true;
    }
   }
   if(cinema.command(words))return true;
   const cue=hudHudLiveColorCue(words);
   if(cue&&!directionMode&&!requestedVerseKey&&!quranAnalytics&&!prophetVisual&&gamePhase==="off"){
    onColorSelected?.();setHeldColorCue(cue);return true;
   }
   if(panes.camera.current?.command(words,visibleSceneTitle+" "+question))return true;
   if(privateConversation||directionMode||gamePhase!=="off"||preparing)return false;
   const action=resolveFusion(words,{verse:verseLookupKey,prophet:prophetVisual?.id,
    analytics:quranAnalytics,subject:question,photo:hasReply&&!prophetVisual&&!verseLookupKey?currentHudHudVisibleScene()?.title||"":"",
    slide:sceneIndex,count:scenes.length});
   if(!action)return false;
   switch(action.kind){
    case "chart":chartStep.current?.(action.step);return true;
    case "verse":
     if(action.key)selectQuranVerse(action.key);
     else onDescribeMedia?.("That is the "+(action.step===1?"last":"first")+" verse of this surah.");
     return true;
    case "open":window.location.assign("/quran-library?verse="+encodeURIComponent(action.key));return true;
    case "slide":onSelectSlide?.(action.index);return true;
    case "photo":
     if(sourceImages.length>1)stepPhoto(action.step);
     else if(scenes.length>1)onSelectSlide?.(Math.max(0,Math.min(scenes.length-1,sceneIndex+action.step)));
     else onDescribeMedia?.(currentHudHudVisibleScene()?"There is only one image here.":"There is no visible photo right now.");
     return true;
    case "size":
     if(quranAnalytics)onQuranAnalyticsExpandedChange?.(action.expanded);
     else if(panes.camera.current)panes.camera.current.command(action.expanded?"zoom in":"go back to normal","");
     else if(zoomKey&&(hasReply||verseLookupKey))setZoomedScene(action.expanded?zoomKey:"");
     else return false;
     return true;
    case "replay":
     if(requestedVerseKey&&reader.ready){reader.restart();return true}
     if(!hasReply||!onPlayFrom)return false;
     onPlayFrom(0);return true;
    case "ask":
     if(verseLookupKey&&fusionIntent(words)==="explain"){void reader.explain();return true}
     if(!onIdlePhotoQuery||quranAnalytics)return false;
     onIdlePhotoQuery(action.text);return true;
   }
  };
  return()=>{fusionPort.current=null};
 });
 const status=commandCenter?"HudHud":"Explore memberships";
 const commandText=(preparing?"":voicePending?"":
  (scene?.narration?.trim()||line?.content?.trim()||
   (welcomeActive&&welcomeText?welcomeText:"")))
  .replace(/\*\*|__/g,"").slice(0,260);
 const displayNarration=(scene?.narration||narration).replace(/\*\*|__/g,"").replace(/^\s*[-•]\s*/,"");
 const displayActiveChar=activeChar>0?narration.slice(0,activeChar).replace(/\*\*|__/g,"").replace(/^\s*[-•]\s*/,"").length:0;
 const visibleCommandText=errorMessage.trim()||commandText;
 // This is the single shared speech surface. The raw interim transcript
 // displaces the welcome text while recording; it is never submitted until
 // the existing speech recognizer decides the question is complete.
 const interimWords=liveTranscript.trim();
 // Silent mic reconnection is NOT a spoken user turn. The old synthetic
 // "Listening..." bubble blinked whenever Web Speech restarted.
 const showInlineVoice=Boolean(interimWords);
 const inlineVoiceText=interimWords;
 const markedWait=liveSecondWait?hudHudGuestSecondWaitParts(inlineVoiceText):null;
 // The LIVE view contains only the latest one or two lines. The complete
 // recognized phrase stays in a bounded, in-memory transcript below the fold.
 const userWordTrail=useMemo(()=>hudHudMessengerCaptionWords(inlineVoiceText,9),[inlineVoiceText]);
 // Fade only words that were on screen immediately before the recognizer
 // handed off. A drawer entry, pane change or playback pause cannot restore them.
 const [liveSpeechFresh,setLiveSpeechFresh]=useState(true);
 useLayoutEffect(()=>{
  if(!liveSpeechFresh||!interimWords&&window.matchMedia("(prefers-reduced-motion: reduce)").matches){
   topWordFirstSeen.current.clear();setLiveTopWords([]);return;
  }
  if(interimWords){
   const now=Date.now();
   setLiveTopWords(hudHudUnexpiredTopWords(userWordTrail,topWordFirstSeen.current,now));
   return;
  }
  topWordFirstSeen.current.clear();
  const timer=window.setTimeout(()=>setLiveTopWords([]),180);
  return()=>window.clearTimeout(timer);
 },[interimWords,userWordTrail,liveSpeechFresh]);
 // Display the first ASR update immediately, before any post-paint effect.
 const displayedUserWords=interimWords?userWordTrail:liveTopWords;
 const liveUserWordsText=displayedUserWords.map(word=>word.text).join(" ");
 // Preserve the iPhone stale-caption watchdog without delaying FIRST speech.
 useEffect(()=>{
  if(!interimWords){setLiveSpeechFresh(true);return}
  setLiveSpeechFresh(true);
  const watchdog=window.setTimeout(()=>setLiveSpeechFresh(false),4400);
  return()=>window.clearTimeout(watchdog);
 },[interimWords]);
 const liveUserSpeaking=commandCenter&&Boolean(interimWords)&&liveSpeechFresh;
 const fadingUserWords=!interimWords&&liveTopWords.length>0&&!speaking&&!storyboard?.playing;
 const userOwnsSpeechStage=liveUserSpeaking||fadingUserWords||Boolean(interimWords&&!commandCenter&&liveSpeechFresh);
 const currentSpeakerLabel=userOwnsSpeechStage?"You":commandCenter?"HudHud":"Explore memberships";
 // The voice identity/visualizer is only visible during actual spoken activity.
 // A silent mic alone must not leave a permanent HudHud voice tag onscreen.
 const voiceIndicatorActive=Boolean(interimWords||speaking);
 // Home is a spoken visual presentation, not a full-page article.
 // Show just the current 260-character narration window. The complete
 // answer remains in "Read full answer & verified sources" below.
 const commandWindow=!preparing&&!errorMessage.trim()&&hasReply&&scene?.narration.trim()?
  hudHudCommandFocusedPassage(scene,activeChar):null;
 const liveCaption=Boolean(storyboard&&scene?.narration.trim()&&hasReply&&(presentationVisible||conversationVisualActive)&&
  !preparing&&!showingOffer&&!errorMessage.trim());
 const captionFinished=Boolean(storyboard&&!storyboard.playing&&!playbackPaused&&!speaking);
 // If muted, show genuine current HudHud words as TEXT (no fake TTS timing).
 const reviewingSlide=Boolean(liveCaption&&(playbackPaused||(!storyboard?.playing&&!speaking&&!voicePending)));
 const silentHudHudText=Boolean(liveCaption&&
  (!speakerOn||(!speaking&&!voicePending)));
  // Freeze the genuine TTS position on completion; ending never reveals
  // previously unheard words just to fill the panel.
  const lastClock=useRef({playing:false,offset:-1,scene:-1});
  const isRunning=!!storyboard?.playing&&!playbackPaused;
  const replayed=isRunning&&lastClock.current.scene===sceneIndex&&(!lastClock.current.playing&&lastClock.current.offset>=0&&displayActiveChar<=0||
    displayActiveChar>=0&&lastClock.current.offset>displayActiveChar+8);
  useLayoutEffect(()=>{lastClock.current={playing:isRunning,offset:displayActiveChar,scene:sceneIndex}});
  if(replayed||captionOwner.current.line!==line||captionOwner.current.scene!==sceneIndex){
   captionOwner.current={line,scene:sceneIndex};
   captionLineBirths.current.clear();
   captionProgress.current=-1;
  }
  if((storyboard?.playing||speaking||playbackPaused)&&displayActiveChar>captionProgress.current)
   captionProgress.current=displayActiveChar;
  const spokenWordProgress=captionProgress.current;
 const captionWords=useMemo(()=>hudHudLiveWords(displayNarration,spokenWordProgress,captionFinished),
  [displayNarration,spokenWordProgress,captionFinished]);
  const captionPhrase=useMemo(()=>hudHudTwoWordCaption(displayNarration,spokenWordProgress,captionFinished),
  [displayNarration,spokenWordProgress,captionFinished]);
  // Allocate the FULL caption line first; reveal the actually spoken slots
  // without re-centering older words. Only the entire line floats upward.
  const rawCaptionNow=Date.now();
  const heldClock=captionPauseClock.current;
  if(playbackPaused){
   if(!heldClock.pausedAt)heldClock.pausedAt=rawCaptionNow;
  }else if(heldClock.pausedAt){
   heldClock.totalPaused+=rawCaptionNow-heldClock.pausedAt;
   heldClock.pausedAt=0;
  }
  const captionNow=(heldClock.pausedAt||rawCaptionNow)-heldClock.totalPaused;
  const floatingSpokenLines=liveCaption?hudHudMessengerSpokenLines(
   displayNarration,spokenWordProgress,captionLineBirths.current,captionNow,dual?4:3,dual?4000:6200):[];
  // Reap faded words without changing the narration clock, mic or media director.
  useEffect(()=>{
   if(!liveCaption)return;
   const interval=window.setInterval(()=>setCaptionClock(t=>(t+1)%10000),260);
   return()=>window.clearInterval(interval);
  },[liveCaption]);
  void captionClock;
 // Five-or-fewer words, paced ONLY by actual TTS character progress.
 // The scene body remains fully readable from Read full answer below.
 const cinematic=useMemo(()=>hudHudCinematicSpeech(
  displayNarration,spokenWordProgress,captionFinished),
  [displayNarration,spokenWordProgress,captionFinished]);
 // A single 470ms ghost of the last green spoken phrase bridges the visual
 // handoff to live blue ASR words. It cannot block taps, history, or Qur'an
 // source links and never creates another transcript or screen element.
 const [yieldingNarration,setYieldingNarration]=useState<{phrase:string;id:number}|null>(null);
 const yieldSeen=useRef(false);
 const yieldExitTimer=useRef<number|null>(null);
 useLayoutEffect(()=>{
  const hasUserWords=Boolean(interimWords);
  if(hasUserWords&&!yieldSeen.current&&
    (speaking||Boolean(storyboard?.playing)||welcomeActive)){
   const phrase=(liveCaption?cinematic.phrase:
    visualConfirmation.trim()?visualConfirmation.trim():
    welcomeActive?welcomeText.slice(0,welcomeChars):
    visibleCommandText).trim().slice(0,130);
   if(phrase){
    if(yieldExitTimer.current!==null)window.clearTimeout(yieldExitTimer.current);
    setYieldingNarration({phrase,id:Date.now()});
    yieldExitTimer.current=window.setTimeout(()=>{
     setYieldingNarration(null);yieldExitTimer.current=null;
    },510);
   }
  }
  yieldSeen.current=hasUserWords;
 },[interimWords,speaking,storyboard?.playing,welcomeActive,welcomeText,welcomeChars,liveCaption,cinematic.phrase,visualConfirmation,visibleCommandText]);
 useEffect(()=>()=>{if(yieldExitTimer.current!==null)window.clearTimeout(yieldExitTimer.current)},[]);
 const cinemaKey=sceneIndex+":"+cinematic.group;
 useEffect(()=>{
  if(!liveCaption||!cinematic.phrase||resetFading){
   previousCinema.current=null;setOutgoingCinema(null);return;
  }
  const prior=previousCinema.current;
  if(prior&&prior.key!==cinemaKey&&prior.phrase){
   setOutgoingCinema(prior);
   if(outgoingCinemaTimer.current!==null)window.clearTimeout(outgoingCinemaTimer.current);
   outgoingCinemaTimer.current=window.setTimeout(()=>{
    setOutgoingCinema(null);outgoingCinemaTimer.current=null;
   },1150);
  }
  previousCinema.current={key:cinemaKey,phrase:cinematic.phrase,motion:cinematic.motion};
 },[liveCaption,cinemaKey,cinematic.phrase,cinematic.motion,resetFading]);
 useEffect(()=>()=>{if(outgoingCinemaTimer.current!==null)window.clearTimeout(outgoingCinemaTimer.current)},[]);
 const frozenCaptionPhrase=useRef(captionPhrase);
 if(!resetFading)frozenCaptionPhrase.current=captionPhrase;
 const renderedCaptionPhrase=resetFading?frozenCaptionPhrase.current:captionPhrase;
 const independentNarration=Boolean(dual&&editorial&&dockedCommand&&hasReply&&presentationVisible&&line?.content.trim()&&
  !privateConversation&&!requestedVerseKey&&!quranAnalytics&&!freeLimitReached&&!directionMode&&!prophetVisual&&!resetFading&&!heldColorCue&&
  !preparing&&!inlineComposer?.active&&!cinema.open&&!nasa.open&&!userOwnsSpeechStage&&!visualConfirmation.trim()&&!showingOffer&&!errorMessage.trim());
 const toggleExplanation=(desired?:boolean)=>panes.camera.current?.setExplanationExpanded(desired);
 const canFloat=!independentNarration&&dual&&liveCaption&&!userOwnsSpeechStage&&!visualConfirmation.trim()&&
  !showingOffer&&!requestedVerseKey&&!quranAnalytics&&!freeLimitReached&&!resetFading&&speakerOn;
 // The newest words remain at the TOP of the fixed Command Center. A manual
 // vertical or sideways history review temporarily owns scrolling instead.
 useEffect(()=>{
  const scroller=commandScroll.current;
  if(independentNarration||canFloat||!scroller||Date.now()<manualReadUntil.current||
     !(interimWords||liveCaption||visualConfirmation.trim()))return;
  if(scroller.scrollTop<2)return;
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  scroller.scrollTo({top:0,behavior:reduce?"auto":"smooth"});
 },[independentNarration,canFloat,interimWords,renderedCaptionPhrase,visualConfirmation,liveCaption]);
 const scrollSpeechReview=(direction:number)=>{
  const scroller=dockedCommand?(speechHistoryScroll.current||commandScroll.current):commandScroll.current;
  if(!scroller)return;
  const items=Array.from(scroller.querySelectorAll<HTMLElement>(".shcSpeechHistoryEntry"));
  if(!items.length)return;
  const viewport=scroller.getBoundingClientRect();
  const visibleIndex=items.findIndex(item=>item.getBoundingClientRect().bottom>viewport.top+16);
  const currentIndex=visibleIndex<0?items.length-1:visibleIndex;
  const targetIndex=Math.max(0,Math.min(items.length-1,currentIndex+direction));
  const node=items[targetIndex];
  const top=scroller.scrollTop+node.getBoundingClientRect().top-viewport.top-6;
  manualReadUntil.current=Date.now()+9000;
  scroller.scrollTo({top:Math.max(0,top),
   behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 };
 // When browser speech is unavailable, keep the full confirmation readable.
 // -2 is an explicit static in-place answer, never fabricated speech progress.
 const visualPhrase=visualConfirmationChar===-2||visualConfirmationChar>=visualConfirmation.length?visualConfirmation:
  hudHudTwoWordCaption(visualConfirmation,visualConfirmationChar);
 // Silent listening is still a visually idle state; mic active/ended events
 // must not alternate this Command Center between empty and populated.
 const idleCommand=commandCenter&&!hasReply&&!preparing&&!question.trim()&&
!liveTranscript.trim()&&!errorMessage.trim()&&!showingOffer&&!voicePending;
 // Fade the completed 20–30-word scene away while the next scene starts
 // appearing. The storyboard index—not a timer guessing speech—owns changes.
 useEffect(()=>{
  const previous=previousScene.current;
  if(previous&&previous.line===line&&previous.index!==sceneIndex&&previous.text){
   setDepartingScene(previous.text);
   if(departingTimer.current!==null)window.clearTimeout(departingTimer.current);
   departingTimer.current=window.setTimeout(()=>{setDepartingScene(null);departingTimer.current=null},1200);
  }else if(!line){setDepartingScene(null)}
  previousScene.current={line,index:sceneIndex,text:displayNarration};
 },[line,sceneIndex,displayNarration]);

 useEffect(()=>{
  manualReadUntil.current=0;
  if(commandScroll.current)commandScroll.current.scrollTop=0;
 },[line]);
 useEffect(()=>{
  if(independentNarration||!commandCenter||!hasReply||!presentationVisible||!commandWindow||liveCaption||Boolean(interimWords)||Boolean(visualConfirmation.trim()))return;
  const scroller=commandScroll.current,anchor=narratedWord.current;
  if(!scroller||!anchor||Date.now()<manualReadUntil.current)return;
  const frame=requestAnimationFrame(()=>{
   if(Date.now()<manualReadUntil.current)return;
   const viewport=scroller.getBoundingClientRect(),word=anchor.getBoundingClientRect();
   const delta=hudHudCommandScrollDelta(word.top,word.bottom,viewport.top,viewport.bottom);
   if(Math.abs(delta)>12){
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({top:Math.max(0,scroller.scrollTop+delta),behavior:reduced?"auto":"smooth"});
   }
  });
  return()=>cancelAnimationFrame(frame);
 },[independentNarration,commandCenter,hasReply,presentationVisible,commandWindow?.text,storyboard?.sceneIndex,activeChar,captionWords.length,captionPhrase,liveCaption,interimWords,visualConfirmation]);


 // Reuse the SAME advanced speech UI: physically dock it in document flow
 // in the second pane while HudHud presents a story.
 // Dock the ONE original Command Center from the landing onward. Switching
 // from inline to docked during narration previously moved the page abruptly.

 // Only the ACTIVE speech surface follows the latest spoken words. Never
 // auto-scroll the entire Home page or push the current line into history.
 useLayoutEffect(()=>{
  if(independentNarration||canFloat||!dockedCommand||Date.now()<manualReadUntil.current)return;
  const surface=activeSpeechScroll.current;
  if(!surface)return;
  const frame=window.requestAnimationFrame(()=>{
   const current=activeSpeechScroll.current;
   if(!current||Date.now()<manualReadUntil.current)return;
   const bottom=Math.max(0,current.scrollHeight-current.clientHeight);
   if(bottom<=0||Math.abs(current.scrollTop-bottom)<7)return;
   const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   current.scrollTo({top:bottom,behavior:reduce?"auto":"smooth"});
  });
  return()=>window.cancelAnimationFrame(frame);
 },[independentNarration,canFloat,dockedCommand,userOwnsSpeechStage,liveUserWordsText,renderedCaptionPhrase,
    visualPhrase,welcomeChars,sceneIndex,floatingSpokenLines.length]);
 // Text-only silent nudges reuse the existing Command Center and its tap
 // handler. Mic restarts never reset the clock, wake TTS, or remount cards.
 const canShowQuietNudge=Boolean(onCommandCenterTap)&&dockedCommand&&idleCommand&&
  !speaking&&!welcomeActive&&!resetFading&&!visualConfirmation.trim()&&!freeLimitReached;
 useEffect(()=>{
  if(quietSince.current===null)return;
  quietSince.current=null;
  setQuietNudge("none");
  setQuietEpoch(epoch=>epoch+1);
 },[liveTranscript,heardText]);
 useEffect(()=>{
  if(!canShowQuietNudge){
   quietSince.current=null;
   setQuietNudge("none");
   return;
  }
  const since=quietSince.current??Date.now();
  quietSince.current=since;
  const show=()=>setQuietNudge(hudHudQuietNudgeAt(Date.now()-since,micListeningNow.current));
  show();
  const timers=[4500,6000,8000].map(ms=>{
   const left=ms-(Date.now()-since);
   return left>0?window.setTimeout(show,left+8):null;
  });
  return()=>timers.forEach(timer=>{if(timer!==null)window.clearTimeout(timer)});
 },[canShowQuietNudge,quietEpoch]);
 const tapToStartSpeaking=()=>{
  quietSince.current=null;
  setQuietNudge("none");
  setQuietEpoch(epoch=>epoch+1);
  onCommandCenterTap?.();
 };
 // The ten-photo preview lives in an absolutely positioned filmstrip inside
 // the anchored media director. Its measured bottom can extend past the
 // stage; reserve ONLY that overflow in ordinary page flow BEFORE speech.
 // Never allow the Command Center to cover thumbnails or steal swipe taps.
 const [previewRailClearance,setPreviewRailClearance]=useState(0);
 useLayoutEffect(()=>{
  if(!dockedCommand){setPreviewRailClearance(0);return}
  const stage=drag.stageRef.current;
  if(!stage)return;
  let frame=0;
  let observedRail:HTMLElement|null=null;
  let live=true;
  const measure=()=>{
   if(!live)return;
   const rail=stage.querySelector<HTMLElement>(
    '.hldDeck[data-static-home-media="true"] .hldInlinePhotoSection'
   );
   if(rail!==observedRail){
    if(observedRail)resize?.unobserve(observedRail);
    observedRail=rail;
    if(rail)resize?.observe(rail);
   }
   const needed=rail?hudHudPreviewRailClearance(
    stage.getBoundingClientRect().bottom,rail.getBoundingClientRect().bottom
   ):0;
   setPreviewRailClearance(previous=>Math.abs(previous-needed)<2?previous:needed);
  };
  const schedule=()=>{
   if(frame||!live)return;
   frame=window.requestAnimationFrame(()=>{frame=0;measure()});
  };
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resize?.observe(stage);
  const mutations=typeof MutationObserver!=="undefined"?new MutationObserver(schedule):null;
  mutations?.observe(stage,{childList:true,subtree:true});
  window.addEventListener("resize",schedule,{passive:true});
  // Measure synchronously before paint whenever a new presentation begins.
  measure();
  return()=>{
   live=false;if(frame)window.cancelAnimationFrame(frame);
   resize?.disconnect();mutations?.disconnect();
   window.removeEventListener("resize",schedule);
  };
 },[dockedCommand,presentationVisible,line]);
 useEffect(()=>{
  commandHeightManuallySet.current=false;
  setCommandHeight(COMMAND_HEIGHT_DEFAULT);
 },[line]);
 // Narration grows INSIDE this bounded, scrollable panel. Only a deliberate
 // resize gesture changes the outer height; per-word text never reflows Home.
 // The existing resize handle and smooth 900ms manual expansion remain.

 // Preserve the user's manual setting; no automatic collapse on a new line.
 useEffect(()=>{
  if(hasReply)setCommandHeight(old=>Math.max(old,COMMAND_HEIGHT_DEFAULT));
 },[line,hasReply]);
 useEffect(()=>{
  if(dual||!dockedCommand||commandHeightManuallySet.current||!commandScroll.current)return;
  const frame=window.requestAnimationFrame(()=>{
   const panel=commandScroll.current;
   if(!panel||commandHeightManuallySet.current)return;
   const required=clampResize(Math.max(COMMAND_HEIGHT_DEFAULT,
    Math.ceil(panel.scrollHeight+78)));
   setCommandHeight(old=>Math.max(old,required));
  });
  return()=>window.cancelAnimationFrame(frame);
 },[dockedCommand,sceneIndex,interimWords,heardText,displayNarration,showInlineVoice,preparing]);
 const interimIntent=useMemo(()=>liveVisualIntent(liveTranscript),[liveTranscript]);
 const liveColorCue=!privateConversation?interimIntent.color:null;
 // Preserve the color through interim transcript clearing and submitted query.
 // The next non-color query releases it without changing any Home backdrop.
 useEffect(()=>{
  if(liveColorCue)setHeldColorCue(liveColorCue);
  else if(interimIntent.reset||interimIntent.topic)setHeldColorCue(null);
 },[liveColorCue,interimIntent]);
 useEffect(()=>{if(question||privateConversation)setHeldColorCue(privateConversation?null:hudHudLiveColorCue(question))},[question,privateConversation]);
 useEffect(()=>{
  if(dual||!commandCenter||!commandResizable||!commandScroll.current)return;
  const reader=commandScroll.current,overflow=Math.max(0,reader.scrollHeight-reader.clientHeight);
  if(overflow>8)setCommandHeight(current=>Math.max(current,clampResize(current+overflow+28)));
 },[commandCenter,commandResizable,liveTranscript,displayNarration,sceneIndex,activeChar]);
 const pageScrollFrame=useRef<number|null>(null);
 const pageScrollStop=useRef<()=>void>(()=>{});
 const lastScrollGrowth=useRef(COMMAND_HEIGHT_DEFAULT);
 useEffect(()=>{
  if(dual||commandHeight<=lastScrollGrowth.current||!commandCenter||!commandResizable)return;
  lastScrollGrowth.current=commandHeight;
  const reader=commandScroll.current;
  if(!reader||document.hidden||Date.now()<manualReadUntil.current||
   document.activeElement===reader)return;
  const delta=reader.getBoundingClientRect().bottom-window.innerHeight+35;
  if(delta<45||pageScrollFrame.current!==null)return;
  const scrollRoot=document.scrollingElement||document.documentElement;
  const from=scrollRoot.scrollTop,to=from+delta;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
   scrollRoot.scrollTop=to;return;
  }
  const started=performance.now(),duration=3200;
  const stop=()=>{
   if(pageScrollFrame.current!==null)cancelAnimationFrame(pageScrollFrame.current);
   pageScrollFrame.current=null;
   window.removeEventListener("wheel",stop);
   window.removeEventListener("touchstart",stop);
   window.removeEventListener("pointerdown",stop);
   pageScrollStop.current=()=>{};
  };
  const tick=(time:number)=>{
   if(document.hidden||Date.now()<manualReadUntil.current){stop();return}
   const progress=Math.min(1,(time-started)/duration);
   scrollRoot.scrollTop=from+(to-from)*(1-Math.pow(1-progress,3));
   if(progress<1)pageScrollFrame.current=requestAnimationFrame(tick);
   else stop();
  };
  pageScrollStop.current=stop;
  window.addEventListener("wheel",stop,{once:true,passive:true});
  window.addEventListener("touchstart",stop,{once:true,passive:true});
  window.addEventListener("pointerdown",stop,{once:true,passive:true});
  pageScrollFrame.current=requestAnimationFrame(tick);
 },[commandHeight,commandCenter,commandResizable]);
 useEffect(()=>()=>pageScrollStop.current(),[]);
 const speechHistoryContent=(speechHistory.length>0?(
       <section className="shcSpeechHistory" ref={speechHistoryScroll} role="log"
         aria-live="off" aria-label="Conversation in chronological order. Scroll up for earlier messages.">
         <p className="shcSpeechHistoryHint">Earlier messages</p>
         {speechHistory.map(entry=>
          <article key={entry.id} className="shcSpeechHistoryEntry"
           data-messenger-speaker={entry.speaker} data-speech-history-entry="true" data-history-message-id={entry.id} data-history-conversation-id={entry.conversationId} data-history-turn-id={entry.turnId} tabIndex={0}
           aria-label={(entry.speaker==="user"?"You":"HudHud")+" at "+new Date(entry.at).toLocaleTimeString()}>
           {entry.pauseBeforeMs>0&&<span className="shcSpeechPause">{hudHudSpeechPauseLabel(entry.pauseBeforeMs)}</span>}
           <small>{entry.speaker==="user"?"You":"HudHud"} · <time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</time></small>
           <p dir="auto">{entry.text}</p>
          </article>)}
        </section>
       ):null);
 // Keep the existing accessible transcript and its baseline in the dock.
 // Only the spoken lines move to the shared, non-interactive foreground.
 const trail=useRef<{owner:typeof line;scene:number;lines:Map<string,{born:number;phrase:typeof floatingSpokenLines[number]}>}>({
  owner:line,scene:sceneIndex,lines:new Map()
 });
 // Preserve the final phrases of the previous scene through a normal TTS
 // handoff. Explicit seeks, new answers and user interruptions clear them.
 const prior=trail.current;
 const continuing=!replayed&&canFloat&&line===prior.owner&&(sceneIndex===prior.scene||sceneIndex===prior.scene+1);
 const phrases=continuing?new Map(prior.lines):new Map<string,{born:number;phrase:typeof floatingSpokenLines[number]}>();
 for(const [id,item] of phrases)if(captionNow-item.born>=4000)phrases.delete(id);
 if(canFloat)for(const phrase of floatingSpokenLines){
  phrases.set(sceneIndex+":"+phrase.key,{born:captionNow-phrase.ageMs,phrase});
 }
 useLayoutEffect(()=>{trail.current={owner:line,scene:sceneIndex,lines:phrases}});
 const floatSpeech=canFloat&&(phrases.size>0||spokenWordProgress>0);
 const captionBox=useNarrationRows(floatSpeech?Array.from(phrases.keys()).join("|"):"",playbackPaused);
 const activePlayer=cinema.open?cinema.player:sourcePlayer;
 const videoOwnsAudio=cinema.open||!!sourcePlayer;
 const playing=verseLookupKey?(reader.playing||recitation.playing||explaining):!!storyboard?.playing&&!playbackPaused;
 const completed=!!line&&completedPresentation?.line===line&&!playing&&!playbackPaused&&!preparing&&
  !privateConversation&&!requestedVerseKey&&!directionMode&&!cinema.open&&!resetFading&&!freeLimitReached;
 // The resting lower canvas is the primary voice hit surface. Existing
 // transport controls still own the mic during active media and special modes.
 const canCanvasMic=dual&&!!(onCommandCenterTap||onMessengerMicrophone)&&
  !hasReply&&!completed&&idleDeck&&!welcomeActive&&!liveTranscript.trim()&&!preparing&&
  !freeLimitReached&&!pinned&&!videoOwnsAudio&&!nasa.open&&!directionMode&&
  !privateConversation&&!inlineComposer?.active&&!showingOffer&&!showingMembership&&!speaking;
 const [historyArrowsReady,setHistoryArrowsReady]=useState(false);
 useEffect(()=>{if(completed)setHistoryArrowsReady(true)},[completed]);
 const compactConversation=Boolean(dockedCommand&&editorial&&!freeLimitReached&&!showingOffer&&!showingMembership&&!privateConversation&&
  !requestedVerseKey&&!quranAnalytics&&!directionMode&&!nasa.open&&!cinema.open&&!videoOwnsAudio&&!inlineComposer?.active&&gamePhase==="off"&&
  !independentNarration&&!reviewingSlide&&!shopping&&!salahRequest&&!salahGuide&&!entryPreview&&!prophetVisual&&!pinned);
 const compactResponse=preparing||voicePending?"":visualConfirmation.trim()?visualPhrase:
  welcomeActive?(guidedCue?guidedIntroSpoken(welcomeText,welcomeChars,guidedCue):welcomeText.slice(0,welcomeChars)):
  liveCaption?(silentHudHudText?displayNarration:renderedCaptionPhrase):
  listening&&!speaking?"":visibleCommandText;
 const [visualizerSaved,setVisualizerSaved]=useState(false);
 useEffect(()=>{
  let timer:number|undefined;
  const saved=()=>{window.clearTimeout(timer);setVisualizerSaved(true);timer=window.setTimeout(()=>setVisualizerSaved(false),1100)};
  window.addEventListener(VISUALIZER_CHANGE,saved);
  return()=>{window.removeEventListener(VISUALIZER_CHANGE,saved);window.clearTimeout(timer)};
 },[]);
 const navigateRibbon=(direction:1|-1)=>{
  if(hasReply&&presentationVisible&&scenes.length>1&&onSelectSlide){
   const next=Math.max(0,Math.min(scenes.length-1,Math.max(0,sceneIndex)+direction));
   if(next!==sceneIndex)onSelectSlide(next);
   return;
  }
  stepPhoto(direction);
 };
 const talkFromRibbon=()=>{
  if(!compactConversation)return;
  if(listening&&storyboard?.playing&&!playbackPaused&&onPause)onPause();
  togglePanelMicrophone(true);
 };
 const expandConversation=()=>{
  const root=panes.root.current,camera=panes.camera.current;
  if(!root||!camera)return;
  if(root.dataset.chatFull){camera.chatToggle();return}
  if(root.dataset.focusPane!=="bottom"&&root.dataset.expandedPane!=="bottom")camera.expand("bottom");
  camera.chatToggle();
 };
 const voiceCard=(
 <div key="tier-copy" className="shcVoiceEntrance" style={allowCardDrag?drag.style("text"):undefined} data-card-dragged={allowCardDrag&&drag.moved("text")?"true":"false"} data-card-dragging={drag.dragging==="text"?"true":"false"} data-card-landing={drag.landing.text||"none"} onPointerDownCapture={allowCardDrag?()=>drag.setFront("text"):undefined}>
    <div className="shcVoiceFloat" data-mic-bounce={micBounce?"true":"false"} data-tap-to-speak={onCommandCenterTap||onMessengerMicrophone?"true":"false"}
     data-inline-compose={inlineComposer?.active?"true":undefined}
     role={onCommandCenterTap||onMessengerMicrophone?"group":undefined}
     tabIndex={onCommandCenterTap||onMessengerMicrophone?0:undefined}
     aria-label={dockedCommand&&editorial?(canCanvasMic?(listening?"HudHud microphone listening":"HudHud canvas. Tap to speak."):"HudHud presentation and chat controls"):canToggleNarration?(playbackPaused?"HudHud paused. Tap to resume presentation.":"HudHud playing. Tap to pause presentation."):
      onCommandCenterTap||onMessengerMicrophone?"HudHud panel. Tap to confirm or resume microphone listening.":undefined}
     onClick={event=>{
      if(!(onMessengerMicrophone||onCommandCenterTap||canToggleNarration))return;
      const target=event.target;
      // Legacy panels retain tap-to-talk; the editorial dock uses explicit controls.
      // Individual buttons, fields, links, shelf and handle still own clicks.
      if(target instanceof Element&&target.closest("button,a,input,textarea,select,summary,[contenteditable=true],.shcSpeechHistory,.shcSpeechShelf,.shcCommandResizeHandle"))return;
      if(target instanceof Element&&target.closest(".shcPausedSlideReview"))return;
      if(dockedCommand&&editorial)return;
      event.stopPropagation();
      if(videoOwnsAudio)return;
      if(canToggleNarration){onPause?.();return}
      togglePanelMicrophone(true);
     }}
     onKeyDown={event=>{
      if(!(onMessengerMicrophone||onCommandCenterTap||canToggleNarration)||event.target!==event.currentTarget)return;
      if(dockedCommand&&editorial&&(!canCanvasMic||listening))return;
      if(event.key==="Enter"||event.key===" "){
       event.preventDefault();event.stopPropagation();
       if(videoOwnsAudio)return;
       if(canToggleNarration)onPause?.();else togglePanelMicrophone(true);
      }
     }}>
     {allowCardDrag&&<button {...drag.gripProps("text")}><span aria-hidden="true">⠿</span></button>}
     <div className="shcVoiceHeading" data-voice-active={voiceIndicatorActive?"true":"false"}>
       <span className="shcBars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
       {currentSpeakerLabel!=="HudHud"&&<span key={currentSpeakerLabel} aria-hidden={!voiceIndicatorActive} className={commandCenter?"shcSpeakerTurnStatus":undefined}>{currentSpeakerLabel}</span>}
       {!requestedVerseKey&&hasReply&&!videoOwnsAudio&&onPause&&onPlayFrom&&<button type="button" className="shcNarrationControl"
        aria-label={playbackPaused?"Resume HudHud speaking":storyboard?.playing?"Pause HudHud speaking":"Play HudHud from this passage"}
        title={playbackPaused?"Resume":storyboard?.playing?"Pause":"Play"}
        onClick={event=>{event.stopPropagation();if(storyboard?.playing||playbackPaused)onPause();else onPlayFrom(storyboard?.sceneIndex??0)}}>
        {playbackPaused||!storyboard?.playing?"▶":"Ⅱ"}
       </button>}
     </div>
     {welcomeActive&&welcomeText&&!hasReply&&!commandCenter?<div className="shcVoiceCopy shcWelcomeCopy" aria-live="polite">
       <p><mark>{welcomeText.slice(0,Math.min(welcomeText.length,welcomeChars))}</mark><span>{welcomeText.slice(Math.min(welcomeText.length,welcomeChars),Math.min(welcomeText.length,Math.max(12,welcomeChars+32)))}</span></p>
      </div>:
      commandCenter?<div className="shcSpeechWindow" data-speech-shelf={dockedCommand&&editorial?"true":"false"}><div className="shcVoiceCopy shcCommandCopy" ref={commandScroll}
        role="region" aria-label="HudHud key passages and complete written answer"
        aria-live="off" tabIndex={0}
        onWheel={readerInteracted}
        onTouchStart={event=>{readerInteracted();const t=event.touches[0];speechReviewGesture.current=t?{x:t.clientX,y:t.clientY}:null}}
        onTouchEnd={event=>{
         const start=speechReviewGesture.current,t=event.changedTouches[0];
         speechReviewGesture.current=null;
         if(start&&t&&Math.abs(t.clientX-start.x)>=60&&
            Math.abs(t.clientX-start.x)>Math.abs(t.clientY-start.y)*1.5){
          scrollSpeechReview(t.clientX<start.x?1:-1);
         }
        }}
        onPointerDown={readerInteracted}
        onKeyDown={event=>{
         readerInteracted();
         if(event.target===event.currentTarget&&(event.key==="ArrowLeft"||event.key==="ArrowRight")){
          event.preventDefault();scrollSpeechReview(event.key==="ArrowLeft"?1:-1);
         }
        }}>
       {parallelEnabled&&<HudHudParallelResearch research={parallel} compact={parallelBusy&&!preparing}/>}
       <div className="shcSpeechNow" ref={activeSpeechScroll}
        data-active-speaker={userOwnsSpeechStage?"user":"hudhud"}>
        {!dual&&<HudHudVoiceRibbon bands={audioBands} speaking={speaking} listening={listening} paused={playbackPaused}/>}
        {!dockedCommand&&!hasReply&&!introPermissionReady&&!listening&&!showInlineVoice&&!micTapNotice&&!visualConfirmation.trim()&&!showingOffer&&!freeLimitReached&&
         <p className="shcTapHereToTalk">Tap here to talk</p>}
        {micTapNotice&&!showInlineVoice&&!liveTranscript.trim()&&<div key={micNoticeEpoch} className="shcMicTypewriterNotice" data-state-icon-only={micTapNotice!=="Mic on"&&micTapNotice!=="Mic off"?"false":"true"} aria-hidden={micTapNotice==="Mic on"||micTapNotice==="Mic off"} role="status" aria-live="polite" aria-atomic="true"><span>{micTapNotice}</span></div>}
       {canShowQuietNudge&&quietNudge!=="none"&&hasReply&&!showInlineVoice&&!micTapNotice&&!listening&&<div className="shcQuietNudge" data-nudge={quietNudge} role="status" aria-live="polite" aria-atomic="true">
        <p>{hudHudQuietNudgeText(quietNudge)}</p>
       </div>}
       {!dual&&yieldingNarration&&Boolean(interimWords)&&<span key={yieldingNarration.id}
        className="shcVoiceYieldGhost" data-speech-yield="fading" aria-hidden="true">{yieldingNarration.phrase}</span>}
       {userOwnsSpeechStage&&<div className="shcInlineSpeech shcSpeakerUser shcUserTopSpeech" data-messenger-speaker="user" data-intent-canvas={editorial&&commandCenter?"true":"false"} data-speech-retained={!interimWords?"true":"false"} aria-label="Your spoken words shown live in the HudHud presentation" aria-live="off">
        <span className="shcInlineSpeechLabel" aria-hidden="true">You</span>
        {!(editorial&&commandCenter)&&<p dir="auto" aria-label={liveUserWordsText}>{markedWait&&!editorial?<>{markedWait.before}{markedWait.red&&<mark className="shcInlineWait">{markedWait.red}</mark>}{markedWait.after}</>:displayedUserWords.map((word,index)=><span className="shcMessengerWord shcUserTopWord" key={word.key} data-word-index={word.index} aria-hidden="true">{word.text}{index+1===displayedUserWords.length?"":" "}</span>)}</p>}
        {editorial&&commandCenter&&<HudHudUserIntentCanvas text={liveUserWordsText}
         active={liveUserSpeaking||fadingUserWords} raw={rawSpeech}/>}
       </div>}
       {freeLimitReached&&<aside className="shcFreeLimitUpgrade" role="status" aria-live="polite"
         aria-label="HudHud free access completed">
         <strong>{limitOffer?.heading??HUDHUD_UNLOCKED_HEADING}</strong>
         <p>{limitOffer?.message??HUDHUD_UNLOCKED_MESSAGE}</p>
         <Link href={limitOffer?.href??HUDHUD_UNLOCKED_URL} className="shcFreeLimitButton">{limitOffer?.cta??HUDHUD_UNLOCKED_CTA}</Link>
         {(!accessTier||accessTier==="security")&&<small>Subject to fair use and service availability.</small>}
       </aside>}
       {!userOwnsSpeechStage&&(visualConfirmation.trim()?<div className="shcVisualConfirmation" data-messenger-speaker="hudhud" aria-label="HudHud response" data-static={visualConfirmationChar===-2}>
         <span className="shcInlineSpeechLabel">HudHud</span>
         <p dir="auto" aria-label={visualConfirmation}>
          <span key={visualPhrase} className="shcSpokenPhrase" aria-hidden="true">{visualPhrase}</span>
         </p>
        </div>:showingOffer?<div className="shcAccessGuide" aria-live="polite" aria-atomic="true">
        <div className="shcAccessGuideTop">
         <strong>{plan.name}</strong><span className="shcAccessGuidePrice">{plan.rate}<small> / {plan.period}</small></span>
        </div>
        <p>{MEMBERSHIP_GUIDE[plan.id]}</p>
        <div className="shcAccessGuideActions">
         <Link href={"/membership?plan="+plan.id} aria-label={"Review "+plan.name+" details"}>View plan ↗</Link>
         <Link href={"/membership?plan="+plan.id+"#sponsor"} aria-label="Sponsor another member for one dollar">Sponsor someone · $1 ↗</Link>
        </div>
        <small className="shcAccessGuideNotice">Optional · Checkout preview only; no payment is collected.</small>
       </div>:requestedVerseKey&&verseLookupKey?<section className="shcQuranTranslation hhReaderDock" data-quran-translation="bottom" data-messenger-speaker="hudhud" aria-label="Qur’an explanation and verse controls" onClick={event=>event.stopPropagation()}>
         {explanation?<div className="hhVerseExplanation" role="status" tabIndex={0}>
          <strong>Explanation · {explanation.key}</strong><p>{explanation.text}</p>
         </div>:<>
          <span className="shcQuranTranslationTitle">{recitation.playing?"PLAYING IN ARABIC":"ARABIC RECITATION"} · {recitation.playingKey||verseLookupKey}</span>
          <HudHudQuranPlayerControls verseKey={verseLookupKey} ready={queryVerseVisible} playing={recitation.playing} onPlay={playQuranVerse} onSelect={selectQuranVerse}/>
          {recitation.error&&<small role="status">Recitation unavailable. Try again or open the Qur’an Library.</small>}
         </>}
         {queryVerseVisible&&<button type="button" className="hhExplain" onClick={()=>{if(explanation)reader.cancelExplanation();else void reader.explain()}}>
          {explaining?"Stop explanation":explanation?"Back to verse controls":"Explain "+verseLookupKey}
         </button>}
         <QuranReturnButton running={Boolean(storyboard?.playing&&!playbackPaused)} embedded={embeddedStory} onReturn={returnToStory}/>
        </section>:independentNarration&&line?<HudHudNarrationTrack key={presentationSession}
        answer={line.content} scenes={scenes} sceneIndex={sceneIndex} activeChar={storyboard?.activeChar??-1} following={followNarration} onFollowingChange={updateFollow}
        backdropPhotos={narrationReel?.session===presentationSession?narrationReel.photos:undefined}
        onCreditHost={setCreditFooterHost} onReview={readerInteracted} onPlay={onPlayFrom?index=>onPlayFrom(index,true):undefined}/>:reviewingSlide?<div key={"review-"+sceneIndex} className="shcPausedSlideReview" role="region" aria-label="Read the complete current slide" tabIndex={0} onClick={event=>event.stopPropagation()}>
          <p dir="auto">{displayNarration}</p>
         </div>:liveCaption?<div className="shcKeyPassages shcLiveCaption" data-messenger-speaker="hudhud" aria-label="HudHud spoken words">
        {!dual&&departingScene&&<p className="shcSlideDeparting" aria-hidden="true">{departingScene}</p>}
        <p key={sceneIndex} className="shcNarratedFullText shcLiveNarratedText"
         aria-label={displayNarration} dir="auto">
         <span className="shcCinemaStage" data-voice-typography="true">
          {outgoingCinema&&<span key={"out:"+outgoingCinema.key} className="shcCinemaOutgoing"
            data-motion={outgoingCinema.motion} aria-hidden="true">{outgoingCinema.phrase}</span>}
          <span key={cinemaKey} ref={narratedWord}
           className="shcSpokenPhrase shcCinemaNow" data-words={cinematic.capacity}
           data-visible-words={cinematic.words}
           data-density={cinematic.density} data-motion={cinematic.motion}
           data-finished={captionFinished?"true":"false"}
           data-text-only={silentHudHudText?"true":"false"}
           aria-hidden="true">{resetFading?renderedCaptionPhrase:
            silentHudHudText?displayNarration.trim().split(/\s+/u).slice(0,18).join(" "):
            cinematic.slots.map((slot,index)=><span
             key={index} className="shcCinemaWord"
             data-spoken={slot.spoken?"true":"false"}
             aria-hidden={!slot.spoken?"true":undefined}>{slot.word}{index+1<cinematic.slots.length?" ":""}</span>)}</span>
           <span className="shcMessengerSpokenWords" data-line-mode="true"
            data-live-words={floatingSpokenLines.length} aria-hidden="true">
            {!dual&&!floatSpeech&&floatingSpokenLines.map(line=><HudHudSpokenLine key={sceneIndex+":"+line.key} line={line}/>)}
           </span>
         </span>
         <span className="shcCommandResizeSr">{displayNarration}</span>
        </p>
       </div>:commandWindow?<div className="shcKeyPassages">
        <p className="shcNarratedFullText">
         <span>{commandWindow.before}</span>
         {commandWindow.spoken&&<mark>{commandWindow.spoken}</mark>}
         <span ref={narratedWord} className="shcNarrationCursor" aria-hidden="true"/>
         <span>{commandWindow.upcoming}</span><span>{commandWindow.after}</span>
        </p>
       </div>:idleCommand||freeLimitReached||!visibleCommandText.trim()?null:<p>{visibleCommandText}</p>)}
       </div>
       {!(dockedCommand&&editorial)&&speechHistoryContent}
      </div>
      {dockedCommand&&editorial&&<><button type="button" className="hhChatExpand" onClick={expandConversation} aria-label="Expand or close full chat">⛶</button><HudHudLightKeyboard idle={canCanvasMic&&!listening&&!micTapNotice&&!visualConfirmation.trim()&&gamePhase==="off"&&!inlineComposer?.active} available={!freeLimitReached&&!showingOffer&&!showingMembership&&!privateConversation&&!requestedVerseKey&&!quranAnalytics&&!directionMode&&!nasa.open&&!cinema.open&&!videoOwnsAudio&&!inlineComposer?.active&&gamePhase==="off"} searchKey={question} listening={listening} compact={compactConversation} response={compactResponse} transcript={liveSpeechFresh?liveTranscript:""} preparing={preparing||voicePending} speaking={speaking||welcomeActive} permissionReady={introPermissionReady} micNotice={micTapNotice&&!showInlineVoice&&!liveTranscript.trim()&&micTapNotice!=="Mic on"&&micTapNotice!=="Mic off"?micTapNotice:""} onTalk={talkFromRibbon} onExpand={expandConversation} onNavigate={navigateRibbon} presentationActive={Boolean(hasReply&&presentationVisible)} onSend={text=>(onMessengerSend??onIdlePhotoQuery)?.(text)} onHistory={()=>panes.root.current?.dispatchEvent(new CustomEvent("hudhud:shelf",{detail:"half"}))}/></>}
      {dockedCommand&&editorial&&<HudHudSpeechShelf historyRef={speechHistoryScroll} onReviewSwipe={scrollSpeechReview} onExplanationExpand={independentNarration?toggleExplanation:undefined} explanationExpanded={panes.bottomExpanded}>
       {speechHistoryContent}
       <HudHudMessengerComposer
        onSendMessage={text=>(onMessengerSend??onIdlePhotoQuery)?.(text)}
        onMicrophone={()=>togglePanelMicrophone(false)}
        listening={listening}
       />
      </HudHudSpeechShelf>}
     </div>:
      isAnswerMode?<div className="shcVoiceCopy shcSceneCopy">
       {preparing?<p>Finding a thoughtful answer for you…</p>:
        scene?.kind==="hadith"?<div className="shcCitedScene">
         <span className="shcCitedHeading">HADITH · VERIFIED SOURCE</span>
         <p>{scene.hadith.excerpt}</p>
         <a href={scene.hadith.sourceUrl} target="_blank" rel="noopener noreferrer">
          {scene.hadith.collection} {scene.hadith.number} · Read source ↗
         </a>
        </div>:
        <p>{displayActiveChar>0?<><mark>{displayNarration.slice(0,displayActiveChar)}</mark>{displayNarration.slice(displayActiveChar)}</>:displayNarration}</p>}
     </div>
     :<div className="shcVoiceCopy shcMemberCopy">
       <strong className="shcMemberTitle">{plan.name}</strong>
       <p className="shcMemberRate"><Link href={"/membership?plan="+plan.id} className="shcPriceLink" aria-label={"View payment options for "+plan.name}>{plan.rate}<small> {plan.period}</small> ↗</Link></p>
       <p className="shcMemberSummary">{plan.summary}</p>
      </div>}
     {!commandCenter&&<span className="shcVoiceHint">Explore our membership options</span>}
     {editorial&&commandCenter&&!dockedCommand&&<HudHudMessengerComposer
      onSendMessage={text=>(onMessengerSend??onIdlePhotoQuery)?.(text)}
      onMicrophone={()=>togglePanelMicrophone(false)}
      listening={listening}
     />}
     {commandResizable&&<button type="button" className="shcCommandResizeHandle"
      aria-label="Expand or collapse HudHud words; drag to resize" aria-expanded={commandHeight>=390}
      aria-describedby="shcCommandResizeHint"
      title="Drag down to expand · tap to toggle · arrow keys to resize"
      onPointerDown={resizeStart} onPointerMove={resizeMove}
      onPointerUp={resizeEnd} onPointerCancel={resizeCancel}
      onLostPointerCapture={()=>{resizeGesture.current=null;setCommandResizing(false)}}
      onClick={event=>{event.stopPropagation();if(event.detail===0)toggleCommandHeight()}}
      onKeyDown={resizeKey}>
       <span aria-hidden="true" className="shcResizeDownArrow">{commandHeight>=390?"↑":"↓"}</span>
     </button>}
     {commandResizable&&<span id="shcCommandResizeHint" className="shcCommandResizeSr">
       Drag the lower-right handle down to expand; use arrow keys or tap to toggle.
      </span>}
     {(micTapNotice==="Mic on"||micTapNotice==="Mic off")&&!showInlineVoice&&!liveTranscript.trim()&&
      <span key={micNoticeEpoch} className="shcTapConfirmation shcTapConfirmation--microphone"
       role="status" aria-label={micTapNotice}>
       <span className="shcTapConfirmationBadge"><HudHudTapStateIcon kind="microphone" enabled={micTapNotice==="Mic on"}/></span>
      </span>}
     {inlineComposer?.active&&<HudHudCardComposer {...inlineComposer}/>}
    </div>
   </div>
 );

 const techOrbVisible=editorial&&!directionMode&&!requestedVerseKey&&!prophetVisual&&!quranAnalytics&&
  gamePhase==="off"&&(!privateConversation||localIdentity||!!heldColorCue||conversationOrb)&&!quickPersonActive&&postStoryAdAt===null;
 const showOrb=dual&&!entryPreview&&!shopping&&(techOrbVisible||cinema.open);
 const [retainOrb,setRetainOrb]=useState(showOrb);
 useLayoutEffect(()=>{
  if(showOrb){setRetainOrb(true);return}
  if(!retainOrb)return;
  const timer=window.setTimeout(()=>setRetainOrb(false),2050);
  return()=>clearTimeout(timer);
 },[showOrb,retainOrb]);
 const explicitPhotoTurn=Boolean(!privateConversation&&imageQueryFromHudHud(question));
 const photoUnavailable=singleHeroPhotoUnavailable({explicit:explicitPhotoTurn,visual:line?.homeVisual,
  preparing:Boolean(preparing),hasCandidate:Boolean(imageUrl),hasRetained:Boolean(previousPresentedUrl),failedCount:failedUrls?.length??0});
 // A loading image is not a numbered explanation slide. Wait for the actual
 // painted photo; an exhausted lookup has a compact, honest recovery card.
 const showTextSlide=Boolean(!localIdentity&&!explicitPhotoTurn&&dual&&techOrbVisible&&presentationVisible&&scene&&!privateConversation&&!imageUrl&&!pillarCard&&!selectedGallery.length&&!displayedPreview&&!sourcePlayer&&!heldColorCue&&!resetFading&&!hudHudConversationNeedsNoWebPhotos(question));
 const topicTitle=hudHudTopicTitle(question,motionPlan.subject);
 const topicEmoji=hudHudTopicEmoji(question,motionPlan.subject);
 const techOrbOnly=techOrbVisible&&!heldColorCue&&(!hasReply||
  (!imageUrl&&!pillarCard&&!selectedGallery.length))&&!displayedPreview&&!(ambientImage&&showingIdle)&&!showTextSlide&&!photoUnavailable&&!conversationVisualActive;
 const tiers=(<nav className="shcTierChooser"
    onClick={event=>{
     if(!freeLimitReached||!(event.target instanceof Element))return;
     const tier=event.target.closest<HTMLButtonElement>("button[data-plan]")?.dataset.plan;
     if(tier&&MEMBERSHIPS.some(option=>option.id===tier))window.location.assign("/membership?plan="+tier);
    }}
    data-media-connected={mediaInfoMode?"true":"false"}
    data-quran-suppressed={requestedVerseKey?"true":"false"} aria-hidden={Boolean(requestedVerseKey)}
    aria-label={mediaInfoMode?"Current photo information":"Explore 1Muslim membership tiers"}>
    <div className="shcMediaInfoStrip" aria-hidden={!mediaInfoMode}>
     {Boolean(storyboard&&scenes.length>1&&onSelectSlide)&&<button type="button" className="shcMediaStep"
       disabled={!mediaInfoMode||sceneIndex<=0} tabIndex={mediaInfoMode?0:-1}
       aria-label="Previous presentation subject" onClick={()=>onSelectSlide?.(Math.max(0,sceneIndex-1))}>‹</button>}
     <div key={imageUrl||"no-image"} className="shcMediaInfoCopy">
      <strong title={mediaInfoTitle}>{mediaInfoTitle}</strong>
      <small>{mediaInfoSource}{storyboard&&scenes.length>1?" · "+(sceneIndex+1)+"/"+scenes.length:""}</small>
     </div>
     {Boolean(storyboard&&scenes.length>1&&onSelectSlide)&&<button type="button" className="shcMediaStep"
       disabled={!mediaInfoMode||sceneIndex>=scenes.length-1} tabIndex={mediaInfoMode?0:-1}
       aria-label="Next presentation subject" onClick={()=>onSelectSlide?.(Math.min(scenes.length-1,sceneIndex+1))}>›</button>}
    </div>
    {MEMBERSHIPS.map((tier,index)=>tier.id==="pro"&&!freeLimitReached?null:<button type="button" key={tier.id} data-plan={tier.id}
     className={"shcTierButton"+(index===selectedPlan?" shcTierActive":"")}
     disabled={mediaInfoMode||Boolean(requestedVerseKey)} tabIndex={mediaInfoMode||requestedVerseKey?-1:0}
     aria-hidden={mediaInfoMode||Boolean(requestedVerseKey)}
     aria-pressed={index===selectedPlan} onClick={()=>{setSelectedPlan(index);setOpenedOffer(index)}}>
     <span>{tier.name}</span><strong>{tier.rate}<small> / {tier.period}</small></strong>
    </button>)}
   </nav>);
 // Intro 2.2: only the server-verified exhausted allowance can reveal plans.
 const showPrices=dual&&!requestedVerseKey&&freeLimitReached;
 const priorVerse=verseLookupKey?adjacentHomeQuranVerseKey(verseLookupKey,-1):null;
 const orb=useHomeOrbTransport(line,playing,playbackPaused,onPause,onOrbListen,onMicOff,readerIdentity,reader);
 // The reader also has its own Play button. Never leave a listening turn
 // armed when either narration is explicitly restarted there.
 useLayoutEffect(()=>{
  if(verseLookupKey&&playing&&listening)onMicOff?.();
 },[verseLookupKey,playing,listening,onMicOff]);
 const toggleTransportMic=()=>{
  if(verseLookupKey&&orb.mode==="listening"&&listening){orb.tap();return}
  if(!listening&&(reader.playing||explaining)){orb.suspend();return}
  if(!listening&&recitation.playing)playQuranVerse();
  togglePanelMicrophone(false);
 };
 useLayoutEffect(()=>{
  panes.lowerTap.current=()=>{
   if(nasa.expanded)return;
   if(canCanvasMic&&!listening)togglePanelMicrophone(true);
   else if(!dockedCommand&&!videoOwnsAudio&&!listening&&!preparing&&!freeLimitReached)toggleTransportMic();
  };
  return()=>{panes.lowerTap.current=null};
 });
 const suspended=cinema.open||nasa.open||orb.mode==="listening"&&techOrbVisible;
 const earlyVoice=Boolean(listening&&liveTranscript.trim());
 const actAllowed=!localIdentity&&!quickReaction&&!salahRequest&&!salahGuide&&dual&&!entryPreview&&techOrbVisible&&!cinema.open&&!nasa.open&&!heldColorCue&&!welcomeActive&&
  !pinned&&!privateConversation&&!showingOffer&&!showingMembership&&!freeLimitReached&&!resetFading&&
  !errorMessage&&!visualConfirmation.trim()&&!liveColorCue&&!sourcePlayer&&!line?.profileAvatar;
 // Only an explicit visual cue can send a bounded catalog label ahead of a
 // submitted turn. A bare quiz answer and the transcript stay on device.
 const explicitPreview=earlyVoice&&!privateConversation&&!requestedVerseKey&&
  /\b(show me|the topic is|images? of|photos? of|pictures? of|switch to)\b/i.test(liveTranscript);
 const actSubject=explicitPreview?actTopic(interimIntent.topic):
  !earlyVoice&&!liveTranscript.trim()&&(preparing||hasReply)?voiceLabel:"";
 const actReady=Boolean(hasReply&&!preparing&&(imageUrl?
  settledHomePhoto?.line===line&&settledHomePhoto.frameKey===frameKey&&settledHomePhoto.src===imageUrl&&settledHomePhoto===renderPhotoAttempt:
  !topicSearching.current&&line?.homeVisual!=="photo"));
 const pair=dual&&!freeLimitReached&&!privateConversation&&!requestedVerseKey&&!directionMode&&!quranAnalytics&&!prophetVisual&&!cinema.open?pinned:null;
 const interactiveMedia=!quickReaction&&!entryPreview&&!shopping&&!nasa.open&&(!!pair||dual&&!freeLimitReached&&!requestedVerseKey&&!directionMode&&!quranAnalytics&&
  !prophetVisual&&!privateConversation&&!resetFading&&!preparing&&!heldColorCue&&
  (cinema.open?!!cinema.player&&!cinema.closing:!suspended&&galleryPage===0&&
   (presentationVisible&&!!(storyboard||imageUrl||sourcePlayer)||(idleMotionActive||holdingIdle)&&!!(imageUrl||ambientImage&&idlePhoto))));
 const slideCount=storyboard&&presentationVisible?scenes.length:0;
 const acceptedAt=useRef<number|null>(null);
 const continueFinished=()=>{
  if(!completed||!completedPresentation||!line)return false;
  if(acceptedAt.current===completedPresentation.at)return true;
  const subject=line.homeVisual==="photo"&&settledHomePhoto?.line===line?
   imageQueryFromHudHud(question)||(line.presentation?.kind==="image"?line.presentation.query:""):"";
  const follow=subject?photoContinuation(subject):"";
  if(follow&&onIdlePhotoQuery){acceptedAt.current=completedPresentation.at;onIdlePhotoQuery(follow);return true}
  if(acceptContinuation?.()){acceptedAt.current=completedPresentation.at;return true}
  return false;
 };
 // Only the real completion event owns the exact final endpoint. A pause or failed narration never does.
 const slideProgress=completed&&slideCount>0?1:scene?.narration.length?Math.max(0,Math.min(.999,activeChar/scene.narration.length)):0;
 // The fixed hero and narration overlay can show different DOM nodes.
 // Only their actual decoded, visible, credited frame may answer a follow-up.
 useEffect(()=>{
  if(!hasReply||privateConversation)return;
  const reject=(event:Event)=>{
   const src=(event as CustomEvent<string>).detail;
   const photo=sourceImages.find(p=>p.imageUrl===src||p.thumbnailUrl===src);
   if(!photo)return;
   setRejected(old=>({line,urls:[...(old?.line===line?old?.urls||[]:[]),photo.imageUrl,photo.thumbnailUrl||src].slice(-48)}));
   setPromotedPhoto(null);
  };
  window.addEventListener("hudhud:reject-visible",reject);
  return()=>window.removeEventListener("hudhud:reject-visible",reject);
 },[line,sourceImages,hasReply,privateConversation]);
 const visibleSources=JSON.stringify([...(portrait?[portrait]:[]),...(hasReply?sourceImages:[]),
  ...(displayedPreview?[displayedPreview]:!hasReply&&!preparing&&!question.trim()&&(!dual||ambientImage&&showingIdle)?[galleryPhoto]:[])
 ].flatMap(photo=>{
  const page=safeGalleryUrl(photo.pageUrl);
  if(!page||!photo.title||hudHudHeelEvidence(photo.title,question)===false)return [];
  return [...new Set([photo.imageUrl,"thumbnailUrl" in photo?photo.thumbnailUrl:null])].flatMap(candidate=>{
   const url=safeGalleryUrl(candidate);
   return url?[{imageUrl:url,pageUrl:page,title:photo.title,source:photo.source,target:publicTarget(exactBeat||question)}]:[];
  });
 }));
 useLayoutEffect(()=>{
  const owner="search-home:"+dragStorageKey;
  const root=drag.stageRef.current;
  if(!root||privateConversation||requestedVerseKey||prophetVisual||quranAnalytics||directionMode||
    heldColorCue||galleryPage!==0||suspended||resetFading||gamePhase!=="off"||showingMembership||
    line?.homeVisual==="unavailable"||visibleSources==="[]"){
   setHudHudVisibleScene(owner,null);return;
  }
  return watchHomePhoto(root,JSON.parse(visibleSources),(scene,valid)=>setHudHudVisibleScene(owner,scene,line,valid));
 },[dragStorageKey,frameKey,line,visibleSources,galleryPage,heldColorCue,suspended,resetFading,gamePhase,
    showingMembership,directionMode,privateConversation,requestedVerseKey,prophetVisual,quranAnalytics]);
 // The same existing mounted hero owns explicit photos and the official
 // first-party identity. A private greeting or ordinary chat is NOT eligible.
 // Pending and layered scenes still require their own verified stage leases.
 const emptyHeroEligible=Boolean(dual&&showOrb&&hasReply&&!preparing&&(!privateConversation||localIdentity)&&!salahRequest&&!salahGuide&&!entryPreview&&
  (localIdentity||line?.homeVisual==="photo"||line?.homeVisual==="unavailable")&&
  !layeredMedia&&!suspended&&!shopping&&!showPrices&&!showingMembership&&!showingOffer&&
  !freeLimitReached&&!resetFading&&!pair&&!selectedGallery.length&&!displayedPreview&&
  !sourcePlayer&&!pillarCard&&!heldColorCue&&!line?.profileAvatar&&!quickPersonActive&&
  !directionMode&&!requestedVerseKey&&!quranAnalytics&&!prophetVisual&&!cinema.open&&!nasa.open&&
  !ambientImage&&!rapidPhotoSubject&&!inlineComposer?.active);
 const emptyHeroDecoded=Boolean(imageUrl&&settledHomePhoto?.line===line&&
  settledHomePhoto.frameKey===frameKey&&settledHomePhoto.src===imageUrl&&settledHomePhoto===renderPhotoAttempt);
 const emptyHeroVerified=Boolean(emptyHeroDecoded&&imageUrl&&sourceImages.some(photo=>
  safeGalleryUrl(photo.imageUrl)===imageUrl||safeGalleryUrl(photo.thumbnailUrl)===imageUrl));
 // Retained painted media (including a source under revalidation) keeps the
 // existing stage. The orb must not steal that image while a successor loads.
 const emptyHeroMode=singleHeroEmptyMode({eligible:emptyHeroEligible,
  verifiedDecoded:emptyHeroVerified,existingVisual:emptyHeroDecoded||Boolean(previousPresentedUrl)});
 // Opaque identity shared by this exact answer/scene's empty and decoded states.
 const emptyHeroScope=useMemo(()=>({}),[line,frameKey]);
 useLayoutEffect(()=>{
  const image=renderPhotoAttempt?.node;
  const evidence=emptyHeroMode==="current"&&image&&image===homePhotoElement.current&&homePhotoAttempt.current===renderPhotoAttempt?
   {image,src:image.currentSrc||image.src}:undefined;
  // Never fall back to an arbitrary same-URL DOM node on replacement.
  return publishEmptyMediaStageSignal(panes.root.current,drag.stageRef.current,emptyHeroMode==="current"&&!evidence?"center":emptyHeroMode,emptyHeroScope,evidence);
 },[emptyHeroScope,emptyHeroMode,renderPhotoAttempt,panes.root,drag.stageRef]);
 const triple=dual&&!cinema.open&&!nasa.open&&!shopping&&!directionMode&&!quranAnalytics&&!requestedVerseKey&&!entryPreview&&!pair;
 const latestAnswer=(line?.content||visualConfirmation||"").trim();
 useEffect(()=>{
  const root=panes.root.current;
  const media=triple?root?.querySelector<HTMLElement>(".shcStableRoot"):null;
  if(!media)return;
  let pinchStart:number|null=null;
  let lastTap=0;
  const distance=(a:Touch,b:Touch)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const touchStart=(event:TouchEvent)=>{
   if(event.touches.length===2){pinchStart=distance(event.touches[0],event.touches[1]);lastTap=0}
  };
  const touchEnd=(event:TouchEvent)=>{
   if(pinchStart!==null&&event.touches.length===1&&event.changedTouches.length===1){
    const finish=distance(event.touches[0],event.changedTouches[0]);
    if(Math.abs(finish-pinchStart)>35)threeCards.setMediaExpanded(finish>pinchStart);
    pinchStart=null;lastTap=0;return;
   }
   if(event.touches.length!==0||event.changedTouches.length!==1)return;
   if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select,video,iframe"))return;
   const now=Date.now();
   if(now-lastTap<340){lastTap=0;threeCards.setMediaExpanded(previous=>!previous)}
   else lastTap=now;
  };
  const doubleClick=(event:MouseEvent)=>{
   if(event.target instanceof Element&&event.target.closest("button,a,input,textarea,select,video,iframe"))return;
   threeCards.setMediaExpanded(previous=>!previous);
  };
  media.addEventListener("touchstart",touchStart,{passive:true});
  media.addEventListener("touchend",touchEnd,{passive:true});
  media.addEventListener("dblclick",doubleClick);
  return()=>{
   media.removeEventListener("touchstart",touchStart);
   media.removeEventListener("touchend",touchEnd);
   media.removeEventListener("dblclick",doubleClick);
  };
 },[triple,panes.root,threeCards.setMediaExpanded]);
 return <div data-three-cards={triple?"true":undefined} data-three-scope={triple?dragStorageKey:undefined} data-three-media-expanded={triple&&threeCards.mediaExpanded?"true":undefined} data-nasa={nasa.open?"true":undefined} data-nasa-expanded={nasa.expanded?"true":undefined} data-entry-kaaba={entryPreview?"true":undefined} data-pinned={pair?"true":undefined} data-idle-deck={idleDeck?"true":undefined} data-cinema={cinema.open?(cinema.closing?"closing":"open"):undefined} data-orb-mode={techOrbVisible&&!entryPreview&&!shopping&&!cinema.open&&!nasa.open?orb.mode:"free"} ref={panes.root} className={dual?"hhPanes":"hhPassThrough"}
   data-quick-reaction={quickReaction?"true":undefined} data-flight-session={readerSession} data-mic-live={listening?"true":"false"} data-idle-mic-canvas={canCanvasMic&&!listening?"true":undefined}
   data-ambient-phase={ambientPhase}
   data-intro-tour={introTour?"true":undefined}
   data-guided-intro={guided?"true":undefined}
   data-act-first={voiceLabel&&!privateConversation&&!requestedVerseKey&&!prophetVisual?"true":undefined}
   data-floating-speech={floatSpeech?"true":"false"}
   data-prices={showPrices?"return":"hidden"}
   data-night={night} data-chart-full={quranAnalytics&&quranAnalyticsExpanded}
   style={{"--hh-extra":Math.max(0,commandHeight-COMMAND_HEIGHT_DEFAULT)+"px",...(triple?threeCards.style:{})} as CSSProperties}>
 {entryShop?<HudHudShopHome onClose={entryLaunch.clear} speakerOn={speakerOn} onNarrate={onShopNarrate} onInteraction={onShopInteraction} userInputActive={Boolean(liveTranscript.trim())}/>:shopping&&<HudHudShopHero key={shopSubject} subject={shopSubject} onClose={()=>onReset?.()}
  speakerOn={speakerOn} onNarrate={onShopNarrate} onInteraction={onShopInteraction} userInputActive={Boolean(liveTranscript.trim())}/>}
 {nasa.layer}
 <div ref={node=>{drag.stageRef.current=node}} className="shcStableRoot" data-three-panel={triple?"media":undefined} inert={(suspended&&!entryPreview)||shopping||undefined} data-fusion-zoom={zoomed?"true":"false"}
 onPointerDownCapture={event=>{
  if(completedPresentation?.line!==line)return;
  const target=event.target;
  if(target instanceof Element&&target.closest(".shcPhotoEntrance,.hldMedia,.hldSlideNavigator,.shcVoiceEntrance"))
   autoReturnInteracted.current=true;
 }}
 onKeyDownCapture={event=>{
  if(completedPresentation?.line!==line)return;
  const target=event.target;
  if(target instanceof Element&&target.closest(".shcPhotoEntrance,.hldMedia,.hldSlideNavigator,.shcVoiceEntrance"))
   autoReturnInteracted.current=true;
 }}
 style={commandResizable&&!dockedCommand?({"--shc-command-height":commandHeight+"px"} as CSSProperties):undefined}
 data-hudhud-game={gamePhase} data-calm-stage={idleCalmExpanded?"expanded":"rest"} data-direction-preview={directionMode||"none"}
 data-command-resizable={commandResizable&&!dockedCommand?"true":"false"}
 data-command-resizing={commandResizing?"true":"false"} data-docked-command={dockedCommand?"true":"false"} data-playback-paused={playbackPaused?"true":"false"} data-quran-home-layout={requestedVerseKey?"landing":"none"} data-quran-analytics={quranAnalytics?"true":"false"} data-quran-analytics-expanded={quranAnalytics&&quranAnalyticsExpanded?"true":"false"} data-live-captions={liveCaption?"true":"false"} data-reset-fading={resetFading?"true":"false"} data-card-drag-enabled={allowCardDrag?"true":"false"} data-magnetic-home={editorial&&allowCardDrag?"true":"false"} data-media-expanded={allowCardDrag&&!drag.mediaCompact?"true":"false"} data-magnet-tour={allowCardDrag&&magnetTour?"running":"idle"} data-media-pulse={drag.mediaTapActive?(drag.mediaPulse%2?"odd":"even"):"none"} data-front={allowCardDrag?drag.front:"text"} data-text-dock={allowCardDrag?drag.textDock:"above"} data-presenting={presentationVisible?"true":"false"} data-command-passage={hasReply&&commandCenter?"true":"false"} data-offer-active={showingOffer?"true":"false"}>
 {triple&&<ThreeCardReorderGrip kind="media" layout={threeCards}/>}
 <section className="shcStack" inert={Boolean(directionMode)||undefined} aria-label={quranAnalytics?"Qur’an analytics slideshow":hasReply?"HudHud layered visual presentation":"1Muslim membership presentations"} data-quran-analytics={quranAnalytics?"true":"false"} data-quran-analytics-expanded={quranAnalytics&&quranAnalyticsExpanded?"true":"false"}
   data-has-reply={hasReply?"true":"false"} data-speaking={speaking?"true":"false"} data-user-speaking={liveTranscript.trim()?"true":"false"}
   data-preparing={preparing?"true":"false"} data-night={night?"true":"false"}
   data-membership={isAnswerMode?"none":plan.id} data-command-center={commandCenter?"true":"false"} data-scene={scene?.kind||"none"} data-has-photo={imageUrl?"true":"false"}>
   <div className="shcAtmosphere" data-nano-transparent={techOrbOnly?"true":"false"} aria-hidden="true"
    style={{backgroundImage:directionMode||isAnswerMode?"none":'linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,.86)),url("'+(night?ambient.night:ambient.day)+'")'}}/>
   {<div key={isAnswerMode?"scene-media-"+(conversationVisualActive?"conversation":(storyboard?.sceneIndex??"answer")):"tier-media"} style={allowCardDrag?drag.style("media"):undefined} data-card-dragged={allowCardDrag&&drag.moved("media")?"true":"false"} data-card-dragging={drag.dragging==="media"?"true":"false"} data-card-landing={drag.landing.media||"none"}
    className="shcPhotoEntrance" data-nano-transparent={techOrbOnly?"true":"false"} aria-label={quranAnalytics?"Qur’an analytics visual":directionMode?"Interactive "+(directionMode==="qibla"?"Qibla":"direction")+" compass":hasReply?"Image for the current HudHud narration point":"Membership illustration"}
    onClick={event=>{
     if(conversationVisualActive)return;
     if(canToggleNarration){
      const target=event.target;
      if(!(target instanceof Element&&target.closest("button,a,input,textarea,select,video,iframe,.shcTripleGallery,.shcQuranLanding"))){
       event.stopPropagation();onPause?.();return;
      }
     }
     if(directionMode||(!onSpeakerToggle&&!editorial)||!imageUrl||galleryPage>0)return;
     const target=event.target;
     if(target instanceof Element&&target.closest("button,a,input,textarea,select,video,iframe,.shcTripleGallery,.shcQuranLanding"))return;
     event.stopPropagation();togglePhotoSpeaker();
    }}
    onWheel={event=>{
      if(requestedVerseKey||hasReply||!idleMotionActive||gamePhase!=="off"||Math.abs(event.deltaY)<8)return;
      const now=Date.now();if(now-lastIdleWheelAt.current<650)return;
      lastIdleWheelAt.current=now;lastIdleInteraction.current=now;
      cycleIdlePhoto(event.deltaY>0?1:-1);
     }}
     onTouchStart={event=>{const touch=event.touches[0];touchStart.current=touch?{x:touch.clientX,y:touch.clientY}:null}}
    onTouchEnd={event=>{const touch=event.changedTouches[0];if(touch)onTouchEnd(touch.clientX,touch.clientY)}}
    onTouchCancel={()=>{touchStart.current=null}}>
    {allowCardDrag&&<button {...drag.gripProps("media")}><span aria-hidden="true">⠿</span></button>}
    <div className="shcPhotoFloat" data-prophet-active={prophetVisual?"true":"false"} data-nano-transparent={techOrbOnly?"true":"false"} data-idle-motion={idleMotionActive?"true":"false"} data-quran-analytics={quranAnalytics?"true":"false"}>
     {historyArrowsReady&&historyNavigation&&(historyNavigation.older||historyNavigation.newer)&&<nav className="hhHistoryPresentationNav" aria-label="Saved presentation history">{historyNavigation.older&&<button type="button" aria-label="Previous saved presentation" onClick={event=>{event.stopPropagation();historyNavigation.older?.()}}>‹</button>}{historyNavigation.newer&&<button type="button" aria-label="Next saved presentation" onClick={event=>{event.stopPropagation();historyNavigation.newer?.()}}>›</button>}</nav>}
     {visualizerSaved&&<div className="hhVisualizerSaved" role="status" aria-live="polite"><strong>Okay, got it.</strong><span aria-hidden="true">👍</span></div>}
     {!quranAnalytics&&prophetVisual&&<HudHudProphetCalligraphy prophet={prophetVisual} speaking={speaking} voiceLevel={audioBands.peak}/>}
     {quranAnalytics?<HudHudQuranAnalyticsSlideshow key={quranAnalyticsUserId||"guest"} stepRef={chartStep} userId={quranAnalyticsUserId} expanded={quranAnalyticsExpanded} onExpandedChange={onQuranAnalyticsExpandedChange}/>:<>
      {speakerTapNotice&&<span key={speakerTapEpoch} className="shcTapConfirmation shcTapConfirmation--speaker" role="status" aria-label={speakerTapNotice}>
       <span className="shcTapConfirmationBadge"><HudHudTapStateIcon kind="speaker" enabled={speakerTapNotice==="Speaker on."}/></span>
      </span>}
     {requestedVerseKey&&verseLookupKey&&reader.frame?<div className="shcQuranLanding" data-quran-arabic="top">
       <HudHudContinuousQuranReader key={readerIdentity} narration={reader.frame.narration}
        sourceBoundary={reader.frame.sourceBoundary} onChapter={reader.receive}
        error={reader.frame.error} muted={!speakerOn} canPlay={reader.ready&&speakerOn&&!!readerVoice}
        onBrowse={reader.browse} onPause={reader.pause} onPlay={reader.play}
        onAcceptOverview={()=>{reader.pause();onIdlePhotoQuery?.("Give me a fresh overview of Surah "+verseLookupKey.split(":")[0])}} onClose={closeEntirePresentation} onOpenLibrary={reader.pause}/>
      </div>:
     quickReaction?<HudHudQuickReaction key={presentationSession+"|"+line?.content} beats={reactionBeats}
      spokenChar={storyboard&&storyboard.sceneIndex===0&&scene?.narration===line?.content?storyboard.activeChar:-1}
      onDismiss={()=>{onStopForReset?.();if(!speakerOn)togglePhotoSpeaker();togglePanelMicrophone(true)}}/>:
     prayerStep&&!resetFading?<HudHudSalahStage step={prayerStep}/>:
     conversationVisualActive?<HudHudConversationStill key={readerSession+":"+conversationVisualSubject} subject={conversationVisualSubject}/>:
     selectedGallery.length>0&&!resetFading?
      <div className={"shcTripleGallery"+(galleryPage%2===0?" shcGalleryTallRight":"")}>
       {selectedGallery.map((photo,index)=><button type="button"
        className={"shcGalleryChoice"+(index===0?" shcGalleryTall":"")} key={photo.imageUrl}
        aria-label={"Show "+(photo.title||"source photograph")+" as HudHud's main image"} title={photo.title}
        onClick={event=>{event.stopPropagation();trackUnsplashPhotoSelection(photo);setPromotedPhoto({frameKey,photo});setGalleryPage(0)}}>
        <img src={safeGalleryUrl(photo.thumbnailUrl)||safeGalleryUrl(photo.imageUrl)||""}
         alt={photo.title||"Relevant source photograph"} loading="lazy" referrerPolicy="no-referrer"/>
       </button>)}
       {selectedGallery.some(photo=>photo.photographerUrl)&&<div className="shcTripleUnsplashCredits"
        aria-label="Credits for displayed Unsplash photo choices">{selectedGallery.map(photo=>
         <UnsplashPhotoCredit key={photo.imageUrl} photo={photo}/>)}</div>}
      </div>:
      ambientImage?[reel.current,reel.pending].map(index=>{
       const photo=gallerySlides[index];
       if(!photo)return null;
       const front=index===reel.current;
       return <img key={photo.assetId} data-home-photo={front&&showingIdle?"":undefined}
        data-idle-buffer={front?undefined:"true"} data-idle-incoming={!front&&reel.decoded?"true":undefined} aria-hidden={!front||!showingIdle}
        src={photo.imageUrl} alt={front?photo.title:""} loading="eager" decoding="async"
        fetchPriority={reel.current<0?"high":"auto"} referrerPolicy="no-referrer"
        onLoad={async event=>{
         const img=event.currentTarget;
         const ready=await decodeHomePhoto(img,img.src);
         if(img.isConnected)setReel(state=>settleCandidate(state,index,ready));
        }}
        onError={()=>setReel(state=>settleCandidate(state,index,false))}/>;
      }):
      !requestedVerseKey&&imageUrl?<>{hasReply&&previousPresentedUrl&&<img className="shcPresentPrevious"
        src={previousPresentedUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
       {previousGalleryUrl&&!hasReply&&!question.trim()&&!preparing&&<img className="shcCyclePrevious" src={previousGalleryUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
       <img ref={commitHomePhotoElement} key={frameKey+"|"+imageUrl} className={hasReply?"shcPresentCurrent":previousGalleryUrl?"shcCycleCurrent":""} data-home-photo=""
        data-ready={hasReply?(settledHomePhoto?.line===line&&settledHomePhoto.frameKey===frameKey&&settledHomePhoto.src===imageUrl&&settledHomePhoto===renderPhotoAttempt?"true":"false"):undefined}
        data-transition={hasReply?hudHudCinematicTransitionFor(imageUrl,sceneIndex):undefined}
        src={imageUrl} alt={portrait?.title||displayedPreview?.title||(hasReply?(manualPhoto?.title||activeDirectedPhoto?.title||currentPhoto?.title||""):galleryPhoto.title)}
        loading="eager" referrerPolicy="no-referrer"
        onLoad={event=>{void settleMountedHomePhoto(event.currentTarget,imageUrl,homePhotoAttempt.current)}}
        onError={event=>{if(event.currentTarget.isConnected&&homePhotoElement.current===event.currentTarget)failHomePhoto(imageUrl,homePhotoAttempt.current)}}/>
       {night&&resetFading&&<img className="shcHomeReturnOriginal" src={galleryPhoto.imageUrl}
        alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}</>:
      night&&resetFading?<img className="shcHomeReturnOriginal" src={galleryPhoto.imageUrl}
       alt="" aria-hidden="true" referrerPolicy="no-referrer"/>:
      hasReply||preparing||question.trim()||privateConversation?<div className="shcPhotoFallback shcSourceUnavailable" role="group"
       aria-label={localIdentity?"HudHud, the 1Muslim.Live AI assistant":pillarCard?"HudHud educational title card":showTextSlide||photoUnavailable?"Presentation topic; decorative symbol, no source photograph shown":"HudHud animated orb"}>
        {localIdentity?<span style={{position:"absolute",insetInline:12,bottom:12,textAlign:"center",fontSize:14}}>HudHud · 1Muslim.Live</span>:pillarCard?<HudHudPillarStage card={pillarCard}/>:photoUnavailable||showTextSlide?<div className="shcMissingSlidePhoto hhTopicPlaceholder" data-topic-placeholder="true">
         {scenes.length>0&&sceneIndex>=0&&<small>Slide {sceneIndex+1} of {scenes.length}</small>}
         <strong>{topicTitle}</strong><span className="hhTopicReaction" aria-hidden="true">{topicEmoji}</span>
         {photoUnavailable&&onIdlePhotoQuery&&<button type="button" aria-label="Retry topic image search" onClick={event=>{event.stopPropagation();onIdlePhotoQuery(question)}}>Retry ↗</button>}
         </div>:null}
       </div>:
      <div className="shcPhotoFallback shcBirdFallback" aria-label="HudHud visual companion">
       <img src="/assets/hudhud-logo.PNG" alt="HudHud white bird with purple accent" loading="eager"/>
       <span>HudHud · your visual companion</span>
      </div>}
     {!requestedVerseKey&&previousGalleryUrl&&!hasReply&&!preparing&&!question.trim()&&imageUrl!==previousGalleryUrl&&
      <HudHudPhotoBrandOverlay key={"out-"+previousGalleryUrl}
       src={previousGalleryUrl} fit="auto" enabled={hasReply||Boolean(displayedPreview)} outgoing/>}
     {!salahGuide&&!requestedVerseKey&&imageUrl&&galleryPage===0&&!resetFading&&<HudHudPhotoBrandOverlay
       key={imageUrl} src={imageUrl} fit="auto" enabled={hasReply||Boolean(displayedPreview)}/> }
     {!requestedVerseKey&&hasReply&&imageUrl&&galleryPage===0&&selectedGallery.length===0&&
      completedPresentation?.line===line&&!privateConversation&&onIdlePhotoQuery&&
      hudHudProvisionalVisualSubject(question)&&
      <button type="button" className="shcRequestedPhotoTap"
       aria-label={"Learn about "+hudHudProvisionalVisualSubject(question)}
       title={"Tap to learn about "+hudHudProvisionalVisualSubject(question)}
       onClick={event=>{
        event.stopPropagation();autoReturnInteracted.current=true;
        if(onSpeakerToggle||editorial){togglePhotoSpeaker();return}
        const subject=hudHudProvisionalVisualSubject(question);
        if(subject)onIdlePhotoQuery("Tell me about "+subject);
       }}/>}
     {!requestedVerseKey&&!hasReply&&!quickPersonActive&&!preparing&&onIdlePhotoQuery&&<button type="button" className="shcIdleInterestTap"
       aria-label={onSpeakerToggle||editorial?(speakerOn?"Mute HudHud speaker":"Enable HudHud speaker"):"Explore "+galleryPhoto.topic+" with HudHud"}
       title={onSpeakerToggle||editorial?"Tap photo to toggle HudHud sound":"Explore "+galleryPhoto.topic}
       onClick={event=>{event.stopPropagation();lastIdleInteraction.current=Date.now();
        if(onSpeakerToggle||editorial)togglePhotoSpeaker();else onIdlePhotoQuery(galleryPhoto.query)}}/>}
      {!salahGuide&&!layeredMedia&&!requestedVerseKey&&!directionMode&&(hasReply||displayedPreview||needsVisibleCredit(galleryPhoto))&&(!dual||hasReply||displayedPreview||ambientImage&&showingIdle)&&<>
       <HudHudImageCredits host={creditHost} labelClassName="shcImageCredit" book={creditHistory}
        photos={selectedGallery.length?selectedGallery:imageUrl&&creditPhoto?[creditPhoto]:[]}>
        {galleryPage===0&&(displayedPreview||(hasReply?creditedHeroPhoto:galleryPhoto))?.photographerUrl&&
         <UnsplashPhotoCredit photo={creditPhoto} overlay/>}
       </HudHudImageCredits>
      </>}
     {/* Source-exact list markers get one 3.8s rising white / 3D numbered beat. */}
     {!dual&&!layeredMedia&&spokenBeat&&hasReply&&presentationVisible&&!directionMode&&!requestedVerseKey&&gamePhase==="off"&&
      <HudHudNumberedBeat key={sceneIndex+":"+spokenBeat.order} cue={spokenBeat}
       hasPhoto={Boolean(imageUrl||selectedGallery.length)}/>}
     {gamePhase!=="off"&&<HudHudInCardGame phase={gamePhase} access={gameAccess} onTrialEnd={finishGameTrial}/>}
     {allowCardDrag&&isAnswerMode&&pageCount>1&&<div className="shcGalleryControls">
       <div className="shcGalleryDots" aria-hidden="true">{Array.from({length:pageCount},(_,index)=><i key={index} className={galleryPage===index?"isActive":""}/>)}</div>
       <div className="shcGalleryButtons">
        {galleryPage>0&&<button type="button" onClick={()=>goGallery(-1)} aria-label="Previous photographs">‹</button>}
        <span>{galleryPage===pageCount-1?"End of photos":"Swipe for more ↔"}</span>
        {galleryPage<pageCount-1&&<button type="button" onClick={()=>goGallery(1)} aria-label="Next photographs">›</button>}
       </div>
      </div>}
      </>}
     {/* On landing, gently animate the safe curated photo immediately while
         a source-verified short motion clip loads. Nothing advertises here. */}
     {!quranAnalytics&&idleMotionActive&&!dual&&<div key={galleryPhoto.imageUrl} className="shcIdleMotionBackdrop"
      style={{backgroundImage:'url("'+galleryPhoto.imageUrl+'")'}} aria-hidden="true"/>}
     {/* No automatic GIF; a settled image stays here until manual browsing. */}
     {/* Continue live public-media discovery for all other topics. Only ONE
         director owns the stage: no simultaneous GIF/photo swaps. */}
     {!quranAnalytics&&<HudHudMotionOverlay subject={motionSubject}
      enabled={motionAllowed&&(hasReply||idleMotionActive&&!inlineComposer?.active&&(!dual||ambientImage&&showingIdle))&&
       !presentationVisible&&galleryPage===0&&selectedGallery.length===0}
      paused={Boolean(liveTranscript.trim()||inlineComposer?.active)} idleMode={idleMotionActive} maxVideoSeconds={18}
      onStart={idleMotionActive?()=>{idleClipStarted.current=true}:undefined}
      onComplete={undefined}/>}
     {/* The One Muslim film is post-story ONLY: never on arrival, never after
         a paused/failed/aborted presentation, never over an active query. */}
     {!quranAnalytics&&postStoryAdAt!==null&&!hasReply&&!preparing&&!question.trim()&&
      !liveTranscript.trim()&&<SearchLandingVideoIntro key={postStoryAdAt}
       permissionReady={true} onComplete={()=>setPostStoryAdAt(null)}/>}

     {/* Solid swatches live inside the clipped hero image, never as a page overlay. */}
     {!quranAnalytics&&!directionMode&&(!privateConversation||!!heldColorCue)&&gamePhase==="off"&&!requestedVerseKey&&onIdlePhotoQuery&&
      <HudHudLiveColorStage cue={heldColorCue}
       onExplore={name=>onIdlePhotoQuery("Tell me about the color "+name)} />}

    </div>
   </div>}
   {!dockedCommand&&!quranAnalytics&&voiceCard}
   {!isAnswerMode&&!directionMode&&!dockedCommand&&tiers}
   {gamePhase!=="off"&&<div className="shcCurrentGameControls"><HudHudGameControls onExit={exitRequestedGame}/></div>}
   {gameTrialPrompt&&gamePhase==="off"&&<button type="button" className="shcGameTrialHear"
    onClick={hearGameInvitation} aria-label="Tap to hear HudHud after your one-minute adventure preview">
    <HudHudTapStateIcon kind="microphone" enabled={true}/><span>Tap to hear HudHud</span>
   </button>}
 </section>
 {!conversationVisualActive&&!singleHero&&hasReply&&line&&!requestedVerseKey&&!directDirectionRequest&&<div className="shcStoryOverlay" inert={Boolean(directionMode)||undefined} data-active={presentationVisible?"true":"false"}
   onPointerDownCapture={()=>{if(completedPresentation?.line===line)autoReturnInteracted.current=true}}
   onKeyDownCapture={()=>{if(completedPresentation?.line===line)autoReturnInteracted.current=true}}
   aria-hidden={!presentationVisible||Boolean(directionMode)}>
   <HudHudLayeredPresentation line={line} rejectedByOwner={blockedByOwner} question={question} key={readerSession} suspended={Boolean(directionMode)||suspended&&!nasa.open} privateConversation={privateConversation} storyboard={storyboard} motionEnabled={motionAllowed&&presentationVisible} onSpeakerToggle={onSpeakerToggle||editorial?togglePhotoSpeaker:undefined} speakerOn={speakerOn} closingIllustration={closingIllustration} cardDrag={drag} allowCardDrag={allowCardDrag}
    editorHost={interactiveMedia&&layeredMedia&&!activePlayer&&!pair&&!shopping?editorHost:null}
    creditHost={layeredMedia?creditHost:null} creditBylineHost={layeredMedia&&independentNarration?creditFooterHost:null} homeOwnsBeat={dual} presentationSession={presentationSession} creditHistory={creditHistory}
    speaking={speaking} listening={listening} playbackPaused={playbackPaused}
    portraitFrame={portraitActive||plannedPhoto?currentPhoto?{...currentPhoto,src:currentPhoto.imageUrl}:null:undefined}
    onMediaPlayer={dual?setSourcePlayer:undefined} gridViewRequest={gridViewRequest}
    fallbackPhoto={photoUrl?{...currentPhoto,src:photoUrl,title:currentPhoto?.title||"Related photograph",source:currentPhoto?.source}:null}
    onPause={onPause} onSelectSlide={onSelectSlide} onReset={requestPresentationReset}
    onPlayFrom={(index,preserveSound)=>{setMembershipChoice({line,open:false});onPlayFrom?.(index,preserveSound)}}
    onDescribeMedia={onDescribeMedia}
    onPhotoSubjectQuery={subject=>{
     if(!onIdlePhotoQuery||!subject.trim())return;
     // The chosen source's caption becomes a NEW conversational question
     // only after the second tap. No speculative provider request at preview.
     onIdlePhotoQuery("Tell me about "+subject.trim().slice(0,115));
    }}
    onDirectedPhotoChange={acceptDirectedPhoto} onNarrationPhotos={acceptNarrationPhotos}/>
   {!editorial&&!live&&presentationVisible&&<button type="button" className="shcStoryClose"
     onClick={()=>{setMembershipChoice({line,open:true})}}>View memberships</button>}
  </div>}
 {dual&&<div className="hhCreditHost" ref={setCreditHost}/>}
 {/* Both photo renderers change display while images load. Anchor the count
     outside them so resolving a picture cannot restart its CSS entrance. */}
 {!conversationVisualActive&&!salahGuide&&dual&&hasReply&&homeBeat&&gamePhase==="off"&&!directionMode&&!requestedVerseKey&&
  <div className="hhSlideSurface" key={presentationSession} aria-hidden={!presentationVisible}
    data-paused={playbackPaused?"true":"false"}>
   <HudHudNumberedBeat key={slideIndex+":"+homeBeat.order} cue={homeBeat}
    hasPhoto={Boolean(imageUrl||selectedGallery.length||activeDirectedPhoto?.src)}/>
  </div>}
 <HudHudDirectionLayer mode={shopping||nasa.open||cinema.open||entryPreview?null:directionMode} held={directionPreview.held} onKeep={directionPreview.keep} onDismiss={directionPreview.dismiss}/>
 {entryPreview&&<HudHudEntryKaaba starting={entryKaabaStarting} onClose={entryLaunch.clear} onPlay={()=>{if(entryKaabaStarting||!onIdlePhotoQuery)return;setEntryKaabaStarting(true);stopWelcome?.();onIdlePhotoQuery?.(ENTRY_KAABA_QUERY)}}/>}
 {hasReply&&showingMembership&&<button type="button" className="shcStoryReview"
   aria-label="Return to HudHud's latest story"
   onClick={()=>{setMembershipChoice({line,open:false})}}>↶ Review HudHud's story</button>}
 </div>
 {cinema.layer}
 {/* A single optional grid track. Removing it keeps both pane nodes mounted. */}
 {showPrices&&tiers}
 {dockedCommand&&<div className="shcPreviewFlowClearance"
   data-preview-clearance={previewRailClearance>0?"reserved":"none"}
   style={{height:previewRailClearance+"px"}} aria-hidden="true"/>}
  {dockedCommand&&<section className="shcRestoredCommandDock" data-three-panel={triple?"speech":undefined} data-messenger-dock={editorial&&commandCenter?"true":"false"}
    data-command-resizing={commandResizing?"true":"false"}
   style={{"--shc-command-height":(inlineComposer?.active?Math.max(commandHeight,340):commandHeight)+"px"} as CSSProperties}
   aria-label="HudHud Command Center, spoken words and your microphone transcript">
   {triple&&<><ThreeCardReorderGrip kind="speech" layout={threeCards}/><HudHudHomeVisualizer listening={listening} speaking={speaking||welcomeActive} preparing={preparing||voicePending} paused={playbackPaused} transcript={liveTranscript} heardText={heardText} answer={latestAnswer} onTalk={onMessengerMicrophone??onCommandCenterTap??onOrbListen} bands={audioBands}/></>}
   {voiceCard}
   {nasa.expanded&&!inlineComposer?.active&&<HudHudNasaConversation listening={listening} answer={visualConfirmation} onMic={()=>togglePanelMicrophone(false)} onAsk={text=>(onMessengerSend??onIdlePhotoQuery)?.("NASA question: "+text)} onGuide={()=>onDescribeMedia?.("Drag to look around, pinch to zoom, and use NASA’s menu to choose a planet or spacecraft. Tap the microphone or type your question below. Tell me the name of the object you are exploring.")}/>}
   {parallelDock&&!suspended&&<span className="hhParallelDock" data-parallel-dock="true" aria-hidden="true"/>}
 </section>}
 {triple&&<HudHudHomeThirdCard question={question} heardText={heardText} liveTranscript={liveTranscript} answer={latestAnswer} busy={preparing||voicePending} night={night} onAsk={onMessengerSend??onIdlePhotoQuery} onMicrophone={onMessengerMicrophone??onCommandCenterTap} layout={threeCards}/>}
 {dual&&!triple&&<HudHudVoiceRibbon bands={audioBands} speaking={speaking||reader.playing||recitation.playing||explanation?.status==="speaking"||welcomeActive||Boolean(visualConfirmation.trim()&&visualConfirmationChar!==-2)}
   listening={listening} paused={playbackPaused}/>}
 {floatSpeech&&<div ref={captionBox} className="hhCaptionSky" aria-hidden="true" data-paused={playbackPaused?"true":"false"}>
   {Array.from(phrases,([id,item])=><HudHudSpokenLine key={id} line={item.phrase}/>)}
 </div>}
 {dual&&preparing&&!suspended&&!directionMode&&!privateConversation&&!requestedVerseKey&&!quranAnalytics&&
  !freeLimitReached&&!liveTranscript.trim()&&actionQuery&&<HudHudLivingQuery query={actionQuery} raw={rawSpeech}/>}
 {(showOrb||retainOrb)&&<>
      <button type="button" className="hhOrbHandle" disabled={!showOrb||cinema.open||nasa.open}
       aria-label={suspended?"Restore presentation":orb.mode==="docked"?"Pause presentation and listen":"HudHud. Dock during presentation or listen when idle. Drag to place or flick to throw."}
       onClick={event=>{
        event.stopPropagation();
        if(welcomeActive&&stopWelcome){stopWelcome();return}
        if(suspended||hasReply||heldColorCue||speaking||preparing||storyboard?.playing||playbackPaused){orb.tap();return}
        togglePanelMicrophone(true);
       }}/>
      <div className="hhFlight" data-exiting={!showOrb} aria-hidden="true"><div className="shcNanoIdleLayer" data-has-reply={hasReply?"true":"false"} data-nano-transparent={techOrbOnly?"true":"false"}
       data-orb-only={techOrbOnly?"true":"false"}
       data-narrating={speaking?"true":"false"} data-mic-bounce={micBounce?"true":"false"} style={{backgroundColor:"transparent"}}>
       <HudHudNanoOrb listening={listening} userSpeaking={Boolean(liveTranscript.trim())}
        transcript={liveTranscript} soundLevel={speaking?audioBands.peak:0}
        speaking={speaking} processing={preparing||(parallelDock&&!suspended)}
        hasSearchText={Boolean(question.trim()||heardText.trim())}
        />
      </div></div></>}
 {movementNotice&&<div className="hhOrbMovementNotice" role="status" key={movementNotice.at}>{movementNotice.text}</div>}
 {idleDeck&&ambientPhase!=="handoff"&&<div className="hhAmbientVeil" aria-hidden="true"><span>1Muslim<span>.Live</span></span></div>}
 {(introTour&&!night&&showingIdle||guided&&!night)&&<div className="hhIntroSunRay" aria-hidden="true"/>}
 {guidedCue&&<HudHudGuidedIntro cue={guidedCue} night={night}/>}
 {introTopic&&idlePhoto&&<HudHudIntroShowcase key={idlePhoto.assetId} topic={introTopic} photo={idlePhoto} onOpen={id=>{
  if(id==="space")entryLaunch.open("space");
  else if(id==="games")window.dispatchEvent(new Event(HUDHUD_GAME_OPEN_EVENT));
  else onIdlePhotoQuery?.("Tell me about "+introTopic.label);
 }}/> }
 {dual&&<HudHudCanvasMicCue available={canCanvasMic&&!suspended} listening={canCanvasMic&&listening}/>}
 {welcomeActive&&/mountain lion/i.test(welcomeText)&&<HudHudActPhoto topic="mountain lion" settled ready={false} bridge={false}/>}
 {actAllowed&&<HudHudActPhoto topic={actSubject} settled={!earlyVoice&&!!voiceLabel}
  bridge={!liveTranscript.trim()&&!voiceLabel&&!preparing&&!hasReply}
  ready={!earlyVoice&&actReady}/>}
 {dual&&!shopping&&!cinema.open&&!requestedVerseKey&&!quranAnalytics&&!directionMode&&!prophetVisual&&!pinned&&!freeLimitReached&&
  <HudHudArrival text={welcomeText} offset={welcomeChars}
   active={!guided&&welcomeActive&&!/mountain lion|theme button/i.test(welcomeText)&&!liveTranscript.trim()&&!hasReply&&!preparing&&!suspended}
   start={ambientPhase==="invite"&&techOrbVisible&&!hasReply&&!heldColorCue&&!preparing&&!liveTranscript.trim()&&!suspended&&
    !showingOffer&&!errorMessage&&!visualConfirmation.trim()&&!question.trim()?startWelcome:undefined}
   later={deferWelcome} stop={stopWelcome}/>}
 {!guided&&dual&&techOrbVisible&&!hasReply&&!heldColorCue&&!preparing&&!liveTranscript.trim()&&!suspended&&stopWelcome&&
  <HudHudWelcomeCue stop={stopWelcome} active={!guided&&welcomeActive&&!/mountain lion|theme button/i.test(welcomeText)}
    spoken={welcomeText.slice(0,welcomeChars)}/>}
 {pair&&<HudHudPinnedScenes pair={pair} clear={()=>setPinned(null)}/>}
 {interactiveMedia&&<HudHudDualMedia key={pair?"pins":readerSession} host={panes.root} onEditorHost={setEditorHost}
   pinned={!!pair} idleFrame={ambientImage?idlePhoto?.imageUrl:undefined}
   cinema={cinema.open} player={pair?null:activePlayer} count={pair?0:slideCount}
   index={completed&&slideCount>0?slideCount-1:Math.max(0,sceneIndex)} progress={slideProgress} playing={playing} paused={playbackPaused}
   previewAt={index=>{const part=scenes[index];return part?.kind==="passage"&&part.prayerStep?SALAH_ILLUSTRATIONS[part.prayerStep.pose].src:safeGalleryUrl(scenePhotos[index]?.imageUrl)||null}}
   select={onSelectSlide} playFrom={onPlayFrom} togglePause={onPause} continueFinished={continueFinished}
   speakerOn={speakerOn} onExit={hasReply&&presentationVisible?requestPresentationReset:undefined}
   reveal={panes.reveal} tapPhoto={togglePhotoSpeaker} resetCamera={()=>panes.camera.current?.setZoom("top",1)}
   expandCamera={pane=>panes.camera.current?.expandMedia(pane)}
   interact={()=>{autoReturnInteracted.current=true;lastIdleInteraction.current=Date.now();panes.camera.current?.cancelLowerTap()}}/>}
 {dual&&!cinema.open&&!nasa.open&&<HudHudPaneControls host={panes.root} visible={suspended?null:panes.visible} reveal={panes.reveal}
   compact={interactiveMedia||!!requestedVerseKey} listening={listening} mic={toggleTransportMic} playing={playing}
   onPanelToggle={independentNarration?()=>toggleExplanation():dockedCommand&&editorial?()=>panes.root.current?.dispatchEvent(new Event("hudhud:toggle-conversation-pane")):undefined}
   panelExpanded={panes.bottomExpanded} following={followNarration} onFollowToggle={independentNarration?()=>updateFollow(!followNarration):undefined}
   onExit={!interactiveMedia&&hasReply&&presentationVisible?(requestedVerseKey?closeEntirePresentation:requestPresentationReset):undefined}
   play={verseLookupKey?(reader.playing?reader.pause:queryVerseVisible?(recitation.playing?playQuranVerse:reader.frame?.narration.phase==="paused"?reader.play:playQuranVerse):undefined):hasReply&&!quickReaction?(canToggleNarration?onPause:()=>{if(!continueFinished())onPlayFrom?.(Math.max(0,sceneIndex))}):undefined}
   previous={verseLookupKey?(priorVerse?()=>selectQuranVerse(priorVerse):undefined):
    quranAnalytics?()=>chartStep.current?.(-1):!quickReaction&&sceneIndex>0?()=>onSelectSlide?.(sceneIndex-1):undefined}
   restart={verseLookupKey?(reader.playing?reader.restart:queryVerseVisible?()=>{recitation.stop();playQuranVerse()}:undefined):hasReply&&!quickReaction?()=>onPlayFrom?.(0):undefined}/>}
 {dual&&editorial&&dragStorageKey!=="member-loading"&&<HudHudUsageRewards key={dragStorageKey} scope={dragStorageKey} pricesVisible={showPrices} preparing={preparing} say={speakerOn&&!speaking&&!preparing&&!playing&&!welcomeActive&&!playbackPaused&&!liveTranscript.trim()?onDescribeMedia:undefined}/>}
 <div className="shcBelowCardReserve" style={{height:allowCardDrag?drag.belowSpace:0,transitionDuration:allowCardDrag?(drag.landing.text==="reroute"?"700ms":"500ms"):"0ms"}} aria-hidden="true"/>
 </div>;
}
