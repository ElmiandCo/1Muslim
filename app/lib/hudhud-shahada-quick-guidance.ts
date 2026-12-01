/** Private, deterministic Shahada-step guidance. No account data, transcript, network call,
 * Qur'an/hadith claim, or audio is needed to answer these procedural questions.
 * This is bounded quick guidance, NOT a generated religious ruling or full HudHud chat.
 */
export const HUDHUD_SHAHADA_QUESTION_LIMIT = 180;
export function hudHudShahadaQuickAnswer(input:string):string{
 const question=input.trim().slice(0,HUDHUD_SHAHADA_QUESTION_LIMIT).toLocaleLowerCase();
 if(!question)return "";
 if(/privacy|private|record|audio|stored|save|data|microphone|mic|permission|consent/.test(question)){
  return "Speech recognition may use your browser's recognition provider. If spoken verification succeeds, this flow stores the recording in your private Shahada vault. You can choose the written affirmation instead; open Help and select the declaration checkboxes.";
 }
 if(/english|arabic|language|translate|translation|عربي|انجليزي/.test(question)){
  return "This step offers Arabic and English. Select your preferred language before starting. The Help view shows the declaration in both languages and offers a written affirmation when recording is unavailable.";
 }
 if(/meaning|mean|what is|what does|shahada|شهادة/.test(question)){
  return "The Shahada is the declaration of belief in the oneness of Allah and in Muhammad as Allah's Messenger. The full Arabic declaration and its English meaning are displayed below.";
 }
 if(/time|pause|stop|retry|again|ready|slow|wait/.test(question)){
  return "Take the time you need. You may pause, restart the 60-second attempt, or read the declaration in Help. No timed response is required in the written affirmation.";
 }
 if(/failed|error|safari|ios|browser|can.t|couldn.t|unavailable|access|not working/.test(question)){
  return "If your browser cannot capture or transcribe speech, use Start recording after allowing microphone permission, or choose the written affirmation in Help. You can also close this step and return later.";
 }
 return "I can give quick guidance about the Shahada's meaning, Arabic or English, recording privacy, retrying, and browser help. I won't guess at religious rulings here; ask a specific question about this step.";
}
