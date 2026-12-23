export type MembershipTier="security"|"unlocked"|"pro";
export type MembershipPlanState="available"|"included"|"current"|"manage";
export type MembershipEntitlements={unlocked?:boolean;securityAccess?:boolean;plan?:string|null};
export function membershipPlanState(member:MembershipEntitlements|null|undefined,tier:MembershipTier):MembershipPlanState;
export function selectMembershipPlan(member:MembershipEntitlements|null|undefined,requested:string|null|undefined):MembershipTier;
