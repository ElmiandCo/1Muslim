export function membershipWelcome(plan,status,sponsorCount=0){
 if(status!=="paid")return null;
 switch(plan){
  case "security":return "As-salamu alaykum, and congratulations! Welcome to the One Muslim family. Alhamdulillah, your Lifetime Security Access is now active. Your One Muslim ID is yours for life, with no recurring payment for Security Access. You now have a total allowance of 150 HudHud responses, including your previous usage. Explore, learn, and connect with your community. I'm HudHud, and I'm here with you. Welcome to One Muslim.";
  case "unlocked":return "As-salamu alaykum, and congratulations! Your HudHud Unlocked membership is now active. Your lifetime Security Access is included, and you have unlimited personal HudHud responses while your subscription stays active, subject to our service safety limits. Thank you for joining One Muslim. I'm HudHud, and I'm here with you.";
  case "pro":return "As-salamu alaykum, and congratulations! Your annual HudHud Pro membership is now active. Your lifetime Security Access is included, and you have unlimited personal HudHud responses while your subscription stays active, subject to our service safety limits. Thank you for supporting One Muslim. I'm HudHud, and I'm here with you.";
  case "sponsor":{const n=Number.isSafeInteger(sponsorCount)&&sponsorCount>=1&&sponsorCount<=100?sponsorCount:0;return n?"Jazak Allahu khayran. Thank you for funding "+n+" lifetime Security Access "+(n===1?"place":"places")+" for our community. May Allah reward your generosity. I'm HudHud, and thank you for supporting One Muslim.":null}
  default:return null;
 }
}
