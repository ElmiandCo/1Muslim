import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 hudHudScreenMediaSeries,hudHudScreenTitles,hudHudScreenPosterTopics,
 hudHudScreenPosterSubject,hudHudScreenPosterCaptionMatches,
 hudHudScreenCastActors,hudHudScreenActorQuery,hudHudScreenPortraitCaptionMatches,
 hudHudResolvedScreenTitle,hudHudIdentifiedScreenStillQuery
} from "../app/lib/hudhud-screen-media.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const q="Show me the Avengers movies chronologically";
const answer=[
 "**1. The Avengers (2012)**",
 "- Iron Man, Captain America, Thor, and Hulk unite.",
 "**2. Avengers: Age of Ultron (2015)**",
 "- The heroes fight Ultron.",
 "**3. Avengers: Infinity War (2018)**",
 "- The Avengers confront Thanos.",
 "**4. Avengers: Endgame (2019)**",
 "- The Avengers face the aftermath."
].join("\n");
const result=(title,index)=>({
 title,pageUrl:"https://example.org/movie-posters/"+index,
 imageUrl:"https://images.example.org/"+index+".jpg",
 thumbnailUrl:"https://images.example.org/thumbnail-"+index+".jpg",
 source:"example.org",width:1200,height:1800
});
const posters=[
 result("Marvel The Avengers 2012 movie poster",1),
 result("Marvel Avengers Age of Ultron 2015 official movie poster",2),
 result("Marvel Avengers Infinity War 2018 movie poster",3),
 result("Marvel Avengers Endgame 2019 movie poster",4),
 result("Marvel Avengers Endgame Funko toy",5),
 result("Marvel Spider-Man 2021 movie poster",6)
];

test("natural movie-list question becomes a bounded public franchise topic without hardcoding",()=>{
 assert.equal(hudHudScreenMediaSeries(q),"Avengers");
 assert.equal(hudHudScreenMediaSeries("What are the Lord of the Rings movies in order?"),"Lord of the Rings");
 assert.equal(hudHudScreenMediaSeries("Show me the Harry Potter films"),"Harry Potter");
 assert.equal(hudHudScreenMediaSeries("how are movies made?"),null);
 assert.equal(hudHudScreenMediaSeries("What are the best movies?"),null);
 assert.equal(hudHudScreenMediaSeries("Show me movies from my private family account"),null);
 assert.equal(hudHudScreenMediaSeries("Show me the Avengers movies without images"),null);
 assert.equal(hudHudScreenMediaSeries("Show me Prophet Muhammad movies"),null);
});

test("every actually narrated numbered film has its own factual poster keyword",()=>{
 const titles=hudHudScreenTitles(q,answer);
 assert.deepEqual(titles.map(t=>[t.title,t.year]),[
  ["The Avengers","2012"],["Avengers: Age of Ultron","2015"],
  ["Avengers: Infinity War","2018"],["Avengers: Endgame","2019"]
 ]);
 assert.equal(answer.slice(titles[0].start).startsWith("The Avengers"),true);
 const topics=hudHudScreenPosterTopics(q,answer);
 assert.deepEqual(topics,[
  "Avengers movie poster","The Avengers 2012 movie poster",
  "Avengers: Age of Ultron 2015 movie poster",
  "Avengers: Infinity War 2018 movie poster",
  "Avengers: Endgame 2019 movie poster"
 ]);
 assert.deepEqual(hudHudScreenPosterSubject(topics[3]),
  {title:"Avengers: Infinity War",year:"2018"});
});

test("movie poster source-caption rejects another installment, film or merchandise",()=>{
 const first={title:"The Avengers",year:"2012"};
 assert.equal(hudHudScreenPosterCaptionMatches(posters[0].title,first),true);
 assert.equal(hudHudScreenPosterCaptionMatches("The Avengers official movie poster",first),true);
 assert.equal(hudHudScreenPosterCaptionMatches(posters[1].title,first),false);
 assert.equal(hudHudScreenPosterCaptionMatches(posters[3].title,first),false);
 assert.equal(hudHudScreenPosterCaptionMatches(posters[3].title,{title:"Avengers: Endgame",year:"2019"}),true);
 assert.equal(hudHudScreenPosterCaptionMatches(posters[4].title,{title:"Avengers: Endgame",year:null}),false);
 assert.equal(hudHudScreenPosterCaptionMatches(posters[5].title,{title:"The Avengers",year:null}),false);
});

