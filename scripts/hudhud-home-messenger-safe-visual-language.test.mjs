import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudPhotoIsSuitableDisplayFormat} from "../app/lib/hudhud-family-visual-safety.ts";
import {galleryPhotosFromSource} from "../app/search/search-home-gallery-data.ts";
import {hudHudLanguageCommand} from "../app/lib/hudhud-language-preference.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("browser settings screenshots and infographics never become generic HudHud photos",()=>{
 const chrome={
  title:"How to change Google Chrome language to English",
  source:"intowindows.com",
  pageUrl:"https://www.intowindows.com/change-google-chrome-language-to-english/",
  imageUrl:"https://www.intowindows.com/wp-content/uploads/2022/01/chrome-settings.jpg"
 };
 assert.equal(hudHudPhotoIsSuitableDisplayFormat(chrome,"Can you speak Arabic?"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat(chrome,"What is Modern Standard Arabic?"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat(chrome,"Show me a screenshot of Chrome settings"),true);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat({
  title:"Infographic comparing five mammals",source:"Blog",imageUrl:"https://example.com/mammals.png"
 },"Tell me about elephants"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat({
  title:"Wild elephants walking through the savannah",source:"Unsplash",
  imageUrl:"https://images.unsplash.com/elephants.jpg"
 },"Show me elephants"),true);
});
test("Explore does not promote an unrelated browser-settings picture as the hero",()=>{
 const images=[
  {title:"Google Chrome settings language screenshot",
   source:"intowindows.com",imageUrl:"https://example.org/chrome-settings.jpg",
   pageUrl:"https://intowindows.com/how-to-change-language"},
  {title:"Arabic calligraphy on a historic mosque wall",source:"Wikimedia Commons",
   imageUrl:"https://example.org/arabic-calligraphy.jpg",
   pageUrl:"https://commons.wikimedia.org/wiki/Arabic_calligraphy"}
 ];
 const allowed=galleryPhotosFromSource(images,"Tell me about Arabic");
 assert.deepEqual(allowed.map(p=>p.title),["Arabic calligraphy on a historic mosque wall"]);
});
test("Home Messenger composer lives only inside the Command Center below pricing",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const widget=read("app/components/HomeMessengerComposer.tsx");
 const css=read("app/components/home-messenger-composer.css");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const messages=read("app/messages/page.tsx");
 assert.match(stack,/\{dockedCommand&&<section className="shcRestoredCommandDock"/);
 assert.match(stack,/<HomeMessengerComposer onAskHudHud=\{onIdlePhotoQuery\}/);
 assert.ok(stack.indexOf('className="shcTierChooser"')<stack.indexOf('<HomeMessengerComposer'));
 assert.match(css,/\.shcRestoredCommandDock:has\(\.hmcHomeMessenger\)/);
 assert.match(css,/height:calc\(100% - var\(--hmc-dock-height\)\)/);
 assert.match(widget,/quickReactions=\["❤️","😂","👍","☝️"\]/);
 assert.match(widget,/setHudHudLanguage\(next\)/);
 assert.match(widget,/onAskHudHud\(draft.trim\(\)\)/);
 assert.match(widget,/router.push\("\/messages\?home="/);
 assert.doesNotMatch(widget,/\.from\("dm_messages"\)|sendDirectMessage|sendMessage\(/);
 assert.match(messages,/sessionStorage.getItem\(HOME_MESSENGER_DRAFT_KEY\)/);
 assert.match(messages,/setShowComposerTools\(true\)/);
 assert.match(member,/onCommandCenterTap=/);
 assert.match(guest,/onCommandCenterTap=/);
});
test("language can switch back instantly in conversational English or Arabic, never a provider search",()=>{
 for(const utterance of ["Switch back to English","Please switch to English",
  "Let's switch back to English","Return to English","Speak English now",
  "ارجع للإنجليزية","حولها للإنجليزية","تكلم بالعربيه"]){
  assert.equal(hudHudLanguageCommand(utterance),utterance.includes("عربي")?"ar":"en",utterance);
 }
 for(const utterance of ["What is English grammar?","How to change Google Chrome language to English?",
  "Tell me about Arabic calligraphy"]){
  assert.equal(hudHudLanguageCommand(utterance),null,utterance);
 }
});
