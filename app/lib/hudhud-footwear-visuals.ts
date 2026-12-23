/**
 * Small public-entity visual vocabulary for athletic footwear. Derived only
 * from the current public question's brand and from sport categories actually
 * mentioned in that request or overview. Never forward answer paragraphs,
 * arbitrary names, or private/account fields to photo providers.
 */
const BRANDS=[
 {name:"New Balance",pattern:/\bnew\s+balance\b/i},
 {name:"Under Armour",pattern:/\bunder\s+armou?r\b/i},
 {name:"On Running",pattern:/\bon\s+running\b/i},
 {name:"Adidas",pattern:/\badidas\b/i},
 {name:"Nike",pattern:/\bnike\b/i},
 {name:"Puma",pattern:/\bpuma\b/i},
 {name:"Reebok",pattern:/\breebok\b/i},
 {name:"ASICS",pattern:/\basics\b/i},
 {name:"Hoka",pattern:/\bhoka\b/i},
 {name:"Brooks",pattern:/\bbrooks\b/i},
 {name:"Saucony",pattern:/\bsaucony\b/i},
 {name:"Salomon",pattern:/\bsalomon\b/i},
 {name:"Skechers",pattern:/\bskechers\b/i},
 {name:"Converse",pattern:/\bconverse\b/i},
 {name:"Vans",pattern:/\bvans\b/i},
] as const;
type FootwearFocus="track"|"tennis"|"running"|"basketball"|"soccer"|"training"|"walking"|"casual";
const TYPES:readonly {id:FootwearFocus;test:RegExp;image:RegExp;query:string}[]=[
 {id:"track",test:/\b(?:track(?:\s+(?:and\s+field|shoes?|spikes?))?|sprint(?:s|ing|ers?)?|racing\s+spikes?)\b/i,
  image:/\b(?:track|spikes?|sprint(?:s|ing)?|adizero\s+prime\s+sp|sprintstar|distancestar)\b/i,query:"track spikes"},
 {id:"tennis",test:/\b(?:tennis|court(?:\s+shoes?)?)\b/i,
  image:/\b(?:tennis|court(?:\s+shoes?)?|barricade|ubersonic|courtjam)\b/i,query:"tennis shoes"},
 {id:"basketball",test:/\bbasketball\b/i,image:/\b(?:basketball|hoops?|hardwood|nba)\b/i,query:"basketball shoes"},
 {id:"soccer",test:/\b(?:soccer|football\s+(?:boots?|cleats?)|cleats?)\b/i,
  image:/\b(?:soccer|football|cleats?|boots?|predator|copa)\b/i,query:"soccer cleats"},
 {id:"running",test:/\b(?:running|runners?|jogging|marathon|racing\s+flats?)\b/i,
  image:/\b(?:running|runner|jogging|marathon|racing|adizero|ultraboost|boost)\b/i,query:"running shoes"},
 {id:"training",test:/\b(?:training|gym|cross[- ]?train(?:ing|ers?)?|workout)\b/i,
  image:/\b(?:training|trainer|gym|workout|crossfit)\b/i,query:"training shoes"},
 {id:"walking",test:/\b(?:walking|hiking)\b/i,image:/\b(?:walking|hiking|trail)\b/i,query:"walking shoes"},
 {id:"casual",test:/\b(?:sneakers?|casual|lifestyle|streetwear)\b/i,
  image:/\b(?:sneakers?|casual|lifestyle|streetwear|samba|gazelle|superstar|stan\s+smith)\b/i,query:"sneakers"},
];
const FOOTWEAR=/\b(?:shoes?|footwear|sneakers?|trainers?|cleats?|spikes?|racing\s+flats?|football\s+boots?|running\s+shoes?|athletic\s+wear|sport(?:s)?\s+shoes?|sport(?:s)?wear)\b/i;
const HISTORY=/\b(?:histori(?:cal|c)?|vintage|retro|heritage|archive|found(?:ed|er|ing)?|origins?|19(?:[4-9]\d)|20(?:[0-2]\d))\b/i;
const PRIVATE=/\b(?:my|mine|our|ours|private|password|passcode|account|profile|address|email|phone|medical|diagnosis|bank|credit|ssn|social security|secret|confidential|relationship|therapy|symptoms)\b/i;
const BLOCKED=/\b(?:log\s*in|sign\s*in|reset\s*password|checkout|subscribe|membership|payment|billing)\b/i;

/** A single explicitly named public brand. Ambiguous multi-brand requests
 * remain generic rather than silently switching the user to one company. */
