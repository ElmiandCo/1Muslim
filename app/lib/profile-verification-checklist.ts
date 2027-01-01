// This is a progress model, not an identity or badge-granting authority.
type ProfileFields={display_name?:string|null;username?:string|null;bio?:string|null;shahada_verified_at?:string|null};
export const HUDHUD_TRAINING_LESSON_IDS=["ask","quran","next","messages","watch","profile","discovery"] as const;
export type HudHudTrainingLesson=typeof HUDHUD_TRAINING_LESSON_IDS[number];
export function completedHudHudTrainingLessons(metadata:unknown):HudHudTrainingLesson[]{
 const value=metadata&&typeof metadata==="object"&&"hudhud_training_v1" in metadata?metadata.hudhud_training_v1:null;
 return Array.isArray(value)?HUDHUD_TRAINING_LESSON_IDS.filter(id=>value.includes(id)):[];
}
type ContactFields={user_metadata?:unknown;email?:string|null;email_confirmed_at?:string|null;phone?:string|null;phone_confirmed_at?:string|null};
export type ProfileVerificationItem={id:"name"|"handle"|"bio"|"contact"|"shahada"|"hudhud-training";label:string;complete:boolean};
export function profileVerificationChecklist(profile:ProfileFields,account:ContactFields):ProfileVerificationItem[]{
 const present=(value:string|null|undefined)=>Boolean(value?.trim());
 return [
  {id:"name",label:"Profile display name",complete:present(profile.display_name)},
  {id:"handle",label:"1Muslim ID",complete:present(profile.username)},
  {id:"bio",label:"Profile introduction",complete:present(profile.bio)},
  {id:"contact",label:"Confirmed account email or phone",complete:Boolean((account.email&&account.email_confirmed_at)||(account.phone&&account.phone_confirmed_at))},
  {id:"shahada",label:"Shahada declaration",complete:present(profile.shahada_verified_at)},
  {id:"hudhud-training",label:"HudHud training",complete:completedHudHudTrainingLessons(account.user_metadata).length===HUDHUD_TRAINING_LESSON_IDS.length},
 ];
}
