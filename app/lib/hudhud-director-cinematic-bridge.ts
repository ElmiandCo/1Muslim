import type {ImageSearchResult} from "../../lib/server/one-muslim-image-search";
import type {HudHudDirectedPhoto} from "./hudhud-single-photo-director";
import {
 hudHudCinematicAssetIsSafe,type HudHudCinematicAsset
} from "./hudhud-cinematic-asset.ts";

/** One-way bridge FROM the existing single photo director.
 *
 * The caller must supply only images that have already passed HudHud's
 * source relevance, named-entity, safety and rights checks. This bridge
 * never starts a timer, makes a network request or picks a different photo.
 * It will not invent licensing/attribution when the provider has none.
 */
export function hudHudDirectedPhotoAsCinematicAsset(
 selected:HudHudDirectedPhoto|null,
 approvedPhotos:readonly ImageSearchResult[],
 narrationCueId:string
):HudHudCinematicAsset|null{
 if(!selected?.src||!narrationCueId.trim())return null;
 const exact=approvedPhotos.find(photo=>
   photo.imageUrl===selected.src||photo.thumbnailUrl===selected.src);
 if(!exact||!exact.license?.trim()||!exact.attribution?.trim())return null;
 const candidate:HudHudCinematicAsset={
  id:exact.imageUrl, cueId:narrationCueId,kind:"photo",src:selected.src,
  alt:exact.title.trim()||selected.title||"Source-backed photograph",
  sourcePage:exact.pageUrl,credit:exact.attribution,license:exact.license
 };
 return hudHudCinematicAssetIsSafe(candidate)?candidate:null;
}

export type HudHudReviewedMotionAsset={
 cueId:string;
 assetId:string;
 kind:"icon"|"gif-video";
 url:string;
 poster?:string;
 alt:string;
 sourcePage:string;
 credit:string;
 license:string;
 loops?:2|3;
 /** Only explicit vetted metadata may authorize appearance on a narrated beat. */
 reviewed:true;
};

/** A GIF-to-video or transparent PNG may appear ONLY when pre-reviewed
 * source/license metadata and the current spoken cue match. There is no
 * guessed timecode, invented identity or background photo fallback.
 */
export function hudHudReviewedMotionAsCinematicAsset(
 item:HudHudReviewedMotionAsset|null,
 currentCueId:string
):HudHudCinematicAsset|null{
 if(!item||item.reviewed!==true||item.cueId!==currentCueId||
  item.kind==="gif-video"&&!item.poster)return null;
 const candidate:HudHudCinematicAsset={
  id:item.assetId,cueId:item.cueId,kind:item.kind,src:item.url,
  poster:item.poster,alt:item.alt,sourcePage:item.sourcePage,
  credit:item.credit,license:item.license,
  loops:item.kind==="gif-video"?(item.loops===3?3:2):undefined
 };
 return hudHudCinematicAssetIsSafe(candidate)?candidate:null;
}
