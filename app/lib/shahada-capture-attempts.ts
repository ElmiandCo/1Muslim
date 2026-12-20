/** A recording attempt owns its permission request and accepted clip.
 * Old browser callbacks must not affect a replacement attempt. */
export function createShahadaCaptureAttempts(){
 let sequence=0;
 let current:number|null=null;
 let phase:"idle"|"capture"|"accepted"="idle";
 return {
  begin(){if(phase!=="idle")return null;current=++sequence;phase="capture";return current},
  capturing(){return phase==="capture"},
  owns(token:number){return phase==="capture"&&current===token},
  accept(token:number){if(phase!=="capture"||current!==token)return false;phase="accepted";return true},
  consume(token:number){if(phase!=="accepted"||current!==token)return false;current=null;phase="idle";return true},
  cancel(){current=null;phase="idle"}
 };
}
