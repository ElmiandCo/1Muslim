import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { emailNotificationKind } from "../../../lib/messenger-email-notification";

export const runtime = "nodejs";
// Called by a Supabase Database Webhook on INSERT into public.notifications.
// Never expose the secret or service-role key to the browser.
export async function POST(req:NextRequest) {
 const secret=process.env.NOTIFICATION_WEBHOOK_SECRET;
 if(!secret||req.headers.get("x-notification-secret")!==secret)return NextResponse.json({error:"Unauthorized"},{status:401});
 const resendKey=process.env.RESEND_API_KEY;
 const from=process.env.RESEND_FROM_EMAIL;
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!resendKey||!from||!url||!key)return NextResponse.json({error:"Email delivery not configured"},{status:503});
 let payload:{type?:string;record?:{id?:string;recipient_id?:string;type?:string;entity_type?:string;entity_id?:string;title?:string}};
 try{payload=await req.json()}catch{return NextResponse.json({error:"Invalid payload"},{status:400})}
 const record=payload.record;
 const inboxEnabled=process.env.NEXT_PUBLIC_MESSENGER_INBOX_STATE_ENABLED==="true";
 if(payload.type!=="INSERT"||!record?.id||!record.recipient_id||!emailNotificationKind(record,inboxEnabled))return NextResponse.json({ignored:true});
 const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:notification}=await admin.from("notifications").select("id,recipient_id,type,title,entity_type,entity_id").eq("id",record.id).eq("recipient_id",record.recipient_id).maybeSingle();
 if(!notification)return NextResponse.json({error:"Notification not found"},{status:404});
 // Trust the stored notification, never the webhook payload, for routing and preferences.
 let kind=emailNotificationKind(notification,inboxEnabled);
 if(!kind)return NextResponse.json({ignored:true});
 if(notification.type==="message"){
  // Hosted schema uses one type for messages and replies. Preserve both email preferences.
  const {data:message,error:messageError}=await admin.from("dm_messages").select("reply_to_id").eq("id",notification.entity_id).maybeSingle();
  if(messageError)return NextResponse.json({error:"Message category unavailable"},{status:503});
  if(!message)return NextResponse.json({ignored:true});
  kind=message.reply_to_id?"dm_reply":"dm_message";
 }
 const {data:userData,error:userError}=await admin.auth.admin.getUserById(notification.recipient_id);
 if(userError||!userData.user?.email)return NextResponse.json({ignored:true});
 const preferenceKey=kind==="dm_message"?"email_messages":kind==="dm_reply"?"email_replies":kind==="xp_tier"?"email_xp":"email_comments";
 const {data:preferences}=await admin.from("notification_preferences").select("email_messages,email_replies,email_comments,email_xp").eq("user_id",notification.recipient_id).maybeSingle();
 if(preferences&&preferences[preferenceKey as keyof typeof preferences]===false)return NextResponse.json({ignored:true,reason:"User disabled email category"});
 const id=notification.entity_id??"";
 const base=(process.env.NEXT_PUBLIC_SITE_URL||"https://1muslim.vercel.app").replace(/\/$/,"");
 const path=notification.entity_type==="dm_message"?"/messages?message="+encodeURIComponent(id):notification.entity_type==="featured_video_comment"?"/?comment="+encodeURIComponent(id)+"#featured-video-comments":notification.entity_type==="xp_tier"?"/notifications":"/notifications";
 const title=notification.title||"You have a new notification";
 // The service role bypasses normal message RLS. Recheck the persisted
 // recipient/message immediately before dispatch, not the untrusted payload.
 // Keep existing behavior before the reviewed migration and feature rollout.
 if(inboxEnabled && (kind==="dm_message"||kind==="dm_reply")){
  if(notification.entity_type!=="dm_message"||!notification.entity_id)return NextResponse.json({ignored:true});
  const {data:allowed,error:guardError}=await admin.rpc("messenger_can_email_direct_message",{
   p_recipient:notification.recipient_id,p_message:notification.entity_id
  });
  if(guardError)return NextResponse.json({error:"Message notification check unavailable"},{status:503});
  if(allowed!==true)return NextResponse.json({ignored:true});
 }
 // Idempotency key prevents duplicate email if the webhook retries.
 const response=await fetch("https://api.resend.com/emails",{
  method:"POST",headers:{"Authorization":"Bearer "+resendKey,"Content-Type":"application/json","Idempotency-Key":"1muslim-reply-"+notification.id},
  body:JSON.stringify({from,to:[userData.user.email],subject:"1Muslim · "+title,text:title+"\n\nOpen your reply: "+base+path+"\n\nYou received this because someone replied to you on 1Muslim."})
 });
 if(!response.ok)return NextResponse.json({error:"Email provider rejected delivery"},{status:502});
 return NextResponse.json({ok:true});
}
