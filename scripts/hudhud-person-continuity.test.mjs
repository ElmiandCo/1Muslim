import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {personTimeline,spokenPerson} from "../app/lib/hudhud-person-timeline.ts";
import {portraitFile,publicPortraitSearch} from "../lib/server/hudhud-public-portrait.ts";
import {buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";

const question="Who were the second and fifth U.S. presidents?";
const answer="John Adams was the second president and James Monroe was the fifth president of the United States.";
const lines=(...parts)=>parts.map(narration=>({kind:"passage",narration}));
const names=cues=>cues.map(c=>c.name);
test("spoken full names own their offsets even with repeated ordinal references",()=>{
 const scenes=buildHudHudStoryboard({role:"assistant",homeVisual:"answer",content:answer});
 const cues=personTimeline(question,scenes);
 assert.deepEqual(names(cues),["John Adams","James Monroe"]);
 const change=answer.indexOf("James Monroe");
 assert.equal(spokenPerson(cues,0,change-1).name,"John Adams");
 assert.equal(spokenPerson(cues,0,change).name,"James Monroe");
 assert.equal(spokenPerson(cues,0,0).name,"John Adams");
});
test("ordinals require office and country, and respect the order spoken",()=>{
 assert.deepEqual(names(personTimeline(question,lines("The 5th president served two terms.","The second president served one."))),["James Monroe","John Adams"]);
 assert.deepEqual(names(personTimeline("Who was the 16th US president?",lines("He served during the Civil War."))),["Abraham Lincoln"]);
 assert.deepEqual(personTimeline("Who was second?",lines("The second president of Ireland.")),[]);
 assert.deepEqual(personTimeline("Who was the second president of the club?",lines("He was elected.")),[]);
});
test("full public names outside the existing catalog use a role from the answer",()=>{
 const people=personTimeline("Describe their careers.",lines("Benazir Bhutto was a prime minister of Pakistan.","Toni Morrison was an American novelist."));
 assert.deepEqual(people.map(c=>[c.name,c.role]),[["Benazir Bhutto","prime minister"],["Toni Morrison","novelist"]]);
 assert.equal(spokenPerson(people,1,0).name,"Toni Morrison");
 assert.deepEqual(names(personTimeline("Who invented it?",lines("Ada Lovelace met Charles Babbage. Ada Lovelace wrote notes."))),["Ada Lovelace","Charles Babbage","Ada Lovelace"]);
});
test("no guessed names, private lookups, unrelated landmarks or prophet portraits",()=>{
 for(const [q,a] of [["Who was Jordan?","Jordan could refer to several people, including Michael Jordan, a basketball player."],
 ["Who is my neighbor?","Toni Morrison is a novelist."],["Who is the writer?","Your friend John Doe is a writer."],
 ["Text only",answer],["Tell me about Prophet Muhammad","Muhammad was a prophet."],
 ["Visit George Washington University","George Washington University is in Washington."],
 ["A city","New York City is home to many artists."]])
  assert.deepEqual(personTimeline(q,lines(a)),[],a);
});
const statement=value=>({mainsnak:{datavalue:{value}}});
const item={id:"Q7186",labels:{mul:{value:"Marie Curie"}},descriptions:{en:{value:"Polish-born French physicist and chemist"}},
 claims:{P31:[statement({id:"Q5"})],P18:[statement("Marie Curie (1900) (cropped).jpg")]}};
test("a human entity, exact name, role and unique source file are required",()=>{
 assert.equal(portraitFile(item,"Marie Curie","physicist"),"Marie Curie (1900) (cropped).jpg");
 assert.equal(portraitFile(item,"Pierre Curie","physicist"),null);
 assert.equal(portraitFile(item,"Marie Curie","novelist"),null);
 for(const claims of [{P31:[]},{P18:[]},{P18:[statement("File.jpg|File:Other.jpg")]},{P18:[statement("Family group.png")]}])
  assert.equal(portraitFile({...item,claims:{...item.claims,...claims}},"Marie Curie",""),null);
});
test("unlicensed, unavailable or failed portrait providers return empty without falling through to stock",async t=>{
 let count=0;
 t.mock.method(globalThis,"fetch",async url=>{
  count++;
  if(count===1)return Response.json({entities:{Q7186:item}});
  if(count===2)return Response.json({query:{pages:[{title:"File:Marie Curie (1900) (cropped).jpg",imageinfo:[{mime:"image/jpeg",url:"https://upload.wikimedia.org/1.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:1.jpg"}]}]}});
  throw Error("offline");
 });
 for(const q of ["portrait::John","portrait::My Friend","portrait::a@b.com","portrait:physicist:Marie Curie","portrait:physicist:Marie Curie"])
  assert.deepEqual((await publicPortraitSearch(q)).results,[]);
 assert.equal(count,3);
});
test("guest and member share one portrait selector with manual pin and session guards",()=>{
 const read=file=>readFileSync(new URL("../app/search/"+file,import.meta.url),"utf8");
 for(const view of ["SearchGuestHudHudHome.tsx","SearchMemberHome.tsx"])
  assert.match(read(view),/<SearchHudHudCardStack/);
 const stack=read("SearchHudHudCardStack.tsx");
 assert.match(stack,/portraits.active&&!pinned&&!manualPhoto&&!activeDirectedPhoto\?\.pinned/);
 assert.match(stack,/readerSession,question,scenes/);
 const hook=read("useHudHudPortraits.ts");
 assert.match(hook,/await decodeHudHudPortrait\(photo.imageUrl,request.signal\)/);
 assert.match(hook,/selectHudHudPortraitFrame\(cues,scenes,scene,offset,ready\?\.turn===turn\?ready.items:undefined\)/);
 assert.match(hook,/items\?\.get\(identity\(cue\)\)/);
 assert.doesNotMatch(hook,/held\.photo/);
});
