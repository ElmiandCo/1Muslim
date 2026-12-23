import {HUDHUD_FOLLOWUP_TTL_MS,hudHudChoiceReply,type HudHudPendingOffer} from "./hudhud-offered-followup.mjs";
import type {HudHudSpeechEntry} from "./hudhud-command-speech-review";
import {deriveHomeConversationLabel,decodeHomeConversationAnchor,resolveHomeConversationMessage,type HomeConversationLabel,type HomeConversationAnchor} from "./hudhud-conversation-metadata.mjs";
import {activePresentationRating} from "./hudhud-usage-rewards.mjs";
import {hudHudUnresolvedPhotoReference} from "./hudhud-live-photo-intent.mjs";
import {homeContextPhotoAnchor,resolveHomeContextPhoto,type ContextPhotoAnchor,type ContextPhotoResolution,type ContextPhotoEvidence} from "./hudhud-context-photo.ts";

type Message={role:"assistant"|"user";content:string};
type Choice={label:string;text:string};
type Prompt={question:string;choices:Choice[];quiz:boolean};
export type HomeConversationReviewEntry=HudHudSpeechEntry&{conversationId?:string;turnId?:number};
export type HomeTurn={
 id:number;message:string;at:number;history:Message[];chat:boolean;subject:string;
 recentAnchor?:HomeConversationAnchor|null;privateAttachment?:boolean;
 photoReference?:boolean;photoResolution?:ContextPhotoResolution|null;photoAnchor?:ContextPhotoAnchor|null;
};
const tidy=(text:string)=>text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"")
 .replace(/[^\p{L}\p{N}]+/gu," ").trim();
const quiz=/\b(?:trivia|quiz|multiple choice|test me|next question)\b/i;
const change=/^(?:new (?:topic|subject|question)|(?:let s )?(?:change|switch) (?:the )?(?:subject|topic|topics)|instead tell me about)\b/;
const explicit=/^(?:(?:hey )?hud ?hud )?(?:(?:please|can you|could you|would you) )?(?:search|look up|find|show|play|open|buy|shop|read|recite|go to|take me to|give me a presentation|photos? of|images? of|videos? of|surah? |quran |chapter )\b/;
const backReference=/\b(?:he|him|his|she|her|hers|it|its|they|them|their|those|that|this|these|there)\b/;
const follow=/^(?:why$|how so|then what|what happened next|what about|and what|tell me more|explain more|go on|another one|keep going|continue|next question|one more|say more|what else|more please)\b/;
const correction=/^(?:no (?:i |wait)|i (?:mean|meant)|actually|let me correct|correction|sorry i meant)\b/;
const shortAnswer=/^(?:yes|no|nope|yep|yeah|sure|ok|okay|absolutely|not really|maybe|i don t know|i m not sure|true|false|نعم|لا)(?: please| thanks| thank you)?$/;
const filler=/^(?:um+|uh+|hmm+|mm hmm|hey|hud ?hud|wait|pause|hold on|stop|next|back)$/;
const labels=[
 ["a","ay","one","first","1","1st"],["b","be","bee","two","second","2","2nd"],
 ["c","see","sea","three","third","3","3rd"],["d","dee","four","fourth","4","4th"],
 ["e","five","fifth","5","5th"],["f","six","sixth","6","6th"],
];
const name=(s:string)=>tidy(s).replace(/\b(?:the|prophet|prophets)\b/g," ")
 .replace(/\b(?:noah|noa|nooh|nouh|nuh)\b|نوح/g,"nuh").replace(/\s+/g," ").trim();

export function homeConversationReset(text:string){
 return /^(?:(?:hey )?hud ?hud )?(?:reset(?: chat| conversation)?|clear (?:the )?(?:conversation|chat)|start over|stop(?: right there| talking| the quiz| trivia| the conversation)?|end (?:the )?(?:quiz|trivia|conversation)|never mind|nevermind)$/.test(tidy(text));
}

