// Emergency guest-only mode for the 2026-12-14 database incident.
// Turn off only after restoring and verifying Supabase, then redeploy.
export const GUEST_MAINTENANCE = process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE !== "off";
export const MAINTENANCE_ACCOUNT_EVENT = "1muslim:maintenance-account";
export const MAINTENANCE_ACCOUNT_MESSAGE = "We're updating 1Muslim.Live today. Signing in, creating accounts and member features are temporarily unavailable. You can continue using HudHud presentations in guest mode, in shā’ Allāh.";
export function showMaintenanceAccountNotice(){
 if(typeof window!=="undefined")window.dispatchEvent(new Event(MAINTENANCE_ACCOUNT_EVENT));
}
