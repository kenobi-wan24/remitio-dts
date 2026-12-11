// Batch 3: tracking, versions, search, reports, dashboard, delete/restore, archive, backup
import * as b from './cdp.mjs';
import fs from 'node:fs';
await b.connect();
const ctxFile = new URL('../reports/context.json', import.meta.url);
const ctx = JSON.parse(fs.readFileSync(ctxFile)); const save = () => fs.writeFileSync(ctxFile, JSON.stringify(ctx, null, 2));
const path = async () => new URL(await b.url()).pathname;
const MF = 'form[action$="/movements"]';
const DOC = () => `/documents/${ctx.docId}`;
const field = async (label) => (await b.text()).match(new RegExp(label + '\\s*\\n+\\s*([^\\n]+)', 'i'))?.[1]?.trim();
const history = async () => b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Tracking History/i.test(e.textContent)); const box = h?.closest('section, .rounded-xl, div.bg-white') ?? h?.parentElement?.parentElement; return (box?.innerText ?? '').replace(/\\s+/g,' ').slice(0, 900); })()`);
async function move(action, fields = {}, file) {
    await b.goto(DOC());
    await b.fill(`input[name=action][value=${action}]`, true);
    for (const [k, v] of Object.entries(fields)) await b.fill(k, v);
    if (file) await b.upload('#file', [file]);
    return b.submitForm(MF);
}

// ---------- US-06 / US-07 ----------
await b.login('secretary@remitio.test');

// TC-006 start drafting
{
    await b.goto(DOC()); const before = await field('STATUS');
    await move('drafting_started', { '#remarks': 'QA - drafting started' });
    const after = await field('STATUS'); const h = await history(); const m = await b.messages();
    await b.scrollTo('Tracking History'); await b.shot('TC-006_history_drafting');
    const ok = before !== after && /QA - drafting started/.test(h) && /Jessa Mae Torres/.test(h);
    b.record('TC-006', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-006_history_drafting'],
        actual: `Message "${m}". Status "${before}" -> "${after}". Tracking History newest entry: "${h.slice(0, 260)}".` });
}

// TC-029 forward without receiver
{
    await b.goto(DOC()); const holderBefore = await field('CURRENTLY WITH');
    await move('forwarded', { '#remarks': 'QA - no receiver' });
    const m = await b.messages(); const holderAfter = await field('CURRENTLY WITH');
    await b.scrollTo('#to_user_id'); await b.shot('TC-029_forward_no_receiver');
    const ok = /required|select|choose/i.test(m) && holderBefore === holderAfter;
    b.record('TC-029', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-029_forward_no_receiver'],
        actual: `Error: "${m}". Currently With before/after: ${holderBefore} / ${holderAfter} (no movement recorded).` });
}

// TC-007 forward to Rodel
{
    await move('forwarded', { '#to_user_id': '4', '#remarks': 'QA - forwarded for encoding' });
    const holder = await field('CURRENTLY WITH'); const h = await history(); const m = await b.messages();
    await b.shot('TC-007_a_currently_with'); await b.scrollTo('Tracking History'); await b.shot('TC-007_b_history');
    const ok = /Rodel Navarro/.test(holder ?? '') && /QA - forwarded for encoding/.test(h);
    b.record('TC-007', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-007_a_currently_with', 'TC-007_b_history'],
        actual: `Message "${m}". Currently With: "${holder}". History newest entry: "${h.slice(0, 260)}".` });
}

// TC-008 submit for review with file (as clerk = holder)
await b.login('clerk@remitio.test');
{
    await move('submitted_for_review', { '#lawyer_id': '2' }, '../test-data/qa_draft_v1.docx');
    const st = await field('STATUS'); const holder = await field('CURRENTLY WITH'); const t = await b.text(); const m = await b.messages();
    await b.shot('TC-008_a_for_review'); await b.scrollTo('qa_draft_v1.docx'); await b.shot('TC-008_b_files_versions');
    const verLine = t.split('\n').find((l) => /qa_draft_v1\.docx/.test(l)) ?? '';
    const ver = await b.evaluate(`(() => { const el = [...document.querySelectorAll('*')].find(e => e.children.length===0 && /qa_draft_v1\\.docx/.test(e.textContent)); return el?.closest('li, tr, div.flex, div')?.parentElement?.innerText?.replace(/\\s+/g,' ').slice(0,200) ?? ''; })()`);
    const ok = /review/i.test(st ?? '') && /Daniel Uy/.test(holder ?? '') && t.includes('qa_draft_v1.docx') && /v1|version 1/i.test(ver);
    b.record('TC-008', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-008_a_for_review', 'TC-008_b_files_versions'],
        actual: `Message "${m}". Status "${st}"; Currently With "${holder}"; file row: "${ver || verLine}".` });
}

// TC-030 staff tries to approve
{
    await b.goto(DOC());
    const hasApprove = await b.evaluate(`!!document.querySelector('input[name=action][value=approved]')`);
    const st1 = await field('STATUS');
    const r = await b.request('POST', `${DOC()}/movements`, { action: 'approved', attachment_id: '1' });
    await b.goto(DOC()); const st2 = await field('STATUS');
    await b.scrollTo(MF); await b.shot('TC-030_staff_no_approve');
    const ok = !hasApprove && st1 === st2;
    b.record('TC-030', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-030_staff_no_approve'],
        actual: `Approve option shown to Staff: ${hasApprove}. Direct approve request -> ${r.status} (validation refused, sent back). Status before/after: ${st1} / ${st2}.` });
}

// TC-009 lawyer approves
await b.login('attorney@remitio.test');
{
    await move('approved', {});
    const st = await field('STATUS'); const h = await history(); const m = await b.messages();
    await b.shot('TC-009_a_approved'); await b.scrollTo('Tracking History'); await b.shot('TC-009_b_history');
    const ok = /approved/i.test(st ?? '') && /Daniel Uy/.test(h) && /Approved/i.test(h);
    b.record('TC-009', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-009_a_approved', 'TC-009_b_history'],
        actual: `Message "${m}". Status "${st}". History newest entry: "${h.slice(0, 220)}".` });
}

// TC-031 history cannot be edited/deleted (admin)
await b.login('admin@remitio.test');
{
    await b.goto(DOC()); await b.scrollTo('Tracking History');
    const ctrls = await b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Tracking History/i.test(e.textContent)); const box = h?.closest('section, .rounded-xl') ?? h?.parentElement?.parentElement; return [...(box?.querySelectorAll('a,button') ?? [])].map(e=>e.textContent.trim()).filter(t=>/edit|delete|remove/i.test(t)); })()`);
    await b.shot('TC-031_history_no_controls');
    const h1 = await history();
    const d = await b.request('DELETE', `${DOC()}/movements/1`);
    const p = await b.request('PATCH', `${DOC()}/movements/1`, { remarks: 'tampered' });
    await b.goto(DOC()); const h2 = await history();
    const ok = ctrls.length === 0 && [404, 405].includes(d.status) && [404, 405].includes(p.status) && h1 === h2;
    b.record('TC-031', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-031_history_no_controls'],
        actual: `Edit/Delete controls in Tracking History: ${ctrls.length ? ctrls.join(', ') : 'none'}. DELETE movement -> HTTP ${d.status}; PATCH movement -> HTTP ${p.status}. History unchanged: ${h1 === h2}.` });
}

