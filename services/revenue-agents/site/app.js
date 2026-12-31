import {FAVORITES_KEY,LIST_KEY,addId,readIds,removeId,toggleId,writeIds} from "./saved.mjs";
import {ANALYTICS,trackEvent} from "./analytics.mjs";

const storage=window.localStorage;
const INTRO_KEY="muslim-shop-intro";

function $(selector,root=document){return root.querySelector(selector)}
function $all(selector,root=document){return [...root.querySelectorAll(selector)]}

function favorites(){return readIds(storage,FAVORITES_KEY)}
function listIds(){return readIds(storage,LIST_KEY)}

function paintSaved(){
 const fav=new Set(favorites());
 const listed=new Set(listIds());
 for(const button of $all("[data-favorite]")){
  const on=fav.has(button.dataset.favorite);
  button.setAttribute("aria-pressed",on?"true":"false");
  button.classList.toggle("is-on",on);
  button.textContent=on?"♥":"♡";
 }
 for(const button of $all("[data-list]")){
  const on=listed.has(button.dataset.list);
  button.classList.toggle("is-on",on);
  button.textContent=on?"On shopping list":"Add to shopping list";
 }
 const favCount=$("[data-fav-count]");
 const listCount=$("[data-list-count]");
 if(favCount)favCount.textContent=String(fav.size);
 if(listCount)listCount.textContent=String(listed.size);
}

function bindSaved(){
 document.addEventListener("click",event=>{
  const fav=event.target.closest("[data-favorite]");
  if(fav){
   writeIds(storage,FAVORITES_KEY,toggleId(favorites(),fav.dataset.favorite));
   paintSaved();
   renderSavedPages();
   return;
  }
  const list=event.target.closest("[data-list]");
  if(list){
   const id=list.dataset.list;
   const next=listIds().includes(id)?removeId(listIds(),id):addId(listIds(),id);
   writeIds(storage,LIST_KEY,next);
   paintSaved();
   renderSavedPages();
  }
 });
}

async function loadCatalog(){
 const response=await fetch("/catalog.json");
 if(!response.ok)throw new Error("Catalog unavailable");
 return response.json();
}

function esc(value){
 return String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}

function cardHtml(pick){
 const image=pick.images[0];
 return `<article class="pick-card" data-pick="${esc(pick.id)}" data-category="${esc(pick.category)}" data-type="${esc(pick.type)}" data-occasions="${esc(pick.occasions.join(" "))}">
  <a class="pick-media" href="${esc(pick.path)}"><img src="/images/${esc(image.file)}" srcset="${esc(image.srcset)}" sizes="(min-width: 720px) 22rem, 100vw" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy" decoding="async"></a>
  <div class="pick-body">
   <p class="merchant">${esc(pick.merchant)}</p>
   <h3><a href="${esc(pick.path)}">${esc(pick.title)}</a></h3>
   <p>${esc(pick.description)}</p>
   <div class="pick-actions">
    <button type="button" class="heart" data-favorite="${esc(pick.id)}" aria-pressed="false" aria-label="Save ${esc(pick.title)} to favorites">♡</button>
    <a class="shop" href="${esc(pick.amazonUrl)}" rel="sponsored nofollow noopener" target="_blank">Shop on Amazon</a>
   </div>
   <p class="disclosure tight">As an Amazon Associate, we earn from qualifying purchases.</p>
  </div>
 </article>`;
}

function emptyState(kind){
 if(kind==="list")return `<div class="empty-state"><p>Your shopping list is empty. This list is not a checkout.</p><p>Add a pick when you want to remember it for later.</p><a class="button" href="/search.html">Browse picks</a></div>`;
 return `<div class="empty-state"><p>No favorites saved yet.</p><p>Tap the heart on a pick to keep it here.</p><a class="button" href="/search.html">Browse picks</a></div>`;
}

async function renderSavedPages(){
 const root=$("[data-saved-root]");
 if(!root)return;
 const catalog=await loadCatalog();
 const ids=root.dataset.savedRoot==="list"?listIds():favorites();
 const picks=ids.map(id=>catalog.picks.find(item=>item.id===id)).filter(Boolean);
 if(!picks.length){
  root.innerHTML=emptyState(root.dataset.savedRoot);
  return;
 }
 root.innerHTML=`<div class="masonry">${picks.map(cardHtml).join("")}</div>`;
 paintSaved();
}

function normalize(value){
 return String(value||"").toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}