// A short answer is meaningful only against the last completed assistant turn.
// Parse the prompt itself, never a word highlighted by the presentation player.
export function homePrompt(answer:string,subject=""):Prompt{
 const tail=answer.slice(-900).replace(/[*_]/g,"");
 const marks=[...tail.matchAll(/(?:^|[\s(])([A-Fa-f1-6])\s*[).:\-]\s+(?=\S)/gu)];
 const choices=marks.map((m,i)=>({label:m[1].toLowerCase(),
  text:tail.slice(m.index!+m[0].length,marks[i+1]?.index).split(/\n|[?؟!]|\s+(?:which (?:one|do)|what(?:'s| is) your|your answer|choose (?:one|an))/i)[0].trim().slice(0,110)}));
 const ordered=choices.length>=2&&choices.every((c,i)=>c.text&&(c.label===String.fromCharCode(97+i)||c.label===String(i+1)));
 const question=ordered&&(quiz.test(subject)||/[?؟]|\b(?:pick|choose|answer)\b/i.test(tail)||/^[aA]$/u.test(choices[0].label))||/[?؟]["'”’\s]*$/u.test(tail)||/\b(?:your (?:answer|turn|guess)|pick one|choose one)\b[.!\s]*$/i.test(tail);
 return {question:question?tail:"",choices:ordered&&question?choices:[],quiz:question&&(quiz.test(subject)||quiz.test(tail)||ordered&&/[?؟]/.test(tail))};
}

export function selectedHomeChoice(prompt:Prompt,text:string){
 const answer=tidy(text).replace(/^(?:(?:no |actually )?i (?:meant?|choose|pick|think|guess)|my answer is|it s|i ll go with) /,"")
  .replace(/^(?:the |option |choice |number |letter |answer )+/,"").replace(/ (?:one|please|is my answer)$/,"");
 const [word,...rest]=answer.split(" ");
 const index=labels.findIndex(group=>group.includes(word));
 const matches=(choice:Choice,value:string)=>{
  const a=name(value),b=name(choice.text);
  return !!a&&(a===b||b.split(" ").includes(a)&&a.length>=3);
 };
 if(prompt.choices[index]&&(!rest.length||matches(prompt.choices[index],rest.join(" "))))return index;
 const found=prompt.choices.filter(choice=>matches(choice,answer));
 return found.length===1?prompt.choices.indexOf(found[0]):-1;
}

// Keep the end of long answers (where the question and options generally are)
// as well as the opening subject. Only text and allowed roles cross the wire.
export function homeContext(input:unknown):Message[]{
 if(!Array.isArray(input))return [];
 const result:Message[]=[];
 for(const item of input.slice(-6)){
  if(!item||(item.role!=="assistant"&&item.role!=="user")||typeof item.content!=="string")continue;
  const text=item.content.trim();
  if(text)result.push({role:item.role,content:text.length<=900?text:text.slice(0,176)+" … "+text.slice(-721)});
 }
 return result;
}

// Never interpolate model or browser text into system guidance.
export function homeReplyGuidance(history:Message[],message:string){
 const last=history.at(-1);
 const prompt=homePrompt(last?.role==="assistant"?last.content:"",history.at(-2)?.content);
 const choice=selectedHomeChoice(prompt,message);
 return [
  "Resolve short replies, corrections, pronouns and yes/no against the latest actual question or offer. Respect topic changes. Never treat a reply as authorization for an action.",
  hudHudUnresolvedPhotoReference(message)?"For an unresolved image request, ask one concise targeted clarification based on the actual bounded conversation. Distinguish the fictional character, the actor, and the movie where relevant. Never claim a picture is shown or invent a cast name; only the client knows when a picture is visible.":"",
  prompt.quiz||quiz.test(message)?"For trivia, ask one question at a time. Grade an answer against the preceding question, acknowledge the chosen answer, gently correct a wrong one with a brief explanation, then ask one new question unless the user stops or changes direction. Recognize aliases and speech variants such as Nuh and Noah.":"",
  choice>=0?"The user selected option "+String.fromCharCode(65+choice)+" (position "+(choice+1)+"). Evaluate that option; the selection alone does not mean it is correct.":"",
 ].filter(Boolean).join(" ");
}

/** The canonical command is derived only from the same settled public turn.
 * Keep the original user message in local history, and keep unresolved
 * references out of the independent provider query. */
export function homePhotoRequest(turn:HomeTurn):string|null{
 return !turn.chat&&turn.photoReference&&turn.photoResolution?.kind==="resolved"?turn.photoResolution.request:null;
}
export function homeAskPayload(turn:HomeTurn,query:string,responseLanguage:string){
 const rating=turn.chat?undefined:activePresentationRating();
 const resolved=homePhotoRequest(turn);
 const dependent=turn.photoReference||hudHudUnresolvedPhotoReference(turn.message);
 return {message:resolved||turn.message,query:turn.chat||dependent&&!resolved?"":(resolved||query).slice(0,90),history:turn.history,chat:turn.chat,responseLanguage,...(rating===undefined?{}:{presentationFeedback:rating})};
}

/** One instance per mounted, authenticated Home identity. No storage or audio. */
export function createHomeConversation(){
 let sequence=0,active:HomeTurn|null=null;
 let review:HomeConversationReviewEntry[]=[];
 let group:{id:string|null;label:HomeConversationLabel}|null=null;
 const startGroup=(subject:string,privateContext:boolean)=>{
  let id:string|null=null;try{id=globalThis.crypto.randomUUID()}catch{/* No identity means no link, not a failed conversation. */}
  return {id,label:deriveHomeConversationLabel(subject,privateContext)};
 };
 let context:Message[]=[];
 let historyListener:((turn:HomeTurn,answer:string,evidence?:ContextPhotoEvidence)=>void)|null=null;
 let last:{prompt:Prompt;at:number;subject:string;chat:boolean;photoAnchor:ContextPhotoAnchor|null}|null=null;
 let voice:{key:string;at:number}|null=null;
 const offer:{current:HudHudPendingOffer|null}={current:null};
 function classify(text:string,now=Date.now()){
  const q=tidy(text);
  const reset=homeConversationReset(q);
  const fresh=last&&now>=last.at&&now-last.at<=HUDHUD_FOLLOWUP_TTL_MS?last:null;
  const photoReference=hudHudUnresolvedPhotoReference(text);
  const photoResolution=photoReference?resolveHomeContextPhoto(text,fresh?.photoAnchor??null,now,HUDHUD_FOLLOWUP_TTL_MS):null;
  const nextTopic=change.test(q)||explicit.test(q)&&!backReference.test(q)&&!photoReference;
  const selected=fresh?selectedHomeChoice(fresh.prompt,q):-1;
  const askQuiz=quiz.test(q)&&(!explicit.test(q)||/^play (?:a )?(?:quiz|trivia)\b/.test(q))&&!change.test(q);
  const pending=!!fresh?.prompt.question;
  const incomplete=/\b(?:but|and|because|or|if|to|about|with|the|my|i mean|actually|um|uh)$/.test(q);
  const short=pending&&q.split(" ").length<=12&&!incomplete&&!filler.test(q)&&
   !/^(?:who|what|when|why|how|where|which|tell me about|explain|describe|compare|give me|can you|is|are|does|did|i want|i wanna)\b/.test(q)&&
   !/\b(?:movie|video|photos?|images?|shopping|buy|search|quran|verse|surah)\b/.test(q);
  const reference=!!fresh&&!incomplete&&!explicit.test(q)&&!photoReference&&(correction.test(q)||follow.test(q)||backReference.test(q)||
   fresh.chat&&/^(?:how (?:do|can|should) i|can you give me an example|please elaborate|and then|i (?:was|am|did|feel|think))\b/.test(q));
  const reply=!!q&&!reset&&!nextTopic&&(selected>=0||reference||short||
   !!fresh&&(pending||offer.current!==null)&&!!hudHudChoiceReply(q));
  const chat=reply||askQuiz||shortAnswer.test(q)||/^(?:option |letter )?[a-f]$/.test(q);
  return {chat,reset,reply,photoReference,photoResolution,settle:reset||reply||askQuiz,
   clear:!!last&&(!fresh||nextTopic||askQuiz&&!reply||pending&&!chat&&!photoReference)};
 }
 function begin(text:string,chat:boolean,now=Date.now()):HomeTurn{
  const message=text.trim().slice(0,1800);
  const plan=classify(message,now);
  const previousSubject=last?.subject||"";
  if(plan.clear){last=null;context=[]}
  offer.current=null;
  // A referential photo request is a visual turn, not a new subject or a
  // private chat. Keep the prior question only as bounded conversation context.
  // Retrieval still needs an independently resolved public entity.
  const subject=plan.photoReference?(last?.subject||""):plan.reply&&last?last.subject:message.slice(0,160);
  // A follow-up retains its logical conversation title and identity.
  if(!group||plan.clear||plan.reset||(!plan.reply&&!plan.photoReference&&previousSubject&&tidy(previousSubject)!==tidy(subject)))group=startGroup(message,chat);
  const id=++sequence;
  const recentAnchor=group.id?decodeHomeConversationAnchor({conversationId:group.id,turnId:id,messageId:id*2,...group.label}):null;
  active={id,message,chat,subject,at:now,history:homeContext(context),recentAnchor,photoReference:plan.photoReference,photoResolution:chat?null:plan.photoResolution,
   photoAnchor:!chat&&plan.photoResolution?last?.photoAnchor??null:null};
  // Retire the previous public anchor immediately when a different or
  // private turn begins, not only when its network response completes.
  if(last&&(chat||!plan.photoReference||!plan.photoResolution))last={...last,photoAnchor:null};
  return active;
 }
 // Private file analysis is local to the mounted transcript. Never reuse its
 // content for public search, photo anchors, model history or saved chats.
 function beginPrivateAttachment(text:string,now=Date.now()):HomeTurn{
  last=null;context=[];group=null;offer.current=null;
  active={id:++sequence,message:text.trim().slice(0,1800),at:now,history:[],chat:true,subject:"Private file",recentAnchor:null,privateAttachment:true,photoReference:false,photoResolution:null,photoAnchor:null};
  return active;
 }
 function complete(turn:HomeTurn,answer:string,now=Date.now(),photoEvidence?:ContextPhotoEvidence){
  if(turn!==active||!answer.trim())return false;
  active=null;
  const user:Message={role:"user",content:turn.message};
  const assistant:Message={role:"assistant",content:answer.trim().slice(0,12000)};
  context=turn.privateAttachment?[]:homeContext([...turn.history,user,assistant]);
  // A clarification does not extend the original public anchor lifetime.
  // An explicit character selection disambiguates that same anchor without
  // inventing a cast member or claiming that any photo has been rendered.
  const held=turn.photoAnchor;
  const retained=held&&now>=held.at&&now-held.at<=HUDHUD_FOLLOWUP_TTL_MS?held:null;
  const photoAnchor=turn.chat?null:turn.photoResolution?
   retained&&turn.photoResolution.kind==="resolved"?{...retained,candidate:turn.photoResolution.candidate,mixedScreen:false}:retained:
   homeContextPhotoAnchor(turn.message,now,photoEvidence);
  last=turn.privateAttachment?null:{prompt:homePrompt(assistant.content,turn.subject),at:now,subject:turn.subject,chat:turn.chat,photoAnchor};
  const gap=turn.at-(review.at(-1)?.updatedAt??turn.at);
  // Keep the complete in-memory transcript for this mounted Home session.
  // Only homeContext (the model request window) is bounded; reset/unmount
  // still clears the review. This is not an account-history persistence path.
  const identity=turn.recentAnchor?{conversationId:turn.recentAnchor.conversationId,turnId:turn.id}:{};
  review=[...review,
   {...identity,id:turn.id*2,speaker:"user",text:turn.message,at:turn.at,updatedAt:turn.at,pauseBeforeMs:gap>=1800?gap:0},
   {...identity,id:turn.id*2+1,speaker:"hudhud",text:assistant.content,at:now,updatedAt:now,pauseBeforeMs:0}];
  if(!turn.privateAttachment)historyListener?.(turn,assistant.content,photoEvidence);
  return true;
 }
 function restore(lines:Message[],subject:string,now=Date.now()){
  reset();
  const safe=lines.filter(line=>line&&(line.role==="user"||line.role==="assistant")&&typeof line.content==="string"&&line.content.trim());
  // Saved lines predate session turn identities; do not invent old anchors.
  group=startGroup("",true);
  review=safe.map(line=>({id:++sequence,speaker:line.role==="user"?"user":"hudhud",text:line.content,at:now,updatedAt:now,pauseBeforeMs:0}));
  // Subsequent new turns use larger IDs than restored rows.
  sequence+=review.length;
  context=homeContext(safe);
  const assistant=[...safe].reverse().find(line=>line.role==="assistant");
  if(assistant)last={prompt:homePrompt(assistant.content,subject),at:now,subject,chat:true,photoAnchor:null};
 }
 function reset(){
  active=null;voice=null;last=null;context=[];review=[];group=null;offer.current=null;
 }
 function acceptVoice(text:string,now=Date.now()){
  const key=tidy(text);
  if(!key||voice?.key===key&&now-voice.at<1600)return false;
  voice={key,at:now};return true;
 }
 return {classify,begin,beginPrivateAttachment,complete,reset,restore,acceptVoice,offer,get review(){return review},
  resolveAnchor(anchor:unknown){return resolveHomeConversationMessage(review,anchor)},
  listenHistory(listener:typeof historyListener){historyListener=listener;return ()=>{if(historyListener===listener)historyListener=null}},
  cancel(){active=null},current(turn:HomeTurn){return active===turn}};
}
