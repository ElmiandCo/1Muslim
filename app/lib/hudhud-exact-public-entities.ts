/** Curated exact public names for spoken image searches. Neither user prose,
 * conversation history nor private names are sent to image providers. */
export type HudHudExactEntity={start:number;end:number;spoken:string;query:string;kind:"person"|"vehicle"};
const PEOPLE=[
 "Bill Gates","Charles Babbage","Alan Turing","Ada Lovelace","Steve Jobs",
 "Steve Wozniak","Grace Hopper","Nikola Tesla","Thomas Edison",
 "Albert Einstein","Marie Curie","Isaac Newton","Galileo Galilei",
 "George Washington","Abraham Lincoln","Franklin D. Roosevelt",
 "Theodore Roosevelt","Martin Luther King Jr.","Nelson Mandela",
 "Katherine Johnson","Jane Goodall","Rosalind Franklin","Neil Armstrong",
 "Sally Ride","Mae Jemison","Amelia Earhart","Hedy Lamarr","Rachel Carson",
 "George Washington Carver","Alexander Graham Bell","Louis Pasteur",
 "Florence Nightingale","Ibn al-Haytham","Al-Khwarizmi","Ibn Sina"
] as const;
const CARS=[
 "Mercedes-Benz G-Class","Lamborghini Aventador","Lamborghini Huracan",
 "Lamborghini Urus","Lamborghini Revuelto","Ferrari F40","Ferrari 488",
 "Porsche 911","Porsche Taycan","Toyota Supra","Toyota Corolla",
 "Toyota Camry","Ford Mustang","Ford F-150","Tesla Model 3",
 "Tesla Model S","Tesla Model X","Tesla Model Y","Nissan GT-R",
 "Nissan Skyline","Honda Civic","Honda Accord","BMW M3","BMW M4",
 "BMW M5","BMW i8"
] as const;
const MAKES=["Lamborghini","Ferrari","Porsche","Mercedes-Benz",
 "Toyota","Ford","Tesla","BMW","Nissan","Honda","Audi","Range Rover"] as const;
const PRIVATE=/\b(?:my|mine|our|ours|private|password|passcode|account|profile|address|email|phone|medical|diagnosis|secret|confidential|ssn|social security|bank|my child|my spouse|my friend)\b|@|\b\d{6,}\b/i;
const NO_MEDIA=/\b(?:no\s+(?:images?|photos?|pictures?)|text[- ]only|without\s+(?:images?|photos?|pictures?))\b/i;
const norm=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();
const escapeName=(s:string)=>s.split("").map(c=>"\\^$.*+?()[]{}|".includes(c)?"\\"+c:c).join("");
const exact=(text:string,name:string)=>(" "+norm(text)+" ").includes(" "+norm(name)+" ");
/** Finite, caption-verifiable entity candidates with exact narration offsets. */
export function hudHudExactPublicEntityCues(question:string,answer:string,limit=12,accept:(cue:HudHudExactEntity)=>boolean=()=>true):HudHudExactEntity[]{
 if(typeof question!=="string"||typeof answer!=="string"||PRIVATE.test(question)||
 NO_MEDIA.test(question)||!answer.trim()||!Number.isFinite(limit)||limit<1)return [];
 const text=answer.slice(0,7000),matches:HudHudExactEntity[]=[];
 const vehicleContext=/\b(?:cars?|automobiles?|vehicles?|suvs?|supercars?|automotive|car\s+brands?)\b/i.test(question+" "+answer.slice(0,400));
 const labels=[
  ...PEOPLE.map(name=>({name,kind:"person" as const})),
  ...CARS.map(name=>({name,kind:"vehicle" as const})),
  ...(vehicleContext?MAKES.map(name=>({name,kind:"vehicle" as const})):[])
 ];
 for(const {name,kind} of labels){
  const expression=new RegExp("(^|[^A-Za-z0-9])("+escapeName(name)+")(?=$|[^A-Za-z0-9])","gi");
  for(const hit of text.matchAll(expression)){
   const start=(hit.index??0)+hit[1].length,spoken=hit[2];
   matches.push({start,end:start+spoken.length,spoken,query:name,kind});
  }
 }
 matches.sort((a,b)=>a.start-b.start||(b.end-b.start)-(a.end-a.start));
 const selected:HudHudExactEntity[]=[],seen=new Set<string>();
 for(const cue of matches){
  // Apply scene ownership before deduplication and the bounded cue budget.
  if(!accept(cue))continue;
  if(selected.some(c=>c.start<cue.end&&cue.start<c.end))continue;
  const preceding=text.slice(Math.max(0,cue.start-52),cue.start);
  if(/\b(?:my|our|your|his|her)\s+(?:friend|colleague|neighbor|spouse|child|daughter|son|patient)\s*$/i.test(preceding))continue;
  const key=cue.kind+"|"+cue.query.toLowerCase();
  if(seen.has(key))continue;seen.add(key);selected.push(cue);
  if(selected.length>=Math.min(20,Math.floor(limit)))break;
 }
 return selected;
}
/** Captions are fallible: accept only the COMPLETE single public name/model.
 * Source licensing and the existing media-safety filter remain independent. */
export function hudHudExactPublicEntityCaptionMatches(title:string,cue:Pick<HudHudExactEntity,"kind"|"query">):boolean{
 if(!title||!cue.query||!exact(title,cue.query)||PRIVATE.test(title))return false;
 if(cue.kind==="person")
  return PEOPLE.some(name=>name===cue.query)&&
   !PEOPLE.some(other=>other!==cue.query&&exact(title,other));
 if(cue.kind!=="vehicle")return false;
 const models=CARS.filter(model=>exact(title,model));
 if(CARS.some(model=>model===cue.query))return models.length===1&&models[0]===cue.query;
 if(!MAKES.some(make=>make===cue.query))return false;
 return !MAKES.some(make=>make!==cue.query&&exact(title,make));
}
