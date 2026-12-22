import type {Metadata} from "next";
import type {ReactNode} from "react";
import HudHudSwipeNavigator from "../components/HudHudSwipeNavigator";
import HudHudImageQuotaNotice from "./HudHudImageQuotaNotice";

const title = "HudHud AI | Voice Search & Muslim Social Media on 1Muslim.Live";
const description = "Talk to HudHud, the AI assistant for Muslims on 1Muslim.Live. Search by voice, explore the Qur’an, and open your messages or DeepWatch with a spoken command.";
const origin = "https://1muslim.live";
export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/search" },
  openGraph: { title, description, url: origin + "/search", type: "website", siteName: "1Muslim.Live" },
  twitter: { card: "summary", title, description }
};

export default function SearchLayout({children}:{children:ReactNode}){return <><HudHudSwipeNavigator mode="search"/>{children}<HudHudImageQuotaNotice/></>;}
