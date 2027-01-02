import {sentenceSubject,matchesContext} from "../app/lib/hudhud-visual-training.ts";
import {hudHudFamilyPhotoMetadataAllowed} from "../app/lib/hudhud-family-visual-safety.ts";
import {parseBravePhotos} from "../lib/server/brave-image-results.ts";
import {hudHudPhotoReservedForOtherScene,hudHudImageResponseMatches,hudHudSharedPhotoMatchesPresentation} from "../app/lib/hudhud-spoken-photo-sync.ts";
import {hudHudPhotoAssetKey,buildHudHudFilmstrip,interleaveHudHudProviderPhotos,excludeHudHudRankedProviderPhotos} from "../app/lib/hudhud-smart-photo-filmstrip.ts";
import {hudHudVisualFacetQueries,hudHudVisualFacetForSubject} from "../app/lib/hudhud-visual-facets.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {
 hudHudVisualKeywordCues,hudHudKeywordImageTopics
} from "../app/lib/hudhud-visual-keyword-timeline.ts";
import {HUDHUD_PUBLIC_PHOTO_TOPICS,hudHudPublicBeatFocus,hudHudPublicTopicsInAnswer} from "../app/lib/hudhud-public-scene-topics.ts";

test("Commas and conjunctions trigger only distinct meaningful places",()=>{
 const narration="New York, California, and Texas each has different landmarks.";
 const cues=hudHudVisualKeywordCues("Tell me about these US places",narration);
 assert.deepEqual(cues.map(x=>x.spoken),["New York","California","Texas"]);
 assert.deepEqual(cues.map(x=>x.query),[
  "Statue of Liberty New York","Hollywood Sign California","Texas state map"
 ]);
 assert.ok(cues.every(x=>narration.slice(x.start,x.end)===x.spoken));
 assert.ok(!cues.some(x=>/^(?:and|the|because)$/i.test(x.spoken)));
 assert.deepEqual(hudHudKeywordImageTopics("Tell me about places",narration),cues.map(x=>x.query));
});

test("Each named place is a distinct, tightly verified visual beat",()=>{
 const topics=HUDHUD_PUBLIC_PHOTO_TOPICS.filter(x=>[
  "new-york-landmark","california-landmark","texas-map"
 ].includes(x.id));
 assert.equal(topics.length,3);
 for(const [cue,photo,wrong] of [
  ["New York","Statue of Liberty view from ferry","New York Giants football stadium"],
  ["California","Hollywood Sign above the hills","California sushi rolls"],
  ["Texas","Texas state outline map","Texas Instruments electronics"]
 ]){
  const beat=hudHudPublicBeatFocus(cue);
  assert.ok(beat,cue+" should plan a photo beat");
  assert.equal(beat.caption.test(photo),true,photo);
  assert.equal(beat.caption.test(wrong),false,wrong);
 }
 assert.deepEqual(hudHudPublicTopicsInAnswer("New York, California and Texas")
  .map(x=>x.id),["new-york-landmark","california-landmark","texas-map"]);
});

test("A brand, sport or sushi item does not become a false regional photo",()=>{
 const answer="The New York Giants played the California roll challenge with Texas Instruments.";
 assert.deepEqual(hudHudVisualKeywordCues("What happened in sports and science?",answer),[]);
});

test("Specific landmarks and animals preserve exact contiguous word anchors",()=>{
 const text="The Statue of Liberty stands in New York. Cheetahs run quickly; hyenas do not.";
 const cues=hudHudVisualKeywordCues("Show me the geography and wildlife",text);
 assert.ok(cues.some(x=>x.kind==="landmark"&&x.spoken==="Statue of Liberty"));
 assert.ok(cues.some(x=>x.query==="cheetah wildlife"));
 assert.ok(cues.some(x=>x.query==="hyena wildlife"));
 assert.ok(!cues.some(x=>x.spoken==="do"||x.spoken==="not"));
 for(const cue of cues)assert.equal(text.slice(cue.start,cue.end),cue.spoken);
});

test("No-image, scripture-only, and sensitive queries do not create provider cues",()=>{
 const answer="New York, California and Texas. Cheetahs, lions and bears.";
 for(const question of [
  "No images please","Text-only summary","Without pictures",
  "What is my private address in New York?", "Read my bank account details",
  "Quote a Qur'an verse about patience"
 ])assert.deepEqual(hudHudVisualKeywordCues(question,answer),[],question);
 assert.deepEqual(hudHudVisualKeywordCues("Places","",20),[]);
 assert.deepEqual(hudHudVisualKeywordCues("Places",answer,0),[]);
});

test("Visual program is bounded: no artificial narration timestamps or extra slides",()=>{
 const sample=Array.from({length:50},(_,i)=>i%3===0?"New York":i%3===1?"Texas":"California").join(". ");
 const cues=hudHudVisualKeywordCues("Places",sample,1000);
 assert.ok(cues.length<=20);
 assert.ok(cues.every(x=>typeof x.start==="number"&&typeof x.end==="number"&&!Object.hasOwn(x,"timeMs")));
 const source=readFileSync(new URL("../app/lib/hudhud-media-director.ts",import.meta.url),"utf8");
 assert.match(source,/hudHudVisualKeywordCues\(question,answer,20\)/);
 assert.match(source,/keywordTopics/);
 assert.match(source,/\.\.\.original,\.\.\.openTopics\.slice\(0,1\),\.\.\.keywordTopics,\.\.\.openTopics\.slice\(1\),\.\.\.publicTopics/);
 assert.match(source,/hudHudOpenPhotoTopics\(question,answer\)/);
 assert.match(source,/noImages\|\|exactVerse\|\|privateInfo/);
});

test("Explicit scene headings prevent incidental public nouns from hijacking their visual cue",()=>{
 const answer="1. Planning Salah: Stop for prayers during a family road trip.\n2. Halal Food: Eat together before visiting the mosque.\n3. Mountains: The trail passes through forests and deserts.\n4. Solar panels: Solar power may be used near mountains.";
 const question="Explain family travel and renewable energy";
 const cues=hudHudVisualKeywordCues(question,answer);
 const queries=cues.map(c=>c.query);
 assert.deepEqual(queries,["Muslim salah prayer mosque","halal food meals picnic","mountain nature landscape","solar panels renewable energy"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 const comparison="1. Mountains and deserts: Compare landscapes.";
 assert.ok(hudHudVisualKeywordCues("Explain landscapes",comparison).some(c=>c.query==="desert dunes landscape"));
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
});

test("Compound topic labels own the beat; actual comparisons stay unlocked",()=>{
 const answer="1. Entertainment and Learning: Read books while passing mountains.\n2. Planning Salah: Stop during a family road trip.";
 const cues=hudHudVisualKeywordCues("Explain family travel activities",answer);
 assert.deepEqual(cues.map(c=>c.query),["family children educational activities books games","Muslim salah prayer mosque"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 const comparison="Mountains & forests: Compare the landscapes.";
 assert.ok(hudHudVisualKeywordCues("Explain landscapes",comparison).some(c=>c.query==="forest trees nature landscape"));
 const unrecognized="Mountains and skiing: See the glaciers.";
 assert.ok(hudHudVisualKeywordCues("Explain outdoor activities",unrecognized).some(c=>c.query==="glacier ice nature"));
});

test("Marked scene headings own their wrapped paragraph, not the next heading or paragraph",()=>{
 const answer="## Planning Salah\n\nStop during a family road trip.\nContinue past mountains.\n\n"+
  "2. **Halal Food**\nPack food before crossing deserts.\n"+
  "3. Entertainment and Learning: Read books.\nTravel past forests.\n"+
  "4. **Family Bonding**\nSpend time together near oceans.\n\n"+
  "Glaciers are another subject.";
 const question="Explain family travel and outdoor activities";
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),["Muslim salah prayer mosque","halal food meals picnic",
  "family children educational activities books games","family bonding together outdoor picnic activities","glacier ice nature"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 const comparison="## Mountains and forests\nCompare the landscapes near deserts.";
 assert.ok(hudHudVisualKeywordCues("Explain landscapes",comparison).some(c=>c.query==="desert dunes landscape"));
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
});


test("Plain numbered public headings protect their own narration and permit a short A-B-A return",()=>{
 const question="Explain family activities and travel";
 const answer="1. Planning Salah\nStop during a family road trip.\n2. Halal Food\nEat before crossing mountains.";
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),["Muslim salah prayer mosque","halal food meals picnic"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 const revisit="1. Planning Salah: Stop.\n2. Halal Food: Eat.\n3. Planning Salah: Pray.";
 assert.deepEqual(hudHudVisualKeywordCues(question,revisit).map(c=>c.query),["Muslim salah prayer mosque","halal food meals picnic","Muslim salah prayer mosque"]);
 assert.deepEqual(hudHudKeywordImageTopics(question,revisit),["Muslim salah prayer mosque","halal food meals picnic"]);
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
 assert.deepEqual(hudHudVisualKeywordCues(question,"Salah. Salah. Salah.").map(c=>c.query),["Muslim salah prayer mosque"]);
});


test("Unknown short numbered headings terminate the previous public topic window",()=>{
 const answer="1. Planning Salah\nStop during a family road trip.\n2. Travel Safety\nChoose a family road trip minivan and pack luggage.\n3. Halal Food\nPack snacks before driving.";
 const cues=hudHudVisualKeywordCues("Explain family activities and travel",answer);
 assert.deepEqual(cues.map(c=>c.query),["Muslim salah prayer mosque","family road trip minivan SUV luggage","halal food meals picnic"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.ok(cues[1].start>answer.indexOf("2. Travel Safety"));
 const bulletBody="1. Planning Salah\n- Stop during a family road trip.\n- Continue past mountains.";
 assert.deepEqual(hudHudVisualKeywordCues("Explain family travel",bulletBody).map(c=>c.query),["Muslim salah prayer mosque"]);
});

test("Incidental catalog topics cannot exhaust the search budget before actual narration anchors",()=>{
 const question="Explain family activities and travel";
 const answer="1. Planning Salah: Stop near mountains, forests, deserts, oceans, waterfalls, glaciers, birds, cats, dogs, elephants, giraffes and horses.\n"+
  "2. Halal Food: Pack meals.\n3. Entertainment and Learning: Read books.\n4. Family Bonding: Spend time together.";
 const {director}=hudHudMediaTestModules();
 const plan=director.planHudHudMedia(question,answer);
 const expected=["Muslim salah prayer mosque","halal food meals picnic","family children educational activities books games","family bonding together outdoor picnic activities"];
 assert.ok(plan.topics.length<=12);
 for(const query of expected){
  assert.ok(plan.keywordCues.some(c=>c.query===query),query+" missing speech anchor");
  assert.ok(plan.topics.includes(query),query+" missing from retrieval budget");
 }
 assert.ok(plan.topics.indexOf(expected[3])<plan.topics.indexOf("mountain nature landscape")||!plan.topics.includes("mountain nature landscape"));
 assert.equal(new Set(plan.topics).size,plan.topics.length);
 assert.deepEqual(director.planHudHudMedia("No images please",answer).topics,[]);
});


test("Repeated mentions inside one scene cannot consume the cue budget for later headings",()=>{
 const question="Explain family travel activities";
 const answer="1. Planning Salah: "+("Salah. "+"Continue with the itinerary and allow enough time to reach the next planned stop comfortably. ").repeat(5)+
  "\n2. Halal Food: Pack meals.\n3. Entertainment and Learning: Read books.\n4. Family Bonding: Spend time together.";
 const cues=hudHudVisualKeywordCues(question,answer,4);
 assert.deepEqual(cues.map(c=>c.query),["Muslim salah prayer mosque","halal food meals picnic",
  "family children educational activities books games","family bonding together outdoor picnic activities"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer,4),[]);
});


test("Open public segment queries normalize labels without corrupting exact narration anchors",async()=>{
 const {hudHudOpenNarrationPhotoCues}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const question="Tell me about octopuses";
 const answer="1. **The  camouflage:** Pattern changes.\n2. **Color-shifting skin:** Texture.\n3. Ink  defense - Safe retreat.\n4. A flexible body — Movement.";
 const cues=hudHudOpenNarrationPhotoCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),["octopuses camouflage","octopuses Color-shifting skin","octopuses Ink defense","octopuses flexible body"]);
 assert.deepEqual(cues.map(c=>c.spoken),["The  camouflage","Color-shifting skin","Ink  defense","A flexible body"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudOpenNarrationPhotoCues("No images please",answer),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,"1. My private account: Example."),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer,NaN),[]);
 assert.equal(hudHudOpenNarrationPhotoCues(question,answer,2).length,2);
});


test("Open public heading revisits preserve narration anchors without repeat retrieval",async()=>{
 const {hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const question="Tell me about octopuses";
 const answer="1. Camouflage: Hide.\n2. Ink defense: Escape.\n3. Camouflage: Hide again.";
 const queries=["octopuses Camouflage","octopuses Ink defense","octopuses Camouflage"];
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer).map(c=>c.query),queries);
 assert.deepEqual(hudHudOpenPhotoTopics(question,answer),["octopuses",...queries.slice(0,2)]);
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),queries);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),queries.slice(0,2));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer,0),[]);
 assert.deepEqual(hudHudKeywordImageTopics(question,answer,NaN),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,"1. Camouflage: Hide.\n2. Camouflage: Hide again.").map(c=>c.query),queries.slice(0,1));
});


test("Open public heading capitalization does not duplicate image retrieval on revisits",async()=>{
 const {hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const question="Tell me about octopuses";
 const answer="1. Camouflage: Hide.\n2. Ink defense: Escape.\n3. CAMOUFLAGE: Hide again.";
 const cues=hudHudOpenNarrationPhotoCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),["octopuses Camouflage","octopuses Ink defense","octopuses CAMOUFLAGE"]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudOpenPhotoTopics(question,answer),["octopuses","octopuses Camouflage","octopuses Ink defense"]);
 assert.deepEqual(hudHudOpenPhotoTopics("No images please",answer),[]);
});


test("Normalized open headings require both segment and overview caption evidence",()=>{
 const question="Tell me about octopuses";
 const answer="1. **The  camouflage:** Pattern changes.\n2. Ink  defense: Escape.";
 const cues=hudHudVisualKeywordCues(question,answer);
 const {spokenPhotos}=hudHudMediaTestModules();
 assert.deepEqual(cues.map(c=>c.openHeading),[
  {subject:"octopuses",heading:"camouflage"},{subject:"octopuses",heading:"Ink defense"}]);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus underwater portrait",cues[0]),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus camouflage on reef",cues[0]),true);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Lizard camouflage",cues[0]),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus camouflage on reef",cues[1]),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus ink defense",cues[1]),true);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus camouflage defense",cues[1]),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus ink",cues[1]),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus ink defenses",cues[1]),true);
 const colorCue={...cues[0],openHeading:{subject:"octopuses",heading:"color-shifting skin"}};
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus skin",colorCue),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Octopus color shifting skin",colorCue),true);
 const images=[{title:"Octopus camouflage on reef",imageUrl:"https://fixture.invalid/a.jpg"},
  {title:"Octopus ink defense",imageUrl:"https://fixture.invalid/b.jpg"}];
 assert.equal(spokenPhotos.hudHudPhotoForSpokenChar(question,answer,cues[1].start,images)?.photo.imageUrl,images[1].imageUrl);
 assert.equal(spokenPhotos.hudHudPhotoForSpokenChar(question,answer,cues[1].start,images.slice(0,1)),null);
});


test("Standalone Markdown public headings generate distinct narration anchors and reuse revisited retrieval",async()=>{
 const {hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const q="Tell me about octopuses";
 const answer="## Camouflage\nPattern changes.\n### **Ink defense** ###\nSafe retreat.\n## Color-shifting skin: Texture.\n## Camouflage\nHide again.";
 const headings=["Camouflage","Ink defense","Color-shifting skin","Camouflage"];
 const queries=headings.map(heading=>"octopuses "+heading);
 const cues=hudHudOpenNarrationPhotoCues(q,answer);
 assert.deepEqual(cues.map(c=>c.spoken),headings);
 assert.deepEqual(cues.map(c=>c.query),queries);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudOpenPhotoTopics(q,answer),["octopuses",...queries.slice(0,3)]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues("No images please",answer),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(q,"## My private account\nExample."),[]);
 assert.equal(hudHudOpenNarrationPhotoCues(q,answer,2).length,2);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(q,"Camouflage is useful.\nInk defense."),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(q,"## 1. Camouflage: Hide.").map(c=>c.query),queries.slice(0,1));
 const timeline=hudHudVisualKeywordCues(q,answer);
 assert.deepEqual(timeline.map(c=>c.query),queries);
 assert.ok(timeline.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(q,answer),queries.slice(0,3));
});


test("Distinct open-topic headings beat repeated incidental catalogue words within their own narration",()=>{
 const question="Tell me about octopuses";
 const answer="## Camouflage\nUnlike birds and cats, pattern changes hide the animal.\n## Ink defense\nBirds and cats are not the subject.\n## Color-shifting skin: Texture.\n## Camouflage\nHide again.";
 const expected=["octopuses Camouflage","octopuses Ink defense","octopuses Color-shifting skin","octopuses Camouflage"];
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),expected);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),expected.slice(0,3));
 assert.deepEqual(hudHudVisualKeywordCues(question,answer,2).map(c=>c.query),expected.slice(0,2));
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
 assert.deepEqual(hudHudVisualKeywordCues("Read my private account",answer),[]);
 assert.ok(hudHudVisualKeywordCues(question,answer+"\n\nGlaciers are another subject.").some(c=>c.query==="glacier ice nature"));
});


test("Family travel source captions reject sports-car aliases and plurals",()=>{
 const topic=hudHudPublicBeatFocus("what about Muslim family road trip car");
 assert.equal(topic?.id,"family-road-trip");
 for(const [caption,expected] of [
 [
  "Family road trip with sports cars",
  false
 ],
 [
  "Family road trip in sports-car",
  false
 ],
 [
  "Family road trip with supercars",
  false
 ],
 [
  "Family road trip with race cars",
  false
 ],
 [
  "Family road trip with sportscar",
  false
 ],
 [
  "Family road trip with two-seaters",
  false
 ],
 [
  "Family road trip with 2-seater car",
  false
 ],
 [
  "Family road trip in a coupe",
  false
 ],
 [
  "Family road trip with minivan and luggage",
  true
 ],
 [
  "Family SUV loaded for camping",
  true
 ],
 [
  "Family car with luggage",
  true
 ],
 [
  "Road trip with family in a van",
  true
 ],
 [
  "Sports car on city road",
  false
 ]
]){
  assert.equal(topic.caption.test(caption),expected,caption);
 }
});

test("Explicit habitat headings keep incidental animals from hijacking scene photo selection",()=>{
 const cases=[
  [
    "1. Mountains: Birds fly above the valley.",
    "mountains",
    "Mountain landscape",
    "Bird portrait"
  ],
  [
    "## Forests\nTigers live among the trees.",
    "forests",
    "Forest landscape",
    "Tiger portrait"
  ],
  [
    "3. Oceans: Dolphins travel in groups.",
    "oceans",
    "Ocean coastline",
    "Dolphin portrait"
  ],
  [
    "**Deserts**\nCamels travel in dry areas.",
    "deserts",
    "Desert dunes",
    "Camel portrait"
  ],
  [
    "Forests are home to birds.",
    "birds",
    null,
    null
  ],
  [
    "Mountain lions live in forests.",
    "lions",
    null,
    null
  ],
  [
    "Mountains and forests: Birds fly overhead.",
    "birds",
    null,
    null
  ],
  [
    "Mountains and skiing: Birds fly overhead.",
    "birds",
    null,
    null
  ],
  [
    "1. Planning Salah: Stop during a family road trip.",
    "salah-prayer",
    null,
    null
  ]
];
 for(const [passage,id,yes,no] of cases){
  const topic=hudHudPublicBeatFocus(passage);
  assert.equal(topic?.id,id,passage);
  if(yes){
   assert.equal(topic.caption.test(yes),true,yes);
   assert.equal(topic.caption.test(no),false,no);
  }
 }
});

