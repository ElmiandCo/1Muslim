/** Stable Stripe lookup keys, identical in sandbox and production. Never use browser-supplied price IDs. */
export const MEMBERSHIP_LOOKUP_KEYS=Object.freeze({
 security:"1muslim_membership_security_lifetime",
 unlocked:"1muslim_membership_unlocked_monthly",
 pro:"1muslim_membership_pro_annual"
});

export function verifyMembershipCatalog(prices,expected,liveMode){
 const ids={};
 const products=new Set();
 for(const [plan,key] of Object.entries(MEMBERSHIP_LOOKUP_KEYS)){
  const matches=prices.filter(price=>price.lookup_key===key);
  if(matches.length!==1)throw Error("Membership catalog missing or ambiguous: "+plan);
  const price=matches[0];
  const product=price.product;
  const rule=expected[plan];
  const defaultId=product&&typeof product==="object"?
   typeof product.default_price==="string"?product.default_price:product.default_price?.id:null;
  if(!rule||!price.active||price.livemode!==liveMode||price.currency!=="usd"||
    price.unit_amount!==rule.cents||price.billing_scheme!=="per_unit"||
    price.custom_unit_amount!=null||price.transform_quantity!=null||
    price.type!==(rule.interval?"recurring":"one_time")||
    (rule.interval?price.recurring?.interval!==rule.interval||
      price.recurring?.interval_count!==1||price.recurring?.usage_type!=="licensed":
      price.recurring!=null)||
    !product||typeof product!=="object"||product.deleted||product.active!==true||
    product.livemode!==liveMode||defaultId!==price.id||
    !product.id||products.has(product.id)||!price.id)
   throw Error("Membership catalog does not match approved terms: "+plan);
  products.add(product.id);
  ids[plan]=price.id;
 }
 return ids;
}
