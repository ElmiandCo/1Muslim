import {NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
import {createClient as adminClient} from "@supabase/supabase-js";
import {exactDayCohort,utcDayPlus} from "../../../../lib/server/retention-cohort";
export const runtime="nodejs";export const dynamic="force-dynamic";
type Account={id:string;created_at:string;last_sign_in_at?:string|null;email?:string|null};
export async function GET(){
 const auth=await createClient();const {data:{user}}=await auth.auth.getUser();
 if(!user||user.email?.toLowerCase()!=="hudhudbyelmi@gmail.com")return NextResponse.json({error:"Forbidden"},{status:403});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return NextResponse.json({error:"Unavailable"},{status:503});
 const db=adminClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const accounts:Account[]=[];let capped=false;let directorySource:"auth"|"profiles"="auth";
 for(let page=1;page<=200;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:100});if(error){directorySource="profiles";break;}accounts.push(...data.users);if(data.users.length<100)break;if(page===200)capped=true}
 if(directorySource==="profiles"){
  accounts.length=0;
  for(let offset=0;offset<200000;offset+=1000){
   const {data,error}=await db.from("profiles").select("id,created_at").order("created_at",{ascending:true}).range(offset,offset+999);
   if(error)return NextResponse.json({error:"Account directory fallback unavailable"},{status:503});
   for(const row of data||[])if(row.id&&row.created_at)accounts.push({id:row.id,created_at:row.created_at});
   if(!data||data.length<1000)break;if(offset+1000>=200000)capped=true;
  }
 }
 const now=new Date(),today=now.toISOString().slice(0,10),since=new Date(Date.now()-60*86400000).toISOString().slice(0,10);
 const activity=new Map<string,Set<string>>();let activityCapped=false;
 // Use existing authenticated HudHud activity: user_activity_days is not deployed.
 for(let offset=0;offset<200000;offset+=1000){
  const {data,error}=await db.from("hudhud_activity").select("user_id,created_at").gte("created_at",since+"T00:00:00Z").order("created_at",{ascending:true}).range(offset,offset+999);
  if(error)return NextResponse.json({error:"Account activity unavailable: "+error.message},{status:503});
  for(const row of data||[]){if(!row.user_id||!row.created_at)continue;const set=activity.get(row.user_id)||new Set<string>();set.add(row.created_at.slice(0,10));activity.set(row.user_id,set)}
  if(!data||data.length<1000)break;if(offset+1000>=200000)activityCapped=true;
 }
 const observationStart=since>"2026-11-10"?since:"2026-11-10";
 const cohort=(days:number)=>exactDayCohort(accounts,activity,days,observationStart,today);
 const activeWithin=(days:number)=>accounts.filter(a=>[...(activity.get(a.id)||[])].some(d=>d>=utcDayPlus(today,-(days-1))&&d<=today)).length;
 const returned=accounts.filter(a=>[...(activity.get(a.id)||[])].filter(d=>d<=today).length>=2).length;
 const ids=accounts.map(a=>a.id),profiles=new Map<string,{username?:string|null;display_name?:string|null}>();
 for(let i=0;i<ids.length;i+=250){const {data}=await db.from("profiles").select("id,username,display_name").in("id",ids.slice(i,i+250));for(const p of data||[])profiles.set(p.id,p)}
 const members=accounts.filter(a=>a.id!==user.id).map(a=>{const days=[...(activity.get(a.id)||[])].sort(),last=days[days.length-1]||null,age=last?Math.floor((Date.parse(today+"T00:00:00Z")-Date.parse(last+"T00:00:00Z"))/86400000):null;return{id:a.id,name:profiles.get(a.id)?.username||profiles.get(a.id)?.display_name||"Member",joined:a.created_at.slice(0,10),lastActivity:last,activeDays:days.length,status:!last?"Not yet measured":age===0?"Active":age!==null&&age<=7?"Returning":age!==null&&age<=14?"At risk":"Dormant"}}).sort((a,b)=>(b.lastActivity||"").localeCompare(a.lastActivity||"")).slice(0,100);
 const counts={registered:accounts.length,returning:returned,dau:activeWithin(1),wau:activeWithin(7),mau:activeWithin(30)};
 return NextResponse.json({counts,directorySource,cohorts:{d1:cohort(1),d7:cohort(7),d30:cohort(30)},members,periodStart:observationStart,updatedAt:new Date().toISOString(),capped:capped||activityCapped,method:(directorySource==="profiles"?"Auth directory unavailable; account counts sourced from registered profiles. ":"")+"Activity measured from recorded HudHud authenticated events, not all app visits; earlier activity is not backfilled. Cohorts include signups within the observation window and only completed UTC return days; today is not yet eligible. Returning accounts have activity on at least two observed UTC days. Unmeasured days must not be interpreted as confirmed churn."},{headers:{"Cache-Control":"private,no-store"}});
}