test("Bold-only public section headings create exact scene anchors, not inline emphasis",async()=>{
 const {hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const question="Tell me about octopuses";
 const answer="**Camouflage**\nPattern changes.\n  **Ink defense**  \nSafe retreat.\n**Color-shifting skin**\nTexture.\n**Camouflage**\nHide again.";
 const expected=["octopuses Camouflage","octopuses Ink defense","octopuses Color-shifting skin","octopuses Camouflage"];
 const cues=hudHudOpenNarrationPhotoCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),expected);
 assert.deepEqual(cues.map(c=>answer.slice(c.start,c.end)),["Camouflage","Ink defense","Color-shifting skin","Camouflage"]);
 assert.deepEqual(hudHudOpenPhotoTopics(question,answer),["octopuses",...expected.slice(0,3)]);
 const timeline=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(timeline.map(c=>c.query),expected);
 assert.ok(timeline.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),expected.slice(0,3));
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,"**Camouflage** is useful.\nA **bold phrase** occurs in prose."),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,"**My private account**\nExample."),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues("No images please",answer),[]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer,2).map(c=>c.query),expected.slice(0,2));
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,"## 1. Camouflage: Hide.\n2. **Ink defense:** Escape.").map(c=>c.query),expected.slice(0,2));
});


test("Mixed known and open headings retain each distinct narration scene",()=>{
 const question="Tell me about octopuses";
 const answer="## Camouflage\nUnlike birds and cats, patterns hide the animal.\n## Oceans\nDolphins are nearby.\n## Ink defense\nBirds are not the subject.\n## Camouflage\nHide again.";
 const expected=["octopuses Camouflage","ocean marine nature","octopuses Ink defense","octopuses Camouflage"];
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),expected);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),expected.slice(0,3));
 assert.deepEqual(hudHudVisualKeywordCues(question,answer,2).map(c=>c.query),expected.slice(0,2));
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
 assert.deepEqual(hudHudVisualKeywordCues("My private account",answer),[]);
});

test("Public what-about followups derive the actual subject without leaking private or unresolved references",async()=>{
 const {hudHudOpenPublicPhotoSubject,hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const question="what about octopuses";
 const answer="## Camouflage\nHide.\n## Ink defense\nEscape.\n## Camouflage\nHide again.";
 const expected=["octopuses Camouflage","octopuses Ink defense","octopuses Camouflage"];
 assert.equal(hudHudOpenPublicPhotoSubject("what about Muslim family road trip car"),"Muslim family road trip car");
 assert.equal(hudHudOpenPublicPhotoSubject("HudHud, what about sea turtles?"),"sea turtles");
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer).map(c=>c.query),expected);
 assert.deepEqual(hudHudVisualKeywordCues(question,answer).map(c=>c.query),expected);
 assert.ok(hudHudOpenNarrationPhotoCues(question,answer).every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudOpenPhotoTopics(question,answer),["octopuses",...expected.slice(0,2)]);
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer,2).map(c=>c.query),expected.slice(0,2));
 for(const q of ["what about","what about that","what about my family","what about account passwords","what about no images","what about prophet Moses"]){
  assert.equal(hudHudOpenPublicPhotoSubject(q),null,q);
  assert.deepEqual(hudHudOpenNarrationPhotoCues(q,answer),[],q);
 }
 assert.equal(hudHudOpenPublicPhotoSubject("what is a microscope?"),"microscope");
 assert.equal(hudHudOpenPublicPhotoSubject("octopuses"),"octopuses");
});

test("Long public scene keys retain distinguishing suffixes without clipping or bypassing opt-outs",async()=>{
 const {hudHudOpenPublicPhotoSubject,hudHudOpenNarrationPhotoCues,hudHudOpenPhotoTopics}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const subject="renewable energy manufacturing infrastructure systems";
 const headings=["International industrial technology planning","International industrial technology installation","International industrial technology planning"];
 const question="Tell me about "+subject;
 const answer=headings.map(h=>"## "+h+"\nDetails.").join("\n");
 const queries=headings.map(h=>subject+" "+h);
 const cues=hudHudOpenNarrationPhotoCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),queries);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudOpenPhotoTopics(question,answer),[subject,...queries.slice(0,2)]);
 const longSubject="international renewable manufacturing infrastructure technology";
 const longHeading="Intercontinental industrial transportation infrastructure planning";
 assert.ok(longSubject.length<=67&&longHeading.length<=67&&longSubject.length+longHeading.length+1>120);
 assert.deepEqual(hudHudOpenNarrationPhotoCues("Tell me about "+longSubject,"## "+longHeading+"\nDetails."),[]);
 for(const suffix of ["no images","my private account"]){
  const longQuestion="Tell me about octopuses"+" ".repeat(250)+suffix;
  assert.equal(hudHudOpenPublicPhotoSubject(longQuestion),null);
  assert.deepEqual(hudHudOpenNarrationPhotoCues(longQuestion,answer),[]);
 }
 assert.equal(hudHudOpenPublicPhotoSubject("What about octopuses?"),"octopuses");
 assert.deepEqual(hudHudOpenNarrationPhotoCues("No images please",answer),[]);
});

test("One open heading and one known heading retain both exact scene cues",()=>{
 const question="Tell me about octopuses";
 const answer="## Camouflage\nUnlike birds and cats, patterns hide the animal.\n## Oceans\nDolphins are nearby.";
 const expected=["octopuses Camouflage","ocean marine nature"];
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),expected);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),expected);
 assert.deepEqual(hudHudVisualKeywordCues(question,answer,1).map(c=>c.query),expected.slice(0,1));
 // A standalone unknown heading is not sufficient to suppress genuine
 // independently narrated catalogue subjects.
 const ordinary="## Camouflage\nBirds fly. Cats walk.";
 assert.deepEqual(hudHudVisualKeywordCues(question,ordinary).map(c=>c.query),["birds wildlife photography","domestic cat animal"]);
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
});


test("A single open heading is protected when the known heading is excluded by the open parser",async()=>{
 const {hudHudOpenNarrationPhotoCues}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const question="Tell me about octopuses";
 const answer="## Camouflage\nUnlike birds and cats, patterns hide the animal.\n## How oceans work\nDolphins are nearby.";
 const expected=["octopuses Camouflage","ocean marine nature"];
 assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer).map(c=>c.query),expected.slice(0,1));
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),expected);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),expected);
 assert.deepEqual(hudHudVisualKeywordCues(question,answer,1).map(c=>c.query),expected.slice(0,1));
 assert.deepEqual(hudHudVisualKeywordCues(question,"## Camouflage\nBirds fly. Cats walk.").map(c=>c.query),["birds wildlife photography","domestic cat animal"]);
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
});


test("Bounded presentation retrieval reserves explicit cues before incidental models and dedupes cache identities",()=>{
 const {director}=hudHudMediaTestModules();
 const opening="family road trip minivan SUV luggage";
 const cues=["Muslim salah prayer mosque","halal food meals picnic","family children educational activities books games","family bonding together outdoor picnic activities"];
 const incidental=Array.from({length:11},(_,i)=>"Incidental model "+i);
 const pick=director.hudHudBoundedPresentationTopics;
 const crowded=pick([opening,...incidental],[],[opening.toUpperCase(),...cues],[" HALAL  FOOD MEALS PICNIC ","other scene"]);
 assert.equal(crowded.length,12);
 assert.deepEqual(crowded.slice(0,5),[opening,...cues]);
 assert.equal(new Set(crowded.map(x=>x.trim().replace(/\s+/g," ").toLowerCase())).size,12);
 assert.deepEqual(pick([opening,"Toyota Sienna"],[],[...cues],[]),[opening,"Toyota Sienna",...cues]);
 assert.deepEqual(pick([],["Octopuses","octopuses Camouflage"],["OCTOPUSES CAMOUFLAGE"],[]),["Octopuses","OCTOPUSES CAMOUFLAGE"]);
 assert.deepEqual(pick([],[],[],[]),[]);
});


test("Incidental exact vehicle models cannot replace catalogue-owned narration scenes",()=>{
 const question="what about Muslim family road trip car";
 const answer="1. Family road trip: A Porsche 911 is not a practical choice.\n2. Planning Salah: Stop even when driving a Ferrari F40.\n3. Halal Food: Pack snacks in a Toyota Camry.\n4. Entertainment & Learning: Read books in a Ford Mustang.\n5. Family Bonding: Spend time together, not shopping for a Tesla Model 3.";
 const expected=["family road trip minivan SUV luggage","Muslim salah prayer mosque","halal food meals picnic","family children educational activities books games","family bonding together outdoor picnic activities"];
 const cues=hudHudVisualKeywordCues(question,answer);
 assert.deepEqual(cues.map(c=>c.query),expected);
 assert.ok(cues.every(c=>answer.slice(c.start,c.end)===c.spoken));
 assert.deepEqual(hudHudKeywordImageTopics(question,answer),expected);
 assert.deepEqual(hudHudVisualKeywordCues("No images please",answer),[]);
 const comparison=hudHudVisualKeywordCues("Compare cars","The Porsche 911 and Ferrari F40 are different cars.");
 assert.deepEqual(comparison.filter(c=>c.kind==="vehicle").map(c=>c.query),["Porsche 911","Ferrari F40"]);
});


test("Explicit natural-language image opt-out blocks every narration cue lane",()=>{
 const answer="1. Family road trip: Pack a Toyota Camry.\n2. Planning Salah: Stop for prayer.\n3. Halal Food: Pack halal meals.\n4. Entertainment & Learning: Read books.";
 for(const question of ["Don't show images","Don’t show me any photos","Do not include pictures","Never fetch images","Explain family travel without any images","No images please","text-only","without photos"]){
  assert.deepEqual(hudHudVisualKeywordCues(question,answer),[],question);
  assert.deepEqual(hudHudKeywordImageTopics(question,answer),[],question);
 }
 assert.ok(hudHudVisualKeywordCues("what about Muslim family road trip car",answer).length>=3);
});


test("Explicit opt-out is shared by overview, locked subjects and segment retrieval",async()=>{
 const {hudHudOpenPublicPhotoSubject,hudHudOpenPhotoTopics,hudHudOpenNarrationPhotoCues,visualLock}=await import("../app/lib/hudhud-open-visual-intent.ts");
 const answer="## Camouflage\nHide.\n## Ink defense\nEscape.";
 for(const question of ["Don't show images","Don’t show me any photos","Do not include pictures","Never fetch images","Explain family travel without any images","No images please","text-only","without photos","Tell me about octopuses without any images","Tell me about mountain lions, do not include pictures","Explain sea turtles, never fetch images"]){
  assert.equal(hudHudOpenPublicPhotoSubject(question),null,question);
  assert.equal(visualLock(question),null,question);
  assert.deepEqual(hudHudOpenPhotoTopics(question,answer),[],question);
  assert.deepEqual(hudHudOpenNarrationPhotoCues(question,answer),[],question);
  assert.deepEqual(hudHudVisualKeywordCues(question,answer),[],question);
 }
 assert.deepEqual(hudHudOpenPhotoTopics("Tell me about octopuses",answer),["octopuses","octopuses Camouflage","octopuses Ink defense"]);
 assert.equal(visualLock("Tell me about mountain lions"),"mountain lion");
});


test("Actual ten-query hook budget reserves planned narration before overview facets",()=>{
 const {director}=hudHudMediaTestModules();
 const pick=director.hudHudBoundedTopicSearch;
 const opening="family road trip minivan SUV luggage";
 const cues=["Muslim salah prayer mosque","halal food meals picnic","family children educational activities books games","family bonding together outdoor picnic activities"];
 const facets=Array.from({length:8},(_,i)=>"overview facet "+i);
 const incidental=Array.from({length:7},(_,i)=>"incidental "+i);
 const approved=[opening,...incidental,...cues];
 const result=pick("",approved,facets,[opening,...cues,"unapproved query"]);
 assert.equal(result.length,10);
 assert.deepEqual(result.slice(0,5),[opening,...cues]);
 assert.ok(!result.includes("unapproved query"));
 assert.equal(new Set(result.map(q=>q.trim().replace(/\s+/g," ").toLowerCase())).size,10);
 const withoutShared=pick("",approved.slice(1),facets,[opening,...cues]);
 assert.ok(!withoutShared.includes(opening),"already-shared opening not requested again");
 assert.ok(cues.every(cue=>withoutShared.includes(cue)));
 assert.deepEqual(pick("exact",[opening,...cues],["facet"],cues),["exact",opening,...cues,"facet"]);
 assert.deepEqual(pick("",[],[],["unapproved"]),[]);
 // The three real workers should start overview, prayer and food even
 // when the total queue is below the ten-request cap.
 const shortFacets=facets.slice(0,3);
 const short=pick("",[opening,...cues],shortFacets,cues);
 assert.deepEqual(short,[opening,...cues,...shortFacets]);
 assert.deepEqual(short.slice(0,3),[opening,cues[0],cues[1]]);
 assert.equal(short.length,8);
 assert.deepEqual(pick("",[opening,"other"],["facet"],[]),[opening,"facet","other"]);
 assert.deepEqual(pick("",[opening,...cues],[" HALAL  FOOD MEALS PICNIC "],cues),[opening,cues[0]," HALAL  FOOD MEALS PICNIC ",cues[2],cues[3]]);
});


test("Explicit image opt-out also closes the actual media plan and Home network gate",()=>{
 const {director}=hudHudMediaTestModules();
 const answer="1. Planning Salah: Stop to pray.\n2. Halal Food: Bring halal meals.\n3. Family Bonding: Spend time together.";
 for(const question of ["Tell me about Muslim family road trip car, do not include pictures","Explain family travel without any images","Tell me about mountains, never fetch images","Explain solar panels, don’t show me any photos","Tell me about octopuses, no images please"]){
  const plan=director.planHudHudMedia(question,answer);
  assert.deepEqual(plan.topics,[],question);
  assert.deepEqual(plan.keywordCues,[],question);
  assert.equal(plan.photoTarget,0,question);
  assert.equal(plan.showGallery,false,question);
 }
 const allowed=director.planHudHudMedia("what about Muslim family road trip car",answer);
 assert.ok(allowed.topics.length>0);
 assert.ok(allowed.keywordCues.length>0);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.match(hook,/const noWebPhotos=hudHudImageOptOut\(question\)\|\|hudHudConversationNeedsNoWebPhotos\(question\)/);
 assert.match(hook,/const subjects=blockedMedia\|\|noWebPhotos\|\|skipWeb\?\[\]/);
});


test("Exact public narration queries reject lexical lookalikes before the first image or shared cache",()=>{
 const {rank}=hudHudMediaTestModules();
 const fixtures=[
  ["Hollywood Sign California","Hollywood California studio","Hollywood Sign above Los Angeles"],
  ["Texas state map","Texas state football","Texas state outline map"],
  ["forest trees nature landscape","desert nature landscape","Forest"],
  ["mountain nature landscape","ocean nature landscape","Mountain range"],
  ["bee flower pollination nature","flower pollination nature illustration","Bee close-up"],
  ["halal food meals picnic","food meals picnic","Halal food"],
  ["family road trip minivan SUV luggage","sports car road trip luggage","Family minivan with luggage"]
 ];
 const photo=(title,id)=>({title,imageUrl:"https://fixture.invalid/"+id+".jpg",
  pageUrl:"https://fixture.invalid/"+id,source:"fixture.invalid",width:1200,height:800});
 for(const [query,wrong,right] of fixtures){
  const bad=photo(wrong,"wrong"),good=photo(right,"right");
  // The server cache and in-flight map share all case variants. Each
  // variant must enforce the same exact source-caption evidence.
  for(const variant of new Set([query,query.toLowerCase(),query.toUpperCase()])){
   assert.deepEqual(rank.rankHudHudImageResults([bad,good],variant).map(p=>p.title),[right],variant);
   assert.deepEqual(rank.rankHudHudImageResults([bad],variant),[],variant);
  }
 }
});

test("Provider ranking preserves distinct query-backed assets and case-sensitive objects",()=>{
 const {rank}=hudHudMediaTestModules();
 const photo=(title,imageUrl)=>({title,imageUrl,pageUrl:"https://fixture.invalid/source",
  source:"fixture.invalid",width:1200,height:800});
 const a=photo("Halal food meal","https://fixture.invalid/image?id=meal-a&w=640");
 const resized=photo("Halal food meal","https://fixture.invalid/image?w=1280&id=meal-a");
 const b=photo("Halal food meal","https://fixture.invalid/image?id=meal-b&w=640");
 const c=photo("Halal food meal","https://fixture.invalid/Meal.jpg");
 const d=photo("Halal food meal","https://fixture.invalid/meal.jpg");
 const wrong=photo("Sports car","https://fixture.invalid/image?id=car");
 assert.deepEqual(rank.rankHudHudImageResults([a,resized,b,c,d,wrong],"halal food meals picnic").map(p=>p.imageUrl),
  [a,b,c,d].map(p=>p.imageUrl));
 assert.notEqual(hudHudPhotoAssetKey(a.imageUrl),hudHudPhotoAssetKey(b.imageUrl));
 assert.equal(hudHudPhotoAssetKey(a.imageUrl),hudHudPhotoAssetKey(resized.imageUrl));
 assert.notEqual(hudHudPhotoAssetKey(c.imageUrl),hudHudPhotoAssetKey(d.imageUrl));
});

test("Provider union and discovery retain distinct segment assets before ranking",()=>{
 const pageUrl="https://fixture.invalid/family-road-trip";
 const photo=(title,imageUrl,page=pageUrl)=>({title,imageUrl,pageUrl:page});
 const a=photo("Family vehicle","https://fixture.invalid/image?id=vehicle&w=640");
 const resized=photo("Family vehicle","https://fixture.invalid/image?w=1280&id=vehicle");
 const b=photo("Planning Salah","https://fixture.invalid/image?id=prayer&w=640");
 const c=photo("Halal meal","https://fixture.invalid/Meal.jpg");
 const d=photo("Family bonding","https://fixture.invalid/meal.jpg");
 const g1=photo("Learning","https://encrypted-tbn0.gstatic.com/images?q=tbn:abcdefghijklmnop&s=1");
 const g2=photo("Learning","https://encrypted-tbn2.gstatic.com/images?q=tbn:abcdefghijklmnop&usqp=abc");
 const g3=photo("Family learning","https://encrypted-tbn2.gstatic.com/images?q=tbn:ABCDEFGHIJKLMNOP");
 const commonPage="https://commons.wikimedia.org/wiki/File:Prayer.jpg";
 const w1=photo("Prayer","https://upload.wikimedia.org/wikipedia/commons/a/ab/Prayer.jpg",commonPage);
 const w2=photo("Prayer","https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Prayer.jpg/640px-Prayer.jpg",commonPage+"#file");
 assert.deepEqual(interleaveHudHudProviderPhotos([[a,b,c,g1,w1],[resized,d,g2,g3,w2]]),
  [a,b,d,c,g2,g3,w1]);
 assert.deepEqual(excludeHudHudRankedProviderPhotos([resized,b,c,d,g2,g3,w2],[a,g1,w1]),[b,c,d,g3]);
 assert.equal(interleaveHudHudProviderPhotos([Array.from({length:150},(_,i)=>photo("Image "+i,"https://fixture.invalid/image?id="+i))]).length,60);
 assert.equal(interleaveHudHudProviderPhotos([0,1,2].map(group=>Array.from({length:60},(_,i)=>photo("Image "+i,"https://fixture.invalid/image?id="+group+"-"+i)))).length,110);
 const server=readFileSync(new URL("../lib/server/one-muslim-image-search.ts",import.meta.url),"utf8");
 assert.match(server,/const unique=interleaveHudHudProviderPhotos<ImageSearchResult>/);
 assert.match(server,/const fresh=excludeHudHudRankedProviderPhotos\(sources,ranked\)/);
 assert.match(server,/rankHudHudImageResults\(fresh,normalized\)\.slice\(0,3\)/);
});


test("Provider union rejects irrelevant metadata before reserving a segment asset",()=>{
 const fixtures=[
  ["family-road-trip","Family road trip with minivan luggage"],
  ["salah-prayer","Muslims praying in a mosque"],
  ["halal-meals","Halal food meals"],
  ["family-learning","Children reading educational books"],
  ["family-bonding","Family bonding together outdoors"]
 ];
 // A single original may have different source captions. The first provider
 // cannot reserve it before the actual current-beat context gate.
 for(const [id,title] of fixtures){
  const pageUrl="https://commons.wikimedia.org/wiki/File:"+id+".jpg";
  const wrong={title:"Sports car racing",imageUrl:"https://upload.wikimedia.org/"+id+".jpg",pageUrl};
  const right={...wrong,title};
  const gate=p=>p.title===title;
  assert.deepEqual(interleaveHudHudProviderPhotos([[wrong],[right]],gate),[right],id);
  assert.deepEqual(interleaveHudHudProviderPhotos([[wrong],[wrong]],gate),[],id);
  assert.deepEqual(interleaveHudHudProviderPhotos([[right],[right]],gate),[right],id);
 }
 const source=readFileSync(new URL("../lib/server/one-muslim-image-search.ts",import.meta.url),"utf8");
 assert.match(source,/const relevantCandidate=\(photo:ImageSearchResult\)=>!visionBlocked\(photo\)&&matchesContext\(photo.title,normalized\)/);
 assert.match(source,/unique\(\[studioArtwork,trailerPreviews,studio,brave,wikidata,openverse,pexels,unsplash,commons,curated\],relevantCandidate\)/);
 assert.match(source,/unique\(\[brave,openverse,pexels,unsplash,wikidata\],relevantCandidate\)/);
});

