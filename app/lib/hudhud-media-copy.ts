/** Strip raw image URLs from the spoken/presented copy.
 * Photos are provided separately by the first-party verified media pipeline;
 * never render or narrate an AI-invented image link as an image. */
export function cleanHudHudPresentationText(input:string):string{
 if(!input)return "";
 return input
  // Markdown picture markup: keep the descriptive alt/title text.
  .replace(/!\[([^\]\n]{0,180})\]\(\s*https?:\/\/[^)\s]+(?:\s+["'][^"']*["'])?\s*\)/gi,(_match,title:string)=>title.trim())
  // Markdown links can be verified under "Read full answer & sources".
  .replace(/\[([^\]\n]{1,180})\]\(\s*https?:\/\/[^)\s]+(?:\s+["'][^"']*["'])?\s*\)/gi,(_match,title:string)=>title.trim())
  // An image URL embedded in an ordinary paragraph is never narration.
  .replace(/(?:\(?https?:\/\/[^\s<>()[\]]+\.(?:jpe?g|png|webp|gif)(?:\?[^\s<>()[\]]*)?\)?)/gi,"")
  .replace(/\n[ \t]*\n[ \t]*\n/g,"\n\n").trim();
}
