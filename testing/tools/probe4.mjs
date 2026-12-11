import * as b from './cdp.mjs';
await b.connect(); await b.login('admin@remitio.test');
await b.goto('/admin/backups');
console.log(await b.evaluate(`[...document.querySelectorAll('main form')].map((f,i)=>'FORM'+i+' '+f.method+' '+f.getAttribute('action')+'\\n  '+[...f.querySelectorAll('input,select,textarea,button')].filter(e=>e.type!=='hidden'||e.name==='_method').map(e=>e.tagName.toLowerCase()+'['+(e.name||e.textContent.trim().slice(0,25))+']'+(e.type==='radio'?'='+e.value:'')+(e.id?'#'+e.id:'')+(e.tagName==='SELECT'?'{'+[...e.options].map(o=>o.value).join('|')+'}':'')).join(' ')).join('\\n')`));
await b.goto('/reports'); console.log(await b.evaluate(`[...document.querySelectorAll('main a')].map(a=>a.textContent.trim().replace(/\\s+/g,' ').slice(0,40)+'->'+a.getAttribute('href')).join('\\n')`));
await b.login('secretary@remitio.test'); await b.goto('/dashboard'); console.log((await b.text()).slice(0,1500));
await b.goto('/admin/activity-logs'); 
b.close();
