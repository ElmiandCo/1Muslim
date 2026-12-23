"use client";
import type {RegisteredVideo} from "../components/videoRegistry";

type Category = {name:string;route:string;hint:string};
const categories:Category[]=[
 {name:"Movies",route:"Movies",hint:"Films"},
 {name:"Series",route:"Series",hint:"Episodes"},
 {name:"Shows",route:"Shows",hint:"Originals"},
 {name:"International",route:"International",hint:"Worldwide"},
 {name:"Kids",route:"Kids",hint:"Family"},
 {name:"Prophets",route:"The Prophets",hint:"Stories"},
 {name:"Yaqeen",route:"Yaqeen",hint:"Learning"},
 {name:"Somali",route:"Somali",hint:"Somali"},
 {name:"Turkish",route:"Turkish",hint:"Turkish"}
];
function CategoryIcon({name}:{name:string}){
 const paths:Record<string,string>={
 Movies:"M4 7h16v13H4z M4 11h16 M7 4l2 4 M13 4l2 4 M19 4l2 4",
 Series:"M5 5h14v14H5z M8 9h8 M8 13h8 M8 17h5",
 Shows:"M3 6h18v12H3z M8 21h8 M12 18v3",
 International:"M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20 M2 12h20 M12 2c-6 6-6 14 0 20 M12 2c6 6 6 14 0 20",
 Kids:"M8 10a3 3 0 1 0 0-6a3 3 0 1 0 0 6 M16 10a3 3 0 1 0 0-6a3 3 0 1 0 0 6 M2 20v-3a6 6 0 0 1 12 0v3 M13 14a6 6 0 0 1 9 5v1",
 Prophets:"M4 19l5-11 4 6 3-4 4 9H4z M4 21h16",
 Yaqeen:"M6 4h12v16H6z M9 8h6 M9 12h6 M9 16h4",
 Somali:"M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
 Turkish:"M3 20h18 M7 20V9 M12 20V5 M17 20V9 M5 9h14 M9 5h6"
 };
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]||paths.Movies}/></svg>;
}
export default function DeepWatchCinematicHome({
 featured,recent,historyAvailable,poster,saved,onPlay,onDetails,onSave,onBrowse,onFeaturedStep,onTimedComments
}:{
 featured:RegisteredVideo|null;recent:RegisteredVideo[];historyAvailable:boolean;
 poster:(id:string)=>string;saved:boolean;
 onPlay:(video:RegisteredVideo)=>void;onDetails:(video:RegisteredVideo)=>void;
 onSave:(id:string)=>void;onBrowse:(category:string)=>void;onFeaturedStep:(direction:number)=>void;
 onTimedComments:(video:RegisteredVideo)=>void;
}){
 return <div className="dwCinematicLanding" aria-label="DeepWatch cinematic home">
  {featured&&<section className="dwHomeSpotlight" aria-label="Featured DeepWatch film">
   <div className="dwHomeArtwork dwEntranceArtwork">
    <img src={poster(featured.videoId)} alt="" fetchPriority="high" decoding="async"/>
    <div className="dwHomeArtworkShade" aria-hidden="true"/>
    <div className="dwHomeArtworkTitle"><span>FEATURED ON DEEPWATCH</span><strong>{featured.title}</strong><small>{featured.category||"Films & Series"}</small></div>
    <button type="button" className="dwHomeArtworkPlay" onClick={()=>onPlay(featured)} aria-label={"Play "+featured.title}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button>
    <div className="dwHomeArtworkFooter"><span>STREAM IN DEEPWATCH</span><button type="button" onClick={()=>onDetails(featured)}>View details ↗</button></div>
   </div>
   <div className="dwHomeTransport dwEntranceTransport" role="group" aria-label="Featured video controls">
    <button type="button" aria-label="Previous featured film" title="Previous film" onClick={()=>onFeaturedStep(-1)}>❮</button>
    <button type="button" aria-label="Browse DeepWatch movies" title="Movies" onClick={()=>onBrowse("Movies")}><CategoryIcon name="Movies"/></button>
    <button type="button" className="dwHomeTransportMain" aria-label={"Play "+featured.title} onClick={()=>onPlay(featured)}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button>
    <button type="button" aria-label={saved?"Remove featured film from My List":"Add featured film to My List"} aria-pressed={saved} onClick={()=>onSave(featured.videoId)}>{saved?"✓":"＋"}</button>
    <button type="button" aria-label="Next featured film" title="Next film" onClick={()=>onFeaturedStep(1)}>❯</button>
   </div>
   <div className="dwHomeQuickActions dwEntranceActions" role="group" aria-label="Featured title actions">
    <button type="button" onClick={()=>onDetails(featured)}>ⓘ <span>Details</span></button>
    <button type="button" onClick={()=>onTimedComments(featured)}>▤ <span>Comments</span></button>
    <button type="button" onClick={()=>onBrowse("Series")}>▧ <span>Episodes</span></button>
    <button type="button" onClick={()=>document.getElementById("dwHomeContinue")?.scrollIntoView({behavior:"smooth"})}>▷ <span>Related</span></button>
   </div>
  </section>}
  <section className="dwHomeContinue dwEntranceContinue" id="dwHomeContinue" aria-label={historyAvailable?"Continue watching":"Featured videos"}>
   <div className="dwHomeSectionHeading"><h2>{historyAvailable?"Continue Watching":"Featured Videos"}</h2><button type="button" onClick={()=>onBrowse("All Videos")}>View all ↗</button></div>
   {recent.length>0?<div className="dwHomeVideoRail">
    {recent.map((video,index)=><button type="button" className="dwHomeVideoCard" style={{animationDelay:`${2650+Math.min(index,5)*240}ms`}} key={video.videoId} onClick={()=>onPlay(video)} aria-label={"Play "+video.title}>
     <img src={poster(video.videoId)} loading={index<2?"eager":"lazy"} decoding="async" alt=""/>
     <span className="dwHomeVideoShade"/>
     <span className="dwHomeVideoPlay" aria-hidden="true">▶</span>
     <span className="dwHomeVideoName">{video.title}</span>
    </button>)}
   </div>:<p className="dwHomeEmpty">Explore films and series below.</p>}
  </section>
  <section className="dwHomeDiscover dwEntranceDiscover" aria-label="Explore DeepWatch categories">
   <div className="dwHomeSectionHeading"><h2>Explore DeepWatch</h2></div>
   <div className="dwHomeCategoryRail">
    {categories.map((category,index)=><button key={category.name} type="button" style={{animationDelay:`${3300+index*155}ms`}} className={`dwHomeCategoryCard dwCategory${index%6}`} onClick={()=>onBrowse(category.route)} aria-label={"Explore "+category.name}>
     <CategoryIcon name={category.name}/><strong>{category.name}</strong><small>{category.hint}</small>
    </button>)}
   </div>
  </section>
 </div>;
}
