import type {PerspectiveCamera} from "three";

/** Match the Canvas2D orb's shorter-side sizing on the shared two-pane canvas. */
export function fitOrbCamera(camera:PerspectiveCamera,width:number,height:number){
 camera.aspect=width/height;
 // PerspectiveCamera's field of view is vertical. In portrait, widen that
 // field just enough to keep the same horizontal view as a square canvas.
 camera.zoom=Math.min(1,camera.aspect);
 camera.updateProjectionMatrix();
}
