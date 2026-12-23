import type {Metadata} from "next";
import Link from "next/link";
import HudHudArtwork from "./HudHudArtwork";
import {hudHudDailyArt,hudHudGalleryConcepts,hudHudVerseUrl} from "../../lib/hudhud-gallery";
import styles from "./gallery.module.css";

export const dynamic="force-dynamic";
export const metadata:Metadata={
  title:"HudHud Gallery | 1Muslim",
  description:"Original generative daily artwork and an editor-curated gallery of Qur'an-inspired visual concepts. Scripture is never AI-generated."
};
export default function HudHudGalleryPage(){
  const daily=hudHudDailyArt();
  return <main className={styles.page}>
    <div className={styles.wrap}>
      <header className={styles.top}>
        <Link href="/hudhud" className={styles.back} aria-label="Return to HudHud assistant">← HudHud</Link>
        <span className={styles.mark}>HUDHUD STUDIO <span aria-hidden="true">◆</span> 1MUSLIM</span>
      </header>
      <section className={styles.intro}>
        <div><p className={styles.eyebrow}>ART • REFLECTION • ORIGINAL WORK</p>
          <h1>HudHud <em>Gallery.</em></h1>
          <p className={styles.lead}>A visual meditation on Qur'anic themes. Each image is an original computer-generated abstract composition — never a depiction of Allah, a prophet, or scripture itself.</p>
        </div>
        <span className={styles.purpleOrb} aria-hidden="true"/>
      </section>
      <section className={styles.feature} aria-labelledby="daily-heading">
        <div className={styles.imageFrame}>
          <HudHudArtwork concept={daily.concept} seed={daily.seed} id={daily.id} className={styles.image}/>
          <span className={styles.imageTag}>ORIGINAL GENERATIVE ART • {daily.date}</span>
        </div>
        <div className={styles.featureText}>
          <p className={styles.eyebrow}>TODAY'S ORIGINAL ARTWORK · UTC</p>
          <h2 id="daily-heading">{daily.concept.title}</h2>
          <p>{daily.concept.explanation}</p>
          <p className={styles.source}>Inspired by <strong>Surah {daily.concept.surah} · {daily.concept.reference}</strong></p>
          <a className={styles.sourceLink} href={hudHudVerseUrl(daily.concept)} target="_blank" rel="noopener noreferrer">Read the source verse ↗</a>
          <p className={styles.reviewNotice}>Gallery artwork is for reflection. It is not a Qur'an translation, a religious ruling, or an automatically published Ummah post. Public posting requires editorial review.</p>
        </div>
      </section>
      <section className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.collectionHeading}><div><p className={styles.eyebrow}>THE QUR'AN CONCEPT COLLECTION</p>
          <h2 id="collection-title">Explore the themes</h2></div>
          <span>Curated references • Original visual concepts</span></div>
        <div className={styles.grid}>
          {hudHudGalleryConcepts.map((concept,index)=><article className={styles.card} key={concept.id}>
            <div className={styles.cardImage}><HudHudArtwork concept={concept} seed={98731+index*982451} id={`hud-gallery-${concept.id}`} className={styles.image}/></div>
            <div className={styles.cardCopy}>
              <h3>{concept.title}</h3>
              <p>{concept.explanation}</p>
              <a href={hudHudVerseUrl(concept)} target="_blank" rel="noopener noreferrer"
                aria-label={`Read Qur'an ${concept.reference} for ${concept.title}`}>Surah {concept.surah} · {concept.reference} ↗</a>
            </div>
          </article>)}
        </div>
      </section>
      <footer className={styles.footer}><strong>HudHud by 1Muslim</strong><p>Computer-generated artwork · Source links for independent verification · No invented Qur'an text</p>
        <Link href="/hudhud">Return to conversation →</Link></footer>
    </div>
  </main>;
}
