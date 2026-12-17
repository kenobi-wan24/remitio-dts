// Runs the IT 14/L final exam test cases (spec.mjs) on a separate copy of Remitio DTS.
// Usage: QA_BASE=http://127.0.0.1:8011 CDP_PORT=9241 QA_DB=<sqlite file> node run.mjs [TC-001 ...]
import { b, fs, path, EVD, RES, CTX, load, ctx, file, big, sleep, q, today, daysAgo, state, shot, P, idOf, field, as, login, hist, actions, files, MF, CF, DF, code, DOC, log, count, client, kase, docForm, doc, move, attach, notarial, search } from './lib.mjs';
import { tests } from './spec.mjs';

await b.connect();
const yn = (x) => (x ? 'yes' : 'no');
const R = {};

// ---- Sign in, users, access ----
R['TC-001'] = async () => {
  const n = log('Logged in').length;
  await b.logout(); await b.goto('/login'); await b.fill('#email', as.admin); await b.fill('#password', 'password'); await shot('TC-001_a');
  await b.click('form button[type=submit]'); const t = await b.text(); await shot('TC-001_b'); const l = log('Logged in');
  return [(await P()) === '/dashboard' && t.includes('Atty. Carmela Reyes') && l.length === n + 1 && l[0].name === 'Atty. Carmela Reyes',
    `The Dashboard opened and the top bar showed Atty. Carmela Reyes. The Activity Log has a new "${l[0].description}" entry for ${l[0].name}.`];
};
R['TC-002'] = async () => {
  await b.login(as.staff, 'WrongPass1'); const m = await b.messages(); await shot('TC-002'); await b.goto('/dashboard'); const p = await P();
  return [/credentials do not match/i.test(m) && p === '/login', `The Sign in page showed "${m}" Opening /dashboard afterwards returned to ${p}.`];
};
R['TC-003'] = async () => {
  await b.logout(); await b.goto('/login'); await b.submitForm('form'); const m1 = await b.messages(); await shot('TC-003_a');
  await b.login('nouser@remitio.test', 'Whatever123'); const m2 = await b.messages(); await shot('TC-003_b'); await b.goto('/dashboard'); const p = await P();
  return [/email field is required/i.test(m1) && /password field is required/i.test(m1) && /do not match/i.test(m2) && p === '/login', `Blank fields: "${m1}" Unregistered email: "${m2}" The user stayed signed out.`];
};
R['TC-004'] = async () => {
  const ms = [];
  for (let i = 1; i <= 6; i++) { await b.login(as.clerk, i < 6 ? 'Wrong' + i : 'password'); ms.push(await b.messages()); if (i === 5) await shot('TC-004_a'); }
  await shot('TC-004_b');
  return [ms.slice(0, 5).every((m) => /do not match/i.test(m)) && /too many/i.test(ms[5]), `Attempts 1 to 5 each showed "${ms[0]}" Attempt 6, with the correct password, showed "${ms[5]}"`];
};
R['TC-005'] = async () => {
  await login('admin'); await b.goto('/admin/users/create');
  for (const [k, v] of Object.entries({ name: 'Test Staff One', email: 'test.staff1@remitio.test', role: 'staff', password: 'Final2026', password_confirmation: 'Final2026' })) await b.fill('#' + k, v);
  await shot('TC-005_a'); await b.submitForm('form[action$="/admin/users"]'); const m = await b.messages();
  await b.goto('/admin/users'); const row = await b.evaluate(`[...document.querySelectorAll('tr')].find(r=>r.innerText.includes('test.staff1@'))?.innerText.replace(/\\s+/g,' ')`); await shot('TC-005_b', 'Test Staff One');
  ctx.staff1 = q('select id from users where email=?', 'test.staff1@remitio.test')[0]?.id;
  await b.login('test.staff1@remitio.test', 'Final2026'); const p = await P(); await shot('TC-005_c');
  return [/Active/.test(row ?? '') && p === '/dashboard', `Message: "${m}" The Users list shows the account as Active. The new user signed in and reached the Dashboard.`];
};
R['TC-006'] = async () => {
  await b.login('test.staff1@remitio.test', 'Final2026'); await b.goto('/clients'); const before = await P();
  const ck = (await b.send('Network.getAllCookies')).cookies;
  await login('admin'); await b.goto(`/admin/users/${ctx.staff1}/edit`); await b.submitForm(`form[action$="/users/${ctx.staff1}/toggle"]`); const m = await b.messages(); await shot('TC-006_a');
  await b.logout();
  await b.send('Network.setCookies', { cookies: ck.map(({ name, value, domain, path, httpOnly, secure, expires }) => ({ name, value, domain, path, httpOnly, secure, ...(expires > 0 ? { expires } : {}) })) });
  await b.goto('/clients'); const p = await P(); const m2 = await b.messages(); await shot('TC-006_b');
  return [before === '/clients' && p === '/login' && /deactivated/i.test(m2), `The Administrator saw "${m}" On the next click, the user's open session went from the Clients page to Sign in with "${m2}"`];
};
R['TC-007'] = async () => {
  await b.login('test.staff1@remitio.test', 'Final2026'); const m = await b.messages(); await shot('TC-007');
  return [(await P()) === '/login' && /deactivated/i.test(m), `Sign in was refused with "${m}"`];
};
R['TC-008'] = async () => {
  await login('admin'); await b.goto('/admin/users/1/edit'); const dis = await b.evaluate(`[...document.querySelectorAll('button')].find(e=>/Deactivate/.test(e.textContent))?.disabled`); await shot('TC-008_a');
  await b.request('PATCH', '/admin/users/1/toggle'); await b.goto('/admin/users/1/edit'); const m = await b.messages(); await shot('TC-008_b');
  const a = q('select is_active from users where id=1')[0].is_active;
  return [a === 1 && /cannot deactivate your own/i.test(m), `The Deactivate button was ${dis ? 'disabled' : 'enabled'}. The direct request showed "${m}" The account is still Active.`];
};
R['TC-009'] = async () => {
  await login('admin'); const w = "email='pw.boundary@remitio.test'";
  const go = async (pw) => { await b.goto('/admin/users/create'); for (const [k, v] of Object.entries({ name: 'Password Boundary', email: 'pw.boundary@remitio.test', role: 'staff', password: pw, password_confirmation: pw })) await b.fill('#' + k, v); await b.submitForm('form[action$="/admin/users"]'); return b.messages(); };
  const a = await go('Abc1234'); const n1 = count('users', w); await shot('TC-009_a'); const c = await go('Abcd1234'); const n2 = count('users', w); await shot('TC-009_b');
  return [n1 === 0 && n2 === 1 && /8 characters/.test(a), `7 characters: rejected with "${a}" 8 characters: accepted with "${c}"`];
};
R['TC-010'] = async () => {
  await login('staff'); const menu = await b.evaluate(`[...document.querySelectorAll('nav a, aside a')].some(a=>/\\/admin\\//.test(a.href))`); const s = [];
  for (const u of ['/admin/users', '/admin/document-types', '/admin/backups']) { await b.goto(u); s.push(b.status()); if (u.endsWith('users')) await shot('TC-010'); }
  return [!menu && s.every((x) => x === 403), `Administration menu shown to Staff: ${yn(menu)}. Users, Document Types and Backup returned ${s.join(', ')}.`];
};

