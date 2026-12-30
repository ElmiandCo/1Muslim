// Original editorial content for existing 1Shop Amazon category-search collections.
// No Amazon product data/URLs, new route, API calls, event emission or publishing.
const CAMPAIGNS=Object.freeze([
 Object.freeze({campaignId:"ramadan-prayer-space",collectionId:"prayer-mats",title:"Prepare a peaceful prayer space",body:"Choose a prayer mat that fits your room and is comfortable for daily use. Compare dimensions, backing and care instructions before buying.",cta:"Explore prayer mats",priority:1}),
 Object.freeze({campaignId:"ramadan-quran-reading",collectionId:"quran",title:"Make time for Qur'an reading",body:"Choose an edition suited to your reading language and ability. Check the translator, publisher and print size, and make the most of any copy you already own.",cta:"Explore Qur'an editions",priority:2}),
 Object.freeze({campaignId:"ramadan-modest-essentials",collectionId:"hijabs",title:"Refresh your modest essentials",body:"Start with what you need. Compare fabric, coverage, fit and care instructions; choose versatile pieces rather than buying duplicates.",cta:"Explore everyday hijabs",priority:3})
]);
export function buildStorefrontCampaigns(collectionIds){
 if(!Array.isArray(collectionIds)||collectionIds.length>100||collectionIds.some(id=>typeof id!=="string"||id.length>80))throw new Error("Expected bounded collection identifiers");
 const known=new Set(collectionIds);
 return CAMPAIGNS.filter(c=>known.has(c.collectionId)).map(c=>({...c,kind:"category-search",reviewRequired:true,published:false,affiliateDisclosureRequired:true,linkDisclosure:"Paid link"}));
}
// Validate a future aggregate-only click attribution label. This does not log,
// send, replay or generate clicks. The mounted Shop owner must separately
// verify a deliberate real customer interaction and opt-in where required.
export function campaignAttribution(campaignId,surface){
 if(!CAMPAIGNS.some(c=>c.campaignId===campaignId)||!["shop","home-shop"].includes(surface))return null;
 return {campaignId,surface,event:"affiliate-outbound-intent"};
}
// Independent-channel label for the standalone buying-guide hub and owner-chosen
// organic channels. Validation only; this does not log, send or generate clicks.
const INDEPENDENT_CHANNELS=Object.freeze(["standalone-buying-guide","pinterest","youtube-shorts","tiktok-shorts","instagram","x","email-newsletter"]);
const COLLECTION_CAMPAIGNS=Object.freeze({"prayer-mats":"ramadan-prayer-space",quran:"ramadan-quran-reading",hijabs:"ramadan-modest-essentials"});
const GUIDE_IDS=Object.freeze(["quran-books","modest-apparel","prayer-essentials","jerusalem-palestine"]);
const COLLECTION_IDS=Object.freeze(["prayer-mats","quran","quran-stands","tasbih","hijabs","abayas","thobes","kufis","seerah","arabic-learning","decor","gifts","oud"]);
export function independentChannelAttribution(campaignId,channel){
 if(typeof campaignId!=="string"||!INDEPENDENT_CHANNELS.includes(channel))return null;
 const id=COLLECTION_CAMPAIGNS[campaignId]??campaignId;
 if(CAMPAIGNS.some(c=>c.campaignId===id)||GUIDE_IDS.includes(campaignId)||COLLECTION_IDS.includes(campaignId))
  return {campaignId:id,channel,surface:"standalone-buying-guide",event:"affiliate-outbound-intent"};
 return null;
}

// Rank only the catalog entries supplied by the existing storefront.
// Non-campaign rows retain their original order; filters never add products.
export function storefrontCampaignRows(collections,filter="All"){
 const campaigns=new Map(buildStorefrontCampaigns(collections.map(item=>item.id)).map(c=>[c.collectionId,c]));
 const rows=collections.filter(item=>filter==="All"||item.group===filter).map(item=>({item,campaign:campaigns.get(item.id)??null}));
 return rows.sort((a,b)=>(a.campaign?.priority??Infinity)-(b.campaign?.priority??Infinity)||0);
}