export function hudHudFootwearBrand(text:string):string|null{
 const found=BRANDS.filter(brand=>brand.pattern.test(text));
 return found.length===1?found[0].name:null;
}
export function hudHudFootwearFocus(text:string):FootwearFocus|null{
 const matches=TYPES.filter(type=>type.test.test(text));
 // Track running shoes describe ONE track scene, not competing sports.
 // But a genuine track/tennis or basketball/soccer comparison has no single
 // focus and must remain neutral until the narrator reaches each passage.
 if(matches.length===1)return matches[0].id;
 const specific=matches.filter(type=>!["running","training","walking","casual"].includes(type.id));
 return specific.length===1?specific[0].id:null;
}
const heels=/\b(?:high[ -]heel(?:s|ed)?|stilettos?)\b/i;
const heelColor=/\b(?:blue|red|green|pink|black|white|purple|silver|gold|yellow|orange|brown)\b/i;
export function hudHudHeelSubject(question:string){return heels.test(question)}
export function hudHudHeelEvidence(title:string,question:string):boolean|null{
 if(!heels.test(question))return null;
 const caption=String(title||"").replace(/[-_]/g," ");
 const color=question.match(heelColor)?.[0].toLowerCase();
 if(color&&!caption.toLowerCase().split(/\W+/).includes(color))return false;
 if(color&&/\b(?:blue|red|green|pink|black|white|purple|silver|gold|yellow|orange|brown) (?:backdrop|background)\b/i.test(caption)&&
   !new RegExp("\\b"+color+" (?:suede |leather |satin )?(?:high heels?|stilettos?|pumps?)\\b","i").test(caption))return false;
 return heels.test(caption)||/\b(?:pumps|heeled shoes)\b/i.test(caption);
}
export function hudHudFootwearQuery(question:string):string|null{
 const q=question.trim().slice(0,320);
 if(!q||PRIVATE.test(q)||BLOCKED.test(q)||/@|\b\d{6,}\b/.test(q))return null;
 const brand=hudHudFootwearBrand(q);
 if(heels.test(q))return [brand,q.match(heelColor)?.[0].toLowerCase(),"high heels"].filter(Boolean).join(" ");
 if(!FOOTWEAR.test(q)){
  // Brand names alone can refer to apparel, sponsorship, or company history.
  if(!brand||!(/\b(?:athletics?|sports?|sprint|track|tennis|running|basketball|soccer)\b/i.test(q)))return null;
 }
 const focus=hudHudFootwearFocus(q);
 const suffix=focus?TYPES.find(item=>item.id===focus)?.query||"sports shoes":"sports shoes";
 return [brand,suffix].filter(Boolean).join(" ");
}
/** Follow only named, public sport categories. Never turn the full AI answer
 * into a search query or promise images that the provider hasn't verified. */
export function hudHudFootwearTopics(question:string,answer:string):string[]{
 const base=hudHudFootwearQuery(question);
 if(!base)return [];
 const brand=hudHudFootwearBrand(question);
 if(heels.test(base))return [base,base.replace(/high heels$/,"stiletto pumps")];
 const result=[base];
 for(const topic of TYPES){
  if(!topic.test.test(question+" "+answer))continue;
  const target=[brand,topic.query].filter(Boolean).join(" ");
  if(!result.some(item=>item.toLowerCase()===target.toLowerCase()))result.push(target);
  if(result.length>=4)break;
 }
 if(brand&&HISTORY.test(question+" "+answer)&&result.length<4)result.push(brand+" vintage sports shoes");
 return result;
}
/** A brand-accurate photo may depict a specific sport or be a generic
 * brand shoe. Never relabel a competing brand or tennis shoe as a track spike.
 * The result's own credited title is evidence, not arbitrary visual pixels. */
export function hudHudFootwearPhotoMatches(title:string,question:string,passage=""):boolean{
 const brand=hudHudFootwearBrand(question);
 if(!hudHudFootwearQuery(question))return true;
 if(brand){
  const requested=BRANDS.find(item=>item.name===brand)!;
  if(!requested.pattern.test(title))return false;
  if(BRANDS.some(item=>item!==requested&&item.pattern.test(title)))return false;
 }
 if(hudHudHeelEvidence(title,question)===false)return false;
 const beat=hudHudFootwearFocus(passage);
 const pictured=TYPES.filter(type=>type.image.test(title));
 if(beat&&pictured.length>0&&!pictured.some(type=>type.id===beat))return false;
 return true;
}
