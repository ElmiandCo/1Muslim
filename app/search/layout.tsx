import type {Metadata} from "next";
import type {ReactNode} from "react";
import HudHudSwipeNavigator from "../components/HudHudSwipeNavigator";

const title = "HudHud AI | Voice Search & Muslim Social Media on 1Muslim.Live";
const description = "Talk to HudHud, the AI assistant for Muslims on 1Muslim.Live. Search by voice, explore the Qur’an, and open your messages or DeepWatch with a spoken command.";
const origin = "https://1muslim.live";
const site = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": origin + "/#website",
  url: origin + "/",
  name: "1Muslim.Live",
  alternateName: ["1Muslim", "One Muslim", "OneMuslim"],
  description,
  publisher: {"@type":"Organization","@id":origin + "/#organization",name:"1Muslim",url:origin + "/"},
  about: {"@id": origin + "/features/hudhud-ai#assistant", name:"HudHud AI", url:origin + "/features/hudhud-ai"}
};

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/search" },
  openGraph: { title, description, url: origin + "/search", type: "website", siteName: "1Muslim.Live" },
  twitter: { card: "summary", title, description }
};

export default function SearchLayout({children}:{children:ReactNode}){
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(site).replace(/</g,"\\u003c")}}/>
    <HudHudSwipeNavigator mode="search"/>{children}
  </>;
}
