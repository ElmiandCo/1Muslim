/** One narrated demo, driven by the actual welcome character cursor. Never
 * trigger feature previews from ordinary user questions or general answers. */
export const GUIDED_INTRO_BEATS=[
 {id:"welcome",anchor:"Welcome to One Muslim",label:"1Muslim.Live",image:"Mountain landscapes",caption:"One screen. A world to explore."},
 {id:"shop",anchor:"Take a look at 1Shop",label:"1Shop",image:"Muslim women and community",caption:"Discover products for everyday life."},
 {id:"games",anchor:"In our game",label:"1Muslim Games",image:"City skyline at night",caption:"Explore Future City."},
 {id:"space",anchor:"Open Space",label:"Open Space",image:"Space and astronomy",caption:"Explore the solar system."},
 {id:"nature",anchor:"Nature brings",label:"Nature",image:"Mountain landscapes",caption:"Discover the natural world."},
 {id:"quran",anchor:"Explore Qur’an verses",label:"Qur’an Verses",image:"Reflecting on creation",caption:"Read and reflect in Arabic and English."},
 {id:"pulse",anchor:"Meet PuLsE",label:"1PuLsE",image:"Muslim women working together",caption:"Explore a community post."},
 {id:"news",anchor:"Read 1News",label:"1News",image:"Cities and discovery",caption:"Published reporting and perspectives."},
 {id:"web",anchor:"Browse the web",label:"Halal Web Browsing",image:"Space and astronomy",caption:"Discover the web with strict SafeSearch."},
 {id:"stories",anchor:"Stories by HudHud",label:"Stories by HudHud",image:"Creative technology",caption:"Create characters and direct stories."},
] as const;
export type GuidedIntroBeat=typeof GUIDED_INTRO_BEATS[number];
export function guidedIntroCue(text:string,offset:number,active:boolean):GuidedIntroBeat|null{
 if(!active||!text.includes("Take a look at 1Shop")||!text.includes("Meet PuLsE")||!Number.isFinite(offset))return null;
 let current:GuidedIntroBeat=GUIDED_INTRO_BEATS[0],latest=-1;
 for(const beat of GUIDED_INTRO_BEATS){
  const at=text.indexOf(beat.anchor);
  if(at>=0&&at<=Math.max(0,offset)&&at>=latest){current=beat;latest=at}
 }
 return current;
}
export function guidedIntroSpoken(text:string,offset:number,beat:GuidedIntroBeat){
 const start=Math.max(0,text.indexOf(beat.anchor));
 return text.slice(start,Math.max(start,Math.min(text.length,offset))).trim();
}
