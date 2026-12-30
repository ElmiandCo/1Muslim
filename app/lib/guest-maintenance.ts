// The emergency guest-only mode from the December database outage is retired.
// Never hide sign-in, registration, or member functionality behind this old gate.
// Account-dependent requests still enforce authentication and server-side access.
export const GUEST_MAINTENANCE = false;
export const HUDHUD_UPGRADE_MESSAGE = "HudHud is going through significant upgrades and will resume full services shortly.";
export const MAINTENANCE_ACCOUNT_EVENT = "1muslim:maintenance-account";
export const MAINTENANCE_ACCOUNT_MESSAGE = HUDHUD_UPGRADE_MESSAGE;
export function showMaintenanceAccountNotice(){
 if(typeof window!=="undefined")window.dispatchEvent(new Event(MAINTENANCE_ACCOUNT_EVENT));
}
