// Quran.com word details are supplementary. Never replace the canonical verse text.
export function normalizeQuranWord(text) {
 return text.normalize("NFD").replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/gu,"").replace(/\u0671/gu,"\u0627").replace(/[\u06de\u06e9\u06dd\u0660-\u0669]/gu,"").trim();
}
export function splitQuranWords(text) {
 let index=0;
 return text.split(/(\s+)/u).filter(Boolean).map(part=>({
  text:part,index: /[\u0621-\u063a\u0641-\u064a\u0671]/u.test(normalizeQuranWord(part))?index++:null
 }));
}
export function alignQuranWords(text, rows) {
 if(!Array.isArray(rows))return null;
 const tokens=splitQuranWords(text).filter(t=>t.index!==null);
 const words=rows.filter(w=>w&&w.char_type_name==="word");
 if(words.length!==tokens.length)return null;
 // Match the entire verse, not just a potentially repeated selected word.
 for(let i=0;i<words.length;i++){
  const w=words[i];
  if(w.position!==i+1||typeof w.text_uthmani!=="string"||normalizeQuranWord(w.text_uthmani)!==normalizeQuranWord(tokens[i].text))return null;
 }
 return words;
}
export function quranWordAudioUrl(value) {
 if(typeof value!=="string")return null;
 try{
  const url=new URL(value,"https://audio.qurancdn.com/");
  if(url.protocol!=="https:"||url.hostname!=="audio.qurancdn.com"||url.username||url.password||url.port||!/^\/wbw\/\d{3}_\d{3}_\d{3}\.mp3$/.test(url.pathname)||url.search||url.hash)return null;
  return url.href;
 }catch{return null}
}
