// Display recommendations only. The authenticated server still owns payment eligibility.
export function membershipPlanState(member,tier){
 if(!member)return "available";
 const active=member.unlocked===true;
 if(tier==="security")return member.securityAccess===true||active?"included":"available";
 if(!active)return "available";
 return member.plan===tier?"current":"manage";
}
export function selectMembershipPlan(member,requested){
 if(requested==="security"||requested==="unlocked"||requested==="pro")return requested;
 if(member?.unlocked===true){
  return member.plan==="pro"?"pro":"unlocked";
 }
 if(member)return member.securityAccess===true?"unlocked":"security";
 return "unlocked";
}
