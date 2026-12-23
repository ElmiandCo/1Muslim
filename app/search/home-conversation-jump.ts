import {decodeHomeConversationAnchor,type HomeConversationAnchor} from "../lib/hudhud-conversation-metadata.mjs";

// A deliberate ReCents selection is accepted while the overlay is closed.
 // Its exact authorized anchor is applied only when the user later opens the grip.
const pendingShelfJumps=new WeakMap<HTMLElement,()=>void>();
/** Scroll only the actual mounted transcript, rechecking the current activity
 * scope on deferred frames. Never submit, regenerate, focus, or scroll the page. */
export async function jumpToHomeConversationEntry(root:HTMLElement|null,value:HomeConversationAnchor,isCurrent:()=>boolean){
 const anchor=decodeHomeConversationAnchor(value);
 if(!root||!anchor||!root.isConnected||!isCurrent())return false;
 const selector='[data-history-conversation-id="'+anchor.conversationId+'"][data-history-turn-id="'+anchor.turnId+'"][data-history-message-id="'+anchor.messageId+'"]';
 const find=()=>root.querySelector<HTMLElement>(selector);
 const target=find();
 const pane=target?.closest<HTMLElement>(".hhPanes");
 const scroller=target?.closest<HTMLElement>(".shcSpeechHistory");
 if(!target||!pane||!scroller||!root.contains(pane)||!root.contains(scroller))return false;
 const shelf=target.closest<HTMLElement>(".shcSpeechShelf");
 if(shelf?.dataset.mode==="hidden"){
  const event="hudhud:history-overlay-opened";
  const previous=pendingShelfJumps.get(shelf);if(previous)shelf.removeEventListener(event,previous);
  const open=()=>{
   pendingShelfJumps.delete(shelf);
   if(!root.isConnected||!root.contains(shelf)||!isCurrent())return;
   void jumpToHomeConversationEntry(root,anchor,isCurrent);
  };
  pendingShelfJumps.set(shelf,open);shelf.addEventListener(event,open,{once:true});
  return true;
 }
 return new Promise<boolean>(resolve=>{
 let frames=0;
 const scroll=()=>{
  if(!root.isConnected||!isCurrent()){resolve(false);return}
  const item=find(),viewport=item?.closest<HTMLElement>(".shcSpeechHistory");
  if(!item||!viewport||!root.contains(viewport)){resolve(false);return}
  if(!viewport.clientHeight||!item.getClientRects().length){
   if(++frames<30)requestAnimationFrame(scroll);else resolve(false);
   return;
  }
  const top=viewport.scrollTop+item.getBoundingClientRect().top-viewport.getBoundingClientRect().top-8;
  viewport.scrollTo({top:Math.max(0,top),behavior:"auto"});resolve(true);
 };
 requestAnimationFrame(()=>requestAnimationFrame(scroll));
 });
}
