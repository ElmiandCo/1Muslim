// This is a progress model, not an identity or badge-granting authority.
type ProfileFields={display_name?:string|null;username?:string|null;bio?:string|null;shahada_verified_at?:string|null};
type ContactFields={email?:string|null;email_confirmed_at?:string|null;phone?:string|null;phone_confirmed_at?:string|null};
export type ProfileVerificationItem={id:"name"|"handle"|"bio"|"contact"|"shahada";label:string;complete:boolean};
export function profileVerificationChecklist(profile:ProfileFields,account:ContactFields):ProfileVerificationItem[]{
 const present=(value:string|null|undefined)=>Boolean(value?.trim());
 return [
  {id:"name",label:"Profile display name",complete:present(profile.display_name)},
  {id:"handle",label:"1Muslim ID",complete:present(profile.username)},
  {id:"bio",label:"Profile introduction",complete:present(profile.bio)},
  {id:"contact",label:"Confirmed account email or phone",complete:Boolean((account.email&&account.email_confirmed_at)||(account.phone&&account.phone_confirmed_at))},
  {id:"shahada",label:"Shahada declaration",complete:present(profile.shahada_verified_at)},
 ];
}
