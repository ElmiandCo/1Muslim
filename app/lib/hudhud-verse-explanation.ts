import type {HudHudChapterRow} from "./hudhud-quran-chapter";

export const explanationOpening="Certainly, I can explain this to you.";

// Send the exact, verified reading as context, never through the Home search
// box or the read-verse command. The existing ask route enforces usage limits.
export function verseExplanationRequest(row:HudHudChapterRow){
 const chunks=row.english.match(/[\s\S]{1,900}/gu)??[];
 if(!chunks.length||chunks.length>6)throw Error("Missing verse context");
 return {
  message:"Explain the main lesson of Qur’an "+row.key+" in two or three plain English sentences using only the verified reading in the preceding context. Give one practical example if helpful. The reference and reading are already on screen. Start directly with the explanation. Do not repeat, quote, recite, translate or restate the verse. No introduction, headings, citations, Arabic text, separate interpretation, scholarly claims or ruling.",
  history:chunks.map(content=>({role:"user",content})),responseLanguage:"en"
 };
}

const words=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function verseExplanationText(reply:unknown,row:HudHudChapterRow){
 if(typeof reply!=="string")return null;
 const source=words(row.english).split(" ");
 // Discard quoted readings and introductions even if the provider ignored
 // the requested format. Do not feed an alternate translation into speech.
 const body=reply.replace(/\*\*/g,"").replace(/^[\s#]*(?:certainly[,!]?(?: I can explain this to you[.!])?|of course[!.]?)\s*/i,"")
  .replace(/^(?:explanation|commentary)\s*:\s*/im,"")
  .split(/\n+|(?<=[.!?])\s+/u).map(s=>s.trim()).filter(s=>{
   if(!s||/[\u0600-\u06ff“”"]|\b(?:translation|interpretation|tafsir|Allah says|verse reads|translated as)\b/i.test(s))return false;
   const normalized=" "+words(s)+" ";
   const size=Math.min(6,source.length);
   if(size>=2)for(let i=0;i<=source.length-size;i++){
    if(normalized.includes(" "+source.slice(i,i+size).join(" ")+" "))return false;
   }
   return normalized.trim()!==words(row.english);
  }).join(" ").replace(/^(?:(?:in )?(?:the )?(?:qur[’']?an|surah|verse)\s*)?\d{1,3}:\d{1,3}[:., –—-]+/i,"").trim();
 return body&&body.length<1700?explanationOpening+" "+body:null;
}