// ---- Clients, cases, documents ----
R['TC-014'] = async () => {
  await login('staff'); await client({ last_name: 'Dizon', first_name: 'Ramon', civil_status: 'single', gender: 'male', contact_number: '0917 123 4567', address: 'Lanang, Davao City' }); await shot('TC-014_a');
  await b.submitForm(CF); ctx.client = await idOf('clients'); ctx.clientCode = await code(/CL-\d{4}-\d{4}/); const m = await b.messages(); await shot('TC-014_b');
  return [!!ctx.client && /^CL-2026-\d{4}$/.test(ctx.clientCode), `The client was saved and the profile opened. Message: "${m}"`];
};
R['TC-015'] = async () => {
  await login('staff'); const n = count('clients'); await b.goto('/clients/create'); await b.submitForm(CF); const m = await b.messages(); await shot('TC-015', '#last_name'); const n2 = count('clients');
  return [n === n2 && ['last name', 'first name', 'civil status', 'gender', 'contact number'].every((x) => m.toLowerCase().includes(x)), `Not saved. Errors: "${m}" The number of clients stayed at ${n2}.`];
};
R['TC-016'] = async () => {
  await login('staff'); const n = count('clients'); await client({ last_name: 'Dizon', first_name: 'Ramon', civil_status: 'single', gender: 'male', contact_number: '0917 123 4567' });
  await b.submitForm(CF); const t = await b.text(); await shot('TC-016', 'Possible duplicate'); const n2 = count('clients');
  return [/possible duplicate/i.test(t) && t.includes(ctx.clientCode) && n === n2, `A "Possible duplicate client" warning listed ${ctx.clientCode}. No second client was saved (${n2} clients before and after).`];
};
R['TC-017'] = async () => {
  await login('staff'); await client({ last_name: 'Pangan', first_name: 'Lucia', civil_status: 'single', gender: 'female', contact_number: '0918 999 0001', email: 'lucia.pangan@example.com' });
  await b.submitForm(CF); ctx.client2 = await idOf('clients'); ctx.client2Code = await code(/CL-\d{4}-\d{4}/); await shot('TC-017');
  return [!!ctx.client2 && ctx.client2Code !== ctx.clientCode, `The client was saved without a warning as ${ctx.client2Code}.`];
};
R['TC-018'] = async () => {
  await login('staff'); await kase({ title: 'Dizon vs. Test Respondent', client: ctx.clientCode, type: 'labor', docket: 'RAB-XI-00001-26', court: 'NLRC RAB XI, Davao City' }, 'TC-018_a');
  ctx.case = await idOf('cases'); ctx.caseCode = await code(/RR-\d{4}-\d{4}/); const t = await b.text(); await shot('TC-018_b');
  return [!!ctx.case && /^RR-2026-\d{4}$/.test(ctx.caseCode) && t.includes('Dizon') && t.includes('Atty. Daniel Uy') && t.includes('RAB-XI-00001-26'), `The case was saved as ${ctx.caseCode}. The page showed Ramon Dizon, Atty. Daniel Uy and docket RAB-XI-00001-26.`];
};
R['TC-019'] = async () => {
  await login('staff'); const n = count('legal_cases'); await kase({ title: 'Case Without Client' }); const m = await b.messages(); await shot('TC-019', 'Client');
  return [count('legal_cases') === n && /client/i.test(m), `The case was not saved. Error: "${m}"`];
};
R['TC-020'] = async () => {
  await login('staff'); await kase({ title: 'Final Exam Case to Archive', client: ctx.clientCode }); ctx.arcCase = await idOf('cases');
  await b.goto(`/cases/${ctx.arcCase}/edit`); await b.fill('#status', 'closed'); await b.submitForm(`form[action$="/cases/${ctx.arcCase}"]`);
  await b.goto(`/cases/${ctx.arcCase}`); await shot('TC-020'); const r = q('select status, date_closed from legal_cases where id=?', ctx.arcCase)[0];
  return [r.status === 'closed' && r.date_closed?.startsWith(today), `The case shows Closed with date closed ${r.date_closed?.slice(0, 10)}.`];
};
R['TC-021'] = async () => {
  await login('staff'); await b.goto(`/cases/${ctx.arcCase}`); await b.clickText('Archive case', { navigate: false }); await b.fill('#archive_location', 'Vault Cabinet 3'); await shot('TC-021_a');
  await b.submitForm('form[action$="/archive"]'); const m = await b.messages(); const t = await b.text(); await shot('TC-021_b');
  return [/archived/i.test(m) && t.includes('Vault Cabinet 3'), `Message: "${m}" The case page shows Archived, the date and "Vault Cabinet 3".`];
};
R['TC-022'] = async () => {
  await login('staff'); const c = { title: 'Date Boundary Case', client: ctx.clientCode, status: 'closed', opened: '2026-12-01' };
  await kase({ ...c, closed: '2026-11-30' }); const a = await idOf('cases'); const m = await b.messages(); await shot('TC-022_a', '#date_closed');
  await kase({ ...c, closed: '2026-12-01' }); const d = await idOf('cases'); const s = b.status(); await shot('TC-022_b');
  return [!a && !!d && s === 200 && /date closed/i.test(m), `2026-11-30: rejected with "${m}" 2026-12-01: accepted and the case page opened.`];
};
R['TC-023'] = async () => {
  await login('staff'); await docForm({ title: 'Affidavit of Loss (Final Exam)', type: '3', caseId: ctx.case, loc: 'Cabinet B - Drawer 1' }); await shot('TC-023_a'); await b.submitForm(DF);
  ctx.doc = await idOf('documents'); ctx.docCode = await code(DOC); const st = await field('Status'), h = await field('Currently With'), l = await field('Location'), hi = await hist(); await shot('TC-023_b');
  return [/^DOC-2026-\d{5}$/.test(ctx.docCode ?? '') && st === 'Request In' && h === 'Jessa Mae Torres' && l === 'Cabinet B - Drawer 1' && hi.length === 1, `Saved as ${ctx.docCode}. Status: ${st}; Currently With: ${h}; Location: ${l}; history entries: ${hi.length}.`];
};
R['TC-024'] = async () => {
  await login('staff'); const n = count('documents'); await docForm({ title: '' }); await b.submitForm(DF); const m = await b.messages(); await shot('TC-024', '#title');
  return [count('documents') === n && /title/i.test(m), `The document was not saved. Error: "${m}"`];
};
R['TC-025'] = async () => {
  await login('staff'); const n = count('documents'); const d = { title: 'Lease Agreement (Final Exam)', type: '4' };
  const rows = () => b.evaluate(`document.querySelectorAll('input[type=hidden][name^="parties"]').length`);
  const add = async (i, c) => {
    if (await rows() < i) { await b.evaluate(`[...document.querySelectorAll('button')].find(e=>/Add party/.test(e.textContent)).click()`); await sleep(400); }
    const k = await rows(); if (k < i) return k;
    const set = await b.evaluate(`document.querySelectorAll('input[type=hidden][name^="parties"]')[${i - 1}].value`); if (set) return k;
    await b.evaluate(`[...document.querySelectorAll('button')].find(e=>/Party ${i}:/.test(e.textContent))?.click()`); await sleep(200);
    await b.evaluate(`[...document.querySelectorAll('li button')].find(e=>e.offsetParent&&e.textContent.includes(${JSON.stringify(c)}))?.click()`); await sleep(200);
    return k;
  };
  await docForm(d); await add(1, ctx.clientCode); await shot('TC-025_a', 'Parties');
  await b.submitForm(DF); const m = ((await b.text()).split('\n').find((x) => /need at least 2 parties/i.test(x)) ?? '').trim(); const n1 = count('documents'); await shot('TC-025_b', 'Parties');
  await docForm(d); await add(1, ctx.clientCode); const k2 = await add(2, ctx.client2Code); await b.submitForm(DF); const id = await idOf('documents'); await shot('TC-025_c', 'Parties');
  return [n1 === n && !!m && k2 >= 2 && !!id, k2 ? `1 party: not saved, with "${m}" 2 parties: ${id ? 'saved' : 'not saved'}.` : `Clicking "Add party" did nothing. No party row appeared, so no party could be chosen. Saving was refused with "${m}" The contract with 2 parties could not be recorded.`];
};
R['TC-026'] = async () => {
  await login('staff'); const n = count('documents'); await docForm({ title: 'Affidavit of Loss (Final Exam)', type: '3' }); await b.submitForm(DF); const t = await b.text(); await shot('TC-026');
  return [/may already be recorded/i.test(t) && t.includes(ctx.docCode) && count('documents') === n, `The warning "This document may already be recorded" listed ${ctx.docCode}. No second document was saved.`];
};
R['TC-027'] = async () => {
  await login('staff'); await doc({ title: 'Boundary 30 Days', date: daysAgo(30) }); await doc({ title: 'Boundary 31 Days', date: daysAgo(31) });
  await docForm({ title: 'Boundary 30 Days' }); await b.submitForm(DF); const a = await idOf('documents'); const w = /may already be recorded/i.test(await b.text()); await shot('TC-027_a');
  await docForm({ title: 'Boundary 31 Days' }); await b.submitForm(DF); const c = await idOf('documents'); await shot('TC-027_b');
  return [!a && w && !!c, `Received ${daysAgo(30)} (30 days ago): warning shown: ${yn(w)}, saved: ${yn(a)}. Received ${daysAgo(31)} (31 days ago): saved without a warning: ${yn(c)}.`];
};

