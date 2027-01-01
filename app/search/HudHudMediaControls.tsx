"use client";

import {useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent} from "react";
import type {Pane} from "./hudhud-pane-camera";
import {createPortal} from "react-dom";
import {mediaSeekRatio} from "./hudhud-media-gestures";
import "./hudhud-media-controls.css";
import {useHudHudControlDock} from "./useHudHudControlDock";
import "./hudhud-control-dock.css";

type Props = {
  onEditorHost?: (node: HTMLDivElement | null) => void;
  controlHost?: HTMLDivElement | null;
  pane: Pane;
  playing: boolean;
  currentTime: number;
  duration: number;
  canSeek: boolean;
  canPlay?: boolean;
  unit?: "slides" | "seconds";
  nativeControls?: boolean;
  activity: number;
  previewAt?: (seconds: number) => string | undefined | null;
  onToggle: () => void;
  onScrubStart: () => void;
  onScrubEnd: (seconds: number | null) => void;
  onReset: () => void;
  onRotate: () => void;
  onTransfer: () => void;
  onExpand?: () => void;
  onExit?: () => void;
};

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const pair = (n: number) => String(n).padStart(2, "0");
  return (hours ? hours + ":" + pair(minutes) : minutes) + ":" + pair(whole % 60);
}

export default function HudHudMediaControls({
  pane, playing, currentTime, duration, canSeek, canPlay = true, activity, onEditorHost, controlHost,
  unit = "seconds", nativeControls = false,
  previewAt, onToggle, onScrubStart, onScrubEnd, onReset, onRotate, onTransfer, onExpand, onExit
}: Props) {
  const [visible, setVisible] = useState(true);
  const [preview, setPreview] = useState<number | null>(null);
  const pointer = useRef<number | null>(null);
  const timer = useRef(0);
  const slot = useRef<HTMLDivElement|null>(null);
  const [unified,setUnified]=useState(false);
  const unifiedNow=useRef(false);
  const priorPlaying=useRef(false),priorUnified=useRef(false);
  const mountSlot=useCallback((node:HTMLDivElement|null)=>{slot.current=node;onEditorHost?.(node)},[onEditorHost]);
  useEffect(()=>{
    const node=slot.current;if(!node)return;
    const read=()=>{const next=Boolean(node.querySelector(".hhVisualTrack"));unifiedNow.current=next;setUnified(next)};
    const observer=new MutationObserver(read);observer.observe(node,{childList:true,subtree:true});read();
    return()=>observer.disconnect();
  },[controlHost]);
  const total = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const slides = unit === "slides";
  const seekable = canSeek && total > (slides ? 1 : 0);
  const elapsed = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;
  const time = Math.min(preview ?? elapsed, total || elapsed);
  const index = Math.min(Math.floor(time), total - 1);
  const label = slides ? "Slide " + (index + 1) + " of " + total : clock(time) + " of " + clock(total);
  const thumbnail = preview === null ? null : previewAt?.(time);
  const reveal = useCallback(() => {
    setVisible(true);
    clearTimeout(timer.current);
    timer.current = unifiedNow.current ? window.setTimeout(() => setVisible(false), 2000) : window.setTimeout(() => setVisible(false), 3000);
  }, []);
  const dock=useHudHudControlDock("media","bottom",reveal);
  const corner=useHudHudControlDock("corner","top",reveal);
  useEffect(() => {
    const started=playing&&(!priorPlaying.current||!priorUnified.current);
    priorPlaying.current=playing;priorUnified.current=unified;
    if(unified&&started){clearTimeout(timer.current);setVisible(false)}else reveal();
    return () => clearTimeout(timer.current);
  }, [activity, pane, playing, unified, reveal]);

  // The parent owns the single media clock. Pointer moves only move the
  // preview, so a drag cannot restart narration or trigger network seeks.
  const finish = useCallback((seconds: number | null) => {
    if (pointer.current === null) return;
    pointer.current = null;
    setPreview(null);
    onScrubEnd(seconds);
    reveal();
  }, [onScrubEnd, reveal]);

  const dragging = preview !== null;
  useEffect(() => {
    if (!dragging) return;
    if (!seekable) {
      finish(null);
      return;
    }
    const cancel = () => finish(null);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
    };
  }, [dragging, seekable, finish]);

  function position(event: PointerEvent<HTMLInputElement>) {
    const input=event.currentTarget,rect=input.getBoundingClientRect();
    const controls=input.closest<HTMLElement>(".hhControlDock");
    const style=controls?getComputedStyle(controls):null;
    const transform=style?.transform;
    const matrix=transform&&transform!=="none"?new DOMMatrixReadOnly(transform):null;
    const angle=matrix?Math.atan2(matrix.b,matrix.a)*180/Math.PI:parseFloat(style?.getPropertyValue("--hh-controls-angle")||"0")||0;
    const scale=matrix?Math.hypot(matrix.a,matrix.b):1;
    const ratio=mediaSeekRatio({x:event.clientX,y:event.clientY},
      {x:rect.left+rect.width/2,y:rect.top+rect.height/2},input.clientWidth,angle,scale);
    return slides ? Math.min(total - .001, ratio * total) : ratio * total;
  }
  function start(event: PointerEvent<HTMLInputElement>) {
    if (!seekable || event.button !== 0 || pointer.current !== null) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = event.pointerId;
    setPreview(position(event));
    onScrubStart();
  }
  function seek(seconds: number) {
    if (!seekable || pointer.current !== null) return;
    onScrubStart();
    onScrubEnd(Math.max(0, Math.min(seconds, slides ? total - 1 : total)));
    reveal();
  }

  const open = Boolean(controlHost) || visible || preview !== null || dock.holding || (canPlay&&!playing);
  // The very same timeline/editor can live inside the speech visualizer.
  // Portaling preserves the existing handlers and avoids a duplicate player.
  const controlDock = (
    <div ref={dock.bar} className="hhControlDock" data-open={open} data-seekable={seekable} data-slides={slides}
     data-dock={dock.edge} data-dock-dragging={dock.dragging} style={{...dock.style,"--hh-progress":(total?time/total*100:0)+"%"} as CSSProperties}>
     <button type="button" className="hhDockGrip" aria-label="Move media controls; use arrow keys to choose an edge" {...dock.handle}>⠿</button>
     <div className="hhEditorSlot" ref={mountSlot}/>
     <div className="hhMediaBar">
      {canPlay && <button className="hhCenterPlay" type="button" onClick={()=>{onToggle();reveal()}} aria-label={playing ? "Pause media" : "Play media"}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d={playing ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3v18l15-9z"}/>
        </svg>
      </button>}
      {seekable && <button className="hhForward" type="button" onClick={() => seek(slides ? index + 1 : time + 10)}
        disabled={slides && index >= total - 1} aria-label={slides ? "Next slide" : "Forward 10 seconds"}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {slides ? <path d="m6 5 10 7-10 7zM19 5v14"/> : <>
            <path d="M12 3a9 9 0 1 0 8.5 6M9 1l3 2-3 2"/>
            <path d="M7 11l2-1v6m7-3a2 3 0 1 1-4 0 2 3 0 1 1 4 0Z" strokeWidth="1.5"/>
          </>}
        </svg>
      </button>}
      <button className="hhMediaReset" type="button" aria-label="Reset media framing" onClick={onReset}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
      </button>
    </div>
    <div className="hhDividerTools">
      <button type="button" aria-label="Rotate both panes clockwise 90 degrees" onClick={onRotate}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 5a10 10 0 0 1 15 8m-4-3 4 3 2-4"/>
          <rect x="3" y="9" width="12" height="11" rx="2"/>
        </svg>
      </button>
      <button type="button" aria-label="Move media to the other pane" onClick={onTransfer}>
        <svg className="hhMediaSwap" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/>
        </svg>
      </button>
    </div>
    {seekable && <div className="hhScrubTrack">
      <span className="hhMediaTime" aria-hidden="true">
        {slides ? index + 1 : clock(time)}{!controlHost&&<span> / {slides ? total : clock(total)}</span>}
      </span>
      <input type="range" className="hhMediaSeek" dir="ltr" aria-label="Seek media"
      min={0} max={total} step="any" value={time} aria-valuetext={label}
      onPointerDown={start}
      onPointerMove={event => {
        if (event.pointerId === pointer.current) setPreview(position(event));
      }}
      onPointerUp={event => {
        if (event.pointerId === pointer.current) finish(position(event));
      }}
      onPointerCancel={event => {if (event.pointerId === pointer.current) finish(null);}}
      onLostPointerCapture={event => {if (event.pointerId === pointer.current) finish(null);}}
      onChange={event => {
        const value = event.currentTarget.valueAsNumber;
        seek(slides ? index + Math.sign(value - time) : value);
      }}
      onKeyDown={event => {
        if (!slides || (event.key !== "Home" && event.key !== "End")) return;
        event.preventDefault();
        seek(event.key === "Home" ? 0 : total - 1);
      }}/>
      {controlHost&&<span className="hhMediaDuration" aria-hidden="true">{slides ? total : clock(total)}</span>}
    </div>}
   </div>
  );
  return <div className="hhMediaControls" role="group" aria-label="Media controls"
    data-visible={open} data-unified={unified} data-awaiting={canPlay&&!playing} data-native={nativeControls}
    style={{"--hh-progress": (total ? time / total * 100 : 0) + "%"} as CSSProperties}
    onPointerDown={open ? reveal : undefined} onPointerMove={open ? reveal : undefined}
    onFocus={event=>{if(event.target.matches(":focus-visible"))reveal()}} onKeyDown={reveal}>
    {preview !== null && <div className="hhSeekPreview" aria-hidden="true">
      {thumbnail && <img key={thumbnail} src={thumbnail} alt="" draggable={false}
        onError={event => {event.currentTarget.hidden = true;}}/>}
      <span>{slides ? label : clock(time)}</span>
    </div>}
    {(unified||onExit)&&<div ref={corner.bar} className="hhUnifiedCorner" data-dock={corner.edge} data-dock-dragging={corner.dragging} data-persistent={Boolean(onExit)} style={corner.style} role="group" aria-label="Movable presentation layout controls">
      <button type="button" className="hhDockGrip" aria-label="Move layout controls; use arrow keys to choose an edge" {...corner.handle}>⠿</button>
      {onExpand&&<button type="button" aria-label="Expand or restore presentation pane" onClick={()=>{onExpand();reveal()}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg></button>}
      <button type="button" aria-label="Move media to the other pane" onClick={()=>{onTransfer();reveal()}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/></svg></button>
      <button type="button" aria-label="Reset media framing" onClick={()=>{onReset();reveal()}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="12" cy="12" r="3"/></svg></button>
      {onExit&&<button type="button" aria-label="Exit presentation" onClick={onExit}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}
    </div>}
    {controlHost?createPortal(controlDock,controlHost):controlDock}
  </div>;
}
