import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chooseHudHudThinkingAck,hudHudThoughtfulQuestion} from "../app/lib/hudhud-conversation-flow.ts";
import {hudHudExplicitStyle,hudHudPresentationTone,hudHudRevisionIntent,hudHudQuestionXpTier,hudHudBackchannelCue} from "../app/lib/hudhud-interaction-intelligence.ts";

const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("HudHud gives rare thoughtful acknowledgments, not constant praise",()=>{
 assert.equal(hudHudThoughtfulQuestion("Hello"),false);
 assert.equal(hudHudThoughtfulQuestion("Can you please show me a photograph of a cat?"),false);
 assert.equal(hudHudThoughtfulQuestion("Why does the evidence change when we also consider the second witness?"),true);
 assert.match(chooseHudHudThinkingAck("Why does the evidence change when we also consider the second witness?",1),/Good question/);
 assert.equal(chooseHudHudThinkingAck("What does the Quran say?",0),"Bismillah.");
});

test("default premium voice avoids device speech and silently hands off scenes",()=>{
 const audio=read("app/lib/hudhud-ai-voice-player.ts");
 const full=read("app/hudhud/page.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(audio,/allowNativeFallback!==true/);
 assert.match(audio,/let lead=0\.16;/);
 assert.match(audio,/events\?\.onOutput&&ctx.state==="running"&&ctx.getOutputTimestamp/);
 assert.match(audio,/age>=0&&age<100\)lead=\.045;/);
 assert.match(audio,/nextAt=ctx\.currentTime\+lead/);
 assert.match(audio,/if\(peak>0&&onOutput\)/);
 assert.match(audio,/playExcitedChirp/);
 assert.doesNotMatch(full,/await player\.playTransitionWhoosh\(\)/);
 assert.doesNotMatch(home,/await player\.playTransitionWhoosh\(\)/);
 assert.doesNotMatch(full,/\.playExcitedChirp\(\)/);
 assert.match(full,/chooseHudHudThinkingAck\(message/);
 assert.doesNotMatch(home,/\.playExcitedChirp\(\)/);
 assert.match(home,/rec\.interimResults=true/);
});

test("research correction guidance keeps existing evidence and adab",()=>{
 const server=read("app/api/discover/ask/route.ts");
 assert.match(server,/Research follow-ups:/);
 assert.match(server,/preserve valid earlier evidence/);
 assert.match(server,/Respectful Islamic personality/);
 assert.match(server,/never assert you are human/);
});

test("membership checkout redirects to trusted Stripe only after authenticated server validation",()=>{
 const page=read("app/membership/page.tsx");
 const ui=read("app/membership/MembershipCheckoutPreview.tsx");
 const api=read("app/api/membership/checkout/route.ts");
 assert.match(page,/<MembershipCheckoutPreview\/>/);
 assert.match(ui,/\$10\.99\/month/);
 assert.match(ui,/\$100/);
 assert.match(read("app/membership/sponsor/SponsorProduct.tsx"),/data.amountCents!==count\*100/);
 assert.match(ui,/validStripeCheckout\(result\.url\)/);
 assert.match(ui,/window\.location\.assign\(result\.url\)/);
 assert.match(api,/session\.amount_total!==expected/);
 assert.doesNotMatch(ui,/STRIPE_SECRET_KEY|checkout\.sessions\.create/);
});

test("naturally adapt tone only from explicit preference and contextual topics",()=>{
 assert.equal(hudHudPresentationTone("Explain a Quran verse"),"spiritual");
 assert.equal(hudHudPresentationTone("Why is this evidence different?"),"reflective");
 assert.equal(hudHudExplicitStyle("HudHud, set your style to playful"),"playful");
 assert.equal(hudHudExplicitStyle("HudHud, talk professionally"),"professional");
 assert.equal(hudHudExplicitStyle("Hey girl what's up"),null,"casual speech cannot silently rewrite member memory");
 assert.equal(hudHudRevisionIntent("also consider this new factor"),true);
 assert.equal(hudHudRevisionIntent("Wait, actually correct that date"),true);
 assert.equal(hudHudRevisionIntent("why is the sky blue"),false);
 const context=read("app/api/hudhud/context/route.ts");
 assert.match(context,/action==="set-style"/);
 assert.match(context,/answer_preferences:next/);
 assert.match(context,/db\.auth\.getUser\(\)/);
});

test("thoughtful XP rubric is bounded and stronger questions earn higher tier",()=>{
 assert.equal(hudHudQuestionXpTier("What is a cat?"),0);
 assert.equal(hudHudQuestionXpTier("Why does the evidence change when we also consider the second witness and what about this source?"),5000);
 assert.equal(hudHudQuestionXpTier("Why does the evidence change when we compare both witnesses and their sources, but also consider another historical scenario? What differences should we analyze if these assumptions contradict each other?"),10000);
 assert.equal(hudHudQuestionXpTier("How can I share a password with someone using the evidence from this example and context?"),0);
 assert.equal(hudHudBackchannelCue(20,7000,1000,10000),"mm-hmm");
 assert.equal(hudHudBackchannelCue(4,10000,0,20000),null);
 const migration=read("supabase/migrations/20261201090000_hudhud_thoughtful_question_xp.sql");
 assert.match(migration,/enable row level security/);
 assert.match(migration,/grant execute on function public\.award_hudhud_thoughtful_question_xp\(uuid,text,integer\) to service_role/);
 assert.match(migration,/unique \(user_id,awarded_on,question_sha256\)/);
 assert.match(migration,/>=3/);
 const server=read("app/api/discover/ask/route.ts");
 assert.match(server,/p_member:auth\.userId/);
 assert.match(server,/p_amount:xpCandidate/);
 assert.match(server,/if\(!xpError&&row&&Number\(row\.awarded\)===xpCandidate/);
});
test("rewards are animated only for signed, server-approved completed answers",()=>{
 const reward=read("app/components/HudHudAmbientReward.tsx");
 const client=read("app/lib/hudhud-answer-moment.ts");
 const full=read("app/hudhud/page.tsx");
 const home=read("app/profile/ProfileImmersiveStage.tsx");
 const overlay=read("app/components/hudhud-ambient-reward.css");
 assert.match(client,/xp\.awarded!==5000&&xp\.awarded!==10000/);
 assert.match(client,/1muslim:xp-awarded/);
 assert.match(full,/announceHudHudAnswerMoment\(data,message\)/);
 assert.match(home,/announceHudHudAnswerMoment\(ai,q\)/);
 assert.match(reward,/hudhudRewardSparks/);
 assert.match(reward,/Reduce visual effects/);
 assert.match(overlay,/prefers-reduced-motion:reduce/);
 assert.match(overlay,/forced-colors:active/);
});
test("barge-in listens during narration and filters matching TTS echoes",()=>{
 const hook=read("app/lib/use-hudhud-barge-in.ts");
 const full=read("app/hudhud/page.tsx");
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(hook,/hudHudSoundsLikeOwnVoice/);
 assert.match(hook,/hudHudValidBargeIn/);
 assert.match(hook,/if\(!enabled\)/);
 assert.match(hook,/visibilitychange/);
 assert.match(full,/useHudHudBargeIn\(/);
 assert.match(full,/micAccess==="granted"/);
 assert.match(home,/useHudHudBargeIn\(/);
 assert.match(home,/micPermission==="granted"/);
 assert.match(home,/setRevisionPending\(revising\)/);
});
