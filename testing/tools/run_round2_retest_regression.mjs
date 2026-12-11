// Round 2 (after corrections DEF-001/002/003): re-test the failed/blocked cases, then regression TC-048..TC-051.
// Results go to reports/results_round2.json (RESULTS env) so round 1 stays unchanged.
import * as b from './cdp.mjs';
import fs from 'node:fs';
await b.connect();
const ctx = JSON.parse(fs.readFileSync(new URL('../reports/context.json', import.meta.url)));
const path = async () => new URL(await b.url()).pathname;
const field = async (label) => (await b.text()).match(new RegExp(label + '\\s*\\n+\\s*([^\\n]+)', 'i'))?.[1]?.trim();
const filesPanel = () => b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => /Files/i.test(e.textContent)); return (h?.closest('section, .rounded-xl')?.innerText ?? '').replace(/\\s+/g,' ').slice(0,600); })()`);
const scrollHeading = (re) => b.evaluate(`(() => { const h = [...document.querySelectorAll('h2,h3')].find(e => ${re}.test(e.textContent)); h?.scrollIntoView({block:'start'}); window.scrollBy(0,-80); return !!h; })()`);
async function newDoc(title, holder = '3', file) {
    await b.goto('/documents/create');
    await b.fill('#title', title); await b.fill('#document_type_id', '8');
    await b.pick('#client_id', ctx.clientCode); await b.fill('#legal_case_id', ctx.caseId);
    await b.fill('#date_received', '2026-12-11'); await b.fill('#current_holder_id', holder);
    if (file) await b.upload('input[name="attachments[]"]', [file]);
    await b.submitForm('form[action$="/documents"]');
    if (/\/create$/.test(await path()) && (await b.text()).match(/duplicate/i)) { await b.fill('input[name=confirm_duplicate]', true); await b.submitForm('form[action$="/documents"]'); }
    return { id: (await path()).match(/documents\/(\d+)/)?.[1], code: (await b.text()).match(/DOC-\d{4}-\d{5}/)?.[0] };
}
async function mv(id, action, f = {}, file) {
    await b.goto(`/documents/${id}`); await b.fill(`input[name=action][value=${action}]`, true);
    for (const [k, v] of Object.entries(f)) await b.fill(k, v);
    if (file) await b.upload('#file', [file]);
    await b.submitForm('form[action$="/movements"]');
}
async function archiveCase(id, loc) {
    await b.goto(`/cases/${id}`);
    await b.fill(`form[action$="/cases/${id}/archive"] input[name=archive_location]`, loc);
    await b.submitForm(`form[action$="/cases/${id}/archive"]`);
}

await b.login('secretary@remitio.test');

// ---- Re-test TC-041 (same-day closed case can be displayed) ----
{
    await b.goto(`/cases/${ctx.closedCaseId}`); const st = b.status(); const t = await b.text();
    await b.shot('R2_TC-041_closed_case_page');
    const ok = st === 200 && /Closed/.test(t) && /QA Case to Archive/.test(t);
    b.record('TC-041', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-041_a_closed_before', 'R2_TC-041_closed_case_page'],
        actual: `Re-test after DEF-001 fix: the case saved with date closed = date opened (2026-12-01) now opens: /cases/${ctx.closedCaseId} -> HTTP ${st}, status Closed shown. (Rejection of closed-before-opened confirmed in round 1.)` });
}

// ---- Re-test TC-014 archive closed case ----
{
    await b.goto(`/cases/${ctx.closedCaseId}`); const btn = /Archive case/i.test(await b.text());
    await archiveCase(ctx.closedCaseId, 'Archive Room - Cabinet 3');
    const m = await b.messages(); const t = await b.text();
    await b.shot('R2_TC-014_case_archived');
    const ok = btn && /Archived/.test(t) && /Archive Room - Cabinet 3/.test(t) && /Jessa Mae Torres/.test(t);
    b.record('TC-014', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-014_closed_case_page', 'R2_TC-014_case_archived'],
        actual: `Archive case button shown: ${btn}. After archiving: message "${m}"; Archived badge: ${/Archived/.test(t)}; Kept at "Archive Room - Cabinet 3": ${t.includes('Archive Room - Cabinet 3')}; archived by Jessa Mae Torres shown: ${/Jessa Mae Torres/.test(t)}.` });
}

// ---- Re-test TC-033 archive an Open case ----
{
    await b.goto(`/cases/${ctx.caseId}`); const btn = /Archive case/i.test(await b.text());
    await b.shot('R2_TC-033_open_case_no_archive');
    const r = await b.request('PATCH', `/cases/${ctx.caseId}/archive`, { archive_location: 'Archive Room' });
    await b.goto(`/cases/${ctx.caseId}`); const m = await b.messages(); const t = await b.text();
    await b.shot('R2_TC-033_after_direct_request');
    const stillOpen = /\bOpen\b/.test(t) && !/\bArchived\b/.test(t.split('Details')[0] ?? t);
    const ok = !btn && r.status !== 404 && stillOpen;
    b.record('TC-033', { status: ok ? 'Pass' : 'Fail', evidence: ['R2_TC-033_open_case_no_archive', 'R2_TC-033_after_direct_request'],
        actual: `Archive case button on the Open case: ${btn}. Direct archive request -> ${r.status} (route now exists); message after: "${m}"; case still Open: ${stillOpen}.` });
}

// ---- Re-test TC-008 draft versioning (fresh document, same conditions as round 1) ----
{
    const d = await newDoc('QA Versioning Retest', '3', '../test-data/qa_sample.pdf');
    await b.goto(`/documents/${d.id}`);
    await b.upload('form[action$="/attachments"] input[type=file]', ['../test-data/qa_10240KB.pdf']);
    await b.submitForm('form[action$="/attachments"]');
    await mv(d.id, 'drafting_started');
    await mv(d.id, 'forwarded', { '#to_user_id': '4', '#remarks': 'QA retest' });
    await b.login('clerk@remitio.test');
    await mv(d.id, 'submitted_for_review', { '#lawyer_id': '2' }, '../test-data/qa_draft_v1.docx');
    const st = await field('STATUS'); const holder = await field('CURRENTLY WITH'); const m = await b.messages();
    await b.shot('R2_TC-008_a_for_review');
    await scrollHeading('/Files/i'); const fp = await filesPanel(); await b.shot('R2_TC-008_b_files_versions');
    const ok = /review/i.test(st ?? '') && /Daniel Uy/.test(holder ?? '') && /qa_draft_v1\.docx v1/.test(fp) && /qa_10240KB\.pdf v1/.test(fp) && /qa_sample\.pdf v1/.test(fp);
    b.record('TC-008', { status: ok ? 'Pass' : 'Fail', evidence: ['R2_TC-008_a_for_review', 'R2_TC-008_b_files_versions'],
        actual: `Re-test on ${d.code} (PDF on record + supporting 10,240 KB PDF + submitted draft). Message "${m}"; status "${st}"; with "${holder}". Files panel: "${fp.slice(0, 330)}".` });
    // follow-up: a Resubmit continues the draft chain (v2), not the supporting file
    await b.login('attorney@remitio.test');
    await mv(d.id, 'revision_required', { '#remarks': 'QA - please correct paragraph 2' });
    await b.login('clerk@remitio.test');
    await mv(d.id, 'resubmitted', { '#lawyer_id': '2', '#version_notes': 'QA corrected paragraph 2' }, '../test-data/qa_draft_v1.docx');
    await scrollHeading('/Files/i'); const fp2 = await filesPanel(); await b.shot('R2_TC-008_c_resubmit_v2');
    console.log('  resubmit files panel:', fp2.slice(0, 300));
    fs.writeFileSync(new URL('../reports/r2_tc008_resubmit.txt', import.meta.url), fp2);
}

// ---- Regression TC-048 sign-in (re-run of TC-001) ----
{
    await b.logout(); await b.goto('/login');
    await b.fill('#email', 'admin@remitio.test'); await b.fill('#password', 'password');
    await b.click('form button[type=submit]');
    const u = await path(); const t = await b.text(); await b.shot('R2_TC-048_signin');
    const ok = u === '/dashboard' && t.includes('Atty. Carmela Reyes') && /Administrator/.test(t);
    b.record('TC-048', { status: ok ? 'Pass' : 'Fail', evidence: ['R2_TC-048_signin'], actual: `Redirected to ${u}; shows "Atty. Carmela Reyes" with role Administrator: ${ok}.` });
}

// ---- Regression TC-049 record document (re-run of TC-005) ----
await b.login('secretary@remitio.test');
let reg;
{
    reg = await newDoc('QA Regression Demand Letter', '3', '../test-data/qa_sample.pdf');
    const t = await b.text(); const st = await field('STATUS'); const holder = await field('CURRENTLY WITH');
    await b.shot('R2_TC-049_document_recorded');
    const ok = /^DOC-2026-\d{5}$/.test(reg.code ?? '') && /Request In/.test(st ?? '') && /Jessa Mae Torres/.test(holder ?? '') && t.includes('qa_sample.pdf');
    b.record('TC-049', { status: ok ? 'Pass' : 'Fail', evidence: ['R2_TC-049_document_recorded'],
        actual: `Recorded ${reg.code} (/documents/${reg.id}); status "${st}"; with "${holder}"; qa_sample.pdf listed: ${t.includes('qa_sample.pdf')}.` });
}

// ---- Regression TC-050 forward (re-run of TC-007) ----
{
    await mv(reg.id, 'drafting_started');
    await mv(reg.id, 'forwarded', { '#to_user_id': '4', '#remarks': 'QA - forwarded for encoding' });
    const holder = await field('CURRENTLY WITH'); const m = await b.messages(); const t = await b.text();
    await b.shot('R2_TC-050_forwarded');
    const ok = /Rodel Navarro/.test(holder ?? '') && /Handed Over/.test(t) && /QA - forwarded for encoding/.test(t);
    b.record('TC-050', { status: ok ? 'Pass' : 'Fail', evidence: ['R2_TC-050_forwarded'], actual: `Message "${m}"; Currently With "${holder}"; Handed Over entry with remarks in history: ${/Handed Over/.test(t) && /QA - forwarded for encoding/.test(t)}.` });
}

// ---- Regression TC-051 archive a new closed case (re-run of TC-014) + lawyer unarchive ----
{
    await b.goto('/cases/create');
    await b.fill('#title', 'QA Regression Case to Archive'); await b.pick('#client_id', ctx.clientCode);
    await b.fill('#case_type', 'civil'); await b.fill('#status', 'closed'); await b.fill('#date_opened', '2026-12-01'); await b.fill('#date_closed', '2026-12-10');
    await b.submitForm('form[action$="/cases"]');
    const id = (await path()).match(/cases\/(\d+)/)?.[1]; const st1 = b.status();
    await archiveCase(id, 'Archive Room - Cabinet 4');
    const t = await b.text(); const m = await b.messages(); await b.shot('R2_TC-051_a_archived');
    const unBtnStaff = /Unarchive case/i.test(t);
    await b.login('attorney@remitio.test'); await b.goto(`/cases/${id}`);
    const unBtnLawyer = /Unarchive/i.test(await b.text());
    await b.submitForm(`form[action$="/cases/${id}/unarchive"]`);
    const m2 = await b.messages(); const t2 = await b.text(); await b.shot('R2_TC-051_b_lawyer_unarchived');
    const ok = st1 === 200 && /Archived/.test(t) && t.includes('Archive Room - Cabinet 4');
    b.record('TC-051', { status: ok ? 'Pass' : 'Fail', evidence: ['R2_TC-051_a_archived', 'R2_TC-051_b_lawyer_unarchived'],
        actual: `New Closed case /cases/${id} opened (HTTP ${st1}); archive message "${m}"; Archived with "Archive Room - Cabinet 4": ${t.includes('Archive Room - Cabinet 4')}. Unarchive button for Staff: ${unBtnStaff}; for Lawyer: ${unBtnLawyer}; lawyer unarchive message "${m2}" (case Closed again: ${/Closed/.test(t2)}).` });
}
b.close();