test("Eligible overview photos cannot exhaust the final presentation pool before distinct spoken subjects",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const q="what about Muslim family road trip car";
 const answer="1. Choosing a family car: Pack luggage.\n2. Planning Salah: Stop for prayer.\n3. Halal Food: Eat.\n4. Entertainment and Learning: Read books.\n5. Family Bonding: Spend time together.";
 const cues=hudHudVisualKeywordCues(q,answer);
 assert.equal(new Set(cues.map(cue=>cue.query)).size,5);
 const photo=(title,id)=>({title,imageUrl:"https://fixture.invalid/"+id+".jpg"});
 const overview=Array.from({length:12},(_,i)=>photo("Family minivan with luggage","van"+i));
 const scenes=[photo("Muslim prayer in mosque","salah"),photo("Halal food picnic","food"),
  photo("Children reading educational books","learning"),photo("Family together outdoor picnic","bonding")];
 const key=url=>url.split("?")[0];
 const photos=[...overview,...scenes];
 const result=spokenPhotos.hudHudReserveSpokenPhotos(photos,cues,5,key);
 assert.deepEqual(result.map(p=>p.title),[overview[0].title,...scenes.map(p=>p.title)]);
 const roomy=spokenPhotos.hudHudReserveSpokenPhotos(photos,cues,8,key);
 assert.equal(roomy[0],overview[0]);
 assert.ok(scenes.every(scene=>roomy.includes(scene)));
 const missing=spokenPhotos.hudHudReserveSpokenPhotos(overview,cues,5,key);
 assert.ok(missing.every(p=>overview.includes(p)));
 const duplicate={...scenes[0],imageUrl:scenes[0].imageUrl+"?width=800"};
 const dedup=spokenPhotos.hudHudReserveSpokenPhotos([...overview,duplicate,...scenes],cues,8,key);
 assert.equal(new Set(dedup.map(p=>key(p.imageUrl))).size,dedup.length);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(photos,[],3,key),photos.slice(0,3));
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(photos,cues,0,key),[]);
});

test("Live and prefetched narration photos cannot reuse one asset for different subjects",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const q="Explain Muslim family travel";
 const answer="1. Halal Food: Bring meals.\n2. Family Bonding: Spend time together.";
 const cues=hudHudVisualKeywordCues(q,answer);
 assert.equal(cues.length,2);
 const shared={title:"Family together at halal food picnic",imageUrl:"https://fixture.invalid/shared.jpg"};
 const alias={...shared,imageUrl:shared.imageUrl+"?width=800"};
 const food={title:"Halal food meals",imageUrl:"https://fixture.invalid/food.jpg"};
 const bonding={title:"Family together outdoors",imageUrl:"https://fixture.invalid/bonding.jpg"};
 const photoAt=(index,photos)=>spokenPhotos.hudHudPhotoForSpokenChar(q,answer,cues[index].start,photos)?.photo;
 assert.equal(photoAt(0,[shared,alias,bonding]),shared);
 assert.equal(photoAt(1,[shared,alias,bonding]),bonding);
 // If the later subject can only use the shared asset, preserve both beats.
 assert.equal(photoAt(0,[shared,alias,food]),food);
 assert.equal(photoAt(1,[shared,alias,food]),shared);
 assert.equal(spokenPhotos.hudHudNextSpokenPhoto(q,answer,cues[0].start,[shared,alias,food])?.photo,shared);
 // A second URL for the same asset cannot fill a different subject.
 assert.equal(photoAt(1,[shared,alias]),undefined);
 const repeated=spokenPhotos.hudHudAssignSpokenPhotos([cues[0],cues[0]], [shared]);
 assert.equal(repeated.size,1);
 assert.equal(repeated.get(cues[0].query.toLowerCase()),shared);
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[]).size,0);
});


test("Mounted presentation selects and prefetches from one cross-scene allocation",()=>{
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("scenes.flatMap(part=>hudHudVisualKeywordCues(question,part.narration||\"\",20))"));
 assert.ok(component.includes("return src?[{...item,imageUrl:src}]:[]"));
 assert.ok(component.includes("spokenAssignments.get(syncedCue.query.trim().replace(/\\s+/g,\" \").toLowerCase())"));
 assert.ok(component.includes("spokenAssignments.get(next.query.trim().replace(/\\s+/g,\" \").toLowerCase())"));
 const contenders=component.slice(component.indexOf("if(syncedCue){\n   if(syncedPhoto?.src)offer"),component.indexOf("  if(compound){",component.indexOf("if(syncedCue){\n   if(syncedPhoto?.src)offer")));
 assert.ok(contenders.includes('offer(syncedPhoto,"spoken")'));
 assert.ok(!contenders.includes("for(const item of mediaPhotos)"));
 assert.ok(component.includes("hudHudPhotoAssetKey(directedPhoto.src)===hudHudPhotoAssetKey(syncedPhoto.src)"));
 assert.ok(component.includes("pinnedPhoto&&!isBlockedPhoto(pinnedPhoto.src)?{...pinnedPhoto,pinned:true}"));
});


test("Presenter reserves segment photos again after prepending answer images and safety filtering",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const q="what about Muslim family road trip car";
 const narration="1. Choosing a family car: Pack luggage.\n2. Planning Salah: Stop for prayer.\n3. Halal Food: Eat.\n4. Entertainment and Learning: Read books.\n5. Family Bonding: Spend time together.";
 const cues=hudHudVisualKeywordCues(q,narration);
 const photo=(title,id)=>({title,imageUrl:"https://fixture.invalid/"+id+".jpg",source:"fixture"});
 const provided=Array.from({length:15},(_,i)=>photo("Family minivan with luggage","van"+i));
 const retrieved=[photo("Muslim prayer in mosque","salah"),photo("Halal food picnic","food"),
  photo("Children reading educational books","learning"),photo("Family together outdoor picnic","bonding")];
 const candidates=[...provided,...retrieved];
 const capped=spokenPhotos.hudHudReserveSpokenPhotos(candidates.map(original=>({...original,original})),cues,15,url=>url).map(photo=>photo.original);
 assert.equal(capped.length,15);
 assert.equal(capped[0],provided[0]);
 assert.ok(retrieved.every(photo=>capped.includes(photo)));
 assert.ok(retrieved.every(photo=>!candidates.slice(0,15).includes(photo)));
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const pool=component.slice(component.indexOf(" const mediaPhotos=useMemo"),component.indexOf(" const [photoPage,"));
 assert.ok(pool.includes("[...(line.images||[]),...searchedPhotos]"));
 assert.ok(pool.includes("const eligible="));
 assert.ok(pool.includes("hudHudReserveSpokenPhotos(eligible.map(photo=>("));
 assert.ok(pool.includes('imageUrl:safeGalleryUrl(photo.imageUrl)||safeGalleryUrl(photo.thumbnailUrl)||"",original:photo'));
 assert.ok(pool.includes("spokenCues,cap,hudHudPhotoAssetKey).map(photo=>photo.original)"));
 assert.ok(!pool.includes("}).slice(0,"));
});


test("Manual image pins are scoped before a new presentation can publish its frame",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const photo={src:"https://fixture.invalid/old-car.jpg",title:"Family car"};
 const pin={presentationKey:"owner:request-a:turn-1",photo};
 assert.equal(spokenPhotos.hudHudPhotoForPresentation(pin,pin.presentationKey),photo);
 assert.equal(spokenPhotos.hudHudPhotoForPresentation(pin,"owner:request-b:turn-1"),null);
 assert.equal(spokenPhotos.hudHudPhotoForPresentation(pin,"owner:request-a:turn-2"),null);
 assert.equal(spokenPhotos.hudHudPhotoForPresentation(null,pin.presentationKey),null);
 const next={presentationKey:"owner:request-b:turn-1",photo:{src:"https://fixture.invalid/prayer.jpg"}};
 assert.equal(spokenPhotos.hudHudPhotoForPresentation(next,next.presentationKey),next.photo);
 assert.equal(spokenPhotos.hudHudPhotoForPresentation(next,pin.presentationKey),null);
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("const pinnedPhoto=hudHudPhotoForPresentation(pinnedSelection,presentationKey)"));
 assert.ok(component.includes("setPinnedSelection(photo?{presentationKey,photo}:null)"));
 assert.ok(component.includes("pinnedPhoto&&!isBlockedPhoto(pinnedPhoto.src)?{...pinnedPhoto,pinned:true}"));
 assert.ok(component.includes("[presentationKey,photo?.src,photo?.title,photo?.source,photo?.pinned,staticHomeMedia,onDirectedPhotoChange,chosen,visualIndex]"));
});

test("Image failures are transient and cannot poison a different committed presentation",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const record=spokenPhotos.hudHudRecordPhotoFailure;
 const a={presentationKey:"owner:turn-a"},b={presentationKey:"owner:turn-b"};
 const aAgain={presentationKey:a.presentationKey};
 const car="https://fixture.invalid/car.jpg",prayer="https://fixture.invalid/prayer.jpg";
 const first=record(null,a,a,car,2);
 assert.deepEqual(first,{scope:a,urls:[car]});
 assert.equal(record(first,a,a,car,2),first);
 assert.equal(record(first,b,a,prayer,2),first);
 assert.equal(record(first,null,a,prayer,2),first);
 const next=record(first,b,b,car,2);
 assert.deepEqual(next,{scope:b,urls:[car]});
 assert.equal(record(next,b,a,prayer,2),next);
 assert.equal(record(next,aAgain,a,prayer,2),next);
 assert.deepEqual(record(next,aAgain,aAgain,prayer,2),{scope:aAgain,urls:[prayer]});
 assert.deepEqual(record(record(next,b,b,prayer,2),b,b,"third",2).urls,[prayer,"third"]);
 assert.equal(record(next,b,b,"",2),next);
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("failureState?.scope===failureScope?failureState.urls:NO_FAILED_PHOTOS"));
 assert.ok(component.includes("activeFailureScope.current!==failureScope"));
 assert.ok(component.includes("activeFailureScope.current=null"));
 assert.ok(component.includes("hudHudRecordPhotoFailure(previous,activeFailureScope.current,failureScope,url,feedbackLimit)"));
 assert.ok(component.includes("...rejectedPhotoUrls,...failedPhotoUrls,...(rejectedByOwner||[])"));
});


test("Capped reservation preserves alternate matches for overlapping narrated subjects",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const q="Explain Muslim family travel";
 const answer="1. Halal Food: Bring meals.\n2. Family Bonding: Spend time together.";
 const cues=hudHudVisualKeywordCues(q,answer);
 assert.equal(cues.length,2);
 const shared={title:"Family together at halal food picnic",imageUrl:"https://fixture.invalid/shared.jpg"};
 const alias={...shared,imageUrl:shared.imageUrl+"?width=800"};
 const filler={title:"Family minivan with luggage",imageUrl:"https://fixture.invalid/van.jpg"};
 const food={title:"Halal food meals",imageUrl:"https://fixture.invalid/food.jpg"};
 const key=url=>url.split("?")[0];
 const reserve=spokenPhotos.hudHudReserveSpokenPhotos;
 const selected=reserve([shared,alias,filler,food],cues,2,key);
 assert.deepEqual(selected,[food,shared]);
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,selected,key);
 assert.equal(assigned.size,2);
 assert.deepEqual(reserve([filler,shared,alias,food],cues,3,key),[filler,food,shared]);
 assert.deepEqual(reserve([shared,alias],cues,2,key),[shared]);
 assert.deepEqual(reserve([shared,alias,filler,food],cues,1,key),[food]);
});


test("Automatic visual index follows narration immediately; manual debounce belongs to its turn",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const select=spokenPhotos.hudHudVisualIndexForPresentation;
 const old={presentationKey:"a",index:4};
 assert.equal(select(old,"a",1,false,5),1);
 assert.equal(select(old,"a",2,false,5),2);
 assert.equal(select(old,"a",1,true,5),4);
 assert.equal(select(old,"b",0,true,5),0);
 assert.equal(select(old,"b",1,false,2),1);
 assert.equal(select(old,"a",1,true,2),1);
 assert.equal(select(old,"a",1,true,0),0);
 assert.equal(select(null,"a",3,true,5),3);
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("const browsing=browsingKey===presentationKey"));
 assert.ok(component.includes("const visualIndex=hudHudVisualIndexForPresentation(visualSelection,presentationKey,chosen,browsing,scenes.length)"));
 assert.ok(component.includes("},[presentationKey,chosen,browsing]);"));
});


test("Generic rotation cannot steal the canonical asset allocated to another scene",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const reserved=spokenPhotos.hudHudPhotoReservedForOtherScene;
 const key=url=>url.split("?")[0];
 const car="https://fixture.invalid/car.jpg",meal="https://fixture.invalid/meal.jpg";
 const scenes=[{src:car},null,{src:meal}];
 assert.equal(reserved(car,scenes,0,key),false);
 assert.equal(reserved(car+"?width=800",scenes,1,key),true);
 assert.equal(reserved(meal,scenes,0,key),true);
 assert.equal(reserved(meal,scenes,2,key),false);
 assert.equal(reserved("https://fixture.invalid/prayer.jpg",scenes,1,key),false);
 assert.equal(reserved(car,[],0,key),false);
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("hudHudPhotoReservedForOtherScene(item.src,perScenePhotos,visualIndex)"));
 assert.ok(component.includes("!hudHudApprovedPlaceVisual(item.src,visualQuestion,line.content))return false"));
});

test("Scene carry requires current relevance and fallback cannot borrow a future canonical asset",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const carry=spokenPhotos.hudHudCarryPhotoForScene;
 const car={src:"https://fixture.invalid/car.jpg",title:"Family minivan"};
 const food={src:"https://fixture.invalid/food.jpg",title:"Halal meal"};
 const other={src:"https://fixture.invalid/other.jpg",title:"Unrelated restaurant"};
 const photos=[car,food,other,null,car];
 const categories=["vehicle","meal","meal","meal","meal"];
 const allowed=photo=>photo.title==="Halal meal";
 assert.equal(carry(photos,categories,3,allowed),food);
 assert.equal(carry(photos,categories,3,()=>false),null);
 assert.equal(carry(photos,["vehicle","meal","meal","family","meal"],3,allowed),null);
 assert.equal(carry(photos,["vehicle","meal","meal","unmatched","meal"],3,allowed),null);
 assert.equal(carry(photos,categories,1,allowed),null);
 assert.equal(carry(photos,categories,0,allowed),null);
 assert.equal(carry(photos,categories,9,allowed),null);
 assert.equal(spokenPhotos.hudHudPhotoReservedForOtherScene(car.src+"?width=800",[null,car],0,url=>url.split("?")[0]),true);
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("hudHudCarryPhotoForScene(perScenePhotos,sceneVisualTopics.map(entry=>entry?.topic),visualIndex,approvedFallback)"));
 assert.ok(component.includes("!hudHudPhotoReservedForOtherScene(fallbackPhoto.src,perScenePhotos,visualIndex)"));
 assert.ok(component.includes("chosen===liveIndex&&visualIndex===liveIndex&&fallbackPhoto&&approvedFallback(fallbackPhoto)"));
 assert.ok(component.includes("matchesContext(candidate.title||\"\",activeVisualSubject)"));
 assert.ok(component.includes("visualIndex===liveIndex&&!browsing?storyboard?.activeChar??0:0"));
});


test("Retained and rapid outgoing frames require active visual relevance and assignment",()=>{
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const expression=component.match(/ const approvedRetainedPicture=\(candidate:Photo\|null\|undefined\)=>([\s\S]*?);\n const previousPicture=/)?.[1];
 assert.ok(expression);
 const qualify=new Function("candidate","portraitMode","privateConversation","isBlockedPhoto","visualEvidence","compound","hudHudApprovedPlaceVisual","visualQuestion","line","syncedCue","syncedPhoto","hudHudPhotoAssetKey","hudHudPhotoMatchesSpokenCue","hudHudPhotoReservedForOtherScene","perScenePhotos","visualIndex","approvedFallback","matchesContext","exactBeat","return "+expression);
 const meal={src:"meal",title:"Halal meal"},car={src:"car",title:"Sports car"};
 const check=(candidate,{cue=null,assigned=null,blocked=[],privateMode=false,portrait=false,place=true,evidence=true,reserved=false}={})=>qualify(candidate,portrait,privateMode,src=>blocked.includes(src),()=>evidence,null,()=>place,"road trip",{content:"travel"},cue,assigned?{src:assigned}:null,src=>src.split("?")[0],(title,term)=>title.includes(term),()=>reserved,[],0,photo=>photo.title==="Halal meal",(title,term)=>title.includes(term),"Halal");
 assert.equal(check(meal),true);
 assert.equal(check(car),false);
 assert.equal(check(meal,{cue:"Sports",assigned:"meal"}),false);
 assert.equal(check(car,{cue:"Sports",assigned:"car"}),true);
 assert.equal(check(meal,{cue:"Halal",assigned:"meal?width=1280"}),true);
 assert.equal(check(meal,{cue:"Halal",assigned:"different"}),false);
 assert.equal(check(meal,{cue:"Halal"}),false);
 assert.equal(check(meal,{reserved:true}),false);
 assert.equal(check(meal,{blocked:["meal"]}),false);
 assert.equal(check(meal,{privateMode:true}),false);
 assert.equal(check(meal,{portrait:true}),false);
 assert.equal(check(meal,{place:false}),false);
 assert.equal(check(meal,{evidence:false}),false);
 assert.equal(check({...meal,pinned:true}),false);
 assert.equal(check(null),false);
 for(const call of ["approvedRetainedPicture(previousPictureState.photo)","approvedRetainedPicture(outgoing)","approvedRetainedPicture(lastSettledPicture.current)","approvedRetainedPicture(rapidDeparting.photo)","approvedRetainedPicture(gapCandidate)"])assert.ok(component.includes(call),call);
});


test("Retrieved beat candidates survive the display cap until final safety and reservation",()=>{
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const loop=hook.match(/const seen=new Set<string>\(\);\n   const combined:HudHudImage\[\]=\[\];([\s\S]*?)\n   setData\(\{key,images:combined\}\);/)?.[1];
 assert.ok(loop);
 const collect=new Function("results","imageLimit","hudHudPhotoAssetKey","const seen=new Set();const combined=[];"+loop+";return combined;");
 const photo=(id,title)=>({imageUrl:"https://fixture.invalid/"+id+".jpg",title});
 const car=photo("car","Family minivan"),wrong=photo("wrong","Sports car"),meal=photo("meal","Halal meal"),prayer=photo("prayer","Prayer mat");
 const key=url=>url.split("?")[0];
 const duplicate={...car,imageUrl:car.imageUrl+"?width=500"};
 assert.deepEqual(collect([[car,wrong],[duplicate,meal],[prayer]],2,key),[car,prayer,wrong,meal]);
 assert.deepEqual(collect([[],[meal],[]],2,key),[meal]);
 assert.deepEqual(collect([],2,key),[]);
 assert.equal(collect([[car],[duplicate]],1,key).length,1);
 assert.ok(hook.includes("let images=found.slice(0,30);"));
 assert.ok(hook.includes("return hudHudReserveSpokenPhotos(eligible,decision.keywordCues,Math.max(1,imageLimit),hudHudPhotoAssetKey);"));
});

test("Single narration beat is reserved ahead of overview-only photos and no-cue pools deduplicate",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Halal Food: Bring meals.\n2. Family Bonding: Spend time together.");
 const foodCue=cues.find(cue=>spokenPhotos.hudHudPhotoMatchesSpokenCue("Halal food picnic",cue));
 assert.ok(foodCue);
 const car={title:"Family minivan with luggage",imageUrl:"https://fixture.invalid/van.jpg"};
 const carDuplicate={...car,imageUrl:car.imageUrl+"?width=500"};
 const food={title:"Halal food picnic",imageUrl:"https://fixture.invalid/food.jpg"};
 const key=url=>url.split("?")[0];
 const pool=[car,carDuplicate,food];
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(pool,[foodCue],1,key),[food]);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(pool,[foodCue],2,key),[car,food]);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(pool,[foodCue],3,key),[car,food]);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(pool,[],2,key),[car,food]);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos([car],[foodCue],1,key),[car]);
});

