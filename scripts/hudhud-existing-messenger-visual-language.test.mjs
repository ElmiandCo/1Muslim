import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudPhotoIsSuitableDisplayFormat} from "../app/lib/hudhud-family-visual-safety.ts";
import {galleryPhotosFromSource} from "../app/search/search-home-gallery-data.ts";
import {hudHudLanguageCommand} from "../app/lib/hudhud-language-preference.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("an unrelated Chrome settings screenshot can never become the HudHud Arabic photo",()=>{
 const browser={
  title:"How to change Google Chrome language to English",
  source:"intowindows.com",
  pageUrl:"https://intowindows.com/change-google-chrome-language-to-english/",
  imageUrl:"https://intowindows.com/wp-content/uploads/2022/01/chrome-settings.png"
 };
 assert.equal(hudHudPhotoIsSuitableDisplayFormat(browser,"Can you speak Arabic?"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat(browser,"What is Standard Arabic?"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat(browser,"Show me a screenshot of Chrome settings"),true);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat({
  title:"Infographic comparing five elephant species",source:"Science Blog",
  imageUrl:"https://example.org/elephant-infographic.png"
 },"Tell me about elephants"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat({
  title:"Infographic comparing five elephant species",source:"Science Blog",
  imageUrl:"https://example.org/elephant-infographic.png"
 },"Show me elephants"),false);
 assert.equal(hudHudPhotoIsSuitableDisplayFormat({
  title:"Wild elephants crossing a stream",source:"Unsplash",
  imageUrl:"https://images.unsplash.com/photo-elephant.jpg"
 },"Show me elephants"),true);
});
test("same image intent guard protects public Explore source tiles",()=>{
 const photos=[
  {title:"Google Chrome settings language screenshot",source:"intowindows.com",
   imageUrl:"https://example.org/chrome-settings.png",
   pageUrl:"https://intowindows.com/language-change"},
  {title:"Arabic calligraphy on a historic mosque wall",source:"Wikimedia Commons",
   imageUrl:"https://example.org/arabic-calligraphy.jpg",
   pageUrl:"https://commons.wikimedia.org/wiki/Arabic_calligraphy"}
 ];
 assert.deepEqual(galleryPhotosFromSource(photos,"Tell me about Arabic").map(x=>x.title),
  ["Arabic calligraphy on a historic mosque wall"]);
});
test("single existing Messenger inside Command Center retains direct controls and real shortcuts",()=>{
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const composer=read("app/search/HudHudMessengerComposer.tsx");
 const css=read("app/search/hudhud-messenger-home.css");
 const messages=read("app/messages/page.tsx");
 assert.equal((stack.match(/<HudHudMessengerComposer/g)||[]).length,1);
 assert.match(stack,/className="shcRestoredCommandDock" data-messenger-dock=/);
 assert.doesNotMatch(composer,/href="\/quran-library"/);
 assert.match(composer,/href="\/messages\?home=draft"/);
 assert.match(composer,/HOME_MESSENGER_DRAFT_KEY/);
 assert.match(messages,/sessionStorage.getItem\(HOME_MESSENGER_DRAFT_KEY\)/);
 assert.match(composer,/onSendMessage\(value\)/);
 assert.match(composer,/onMicrophone/);
 assert.doesNotMatch(composer,/shcMessengerMore|HudHud AI|<span>Qur’an<\/span>/);
 assert.doesNotMatch(composer,/onReset|onGridView/);
 assert.match(composer,/setHudHudLanguage\(next\)/);
 assert.doesNotMatch(composer,/shcMessengerEmojiChoices|aria-label="Add an emoji"/);
 assert.match(css,/shcMessengerReactions::-webkit-scrollbar/);
 assert.doesNotMatch(composer,/\.from\("dm_messages"\)|getUserMedia\(|MediaRecorder/);
 assert.doesNotMatch(stack,/HomeMessengerComposer/);
});
test("English and Arabic voice can switch back without making an external search",()=>{
 for(const utterance of ["Switch back to English","Please switch to English",
  "Let's switch back to English","Return to English","Speak English now",
  "ارجع للإنجليزية","حولها للإنجليزية"]){
  assert.equal(hudHudLanguageCommand(utterance),"en",utterance);
 }
 for(const utterance of ["Switch to Arabic","تكلم بالعربية","تكلم بالعربيه"]){
  assert.equal(hudHudLanguageCommand(utterance),"ar",utterance);
 }
 for(const utterance of ["What is English grammar?","How to change Chrome language to English?",
  "Tell me about Arabic calligraphy"]){
  assert.equal(hudHudLanguageCommand(utterance),null,utterance);
 }
});
test("all relevant Home media flows apply source-format safety without touching pricing and visuals",()=>{
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const topic=read("app/search/useHudHudTopicImages.ts");
 const rails=read("app/search/SearchFeatureRails.tsx");
 assert.match(layer,/hudHudPhotoIsSuitableDisplayFormat\(photo,question\)/);
 assert.match(home,/hudHudPhotoIsSuitableDisplayFormat\(image,question\)/);
 assert.match(topic,/hudHudPhotoIsSuitableDisplayFormat\(photo,question\)/);
 assert.match(rails,/const photosForTopic=\(value:unknown\)=>galleryPhotosFromSource\(value,activeTopic\)/);
 assert.match(rails,/const photos=photosForTopic\(data\?\.results\)/);
 assert.match(rails,/\?[^;]*:photosForTopic\(images\)/);
 assert.match(home,/className="shcTierChooser"/);
 assert.match(home,/shcRestoredCommandDock/);
});