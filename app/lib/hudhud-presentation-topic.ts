/** Finite public floral composition vocabulary. No personal prose leaves the device. */
const FLOWERS=/\b(?:flowers?|floral|florals|bouquets?|blossoms?|hydrangeas?|delphiniums?|roses?|tulips?|peon(?:y|ies)|orchids?)\b/i;
const WEDDING=/\b(?:weddings?|bridal|brides?|nuptials?|marriage ceremony)\b/i;
const COLORS=/\b(?:blue|red|pink|purple|white|yellow|orange|green|lavender|ivory|peach|burgundy|black)\b/gi;
const PRIVATE=/\b(?:my|mine|our|ours|your|their|private|personal|confidential|account|address|email|phone|password|medical|profile|text[- ]only|no (?:images?|photos?|pictures?)|without (?:images?|photos?|pictures?))\b|@|https?:\/\/|\b\d{6,}\b/i;
const NEGATED=/\b(?:not|avoid|except|without|no)\s+(?:blue|red|pink|purple|white|yellow|orange|green|lavender|ivory|peach|burgundy|black)\b/i;
export function hudHudWeddingFlowerTopics(question:string):string[]{
 if(!question||question.length>320||PRIVATE.test(question)||NEGATED.test(question)||!FLOWERS.test(question)||!WEDDING.test(question))return [];
 const colors=[...new Set(Array.from(question.matchAll(COLORS),match=>match[0].toLowerCase()))];
 if(colors.length>2)return [];
 const color=colors.join(" ");
 return ["wedding flowers","bridal bouquet","wedding floral centerpieces"].map(topic=>[color,topic].filter(Boolean).join(" "));
}
export function hudHudWeddingFlowerCaption(title:string,question:string):boolean|null{
 const topics=hudHudWeddingFlowerTopics(question);
 if(!topics.length)return null;
 if(!FLOWERS.test(title)||!WEDDING.test(title))return false;
 if(/\b(?:logo|icon|vector|illustration|clipart|ai generated|artificial flower|color palette|swatch)\b/i.test(title)&&!/\b(?:artificial flowers?|silk flowers?|illustration)\b/i.test(question))return false;
 const colors=[...new Set(Array.from(question.matchAll(COLORS),match=>match[0].toLowerCase()))];
 return colors.every(color=>color==="blue"?/\b(?:blue|navy|azure|cobalt|sapphire|cerulean)\b/i.test(title):new RegExp("\\b"+color+"\\b","i").test(title));
}
/** Local-only heading. Prefer the canonical subject over raw spoken filler. */
export function hudHudTopicTitle(question:string,subject:string|null|undefined):string{
 const floral=hudHudWeddingFlowerTopics(question)[0];
 const source=(floral||subject||question||"Topic").trim().replace(/\s+/g," ")
  .replace(/^(?:(?:hey[, ]+)?hud\s*hud[,: ]*|please\s+|(?:tell me about|explain|show me|deal with|what (?:is|are)|how (?:do|does))\s+)+/i,"")
  .replace(/[?!.:;,]+$/,"").trim();
 const words=source.split(/\s+/).slice(0,12).join(" ");
 const short=words.length>76?words.slice(0,76).replace(/\s+\S*$/,"")+"…":words;
 return short?short[0].toLocaleUpperCase()+short.slice(1):"Topic";
}
export function hudHudTopicEmoji(question:string,subject:string|null|undefined):string{
 const topic=subject||question;
 if(FLOWERS.test(topic)||hudHudWeddingFlowerTopics(question).length)return "💐";
 if(/^\s*(?:yes|correct|right|good|great|thank you|well done)[.! ]*$/i.test(question))return "👍";
 return "🤔";
}
