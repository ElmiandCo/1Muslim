// Independent offline pilot. No network, provider credentials, public publishing or marketplace mutations.
import {PILOT_BUDGET_CENTS,ROLE_IDS,ROLE_INITIAL_MICROS} from './budget-policy.mjs';
import {buildStorefrontCampaigns} from './storefront-campaigns.mjs';
import {buildTrafficPlans} from './traffic-campaigns.mjs';
const STOREFRONT_COLLECTION_IDS=Object.freeze(["prayer-mats","quran","quran-stands","tasbih","hijabs","abayas","thobes","kufis","seerah","arabic-learning","decor","gifts","oud"]);
const TOPICS = [
  {
    "id": "quran-books",
    "title": "Qur’an and Islamic books",
    "guide": "How to choose a Qur’an translation or Islamic book",
    "checks": [
      "Check the publisher, translator and edition.",
      "Review the language, print size and intended reader."
    ]
  },
  {
    "id": "modest-apparel",
    "title": "Hijabs and modest apparel",
    "guide": "A practical guide to choosing everyday hijabs",
    "checks": [
      "Compare fabric, opacity and dimensions.",
      "Read the care instructions and sizing details."
    ]
  },
  {
    "id": "prayer-essentials",
    "title": "Prayer essentials",
    "guide": "Choosing a prayer mat for home or travel",
    "checks": [
      "Compare dimensions, thickness and portability.",
      "Check care instructions and suitability for the intended surface."
    ]
  },
  {
    "id": "jerusalem-palestine",
    "title": "Jerusalem and Palestine-related items",
    "guide": "Choosing educational books and meaningful keepsakes",
    "checks": [
      "Verify the author or maker and provenance.",
      "Do not infer charitable donations or affiliations from a listing."
    ]
  }
];

export function buildDraft(topicId){
 const topic=TOPICS.find(t=>t.id===topicId);
 if(!topic) throw new Error("Unknown approved topic");
 return {status:"requires-owner-review",topicId:topic.id,title:topic.guide,body:topic.checks.join(" "),productLinks:[],requiredChecks:["Verify actual products and approved-site eligibility.","Obtain authorized affiliate links through Associates Central.","Review original content and disclose paid links near each link."],disclosure:"As an Amazon Associate I earn from qualifying purchases.",paidLinkDisclosure:"Paid link",published:false};
}

export function analyzePeriod(metrics){
 if(!metrics||typeof metrics!=="object"||Array.isArray(metrics))throw new Error("Aggregate report required");
 const keys=["clicks","qualifyingOrders","netCommissionCents","apiSpendCents"];
 if(Object.keys(metrics).some(k=>!keys.includes(k)))throw new Error("Only aggregate metrics are permitted");
 for(const key of keys){
  if(!Number.isSafeInteger(metrics[key])||(key!=="netCommissionCents"&&metrics[key]<0)||Math.abs(metrics[key])>1000000000)throw new Error("Invalid aggregate: "+key);
 }
 return {clicks:metrics.clicks,qualifyingOrders:metrics.qualifyingOrders,netCommissionCents:metrics.netCommissionCents,apiSpendCents:metrics.apiSpendCents,netAfterApiCents:metrics.netCommissionCents-metrics.apiSpendCents,commissionPerClickCents:metrics.clicks===0?null:metrics.netCommissionCents/metrics.clicks,pilotBudgetCents:PILOT_BUDGET_CENTS,paidModeEnabled:false,attribution:"Imported aggregate report; not independently verified"};
}

export function runPilot(metrics=null){
 const scout=TOPICS.map(t=>({id:t.id,category:t.title,status:"research-required",checks:[...t.checks]}));
 const content=TOPICS.map(t=>buildDraft(t.id));
 return {
  mode:"offline-draft",
  paidModeEnabled:false,
  apiCalls:0,
  pilotBudgetCents:PILOT_BUDGET_CENTS,
  roles:[...ROLE_IDS],
  roleInitialMicros:ROLE_INITIAL_MICROS,
  scout,
  content,
  storefront:buildStorefrontCampaigns([...STOREFRONT_COLLECTION_IDS]),
  traffic:buildTrafficPlans(TOPICS.map(t=>({id:t.id,title:t.title}))),
  analyst:metrics===null?{status:"awaiting-authorized-aggregate-report",metrics:null}:analyzePeriod(metrics)
 };
}