test("Shared Explore photos only replace a covered opening lookup",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(entry=>entry.id==="family-road-trip");
 assert.ok(topic);
 const cover=spokenPhotos.hudHudSharedOpeningCovered;
 const photo=(id,title)=>({imageUrl:"https://fixture.invalid/"+id+".jpg",title});
 const key=url=>url.split("?")[0];
 const van=photo("van","Family road trip minivan with luggage");
 const suv=photo("suv","Family road trip SUV with luggage");
 const car=photo("car","Family road trip car with luggage");
 const alias={...van,imageUrl:van.imageUrl+"?width=800"};
 const meal=photo("meal","Halal meals");
 const prayer=photo("prayer","Prayer mat");
 assert.equal(cover([van,meal,prayer],topic.query,key),false);
 assert.equal(cover([van,alias,suv],topic.query,key),false);
 assert.equal(cover([van,suv,car],topic.query,key),true);
 assert.equal(cover([van,suv,car],"",key),false);
 assert.equal(cover([van,suv,car],topic.query.toUpperCase().replaceAll(" ","  "),key),true);
 assert.equal(cover([van,suv,car,meal],topic.query,key),true);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.ok(hook.includes("decision.topics.length>1&&hudHudSharedOpeningCovered(shared,decision.topics[0],hudHudPhotoAssetKey,decision.keywordCues)"));
});

test("Narrated lookup captions remain strict when the overview is already covered",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const q="Explain Muslim family road trip activities";
 const a="1. Planning Salah: Stop for prayers.\n2. Halal Food: Pack meals.\n3. Entertainment and Learning: Read books.";
 const cues=hudHudVisualKeywordCues(q,a);
 const match=spokenPhotos.hudHudLookupPhotoMatches;
 const prayer=cues.find(c=>c.query==="Muslim salah prayer mosque");
 const food=cues.find(c=>c.query==="halal food meals picnic");
 assert.ok(prayer&&food);
 for(const first of [true,false]){
  assert.equal(match("Family road trip SUV with luggage",prayer.query,cues,first),false);
  assert.equal(match("Muslims praying in mosque",prayer.query,cues,first),true);
  assert.equal(match("Family road trip SUV with luggage",food.query,cues,first),false);
  assert.equal(match("Halal food picnic",food.query,cues,first),true);
 }
 assert.equal(match("Sports car on road","family road trip minivan SUV luggage",[],true),false);
 assert.equal(match("Halal food picnic",food.query.toUpperCase().replaceAll(" ","  "),cues,true),true);
 assert.equal(match("Halal food picnic",food.query,cues,true,/^never matches$/),false);
 assert.equal(match("Family road trip SUV with luggage","unclassified opening",[],true),false);
 assert.equal(match("","unclassified opening",[],true),false);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.ok(hook.includes("photo.title,subject,decision.keywordCues,index===0&&!sharedOpeningCovered,facet?.caption"));
 assert.ok(hook.includes("question,subjects,imageLimit,cuePolicy"));
});

test("Shared Explore cache does not alias long questions with different narration topics",()=>{
 const store=readFileSync(new URL("../app/search/hudhud-home-sourced-photos.ts",import.meta.url),"utf8");
 const expression=store.match(/^const keyFor=\(value:string\)=>(.+);$/m)?.[1];
 assert.ok(expression);
 const keyFor=new Function("value","return "+expression);
 const prefix="Explain the following public travel topics in detail. ".repeat(4);
 const prayer=prefix+"Planning Salah";
 const food=prefix+"Halal meals";
 const learning=prefix+"Entertainment and learning";
 assert.ok(prefix.length>160);
 assert.notEqual(keyFor(prayer),keyFor(food));
 assert.notEqual(keyFor(food),keyFor(learning));
 assert.notEqual(keyFor(prayer),keyFor(learning));
 assert.equal(keyFor("  FAMILY   travel  "),keyFor("family travel"));
 assert.equal(keyFor("   "),"");
 const cache=new Map([[keyFor(prayer),"prayer"],[keyFor(food),"food"]]);
 assert.equal(cache.get(keyFor(prayer)),"prayer");
 assert.equal(cache.get(keyFor(food)),"food");
 assert.equal(cache.get(keyFor(learning)),undefined);
 assert.ok(store.includes("const key=keyFor(question);"));
 assert.equal(store.split("const key=keyFor(question);").length-1,2);
});

test("Segment-specific caption survives an earlier overview alias of the same asset",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Halal Food: Bring meals.\n2. Family Bonding: Spend time together.");
 const foodCue=cues.find(cue=>spokenPhotos.hudHudPhotoMatchesSpokenCue("Halal food picnic",cue));
 assert.ok(foodCue);
 const overview={title:"Family road trip",imageUrl:"https://fixture.invalid/meal.jpg"};
 const meal={title:"Halal food picnic",imageUrl:overview.imageUrl+"?width=800"};
 const other={title:"Family minivan",imageUrl:"https://fixture.invalid/car.jpg"};
 const key=url=>url.split("?")[0];
 const selected=spokenPhotos.hudHudReserveSpokenPhotos([overview,meal,other],[foodCue],3,key);
 assert.deepEqual(selected,[meal,other]);
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos([foodCue],selected,key).get(foodCue.query.toLowerCase()),meal);
 assert.equal(new Set(selected.map(photo=>key(photo.imageUrl))).size,selected.length);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const loop=hook.match(/const seen=new Set<string>\(\);\n   const combined:HudHudImage\[\]=\[\];([\s\S]*?)\n   setData\(\{key,images:combined\}\);/)?.[1];
 assert.ok(loop);
 const collect=new Function("results","imageLimit","hudHudPhotoAssetKey","const seen=new Set();const combined=[];"+loop+";return combined;");
 assert.deepEqual(collect([[overview],[meal]],3,key),[overview,meal]);
 assert.equal(collect([[meal],[{...meal,imageUrl:meal.imageUrl+"&size=2"}]],3,key).length,1);
 assert.ok(hook.includes("seen.add(candidateKey);return true;"));
 const stage=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(stage.includes("seen.has(candidateKey)||isBlockedPhoto(src)"));
});

test("Shared Explore cache keeps distinct captions and refreshes source provenance",async()=>{
 const ts=(await import("typescript")).default;
 const source=readFileSync(new URL("../app/search/hudhud-home-sourced-photos.ts",import.meta.url),"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("module","exports","require",js)(mod,mod.exports,name=>{
  if(name==="react")return {useSyncExternalStore:(_subscribe,getSnapshot)=>getSnapshot()};
  if(name==="./search-home-gallery-data")return {safeGalleryUrl:value=>typeof value==="string"&&value.startsWith("https://")?value:""};
  throw Error("Unexpected fixture import: "+name);
 });
 const {publishHomeSourcedPhotos:publish,useHomeSourcedPhotos:get,clearHomeSourcedPhotos:clear}=mod.exports;
 const base={imageUrl:"https://fixture.invalid/meal.jpg",pageUrl:"https://fixture.invalid/a",title:"Family road trip",source:"Fixture",attribution:"Original credit"};
 const meal={...base,title:"Halal food picnic"};
 const photos=[base,meal,{...meal,title:" HALAL FOOD PICNIC "}];
 publish("family trip",photos);
 const first=get("family trip");
 assert.deepEqual(first.map(photo=>photo.title),[base.title,meal.title]);
 publish("family trip",photos);
 assert.equal(get("family trip"),first);
 assert.deepEqual(get("other"),[]);
 // Different provenance for the same display asset must survive the
 // handoff until downstream safety/rights approval, without extra lookups.
 const unapproved={...meal,pageUrl:"https://fixture.invalid/unapproved",source:"stock preview"};
 const approved={...meal,pageUrl:"https://fixture.invalid/approved",source:"Verified"};
 publish("source variants",[unapproved,approved,{...approved,title:" HALAL FOOD PICNIC "}]);
 assert.deepEqual(get("source variants").map(photo=>photo.pageUrl),[unapproved.pageUrl,approved.pageUrl]);
 assert.deepEqual(get("source variants").map(photo=>photo.source),["stock preview","Verified"]);
 publish("credit variants",[approved,{...approved,attribution:"Different credit"}]);
 assert.equal(get("credit variants").length,2);
 publish("provider variants",[approved,{...approved,source:"Another provider"}]);
 assert.equal(get("provider variants").length,2);
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Halal Food: Bring meals.");
 const foodCue=cues.find(cue=>spokenPhotos.hudHudPhotoMatchesSpokenCue(meal.title,cue));
 assert.ok(foodCue);
 const selected=spokenPhotos.hudHudReserveSpokenPhotos(first,[foodCue],3,url=>url);
 assert.equal(selected.length,1);
 assert.equal(selected[0].title,meal.title);
 publish("family trip",[{...base,pageUrl:"https://fixture.invalid/new",attribution:"New credit"}]);
 const previous=get("family trip");
 publish("family trip",[{...base,pageUrl:"https://fixture.invalid/latest",attribution:"Latest credit"}]);
 const current=get("family trip");
 assert.notEqual(current,previous);
 assert.equal(current[0].pageUrl,"https://fixture.invalid/latest");
 assert.equal(current[0].attribution,"Latest credit");
 publish("bounds",Array.from({length:25},(_,i)=>({...base,imageUrl:"https://fixture.invalid/"+i,title:"Photo "+i})));
 assert.equal(get("bounds").length,18);
 publish("invalid",[{...base,imageUrl:"javascript:bad"},{...base,title:"  "},{...base,pageUrl:"javascript:bad"}]);
 assert.deepEqual(get("invalid"),[]);
 clear();
 assert.deepEqual(get("family trip"),[]);
});


test("Prefetch skips missing or rejected future beats without warming every speech boundary",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Planning Salah: Stop for prayers.\n2. Halal Food: Bring meals.\n3. Entertainment and Learning: Read books.\n4. Family Bonding: Spend time together.");
 assert.equal(cues.length,4);
 const photo={title:"Family together outdoors",imageUrl:"https://fixture.invalid/bonding.jpg"};
 const assignments=spokenPhotos.hudHudAssignSpokenPhotos(cues,[photo]);
 const resolve=cue=>assignments.get(cue.query.trim().toLowerCase())?.imageUrl||null;
 const next=spokenPhotos.hudHudNextAssignedPhotoSrc;
 assert.equal(next(cues,cues[0].start,resolve),photo.imageUrl);
 assert.equal(next(cues,cues[0].start+1,resolve),photo.imageUrl);
 assert.equal(next(cues,cues[0].start,()=>null),null);
 assert.equal(next(cues,cues[0].start,resolve,1),null);
 assert.equal(next(cues,cues[3].start,resolve),null);
 assert.equal(next(cues,-1,resolve),null);
 assert.equal(next(cues,NaN,resolve),null);
 const component=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.ok(component.includes("hudHudNextAssignedPhotoSrc("));
 assert.ok(component.includes("return src&&!isBlockedPhoto(src)?src:null;"));
 assert.ok(component.includes("},[presentationKey,nextSpokenPhotoSrc]);"));
});


test("Case-sensitive source object paths remain separate narration assets",async()=>{
 const {hudHudPhotoAssetKey:key}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const pairs=[
  ["https://fixture.invalid/Meal.jpg","https://fixture.invalid/meal.jpg",false],
  ["https://fixture.invalid/Prayer/meal.jpg","https://fixture.invalid/prayer/meal.jpg",false],
  ["https://FIXTURE.invalid/Meal.JPG?width=640","https://fixture.invalid/Meal.JPG?width=800",true],
  ["https://fixture.invalid/Meal_640.JPG","https://fixture.invalid/Meal.JPG",true],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Family_Meal.jpg/640px-Family_Meal.jpg","https://upload.wikimedia.org/wikipedia/commons/a/ab/Family_Meal.jpg",true],
  ["https://fixture.invalid/Meal.jpg","https://fixture.invalid/Prayer.jpg",false]
 ];
 for(const [a,b,equal] of pairs)assert.equal(key(a)===key(b),equal,a+" / "+b);
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Planning Salah: Stop for prayers.\n2. Halal Food: Bring meals.");
 const prayer={title:"Muslims praying in mosque",imageUrl:"https://fixture.invalid/Trip.jpg"};
 const meal={title:"Halal food picnic",imageUrl:"https://fixture.invalid/trip.jpg"};
 const selected=spokenPhotos.hudHudReserveSpokenPhotos([prayer,meal],cues,2,key);
 assert.equal(selected.length,2);
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,selected,key);
 assert.equal(assigned.get("muslim salah prayer mosque"),prayer);
 assert.equal(assigned.get("halal food meals picnic"),meal);
});


test("Query-backed photos preserve original identity across narration cues",async()=>{
 const {hudHudPhotoAssetKey:key}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const pairs=[
  ["https://fixture.invalid/image?id=prayer","https://fixture.invalid/image?id=meal",false],
  ["https://fixture.invalid/image?id=prayer&width=640","https://fixture.invalid/image?width=800&id=prayer",true],
  ["https://fixture.invalid/image?url=https%3A%2F%2Ffixture.invalid%2Fcar.jpg","https://fixture.invalid/image?url=https%3A%2F%2Ffixture.invalid%2Fmeal.jpg",false],
  ["https://fixture.invalid/image?asset=1&collection=2","https://fixture.invalid/image?collection=2&asset=1",true],
  ["https://fixture.invalid/image?id=prayer&id=meal","https://fixture.invalid/image?id=meal&id=prayer",false],
  ["https://fixture.invalid/image?q=prayer","https://fixture.invalid/image?q=meal",false],
  ["https://fixture.invalid/Meal.JPG?width=640","https://fixture.invalid/Meal.JPG?width=800",true],
  ["https://fixture.invalid/Meal.jpg","https://fixture.invalid/meal.jpg",false],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Family_Meal.jpg/640px-Family_Meal.jpg","https://upload.wikimedia.org/wikipedia/commons/a/ab/Family_Meal.jpg",true],
  ["https://images.unsplash.com/photo-123?w=640&q=80&ixid=a","https://images.unsplash.com/photo-123?w=800&q=90&ixid=b",true]
 ];
 for(const [a,b,equal] of pairs)assert.equal(key(a)===key(b),equal,a+" / "+b);
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Planning Salah: Stop for prayers.\n2. Halal Food: Bring meals.");
 const prayer={title:"Muslims praying in mosque",imageUrl:"https://fixture.invalid/image?id=prayer"};
 const meal={title:"Halal food picnic",imageUrl:"https://fixture.invalid/image?id=meal"};
 const selected=spokenPhotos.hudHudReserveSpokenPhotos([prayer,meal],cues,2,key);
 assert.equal(selected.length,2);
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,selected,key);
 assert.equal(assigned.get("muslim salah prayer mosque"),prayer);
 assert.equal(assigned.get("halal food meals picnic"),meal);
});


test("Upcoming narration rail reserves a distinct visual per beat before extras",async()=>{
 const {buildHudHudFilmstrip:build,hudHudPhotoAssetKey:key}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const p=(id,title=id)=>({src:"https://fixture.invalid/"+id,title});
 const car=p("car.jpg","Family travel car"),carSmall=p("car.jpg?width=640","Family travel car");
 const prayer=p("prayer.jpg","Planning Salah"),meal=p("meal.jpg","Halal meals");
 const extra=p("prayer2.jpg","Prayer mat"),learn=p("learn.jpg","Family learning"),last=p("last.jpg","Family bonding");
 assert.ok(!build([car,carSmall,meal],[[],[prayer],[]],0,4,car.src).some(x=>key(x.photo.src)===key(car.src)));
 const missing=build([car,prayer,null,last],[[],[extra],[prayer,meal],[]],0,3,car.src);
 assert.deepEqual(missing.map(x=>x.sceneIndex),[1,2,3]);
 assert.equal(missing.find(x=>x.sceneIndex===2)?.photo,meal);
 assert.deepEqual(build([car,prayer],[[],[prayer,extra]],1,3,prayer.src).map(x=>x.photo),[extra]);
 assert.deepEqual(build([car,carSmall],[[],[car]],0,3,car.src),[]);
 assert.deepEqual(build([car,null,meal],[[],[meal,prayer],[]],0,2,car.src).map(x=>x.photo),[prayer,meal]);
 assert.deepEqual(build([car,prayer,meal,learn,last],[[],[],[],[],[]],0,10,car.src).map(x=>x.photo),[prayer,meal,learn,last]);
 assert.deepEqual(build([],[],0,10,car.src),[]);
 assert.deepEqual(build([car,prayer,meal],[[],[],[]],0,2).map(x=>x.photo),[prayer,meal]);
});

test("Upcoming visual alternatives maximize distinct beat coverage before extras",async()=>{
 const {buildHudHudFilmstrip:build,hudHudPhotoAssetKey:key}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const p=(name,title=name)=>({src:"https://fixture.invalid/"+name,title});
 const car=p("car.jpg","Family car"),a=p("shared.jpg","Prayer at family picnic"),aSmall=p("shared.jpg?width=640","Family picnic with prayer"),b=p("prayer.jpg","Prayer mat"),c=p("food.jpg","Halal meal"),d=p("books.jpg","Learning books"),e=p("family.jpg","Family bonding");
 const rows=arr=>arr.map(x=>[x.sceneIndex,key(x.photo.src)]);
 const expects=pairs=>pairs.map(([i,img])=>[i,key(img.src)]);
 assert.deepEqual(rows(build([car,null,null],[[],[a,b],[aSmall]],0,2,car.src)),expects([[1,b],[2,aSmall]]));
 assert.deepEqual(rows(build([car,null,null,null],[[],[a,b],[b,c],[aSmall]],0,3,car.src)),expects([[1,b],[2,c],[3,aSmall]]));
 assert.deepEqual(rows(build([car,b,null],[[],[a],[b,c]],0,3,car.src)).slice(0,2),expects([[1,b],[2,c]]));
 assert.deepEqual(rows(build([car,null,null],[[],[p("car.jpg?width=640"),b],[a]],0,2,car.src)),expects([[1,b],[2,a]]));
 assert.deepEqual(rows(build([car,null,null],[[],[a,b],[aSmall]],0,1,car.src)),expects([[1,a]]));
 assert.deepEqual(rows(build([car,null],[[],[p("bad.jpg",""),b]],0,2,car.src)),expects([[1,b]]));
 assert.deepEqual(rows(build([car,null,null],[[],[a],[aSmall]],0,2,car.src)),expects([[1,a]]));
 assert.deepEqual(rows(build([car,b,c,d,e],[[],[],[],[],[]],0,10,car.src)),expects([[1,b],[2,c],[3,d],[4,e]]));
 assert.deepEqual(rows(build([car,null,null],[[],[a,b,c],[aSmall]],0,3,car.src)),expects([[1,b],[2,aSmall],[1,c]]));
 assert.deepEqual(rows(build([car,b],[[],[b,a]],1,3,b.src)),expects([[1,a]]));
});

test("Primary presentation photos cover distinct vetted narration beats before reusing a frame",async()=>{
 const {allocateHudHudBeatPhotos:allocate}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const p=(name,title=name)=>({src:"https://fixture.invalid/"+name,title});
 const a=p("picnic.jpg","Prayer at family picnic"),aSmall=p("picnic.jpg?width=640","Family picnic"),b=p("prayer.jpg","Prayer mat"),c=p("food.jpg","Halal meal"),d=p("car.jpg","Family travel"),e=p("books.jpg","Family learning");
 assert.deepEqual(allocate([[a,b],[aSmall]]),[b,aSmall]);
 assert.deepEqual(allocate([[a,b],[b,c],[aSmall]]),[b,c,aSmall]);
 assert.deepEqual(allocate([[a,b],[c]]),[a,c]);
 assert.deepEqual(allocate([[a],[aSmall]]),[a,null]);
 assert.deepEqual(allocate([[],[b]]),[null,b]);
 assert.deepEqual(allocate([[p("bad.jpg",""),b],[c]]),[b,c]);
 assert.deepEqual(allocate([[a,aSmall,b],[aSmall]]),[b,aSmall]);
 assert.deepEqual(allocate([[d],[a,b],[c],[e],[aSmall]]),[d,b,c,e,aSmall]);
 assert.deepEqual(allocate([[a,b],[b]]),[a,b]);
 assert.deepEqual(allocate([]),[]);
});

