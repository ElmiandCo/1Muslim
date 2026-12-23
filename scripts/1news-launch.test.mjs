import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync,existsSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("1News replaces existing newsroom and reader; no parallel route",()=>{
 const page=read("app/qibla/newsroom/Newsroom.tsx");
 assert.match(page,/\.eq\("published",true\)/);
 assert.match(page,/\.eq\("status","published"\)/);
 assert.match(page,/href:"\/qibla\/newsroom\/"\+launchStory.id/);
 assert.match(page,/aria-pressed=\{f===filter\}/);
 assert.match(page,/qibla\/studio/);
 assert.match(read("app/qibla/newsroom/page.tsx"),/import Newsroom from "\.\/Newsroom"/);
 assert.match(read("app/qibla/newsroom/[id]/page.tsx"),/params.id===launchStory.id\?<LaunchArticle\/>/);
 assert.equal(existsSync(new URL("../app/1news",import.meta.url)),false);
});
test("article distinguishes reported claims from proof and links to sources",()=>{
 const article=read("app/qibla/newsroom/editorial.ts");
 assert.match(article,/182 reconstructed panels/);
 assert.match(article,/not an independent forensic benchmark/);
 assert.match(article,/not evidence that the person committed a crime/);
 assert.match(article,/nypost\.com/);
 assert.match(article,/cbsnews\.com/);
 assert.match(article,/gizmodo\.com/);
 assert.match(read("app/qibla/newsroom/[id]/LaunchArticle.tsx"),/Not an image of the actual evidence/);
});
test("existing access boundary and navigation preserved",()=>{
 const proxy=read("utils/supabase/proxy.ts");
 assert.doesNotMatch(proxy,/["']\/1news/);
 assert.match(proxy,/supabase\.auth\.getUser/);
 assert.match(read("app/components/HomePullDownGallery.tsx"),/href="\/qibla\/newsroom"[^\n]*name="1News"/);
 assert.doesNotMatch(read("app/sitemap.ts"),/\/1news/);
});

test("optional editorial table absence does not falsely report a healthy archive as unavailable",()=>{
 const page=read("app/qibla/newsroom/Newsroom.tsx");
 assert.match(page,/optionalEditorialMissing=editorial\.error\?\.code==="PGRST205"\|\|editorial\.error\?\.code==="42P01"/);
 assert.match(page,/if\(legacy\.error\|\|\(editorial\.error&&!optionalEditorialMissing\)\)setError/);
});

test("1News motion and emoji-free story controls preserve the published archive",()=>{
 const page=read("app/qibla/newsroom/Newsroom.tsx"),motion=read("app/qibla/newsroom/NewsroomMotion.tsx"),css=read("app/qibla/newsroom/news.module.css");
 assert.doesNotMatch(page,/↗|←/);
 assert.match(page,/direction="horizontal"/);assert.match(page,/direction="vertical"/);
 assert.match(page,/Browse all matching stories/);assert.match(page,/aria-label="Article topics"/);
 assert.match(motion,/setTimeout\(\(\)=>advance\(1\),4000\)/);
 assert.match(motion,/prefers-reduced-motion/);assert.match(motion,/SearchDraggableDisplayName/);
 assert.match(motion,/layoutScope="newsroom"/);assert.match(motion,/className="smhSearchForm"/);
 assert.match(css,/object-fit:contain/);assert.match(css,/newsSlideUp/);assert.match(css,/newsSlideLeft/);
});
test("topic matching and wraparound are deterministic",async()=>{
 const {matchesNewsTopic,nextStoryIndex}=await import("../app/qibla/newsroom/newsroom-motion.mjs");
 assert.equal(nextStoryIndex(4,1,5),0);assert.equal(nextStoryIndex(0,-1,5),4);assert.equal(nextStoryIndex(0,1,0),0);
 const story={title:"Immune memory",description:"How vaccines protect people"};
 assert.equal(matchesNewsTopic(story,"Health"),true);assert.equal(matchesNewsTopic(story,"Business"),false);assert.equal(matchesNewsTopic(story,"All topics"),true);
});
