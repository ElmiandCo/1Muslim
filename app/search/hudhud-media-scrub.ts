import type {HudHudClipTransport} from "../components/HudHudClipPlayer";

type Playback = {
 player:HudHudClipTransport|null;
 count:number;
 index:number;
 playing:boolean;
 togglePause?:()=>void;
 playFrom?:(index:number,preserveSound?:boolean)=>void;
 select?:(index:number)=>void;
};

/** The playback owner at pointer-down decides whether to resume. Moving the
 * thumb never mutates the source. A different clip/scene invalidates the seek. */
export function beginMediaScrub(origin:Playback){
 const {player,index}=origin;
 const running=player?player.snapshot().playing:origin.playing;
 if(running){
  if(player)player.pause();else origin.togglePause?.();
 }
 return (current:Playback,value:number|null)=>{
  if(current.player!==player)return;
  if(player){
   if(value!==null)player.seek(value);
   if(running)player.play();
   return;
  }
  if(current.index!==index||current.count!==origin.count)return;
  const next=value===null?index:Math.max(0,Math.min(current.count-1,Math.floor(value)));
  if(next===index){
   if(running)current.togglePause?.();
  }else if(running)current.playFrom?.(next,true);
  else current.select?.(next);
 };
}
