/**
 * Screen-subject image editorial policy.
 *
 * Film/TV fans asking for Avengers / Iron Man expect authentic studio screen
 * media, not toy photos, LEGO builds, fan CGI, merchandise or search thumbnails.
 *
 * Source matching is NOT a copyright license: linked studio/press images remain
 * the property of their respective rights holders. Licensing for commercial
 * display must be separately verified; never label a linked image "CC" unless
 * its upstream provider supplies that license.
 */
const MARVEL=/\b(?:the\s+avengers|avengers|iron[ -]?man|spider[ -]?man|captain america|black panther|doctor strange|(?:doctor|dr\.?)\s+doom|ant[ -]?man|scarlet witch|hawkeye|hulk|thor|loki|thanos|guardians of the galaxy|marvel studios)\b/i;
const MERCH_INTENT=/\b(?:lego|legos|minifig(?:ure)?s?|action figures?|toy(?:s)?|figurines?|plush|funko|collectibles?|merch(?:andise)?|cosplay|costumes?|fan[ -]?art|wallpaper|fan[ -]?edit|moc|3d[ -]?print(?:ing|ed)?|models?|statues?|comic books?|comic covers?|comic issues?)\b/i;
const PRIVATE=/\b(?:private|password|passcode|account|address|email|phone number|medical|my photos?|family album|personal pictures?)\b|@/i;
const COMICS=/\b(?:comics?|comic books?|comic covers?|comic issues?)\b/i;
const TOY=/\b(?:lego|legos|legoland|legends of chima|minifig(?:ure)?s?|mini[ -]?figs?|action[ -]?figures?|figurines?|figures?\s+(?:for sale|set|collection)|toys?|toyshop|toyworld|funko|pop!|bobbleheads?|plush(?:ies)?|collectibles?|merch(?:andise)?|cosplay|costumes?|bricklink|brickset|brickheadz|moc|playset|playmobil|craft|unboxing|diorama|fan[ -]?(?:art|made|edit|fiction)|fanmade|fanart|fanartwork|statue|replica|helmet[ -]?prop|custom[ -]?build|3d[ -]?(?:render|print|model)|cgi[ -]?fan|handmade|wallpaper|screensaver|stock[ -]?photo|artstation|deviantart|pinterest|etsy|redbubble|walmart|aliexpress|temu|ebay|shopify|amazon\.(?:com|co\.)|shopping|product[ -]?listing|buy[ -]?now)\b/i;
const OFFICIAL_HOST=/(?:^|\.)(?:marvel\.com|marvelstudios\.com|disney\.com|disneyplus\.com|disneypluspress\.com|thewaltdisneycompany\.com|sonypictures\.com)$/i;
const WARNER_HOST=/(?:^|\.)(?:warnerbros\.com|wb\.com|wbd\.com|looneytunes\.com|cartoonnetwork\.com|hbomax\.com|max\.com)$/i;
const EDITORIAL_HOST=/(?:^|\.)(?:imdb\.com|themoviedb\.org|variety\.com|deadline\.com|hollywoodreporter\.com|empireonline\.com|ew\.com|thewrap\.com|people\.com|bbc\.com|bbc\.co\.uk|apnews\.com|reuters\.com)$/i;
const SCREEN_EVIDENCE=/\b(?:marvel studios|movie|film|cinema|theatrical|poster|one[ -]?sheet|official|film[ -]?still|movie[ -]?still|promo(?:tional)?|press[ -]?(?:photo|image|release)|premiere|on[ -]?set|from the movie|scene from)\b/i;
const normalize=value=>String(value||"").toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();

/** Only known public entertainment subjects. Not mythology, toys, private media. */
export function hudHudMarvelScreenSubject(query){
 const input=String(query||"").trim().slice(0,190);
 if(!input||PRIVATE.test(input)||MERCH_INTENT.test(input))return null;
 if(/\b(?:norse|greek|roman|mythology|mythological|ancient gods?)\b/i.test(input)&&
  !/\b(?:marvel|film|movie)\b/i.test(input))return null;
 const matches=[...input.matchAll(new RegExp(MARVEL.source,"gi"))];
 // A specific character/title wins over a generic "Marvel Studios" prefix.
 const match=matches.find(hit=>!/^marvel studios$/i.test(hit[0]))||matches[0];
 if(!match)return null;
 if(/^marvel studios$/i.test(match[0]))return "Marvel Studios";
 const name=match[0].replace(/^the\s+/i,"");
 const aliases={
  "iron man":"Iron Man","iron-man":"Iron Man","spider man":"Spider-Man","spider-man":"Spider-Man",
  "avengers":"Avengers","captain america":"Captain America","black panther":"Black Panther",
  "doctor strange":"Doctor Strange","doctor doom":"Doctor Doom","dr doom":"Doctor Doom","dr. doom":"Doctor Doom","ant man":"Ant-Man","ant-man":"Ant-Man",
  "scarlet witch":"Scarlet Witch","hawkeye":"Hawkeye","hulk":"Hulk","thor":"Thor",
  "loki":"Loki","thanos":"Thanos","guardians of the galaxy":"Guardians of the Galaxy"
 };
 return aliases[name.toLowerCase()]||name;
}
const hostFrom=value=>{
 try{const u=new URL(String(value||""));return u.protocol==="https:"?
  u.hostname.toLowerCase().replace(/^www\./,""):null}catch{return null}
};
/** A complete public screen pair, not a wild-animal or merchandise request. */
export function hudHudWarnerScreenSubject(query){
 const input=String(query||"").trim().slice(0,190);
 if(!input||PRIVATE.test(input)||MERCH_INTENT.test(input))return null;
 if(!/\bcoyote\b/i.test(input)||!/\broad\s*runner\b/i.test(input))return null;
 if(!/\b(?:wile\s*e\.?\s*coyote|looney tunes|warner bros|cartoon|show|series|official tv still|tv poster)\b/i.test(input))return null;
 return "Wile E. Coyote and the Road Runner";
}
/** An explicit second source lookup improves official images before fallback. */
export function hudHudOfficialScreenQuery(query){
 const warner=hudHudWarnerScreenSubject(query);
 if(warner)return "Wile E. Coyote Road Runner Looney Tunes Warner Bros official cartoon still";
 const subject=hudHudMarvelScreenSubject(query);
 return subject?subject+" Marvel Studios official movie film still theatrical poster":null;
}
/** Strong, query-specific evidence from exact source name/title/path.
 * A legit-looking Iron Man toy on CC/Openverse is never a Marvel film still.
 */
