/** Hand-checked HTTPS Unsplash originals (HTTP 200, Dec 5 2026).
 * Calming public atmosphere only. Personal speech/photo search is separate.
 * The large idle stage never uses generated faces or private media. */
const photo=(title,id,slug,topic)=>({
 title,topic,source:"Unsplash",
 imageUrl:"https://images.unsplash.com/"+id+"?auto=format&fit=crop&w=1600&q=86",
 pageUrl:"https://unsplash.com/s/photos/"+slug
});
export const HUDHUD_AESTHETIC_STILLS=Object.freeze([
 photo("Mist over evergreen mountains","photo-1470071459604-3b5ec3a7fe05","misty-mountains","Nature"),
 photo("Golden sunrise","photo-1470252649378-9c29740c9fa8","sunrise","Nature"),
 photo("Deep green forest","photo-1441974231531-c6227db76b6e","forest","Nature"),
 photo("Still mountain lake","photo-1501785888041-af3ef285b470","mountain-lake","Nature"),
 photo("Gentle waterfall","photo-1433086966358-54859d0ed716","waterfall","Nature"),
 photo("Stars above the peaks","photo-1519681393784-d120267933ba","starry-mountains","Astronomy"),
 photo("The night sky","photo-1419242902214-272b3f66ee7a","stars","Astronomy"),
 photo("Sunlight through the trees","photo-1447752875215-b2761acb3c5d","forest-sunlight","Nature"),
 photo("Rolling green hills","photo-1501854140801-50d01698950b","green-landscape","Nature"),
 photo("Soft grassland","photo-1472214103451-9374bd1c798e","green-hills","Nature"),
 photo("Blue ocean horizon","photo-1518837695005-2083093ee35b","ocean-horizon","Nature"),
 photo("Ocean waves","photo-1500375592092-40eb2168fd21","ocean-waves","Nature"),
 photo("Spring wildflowers","photo-1465146344425-f00d5f5c8f07","wildflowers","Nature"),
 photo("Woodland canopy","photo-1511497584788-876760111969","forest-canopy","Nature"),
 photo("Soft pastel garden","photo-1499002238440-d264edd596ec","spring-garden","Nature"),
 photo("Wide open valley","photo-1500534623283-312aade485b7","landscape-valley","Nature"),
 photo("Flowers in soft light","photo-1457089328109-e5d9bd499191","garden-flowers","Nature"),
 photo("Peaceful Japanese gardens","photo-1480796927426-f609979314bd","japanese-garden","Culture"),
 photo("Quiet river and deer","photo-1472396961693-142e6e269027","wild-deer","Wildlife"),
 photo("Northern lights","photo-1531366936337-7c912a4589a7","northern-lights","Astronomy"),
 photo("Warm desert dunes","photo-1509316785289-025f5b846b35","desert-dunes","Nature"),
 photo("Woodland morning","photo-1448375240586-882707db888b","quiet-forest","Nature"),
 photo("Peaceful snowy landscape","photo-1458668383970-8ddd3927deed","mountain-landscape","Nature"),
]);
