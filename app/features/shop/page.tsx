import type {Metadata} from "next";
import Link from "next/link";
import {AMAZON_AFFILIATE_DISCLOSURE, AMAZON_COLLECTIONS, amazonCollectionUrl} from "../../lib/one-shop-amazon";
import {storefrontCampaignRows} from "../../../services/revenue-agents/storefront-campaigns.mjs";
import styles from "./shop.module.css";

export const metadata:Metadata={
 title:"Muslim Shopping Guides & Essentials | 1Shop by 1Muslim",
 description:"Practical guides for prayer mats, Qur'an editions, modest clothing and thoughtful gifts. Compare what matters before browsing external retailer search results.",
 alternates:{canonical:"/features/shop"},
 openGraph:{
  title:"1Shop — thoughtful Muslim shopping guides",
  description:"Original buying tips for prayer essentials, Qur'an books, modest apparel and useful gifts.",
  url:"https://1muslim.live/features/shop",
  type:"website",
  siteName:"1Muslim"
 }
};

const DEPARTMENTS=[
 {key:"Worship",title:"Prayer & Qur'an essentials",intro:"Choose the tools you will actually use. Check dimensions, edition details and care before ordering."},
 {key:"Style",title:"Modest clothing for everyday use",intro:"Fit, opacity, fabric and garment measurements matter more than a trend or a product photo."},
 {key:"Learning",title:"Books & learning resources",intro:"Look for trustworthy publishers, suitable reading levels and clear language."},
 {key:"Home",title:"Home, gifts & personal care",intro:"Check contents, ingredients, provenance and any claims rather than assuming a label is verified."}
] as const;

export default function PublicShopGuides(){
 const catalog=storefrontCampaignRows(AMAZON_COLLECTIONS);
 return <main className={styles.page}>
  <div className={styles.shell}>
   <nav className={styles.nav} aria-label="Shop navigation">
    <Link href="/">1Muslim.Live</Link>
    <Link href="/features">Explore 1Muslim</Link>
    <Link href="/shop">Open member 1Shop <span aria-hidden="true">↗</span></Link>
   </nav>
   <header className={styles.hero}>
    <span className={styles.eyebrow}>1SHOP · ORIGINAL BUYING GUIDES</span>
    <h1>Choose thoughtfully.<br/><em>Shop with confidence.</em></h1>
    <p>Explore prayer essentials, Qur'an editions, modest apparel and everyday gifts. We explain what to check before you decide. You can browse these guides without signing in.</p>
    <div className={styles.disclosure} role="note">
     <strong>Affiliate disclosure</strong>
     <p>{AMAZON_AFFILIATE_DISCLOSURE} Links marked “Paid link” open Amazon search results. These are category suggestions, not individually reviewed products, and we do not verify sellers, live prices or stock.</p>
    </div>
    <a className={styles.jump} href="#categories">Browse the guides ↓</a>
   </header>
   <section className={styles.highlights} aria-labelledby="starting-point">
    <h2 id="starting-point">Three good places to start</h2>
    <p>Buy for a specific need, compare the details, and keep what you already own when it works.</p>
    <div className={styles.highlightGrid}>
     {catalog.filter(row=>row.campaign).map(({item,campaign})=>{
      const href=amazonCollectionUrl(item.id);
      return href&&campaign?<article key={item.id} className={styles.highlight}>
       <span>{item.group} · Shopping guide</span><h3>{campaign.title}</h3>
       <p>{campaign.body}</p>
       <a href={href} target="_blank" rel="sponsored noopener noreferrer" aria-label={campaign.cta+" on Amazon — paid link, opens a new tab"}>
        {campaign.cta} <span aria-hidden="true">↗</span><small>Paid link</small>
       </a>
      </article>:null;
     })}
    </div>
   </section>
   <section id="categories" className={styles.categories} aria-labelledby="catalog-title">
    <h2 id="catalog-title">Explore by need</h2>
    {DEPARTMENTS.map(department=>{
     const collections=catalog.filter(row=>row.item.group===department.key);
     return <div className={styles.department} key={department.key}>
      <div className={styles.departmentIntro}><h3>{department.title}</h3><p>{department.intro}</p></div>
      <div className={styles.grid}>{collections.map(({item})=>{
       const href=amazonCollectionUrl(item.id);
       return href?<article className={styles.card} key={item.id}>
        <h4>{item.title}</h4><p>{item.tip}</p>
        <a href={href} target="_blank" rel="sponsored noopener noreferrer" aria-label={"Browse "+item.title+" on Amazon — paid link, opens a new tab"}>
         Browse category <span aria-hidden="true">↗</span><small>Paid link</small>
        </a>
       </article>:null;
      })}</div>
     </div>;
    })}
   </section>
   <aside className={styles.reminder}>
    <h2>Before you buy</h2>
    <p>Check the actual seller and listing, dimensions or sizing, ingredients when applicable, shipping charges, return terms and total checkout price. A category-search link is not a recommendation of any specific seller or a certification of a product as halal.</p>
    <Link href="/shop">Want product cards and your saved list? Open member 1Shop ↗</Link>
   </aside>
   <footer className={styles.footer}><Link href="/">Home</Link><Link href="/features">Features</Link><Link href="/privacy">Privacy</Link><span>Purchases and fulfillment are handled by the retailer.</span></footer>
  </div>
 </main>;
}