// ---- Workflow, versions, notifications ----
R['TC-028'] = async () => {
  await login('staff'); ctx.wf = await doc({ title: 'Demand Letter (Final Exam)', type: '8' }); ctx.wfCode = await code(DOC);
  const m1 = await move(ctx.wf, 'drafting_started'); const s1 = await field('Status'); await shot('TC-028_a');
  const m2 = await move(ctx.wf, 'submitted_for_review', { lawyer_id: '2', remarks: 'Draft ready' }, file('draft_v1.docx')); const s2 = await field('Status'), h = await field('Currently With'); const hi = await hist(); await shot('TC-028_b');
  return [s1 === 'Draft' && s2 === 'Review' && h === 'Atty. Daniel Uy' && hi.length === 3, `"${m1}" changed the status to ${s1}. "${m2}" changed it to ${s2}, with ${h}. The history has 2 new entries (3 in total).`];
};
R['TC-039'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.wf); const a = await actions(); await shot('TC-039', MF);
  const fid = q('select id from document_attachments where document_id=? order by id desc', ctx.wf)[0].id; await b.request('POST', `/documents/${ctx.wf}/movements`, { action: 'approved', attachment_id: fid });
  await b.goto('/documents/' + ctx.wf); const s = await field('Status'); const fin = count('document_attachments', `document_id=${ctx.wf} and is_final=1`);
  return [!a.includes('approved') && s === 'Review' && fin === 0, `Approve was not offered to Staff. After the direct request the status was still ${s} and no file was marked FINAL.`];
};
R['TC-059'] = async () => {
  await login('lawyer'); await b.goto('/notifications'); const row = await b.evaluate(`[...document.querySelectorAll('main li a')].find(a=>a.innerText.includes(${JSON.stringify(ctx.wfCode)}))?.innerText.replace(/\\s+/g,' ')`); await shot('TC-059_a');
  await b.clickText(ctx.wfCode, { scope: 'main li a' }); const p = await P(); await shot('TC-059_b');
  return [/For your review/.test(row ?? '') && p === '/documents/' + ctx.wf, `The list showed "${row?.replace(/ \d+ \w+ ago.*/, '')}" Clicking it opened ${ctx.wfCode}.`];
};
R['TC-013'] = async () => {
  await login('lawyer'); await b.goto('/documents/' + ctx.wf); const a = await actions(); await shot('TC-013_a', MF); await b.goto('/admin/users'); const s = b.status(); await shot('TC-013_b');
  return [a.includes('approved') && s === 403, `Approve offered to the Lawyer: ${yn(a.includes('approved'))}. /admin/users returned ${s}.`];
};
R['TC-029'] = async () => {
  await login('lawyer'); const m1 = await move(ctx.wf, 'revision_required', { remarks: 'Add party address' }); const s1 = await field('Status'); await shot('TC-029_a');
  await login('staff'); const m2 = await move(ctx.wf, 'resubmitted', { lawyer_id: '2', version_notes: 'Added party address' }, file('draft_v2.docx')); const s2 = await field('Status'); const hi = await hist(); await shot('TC-029_b');
  return [s1 === 'Revision' && s2 === 'Review' && hi.length === 5 && hi.some((x) => x.includes('Add party address')), `"${m1}" changed the status to ${s1}. "${m2}" changed it back to ${s2}. Both steps and the remarks are in the history.`];
};
R['TC-037'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.wf); await b.clickText('previous version', { scope: 'button, a, summary, [role=button]', navigate: false }); const f = await files(); await shot('TC-037', 'draft_v2.docx');
  const a = q('select id, version from document_attachments where document_id=? order by version', ctx.wf); const r = await b.evaluate(`fetch('/attachments/${a[0].id}/download').then(r=>r.status)`);
  return [/draft_v2\.docx v2/.test(f) && f.includes('Added party address') && /draft_v1\.docx v1/.test(f) && r === 200, `draft_v2.docx is listed as v2 with the note "Added party address". draft_v1.docx is still listed as v1 and can be downloaded.`];
};
R['TC-038'] = async () => {
  await login('lawyer'); const fid = q('select id from document_attachments where document_id=? and version=2', ctx.wf)[0].id; const m = await move(ctx.wf, 'approved', { attachment_id: String(fid) }, null, 'TC-038_a');
  const s = await field('Status'); await shot('TC-038_b', 'draft_v2.docx'); const fin = q('select version from document_attachments where document_id=? and is_final=1', ctx.wf);
  return [s === 'Approved' && fin.length === 1 && fin[0].version === 2, `"${m}" Status: ${s}. Only v${fin.map((x) => x.version).join(', v')} is marked FINAL.`];
};
R['TC-030'] = async () => {
  await login('staff'); ctx.life = await doc({ title: 'Lifecycle Test' }); ctx.lifeCode = await code(DOC); const seq = [await field('Status')]; const st = async () => seq.push(await field('Status'));
  await move(ctx.life, 'drafting_started'); await st(); await move(ctx.life, 'submitted_for_review', { lawyer_id: '2' }, file('draft_v1.docx')); await st();
  await login('lawyer'); await move(ctx.life, 'approved'); await st(); await login('staff'); await move(ctx.life, 'finalized'); await st(); await move(ctx.life, 'signed', { signed_by: '2' }); await st(); await shot('TC-030_a');
  // release step: also the action checked by TC-041
  await b.goto('/documents/' + ctx.life); await b.fill(`${MF} input[type=radio][name=action][value=released_to_client]`, true); await b.fill(`${MF} [name=received_by]`, 'Ramon Dizon'); await sleep(300);
  ctx.relNote = (await b.text()).match(/Approved \(FINAL\) version:[\s\S]{0,80}?draft_v1\.docx[^\n]*/)?.[0]?.replace(/\s+/g, ' ') ?? ''; await shot('TC-041_a', 'Approved (FINAL) version'); state.shots.pop();
  await b.submitForm(MF); await st(); const hi = await hist(); await shot('TC-030_b'); const l = log('%' + ctx.lifeCode).length;
  return [seq.join() === 'Request In,Draft,Review,Approved,Finalized,Signature & Sealed,Released' && hi.length === 7 && l >= 7, `Status order: ${seq.join(' > ')}. The history has ${hi.length} entries and the Activity Log has ${l} entries for ${ctx.lifeCode}.`];
};
R['TC-031'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.life); const hi = await hist(); const w = ['Released to Client', 'Signed & Sealed', 'Finalized', 'Approved', 'Submitted for Review', 'Drafting Started', 'Request In']; await shot('TC-031', 'Tracking History'); const s = await field('Status');
  return [hi.length === 7 && w.every((x, i) => hi[i].startsWith(x)) && hi.every((x) => /Logged by/.test(x)) && s === 'Released', `${hi.length} entries, newest first: ${hi.map((x, i) => (x.startsWith(w[i]) ? w[i] : x.slice(0, 25))).join(', ')}. Each shows who logged it. The status is ${s}.`];
};
R['TC-041'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.life); const hi = await hist(); const s = await field('Status'); state.shots.push('TC-041_a'); await shot('TC-041_b', 'Tracking History');
  return [/FINAL/.test(ctx.relNote) && s === 'Released' && hi[0].includes('Ramon Dizon'), `Before saving, the form showed "${ctx.relNote}" The status became ${s}, and the newest history entry shows it was received by Ramon Dizon.`];
};
R['TC-032'] = async () => {
  await login('admin'); await b.goto('/documents/' + ctx.life); const a = (await hist()).length;
  const ctl = await b.evaluate(`(() => { const h=[...document.querySelectorAll('h2,h3')].find(e=>/Tracking History/i.test(e.textContent)); let x=h; while(x && !x.querySelector('li')) x=x.parentElement; return [...x.querySelectorAll('a,button')].filter(e=>/edit|delete|remove/i.test(e.textContent)).length; })()`); await shot('TC-032', 'Tracking History');
  const mid = q('select id from document_movements where document_id=? limit 1', ctx.life)[0].id; const d = await b.request('DELETE', `/documents/${ctx.life}/movements/${mid}`); const p = await b.request('PATCH', `/documents/${ctx.life}/movements/${mid}`, { remarks: 'x' }); const c = count('document_movements', `document_id=${ctx.life}`);
  return [ctl === 0 && [404, 405].includes(d.status) && [404, 405].includes(p.status) && a === c, `Edit or Delete controls in the history: ${ctl}. The delete request returned ${d.status} and the edit request returned ${p.status}. The history still has ${c} entries.`];
};
R['TC-033'] = async () => {
  await login('staff'); const id = await doc({ title: 'Time Check' }); const now = new Date(); const office = now.toLocaleString('en-US', { timeZone: 'Asia/Manila', month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  await move(id, 'forwarded', { to_user_id: '4', remarks: `Office clock: ${office}` }); const h = (await hist())[0]; await shot('TC-033', 'Tracking History');
  const m = h.match(/([A-Z][a-z]{2} \d{2}, \d{4}) · (\d{2}:\d{2} [AP]M)/); const diff = Math.abs(Math.round((now - new Date(`${m[1]} ${m[2]} GMT+0800`)) / 6e4));
  return [diff <= 2, diff <= 2 ? `The office time was ${office} and the history showed ${m[1]}, ${m[2]}.` : `The office time was ${office}, but the history showed ${m[1]}, ${m[2]}. The difference is ${diff} minutes (${(diff / 60).toFixed(1)} hours).`];
};
R['TC-034'] = async () => {
  await login('staff'); ctx.up = await doc({ title: 'Upload Test' }); const m = await attach(ctx.up, file('sample.pdf')); const f = await files(); await shot('TC-034', 'sample.pdf');
  const a = q('select id from document_attachments where document_id=?', ctx.up)[0].id; ctx.fileUrl = `/attachments/${a}/download?inline=1`; const r = await b.evaluate(`fetch(${JSON.stringify(ctx.fileUrl)}).then(async r=>[r.status,r.headers.get('content-type'),(await r.text()).slice(0,4)].join(' '))`);
  return [/sample\.pdf v1/.test(f) && /Jessa Mae Torres/.test(f) && r === '200 application/pdf %PDF', `"${m}" sample.pdf is listed as v1 with its size and the uploader Jessa Mae Torres. View opened the PDF.`];
};
R['TC-035'] = async () => {
  await login('staff'); const a = await attach(ctx.up, big('qa_10240KB.pdf')); await shot('TC-035_a', 'qa_10240KB.pdf'); const c = await attach(ctx.up, big('qa_10241KB.pdf')); await shot('TC-035_b', 'form[action$="/attachments"]'); const f = await files();
  return [f.includes('qa_10240KB.pdf') && !f.includes('qa_10241KB.pdf') && /10 MB/.test(c), `10,240 KB: "${a}" 10,241 KB: rejected with "${c}"`];
};
R['TC-036'] = async () => {
  await login('staff'); const ms = []; for (const [i, f] of ['setup.exe', 'notes.txt'].entries()) { ms.push(await attach(ctx.up, file(f))); await shot('TC-036_' + 'ab'[i], 'form[action$="/attachments"]'); } const f = await files();
  return [ms.every((m) => /Allowed file types/i.test(m)) && !/setup\.exe|notes\.txt/.test(f), `setup.exe: "${ms[0]}" notes.txt: "${ms[1]}" Neither file is listed.`];
};
R['TC-011'] = async () => {
  await b.logout(); await b.goto(ctx.fileUrl); const p = await P(); await shot('TC-011');
  return [p === '/login', `Opening the file link while signed out went to ${p}. The file was not shown.`];
};
R['TC-040'] = async () => {
  await login('staff'); const id = await doc({ title: 'Draft With Supporting File' }); await move(id, 'drafting_started'); await attach(id, file('sample.pdf')); await move(id, 'submitted_for_review', { lawyer_id: '2' }, file('draft_v1.docx')); const f = await files(); await shot('TC-040', 'draft_v1.docx'); ctx.second = id;
  return [/draft_v1\.docx v1/.test(f) && /sample\.pdf v1/.test(f), 'Files & Versions lists draft_v1.docx as v1 and sample.pdf as a separate v1.'];
};
R['TC-042'] = async () => {
  await login('staff'); const id = await doc({ title: 'No Final Version' }); await attach(id, file('sample.pdf')); await login('lawyer'); await move(id, 'status_corrected', { corrected_status: 'signed_sealed', remarks: 'Test setup: signed on paper' });
  await login('staff'); await b.goto('/documents/' + id); await b.fill(`${MF} input[type=radio][name=action][value=released_to_client]`, true); await sleep(300);
  const w = (await b.evaluate(`[...document.querySelectorAll('p')].find(e=>e.offsetParent&&/No file is marked/.test(e.textContent))?.innerText`)) ?? ''; await shot('TC-042', 'No file is marked');
  return [/No file is marked FINAL/.test(w), `The release form showed "${w}"`];
};
R['TC-043'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.wf); await notarial('603'); await shot('TC-043_a', '#doc_no'); await b.submitForm('form[action$="/notarial-entry"]'); const m = await b.messages(); await shot('TC-043_b', 'Notarial Register'); const e = q('select * from notarial_entries where document_id=?', ctx.wf)[0];
  return [!!e && e.doc_no === 603 && e.page_no === 151 && /603/.test(m), `Message: "${m}" The same entry is shown on the document page.`];
};
R['TC-044'] = async () => {
  await login('lawyer'); await move(ctx.second, 'approved', { attachment_id: String(q("select id from document_attachments where document_id=? and original_name like 'draft%'", ctx.second)[0].id) });
  await login('staff'); await b.goto('/documents/' + ctx.second); await notarial('603'); await b.submitForm('form[action$="/notarial-entry"]'); const m = await b.messages(); await shot('TC-044', '#doc_no');
  return [count('notarial_entries', `document_id=${ctx.second}`) === 0 && /already used/i.test(m), `Rejected with "${m}" No entry was saved for the second document.`];
};

// ---- Search, dashboard, reports ----
R['TC-045'] = async () => { await login('staff'); await search(ctx.docCode); const p = await P(); await shot('TC-045'); return [p === '/documents/' + ctx.doc, `Searching ${ctx.docCode} opened that document directly.`]; };
R['TC-046'] = async () => {
  await login('staff'); await b.goto('/notarial-register'); await b.fill('#doc_no', '603'); await b.fill('#series', '2026'); await b.submitForm('form[action$="/notarial-register"]'); const t = await b.evaluate(`document.querySelector('main').innerText`); await shot('TC-046'); const codes = [...new Set(t.match(/DOC-2026-\d{5}/g) ?? [])];
  return [codes.length === 1 && codes[0] === ctx.wfCode, `The register listed only ${codes.join(', ')} for Doc. No. 603, Series 2026.`];
};
R['TC-047'] = async () => { await login('staff'); await search('ZZZ-NO-MATCH-999'); const l = (await b.text()).split('\n').find((x) => /no results/i.test(x)); await shot('TC-047'); return [!!l && b.status() === 200, `The page showed "${l?.trim()}". No error page appeared.`]; };
R['TC-012'] = async () => {
  await login('staff'); let ran = 0; const out = [];
  for (const [i, s] of ["' OR 1=1 --", '<script>alert(1)</script>'].entries()) { await b.goto('/dashboard'); await search(s); if (await b.evaluate(`[...document.scripts].some(x=>x.textContent.trim()==='alert(1)')`)) ran++; const l = (await b.text()).split('\n').find((x) => /no results/i.test(x)); out.push([b.status(), l?.trim()]); await shot('TC-012_' + 'ab'[i]); }
  return [ran === 0 && out.every(([c, l]) => c === 200 && l), `SQL text: "${out[0][1]}". Script text: "${out[1][1]}", shown as text only. No error page appeared and no script ran.${/&(#039|lt|amp);/.test(out[0][1] + out[1][1]) ? ' Note: the page shows HTML codes such as &#039; instead of the typed character (DEF-007).' : ' The text is shown exactly as typed.'}`];
};
R['TC-048'] = async () => {
  await login('staff'); const t = await b.text(); await shot('TC-048'); const card = (l) => Number(t.match(new RegExp(l + '\\s*\\n+\\s*(\\d+)'))?.[1]); const c = [card('Active Cases'), card('Documents In Process'), card('Awaiting Review'), card('Pending My Action')];
  const found = async (u) => { await b.goto(u); return Number((await b.text()).match(/([\d,]+) (?:documents?|cases?) found/)?.[1].replace(',', '')); };
  let k = 0; for (const s of ['open', 'active', 'on_hold']) k += await found('/cases?status=' + s);
  const g = [k, await found('/documents?show=in_process'), await found('/documents?status=for_review'), await found('/documents?show=in_process&holder=me')];
  return [c.join() === g.join(), `Dashboard and list counts: Active Cases ${c[0]} and ${g[0]}; Documents In Process ${c[1]} and ${g[1]}; Awaiting Review ${c[2]} and ${g[2]}; Pending My Action ${c[3]} and ${g[3]}.`];
};
R['TC-049'] = async () => {
  await login('staff'); const p = Number((await b.text()).match(/Pending My Action\s*\n+\s*(\d+)/)?.[1]); const g = await b.evaluate(`(() => { const h=[...document.querySelectorAll('h2,h3')].find(e=>/My Action Queue/i.test(e.textContent)); let x=h; while(x && !x.querySelector('li')) x=x.parentElement; return x.innerText; })()`); await shot('TC-049', 'My Action Queue');
  const lines = g.split('\n').map((x) => x.trim()).filter(Boolean); const names = /^(immediate attention|due soon|high( priority)?|routine|on hold)$/i; const c = []; lines.forEach((l, i) => { if (names.test(l)) { const n = lines.slice(i + 1, i + 4).find((x) => /^\d+$/.test(x)); if (n) c.push([l, Number(n)]); } }); const sum = c.reduce((a, x) => a + x[1], 0);
  return [sum === p && p > 0, `Queue groups: ${c.map((x) => x.join(' ')).join(', ')}; total ${sum}. Pending My Action: ${p}.`];
};
const REP = '/reports/documents?status=for_review&from=2020-01-01&to=' + today;
R['TC-050'] = async () => {
  await login('admin'); await b.goto(REP); const t = await b.evaluate(`[...document.querySelectorAll('tbody tr')].map(r=>r.innerText)`); ctx.rep = t.map((x) => x.match(DOC)?.[0]).filter(Boolean); await shot('TC-050'); const bad = ctx.rep.filter((c) => q('select status from documents where tracking_code=?', c)[0].status !== 'for_review').length; const n = count('documents', "status='for_review' and deleted_at is null");
  return [bad === 0 && ctx.rep.length === n && n > 0, `The report listed ${ctx.rep.length} documents. All of them are in Review, and the system has ${n} documents in Review.`];
};
R['TC-051'] = async () => {
  await login('admin'); await b.goto(REP); await shot('TC-051'); const c = await b.evaluate(`fetch(${JSON.stringify(REP + '&format=csv')}).then(async r=>({t:r.headers.get('content-type'),b:await r.text()}))`); fs.writeFileSync(path.join(EVD, 'TC-051_documents_report.csv'), c.b); const codes = c.b.match(/DOC-\d{4}-\d{5}/g) ?? [];
  return [/csv/.test(c.t) && [...codes].sort().join() === [...ctx.rep].sort().join(), `The CSV has ${codes.length} tracking codes, the same ones as the ${ctx.rep.length} in the report.`];
};

// ---- Delete, log, special features ----
R['TC-052'] = async () => {
  await login('admin'); ctx.del = await doc({ title: 'Delete Me', holder: '1' }); ctx.delCode = await code(DOC); await b.submitForm(`form[action$="/documents/${ctx.del}"]`); const m = await b.messages(); await b.goto('/documents?q=' + ctx.delCode); const a = /0 documents found/.test(await b.text()); await b.goto('/documents?view=deleted'); const d = (await b.text()).includes(ctx.delCode); await shot('TC-052');
  return [a && d, `"${m}" It is no longer in Documents and is listed in Deleted records.`];
};
R['TC-053'] = async () => {
  await login('admin'); const n = count('document_movements', `document_id=${ctx.del}`); await b.goto('/documents?view=deleted'); await b.submitForm(`form[action$="/documents/${ctx.del}/restore"]`); const m = await b.messages(); await b.goto('/documents/' + ctx.del); const c = await code(DOC), h = (await hist()).length; await shot('TC-053');
  return [c === ctx.delCode && h === n, `"${m}" The document opened with the same code and its ${h} history entry.`];
};
R['TC-054'] = async () => {
  await login('admin'); const t = log('%' + ctx.clientCode + '%').find((x) => x.action === 'created'), d = log('%' + ctx.wfCode).find((x) => x.action === 'moved'); const ok = [];
  await b.goto('/admin/activity-logs'); const name = await b.evaluate(`document.querySelector('main form input:not([type=date]):not([type=hidden])').name`);
  for (const [i, c] of [ctx.clientCode, ctx.wfCode].entries()) { await b.goto(`/admin/activity-logs?${name}=${c}`); ok.push((await b.text()).includes(c) && (await b.text()).includes('127.0.0.1')); await shot('TC-054_' + 'ab'[i]); }
  return [ok.every(Boolean) && !!t?.ip && !!d?.ip, `The log lists "${t?.description}" by ${t?.name}, and "${d?.description}" by ${d?.name}. Both show the IP address ${t?.ip}.`];
};
R['TC-055'] = async () => { await login('staff'); const menu = await b.evaluate(`[...document.querySelectorAll('a')].some(a=>/activity-logs/.test(a.href))`); await b.goto('/admin/activity-logs'); const s = b.status(); await shot('TC-055'); return [!menu && s === 403, `Menu item shown to Staff: ${yn(menu)}. The address returned ${s}.`]; };
R['TC-060'] = async () => {
  await login('staff'); const id = await doc({ title: 'Own Action Test' }); const n = () => b.evaluate(`fetch('/notifications/count',{headers:{Accept:'application/json'}}).then(r=>r.json()).then(j=>j.count)`); const a = await n(); await move(id, 'drafting_started'); const c = await n(); await b.goto('/notifications'); await shot('TC-060');
  return [typeof a === 'number' && a === c, `The unread count was ${a} before and ${c} after.`];
};
R['TC-061'] = async () => {
  await login('lawyer'); ctx.conf = await doc({ title: 'Confidential Settlement', conf: true, holder: '3' }); ctx.confCode = await code(DOC); await login('clerk'); await b.goto('/search?q=Confidential+Settlement'); const l = (await b.text()).includes(ctx.confCode); await shot('TC-061_a');
  await b.goto('/documents/' + ctx.conf); const s = b.status(); await shot('TC-061_b'); const e = log('%refused access%' + ctx.confCode)[0]; await login('admin'); await b.goto('/admin/activity-logs'); await shot('TC-061_c');
  return [!l && s === 403 && e?.name === 'Rodel Navarro', `Shown in search: ${yn(l)}. The address returned ${s}. The Activity Log has "${e?.description}" by ${e?.name}.`];
};
R['TC-062'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.conf); const s = b.status(); const t = await b.text(); await shot('TC-062'); const e = log('Opened confidential%' + ctx.confCode).find((x) => x.name === 'Jessa Mae Torres');
  return [s === 200 && /confidential/i.test(t) && !!e, `The document opened with the Confidential label. The Activity Log has "${e?.description}" by ${e?.name}.`];
};
R['TC-063'] = async () => {
  await login('lawyer'); await b.goto('/documents/' + ctx.doc); await b.clickText('Change urgency', { navigate: false }); await b.fill('form[action$="/urgency"] select[name=urgency]', 'critical'); await b.fill('form[action$="/urgency"] [name=reason]', 'Hearing moved to tomorrow'); await shot('TC-063_a');
  await b.submitForm('form[action$="/urgency"]'); const m = await b.messages(); const h = (await hist())[0]; await shot('TC-063_b', 'Tracking History');
  return [/Critical/.test(m) && /Hearing moved to tomorrow/.test(h), `"${m}" The history has "${h.match(/Urgency: .*?tomorrow/)?.[0]}".`];
};
R['TC-064'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.doc); const c = await b.has('Change urgency'); await shot('TC-064'); const r = await b.request('POST', `/documents/${ctx.doc}/urgency`, { urgency: 'low', reason: 'x' }); const u = q('select urgency from documents where id=?', ctx.doc)[0].urgency;
  return [!c && r.status === 403 && u === 'critical', `Change urgency shown to Staff: ${yn(c)}. The request returned ${r.status} and the urgency is still Critical.`];
};
R['TC-065'] = async () => {
  await login('staff'); const F = 'form[action$="/hold"]'; await b.goto('/documents/' + ctx.doc); await b.submitForm(F); const m1 = (await b.text()).match(/Say what it is waiting for[^\n]*/)?.[0]; await shot('TC-065_a');
  await b.goto('/documents/' + ctx.doc); await b.clickText('Put on hold', { navigate: false }); await b.fill(F + ' [name=reason]', "Waiting for the client's TCT copy"); await b.submitForm(F); const m2 = await b.messages(); const s = (await b.text()).includes("Waiting for the client's TCT copy"); await shot('TC-065_b');
  await b.submitForm(F); const m3 = await b.messages(); const h = q('select on_hold_since o from documents where id=?', ctx.doc)[0].o;
  return [!!m1 && /on hold/i.test(m2) && s && h === null, `Blank reason: rejected with "${m1}" With a reason: "${m2}" and the reason was shown. Resume: "${m3}"`];
};
R['TC-066'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.doc); const s1 = await field('Status'); const m = await move(ctx.doc, 'sent_out', { destination: 'RTC Branch 12, Davao City', purpose: 'Filing in court / agency', carried_by: 'Mario Santos' }, null, 'TC-066_a'); const s2 = await field('Status'); const t = await b.text(); await shot('TC-066_b');
  await b.goto('/dashboard'); const d = (await b.text()).includes('RTC Branch 12'); await shot('TC-066_c', 'Out of Office');
  return [s1 === s2 && /out of the office/i.test(t) && t.includes('Mario Santos') && d, `"${m}" The page shows the place, purpose and Mario Santos. The status stayed ${s2}. It is also in the Out of Office list of the Dashboard.`];
};
R['TC-067'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.doc); const a = await actions(); await shot('TC-067_a', MF); const m = await move(ctx.doc, 'returned_to_office'); const c = await actions(); await shot('TC-067_b', MF);
  return [a.join() === 'returned_to_office' && c.includes('drafting_started'), `While it was out, the only step offered was Returned to office. After "${m}", Start drafting was offered again.`];
};
R['TC-068'] = async () => {
  await login('staff'); const m = await move(ctx.life, 'archived', { location: 'Archive Room - Box 4' }, null, 'TC-068_a'); const s = await field('Status'), l = await field('Location'); await shot('TC-068_b');
  return [s === 'Archived' && l === 'Archive Room - Box 4', `"${m}" Status: ${s}; Location: ${l}.`];
};
R['TC-069'] = async () => {
  await login('staff'); await b.goto('/documents/' + ctx.life); const btn = await b.evaluate(`[...document.querySelectorAll('button')].some(e=>e.offsetParent&&/Unarchive/.test(e.textContent))`); await shot('TC-069_a'); await b.request('POST', `/documents/${ctx.life}/movements`, { action: 'unarchived', remarks: 'x' }); const s1 = q('select status from documents where id=?', ctx.life)[0].status;
  await login('lawyer'); await b.goto('/documents/' + ctx.life); await b.clickText('Unarchive', { navigate: false }); await b.fill('#archive_remarks', 'Client asked for a certified copy'); await shot('TC-069_b'); await b.submitForm('form:has(#archive_remarks)'); const m = await b.messages(); const s2 = await field('Status'); await shot('TC-069_c');
  return [!btn && s1 === 'archived' && s2 === 'Released', `Unarchive shown to Staff: ${yn(btn)}, and the direct request left it Archived. Lawyer: "${m}"`];
};
R['TC-070'] = async () => {
  await login('staff'); await b.goto('/clients/' + ctx.client); await b.fill('#id_type', "Driver's License"); await b.fill('#id_number', 'D12-88-013540'); await b.upload('#scan', [file('sample.pdf')]); await b.submitForm('form[action$="/ids"]'); const m = await b.messages(); await shot('TC-070', "Driver's License");
  const i = q('select id from client_ids where client_id=? order by id desc', ctx.client)[0].id; const r = await b.evaluate(`fetch('/client-ids/${i}/scan').then(r=>r.status+' '+r.headers.get('content-type'))`); const e = log('Viewed the scanned%' + ctx.clientCode)[0];
  return [r === '200 application/pdf' && !!e, `"${m}" The scan opened as a PDF. The Activity Log has "${e?.description}" by ${e?.name}.`];
};
R['TC-071'] = async () => {
  await login('staff'); const n = count('client_ids'); await b.goto('/clients/' + ctx.client); await b.fill('#id_type', 'Passport'); await b.fill('#id_number', 'P1234567'); await b.upload('#scan', [file('draft_v1.docx')]); await b.submitForm('form[action$="/ids"]'); const m = await b.messages(); await shot('TC-071', '#scan');
  return [/PDF, JPG or PNG/.test(m) && count('client_ids') === n, `Rejected with "${m}" The ID was not added.`];
};
R['TC-072'] = async () => { await login('staff'); await b.goto('/clients/' + ctx.client); const t = await b.text(); await shot('TC-072', ctx.caseCode); return [t.includes(ctx.caseCode) && t.includes(ctx.docCode), `The profile lists case ${ctx.caseCode} and document ${ctx.docCode}.`]; };
R['TC-073'] = async () => {
  await login('staff'); await b.goto('/clients/create'); await b.fill('input[name=client_type][value=company]', true); for (const [k, v] of Object.entries({ company_name: 'Final Exam Trading Corp.', representative: 'Nora Lim', contact_number: '0919 888 0002' })) await b.fill('#' + k, v);
  await b.submitForm(CF); const id = await idOf('clients'); if (!id) throw new Error(await b.messages()); const before = q('select is_retainer r from clients where id=?', id)[0].r;
  await b.goto(`/clients/${id}/edit`); await b.fill('input[name=category][value=retainer]', true); await b.submitForm(`form[action$="/clients/${id}"]`); await b.goto('/clients/' + id); const a = await b.has('Retainer client'); await shot('TC-073_a');
  await b.goto('/clients?q=Final+Exam+Trading'); const row = await b.evaluate(`[...document.querySelectorAll('tbody tr')].find(r=>r.innerText.includes('Final Exam Trading'))?.innerText.replace(/\\s+/g,' ')`); await shot('TC-073_b');
  return [before === 0 && a && /Retainer/.test(row ?? ''), 'The client was a regular client before. After saving, both the profile and the Clients list show Retainer.'];
};