test("Repeated spoken photo topic cannot inherit another numbered beat's decode lease",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const beatExpr=source.match(/const visualBeatKey=(.*);/)[1];
 const pictureExpr=source.match(/const pictureKey=(.*);/)[1];
 const directorExpr=source.match(/presentationKey,sceneKey:(.*),/)[1];
 const scope=new Function("presentationKey","visualIndex","syncedCue","portraitMode","compound","exactBeat",
  "const visualBeatKey="+beatExpr+";return ["+pictureExpr+","+directorExpr+"];");
 const a=scope("turn-a",0,{query:"Family prayer"},false,null);
 const b=scope("turn-a",1,{query:"Family prayer"},false,null);
 assert.notEqual(a[0],b[0]);
 assert.notEqual(a[1],b[1]);
 assert.deepEqual(a,scope("turn-a",0,{query:" family PRAYER "},false,null));
 assert.notEqual(a[0],scope("turn-b",0,{query:"Family prayer"},false,null)[0]);
 assert.notEqual(a[0],scope("turn-a",0,{query:"Family prayer"},true,null)[0]);
 assert.notEqual(a[0],scope("turn-a",0,{query:"Halal meals"},false,null)[0]);
 assert.notEqual(scope("turn-a",0,null,false,null)[0],scope("turn-a",1,null,false,null)[0]);
 assert.notEqual(scope("turn-a",0,null,false,null,"family prayer")[0],scope("turn-a",0,null,false,null,"halal meals")[0]);
 assert.notEqual(scope("turn-a",0,null,false,null,"family prayer")[1],scope("turn-a",0,null,false,null,"halal meals")[1]);
 assert.deepEqual(scope("turn-a",0,null,false,null,"family prayer"),scope("turn-a",0,null,false,null," FAMILY PRAYER "));
 assert.deepEqual(scope("turn-a",0,{query:"family prayer"},false,null,"halal meals"),scope("turn-a",0,{query:"family prayer"},false,null,"family prayer"));
 assert.ok(source.includes("syncedPhoto?.src,syncedPhoto?.title,syncedPhoto?.source,syncedCue"));
});

test("Presentation rejects all renditions of explicitly rejected photos but retries distinct decode URLs",async()=>{
 const {hudHudPhotoAssetKey}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const block=source.match(/const rejectedAssetKeys=new Set[^;]+;\s*const failedSourceUrls=new Set[^;]+;\s*const isBlockedPhoto=[^;]+;/)?.[0];
 assert.ok(block);
 const make=new Function("rejectedPhotoUrls","failedPhotoUrls","rejectedByOwner","hudHudPhotoAssetKey",block.replace("(src:string)","(src)")+"return isBlockedPhoto;");
 const p="https://fixture.invalid/";
 const blocked=make([p+"car.jpg?width=320"],[p+"meal.jpg?width=320"],[p+"prayer.jpg?width=320"],hudHudPhotoAssetKey);
 assert.equal(blocked(p+"car.jpg?width=1280"),true);
 assert.equal(blocked(p+"prayer.jpg?width=640"),true);
 assert.equal(blocked(p+"meal.jpg?width=320"),true);
 assert.equal(blocked(p+"meal.jpg?width=640"),false);
 assert.equal(blocked(p+"Car.jpg?width=1280"),false);
 assert.equal(blocked(p+"family.jpg"),false);
 assert.equal(make([],[],[],hudHudPhotoAssetKey)(p+"meal.jpg?width=320"),false);
 const selectors=make([p+"image?id=car&width=320"],[],[],hudHudPhotoAssetKey);
 assert.equal(selectors(p+"image?id=car&width=1280"),true);
 assert.equal(selectors(p+"image?id=meal&width=320"),false);
 assert.ok(source.includes("seen.has(candidateKey)||isBlockedPhoto(src)"));
 assert.ok(source.includes("!isBlockedPhoto(directedPhoto.src)"));
});


test("Presenter reserves a surviving rendition after a decode failure without reviving rejected assets",async()=>{
 const {hudHudPhotoAssetKey}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const helper=source.match(/const viablePhotoSrc=([\s\S]*?\n \};)/)?.[1];
 assert.ok(helper);
 const make=new Function("safeGalleryUrl","rejectedAssetKeys","failedSourceUrls","hudHudPhotoAssetKey",
  "return "+helper.replace("(photo:{imageUrl?:unknown;thumbnailUrl?:unknown})","(photo)").replace("(src):src is string=>","(src)=>"));
 const p="https://fixture.invalid/";
 const safe=value=>typeof value==="string"&&value.startsWith(p)?value:null;
 const choose=(failed=[],rejected=[])=>make(safe,new Set(rejected.map(hudHudPhotoAssetKey)),new Set(failed),hudHudPhotoAssetKey);
 const full=p+"meal.jpg?width=1280",thumb=p+"meal.jpg?width=320";
 const photo={imageUrl:full,thumbnailUrl:thumb};
 assert.equal(choose()(photo),full);
 assert.equal(choose([full])(photo),thumb);
 assert.equal(choose([thumb])(photo),full);
 assert.equal(choose([full,thumb])(photo),null);
 assert.equal(choose([],[thumb])(photo),null);
 assert.equal(choose([],[full])({imageUrl:full,thumbnailUrl:p+"alternate.jpg"}),null);
 assert.equal(choose([],[p+"alternate.jpg"])({imageUrl:full,thumbnailUrl:p+"alternate.jpg"}),null);
 assert.equal(choose()({imageUrl:"javascript:bad",thumbnailUrl:thumb}),thumb);
 assert.equal(choose([full])({imageUrl:full,thumbnailUrl:"javascript:bad"}),null);
 assert.ok(source.includes("const src=viablePhotoSrc(photo)"));
 assert.ok(source.includes("seen.add(candidateKey);return [{...photo,imageUrl:src}]"));
});

test("Raw storyboard image and gallery entries cannot bypass the vetted presentation pool",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const block=source.match(/const (?:rawFirst|first)=part\.kind==="image"[\s\S]*?(?=\n   const matching=)/)?.[0];
 assert.ok(block);
 const select=new Function("part","viablePhotoSrc","mediaPhotos",block+"return first;");
 const full="https://fixture.invalid/prayer.jpg?width=1280",thumb="https://fixture.invalid/prayer.jpg?width=320";
 const raw={imageUrl:full,thumbnailUrl:thumb,title:"Family prayer"};
 const recovered={...raw,imageUrl:thumb};
 const wrongCaption={...recovered,title:"Sports car"};
 const img={kind:"image",image:raw},expanded={kind:"image-expanded",image:raw},gallery={kind:"gallery",images:[raw]};
 assert.equal(select(img,()=>full,[raw]),raw);
 assert.equal(select(img,()=>thumb,[recovered]),recovered);
 assert.equal(select(expanded,()=>thumb,[recovered]),recovered);
 assert.equal(select(gallery,()=>thumb,[recovered]),recovered);
 assert.equal(select(img,()=>null,[raw]),null);
 assert.equal(select(img,()=>full,[]),null);
 assert.equal(select(img,()=>thumb,[wrongCaption]),null);
 assert.equal(select(gallery,()=>null,[]),null);
 assert.equal(select({kind:"verse"},()=>full,[raw]),null);
});


test("Raw compound and retained director candidates cannot borrow another numbered scene's reserved asset",async()=>{
 const {hudHudPhotoAssetKey}=await import("../app/lib/hudhud-smart-photo-filmstrip.ts");
 const {hudHudPhotoReservedForOtherScene}=await import("../app/lib/hudhud-spoken-photo-sync.ts");
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const block=source.match(/const offer=\(candidate:Photo\|null\|undefined,lane:HudHudPhotoLane\)=>\{([\s\S]*?)\n  \};/)?.[1];
 assert.ok(block);
 const make=new Function("hudHudPhotoAssetKey","hudHudPhotoReservedForOtherScene","perScenePhotos","visualIndex","syncedCue","isBlockedPhoto","matchesContext","hudHudPhotoMatchesSpokenCue","visualEvidence","compound","exactBeat","approvedFallback",
  "const next=[],present=new Set();const offer=(candidate,lane)=>{"+block+"};return (photo)=>{offer(photo,'scene');return next.length;};");
 const base="https://fixture.invalid/";
 const car={src:base+"car.jpg",title:"Family travel"};
 const prayer={src:base+"prayer.jpg",title:"Family prayer"};
 const meal={src:base+"meal.jpg",title:"Halal family meal"};
 const learn={src:base+"books.jpg",title:"Family learning"};
 const family={src:base+"bond.jpg",title:"Family bonding"};
 const assignments=[car,prayer,meal,learn,family];
 const offer=(index,cue=null,blocked=()=>false,relevant=()=>true,lock="family travel")=>make(hudHudPhotoAssetKey,hudHudPhotoReservedForOtherScene,assignments,index,cue,blocked,()=>true,()=>true,()=>true,lock,"family",relevant);
 assert.equal(offer(1)({...car,src:car.src+"?width=320"}),0);
 assert.equal(offer(2)(car),0);
 assert.equal(offer(3)(meal),0);
 assert.equal(offer(4)(learn),0);
 for(const [index,photo] of assignments.entries())assert.equal(offer(index)(photo),1);
 assert.equal(offer(2)({...meal,src:base+"extra.jpg"}),1);
 assert.equal(offer(2,null,()=>true)(meal),0);
 // Spoken assignments own a separate, already vetted cue allocation.
 assert.equal(offer(2,{query:"family prayer"})(prayer),1);
 // Unreserved overview photos must still match the current scene, not just the compound question.
 const extraCar={src:base+"unreserved-sports-car.jpg",title:"Family road trip sports car"};
 assert.equal(offer(1,null,()=>false,photo=>photo.title.includes("prayer"))(extraCar),0);
 assert.equal(offer(1,null,()=>false,photo=>photo.title.includes("prayer"))(prayer),1);
 assert.equal(offer(1,{query:"family prayer"},()=>false,()=>false)(prayer),1);
 assert.ok(source.includes("rejectedByOwner,exactBeat,perScenePhotos,visualIndex,"));
 // Ordinary (unlocked) topic rotations must obey the same active-beat gate.
 assert.equal(offer(1,null,()=>false,photo=>photo.title.includes("prayer"),null)(extraCar),0);
 assert.equal(offer(1,null,()=>false,photo=>photo.title.includes("prayer"),null)(prayer),1);
 assert.equal(offer(1,{query:"family prayer"},()=>false,()=>false,null)(prayer),1);
 assert.ok(source.includes("approvedFallback(directedPhoto)))"));
 assert.ok(!source.includes("!compound||approvedFallback(directedPhoto)"));
 assert.ok(source.includes('offer(automaticPhoto,"scene");\n   for(const item of mediaPhotos)'));
 assert.ok(source.includes("!hudHudPhotoReservedForOtherScene(directedPhoto.src,perScenePhotos,visualIndex)"));
});


test("Both look-ahead lanes require the current active automatic presentation",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const block=source.match(/const canPreloadPhoto=[\s\S]*?const nextSpokenPhotoSrc=nextCuePhotoSrc\|\|nextScenePhotoSrc;/)?.[0];
 assert.ok(block);
 const keys=["privateConversation","suspended","browsing","mediaExpanded","showMediaInfo","showVideo","videoPlaying","pinnedPhoto","chosen","liveIndex","visualIndex","playbackPaused","speaking","storyboard","perScenePhotos","isBlockedPhoto","hudHudPhotoReservedForOtherScene","keywordSync","hudHudNextAssignedPhotoSrc","spokenVisualCues","spokenAssignments","safeGalleryUrl"];
 const choose=new Function(...keys,block+"return nextSpokenPhotoSrc;");
 const prayer={src:"https://fixture.invalid/prayer.jpg"},meal={src:"https://fixture.invalid/meal.jpg"};
 const cue={query:"family prayer"};
 const assignments=new Map([[cue.query,{imageUrl:prayer.src}]]);
 const next=(cues,activeChar,resolve)=>cues.length?resolve(cues[0]):null;
 const defaults=[false,false,false,false,false,false,false,null,0,0,0,false,true,{playing:true,activeChar:0},[prayer,meal],()=>false,()=>false,true,next,[cue],assignments,x=>x||null];
 const pick=(overrides={})=>choose(...keys.map((key,i)=>Object.hasOwn(overrides,key)?overrides[key]:defaults[i]));
 assert.equal(pick(),prayer.src);
 assert.equal(pick({spokenVisualCues:[]}),meal.src);
 assert.equal(pick({keywordSync:false}),meal.src);
 for(const key of ["privateConversation","suspended","browsing","mediaExpanded","showMediaInfo","showVideo","videoPlaying","playbackPaused"]) {
  assert.equal(pick({[key]:true}),null,key+" cue");
  assert.equal(pick({[key]:true,spokenVisualCues:[]}),null,key+" scene");
 }
 assert.equal(pick({pinnedPhoto:prayer}),null);
 assert.equal(pick({pinnedPhoto:prayer,spokenVisualCues:[]}),null);
 assert.equal(pick({chosen:1}),null);
 assert.equal(pick({visualIndex:1}),null);
 assert.equal(pick({speaking:false,storyboard:{playing:false,activeChar:0}}),null);
 assert.equal(pick({speaking:false}),prayer.src);
 assert.equal(pick({storyboard:null}),meal.src);
 assert.equal(pick({perScenePhotos:[prayer,null],spokenVisualCues:[]}),null);
 assert.equal(pick({isBlockedPhoto:src=>src===prayer.src}),meal.src);
 assert.equal(pick({isBlockedPhoto:()=>true}),null);
 assert.equal(pick({hudHudPhotoReservedForOtherScene:()=>true,spokenVisualCues:[]}),null);
 assert.ok(source.includes("},[presentationKey,nextSpokenPhotoSrc]);"));
});


test("Presentation uses exactly one guarded look-ahead effect, with no legacy scene preloader",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const effects=[...source.matchAll(/useEffect\(\(\)=>\{([\s\S]*?)\n \},\[([^\n]*)\]\);/g)].filter(match=>match[1].includes("const preloader=new Image();"));
 assert.equal(effects.length,1);
 assert.equal(effects[0][2],"presentationKey,nextSpokenPhotoSrc");
 const urls=[];
 class FakeImage {
  referrerPolicy="";
  set src(value){urls.push([value,this.referrerPolicy])}
  decode(){return Promise.resolve()}
 }
 const execute=new Function("nextSpokenPhotoSrc","Image",effects[0][1]);
 execute(null,FakeImage);
 assert.deepEqual(urls,[]);
 execute("https://fixture.invalid/cue.jpg",FakeImage);
 assert.deepEqual(urls,[["https://fixture.invalid/cue.jpg","no-referrer"]]);
 execute("https://fixture.invalid/scene.jpg",FakeImage);
 assert.deepEqual(urls,[["https://fixture.invalid/cue.jpg","no-referrer"],["https://fixture.invalid/scene.jpg","no-referrer"]]);
});


test("Expanded image grid cannot consume another scene's reserved primary as an alternate",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const grid=source.slice(source.indexOf("const gridEntries=useMemo"),source.indexOf("const chooseGridEntry="));
 const predicate=grid.match(/if\((!item\?\.src\|\|isBlockedPhoto\(item\.src\)[\s\S]*?)\)continue;/);
 assert.ok(predicate);
 const reject=new Function("item","isBlockedPhoto","used","hudHudPhotoAssetKey","hudHudPhotoReservedForOtherScene","perScenePhotos","index","return Boolean("+predicate[1]+")");
 const trip={src:"https://images.unsplash.com/trip?w=500"};
 const prayer={src:"https://images.unsplash.com/prayer?w=800"};
 const alias={src:"https://images.unsplash.com/prayer?w=250"};
 const meal={src:"https://images.unsplash.com/meal?w=800"};
 const alternate={src:"https://images.unsplash.com/alternate?w=500"};
 const primary=[trip,prayer,meal];
 const check=(item,index,blocked=[],used=[])=>reject(item,s=>blocked.includes(s),new Set(used.map(hudHudPhotoAssetKey)),hudHudPhotoAssetKey,hudHudPhotoReservedForOtherScene,primary,index);
 assert.deepEqual([check(alias,0),check(prayer,1),check(meal,0),check(trip,2),check(alternate,0),check(null,0),check(alternate,0,[alternate.src]),check(prayer,1,[],[alias.src])],[true,false,true,true,false,true,true,true]);
});

test("Upcoming filmstrip cannot reuse an earlier numbered beat's allocated photograph",()=>{
 const photo=(name,width=800)=>({src:"https://images.unsplash.com/"+name+"?w="+width,title:name});
 const trip=photo("trip"),prayer=photo("prayer"),meal=photo("meal"),alternate=photo("family-learning"),bonding=photo("family-bonding");
 const earlierAlias=photo("trip",250),prayerAlias=photo("prayer",250);
 const primaries=[trip,prayer,null,meal];
 const choices=[[],[],[earlierAlias,prayerAlias,alternate],[earlierAlias,prayerAlias,bonding]];
 const entries=buildHudHudFilmstrip(primaries,choices,1,10,photo("active-spoken-cue").src);
 assert.deepEqual(entries.map(e=>[e.sceneIndex,hudHudPhotoAssetKey(e.photo.src)]),[
  [2,hudHudPhotoAssetKey(alternate.src)],[3,hudHudPhotoAssetKey(meal.src)],[3,hudHudPhotoAssetKey(bonding.src)]
 ]);
 assert.equal(buildHudHudFilmstrip(primaries,[[],[],[earlierAlias,prayerAlias],[]],1,10).some(e=>e.sceneIndex===2),false);
 assert.deepEqual(buildHudHudFilmstrip(primaries,choices,2,10).map(e=>e.photo.title),["meal","family-bonding"]);
 assert.deepEqual(buildHudHudFilmstrip(primaries,choices,1,1).map(e=>e.photo.title),["meal"]);
});

test("Sparse scene swipe never falls back to a less-vetted photo or modifies narration",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const start=source.indexOf(" const swipePhoto=(direction:number)=>{");
 const end=source.indexOf(" const go=(direction:number)=>{",start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(start,end).replace("direction:number","direction");
 const swipe=new Function("scenePhotoPool","mediaPhotos","screenPosterStory","hudHudPhotoMatchesBeatCategory","sceneVisualTopics","chosen","hudHudPhotoIsRelevant","visualQuestion","scene","safeGalleryUrl","isBlockedPhoto","showGenerated","closingIllustration","pinnedPhoto","photo","setPinnedPhoto","setInteractionKey","setMediaExpanded","setPhotoPage","direction",body+"\nswipePhoto(direction);");
 const prayer={src:"https://fixture.invalid/prayer"},meal={src:"https://fixture.invalid/meal"};
 const wrong={imageUrl:"https://fixture.invalid/car",title:"Unrelated car"};
 const run=(pool,current,direction)=>{
  let pin=null,changes=0;
  swipe(pool,[wrong,{imageUrl:prayer.src,title:"Prayer"}],false,()=>true,[{topic:"prayer"}],0,()=>true,"Family road trip",{narration:"Pray"},x=>x,()=>false,false,null,null,current,p=>{pin=p.src;changes++},()=>{},()=>{},()=>{},direction);
  return [pin,changes];
 };
 assert.deepEqual(run([],null,1),[null,0]);
 assert.deepEqual(run([prayer],prayer,1),[null,0]);
 assert.deepEqual(run([prayer],null,1),[prayer.src,1]);
 assert.deepEqual(run([prayer,meal],prayer,1),[meal.src,1]);
 assert.deepEqual(run([prayer,meal],prayer,-1),[meal.src,1]);
 const inline=source.slice(source.indexOf("const inlinePhotos=useMemo"),source.indexOf("const upcomingSlidePreviews=useMemo"));
 assert.ok(inline.includes("hudHudPhotoReservedForOtherScene(url,perScenePhotos,chosen)"));
 assert.ok(inline.includes("hudHudApprovedPlaceVisual(url,visualQuestion,line.content,item.pageUrl)"));
});


test("Expanded standalone gallery cannot leak unrelated, blocked, duplicate or private photos",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const start=source.indexOf(" const galleryCandidates=(()=>{");
 const end=source.indexOf(" const nextPhotoPage=",start);
 assert.ok(start>=0&&end>start);
 const select=new Function("scenePhotoPool","mediaPhotos","privateConversation","explicitTextOnly","isBlockedPhoto","hudHudPhotoAssetKey","safeGalleryUrl","mediaExpanded","photoPage",source.slice(start,end).replace("new Set<string>()","new Set()")+"\nreturn {galleryCandidates,groupCount,galleryPage,galleryPhotos};");
 const items=["car","prayer","meal","prayer?width=200","book","family"].map(name=>({imageUrl:name,title:name,photographerUrl:"credit-"+name}));
 const pool=names=>names.map(src=>({src}));
 const run=(names,page=0,priv=false,textOnly=false,blocked=[],expanded=true)=>select(pool(names),items,priv,textOnly,url=>blocked.includes(url),url=>url.split("?")[0],url=>url,expanded,page);
 assert.deepEqual(run(["prayer","prayer?width=200","meal"]).galleryPhotos.map(x=>x.title),["prayer","meal"]);
 assert.equal(run(["prayer"]).galleryPhotos[0].photographerUrl,"credit-prayer");
 assert.deepEqual(run(["prayer","meal"],0,false,false,["prayer"]).galleryPhotos.map(x=>x.title),["meal"]);
 assert.equal(run(["car"],0,true).galleryCandidates.length,0);
 assert.equal(run(["car"],0,false,true).galleryCandidates.length,0);
 assert.equal(run(["prayer"],0,false,false,[],false).galleryPhotos.length,0);
 assert.equal(run(["missing"],0).galleryPhotos.length,0);
 assert.equal(run(["prayer"],4).galleryPage,0);
 assert.deepEqual(run(["prayer","meal","book","family"],1).galleryPhotos.map(x=>x.title),["family"]);
 assert.equal(run(["prayer","meal","book","family"],1).groupCount,2);
});

