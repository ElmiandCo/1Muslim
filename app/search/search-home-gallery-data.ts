/** Search Home photo rail: source-backed, HTTPS-only image metadata.
 * Curated Unsplash photographs are the graceful first-visit baseline; personal
 * searches can replace them with source-linked Brave/HudHud image results.
 * Do not generate or invent Qur'an text, hadith quotes, or article headlines.
 */
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "../lib/hudhud-family-visual-safety.ts";

export type GalleryPhoto={title:string;imageUrl:string;pageUrl:string;source:string;topic:string;license?:string;licenseUrl?:string;attribution?:string;photographerUrl?:string;downloadLocation?:string};
export const HOME_GALLERY_SEARCH_KEY="1muslim:home-explore:last-search:v1";
const unsplash=(id:string)=>"https://images.unsplash.com/"+id+"?auto=format&fit=crop&w=550&q=76";

export const HOME_GALLERY_PHOTOS:GalleryPhoto[]=[
 // Reuse the source-backed hijabi portrait already approved for the 1Muslim
 // onboarding visual; the rest of the reel also includes secular discoveries.
 {topic:"Community",title:"Muslim women and community",imageUrl:"https://images.pexels.com/photos/8122043/pexels-photo-8122043.jpeg?auto=compress&cs=tinysrgb&w=1280",pageUrl:"https://www.pexels.com/photo/woman-taking-photo-of-her-friend-8122043/",source:"Pexels",attribution:"MART PRODUCTION"},
 {topic:"Cars",title:"Cars and road trips",imageUrl:unsplash("photo-1494976388531-d1058494cdd8"),pageUrl:"https://unsplash.com/s/photos/sports-car",source:"Unsplash"},
 {topic:"Wildlife",title:"Wildlife and animals",imageUrl:unsplash("photo-1549366021-9f761d450615"),pageUrl:"https://unsplash.com/s/photos/wildlife",source:"Unsplash"},
 {topic:"Nature",title:"Mountain landscapes",imageUrl:unsplash("photo-1464822759023-fed622ff2c3b"),pageUrl:"https://unsplash.com/s/photos/mountains",source:"Unsplash"},
 {topic:"Technology",title:"Technology and innovation",imageUrl:unsplash("photo-1518770660439-4636190af475"),pageUrl:"https://unsplash.com/s/photos/technology",source:"Unsplash"},
 {topic:"Qibla",title:"Architecture and Qibla stories",imageUrl:unsplash("photo-1519817650390-64a93db51149"),pageUrl:"https://unsplash.com/s/photos/mosque",source:"Unsplash"},
 {topic:"Sports",title:"Sports and movement",imageUrl:unsplash("photo-1461896836934-ffe607ba8211"),pageUrl:"https://unsplash.com/s/photos/sports",source:"Unsplash"},
 {topic:"Qur’an",title:"Reflecting on creation",imageUrl:unsplash("photo-1470770841072-f978cf4d019e"),pageUrl:"https://unsplash.com/s/photos/lake",source:"Unsplash"},
 {topic:"Animals",title:"Animals and companionship",imageUrl:unsplash("photo-1543466835-00a7907e9de1"),pageUrl:"https://unsplash.com/s/photos/dog",source:"Unsplash"},
 {topic:"Cities",title:"Cities and discovery",imageUrl:unsplash("photo-1480714378408-67cf0d13bc1b"),pageUrl:"https://unsplash.com/s/photos/city",source:"Unsplash"},
 {topic:"Nature",title:"Ocean and coastline",imageUrl:unsplash("photo-1507525428034-b723cf961d3e"),pageUrl:"https://unsplash.com/s/photos/beach",source:"Unsplash"},
 {topic:"Cars",title:"Automotive design",imageUrl:unsplash("photo-1503376780353-7e6692767b70"),pageUrl:"https://unsplash.com/s/photos/car",source:"Unsplash"},
 {topic:"Technology",title:"Creative technology",imageUrl:unsplash("photo-1531297484001-80022131f5a1"),pageUrl:"https://unsplash.com/s/photos/laptop",source:"Unsplash"},
 {topic:"Astronomy",title:"Space and astronomy",imageUrl:unsplash("photo-1446776811953-b23d57bd21aa"),pageUrl:"https://unsplash.com/s/photos/space",source:"Unsplash"},
 {topic:"Nature",title:"Flowers and gardens",imageUrl:unsplash("photo-1490750967868-88aa4486c946"),pageUrl:"https://unsplash.com/s/photos/flowers",source:"Unsplash"},
 {topic:"Sports",title:"Outdoor adventures",imageUrl:unsplash("photo-1500534314209-a25ddb2bd429"),pageUrl:"https://unsplash.com/s/photos/adventure",source:"Unsplash"},
 // Additional genuine photographs let each rail field refresh within its
 // OWN subject instead of swapping a cat for a mosque or a car for a moose.
 {topic:"Wildlife",title:"Elephants in the wild",imageUrl:unsplash("photo-1557050543-4d5f4e07ef46"),pageUrl:"https://unsplash.com/s/photos/elephants",source:"Unsplash"},
 {topic:"Animals",title:"Domestic cat",imageUrl:unsplash("photo-1514888286974-6c03e2ca1dba"),pageUrl:"https://unsplash.com/s/photos/cat",source:"Unsplash"},
 {topic:"Cities",title:"City skyline at night",imageUrl:unsplash("photo-1519501025264-65ba15a82390"),pageUrl:"https://unsplash.com/s/photos/city-skyline",source:"Unsplash"},
 {topic:"Astronomy",title:"Stars and galaxies",imageUrl:unsplash("photo-1462331940025-496dfbfc7564"),pageUrl:"https://unsplash.com/s/photos/galaxy",source:"Unsplash"},
 {topic:"Qur’an",title:"The natural world",imageUrl:unsplash("photo-1500530855697-b586d89ba3ee"),pageUrl:"https://unsplash.com/s/photos/nature",source:"Unsplash"},
 {topic:"Community",title:"Muslim women praying together outdoors",imageUrl:"https://images.pexels.com/photos/31412912/pexels-photo-31412912.jpeg?auto=compress&cs=tinysrgb&w=1280",pageUrl:"https://www.pexels.com/photo/muslim-women-praying-outdoors-in-colorful-attire-31412912/",source:"Pexels",attribution:"Bigshow Lamar Campton"},
 {topic:"Community",title:"Muslim men praying together at a mosque",imageUrl:"https://images.pexels.com/photos/5226156/pexels-photo-5226156.jpeg?auto=compress&cs=tinysrgb&w=1280",pageUrl:"https://www.pexels.com/photo/muslim-men-praying-5226156/",source:"Pexels",attribution:"Ahmet Polat"},
 {topic:"Community",title:"Muslim women working together",imageUrl:"https://images.pexels.com/photos/8938353/pexels-photo-8938353.jpeg?auto=compress&cs=tinysrgb&w=1280",pageUrl:"https://www.pexels.com/photo/women-working-on-their-laptops-8938353/",source:"Pexels",attribution:"Mikhail Nilov"},
];