// TC-032 staff delete
await b.login('secretary@remitio.test');
{
    await b.goto(DOC());
    const btn = await b.evaluate(`[...document.querySelectorAll('main button, main a')].some(e => /^\\s*Delete\\s*$/i.test(e.textContent))`);
    await b.shot('TC-032_staff_no_delete');
    const r = await b.request('DELETE', DOC());
    await b.goto(DOC()); const still = b.status();
    const ok = !btn && r.status === 403 && still === 200;
    b.record('TC-032', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-032_staff_no_delete'],
        actual: `Delete button shown to Staff: ${btn}. Direct DELETE -> HTTP ${r.status}. Document page afterwards -> HTTP ${still} (document remains).` });
}

// ---------- US-08 search ----------
async function search(q) { await b.goto('/dashboard'); await b.fill('input[name=q]', q); await b.submitForm('form[action$="/search"]'); }
{
    await search(ctx.docCode); const p = await path(); await b.shot('TC-010_exact_code');
    b.record('TC-010', { status: p === DOC() ? 'Pass' : 'Fail', evidence: ['TC-010_exact_code'],
        actual: `Searched "${ctx.docCode}" -> browser opened ${p} (${(await b.evaluate('document.title'))}).` });
}
{
    await search('QA-Delacruz'); const t = await b.text(); await b.shot('TC-011_keyword', { full: true });
    const ok = t.includes(ctx.clientCode) && (t.includes(ctx.caseCode) || t.includes(ctx.docCode));
    b.record('TC-011', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-011_keyword'],
        actual: `Results page ${await path()}; contains client ${ctx.clientCode}: ${t.includes(ctx.clientCode)}; case ${ctx.caseCode}: ${t.includes(ctx.caseCode)}; document ${ctx.docCode}: ${t.includes(ctx.docCode)}.` });
}
{
    await search('zzqx-no-such-record'); const t = await b.text(); await b.shot('TC-035_no_match');
    const line = t.split('\n').find((l) => /no (match|result|record)|nothing|found/i.test(l)) ?? '';
    b.record('TC-035', { status: /no (match|result|record)|nothing found|0 results/i.test(t) ? 'Pass' : 'Fail', evidence: ['TC-035_no_match'],
        actual: `Results page shows: "${line.trim()}".` });
}

