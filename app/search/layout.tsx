import type {Metadata} from "next";
import type {ReactNode} from "react";
import HudHudCommandFlowGuard from "./HudHudCommandFlowGuard";
import "./hudhud-command-flow-reserve.css";

export const metadata:Metadata={
 title:"1Muslim.Live AI Search | Ask HudHud, Explore Qur’an & Community",
 description:"1Muslim.Live is an AI-powered Muslim app. Search with HudHud, your AI companion, to explore Qur’an learning, DeepWatch videos, Ummah posts, people, prayer tools and Qibla articles.",
 alternates:{canonical:"/search"},
 openGraph:{
  title:"HudHud AI Search — 1Muslim.Live AI-Powered Muslim App",
  description:"Explore 1Muslim.Live with HudHud AI search: Qur’an learning, Muslim creators, videos, Ummah posts, lessons and community.",
  url:"https://1muslim.live/search",type:"website",siteName:"1Muslim"
 },
 twitter:{card:"summary",title:"Discover 1Muslim with HudHud AI",description:"Ask HudHud AI and explore Qur’an learning, DeepWatch, Muslim posts, profiles, prayer tools and the Ummah on 1Muslim.Live."}
};

export default function SearchLayout({children}:{children:ReactNode}){
 return <><HudHudCommandFlowGuard/>{children}</>;
}