test("Gallery expand and page navigation preserve the live narration cursor",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const pageStart=source.indexOf(" const nextPhotoPage=(direction:number)=>{");
 const pageEnd=source.indexOf(" const mediaSummary=",pageStart);
 const goStart=source.indexOf(" const go=(direction:number)=>{");
 const goEnd=source.indexOf(" const keyNav=",goStart);
 assert.ok(pageStart>=0&&pageEnd>pageStart&&goStart>=0&&goEnd>goStart);
 const handler=source.match(/className="hldExpandGallery"[^\n]*\n\s*onClick=\{\(\)=>\{([^\n]+)\}\}/)?.[1];
 assert.ok(handler);
 const run=new Function("expanded","sceneCount","candidateCount","actions",
  "let page=0,interaction=0,browsing=false,viewIndex=1,pauses=0,seeks=0;"+
  "const groupCount=2,scenes=Array(sceneCount),galleryCandidates=Array(candidateCount),staticHomeMedia=false;"+
  "const chosen=1,storyboard={playing:true},playbackPaused=false;"+
  "const setPhotoPage=f=>page=typeof f==='function'?f(page):f;"+
  "const setInteractionKey=f=>interaction=f(interaction);"+
  "const setBrowsing=v=>browsing=v,setViewIndex=f=>viewIndex=typeof f==='function'?f(viewIndex):f;"+
  "const setMediaExpanded=f=>expanded=f(expanded);const onPause=()=>pauses++,onSelectSlide=()=>seeks++,setPinnedPhoto=()=>{};"+
  "const toggle=()=>{"+handler+"};"+
  source.slice(pageStart,pageEnd).replace("direction:number","direction")+
  source.slice(goStart,goEnd).replace("direction:number","direction").replaceAll("mediaExpanded","expanded")+
  "for(const action of actions){if(action==='toggle')toggle();else if(action==='next')nextPhotoPage(1);else go(action);if(browsing&&expanded)throw Error('gallery changed narration cursor');}"+
  "return {page,interaction,browsing,viewIndex,pauses,seeks,expanded};");
 assert.deepEqual(run(false,4,4,["toggle","next",1,-1]),{page:0,interaction:3,browsing:false,viewIndex:1,pauses:0,seeks:0,expanded:true});
 assert.deepEqual(run(false,1,4,[1]),{page:1,interaction:1,browsing:false,viewIndex:1,pauses:0,seeks:0,expanded:false});
 assert.equal(run(true,4,4,["toggle"]).browsing,false);
 assert.equal(run(false,4,4,[1]).viewIndex,2);
 assert.equal(run(false,4,4,[1]).browsing,true);
 assert.equal(run(true,4,1,[1]).interaction,0);
});


test("Omitting an already covered overview never promotes the next queued beat to opening relevance",()=>{
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const gate=hook.match(/photo\.title,subject,decision\.keywordCues,([^,]+),facet\?\.caption/)?.[1];
 assert.ok(gate);
 const opening=new Function("index","sharedOpeningCovered","return "+gate);
 const {spokenPhotos}=hudHudMediaTestModules();
 const match=spokenPhotos.hudHudLookupPhotoMatches;
 const detail="historic stone aqueduct";
 assert.equal(opening(0,false),true);
 assert.equal(opening(0,true),false);
 assert.equal(opening(1,false),false);
 assert.equal(opening(1,true),false);
 assert.equal(match("Sports car on road",detail,[],opening(0,true)),false);
 assert.ok(hook.includes("question,subjects,imageLimit,cuePolicy,sharedOpeningCovered"));
});


test("Unclassified opening and successor lookups require current subject evidence",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const match=spokenPhotos.hudHudLookupPhotoMatches;
 for(const opening of [true,false]){
  assert.equal(match("Sports car on road","historic stone aqueduct",[],opening),false);
  assert.equal(match("Historic stone aqueduct","historic stone aqueduct",[],opening),true);
  assert.equal(match("Portrait of a family","ceramic glazing technique",[],opening),false);
  assert.equal(match("Ceramic glazing technique","ceramic glazing technique",[],opening),true);
  assert.equal(match("","historic stone aqueduct",[],opening),false);
 }
});

test("Explore opening coverage excludes photos rejected by final source safety",()=>{
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const body=hook.match(/const sourceEligible=useCallback\(\(photo:HudHudImage\)=>\{([\s\S]*?)\n \},\[/)?.[1];
 assert.ok(body,"shared source safety predicate must exist");
 const eligible=new Function("photo","screenSubject","spaceDiscovery","screenQuery","question","compound","noWebPhotos","blockedMedia","hudHudScreenPosterCaptionMatches","hudHudBroadSpaceCaptionMatches","matchesContext","topicalTitle","visualEvidence","historicalImageEvidence","safeGalleryUrl","hudHudFamilyPhotoMetadataAllowed","hudHudPhotoIsSuitableDisplayFormat",body);
 const yes=()=>true;
 const check=(photo,screen=null,space=false,noWeb=false,blocked=false)=>eligible(photo,screen,space,"","family road trip",null,noWeb,blocked,()=>photo.screen!==false,()=>photo.space!==false,()=>photo.context!==false,yes,()=>photo.evidence!==false,()=>photo.historical!==false,value=>value,()=>photo.family!==false,()=>photo.format!==false);
 const photo={title:"Family road trip SUV with luggage",pageUrl:"https://fixture.invalid/source",imageUrl:"https://fixture.invalid/photo"};
 assert.equal(check(photo),true);
 for(const field of ["context","evidence","historical","family","format"])assert.equal(check({...photo,[field]:false}),false,field);
 assert.equal(check({...photo,pageUrl:""}),false);
 assert.equal(check({...photo,screen:false},{}),false);
 assert.equal(check({...photo,space:false},null,true),false);
 assert.equal(check(photo,null,false,true),false);
 assert.equal(check(photo,null,false,false,true),false);
 const {spokenPhotos}=hudHudMediaTestModules();
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(entry=>entry.id==="family-road-trip");
 assert.ok(topic);
 const pool=[photo,{...photo,imageUrl:photo.imageUrl+"2"},{...photo,imageUrl:photo.imageUrl+"3",historical:false}];
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered(pool,topic.query,url=>url),true);
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered(pool.filter(p=>check(p)),topic.query,url=>url),false);
 assert.ok(hook.includes("return Boolean(sourceEligible(photo)&&url&&"));
 assert.ok(hook.includes("if(!sourceEligible(photo)||!identity||seen.has(candidateKey)||!src||"));
});

test("Provided overview coverage counts distinct eligible assets, not duplicate provider rows",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const expression=source.match(/const matchingProvidedImages=([\s\S]*?);\n const searchedPhotos=/)?.[1];
 assert.ok(expression);
 const evaluate=new Function("line","question","privateConversation","compound","safeGalleryUrl","hudHudConversationNeedsNoWebPhotos","hudHudFamilyPhotoMetadataAllowed","hudHudPhotoIsSuitableDisplayFormat","topicalTitle","visualEvidence","historicalImageEvidence","hudHudHeelEvidence","hudHudPhotoIsRelevant","hudHudApprovedPlaceVisual","hudHudPhotoAssetKey","return "+expression);
 const count=(images,privateTurn=false,noWeb=false)=>evaluate({images,content:"Planning salah and halal meals"},"family road trip",privateTurn,null,value=>value||null,()=>noWeb,item=>item.family!==false,item=>item.format!==false,title=>!title.includes("unrelated"),title=>!title.includes("unsafe"),title=>!title.includes("wrong era"),title=>!title.includes("wrong shoe"),title=>!title.includes("wrong subject"),src=>!src.includes("rejected"),src=>src.split("?")[0]);
 const photo={title:"Family road trip SUV",imageUrl:"https://fixture.invalid/suv.jpg",pageUrl:"https://fixture.invalid/source"};
 assert.equal(count(Array.from({length:8},(_,i)=>({...photo,imageUrl:photo.imageUrl+"?w="+i}))),1);
 assert.equal(count(Array.from({length:8},(_,i)=>({...photo,imageUrl:photo.imageUrl+i}))),8);
 assert.equal(count([{...photo,imageUrl:"",thumbnailUrl:photo.imageUrl}]),1);
 assert.equal(count([{...photo,imageUrl:""}]),0);
 assert.equal(count([{...photo,pageUrl:""}]),0);
 for(const title of ["unrelated","unsafe","wrong era","wrong shoe","wrong subject"])assert.equal(count([{...photo,title}]),0,title);
 assert.equal(count([{...photo,family:false},{...photo,format:false}]),0);
 assert.equal(count([{...photo,imageUrl:"https://fixture.invalid/rejected"}]),0);
 assert.equal(count([photo],true),0);
 assert.equal(count([photo],false,true),0);
});

test("Narrated reservation uses the actual safe display rendition and its asset identity",()=>{
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const body=hook.match(/ const eligible=(combined\.(?:filter|flatMap)\(photo=>\{[\s\S]*?\n \}\));/)?.[1];
 assert.ok(body);
 const reserve=new Function("combined","seen","safeGalleryUrl","hudHudPhotoAssetKey","sourceEligible","hudHudApprovedPlaceVisual","question","answer","return "+body);
 const safe=value=>typeof value==="string"&&value.startsWith("https://fixture.invalid/")?value:null;
 const run=photos=>reserve(photos,new Set(),safe,url=>url.split("?")[0],photo=>photo.allowed!==false,src=>!src.includes("unapproved"),"family road trip","Planning salah and halal food");
 const image=(name,extra={})=>({title:"Planning salah",imageUrl:"https://fixture.invalid/"+name,pageUrl:"https://fixture.invalid/source",...extra});
 const a=image("prayer.jpg"),b=image("food.jpg",{title:"Halal food"});
 assert.deepEqual(run([a,b]).map(p=>p.imageUrl),[a.imageUrl,b.imageUrl]);
 assert.deepEqual(run([image("prayer.jpg",{imageUrl:"javascript:invalid",thumbnailUrl:a.imageUrl})]).map(p=>p.imageUrl),[a.imageUrl]);
 assert.equal(run([image("invalid",{imageUrl:"javascript:invalid"})]).length,0);
 assert.equal(run([image("unapproved.jpg")]).length,0);
 assert.equal(run([image("prayer.jpg",{allowed:false})]).length,0);
 assert.equal(run([a,image("prayer.jpg?w=640")]).length,1);
 assert.equal(run([image("bad",{imageUrl:"bad",thumbnailUrl:a.imageUrl}),image("bad",{imageUrl:"bad",thumbnailUrl:b.imageUrl})]).length,2);
 assert.equal(run([a,{...a,title:"Family learning"}]).length,2);
 assert.equal(run([a])[0].pageUrl,a.pageUrl);
});


test("Explore opening coverage uses the same approved rendition and canonical identity as reservation",()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const verify=new Function("source","function run(source,photos){\n const expr=source.match(/const shared=useMemo\\(\\(\\)=>(visibleSearchResults\\.(?:filter|flatMap)\\(photo=>\\{[\\s\\S]*?\\n \\}\\)),/)?.[1];\n if(!expr)throw Error(\"shared expression missing\");\n return new Function(\"visibleSearchResults\",\"safeGalleryUrl\",\"sourceEligible\",\"africaRequest\",\"hudHudPhotoIsRelevant\",\"hudHudApprovedPlaceVisual\",\"question\",\"answer\",\"return \"+expr)(photos,v=>typeof v===\"string\"&&v.startsWith(\"https://fixture.invalid/\")?v:null,p=>p.allowed!==false,()=>false,()=>true,u=>!u.includes(\"rejected\"),\"family road trip\",\"Planning salah\");\n}\nconst a={title:\"Family road trip SUV\",imageUrl:\"https://fixture.invalid/a.jpg\",pageUrl:\"https://fixture.invalid/source\"};\nconst b={...a,imageUrl:\"https://fixture.invalid/b.jpg\"},c={...a,imageUrl:\"https://fixture.invalid/c.jpg\"};\nconst thumb=\"https://fixture.invalid/thumb.jpg\",bad=\"javascript:bad\",rejected=\"https://fixture.invalid/rejected.jpg\";\nconst cases=[\n [[a,b,c],[a.imageUrl,b.imageUrl,c.imageUrl]],\n [[{...a,imageUrl:bad,thumbnailUrl:thumb}],[thumb]],\n [[{...a,imageUrl:rejected,thumbnailUrl:thumb}],[]],\n [[{...a,thumbnailUrl:rejected}],[a.imageUrl]],\n [[{...a,imageUrl:bad,thumbnailUrl:bad}],[]],\n [[{...a,allowed:false}],[]],\n [[{...a,imageUrl:bad,thumbnailUrl:thumb},{...b,imageUrl:\"bad\",thumbnailUrl:thumb}], [thumb,thumb]],\n [[{...a,imageUrl:bad,thumbnailUrl:thumb},{...b,imageUrl:\"bad\",thumbnailUrl:b.imageUrl}], [thumb,b.imageUrl]]\n];\nreturn cases.map(([photos,expected])=>JSON.stringify(run(source,photos).map(p=>p.imageUrl))===JSON.stringify(expected));");
 assert.deepEqual(verify(source),Array(8).fill(true));
});


test("Candidate publication preserves distinct source evidence before final narrated approval",()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const verify=new Function("source","const block=source.match(/const candidateDepth=Math\\.max\\(0,\\.\\.\\.results\\.map\\(group=>group\\.length\\)\\);[\\s\\S]*?\\n   setData\\(\\{key,images:combined\\}\\);/)?.[0];\nif(!block)throw Error(\"candidate publication loop missing\");\nconst run=new Function(\"results\",\"safeGalleryUrl\",\"hudHudPhotoAssetKey\",\"const seen=new Set();const combined=[];\"+block.replace(/setData\\(\\{key,images:combined\\}\\);/,\"return combined;\"));\nconst safe=v=>typeof v===\"string\"&&v.startsWith(\"https://fixture.invalid/\")?v:null;\nconst asset=v=>v.split(\"?\")[0];\nconst a={title:\"Family learning\",imageUrl:\"https://fixture.invalid/a.jpg\",pageUrl:\"https://fixture.invalid/unapproved\"};\nconst b={...a,pageUrl:\"https://fixture.invalid/approved\"};\nconst bad={...a,pageUrl:\"javascript:bad\"};\nconst resize={...b,imageUrl:b.imageUrl+\"?w=600\"};\nconst other={...b,title:\"Family bonding\"};\nconst cases=[[[[bad],[b]],[b]],[[[a],[b]],[a,b]],[[[b],[resize]],[b,resize]],[[[b],[other]],[b,other]],[[[bad]],[]],[[[b],[b]],[b]]];\nreturn cases.map(([groups,expected])=>JSON.stringify(run(groups,safe,asset))===JSON.stringify(expected));");
 assert.deepEqual(verify(source),Array(6).fill(true));
});

test("Candidate evidence variants cannot hide the only eligible narration photo",()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const publishBody=source.match(/const candidateDepth=Math\.max\(0,\.\.\.results\.map\(group=>group\.length\)\);[\s\S]*?\n   setData\(\{key,images:combined\}\);/)?.[0];
 const eligibleBody=source.match(/ const eligible=(combined\.(?:filter|flatMap)\(photo=>\{[\s\S]*?\n \}\));/)?.[1];
 assert.ok(publishBody&&eligibleBody);
 const publish=new Function("results","safeGalleryUrl","hudHudPhotoAssetKey","const seen=new Set();const combined=[];"+publishBody.replace(/setData\(\{key,images:combined\}\);/,"return combined;"));
 const eligible=new Function("combined","seen","safeGalleryUrl","hudHudPhotoAssetKey","sourceEligible","hudHudApprovedPlaceVisual","question","answer","return "+eligibleBody);
 const safe=v=>typeof v==="string"&&v.startsWith("https://fixture.invalid/")?v:null;
 const asset=v=>v.split("?")[0];
 // Model the existing metadata and place gates independently of the candidate
 // key. The final visible pool must still dedup by actual canonical asset.
 const approved=p=>p.source!=="stock preview"&&(!p.thumbnailUrl||Boolean(safe(p.thumbnailUrl)))&&Boolean(safe(p.imageUrl));
 const place=src=>!src.includes("unapproved");
 const run=groups=>eligible(publish(groups,safe,asset),new Set(),safe,asset,approved,place,"family road trip","Planning salah");
 const a={title:"Planning salah",imageUrl:"https://fixture.invalid/prayer.jpg",pageUrl:"https://fixture.invalid/source",source:"Verified"};
 const goodResize={...a,imageUrl:a.imageUrl+"?w=600"};
 const badSource={...a,source:"stock preview"};
 const badThumbnail={...a,thumbnailUrl:"javascript:bad"};
 const badRendition={...a,imageUrl:a.imageUrl+"?variant=unapproved"};
 const food={...a,title:"Halal meals",imageUrl:"https://fixture.invalid/food.jpg"};
 assert.deepEqual(run([[badSource],[a]]),[a]);
 assert.deepEqual(run([[badThumbnail],[a]]),[a]);
 assert.deepEqual(run([[badRendition],[a]]),[a]);
 assert.deepEqual(run([[a],[goodResize]]),[a]);
 assert.deepEqual(run([[a],[a]]),[a]);
 assert.deepEqual(run([[badThumbnail],[food,a]]),[food,a]);
 assert.deepEqual(run([[badSource],[badThumbnail],[badRendition]]),[]);
});

test("Brave ingestion retains distinct captions for the same original until segment relevance",()=>{
 const item=(title,id="prayer")=>({title,url:"https://fixture.invalid/article",
  thumbnail:{src:"https://fixture.invalid/thumb/"+id+".jpg"},
  properties:{url:"https://fixture.invalid/image/"+id+".jpg"}});
 for(const title of ["Family minivan with luggage","Muslim prayer in mosque","Halal meals","Children reading books","Family bonding outdoors"]){
  const photos=parseBravePhotos({results:[item("Sports car racing"),item(title),item(title)]});
  assert.deepEqual(photos.map(p=>p.title),["Sports car racing",title]);
  assert.deepEqual(interleaveHudHudProviderPhotos([photos],p=>p.title===title).map(p=>p.title),[title]);
 }
 assert.deepEqual(parseBravePhotos({results:[item("Prayer"),item("<b>Prayer</b>"),item("Prayer","other")]}).map(p=>p.imageUrl),
  ["https://fixture.invalid/image/prayer.jpg","https://fixture.invalid/image/other.jpg"]);
 assert.deepEqual(parseBravePhotos({results:[{...item("Prayer"),url:"http://fixture.invalid"},item(" "),
  {...item("Prayer"),thumbnail:{src:"https://127.0.0.1/image.jpg"}}]}),[]);
 const server=readFileSync(new URL("../lib/server/one-muslim-image-search.ts",import.meta.url),"utf8");
 assert.match(server,/return \{images:parseBravePhotos\(await response\.json\(\)\),error:null\}/);
});

test("Family metadata rejection precedes provider asset reservation for each segment",()=>{
 const subjects=["Family minivan with luggage","Muslim prayer in mosque","Halal meals","Children reading books","Family bonding outdoors"];
 for(const title of subjects){
  const safe={title,pageUrl:"https://commons.wikimedia.org/wiki/File:Family.jpg",
   imageUrl:"https://upload.wikimedia.org/family.jpg",thumbnailUrl:"https://upload.wikimedia.org/family.jpg",source:"Wikimedia Commons"};
  const unsafe={...safe,thumbnailUrl:"https://plus.unsplash.com/preview.jpg"};
  assert.equal(hudHudFamilyPhotoMetadataAllowed(unsafe),false);
  assert.equal(hudHudFamilyPhotoMetadataAllowed(safe),true);
  assert.deepEqual(interleaveHudHudProviderPhotos([[unsafe],[safe,safe]],
   p=>hudHudFamilyPhotoMetadataAllowed(p)&&p.title===title),[safe]);
 }
 const server=readFileSync(new URL("../lib/server/one-muslim-image-search.ts",import.meta.url),"utf8");
 assert.match(server,/const relevantCandidate=[^;]+hudHudFamilyPhotoMetadataAllowed\(photo\)&&matchesContext\(photo.title,normalized\)/);
 assert.match(server,/const candidates=unique\([^;]+,relevantCandidate\)/);
});

