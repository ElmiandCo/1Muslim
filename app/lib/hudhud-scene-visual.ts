import {HOME_GALLERY_PHOTOS,safeGalleryUrl,type GalleryPhoto} from "../search/search-home-gallery-data";

/** The caption is a related editorial visual, never evidence that an event
 * or an historical person was photographed. The search query is a fixed,
 * non-personal public subject label; never send the member's answer text to
 * image providers simply because HudHud is narrating it. */
export type HudHudSceneVisual={
 topic:string;query:string;caption:string;photo:GalleryPhoto;illustrative:true;
};
export type HudHudVisualScene={kind:string;narration:string;fullText?:string;range?:{start:number;end:number}};

type Topic={id:string;query:string;caption:string;photos:number[];pattern:RegExp};
const TOPICS:Topic[]=[
 {id:"birds",query:"hoopoe bird wildlife photo",caption:"Birds and wildlife",photos:[1,13,2,7],pattern:/\b(?:hoopoe|hud\s?hud\s+bird|birds?|wings?|feathers?|flocks?|nesting)\b/i},
 {id:"sun",query:"sunrise warm sunlight sky nature photograph",caption:"Sunlight and sky",photos:[6,9,12,13],pattern:/\b(?:sun|sunlight|sunrise|sunset|solar|sun[- ]worship|worshipped the sun)\b/i},
 {id:"sheba",query:"Marib archaeological ruins Yemen ancient Saba",caption:"The region of ancient Saba",photos:[8,2,9,4],pattern:/\b(?:sheba|saba|sab[aā’]|balqis|bilqis|marib|ma'rib|yemen|queen)\b/i},
 {id:"history",query:"historic Middle Eastern architecture landscape photograph",caption:"Historical setting",photos:[4,8,2,6],pattern:/\b(?:sulayman|sulaiman|solomon|prophet|king|kingdom|ancient|history|century|temple|palace)\b/i},
 {id:"revelation",query:"Quran manuscript Islamic calligraphy museum photograph",caption:"Qur'an and revelation",photos:[4,6,2,13],pattern:/\b(?:qur['’]?an|quran|revelation|ayah|verse|surah|scripture|recitation)\b/i},
 {id:"message",query:"antique letter manuscript writing parchment photograph",caption:"Messages and writing",photos:[6,8,4,13],pattern:/\b(?:letter|wrote|writing|message|invitation|correspondence|delivered|sent a reply)\b/i},
 {id:"faith",query:"mosque Islamic architecture photograph",caption:"Faith and worship",photos:[4,6,8,2],pattern:/\b(?:allah|faith|prayer|mosque|salah|worship|islam|muslim|dua|sunnah|hadith)\b/i},
 {id:"animals",query:"wild animals wildlife nature photograph",caption:"Animals and creation",photos:[1,7,13,2],pattern:/\b(?:animals?|cats?|dogs?|wildlife|creatures?)\b/i},
 {id:"technology",query:"technology electronics innovation photography",caption:"Technology",photos:[3,11,8,12],pattern:/\b(?:technology|computer|software|coding|powerapps|artificial intelligence|devices?|phones?|robots?)\b/i},
 {id:"car",query:"modern cars highway transportation photograph",caption:"Transportation",photos:[0,10,14,2],pattern:/\b(?:cars?|vehicles?|driving|highway|engine|automobile)\b/i},
 {id:"travel",query:"mountain journey landscape photography",caption:"Places and journeys",photos:[2,8,9,14],pattern:/\b(?:travel|journey|desert|mountains?|roads?|landscape|migration|sea|oceans?)\b/i},
 {id:"community",query:"city people community photography",caption:"Community and places",photos:[8,14,4,9],pattern:/\b(?:people|nation|community|cities|city|society|leaders?|country)\b/i}
];
const GENERAL:Topic={id:"general",query:"nature landscape photography",caption:"Illustrative scenery",photos:[2,9,13,6,8,12],pattern:/$^/};
const SCENE_OVERRIDES:Record<string,string>={verse:"revelation",hadith:"faith"};

function topicFor(scene:HudHudVisualScene):Topic{
 const kind=SCENE_OVERRIDES[scene.kind];
 if(kind)return TOPICS.find(t=>t.id===kind)!;
 const narration=scene.narration.slice(0,800);
 // Select from the passage being narrated, not from the full response.
 const direct=TOPICS.find(topic=>topic.pattern.test(narration));
 if(direct)return direct;
 // A sentence like "This led to a remarkable exchange" needs its
 // immediately preceding context, not the response's first paragraph.
 if(scene.kind==="passage"&&scene.fullText&&scene.range){
  const before=scene.fullText.slice(Math.max(0,scene.range.start-230),scene.range.start);
  const context=TOPICS.find(topic=>topic.pattern.test(before));
  if(context)return context;
 }
 return GENERAL;
}

function photoFor(topic:Topic,position:number,previous?:string):GalleryPhoto{
 const choices=topic.photos.map(index=>HOME_GALLERY_PHOTOS[index]).filter(Boolean);
 const first=(position*3+position%5)%choices.length;
 const selected=choices.find((candidate,offset)=>
   (offset+choices.length-first)%choices.length>=0&&candidate.imageUrl!==previous
 )||choices[first];
 // Preserve deterministic variety and always avoid a duplicate adjacent card.
 const rotated=choices.slice(first).concat(choices.slice(0,first));
 return rotated.find(photo=>photo.imageUrl!==previous)??selected;
}
export function buildHudHudSceneVisuals(scenes:readonly HudHudVisualScene[]):HudHudSceneVisual[]{
 const visuals:HudHudSceneVisual[]=[];
 let previous="";
 for(let index=0;index<scenes.length;index++){
  const topic=topicFor(scenes[index]);
  const photo=photoFor(topic,index,previous);
  previous=photo.imageUrl;
  visuals.push({topic:topic.id,query:topic.query,caption:topic.caption,photo,illustrative:true});
 }
 return visuals;
}

/** Only search the limited fixed topic vocabulary. Never expose private
 * question text, nor blindly accept an unrelated web result as history. */
export function safeHudHudSceneImage(result:unknown,query:string):{imageUrl:string;source:string;title:string}|null{
 if(!result||typeof result!=="object")return null;
 const image=result as Record<string,unknown>;
 const imageUrl=safeGalleryUrl(image.thumbnailUrl)||safeGalleryUrl(image.imageUrl);
 const pageUrl=safeGalleryUrl(image.pageUrl);
 if(!imageUrl||!pageUrl||typeof image.title!=="string"||typeof image.source!=="string")return null;
 const terms=query.toLowerCase().split(/\W+/).filter(t=>t.length>3&&!["photo","photograph","photography","nature","ancient"].includes(t));
 const description=(image.title+" "+new URL(pageUrl).pathname).toLowerCase();
 if(!terms.some(term=>description.includes(term)))return null;
 return {imageUrl,source:image.source.slice(0,70),title:image.title.slice(0,120)};
}
