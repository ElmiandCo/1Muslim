import {Suspense} from "react";
import {GUEST_MAINTENANCE} from "./lib/guest-maintenance";
import MaintenanceAccountNotice from "./components/MaintenanceAccountNotice";
import "./globals.css";
import "./ummah-conversation-polish.css";
import "./deepwatch/deepwatch.css";
import "./adhan.css";
import "./prayer-experience.css";
import "./site-text.css";
import "./badge-effects.css";
import "./hudhud-translate.css";
import "./hudhud-selection.css";
import "./hudhud-live-mini.css";
import "./search/hudhud-command-scroll-viewport.css";
import Script from "next/script";
import GlobalNavigation from "./components/GlobalNavigation";
import AppShellLifecycle from "./components/AppShellLifecycle";
import AccountRecentCapture from "./components/AccountRecentCapture";
import PulseHomeOverlay from "./pulse/PulseHomeOverlay";
import XPTracker from "./components/XPTracker";
import HudHudAmbientReward from "./components/HudHudAmbientReward";
import SitePresenceHeartbeat from "./components/SitePresenceHeartbeat";
import ElmiLayerX from "./components/ElmiLayerX";
import ProfileThemeSync from "./components/ProfileThemeSync";
import SiteChromeTheme from "./components/SiteChromeTheme";
import PersistentQuranStudio from "./components/PersistentQuranStudio";
import PersistentMessengerCall from "./components/PersistentMessengerCall";
import PersistentMuslimSync from "./components/PersistentMuslimSync";
import PersistentDailyVideo from "../components/PersistentDailyVideo";
import OneMuslimShare from "./components/OneMuslimShare";
import HudHudChatLauncher from "./components/HudHudChatLauncher";
import HudHudMotionShell from "./components/HudHudMotionShell";
import HudHudTacticalVision from "./components/HudHudTacticalVision";
import HudHudSelectionTranslate from "./components/HudHudSelectionTranslate";
import HudHudLiveMiniPlayer from "./components/HudHudLiveMiniPlayer";
import NotificationToaster from "./components/NotificationToaster";
import VisitorFeedback from "./components/VisitorFeedback";
import LocationOnboarding from "./components/LocationOnboarding";
import PersistentAdhan from "./components/PersistentAdhan";
import HudHudVoiceCommands from "./components/HudHudVoiceCommands";
import GlobalSettingsCanvas from "./components/GlobalSettingsCanvas";
import HudHudSpeakerCoach from "./components/HudHudSpeakerCoach";
import GlobalCinematicAccess from "./components/GlobalCinematicAccess";

export const viewport = {themeColor:"#ffffff",width:"device-width",initialScale:1,viewportFit:"cover" as const};

export const metadata = {
  metadataBase: new URL("https://1muslim.live"),
  title: "1Muslim.Live | Muslim Social Media with HudHud Voice AI",
  applicationName: "1Muslim.Live — HudHud AI",
  keywords: ["1Muslim.Live", "1Muslim", "HudHud", "HudHud AI", "Muslim AI app", "Islamic AI assistant", "Muslim AI search", "Qur’an learning", "DeepWatch", "Muslim social network", "prayer tools", "Ummah"],
  appleWebApp: {capable:true,title:"1Muslim",statusBarStyle:"default" as const},
  icons: {apple:[{url:"/apple-icon",sizes:"180x180",type:"image/png"}],icon:[{url:"/icon.svg",type:"image/svg+xml"},{url:"/app-install-icon",sizes:"512x512",type:"image/png"}]},
  description: "1Muslim.Live is a Muslim social media platform with HudHud AI. Search by voice, explore the Qur’an, watch videos and connect with your community.",
  category: "social networking",
  openGraph: {
    siteName: "1Muslim.Live",
    title: "1Muslim.Live | Muslim Social Media with HudHud Voice AI",
    description: "Speak to HudHud to find a Qur’an verse, open DeepWatch or check your messages on 1Muslim.Live.",
    url: "https://1muslim.live",
    type: "website" as const,
    locale: "en_US"
  },
  twitter: {
    card: "summary" as const,
    title: "1Muslim.Live | Muslim Social Media with HudHud Voice AI",
    description: "Ask HudHud a question or use your voice to navigate 1Muslim.Live, a social network for Muslims."
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if(GUEST_MAINTENANCE)return <html lang="en" data-one-shell-ready="true"><body><AppShellLifecycle /><SiteChromeTheme/><GlobalCinematicAccess><HudHudMotionShell>{children}</HudHudMotionShell></GlobalCinematicAccess><Suspense fallback={null}><MaintenanceAccountNotice/></Suspense></body></html>;
  return <html lang="en"><body><AppShellLifecycle /><Suspense fallback={null}><AccountRecentCapture/></Suspense><PulseHomeOverlay /><SitePresenceHeartbeat /><SiteChromeTheme /><ProfileThemeSync /><GlobalCinematicAccess><HudHudMotionShell><GlobalNavigation />{children}</HudHudMotionShell></GlobalCinematicAccess><PersistentMessengerCall /><PersistentMuslimSync /><PersistentDailyVideo /><VisitorFeedback /><LocationOnboarding /><PersistentAdhan /><HudHudChatLauncher /><HudHudTacticalVision /><HudHudSelectionTranslate /><HudHudLiveMiniPlayer /><ElmiLayerX /><XPTracker /><HudHudAmbientReward /><PersistentQuranStudio /><NotificationToaster /><GlobalSettingsCanvas /><HudHudSpeakerCoach /><Script src="https://www.googletagmanager.com/gtag/js?id=G-DSLVB0HSGV" strategy="afterInteractive" /><Script id="google-analytics" strategy="afterInteractive">{`window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag("js", new Date());
gtag("config", "G-DSLVB0HSGV");`}</Script></body></html>;
}
