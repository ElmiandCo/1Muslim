import Link from "next/link";
import type { Metadata } from "next";
import "./zanana.css";

export const metadata: Metadata = {
 title: "Support Palestinian storytelling | 1Muslim",
 description: "Learn about Zanana, Bisan Owda and Tellers Productions, and discover official ways to support independent Palestinian cinema."
};

const resources = [
 {name:"Tellers Productions", description:"Find the production team's official social channels and business contact.",href:"https://linktr.ee/Tellersproductions"},
 {name:"Bisan Owda", description:"Explore the Palestinian filmmaker's profile and documentary filmography.",href:"https://filmfreeway.com/BisanOwda"},
 {name:"International Film Festival Rotterdam", description:"Explore the official 2027 festival programme for screening updates. The festival runs January 28–February 7, 2027.",href:"https://iffr.com/en/film"},
 {name:"Free Fish", description:"Another documentary by Bisan Owda, with official information about community screenings and supporting independent Palestinian filmmaking. This is a separate film from Zanana.",href:"https://freefish.film/"}
];

export default function ZananaSupportPage(){
 return <main className="zananaSupport">
  <div className="zananaShell">
   <Link className="zananaBack" href="/search">← Back to 1Muslim</Link>
   <header className="zananaHero">
    <span className="zananaLabel">1MUSLIM · COMMUNITY SUPPORT</span>
    <h1>ZANANA</h1>
    <p className="zananaLead">Every story deserves to be heard.</p>
    <p>Stand with Palestinian filmmakers and independent storytelling. Zanana is a documentary by Palestinian journalist and filmmaker Bisan Owda, produced with Tellers Productions, about the experience of living beneath persistent drone surveillance in Gaza.</p>
    <p>Owda has announced a premiere at the 2027 International Film Festival Rotterdam. Follow official updates for the screening schedule and availability.</p>
    <a className="zananaPrimary" href="https://linktr.ee/Tellersproductions" target="_blank" rel="noopener noreferrer">Visit Tellers Productions ↗</a>
   </header>
   <section aria-labelledby="zanana-actions"><h2 id="zanana-actions">How to support</h2>
    <ol className="zananaSteps">
     <li><strong>Learn and share.</strong> Follow the filmmakers and share their original announcements with credit.</li>
     <li><strong>Discover screenings.</strong> Check official festival and film channels for dates and authorized ways to watch.</li>
     <li><strong>Support independent film.</strong> Use only support or screening channels published by the filmmakers. 1Muslim does not collect funds for this project.</li>
    </ol>
   </section>
   <section aria-labelledby="zanana-resources"><h2 id="zanana-resources">Official resources</h2>
    <div className="zananaGrid">{resources.map(resource=><a className="zananaResource" key={resource.name} href={resource.href} target="_blank" rel="noopener noreferrer"><strong>{resource.name} ↗</strong><span>{resource.description}</span></a>)}</div>
   </section>
   <section className="zananaFuture"><h2>Technology for storytelling</h2><p>1Muslim hopes to offer filmmakers a place to share authorized trailers, interviews and educational materials through DeepWatch, with accessible captions and translations. Any future collaboration or screenings will require the filmmakers’ agreement.</p></section>
   <footer className="zananaNote">An independent 1Muslim community initiative. No formal partnership, endorsement, film distribution rights or fundraising arrangement is claimed.</footer>
  </div>
 </main>;
}
