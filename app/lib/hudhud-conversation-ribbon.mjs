/** Display-only formatting. Nothing here can submit, synthesize or record. */
export function hudHudConversationRole({transcript="",preparing=false,listening=false,response=""}={}){
 if(transcript.trim())return "user";
 if(preparing)return "thinking";
 if(response.trim())return "answer";
 return listening?"listening":"idle";
}
export function hudHudConversationLines(text="",wordsPerLine=8){
 const words=String(text).trim().split(/\s+/u).filter(Boolean),result=[];
 const size=Math.max(1,Math.min(16,Math.floor(wordsPerLine)||8));
 for(let i=0;i<words.length;i+=size)result.push(words.slice(i,i+size).join(" "));
 return result;
}
