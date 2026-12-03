/**
 * Museum-artifact visual identity for historical cat/Bastet storytelling.
 *
 * This is a PUBLIC cultural topic, not a transcript or personal profile.
 * Queries are fixed descriptive labels; media selection is source-title
 * grounded and cannot convert an arbitrary modern pet photo into evidence
 * of ancient Egyptian religious practice.
 */
export const HUDHUD_EGYPTIAN_CAT_ART_QUERY="ancient Egyptian cat art museum relief";
export const HUDHUD_BASTET_ART_QUERY="Bastet goddess sculpture Egyptian museum";
export const HUDHUD_EGYPTIAN_CAT_MUMMY_QUERY="ancient Egyptian cat mummy museum";

const EGYPT=/\b(?:ancient\s+Egypt(?:ian)?s?|Egyptians?|pharaohs?|Bastet|Bastis|Bubastis)\b/i;
const CAT=/\b(?:cats?|kittens?|felines?|Bastet|Bastis|Bubastis)\b/i;
const HISTORICAL=/\b(?:ancient|history|historic|antiquity|pharaoh|religio(?:n|us)|worship|venerat|rever|honor|sacred|goddess|deity|divine|mumm(?:y|ies|if)|burial|temple|artifacts?|sculpture|statues?|Bastet|Bastis|Bubastis)\b/i;
const IMITATION=/\b(?:modern\s+pet|cat\s+portrait|stock\s+photo|unsplash\+?|cosplay|fan\s*art|fantasy|comic|cartoon|video\s+game|plush|toy|replica|souvenir|for\s+sale|ai[- ]generated|3d[- ]printed?)\b/i;

/** Only take the specialized route when the PUBLIC question/answer really
 * concerns Egyptian cat veneration, not Egyptian Mau pets or random Egypt.
 */
export function hudHudEgyptianCatHeritageContext(question:string,answer:string):boolean{
 const source=(question+" "+answer).slice(0,7200);
 return EGYPT.test(source)&&CAT.test(source)&&HISTORICAL.test(source);
}
/** Source title must identify an Egyptian historical cat-related artifact.
 * Modern cat photographs, pet breeds, merchandise and contemporary
 * fantasy depictions are not archival evidence. */
export const HUDHUD_EGYPTIAN_CAT_ART_CAPTION=
 /^(?!.*\b(?:cosplay|fantasy|replica|souvenir|merchandise|stock\s+photo|video\s+game|fan\s*art)\b)(?=.*\b(?:Egypt|Egyptian|pharaonic|Bastet|Bastis|Bubastis)\b)(?=.*\b(?:cats?|felines?|Bastet|Bastis|Bubastis)\b)(?=.*\b(?:statues?|statuettes?|sculptures?|reliefs?|paintings?|papyrus|hieroglyphs?|amulets?|bronze|artifacts?|antiquities|carvings?|figurines?|mumm(?:y|ies|ified)|sarcophag(?:us|i)|temples?)\b).*$/i;
export const HUDHUD_BASTET_ART_CAPTION=
 /^(?!.*\b(?:cosplay|fantasy|replica|souvenir|merchandise|stock\s+photo|video\s+game|fan\s*art)\b)(?=.*\b(?:Bastet|Bastis|Bast)\b)(?=.*\b(?:statues?|statuettes?|sculptures?|reliefs?|museum|bronze|carvings?|amulets?|artifacts?|antiquities|temples?)\b).*$/i;
export const HUDHUD_EGYPTIAN_CAT_MUMMY_CAPTION=
 /^(?!.*\b(?:cosplay|fantasy|replica|souvenir|merchandise|stock\s+photo|video\s+game|fan\s*art)\b)(?=.*\b(?:cats?|felines?)\b)(?=.*\b(?:mumm(?:y|ies|ified)|sarcophag(?:us|i)|burial|coffin)\b)(?=.*\b(?:Egypt|Egyptian|pharaonic|Bastet)\b).*$/i;

export function hudHudEgyptianCatHeritageTitle(title:string):boolean{
 if(!title.trim()||IMITATION.test(title))return false;
 return HUDHUD_EGYPTIAN_CAT_ART_CAPTION.test(title)||
  HUDHUD_BASTET_ART_CAPTION.test(title)||
  HUDHUD_EGYPTIAN_CAT_MUMMY_CAPTION.test(title);
}
export function hudHudBastetArtifactTitle(title:string):boolean{
 return !IMITATION.test(title)&&HUDHUD_BASTET_ART_CAPTION.test(title);
}
export function hudHudCatMummyArtifactTitle(title:string):boolean{
 return !IMITATION.test(title)&&HUDHUD_EGYPTIAN_CAT_MUMMY_CAPTION.test(title);
}
