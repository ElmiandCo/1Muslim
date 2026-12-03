import Link from "next/link";
import MembershipCompleteClient from "./MembershipCompleteClient";
export const metadata={title:"Secure payment confirmation | 1Muslim.Live"};
export default async function MembershipComplete({searchParams}:{
 searchParams:Promise<{session_id?:string}>
}){
 const query=await searchParams;
 const id=typeof query.session_id==="string"?query.session_id:"";
 return <main className="membershipConfirmPage">
  <header><Link href="/search">← 1Muslim<small>.Live</small></Link></header>
  <MembershipCompleteClient sessionId={id}/>
  <style>{`
   .membershipConfirmPage{min-height:100dvh;background:radial-gradient(ellipse at top,#ddf5eb,#fff 65%);
    padding:22px 16px 80px;color:#163b30;font-family:system-ui,-apple-system,sans-serif}
   .membershipConfirmPage header{max-width:590px;margin:0 auto}
   .membershipConfirmPage header a{color:#0f624c;font-size:23px;font-weight:850;letter-spacing:-.055em;text-decoration:none}
   .membershipConfirmPage header small{font-size:.6em;color:#b0925f}
   .membershipConfirmCard{margin:75px auto 0;max-width:590px;padding:38px 28px;
    border:1px solid #c6dfd3;background:#fffffff4;border-radius:24px;
    box-shadow:0 16px 40px #12432c16;text-align:center}
   .membershipConfirmIcon{display:grid;place-items:center;width:64px;height:64px;
    border-radius:50%;margin:0 auto 18px;background:#dff7e9;color:#0b8060;font-size:30px}
   .membershipConfirmCard h1{font-size:clamp(24px,5vw,35px);letter-spacing:-.05em;margin:0 0 12px}
   .membershipConfirmCard p{color:#536d63;line-height:1.5;font-size:15px}
   .membershipConfirmAmount{font-size:28px;font-weight:800;color:#11634b}
   .membershipConfirmDetails{display:grid;grid-template-columns:1fr 1fr;gap:10px;
    margin:22px 0;padding:16px;border:1px solid #e2ebe7;border-radius:16px}
   .membershipConfirmDetails strong{display:block;color:#193f34;font-size:15px;margin-top:5px}
   .membershipConfirmDetails small{font-size:11px;color:#5f7c72}
   .membershipConfirmActions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:24px}
   .membershipConfirmActions a{display:inline-flex;align-items:center;justify-content:center;
    padding:12px 19px;min-height:47px;text-decoration:none;border-radius:999px;
    border:1px solid #bdd6cb;background:#f4fcf7;color:#0b6950;font-weight:750}
   .membershipConfirmActions a:first-child{background:#0e7556;color:white}
   @media(max-width:450px){.membershipConfirmCard{padding:29px 18px;margin-top:46px}}
  `}</style>
 </main>;
}