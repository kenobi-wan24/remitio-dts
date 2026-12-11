import * as b from './cdp.mjs';
await b.connect(); await b.login('admin@remitio.test');
await b.goto('/admin/users');
console.log(await b.evaluate(`[...document.querySelectorAll('main form')].slice(0,3).map(f=>f.method+' '+f.getAttribute('action')+' '+f.innerText.trim().slice(0,40)).join('\\n')`));
console.log(await b.evaluate(`[...document.querySelectorAll('main a')].map(a=>a.textContent.trim()+'->'+a.getAttribute('href')).slice(0,30).join('\\n')`));
await b.goto('/cases/create');
console.log(await b.evaluate(`(()=>{const el=document.querySelector('#client_id'); let p=el; for(let i=0;i<4;i++) p=p.parentElement; return p.outerHTML.slice(0,2500)})()`));
b.close();
