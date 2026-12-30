// First-party analytics stay off. muslim-shop is published as a static folder.
// That host does not run a request handler, and anything written to disk is lost on restart.
// A durable aggregate counter would need a server process, persistent storage, and an owner-only stats view.
export const ANALYTICS=Object.freeze({
 enabled:false,
 endpoint:"",
 reason:"Static publish cannot store first-party counts. Client event hooks are present and disabled."
});

export const ANALYTICS_EVENTS=Object.freeze([
 "page_view",
 "pick_view",
 "collection_view",
 "affiliate_click"
]);

export function trackEvent(event,detail={}){
 if(!ANALYTICS.enabled||!ANALYTICS.endpoint)return false;
 if(!ANALYTICS_EVENTS.includes(event))return false;
 const payload={
  event,
  path:typeof detail.path==="string"?detail.path.slice(0,180):"",
  item:typeof detail.item==="string"?detail.item.slice(0,80):"",
  category:typeof detail.category==="string"?detail.category.slice(0,80):"",
  referrer:typeof detail.referrer==="string"?detail.referrer.slice(0,180):"",
  utm:typeof detail.utm==="string"?detail.utm.slice(0,80):""
 };
 return payload;
}
