import type {SVGProps} from "react";

type Name="grid"|"previous"|"play"|"pause"|"next"|"reset"|"film"|"verse";
export default function HudHudMovieIcon({name,...props}:{name:Name}&SVGProps<SVGSVGElement>){
 const shared={fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
 return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" {...shared} {...props}>
  {name==="grid"?<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>:
   name==="previous"?<><path d="M6 5v14"/><path d="m18 5-10 7 10 7V5Z"/></>:
   name==="play"?<path d="m8 5 12 7-12 7V5Z"/>:
   name==="pause"?<><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></>:
   name==="next"?<><path d="M18 5v14"/><path d="m6 5 10 7-10 7V5Z"/></>:
   name==="reset"?<><path d="M4 11a8 8 0 1 1 2.2 6"/><path d="M4 5v6h6"/></>:
   name==="film"?<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></>:
   <><path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/></>}
 </svg>;
}
