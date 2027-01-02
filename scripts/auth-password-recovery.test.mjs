import test from "node:test";
import assert from "node:assert/strict";
import {recoveryLinkState,recoveryView,sameRecoveryAccount} from "../app/lib/auth-password-recovery.ts";
const url="https://1muslim.live/auth/reset-password";
test("expired link errors override stale or valid sessions",()=>{
 assert.equal(recoveryLinkState(url+"?error_code=otp_expired"),"error");
 assert.equal(recoveryLinkState(url+"#error=access_denied"),"error");
 assert.equal(recoveryView("error","clear","a","a"),"expired");
});
test("one-time parameters remain pending without recovery verification",()=>{
 for(const suffix of ["?code=test","#access_token=test&refresh_token=test","?token_hash=test"])assert.equal(recoveryLinkState(url+suffix),"pending");
 assert.equal(recoveryView("pending","pending","stale",null),"expired");
 assert.equal(recoveryView("pending","pending",null,null),"expired");
});
test("recovery event must match server-verified account",()=>{
 assert.equal(recoveryView("pending","clear","a","a"),"ready");
 assert.equal(recoveryView("pending","clear","a","b"),"expired");
 assert.equal(recoveryView("pending","clear",null,"a"),"expired");
});
test("ordinary signed-in session requires explicit account confirmation",()=>{
 assert.equal(recoveryView("clear","clear","a",null),"confirm");
 assert.equal(recoveryView("pending","clear","a",null),"confirm");
 assert.equal(recoveryView("clear","clear",null,null),"expired");
});
test("password update rejects mismatched or missing account",()=>{
 assert.equal(sameRecoveryAccount("a","a"),true);
 for(const pair of [["a","b"],["a",null],[null,"a"],[null,null]])assert.equal(sameRecoveryAccount(...pair),false);
});
