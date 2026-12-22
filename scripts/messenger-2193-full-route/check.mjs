// Real Next.js Messenger routes against actual disposable local Supabase Auth/REST.
// Synthetic profiles only. No external browser requests and no hosted credentials.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
const [statusPath, playwrightPath, site] = process.argv.slice(2);
const cfg=JSON.parse(readFileSync(statusPath,'utf8'));
const api=cfg.API_URL, anon=cfg.ANON_KEY, service=cfg.SERVICE_ROLE_KEY;
const local=/^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
assert.match(api,local);assert.match(site,local);assert.ok(anon&&service);
const {chromium,webkit,devices}=createRequire(playwrightPath+'/package.json')('playwright');
async function request(path,token,method='GET',body){
 const headers={apikey:token===service?service:anon,Authorization:'Bearer '+token};
 if(body!==undefined)headers['Content-Type']='application/json';
 const response=await fetch(api+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
 const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 assert.ok(response.ok,method+' '+path+' HTTP '+response.status+' '+JSON.stringify(data).slice(0,400));
 return data;
}
async function user(label){
 const email=randomUUID()+'@example.test',password=randomUUID()+'Aa1!';
 const u=await request('/auth/v1/admin/users',service,'POST',{email,password,email_confirm:true});
 const session=await request('/auth/v1/token?grant_type=password',anon,'POST',{email,password});
 assert.equal(session.user.id,u.id);
 return {id:u.id,session,label};
}
const insert=(table,data)=>request('/rest/v1/'+table,service,'POST',data);
async function state(user){
 return request('/rest/v1/rpc/messenger_my_inbox_state',user.session.access_token,'POST',{});
}
const filters=page=>page.getByRole('group',{name:'Filter conversations',exact:true});
const row=(page,name)=>page.locator('.mmThreads .omInboxSwipe').filter({has:page.getByRole('button',{name:'Actions for '+name,exact:true})});
const recovery=(page,name)=>page.locator('.mmRecentlyDeletedRow').filter({has:page.getByText(name,{exact:true})});
const show=locator=>locator.waitFor({state:'visible',timeout:30000});
// Use a real bundled image, explicitly saved on a synthetic profile. It differs
// from the default male fallback and needs no external network or member data.
const savedPhoto='/assets/avatars/Default-women.png';
async function assertSavedPhoto(frame){
 const image=frame.locator('img[src="'+savedPhoto+'"]');
 await show(image);
 const result=await image.evaluate(async el=>{
  await el.decode();
  const frame=el.parentElement,rect=frame.getBoundingClientRect();
  return {width:rect.width,height:rect.height,radius:getComputedStyle(frame).borderRadius,fit:getComputedStyle(el).objectFit,pixels:el.naturalWidth};
 });
 assert.ok(result.pixels>0,'stored avatar actually decodes');
 assert.ok(result.width>0&&Math.abs(result.width-result.height)<=1,'avatar frame is square');
 assert.equal(result.radius,'50%','avatar frame is circular');
 assert.equal(result.fit,'cover','avatar is cover-cropped');
}
const hide=locator=>locator.waitFor({state:'hidden',timeout:30000});
async function action(page,name,label){
 await row(page,name).getByRole('button',{name:'Actions for '+name,exact:true}).click();
 await page.getByRole('group',{name:'Conversation actions for '+name,exact:true}).getByRole('button',{name:label+' conversation with '+name,exact:true}).click();
}
async function context(browser,options,user){
 const ctx=await browser.newContext(options);
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin===site||u.origin===api||u.protocol==='data:'||u.protocol==='blob:')return route.continue();
  return route.abort();
 });
 // @supabase/ssr's default cookie encoding. These are local Auth-issued tokens,
 // not mocked users. Middleware and browser must both accept the real session.
 const cookieName='sb-'+new URL(api).hostname.split('.')[0]+'-auth-token';
 const encoded='base64-'+Buffer.from(JSON.stringify(user.session)).toString('base64url');
 const parts=encoded.match(/.{1,3000}/g);
 await ctx.addCookies(parts.map((value,index)=>({name:parts.length===1?cookieName:cookieName+'.'+index,value,url:site,sameSite:'Lax'})));
 return ctx;
}
for(const [engine,options,label] of [[chromium,{viewport:{width:1100,height:800}},'desktop'],[webkit,devices['iPhone 13'],'webkit-mobile']]){
 const a=await user('QA Alice '+label),b=await user('QA Bob '+label),c=await user('QA Outsider '+label);
 const thread=randomUUID(),group=randomUUID(),groupMessage=randomUUID(),groupName='QA Group '+label;
 const old=new Date(Date.now()-3600000).toISOString(),joined=new Date(Date.now()-7200000).toISOString();
 const directBody='QA direct history '+label,groupBody='QA group history '+label;
 await insert('profiles',[a,b,c].map(x=>({id:x.id,display_name:x.label,username:'qa_'+x.id.slice(0,8),avatar_url:x.id===b.id?savedPhoto:null})));
 await insert('dm_conversations',{id:thread,request_status:'accepted',requested_by:a.id});
 await insert('dm_participants',[a,b].map(x=>({conversation_id:thread,user_id:x.id,joined_at:joined})));
 await insert('dm_messages',{id:randomUUID(),conversation_id:thread,sender_id:b.id,created_at:old,body:directBody});
 await insert('dm_groups',{id:group,group_name:groupName,created_by:b.id,group_description:'QA private group'});
 await insert('dm_group_members',[a,b].map(x=>({group_id:group,user_id:x.id,joined_at:joined,role:x.id===b.id?'owner':'member'})));
 await insert('dm_group_messages',{id:groupMessage,group_id:group,sender_id:b.id,created_at:old,body:groupBody});
 assert.deepEqual(await request('/rest/v1/dm_participants?conversation_id=eq.'+thread,c.session.access_token),[]);
 assert.deepEqual(await request('/rest/v1/dm_groups?id=eq.'+group,c.session.access_token),[]);
 const browser=await engine.launch();
 try{
  const ac=await context(browser,options,a),bc=await context(browser,options,b);
  const page=await ac.newPage(),peer=await bc.newPage();
  page.on('dialog',dialog=>dialog.accept());peer.on('dialog',dialog=>dialog.accept());
  await page.goto(site+'/messages',{waitUntil:'domcontentloaded'});
  await show(row(page,b.label));
  await assertSavedPhoto(row(page,b.label).locator('.mmPortrait'));
  await show(filters(page).getByRole('button',{name:'Deleted',exact:true}));
  assert.equal(await filters(page).getByRole('button',{name:'Communities',exact:true}).count(),0);
  await filters(page).getByRole('button',{name:'Groups',exact:true}).click();
  await show(row(page,groupName));await hide(row(page,b.label));
  await filters(page).getByRole('button',{name:'All',exact:true}).click();
  await row(page,b.label).locator('button.mmRow').click();
  const conversation=page.locator('main.omNativeConversation');
  await show(conversation.locator('.omMessagesFeed .omMessageBubble').getByText(directBody,{exact:true}));
  await assertSavedPhoto(conversation.locator('.omChatPeerAvatar'));
  await assertSavedPhoto(conversation.locator('.omMessageSenderAvatar'));
  const trigger=conversation.getByRole('button',{name:'Conversation options',exact:true});
  await trigger.click();
  const menu=page.getByRole('group',{name:'Conversation options',exact:true});await show(menu);
  assert.ok(await menu.evaluate(el=>el.parentElement===document.body),'menu escapes conversation clipping');
  const t=await trigger.boundingBox(),m=await menu.boundingBox();
  assert.ok(m.y>=t.y+t.height-1,'menu anchored below header');
  await page.keyboard.press('Escape');await hide(menu);
  await page.goto(site+'/messages',{waitUntil:'domcontentloaded'});
  await show(row(page,b.label));
  await action(page,b.label,'Pin');await show(row(page,b.label).locator('[aria-label="Pinned"]'));
  await action(page,b.label,'Mute');await show(row(page,b.label).locator('[aria-label="Muted"]'));
  // Reading the room should have cleared unread; mark it manually unread.
  await action(page,b.label,'Unread');await show(row(page,b.label).locator('[aria-label="Unread messages"]'));
  let current=(await state(a)).find(x=>x.thread_kind==='direct'&&x.thread_id===thread);
  assert.equal(current.pinned,true);assert.equal(current.muted,true);assert.equal(current.manual_unread,true);
  await page.reload({waitUntil:'domcontentloaded'});
  await show(row(page,b.label).locator('[aria-label="Pinned"]'));
  await show(row(page,b.label).locator('[aria-label="Muted"]'));
  await action(page,b.label,'Delete');await hide(row(page,b.label));
  await filters(page).getByRole('button',{name:'Deleted',exact:true}).click();
  await show(recovery(page,b.label));
  current=(await state(a)).find(x=>x.thread_kind==='direct'&&x.thread_id===thread);
  const remaining=Date.parse(current.recover_until)-Date.parse(current.server_now);
  assert.ok(remaining>86300000&&remaining<=86400000,'server 24h deadline');
  assert.deepEqual(await request('/rest/v1/dm_messages?conversation_id=eq.'+thread,a.session.access_token),[]);
  await peer.goto(site+'/messages',{waitUntil:'domcontentloaded'});await show(row(peer,a.label));
  await row(peer,a.label).locator('button.mmRow').click();
  await show(peer.locator('main.omNativeConversation .omMessagesFeed .omMessageBubble').getByText(directBody,{exact:true}));
  await recovery(page,b.label).getByRole('button',{name:'Restore',exact:true}).click();await hide(recovery(page,b.label));
  await filters(page).getByRole('button',{name:'All',exact:true}).click();
  await show(row(page,b.label));
  await row(page,b.label).locator('button.mmRow').click();
  await show(conversation.locator('.omMessagesFeed .omMessageBubble').getByText(directBody,{exact:true}));
  // Mobile return to inbox: simulate a single transient membership read failure.
  // Keep every existing route, visibility and isolation assertion intact.
  let groupReadFailures=0;
  if(label==='webkit-mobile'){
   await page.route(url=>url.origin===api&&url.pathname==='/rest/v1/dm_groups',async route=>{
    if(groupReadFailures===0){
     groupReadFailures++;
     await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'QA transient group read'})});
    }else await route.continue();
   });
  }
  await page.goto(site+'/messages',{waitUntil:'domcontentloaded'});
  try{await show(row(page,groupName))}catch(error){
   console.error('Group return diagnostic',label,{injectedFailures:groupReadFailures,groupActions:await page.getByRole('button',{name:/^Actions for QA Group/}).count(),statuses:await page.locator('.mmThreads [role="status"], .mmThreads [role="alert"]').allTextContents()});
   throw error;
  }
  if(label==='webkit-mobile')assert.equal(groupReadFailures,1,'transient membership failure actually exercised');
  await row(page,groupName).locator('button.mmRow').click();
  await page.waitForURL(site+'/messages/groups?group='+group,{timeout:30000});
  await show(page.getByRole('log',{name:'Group messages',exact:true}).getByText(groupBody,{exact:true}));
  await assertSavedPhoto(page.getByRole('log',{name:'Group messages',exact:true}).locator('.gmNativeSenderAvatar'));
  await page.goto(site+'/messages',{waitUntil:'domcontentloaded'});
  await show(row(page,groupName));await action(page,groupName,'Delete');await hide(row(page,groupName));
  await filters(page).getByRole('button',{name:'Deleted',exact:true}).click();
  await show(recovery(page,groupName));
  // A notification deep link cannot bypass an active recovery barrier.
  const recoveringLink=await ac.newPage();
  await recoveringLink.goto(site+'/messages/groups?message='+groupMessage,{waitUntil:'domcontentloaded'});
  await show(recoveringLink.getByRole('alert').filter({hasText:'This group message is unavailable.'}));
  assert.equal(await recoveringLink.getByText(groupBody,{exact:true}).count(),0);
  await recoveringLink.close();
  await recovery(page,groupName).getByRole('button',{name:'Delete forever',exact:true}).click();await hide(recovery(page,groupName));
  current=(await state(a)).find(x=>x.thread_kind==='group'&&x.thread_id===group);
  assert.ok(current.history_hidden_before);assert.equal(current.recover_until,null);
  assert.deepEqual(await request('/rest/v1/dm_group_messages?group_id=eq.'+group,a.session.access_token),[]);
  assert.equal((await request('/rest/v1/dm_group_messages?group_id=eq.'+group,b.session.access_token)).length,1);
  // The same message-ID link opens the authorized peer's room, but not
  // the user who deleted history or a nonmember with a copied URL.
  const link=site+'/messages/groups?message='+groupMessage;
  await peer.goto(link,{waitUntil:'domcontentloaded'});
  await show(peer.getByRole('log',{name:'Group messages',exact:true}).getByText(groupBody,{exact:true}));
  await page.goto(link,{waitUntil:'domcontentloaded'});
  await show(page.getByRole('alert').filter({hasText:'This group message is unavailable.'}));
  assert.equal(await page.getByText(groupBody,{exact:true}).count(),0);
  const cc=await context(browser,options,c),outsider=await cc.newPage();
  await outsider.goto(link,{waitUntil:'domcontentloaded'});
  await show(outsider.getByRole('alert').filter({hasText:'This group message is unavailable.'}));
  assert.equal(await outsider.getByText(groupBody,{exact:true}).count(),0);
  await cc.close();
  await ac.close();await bc.close();
  console.log('PASS '+label+': real routes, local Auth, filters, portal, pin/mute/unread persistence, direct recovery, group permanent cutoff, peer isolation and decoded circular stored avatars');
 }finally{await browser.close()}
}
