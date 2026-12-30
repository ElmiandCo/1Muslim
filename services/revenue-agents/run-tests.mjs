// Single offline command for every revenue-agent test in this directory.
// App-specific cases skip automatically when ../../app is absent.
import {readdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";

const dir=dirname(fileURLToPath(import.meta.url));
const files=readdirSync(dir).filter(name=>name.endsWith(".test.mjs")).sort().map(name=>join(dir,name));
if(files.length===0){
 console.error("No revenue-agent tests found.");
 process.exit(1);
}
const result=spawnSync(process.execPath,["--test",...files],{stdio:"inherit"});
process.exit(result.status??1);
