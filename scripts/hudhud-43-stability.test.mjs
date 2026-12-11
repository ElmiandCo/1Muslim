import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {slideCursor,creditBook,recordCredit,creditUrl,needsVisibleCredit} from "../app/lib/hudhud-slide-entry.ts";
import {buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";
import {hudHudSpokenListCue} from "../app/lib/hudhud-spoken-list-cue.mjs";
import {galleryPhotosFromSource} from "../app/search/search-home-gallery-data.ts";
const read=path=>readFileSync(new URL("../app/"+path,import.meta.url),"utf8");
const stack=read("search/SearchHudHudCardStack.tsx");
const layer=read("components/HudHudLayeredPresentation.tsx");

test("Consent enters once through narration ticks and a missing cursor, and once after deliberate rewind",()=>{
 const content="1. Consent\nBoth partners freely agree.\n\n2. Witnesses\nThe couple chooses witnesses.";
 let previous={session:"guest-1",index:0},last="";
 const entries=[];
 for(const index of [0,0,undefined,0,0,1,undefined,1,1,0]){
  const scenes=buildHudHudStoryboard({content,role:"assistant",homeVisual:"answer"});
  const current=slideCursor(previous,previous.session,index,scenes.length);
  const cue=hudHudSpokenListCue(scenes[current].narration,scenes[current].kind);
  const key=current+":"+cue.order;
  if(last!==key)entries.push(cue.title);
  previous.index=current;last=key;
 }
 assert.deepEqual(entries,["Consent","Witnesses","Consent"]);
 assert.equal(slideCursor({session:"old",index:1},"new",undefined,2),0);
 assert.equal(slideCursor(previous,"guest-1",20,2),1);
 assert.equal(slideCursor(previous,"guest-1",-1,2),0);
});
test("one fixed count outside the swapping media stages, with the original motion settings",()=>{
 assert.match(stack,/homeOwnsBeat=\{dual\}/);
 assert.match(layer,/!homeOwnsBeat&&spokenBeat&&<HudHudNumberedBeat/);
 assert.match(stack,/!dual&&!layeredMedia&&spokenBeat/);
 assert.match(stack,/className="hhSlideSurface" key=\{presentationSession\}[\s\S]*?key=\{slideIndex\+":"\+homeBeat.order\}/);
 assert.doesNotMatch(layer,/setViewIndex\(0\)/);
 const css=read("search/hudhud-extended-spoken-3d-beats.css");
 assert.match(css,/hhSlideSurface:is\(\[data-paused=true\][\s\S]*animation-play-state:paused/);
 assert.match(css,/prefers-reduced-motion:reduce[\s\S]*hhSlideSurface\) .shcNumberedBeatWords/);
});
const picture={title:"Mountain landscape",source:"Openverse · Ana · CC BY 4.0",attribution:"Ana",license:"CC BY 4.0",
 licenseUrl:"https://creativecommons.org/licenses/by/4.0/",pageUrl:"https://example.com/photo",imageUrl:"https://example.com/mountain.jpg"};
test("provider deduplication never loses individual photos or distinct creators",()=>{
 const book=creditBook();
 assert.equal(recordCredit(book,picture),"Openverse");
 for(let i=0;i<50;i++)assert.equal(recordCredit(book,{...picture}),"");
 const next={...picture,imageUrl:"https://example.com/second.jpg",source:"Openverse · Bo · CC BY 4.0",attribution:"Bo"};
 assert.equal(recordCredit(book,next),"");
 assert.deepEqual([...book.photos.values()].map(p=>p.attribution),["Ana","Bo"]);
 assert.equal(recordCredit(book,{...picture,source:"Ana · Wikimedia Commons · Public domain"}),"Wikimedia Commons");
 assert.equal(recordCredit(creditBook(),picture),"Openverse");
});
test("required bylines, complete gallery metadata and safe links survive label removal",()=>{
 assert.equal(needsVisibleCredit(picture),true);
 assert.equal(needsVisibleCredit({source:"Commons · Ana · CC BY-SA 3.0"}),true);
 assert.equal(needsVisibleCredit({source:"Unsplash",photographerUrl:"https://unsplash.com/@ana"}),true);
 assert.equal(needsVisibleCredit({source:"Openverse",license:"CC0 1.0",attribution:"Ana"}),false);
 const [photo]=galleryPhotosFromSource([picture],"Mountain landscape");
 for(const field of ["attribution","license","licenseUrl","pageUrl","source"])assert.equal(photo[field],picture[field]);
 for(const url of ["javascript:alert(1)","data:text/html,test","https://abc@example.org","http://example.org"])assert.equal(creditUrl(url),undefined);
 assert.equal(creditUrl(picture.licenseUrl),picture.licenseUrl);
});
test("the information toggle controls the optional credit and retains the full keyboard dialog",()=>{
 const credits=read("search/HudHudImageCredits.tsx"),css=read("search/hudhud-image-credits.css");
 assert.match(credits,/aria-label="Image credits" aria-haspopup="dialog"/);
 assert.match(credits,/dialog.current\?\.showModal\(\)/);
 assert.match(credits,/aria-label="Close image credits"/);
 assert.match(credits,/book.photos.values\(\)/);
 assert.match(credits,/needsVisibleCredit\(photo\)/);
 assert.match(credits,/aria-expanded=\{expanded\}/);
 assert.match(credits,/\(i\+1\)\*500\/letters.length/);
 assert.match(css,/hhTypeCredit var\(--at\) steps\(1,end\) both/);
 assert.match(css,/prefers-reduced-motion:no-preference/);
 assert.doesNotMatch(css,/hhEraseCredit/);
 assert.doesNotMatch(credits,/setInterval|setTimeout/);
});
test("root and Search load the Home shell before account resolution, preserving auth, deep links and access",()=>{
 const page=read("search/page.tsx");
 assert.match(read("page.tsx"),/<SearchLayout><SearchHub \/><\/SearchLayout>/);
 assert.doesNotMatch(page,/hgeChecking/);
 assert.match(page,/aria-busy="true" aria-label="1Muslim Search Home"[\s\S]*?<textarea rows=\{1\} disabled/);
 assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary[\s\S]*?<SearchGuestLanding/);
 assert.match(page,/if\(account==="member"&&!showAuth&&!fullResultsOpen\)return <HomeIntroBoundary[\s\S]*?<SearchMemberHome/);
 assert.doesNotMatch(page,/<HomeHudHudAccessGate/);
 assert.ok(page.indexOf("<HomeIntroBoundary")<page.indexOf("<SearchMemberHome"));
 assert.match(page,/if\(mode\|\|params.has\("q"\)\|\|params.has\("code"\)\)suppressHomeIntro\(\)/);
 assert.match(page,/<SearchAuthFlow/);
});
