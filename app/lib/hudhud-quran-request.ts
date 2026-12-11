import {quranVerseKey} from "./quran-verse-navigation.ts";

// Canonical transliterations from the existing Qur'an Intelligence Dashboard.
// Require an explicit surah/verse phrase; do not interpret ordinary names as scripture.
const SURAHS=["Al-Fatihah","Al-Baqarah","Ali 'Imran","An-Nisa","Al-Ma'idah","Al-An'am","Al-A'raf","Al-Anfal","At-Tawbah","Yunus","Hud","Yusuf","Ar-Ra'd","Ibrahim","Al-Hijr","An-Nahl","Al-Isra","Al-Kahf","Maryam","Ta-Ha","Al-Anbiya","Al-Hajj","Al-Mu'minun","An-Nur","Al-Furqan","Ash-Shu'ara","An-Naml","Al-Qasas","Al-Ankabut","Ar-Rum","Luqman","As-Sajdah","Al-Ahzab","Saba","Fatir","Ya-Sin","As-Saffat","Sad","Az-Zumar","Ghafir","Fussilat","Ash-Shura","Az-Zukhruf","Ad-Dukhan","Al-Jathiyah","Al-Ahqaf","Muhammad","Al-Fath","Al-Hujurat","Qaf","Adh-Dhariyat","At-Tur","An-Najm","Al-Qamar","Ar-Rahman","Al-Waqi'ah","Al-Hadid","Al-Mujadilah","Al-Hashr","Al-Mumtahanah","As-Saff","Al-Jumu'ah","Al-Munafiqun","At-Taghabun","At-Talaq","At-Tahrim","Al-Mulk","Al-Qalam","Al-Haqqah","Al-Ma'arij","Nuh","Al-Jinn","Al-Muzzammil","Al-Muddaththir","Al-Qiyamah","Al-Insan","Al-Mursalat","An-Naba","An-Nazi'at","Abasa","At-Takwir","Al-Infitar","Al-Mutaffifin","Al-Inshiqaq","Al-Buruj","At-Tariq","Al-A'la","Al-Ghashiyah","Al-Fajr","Al-Balad","Ash-Shams","Al-Layl","Ad-Duha","Ash-Sharh","At-Tin","Al-Alaq","Al-Qadr","Al-Bayyinah","Az-Zalzalah","Al-Adiyat","Al-Qari'ah","At-Takathur","Al-Asr","Al-Humazah","Al-Fil","Quraysh","Al-Ma'un","Al-Kawthar","Al-Kafirun","An-Nasr","Al-Masad","Al-Ikhlas","Al-Falaq","An-Nas"] as const;
// ASR can spell out a complete chapter/ayah number instead of returning digits.
// Parse only an explicit reference marker and a grammatical cardinal, never a
// loose word-by-word replacement ("one and two" is not a single number).
const smallCardinals="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tensCardinals="twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const cardinalTerm="(?:"+[...smallCardinals,...tensCardinals,"hundred","thousand","million","billion","point","half","halves","quarter","quarters"].join("|")+")";
const spokenMarkers=new RegExp("\\b(surah?|sura|chapter|verse|ayah|ayat|qur'?an|koran)\\s+(?:number\\s+)?("+cardinalTerm+"(?:[- ]+(?:and[- ]+)?"+cardinalTerm+")*)\\b","g");
const belowHundred=(tokens:string[]):number|null=>{
 if(tokens.length===1){
  const small=smallCardinals.indexOf(tokens[0]),tens=tensCardinals.indexOf(tokens[0]);
  return small>=0?small:tens>=0?(tens+2)*10:null;
 }
 if(tokens.length!==2)return null;
 const tens=tensCardinals.indexOf(tokens[0]),unit=smallCardinals.indexOf(tokens[1]);
 return tens>=0&&unit>=1&&unit<=9?(tens+2)*10+unit:null;
};
const spokenCardinal=(phrase:string):number|null=>{
 const tokens=phrase.split(/[- ]+/);
 if(tokens[1]!=="hundred")return belowHundred(tokens);
 const hundreds=smallCardinals.indexOf(tokens[0]);
 if(hundreds<1||hundreds>9)return null;
 if(tokens.length===2)return hundreds*100;
 const remainder=belowHundred(tokens.slice(tokens[2]==="and"?3:2));
 return remainder!==null&&remainder>0?hundreds*100+remainder:null;
};
const normalizeSpokenCardinalMarkers=(text:string)=>text.replace(spokenMarkers,(match,marker,phrase,offset,source)=>{
 // A Quran-prefixed spoken number is a chapter only before an explicit ayah marker.
 if(/^(?:qur'?an|koran)$/.test(marker)&&!/^[\s,.:;-]+(?:verse|ayah|ayat)\b/.test(source.slice(offset+match.length)))return match;
 const value=spokenCardinal(phrase);
 return value===null?match:marker+" "+value;
});
// Do not convert a first word into a single verse when the following words
// identify another number, a fraction or a range (including mixed digits/words).
const spokenNumberTail=new RegExp("^\\s+(?:(?:to|through|and|or|then|plus|minus|point)\\s+(?:a\\s+)?)?"+cardinalTerm+"\\b|^\\s*[+\\-–—−:./,;]\\s*"+cardinalTerm+"\\b|^\\s+\\d");

// Ordinal speech ("the first verse of Surah Nahl", "Surah Nahl's 16th verse")
// must resolve through the same canonical key checks as digit/cardinal requests.
// Only explicit chapter/verse constructions qualify; Quran-wide first-verse
// convenience wording remains handled by the existing request fallback.
const ordinalWords="first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth".split(" ");
const ordinalTens="twentieth thirtieth fortieth fiftieth sixtieth seventieth eightieth ninetieth".split(" ");
const ordinalBelowHundredPattern="(?:(?:"+tensCardinals.join("|")+")[- ]+(?:"+ordinalWords.slice(0,9).join("|")+")|"+[...ordinalWords,...ordinalTens].join("|")+")";
const ordinalPattern="(?:(?:"+smallCardinals.slice(1,10).join("|")+")[- ]+(?:hundredth|hundred[- ]+(?:and[- ]+)?"+ordinalBelowHundredPattern+")|"+ordinalBelowHundredPattern+"|\\d{1,3}(?:st|nd|rd|th))";
const ordinalValue=(phrase:string):number|null=>{
 const word=ordinalWords.indexOf(phrase),ten=ordinalTens.indexOf(phrase);
 if(word>=0)return word+1;
 if(ten>=0)return (ten+2)*10;
 const parts=phrase.split(/[- ]+/);
 const hundreds=smallCardinals.indexOf(parts[0]);
 if(hundreds>=1&&hundreds<=9){
  if(parts.length===2&&parts[1]==="hundredth")return hundreds*100;
  if(parts[1]==="hundred"){
   const remainder=ordinalValue(parts.slice(parts[2]==="and"?3:2).join(" "));
   return remainder!==null&&remainder>0&&remainder<100?hundreds*100+remainder:null;
  }
 }
 if(parts.length===2){
  const tens=tensCardinals.indexOf(parts[0]),unit=ordinalWords.indexOf(parts[1]);
  return tens>=0&&unit>=0&&unit<9?(tens+2)*10+unit+1:null;
 }
 const numeric=/^(\d{1,3})(st|nd|rd|th)$/.exec(phrase);
 if(!numeric)return null;
 const n=Number(numeric[1]),last=n%10,lastTwo=n%100;
 const suffix=lastTwo>=11&&lastTwo<=13?"th":last===1?"st":last===2?"nd":last===3?"rd":"th";
 return n>0&&numeric[2]===suffix?n:null;
};
// A valid-looking suffix of a malformed compound ordinal is not a citation.
const ordinalPrefix=new RegExp("(?:\\b"+cardinalTerm+"|\\b\\d+)(?:[- ]+and)?[- ]+$");
const backwardOrdinal=new RegExp("\\b("+ordinalPattern+")\\s+(verse|ayah|ayat)(?=\\s+(?:of|in|from)\\s+(?:the\\s+)?(?:surah?|sura|chapter)\\b)","g");
const forwardOrdinal=new RegExp("\\b((?:surah?|sura|chapter)\\s+(?:[a-z][a-z' -]{0,45}?|\\d{1,3}))(?:'s|\\s*[,.:;-])?\\s+(?:the\\s+)?("+ordinalPattern+")\\s+(verse|ayah|ayat)\\b","g");
const ordinalTail=new RegExp("^\\s+(?:(?:to|through|and|or|then)\\s+)?(?:the\\s+)?"+ordinalPattern+"\\b|^\\s*[,;–—-]\\s*"+ordinalPattern+"\\b");
const normalizeOrdinalMarkers=(text:string)=>text
 .replace(backwardOrdinal,(match,ordinal,marker,offset,source)=>{
  if(ordinalPrefix.test(source.slice(0,offset)))return match;
  const value=ordinalValue(ordinal);
  return value===null?match:marker+" "+value;
 })
 .replace(forwardOrdinal,(match,chapter,ordinal,marker)=>{
  const value=ordinalValue(ordinal);
  return value===null?match:chapter+" "+marker+" "+value;
 });

// Speech keyboards can emit Arabic-Indic or Persian digits. Keep the same
// explicit reference requirement and validate against the canonical counts.
const normalizeVerseReference=(text:string)=>normalizeSpokenCardinalMarkers(normalizeOrdinalMarkers(text.toLowerCase()
 .replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)-(digit.charCodeAt(0)>=0x06f0?0x06f0:0x0660)))
 // Recognize explicit spoken "verse number 16" and "chapter number 5"
 // without translating unrelated number words or guessing a reference.
 .replace(/\b(surah?|sura|chapter|verse|ayah|ayat)\s+number\s+(?=\d)/g,"$1 ")
 // Normalize scholarly Latin transliteration without changing Arabic letters or punctuation used for ranges.
 .replace(/[a-z\u00C0-\u024F\u1E00-\u1EFF][\u0300-\u036F]*/g,letter=>letter.normalize("NFD").replace(/[\u0300-\u036F]/g,""))
 .replace(/[’‘ʿʾ]/g,"'").replace(/[\u2010\u2011]/g,"-").replace(/[أإآٱ]/g,"ا").replace(/[\u0640\u064B-\u065F\u0670]/g,"").replace(/\s+/g," ").trim()));
