/** Optional diversity prompts for broad public searches. These are PUBLIC,
 * short, pre-reviewed facet labels, never user history or private speech.
 * The existing SafeSearch, pixel moderation, and exact visual relevance gates
 * must still approve every fetched image before it can be displayed.
 */
const data=[
 {match:/\b(?:marvel|avengers)\b/i, exclude:/\b(?:spider.?man|iron man|black panther|hulk|captain america|thor|doctor strange|ant.?man|hawkeye|scarlet witch)\b/i,
  items:[
   ["Marvel Spider-Man character",/\bspider.?man\b/i],
   ["Marvel Iron Man character",/\biron man\b/i],
   ["Marvel Black Panther character",/\bblack panther\b/i],
   ["Marvel Captain America character",/\bcaptain america\b/i],
   ["Marvel Thor character",/\bthor\b/i],
   ["Marvel Hulk character",/\bhulk\b/i],
   ["Marvel Doctor Strange character",/\bdoctor strange\b/i],
   ["Marvel Ant-Man character",/\bant.?man\b/i]
  ]},
 {match:/\bmountain(?:s)?\b/i,exclude:/\b(?:mount everest|mount fuji|mount kilimanjaro|cave of hira|mount rainier|mount mckinley)\b/i,
  items:[
   ["snowy mountain landscape",/\b(?:snow|snowy|snowcapped|snow-capped|glacier|winter)\b.*\b(?:mountain|peak|alps|himalaya)|\b(?:mountain|peak|alps|himalaya)\b.*\b(?:snow|glacier|winter)/i],
   ["volcanic mountain landscape",/\b(?:volcano|volcanic|volcanos|volcanoes|mount fuji|crater)\b/i],
   ["alpine lake mountain landscape",/\b(?:lake|alpine lake|mountain lake|tarn)\b/i],
   ["desert mountain landscape",/\b(?:desert|arid|badlands)\b.*\b(?:mountain|peak|ridge)|\b(?:mountain|peak|ridge)\b.*\b(?:desert|arid|badlands)/i],
   ["forested mountain landscape",/\b(?:forest|pine|woodland|trees)\b.*\b(?:mountain|peak|ridge)|\b(?:mountain|peak|ridge)\b.*\b(?:forest|pine|woodland|trees)/i],
   ["coastal mountain landscape",/\b(?:coast|coastal|fjord|sea cliffs|ocean mountain)\b/i],
   ["rocky mountain cliff landscape",/\b(?:rocky|cliff|jagged|rock face|mountain ridge)\b/i],
   ["mountain sunrise landscape",/\b(?:sunrise|sunset|golden hour|dawn|dusk)\b.*\b(?:mountain|peak)|\b(?:mountain|peak)\b.*\b(?:sunrise|sunset|dawn|dusk)/i]
  ]},
 {match:/\blandscap(?:e|es)\b/i,exclude:/\b(?:mountain|mountains|specific|this|that)\b/i,
  items:[
   ["coastal ocean landscape",/\b(?:coast|coastal|beach|shore|ocean)\b/i],
   ["desert dunes landscape",/\b(?:desert|dunes|sahara)\b/i],
   ["green forest landscape",/\b(?:forest|woodland|trees|jungle)\b/i],
   ["mountain range landscape",/\b(?:mountain|peaks|alps|himalayas)\b/i],
   ["river valley landscape",/\b(?:river|valley|canyon)\b/i],
   ["lake landscape",/\b(?:lake|loch|lagoon)\b/i],
   ["waterfall landscape",/\b(?:waterfall|falls|cascades)\b/i],
   ["tropical island landscape",/\b(?:island|tropical|palms|atoll)\b/i]
  ]},
 {match:/\b(?:green|purple|red|yellow|orange|blue)?\s*fruits?\b/i,exclude:/\b(?:mango|avocado|grape|pear|apple|banana|lime|kiwi|plum|berry|berries|pineapple|lemon|cherry|orange|watermelon)\b/i,
  items:[
   ["different varieties of fresh apples",/\bapples?\b/i],
   ["ripe pears fruit",/\bpears?\b/i],
   ["fresh grapes fruit",/\bgrapes?\b/i],
   ["kiwi fruit",/\bkiwis?\b/i],
   ["mango fruit",/\bmango(?:es|s)?\b/i],
   ["avocado fruit",/\bavocados?\b/i],
   ["plum fruit",/\bplums?\b/i],
   ["berries fruit",/\b(?:berries|berry|blueberry|blackberry|raspberry)\b/i]
  ]},
 {match:/\b(?:different|various|types of)?\s*birds?\b/i,exclude:/\b(?:eagle|owl|penguin|parrot|sparrow|falcon)\b/i,
  items:[
   ["eagle bird",/\beagles?\b/i],["owl bird",/\bowls?\b/i],
   ["parrot bird",/\bparrots?\b/i],["kingfisher bird",/\bkingfishers?\b/i],
   ["flamingo bird",/\bflamingos?\b/i],["hummingbird",/\bhummingbirds?\b/i],
   ["penguin bird",/\bpenguins?\b/i]
  ]}
];
export function hudHudVisualFacetQueries(question){
 const q=String(question||"").slice(0,180);
 // Color modifiers are exact specifications. A generic avocado/banana
 // facet could silently break a user's request for PURPLE fruits.
 if(/\b(?:green|purple|red|yellow|orange|blue|pink|black|white)\b/i.test(q)&&
  /\bfruits?\b/i.test(q))return [];
 const record=data.find(item=>item.match.test(q)&&!item.exclude.test(q));
 if(!record)return [];
 return record.items.map(([query,caption])=>({query,caption}));
}


/** Queue deduplication preserves the first spelling of a public query.
 * Resolve the same facet evidence even when that spelling differs. */
export function hudHudVisualFacetForSubject(facets,subject){
 const identity=value=>String(value||"").trim().replace(/\s+/g," ").toLowerCase();
 const key=identity(subject);
 return key?facets.find(item=>identity(item.query)===key):undefined;
}
