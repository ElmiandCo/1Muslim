import type {ReactNode} from "react";
import HudHudSwipeNavigator from "../components/HudHudSwipeNavigator";
export default function HudHudLayout({children}:{children:ReactNode}){
 return <><HudHudSwipeNavigator mode="hudhud"/>{children}</>;
}
