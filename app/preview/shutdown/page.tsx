import HudHudShutdownScene from "./HudHudShutdownScene";

/**
 * Isolated, inert approximation of the Search Home behind a full-screen
 * cinematic entrance. We deliberately do not mount the real SearchHub here:
 * that could start a signed-in HudHud microphone or audio session behind
 * this preview, perform external queries or expose account information.
 * Exit goes to the actual Search Home. Nothing is gated by this route.
 */
export default function ShutdownHomePreviewPage(){
 return <>
  <div aria-hidden="true" inert className="hsHomeBackdrop">
   <header className="hsFakeHeader"><div><span>1Muslim.Live</span></div><span className="hsFakeHeaderRight">Join 1Muslim</span></header>
   <div className="hsFakeHome">
    <p>Search with HudHud</p>
    <div className="hsFakeSearch"><span>⌕</span><span>Search 1Muslim…</span></div>
    <div className="hsFakeResults"><i/><i/><i/></div>
   </div>
  </div>
  <HudHudShutdownScene/>
 </>;
}
