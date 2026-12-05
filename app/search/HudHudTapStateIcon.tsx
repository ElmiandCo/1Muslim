type Props={kind:"speaker"|"microphone";enabled:boolean};

/** Decorative, accessible-through-parent SVG. No emoji and no audio side effects. */
export default function HudHudTapStateIcon({kind,enabled}:Props){
 return <svg viewBox="0 0 24 24" width="32" height="32" fill="none"
  stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
  focusable="false" aria-hidden="true">
  {kind==="speaker"?<>
   <path d="M11 5 6.5 9H3v6h3.5l4.5 4V5Z"/>
   {enabled?<><path d="M15 9a4 4 0 0 1 0 6"/>
    <path d="M17.8 6.1a8 8 0 0 1 0 11.8"/></>:
    <path d="M3 3 21 21" strokeWidth="1.9"/>}
  </>:<>
   <rect x="9" y="2" width="6" height="12" rx="3"/>
   <path d="M5.5 10.5v1.5a6.5 6.5 0 0 0 13 0v-1.5M12 18.5V22m-4 0h8"/>
   {!enabled&&<path d="M3 3 21 21" strokeWidth="1.9"/>}
  </>}
 </svg>;
}
