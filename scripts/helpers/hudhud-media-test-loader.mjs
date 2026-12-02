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
  "app/lib/hudhud-visual-places.ts":{},
  "app/lib/hudhud-image-subject.ts":{"./hudhud-visual-places":"app/lib/hudhud-visual-places.ts"},
  "app/lib/hudhud-media-relevance.ts":{"./hudhud-visual-places":"app/lib/hudhud-visual-places.ts"},
  "lib/server/hudhud-image-rank.ts":{"../../app/lib/hudhud-media-relevance":"app/lib/hudhud-media-relevance.ts"}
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
 rank:load("lib/server/hudhud-image-rank.ts")
});
