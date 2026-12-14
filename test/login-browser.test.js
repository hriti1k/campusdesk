import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/login.js',import.meta.url),'utf8');
async function simulate(fail=false){
 const origin='https://campusdesk-ochre.vercel.app';let assigned,submit,requests=[];
 const msg={hidden:true,textContent:''},button={disabled:true},csrf={},form={elements:{username:{value:'demo@example.com'},password:{value:'example-password'}},querySelector:()=>button,addEventListener:(type,fn)=>{assert.equal(type,'submit');submit=fn;}};
 vm.runInNewContext(source,{document:{querySelector:k=>({'#login-notice':msg,'#login-form':form,'#csrf':csrf})[k]},URL,URLSearchParams,location:{origin,search:'',hash:'',pathname:'/login.html',assign:v=>{assigned=v;}},fetch:async(path,opts)=>{requests.push({path,opts});if(path.includes('%2Fme'))return {ok:false,status:401};if(path.includes('csrf'))return {ok:true,json:async()=>({token:'token-'+requests.length,parameterName:'_csrf'})};return fail?{redirected:false,json:async()=>({error:'Secure login session expired or cookies blocked. Refresh and retry.'})}:{redirected:true,url:origin+'/student.html'};}});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(button.disabled,false);
 await submit({preventDefault(){}});return {assigned,msg,button,requests};
}
test('login fetch refreshes CSRF and uses same-origin cookie credentials',async()=>{const x=await simulate();assert.equal(x.assigned,'/student.html');assert.equal(x.requests.length,4);const post=x.requests[3].opts;assert.equal(post.headers['X-CSRF-Token'],'token-3');assert.equal(post.mode,'same-origin');assert.equal(post.credentials,'same-origin');assert.equal(post.referrerPolicy,'same-origin');assert.equal(post.method,'POST');});
test('login keeps security error on the page instead of navigating to API',async()=>{const x=await simulate(true);assert.equal(x.assigned,undefined);assert.match(x.msg.textContent,/cookies blocked/);assert.equal(x.msg.hidden,false);assert.equal(x.button.disabled,false);});

test('returning signed-in visitor is redirected without submitting credentials',async()=>{
 const origin='https://campusdesk-ochre.vercel.app';let assigned;const button={disabled:true};const msg={hidden:true,textContent:''};
 vm.runInNewContext(source,{document:{querySelector:k=>({'#login-notice':msg,'#login-form':{querySelector:()=>button,addEventListener(){}},'#csrf':{}})[k]},URL,URLSearchParams,location:{origin,search:'',hash:'',pathname:'/login.html',assign:v=>{assigned=v;}},fetch:async(path)=>{assert.match(path,/%2Fme/);return {ok:true,json:async()=>({student:true,admin:false})};}});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(assigned,'/student.html');
});