function bindSearch(){
 const form=$("[data-search-form]");
 const root=$("[data-search-root]");
 if(!form||!root)return;
 const params=new URLSearchParams(location.search);
 if(params.get("q"))form.q.value=params.get("q");
 if(params.get("category"))form.category.value=params.get("category");
 if(params.get("type"))form.type.value=params.get("type");
 if(params.get("occasion"))form.occasion.value=params.get("occasion");
 const apply=()=>{
  const q=normalize(form.q.value).split(/\s+/).filter(Boolean);
  const category=form.category.value;
  const type=form.type.value;
  const occasion=form.occasion.value;
  let shown=0;
  for(const card of $all("[data-pick]",root)){
   const hay=normalize(card.dataset.search||card.textContent);
   const okQ=!q.length||q.every(term=>hay.includes(term));
   const okC=!category||card.dataset.category===category;
   const okT=!type||card.dataset.type===type;
   const okO=!occasion||(card.dataset.occasions||"").split(" ").includes(occasion);
   const show=okQ&&okC&&okT&&okO;
   card.hidden=!show;
   if(show)shown+=1;
  }
  const status=$("[data-search-status]");
  if(status)status.textContent=shown?`${shown} shopping ${shown===1?"pick":"picks"}`:"No matching shopping picks. Try another phrase or clear a filter.";
 };
 form.addEventListener("input",apply);
 form.addEventListener("change",apply);
 form.addEventListener("submit",event=>{
  event.preventDefault();
  const next=new URLSearchParams(new FormData(form));
  history.replaceState(null,"","/search.html?"+next.toString());
  apply();
 });
 apply();
}

function bindGallery(){
 const gallery=$("[data-gallery]");
 if(!gallery)return;
 const slides=$all("[data-slide]",gallery);
 if(slides.length<2){
  const nav=$(".gallery-nav",gallery);
  if(nav)nav.hidden=true;
  return;
 }
 let index=0;
 const show=next=>{
  index=(next+slides.length)%slides.length;
  slides.forEach((slide,i)=>{slide.hidden=i!==index});
 };
 gallery.addEventListener("click",event=>{
  if(event.target.closest("[data-gallery-prev]"))show(index-1);
  if(event.target.closest("[data-gallery-next]"))show(index+1);
  const thumb=event.target.closest("[data-gallery-thumb]");
  if(thumb)show(Number(thumb.dataset.galleryThumb));
 });
 let startX=0;
 gallery.addEventListener("touchstart",event=>{startX=event.changedTouches[0].clientX},{passive:true});
 gallery.addEventListener("touchend",event=>{
  const delta=event.changedTouches[0].clientX-startX;
  if(delta>40)show(index-1);
  if(delta<-40)show(index+1);
 },{passive:true});
}

function bindIntro(){
 const intro=$("[data-intro]");
 if(!intro)return;
 const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 let seen=false;
 try{seen=sessionStorage.getItem(INTRO_KEY)==="1"}catch{seen=true}
 if(reduce||seen){
  intro.hidden=true;
  return;
 }
 intro.hidden=false;
 const finish=()=>{
  intro.classList.add("is-leaving");
  window.setTimeout(()=>{intro.hidden=true},420);
  try{sessionStorage.setItem(INTRO_KEY,"1")}catch{}
  document.dispatchEvent(new Event("muslimshop:intro-done"));
 };
 intro.addEventListener("click",finish);
 const skip=$("[data-intro-skip]",intro);
 if(skip)skip.addEventListener("click",event=>{event.stopPropagation();finish()});
 window.setTimeout(finish,2200);
}

function bindReveal(){
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const items=$all(".reveal");
 if(!items.length||!("IntersectionObserver" in window))return;
 document.documentElement.classList.add("reveal-ready");
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.isIntersecting){
    entry.target.classList.add("is-in");
    observer.unobserve(entry.target);
   }
  }
 },{threshold:.12});
 for(const item of items)observer.observe(item);
}

function bindGiftFinder(){
 const form=$("[data-gift-form]");
 const root=$("[data-gift-results]");
 if(!form||!root)return;
 const catalogPromise=loadCatalog();
 const apply=async()=>{
  const catalog=await catalogPromise;
  const recipient=form.recipient.value;
  const band=form.band.value;
  const person=(catalog.giftFinder?.recipients||[]).find(item=>item.id===recipient);
  const range=(catalog.giftFinder?.bands||[]).find(item=>item.id===band);
  const allowed=new Set(range?.pickIds||[]);
  const picks=(person?.pickIds||[]).filter(id=>allowed.has(id)).map(id=>catalog.picks.find(item=>item.id===id)).filter(Boolean);
  root.innerHTML=picks.map(cardHtml).join("");
  const status=$("[data-gift-status]");
  if(status)status.textContent=picks.length?`${picks.length} shopping ${picks.length===1?"pick":"picks"}`:"No picks in this combination. Try another band.";
  paintSaved();
 };
 form.addEventListener("change",()=>{apply().catch(()=>{})});
}

