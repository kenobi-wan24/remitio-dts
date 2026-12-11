import * as b from './cdp.mjs';
await b.connect(); await b.login('secretary@remitio.test');
await b.goto('/cases/35'); console.log('status', b.status());
console.log(await b.evaluate(`[...document.querySelectorAll('form')].filter(f=>/archive/.test(f.action)).map(f=>f.action+' :: '+[...f.querySelectorAll('input,textarea,button,select')].map(e=>e.tagName+'['+(e.name||e.textContent.trim())+']'+(e.type==='hidden'?'='+e.value:'')+(e.required?'*':'')).join(' ')).join('\\n')`));
b.close();
