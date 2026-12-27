import {redirect} from "next/navigation";
import {createClient} from "../../utils/supabase/server";
import FilesWorkspace from "./FilesWorkspace";
import DeviceFilesOwnerBoundary from "./DeviceFilesOwnerBoundary";

export const dynamic="force-dynamic";
// Member-only Files workspace with scoped device recordings.
export default async function DrivePage(){
 const db=await createClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user||user.is_anonymous)redirect("/auth?next=%2Fdrive");
 return <DeviceFilesOwnerBoundary key={user.id} ownerId={user.id}><FilesWorkspace key={user.id} ownerId={user.id}/></DeviceFilesOwnerBoundary>;
}
