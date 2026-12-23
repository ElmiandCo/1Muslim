/** Respectful *interpretive*, game-scale schematic of today's Masjid an-Nabawi.
 * References modern rectangular prayer hall, green dome in south-east,
 * open marble courtyard/umbrellas, arcades and gates. NOT a surveyed blueprint,
 * substitute for a pilgrimage map, or a depiction of the 7th-century mosque.
 * Physical walls exactly match the pictured gate openings; sacred structures
 * are NON-destructible. Character's feet are the collision Y origin.
 */
export type GameSolid={x:number;z:number;hx:number;hz:number;bottom:number;top:number};
export type GameGate={name:string;side:"west"|"east"|"north"|"south";x:number;z:number;width:number};
export type GameBox=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number[],alpha?:number,angle?:number)=>void;
export type GameSphere=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number[],alpha?:number)=>void;
export const NABAWI_CENTER={x:163,z:0} as const;
export const NABAWI_GATES:ReadonlyArray<GameGate>=[
 {name:"As-Salam (west approach)",side:"west",x:125,z:23,width:12},
 {name:"Ar-Rahmah",side:"west",x:125,z:-25,width:12},
 {name:"Bab Jibril",side:"east",x:201,z:25,width:12},
 {name:"Al-Baqi",side:"east",x:201,z:-30,width:12},
 {name:"King Fahd (north)",side:"north",x:163,z:-55,width:17},
 {name:"Southern courtyard",side:"south",x:163,z:55,width:15}
];
const near=(a:number,b:number)=>Math.abs(a-b)<.0001;
function wallPieces(side:GameGate["side"],at:number,lo:number,hi:number):GameSolid[]{
 const openings=NABAWI_GATES.filter(g=>g.side===side).map(g=>{
  const mid=side==="west"||side==="east"?g.z:g.x;
  return {lo:mid-g.width/2,hi:mid+g.width/2};
 }).sort((a,b)=>a.lo-b.lo);
 const gaps:GameSolid[]=[],width=2.9;let cursor=lo;
 for(const interval of [...openings,{lo:hi,hi:hi}]){
  if(interval.lo-cursor>1.5){
   const len=interval.lo-cursor,center=(interval.lo+cursor)/2;
   gaps.push(side==="west"||side==="east"?
    {x:at,z:center,hx:width/2,hz:len/2,bottom:0,top:19}:
    {x:center,z:at,hx:len/2,hz:width/2,bottom:0,top:19});
  }
  cursor=Math.min(hi,Math.max(cursor,interval.hi));
 }
 return gaps;
}
export const NABAWI_WALLS:ReadonlyArray<GameSolid>=[
 ...wallPieces("west",125,-55,55),
 ...wallPieces("east",201,-55,55),
 ...wallPieces("north",-55,125,201),
 ...wallPieces("south",55,125,201)
];
export const NABAWI_ROOFS:ReadonlyArray<GameSolid>=[
 {x:138,z:0,hx:10.5,hz:52,bottom:18,top:19.4},
 {x:190,z:0,hx:10.5,hz:52,bottom:18,top:19.4},
 {x:164,z:-45,hx:15.5,hz:9,bottom:18,top:19.4},
 {x:164,z:45,hx:15.5,hz:9,bottom:18,top:19.4}
];
export const NABAWI_MINARETS:ReadonlyArray<{x:number;z:number}>=[
 {x:124,z:-57},{x:202,z:-57},{x:124,z:57},{x:202,z:57},
 {x:149,z:-57},{x:177,z:-57}
];
export const NABAWI_SOLIDS:ReadonlyArray<GameSolid>=[
 ...NABAWI_WALLS,...NABAWI_ROOFS,
 ...NABAWI_MINARETS.map(t=>({x:t.x,z:t.z,hx:2.5,hz:2.5,bottom:0,top:66}))
];
export function findNabawiGate(x:number,z:number,radius=8):GameGate|null{
 return NABAWI_GATES.find(g=>Math.hypot(x-g.x,z-g.z)<radius)??null;
}
export function drawNabawiLandmark(draw:GameBox,sphere:GameSphere,x:number,z:number,now:number){
 const mx=NABAWI_CENTER.x,mz=NABAWI_CENTER.z;
 if(Math.hypot(x-mx,z-mz)>550)return;
 const marble=[.92,.92,.88],cream=[.91,.87,.76],ivory=[.96,.93,.84],gold=[.83,.70,.38],green=[.09,.42,.31];
 // Polished paving and continuous accessible entrances: no invisible collision.
 draw(mx,.025,mz,106,.12,142,marble);
 for(let i=-4;i<=4;i++){
  draw(mx+i*10,.095,0,.11,.015,137,[.78,.75,.69],.72);
 }
 for(let i=-6;i<=6;i++)draw(mx,.094,i*10,105,.014,.1,[.76,.78,.77],.7);
 // Segmented perimeter precisely matches the solid wall and open gate graph.
 for(const wall of NABAWI_WALLS){
  const tall=wall.top-wall.bottom;
  draw(wall.x,tall/2,wall.z,wall.hx*2,tall,wall.hz*2,cream);
  draw(wall.x,19.15,wall.z,wall.hx*2+.5,.65,wall.hz*2+.6,gold);
  // Carved light stone cornice / upper tile rhythm; skip when too distant.
  if(Math.hypot(x-wall.x,z-wall.z)<200)
   draw(wall.x,16,wall.z,wall.hx*2+.12,.75,wall.hz*2+.12,[.75,.77,.69]);
 }
 for(const gate of NABAWI_GATES){
  const western=gate.side==="west"||gate.side==="east";
  const axis=western?gate.z:gate.x;
  for(const offset of [-gate.width/2-.7,gate.width/2+.7]){
   if(western)draw(gate.x,9,axis+offset,2.4,18,2.4,ivory);
   else draw(axis+offset,9,gate.z,2.4,18,2.4,ivory);
  }
  if(western)draw(gate.x,18.3,gate.z,3.4,2.3,gate.width+2,gold);
  else draw(gate.x,18.3,gate.z,gate.width+2,2.3,3.4,gold);
 }
 // High-ceiling arcades and traversable colonnades; no opaque roof over atrium.
 for(const roof of NABAWI_ROOFS)draw(roof.x,18.7,roof.z,roof.hx*2,1.3,roof.hz*2,ivory);
 for(const xx of [137,150,176,189])for(let zz=-46;zz<=46;zz+=15){
  if(Math.hypot(x-xx,z-zz)>230)continue;
  draw(xx,8.2,zz,1.1,16.4,1.1,[.92,.88,.78]);
  draw(xx,16.6,zz,2.2,.8,2.2,gold);
 }
 // Repeated ivory roof domes and distinctive green south-east landmark dome.
 for(const xx of [139,189])for(const zz of [-42,-14,14,42]){
  sphere(xx,20.5,zz,8.5,5.4,8.5,[.96,.96,.91],.99);
  draw(xx,23.8,zz,.35,2.2,.35,gold);
 }
 const greenDomeX=187,greenDomeZ=36;
 sphere(greenDomeX,23,greenDomeZ,15,10.2,15,green);
 sphere(greenDomeX,28.7,greenDomeZ,4.5,3.4,4.5,[.13,.51,.36]);
 draw(greenDomeX,32,greenDomeZ,.35,4.5,.35,gold);
 // Minaret stacks/ornamental balconies, cap and finials.
 for(const {x:tx,z:tz} of NABAWI_MINARETS){
  draw(tx,29,tz,3.35,58,3.35,ivory);
  for(const y of [17,34,48,58])draw(tx,y,tz,6.3,1,6.3,gold);
  sphere(tx,61,tz,4.5,6,4.5,ivory);
  draw(tx,65,tz,.5,9,.5,gold);
 }
 // Entry forecourt umbrellas: light shade, walking paths remain open.
 for(const xx of [144,163,182])for(const zz of [-29,-7,15]){
  if(Math.hypot(x-xx,z-zz)>210)continue;
  draw(xx,6.3,zz,.28,12.6,.28,[.86,.84,.77]);
  draw(xx,12.6,zz,12,.35,11.6,[.96,.97,.95],.94);
  draw(xx,12.2,zz,8,.24,8,[.85,.92,.88],.94,Math.PI/4);
  sphere(xx,13.1,zz,1.1,.5,1.1,gold);
 }
 // Subtle warm courtyard lights: no glare or seizure-like flashing.
 for(const zz of [-69,69])for(let i=-3;i<=3;i++){
  const xx=mx+i*13;
  draw(xx,5.7,zz,.24,11.4,.24,gold);
  sphere(xx,11.6,zz,1.05,1.2,1.05,[1,.96,.75],.94);
 }
 // White light over the green dome and airy moving cloud banks above Madinah.
 // This is decorative illumination, not a claim of a supernatural phenomenon.
 const pulse=.78+.07*Math.sin(now*.00055);
 for(let beam=0;beam<5;beam++){
  const angle=beam*Math.PI*2/5;
  draw(greenDomeX+Math.cos(angle)*13,63,greenDomeZ+Math.sin(angle)*13,
    4,75,3,[1,1,.93],.055*pulse,angle);
 }
 for(let i=0;i<9;i++){
  const cx=mx-105+i*28+Math.sin(now*.0001+i)*4;
  const cz=-90+(i%3)*49;
  const cy=105+(i%4)*11;
  sphere(cx,cy,cz,31,8,20,[.97,.985,1],.73);
  sphere(cx+12,cy+4,cz+4,25,9,17,[1,1,1],.75);
 }
}