// ---- Backup and restore (last, because Restore replaces the test data) ----
R['TC-056'] = async () => {
  await login('admin'); await b.goto('/admin/backups'); await b.submitForm('form[action$="/admin/backups"]'); const m = await b.messages(); ctx.backup = m.match(/remitio-dts-backup-[\w-]+\.zip/)[0]; await shot('TC-056');
  const r = await b.evaluate(`fetch('/admin/backups/${ctx.backup}/download').then(async r=>{const a=new Uint8Array(await r.arrayBuffer());const t=new TextDecoder('latin1').decode(a);return {s:r.status,z:t.slice(0,2),n:a.length,names:[...new Set(t.match(/[\\w.\\/-]+\\.(json|sql|sqlite|jsonl|pdf|docx)/g)||[])].slice(0,60)}})`);
  const db = r.names.find((x) => /json|sql/.test(x)), up = r.names.some((x) => /documents\//.test(x));
  return [r.s === 200 && r.z === 'PK' && !!db && up, `"${m}" The download is a valid .zip (${(r.n / 1048576).toFixed(1)} MB) with the database data and the uploaded files.`];
};
R['TC-057'] = async () => {
  await login('admin'); const n = count('documents'); const go = async (c, p) => { await b.goto('/admin/backups'); await b.fill('#backup', ctx.backup); await b.fill('#confirm', c); await b.fill('#password', p); await b.submitForm('form[action$="/backups/restore"]'); return b.messages(); };
  const a = await go('restore', 'password'); await shot('TC-057_a', '#confirm'); const c = await go('RESTORE', 'WrongPass1'); await shot('TC-057_b', '#confirm'); const n2 = count('documents');
  return [/RESTORE in capital/.test(a) && /password is incorrect/i.test(c) && n === n2, `Small letters: "${a}" Wrong password: "${c}" The system still has ${n2} documents.`];
};
R['TC-058'] = async () => {
  await login('admin'); await client({ last_name: 'Probe', first_name: 'Backup', civil_status: 'single', gender: 'male', contact_number: '0920 111 2222' }); await b.submitForm(CF); const a = count('clients', "last_name='Probe'"); await shot('TC-058_a');
  await b.goto('/admin/backups'); await b.fill('#backup', ctx.backup); await b.fill('#confirm', 'RESTORE'); await b.fill('#password', 'password'); await b.submitForm('form[action$="/backups/restore"]'); const p = await P(); const m = (await b.text()).match(/The backup was restored[^\n]*/)?.[0] ?? (await b.messages()); await shot('TC-058_b');
  await login('admin'); await b.goto('/clients?q=Probe'); await shot('TC-058_c'); const d = count('clients', "last_name='Probe'"), r = count('clients', `client_code='${ctx.clientCode}'`);
  return [a === 1 && p === '/login' && d === 0 && r === 1, `The user was signed out with "${m.replace(/ A safety copy.*/, '')}" After signing in again, Backup Probe was gone and ${ctx.clientCode} Ramon Dizon was still there.`];
};

const only = process.argv.slice(2);
for (const t of tests) if (!R[t.id]) throw new Error('no steps for ' + t.id);
// TC-072 runs early because the profile lists only the client's latest 10 documents
const order = Object.keys(R).filter((x) => x !== 'TC-072'); order.splice(order.indexOf('TC-024'), 0, 'TC-072');
for (const id of order) {
  if (only.length && !only.includes(id)) continue;
  state.shots = [];
  try {
    const [ok, actual] = await R[id]();
    const all = load(RES);
    all[id] = { status: ok ? 'Passed' : 'Failed', actual: actual.replace(/\s+/g, ' ').trim(), evidence: [...state.shots], at: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Manila' }).slice(0, 16) };
    fs.writeFileSync(RES, JSON.stringify(all, null, 1)); console.log(`${ok ? 'ok  ' : 'FAIL'} ${id} ${all[id].actual}`);
  } catch (e) { console.log(`ERR  ${id} ${e.message.split('\n')[0]} @ ${await P().catch(() => '?')}`); }
  fs.writeFileSync(CTX, JSON.stringify(ctx, null, 1));
}
b.close();
