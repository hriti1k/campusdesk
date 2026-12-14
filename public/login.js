'use strict';
const msg=document.querySelector('#login-notice'), form=document.querySelector('#login-form');
function notice(s){msg.textContent=s;msg.hidden=false;}
const params=new URLSearchParams(location.search);
if(location.hash){const h=new URLSearchParams(location.hash.slice(1));history.replaceState(null,'',location.pathname+location.search);if(h.get('access_token'))notice('Email verified. Wait for administrator approval before signing in.');}
if(params.has('error')) notice('Incorrect credentials, or student account awaiting approval / verification.');
if(params.has('logout')) notice('You have been signed out.');
const submitButton=form.querySelector('button');
const options={mode:'same-origin',credentials:'same-origin',cache:'no-store',referrerPolicy:'same-origin'};
async function freshCsrf(){
 const r=await fetch('/api/handler?route=%2Fcsrf',options);
 if(!r.ok)throw Error('Could not connect. Refresh the page and try again.');
 const t=await r.json();
 if(typeof t.token!=='string'||!t.token)throw Error('Could not initialize a secure session.');
 const i=document.querySelector('#csrf');i.name=t.parameterName;i.value=t.token;return t;
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(submitButton.disabled)return;submitButton.disabled=true;msg.hidden=true;
 try{
  const t=await freshCsrf();
  const r=await fetch('/api/handler?route=%2Flogin',{...options,method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','X-CSRF-Token':t.token},body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});
  if(r.redirected){const dest=new URL(r.url,location.origin);if(dest.origin!==location.origin||!['/','/index.html','/student.html','/login.html'].includes(dest.pathname))throw Error('Unexpected sign-in response.');if(dest.pathname==='/login.html'){notice('Incorrect credentials, or student account awaiting approval / verification.');return;}location.assign(dest.pathname+dest.search);return;}
  const data=await r.json().catch(()=>({}));throw Error(data.error||'Sign-in could not complete. Please try again.');
 }catch(e){notice(e.message||'Sign-in could not complete. Please try again.');}finally{submitButton.disabled=false;}
});
(async()=>{
 try{
  if(!params.has('logout')&&!params.has('error')&&!msg.textContent){
   const r=await fetch('/api/handler?route=%2Fme',options);
   if(r.ok){const me=await r.json();if(me.admin||me.student){location.assign(me.admin?'/':'/student.html');return;}}
  }
  await freshCsrf();submitButton.disabled=false;
 }catch(e){notice(e.message||'Could not connect. Refresh and try again.');}
})();
