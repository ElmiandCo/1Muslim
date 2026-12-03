import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const layout=read("app/layout.tsx");
const search=read("app/search/layout.tsx");
const manifest=read("app/manifest.ts");
const checkout=read("app/api/stripe/checkout/route.ts");

test("root HTML and social metadata consistently describe 1Muslim.Live as a HudHud-powered AI app",()=>{
 assert.match(layout,/title: "1Muslim\.Live — HudHud AI Muslim App/);
 assert.match(layout,/applicationName: "1Muslim\.Live — HudHud AI"/);
 assert.match(layout,/AI-powered Muslim app built around HudHud/);
 assert.match(layout,/keywords: \["1Muslim\.Live"/);
 assert.match(layout,/openGraph: \{/);
 assert.match(layout,/An AI-Powered Muslim App with HudHud/);
 assert.match(layout,/twitter: \{/);
 assert.match(layout,/1Muslim\.Live — HudHud AI Muslim App/);
 assert.match(layout,/Qur’an learning/);
 assert.match(layout,/DeepWatch/);
});

test("Search Home and installed app metadata describe real HudHud search, not an obsolete quota",()=>{
 assert.match(search,/title:"1Muslim\.Live AI Search \| Ask HudHud/);
 assert.match(search,/AI-powered Muslim app/);
 assert.match(search,/openGraph:/);
 assert.match(search,/twitter:/);
 assert.doesNotMatch(search,/three free conversational replies/i);
 assert.match(manifest,/"name": "1Muslim\.Live — HudHud AI App"/);
 assert.match(manifest,/"description": "AI-powered Muslim app with HudHud AI search/);
 assert.match(manifest,/"display": "standalone"/);
});

test("old $3.99 checkout cannot charge new users; website metadata never forces purchases",()=>{
 assert.match(checkout,/Legacy \$3\.99 checkout is retired/);
 assert.match(checkout,/status:410/);
 assert.doesNotMatch(checkout,/checkout\.sessions\.create|price\.unit_amount/);
 assert.doesNotMatch(layout,/redirect\(|paywall|window\.location|fetch\(/);
 assert.doesNotMatch(search,/redirect\(|paywall|window\.location|fetch\(/);
 assert.doesNotMatch(manifest,/paywall|checkout/i);
});
