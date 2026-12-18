"use client";

import { useId, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import { clampSwipe, settleSwipe, swipeAxis, swipeOffset } from "../lib/messenger-swipe";
import type { SwipeAxis, SwipeSide } from "../lib/messenger-swipe";
import "./MessengerSwipeRow.css";

export type InboxReveal = SwipeSide | "menu";
export type InboxRowAction = "pin" | "unpin" | "mark_unread" | "mark_read" | "mute" | "unmute" | "delete";
type Props = {
  name: string;
  open: InboxReveal;
  onOpenChange: (next: InboxReveal) => void;
  onAction: (action: InboxRowAction) => void;
  pinned: boolean;
  unread: boolean;
  muted: boolean;
  busy?: boolean;
  children: ReactNode;
};
type Gesture = { id: number; x: number; y: number; side: SwipeSide; axis: SwipeAxis };
type Action = { id: InboxRowAction; label: string; symbol: string; tone: string };

// Controlled by the inbox: keep exactly one row revealed. Parent owns RPC,
// confirmation, error reporting, and authenticated state; no local fake writes.
export default function MessengerSwipeRow({
  name, open, onOpenChange, onAction, pinned, unread, muted, busy = false, children,
}: Props) {
  const menuId = useId();
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const more = useRef<HTMLButtonElement>(null);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const side = open === "menu" ? null : open;
  const offset = dragOffset ?? swipeOffset(side);
  const start: Action[] = [
    { id: pinned ? "unpin" : "pin", label: pinned ? "Unpin" : "Pin", symbol: "⌖", tone: "pin" },
    { id: unread ? "mark_read" : "mark_unread", label: unread ? "Read" : "Unread", symbol: "●", tone: "read" },
  ];
  const end: Action[] = [
    { id: muted ? "unmute" : "mute", label: muted ? "Unmute" : "Mute", symbol: "◌", tone: "mute" },
    { id: "delete", label: "Delete", symbol: "×", tone: "delete" },
  ];
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || busy ||
        (e.target as Element).closest("[data-swipe-more]")) return;
    suppressClick.current = false;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, side, axis: "pending" };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (g.axis === "pending") {
      g.axis = swipeAxis(dx, dy);
      if (g.axis === "horizontal") {
        suppressClick.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    if (g.axis === "horizontal") {
      if (e.cancelable) e.preventDefault();
      setDragOffset(clampSwipe(swipeOffset(g.side) + dx));
    }
  }
  function finish(e: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    setDragOffset(null);
    if (g.axis === "horizontal" && !cancelled) {
      onOpenChange(settleSwipe(g.side, e.clientX - g.x));
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }
  function choose(action: InboxRowAction) {
    if (busy) return;
    onOpenChange(null);
    more.current?.focus({preventScroll: true});
    onAction(action);
  }
  function buttons(items: Action[], available: boolean) {
    return items.map(a => (
      <button key={a.id} type="button" className={"omInboxAction omInboxAction--" + a.tone}
        disabled={busy || !available} tabIndex={available ? 0 : -1}
        aria-label={a.label + " conversation with " + name} onClick={() => choose(a.id)}>
        <span aria-hidden="true">{a.symbol}</span><span>{a.label}</span>
      </button>
    ));
  }
  return (
    <div className="omInboxSwipe" onKeyDown={e => {
      if (e.key === "Escape" && open) { e.stopPropagation(); onOpenChange(null); more.current?.focus(); }
    }}>
      <div className="omInboxSwipeViewport">
        <div className="omInboxRail omInboxRail--start" aria-hidden={side !== "start"}>{buttons(start, side === "start")}</div>
        <div className="omInboxRail omInboxRail--end" aria-hidden={side !== "end"}>{buttons(end, side === "end")}</div>
        <div className={"omInboxSwipeSurface" + (dragOffset !== null ? " isDragging" : "")}
          style={{transform: "translateX(" + offset + "px)"}}
          onPointerDown={down} onPointerMove={move} onPointerUp={e => finish(e, false)}
          onPointerCancel={e => finish(e, true)} onLostPointerCapture={e => {
            // Touch starts with implicit capture on the pressed descendant.
            // Moving capture to this surface emits a bubbling lost-capture
            // event from that descendant; only loss of our own capture
            // should cancel the active horizontal gesture.
            if (e.target === e.currentTarget) finish(e, true);
          }}
          onPointerLeave={e => { if (gesture.current?.axis !== "horizontal") finish(e, true); }}
          onClickCapture={e => {
            if ((e.target as Element).closest("[data-swipe-more]")) return;
            if (suppressClick.current && e.detail !== 0) {
              // Swiping can synthesize a click at release. Consume it without
              // closing the rail we just opened or navigating into the thread.
              e.preventDefault(); e.stopPropagation(); suppressClick.current = false; return;
            }
            suppressClick.current = false;
            if (side !== null) {
              e.preventDefault(); e.stopPropagation(); onOpenChange(null);
            }
          }}>
          <div className="omInboxSwipeContent">{children}</div>
          <button data-swipe-more ref={more} type="button" className="omInboxSwipeMore"
            aria-label={"Actions for " + name} aria-expanded={open === "menu"} aria-controls={menuId}
            disabled={busy} onClick={() => onOpenChange(open === "menu" ? null : "menu")}>•••</button>
        </div>
      </div>
      <div id={menuId} className="omInboxAccessibleActions" hidden={open !== "menu"} role="group"
        aria-label={"Conversation actions for " + name}>{buttons([...start, ...end], open === "menu")}</div>
    </div>
  );
}
