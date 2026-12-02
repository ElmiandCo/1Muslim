import Link from "next/link";
import MembershipCheckoutPreview from "./MembershipCheckoutPreview";

export const metadata={title:"Membership options | 1Muslim.Live",description:"Explore Security Access, Unlocked and Pro membership options."};
export default function MembershipPage(){
 return <main className="membership2026">
  <header><Link href="/search" aria-label="Back to Search">←</Link><span>1Muslim<small>.Live</small></span><Link href="/auth" aria-label="Sign in">Sign in ↗</Link></header>
  <section className="membershipHero">
   <div className="membershipEyebrow">HUDHUD · 1MUSLIM</div>
   <h1>One community.<br/><em>More ways to explore.</em></h1>
   <p>Our membership options are designed for the community. You can continue to browse and search without buying a membership.</p>
  </section>
  <MembershipCheckoutPreview/>
  <div className="membershipStatus" role="status">
   <strong>Secure checkout is being updated.</strong>
   <p>The selected plans and sponsorships are a preview only. The final Stripe payment step is not enabled; selecting a plan does not charge anyone or activate membership.</p>
   <p>You can return to 1Muslim at any time without purchasing a membership. Existing verified Unlocked members are recognized automatically.</p>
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
  `}</style>
 </main>;
}
