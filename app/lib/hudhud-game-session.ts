/** One invitation, not a recurring paywall. Session-only, no server user identity.
 * A second explicit launch remains untimed even if the first preview was
 * manually exited. Never read/write billing or authentication state.
 */
export const HUDHUD_GAME_TRIAL_MS=60_000;
export const HUDHUD_GAME_SESSION_KEY="1muslim:hudhud-game-launches-v2";
export type HudHudGameAccess="preview"|"unlimited";
export type HudHudGameStore={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void};
export function hudHudAdmitGame(store:HudHudGameStore|null,alreadyOpened=false):HudHudGameAccess{
 let previous=alreadyOpened;
 try{
  previous=previous||Boolean(store?.getItem(HUDHUD_GAME_SESSION_KEY));
  store?.setItem(HUDHUD_GAME_SESSION_KEY,previous?"unlimited":"preview-seen");
 }catch{/* Private browsing/storage disabled: in-memory caller still tracks launches. */}
 return previous?"unlimited":"preview";
}
export const HUDHUD_GAME_TRIAL_INVITATION=
 "That was your one-minute adventure preview. If you enjoyed it, you can optionally support 1Muslim.Live with the one-dollar lifetime access or a voluntary contribution for the sake of Allah. If you cannot contribute now, that is completely fine. Just ask to play again; I'll let you explore, and I will keep watch.";
