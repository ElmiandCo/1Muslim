import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {visualRecoveryTerm,matchesContext} from "../app/lib/hudhud-visual-training.ts";
import {exactDeviceCommonsParams,searchExactDeviceCommons} from "../lib/server/one-muslim-commons-images.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("exact recovery keeps the model and never searches a private or generic device category",()=>{
 assert.equal(visualRecoveryTerm("iPhone 18 Pro"),"iphone 18 pro device photograph");
 assert.equal(visualRecoveryTerm("black Galaxy S26 Ultra"),"black galaxy s26 ultra device photograph");
 assert.equal(visualRecoveryTerm("dog","dog"),"dog photograph");
 assert.equal(exactDeviceCommonsParams("my private iPhone 18 Pro"),null);
 assert.equal(exactDeviceCommonsParams("dog"),null);
 const iphone=exactDeviceCommonsParams("iPhone 18 Pro");
 assert.match(iphone.get("titles"),/Apple iPhone 18 Pro \(2026-11-13\) 2\.jpg/);
 assert.equal(iphone.get("iiurlwidth"),"960");
 assert.equal(exactDeviceCommonsParams("Galaxy S26 Ultra").get("gcmtitle"),"Category:Samsung Galaxy S26 Ultra");
 assert.equal(matchesContext("iPhone 17 Pro","iPhone 18 Pro"),false);
 assert.equal(matchesContext("iPhone 18 Pro box","iPhone 18 Pro"),false);
});
test("exact source re-resolves license and displays only matching bounded image renditions",async t=>{
 const prior=globalThis.fetch;t.after(()=>{globalThis.fetch=prior});
 const file=(title,license="CC BY-SA 4.0")=>({title,imageinfo:[{url:"https://upload.wikimedia.org/original/"+encodeURIComponent(title)+".jpg",thumburl:"https://upload.wikimedia.org/thumb/"+encodeURIComponent(title)+"/960px.jpg",descriptionurl:"https://commons.wikimedia.org/wiki/"+encodeURIComponent(title),mime:"image/jpeg",width:3000,height:4000,extmetadata:{LicenseShortName:{value:license},LicenseUrl:{value:"https://creativecommons.org/licenses/by-sa/4.0/"},Artist:{value:"Fixture photographer"}}}]});
 globalThis.fetch=async url=>{
  assert.equal(new URL(url).hostname,"commons.wikimedia.org");
  return new Response(JSON.stringify({query:{pages:[file("File:IPhone 18 Pro rear.jpg"),file("File:IPhone 17 Pro.jpg"),file("File:IPhone 18 Pro box.jpg"),file("File:IPhone 18 Pro unknown.jpg","All rights reserved")]}}));
 };
 const result=await searchExactDeviceCommons("iPhone 18 Pro");
 assert.equal(result.length,1);
 assert.equal(result[0].imageUrl,result[0].thumbnailUrl);
 assert.match(result[0].imageUrl,/960px/);
 assert.equal(result[0].license,"CC BY-SA 4.0");
});
test("production and lab share gated retrieval; expanded pass is distinct and voice waits for paint",()=>{
 const core=read("lib/server/one-muslim-image-search.ts"),route=read("app/api/admin/hudhud-visual/route.ts"),ui=read("app/search/HudHudVisualMode.tsx");
 assert.match(core,/precise&&\(licensedCount<4\|\|!hasBoundedLicensedDevice\)/);
 assert.match(core,/await searchExactDeviceCommons\(normalized\)/);
 assert.match(core,/if\(ranked.length>=4&&\(!precise\|\|licensedCount>=4\)\)return \[\]/);
 assert.match(core,/verifyTopPhotos\(extra,normalized,moderateHudHudPublicImages\(extra\)\)/);
 assert.match(route,/b.expanded===true\?visualRecoveryTerm\(target,query\)/);
 assert.match(route,/rightsExcluded/);
 assert.match(read("lib/server/hudhud-visual-feedback.ts"),/exactLicensedDevice/);
 assert.match(ui,/function painted[\s\S]*?controls.current.say\("Is this a "/);
 assert.doesNotMatch(ui,/if\(spoken&&props.speaker\)props.say/);
 assert.match(ui,/<select aria-label="Rate the image"/);
 assert.match(ui,/<details className="hvAdvanced">/);
 assert.match(route,/const id=await visualOwner\(\)/);
});
