export type StorefrontCampaign={
 campaignId:string;collectionId:string;title:string;body:string;cta:string;priority:number;
 kind:"category-search";reviewRequired:true;published:false;affiliateDisclosureRequired:true;linkDisclosure:"Paid link";
};
export function buildStorefrontCampaigns(collectionIds:readonly string[]):StorefrontCampaign[];
export function campaignAttribution(campaignId:unknown,surface:unknown):{campaignId:string;surface:"shop"|"home-shop";event:"affiliate-outbound-intent"}|null;
export function storefrontCampaignRows<T extends {readonly id:string;readonly group:string}>(collections:readonly T[],filter?:string):{item:T;campaign:StorefrontCampaign|null}[];
