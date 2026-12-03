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
 "International Space Station","James Webb Space Telescope"
] as const;
const escaped=(s:string)=>s.split("").map(char=>"\\^$.*+?()[]{}|".includes(char)?"\\"+char:char).join("");
const named=new RegExp("\\b(?:"+names.map(escaped).join("|")+")\\b","gi");
export function hudHudNamedSceneTopics(answer:string,limit=12):string[]{
 if(!answer||limit<1)return [];
 const found=[...answer.matchAll(named)].map(match=>match[0]);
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
