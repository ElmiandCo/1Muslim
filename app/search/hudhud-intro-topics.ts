import {PULSE_TOPICS,type PulseTopic} from "../lib/pulse";
import type {GalleryPhoto} from "./search-home-gallery-data";
export const INTRO_TOPIC_EVENT="1muslim:hudhud-intro-topic";
export const INTRO_FEATURES=[
 {id:"shop",label:"1Shop",detail:"Discover products",href:"/shop"},
 {id:"games",label:"1Muslim Games",detail:"Explore Future City",href:null},
 {id:"space",label:"Open Space",detail:"Explore the solar system",href:null},
 {id:"quran",label:"Qur’an Verses",detail:"Read and reflect",href:"/quran-library"},
 {id:"stories",label:"Stories by HudHud",detail:"Create & watch",href:"/stories"}
] as const;
type FeatureId=typeof INTRO_FEATURES[number]["id"];
export type IntroId=FeatureId|PulseTopic;
export type IntroTopic={id:IntroId;label:string;detail:string;href:string|null};
export type IntroGalleryPhoto=GalleryPhoto&{introTopic?:IntroId;introRelatedTo?:string};
const topicFor=(id:IntroId):IntroTopic=>INTRO_FEATURES.find(x=>x.id===id)||
 {id,label:PULSE_TOPICS.find(t=>t[1]===id)?.[0]||"Explore",detail:"Discover with HudHud",href:null};
const titleFeatures:Record<string,IntroId>={
 "Space and astronomy":"space","Stars and galaxies":"space","Stars above the peaks":"space",
 "The night sky":"space","Northern lights":"space","The Holy Qur’an":"quran"
};
const topicIds:Record<string,IntroId>={Astronomy:"space",Wildlife:"animals",Animals:"animals",
 Technology:"technology",Sports:"sports",Community:"community",Qibla:"prayer",
 "Qur’an":"quran",Nature:"daily-life",Culture:"daily-life",Cities:"daily-life",Cars:"technology",Art:"daily-life"};
export function introTopicFor(photo:Pick<IntroGalleryPhoto,"title"|"topic"|"introTopic">):IntroTopic{
 const id=photo.introTopic||titleFeatures[photo.title]||topicIds[photo.topic]||
  PULSE_TOPICS.find(t=>t[0].toLowerCase()===photo.topic.toLowerCase())?.[1]||"daily-life";
 return topicFor(id);
}
export function introFeatureSeeds<T extends GalleryPhoto>(photos:readonly T[]):IntroGalleryPhoto[]{
 const tag=(title:string,introTopic:IntroId)=>photos.filter(p=>p.title===title).map(p=>({...p,introTopic}));
 const market:IntroGalleryPhoto={title:"Marketplace inspiration",topic:"1Shop",introTopic:"shop",
  imageUrl:"https://upload.wikimedia.org/wikipedia/commons/4/49/Spices-bazaar.jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:Spices-bazaar.jpg",source:"Wikimedia Commons",
  attribution:"Christophe Schindler",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"};
 const quran:IntroGalleryPhoto={title:"The Holy Qur’an",topic:"Qur’an",introTopic:"quran",
  imageUrl:"https://upload.wikimedia.org/wikipedia/commons/e/ef/Pexels-photo.jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:Pexels-photo.jpg",source:"Wikimedia Commons",
  attribution:"Abdulmeilk Aldawsari",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"};
 const stories:IntroGalleryPhoto={title:"Stories by HudHud — Muslim Heroes",topic:"Stories",introTopic:"stories",
  imageUrl:"/stories-by-hudhud-banner.PNG",pageUrl:"/stories",source:"1Muslim.Live"};
 return [market,stories,...tag("City skyline at night","games"),...tag("Space and astronomy","space"),quran,
  ...tag("Cities and discovery","stories"),...tag("Wildlife and animals","animals"),
  ...tag("Technology and innovation","technology"),...tag("Sports and movement","sports"),
  ...tag("Muslim women and community","community"),...tag("Stars and galaxies","space"),
  ...tag("Creative technology","stories"),...tag("Outdoor adventures","games")];
}
// Fixed public categories only; never forward visitor speech or private data.
const publicQueries:Partial<Record<IntroId,string>>={space:"solar system planets",animals:"wildlife animals",
 technology:"modern technology",sports:"outdoor sports","daily-life":"mountain landscapes and nature"};
// Only known public seed titles may specialize a search. Unknown titles use
// the fixed category query, never raw conversation or private data.
const seedQueries:Record<string,string>={"Space and astronomy":"solar system planets",
 "Stars and galaxies":"spiral galaxies astronomy","Northern lights":"aurora borealis night sky",
 "The night sky":"Milky Way night sky","Wildlife and animals":"wildlife animals in nature",
 "Technology and innovation":"modern technology robotics","Sports and movement":"outdoor athletics sports",
 "Mountain landscapes":"mountain landscape photography","Ocean and coastline":"ocean coastline nature"};
export const introPublicQuery=(id:IntroId,seedTitle?:string)=>publicQueries[id]&&(seedTitle&&seedQueries[seedTitle]||publicQueries[id])||"";
export const INTRO_LOOKUP_CAP=3;
export const introRelatedIndex=(items:readonly {assetId:string;introRelatedTo?:string}[],current:number,failed:readonly number[],seen:readonly string[])=>{
 const seed=items[current];if(!seed||seed.introRelatedTo)return -1;
 return items.findIndex((item,i)=>item.introRelatedTo===seed.assetId&&!failed.includes(i)&&!seen.includes(item.assetId));
};
