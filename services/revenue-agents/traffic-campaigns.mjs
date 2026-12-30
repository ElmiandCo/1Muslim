// Review-only organic traffic plans. No posting, clicks, ads, or publishing.
import {guidePath} from "./site/paths.mjs";
export const STANDALONE_HUB="standalone-buying-guide";
export const TRAFFIC_CHANNELS=Object.freeze([
 "standalone-buying-guide",
 "pinterest",
 "youtube-shorts",
 "tiktok-shorts",
 "instagram",
 "x",
 "email-newsletter"
]);
const CHANNEL_NOTES=Object.freeze({
 "standalone-buying-guide":"Hub site for original buying guides and Amazon Associates disclosures.",
 pinterest:"Organic pins that route readers to the standalone buying-guide site.",
 "youtube-shorts":"Short original explainers that route viewers to the standalone buying-guide site.",
 "tiktok-shorts":"Short original explainers that route viewers to the standalone buying-guide site.",
 instagram:"Organic posts or stories that route readers to the standalone buying-guide site.",
 x:"Organic posts that route readers to the standalone buying-guide site.",
 "email-newsletter":"Owner-approved newsletter notes that route readers to the standalone buying-guide site."
});
export function buildTrafficPlans(topics){
 if(!Array.isArray(topics)||topics.length>20||topics.some(t=>!t||typeof t.id!=="string"||typeof t.title!=="string"))throw new Error("Expected bounded traffic topics");
 return topics.map(topic=>{
  const sitePath=guidePath(topic.id);
  if(!sitePath)throw new Error("Unknown traffic topic path");
  return {
   topicId:topic.id,
   title:topic.title,
   status:"requires-owner-review",
   published:false,
   paidPromotion:false,
   ownerApprovalRequired:true,
   destination:STANDALONE_HUB,
   routeTo:STANDALONE_HUB,
   sitePath,
   channels:TRAFFIC_CHANNELS.map(channel=>({
    channel,
    note:CHANNEL_NOTES[channel],
    destination:STANDALONE_HUB,
    sitePath,
    ownerApprovalRequired:true,
    published:false,
    paidPromotion:false
   }))
  };
 });
}
