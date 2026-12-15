/** The discovery rail does not infer or persist a member's private history.
 * Curated questions are local, inexpensive, and explicitly labeled as related
 * only when a known subject matches. No image search is started per card. */
export type DiscoveryTopic={question:string;kind:"latest"|"related"|"discover"};
const categories:{match:RegExp;questions:string[]}[]=[
 {match:/\b(?:dog|dogs|cat|cats|animal|animals|wildlife|pet|pets|bird|birds|elephant|lion|squirrel|walrus)\b/i,questions:["How do animals communicate?","How do animals adapt to their environment?","What makes wildlife habitats so important?"]},
 {match:/\b(?:car|cars|vehicle|vehicles|engine|oil|motor|driving|automotive)\b/i,questions:["How do electric cars work?","How does an engine turn fuel into motion?","What makes a car aerodynamic?"]},
 {match:/\b(?:space|stars?|planet|planets|galaxy|galaxies|moon|sun|nasa|astronomy)\b/i,questions:["How do stars form?","What causes the phases of the Moon?","How do astronomers discover new planets?"]},
 {match:/\b(?:computer|computers|technology|ai|software|robot|robots|phone|phones|apple|coding|programming)\b/i,questions:["How does artificial intelligence learn?","How do computers process information?","How do robots sense their surroundings?"]},
 {match:/\b(?:ocean|oceans|sea|mountains?|forests?|nature|weather|climate|earth|garden|gardens)\b/i,questions:["How do oceans influence Earth's climate?","How do mountains form?","How do forests support life?"]},
 {match:/\b(?:quran|qur.an|islam|muslim|muslims|prophet|prayer|salah|qibla|mosque)\b/i,questions:["How is the Qibla direction calculated?","What is the history of Islamic calligraphy?","How does the Islamic lunar calendar work?"]},
 {match:/\b(?:sport|sports|football|soccer|basketball|running|athlete|athletes)\b/i,questions:["How does exercise improve endurance?","How do athletes train for speed?","How does teamwork influence sport?"]},
 {match:/\b(?:city|cities|travel|countries|country|architecture|building|buildings)\b/i,questions:["How are sustainable cities designed?","What makes historic architecture distinctive?","How do public transportation systems work?"]},
];
const discovery=["How do galaxies form?","How do forests support life?","How does light travel?","How do animals communicate?","How are cities designed?","How do computers process information?"];
export function buildDiscoveryTopics(value:string):DiscoveryTopic[]{
 const question=value.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,900);
 const normalize=(s:string)=>s.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
 const seen=new Set<string>();
 const result:DiscoveryTopic[]=[];
 const add=(text:string,kind:DiscoveryTopic["kind"])=>{
  const key=normalize(text);if(!key||seen.has(key))return;seen.add(key);result.push({question:text,kind});
 };
 if(question)add(question,"latest");
 const category=categories.find(item=>item.match.test(question));
 if(category)category.questions.forEach(text=>add(text,"related"));
 for(const text of discovery){if(result.length>=4)break;add(text,"discover")}
 return result.slice(0,4);
}
