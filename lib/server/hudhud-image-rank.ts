import {hudHudGoogleThumbnailIdentity} from "../../app/lib/hudhud-smart-photo-filmstrip.ts";
import {hudHudWeddingFlowerCaption} from "../../app/lib/hudhud-presentation-topic.ts";
import {namedCompound,visualEvidence} from "../../app/lib/hudhud-open-visual-intent";
import type {ImageSearchResult} from "./one-muslim-image-search";
import {hudHudPublicPersonMention,hudHudPublicPersonCaptionMatches} from "../../app/lib/hudhud-live-followup";
import {hudHudPhotoRespectsUserSpecifications,hudHudCarBrandMatches,hudHudPublicMediaSubject,hudHudMediaTitleMatchesCaption} from "../../app/lib/hudhud-media-relevance";
import {hudHudFootwearPhotoMatches} from "../../app/lib/hudhud-footwear-visuals";
import {HUDHUD_PUBLIC_PHOTO_TOPICS,hudHudCommunityPhotoSubject,hudHudCommunityCaptionMatches,hudHudCommunitySourceAllowed} from "../../app/lib/hudhud-public-scene-topics";
import {hudHudPandasSourceMatches} from "../../app/lib/hudhud-pandas-sense";
import {hudHudCellScienceMode,hudHudCellScienceCaptionMatches} from "../../app/lib/hudhud-cell-science-media";
import {hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches,hudHudScreenPortraitSubject,hudHudScreenPortraitCaptionMatches} from "../../app/lib/hudhud-screen-media";
import {hudHudMarvelScreenSubject,hudHudWarnerScreenSubject,hudHudScreenVisualPriority,hudHudScreenMerchandisePhoto} from "../../app/lib/hudhud-official-screen-visual.mjs";

/** Ranking of actual provider-backed images, never generated approximations.
 * Query-caption agreement wins over stock origin, pixel count or provider order.
 * If a model/year/place is explicit, show no photo rather than a wrong one. */
