import Link from "next/link";
import {PULSE_TOPICS,pulseGradient} from "../lib/pulse";
import PulseTopicArtwork from "../pulse/PulseTopicArtwork";
import PulseIcon from "../pulse/PulseIcon";
import styles from "./HomePulseTopics.module.css";

export default function HomePulseTopics(){
 return <section className={styles.section} aria-label="Explore PuLsE">
  <div className={styles.heading}><h2>Explore PuLsE</h2><Link href="/pulse" prefetch={false}>All categories <PulseIcon name="chevron-right"/></Link></div>
  <nav className={styles.rail} aria-label="Explore PuLsE topics">
   <Link className={styles.card} href="/pulse?topic=all" prefetch={false}><span className={styles.all}><PulseIcon name="grid"/></span><span>All</span></Link>
   {PULSE_TOPICS.map(([label,id])=><Link key={id} className={styles.card} href={"/pulse?topic="+id} prefetch={false}><span className={styles.art} style={{background:pulseGradient(id)}}><PulseTopicArtwork topic={id}/></span><span>{label}</span></Link>)}
  </nav>
 </section>
}
