/**
 * Real biology vs accidental "cell" homonyms. The first living cell was
 * not photographed; only accurately described scientific illustrations or
 * models of early life should appear for origin-of-life questions.
 *
 * A source title is not proof of the pixels, licensing or scientific status.
 * The existing source rights/pixel safety pipeline is still mandatory.
 */
export type HudHudCellScienceMode="early-life"|"mitosis"|"binary-fission";
const CELL=/\b(?:cells?|single[- ]celled|protocells?|proto[- ]cells?|cellular)\b/i;
const PRIVATE=/\b(?:my|our|your|private|medical|patient|diagnosis|blood tests?|account|phone|email|child|family)\b|@/i;
const NO_IMAGE=/\b(?:no\s+(?:images?|pictures?|photos?)|without\s+(?:images?|pictures?|photos?)|text[- ]only)\b/i;
const WRONG=/\b(?:soldiers?|military|marines?|arm(?:y|ies)|weapons?|guns?|battle|combat|prison(?:ers?)?|jail|battery|batteries|solar\s+cell|phone|smartphone|spreadsheet|excel|worksheet|skin\s+care|cosmetic|video\s+game|minecraft)\b/i;
const EARLY=/\b(?:protocells?|proto[- ]cells?|earliest|first|primitive|primordial|origin(?:s)?\s+of\s+life|abiogenesis|first\s+life)\b/i;
const MITOSIS=/\b(?:mitosis|mitotic|cell\s+division|divid(?:e|ing)|reproduc(?:e|ing|tion)|replicat(?:e|ion|ing))\b/i;
const BACTERIA=/\b(?:bacteria|bacterial|binary\s+fission|prokaryot(?:e|ic))\b/i;
const EARLY_CAPTION=/\b(?:protocells?|proto[- ]cells?|primitive\s+(?:living\s+)?cells?|early\s+(?:living\s+)?cells?|first\s+(?:living\s+)?cells?|origin\s+of\s+life|abiogenesis|lipid\s+vesicles?)\b/i;
const SCIENCE_CAPTION=/\b(?:cell|cellular|biology|biological|membrane|vesicle|mitosis|microscop|division|fission|replication|origin\s+of\s+life|abiogenesis)\b/i;

export function hudHudCellScienceMode(question:string):HudHudCellScienceMode|null{
 const q=String(question||"").slice(0,400);
 if(!q||PRIVATE.test(q)||NO_IMAGE.test(q)||!CELL.test(q))return null;
 if((EARLY.test(q)&&MITOSIS.test(q))||/\b(?:protocells?|proto[- ]cells?|origin\s+of\s+life)\b/i.test(q))
  return "early-life";
 if(BACTERIA.test(q)&&MITOSIS.test(q))return "binary-fission";
 if(MITOSIS.test(q))return "mitosis";
 return null;
}
/** Public, finite, pre-reviewed media labels; no full transcript forwarding. */
export function hudHudCellScienceQuery(question:string):string|null{
 const mode=hudHudCellScienceMode(question);
 return mode==="early-life"?"protocell early life reproduction scientific illustration":
  mode==="binary-fission"?"bacterial cell binary fission scientific diagram":
  mode==="mitosis"?"cell division mitosis microscope diagram":null;
}
export function hudHudCellScienceCaptionMatches(title:string,question:string):boolean|null{
 const mode=hudHudCellScienceMode(question);
 if(!mode)return null;
 if(!title||WRONG.test(title))return false;
 if(mode==="early-life")
  return EARLY_CAPTION.test(title)&&SCIENCE_CAPTION.test(title)&&
    // Never call a supposed picture of the first ancient cell a photograph.
    !/\b(?:actual|real|authentic)\s+(?:photo(?:graph)?|footage)\s+of\s+(?:the\s+)?first\s+cell\b/i.test(title);
 if(mode==="binary-fission")
  return /\b(?:binary\s+fission|bacteri(?:a|al).{0,45}(?:divid|division|reproduc)|(?:divid|division|reproduc).{0,45}bacteri(?:a|al))\b/i.test(title);
 return /\b(?:mitosis|mitotic|cell(?:ular)?\s+division|dividing\s+cells?|cells?\s+divid(?:e|ing)|cell\s+cycle)\b/i.test(title);
}