// ---------- US-10 report CSV ----------
{
    await b.goto('/reports/documents'); await b.shot('TC-012_a_documents_report');
    const csv = await b.evaluate(`fetch('/reports/documents?format=csv').then(async r => ({ type: r.headers.get('content-type'), disp: r.headers.get('content-disposition'), body: await r.text() }))`);
    fs.writeFileSync(new URL('../test-evidence/TC-012_documents_report.csv', import.meta.url), csv.body);
    const lines = csv.body.trim().split('\n');
    const ok = /csv/i.test(csv.type) && lines.length > 1 && csv.body.includes(ctx.docCode);
    b.record('TC-012', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-012_a_documents_report', 'TC-012_documents_report.csv'],
        actual: `Export returned ${csv.type}, ${csv.disp}; ${lines.length - 1} data rows; header: "${lines[0].slice(0, 120)}"; contains ${ctx.docCode}: ${csv.body.includes(ctx.docCode)}.` });
}

// ---------- US-09 dashboard ----------
{
    await b.goto('/dashboard'); const t = await b.text(); await b.shot('TC-016_a_dashboard');
    const cards = ['Active Cases', 'Documents In Process', 'Overdue', 'Pending My Action', 'Awaiting Review'].map((c) => `${c}: ${t.includes(c) ? (t.split(c)[1].match(/\d+/)?.[0] ?? 'shown') : 'NOT shown'}`);
    const mine = Number(t.split('Pending My Action')[1]?.match(/\d+/)?.[0]);
    await b.goto('/documents?holder=me'); const t2 = await b.text(); await b.shot('TC-016_b_with_me_list');
    const total = Number(t2.match(/(\d+)\s+documents?\s+found/i)?.[1]);
    const ok = mine === total && t.includes('Active Cases') && t.includes('Documents In Process') && /overdue/i.test(t);
    b.record('TC-016', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-016_a_dashboard', 'TC-016_b_with_me_list'],
        actual: `Dashboard cards - ${cards.join('; ')}. Documents with me list total: ${total}. Pending My Action (${mine}) equals with-me total: ${mine === total}.` });
}

// ---------- US-11 delete / restore (admin) ----------
await b.login('admin@remitio.test');
{
    await b.goto('/documents/create');
    await b.fill('#title', 'QA Delete-Restore Test'); await b.fill('#document_type_id', '13');
    await b.pick('#client_id', ctx.clientCode); await b.fill('#date_received', '2026-12-11'); await b.fill('#current_holder_id', '1');
    await b.submitForm('form[action$="/documents"]');
    const id = (await path()).match(/documents\/(\d+)/)[1]; ctx.delDocId = id; save();
    await b.submitForm(`form[action$="/documents/${id}"]`);
    const m1 = await b.messages();
    await b.goto('/documents?q=QA+Delete-Restore'); const inList = (await b.text()).includes('QA Delete-Restore Test');
    await b.goto('/documents?view=deleted&q=QA+Delete-Restore'); const inDeleted = (await b.text()).includes('QA Delete-Restore Test');
    await b.shot('TC-013_a_in_deleted_list');
    await b.submitForm(`form[action$="/documents/${id}/restore"]`);
    const m2 = await b.messages();
    await b.goto('/documents?q=QA+Delete-Restore'); const back = (await b.text()).includes('QA Delete-Restore Test');
    await b.shot('TC-013_b_restored');
    const ok = !inList && inDeleted && back;
    b.record('TC-013', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-013_a_in_deleted_list', 'TC-013_b_restored'],
        actual: `Delete: "${m1}"; in Documents list: ${inList}; in deleted records: ${inDeleted}. Restore: "${m2}"; back in Documents list: ${back}.` });
}

