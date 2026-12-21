/** Procedural adult character rig for the existing lightweight 1Muslim WebGL game.
 * No remote model, external texture, shader framework or geometry dependencies.
 * Key poses combine continuously: locomotion + turning + takeoff + flight
 * + ascent/descent + shooting + touchdown. Distant players use lower LOD.
 */
export type Vec3=[number,number,number];
export type RigPoseInput={
 timeMs:number;moving:number;turning:number;flying:boolean;boost:boolean;
 verticalSpeed:number;takeoffProgress:number;landingProgress:number;shooting:boolean;
};
export type RigPose={
 stride:number;strideAmount:number;bounce:number;pitch:number;bank:number;
 armSweep:number;legTuck:number;kneeBend:number;shooting:boolean;flightTrail:number;
};
export type RigDraw={
 sphere:(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number[],alpha?:number,yaw?:number,pitch?:number,roll?:number)=>void;
 limb:(start:Vec3,end:Vec3,width:number,color:number[],alpha?:number)=>void;
};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export function gameAvatarPose(input:RigPoseInput):RigPose{
 const moving=clamp(Math.abs(input.moving),0,1);
 const flight=input.flying?1:0;
 const cruise=flight*clamp(moving*(input.boost?1.16:1),0,1);
 const launch=flight*(1-clamp(input.takeoffProgress,0,1));
 const landing=!flight?1-clamp(input.landingProgress,0,1):0;
 const speed=clamp(moving*(input.boost?1.8:1),0,2);
 return {
  stride:Math.sin(input.timeMs*.009*(1+.53*speed)),
  strideAmount:(1-flight)*clamp(speed*.52,0,.9),
  bounce:flight?Math.sin(input.timeMs*.0021)*.018:(moving?Math.abs(Math.sin(input.timeMs*.009*(1+.53*speed)))*.035:0),
  pitch:flight?lerp(.06,1.05,cruise)+clamp(input.verticalSpeed*.012,-.13,.14)+launch*.16:landing*.11,
  bank:flight?clamp(input.turning*.28,-.37,.37):clamp(input.turning*.09,-.08,.08),
  armSweep:flight?lerp(.13,.9,cruise)+launch*.2:clamp(moving*.12,0,.15),
  legTuck:flight?lerp(.08,.38,cruise)+launch*.2:0,
  kneeBend:landing*.36+launch*.15,
  shooting:input.shooting,
  flightTrail:clamp(cruise*(input.boost?1.3:1),0,1)
 };
}
/** Adult proportions: shoulder span, articulated elbows/knees/feet,
 * visible head/face/hair/beard, layered tailored clothing and a real
 * 3D blaster. Coordinates are metres above the feet, local +Z forward.
 */
