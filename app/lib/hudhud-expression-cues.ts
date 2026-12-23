/**
 * HudHud's tiny, optional EXPRESSIVE accent for narrated presentation scenes.
 *
 * These are deliberately NOT classifications of the user, truth claims,
 * scripture or diagnostic sentiment. They do not cause TTS, external search,
 * new slides, network requests or persisted personal observations.
 * Documentary/source-backed subject photos always retain priority.
 */
export type HudHudExpressionKind="heart"|"smile"|"wonder"|"gentle"|"quiet";
export type HudHudExpressionCue={
 kind:HudHudExpressionKind;
 symbol:string;
 label:string;
 /** At most one decorative accent in this scene. */
 durationMs:number;
 /** Presenter should avoid repeating this accent in adjacent scenes. */
 minimumGapMs:number;
 role:"decorative";
};
export type HudHudExpressionContext={
 /** Only the current user's explicit in-request words; never saved. */
 latestUserWords?:string;
 /** A user preference for text-only/no visual decoration. */
 noVisuals?:boolean;
 /** Exact verified Qur'an / hadith or sensitive religious evidence on screen. */
 religiousEvidence?:boolean;
 /** Suppress a flourish when narration is paused, interrupted or offscreen. */
 speaking?:boolean;
 /** Do not overlay photographs, citations or controls being interacted with. */
 userInteracting?:boolean;
};

const CUES:Readonly<Record<HudHudExpressionKind,HudHudExpressionCue>>={
 heart:{kind:"heart",symbol:"♥",label:"A little warmth",durationMs:2200,minimumGapMs:10000,role:"decorative"},
 smile:{kind:"smile",symbol:"☺",label:"A playful moment",durationMs:1900,minimumGapMs:12000,role:"decorative"},
 wonder:{kind:"wonder",symbol:"✦",label:"A moment of wonder",durationMs:2100,minimumGapMs:11000,role:"decorative"},
 gentle:{kind:"gentle",symbol:"○",label:"Speaking gently",durationMs:1800,minimumGapMs:12000,role:"decorative"},
 quiet:{kind:"quiet",symbol:"◡",label:"Keeping it calm",durationMs:1800,minimumGapMs:12000,role:"decorative"}
};
export const HUDHUD_EXPRESSION_CUES=CUES;

/** Never depict someone's presumed attitude, ethnicity, disability, religion,
 * medical state or private feelings; neither model guesses nor accidental
 * ASR fragments justify treating a person as 'rude'. No jokes around serious
 * harm, Scripture, conflict or first-hand grief.
 */
const SERIOUS=/\b(?:death|died|killed|suicide|self.harm|abuse|assault|rape|war|bombing|terrorism|genocide|mourning|grief|funeral|tragedy|disaster|earthquake|famine|emergency|diagnosis|cancer|victim|fatalities|hostages?|atrocity|election|ethnic cleansing)\b/i;
const SACRED=/\b(?:qur['’]?an|quran|ayah|ayat|surah|hadith|sahih|prophet|rasulullah|revelation|shahada|sunnah|salah|allah)\b/i;
const LOVE=/\b(?:with love|show (?:some )?love|i appreciate you|thank you so much|so proud|a heartfelt|loving gesture|heartwarming|wonderful kindness|care and compassion)\b/i;
const PLAYFUL=/\b(?:fun fact|here'?s a joke|just kidding|that'?s funny|that is funny|hilarious|silly (?:fact|story)|what a funny)\b/i;
const WONDER=/\b(?:remarkable discovery|incredible discovery|what an amazing|isn'?t that amazing|truly fascinating|astonishing fact|awe inspiring)\b/i;
const LOWER_VOLUME=/\b(?:too loud|lower (?:your|the) volume|turn (?:it|your voice) down|stop yelling|speak more quietly|quiet down|you'?re yelling)\b/i;
const DISTRESS=/\b(?:shut up|stop talking|you'?re annoying|you are annoying|leave me alone|please stop|i'?m frustrated|i am frustrated)\b/i;

/** Exactly one small scene cue, only on explicit supported language.
 * Missing or uncertain meaning -> no cue, rather than invented emotions.
 */
export function planHudHudExpressionCue(narration:string,context:HudHudExpressionContext={}):HudHudExpressionCue|null{
 if(context.noVisuals||context.religiousEvidence||context.speaking===false||context.userInteracting)return null;
 const said=narration.trim().slice(0,900);
 const user=(context.latestUserWords||"").trim().slice(0,380);
 if(!said&&!user)return null;
 // The USER'S topic also gates flourishes: a reply may omit "war" or
 // "Qur'an" while still discussing one. These words stay in memory only.
 if(SERIOUS.test(said)||SACRED.test(said)||SERIOUS.test(user)||SACRED.test(user))return null;
 // Explicit complaints get only a calm nonjudgmental accent. Lowering audio
 // itself belongs to a separately consented voice setting, not this cue.
 if(LOWER_VOLUME.test(user))return CUES.quiet;
 if(DISTRESS.test(user))return CUES.gentle;
 if(LOVE.test(said))return CUES.heart;
 if(PLAYFUL.test(said))return CUES.smile;
 if(WONDER.test(said))return CUES.wonder;
 return null;
}

/** Suppress repeat flashes even if a presenter sends rapid scene updates.
 * A display controller can pass its LAST cue timestamp; the planner never
 * stores conversation state or reaches into user/browser private data.
 */
export function shouldShowHudHudExpressionCue(cue:HudHudExpressionCue|null,nowMs:number,lastShownMs:number):boolean{
 return Boolean(cue&&Number.isFinite(nowMs)&&Number.isFinite(lastShownMs)&&
  nowMs-lastShownMs>=cue.minimumGapMs);
}
