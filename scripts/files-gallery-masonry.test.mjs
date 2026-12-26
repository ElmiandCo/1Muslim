import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Files uses private signed thumbnails and does not expose public bucket URLs",()=>{
 const src=source("app/drive/FilesWorkspace.tsx");
 assert.match(src,/createSignedUrl\(item\.storage_path,900\)/);
 assert.match(src,/request!==refreshId\.current/);
 assert.match(src,/setThumbs/);
 assert.doesNotMatch(src,/getPublicUrl\(/);
 assert.match(src,/src=\{thumbs\[item\.id\]\}/);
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
