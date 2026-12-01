/** A deliberate *creation* request, separate from HudHud's source-backed image search.
 * Explanatory questions and quoted instructions must not silently spend money.
 */
export type HudHudImageCreationRequest={prompt:string;transparent:boolean};
const GENERATE=/\b(?:create|generate|draw|design|make|render|produce|illustrate|paint|craft)\b/i;
const OUTPUT=/\b(?:logo|logos|image|images|picture|pictures|illustration|illustrations|artwork|art|graphic|graphics|poster|posters|icon|icons|sticker|stickers|banner|banners|wallpaper|wallpapers|png|portrait|portraits)\b/i;
const QUESTION=/^(?:how|why|what|where|when|who|which|should|explain|teach|tell|describe|compare|can i|could i|how do i|what is)\b/i;
const NEGATIVE=/\b(?:do not|don't|never|avoid|stop|no need to|without)\s+(?:\w+\s+){0,2}(?:create|generate|draw|make|design|render|illustrate)\b/i;
const PROPHETS=/\b(?:Allah|God\s+(?:as|in|with)\s+(?:a\s+)?(?:person|face|human)|prophet\s+(?:Muhammad|Isa|Jesus|Musa|Moses|Ibrahim|Abraham|Nuh|Noah)|the\s+prophet\s+Muhammad|Rasulullah)\b/i;

export function hudHudExplicitImageRequest(text:string):HudHudImageCreationRequest|null{
 const clean=text.replace(/\s+/g," ").trim().slice(0,600);
 if(!clean||QUESTION.test(clean)||NEGATIVE.test(clean)||!GENERATE.test(clean)||!OUTPUT.test(clean))return null;
 // The requested action should be close to its deliverable, not incidental
 // in a complex discussion ("I made a logo; can you explain ...").
 const verb=GENERATE.exec(clean),noun=OUTPUT.exec(clean);
 if(!verb||!noun||Math.abs(verb.index-noun.index)>105)return null;
 return {prompt:clean,transparent:/\b(?:transparent|no background|remove (?:the )?background|clear background)\b/i.test(clean)};
}

export function hudHudProhibitedSacredDepiction(text:string):boolean{
 const request=hudHudExplicitImageRequest(text);
 if(!request)return false;
 const p=request.prompt;
 // Text and calligraphy of divine names are not figurative depictions.
 // The presence of the word "Allah" alone must never block a calligraphy logo.
 if(/\\b(?:calligraphy|lettering|typography|as[m]?a\\s*al\\s*husna|99 names|written text|arabic letters?)\\b/i.test(p)
  &&!/\\b(?:face|portrait|body|person|likeness|human figure|depict)\\b/i.test(p))return false;
 // Scripture itself, abstract calligraphy and informational explanations
 // are not prohibited; only a visual likeness/portrait of divinity or prophets.
 return PROPHETS.test(p)&&/\b(?:portrait|face|person|depict|character|figure|human|body|likeness|painting|drawing|picture|illustration|image|render)\b/i.test(p)
  &&!/\b(?:no|without|avoid|never|not)\s+(?:\w+\s+){0,2}(?:face|figure|person|depict|portrait|image)\b/i.test(p);
}