test("real Brave poster ranking and narrated scene use exact source/year, not title-word overlap",()=>{
 const {subject,director,rank,relevance,visualTrack,spokenPhotos}=hudHudMediaTestModules();
 assert.deepEqual(subject.hudHudImageTopics(q,answer),hudHudScreenPosterTopics(q,answer));
 assert.ok(director.planHudHudMedia(q,answer).topics.includes("Avengers: Endgame 2019 movie poster"));
 assert.deepEqual(rank.rankHudHudImageResults(posters,
  "The Avengers 2012 movie poster").map(item=>item.title),[posters[0].title]);
 assert.deepEqual(rank.rankHudHudImageResults(posters,
  "Avengers: Endgame 2019 movie poster").map(item=>item.title),[posters[3].title]);
 assert.equal(relevance.hudHudPhotoIsRelevant(posters[0].title,q,"**1. The Avengers (2012)**\nIron Man joins Thor."),true);
 assert.equal(relevance.hudHudPhotoIsRelevant(posters[3].title,q,"**1. The Avengers (2012)**\nIron Man joins Thor."),false);
 assert.equal(relevance.hudHudPhotoIsRelevant(posters[3].title,q,"**4. Avengers: Endgame (2019)**\nThe finale."),true);
 const cues=visualTrack.hudHudVisualKeywordCues(q,answer,20);
 assert.equal(cues.filter(cue=>cue.query.endsWith("movie poster")).length,4);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(posters[3].title,
  cues.find(cue=>cue.query.startsWith("Avengers: Endgame"))),true);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(posters[1].title,
  cues.find(cue=>cue.query.startsWith("Avengers: Endgame"))),false);
});

test("film cast portraits come only from explicitly named people and exact credited photos",()=>{
 const cast=[
  "Iron Man is played by Robert Downey Jr.",
  "Captain America was portrayed by Chris Evans.",
  "A hero confronts Thanos."
 ].join("\n");
 const people=hudHudScreenCastActors(q,cast);
 assert.deepEqual(people.map(p=>p.name),["Robert Downey Jr","Chris Evans"]);
 assert.equal(hudHudScreenCastActors("Tell me about my private family movies",cast).length,0);
 const topics=hudHudScreenPosterTopics(q,cast);
 assert.ok(topics.includes("Robert Downey Jr actor portrait"));
 assert.ok(topics.includes("Chris Evans actor portrait"));
 assert.equal(hudHudScreenPortraitCaptionMatches("Chris Evans actor premiere photo",{name:"Chris Evans"}),true);
 assert.equal(hudHudScreenPortraitCaptionMatches("Chris Hemsworth actor headshot",{name:"Chris Evans"}),false);
 const {rank,relevance,visualTrack,spokenPhotos}=hudHudMediaTestModules();
 const photos=[result("Chris Evans actor red carpet portrait",1),result("Chris Hemsworth actor headshot",2)];
 assert.deepEqual(rank.rankHudHudImageResults(photos,hudHudScreenActorQuery("Chris Evans"))
  .map(p=>p.title),[photos[0].title]);
 assert.equal(relevance.hudHudPhotoIsRelevant(photos[0].title,q,"Captain America was portrayed by Chris Evans."),true);
 assert.equal(relevance.hudHudPhotoIsRelevant(photos[1].title,q,"Captain America was portrayed by Chris Evans."),false);
 const cue=visualTrack.hudHudVisualKeywordCues(q,cast).find(item=>item.query==="Chris Evans actor portrait");
 assert.ok(cue);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue(photos[0].title,cue),true);
});

