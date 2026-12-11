// Batch 4: integration tests + re-execution of TC-031 (test-script defect) + TC-008 evidence retake
import * as b from './cdp.mjs';
import fs from 'node:fs';
await b.connect();
const ctxFile = new URL('../reports/context.json', import.meta.url);
const ctx = JSON.parse(fs.readFileSync(ctxFile)); const save = () => fs.writeFileSync(ctxFile, JSON.stringify(ctx, null, 2));
const path = async () => new URL(await b.url()).pathname;
const field = async (label) => (await b.text()).match(new RegExp(label + '\\s*\\n+\\s*([^\\n]+)', 'i'))?.[1]?.trim();
const histEntries = () => b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Tracking History/i.test(e.textContent)); const box = h?.closest('section, .rounded-xl') ?? h?.parentElement?.parentElement; return (box?.innerText ?? '').replace(/\\([^)]*ago\\)/g,'').replace(/\\s+/g,' '); })()`);
const scrollHeading = (re) => b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => ${re}.test(e.textContent)); h?.scrollIntoView({block:'start'}); window.scrollBy(0,-80); return !!h; })()`);

// TC-008 evidence retake (Files & Versions panel)
await b.login('admin@remitio.test');
await b.goto(`/documents/${ctx.docId}`);
await scrollHeading('/Files/i'); await b.shot('TC-008_b_files_versions');
const filesText = await b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Files/i.test(e.textContent)); return (h?.closest('section, .rounded-xl')?.innerText ?? '').replace(/\\s+/g,' ').slice(0,500); })()`);
console.log('FILES PANEL:', filesText);

// TC-031 re-executed, relative times ignored
{
    await scrollHeading('/Tracking History/i');
    const ctrls = await b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Tracking History/i.test(e.textContent)); const box = h?.closest('section, .rounded-xl'); return [...(box?.querySelectorAll('a,button') ?? [])].map(e=>e.textContent.trim()).filter(t=>/edit|delete|remove/i.test(t)); })()`);
    await b.shot('TC-031_history_no_controls');
    const h1 = await histEntries();
    const d = await b.request('DELETE', `/documents/${ctx.docId}/movements/1`);
    const p = await b.request('PATCH', `/documents/${ctx.docId}/movements/1`, { remarks: 'tampered' });
    await b.goto(`/documents/${ctx.docId}`); const h2 = await histEntries();
    const count = h1.match(/Tracking History \((\d+)\)/)?.[1];
    const ok = ctrls.length === 0 && [404, 405].includes(d.status) && [404, 405].includes(p.status) && h1 === h2;
    b.record('TC-031', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-031_history_no_controls'],
        actual: `Edit/Delete controls in Tracking History: ${ctrls.length ? ctrls.join(', ') : 'none'}. DELETE movement -> HTTP ${d.status}; PATCH movement -> HTTP ${p.status}. History before/after: ${count} entries, identical: ${h1 === h2}.`,
        remarks: 'Re-executed: the first run compared the history text including relative times ("2 seconds ago"), which change between reads, and reported "unchanged: false". The re-run ignores the relative times.' });
}