// A single-verse reader must not silently truncate a range, decimal, timestamp or attached identifier.
// A second explicit verse marker may share the first citation's chapter.
// It is not a single-verse request, even without a repeated chapter number.
const repeatedVerseTail=/^[)\]}*]*(?:\s*[,;،؛+&\-–—−]\s*|\s+)(?:(?:and(?:\s+(?:then|also))?|or|then|to|through|plus|versus|vs\.?|as well as|along with)\s+)?(?:the\s+)?(?:verses?|ayahs?|ayats?)\s+(?:number\s+)?[+\-−]?\s*\d|^[)\]}*]*(?:\s*[,;،؛+&\-–—−]\s*|\s+)(?:(?:و|او|الى|الي|ثم)\s*)?(?:ال)?(?:اية|ايه|ايات)\s*(?:رقم\s*)?[+\-−]?\s*\d/;
const singleVerseBoundary=(q:string,match:RegExpExecArray):boolean=>{
 const tail=q.slice(match.index+match[0].length);
 return !repeatedVerseTail.test(tail)&& !ordinalTail.test(tail)&& !spokenNumberTail.test(tail)&& !/^[a-z0-9\u0621-\u063a\u0641-\u064a]/.test(tail)&&
  !/^\s*(?:[+\-\u2012-\u2015\u2212:./,;،؛٫٬]\s*\d|(?:to|through|and|or|الى|الي|و|او|ثم)\s*\d)/.test(tail);
};
// Return chapter/verse captures in that order for both spoken word orders.
// Explicit Arabic letters avoid Unicode property escapes on the ES2017 target.
const numericVerseRequest=(q:string):[string,string]|null=>{
 const colon=/(?:^|\D)(\d{1,3})\s*:\s*(\d{1,3})(?!\d)/.exec(q);
 if(colon){
  const prefix=q.slice(0,colon.index+colon[0].indexOf(colon[1]));
  // Do not turn a signed chapter, decimal, fraction, or numeric list into
  // the trailing valid-looking chapter:verse (e.g. 2.5:1 must not open 5:1).
  if(/[+\-\u2012-\u2015\u2212]\s*$|\d\s*[.,/:،٫٬]\s*$/.test(prefix))return null;
  return singleVerseBoundary(q,colon)?[colon[1],colon[2]]:null;
 }
 const forward=/\b(?:surah?|sura|chapter|qur'?an|koran)\s*(\d{1,3})\s*[,.:;-]?\s*(?:verse|ayah|ayat)\s*(\d{1,3})\b/.exec(q)||
  /(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:سورة|سوره|القران|قران)\s*(?:رقم\s*)?(\d{1,3})\s*[,،.:؛;-]?\s*(?:ال)?(?:اية|ايه|ايات)\s*(?:رقم\s*)?(\d{1,3})(?![A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])/.exec(q);
 if(forward)return singleVerseBoundary(q,forward)?[forward[1],forward[2]]:null;
 const backward=/\b(?:verse|ayah|ayat)\s*(\d{1,3})\s+(?:of|in|from)\s+(?:the\s+)?(?:(?:qur'?an|koran)\s+)?(?:surah?|sura|chapter)\s*(\d{1,3})\b/.exec(q)||
  /(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:ال)?(?:اية|ايه|ايات)\s*(?:رقم\s*)?(\d{1,3})\s+(?:من|في)\s+(?:(?:القران|قران)\s+)?(?:سورة|سوره)\s*(?:رقم\s*)?(\d{1,3})(?![A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])/.exec(q);
 return backward&&singleVerseBoundary(q,backward)?[backward[2],backward[1]]:null;
};
const arabicVerseContext=(q:string)=>/(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:القران|قران|سورة|سوره|(?:ال)?(?:اية|ايه|ايات))(?=$|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])/.test(q);

const normalizeSurahName=(name:string)=>name.toLowerCase().replace(/[^a-z]/g,"");
const namedSurahKey=(name:string,verse:string):string|null=>{
 const normalized=normalizeSurahName(name);
 // Common spoken spellings and omitted articles for unambiguous titles.
 // Exact canonical names always win; no fuzzy matching or guessed chapter.
 const canonical=SURAHS.findIndex(s=>normalizeSurahName(s)===normalized)+1;
 const aliases:Readonly<Record<string,number>>={
  fatiha:1,fatihah:1,alfatiha:1,baqara:2,baqarah:2,albaqara:2,
  imran:3,alimran:3,nisa:4,maidah:5,anam:6,araf:7,anfal:8,tawbah:9,
  kahf:18,yaseen:36,rahman:55,arrahmaan:55,waqiah:56,mulk:67,ikhlas:112,
  falaq:113,nas:114
 };
 // Derive article-free spellings only from the existing canonical titles.
 // Accept them only when unique, and retain canonical/explicit alias precedence.
 const articleFree=SURAHS.map((title,index)=>({title,index}))
  .filter(({title})=>/^(?:Al|An|At|Ar|Ash|As|Az|Ad|Adh)-/.test(title)&&
   normalizeSurahName(title.slice(title.indexOf("-")+1))===normalized);
 const chapter=canonical||(Object.prototype.hasOwnProperty.call(aliases,normalized)?aliases[normalized]:0)||
  (articleFree.length===1?articleFree[0].index+1:0);
 return quranVerseKey(chapter,Number(verse));
};

// Canonical Arabic surah titles in the same chapter order as SURAHS.
// Require explicit named surah and numeric ayah; never infer from a topic.
const ARABIC_SURAHS=["الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر","المسد","الإخلاص","الفلق","الناس"] as const;
const normalizeArabicSurah=(name:string)=>normalizeVerseReference(name).replace(/ة/g,"ه");
const arabicNamedSurahKey=(name:string,verse:string):string|null=>{
 const normalized=normalizeArabicSurah(name);
 const chapter=ARABIC_SURAHS.findIndex(s=>normalizeArabicSurah(s)===normalized)+1;
 return quranVerseKey(chapter,Number(verse));
};
function arabicNamedVerseRequest(q:string):string|null{
 const forward=/(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:سورة|سوره|(?:القران|قران)(?!\s+(?:سورة|سوره)\s))\s+([\u0621-\u063a\u0641-\u064a ]{1,45}?)(?:\s+|\s*[,،.:؛;-]\s*)(?:ال)?(?:اية|ايه|ايات)\s*(?:رقم\s*)?(\d{1,3})(?![A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])/.exec(q);
 if(forward)return singleVerseBoundary(q,forward)?arabicNamedSurahKey(forward[1],forward[2]):null;
 const backward=/(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:ال)?(?:اية|ايه|ايات)\s*(?:رقم\s*)?(\d{1,3})\s+(?:من|في)\s+(?:(?:(?:القران|قران)\s+)?(?:سورة|سوره)|(?:القران|قران))\s+([\u0621-\u063a\u0641-\u064a ]{1,45}?)(?=\s*(?:[.!?؟,،؛;:]|$))/.exec(q);
 if(backward)return singleVerseBoundary(q,backward)?arabicNamedSurahKey(backward[2],backward[1]):null;
 // A named surah followed by one terminal number (optionally after a colon) is explicit shorthand.
 // Do not infer from a bare number, range, ratio or ordinary Arabic name.
 const shorthand=/(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:سورة|سوره)\s+([\u0621-\u063a\u0641-\u064a ]{1,45}?)(?:\s*:\s*|\s+)(\d{1,3})\s*[.!?؟،؛;]*$/.exec(q);
 if(shorthand)return arabicNamedSurahKey(shorthand[1],shorthand[2]);
 const citedTitle=/(?:^|[^A-Za-z0-9\u0621-\u063a\u0641-\u064a\u066e-\u06d3])(?:القران|قران)\s+([\u0621-\u063a\u0641-\u064a ]{1,45}?)\s*:\s*(\d{1,3})\s*[.!?؟،؛;]*$/.exec(q);
 return citedTitle?arabicNamedSurahKey(citedTitle[1],citedTitle[2]):null;
}

function namedVerseRequest(q:string):string|null{
 const arabic=arabicNamedVerseRequest(q);
 if(arabic)return arabic;
 const forward=/\b(?:surah?|sura|chapter|(?:qur'?an|koran)(?!\s+(?:surah?|sura|chapter)\b))\s+([a-z][a-z' -]{0,45}?)(?:\s*[,.:;-]\s*|\s+)(?:verse|ayah|ayat)\s+(\d{1,3})\b/.exec(q);
 if(forward)return singleVerseBoundary(q,forward)?namedSurahKey(forward[1],forward[2]):null;
 const backward=/\b(?:verse|ayah|ayat)\s+(\d{1,3})\s+(?:of|in|from)\s+(?:the\s+)?(?:(?:(?:qur'?an|koran)\s+)?(?:surah?|sura|chapter)|(?:qur'?an|koran))\s+([a-z][a-z' -]{0,45}?)(?=(?:\s+please)?\s*(?:[.!?,;:]|$))/.exec(q);
 if(backward)return singleVerseBoundary(q,backward)?namedSurahKey(backward[2],backward[1]):null;
 // Only explicit named surah shorthand (including title: verse), not a generic chapter or ratio.
 const shorthand=/\b(?:surah?|sura)\s+([a-z][a-z' -]{0,45}?)(?:\s*:\s*|\s+)(\d{1,3})(?:\s+please)?\s*[.!?,;]*$/.exec(q);
 if(shorthand)return namedSurahKey(shorthand[1],shorthand[2]);
 // Explicit Qur’an + exact surah title + colon is also a conventional citation.
 // Keep the colon mandatory so ordinary Qur’an-topic questions cannot become verse requests.
 const citedTitle=/\b(?:qur'?an|koran)\s+([a-z][a-z' -]{0,45}?)\s*:\s*(\d{1,3})(?:\s+please)?\s*[.!?,;]*$/.exec(q);
 return citedTitle?namedSurahKey(citedTitle[1],citedTitle[2]):null;
}

// A chapter:verse number is not unique to the Qur'an. Never turn an
// explicit Bible citation into a Qur'an reader jump. Mixed source citations
// remain in the ordinary presentation instead of guessing a single verse.
// Keep Quran-only requests, including questions about the Bible, routable.
const bibleContext=/\b(?:bible|biblical|old testament|new testament|torah|gospel)\b/;
const explicitQuranContext=(q:string)=>/\b(?:qur'?an|koran|surah?|sura|ayah|ayat)\b/.test(q)||arabicVerseContext(q);
const bibleBooks="genesis|exodus|leviticus|numbers|deuteronomy|joshua|judges|ruth|samuel|kings|chronicles|ezra|nehemiah|esther|job|psalms?|proverbs|ecclesiastes|song of solomon|song of songs|isaiah|jeremiah|lamentations|ezekiel|daniel|hosea|joel|amos|obadiah|jonah|micah|nahum|habakkuk|zephaniah|haggai|zechariah|malachi|matthew|mark|luke|john|acts|romans|corinthians|galatians|ephesians|philippians|colossians|thessalonians|timothy|titus|philemon|hebrews|james|peter|jude|revelation";
const bibleBookReference=new RegExp("\\b(?:(?:[123]|first|second|third)\\s+)?(?:"+bibleBooks+")\\s+(?:chapter\\s+)?\\d{1,3}\\s*(?::|[,.;-]?\\s*verses?\\s+\\d)","i");
const explicitBibleReference=/\b(?:bible|torah|gospel|old testament|new testament)\s+(?:chapter\s+)?\d{1,3}\s*(?::|[,.;-]?\s*verses?\s+\d)/;
const foreignVerseContext=(q:string)=>bibleBookReference.test(q)||explicitBibleReference.test(q)||(bibleContext.test(q)&&!explicitQuranContext(q));

// A clearly marked time is not a chapter:verse citation. Strip only explicit
// clock context; a bare pair or "look at 2:30 in the Quran" remains a verse
// candidate. This is reference parsing, not a scheduling feature.
const clockPair="(?:[01]?\\d|2[0-3])\\s*:\\s*[0-5]\\d";
const meridiem="(?:a\\.?m\\.?|p\\.?m\\.?)";
const leadingClock=new RegExp("^at\\s+"+clockPair+"(?=\\s*[,;،؛]|\\s+(?:show|read|recite|explain|tell|give|quote|display|find|open)\\b)\\s*[,;،؛]?\\s*");
const qualifiedClock=new RegExp("\\b(?:(?:today|tomorrow|yesterday)\\s+at\\s+"+clockPair+"(?:\\s*"+meridiem+")?|at\\s+"+clockPair+"\\s*"+meridiem+")(?=$|[\\s,;،؛.!?])","g");
const withoutClockContext=(q:string)=>q.replace(leadingClock,"").replace(qualifiedClock," ").replace(/\s+/g," ").trim();

// Multiple independent numeric citations cannot identify a single Home verse.
// In particular, a clock time or another scripture reference before a Quran
// citation must never cause the reader to open the first number pair.
const hasMultipleNumericCitations=(q:string):boolean=>(q.match(/\b\d{1,3}\s*:\s*\d{1,3}\b/g)||[]).length>1;

// Mixed named/numbered references can be just as ambiguous as two colon pairs.
// First preserve commas within a complete named reference; then check commas
// between independently recognizable reference clauses.
const hasMultipleVerseClauses=(q:string):boolean=>{
 const clauses=q.split(/\s*(?:[;؛]|\s+(?:and|or|then|with|versus|vs\.?|to)\s+|\s+(?:و|او|ثم|مع)\s+|[,،](?=\s*(?:(?:qur'?an|koran|surah?|sura|chapter)\b|القران|قران|سورة|سوره)))/);
 const multiple=(parts:string[])=>{
  let count=0;
  for(const part of parts){
   if(numericVerseRequest(part)||namedVerseRequest(part)){
    if(++count>1)return true;
   }
  }
  return false;
 };
 return multiple(clauses)||multiple(clauses.flatMap(part=>part.split(/[,،](?=\s*(?:(?:verse|ayah|ayat)\b|(?:ال)?(?:اية|ايه|ايات)))/)));
};

/** Explicit verse request → exact Qur'an key. Never infer a verse from broad topics.
 * First verse of the Qur'an means 1:1 (Al-Fatihah) in our source provider;
 * Surah Al-Furqan 25:1 is a DIFFERENT verse shown by the owner's style sample.
 * Return null for ambiguous religious queries so we never invent scripture.
 */
export function hudHudRequestedVerseKey(input:string):string|null{
 const q=withoutClockContext(normalizeVerseReference(input));
 if(!q||q.length>240||hasMultipleNumericCitations(q)||foreignVerseContext(q)||hasMultipleVerseClauses(q))return null;
 const context=/\b(?:qur'?an|quran|koran|sura(?:h)?|chapter|verse|verses|ayah|ayat|fatiha|furqan)\b/.test(q)||arabicVerseContext(q);
 const number=numericVerseRequest(q);
 if(context&&number){
  const chapter=Number(number[0]),verse=Number(number[1]);
  return quranVerseKey(chapter,verse);
 }
 const named=namedVerseRequest(q);
 if(named)return named;
 const first=/(?:\b(?:qur'?an|quran|koran)\s+(?:(?:very|the)\s+)?(?:first|1st)\s+(?:verse|ayah|ayat)\b|\b(?:first|1st)\s+(?:verse|ayah|ayat)\s+(?:of\s+)?(?:the\s+)?(?:holy\s+)?(?:qur'?an|quran|koran)\b)/.exec(q);
 if(first&&singleVerseBoundary(q,first))return "1:1";
 // Numeric Fatiha references already go through the exact named-reference parser.
 // The spoken fallback must never rescue a rejected range or malformed citation.
 const fatihaFirst=/\b(?:surah?|sura)\s+(?:al[ -]?)?fatiha(?:h)?\s+(?:(?:verse|ayah|ayat)\s+one|(?:first|1st)\s+(?:verse|ayah|ayat))\b/.exec(q);
 if(fatihaFirst&&singleVerseBoundary(q,fatihaFirst))return "1:1";
 return null;
}

/** Recognize the same explicit numbered citations as the original layered
 * presentation so Home can route them to its single verified white reader. */
export function hudHudCitedVerseKey(text:string):string|null{
 const q=withoutClockContext(normalizeVerseReference(text));
 if(hasMultipleNumericCitations(q)||foreignVerseContext(q)||hasMultipleVerseClauses(q))return null;
 if(!/\b(?:qur'?an|quran|koran|surah?|sura|ayah|ayat|verse|al-anfal)\b/.test(q)&&!arabicVerseContext(q))return null;
 const hit=numericVerseRequest(q);
 if(!hit)return namedVerseRequest(q);
 return quranVerseKey(Number(hit[0]),Number(hit[1]));
}

/** A local exit command only while the white Home reader is actually open. */
export function hudHudQuranCloseIntent(input:string):boolean{
 const spoken=input.toLowerCase().replace(/[’‘]/g,"'").replace(/[.!?,;:]+/g," ")
  .replace(/\s+/g," ").trim().replace(/^(?:hey|okay|ok)\s+/,"").replace(/^hud\s?hud\s+/,"");
 return /^(?:done|i'm done|we're done|close (?:the |this )?(?:qur'?an|quran|reader)|exit (?:the |this )?(?:qur'?an|quran|reader)|go back to (?:the )?(?:original|home) screen)(?: please| thanks| thank you)?$/.test(spoken);
}
