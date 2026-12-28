import test from "node:test";
import assert from "node:assert/strict";
import {
 hudHudDirectedPhotoAsCinematicAsset,hudHudReviewedMotionAsCinematicAsset
} from "../app/lib/hudhud-director-cinematic-bridge.ts";

const photo={src:"https://images.example.org/hyena.jpg",title:"Spotted hyena",source:"Commons"};
const approved=[{
 imageUrl:photo.src,thumbnailUrl:"https://images.example.org/hyena-thumb.jpg",
 title:"Spotted hyena in Kenya",pageUrl:"https://commons.wikimedia.org/wiki/File:Hyena.jpg",
 source:"Wikimedia Commons",license:"CC BY 4.0",attribution:"Photo by Example Photographer"
}];
test("the existing accepted director photo is reused, not replaced by a new slideshow",()=>{
 const result=hudHudDirectedPhotoAsCinematicAsset(photo,approved,"scene:hyena");
 assert.equal(result?.src,photo.src);
 assert.equal(result?.cueId,"scene:hyena");
 assert.equal(result?.kind,"photo");
 assert.equal(result?.credit,"Photo by Example Photographer");
});
test("unknown URL or absent rights never synthesizes photo attribution",()=>{
 assert.equal(hudHudDirectedPhotoAsCinematicAsset({...photo,src:"https://other.example.org/elephant.jpg"},approved,"scene:hyena"),null);
 assert.equal(hudHudDirectedPhotoAsCinematicAsset(photo,[{...approved[0],license:""}],"scene:hyena"),null);
 assert.equal(hudHudDirectedPhotoAsCinematicAsset(photo,[{...approved[0],attribution:undefined}],"scene:hyena"),null);
 assert.equal(hudHudDirectedPhotoAsCinematicAsset(photo,approved,""),null);
});
const reviewed={cueId:"scene:christianity",assetId:"commons-cross",kind:"icon",
 url:"https://images.example.org/cross.png",alt:"Christian cross, transparent PNG",
 sourcePage:"https://commons.wikimedia.org/wiki/File:Christian_cross.png",
 credit:"Commons artist",license:"CC BY 4.0",reviewed:true};
test("reviewed transparent PNG has no automatic cross-religious replacement",()=>{
 assert.equal(hudHudReviewedMotionAsCinematicAsset(reviewed,"scene:christianity")?.kind,"icon");
 assert.equal(hudHudReviewedMotionAsCinematicAsset(reviewed,"scene:islam"),null);
 assert.equal(hudHudReviewedMotionAsCinematicAsset({...reviewed,reviewed:false},"scene:christianity"),null);
});
test("GIF-to-video requires source-backed poster and exactly 2 or 3 controlled loops",()=>{
 const movie={...reviewed,kind:"gif-video",url:"https://images.example.org/symbol.webm",
 poster:"https://images.example.org/symbol-poster.png",loops:3};
 assert.equal(hudHudReviewedMotionAsCinematicAsset(movie,"scene:christianity")?.loops,3);
 assert.equal(hudHudReviewedMotionAsCinematicAsset({...movie,loops:2},"scene:christianity")?.loops,2);
 assert.equal(hudHudReviewedMotionAsCinematicAsset({...movie,poster:undefined},"scene:christianity"),null);
});
