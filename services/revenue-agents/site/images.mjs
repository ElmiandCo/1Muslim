// Local responsive images and credits for the unpublished buying-guide site.
import {readFileSync} from "node:fs";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";

const here=dirname(fileURLToPath(import.meta.url));
const registry=JSON.parse(readFileSync(join(here,"credits.json"),"utf8"));

export const IMAGE_CREDITS=Object.freeze(registry.images.map(item=>Object.freeze({
 ...item,
 variants:Object.freeze(item.variants.map(variant=>Object.freeze({...variant})))
})));

const BY_ID=new Map(IMAGE_CREDITS.map(item=>[item.id,item]));

export const PAGE_IMAGES=Object.freeze({
 homeHero:"ramadan-lantern",
 fallback:"ramadan-lantern",
 guides:Object.freeze({
  "quran-books":Object.freeze({cover:"books-stack",checks:Object.freeze(["books-spines","open-books"]),scout:"",related:"rehal"}),
  "modest-apparel":Object.freeze({cover:"fabrics",checks:Object.freeze(["fabrics","modest-dress"]),scout:"hijab",related:"hijab"}),
  "prayer-essentials":Object.freeze({cover:"prayer-rugs",checks:Object.freeze(["rolled-rug","folded-carpets"]),scout:"mosque-interior",related:"tasbih"}),
  "jerusalem-palestine":Object.freeze({cover:"alaqsa-courtyard",checks:Object.freeze(["books-spines","dome-tiles"]),scout:"",related:"lantern-textile"})
 }),
 collections:Object.freeze({
  "prayer-mats":"prayer-rugs",
  quran:"books-stack",
  "quran-stands":"rehal",
  tasbih:"tasbih",
  hijabs:"hijab",
  abayas:"modest-dress",
  thobes:"thobe",
  kufis:"kufi",
  seerah:"books-spines",
  "arabic-learning":"open-books",
  decor:"lantern",
  gifts:"gift",
  oud:"oil-bottles"
 })
});

const esc=value=>String(value)
 .replaceAll("&","&amp;")
 .replaceAll("<","&lt;")
 .replaceAll(">","&gt;")
 .replaceAll('"',"&quot;");

export function imageById(id){
 const image=BY_ID.get(id);
 if(!image)throw new Error("Unknown site image: "+id);
 return image;
}

export function variant(image,width=960){
 return image.variants.find(item=>item.width===width)||image.variants[image.variants.length-1];
}

export function ogImage(id){
 const image=imageById(id);
 const chosen=variant(image,960);
 return {
  id:image.id,
  file:chosen.file,
  path:"/images/"+chosen.file,
  width:chosen.width,
  height:chosen.height,
  alt:image.alt
 };
}

export function picture(id,{eager=false,className="",sizes="(min-width: 720px) 42rem, 100vw",alt}={}){
 const image=imageById(id);
 const fallback=variant(image,960);
 const srcset=image.variants.map(item=>`/images/${item.file} ${item.width}w`).join(", ");
 const loading=eager?` fetchpriority="high"`:` loading="lazy"`;
 const klass=className?` class="${esc(className)}"`:"";
 return `<img${klass} src="/images/${fallback.file}" srcset="${srcset}" sizes="${esc(sizes)}" alt="${esc(alt||image.alt)}" width="${fallback.width}" height="${fallback.height}"${loading} decoding="async">`;
}

export function guideImages(guideId,checkCount){
 const spec=PAGE_IMAGES.guides[guideId];
 if(!spec)throw new Error("Missing guide images: "+guideId);
 if(spec.checks.length!==checkCount)throw new Error("Guide check images do not match checks: "+guideId);
 return spec;
}

export function collectionImage(collectionId){
 const id=PAGE_IMAGES.collections[collectionId];
 if(!id)throw new Error("Missing collection image: "+collectionId);
 return id;
}
