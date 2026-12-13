import test from "node:test";
import assert from "node:assert/strict";
import {PULSE_TOPICS,pulseDraftFromCommand,pulseEntityFromSearch,pulseTags,pulseBody,pulseTitle,pulseExcerpt,pulseGradient,pulseCommand,rankPulse} from "../app/lib/pulse.ts";
test("taxonomy: multi-label and fallback",()=>{assert.ok(PULSE_TOPICS.length>=20);assert.deepEqual(pulseTags("Qur’an verse about elephants and space"),["quran","animals","space"]);assert.deepEqual(pulseTags("hello"),["daily-life"]);assert.ok(pulseTags("Fiqh for women and family").includes("fiqh"));assert.equal(pulseGradient("space"),pulseGradient("space"))});
test("title stays readable to existing post clients",()=>{const p=pulseBody("Elephants","How do elephants communicate?");assert.equal(pulseTitle(p),"Elephants");assert.equal(pulseExcerpt(p),"How do elephants communicate?")});
test("explicit HudHud commands route; never publish",()=>{assert.equal(pulseCommand("HudHud, can we go to Pulse?"),"/pulse");assert.equal(pulseCommand("HudHud, can you open PuLsE?"),"/pulse");assert.equal(pulseCommand("create a new Pulse topic"),"/pulse?compose=1");assert.equal(pulseCommand("show me the latest Pulse post from Amina"),"/pulse?latest=1&author=Amina");assert.equal(pulseCommand("what is my pulse?"),null);assert.equal(pulseCommand("send a private message"),null)});
test("personalized ranking differs by explicit topic",()=>{const common={author_id:"x",author_name:"x",author_handle:"",created_at:"2026-12-13T12:00:00Z",media_url:null,media_type:null};const rows=[{...common,id:"a",body:"Elephants"},{...common,id:"b",body:"Space and stars"}];assert.equal(rankPulse(rows,["space"],[],[],Date.parse(common.created_at))[0].id,"b");assert.equal(rankPulse(rows,["animals"],[],[],Date.parse(common.created_at))[0].id,"a")});

test("private draft handoff and individual prophet aliases",()=>{assert.deepEqual(pulseDraftFromCommand("Create a new Pulse topic about elephants with an image of an elephant"),{title:"elephants",body:"",imagePrompt:"an elephant"});assert.equal(pulseDraftFromCommand("show me the latest pulse post"),null);assert.equal(pulseEntityFromSearch("Prophet Musa")?.[0],"musa");assert.equal(pulseEntityFromSearch("Moses")?.[0],"musa")});

import {interactionSourceForPath,resolveInteractionSource} from "../app/lib/social-interaction-source.ts";
test("post interaction attribution is separate from the target post type",()=>{
 for(const [path,source] of [["/pulse","pulse"],["/profile/alice","profile"],["/posts/story/abc","community"],["/community","community"],["/search","home"],["/hudhud","hudhud"],["/messages","unknown"],["/pulse-other","unknown"]])assert.equal(interactionSourceForPath(path),source);
 const req=new Request("https://1muslim.live/api/ummah-post-engagement",{headers:{referer:"https://1muslim.live/profile?private=ignored"}});
 assert.equal(resolveInteractionSource(req,undefined),"profile");
 assert.equal(resolveInteractionSource(req,"pulse"),"pulse");
 assert.equal(resolveInteractionSource(req,"unrecognized-source"),"profile");
 assert.equal(resolveInteractionSource(new Request("https://1muslim.live/api/ummah-comments",{headers:{referer:"https://other.example/pulse"}}),undefined),"unknown");
 assert.equal(resolveInteractionSource(new Request("https://1muslim.live/api/ummah-comments"),undefined),"unknown");
});
