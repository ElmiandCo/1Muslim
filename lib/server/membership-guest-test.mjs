/** Preview-only diagnostic. Never call the real membership ledger or grant access. */
export const GUEST_TEST_PLANS=Object.freeze({
 security:Object.freeze({cents:100,interval:null,firstCents:100}),
 unlocked:Object.freeze({cents:1099,interval:"month",firstCents:599}),
 pro:Object.freeze({cents:10000,interval:"year",firstCents:10000})
});
export function guestTestPreviewEnabled(env){
 return env.VERCEL_ENV==="preview"&&env.MEMBERSHIP_GUEST_TEST_ENABLED==="true";
}
export function guestTestKeyAllowed(env){
 return guestTestPreviewEnabled(env)&&/^(?:sk|rk)_test_[A-Za-z0-9]+$/.test(env.MEMBERSHIP_STRIPE_TEST_KEY||"");
}
export function guestTestPlan(value){
 return value==="security"||value==="unlocked"||value==="pro"?value:null;
}
export function guestTestSessionState(session,claimHash){
 const plan=guestTestPlan(session?.metadata?.plan);
 if(!session||!plan||session.livemode!==false||!/^cs_test_[A-Za-z0-9]+$/.test(session.id||"")||
  !/^[0-9a-f]{64}$/.test(claimHash||"")||session.metadata?.guest_payment_diagnostic!=="v1"||
  session.metadata?.browser_claim!==claimHash||session.metadata?.membership_checkout!=null||
  session.currency!=="usd"||session.amount_total!==GUEST_TEST_PLANS[plan].firstCents||
  session.mode!==(plan==="security"?"payment":"subscription"))return null;
 const state=session.status==="expired"?"expired":session.status==="complete"&&session.payment_status==="paid"?"paid":"pending";
 return {state,plan,amountCents:session.amount_total,testMode:true};
}

/** Payment and account ownership are independent. This describes ONLY the Stripe test ledger. */
export function guestTestReceiptLink(session,proof={}){
 const receipt=guestTestSessionState(session,session?.metadata?.browser_claim);
 if(!receipt)return null;
 const id=typeof proof.accountFingerprint==="string"&&/^[0-9a-f]{64}$/.test(proof.accountFingerprint)?proof.accountFingerprint:null;
 const linked=session.metadata.guest_test_account||null;
 const email=typeof proof.verifiedEmail==="string"?proof.verifiedEmail.trim().toLowerCase():"";
 const receiptEmail=typeof session.customer_details?.email==="string"?session.customer_details.email.trim().toLowerCase():"";
 const authorized=Boolean(id&&linked===id)||proof.claimHash===session.metadata.browser_claim||
  proof.recoveryMatches===true||Boolean(id&&email&&receiptEmail===email);
 if(!authorized)return null;
 const conflict=Boolean(linked&&linked!==id);
 const expectedAccess=receipt.plan==="security"?"lifetime":"unlimited";
 const confirmed=Boolean(id&&linked===id&&session.metadata.guest_test_access===expectedAccess);
 return {...receipt,linked:confirmed,conflict,canLink:Boolean(id&&!linked&&receipt.state==="paid"),access:confirmed&&receipt.state==="paid"?expectedAccess:null};
}
