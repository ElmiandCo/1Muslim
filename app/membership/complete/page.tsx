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
   .membershipWelcome{margin:22px 0 0;padding:18px;border:1px solid #d6e7e0;border-radius:20px;background:linear-gradient(140deg,#f0fbf6,#fff 75%);text-align:left}
   .membershipWelcomeHeader{display:flex;align-items:center;gap:12px}
   .membershipWelcomeHeader strong{display:block;font-size:17px;letter-spacing:-.03em;color:#164b3e}
   .membershipWelcomeHeader small{display:block;margin-top:3px;color:#58766b;font-size:12px}
   .membershipWelcomeOrb{width:48px;height:48px;flex:0 0 48px;display:flex;align-items:center;justify-content:center;gap:3px;background:#157a5e;border-radius:50%;box-shadow:0 5px 16px #157a5e24}
   .membershipWelcomeOrb i{width:3px;height:14px;border-radius:3px;background:#fff;transform-origin:center}
   .membershipWelcomeOrb i:nth-child(2),.membershipWelcomeOrb i:nth-child(4){height:21px}
   .membershipWelcomeOrb i:nth-child(3){height:29px}
   .membershipWelcomeOrb[data-playing=true] i{animation:membershipWelcomeWave .85s ease-in-out infinite alternate}
   .membershipWelcomeOrb i:nth-child(2){animation-delay:.16s}.membershipWelcomeOrb i:nth-child(3){animation-delay:.32s}.membershipWelcomeOrb i:nth-child(4){animation-delay:.24s}
   @keyframes membershipWelcomeWave{from{transform:scaleY(.42)}to{transform:scaleY(1.1)}}
   .membershipWelcomeButton{margin-left:auto;border:1px solid #acd1c1;color:#11654d;background:white;min-height:44px;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;font-weight:750;cursor:pointer;white-space:nowrap}
   .membershipWelcomeButton:focus-visible{outline:3px solid #157a5e;outline-offset:3px}
   .membershipConfirmCard .membershipWelcomeSpeech{font-size:14px;line-height:1.65;color:#365c4f;margin:15px 0 9px}
   .membershipWelcomeStatus{display:block;color:#58766b;font-size:11px}
   @media(prefers-reduced-motion:reduce){.membershipWelcomeOrb[data-playing=true] i{animation:none}}
   @media(max-width:450px){.membershipConfirmCard{padding:29px 18px;margin-top:46px}.membershipWelcome{padding:14px}.membershipWelcomeHeader{gap:9px}}
  `}</style>
 </main>;
}