import Link from "next/link";
import {GUEST_MAINTENANCE} from "../lib/guest-maintenance";
import type {ReactNode} from "react";
export default function DriveLayout({children}:{children:ReactNode}){
 return <><nav aria-label="Files workspace" style={{display:"flex",gap:12,justifyContent:"center",padding:"14px 12px 4px",fontFamily:"system-ui",fontSize:13}}><Link href="/drive">Device workspace</Link>{GUEST_MAINTENANCE?<span>Private cloud temporarily unavailable</span>:<Link href="/drive/cloud">Private cloud</Link>}</nav>{children}</>;
}