test("A successful response for another narration segment cannot poison the subject cache",()=>{
 const ids=["family-road-trip","salah-prayer","halal-meals","family-learning","family-bonding"];
 const subjects=ids.map(id=>HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id===id).query);
 for(const subject of subjects){
  assert.equal(hudHudImageResponseMatches(subject," "+subject.toUpperCase().replace(/ /g,"  ")+" "),true);
  for(const other of subjects.filter(q=>q!==subject))
   assert.equal(hudHudImageResponseMatches(subject,other),false);
 }
 for(const invalid of [undefined,null,"",{},42])
  assert.equal(hudHudImageResponseMatches(subjects[0],invalid),false);
 assert.equal(hudHudImageResponseMatches("protocell early life reproduction scientific illustration",
  "protocell early life reproduction scientific illustration"),true);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const check=hook.indexOf("if(!hudHudImageResponseMatches(expectedQuery,payload?.query))");
 assert.ok(check>=0&&check<hook.indexOf("rankHudHudImageResults(payload.results,subject)")&&
  check<hook.indexOf("cache.set(key,{time:Date.now(),images"));
 assert.match(hook,/const requested=searchTerm\(subject\.trim\(\)/);
 assert.match(hook,/const expectedQuery=\(hudHudCellScienceQuery\(requested\)\|\|requested\)/);
});

test("Live sentence focus advances to each explicit family travel activity rather than the first heading",()=>{
 const question="what about Muslim family road trip car";
 const sentences=["Choose a family car for travel.","Planning Salah is important.","Pack halal meals.",
  "Try educational games.","Spend time on family bonding."];
 const narration=sentences.join(" ");
 const ids=["family-road-trip","salah-prayer","halal-meals","family-learning","family-bonding"];
 const captions=["Family minivan packed for road trip","Muslims praying in a mosque","Halal food picnic",
  "Children reading educational books","Family bonding together at a picnic"];
 for(let i=0;i<sentences.length;i++){
  const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id===ids[i]);
  const offset=narration.indexOf(sentences[i]);
  for(const cursor of [offset,offset+Math.floor(sentences[i].length/2)]){
   const subject=sentenceSubject(question,narration,cursor);
   assert.equal(subject,topic.query);
   assert.equal(matchesContext(captions[i],subject),true);
   assert.equal(matchesContext("Sports car racing",subject),false);
  }
 }
 const heading="Planning Salah: Stop for prayers during a family road trip.";
 assert.equal(sentenceSubject(question,heading,0),HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id==="salah-prayer").query);
});

test("Bounded public topics outside the family-travel fixture own their live sentence and caption",()=>{
 const cases=[
  ["How do cars and clean energy work?","A car travels. Solar panels generate power.","Solar panels generate","solar-panels","Solar panels on a rooftop","Sports car racing"],
  ["Tell me about dogs and technology","A dog runs. Robots assemble equipment.","Robots assemble","robots","Robot robotics technology","Running dog"],
  ["Explain cars and geography","Cars travel. Waterfalls cascade.","Waterfalls cascade","waterfalls","Waterfall landscape","Car on road"]
 ];
 for(const [question,narration,marker,id,valid,invalid] of cases){
  const query=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id===id).query;
  for(const offset of [narration.indexOf(marker),narration.indexOf(marker)+4]){
   assert.equal(sentenceSubject(question,narration,offset),query);
   assert.equal(matchesContext(valid,query),true);
   assert.equal(matchesContext(invalid,query),false);
  }
 }
 assert.equal(sentenceSubject("","A dog is running. Squirrels gather food.",5).trim(),"A dog is running.");
 assert.match(sentenceSubject("","A dog is running. Squirrels gather food.",23),/Squirrels/);
 assert.equal(sentenceSubject("blue whale","Whales migrate.",5),"blue whale");
 assert.equal(matchesContext("Red car","blue car"),false);
 assert.equal(matchesContext("Giant panda","red panda"),false);
});

test("Earlier family activity headings cannot override subsequent explicit public subjects",()=>{
 const cases=[
  ["Family road trip and nature","Choose a family car for travel. Waterfalls cascade.","Waterfalls","waterfalls","Waterfall in a forest","Family minivan with luggage"],
  ["Family road trip and worship","Pack halal meals. Hajj brings pilgrims together.","Hajj","hajj-kaaba","Hajj pilgrims near Kaaba","Halal food picnic"],
  ["Family travel and science","Planning Salah is important. Solar panels generate power.","Solar panels","solar-panels","Solar panels on rooftop","Muslim prayer in mosque"],
  ["Travel and robotics","Enjoy family bonding. Robots assemble equipment.","Robots","robots","Robot robotics technology","Family bonding outdoors"],
  ["Family travel and wildlife","Try educational games. Cheetahs run quickly.","Cheetahs","cheetahs","Cheetah wildlife safari","Children reading educational books"]
 ];
 for(const [question,narration,marker,id,valid,invalid] of cases){
  const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id===id);
  for(const offset of [narration.indexOf(marker),narration.indexOf(marker)+3]){
   const query=sentenceSubject(question,narration,offset);
   assert.equal(query,topic.query);
   assert.equal(matchesContext(valid,query),true);
   assert.equal(matchesContext(invalid,query),false);
  }
 }
 const breed=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id==="greyhounds").query;
 assert.equal(matchesContext("Beagle running outdoors",breed),false);
 assert.equal(matchesContext("Greyhound dog running outdoors",breed),true);
});

test("Implicit narration continues the most recent explicit beat, never the opening or future topic",()=>{
 const cases=[
  ["Muslim family road trip car","Choose a family car for travel. Pack halal meals. Keep them fresh. Planning Salah is important. Stop on time.","Keep them","halal-meals","Halal food picnic","Family minivan with luggage"],
  ["Family travel and science","Choose a family car. Solar panels generate power. They work in daylight. Robots assemble equipment.","They work","solar-panels","Solar panels on rooftop","Family minivan with luggage"],
  ["Family trip","Choose a family car. Enjoy family bonding. Make memories together. Planning Salah is important.","Make memories","family-bonding","Family bonding outdoors","Family minivan with luggage"],
  ["Family travel","Choose a family car. Educational games help. They are fun. Pack halal meals.","They are","family-learning","Children reading educational books","Halal food picnic"],
  ["Family road trip","Choose a family car. Planning Salah is important. Stop on time. Pack halal meals.","Stop on","salah-prayer","Muslim prayer in mosque","Halal food picnic"]
 ];
 for(const [question,narration,marker,id,valid,invalid] of cases){
  const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id===id);
  for(const offset of [narration.indexOf(marker),narration.indexOf(marker)+3]){
   const query=sentenceSubject(question,narration,offset);
   assert.equal(query,topic.query);
   assert.equal(matchesContext(valid,query),true);
   assert.equal(matchesContext(invalid,query),false);
  }
 }
});

test("Implicit opening speech must not select a not-yet-narrated subject",()=>{
 const cases=[
  ["family road trip","Here are a few ideas. Pack halal meals.","few ideas","family road trip minivan SUV luggage"],
  ["family road trip car","Here are a few ideas. Planning Salah is important.","few ideas","family road trip minivan SUV luggage"],
  ["show me a blue car","Here are a few ideas. A dog is running.","few ideas","show me a blue car"],
  ["squirrel","Here are a few ideas. A dog is running.","few ideas","squirrel"],
  ["Tell me about ideas","Here are a few ideas. A dog is running.","few ideas",""],
  ["Tell me about ideas","Here are a few ideas. Pack halal meals.","few ideas",""],
  ["Family travel","Choose a family car. Pack halal meals. Keep them fresh. Planning Salah is important.","Keep them","halal food meals picnic"]
 ];
 for(const [question,narration,marker,expected] of cases){
  for(const offset of [narration.indexOf(marker),narration.indexOf(marker)+3])
   assert.equal(sentenceSubject(question,narration,offset),expected,question+" / "+marker);
 }
});

test("Early Home previews cannot override uncued live narration",()=>{
 const card=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const expression=card.match(/const displayedPreview=([\s\S]*?);/)?.[1];
 assert.ok(expression);
 const select=Function("hasReply","manualPhoto","activeCue","previewCandidate","exactBeat","hudHudPhotoMatchesSpokenCue","matchesContext","return ("+expression+");");
 const matchesCue=(title,cue)=>matchesContext(title,cue.query);
 const car={title:"Family minivan with luggage"}, sports={title:"Sports car racing"};
 const cases=[
  ["family-road-trip",car],["salah-prayer",{title:"Muslims praying in a mosque"}],
  ["halal-meals",{title:"Halal food picnic"}],["family-learning",{title:"Children reading educational books"}],
  ["family-bonding",{title:"Family bonding together outdoors"}]
 ];
 for(const [id,valid] of cases){
  const beat=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id===id).query;
  assert.equal(select(true,null,null,valid,beat,matchesCue,matchesContext),valid);
  assert.equal(select(true,null,null,sports,beat,matchesCue,matchesContext),null);
  if(id!=="family-road-trip")assert.equal(select(true,null,null,car,beat,matchesCue,matchesContext),null);
  assert.equal(select(false,null,null,car,beat,matchesCue,matchesContext),car);
  assert.equal(select(true,valid,null,car,beat,matchesCue,matchesContext),null);
  assert.equal(select(true,null,{query:beat},valid,"unrelated",matchesCue,matchesContext),valid);
  assert.equal(select(true,null,{query:beat},sports,"unrelated",matchesCue,matchesContext),null);
 }
 assert.equal(select(true,null,null,car,"",matchesCue,matchesContext),car);
 assert.equal(select(true,null,null,null,"",matchesCue,matchesContext),null);
});

test("Generic family activities cannot substitute a car photo for learning or bonding",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const cases=[
  ["family-learning","Family sports car activities",false],
  ["family-learning","Family road trip activities",false],
  ["family-learning","Children outdoor activities",false],
  ["family-learning","Children reading educational books",true],
  ["family-learning","Family learning",true],
  ["family-learning","Family playing educational games",true],
  ["family-bonding","Family SUV activities",false],
  ["family-bonding","Family sports car activities",false],
  ["family-bonding","Family road trip activities",false],
  ["family-bonding","Family bonding outdoors",true],
  ["family-bonding","Family together at a picnic",true],
  ["family-bonding","Parents and children playing",true]
 ];
 const cues=hudHudVisualKeywordCues("Explain family travel activities",
  "1. Entertainment and Learning: Read books.\n2. Family Bonding: Spend time together.");
 for(const [id,title,expected] of cases){
  const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(entry=>entry.id===id);
  const cue=cues.find(entry=>entry.query===topic?.query);
  assert.ok(topic&&cue,id);
  assert.equal(topic.caption.test(title),expected,title);
  assert.equal(spokenPhotos.hudHudLookupPhotoMatches(title,topic.query,cues,false),expected,title);
  assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(title,cue),expected,title);
 }
});


test("Shared opening coverage uses the same strict narrated evidence as segment lookup",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const topic=HUDHUD_PUBLIC_PHOTO_TOPICS.find(t=>t.id==="cheetahs");
 assert.ok(topic);
 const cue={query:topic.query,spoken:"cheetah",kind:"topic",start:0,end:7};
 const photo=(id,title)=>({imageUrl:"https://fixture.invalid/"+id+".jpg",title});
 const key=url=>url.split("?")[0];
 const good=[photo("one","Cheetah running"),photo("two","Cheetah in grass"),photo("three","Cheetah wildlife")];
 const mixed=[photo("four","Cheetah and leopard"),photo("five","Cheetah and lion"),photo("six","Cheetah and tiger")];
 for(const title of mixed.map(p=>p.title)){
  assert.equal(spokenPhotos.hudHudLookupPhotoMatches(title,topic.query,[cue],true),false);
  assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(title,{...cue,query:" "+topic.query.toUpperCase().replaceAll(" ","  ")+" "}),false);
 }
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered(mixed,topic.query,key,[cue]),false);
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered([...good.slice(0,2),...mixed],topic.query,key,[cue]),false);
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered(good,topic.query,key,[cue]),true);
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered([...good.slice(0,2),{...good[0],imageUrl:good[0].imageUrl+"?w=800"}],topic.query,key,[cue]),false);
});

test("Formatting aliases cannot consume another narration subject's reserved photo",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const prayer=HUDHUD_PUBLIC_PHOTO_TOPICS.find(topic=>topic.id==="salah-prayer");
 const meals=HUDHUD_PUBLIC_PHOTO_TOPICS.find(topic=>topic.id==="halal-meals");
 const cue=(query,spoken,start)=>({query,spoken,start,end:start+spoken.length,kind:"topic"});
 const cues=[cue(prayer.query,"Planning Salah",0),cue("  "+prayer.query.toUpperCase().replace(/ /g,"  ")+"  ","Salah",120),cue(meals.query,"Halal food",240)];
 const photo=(title,id)=>({title,imageUrl:"https://fixture.invalid/"+id+".jpg"});
 const a=photo("Muslims praying in a mosque","prayer1");
 const b=photo("Muslim prayer in mosque","prayer2");
 const c=photo("Halal food picnic","meal");
 const pool=[a,b,c],key=url=>url;
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,pool,key);
 assert.equal(assigned.size,2);
 assert.equal(assigned.get(prayer.query.toLowerCase()),a);
 assert.equal(assigned.get(meals.query.toLowerCase()),c);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(pool,cues,2,key),[a,c]);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos(pool,cues,3,key),[a,c,b]);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos([a,b],cues,2,key),[a,b]);
});


test("Upcoming narration lookup and shared provider cache use the same whitespace-normalized subject identities",()=>{
 const source=readFileSync(new URL("../app/lib/hudhud-spoken-photo-sync.ts",import.meta.url),"utf8");
 const body=source.match(/export function hudHudNextSpokenPhoto[\s\S]*?\|null\{([\s\S]*?)\n\}/)?.[1];
 assert.ok(body);
 const nextPhoto=new Function("question","narration","activeChar","photos","hudHudVisualKeywordCues","hudHudAssignSpokenPhotos","hudHudSpokenCueAtChar","hudHudPhotoAssetKey",body);
 const prayer={query:"Muslim prayer mosque",start:0};
 const meal={query:"  HALAL   food picnic  ",start:100};
 const image={title:"Halal food picnic",imageUrl:"https://fixture.invalid/meal.jpg"};
 const lookup=()=>new Map([["halal food picnic",image]]);
 assert.deepEqual(nextPhoto("","",0,[image],()=>[prayer,meal],lookup,(cues,char)=>cues.filter(cue=>cue.start<=char).at(-1)||null,url=>url.split("?")[0]),{cue:meal,photo:image});
 assert.equal(nextPhoto("","",100,[image],()=>[prayer,meal],lookup,(cues,char)=>cues.filter(cue=>cue.start<=char).at(-1)||null,url=>url.split("?")[0]),null);
 assert.equal(nextPhoto("","",0,[],()=>[prayer,meal],()=>new Map(),(cues,char)=>cues.filter(cue=>cue.start<=char).at(-1)||null,url=>url.split("?")[0]),null);
 const missing={query:"family learning",start:50};
 assert.deepEqual(nextPhoto("","",0,[image],()=>[prayer,missing,meal],lookup,(cues,char)=>cues.filter(cue=>cue.start<=char).at(-1)||null,url=>url.split("?")[0]),{cue:meal,photo:image});
 assert.equal(nextPhoto("","",NaN,[image],()=>[meal],lookup,(cues,char)=>cues.filter(cue=>cue.start<=char).at(-1)||null,url=>url.split("?")[0]),null);
 assert.equal(nextPhoto("","",-1,[image],()=>[meal],lookup,(cues,char)=>cues.filter(cue=>cue.start<=char).at(-1)||null,url=>url.split("?")[0]),null);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const keyExpression=hook.match(/const key=(visualVersion[^;]+);/)?.[1];
 assert.ok(keyExpression);
 const key=new Function("visualVersion","subject","return "+keyExpression);
 assert.equal(key("v1","  HALAL   food picnic  "),key("v1","halal food picnic"));
 assert.notEqual(key("v1","halal food picnic"),key("v1","Muslim prayer mosque"));
 assert.notEqual(key("v1","halal food picnic"),key("v2","halal food picnic"));
});


test("Shared subject aliases retain all narrated heading evidence in coverage and allocation",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const q="engine oil";
 const cue=(query,heading,start)=>({query,spoken:heading,start,end:start+heading.length,kind:"topic",openHeading:{subject:q,heading}});
 const cues=[cue("engine oil","Cooling",0),cue(" ENGINE  OIL ","Lubrication",100)];
 const photo=(title,id)=>({title,imageUrl:"https://fixture.invalid/"+id+".jpg"});
 const cooling=photo("Engine oil cooling","cool");
 const lubrication=photo("Engine oil lubrication","lube");
 const both=photo("Engine oil cooling and lubrication","both");
 const key=url=>url;
 const assign=pool=>spokenPhotos.hudHudAssignSpokenPhotos(cues,pool,key);
 assert.equal(assign([cooling,lubrication,both]).get(q),both);
 assert.equal(assign([cooling,lubrication]).has(q),false);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos([cooling,lubrication,both],cues,1,key),[both]);
 assert.equal(spokenPhotos.hudHudLookupPhotoMatches(cooling.title,q,cues,true),false);
 assert.equal(spokenPhotos.hudHudLookupPhotoMatches(both.title,q,cues,true),true);
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered([cooling,photo(cooling.title,"cool2"),photo(cooling.title,"cool3")],q,key,cues),false);
});


test("Look-ahead skips the already assigned current asset across repeated narration cues",()=>{
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=[{query:"prayer",start:0},{query:"prayer",start:30},{query:"meals",start:60}];
 const first="https://fixture.invalid/prayer.jpg";
 const second="https://fixture.invalid/meals.jpg";
 const resolve=cue=>cue.query==="meals"?second:cue.start===30?first+"?w=640":first;
 assert.equal(spokenPhotos.hudHudNextAssignedPhotoSrc(cues,0,resolve),second);
 assert.equal(spokenPhotos.hudHudNextAssignedPhotoSrc(cues.slice(0,2),0,resolve),null);
 assert.equal(spokenPhotos.hudHudNextAssignedPhotoSrc(cues,0,resolve,40),null);
 assert.equal(spokenPhotos.hudHudNextAssignedPhotoSrc(cues,0,cue=>cue.start===0?null:resolve(cue)),first+"?w=640");
});


test("Encoded path separators never merge distinct narrated photo assets",()=>{
 const pairs=[
  ["https://fixture.invalid/Prayer%2FMeal.jpg","https://fixture.invalid/Prayer/Meal.jpg",false],
  ["https://fixture.invalid/Prayer//Meal.jpg","https://fixture.invalid/Prayer/Meal.jpg",false],
  ["https://fixture.invalid/image%3Fid=meal","https://fixture.invalid/image?id=meal",false],
  ["https://fixture.invalid/Prayer%252FMeal.jpg","https://fixture.invalid/Prayer%2FMeal.jpg",false],
  ["https://fixture.invalid/%ZZ?id=meal","https://fixture.invalid/%ZZ?id=prayer",false],
  ["https://fixture.invalid/%4Deal.jpg?width=640","https://fixture.invalid/Meal.jpg?width=800",true],
  ["https://fixture.invalid/Prayer%2fMeal.jpg?width=640","https://fixture.invalid/Prayer%2FMeal.jpg?width=800",true],
  ["https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Family_Meal.jpg/640px-Family_Meal.jpg","https://upload.wikimedia.org/wikipedia/commons/a/ab/Family_Meal.jpg",true],
  ["https://fixture.invalid/Meal.jpg","https://fixture.invalid/meal.jpg",false],
  ["https://fixture.invalid/image?id=meal&width=640","https://fixture.invalid/image?width=800&id=meal",true]
 ];
 for(const [a,b,equal] of pairs)assert.equal(hudHudPhotoAssetKey(a)===hudHudPhotoAssetKey(b),equal,a+" / "+b);
 const {spokenPhotos}=hudHudMediaTestModules();
 const cues=hudHudVisualKeywordCues("Explain Muslim family travel","1. Planning Salah: Stop for prayers.\n2. Halal Food: Bring meals.");
 const prayer={title:"Muslims praying in mosque",imageUrl:pairs[0][0]};
 const meal={title:"Halal food picnic",imageUrl:pairs[0][1]};
 const chosen=spokenPhotos.hudHudReserveSpokenPhotos([prayer,meal],cues,2,hudHudPhotoAssetKey);
 assert.equal(chosen.length,2);
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,chosen,hudHudPhotoAssetKey);
 assert.equal(assigned.get("muslim salah prayer mosque"),prayer);
 assert.equal(assigned.get("halal food meals picnic"),meal);
});

