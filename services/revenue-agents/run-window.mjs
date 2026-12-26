// Private, offline analyst CLI. Supply only manually authorized aggregate JSON via stdin.
// No network, credentials, file writes, telemetry, publishing or paid execution.
import {summarizePilotWindow} from './aggregate-window.mjs';
const LIMIT=64*1024;
try {
 if(process.argv.length!==2||process.stdin.isTTY)throw Error('usage');
 const parts=[];let bytes=0;
 for await(const chunk of process.stdin){
  bytes+=chunk.length;
  if(bytes>LIMIT)throw Error('size');
  parts.push(chunk);
 }
 const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));
 const result=summarizePilotWindow(JSON.parse(raw));
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
} catch {
 // Do not echo raw input, unknown field names, or parser messages.
 process.stderr.write('Aggregate report rejected. Supply one authorized, same-window aggregate JSON report (maximum 64 KiB) via stdin.\n');
 process.exitCode=1;
}
