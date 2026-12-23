import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const layout=read("app/layout.tsx");
const search=read("app/search/layout.tsx");
const manifest=read("app/manifest.ts");
const checkout=read("app/api/stripe/checkout/route.ts");

test("root HTML and social metadata consistently describe 1Muslim.Live as a HudHud-powered AI app",()=>{
 assert.match(layout,/title: "1Muslim\.Live \| Muslim Social Media with HudHud Voice AI"/);
 assert.match(layout,/applicationName: "1Muslim\.Live — HudHud AI"/);
 assert.match(layout,/Muslim social media platform with HudHud AI/);
 assert.match(layout,/keywords: \["1Muslim\.Live"/);
 assert.match(layout,/openGraph: \{/);
 assert.match(layout,/openGraph: \{[^}]*Muslim Social Media with HudHud Voice AI/);
 assert.match(layout,/twitter: \{/);
 assert.match(layout,/twitter: \{[^}]*Muslim Social Media with HudHud Voice AI/);
 assert.match(layout,/Qur’an learning/);
 assert.match(layout,/DeepWatch/);
});

test("Search Home and installed app metadata describe real HudHud search, not an obsolete quota",()=>{
 assert.match(search,/const title = "HudHud AI \| Voice Search & Muslim Social Media on 1Muslim\.Live"/);
 assert.match(search,/Talk to HudHud, the AI assistant for Muslims/);
 assert.match(search,/openGraph: \{ title, description/);
 assert.match(search,/twitter: \{ card: "summary", title, description/);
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
