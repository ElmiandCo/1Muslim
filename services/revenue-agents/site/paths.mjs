// Canonical unpublished site paths for the standalone buying-guide hub.
export const GUIDE_PATHS=Object.freeze({
 "quran-books":"/guides/quran-books.html",
 "modest-apparel":"/guides/modest-apparel.html",
 "prayer-essentials":"/guides/prayer-essentials.html",
 "jerusalem-palestine":"/guides/jerusalem-palestine.html"
});
export const COLLECTION_PATH_PREFIX="/collections/";
export function collectionPath(id){
 if(typeof id!=="string"||!/^[a-z0-9-]{1,80}$/.test(id))return null;
 return COLLECTION_PATH_PREFIX+id+".html";
}
export function guidePath(topicId){
 return GUIDE_PATHS[topicId]??null;
}
export const STATIC_PATHS=Object.freeze([
 "/",
 "/index.html",
 "/about.html",
 "/privacy.html",
 ...Object.values(GUIDE_PATHS)
]);
