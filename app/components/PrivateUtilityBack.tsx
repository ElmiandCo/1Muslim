"use client";
import {useRouter} from "next/navigation";
import {backFromPrivateUtility} from "../lib/home-profile-navigation";
export default function PrivateUtilityBack({className="privateUtilityBack"}:{className?:string}){
 const router=useRouter();
 return <button type="button" className={className} onClick={()=>backFromPrivateUtility(router)} aria-label="Go back"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button>
}
