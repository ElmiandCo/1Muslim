import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudShoppingIntent as shop,relevantListing} from "../app/lib/hudhud-shopping-intent.ts";
import {chooseShopListingImage,merchantProducts,productLink,productPreview,SHOP_CARD_IMAGE_WIDTH,SHOP_MIN_IMAGE_SIDE} from "../lib/server/hudhud-merchant-search.ts";

test("new physical categories preserve canonical intent, modifiers and budgets",()=>{
 for(const [request,subject] of [
  ["show me a wooden Quran stand","wooden Quran stand"],
  ["buy a rehal","Quran stand"],
  ["find me prayer beads","prayer beads"],
  ["shop for black tasbeeh under $20","black prayer beads under $20"],
  ["show me a prayer dress in green","green prayer clothing"],
  ["show me Islamic learning toys","Islamic learning"],
  ["find me Arabic flashcards","arabic Islamic learning"],
  ["show me Eid gift sets","eid Islamic gift"],
  ["buy Islamic gifts up to $40","Islamic gift up to $40"],
  ["show me children's prayer mats","kids prayer mat"],
  ["find me interactive salah mats for kids","interactive kids prayer mat"],
  ["buy a janamaz","prayer mat"]
 ]){
  assert.equal(shop(request),subject,request);
  assert.equal(shop("shop for "+subject),subject,subject+" round trip");
 }
});

test("expanded categories keep educational, private, cancelled and pure-photo requests out of Shop",()=>{
 for(const request of [
  "show me Islamic learning","explain prayer beads","read Quran",
  "show me images of Quran stands","show me pictures of prayer mats",
  "never buy Islamic gifts","find a prayer dress for Fatima",
  "shop for my child's Islamic toys","shop for prayer beads at me@example.org",
  "buy prayer beads under £20","buy prayer beads under -10",
  "show me toys","find me flashcards","show me games"
 ])assert.equal(shop(request),null,request);
});

test("category matching distinguishes accessories, physical learning products and digital downloads",()=>{
 for(const [title,subject] of [
  ["Islamic Adjustable Quran Stand Rahle","Quran stand"],
  ["Islamic Tesbih Acrylic Prayer Beads - Black","black prayer beads"],
  ["Women's Two Piece Prayer Dress - Green","green prayer clothing"],
  ["Sultan Game","Islamic learning"],
  ["The Box of Manners","Islamic learning"],
  ["Ramadan Activity Book (Little Kids)","kids Islamic learning"],
  ["Arabic Alphabet Flashcards","arabic Islamic learning"],
  ["Islamic Quran & Prayer Rug Gift Set","Islamic gift"]
 ])assert.equal(relevantListing(title,subject),true,title);
 for(const [title,subject] of [
  ["Arabic Quran Hardcover","Quran stand"],
  ["Quran Stand Rahle","Quran"],
  ["Hijab Magnets","hijab"],
  ["Sultan Game Digital Download","Islamic learning"],
  ["Toy Racing Car","Islamic learning"],
  ["Ramadan Activity Book Instant Download","Islamic learning"],
  ["Mystery Box Islamic Gifts","Islamic gift"],
  ["Gift Card Islamic Books","Islamic gift"],
  ["Prayer Beads - Red","black prayer beads"]
 ])assert.equal(relevantListing(title,subject),false,title);
});

function page(url,title,{price="18.00",currency="USD",stock="InStock",image=true,offer=true}={}){
 const host=new URL(url).hostname;
 return '<meta property="og:type" content="product"><meta property="og:url" content="'+url+'">'+
  '<meta property="og:title" content="'+title+'">'+
  (image?'<meta property="og:image:secure_url" content="https://'+host+'/cdn/shop/files/catalog.jpg?v=1">':"")+
  (offer?'<script type="application/ld+json">'+JSON.stringify({"@type":"Product",url,
   offers:{"@type":"Offer",price,priceCurrency:currency,...(stock?{availability:"https://schema.org/"+stock}:{})}})+'</script>':
   '<meta property="og:price:amount" content="'+price+'"><meta property="og:price:currency" content="'+currency+'">');
}