test("shared Home, fullscreen director, Brave provider and regression loader remain connected",()=>{
 const hook=read("app/search/useHudHudTopicImages.ts");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const provider=read("lib/server/one-muslim-image-search.ts");
 assert.match(hook,/\/api\/web-search\/images\?q=/);
 assert.match(layered,/screenPosterStory/);
 assert.match(layered,/useHudHudTopicImages/);
 assert.match(stack,/selectHudHudNarratedPhoto/);
 assert.match(provider,/BRAVE_SEARCH_API_KEY/);
 assert.match(provider,/safesearch","strict"/);
 assert.doesNotMatch(read("app/lib/hudhud-screen-media.ts"),/BRAVE_SEARCH_API_KEY|process\.env|localStorage|window\./);
});


test("recover a show identified in narration rather than searching ambiguous wildlife",()=>{
 const {director,visualTrack,spokenPhotos}=hudHudMediaTestModules();
 const partial="what was that show the coyote and";
 const complete="What was that show about a coyote and a road runner?";
 const answer='You’re thinking of the classic cartoon series called "Wile E. Coyote and the Road Runner." Created by Chuck Jones for Warner Bros.';
 assert.equal(hudHudResolvedScreenTitle(partial,""),null);
 assert.equal(hudHudResolvedScreenTitle(complete,"").title,"Wile E. Coyote and the Road Runner");
 assert.equal(hudHudResolvedScreenTitle(partial,answer).title,"Wile E. Coyote and the Road Runner");
 const query=hudHudIdentifiedScreenStillQuery("Wile E. Coyote and the Road Runner");
 assert.equal(director.planHudHudMedia(partial,answer).topics[0],query);
 const cue=visualTrack.hudHudVisualKeywordCues(partial,answer)[0];
 assert.equal(cue.query,query);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Wile E. Coyote and Road Runner Looney Tunes cartoon still",cue),true);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("A coyote and roadrunner in the desert",cue),false);
 assert.equal(spokenPhotos.hudHudPhotoMatchesSpokenCue("Wile E. Coyote and Road Runner fan art",cue),false);
});

test("title recovery also works for other identified shows without exposing private or text-only requests",()=>{
 const answer='The animated show is called "The Amazing World of Gumball."';
 assert.equal(hudHudResolvedScreenTitle("What was that cartoon?",answer).title,"The Amazing World of Gumball");
 assert.equal(hudHudResolvedScreenTitle("What was that cartoon? No images.",answer),null);
 assert.equal(hudHudResolvedScreenTitle("What was my private family show called?",answer),null);
 assert.equal(hudHudResolvedScreenTitle("What does a coyote eat?",answer),null);
});


test("Warner source ranking accepts exact studio imagery, not merely an official-looking caption",()=>{
 const {rank,director}=hudHudMediaTestModules();
 const title="Wile E. Coyote and the Road Runner";
 const query=hudHudIdentifiedScreenStillQuery(title);
 const studio={...result("Wile E. Coyote and Road Runner Looney Tunes cartoon still",1),source:"warnerbros.com",pageUrl:"https://www.warnerbros.com/looney-tunes"};
 const unknown={...result("Wile E. Coyote and Road Runner official cartoon still",2),pageUrl:"https://unverified.example.org/looney-tunes"};
 const toy={...result("Wile E. Coyote and Road Runner Looney Tunes plush toy",3),source:"warnerbros.com",pageUrl:"https://www.warnerbros.com/shop/plush"};
 assert.deepEqual(rank.rankHudHudImageResults([unknown,toy,studio],query).map(p=>p.pageUrl),[studio.pageUrl]);
 const answer='The cartoon is called "The Amazing World of Gumball."';
 assert.deepEqual(director.planHudHudMedia("What was that cartoon?",answer).topics,[
  "The Amazing World of Gumball official tv still","The Amazing World of Gumball tv poster"
 ]);
});


test("running film narration supplies exact poster anchors without leaking prose",()=>{
 const question="Show me the Transformers movies chronologically";
 const narration='The film series began with "Transformers" (2007), then "Revenge of the Fallen" (2009), “Dark of the Moon” (2011), **Age of Extinction** (2014), **The Last Knight (2017)** and "Bumblebee" (2018).';
 const expected=[["Transformers","2007"],["Revenge of the Fallen","2009"],["Dark of the Moon","2011"],["Age of Extinction","2014"],["The Last Knight","2017"],["Bumblebee","2018"]];
 const titles=hudHudScreenTitles(question,narration,12);
 assert.deepEqual(titles.map(t=>[t.title,t.year]),expected);
 for(const t of titles)assert.equal(narration.slice(t.start,t.start+t.title.length),t.title);
 assert.ok(hudHudScreenPosterTopics(question,narration).includes("Bumblebee 2018 movie poster"));
 assert.deepEqual(hudHudScreenTitles("Show me the Transformers movies without images",narration),[]);
 assert.deepEqual(hudHudScreenTitles("Show me movies from my private family account",narration),[]);
 assert.deepEqual(hudHudScreenTitles(question,'The film was "my private account" (2007).'),[]);
 assert.deepEqual(hudHudScreenTitles(question,'Released in 2007. The director was born (1970).'),[]);
 assert.deepEqual(hudHudScreenTitles(question,'The director was born (1970).'),[]);
 assert.deepEqual(hudHudScreenTitles(question,narration,2).map(t=>t.title),["Transformers","Revenge of the Fallen"]);
});

test("film cue return retains A-B-A and deduplicates retrieval",()=>{
 const question="Show me the Transformers movies chronologically";
 const narration='"Transformers" (2007), "Dark of the Moon" (2011), "Transformers" (2007), "Transformers" (2007).';
 assert.deepEqual(hudHudScreenTitles(question,narration,12).map(t=>t.title),["Transformers","Dark of the Moon"]);
 assert.deepEqual(hudHudScreenTitles(question,narration,12,true).map(t=>t.title),["Transformers","Dark of the Moon","Transformers","Transformers"]);
 const {visualTrack,spokenPhotos}=hudHudMediaTestModules();
 const cues=visualTrack.hudHudVisualKeywordCues(question,narration).filter(c=>c.query.endsWith("movie poster"));
 assert.deepEqual(cues.map(c=>c.spoken),["Transformers","Dark of the Moon","Transformers"]);
 for(const c of cues)assert.equal(narration.slice(c.start,c.end),c.spoken);
 assert.equal(spokenPhotos.hudHudSpokenCueAtChar(cues,cues[2].start)?.query,"Transformers 2007 movie poster");
 assert.deepEqual(visualTrack.hudHudKeywordImageTopics(question,narration).filter(q=>q.endsWith("movie poster")),["Transformers 2007 movie poster","Dark of the Moon 2011 movie poster"]);
});


test("named franchise explanations cannot be collapsed into a single identified show",()=>{
 const question="What is the Transformers film series?";
 const narration='The film is called "Transformers" (2007), followed by "Revenge of the Fallen" (2009).';
 assert.equal(hudHudScreenMediaSeries(question),"Transformers");
 assert.equal(hudHudResolvedScreenTitle(question,narration),null);
 assert.deepEqual(hudHudScreenPosterTopics(question,narration),[
  "Transformers movie poster","Transformers 2007 movie poster","Revenge of the Fallen 2009 movie poster"
 ]);
 const {visualTrack}=hudHudMediaTestModules();
 assert.deepEqual(visualTrack.hudHudVisualKeywordCues(question,narration).filter(c=>c.query.endsWith("movie poster")).map(c=>c.query),[
  "Transformers 2007 movie poster","Revenge of the Fallen 2009 movie poster"
 ]);
 assert.equal(hudHudResolvedScreenTitle("What was that cartoon?",'The show is called "The Amazing World of Gumball."').title,"The Amazing World of Gumball");
 assert.equal(hudHudResolvedScreenTitle("What was my private family show called?",narration),null);
});

test("a repeated film mention holds across a long passage and a distinct film return remains eligible",()=>{
 const question="Show me the Transformers movies chronologically";
 const narration='"Transformers" (2007). '+ 'The story follows the original adventure. '.repeat(4)+'"Transformers" (2007), "Dark of the Moon" (2011), "Transformers" (2007).';
 const {visualTrack}=hudHudMediaTestModules();
 const cues=visualTrack.hudHudVisualKeywordCues(question,narration).filter(c=>c.query.endsWith("movie poster"));
 assert.deepEqual(cues.map(c=>c.query),["Transformers 2007 movie poster","Dark of the Moon 2011 movie poster","Transformers 2007 movie poster"]);
});
