/**
 * Curated Qur'an concepts, NOT translations or AI-written revelation.
 * Editorial review is required before any artwork is published to Ummah.
 * No public post API, account credentials or cron side effects live here.
 */
export type HudHudArtTheme = "light"|"rain"|"seas"|"dawn"|"night"|"garden";
export type HudHudGalleryConcept = {
  id: HudHudArtTheme;
  title: string;
  chapter: number;
  verse: number;
  surah: string;
  reference: string;
  explanation: string;
  palette: readonly [string,string,string];
};

export const hudHudGalleryConcepts: readonly HudHudGalleryConcept[] = [
  {
    id:"light", title:"The Parable of Light", chapter:24,verse:35,
    surah:"An-Nur",reference:"24:35",
    explanation:"An abstract exploration of lamps and light. This is an artist's concept, not a depiction of Allah or a translation of the verse.",
    palette:["#140c38","#6947bf","#fce9a0"]
  },
  {
    id:"rain",title:"Clouds and Rain",chapter:30,verse:48,
    surah:"Ar-Rum",reference:"30:48",
    explanation:"Moving clouds, rain, and a changing sky, inspired by the verse's description of winds and clouds.",
    palette:["#18143e","#536ca3","#a0d8ef"]
  },
  {
    id:"seas",title:"Meeting Seas",chapter:55,verse:19,
    surah:"Ar-Rahman",reference:"55:19–20",
    explanation:"Two currents of color meet. This artwork is a symbolic interpretation, not a scientific or exegetical claim.",
    palette:["#0a274f","#205c9d","#65d8d0"]
  },
  {
    id:"dawn",title:"Morning Brightness",chapter:93,verse:1,
    surah:"Ad-Duha",reference:"93:1",
    explanation:"A sunrise study inspired by the opening oath of Surah Ad-Duha.",
    palette:["#47335b","#ee9478","#ffddb5"]
  },
  {
    id:"night",title:"The Night",chapter:92,verse:1,
    surah:"Al-Layl",reference:"92:1",
    explanation:"An abstract night sky inspired by the opening oath of Surah Al-Layl.",
    palette:["#0b1035","#323375","#9e93da"]
  },
  {
    id:"garden",title:"Growing Gardens",chapter:6,verse:99,
    surah:"Al-An'am",reference:"6:99",
    explanation:"A botanical study inspired by the Qur'an's mention of rain and plants.",
    palette:["#153d38","#348c74","#c6dba1"]
  }
] as const;

export function hudHudVerseUrl(concept:HudHudGalleryConcept):string {
  // Only curated positive integer references; never pass an AI-supplied link through.
  if(!Number.isInteger(concept.chapter)||concept.chapter<1||concept.chapter>114||
     !Number.isInteger(concept.verse)||concept.verse<1||concept.verse>286){
    throw Error("Unreviewed verse reference");
  }
  return `https://quran.com/${concept.chapter}/${concept.verse}`;
}

export function hudHudUtcDateKey(date:Date):string {
  if(!Number.isFinite(date.getTime()))throw Error("Invalid date");
  return date.toISOString().slice(0,10);
}

export function hudHudDailyArt(date:Date=new Date()){
  const key=hudHudUtcDateKey(date);
  // UTC avoids duplicate daily selections across visitor time zones.
  const day=Math.floor(Date.parse(`${key}T00:00:00.000Z`)/86400000);
  const concept=hudHudGalleryConcepts[((day % hudHudGalleryConcepts.length)+hudHudGalleryConcepts.length)%hudHudGalleryConcepts.length];
  // A fresh deterministic vector composition for each UTC day, with no external API call.
  const seed=(Math.imul(day,1664525)+1013904223)>>>0;
  return {date:key,concept,seed,id:`hudhud-art-${key}`};
}
