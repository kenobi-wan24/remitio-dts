import * as b from './cdp.mjs';
await b.connect(); await b.login(process.argv[2]);
for (const u of process.argv.slice(3)) {
  await b.goto(u); console.log('\n=====', u, b.status(), await b.url());
  console.log(await b.evaluate(`[...document.querySelectorAll('main form')].map((f,i)=>'FORM'+i+' '+f.method+' '+f.getAttribute('action')+'\\n  '+[...f.querySelectorAll('input,select,textarea,button')].filter(e=>e.type!=='hidden'||['_method','action','client_id'].includes(e.name)).map(e=>e.tagName.toLowerCase()+'['+(e.name||e.textContent.trim().slice(0,25))+']'+(e.type==='radio'||e.type==='hidden'?'='+e.value:'')+(e.id?'#'+e.id:'')+(e.required?'*':'')+(e.tagName==='SELECT'?'{'+[...e.options].slice(0,14).map(o=>o.value).join('|')+'}':'')).join(' ')).join('\\n')`));
  console.log('--- text:', (await b.text()).slice(0, 1800));
}
b.close();
