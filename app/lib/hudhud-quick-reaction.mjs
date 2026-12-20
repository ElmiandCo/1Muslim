/** UI-only reactions from the settled reply. No network, mic or TTS. */
const media=/\b(?:images?|photos?|pictures?|videos?|gifs?|memes?|show|draw|display|presentation|slides?|diagram|chart|map)\b/i;
const serious=/\b(?:death|dead|dying|kill|killed|murder|suicide|self.harm|abuse|assault|rape|war|genocide|injury|cancer|illness|diagnosis|medicine|medical|pregnan(?:t|cy)|emergency|grief|funeral|accident|trauma|overdose|religion|religious|islam|muslim|allah|god|prophet|qur.?an|hadith|salah|prayer|sin|haram|halal|fatwa|legal|lawsuit|court|investment|stock|payment|password)\b/i;
const entries=[
 [/^(?:hello|hi|hey|good morning|good afternoon|good evening|wa alaykum as.salam|wa alaikum salam)(?=$|[,.!?\s])/i,"👋","Greeting"],
 [/^(?:yes|yep|yeah|absolutely|indeed)(?=$|[,.!?\s])/i,"👍","Yes"],
 [/^(?:no|nope|not really)(?=$|[,.!?\s])/i,"👎","No"],
 [/^(?:correct|exactly|that.s correct|you.re (?:right|correct))(?=$|[,.!?\s])/i,"✅","Correct"],
 [/^(?:incorrect|that.s (?:incorrect|not correct)|that is (?:incorrect|not correct)|not quite)(?=$|[,.!?\s])/i,"❌","Incorrect"],
 [/^(?:thank you|thanks|you.re welcome|you are welcome|my pleasure)(?=$|[,.!?\s])/i,"🙏","Thanks"],
 [/^(?:goodbye|bye|see you|take care)(?=$|[,.!?\s])/i,"👋","Goodbye"],
 [/^(?:maybe|possibly|perhaps|i.m not sure|it depends)(?=$|[,.!?\s])/i,"🤔","Unsure"],
 [/^(?:congratulations|well done|great job)(?=$|[,.!?\s])/i,"🎉","Celebration"],
 [/^(?:wow|oh wow)(?=$|[,.!?\s])/i,"😮","Surprise"],
 [/^(?:haha|ha ha|that.s funny)(?=$|[,.!?\s])/i,"😄","Amusement"],
 [/^(?:okay|ok|got it|understood)(?=$|[,.!?\s])/i,"👍","Acknowledged"],
];
export function hudHudQuickReactionBeats(question="",reply=""){
 if(typeof question!=="string"||typeof reply!=="string")return [];
 const q=question.trim(),a=reply.trim();
 if(!a||a.length>180||a.split(/\s+/u).length>30||q.length>160||
  media.test(q)||serious.test(q)||serious.test(a)||/https?:\/\/|[\n\r]|^\s*\d+[.)]/i.test(a))return [];
 // An intentionally withheld question is not permission to infer its topic.
 // Local greetings and standalone literal dialogue acts remain safe.
 if(!q&&!/^(?:(?:hello|hi|hey|good morning|good afternoon|good evening|wa alaykum as.salam|wa alaikum salam)[.!?,\s]|(?:yes|no|correct|incorrect|exactly|okay|ok|got it|maybe|not quite|thanks|thank you|you.re welcome|goodbye|bye)[.!?\s]*$)/i.test(a))return [];
 if(/^(?:yes|yeah|correct|exactly)\b[,.!\s]*(?:and no|but no|or no|not really|not correct|incorrect)\b/i.test(a))return [];
 const result=[];
 for(const part of a.matchAll(/[^.!?]+[.!?]?/g)){
  const phrase=part[0].trimStart();
  const at=(part.index??0)+part[0].length-phrase.length;
  const match=entries.find(entry=>entry[0].test(phrase));
  if(!result.length&&(at!==0||!match))return [];
  if(!match)continue;
  const [,emoji,label]=match;
  if(!result.some(beat=>beat.emoji===emoji))result.push({emoji,label,at});
  if(result.length>=2)break;
 }
 return result;
}
/** Do not advance a second beat without a matching real narration clock. */
export function hudHudQuickReactionIndex(beats=[],spokenChar=-1){
 let index=0;
 for(let i=1;i<beats.length;i++)if(Number.isFinite(spokenChar)&&spokenChar>=beats[i].at)index=i;
 return index;
}