// TC-044 Client -> Case -> Document across screens (Staff)
await b.login('secretary@remitio.test');
{
    const out = [];
    await b.goto(`/clients/${ctx.clientId}`); let t = await b.text();
    out.push(`Client profile: client ${ctx.clientCode} ${t.includes(ctx.clientCode)}, case ${ctx.caseCode} ${t.includes(ctx.caseCode)}, document ${ctx.docCode} ${t.includes(ctx.docCode)}`);
    const c1 = t.includes(ctx.clientCode) && t.includes(ctx.caseCode) && t.includes(ctx.docCode);
    await b.shot('TC-044_a_client_profile', { full: true });
    await b.goto(`/cases/${ctx.caseId}`); t = await b.text();
    out.push(`Case page: case ${ctx.caseCode} ${t.includes(ctx.caseCode)}, client ${t.includes('QA-Delacruz')}, document ${ctx.docCode} ${t.includes(ctx.docCode)}`);
    const c2 = t.includes(ctx.caseCode) && t.includes(ctx.docCode) && t.includes('QA-Delacruz');
    await b.shot('TC-044_b_case_page', { full: true });
    await b.goto('/documents?q=QA+Demand+Letter'); t = await b.text();
    out.push(`Documents list: ${ctx.docCode} ${t.includes(ctx.docCode)}, title ${t.includes('QA Demand Letter for Collection')}, case ${t.includes(ctx.caseCode)}`);
    const c3 = t.includes(ctx.docCode) && t.includes('QA Demand Letter for Collection');
    await b.shot('TC-044_c_documents_list');
    await b.goto('/search?q=' + ctx.docCode); const p = await path(); t = await b.text();
    out.push(`Search ${ctx.docCode}: opened ${p}, title ${t.includes('QA Demand Letter for Collection')}, client ${t.includes('QA-Delacruz')}, case ${t.includes(ctx.caseCode)}`);
    const c4 = p === `/documents/${ctx.docId}` && t.includes(ctx.caseCode);
    await b.shot('TC-044_d_search_opens_document');
    b.record('TC-044', { status: c1 && c2 && c3 && c4 ? 'Pass' : 'Fail', evidence: ['TC-044_a_client_profile', 'TC-044_b_case_page', 'TC-044_c_documents_list', 'TC-044_d_search_opens_document'], actual: out.join('. ') + '.' });
}

// TC-045 Tracking -> Notification -> Dashboard (Staff then Lawyer)
{
    await b.goto('/documents/create');
    await b.fill('#title', 'QA Integration Review'); await b.fill('#document_type_id', '8');
    await b.pick('#client_id', ctx.clientCode); await b.fill('#date_received', '2026-12-11'); await b.fill('#current_holder_id', '3');
    await b.submitForm('form[action$="/documents"]');
    if (/\/create$/.test(await path())) { await b.fill('input[name=confirm_duplicate]', true); await b.submitForm('form[action$="/documents"]'); }
    const id = (await path()).match(/documents\/(\d+)/)[1]; const code = (await b.text()).match(/DOC-\d{4}-\d{5}/)[0];
    ctx.intDocId = id; ctx.intDocCode = code; save();
    const mv = async (action, f = {}, file) => { await b.goto(`/documents/${id}`); await b.fill(`input[name=action][value=${action}]`, true); for (const [k, v] of Object.entries(f)) await b.fill(k, v); if (file) await b.upload('#file', [file]); await b.submitForm('form[action$="/movements"]'); };
    await mv('drafting_started');
    await mv('submitted_for_review', { '#lawyer_id': '2' }, '../test-data/qa_draft_v1.docx');
    const staffSide = `${await field('STATUS')} / with ${await field('CURRENTLY WITH')}`;
    await b.shot('TC-045_a_staff_submitted');

    await b.login('attorney@remitio.test');
    const cnt1 = await b.evaluate(`fetch('/notifications/count',{headers:{Accept:'application/json'}}).then(r=>r.text())`);
    await b.goto('/notifications'); const nt = await b.text();
    const line = nt.split('\n').find((l) => l.includes(code)) ?? '';
    const ctxLine = await b.evaluate(`(() => { const a = [...document.querySelectorAll('a')].find(a => a.textContent.includes(${JSON.stringify(code)})); return a ? a.innerText.replace(/\\s+/g,' ') : ''; })()`);
    await b.shot('TC-045_b_lawyer_notifications');
    await b.evaluate(`(() => { const a = [...document.querySelectorAll('a')].find(a => a.textContent.includes(${JSON.stringify(code)})); a.click(); })()`);
    await new Promise((r) => setTimeout(r, 1500));
    const opened = await path(); const st = await field('STATUS'); const holder = await field('CURRENTLY WITH');
    await b.shot('TC-045_c_opened_from_notification');
    const cnt2 = await b.evaluate(`fetch('/notifications/count',{headers:{Accept:'application/json'}}).then(r=>r.text())`);
    await b.goto('/documents?holder=me'); const mine = (await b.text()).includes(code);
    await b.shot('TC-045_d_lawyer_with_me');
    const ok = !!ctxLine && /review/i.test(ctxLine) && opened === `/documents/${id}` && /review/i.test(st ?? '') && /Daniel Uy/.test(holder ?? '') && mine;
    b.record('TC-045', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-045_a_staff_submitted', 'TC-045_b_lawyer_notifications', 'TC-045_c_opened_from_notification', 'TC-045_d_lawyer_with_me'],
        actual: `Staff recorded ${code} and submitted it (${staffSide}). Lawyer unread count before opening: ${cnt1}. Notification shown: "${ctxLine.slice(0, 160)}". Clicking it opened ${opened} (status ${st}, with ${holder}). Unread count after: ${cnt2}. Document in lawyer's with-me list: ${mine}.` });
}