export function drawGameMan(
 draw:RigDraw,
 player:{x:number;y:number;z:number;yaw:number;suitColor:number[]},
 pose:RigPose,
 timeMs:number,
 detail:"full"|"medium"|"low"="full"
):void{
 const {sphere,limb}=draw;
 const c=player.suitColor;
 const fabric:[number,number,number]=[.88,.85,.75];
 const skin:[number,number,number]=[.58,.38,.27];
 const skinShade:[number,number,number]=[.42,.25,.19];
 const hair:[number,number,number]=[.075,.066,.063];
 const leather:[number,number,number]=[.17,.14,.13];
 const gold:[number,number,number]=[.84,.66,.27];
 const boots:[number,number,number]=[.13,.15,.17];
 const sy=Math.sin(player.yaw),cy=Math.cos(player.yaw);
 const pitch=pose.pitch,bank=pose.bank;
 const sp=Math.sin(pitch),cp=Math.cos(pitch),sb=Math.sin(bank),cb=Math.cos(bank);
 const bob=pose.bounce;
 const transform=(x:number,y:number,z:number):Vec3=>{
  // Roll shoulders toward the steering direction, then lean forward to fly.
  const xr=x*cb-y*sb,yr=x*sb+y*cb;
  const yp=yr*cp-z*sp,zp=yr*sp+z*cp;
  return [player.x+xr*cy+zp*sy,player.y+yp+bob,player.z+zp*cy-xr*sy];
 };
 const ball=(x:number,y:number,z:number,sx:number,syy:number,sz:number,color:number[],alpha=1)=>{
  const at=transform(x,y,z);
  sphere(at[0],at[1],at[2],sx,syy,sz,color,alpha,player.yaw,pitch,bank);
 };
 const joint=(a:Vec3,b:Vec3,width:number,color:number[])=>limb(transform(...a),transform(...b),width,color);
 // Knee and hip motion is driven by walking stride, with a separate flight pose.
 // One leg swings forward while the other plants, without changing collision box.
 for(const side of [-1,1]){
  const stride=side*pose.stride*pose.strideAmount;
  const flightBack=pose.legTuck;
  const hip:Vec3=[side*.18,.94,0];
  const knee:Vec3=[side*.19,.52+pose.kneeBend*.45,
    flightBack?-.2-flightBack*.25:stride*.4];
  const foot:Vec3=[side*.2,.1+Math.max(0,stride)*.24*(1-pose.legTuck),flightBack?-.38-flightBack*.5:stride*.75+.11];
  joint(hip,knee,.27,fabric);
  ball(knee[0],knee[1],knee[2],.3,.27,.29,fabric);
  joint(knee,foot,.225,fabric);
  ball(foot[0],foot[1],foot[2]+.11,.33,.16,.48,boots);
  if(detail==="full")ball(side*.2,.21,foot[2]-.04,.24,.2,.27,leather);
 }
 // Tunic, tailored sleeveless waistcoat, broad adult shoulders, deep waist belt.
 ball(0,1.25,0,.68,.85,.39,fabric);
 ball(0,1.50,-.025,.78,.6,.43,c);
 ball(0,1.10,.04,.72,.19,.43,leather);
 ball(0,1.105,.27,.18,.14,.09,gold);
 ball(0,1.83,0,.22,.22,.21,skinShade);
 if(detail==="full"){
  for(const side of [-1,1]){
   ball(side*.27,1.49,.34,.075,.49,.09,gold);
   ball(side*.12,1.85,.0,.21,.12,.24,c);
  }
  ball(0,1.26,.387,.09,.5,.06,gold);
 }
 // Animated shoulder -> elbow -> wrist, not rigid stick arms.
 for(const side of [-1,1]){
  const walkCounter=-side*pose.stride*pose.strideAmount*.3;
  const shoot=pose.shooting&&side===1;
  const shoulder:Vec3=[side*.43,1.68,.03];
  const elbow:Vec3=shoot?[side*.57,1.38,.58]:
   [side*(.57+pose.armSweep*.29),1.31+pose.armSweep*.14,walkCounter+pose.armSweep*.12];
  const wrist:Vec3=shoot?[side*.43,1.43,1.21]:
   [side*(.54+pose.armSweep*.44),.98+pose.armSweep*.5,walkCounter*1.8+pose.armSweep*.58];
  joint(shoulder,elbow,.26,fabric);
  ball(elbow[0],elbow[1],elbow[2],.265,.25,.26,fabric);
  joint(elbow,wrist,.21,c);
  ball(wrist[0],wrist[1],wrist[2],.19,.18,.19,skin);
  if(shoot){
   ball(wrist[0],wrist[1]+.03,wrist[2]+.35,.19,.24,.61,[.15,.21,.24]);
   ball(wrist[0],wrist[1]+.03,wrist[2]+.63,.17,.18,.2,[.21,.72,.8]);
   if(detail==="full")ball(wrist[0],wrist[1]+.05,wrist[2]+.10,.19,.11,.12,gold);
  }
 }
 // Human head with visible face plane, eyes, hair and trimmed beard.
 ball(0,2.12,.03,.49,.6,.42,skin);
 ball(0,2.385,-.05,.52,.22,.43,hair);
 ball(0,1.91,.245,.43,.23,.3,skinShade);
 ball(0,1.88,.26,.27,.16,.22,hair);
 ball(0,2.115,.43,.12,.21,.15,skin);
 if(detail!=="low"){
  for(const side of [-1,1]){
   ball(side*.17,2.165,.395,.085,.052,.055,[.92,.88,.81]);
   ball(side*.17,2.166,.438,.036,.046,.036,[.085,.08,.068]);
   ball(side*.17,2.255,.397,.18,.05,.06,hair);
   ball(side*.47,2.09,.005,.12,.19,.13,skin);
  }
  ball(0,1.99,.399,.16,.06,.04,[.36,.21,.17]);
 }
 // Satisfying restrained jet exhaust. Motion-aware, no giant static cubes.
 if(pose.flightTrail>.04){
  const pulse=.8+.2*Math.sin(timeMs*.02);
  for(const side of [-1,1]){
   for(let i=0;i<3;i++){
    ball(side*.18,.12-i*.09,-.34-i*.37,.12+i*.07,.14+i*.06,.29+i*.19,
     [i===0?.26:.52,.85,1],Math.max(0,.47-i*.12)*pose.flightTrail*pulse);
   }
  }
 }
}
