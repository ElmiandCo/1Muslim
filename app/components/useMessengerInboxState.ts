"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {dateMs, inboxKey} from "../lib/messenger-inbox-state";
import type {InboxKind, InboxState} from "../lib/messenger-inbox-state";
import type {InboxRowAction} from "./MessengerSwipeRow";

export type InboxAction = InboxRowAction | "restore" | "delete_forever";
// Enable only in the integrated deployment after migration, notification,
// history and device acceptance. A missing/failed RPC is NOT a fake success.
export const INBOX_STATE_ENABLED = process.env.NEXT_PUBLIC_MESSENGER_INBOX_STATE_ENABLED === "true";
type Snapshot = {owner: string; rows: Record<string, InboxState>; ready: boolean};
export function useMessengerInboxState(owner: string | undefined) {
  const enabled = INBOX_STATE_ENABLED && Boolean(owner);
  const [snapshot,setSnapshot] = useState<Snapshot>({owner:"",rows:{},ready:false});
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [now,setNow] = useState(0);
  const clock = useRef({server:0,local:0});
  const generation = useRef(0);
  const mutating = useRef(false);
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const refresh = useCallback(async (duringMutation = false) => {
    if (!owner || !INBOX_STATE_ENABLED || (mutating.current && !duringMutation)) return false;
    const ticket = ++generation.current;
    try {
      const db = createClient();
      const {data:{user},error:authError} = await db.auth.getUser();
      if (authError || user?.id !== owner) throw new Error("Sign in again to manage conversations.");
      const {data,error:rpcError} = await db.rpc("messenger_my_inbox_state");
      if (rpcError) throw new Error("Conversation settings are temporarily unavailable.");
      if (ticket !== generation.current || currentOwner.current !== owner) return false;
      const rows = (data ?? []) as InboxState[];
      const server = Math.max(0,...rows.map(row=>dateMs(row.server_now)));
      clock.current = {server:server || Date.now(),local:performance.now()};
      setNow(clock.current.server);
      setSnapshot({owner,rows:Object.fromEntries(rows.map(row=>[inboxKey(row.thread_kind,row.thread_id),row])),ready:true});
      setError("");
      return true;
    } catch (e) {
      if (ticket === generation.current && currentOwner.current === owner) {
        // Fail closed rather than exposing a deleted row from stale settings.
        setSnapshot({owner,rows:{},ready:false});
        setError(e instanceof Error ? e.message : "Unable to load conversation settings.");
      }
      return false;
    }
  },[owner]);
  useEffect(()=>{
    generation.current++;
    mutating.current=false;
    setBusy(false);
    setError("");
    setSnapshot({owner:owner || "",rows:{},ready:false});
    if (!enabled) return;
    void refresh();
    const poll = window.setInterval(()=>{if (!document.hidden) void refresh()},15000);
    const tick = window.setInterval(()=>{if(clock.current.server)setNow(clock.current.server+Math.max(0,performance.now()-clock.current.local))},1000);
    const visible = ()=>{if(!document.hidden) void refresh()};
    document.addEventListener("visibilitychange",visible);
    window.addEventListener("focus",visible);
    return ()=>{generation.current++;window.clearInterval(poll);window.clearInterval(tick);document.removeEventListener("visibilitychange",visible);window.removeEventListener("focus",visible)};
  },[enabled,owner,refresh]);
  async function act(kind:InboxKind,id:string,action:InboxAction) {
    if (!enabled || !owner || mutating.current || snapshot.owner !== owner || !snapshot.ready) return false;
    mutating.current=true; generation.current++; setBusy(true); setError("");
    try {
      const db=createClient();
      const {data:{user},error:authError}=await db.auth.getUser();
      if(authError || user?.id !== owner || currentOwner.current !== owner) throw new Error("Sign in again to manage conversations.");
      const {error:rpcError}=await db.rpc("messenger_set_inbox_state",{p_kind:kind,p_thread:id,p_action:action});
      if(rpcError) throw new Error("Action could not be completed. Refresh and try again.");
      if(currentOwner.current !== owner)return false;
      return await refresh(true);
    } catch(e) {
      if(currentOwner.current === owner){
        // A failed network response may still have committed; re-read before displaying rows.
        await refresh(true);
        setError(e instanceof Error?e.message:"Unable to update conversation.");
      }
      return false;
    } finally {
      if(currentOwner.current === owner){mutating.current=false;setBusy(false)}
    }
  }
  return {enabled,ready:!enabled || snapshot.owner===owner&&snapshot.ready,rows:snapshot.owner===owner?snapshot.rows:{},now,error,busy,refresh,act};
}
