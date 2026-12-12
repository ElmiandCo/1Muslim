import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {ENTRY_KAABA_QUERY,ENTRY_KAABA_PHOTO} from "./hudhud-entry-launch";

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
// Every file below was reviewed against its Wikimedia Commons description,
// original image and specific license. Never mislabel a picture of contemporary
// visitors as an image documenting the revelation itself.
const HIRA_APPROVED_PHOTOS:HudHudImage[]=[
 {
  title:"Modern visitors at the entrance to the Cave of Hira, Makkah",
  imageUrl:"https://upload.wikimedia.org/wikipedia/commons/1/15/Entrance_of_Hira_cave.jpg",
  thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/1/15/Entrance_of_Hira_cave.jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:Entrance_of_Hira_cave.jpg",
  source:"Wikimedia Commons · Mardetanha · CC BY-SA 3.0"
 },
 {
  title:"Jabal al-Nour, the mountain containing the Cave of Hira",
  imageUrl:"https://upload.wikimedia.org/wikipedia/commons/7/70/Jabal_al-Nour_And_cave_Hira.jpg",
  thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/7/70/Jabal_al-Nour_And_cave_Hira.jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:Jabal_al-Nour_And_cave_Hira.jpg",
  source:"Wikimedia Commons · Sadath i · CC BY-SA 4.0"
 },
 {
  title:"Contemporary view of people at the Cave of Hira entrance",
  imageUrl:"https://upload.wikimedia.org/wikipedia/commons/7/7c/Hira_Cave.jpg",
  thumbnailUrl:"https://upload.wikimedia.org/wikipedia/commons/7/7c/Hira_Cave.jpg",
  pageUrl:"https://commons.wikimedia.org/wiki/File:Hira_Cave.jpg",
  source:"Wikimedia Commons · saudipics · CC BY-SA 4.0"
 }
];

/** A title or search hit saying Hira is NOT enough to prove the photograph
 * depicts that cave. This verified-place catalog is allowlisted by exact file
 * URL, not by guessed captions or model confidence. Uncertain media is
 * intentionally withheld, never presented as historical evidence.
 */
export function hudHudApprovedPlaceVisual(
 imageUrl:string,question:string,answer:string,pageUrl?:string
):boolean{
 if(hudHudVerifiedPlaceSubject(question,answer)!==HIRA_VISUAL_SUBJECT)return true;
 return HIRA_APPROVED_PHOTOS.some(photo=>
  imageUrl===photo.imageUrl&&(pageUrl===undefined||pageUrl===photo.pageUrl));
}

export function hudHudCuratedPlacePhotos(question:string,answer:string):HudHudImage[]{
 if(question.trim()===ENTRY_KAABA_QUERY)return [{...ENTRY_KAABA_PHOTO}];
 if(hudHudVerifiedPlaceSubject(question,answer)!==HIRA_VISUAL_SUBJECT)return [];
 return HIRA_APPROVED_PHOTOS.slice();
}
