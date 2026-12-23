import HudHudSwipeNavigator from "../components/HudHudSwipeNavigator";

/** Deliberately empty owner-approved middle canvas. The page has no
 * analytics tracking, content, consent dialog or controls until designed. */
export default function AnalyticsPage(){
 return <>
  <HudHudSwipeNavigator mode="analytics"/>
  <main aria-label="Analytics — blank white canvas; swipe right for HudHud, left for Search"
   style={{position:"fixed",inset:0,zIndex:1000,minHeight:"100svh",width:"100%",
    backgroundColor:"#ffffff",color:"#111111",overflow:"hidden",touchAction:"pan-y"}}>
   <span style={{position:"absolute",width:1,height:1,overflow:"hidden",
    clip:"rect(0,0,0,0)",whiteSpace:"nowrap"}}>Analytics. Swipe right for HudHud, left for Search.</span>
  </main>
 </>;
}
