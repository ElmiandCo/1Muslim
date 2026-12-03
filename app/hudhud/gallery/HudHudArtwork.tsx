import type {HudHudGalleryConcept} from "../../lib/hudhud-gallery";

type Props={concept:HudHudGalleryConcept;seed:number;id:string;className?:string};
function random01(seed:number,salt:number){
  let x=(seed^(Math.imul(salt+1,0x9e3779b1)))>>>0;
  x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;
  x=Math.imul(x,0x846ca68b);x^=x>>>16;
  return (x>>>0)/4294967296;
}

// Original procedural SVG: no downloaded artwork, external calls, scripted SVG or Qur'an text.
export default function HudHudArtwork({concept,seed,id,className}:Props){
  const [deep,mid,bright]=concept.palette;
  const skyId=`${id}-sky`, glowId=`${id}-glow`;
  const stars=Array.from({length:24},(_,i)=>({
    x:24+random01(seed,i*3)*670,
    y:28+random01(seed,i*3+1)*620,
    r:0.8+random01(seed,i*3+2)*2.5
  }));
  const sway=18+random01(seed,100)*62;
  const centerX=350+random01(seed,104)*44;
  const horizon=520+random01(seed,105)*95;
  const isWater=concept.id==="seas"||concept.id==="rain";
  const isGarden=concept.id==="garden";
  return <svg className={className} viewBox="0 0 720 900" role="img"
    aria-label={`Original abstract artwork: ${concept.title}. Inspired by Qur'an ${concept.reference}; no scripture is pictured.`}
    xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={skyId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={deep}/><stop offset="58%" stopColor={mid}/><stop offset="100%" stopColor={deep}/>
      </linearGradient>
      <radialGradient id={glowId}><stop offset="0%" stopColor={bright} stopOpacity=".96"/>
        <stop offset="40%" stopColor={bright} stopOpacity=".52"/>
        <stop offset="100%" stopColor={bright} stopOpacity="0"/></radialGradient>
    </defs>
    <rect width="720" height="900" fill={`url(#${skyId})`}/>
    <circle cx={centerX} cy={horizon-175} r={245+sway} fill={`url(#${glowId})`}/>
    <g opacity={concept.id==="dawn"?.36:.72} fill={bright}>
      {stars.map((s,i)=><circle key={i} cx={s.x} cy={s.y} r={s.r}/>)}
    </g>
    {isGarden
      ? <g fill="none" stroke={bright} strokeLinecap="round">
          {Array.from({length:9},(_,i)=>{
            const x=48+i*78, height=125+random01(seed,i+600)*200;
            return <g key={i} opacity={0.35+random01(seed,700+i)*.43}>
              <path d={`M${x} 900 Q${x-42} ${820-height/2} ${x+12} ${900-height}`} strokeWidth="5"/>
              <ellipse cx={x-16} cy={875-height*.48} rx="37" ry="14" transform={`rotate(-28 ${x-16} ${875-height*.48})`} fill={mid} strokeWidth="2"/>
              <ellipse cx={x+26} cy={840-height*.64} rx="29" ry="13" transform={`rotate(32 ${x+26} ${840-height*.64})`} fill={bright} strokeWidth="1.5"/>
            </g>;
          })}
        </g>
      : <g opacity=".72">
          <path d={`M-70 ${horizon+80} Q${centerX} ${horizon-95+sway} 790 ${horizon+75} L790 910 L-70 910Z`} fill={mid}/>
          <path d={`M-70 ${horizon+190} Q${centerX} ${horizon-65-sway} 790 ${horizon+175} L790 910 L-70 910Z`} fill={deep} opacity=".65"/>
          {Array.from({length:7},(_,i)=><path key={i}
            d={`M-30 ${horizon+34+i*39} Q350 ${horizon+10+i*40+sway/3} 760 ${horizon+24+i*39}`}
            stroke={bright} strokeWidth={i%2?1.3:2.3} opacity={isWater?.58:.20} fill="none"/>)}
        </g>}
    {(concept.id==="rain"||concept.id==="seas")&&<g stroke={bright} strokeLinecap="round" opacity=".46">
      {Array.from({length:22},(_,i)=>{
        const x=24+random01(seed,i+900)*665,y=120+random01(seed,i+950)*630;
        return <path key={i} d={`M${x} ${y} l-7 28`} strokeWidth="2"/>;
      })}
    </g>}
    <circle cx={centerX} cy={horizon-175} r={75+random01(seed,101)*45}
      fill={bright} opacity={concept.id==="night"?.72:.43}/>
    <circle cx={centerX} cy={horizon-175} r={165+sway} fill="none"
      stroke={bright} strokeWidth="1.8" opacity=".24"/>
    <circle cx={centerX} cy={horizon-175} r={210+sway} fill="none"
      stroke={bright} strokeWidth=".8" opacity=".16"/>
  </svg>;
}
