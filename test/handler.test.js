import {test} from 'node:test';import assert from 'node:assert/strict';import handler from '../api/handler.js';
delete process.env.SUPABASE_PUBLISHABLE_KEY; delete process.env.SUPABASE_SECRET_KEY;
Object.assign(process.env,{SUPABASE_URL:'https://mock.supabase.co',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'service',ADMIN_USER_ID:'admin-id',APP_ORIGIN:'http://localhost:3000'});
const csrf='a'.repeat(64), student={id:3,roll_no:'CSE-3',name:'Demo',course:'CSE',semester:5,email:'student@example.com'};let calls=[],accountStatus='APPROVED',refreshMode='ok';
globalThis.fetch=async(input,opts)=>{const u=new URL(input);calls.push({u,opts});let d;
if(u.pathname==='/auth/v1/user'){const t=opts.headers.Authorization.split(' ')[1];if(t==='expired')return Response.json({error_code:'bad_jwt'},{status:401});d={id:t==='admin'?'admin-id':'student-id',email:t==='admin'?'admin@example.com':'student@example.com',email_confirmed_at:'2026-01-01'};}
else if(u.pathname==='/auth/v1/token'){if(u.searchParams.get('grant_type')==='refresh_token'){if(refreshMode==='invalid')return Response.json({error_code:'refresh_token_not_found'},{status:400});if(refreshMode==='outage')return Response.json({message:'unavailable'},{status:503});}d={access_token:'student',refresh_token:'rotated-refresh',expires_in:3600};}
else if(u.pathname.endsWith('/student_accounts'))d=[{auth_id:'student-id',status:accountStatus,student_id:3,email:'student@example.com'}];
else if(u.pathname.endsWith('/students'))d=[student];else if(u.pathname.endsWith('/attendance'))d=[{id:2,student_id:3,status:'PRESENT',attendance_date:'2026-01-01'}];else if(u.pathname.endsWith('/marks'))d=[{id:1,student_id:3,score:80}];else if(u.pathname.endsWith('/campus_posts'))d=[{id:1,course:'CSE',semester:5,kind:'ASSIGNMENT',title:'Allowed'},{id:2,course:'IT',semester:5}];else if(u.pathname.endsWith('/signup'))d={id:'new'};else d=[];return Response.json(d);};
async function run(route,method='GET',token='',data,valid=true,refresh=''){const headers={cookie:`cd_csrf=${csrf}; cd_access=${token}; cd_refresh=${refresh}`,origin:valid?'http://localhost:3000':'https://evil.invalid','x-csrf-token':csrf};const out={headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=v;}};await handler({url:'/api/handler?route='+encodeURIComponent(route),method,headers,body:data},out);return out;}
test('authentication, student isolation and admin permissions',async()=>{assert.equal((await run('/students')).statusCode,401);assert.equal((await run('/students','GET','student')).statusCode,403);let r=await run('/student/attendance','GET','student');assert.equal(r.statusCode,200);assert.equal(calls.at(-1).u.searchParams.get('student_id'),'eq.3');r=await run('/student/posts','GET','student');assert.equal(JSON.parse(r.body).length,1);assert.equal((await run('/student/profile','GET','admin')).statusCode,403);assert.equal((await run('/students','GET','admin')).statusCode,200);accountStatus='BLOCKED';assert.equal((await run('/student/profile','GET','student')).statusCode,403);accountStatus='APPROVED';});
test('CSRF, login redirect, invalid marks and registration',async()=>{assert.equal((await run('/students','POST','admin',{},false)).statusCode,403);let r=await run('/login','POST','',{username:'student@example.com',password:'test-password'});assert.equal(r.statusCode,303);assert.equal(r.headers.Location,'/student.html');assert.equal((await run('/marks','POST','admin',{studentId:3,subject:'Java',exam:'Test',score:101})).statusCode,400);assert.equal((await run('/public/register','POST','',{name:'Test',rollNo:'CSE-4',course:'CSE',semester:5,email:'new@example.com',password:'test-password'})).statusCode,201);});
test('assignment audience and server-owned student ID',async()=>{let r=await run('/student/requests','POST','student',{kind:'LEAVE',title:'Leave',details:'Personal',studentId:99});assert.equal(r.statusCode,204);assert.equal(JSON.parse(calls.at(-1).opts.body).student_id,3);});

