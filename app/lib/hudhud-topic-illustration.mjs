// No network, image claims, private data or model calls. Prefer finite, public
// technology concepts, then an already-approved catalog topic. Generic public
// explanations get a clearly labeled diagram, never a fabricated photograph.
const BLOCK=/\b(?:no\s+(?:images?|photos?|pictures?|visuals?)|text[ -]only|without\s+(?:images?|photos?|pictures?|visuals?)|private|confidential|password|secret|account|address|phone number|my|mine|our|your|child|medical|patient|qur['’]?an|koran|surah|ayah|verse|prophet|allah|muhammad|jesus|gore|porn|nude|violence|blood)\b|[@]|https?:\/\//i;
const topics=[
 [/\bwi[\s\u2010-\u2015-]?fi\b|\bwireless (?:network(?:ing)?|internet|connection)\b/i,"wifi","Wi-Fi"],
 [/\b(?:bluetooth|routers?|networking|internet|wireless technology)\b/i,"network","Connectivity"],
 [/\b(?:computer(?:s)?|processors?|microchips?|semiconductors?|artificial intelligence|software|technology|programming)\b/i,"chip","Technology"],
 [/\b(?:solar system|planets?|galax(?:y|ies)|astronomy|space exploration)\b/i,"orbit","Space"]
];
export function hudHudTopicIllustration(question,catalog=""){
 const q=typeof question==="string"?question.trim():"";
 if(!q||q.length>240||BLOCK.test(q))return null;
 for(const [pattern,kind,label] of topics)if(pattern.test(q))return {kind,label};
 if(typeof catalog==="string"&&catalog.length<=80&&catalog.trim()&&!BLOCK.test(catalog))
  return {kind:"concept",label:catalog.trim()};
 if(/^(?:what|why|how|who|where|when|which|tell me|explain|describe|show me|find|search|define)\b/i.test(q)||/^[\p{L}\p{M}\s-]{2,42}$/u.test(q))
  return {kind:"concept",label:"Topic overview"};
 return null;
}
