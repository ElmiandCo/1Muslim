/** Source-verified, family-safe moving imagery for the silent public Home.
 * THESE ARE ALREADY-REVIEWED SPECIFIC CLIPS, not results guessed from a
 * viewer's speech or scraped search history. No API key or server roundtrip
 * is required to make the first frame genuinely animated.
 * Direct GIPHY GIFs also work when iPhone blocks muted video autoplay. */
export type HudHudTrustedIdleGif={
 title:string;subject:string;creator:string;pageUrl:string;gifUrl:string;videoUrl:string;
};
const source=(id:string,server:"media1"|"media2"|"media4")=>
 "https://"+server+".giphy.com/media/"+id+"/";
export const HUDHUD_TRUSTED_IDLE_GIFS:Readonly<Record<string,HudHudTrustedIdleGif>>=Object.freeze({
 "Mountain landscapes":{
  title:"Mountain scenery",subject:"mountain landscape",
  creator:"Sunshine Village",
  pageUrl:"https://giphy.com/gifs/sunshinevillageresort-mountain-mountains-assiniboine-RYBNrav8JrTMcgLoHV",
  gifUrl:source("RYBNrav8JrTMcgLoHV","media4")+"giphy.gif",
  videoUrl:source("RYBNrav8JrTMcgLoHV","media4")+"giphy.mp4"
 },
 "Architecture and Qibla stories":{
  title:"Sultan Ahmed Mosque, Turkey",subject:"mosque architecture",
  creator:"Earth Hour",
  pageUrl:"https://giphy.com/gifs/earthhour-lightsout-connect2earth-thebluemosque-T9L6HIu20p6YGU7tQY",
  gifUrl:source("T9L6HIu20p6YGU7tQY","media2")+"giphy.gif",
  videoUrl:source("T9L6HIu20p6YGU7tQY","media2")+"giphy.mp4"
 },
 "Ocean and coastline":{
  title:"Ocean surf",subject:"ocean waves",
  creator:"Hallmark Channel",
  pageUrl:"https://giphy.com/gifs/HallmarkChannel-hallmark-channel-summer-nights-5nh8FKSRtxFEyuajGc",
  gifUrl:source("5nh8FKSRtxFEyuajGc","media2")+"giphy.gif",
  videoUrl:source("5nh8FKSRtxFEyuajGc","media2")+"giphy.mp4"
 },
 "Elephants in the wild":{
  title:"Elephants in the wild",subject:"elephants wildlife",
  creator:"Nat Geo Wild",
  pageUrl:"https://giphy.com/gifs/natgeowild-elephant-nat-geo-wild-aw-YQG9TEx2GXd7oRtTsZ",
  gifUrl:source("YQG9TEx2GXd7oRtTsZ","media1")+"giphy.gif",
  videoUrl:source("YQG9TEx2GXd7oRtTsZ","media1")+"giphy.mp4"
 },
 "Domestic cat":{
  title:"Domestic cat",subject:"domestic cat",
  creator:"Shelter Pet Project",
  pageUrl:"https://giphy.com/gifs/shelterpetproject-BRFqaLj6kLzOUFH3TA",
  gifUrl:source("BRFqaLj6kLzOUFH3TA","media1")+"giphy.gif",
  videoUrl:source("BRFqaLj6kLzOUFH3TA","media1")+"giphy.mp4"
 }
});
export function hudHudTrustedIdleGif(title:string):HudHudTrustedIdleGif|null{
 return HUDHUD_TRUSTED_IDLE_GIFS[title]||null;
}