// TC-046 User -> Sign-in -> Assignment -> Notification
await b.login('admin@remitio.test');
{
    await b.goto('/admin/users/create');
    await b.fill('#name', 'QA Paralegal'); await b.fill('#email', 'qa.paralegal@remitio.test'); await b.fill('#role', 'staff');
    await b.fill('#password', 'Qatest2026'); await b.fill('#password_confirmation', 'Qatest2026');
    await b.clickText('Create Account'); const m1 = await b.messages();
    await b.goto('/documents/create');
    const uid = await b.evaluate(`[...document.querySelectorAll('#current_holder_id option')].find(o => o.textContent.includes('QA Paralegal'))?.value`);
    await b.fill('#title', 'QA Assignment Notice'); await b.fill('#document_type_id', '7');
    await b.pick('#client_id', ctx.clientCode); await b.fill('#date_received', '2026-12-11'); await b.fill('#current_holder_id', uid);
    await b.shot('TC-046_a_assign_to_new_user');
    await b.submitForm('form[action$="/documents"]');
    const code = (await b.text()).match(/DOC-\d{4}-\d{5}/)?.[0];
    await b.login('qa.paralegal@remitio.test', 'Qatest2026'); const p = await path();
    await b.goto('/notifications'); const nt = await b.evaluate(`(() => { const a = [...document.querySelectorAll('a')].find(a => a.textContent.includes(${JSON.stringify(code ?? 'x')})); return a ? a.innerText.replace(/\\s+/g,' ') : ''; })()`);
    await b.shot('TC-046_b_new_user_notification');
    await b.goto('/documents?holder=me'); const mine = (await b.text()).includes(code);
    await b.shot('TC-046_c_new_user_with_me');
    const ok = m1.includes('QA Paralegal') && p === '/dashboard' && /assigned/i.test(nt) && mine;
    b.record('TC-046', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-046_a_assign_to_new_user', 'TC-046_b_new_user_notification', 'TC-046_c_new_user_with_me'],
        actual: `Account: "${m1}". Admin recorded ${code} with holder QA Paralegal (user #${uid}). QA Paralegal signed in -> ${p}. Notification: "${nt.slice(0, 160)}". Document in their with-me list: ${mine}.` });
}

// TC-047 Movement -> Movements report -> Activity log
await b.login('secretary@remitio.test');
{
    await b.goto('/reports/movements'); await b.shot('TC-047_a_movements_report');
    const csv = await b.evaluate(`fetch('/reports/movements?format=csv').then(r => r.text())`);
    fs.writeFileSync(new URL('../test-evidence/TC-047_movements_report.csv', import.meta.url), csv);
    const rows = csv.split('\n').filter((l) => l.includes(ctx.docCode));
    const handed = rows.find((l) => /Handed|Forward/i.test(l)) ?? '';
    await b.login('admin@remitio.test');
    await b.goto('/admin/activity-logs'); const t = await b.text();
    const logLine = t.split('\n').find((l) => l.includes(ctx.docCode)) ?? '';
    await b.shot('TC-047_b_activity_log');
    const ok = !!handed && !!logLine;
    b.record('TC-047', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-047_a_movements_report', 'TC-047_movements_report.csv', 'TC-047_b_activity_log'],
        actual: `Movements CSV rows for ${ctx.docCode}: ${rows.length}; handed-over row: "${handed.slice(0, 200)}". Activity log (admin) line for ${ctx.docCode}: "${logLine.slice(0, 160)}".` });
}
b.close();