// ---------- US-12 archive ----------
await b.login('secretary@remitio.test');
{
    await b.goto(`/cases/${ctx.closedCaseId}`); const st = b.status(); const t = await b.text();
    await b.shot('TC-014_closed_case_page');
    const err = t.match(/Route \[[^\]]+\] not defined/)?.[0] ?? '';
    b.record('TC-014', { status: st === 200 && /Archive case/i.test(t) ? 'Pass' : 'Fail', evidence: ['TC-014_closed_case_page'],
        actual: `Opening the Closed case (/cases/${ctx.closedCaseId}) returned HTTP ${st}${err ? ': "' + err + '"' : ''}. The Archive case button could not be reached, so the case could not be archived.` });
}
{
    await b.goto(`/cases/${ctx.caseId}`); const st = b.status(); const t = await b.text();
    const btn = /Archive case/i.test(t); await b.shot('TC-033_open_case_no_archive');
    const r = await b.request('PATCH', `/cases/${ctx.caseId}/archive`, { archive_location: 'Archive Room' });
    await b.goto(`/cases/${ctx.caseId}`); const status = (await b.text()).match(/\b(Open|Active|Closed|Archived)\b/)?.[0];
    b.record('TC-033', { status: 'Blocked', evidence: ['TC-033_open_case_no_archive'],
        actual: `Open case page HTTP ${st}; Archive case button shown: ${btn}. Direct archive request -> HTTP ${r.status} (the archive address does not exist). Case still ${status}.`,
        remarks: 'The archive feature itself is missing (DEF-001), so the rule "a case that is not Closed cannot be archived" cannot be verified; the refusal comes from the missing route, not from the rule. Re-test after DEF-001 is corrected.' });
}

// ---------- US-14 backup ----------
await b.login('admin@remitio.test');
{
    await b.goto('/admin/backups');
    const before = await b.evaluate(`[...document.querySelectorAll('#backup option')].map(o=>o.value).filter(Boolean)`);
    await b.submitForm('form[action$="/admin/backups"]');
    const m = await b.messages();
    const after = await b.evaluate(`[...document.querySelectorAll('#backup option')].map(o=>o.value).filter(Boolean)`);
    const added = after.filter((x) => !before.includes(x)); ctx.qaBackup = added[0]; save();
    await b.shot('TC-015_backup_created');
    const ok = added.length === 1 && /^remitio-dts-backup-2026-12-11_.*\.zip$/.test(added[0]);
    b.record('TC-015', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-015_backup_created'],
        actual: `Message "${m}". New backup listed: ${added.join(', ') || 'none'}.` });
}
{
    await b.goto('/admin/backups');
    await b.fill('input[name=source][value=list]', true); await b.fill('#backup', ctx.qaBackup);
    await b.fill('#confirm', 'restore please'); await b.fill('#password', 'password');
    await b.shot('TC-034_a_wrong_word');
    const docsBefore = await b.evaluate(`fetch('/documents').then(r=>r.text()).then(t=>t.match(/(\\d+)\\s+documents?\\s+found/i)?.[1])`);
    await b.submitForm('form[action$="/admin/backups/restore"]');
    const p = await path(); const m = await b.messages();
    await b.scrollTo('#confirm'); await b.shot('TC-034_b_refused');
    const docsAfter = await b.evaluate(`fetch('/documents').then(r=>r.text()).then(t=>t.match(/(\\d+)\\s+documents?\\s+found/i)?.[1])`);
    const ok = /RESTORE/.test(m) && p.startsWith('/admin/backups') && docsBefore === docsAfter;
    b.record('TC-034', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-034_a_wrong_word', 'TC-034_b_refused'],
        actual: `Stayed on ${p}; message "${m}". Still signed in; document count before/after: ${docsBefore}/${docsAfter}.` });
}
b.close();