export function hudHudScreenVisualPriority(photo,query){
 const warner=hudHudWarnerScreenSubject(query);
 const subject=warner||hudHudMarvelScreenSubject(query);
 if(!subject)return 0; // Not a screen query; leave ordinary photos unchanged.
 const title=String(photo?.title||"");
 const source=String(photo?.source||"");
 const url=String(photo?.pageUrl||"");
 const imageUrl=String(photo?.imageUrl||"");
 const host=hostFrom(url);
 if(!title.trim()||!host||!hostFrom(imageUrl))return -1;
 const srcText=[title,url,source,imageUrl].join(" ").replace(/[/%_+.-]+/g," ");
 if(TOY.test(srcText)||/\/(?:shop|shops|store|stores|product|products|merch|merchandise|toys)\//i.test(url))return -1;
 // Both names and an attributable studio/editorial source must agree.
 if(warner){
  const evidence=[title,url].join(" ").replace(/[%_+/-]+/g," ");
  if(!/\bwile\s*e\.?\s*coyote\b/i.test(evidence)||!/\broad\s*runner\b/i.test(evidence))return -1;
  if(!/\b(?:cartoon|animated|animation|episode|scene|still|clip|looney tunes|official|poster|key art)\b/i.test(srcText))return -1;
  if(WARNER_HOST.test(host))return 160;
  return EDITORIAL_HOST.test(host)?95:-1;
 }
 const subjectWords=normalize(subject);
 const evidence=normalize([title,url].join(" ")).replace(/\bdr doom\b/g,"doctor doom");
 if(!(" "+evidence+" ").includes(" "+subjectWords+" "))return -1;
 // The official Marvel Entertainment channel's original video thumbnail may
 // appear only as a linked YouTube VIDEO preview, never an invented poster.
 // The exact source label is set only after API channelId verification.
 const videoId=new URL(url).searchParams.get("v");
 const thumbHost=hostFrom(imageUrl);
 const officialTrailer=source==="Marvel Entertainment (official) · YouTube"&&
  /^(?:www\.)?youtube\.com$/.test(host)&&
  typeof videoId==="string"&&/^[A-Za-z0-9_-]{11}$/.test(videoId)&&
  Boolean(thumbHost&&/(?:^|\.)ytimg\.com$/.test(thumbHost))&&
  new URL(imageUrl).pathname.includes("/"+videoId+"/")&&
  /\b(?:official|trailer|clip|teaser|marvel studios)\b/i.test(title);
 if(officialTrailer)return 115;
 const official=OFFICIAL_HOST.test(host),editorial=EDITORIAL_HOST.test(host);
 // Official film pages or credited Marvel Studios photos have primary priority.
 if(official){
  if(/\b(?:comics?|comic\s+books?|comic\s+issues?)\b/i.test(url)&&
   !COMICS.test(query))return -1;
  if(/\b(?:movies?|films?|marvel studios)\b/i.test(srcText)||
   /\/movies?\//i.test(url)||SCREEN_EVIDENCE.test(title))return 160;
  return -1;
 }
 // Press, film databases and reputable editorial articles can carry *real*
 // licensed promotional stills, not arbitrary fan illustrations or toys.
 if(editorial&&SCREEN_EVIDENCE.test(srcText))return 95;
 return -1;
}
/** Strict merchandise veto also applies to explicit cinematic poster queries. */
export function hudHudScreenMerchandisePhoto(photo){
 const text=[photo?.title,photo?.source,photo?.pageUrl,photo?.imageUrl].join(" ").replace(/[/%_+.-]+/g," ");
 return TOY.test(text)||/\/(?:shop|shops|store|stores|product|products|merch|merchandise|toys)\//i.test(String(photo?.pageUrl||""));
}
export function hudHudScreenVisualAllowed(photo,query){
 return hudHudScreenVisualPriority(photo,query)>=0;
}
