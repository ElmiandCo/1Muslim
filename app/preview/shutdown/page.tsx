"use client";

import SearchHub from "../../search/page";
import HudHudShutdownScene from "./HudHudShutdownScene";

/**
 * Non-destructive prototype of the owner's cinematic Search Home entrance.
 * Reuses the actual guest/member Search Home as the backdrop. This route
 * does not alter authentication, paid access, the Shahada, or DeepWatch.
 */
export default function ShutdownHomePreviewPage(){
 return <>
  <SearchHub/>
  <HudHudShutdownScene/>
 </>;
}
