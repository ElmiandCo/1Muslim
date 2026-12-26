import {runPilot} from "./pilot.mjs";
// No network, background scheduler, or credentials. Outputs private review drafts to stdout.
if(process.argv.length!==2){console.error("Usage: node services/revenue-agents/run.mjs");process.exitCode=1}
else console.log(JSON.stringify(runPilot(),null,2));