/** Home's large idle stage is an editorial ambient reel, never a viewer's
 * search-history thumbnail. Keep the searchable Explore rail independent. */
const AMBIENT_TITLES=new Set([
 "Mountain landscapes","Architecture and Qibla stories",
 "Ocean and coastline","Flowers and gardens",
 "Reflecting on creation","Stars and galaxies",
 "City skyline at night","The natural world",
 "Elephants in the wild","Domestic cat","Cars and road trips",
 "Sports and movement","Technology and innovation","Wildlife and animals"
]);
// A REAL verified moving mountain scene must be the first Home frame.
// Editorial category additions (for example cars) must never silently
// displace it and regress landing into a static photograph.
export const HOME_AMBIENT_PHOTOS:GalleryPhoto[]=HOME_GALLERY_PHOTOS
 .filter(photo=>AMBIENT_TITLES.has(photo.title))
 .sort((a,b)=>a.title==="Mountain landscapes"?-1:b.title==="Mountain landscapes"?1:0)
 .map(photo=>({...photo,imageUrl:homeHeroPhotoUrl(photo.imageUrl)||photo.imageUrl}));

/** Ask the original photo CDN for a display-sized image rather than stretching
 * a 550px Discover thumbnail across the iPhone's hero canvas. */
export function homeHeroPhotoUrl(value:unknown):string|null{
 const safe=safeGalleryUrl(value);
 if(!safe)return null;
 const url=new URL(safe);
 if(url.hostname==="images.unsplash.com"){
  url.searchParams.set("w","1600");
  url.searchParams.set("q","86");
  url.searchParams.set("fit","crop");
 }
 return url.href;
}

