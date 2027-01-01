/**
 * A finite list of named public locations. No user prose or private text is
 * forwarded to an external photo provider. When narration changes its named
 * landmark, prefer photos of that exact location instead of the prior one.
 */
const names=[
 "Rockefeller Center","Empire State Building","One World Trade Center",
 "World Trade Center","Chrysler Building","Flatiron Building",
 "Brooklyn Bridge","Manhattan Bridge","Times Square",
 "Central Park","Grand Central Terminal","New York Public Library",
 "Madison Square Garden","Washington Square Arch","The High Line",
 "Statue of Liberty","Eiffel Tower","Golden Gate Bridge",
 "Grand Canyon","Mount Everest","Niagara Falls",
 "Burj Khalifa","Great Wall of China","Taj Mahal",
 "Hollywood Sign","Silicon Valley","Yosemite National Park",
 "Lake Tahoe","Death Valley","Mount Rushmore",
 "Space Needle","Willis Tower","Gateway Arch","Lincoln Memorial",
 "Washington Monument","White House","US Capitol",
 "Sydney Opera House","Big Ben","Tower Bridge",
 "Buckingham Palace","Colosseum","Leaning Tower of Pisa",
 "Pyramids of Giza","Kaaba","Masjid al Haram",
 "Cave of Hira","Jabal al Nour",
 "International Space Station","James Webb Space Telescope",
 "Mount Fuji","Mount Kilimanjaro","Machu Picchu","Angkor Wat",
 "Sagrada Familia","Christ the Redeemer","Hagia Sophia",
 "Al-Aqsa Mosque","Dome of the Rock","Sheikh Zayed Grand Mosque",
 "Sultan Ahmed Mosque","Great Mosque of Djenné"
] as const;
const escaped=(s:string)=>s.split("").map(char=>"\\^$.*+?()[]{}|".includes(char)?"\\"+char:char).join("");
const named=new RegExp("\\b(?:"+names.map(escaped).join("|")+")\\b","gi");
export function hudHudNamedSceneTopics(answer:string,limit=12,accept:(start:number)=>boolean=()=>true):string[]{
 if(!answer||limit<1)return [];
 // Apply scene ownership before unique labels consume the bounded topic budget.
 const found=[...answer.matchAll(named)].filter(match=>accept(match.index??-1)).map(match=>match[0]);
 const uniq=new Set<string>();
 const result:string[]=[];
 for(const label of found){
  const key=label.toLowerCase();
  if(uniq.has(key))continue;
  uniq.add(key);
  result.push(names.find(name=>name.toLowerCase()===key)||label);
  if(result.length>=limit)break;
 }
 return result;
}
export function hudHudNamedSceneSubject(beat:string):string|null{
 return hudHudNamedSceneTopics(beat,1)[0]||null;
}


/** Extract a PUBLIC on-screen named subject rather than forwarding a user's
 * complete spoken question to image search. Works for new film/TV/game/book
 * titles as well as familiar character pairs without a hand-built show list.
 * Only an explicit named phrase is accepted, not arbitrary narration.
 */
const PRIVATE_MEDIA=/\b(?:password|passcode|private|confidential|medical|diagnosis|email|phone number|street address|account number|my child|my spouse)\b/i;
const LEADING_NON_TITLES=/^(?:What|Which|Where|When|Why|How|Who|Tell|Show|Find|Give|Get|Can|Could|Would|Please|Hey|Okay|Chief|HudHud|I'm|I|The|Our|Your|Are|Does|Is|Do|Explain|Compare|Describe|Review|Discuss|List|Learn|Explore|Introduce)\b/;
const LOCATION_MEDIA=/^(?:New|United|Los|San|North|South|Mount|Lake|Great|Golden|White)\s/i;
const PROPER_PAIR=/\b([A-Z][A-Za-z0-9'’.-]{1,28}(?:\s+(?:(?:and|the|of|vs\.?|&)\s+)?[A-Z][A-Za-z0-9'’.-]{1,28}){1,2})\b/g;
const SPOKEN_PAIR=/\b(?:of|about|for)\s+([a-z][a-z0-9'-]{2,26}\s+(?:and|&)\s+[a-z][a-z0-9'-]{2,26})\b/i;
const EXACT_SPOKEN_PAIR=/^([a-z][a-z0-9'-]{2,26}\s+(?:and|&)\s+[a-z][a-z0-9'-]{2,26})$/i;

export function hudHudPublicMediaSubject(question:string):string|null{
 const source=question.trim().slice(0,320);
 if(!source||PRIVATE_MEDIA.test(source)||/@|\b\d{6,}\b/.test(source))return null;
 // Religious lesson headings such as "Pillars of Islam" are not movie,
 // television or character names. The previous proper-noun heuristic
 // misclassified them and rejected legitimate Shahada/Kaaba source images.
 if(/\b(?:(?:five|5)\s+pillars?(?:\s+of\s+islam)?|pillars?\s+of\s+islam|islamic\s+pillars?|shahad(?:a|ah)|testimony\s+of\s+faith)\b/i.test(source))return null;
 // A movie/character in a combined spoken query still receives its own
 // source lookup: “where to live ... and Tom and Jerry” must not turn into
 // an America photo or an unrelated HudHud mascot.
 for(const match of source.matchAll(PROPER_PAIR)){
  const phrase=match[1].trim();
  if(LEADING_NON_TITLES.test(phrase)||LOCATION_MEDIA.test(phrase)||
    /^(?:Prophet|Messenger|Allah|Quran|Qur’an|Hadith|Surah)\b/i.test(phrase)||
    /^U\.?S\.? Constitution$/i.test(phrase)||
    /\b(?:Search Home|HudHud Command|Power Platform|One Muslim|United States)\b/i.test(phrase))continue;
  return phrase;
 }
 const spoken=SPOKEN_PAIR.exec(source)?.[1]||EXACT_SPOKEN_PAIR.exec(source)?.[1];
 return spoken?.trim()||null;
}
const normalizedMediaTitle=(value:string)=>value.replace(/&(?:amp|#38|#x26);?/gi,"&").toLowerCase().normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"").replace(/\b(?:and|&)\b/g," ")
 .replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();

/** A credited caption must actually NAME the full title, not merely share
 * one common character/person word. A Tom-only photo is not Tom and Jerry. */
export function hudHudMediaTitleMatchesCaption(caption:string,publicTitle:string):boolean{
 const title=normalizedMediaTitle(publicTitle);
 const source=normalizedMediaTitle(caption);
 if(!title||!source)return false;
 if(!(" "+source+" ").includes(" "+title+" "))return false;
 // The user asked for a show/character, not a merchandise catalog picture.
 if(/\b(?:plush|figurine|socks|t-shirt|tshirt|mug|toy\s+sale|costume|action\s+figure|cake\s+topper)\b/i.test(caption))
  return false;
 return true;
}
