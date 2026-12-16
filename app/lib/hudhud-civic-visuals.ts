/** A narrow civic-process guard prevents vague words like "requirements"
 * and "years" from matching unrelated wildlife, stock and product pictures.
 * Public provider queries are finite editorial labels, never raw ASR prose. */
export function hudHudCivicProcess(question:string){
 return /\b(?:become|be elected|run for|qualify (?:as|for)|eligib(?:le|ility) (?:for|to be)|requirements? (?:for|to be)|elect(?:ing)?)\b.{0,45}\bpresident(?:ial (?:office|elections?))?\b|\bpresidential (?:election|campaign|eligibility|inauguration|debate)\b|\b(?:electoral college|ballot box)\b/i.test(question)&&
  !/\b(?:company|corporate|corporation|university|student council|club|business|class president|school president|vice president)\b/i.test(question);
}
const us=/\b(?:united states|u\.s\.|usa|u\.s\.a\.|electoral college|white house|article ii)\b/i;
const civicCaption=/\b(?:president(?:ial|s)?|election(?:s| day)?|electoral|ballot(?:s| box)?|polling (?:station|place)|voting booth|inauguration|constitution(?:al)?|campaign rally|capitol|white house|political debate)\b/i;
export function hudHudCivicCaptionMatches(title:string,question:string,passage=""){
 if(!hudHudCivicProcess(question))return null;
 if(!civicCaption.test(title)||/\b(?:insects?|beetles?|bugs?|butterfl(?:y|ies)|wildlife|spiders?|toy|figurine|mascot|pet)\b/i.test(title))return false;
 // Specific scenes stay tied to their own public institutional/visual topic.
 if(/\b(?:constitution|natural born|natural-born|eligibility|age requirement|residency requirement)\b/i.test(passage))
  return /\b(?:constitution(?:al)?|national archives|founding document)\b/i.test(title);
 if(/\b(?:ballots?|polling stations?|casting votes?|voting booths?)\b/i.test(passage))
  return /\b(?:ballots?|polling (?:station|place)|voting booth|election|voters?)\b/i.test(title);
 return true;
}
export function hudHudCivicVisualTopics(question:string,answer:string){
 if(!hudHudCivicProcess(question))return [];
 const american=us.test(question+" "+answer);
 return [...(american?["United States presidential election","United States Constitution"]:["presidential election"]),
  "presidential campaign rally","election ballot box",...(american?["Electoral College vote count"]:[]),"presidential inauguration"];
}
export function hudHudCivicVisualCues(question:string,answer:string,limit:number){
 if(!hudHudCivicProcess(question))return [];
 const american=us.test(question+" "+answer);
 const labels:[RegExp,string][]=[
  [/\b(?:constitution|natural[- ]born|eligibility|age requirement|residency requirement)\b/i,american?"United States Constitution":"constitution presidential eligibility"],
  [/\b(?:campaign|primaries|primary election|caucuses?|nomination|debates?)\b/i,"presidential campaign rally"],
  [/\b(?:ballots?|voting|vote|polling|general election)\b/i,"election ballot box"],
  ...(american?[[/\bElectoral College\b/i,"Electoral College vote count"] as [RegExp,string]]:[]),
  [/\b(?:inauguration|sworn in|oath of office)\b/i,"presidential inauguration"]
 ];
 return labels.flatMap(([pattern,query])=>{
  const match=pattern.exec(answer);return match?[{start:match.index,end:match.index+match[0].length,spoken:match[0],query,kind:"topic" as const}]:[];
 }).sort((a,b)=>a.start-b.start).slice(0,Math.max(0,Math.min(6,limit)));
}
