export function hudHudQuranAnalyticsIntent(text:string):boolean {
 const asksAboutQuran=/\bqur(?:['’]?an|anic)\b/i.test(text);
 const asksForAnalytics=/\b(?:analytics?|statistics?|stats|journey|progress|reading rhythm|reading history|reading activity|chapters explored|chapter exploration)\b/i.test(text);
 return asksAboutQuran&&asksForAnalytics;
}
