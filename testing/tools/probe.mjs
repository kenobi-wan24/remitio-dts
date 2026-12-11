import * as b from './cdp.mjs';
await b.connect();
await b.goto('/login'); console.log('login status', b.status(), await b.url());
console.log(await b.evaluate(`[...document.querySelectorAll('input,button')].map(e=>e.tagName+'#'+e.id+' name='+e.name+' type='+e.type).join('\\n')`));
await b.login('admin@remitio.test'); console.log('after login', await b.url());
for (const u of process.argv.slice(2)) {
  await b.goto(u); console.log('\n=====', u, b.status());
  console.log(await b.evaluate(`[...document.querySelectorAll('form')].map((f,i)=>'FORM'+i+' '+f.method+' '+f.getAttribute('action')+'\\n  '+[...f.querySelectorAll('input,select,textarea,button')].filter(e=>e.type!=='hidden'||e.name==='_method').map(e=>e.tagName.toLowerCase()+'['+(e.name||e.textContent.trim().slice(0,30))+']'+(e.id?'#'+e.id:'')+(e.required?'*':'')+(e.tagName==='SELECT'?'{'+[...e.options].slice(0,6).map(o=>o.value).join('|')+'}':'')).join(' ')).join('\\n')`));
}
b.close();
