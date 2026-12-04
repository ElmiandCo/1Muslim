/**
 * Public, deterministic visual concept relationships for HudHud.
 *
 * A related concept is a DISCOVERY HINT, never an acceptable substitute for
 * the requested visual. Media remains unavailable until existing source,
 * license, safety and subject-relevance checks accept a real asset.
 *
 * No user queries, personal profiles, transcripts, URLs, media assets,
 * feedback, or raw speech are stored here. Growth requires verified concepts.
 */
export type HudHudVisualKind="animal"|"place"|"food"|"technology"|"religious-symbol";
export type HudHudVisualFormat="photo"|"transparent-icon";
export type HudHudVisualConcept={
 id:string;
 kind:HudHudVisualKind;
 label:string;
 /** Distinct, public, non-personal provider query, not an image or license. */
 search:string;
 visual:HudHudVisualFormat;
 aliases:readonly string[];
 /** Editorial cross-references for FUTURE scenes, NOT synonym matches. */
 related:readonly string[];
};

const curated:readonly HudHudVisualConcept[]=[
 {id:"panda-animal",kind:"animal",label:"Giant panda",search:"giant panda animal wildlife",visual:"photo",aliases:["giant panda","panda bear","panda animal","giant pandas","pandas","panda"],related:["bamboo-forest"]},
 {id:"hyena",kind:"animal",label:"Hyena",search:"spotted hyena wildlife",visual:"photo",aliases:["hyena","hyenas","spotted hyena"],related:["cheetah","elephant"]},
 {id:"elephant",kind:"animal",label:"Elephant",search:"African elephant wildlife",visual:"photo",aliases:["elephant","elephants"],related:["hyena"]},
 {id:"cheetah",kind:"animal",label:"Cheetah",search:"cheetah wildlife photograph",visual:"photo",aliases:["cheetah","cheetahs"],related:["hyena"]},
 {id:"dog",kind:"animal",label:"Domestic dog",search:"domestic dog pet",visual:"photo",aliases:["dog","dogs","puppy","puppies"],related:[]},
 {id:"bamboo-forest",kind:"place",label:"Bamboo forest",search:"bamboo forest habitat",visual:"photo",aliases:["bamboo forest","bamboo habitat"],related:["panda-animal"]},
 {id:"kaaba",kind:"place",label:"Kaaba",search:"Kaaba Masjid al Haram Makkah",visual:"photo",aliases:["kaaba","ka'bah","kabah"],related:["makkah"]},
 {id:"makkah",kind:"place",label:"Makkah",search:"Makkah city Saudi Arabia",visual:"photo",aliases:["makkah","mecca"],related:["kaaba"]},
 {id:"apple",kind:"food",label:"Apple fruit",search:"apple fruit whole",visual:"photo",aliases:["apple fruit","apples fruit"],related:["grapes"]},
 {id:"grapes",kind:"food",label:"Grapes",search:"bunch of grapes fruit",visual:"photo",aliases:["grape","grapes"],related:["apple"]},
 {id:"python-pandas",kind:"technology",label:"pandas data analysis library",search:"Python pandas dataframe code illustration",visual:"photo",aliases:["python pandas","pandas dataframe","pandas library","pandas python"],related:[]},
 {id:"christian-cross",kind:"religious-symbol",label:"Christian cross (symbol)",search:"Christian cross icon transparent",visual:"transparent-icon",aliases:["christian cross","christianity cross","cross christianity","christianity","christian faith"],related:[]}
];

const normalize=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const phrase=(s:string,term:string)=>Boolean(term)&&(" "+s+" ").includes(" "+term+" ");
const graph=new Map(curated.map(node=>[node.id,node]));

/** Match an exact subject; never substitute a related concept's media. */
export function hudHudVisualConceptFor(text:string):HudHudVisualConcept|null{
 const q=normalize(text.slice(0,400));
 if(!q)return null;
 const software=/(?:\bpython\b|\bdataframe\b|\bdata analysis\b|\bprogramming\b|\bsoftware\b|\bcode\b)/.test(q);
 const animal=/(?:\banimal\b|\bbear\b|\bwildlife\b|\bzoo\b|\beat\b|\bdiet\b|\bhabitat\b)/.test(q);
 const crossReligion=/(?:\bchristian\b|\bchristianity\b)/.test(q);
 // Ambiguous "pandas" stays unresolved; it may mean wildlife or software.
 if(phrase(q,"pandas")||phrase(q,"panda")){
  if(software&&!animal)return graph.get("python-pandas")||null;
  if(animal&&!software)return graph.get("panda-animal")||null;
  if(!software&&!animal&&!phrase(q,"giant panda")&&!phrase(q,"giant pandas")&&!phrase(q,"panda bear"))return null;
  if(software&&animal)return null;
 }
 // A freestanding cross need not be a Christian icon; nor a crossroads.
 const matches=curated.flatMap(node=>node.aliases
  .filter(alias=>phrase(q,normalize(alias)))
  .map(alias=>({node,score:normalize(alias).length})));
 const ranked=matches.filter(m=>m.node.id!=="python-pandas"||software);
 const filtered=ranked.filter(m=>m.node.id!=="christian-cross"||crossReligion);
 filtered.sort((a,b)=>b.score-a.score||a.node.id.localeCompare(b.node.id));
 if(filtered.length&&filtered[0].score===filtered[1]?.score&&filtered[0].node.id!==filtered[1].node.id)return null;
 return filtered[0]?.node||null;
}

/** Graph edges are prompts for separate narrated beats, NEVER fallbacks
 * for rejected primary images. No hidden query collection or model training. */
export function hudHudVisualRelatedConcepts(id:string,limit=4):readonly HudHudVisualConcept[]{
 const current=graph.get(id);
 if(!current||!Number.isInteger(limit)||limit<1)return [];
 return current.related.slice(0,Math.min(limit,8)).flatMap(next=>{
  const node=graph.get(next);
  return node?[node]:[];
 });
}

/** Presence of source/rights metadata only. The existing provider license
 * verifier must still decide whether a particular license is usable. */
export function hudHudVisualAssetHasProvenance(media:{
 sourceUrl?:string;license?:string;credit?:string;imageUrl?:string;
}):boolean{
 const urls=[media.imageUrl,media.sourceUrl];
 if(urls.some(v=>typeof v!=="string"||!/^https:\/\/[^\s]+$/i.test(v)))return false;
 return Boolean(media.license?.trim()&&media.credit?.trim());
}
