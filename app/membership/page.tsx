import Link from "next/link";
import MembershipCheckoutPreview from "./MembershipCheckoutPreview";
import MembershipCommercialPreview from "./MembershipCommercialPreview";

export const metadata={title:"Membership options | 1Muslim.Live",description:"Explore Security Access, Unlocked and Pro membership options."};
export default function MembershipPage(){
 return <main className="membership2026">
  <header><Link href="/search" aria-label="Back to Search">←</Link><span>1Muslim<small>.Live</small></span><Link href="/auth" aria-label="Sign in">Sign in ↗</Link></header>
  <section className="membershipHero">
   <div className="membershipEyebrow">HUDHUD · 1MUSLIM</div>
   <h1>Choose your access</h1>
   <p>Membership for learning, belonging, and a stronger Ummah. Choose what works for you, or keep exploring for free.</p>
  </section>
  <MembershipCommercialPreview/>
  <MembershipCheckoutPreview/>
  <div className="membershipBillingTrust"><span aria-hidden="true">✓</span>
   Secure payment is processed by Stripe. Membership activates only after server-side verification.
  </div>
  <div className="membershipActions"><Link href="/search">Return to 1Muslim →</Link></div>
  <style>{`
  .membership2026{min-height:100dvh;padding:18px max(17px,calc((100vw - 1190px)/2)) 90px;background:radial-gradient(ellipse at 65% 4%,#d4efe8,#fff 62%);color:#15352f;font-family:system-ui,-apple-system,sans-serif}
  .membership2026 *{box-sizing:border-box}.membership2026 a{text-decoration:none;color:inherit}
  .membership2026 header{display:flex;align-items:center;justify-content:space-between;gap:15px;min-height:60px}
  .membership2026 header>a{padding:11px 17px;background:#ffffffc9;border:1px solid #d5dfdc;border-radius:999px;font-size:14px;font-weight:700}
  .membership2026 header>span{font-size:clamp(19px,4vw,25px);font-weight:850;letter-spacing:-.075em}
  .membership2026 header small{font-size:.62em;letter-spacing:-.02em;color:#bb9958}
  .membershipHero{text-align:center;max-width:800px;margin:48px auto 45px}
  .membershipEyebrow{font-size:12px;letter-spacing:.24em;font-weight:800;color:#538577}
  .membershipHero h1{font-size:clamp(38px,7.1vw,70px);line-height:1.06;letter-spacing:-.065em;margin:18px 0 23px}
  .membershipHero em{font-style:normal;color:#108169}
  .membershipHero p{font-size:clamp(15px,2.4vw,19px);line-height:1.65;color:#526e66}
  .membershipCards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:17px;margin:0 auto;max-width:1100px}
  .membershipCard{border:1px solid #cbded8;border-radius:25px;padding:32px 25px;background:linear-gradient(155deg,#ffffffeb,#def0ecad);box-shadow:0 15px 38px #1751431a;min-height:330px}
  .membershipCard.unlocked{background:linear-gradient(140deg,#135c57,#063a41);color:#f8fffd;transform:translateY(-10px);box-shadow:0 21px 42px #15695755;border-color:#72c9b2}
  .membershipCard.pro{background:linear-gradient(150deg,#293e48,#142b34);color:white;border-color:#dbb86b}
  .membershipEmblem{display:grid;place-items:center;width:54px;height:54px;border-radius:18px;background:#dbede8;color:#155c4f;font-size:30px}
  .membershipCard.unlocked .membershipEmblem,.membershipCard.pro .membershipEmblem{background:#ffffff27;color:#fff}
  .membershipCard h2{font-size:20px;margin:19px 0 12px}
  .membershipAmount{font-size:clamp(37px,5vw,50px);font-weight:850;letter-spacing:-.06em;margin:0}
  .membershipPeriod{font-size:13px;font-weight:700;opacity:.75}
  .membershipCard>p:last-child{font-size:14px;line-height:1.5;opacity:.8;margin-top:20px}
  .membershipChoose{margin-top:15px;padding:11px 19px;border:1px solid #bfd5d0;border-radius:999px;background:#ffffffde;color:#0c5349;font-weight:800;cursor:pointer;min-height:44px}
  .membershipCard.unlocked .membershipChoose,.membershipCard.pro .membershipChoose{background:#ffffffeb;color:#0c403d;border-color:#ffffff9a}
  .membershipSelected{outline:3px solid #62aa91;outline-offset:3px}
  .membershipSponsor,.membershipSummary{max-width:1100px;margin:27px auto 0;padding:25px;border:1px solid #cbded8;border-radius:22px;background:#ffffffdc}
  .membershipSponsor{display:flex;justify-content:space-between;gap:20px;align-items:center}
  .membershipSponsor h2{margin:8px 0;font-size:22px}.membershipSponsor p{margin:0;line-height:1.6;color:#45665f}
  .membershipSponsorCounter{display:flex;gap:14px;align-items:center;flex-shrink:0}.membershipSponsorCounter button{width:44px;height:44px;border-radius:50%;border:1px solid #afcfc4;background:#e5f3ed;color:#18594c;font-size:23px;cursor:pointer}.membershipSponsorCounter button:disabled{opacity:.45;cursor:default}.membershipSponsorCounter output{font-size:23px;font-weight:800;min-width:40px;text-align:center}
  .membershipSummary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}.membershipSummary>div{display:flex;flex-direction:column;gap:7px}.membershipSummary small{font-size:11px;letter-spacing:.1em;color:#527b6c;font-weight:800}.membershipSummary strong{font-size:21px}.membershipSummary span{font-size:13px;line-height:1.5;color:#59766c}.membershipSummaryTotal strong{font-size:31px;color:#0a644f}
  .membershipPreviewButton{grid-column:1/-1;min-height:50px;padding:14px;border:0;border-radius:999px;background:#11614f;color:white;font:inherit;font-weight:800;cursor:pointer}.membershipSummary>p{grid-column:1/-1;margin:0;color:#5a786e;line-height:1.5;font-size:13px}
  .membership2026 button:focus-visible{outline:3px solid #bb9254;outline-offset:4px}
  .membershipStatus{margin:30px auto 16px;max-width:900px;padding:23px 26px;border:1px solid #cbded8;border-radius:19px;background:#ffffffd7}
  .membershipStatus strong{font-size:17px}.membershipStatus p{color:#455d56;line-height:1.56;font-size:14px}
  .membershipActions{text-align:center;margin-top:28px}
  .membershipActions a{display:inline-block;background:#0a584b;color:white;padding:17px 30px;border-radius:999px;font-weight:800;box-shadow:0 9px 24px #0c674a52}
  .membership2026 a:focus-visible{outline:3px solid #bb9254;outline-offset:4px}
  @media(max-width:700px){.membershipSponsor{flex-direction:column;align-items:stretch}.membershipSponsorCounter{justify-content:center}.membershipSummary{grid-template-columns:1fr}.membership2026{padding:10px 16px 70px}.membershipHero{margin:35px auto 27px}.membershipCards{grid-template-columns:1fr;max-width:440px;gap:14px}.membershipCard,.membershipCard.unlocked{min-height:220px;transform:none;padding:23px}.membershipCard h2{margin:12px 0 5px}.membershipCard>p:last-child{margin-top:12px}.membershipStatus{padding:20px}.membershipHero h1{font-size:42px}}
  @media(prefers-reduced-motion:reduce){.membershipCard.unlocked{transform:none}}

/* Compact 1Muslim.Live checkout: full accessible flow, no giant sales cards. */
.membership2026{max-width:none;background:radial-gradient(ellipse at 92% 5%,#e2f8f2 0%,#fff 56%);padding-bottom:70px}
.membership2026 header,.membershipHero,.membershipMode,.membershipCards,.membershipHow,
.membershipSponsorHero,.membershipSponsor,.membershipSummary,.membershipBillingTrust{max-width:690px;margin-left:auto;margin-right:auto}
.membership2026 header{min-height:56px}
.membershipHero{text-align:left;margin-top:24px;margin-bottom:22px}
.membershipHero h1{margin:7px 0 9px;font-size:clamp(33px,6vw,48px)}
.membershipHero p{margin:0;font-size:15px;line-height:1.5}
.membershipMode{display:grid;grid-template-columns:1fr 1fr;gap:5px;border:1px solid #d6e5e0;background:#f4f7f6;border-radius:999px;padding:4px;margin-bottom:18px}
.membershipMode>button{border:0;background:transparent;color:#183f35;min-height:45px;border-radius:999px;font-size:14px;font-weight:750;cursor:pointer}
.membershipMode>button.active{background:linear-gradient(110deg,#128366,#08634e);color:white;box-shadow:0 4px 12px #165f4532}
.membershipMode>button:focus-visible{outline:3px solid #bb9254;outline-offset:3px}
.membershipCards{display:grid;grid-template-columns:1fr;gap:11px}
.membershipCard,.membershipCard.unlocked,.membershipCard.pro{
 display:grid;grid-template-columns:61px minmax(0,1fr) auto;gap:14px;align-items:center;
 min-height:0!important;transform:none!important;
 padding:17px 18px;border:1px solid #cbded8;border-radius:19px;
 background:linear-gradient(135deg,#fff,#f8fdfb);color:#15382e;
 box-shadow:0 7px 23px #1247310c
}
.membershipCard.unlocked{background:linear-gradient(125deg,#e6fbf1,#f5fffa);border-color:#92d9c0}
.membershipCard.pro{background:linear-gradient(115deg,#194f51,#0a3d43);border-color:#437e75;color:#fff}
.membershipCard.membershipSelected{outline:2px solid #289a75;outline-offset:1px;box-shadow:0 5px 18px #1675571f}
.membershipEmblem{display:grid;place-items:center;margin:0;width:57px;height:57px;border-radius:15px;
 background:#d9f3e6;color:#136047;font-size:28px}
.membershipCard.unlocked .membershipEmblem,.membershipCard.pro .membershipEmblem{background:#d4f4e733;color:#fff}
.membershipCard.unlocked .membershipEmblem{background:#187b64;color:#fff}
.membershipCardText{min-width:0}
.membershipCard h2{margin:0 0 4px;font-size:17px;line-height:1.2}
.membershipAmount{display:inline-block;font-size:29px;line-height:1.1;margin:0 6px 0 0}
.membershipPeriod{font-size:12px;line-height:1.3;opacity:.85}
.membershipCardDescription,.membershipCard>p:last-child{margin:6px 0 0!important;font-size:12px;line-height:1.45;opacity:.85}
.membershipChoose,.membershipCard.unlocked .membershipChoose,.membershipCard.pro .membershipChoose{
 margin:0;padding:9px 11px;min-height:40px;border:1px solid #afd6c7;border-radius:999px;
 background:#e9f8f1;color:#135c45;font-size:12px;white-space:nowrap;box-shadow:none}
.membershipCard.pro .membershipChoose{background:#f7fffb}
.membershipHow{margin-top:14px;padding:15px 18px;background:white;border:1px solid #d7e7e1;border-radius:18px}
.membershipHow>strong{font-size:16px}
.membershipHow>div{display:flex;align-items:center;justify-content:space-between;gap:5px;margin-top:9px;color:#225b49;font-size:12px;font-weight:650}
.membershipHow b{font-size:18px;color:#649889}
.membershipSponsorHero{margin-top:12px;padding:25px 21px;background:#ecfaf3;border:1px solid #c3e4d7;border-radius:20px;text-align:center}
.membershipSponsorMark{display:grid;place-items:center;margin:0 auto 10px;width:54px;height:54px;border-radius:50%;background:#d6f5e5;color:#116149;font-size:25px}
.membershipSponsorHero h2{font-size:21px;margin:0 0 7px}
.membershipSponsorHero p{font-size:14px;line-height:1.5;color:#527166;margin:0}
.membershipSponsor{display:flex;align-items:center;gap:15px;padding:16px 18px;margin-top:14px;border-radius:19px}
.membershipSponsor h2{font-size:17px;margin:5px 0}
.membershipSponsor p{font-size:12px;line-height:1.45}
.membershipSponsorCounter{gap:9px}
.membershipSponsorCounter button{width:39px;height:39px}
.membershipSponsorCounter output{font-size:18px;min-width:25px}
.membershipSummary{display:flex;flex-direction:column;gap:12px;padding:20px;margin-top:14px;border-radius:20px}
.membershipSummary h2{font-size:18px;margin:0}
.membershipSummary>div{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:15px;font-size:14px}
.membershipSummary>div strong{font-size:16px;text-align:right}
.membershipSummary>div.membershipTotal{background:#e4f8ed;border-radius:12px;padding:12px 15px}
.membershipSummary>div.membershipTotal strong{font-size:27px;color:#0c6b4e}
.membershipRenewal{font-weight:630;color:#456e61!important}
.membershipPreviewButton{width:100%;min-height:55px;padding:13px 15px;font-size:16px;margin:0;grid-column:auto;box-shadow:0 8px 22px #126c4d22}
.membershipPreviewButton:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.membershipSummary>p{display:block;margin:0;color:#5d756d;font-size:12px;line-height:1.5;grid-column:auto}
.membershipSummary .membershipCheckoutUnavailable{color:#914c24}
.membershipSummary .membershipError{color:#a02222;font-weight:700;background:#fff5f3;border:1px solid #efb8ae;border-radius:11px;padding:10px}
.membershipManage{font-size:13px;color:#0a7055!important;text-decoration:underline!important}
.membershipBillingTrust{display:flex;justify-content:center;gap:7px;text-align:center;margin-top:17px;color:#45655d;font-size:12px;line-height:1.5}
.membershipBillingTrust span{color:#0e8768}
.membershipActions{margin-top:24px}
@media(max-width:700px){
 .membership2026{padding:10px 15px 72px}
 .membershipHero{margin:15px auto 20px}.membershipHero h1{font-size:35px}
 .membershipCards{max-width:none;gap:10px}
 .membershipCard,.membershipCard.unlocked,.membershipCard.pro{grid-template-columns:47px minmax(0,1fr) 67px;gap:10px;padding:13px 10px}
 .membershipEmblem{width:46px;height:46px;border-radius:12px;font-size:22px}
 .membershipCard h2{font-size:16px}
 .membershipAmount{font-size:25px}
 .membershipPeriod{font-size:11px}
 .membershipCardDescription{font-size:11px!important;line-height:1.35}
 .membershipChoose{font-size:11px;padding:8px 6px}
 .membershipSponsor{flex-direction:row;align-items:center;padding:14px 12px;gap:8px}
 .membershipSponsorCounter{gap:5px}.membershipSponsorCounter button{width:36px;height:36px}
 .membershipSponsorCounter output{font-size:17px;min-width:20px}
 .membershipHow{padding:13px}
 .membershipSummary{padding:17px}
}
@media(max-width:355px){
 .membershipCard,.membershipCard.unlocked,.membershipCard.pro{grid-template-columns:38px minmax(0,1fr) 58px;gap:7px}
 .membershipEmblem{width:37px;height:37px}.membershipPeriod{display:block}
 .membershipCard h2{font-size:14px}
 .membershipChoose{font-size:10px}
 .membershipSponsor{flex-direction:column;align-items:stretch}
 .membershipSponsorCounter{justify-content:center}
}
@media(prefers-reduced-motion:reduce){.membershipMode>button{transition:none}}
  `}</style>
 </main>;
}
