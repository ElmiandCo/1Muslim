import {hudHudImageTopics} from "./hudhud-image-subject";

export type HudHudMediaPlan={
 subject:string|null;topics:string[];photoTarget:number;videoTarget:number;
 videoRequested:boolean;showGallery:boolean;
};

/** HudHud makes an editorial media decision per answer, not a fixed image count.
 * Source availability and relevance override these targets: never pad with
 * unrelated media or claim a video exists before it's been checked.
 */
export function planHudHudMedia(question:string,answer:string):HudHudMediaPlan{
 const topics=hudHudImageTopics(question,answer);
 const subject=topics[0]||null;
 const wordCount=answer.trim().split(/\s+/).filter(Boolean).length;
 const imageRequested=/\b(?:images?|pictures?|photos?|photographs?|show me|let me see|look at|gallery)\b/i.test(question);
 const videoRequested=/\b(?:videos?|clips?|watch|play|footage|documentary|film|episode|movie)\b/i.test(question);
 const complex=wordCount>150||topics.length>1;
 const explicitCount=question.match(/\b(\d{1,2})\s*(?:images?|photos?|pictures?)\b/i);
 const requested=explicitCount?Number(explicitCount[1]):null;
 const base=wordCount<=35?3:wordCount<=90?6:wordCount<=160?9:12;
 const photoTarget=subject?Math.min(15,Math.max(1,
  requested!==null?requested:imageRequested?Math.max(base,9):complex?Math.max(base,9):base)):0;
 const videoTarget=subject&&(videoRequested||wordCount>110)?
  videoRequested&&/\b(?:videos|clips|episodes|documentaries)\b/i.test(question)?3:1:0;
 return {subject,topics,photoTarget,videoTarget,videoRequested,showGallery:photoTarget>3};
}

export type HudHudMediaDescription={title:string;source?:string};
export function describeHudHudMedia(subject:string|null,photos:readonly HudHudMediaDescription[],videos:readonly HudHudMediaDescription[]):string{
 const topic=subject||"this topic";
 const photoCount=photos.length,videoCount=videos.length;
 if(!photoCount&&!videoCount)return "I couldn't verify a relevant photo or approved video for "+topic+" yet.";
 const start="For "+topic+", I found "+photoCount+" relevant "+(photoCount===1?"image":"images")+
  (videoCount?" and "+videoCount+" approved "+(videoCount===1?"video":"videos"):"")+".";
 const imageTitles=photos.slice(0,4).map((p,i)=>"Image "+(i+1)+": "+p.title.slice(0,90)).join(". ");
 const videoTitles=videos.slice(0,2).map((v,i)=>"Video "+(i+1)+": "+v.title.slice(0,90)).join(". ");
 return [start,imageTitles,videoTitles,"These descriptions come from the sources' titles, not independent visual verification."]
  .filter(Boolean).join(" ").slice(0,700);
}
