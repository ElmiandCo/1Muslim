import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {creditBook,creditUrl,needsVisibleCredit,recordCredit} from "../app/lib/hudhud-slide-entry.ts";
import {hudHudMessengerSpokenLines} from "../app/lib/hudhud-messenger-spoken-lines.mjs";
import {beginMediaScrub} from "../app/search/hudhud-media-scrub.ts";

const read=file=>readFileSync(new URL("../app/"+file,import.meta.url),"utf8");
test("static optional bylines still have a full source record; creator licenses stay visible",()=>{
 const photo={source:"Pexels",attribution:"Creator",imageUrl:"https://images.pexels.com/photos/1.jpg",
  pageUrl:"https://www.pexels.com/photo/1/"};
 assert.equal(needsVisibleCredit(photo),false);
 for(const patch of [{license:"CC BY 4.0"},{license:"CC BY-SA 3.0"},{license:"Unknown"},
  {photographerUrl:"https://unsplash.com/@creator"},{pageUrl:"https://www.pexels.com.invalid/photo/1/"}]){
  assert.equal(needsVisibleCredit({...photo,...patch}),true);
 }
 const book=creditBook();
 for(const item of [photo,{...photo,imageUrl:photo.imageUrl+"?second"},photo])recordCredit(book,item);
 assert.equal(book.photos.size,2);
 assert.equal(creditUrl([...book.photos.values()][0].pageUrl),photo.pageUrl);
 const info=read("search/HudHudImageCredits.tsx");
 assert.match(info,/hidden=\{!expanded\}/);
 assert.match(info,/expanded&&[\s\S]*?key=\{signature\}/);
 assert.match(info,/className="hhSourceFull"/);
 assert.match(info,/key==="Escape"/);
});

test("one shared surface retains editor, seek, and independent reveal clocks",()=>{
 const editor=read("components/HudHudLayeredPresentation.tsx");
 const controls=read("search/HudHudMediaControls.tsx");
 const css=read("search/hudhud-media-controls.css");
 assert.match(editor,/createPortal\(buttons,editorHost\)/);
 assert.match(editor,/setTransportVisible\(false\)\},1000/);
 assert.match(controls,/setVisible\(false\), 2000/);
 assert.match(controls,/className="hhControlDock"[\s\S]*?hhEditorSlot[\s\S]*?hhMediaBar[\s\S]*?hhDividerTools/);
 assert.match(css,/\.hldSlideNavigator\[data-visible=true\].*\.hhMediaBar :is\(\.hhForward,\.hhCenterPlay\)\{display:none/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 const events=[];
 const paused={index:0,playing:false,count:3,player:null,select:n=>events.push(n),playFrom:n=>events.push("play"+n)};
 beginMediaScrub(paused)(paused,1.7);
 beginMediaScrub(paused)({...paused,index:1},2);
 const playing={...paused,playing:true,togglePause:()=>events.push("pause")};
 beginMediaScrub(playing)(playing,2.1);
 assert.deepEqual(events,[1,"pause","play2"]);
});

test("a single tap on collapsed Play cannot expand the seek track underneath the finger",()=>{
 const controls=read("search/HudHudMediaControls.tsx");
 const surface=read("search/HudHudDualMedia.tsx");
 assert.match(controls,/onPointerDown=\{open \? reveal : undefined\}/);
 assert.match(controls,/hhCenterPlay".*onClick=\{\(\)=>\{onToggle\(\);reveal\(\)\}\}/);
 assert.match(surface,/closest\("\.hhControlDock\[data-open=false\]"\)/);
 assert.match(surface,/if\(resting\(event\)\)latest\.current\.props\.interact\(\);/);
});

test("word boundaries preserve line positions; only phrase changes animate the stack",()=>{
 const seen=new Map(),text="The quiet morning light spills across the distant hills.";
 const at=(pos,time)=>hudHudMessengerSpokenLines(text,pos,seen,time,4,4000);
 const first=at(2,0)[0],second=at(7,500)[0];
 assert.equal(first.key,second.key);
 assert.equal(first.fullText,second.fullText);
 assert.notEqual(first.text,second.text);
 assert.deepEqual(first.slots.map(w=>w.index),second.slots.map(w=>w.index));
 assert.equal(at(25,1000).length,2);
 assert.equal(at(25,4100).length,1);
 const hook=read("search/useCaptionRows.ts").split("export function useNarrationRows")[1];
 assert.match(hook,/row\.offsetTop[\s\S]*?row\.animate[\s\S]*?\},\[revision\]\)/);
 assert.match(hook,/animation\.pause\(\)/);
 assert.match(hook,/animation\.play\(\)/);
 assert.match(hook,/prefers-reduced-motion/);
 assert.doesNotMatch(hook,/scrollTo|scrollHeight|--hh-fit|setInterval/);
});
