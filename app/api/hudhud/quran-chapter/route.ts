import {NextRequest,NextResponse} from "next/server";
import {QURAN_VERSE_COUNTS} from "../../../lib/quran-verse-navigation";
import {HUDHUD_CHAPTER_EDITIONS,HUDHUD_CHAPTER_ATTRIBUTION,verifiedHudHudChapter} from "../../../lib/hudhud-quran-chapter";

export const runtime="nodejs";
const headers={"Cache-Control":"public, s-maxage=1800, stale-while-revalidate=3600"};
const noStore={"Cache-Control":"no-store"};

// Public scripture only. No user transcript, identity, or query is forwarded.
export async function GET(request:NextRequest){
 const raw=request.nextUrl.searchParams.get("chapter")||"";
 if(!/^(?:[1-9]|[1-9]\d|1(?:0\d|1[0-4]))$/.test(raw)){
  return NextResponse.json({error:"Invalid surah reference"},{status:400,headers:noStore});
 }
 // Require an explicit edition selection: never silently replace an existing translation.
 if(request.nextUrl.searchParams.get("translation")!==HUDHUD_CHAPTER_ATTRIBUTION.edition){
  return NextResponse.json({error:"Select the licensed chapter translation",translation:HUDHUD_CHAPTER_ATTRIBUTION},{status:400,headers:noStore});
 }
 const chapter=Number(raw);
 const count=QURAN_VERSE_COUNTS[chapter-1];
 try{
  // Two bounded requests per chapter, not two requests per verse.
  const [arabic,english]=await Promise.all(HUDHUD_CHAPTER_EDITIONS.map(async edition=>{
   const response=await fetch("https://api.alquran.cloud/v1/surah/"+chapter+"/"+edition,{
    signal:AbortSignal.timeout(4800),next:{revalidate:86400}
   });
   if(!response.ok)throw Error("Qur'an source unavailable");
   return await response.json() as unknown;
  }));
  const verses=verifiedHudHudChapter(arabic,english,chapter,count);
  return NextResponse.json({chapter,verses,translation:HUDHUD_CHAPTER_ATTRIBUTION},{headers});
 }catch{
  return NextResponse.json({error:"Source text unavailable"},{status:503,headers:noStore});
 }
}
