// Emergency guest-only mode for the 2026-12-14 database incident.
// Turn off only after restoring and verifying Supabase, then redeploy.
export const GUEST_MAINTENANCE = process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE !== "off";
export const HUDHUD_UPGRADE_MESSAGE = "HudHud is going through significant upgrades and will resume full services shortly.";
export const MAINTENANCE_ACCOUNT_EVENT = "1muslim:maintenance-account";
export const MAINTENANCE_ACCOUNT_MESSAGE = HUDHUD_UPGRADE_MESSAGE;
export function showMaintenanceAccountNotice(){
 if(typeof window!=="undefined")window.dispatchEvent(new Event(MAINTENANCE_ACCOUNT_EVENT));
}