test("verified new retailer metadata retains original currencies and unknown stock",()=>{
 const examples=[
  ["https://www.mymodefa.com/products/luxury-orthopedic-foam-prayer-rug-blue","Luxury Foam Prayer Rug - Blue","prayer mat",{price:"69.98"},"Modefa","USD 69.98","In stock"],
  ["https://www.learningroots.us/products/sultan-game","Sultan Game","Islamic learning",{price:"11.99",offer:false},"Learning Roots USA","USD 11.99",null],
  ["https://www.mysalahmat.com/products/my-salah-mat-kids-interactive-prayer-mat-blue","Kids Interactive Prayer Mat (Blue)","kids prayer mat",{price:"49.99",currency:"GBP"},"My Salah Mat","GBP 49.99","In stock"]
 ];
 for(const [url,title,subject,options,merchant,price,stock] of examples){
  const p=productPreview(page(url,title,options),url,subject);
  assert.equal(p?.merchant,merchant);assert.equal(p?.price,price);assert.equal(p?.availability,stock);
  assert.ok(p?.imageUrl?.startsWith("https://"));
 }
 const url=examples[2][0],html=page(url,examples[2][1],examples[2][3]);
 assert.equal(productPreview(html,url,"kids prayer mat under $60"),null,"GBP does not satisfy a USD ceiling");
 const roots=examples[1][0];
 assert.equal(productPreview(page(roots,"Sultan Game",{price:"unknown"}),roots,"Islamic learning under $30"),null);
 const conflict=page(roots,"Sultan Game")+'<meta property="og:price:amount" content="20.00"><meta property="og:price:currency" content="USD">';
 assert.equal(productPreview(conflict,roots,"Islamic learning under $30"),null);
});

test("new sources retain exact host, canonical product and category restrictions",()=>{
 const host="www.mymodefa.com",url="https://"+host+"/products/wooden-quran-stand";
 const html=page(url,"Wooden Quran Stand");
 assert.equal(productPreview(html,url,"Quran stand")?.productUrl,url);
 assert.equal(productPreview(html,url,"hijab"),null);
 for(const unsafe of [url.replace(host,host+".evil.example"),url.replace("https://","http://"),
  url.replace(host,"private@"+host),url.replace("/products/","/checkout/"),url+"/cart",
  "https://127.0.0.1/products/wooden-quran-stand"])
  assert.equal(productLink(unsafe,[host]),null,unsafe);
 assert.equal(productPreview(html.replace('content="'+url+'"','content="'+url+'-wrong"'),url,"Quran stand"),null);
 assert.equal(productPreview(html+'<meta name="robots" content="noimageindex">',url,"Quran stand"),null);
 const unsafeImage=html.replace('https://'+host+'/cdn/shop/files/catalog.jpg?v=1','https://169.254.169.254/image.jpg');
 assert.equal(productPreview(unsafeImage,url,"Quran stand")?.imageUrl,null);
});

test("catalog discovery fairly checks three stores, deduplicates aliases and stays within nine pages",async t=>{
 const originalFetch=globalThis.fetch,originalEnv=process.env;
 process.env={...originalEnv,HUDHUD_MERCHANT:"off",OPENAI_API_KEY:"test-only"};
 t.after(()=>{globalThis.fetch=originalFetch;process.env=originalEnv});
 const stores=["www.mymodefa.com","www.mysalahmat.com","www.islamicplace.com"];
 const searches=new Map(),pages=new Map();let moderation=0;
 globalThis.fetch=async(raw,init)=>{
  const u=new URL(String(raw));
  if(u.pathname==="/v1/moderations"){
   moderation++;return Response.json({results:[{flagged:true}]});
  }
  assert.ok(stores.includes(u.hostname),u.hostname);
  assert.equal(init.redirect,"error");assert.equal(init.credentials,"omit");
  if(u.pathname==="/search/suggest.json"){
   assert.ok(["purple prayer mat","purple prayer rug"].includes(u.searchParams.get("q")));
   searches.set(u.hostname,(searches.get(u.hostname)||0)+1);
   return Response.json({resources:{results:{products:Array.from({length:8},(_,i)=>({
    title:"Purple Prayer Mat "+i,handle:"purple-prayer-mat-"+i
   }))}}});
  }
  assert.ok(u.pathname.startsWith("/products/"));
  pages.set(u.hostname,(pages.get(u.hostname)||0)+1);
  return new Response(page(u.href,"Purple Prayer Mat"),{headers:{"content-type":"text/html"}});
 };
 const products=await merchantProducts("purple prayer mat");
 assert.equal(products.length,9);
 assert.equal(new Set(products.map(p=>p.productUrl)).size,9);
 for(const host of stores){assert.equal(searches.get(host),2);assert.equal(pages.get(host),3)}
 assert.equal(moderation,3,"shared merchant image URLs are moderated once each");
 assert.ok(products.every(p=>p.imageUrl===null),"new sources do not bypass pixel moderation");
});

const imageHost="www.mysalahmat.com";
const imageLink="https://"+imageHost+"/products/adults-reverts-interactive-prayer-mat-teal";
const ogImage="https://cdn.shopify.com/s/files/1/2622/0232/files/old-preview.jpg?v=1";
const featuredImage="https://cdn.shopify.com/s/files/1/2622/0232/files/Adults_RevertsInteractivePrayerMat.webp?v=9";
function imagePage({image=ogImage,width="",height=""}={}){
 return '<meta property="og:type" content="product"><meta property="og:url" content="'+imageLink+'">'+
  '<meta property="og:title" content="Adults Interactive Prayer Mat">'+
  '<meta property="og:image:secure_url" content="'+image+'">'+
  (width?'<meta property="og:image:width" content="'+width+'">':"")+
  (height?'<meta property="og:image:height" content="'+height+'">':"")+
  '<script type="application/ld+json">'+JSON.stringify({"@type":"Product",url:imageLink,
   offers:{"@type":"Offer",price:"49.99",priceCurrency:"USD",availability:"https://schema.org/InStock"}})+'</script>';
}

