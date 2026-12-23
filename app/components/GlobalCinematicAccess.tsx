"use client";

import {type ReactNode} from "react";

/**
 * The welcome / pricing presentation is not an authentication or navigation gate.
 * Never replace the actual app (or sign-in) with a marketing scene, including
 * on first visit, refresh, browser Back, and when storage is disabled.
 * The cinematic presentation remains available as an explicit preview on
 * Search Home via ?intro=1; server-side auth and billing remain unchanged.
 */
export default function GlobalCinematicAccess({children}:{children:ReactNode}){
 return <>{children}</>;
}
