// Fail-closed paid-execution kill switch. Default ON means paid reservations are blocked.
// Paid mode stays unavailable unless config explicitly sets killSwitchEnabled to false.
import {readFileSync} from 'node:fs';

export const KILL_SWITCH_DEFAULT_ENABLED=true;

export function paidBlocked(config){
 try{
  if(config==null)return true;
  let value=config;
  if(typeof config==='string'){
   if(!config)return true;
   value=JSON.parse(readFileSync(config,'utf8'));
  }
  if(typeof value!=='object'||Array.isArray(value))return true;
  return value.killSwitchEnabled!==false;
 }catch{
  return true;
 }
}
