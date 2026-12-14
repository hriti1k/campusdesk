'use strict';
const msg=document.querySelector('#login-notice'), form=document.querySelector('#login-form');
function notice(s){msg.textContent=s;msg.hidden=false;}
const params=new URLSearchParams(location.search);
if(location.hash){const h=new URLSearchParams(location.hash.slice(1));history.replaceState(null,'',location.pathname+location.search);if(h.get('access_token'))notice('Email verified. Wait for administrator approval before signing in.');}
if(params.has('error')) notice('Incorrect credentials, or student account awaiting approval / verification.');
if(params.has('logout')) notice('You have been signed out.');
fetch('/api/handler?route=%2Fcsrf',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(t=>{const i=document.querySelector('#csrf');i.name=t.parameterName;i.value=t.token;form.querySelector('button').disabled=false;}).catch(()=>notice('Could not connect. Refresh the page and try again.'));
