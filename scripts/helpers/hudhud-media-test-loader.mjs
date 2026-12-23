/**
 * Load actual browser-oriented TypeScript media modules in Node's contract
 * runner without relying on Node ESM's unsupported extensionless .ts imports.
 * Imports are statically allowlisted; this is test code, never production.
 */
import {readFileSync} from "node:fs";
import ts from "typescript";
const modules=new Map();
function load(path){
 if(modules.has(path))return modules.get(path);
 const known={
  "app/lib/hudhud-live-followup.ts":{},
  "app/lib/hudhud-presentation-topic.ts":{},
  "app/lib/hudhud-smart-photo-filmstrip.ts":{},
  "app/lib/hudhud-civic-visuals.ts":{},
  "app/lib/hudhud-exact-public-entities.ts":{},
  "app/lib/hudhud-quick-greeting.ts":{},
  "app/lib/hudhud-live-photo-intent.mjs":{},
  "app/lib/hudhud-family-visual-safety.ts":{
   "./hudhud-live-photo-intent.mjs":"app/lib/hudhud-live-photo-intent.mjs",
   "./hudhud-quick-greeting.ts":"app/lib/hudhud-quick-greeting.ts",
   "./hudhud-official-screen-visual.mjs":"app/lib/hudhud-official-screen-visual.mjs"
  },
  "app/lib/hudhud-official-screen-visual.mjs":{},
  "app/lib/hudhud-entry-launch.ts":{},
  "app/lib/hudhud-visual-places.ts":{"./hudhud-entry-launch":"app/lib/hudhud-entry-launch.ts"},
  "app/lib/hudhud-scene-topics.ts":{},
  "app/lib/hudhud-media-copy.ts":{},
  "app/lib/hudhud-screen-media.ts":{},
  "app/lib/hudhud-open-visual-intent.ts":{
   "./hudhud-presentation-topic.ts":"app/lib/hudhud-presentation-topic.ts",
   "./hudhud-public-scene-topics.ts":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-screen-media.ts":"app/lib/hudhud-screen-media.ts",
   "./hudhud-visual-training.ts":"app/lib/hudhud-visual-training.ts"
  },
  "app/lib/hudhud-visual-training.ts":{
   "./hudhud-public-scene-topics.ts":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-act-first.ts":"app/lib/hudhud-act-first.ts"
  },
  "app/lib/hudhud-act-first.ts":{
   "./hudhud-public-scene-topics.ts":"app/lib/hudhud-public-scene-topics.ts"
  },
  "app/lib/hudhud-presentation.ts":{
   "./hudhud-public-scene-topics.ts":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-live-photo-intent.mjs":"app/lib/hudhud-live-photo-intent.mjs"
  },
  "app/lib/hudhud-footwear-visuals.ts":{},
  "app/lib/hudhud-public-scene-topics.ts":{},
  "app/lib/hudhud-visual-keyword-timeline.ts":{
   "./hudhud-civic-visuals.ts":"app/lib/hudhud-civic-visuals.ts",
   "./hudhud-public-scene-topics.ts":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-scene-topics.ts":"app/lib/hudhud-scene-topics.ts",
   "./hudhud-screen-media.ts":"app/lib/hudhud-screen-media.ts",
   "./hudhud-open-visual-intent.ts":"app/lib/hudhud-open-visual-intent.ts",
   "./hudhud-exact-public-entities.ts":"app/lib/hudhud-exact-public-entities.ts"
  },
  "app/lib/hudhud-spoken-photo-sync.ts":{
   "./hudhud-screen-media.ts":"app/lib/hudhud-screen-media.ts",
   "./hudhud-public-scene-topics.ts":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-media-relevance.ts":"app/lib/hudhud-media-relevance.ts",
   "./hudhud-visual-keyword-timeline.ts":"app/lib/hudhud-visual-keyword-timeline.ts",
   "./hudhud-exact-public-entities.ts":"app/lib/hudhud-exact-public-entities.ts",
   "./hudhud-scene-topics.ts":"app/lib/hudhud-scene-topics.ts"
  },
  "app/lib/hudhud-pandas-sense.ts":{},
  "app/lib/hudhud-cell-science-media.ts":{},
  "app/lib/hudhud-image-subject.ts":{
   "./hudhud-presentation-topic.ts":"app/lib/hudhud-presentation-topic.ts",
   "./hudhud-live-followup":"app/lib/hudhud-live-followup.ts",
   "./hudhud-screen-media":"app/lib/hudhud-screen-media.ts",
   "./hudhud-visual-places":"app/lib/hudhud-visual-places.ts",
   "./hudhud-scene-topics":"app/lib/hudhud-scene-topics.ts",
   "./hudhud-presentation":"app/lib/hudhud-presentation.ts",
   "./hudhud-footwear-visuals":"app/lib/hudhud-footwear-visuals.ts",
   "./hudhud-narrated-scene-photo":"app/lib/hudhud-narrated-scene-photo.ts",
   "./hudhud-pandas-sense":"app/lib/hudhud-pandas-sense.ts",
   "./hudhud-cell-science-media":"app/lib/hudhud-cell-science-media.ts"
  },
  "app/lib/hudhud-narrated-scene-photo.ts":{
   "./hudhud-media-relevance":"app/lib/hudhud-media-relevance.ts",
   "./hudhud-scene-topics":"app/lib/hudhud-scene-topics.ts"
  },
  "app/lib/hudhud-home-media.ts":{},
  "app/lib/hudhud-media-relevance.ts":{
   "./hudhud-presentation-topic.ts":"app/lib/hudhud-presentation-topic.ts",
   "./hudhud-civic-visuals.ts":"app/lib/hudhud-civic-visuals.ts",
   "./hudhud-home-media.ts":"app/lib/hudhud-home-media.ts",
   "./hudhud-live-followup":"app/lib/hudhud-live-followup.ts",
   "./hudhud-screen-media":"app/lib/hudhud-screen-media.ts",
   "./hudhud-visual-places":"app/lib/hudhud-visual-places.ts",
   "./hudhud-scene-topics":"app/lib/hudhud-scene-topics.ts",
   "./hudhud-footwear-visuals":"app/lib/hudhud-footwear-visuals.ts",
   "./hudhud-public-scene-topics":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-pandas-sense":"app/lib/hudhud-pandas-sense.ts",
   "./hudhud-cell-science-media":"app/lib/hudhud-cell-science-media.ts"
  },
  "app/lib/hudhud-scene-photo.ts":{
   "./hudhud-image-subject":"app/lib/hudhud-image-subject.ts",
   "./hudhud-scene-topics":"app/lib/hudhud-scene-topics.ts",
   "./hudhud-media-relevance":"app/lib/hudhud-media-relevance.ts"
  },
  "app/lib/hudhud-media-director.ts":{
   "./hudhud-presentation-topic.ts":"app/lib/hudhud-presentation-topic.ts",
   "./hudhud-civic-visuals.ts":"app/lib/hudhud-civic-visuals.ts",
   "./hudhud-screen-media":"app/lib/hudhud-screen-media.ts",
   "./hudhud-image-subject":"app/lib/hudhud-image-subject.ts",
   "./hudhud-scene-topics":"app/lib/hudhud-scene-topics.ts",
   "./hudhud-visual-places":"app/lib/hudhud-visual-places.ts",
   "./hudhud-public-scene-topics":"app/lib/hudhud-public-scene-topics.ts",
   "./hudhud-visual-keyword-timeline":"app/lib/hudhud-visual-keyword-timeline.ts",
   "./hudhud-open-visual-intent":"app/lib/hudhud-open-visual-intent.ts",
   "./hudhud-family-visual-safety.ts":"app/lib/hudhud-family-visual-safety.ts"
  },
  "lib/server/hudhud-image-rank.ts":{
   "../../app/lib/hudhud-smart-photo-filmstrip.ts":"app/lib/hudhud-smart-photo-filmstrip.ts",
   "../../app/lib/hudhud-presentation-topic.ts":"app/lib/hudhud-presentation-topic.ts",
   "../../app/lib/hudhud-open-visual-intent":"app/lib/hudhud-open-visual-intent.ts",
   "../../app/lib/hudhud-live-followup":"app/lib/hudhud-live-followup.ts",
   "../../app/lib/hudhud-screen-media":"app/lib/hudhud-screen-media.ts",
   "../../app/lib/hudhud-media-relevance":"app/lib/hudhud-media-relevance.ts",
   "../../app/lib/hudhud-footwear-visuals":"app/lib/hudhud-footwear-visuals.ts",
   "../../app/lib/hudhud-public-scene-topics":"app/lib/hudhud-public-scene-topics.ts",
   "../../app/lib/hudhud-pandas-sense":"app/lib/hudhud-pandas-sense.ts",
   "../../app/lib/hudhud-cell-science-media":"app/lib/hudhud-cell-science-media.ts",
   "../../app/lib/hudhud-official-screen-visual.mjs":"app/lib/hudhud-official-screen-visual.mjs"
  }
 };
 if(!(path in known))throw Error("Unapproved test module: "+path);
 const input=readFileSync(new URL("../../"+path,import.meta.url),"utf8");
 const compiled=ts.transpileModule(input,{compilerOptions:{
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
 }}).outputText;
 const mod={exports:{}};
 modules.set(path,mod.exports);
 const deps=known[path];
 new Function("module","exports","require",compiled)(mod,mod.exports,name=>{
  const next=deps[name];if(!next)throw Error("Unapproved TypeScript test import: "+name);
  return load(next);
 });
 return mod.exports;
}
export const hudHudMediaTestModules=()=>({
 places:load("app/lib/hudhud-visual-places.ts"),
 subject:load("app/lib/hudhud-image-subject.ts"),
 rank:load("lib/server/hudhud-image-rank.ts"),
 relevance:load("app/lib/hudhud-media-relevance.ts"),
 scene:load("app/lib/hudhud-scene-photo.ts"),
 narrated:load("app/lib/hudhud-narrated-scene-photo.ts"),
 director:load("app/lib/hudhud-media-director.ts"),
 sceneTopics:load("app/lib/hudhud-scene-topics.ts"),
 footwear:load("app/lib/hudhud-footwear-visuals.ts"),
 pandas:load("app/lib/hudhud-pandas-sense.ts"),
 publicTopics:load("app/lib/hudhud-public-scene-topics.ts"),
 visualTrack:load("app/lib/hudhud-visual-keyword-timeline.ts"),
 spokenPhotos:load("app/lib/hudhud-spoken-photo-sync.ts"),
 exactEntities:load("app/lib/hudhud-exact-public-entities.ts"),
 mediaCopy:load("app/lib/hudhud-media-copy.ts"),
 openVisual:load("app/lib/hudhud-open-visual-intent.ts"),
 familySafety:load("app/lib/hudhud-family-visual-safety.ts")
});
