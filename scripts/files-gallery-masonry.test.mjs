import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Files uses private signed thumbnails and does not expose public bucket URLs",()=>{
 const src=source("app/drive/FilesWorkspace.tsx");
 assert.match(src,/createSignedUrl\(item\.storage_path,60\)/);
 assert.match(src,/lease\.current\(ticket\)/);
 assert.match(src,/ownedPath\(item\.storage_path\)/);
 assert.match(src,/MAX_THUMB_BYTES=4\*1024\*1024/);
 assert.match(src,/item\.byte_size<=MAX_THUMB_BYTES/);
 assert.match(src,/new IntersectionObserver/);
 assert.match(src,/alive&&visible&&request===sequence/);
 assert.match(src,/if\(!alive\|\|!visible\|\|retried\)return/);
 assert.doesNotMatch(src,/getPublicUrl\(/);
 assert.match(src,/src=\{url\}/);
 assert.match(src,/files\.filter\(thumbnailEligible\)\.slice\(0,5\)/);
});
test("Files gallery has masonry, collage and accessible loading",()=>{
 const src=source("app/drive/FilesWorkspace.tsx");
 const css=source("app/drive/FilesWorkspace.module.css");
 assert.match(src,/className=\{styles\.heroCollage\}/);
 assert.match(src,/className=\{styles\.loadingGallery\}/);
 assert.match(src,/className=\{styles\.skeletonGrid\}/);
 assert.match(src,/role="progressbar"/);
 assert.match(css,/\.grid\{display:block;columns:3/);
 assert.match(css,/@keyframes filesShimmer/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
