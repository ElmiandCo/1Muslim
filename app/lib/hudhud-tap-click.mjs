/** Tiny tactile confirmation from a direct user gesture only.
 * Never records or transmits sound; no background audio or sample assets. */
export function hudHudTapClick(allowed=true){
 if(!allowed||typeof window==="undefined"||!window.AudioContext)return;
 try{
  const context=new window.AudioContext();
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type="triangle";
  oscillator.frequency.setValueAtTime(380,context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(175,context.currentTime+.037);
  gain.gain.setValueAtTime(.0001,context.currentTime);
  gain.gain.exponentialRampToValueAtTime(.018,context.currentTime+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,context.currentTime+.039);
  oscillator.connect(gain);gain.connect(context.destination);
  oscillator.start();oscillator.stop(context.currentTime+.042);
  oscillator.onended=()=>{void context.close().catch(()=>{})};
 }catch{/* Sound errors never block mic access. */}
}
