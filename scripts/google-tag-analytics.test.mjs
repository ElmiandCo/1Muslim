import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {GOOGLE_TAG_MANAGER_ID,publicAnalyticsPage,consentState,readAnalyticsChoice} from "../app/lib/google-tag-analytics.ts";

test("the approved container replaces the old direct Google tag",()=>{
 const layout=readFileSync(new URL("../app/layout.tsx",import.meta.url),"utf8");
 const component=readFileSync(new URL("../app/components/GoogleTagAnalytics.tsx",import.meta.url),"utf8");
 assert.equal(GOOGLE_TAG_MANAGER_ID,"GTM-5TSQ8DGT");
 assert.equal((layout.match(/<GoogleTagAnalytics \/>/g)||[]).length,1);
 assert.doesNotMatch(layout,/G-DSLVB0HSGV|googletagmanager\.com\/gtag\/js/);
 assert.match(component,/https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=/);
 assert.match(component,/if\(!allowed\)/);
 assert.match(component,/__oneMuslimTagLoaded/);
 assert.doesNotMatch(component,/<noscript|<iframe/);
});

test("public visits have fixed canonical URLs and never contain a user-provided query or identifier",()=>{
 assert.deepEqual(publicAnalyticsPage("/search"),{event:"one_muslim_page_view",page_location:"https://1muslim.live/",page_title:"Home",page_referrer:""});
 assert.equal(publicAnalyticsPage("/about")?.page_title,"About");
 for(const path of ["/messages","/profile","/profile/123","/hudhud","/deepwatch","/qibla","/admin","/auth","/settings","/membership","/api","/onboarding","/features/private","/constructor"]){
  assert.equal(publicAnalyticsPage(path),null,path);
 }
 for(const query of ["?q=private","?code=secret","?kids=1"]){
  assert.equal(publicAnalyticsPage("/search",query),null);
 }
 assert.equal(publicAnalyticsPage("/","","#private"),null);
});

test("ad storage and personalized advertising remain denied even after adult analytics opt-in",()=>{
 assert.deepEqual(consentState(true),{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
 assert.equal(consentState(false).analytics_storage,"denied");
 assert.equal(readAnalyticsChoice(),"unset");
});