// Modern keys are opaque gateway credentials, not user JWTs.
test('modern keys: auth, database, RPC and admin user deletion use correct headers',async()=>{
 const pub='sb_publishable_mock', secret='sb_secret_mock';
 process.env.SUPABASE_PUBLISHABLE_KEY=pub;process.env.SUPABASE_SECRET_KEY=secret;
 try {
  calls=[];assert.equal((await run('/login','POST','',{username:'student@example.com',password:'test-password'})).statusCode,303);
  assert.equal((await run('/students','GET','admin')).statusCode,200);
  assert.equal((await run('/manage/accounts','GET','admin')).statusCode,200);
  assert.equal((await run('/manage/accounts?email=student@example.com','DELETE','admin',{})).statusCode,204);
  assert.equal((await run('/public/register','POST','',{name:'Test',rollNo:'CSE-4',course:'CSE',semester:5,email:'new@example.com',password:'test-password'})).statusCode,201);
  assert.equal((await run('/public/reset-request','POST','',{email:'new@example.com'})).statusCode,204);
  assert.equal((await run('/public/reset','POST','',{token:'recovery-jwt',password:'test-password'})).statusCode,204);
  assert.equal((await run('/logout','POST','student',{})).statusCode,303);
  for(const {u,opts} of calls){
   const h=opts.headers;
   if(u.pathname.startsWith('/rest/v1/')||u.pathname.startsWith('/auth/v1/admin/')){assert.equal(h.apikey,secret);assert.equal(h.Authorization,undefined);}
   else {assert.equal(h.apikey,pub);if(['/auth/v1/user','/auth/v1/logout'].includes(u.pathname))assert.match(h.Authorization,/^Bearer (student|admin|recovery-jwt)$/);else assert.equal(h.Authorization,undefined);}
  }
  delete process.env.SUPABASE_SECRET_KEY;calls=[];assert.equal((await run('/csrf')).statusCode,503);assert.equal(calls.length,0);
  process.env.SUPABASE_SECRET_KEY='incorrect';assert.equal((await run('/csrf')).statusCode,503);
 } finally {delete process.env.SUPABASE_PUBLISHABLE_KEY;delete process.env.SUPABASE_SECRET_KEY;}
});

test('production login still rejects incorrect Origin and missing CSRF cookie',async()=>{
 const saved=process.env.APP_ORIGIN;process.env.APP_ORIGIN='https://campusdesk-ochre.vercel.app';
 try{for(const [origin,cookie,expected] of [['null',`cd_csrf=${csrf}`,'origin rejected'],['https://campusdesk-ochre.vercel.app','','session expired']]){
  const out={headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=v;}};
  const before=calls.length;await handler({url:'/api/handler?route=%2Flogin',method:'POST',headers:{origin,cookie,'x-csrf-token':csrf},body:{username:'student@example.com',password:'test-password'}},out);assert.equal(out.statusCode,403);assert.match(JSON.parse(out.body).error,new RegExp(expected));assert.equal(calls.length,before);
 }}finally{process.env.APP_ORIGIN=saved;}
});


test('persistent login uses private refresh cookie and rotates it after access expires',async()=>{
 const old=process.env.APP_ORIGIN;process.env.APP_ORIGIN='https://campusdesk-ochre.vercel.app';
 try{const out={headers:{},setHeader(k,v){this.headers[k]=v;},end(v){this.body=v;}};
 await handler({url:'/api/handler?route=%2Flogin',method:'POST',headers:{origin:process.env.APP_ORIGIN,cookie:`cd_csrf=${csrf}`,'x-csrf-token':csrf},body:{username:'student@example.com',password:'test-password'}},out);
 assert.equal(out.statusCode,303);assert.match(out.headers['Set-Cookie'][1],/^cd_refresh=rotated-refresh;.*HttpOnly; SameSite=Lax; Max-Age=2592000; Secure$/);
 }finally{process.env.APP_ORIGIN=old;}
 const r=await run('/me','GET','expired',undefined,true,'old-refresh');assert.equal(r.statusCode,200);assert.equal(JSON.parse(r.body).student,true);assert.match(r.headers['Set-Cookie'][1],/^cd_refresh=rotated-refresh;/);assert.ok(calls.some(x=>x.u.searchParams.get('grant_type')==='refresh_token'&&JSON.parse(x.opts.body).refresh_token==='old-refresh'));
});
test('revoked refresh or blocked account cannot resume; temporary outage retains cookies',async()=>{
 try{refreshMode='invalid';let r=await run('/me','GET','',undefined,true,'old-refresh');assert.equal(r.statusCode,401);assert.ok(r.headers['Set-Cookie'].every(x=>x.includes('Max-Age=0')));
 refreshMode='outage';r=await run('/me','GET','',undefined,true,'old-refresh');assert.equal(r.statusCode,503);assert.equal(r.headers['Set-Cookie'],undefined);
 refreshMode='ok';accountStatus='BLOCKED';r=await run('/me','GET','',undefined,true,'old-refresh');assert.equal(r.statusCode,403);assert.ok(r.headers['Set-Cookie'].every(x=>x.includes('Max-Age=0')));
 }finally{refreshMode='ok';accountStatus='APPROVED';}
});
test('logout revokes current session even after access expiry and clears refresh cookie',async()=>{
 calls=[];const r=await run('/logout','POST','',{},true,'old-refresh');assert.equal(r.statusCode,303);assert.ok(r.headers['Set-Cookie'].length===3&&r.headers['Set-Cookie'].every(x=>x.includes('Max-Age=0')));assert.ok(calls.some(x=>x.u.pathname==='/auth/v1/logout'&&x.u.searchParams.get('scope')==='local'));
});