test("Verified shared opening cannot reenter the bounded network queue through exact or facet aliases",()=>{
 const {director}=hudHudMediaTestModules();
 const pick=director.hudHudBoundedTopicSearch;
 const opening="family road trip minivan SUV luggage";
 const prayer="Muslim salah prayer mosque",meal="halal food meals picnic",learning="family children educational activities books games";
 const alias=opening.toUpperCase().replaceAll(" ","  ");
 const cases=[
  [alias,[prayer,meal],[opening,learning],[prayer,meal],opening,[prayer,meal,learning]],
  ["",[prayer,meal],[alias,learning],[prayer,meal],opening,[prayer,meal,learning]],
  ["",[prayer,opening,meal],[alias],[prayer,opening,meal],opening,[prayer,meal]],
  [opening,[prayer,meal],[alias,learning],[prayer,meal],"",[opening,prayer,meal,learning]],
  [alias,[prayer,meal],Array.from({length:9},(_,i)=>"facet "+i),[prayer,meal],opening,[prayer,meal,...Array.from({length:8},(_,i)=>"facet "+i)]],
  ["",[prayer,meal],[learning],[prayer,meal],opening,[prayer,meal,learning]]
 ];
 for(const [exact,base,facets,cues,covered,expected] of cases)
  assert.deepEqual(pick(exact,base,facets,cues,covered),expected);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.ok(hook.includes("sharedOpeningCovered?decision.topics[0]:undefined"));
});


test("Normalized facet labels preserve caption evidence for queued and shared opening photos",()=>{
 const facets=hudHudVisualFacetQueries("Show me different mountains");
 const alias="  SNOWY   MOUNTAIN LANDSCAPE ";
 const facet=hudHudVisualFacetForSubject(facets,alias);
 assert.ok(facet);
 assert.equal(facet.caption.test("Snowy mountain peaks"),true);
 assert.equal(facet.caption.test("Desert mountain landscape"),false);
 assert.equal(hudHudVisualFacetForSubject(facets,"mountain nature landscape"),undefined);
 assert.equal(hudHudVisualFacetForSubject(facets,""),undefined);
 const photos=[{title:"Desert mountain landscape"},{title:"Rocky mountain ridge"},{title:"Forested mountain peak"},{title:"Snowy mountain peaks"}];
 assert.deepEqual(photos.filter(photo=>facet.caption.test(photo.title)).map(photo=>photo.title),["Snowy mountain peaks"]);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.ok(hook.includes("hudHudVisualFacetForSubject(facets,subject)"));
 assert.ok(hook.includes("hudHudSharedOpeningCovered(openingCandidates,"));
});


test("Shared Explore media evaluates each narrated subject rather than the entire answer",()=>{
 const cues=hudHudVisualKeywordCues("Tell me about these US places","New York, California, and Texas each has different landmarks.");
 assert.equal(cues.length,3);
 const gate=(title,passage)=>passage==="New York"?title.includes("Statue of Liberty"):passage==="California"?title.includes("Hollywood Sign"):passage==="Texas"?title.includes("Texas state"):false;
 for(const title of ["Statue of Liberty view","Hollywood Sign above the hills","Texas state outline map"]){
  assert.equal(hudHudSharedPhotoMatchesPresentation(title,cues,passage=>gate(title,passage)),true,title);
 }
 assert.equal(hudHudSharedPhotoMatchesPresentation("Sports car",cues,()=>false),false);
 assert.equal(hudHudSharedPhotoMatchesPresentation("Sports car",cues,passage=>passage==="Texas"),false);
 assert.equal(hudHudSharedPhotoMatchesPresentation("Hollywood Sign",cues,()=>false),false);
 assert.equal(hudHudSharedPhotoMatchesPresentation("Overview",[],passage=>passage===""),true);
 assert.equal(hudHudSharedPhotoMatchesPresentation("Resolved answer image",[],passage=>passage==="Resolved narration","Resolved narration"),true);
 assert.equal(hudHudSharedPhotoMatchesPresentation("Wrong image",cues,passage=>passage==="Resolved narration","Resolved narration"),false);
 const hook=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 assert.ok(hook.includes("hudHudSharedPhotoMatchesPresentation(photo.title,decision.keywordCues,"));
 assert.ok(hook.includes("sourceEligible(photo)"));
});

test("Presenter rejects unsourced and private-turn photos before reserving narrated assets",()=>{
 const source=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const start=source.indexOf("const eligible=",source.indexOf(" const mediaPhotos=useMemo"));
 const end=source.indexOf("  const cap=",start);
 assert.ok(start>=0&&end>start);
 const names=["privateConversation","hudHudConversationNeedsNoWebPhotos","question","line","searchedPhotos","viablePhotoSrc","hudHudPhotoAssetKey","topicalTitle","visualEvidence","compound","safeGalleryUrl","hudHudHeelEvidence","historicalImageEvidence","hudHudFamilyPhotoMetadataAllowed","hudHudPhotoIsSuitableDisplayFormat","isBlockedPhoto","africaRequest","hudHudPhotoIsRelevant","visualQuestion","mediaPlan","sceneTopics","scenes","hudHudPhotoMatchesSpokenCue","hudHudSourceMatchesSubject","hudHudApprovedPlaceVisual"];
 const evaluate=new Function(...names,"const seen=new Set();"+source.slice(start,end)+"return eligible;");
 const safe=v=>typeof v==="string"&&v.startsWith("https://fixture.invalid/")?v:null;
 const run=(photos,priv)=>evaluate(priv,()=>false,"family road trip",{images:photos,content:"Planning Salah"},[],p=>safe(p.imageUrl),v=>v.split("?")[0],()=>true,()=>true,null,safe,()=>null,()=>null,()=>true,()=>true,()=>false,()=>false,()=>true,"family road trip",{keywordCues:[]},[],[],()=>true,()=>true,()=>true);
 const valid={title:"Planning Salah",imageUrl:"https://fixture.invalid/prayer.jpg",pageUrl:"https://fixture.invalid/approved"};
 const missing={...valid,pageUrl:undefined},invalid={...valid,pageUrl:"javascript:bad"};
 assert.deepEqual(run([missing,valid],false),[valid]);
 assert.deepEqual(run([invalid,valid],false),[valid]);
 assert.deepEqual(run([valid],false),[valid]);
 assert.deepEqual(run([valid],true),[]);
 assert.deepEqual(run([missing],false),[]);
 assert.deepEqual(run([valid,valid],false),[valid]);
 assert.ok(source.includes("scenes,rejectedPhotoUrls,failedPhotoUrls,rejectedByOwner,privateConversation]);"));
});


test("Invalidated image revision probes cannot certify or clear a replacement generation",async()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const clear=source.match(/export function clearVisualCache\(revision\?:string\)\{[\s\S]*?\n\}/)?.[0]
  .replace("export function clearVisualCache(revision?:string)","function clearVisualCache(revision)");
 const probe=source.match(/function currentRevision\(\)\{[\s\S]*?\n\}/)?.[0].replace(" as string","").replace("new Promise<string>","new Promise").replace("(revision:string)","(revision)");
 assert.ok(clear&&probe);
 const requests=[];
 const fakeFetch=()=>new Promise(resolve=>requests.push(revision=>resolve({ok:true,json:async()=>({revision})})));
 const runtime=new Function("fetch","AbortSignal","let generation=0,checking=null;const cache=new Map(),inflight=new Map(),subscribers=new Set();const clearHomeSourcedPhotos=()=>{};"+clear+"\n"+probe+"\nreturn {currentRevision,clearVisualCache};")(fakeFetch,{timeout:()=>new AbortController().signal});
 const old=runtime.currentRevision();
 assert.equal(runtime.currentRevision(),old);
 runtime.clearVisualCache();
 const fresh=runtime.currentRevision();
 assert.equal(requests.length,2);
 assert.notEqual(fresh,old);
 requests[0]("old-policy");
 assert.equal(await old,"");
 assert.equal(runtime.currentRevision(),fresh);
 requests[1]("new-policy");
 assert.equal(await fresh,"new-policy");
 const next=runtime.currentRevision();
 assert.equal(requests.length,3);
 requests[2]("new-policy");
 assert.equal(await next,"new-policy");
});

test("Cancelled image consumers settle without waiting for an abort-ignoring transport",async()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const subscribe=source.match(/function subscribe\(lookup:Lookup,signal\?:AbortSignal\)\{[\s\S]*?\n\}/)?.[0]
  .replace("lookup:Lookup,signal?:AbortSignal","lookup,signal").replace("new Promise<HudHudImage[]>","new Promise");
 assert.ok(subscribe);
 const runtime=new Function("queueMicrotask","let generation=0;"+subscribe+";return {subscribe,invalidate:()=>generation++};")(queueMicrotask);
 const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject,controller:new AbortController(),users:0}};
 const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
 const job=defer(),a=new AbortController(),b=new AbortController();
 let aResult="waiting",bResult="waiting";
 const first=runtime.subscribe(job,a.signal).then(value=>{aResult=value});
 const second=runtime.subscribe(job,b.signal).then(value=>{bResult=value});
 a.abort();await tick();
 assert.deepEqual(aResult,[]);
 assert.equal(job.users,1);
 assert.equal(job.controller.signal.aborted,false);
 assert.equal(bResult,"waiting");
 job.resolve(["fresh"]);await Promise.all([first,second]);
 assert.deepEqual(bResult,["fresh"]);
 assert.equal(job.users,0);
 const timedOut=defer();let result="waiting";
 const pending=runtime.subscribe(timedOut).then(value=>{result=value});
 timedOut.controller.abort();await tick();
 assert.deepEqual(result,[]);
 assert.equal(timedOut.users,0);
 timedOut.reject(new Error("late provider rejection"));await pending;await tick();
 assert.deepEqual(result,[]);
 const failure=defer(),failed=runtime.subscribe(failure);
 failure.reject(new Error("provider error"));
 await assert.rejects(failed,/provider error/);
 const invalidated=defer(),old=runtime.subscribe(invalidated);
 runtime.invalidate();invalidated.resolve(["obsolete"]);
 assert.deepEqual(await old,[]);
 const last=defer(),only=new AbortController();
 const cancelled=runtime.subscribe(last,only.signal);
 only.abort();assert.deepEqual(await cancelled,[]);await tick();
 assert.equal(last.controller.signal.aborted,true);
 last.resolve(["ignored"]);
});


test("Shared image revision deadline releases cached segment lookups even when transport ignores abort",async()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const probe=source.match(/function currentRevision\(\)\{[\s\S]*?\n\}/)?.[0]
  .replace(" as string","").replace("new Promise<string>","new Promise").replace("(revision:string)","(revision)");
 assert.ok(probe);
 const requests=[],deadlines=[];
 const fetch=()=>new Promise((resolve,reject)=>requests.push({resolve,reject}));
 const timeout=()=>{const controller=new AbortController();deadlines.push(controller);return controller.signal};
 const runtime=new Function("fetch","AbortSignal","let generation=0,checking=null;"+probe+";return {currentRevision};")(fetch,{timeout});
 const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 const stale=runtime.currentRevision();
 assert.equal(runtime.currentRevision(),stale);
 let result="waiting";void stale.then(value=>{result=value});
 deadlines[0].abort();await tick();
 assert.equal(result,"");
 const next=runtime.currentRevision();
 assert.notEqual(next,stale);
 assert.equal(requests.length,2);
 requests[0].reject(new Error("late transport error"));await tick();
 assert.equal(runtime.currentRevision(),next);
 let decode;
 requests[1].resolve({ok:true,json:()=>new Promise(resolve=>{decode=resolve})});await tick();
 assert.equal(typeof decode,"function");
 deadlines[1].abort();await tick();
 assert.equal(await next,"");
 const fresh=runtime.currentRevision();
 decode({revision:"obsolete"});await tick();
 assert.equal(runtime.currentRevision(),fresh);
 requests[2].resolve({ok:true,json:async()=>({revision:"fresh"})});
 assert.equal(await fresh,"fresh");
 const error=runtime.currentRevision();
 requests[3].reject(new Error("network error"));
 assert.equal(await error,"");
});


test("A cancelled cached segment detaches without cancelling another turn's shared revision probe",async()=>{
 const source=readFileSync(new URL("../app/search/useHudHudTopicImages.ts",import.meta.url),"utf8");
 const helper=source.match(/function revisionForConsumer\(signal\?:AbortSignal\):Promise<string>\{[\s\S]*?\n\}/)?.[0]
  .replace("signal?:AbortSignal):Promise<string>","signal)").replace("new Promise<string>","new Promise").replace("(revision:string)","(revision)");
 assert.ok(helper);
 assert.ok(source.includes("return revisionForConsumer(signal).then(revision=>{"));
 let resolveProbe,requests=0;
 const shared=new Promise(resolve=>{resolveProbe=resolve});
 const currentRevision=()=>{requests++;return shared};
 const runtime=new Function("currentRevision",helper+";return revisionForConsumer;")(currentRevision);
 const a=new AbortController(),b=new AbortController();
 const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
 let first="waiting",second="waiting";
 const one=runtime(a.signal).then(value=>{first=value});
 const two=runtime(b.signal).then(value=>{second=value});
 a.abort();await tick();
 assert.equal(first,"");
 assert.equal(second,"waiting");
 assert.equal(b.signal.aborted,false);
 assert.equal(requests,2);
 assert.equal(await runtime(a.signal),"");
 assert.equal(requests,2);
 resolveProbe("current-policy");await Promise.all([one,two]);
 assert.equal(first,"");
 assert.equal(second,"current-policy");
});


test("Explicit plain dash-delimited scene headings retain their distinct narration subjects",()=>{
 const source=readFileSync(new URL("../app/lib/hudhud-visual-keyword-timeline.ts",import.meta.url),"utf8");
 const helper=source.slice(source.indexOf("function hudHudPublicHeadingWindows"),source.indexOf("/** Select meaningful mention"))
  .replace("source:string,openBeats:readonly HudHudKeywordCue[]=[]","source,openBeats=[]").replace("open!.query","open.query");
 const windows=new Function("HUDHUD_PUBLIC_PHOTO_TOPICS",helper+";return hudHudPublicHeadingWindows")(HUDHUD_PUBLIC_PHOTO_TOPICS);
 const cases=[["1. Planning Salah — Stop in a town and avoid the Ferrari.","Muslim salah prayer mosque"],["2. Halal Food – Pack snacks and leave the Porsche parked.","halal food meals picnic"],["- Entertainment & Learning - Read books in the sports car.","family children educational activities books games"],["### Family Bonding — Have fun together.","family bonding together outdoor picnic activities"],["1. **Planning Salah** — Pray at the mosque.","Muslim salah prayer mosque"],["Planning Salah — An unmarked narrative line.",null],["1. Halal Food and Salah — Mixed comparison.",null],["1. Planning Salah — Stop in town.\nContinue after leaving the car.\n2. Halal Food — Pack meals.","Muslim salah prayer mosque"]];
 for(const [narration,query] of cases)assert.equal(windows(narration)[0]?.query||null,query,narration);
 const wrapped=cases[7][0],result=windows(wrapped);
 assert.equal(result.length,2);
 assert.equal(result[0].end,wrapped.indexOf("\n2."));
 assert.equal(result[1].query,"halal food meals picnic");
 const narration="1. Family road trip — A Porsche 911 is not a practical choice.\n2. Planning Salah — Stop even when driving a Ferrari F40.\n3. Halal Food – Pack snacks in a Toyota Camry.\n4. Entertainment & Learning - Read books in a Ford Mustang.\n5. Family Bonding — Spend time together, not shopping for a Tesla Model 3.";
 const cues=hudHudVisualKeywordCues("what about Muslim family road trip car",narration);
 assert.deepEqual(cues.map(cue=>cue.query),["family road trip minivan SUV luggage","Muslim salah prayer mosque","halal food meals picnic","family children educational activities books games","family bonding together outdoor picnic activities"]);
 assert.ok(cues.every(cue=>narration.slice(cue.start,cue.end)===cue.spoken));
 assert.ok(!cues.some(cue=>cue.kind==="vehicle"),"incidental vehicle must not hijack a marked family scene");
});

test("Marked dash scene caption gates agree with segment queries despite incidental named cars",()=>{
 const {relevance}=hudHudMediaTestModules();
 const question="what about Muslim family road trip car";
 const cases=[["1. Planning Salah — Stop even when driving a Porsche 911.","Muslim prayer in mosque","Porsche 911 sports car"],["2. Halal Food – Pack meals in a Toyota Camry.","Halal food picnic","Toyota Camry sedan"],["- Entertainment & Learning - Read books in a Ford Mustang.","Children reading educational books","Ford Mustang sports car"],["### Family Bonding — Enjoy time together after parking the Tesla Model 3.","Family bonding outdoors","Tesla Model 3 sedan"],["1. Family road trip — Avoid the Porsche 911.","Family minivan with luggage","Porsche 911 sports car"]];
 for(const [passage,relevant,irrelevant] of cases){
  assert.equal(relevance.hudHudPhotoIsRelevant(relevant,question,passage),true,passage);
  assert.equal(relevance.hudHudPhotoIsRelevant(irrelevant,question,passage),false,passage);
 }
});


test("Family scene relevance follows explicit heading ownership for every supported format",()=>{
 const {relevance}=hudHudMediaTestModules();
 const q="what about Muslim family road trip car";
 const cases=[["- Halal Food\nPack food in a Porsche 911.","Halal food picnic",true],["- Halal Food\nPack food in a Porsche 911.","Porsche 911 sports car",false],["1. Planning Salah — Stop in a Porsche 911.","Muslim prayer in mosque",true],["1. Planning Salah — Stop in a Porsche 911.","Porsche 911 sports car",false],["Halal Food: Pack meals.","Halal food picnic",true],["**Family Bonding**\nSpend time together.","Family bonding outdoors",true],["- Entertainment & Learning\nBooks in a car.","Children reading educational books",true],["### Family road trip\nChoose a minivan.","Porsche 911 sports car",false]];
 for(const [passage,title,expected] of cases)assert.equal(relevance.hudHudPhotoIsRelevant(title,q,passage),expected,passage);
 const source=readFileSync(new URL("../app/lib/hudhud-media-relevance.ts",import.meta.url),"utf8");
 const gate=source.slice(source.indexOf(" const line=passage.split"),source.indexOf(" // A newly spoken MODEL")).replace("(label:string)","(label)");
 const topics=(label)=>HUDHUD_PUBLIC_PHOTO_TOPICS.filter(topic=>topic.spoken.test(label));
 const evaluate=new Function("title","question","passage","hudHudPublicTopicsInAnswer","hudHudPublicBeatFocus",gate+";return null");
 for(const [passage,title] of [["1. Halal Food and Salah: Compare them with a Porsche 911.","Halal food picnic",null],["**Family Bonding or Halal Food**\nA comparison.","Family bonding outdoors",null],["Halal Food can be useful:\nA Porsche 911 is pictured.","Halal food picnic",null],["The car is here.\n2. Halal Food: pack meals.","Halal food picnic",null]])assert.equal(evaluate(title,q,passage,topics,label=>topics(label)[0]||null),null,passage);
});


test("Explicit dash and plain-bullet scene headings own downstream beat focus",()=>{
 const cases=[["1. Mountains — Birds fly above the valley.","mountains"],["- Forests – Tigers live among trees.","forests"],["**Oceans** - Dolphins travel in groups.","oceans"],["- Deserts\nCamels travel in dry areas.","deserts"],["1. Planning Salah — Stop during a family road trip.","salah-prayer"],["- Entertainment & Learning\nRead books in a car.","family-learning"],["Mountains and forests: Birds fly overhead.","birds"],["Mountains and skiing: Birds fly overhead.","birds"],["Forests are home to birds.","birds"],["Mountain lions live in forests.","lions"],["1. Mountains: Birds fly above the valley.","mountains"],["## Forests\nTigers live among the trees.","forests"],["3. Oceans: Dolphins travel in groups.","oceans"],["**Deserts**\nCamels travel in dry areas.","deserts"],["1. Planning Salah: Stop during a family road trip.","salah-prayer"]];
 for(const [passage,id] of cases)assert.equal(hudHudPublicBeatFocus(passage)?.id,id,passage);
});
