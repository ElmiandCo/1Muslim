/** Local, bounded metadata for actual submitted Home turns. Fixed public-topic
 * vocabulary: never put a raw prompt, personal name, answer, credential,
 * account ID, or provider request in a Recents row. */
const topics=[
 [/(\bnike\b[\s\S]*\badidas\b|\badidas\b[\s\S]*\bnike\b)/i,"Sportswear Brand History","Business"],
 [/\b(?:nike|adidas|sportswear|brand history)\b/i,"Sportswear and Brands","Business"],
 [/\b(?:power apps|powerapps|power platform|azure|software|programming|artificial intelligence|computers?|technology)\b/i,"Technology and Software","Technology"],
 [/\b(?:space|galaxies|galaxy|astronomy|universe|nasa|planets)\b/i,"Space and Astronomy","Science"],
 [/\b(?:qur['’]?an|quran|tafsir|surah|hadith|islamic history|pillars of islam)\b/i,"Qur’an and Islamic Studies","Islamic Studies"],
 [/\b(?:football|basketball|soccer|baseball|tennis|sports)\b/i,"Sports Discussion","Sports"],
 [/\b(?:film|movies?|television|cinema|transformers)\b/i,"Film and Entertainment","Entertainment"],
 [/\b(?:business|marketing|economics|company|industry|finance)\b/i,"Business Discussion","Business"],
 [/\b(?:wildlife|animals?|birds?|wolves|wolf|cats?|dogs?|lions?|nature)\b/i,"Wildlife and Nature","Science"],
 [/\b(?:science|physics|chemistry|biology|research)\b/i,"Science and Research","Science"],
 [/\b(?:travel|vacation|tourism|destinations|geography)\b/i,"Travel and Geography","Travel"],
 [/\b(?:history|historical|civilization|ancient)\b/i,"History and Culture","History"],
 [/\b(?:education|learning|study|school|university)\b/i,"Learning and Education","Education"]
];
const privateTopic=/\b(?:my|mine|our|ours|i am|i have|i was|personal|private|confidential|address|phone|e-?mail|medical|diagnos(?:is|ed)|bank account|case number|password|passcode|pin code|api[\s_-]?key|secret[\s_-]?key|private[\s_-]?key|access[\s_-]?token|recovery[\s_-]?code|one[\s_-]?time[\s_-]?code|verification[\s_-]?code|cvv|credit[\s_-]?card|debit[\s_-]?card|social[\s_-]?security|ssn)\b|@|https?:\/\/|\b\d{6,}\b|\b\d{3}[- .]?\d{3}[- .]?\d{4}\b|\b(?:sk-|sb_secret_|ghp_|gho_|xoxb-|xoxp-)\S{8,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i;
const generic={title:"General conversation",category:"General"};
const privateLabel={title:"Private conversation",category:"Private"};
const validId=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const allowed=new Map([...topics.map(([,title,category])=>[title,category]),[generic.title,generic.category],[privateLabel.title,privateLabel.category]]);
export function deriveHomeConversationLabel(subject,privateContext=false){
 if(privateContext!==false||typeof subject!=="string"||subject.length>1800||!subject.trim()||privateTopic.test(subject.normalize("NFKC")))return {...privateLabel};
 const found=topics.find(([pattern])=>pattern.test(subject.normalize("NFKC")));
 return found?{title:found[1],category:found[2]}:{...generic};
}
export function decodeHomeConversationAnchor(value){
 if(!value||!validId(value.conversationId)||!Number.isSafeInteger(value.turnId)||value.turnId<1||
  !Number.isSafeInteger(value.messageId)||value.messageId!==value.turnId*2||
  typeof value.title!=="string"||typeof value.category!=="string"||allowed.get(value.title)!==value.category)return null;
 return {conversationId:value.conversationId,turnId:value.turnId,messageId:value.messageId,title:value.title,category:value.category};
}
export function resolveHomeConversationMessage(entries,anchor){
 const target=decodeHomeConversationAnchor(anchor);
 if(!target||!Array.isArray(entries))return null;
 return entries.find(entry=>entry&&entry.id===target.messageId&&entry.speaker==="user"&&entry.conversationId===target.conversationId&&entry.turnId===target.turnId)||null;
}
