import http from 'node:http';

// Test-only local server. No real credentials, remote destinations or write methods.
export async function startShopAuthFixture({appOrigin='http://127.0.0.1:3210',port=3211}={}) {
  const u = new URL(appOrigin);
  if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1' || !u.port || u.origin !== appOrigin) throw Error('Loopback app only');
  const user = {id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{display_name:'Shop Fixture'},created_at:'2026-12-01T00:00:00Z',last_sign_in_at:'2026-12-01T00:00:00Z'};
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const exp = Math.floor(Date.now()/1000)+3600;
  const token = encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:user.id,aud:user.aud,role:user.role,exp})+'.'+Buffer.from('fixture-only-not-a-real-signature').toString('base64url');
  const session = {access_token:token,refresh_token:'fixture-only',token_type:'bearer',expires_in:3600,expires_at:exp,user};
  const calls=[];
  const allowedHeaders='authorization,apikey,content-type,x-client-info,accept,prefer,x-supabase-api-version,accept-profile';
  const allowedHeaderNames=new Set(allowedHeaders.split(','));
  const server=http.createServer((req,res)=>{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    const authorized=req.headers.authorization===`Bearer ${token}`;
    calls.push({method:req.method,path,authorized});
    res.setHeader('Access-Control-Allow-Origin',appOrigin);
    res.setHeader('Access-Control-Allow-Credentials','true');
    res.setHeader('Access-Control-Allow-Headers',allowedHeaders);
    res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    const reply=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data))};
    if(req.method==='OPTIONS'){
      const origin=req.headers.origin;
      const method=req.headers['access-control-request-method'];
      const requested=String(req.headers['access-control-request-headers']??'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
      const unknown=requested.filter(name=>!allowedHeaderNames.has(name));
      if((origin&&origin!==appOrigin)||(method&&method!=='GET')||unknown.length){
        // Names only, never authorization or header values. Keep the diagnostic bounded.
        console.warn('Fixture preflight denied',JSON.stringify({wrongOrigin:!!origin&&origin!==appOrigin,wrongMethod:!!method&&method!=='GET',unknownHeaders:unknown.slice(0,12).map(name=>name.replace(/[^a-z0-9_-]/g,'?').slice(0,64))}));
        return reply(403,{error:'fixture preflight denied'});
      }
      res.statusCode=204;return res.end();
    }
    if(req.method!=='GET')return reply(405,{error:'fixture read only'});
    if(!authorized)return reply(401,{code:'bad_jwt',message:'fixture authentication required'});
    if(path==='/auth/v1/user')return reply(200,user);
    if(path==='/rest/v1/profiles'){
      const profile={id:user.id,display_name:'Shop Fixture',first_name:'Shop',last_name:'Fixture',username:'shop-fixture',avatar_url:null,avatar_config:null};
      return reply(200,req.headers.accept?.includes('vnd.pgrst.object')?profile:[profile]);
    }
    return reply(404,{error:'unhandled fixture route'});
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});
  return {url:`http://127.0.0.1:${server.address().port}`,cookie:{name:'sb-127-auth-token',value:'base64-'+encode(session),url:appOrigin},token,calls,close:()=>new Promise(resolve=>server.close(resolve))};
}
