/** Explicit verse request → exact Qur'an key. Never infer a verse from broad topics.
 * First verse of the Qur'an means 1:1 (Al-Fatihah) in our source provider;
 * Surah Al-Furqan 25:1 is a DIFFERENT verse shown by the owner's style sample.
 * Return null for ambiguous religious queries so we never invent scripture.
 */
export function hudHudRequestedVerseKey(input:string):string|null{
 const q=input.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
 if(!q||q.length>240)return null;
 const context=/\b(?:qur'?an|quran|koran|sura(?:h)?|chapter|verse|verses|ayah|ayat|fatiha|furqan)\b/.test(q);
 const cited=/(?:^|\D)(\d{1,3})\s*:\s*(\d{1,3})(?!\d)/.exec(q);
 const chapterVerse=/\b(?:surah?|sura|chapter)\s*(\d{1,3})\s*[,.:;-]?\s*(?:verse|ayah|ayat)\s*(\d{1,3})\b/.exec(q);
 const number=cited||chapterVerse;
 if(context&&number){
  const chapter=Number(number[1]),verse=Number(number[2]);
  if(chapter>=1&&chapter<=114&&verse>=1&&verse<=286)return chapter+":"+verse;
  return null; // Server independently rejects nonexistent chapter/verse combinations.
 }
 const first=/(?:\b(?:qur'?an|quran|koran)\s+(?:(?:very|the)\s+)?(?:first|1st)\s+(?:verse|ayah|ayat)\b|\b(?:first|1st)\s+(?:verse|ayah|ayat)\s+(?:of\s+)?(?:the\s+)?(?:holy\s+)?(?:qur'?an|quran|koran)\b)/.test(q);
 if(first)return "1:1";
 if(/\b(?:surah?|sura)\s+(?:al[ -]?)?fatiha(?:h)?\s+(?:(?:verse|ayah|ayat)\s+(?:one|1)|(?:first|1st)\s+(?:verse|ayah|ayat))\b/.test(q))return "1:1";
 return null;
}

/** Recognize the same explicit numbered citations as the original layered
 * presentation so Home can route them to its single verified white reader. */
export function hudHudCitedVerseKey(text:string):string|null{
 if(!/qur[’\x27]?an|quran|surah|sura|ayah|verse|al-anfal/i.test(text))return null;
 const hit=text.match(/\b(\d{1,3}):(\d{1,3})\b/);
 if(!hit)return null;
 const chapter=Number(hit[1]),ayah=Number(hit[2]);
 return chapter>0&&chapter<=114&&ayah>0&&ayah<=286?chapter+":"+ayah:null;
}

/** A local exit command only while the white Home reader is actually open. */
export function hudHudQuranCloseIntent(input:string):boolean{
 const spoken=input.toLowerCase().replace(/[’‘]/g,"'").replace(/[.!?,;:]+/g," ")
  .replace(/\s+/g," ").trim().replace(/^(?:hey|okay|ok)\s+/,"").replace(/^hud\s?hud\s+/,"");
 return /^(?:done|i'm done|we're done|close (?:the |this )?(?:qur'?an|quran|reader)|exit (?:the |this )?(?:qur'?an|quran|reader)|go back to (?:the )?(?:original|home) screen)(?: please| thanks| thank you)?$/.test(spoken);
}
