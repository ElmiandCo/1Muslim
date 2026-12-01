import type Stripe from "stripe";
export const LIFETIME_PRICE=process.env.STRIPE_HUDHUD_LIFETIME_PRICE_ID||"price_1UhX0EKDZ06Dc8d46GJhsw3V";
export const LIFETIME_PRODUCT=process.env.STRIPE_HUDHUD_LIFETIME_PRODUCT_ID||"prod_ViyyPyiOWgTsHP";
export function isLifetimePrice(price:Stripe.Price|null|undefined):price is Stripe.Price{
 return Boolean(price&&price.active&&price.id===LIFETIME_PRICE&&price.product===LIFETIME_PRODUCT&&
  price.currency==="usd"&&price.unit_amount===100&&price.type==="one_time"&&
  !price.recurring&&price.tax_behavior==="inclusive");
}
export function lifetimePaid(status:unknown):boolean{return status==="paid";}
