// Load original buying-guide sources. No network, no invented products.
import {readFileSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {TOPICS,buildDraft} from "../pilot.mjs";
import {AMAZON_COLLECTIONS,AMAZON_AFFILIATE_DISCLOSURE,amazonCollectionUrl} from "../affiliate-links.mjs";
import {buildStorefrontCampaigns,independentChannelAttribution} from "../storefront-campaigns.mjs";
import {collectionPath,guidePath} from "./paths.mjs";

const root=dirname(fileURLToPath(import.meta.url));
const agents=join(root,"..");
const read=name=>readFileSync(join(agents,name),"utf8");

function section(markdown,heading){
 const start=markdown.indexOf(heading);
 if(start<0)return "";
 const rest=markdown.slice(start+heading.length);
 const next=rest.search(/\n## /);
 return (next<0?rest:rest.slice(0,next)).trim();
}

function prayerGuide(){
 const md=read("campaign-prayer-essentials.md");
 const content=section(md,"## Content — search-intent copy for the existing 1Shop owner");
 const title=(content.match(/^Title:\s*(.+)$/m)||[])[1]||"Choose a prayer mat that fits your everyday routine.";
 const description=(content.match(/^Description:\s*(.+)$/m)||[])[1]||"";
 const scout=section(md,"## Scout — proposed priority, not observed demand or verified product ranking");
 return {title,description,scout};
}

function modestGuide(){
 const md=read("campaign-modest-apparel-home.md");
 const content=section(md,"## Content: reviewable original buyer guide");
 const title=((content.match(/\*\*(.+?)\*\*/)||[])[1])||"Find modest clothing that fits your needs.";
 const body=content.replace(/\*\*(.+?)\*\*/,"").split("Proposed placement:")[0].trim();
 const scout=section(md,"## Scout: first commercial test");
 return {title,description:body,scout};
}

const RELATED=Object.freeze({
 "quran-books":["quran","seerah","quran-stands"],
 "modest-apparel":["hijabs","abayas","thobes","kufis"],
 "prayer-essentials":["prayer-mats","quran-stands","tasbih"],
 "jerusalem-palestine":["seerah","decor","gifts"]
});

export function loadSiteContent(){
 const prayer=prayerGuide();
 const modest=modestGuide();
 const campaigns=buildStorefrontCampaigns(AMAZON_COLLECTIONS.map(item=>item.id));
 const collections=AMAZON_COLLECTIONS.map(item=>{
  const url=amazonCollectionUrl(item.id);
  const campaign=campaigns.find(c=>c.collectionId===item.id)||null;
  return {
   ...item,
   path:collectionPath(item.id),
   url,
   campaign,
   attribution:independentChannelAttribution(item.id,"standalone-buying-guide")
  };
 });
 const guides=TOPICS.map(topic=>{
  const draft=buildDraft(topic.id);
  const extra=topic.id==="prayer-essentials"?prayer:topic.id==="modest-apparel"?modest:null;
  return {
   id:topic.id,
   path:guidePath(topic.id),
   category:topic.title,
   title:extra?.title||draft.title,
   summary:extra?.description||draft.body,
   checks:[...topic.checks],
   draft,
   scoutNotes:extra?.scout||"",
   related:(RELATED[topic.id]||[]).map(id=>collections.find(item=>item.id===id)).filter(Boolean)
  };
 });
 return {
  disclosure:AMAZON_AFFILIATE_DISCLOSURE,
  guides,
  collections,
  campaigns:campaigns.map(campaign=>{
   const collection=collections.find(item=>item.id===campaign.collectionId);
   return {...campaign,collection,attribution:independentChannelAttribution(campaign.campaignId,"standalone-buying-guide")};
  })
 };
}
