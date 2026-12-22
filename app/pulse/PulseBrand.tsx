import styles from "./PulseBrand.module.css";
/** One original waveform mark shared by Home, profile and PuLsE. */
export default function PulseBrand({compact=false}:{compact?:boolean}){
 return <span className={compact?styles.brand+" "+styles.compact:styles.brand} role="img" aria-label="1PuLsE">
  <span className={styles.signal} aria-hidden="true"><svg viewBox="0 0 36 36" fill="none" focusable="false"><path d="M4 18h7l4-9 6 18 4-9h7" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
  <span className={styles.wordmark} aria-hidden="true">1Pu<span className={styles.accent}>L</span>sE<span className={styles.dot}>.</span></span>
 </span>
}
