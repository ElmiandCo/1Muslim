import type {HudHudImage} from "../hudhud/HudHudFocusStage";

/** Named, publicly documented locations mentioned in an educational answer.
 * Do not infer or search for private home/work addresses, profile details,
 * people or historical portraits. A named place must be explicitly stated.
 */
const HIRA=/(?:\b(?:cave|cavern|grotto|ghar|ghaar)\s+(?:of\s+)?hira(?:a)?\b|\bhira(?:a)?\s+(?:cave|cavern|grotto)\b|\bjabal\s+(?:al|an)[- ]?(?:noor|nour|nur)\b|\bmount(?:ain)?\s+(?:of\s+)?(?:light|noor)\b\s*,?\s*(?:near|in|at)\s+(?:makkah|mecca))/i;
const PRIVATE=/\b(?:my|mine|our|ours|private|password|passcode|account|profile|address|email|phone|medical|diagnosis|bank|credit|ssn|confidential|therapy)\b/i;
const BLOCKED=/\b(?:log\s*in|sign\s*in|reset\s*password|checkout|billing|subscription|payment)\b/i;

export const HIRA_VISUAL_SUBJECT="Cave of Hira";

/** Handles first-revelation answers even if the question did not say Hira.
 * Never sends a long user utterance or unverified names to image search.
 */
export function hudHudVerifiedPlaceSubject(question:string,answer:string):string|null{
 const query=question.trim();
 if(!query||PRIVATE.test(query)||BLOCKED.test(query)||/@|\b\d{6,}\b/.test(query))return null;
 const publicAnswer=answer.slice(0,3200);
 return HIRA.test(query)||HIRA.test(publicAnswer)?HIRA_VISUAL_SUBJECT:null;
}

export function hudHudTitleMatchesHiraSite(title:string):boolean{
 // The first name "Hira" can also belong to a person or business.
 // Require the geographic landmark/cave and never accept a name alone.
 return /\b(?:cave|mountain|grotto|cavern|ghar|ghaar)\s+(?:of\s+)?(?:hira|hiraa|heera)\b|\b(?:hira|hiraa|heera)\s+(?:cave|mountain|grotto|cavern)\b|\bjabal\s+(?:al|an)[- ]?(?:noor|nour|nur)\b/i.test(title);
}

/** Three actual, credited photographs of the location, not illustrations of
 * Prophet Muhammad or of revelation. The source pages describe the images.
 * Wikimedia Commons CC BY-SA 4.0; photos are linked and credited in cards.
 * This small source-backed baseline works if a live image API is unavailable.
 */
export function hudHudCuratedPlacePhotos(question:string,answer:string):HudHudImage[]{
 if(hudHudVerifiedPlaceSubject(question,answer)!==HIRA_VISUAL_SUBJECT)return [];
 return [
  {
   title:"Cave of Hira entrance, Jabal al-Nour, Makkah",
   imageUrl:"https://upload.wikimedia.org/wikipedia/commons/7/7c/Hira_Cave.jpg",
   thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/7/7c/Hira_Cave.jpg",
   pageUrl:"https://commons.wikimedia.org/wiki/File:Hira_Cave.jpg",
   source:"Wikimedia Commons · saudipics · CC BY-SA 4.0"
  },
  {
   title:"Jabal al-Nour mountain with the Cave of Hira above Makkah",
   imageUrl:"https://upload.wikimedia.org/wikipedia/commons/7/70/Jabal_al-Nour_And_cave_Hira.jpg",
   thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/7/70/Jabal_al-Nour_And_cave_Hira.jpg",
   pageUrl:"https://commons.wikimedia.org/wiki/File:Jabal_al-Nour_And_cave_Hira.jpg",
   source:"Wikimedia Commons · Sadath i · CC BY-SA 4.0"
  },
  {
   title:"Pilgrims at the Cave of Hira, Jabal al-Nour",
   imageUrl:"https://upload.wikimedia.org/wikipedia/commons/f/f0/Hiraa_cave1.jpg",
   thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/f/f0/Hiraa_cave1.jpg",
   pageUrl:"https://commons.wikimedia.org/wiki/File:Hiraa_cave1.jpg",
   source:"Wikimedia Commons · saudipics · CC BY-SA 4.0"
  }
 ];
}
