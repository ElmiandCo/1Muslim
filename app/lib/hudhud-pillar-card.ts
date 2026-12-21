/** In-memory educational media fallback for the Five Pillars.
 * This is typography, NOT a sourced historical picture, and is never used
 * to illustrate people, sacred events or details that were not verified.
 */
export type HudHudPillarCard={
 title:string;subtitle:string;sequence:string;context:string
};
const NO_VISUAL=/\b(?:no\s+(?:images?|pictures?|photos?)|without\s+(?:images?|pictures?|photos?)|text[- ]only|just\s+text)\b/i;
const SENSITIVE=/\b(?:my\s+(?:private|medical|account|password)|password|secret|confidential|medical\s+records?|credit\s+card|bank\s+account)\b/i;
const ISLAMIC_LESSON=/\b(?:(?:five|5)\s+pillars?|pillars?\s+of\s+islam|shahad(?:a|ah)|zakah|zakat|zakaat|sawm|hajj|salah\s*\(?prayer|salat\s*\(?prayer)\b/i;
const CARDS:readonly {pattern:RegExp;item:HudHudPillarCard}[]=[
 {pattern:/\b(?:shahad(?:a|ah)|testimony\s+of\s+faith|declaration\s+of\s+faith)\b/i,
  item:{title:"Shahada",subtitle:"Declaration of Faith",sequence:"01 / 05",context:"The Five Pillars of Islam"}},
 {pattern:/\b(?:salah\s*\(?prayer|salat\s*\(?prayer|five\s+daily\s+prayers?)\b/i,
  item:{title:"Salah",subtitle:"Daily Prayer",sequence:"02 / 05",context:"The Five Pillars of Islam"}},
 {pattern:/\b(?:zakah|zakat|zakaat)\b/i,
  item:{title:"Zakat",subtitle:"Obligatory Charity",sequence:"03 / 05",context:"The Five Pillars of Islam"}},
 {pattern:/\b(?:sawm|saum|fasting\s+(?:in\s+)?ramadan|ramadan\s+fast)\b/i,
  item:{title:"Sawm",subtitle:"Fasting in Ramadan",sequence:"04 / 05",context:"The Five Pillars of Islam"}},
 {pattern:/\b(?:hajj|pilgrimage\s+to\s+(?:mecca|makkah))\b/i,
  item:{title:"Hajj",subtitle:"Pilgrimage to Makkah",sequence:"05 / 05",context:"The Five Pillars of Islam"}}
];
/** Shows a legible subject-card when licensed source imagery is unavailable.
 * The current spoken passage outranks the overall question: a lesson about
 * all five pillars must switch from Shahada to Hajj as narration progresses.
 */
export function hudHudPillarCard(question:string,passage:string):HudHudPillarCard|null{
 if(!question||NO_VISUAL.test(question)||SENSITIVE.test(question)||
  !ISLAMIC_LESSON.test(question))return null;
 const specific=CARDS.find(card=>card.pattern.test(passage));
 if(specific)return specific.item;
 const fromQuestion=CARDS.find(card=>card.pattern.test(question));
 if(fromQuestion)return fromQuestion.item;
 return {title:"Five Pillars",subtitle:"Foundations of Muslim Worship",
  sequence:"ISLAM",context:"A guided introduction"};
}
