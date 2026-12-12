import type Stripe from "stripe";
export type CatalogPlan="security"|"unlocked"|"pro";
export const MEMBERSHIP_LOOKUP_KEYS:Readonly<Record<CatalogPlan,string>>;
export function verifyMembershipCatalog(
 prices:readonly Stripe.Price[],
 expected:Readonly<Record<CatalogPlan,{readonly cents:number;readonly interval:"month"|"year"|null}>>,
 liveMode:boolean
):Record<CatalogPlan,string>;
