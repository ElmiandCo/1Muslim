export const newsTopics=/** @type {const} */ (["All topics","World","Technology","Health","Islam","Business","Science","Culture"]);
const words={
 World:/\b(world|global|international|country|countries|iran|gaza|palestine|government|war|politics|election|diplomacy)\b/i,
 Technology:/\b(ai|technology|chatgpt|digital|software|computer|robot|internet|data|cyber|artificial intelligence)\b/i,
 Health:/\b(health|medicine|immune|vaccine|vaccines|disease|influenza|mental|wellness|nutrition|body|sleep)\b/i,
 Islam:/\b(islam|islamic|muslim|muslims|quran|qur’an|allah|salah|ramadan|faith|mosque|prophet)\b/i,
 Business:/\b(business|economy|economic|finance|market|trade|energy|investment|company|companies|jobs)\b/i,
 Science:/\b(science|research|space|astronomy|physics|biology|scientist|scientists|scientific|nasa)\b/i,
 Culture:/\b(culture|art|arts|calligraphy|heritage|history|language|community|literature|education)\b/i
};
/** @param {{title:string,description:string}} story @param {typeof newsTopics[number]} topic */
export function matchesNewsTopic(story,topic){return topic==="All topics"||Boolean(words[topic]?.test(story.title+" "+story.description))}
/** @param {number} index @param {number} step @param {number} count */
export function nextStoryIndex(index,step,count){return count>0?((index+step)%count+count)%count:0}
