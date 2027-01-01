import Link from "next/link";
import {createClient} from "../../../utils/supabase/server";
import {GUEST_MAINTENANCE} from "../../lib/guest-maintenance";
import CloudFilesWorkspace from "./CloudFilesWorkspace";
export const dynamic="force-dynamic";
export const metadata={title:"Private Files | 1Muslim.Live",robots:{index:false,follow:false}};
export default async function CloudDrivePage(){
 if(GUEST_MAINTENANCE)return <main><h1>Private cloud unavailable</h1><Link href="/drive">Use device workspace</Link></main>;
 try{
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous)return <main><h1>Private cloud</h1><p>Sign in to access your private files.</p><Link href="/auth?next=%2Fdrive%2Fcloud&login=1">Sign in</Link></main>;
  return <CloudFilesWorkspace key={user.id} ownerId={user.id}/>;
 }catch{return <main><h1>Private cloud unavailable</h1><Link href="/drive">Use device workspace</Link></main>}
}
