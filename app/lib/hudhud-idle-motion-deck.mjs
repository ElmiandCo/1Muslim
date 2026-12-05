/** Editorial public subjects for the silent idle mini-presentations.
 * Not derived from the user's search history or conversation. */
export const HUDHUD_IDLE_MOTION_SUBJECTS=Object.freeze({
 "Mountain landscapes":"mountain landscape",
 "Architecture and Qibla stories":"mosque architecture",
 "Ocean and coastline":"ocean waves",
 "Flowers and gardens":"flowers blooming",
 "Reflecting on creation":"lake scenery",
 "Stars and galaxies":"night sky stars",
 "City skyline at night":"city skyline",
 "The natural world":"forest nature",
 "Elephants in the wild":"elephants wildlife",
 "Domestic cat":"domestic cat",
 "Cars and road trips":"cars driving",
 "Sports and movement":"runners sports",
 "Technology and innovation":"robot technology",
 "Wildlife and animals":"wild animals",
 "City skylines and discovery":"city skyline"
});
const subjects=new Set(Object.values(HUDHUD_IDLE_MOTION_SUBJECTS));
export function hudHudIdleMotionSubject(title){
 return HUDHUD_IDLE_MOTION_SUBJECTS[title]||null;
}
export function hudHudIsCuratedIdleMotionSubject(subject){
 return typeof subject==="string"&&subjects.has(subject.trim().toLowerCase());
}