const STOP=new Set(["a","an","the","of","in","on","with","and","for","to","at","from","me","some","picture","photo","image","please","real","nice","beautiful","best","quality","high","resolution","view","show","see","one","what","which","where","when","why","how","are","is","was","were","do","does","did","tell","explain","about","they","their","made","make","makes","making","can","could","would","many","much","photos","pictures","images","process"]);
const stock=/istockphoto|shutterstock|stock\.adobe|depositphotos|gettyimages|dreamstime|alamy|vecteezy|freepik/i;
const publicPhoto=/^(?:www\.)?(?:unsplash\.com|pexels\.com|commons\.wikimedia\.org)$/i;
const normalize=(value:string)=>value.toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
function tokens(query:string):string[]{
 return [...new Set(normalize(query).split(/\s+/).filter(x=>x.length>1&&!STOP.has(x)))].slice(0,13);
}
const synonyms:Record<string,string[]>={
 dog:["retriever","poodle","terrier","spaniel","shepherd","bulldog","husky","canine","puppy"],
 car:["automobile","sedan","coupe","suv","vehicle","mercedes","range rover","bmw","porsche","ferrari"],
 jerusalem:["al quds","alquds","dome of the rock","old city of jerusalem","western wall"],
};
function matchingTerm(term:string,haystack:string):boolean{
 const padded=" "+haystack+" ";
 // Open public topics don't need a new manual synonym for grammatical
 // plurals: "octopuses" must match an actual "octopus" source caption.
 const variants=[term,
  term.endsWith("ies")?term.slice(0,-3)+"y":term,
  term.endsWith("es")?term.slice(0,-2):term,
  term.endsWith("s")?term.slice(0,-1):term];
 if(variants.some(form=>padded.includes(" "+form+" ")))return true;
 return (synonyms[term]||[]).some(alias=>padded.includes(" "+alias+" "));
}
export function rankHudHudImageResults(items:ImageSearchResult[],query:string):ImageSearchResult[]{
 // Preserve all requested wedding, floral and color constraints even when a source uses bridal/bouquet synonyms.
 if(hudHudWeddingFlowerCaption("",query)!==null){
  const seen=new Set<string>();
  return items.filter(item=>{
   if(stock.test(item.source)||hudHudWeddingFlowerCaption(item.title,query)!==true)return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());if(seen.has(id))return false;seen.add(id);return true;
  }).slice(0,15);
 }
 // Source-captioned group scenes only; no profiles or inference of faith.
 if(hudHudCommunityPhotoSubject(query)){
  const seen=new Set<string>();
  return items.filter(item=>{
   if(stock.test(item.source)||!hudHudCommunityCaptionMatches(item.title,query)||!hudHudCommunitySourceAllowed(item.pageUrl,item.imageUrl))return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());if(seen.has(id))return false;seen.add(id);return true;
  }).slice(0,15);
 }
 // A verified alias can have zero token overlap ("cougar"). Apply the
 // same whole-entity check before lexical ranking and before display.
 const compound=namedCompound(query);
 if(compound){
  const seen=new Set<string>();
  return items.filter(item=>{
   if(!visualEvidence(item.title,compound)||stock.test(item.source))return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
   if(seen.has(id))return false;
   seen.add(id);return true;
  }).slice(0,15);
 }
 const person=hudHudPublicPersonMention(query);
 if(person){
  const seen=new Set<string>();
  return items.filter(item=>{
   if(stock.test(item.source)||!hudHudPublicPersonCaptionMatches(item.title,person))return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
   if(seen.has(id))return false;seen.add(id);return true;
  }).slice(0,15);
 }
 const actor=hudHudScreenPortraitSubject(query);
 if(actor){
  const seen=new Set<string>();
  return items.filter(item=>{
   if(stock.test(item.source))return false;
   const caption=item.title+" "+new URL(item.pageUrl).pathname.replace(/[\/_-]/g," ");
   if(!hudHudScreenPortraitCaptionMatches(caption,actor))return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
   if(seen.has(id))return false;seen.add(id);return true;
  }).slice(0,15);
 }
 const poster=hudHudScreenPosterSubject(query);
 if(poster){
  // Generic token overlap rejects genuine posters with short captions and
  // accepts a wrong franchise installment. Match exact title + source year.
  const seen=new Set<string>();
  return items.filter(item=>{
   const source=item.source.replace(/^www\./,"").toLowerCase();
   if(stock.test(source)||hudHudMarvelScreenSubject(query)&&hudHudScreenMerchandisePhoto(item))return false;
   if(hudHudWarnerScreenSubject(query)&&hudHudScreenVisualPriority(item,query)<0)return false;
   const caption=item.title+" "+new URL(item.pageUrl).pathname.replace(/[\/_-]/g," ");
   if(!hudHudScreenPosterCaptionMatches(caption,poster))return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
   if(seen.has(id))return false;
   seen.add(id);return true;
  }).sort((a,b)=>hudHudScreenVisualPriority(b,query)-hudHudScreenVisualPriority(a,query)).slice(0,15);
 }
 // Known cinematic subjects need actual source-backed movie stills/posters,
 // not Openverse toy photography, LEGO sets or fan-created renders.
 const screen=hudHudMarvelScreenSubject(query);
 if(screen){
  const seen=new Set<string>();
  return items.map((item,index)=>({
   item,index,quality:hudHudScreenVisualPriority(item,query),
   pixels:(item.width||0)*(item.height||0)
  })).filter(hit=>hit.quality>0)
   .sort((a,b)=>b.quality-a.quality||
    Math.min(b.pixels,4_000_000)-Math.min(a.pixels,4_000_000)||a.index-b.index)
   .map(hit=>hit.item).filter(item=>{
    const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
    if(seen.has(id))return false;seen.add(id);return true;
   }).slice(0,15);
 }
 // Biology history has no genuine photo of the first living cell. Search
 // metadata must name the scientific subject, never military "cells".
 // Existing upstream rights, family safety and image validation still apply.
 if(hudHudCellScienceMode(query)){
  const seen=new Set<string>();
  return items.filter(item=>{
   if(stock.test(item.source)||hudHudCellScienceCaptionMatches(item.title,query)!==true)return false;
   const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
   if(seen.has(id))return false;
   seen.add(id);return true;
  }).slice(0,15);
 }
 const terms=tokens(query);
 const namedPublicTitle=hudHudPublicMediaSubject(query);
 // A mammal photo must never turn into a baseball-bat product thumbnail.
 const batAnimal=/\bbats?\b/i.test(query)&&!/\b(?:baseball|cricket|softball|batting)\b/i.test(query);
 // Only exact, in-source PUBLIC allowlisted queries can use the specific
 // caption alias instead of vague multi-token overlap requirements.
 const publicTopic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(topic=>topic.query===query);
 if(!terms.length)return items.slice(0,15);
 const specific=terms.some(t=>/^\d{4}$/.test(t))||terms.length>=3;
 // A precise public model or unusual multi-object composition must not
 // degrade into "one keyword was vaguely similar".
 const exactCompound=/\b(?:toyota\s+supra|porsche\s+911|ford\s+mustang|nissan\s+(?:gt[- ]?r|skyline)|purple\s+mango|watermelon|banana.+surf|surf.+hawaii)\b/i.test(query);
 const namedFruit=/\b(?:bananas?|mango(?:es|s)?|watermelons?)\b/i.test(query);
 const exactCombination=(exactCompound||(namedFruit&&terms.length>1));
 const historical=/\b(?:early\s+computer|eniac|computer\s+(?:invention|history)|invention\s+of\s+computers?)\b/i.test(query);
 const historicalTitle=/\b(?:eniac|univac|colossus|babbage|difference engine|analytical engine|early\s+(?:computer|computing)|first\s+computer|vintage\s+computer|computer\s+(?:museum|history|invention)|historic\s+computer|1940s?\s+computer|1950s?\s+(?:computer|mainframe)|mainframe\s+computer)\b/i;
 const candidates=items.map((item,index)=>{
  const text=normalize([item.title,new URL(item.pageUrl).pathname].join(" "));
  const title=normalize(item.title);
  const overlap=terms.filter(t=>matchingTerm(t,text)).length;
  const titleOverlap=terms.filter(t=>matchingTerm(t,title)).length;
  const colors=["white","black","yellow","red","blue","green","silver","gray","grey","brown","purple","pink","orange"].filter(color=>terms.includes(color));
  const accurateColor=colors.every(color=>matchingTerm(color,text));
  const hardYear=terms.filter(t=>/^\d{4}$/.test(t));
  const yearMatch=hardYear.every(t=>matchingTerm(t,text));
  const source=item.source.replace(/^www\./,"").toLowerCase();
  const area=(item.width||0)*(item.height||0);
  // Relevance is mandatory; for precise subjects require multiple matching
  // tokens so a yellow Mercedes is never offered as a white Range Rover.
  const aliasMatches=Boolean(publicTopic?.caption.test(item.title));
  // Match ALL named characters in a source caption. An illustration of
  // one "Tom" cannot replace a source image of the full "Tom and Jerry".
  const exactNamedTitle=!namedPublicTitle||hudHudMediaTitleMatchesCaption(item.title,namedPublicTitle);
  const relevant=exactNamedTitle&&yearMatch&&accurateColor&&
   (!historical||historicalTitle.test(item.title))&&(
   // A truthful "Bee close-up" title must not require provider filler like
   // "flower pollination nature" to become valid; similarly butterfly plurals.
   (aliasMatches&&!exactCombination)||
   (overlap>0&&(!specific||overlap>=Math.min(2,terms.length))
    &&(terms.length<3||overlap>=Math.ceil(terms.length*.5))
    &&(!exactCombination||overlap===terms.length))
  );
  const score=titleOverlap*65+overlap*40+(overlap===terms.length?85:0)+(namedPublicTitle?160:0)
   +(area>=2_000_000?28:area>=900_000?20:area>=400_000?9:0)
   +(publicPhoto.test(source)?18:0)-(stock.test(source)?110:0)-index*.015;
  return {item,score,relevant};
 }).filter(x=>x.relevant&&!stock.test(x.item.source)&&
   (!batAnimal||(/\b(?:bats?|fruit bats?|flying fox(?:es)?)\b/i.test(x.item.title)&&
    !/\b(?:baseball|cricket|softball|batting|batmobile|sports equipment)\b/i.test(x.item.title)))&&
   hudHudPhotoRespectsUserSpecifications(x.item.title,query)&&
   hudHudCarBrandMatches(x.item.title,query)&&
   hudHudFootwearPhotoMatches(x.item.title,query)&&
   hudHudPandasSourceMatches(x.item.title,query)!==false)
  .sort((a,b)=>b.score-a.score);
 const seen=new Set<string>();
 return candidates.map(x=>x.item).filter(item=>{
  const id=(hudHudGoogleThumbnailIdentity(item.imageUrl)??item.imageUrl.split("?")[0].toLowerCase());
  if(seen.has(id))return false;seen.add(id);return true;
 }).slice(0,15);
}
