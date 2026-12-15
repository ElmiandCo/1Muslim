import test from "node:test";
import assert from "node:assert/strict";
import {hudHudIndependentVisualTrack,hudHudNarrationSections} from "../app/lib/hudhud-independent-presentation-tracks.ts";
test("five numbered text passages do not become five visual assets",()=>{
 const scenes=Array.from({length:5},(_,i)=>({kind:"passage",narration:"Point "+i}));
 const entries=scenes.map((s,sceneIndex)=>({kind:"passage",sceneIndex,src:null,title:s.narration}));
 assert.deepEqual(hudHudIndependentVisualTrack(entries,scenes,"Actual answer").map(x=>x.kind),["text"]);
 const photo=(sceneIndex,src)=>({kind:"image",sceneIndex,src,title:"Sourced photograph"});
 const images=[photo(0,"https://images.example.org/a.jpg"),photo(0,"https://images.example.org/b.jpg"),photo(1,"https://images.example.org/a.jpg?width=600"),photo(2,"https://images.example.org/c.jpg"),photo(3,"javascript:alert(1)")];
 const track=hudHudIndependentVisualTrack([...entries,...images],scenes,"Actual answer");
 assert.deepEqual(track.map(x=>x.kind),["photo","photo","photo","text"]);
 assert.deepEqual(track.map(x=>x.sceneIndex),[0,0,2,0]);
});
test("result cards represent returned safe destinations, not imaginary connector execution",()=>{
 const scenes=[{kind:"results",narration:"Results",matches:[{kind:"app",id:"a",title:"Quran",href:"/quran"},{kind:"web",id:"b",title:"Source",href:"https://example.org/item"},{kind:"connector",id:"c",title:"Unsafe",href:"javascript:alert(1)"}]}];
 assert.deepEqual(hudHudIndependentVisualTrack([],scenes,"").map(x=>x.kind),["app","result"]);
});
test("all explanation text, including unscripted gaps, stays in source order",()=>{
 const answer="Intro.\n1. First point.\nExtra detail.\n2. Second point.\nConclusion.";
 const first="1. First point.",second="2. Second point.";
 const part=text=>({kind:"passage",narration:text,range:{start:answer.indexOf(text),end:answer.indexOf(text)+text.length}});
 const scenes=[{kind:"image",narration:"Opening"},part(first),part(second)];
 const sections=hudHudNarrationSections(answer,scenes);
 assert.equal(sections.map(x=>x.text).join(""),answer);
 assert.deepEqual(sections.map(x=>x.sceneIndex),[1,2]);
 assert.equal(sections[0].spokenStart,answer.indexOf(first));
 assert.equal(sections[1].spokenEnd,answer.indexOf(second)+second.length);
 assert.equal(hudHudNarrationSections(answer,[{kind:"answer",narration:"not in source"}])[0].sceneIndex,-1);
});

// Owner regression: browsing must not permanently detach narration, and a
// selected paragraph seeks the existing scene instead of generating again.
test("narration review returns to the current spoken section after two seconds",async()=>{
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../app/search/HudHudPresentationTracks.tsx",import.meta.url),"utf8");
 assert.match(ui,/setTimeout\(\(\)=>\{returnTimer\.current=null;setFollowing\(true\)\},2000\)/);
 assert.match(ui,/clearReturn\(\);setFollowing\(true\);onReview\?\.\(\);onPlay\(index\)/);
 assert.match(ui,/onClick=\{\(\)=>\{if\(!window\.getSelection\(\)\?\.toString\(\)\)playSection\(section\.sceneIndex\)\}\}/);
});

test("layered incoming images remain concealed until ready, including reduced motion and slow displays",async()=>{
 const {readFileSync}=await import("node:fs");
 const css=readFileSync(new URL("../app/components/hudhud-layered-presentation.css",import.meta.url),"utf8");
 assert.match(css,/\.hldPhotoCrossfade \.hldPhotoCurrent\[data-ready="true"\]\{opacity:1\}/);
 assert.match(css,/\.hldPhotoCrossfade \.hldPhotoCurrent:not\(\[data-ready="true"\]\)\{\s*opacity:0!important;visibility:hidden;transition:none!important;\s*\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\),\(update:slow\)\{\s*\.hldPhotoCrossfade \.hldPhotoCurrent\{transition:none!important\}/);
 assert.doesNotMatch(css,/\.hldPhotoCrossfade \.hldPhotoCurrent\{transition:none!important;opacity:1\}/);
});
