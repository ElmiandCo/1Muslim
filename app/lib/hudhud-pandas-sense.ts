/**
 * Resolve the PUBLIC meanings of "pandas" before asking for a sourced photo.
 * This classification only inspects the in-request question and bounded
 * public answer snippet; never transfers an answer, profile or transcript to
 * an image provider. No model inference from unseen pixels is claimed.
 *
 * Ambiguous, contradictory and mixed meanings fail closed rather than
 * illustrating a software explanation with a panda bear.
 */
export type HudHudPandasSense="animal"|"software"|"unknown"|"conflict";
const PANDAS=/\bpandas?\b/i;
const SOFTWARE=/\b(?:python|dataframes?|data[- ]analys(?:is|es)|data science|numpy|jupyter|pip install|read_csv|tabular|programming|data library|software library|csv|pandas\s+library|pandas\s+package|import pandas)\b/i;
const ANIMAL=/\b(?:giant pandas?|red pandas?|panda\s+(?:bears?|cubs?|animals?|habitat|diet)|pandas?\s+(?:bears?|cubs?|animals?|eat|live)|wildlife|animals?|bamboo|zoo|endangered|conservation|bear cubs?|black[- ]and[- ]white bears?|ailuropoda)\b/i;
const ANIMAL_CAPTION=/\b(?:giant pandas?|red pandas?|panda\s+(?:bears?|cubs?)|bamboo|wildlife|zoo|endangered|conservation|habitat|ailuropoda)\b/i;
const SOFTWARE_CAPTION=/\b(?:python|pandas?\s+(?:dataframes?|library|api|package|tutorial)|dataframes?|jupyter|numpy|csv|spreadsheet|data science|data analysis|tabular|code examples?|screenshot|data table)\b/i;
export function hudHudPandasSense(question:string,answer=""):HudHudPandasSense|null{
 if(!PANDAS.test(question))return null;
 const q=question.slice(0,320);
 const qSoftware=SOFTWARE.test(q);
 const qAnimal=ANIMAL.test(q);
 if(qSoftware&&qAnimal)return "conflict";
 if(qSoftware)return "software";
 if(qAnimal)return "animal";
 // Only consider the explanation's introductory definition. If both senses
 // are introduced, no single true image meaning has been established.
 const intro=answer.slice(0,1000);
 const answerSoftware=SOFTWARE.test(intro);
 const answerAnimal=ANIMAL.test(intro);
 if(answerSoftware&&answerAnimal)return "conflict";
 if(answerSoftware)return "software";
 if(answerAnimal)return "animal";
 return "unknown";
}
export function hudHudPandasImageSubject(sense:HudHudPandasSense):string|null{
 if(sense==="animal")return "giant panda";
 if(sense==="software")return "Python pandas DataFrame";
 return null;
}
/**
 * null: this is not a pandas query, leave other species/product code alone.
 * true: title offers source metadata of the SAME sense as the explanation.
 * false: image is misleading or meaning was never established.
 */
export function hudHudPandasSourceMatches(title:string,question:string,answer=""):boolean|null{
 const sense=hudHudPandasSense(question,answer);
 if(sense===null)return null;
 if(sense==="unknown"||sense==="conflict")return false;
 if(sense==="software"){
  // Never mistake a photographed panda with a Python software walkthrough.
  return SOFTWARE_CAPTION.test(title)&&!ANIMAL_CAPTION.test(title);
 }
 // Reject software screenshots when illustrating a real animal.
 return PANDAS.test(title)&&!SOFTWARE_CAPTION.test(title);
}
