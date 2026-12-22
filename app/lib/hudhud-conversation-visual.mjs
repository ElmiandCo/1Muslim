/** Fail-closed public subject policy for the optional conversational still. */
const topics=new Map([
 ["space exploration",["space exploration spacecraft",/\b(?:spacecraft|astronauts?|space station|space shuttle|rocket launch|moon landing|space telescope)\b/i]],
 ["astronomy",["astronomy stars galaxies",/\b(?:stars|galax(?:y|ies)|nebula|telescope|astronomy)\b/i]],
 ["solar system",["solar system planets",/\b(?:solar system|planets?|Saturn|Jupiter|Mars)\b/i]],
 ["tigers",["tiger wildlife",/\btigers?\b/i]],
 ["lions",["lion wildlife safari",/\blions?\b/i]],
 ["cheetahs",["cheetah wildlife",/\bcheetahs?\b/i]],
 ["wolves",["wolf nature wildlife",/\b(?:wolf|wolves)\b/i]],
 ["elephants",["elephant wildlife",/\belephants?\b/i]],
 ["mountains",["mountain nature landscape",/\bmountains?\b/i]],
 ["oceans",["ocean marine nature",/\b(?:oceans?|sea waves)\b/i]]
]);
const aliases=new Map([["space","space exploration"],["the solar system","solar system"],["tiger","tigers"],["lion","lions"],["cheetah","cheetahs"],["wolf","wolves"],["elephant","elephants"],["the ocean","oceans"]]);
const queries=new Map(Array.from(topics.values(),([q,caption])=>[q,caption]));
export function hudHudConversationVisualSubject(raw){
 if(typeof raw!=="string"||raw.length>150)return "";
 const text=raw.trim().toLowerCase().replace(/[?!.\s]+$/u,"").replace(/\s+/gu," ");
 const match=/^(?:what do you think about|what are your thoughts on|how do you feel about|do you like|do you enjoy) (.+)$/u.exec(text);
 return match?topics.get(aliases.get(match[1])||match[1])?.[0]||"":"";
}
export function hudHudConversationVisualQueryAllowed(query){return typeof query==="string"&&queries.has(query)}
export function hudHudConversationVisualCaptionMatches(query,title){
 if(typeof title!=="string"||/\b(?:toys?|logo|mascot|costume|tattoo|cartoon|poster|illustration|tiger shark|tiger woods|sea lions?|mountain lions?|wolfdogs?|wolf dogs?|sports team|stuffed animal)\b/i.test(title))return false;
 if(query==="wolf nature wildlife"&&/\b(?:dogs?|pupp(?:y|ies)|husk(?:y|ies)|retrievers?|terriers?)\b/i.test(title))return false;
 return queries.get(query)?.test(title)||false;
}
