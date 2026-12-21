import {NextResponse} from "next/server";
import {createClient} from "../../../../utils/supabase/server";
export async function GET(request:Request){
 const q=(new URL(request.url).searchParams.get("q")||"").trim().replace(/[%_\\]/g,"").slice(0,100);
 if(q.length<2)return NextResponse.json({people:[]});
 const db=await createClient(),name=q.replace(/^@/,"");
 const [display,handle]=await Promise.all([q.startsWith("@")?Promise.resolve({data:[],error:null}):db.from("profiles").select("id,display_name,username,hide_1muslim_id").ilike("display_name","%"+name+"%").limit(16),db.from("profiles").select("id,display_name,username,hide_1muslim_id").ilike("username","%"+name+"%").eq("hide_1muslim_id",false).limit(16)]);
 if(display.error||handle.error)return NextResponse.json({error:"People search unavailable"},{status:503});
 const people=[...new Map([...(display.data||[]),...(handle.data||[])].map(p=>[p.id,{id:p.id,name:p.display_name,handle:p.hide_1muslim_id?null:p.username}])).values()];
 return NextResponse.json({people},{headers:{"Cache-Control":"private, no-store"}});
}
