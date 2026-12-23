/**
 * In-memory only: HudHud's most recent *actual* spoken offer creates an
 * explicit one-turn yes/no opportunity. Generic "yes" never starts a search.
 * No persistent history, microphone permission changes, or remote actions.
 */
const privateContext=/\b(?:my|mine|our|ours|private|password|passcode|account|profile|home address|email|phone number|medical|diagnosis|bank|credit card|ssn|social security|secret|confidential)\b/i;
const hasOffer=/\b(?:would you like|do you want|want me to|shall i|should i|can i show|i can show|if you(?:'d| would)? like|let me know if you|say yes|just say yes|want to see|would it help if i|interested in seeing)\b/i;
const followupNoun=/\b(?:more|additional|photos?|pictures?|images?|gallery|visuals?|posters?|stills?|details?|explain|continue|story|deeper|next|examples?)\b/i;
const pictureNoun=/\b(?:photos?|pictures?|images?|gallery|visuals?|posters?|stills?)\b/i;
const impliedPhotoOffer=/\b(?:see|show|view|pull up|bring up)\b[\s\S]{0,65}\b(?:more|another|additional|some)\b/i;
const choiceYes=/^(?:yes|yeah|yep|yup|sure|okay|ok|absolutely|definitely|please do|do it|go ahead|show me|sounds good|i do|of course)(?:\s+(?:please|thanks|thank you|go ahead|do it|show me|show them|i do|now))?$/i;
const naturalYes=/^(?:yes|yeah|yep|yup|sure|okay|ok|absolutely|definitely)(?:\s+(?:okay|ok|sure|yes|yeah|yep))?\s+(?:that's what i want|that is what i want|that's right|that is right|i want that|let's do it|let us do it|do it|do that|go ahead|go for it|please do|please do it|please show them|show me|sounds good)(?:\s+(?:please|now|thanks|thank you))?$/i;
const choiceNo=/^(?:no|nope|nah|not now|not yet|no thanks|no thank you|maybe later|never mind|don't|do not|i don't|i do not)(?:\s+(?:please|thanks|thank you|not now|not yet))?$/i;
const normalize=s=>String(s||"").trim().replace(/^(?:(?:hey|hi)[\s,]+)?hud\s?hud[\s,:]+/i,"").replace(/[.!?,;:]+$/g,"").replace(/\s+/gu," ").trim();
export const HUDHUD_FOLLOWUP_TTL_MS=180000;

export function hudHudChoiceReply(raw){
 const q=normalize(raw);
 if(q.length>100||!q)return null;
 const natural=q.toLocaleLowerCase().replace(/[.!?,;:]+/g," ").replace(/\s+/gu," ").trim();
 if(/^(?:(?:the|option|number) )?(?:first|one|1)(?: one)?$/i.test(natural))return "first";
 if(/^(?:(?:the|option|number) )?(?:second|two|2)(?: one)?$/i.test(natural))return "second";
 if(choiceYes.test(q)||naturalYes.test(natural))return "yes";
 if(choiceNo.test(q))return "no";
 return null;
}

/** One offer is tied to ONE latest assistant answer and its own user topic. */
export function hudHudOfferedFollowup(userQuestion,assistantAnswer,publicPhotoSubject="",now=Date.now()){
 const prior=normalize(userQuestion).slice(0,180);
 const answer=String(assistantAnswer||"").trim();
 if(!prior||!answer||privateContext.test(prior))return null;
 const tail=answer.slice(-420);
 const hits=[...tail.matchAll(/\b(?:would you like|do you want|want me to|shall i|should i|can i show|i can show|if you(?:'d| would)? like|let me know if you|want to see|would it help if i|interested in seeing)\b/gi)];
 const last=hits.at(-1);
 if(!last||last.index===undefined)return null;
 const offer=tail.slice(last.index);
 // Only resolve enumerated, read-only choices explicitly offered by HudHud.
 // Never turn an ordinal into an arbitrary command copied from model output.
 const options=offer.match(/\b(photos?|pictures?|images?|examples?|details?|an explanation|a summary|a presentation)\s+or\s+(photos?|pictures?|images?|examples?|details?|an explanation|a summary|a presentation)\s*\?$/i);
 if(options){
  const choices=options.slice(1).map(label=>/photos?|pictures?|images?/i.test(label)?
   "Show me real photographs of "+prior+".":"Give me "+label+" about "+prior+".");
  return {kind:"options",choices,query:"",askedAt:now};
 }
 if(offer.length>290||!hasOffer.test(offer)||!followupNoun.test(offer))return null;
 const photo=pictureNoun.test(offer)||(impliedPhotoOffer.test(offer)&&Boolean(publicPhotoSubject));
 const subject=String(publicPhotoSubject||"").trim().slice(0,100);
 if(photo&&(!subject||privateContext.test(subject)))return null;
 const query=photo
  ?"Show me more real photographs of "+subject+"."
  :"Continue explaining "+prior+". Add new useful details without repeating the previous answer.";
 return {kind:photo?"photos":"explain",query,askedAt:now};
}

/** Does not turn an unrelated yes/no into a new AI request. Consume once. */
export function hudHudResolveOfferedFollowup(pending,utterance,now=Date.now()){
 const text=normalize(utterance);
 if(!pending||!text)return {kind:"none"};
 if(now-pending.askedAt>HUDHUD_FOLLOWUP_TTL_MS||now<pending.askedAt)return {kind:"new-turn"};
 const choice=hudHudChoiceReply(text);
 if(pending.kind==="options"&&choice!=="no"){
  if(choice==="first"||choice==="second")return {kind:"submit",query:pending.choices[choice==="first"?0:1]};
  if(choice==="yes")return {kind:"clarify",reply:"Which would you prefer, the first or the second?"};
  return {kind:"new-turn"};
 }
 if(choice==="yes")return {kind:"submit",query:pending.query};
 if(choice==="no")return {kind:"decline",reply:"Okay."};
 return {kind:"new-turn"};
}
