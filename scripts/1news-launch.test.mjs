import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("1News keeps archive reads published-only and offers a real launch feature",()=>{
 const page=read("app/1news/Newsroom.tsx");
 assert.match(page,/\.eq\("published",true\)/);
 assert.match(page,/\.eq\("status","published"\)/);
 assert.match(page,/href:"\/1news\/"\+launchStory.id/);
 assert.match(page,/aria-pressed=\{f===filter\}/);
 assert.match(page,/qibla\/studio/);
 assert.match(read("app/qibla/newsroom/page.tsx"),/1news\/page/);
 assert.match(read("app/1news/\[id\]/page.tsx"),/qibla\/newsroom\/\[id\]\/page/);
});
test("the first article labels claims, includes reporting sources, and does not imply guilt",()=>{
 const article=read("app/1news/editorial.ts");
 assert.match(article,/182 reconstructed panels/);
 assert.match(article,/not an independent forensic benchmark/);
 assert.match(article,/not evidence that the person committed a crime/);
 assert.match(article,/nypost\.com/);
 assert.match(article,/cbsnews\.com/);
 assert.match(article,/aa\.com\.tr/);
 assert.match(read("app/1news/ai-reconstructs-epstein-documents/page.tsx"),/Not an image of the actual evidence/);
});
test("only explicit launch paths are newly guest-accessible; no prefix bypass",()=>{
 const proxy=read("utils/supabase/proxy.ts");
 assert.match(proxy,/pathname === "\/1news" \|\| pathname === "\/1news\/ai-reconstructs-epstein-documents"/);
 assert.doesNotMatch(proxy,/startsWith\("\/1news/);
 assert.match(proxy,/supabase\.auth\.getUser/);
 assert.match(read("app/components/HomePullDownGallery.tsx"),/href="\/1news"[^\n]*name="1News"/);
 assert.match(read("app/sitemap.ts"),/\/1news\/ai-reconstructs-epstein-documents/);
});
