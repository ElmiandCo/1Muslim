import type {ReactNode} from "react";
import styles from "./pulse.module.css";

type PulseIconName="arrow-up-right"|"arrow-up"|"chevron-down"|"chevron-left"|"chevron-right"|"plus"|"minus"|"close"|"search"|"grid"|"check"|"sparkles"|"mic"|"stop"|"image";
const paths:Record<PulseIconName,ReactNode>={
 "arrow-up-right":<path d="M6 18 18 6M7 6h11v11"/>,
 "arrow-up":<path d="M12 20V4m-7 7 7-7 7 7"/>,
 "chevron-down":<path d="m6 9 6 6 6-6"/>,
 "chevron-left":<path d="m15 6-6 6 6 6"/>,
 "chevron-right":<path d="m9 6 6 6-6 6"/>,
 plus:<path d="M12 5v14M5 12h14"/>,
 minus:<path d="M5 12h14"/>,
 close:<path d="m6 6 12 12M18 6 6 18"/>,
 search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
 grid:<><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></>,
 check:<path d="m5 12 4 4 10-10"/>,
 sparkles:<><path d="M12 3c0 5-2 7-7 7 5 0 7 2 7 7 0-5 2-7 7-7-5 0-7-2-7-7ZM19 14v6m-3-3h6"/></>,
 mic:<><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></>,
 stop:<rect x="6" y="6" width="12" height="12" rx="2"/>,
 image:<><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/></>,
};
/** Decorative vector, not a platform-dependent emoji or font glyph. Parent owns the accessible name. */
export default function PulseIcon({name}:{name:PulseIconName}){
 return <svg className={styles.uiIcon} data-pulse-icon={name} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>
}
