"use client";
export function setHomeTheme(night:boolean){
 try{
  localStorage.setItem("1muslim-theme-mode",night?"night":"day");
  localStorage.setItem("1muslim-theme",night?"dark":"light");
 }catch{}
 document.documentElement.classList.toggle("light",!night);
 window.dispatchEvent(new Event("1muslim:appearance-updated"));
 window.dispatchEvent(new CustomEvent("1muslim:theme-changed",{detail:{night}}));
}
export default function HudHudHomeTheme({night}:{night:boolean}){
 const label=night?"Switch to day mode":"Switch to night mode";
 return <button className="smhOrb hhHomeTheme" type="button" aria-label={label} title={label} onClick={()=>setHomeTheme(!night)}>
  <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   {night?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>:
    <path d="M20.6 14.2A9 9 0 0 1 9.8 3.4a9 9 0 1 0 10.8 10.8Z"/>}
  </svg>
 </button>;
}
