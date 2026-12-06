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
import XPTracker from "./components/XPTracker";
import HudHudAmbientReward from "./components/HudHudAmbientReward";
import SitePresenceHeartbeat from "./components/SitePresenceHeartbeat";
import ElmiLayerX from "./components/ElmiLayerX";
import ImmersiveVideoEntry from "./components/ImmersiveVideoEntry";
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
import HudHudDimensionDust from "./components/HudHudDimensionDust";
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
  title: "1Muslim.Live — HudHud AI Muslim App, Search & Community",
  applicationName: "1Muslim.Live — HudHud AI",
  keywords: ["1Muslim.Live", "1Muslim", "HudHud", "HudHud AI", "Muslim AI app", "Islamic AI assistant", "Muslim AI search", "Qur’an learning", "DeepWatch", "Muslim social network", "prayer tools", "Ummah"],
  appleWebApp: {capable:true,title:"1Muslim",statusBarStyle:"default" as const},
  icons: {apple:[{url:"/apple-icon",sizes:"180x180",type:"image/png"}],icon:[{url:"/icon.svg",type:"image/svg+xml"},{url:"/app-install-icon",sizes:"512x512",type:"image/png"}]},
  description: "1Muslim.Live is an AI-powered Muslim app built around HudHud, an AI companion for search, Qur’an learning and discovery. Explore DeepWatch, Ummah posts, people, prayer tools and community.",
  category: "social networking",
  openGraph: {
    siteName: "1Muslim",
    title: "1Muslim.Live — An AI-Powered Muslim App with HudHud",
    description: "Meet HudHud, the AI companion at the heart of 1Muslim.Live. Ask questions, explore Qur’an learning, discover videos and connect with the Muslim community.",
    url: "https://1muslim.live",
    type: "website" as const,
    locale: "en_US"
  },
  twitter: {
    card: "summary" as const,
    title: "1Muslim.Live — HudHud AI Muslim App",
    description: "1Muslim.Live is an AI-powered Muslim app featuring HudHud AI search, Qur’an learning, DeepWatch videos, prayer tools and the Ummah community."
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><AppShellLifecycle /><SitePresenceHeartbeat /><SiteChromeTheme /><ProfileThemeSync /><GlobalCinematicAccess><HudHudMotionShell><GlobalNavigation />{children}</HudHudMotionShell></GlobalCinematicAccess><ImmersiveVideoEntry /><PersistentMessengerCall /><PersistentMuslimSync /><PersistentDailyVideo /><VisitorFeedback /><LocationOnboarding /><PersistentAdhan /><HudHudDimensionDust /><HudHudChatLauncher /><HudHudTacticalVision /><HudHudSelectionTranslate /><HudHudLiveMiniPlayer /><ElmiLayerX /><XPTracker /><HudHudAmbientReward /><PersistentQuranStudio /><NotificationToaster /><GlobalSettingsCanvas /><HudHudSpeakerCoach /><Script src="https://www.googletagmanager.com/gtag/js?id=G-DSLVB0HSGV" strategy="afterInteractive" /><Script id="google-analytics" strategy="afterInteractive">{`window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag("js", new Date());
gtag("config", "G-DSLVB0HSGV");`}</Script></body></html>;
}