function bindNav(){
 const path=location.pathname==="/index.html"?"/":location.pathname;
 for(const link of $all("[data-nav]")){
  if(link.dataset.nav===path)link.setAttribute("aria-current","page");
 }
}

function bindAnalytics(){
 const path=location.pathname;
 trackEvent("page_view",{path,referrer:document.referrer,utm:new URLSearchParams(location.search).get("utm_source")||""});
 const pick=$("[data-pick-page]");
 if(pick)trackEvent("pick_view",{path,item:pick.dataset.pickPage,category:pick.dataset.category||""});
 const collection=$("[data-collection-page]");
 if(collection)trackEvent("collection_view",{path,category:collection.dataset.collectionPage});
 document.addEventListener("click",event=>{
  const link=event.target.closest("a.shop");
  if(!link)return;
  const card=link.closest("[data-pick],[data-pick-page]");
  trackEvent("affiliate_click",{
   path,
   item:card?.dataset.pick||card?.dataset.pickPage||"",
   category:card?.dataset.category||""
  });
 });
 if(!ANALYTICS.enabled)document.documentElement.dataset.analytics="off";
}

function motionAllowed(){
 if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return false;
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 if(connection&&connection.saveData)return false;
 return true;
}

function attachPromo(video){
 if(!video||video.dataset.bound==="1")return;
 const desktop=window.matchMedia("(min-width: 760px)").matches;
 const webm=desktop?video.dataset.desktopWebm:video.dataset.mobileWebm;
 const mp4=desktop?video.dataset.desktopMp4:video.dataset.mobileMp4;
 video.innerHTML=`<source src="${webm}" type="video/webm"><source src="${mp4}" type="video/mp4">`;
 video.dataset.bound="1";
 video.addEventListener("loadeddata",()=>video.classList.add("is-ready"),{once:true});
}

function bindHeroCarousel(){
 const root=$("[data-hero-carousel]");
 if(!root)return;
 const slides=$all("[data-hero-slide]",root);
 const dots=$all("[data-hero-dot]",root);
 const pause=$("[data-hero-pause]",root);
 let index=0;
 let paused=!motionAllowed();
 const show=next=>{
  index=(next+slides.length)%slides.length;
  slides.forEach((slide,i)=>{
   slide.hidden=i!==index;
   slide.classList.toggle("is-active",i===index);
   const video=$("[data-promo-video]",slide);
   if(!video)return;
   if(i===index&&!paused&&motionAllowed()){
    attachPromo(video);
    video.play().catch(()=>{});
   }else video.pause();
  });
  dots.forEach((dot,i)=>{
   dot.classList.toggle("is-active",i===index);
   dot.setAttribute("aria-pressed",i===index?"true":"false");
  });
 };
 const start=()=>{
  if(!motionAllowed()){
   paused=true;
   if(pause){pause.hidden=true}
   show(0);
   return;
  }
  show(index);
 };
 if(pause)pause.addEventListener("click",()=>{
  paused=!paused;
  pause.setAttribute("aria-pressed",paused?"true":"false");
  pause.textContent=paused?"Play":"Pause";
  show(index);
 });
 for(const dot of dots)dot.addEventListener("click",()=>show(Number(dot.dataset.heroDot)));
 let startX=0;
 root.addEventListener("touchstart",event=>{startX=event.changedTouches[0].clientX},{passive:true});
 root.addEventListener("touchend",event=>{
  const delta=event.changedTouches[0].clientX-startX;
  if(delta>40)show(index-1);
  if(delta<-40)show(index+1);
 },{passive:true});
 const active=$("[data-promo-video]",slides[0]);
 if(active)active.addEventListener("ended",()=>{if(!paused)show(index+1)});
 for(const slide of slides){
  const video=$("[data-promo-video]",slide);
  if(video)video.loop=false;
 }
 document.addEventListener("muslimshop:intro-done",start);
 if($("[data-intro]")?.hidden!==false)start();
 else window.setTimeout(start,2600);
}

function bindWatchGuides(){
 const blocks=$all("[data-watch-guide]");
 if(!blocks.length)return;
 if(!motionAllowed())return;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const video=$("[data-promo-video]",entry.target);
   if(!video)continue;
   if(entry.isIntersecting){
    attachPromo(video);
    video.play().catch(()=>{});
   }else video.pause();
  }
 },{threshold:.35});
 for(const block of blocks)observer.observe(block);
}

bindIntro();
bindHeroCarousel();
bindWatchGuides();
bindReveal();
bindNav();
bindSaved();
paintSaved();
bindSearch();
bindGallery();
bindGiftFinder();
bindAnalytics();
renderSavedPages().catch(()=>{
 const root=$("[data-saved-root]");
 if(root)root.innerHTML="<div class=\"empty-state\"><p>Saved items could not be loaded.</p></div>";
});
