import {Suspense} from "react";
import "./pulse-page-chrome.css";
import PulseExperience from "./PulseExperience";
export const metadata={title:"PuLsE | 1Muslim",description:"Explore topics, discover community voices, and join the conversation."};
export default function PulsePage(){return <Suspense fallback={<main data-pulse-page="true" aria-busy="true" style={{padding:24}}>Opening PuLsE…</main>}><PulseExperience/></Suspense>}
