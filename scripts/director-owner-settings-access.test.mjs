import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Director authority only trusts two confirmed Supabase Auth email identities",()=>{
 const source=read("lib/server/hudhud-director-auth.ts");
 assert.match(source,/hudhudbyelmi@gmail\.com/);
 assert.match(source,/elmiandco@gmail\.com/);
 assert.match(source,/new Set\(\["hudhudbyelmi@gmail\.com","elmiandco@gmail\.com"\]\)/);
 assert.match(source,/db\.auth\.admin\.getUserById\(userId\)/);
 assert.match(source,/user\.email_confirmed_at/);
 assert.match(source,/user\.is_anonymous/);
 assert.match(source,/isApprovedHudHudDirectorEmail\(user\.email\)/);
 assert.match(source,/canAccessDirector/);
 assert.match(source,/admin_users/);
 assert.match(source,/isOwner:Boolean\(root.data\?\.user_id\)/);
 assert.doesNotMatch(source,/isOwner:true/);
 assert.doesNotMatch(source,/user_metadata\?\.is_admin|app_metadata\?\.role/);
});

test("Director access fails closed on both server-rendered page and API",()=>{
 const layout=read("app/admin/hudhud-director/layout.tsx");
 const api=read("app/api/admin/hudhud-director/route.ts");
 assert.match(layout,/getHudHudAccountAuthority\(user\.id\)/);
 assert.match(layout,/if\(!authorized\)notFound\(\)/);
 assert.match(layout,/authorized=authority\.canAccessDirector/);
 assert.match(layout,/if\(error\|\|!user\|\|user\.is_anonymous\)redirect/);
 assert.match(api,/if\(!canAccessDirector\)return fail\("Director access is restricted",403\)/);
 assert.match(api,/if\(mode!=="director"\)/);
 assert.match(api,/validAdminGate/);
 assert.match(api,/isApprovedHudHudDirectorEmail\(email\)/);
 assert.match(api,/!found\.email_confirmed_at/);
 assert.match(api,/action==="publish"/);
 assert.match(api,/expectedRevision/);
});

test("Account settings support private birthday and repeatable gender changes",()=>{
 const source=read("app/settings/MemberPersonalBillingSettings.tsx");
 const settings=read("app/settings/SettingsContent.tsx");
 assert.match(source,/type="date"/);
 assert.match(source,/db\.auth\.updateUser\(\{data:\{date_of_birth:birthDate\|\|null\}\}\)/);
 assert.match(source,/\.from\("profiles"\)\.update\(\{gender:gender\|\|null\}\)\.eq\("id",user\.id\)/);
 assert.match(source,/Gender preference saved\. You can change it again whenever you wish/);
 assert.doesNotMatch(source,/profiles"\)\.update\(\{[^}]*date_of_birth/);
 assert.doesNotMatch(source,/localStorage/);
 assert.match(settings,/<MemberPersonalBillingSettings\s*\/>/);
});

test("Billing stays in Stripe's hosted portal without collecting cards or charging",()=>{
 const source=read("app/settings/MemberPersonalBillingSettings.tsx");
 const route=read("app/api/stripe/portal/route.ts");
 assert.match(source,/fetch\("\/api\/stripe\/portal"/);
 assert.match(source,/\(\^\|\\\.\)stripe\\\.com\$/);
 assert.match(source,/Add another card|add another card/);
 assert.match(source,/primary payment method/);
 assert.doesNotMatch(source,/card_number|cardNumber|cardCvc|cvc:|paymentIntents\.create/);
 assert.match(route,/stripe\(\)\.billingPortal\.sessions\.create/);
 assert.match(route,/authenticatedUser\(\)/);
 assert.match(route,/stripe_customer_id/);
});