export function safeGalleryUrl(value:unknown):string|null{
 if(typeof value!=="string")return null;
 try{
  const url=new URL(value);
  if(url.protocol!=="https:"||url.username||url.password||url.hostname==="localhost"||
    /(?:^|\.)(?:local|internal)$/.test(url.hostname)||/^(?:127|10|192\.168)\./.test(url.hostname)||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(url.hostname))return null;
  return url.href;
 }catch{return null;}
}
export function galleryPhotosFromSource(value:unknown,question=""):GalleryPhoto[]{
 if(!Array.isArray(value))return [];
 const result:GalleryPhoto[]=[];
 const seen=new Set<string>();
 for(const record of value.slice(0,60)){
  if(!record||typeof record!=="object")continue;
  const entry=record as Record<string,unknown>;
  const imageUrl=safeGalleryUrl(entry.thumbnailUrl)||safeGalleryUrl(entry.imageUrl);
  const pageUrl=safeGalleryUrl(entry.pageUrl);
  if(!imageUrl||!pageUrl||seen.has(imageUrl)||!hudHudFamilyPhotoMetadataAllowed({
   title:entry.title,source:entry.source,pageUrl,imageUrl
  })||!hudHudPhotoIsSuitableDisplayFormat({title:entry.title,source:entry.source,pageUrl,imageUrl},question))continue;
  seen.add(imageUrl);
  result.push({imageUrl,pageUrl,title:typeof entry.title==="string"?entry.title.replace(/<[^>]+>/g,"").slice(0,90):"Explore this image",
   source:typeof entry.source==="string"?entry.source.slice(0,180):"Image source",topic:"Search result",
    ...(typeof entry.license==="string"?{license:entry.license.slice(0,80)}:{}),
    ...(typeof entry.licenseUrl==="string"?{licenseUrl:safeGalleryUrl(entry.licenseUrl)||undefined}:{}),
    ...(typeof entry.attribution==="string"?{attribution:entry.attribution.slice(0,90)}:{}),
    ...(typeof entry.photographerUrl==="string"?{photographerUrl:safeGalleryUrl(entry.photographerUrl)||undefined}:{}),
    ...(typeof entry.downloadLocation==="string"?{downloadLocation:entry.downloadLocation.slice(0,1100)}:{})});
  if(result.length===15)break;
 }
 return result;
}
export function buildHomeGalleryPhotos(sourced:GalleryPhoto[],count=15):GalleryPhoto[]{
 const result:GalleryPhoto[]=[];const seen=new Set<string>();
 for(const image of [...sourced,...HOME_GALLERY_PHOTOS]){
  if(!safeGalleryUrl(image.imageUrl)||!safeGalleryUrl(image.pageUrl)||
   !hudHudFamilyPhotoMetadataAllowed(image)||seen.has(image.imageUrl))continue;
  seen.add(image.imageUrl);result.push(image);
  if(result.length>=count)break;
 }
 return result;
}

/** Gallery taps are first-party HudHud quick questions, not image uploads.
 * Use descriptive topic labels, never source URLs or untrusted long titles.
 * DeepWatch and ordinary navigation cards are intentionally not included. */
export function photoQuickHudHudQuery(photo:GalleryPhoto):string{
 const topics:Record<string,string>={
  Cars:"sports cars",
  Wildlife:"wildlife animals",
  Nature:"mountain landscapes",
  Technology:"modern technology",
  Qibla:"mosques and Islamic architecture",
  Sports:"sports and athletes",
  "Qur’an":"Qur'an and nature",
  Animals:"pet dogs",
  Cities:"city skylines",
  Community:"Muslim women and community",
  Astronomy:"outer space",
 };
 const cleanTitle=photo.title.replace(/[\u0000-\u001f\u007f<>]/g," ").replace(/\s+/g," ").trim().slice(0,85);
 const subject=photo.topic==="Search result"?cleanTitle:
  photo.topic==="Animals"&&/\b(?:cats?|kittens?|felines?|tabby)\b/i.test(cleanTitle)?"domestic cats":
  photo.topic==="Animals"&&/\b(?:dogs?|pupp(?:y|ies)|canine)\b/i.test(cleanTitle)?"pet dogs":
  (topics[photo.topic]||cleanTitle);
 return "Show me photos of "+(subject||"nature");
}