test("merchant card images request a sharp CDN width and keep the existing allowlist",()=>{
 assert.equal(SHOP_CARD_IMAGE_WIDTH,960);
 assert.equal(SHOP_MIN_IMAGE_SIDE,400);
 assert.equal(productPreview(imagePage({width:"640",height:"640"}),imageLink,"prayer mat")?.imageUrl,ogImage+"&width=960");
 assert.equal(productPreview(imagePage({image:"https://evil.example/cdn/shop/files/old-preview.jpg?v=1"}),imageLink,"prayer mat")?.imageUrl,null);
 assert.equal(productPreview(imagePage({image:"http://cdn.shopify.com/s/files/1/2622/0232/files/old-preview.jpg?v=1"}),imageLink,"prayer mat")?.imageUrl,null);
 assert.equal(chooseShopListingImage(ogImage,"640","640",null,imageHost),ogImage+"&width=960");
 assert.ok(readFileSync(new URL("../app/api/hudhud/shop/route.ts",import.meta.url),"utf8").includes("1shop-public-category-v2"));
});

test("Shopify featured_image wins when it is larger than the Open Graph photo",()=>{
 assert.equal(productPreview(imagePage({width:"320",height:"320"}),imageLink,"prayer mat",{url:featuredImage,width:832,height:832})?.imageUrl,featuredImage+"&width=960");
 assert.equal(productPreview(imagePage({width:"1200",height:"1200"}),imageLink,"prayer mat",{url:featuredImage,width:640,height:640})?.imageUrl,ogImage+"&width=960");
});

test("tiny or broken merchant photos are rejected before moderation",()=>{
 assert.equal(productPreview(imagePage({width:"240",height:"240"}),imageLink,"prayer mat")?.imageUrl,null);
 assert.equal(productPreview(imagePage({image:"https://cdn.shopify.com/s/files/1/2622/0232/files/old-preview.gif?v=1"}),imageLink,"prayer mat")?.imageUrl,null);
 assert.equal(productPreview(imagePage({width:"180",height:"180"}),imageLink,"prayer mat",{url:featuredImage,width:832,height:832})?.imageUrl,featuredImage+"&width=960");
 assert.equal(chooseShopListingImage(ogImage,"200","200",{url:"https://169.254.169.254/file.jpg",width:900,height:900},imageHost),null);
});

test("a newer Shopify featured image refreshes a stale Open Graph cache-buster",()=>{
 assert.equal(productPreview(imagePage({width:"832",height:"832"}),imageLink,"prayer mat",{url:featuredImage,width:832,height:832})?.imageUrl,featuredImage+"&width=960");
 assert.equal(productPreview(imagePage({image:featuredImage,width:"832",height:"832"}),imageLink,"prayer mat",{url:featuredImage,width:832,height:832})?.imageUrl,featuredImage+"&width=960");
});

test("live lookup uses suggest featured_image and still requires pixel moderation",async t=>{
 const originalFetch=globalThis.fetch,originalEnv=process.env;
 process.env={...originalEnv,HUDHUD_MERCHANT:"off",OPENAI_API_KEY:"test-only"};
 t.after(()=>{globalThis.fetch=originalFetch;process.env=originalEnv});
 const moderated=[];
 globalThis.fetch=async(raw,init)=>{
  const url=String(raw);
  if(url.endsWith("/moderations")){
   const body=JSON.parse(String(init.body));
   moderated.push(body.input[0].image_url.url);
   return Response.json({results:[{flagged:false,categories:{},category_scores:{
    sexual:0,"sexual/minors":0,violence:0,"violence/graphic":0,"self-harm":0,"self-harm/intent":0,"self-harm/instructions":0
   }}]});
  }
  const parsed=new URL(url);
  if(parsed.pathname==="/search/suggest.json"){
   if(parsed.hostname!==imageHost)return Response.json({resources:{results:{products:[]}}});
   return Response.json({resources:{results:{products:[{
    title:"Adults Interactive Prayer Mat",handle:"adults-reverts-interactive-prayer-mat-teal",
    featured_image:{url:featuredImage,width:832,height:832}
   }]}}});
  }
  if(parsed.pathname.startsWith("/products/"))
   return new Response(imagePage({width:"300",height:"300"}),{headers:{"content-type":"text/html"}});
  return new Response("",{status:404});
 };
 const products=await merchantProducts("prayer mat");
 const match=products.find(product=>product.productUrl===imageLink);
 assert.equal(match?.imageUrl,featuredImage+"&width=960");
 assert.ok(moderated.includes(featuredImage+"&width=960"));
 assert.ok(moderated.every(url=>url.includes("width=960")));
});
