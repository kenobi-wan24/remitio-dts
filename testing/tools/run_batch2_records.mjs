// Batch 2: US-03 Clients, US-04 Cases, US-05 Documents (positive, negative, boundary)
import * as b from './cdp.mjs';
import fs from 'node:fs';
await b.connect();
const ctxFile = new URL('../reports/context.json', import.meta.url);
const ctx = fs.existsSync(ctxFile) ? JSON.parse(fs.readFileSync(ctxFile)) : {};
const save = () => fs.writeFileSync(ctxFile, JSON.stringify(ctx, null, 2));
const path = async () => new URL(await b.url()).pathname;
const CF = 'form[action$="/clients"]';

async function newClient(d) {
    await b.goto('/clients/create');
    for (const [k, v] of Object.entries(d)) await b.fill('#' + k, v);
    return b.submitForm(CF);
}

await b.login('secretary@remitio.test');

// TC-003 create client
{
    await b.goto('/clients/create');
    for (const [k, v] of Object.entries({ last_name: 'QA-Delacruz', first_name: 'Juan', civil_status: 'single', gender: 'male', contact_number: '0917 123 4567', email: 'juan.qa@example.com' })) await b.fill('#' + k, v);
    await b.shot('TC-003_a_form');
    await b.submitForm(CF);
    const p = await path(); const t = await b.text(); const code = t.match(/CL-\d{4}-\d{4}/)?.[0];
    await b.shot('TC-003_b_client_profile');
    ctx.clientId = p.match(/clients\/(\d+)/)?.[1]; ctx.clientCode = code; save();
    const ok = /^\/clients\/\d+$/.test(p) && /^CL-2026-\d{4}$/.test(code ?? '') && t.includes('QA-Delacruz');
    b.record('TC-003', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-003_a_form', 'TC-003_b_client_profile'],
        actual: `Saved; opened ${p}; client code shown: ${code}; message: "${await b.messages()}".` });
}

// TC-024 missing required fields
{
    await b.goto('/clients/create'); await b.fill('#first_name', 'Maria');
    const r = await b.submitForm(CF);
    const p = await path(); const m = await b.messages();
    await b.shot('TC-024_required_missing');
    const ok = p.endsWith('/clients/create') && /required/i.test(m);
    b.record('TC-024', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-024_required_missing'],
        actual: `Browser check blocked submit: ${r.browserBlocked} (${r.browserMsg}). Server: stayed on ${p}; errors: "${m}". Client not saved.` });
}

// TC-025 duplicate client
{
    const before = await (async () => { await b.goto('/clients?q=QA-Delacruz'); return ((await b.text()).match(/CL-2026-\d{4}/g) ?? []).length; })();
    await newClient({ last_name: 'QA-Delacruz', first_name: 'Juan', civil_status: 'single', gender: 'male', contact_number: '0917 123 4567' });
    const p = await path(); const t = await b.text();
    await b.scrollTo('Possible duplicate client'); await b.shot('TC-025_duplicate_warning');
    await b.goto('/clients?q=QA-Delacruz'); const after = ((await b.text()).match(/CL-2026-\d{4}/g) ?? []).length;
    const ok = /Possible duplicate client/i.test(t) && t.includes(ctx.clientCode) && after === before;
    b.record('TC-025', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-025_duplicate_warning'],
        actual: `Returned to ${p} with "Possible duplicate client" warning: ${/Possible duplicate client/i.test(t)}; existing client ${ctx.clientCode} listed in warning: ${t.includes(ctx.clientCode)}. Matching clients before/after: ${before}/${after} (not saved).` });
}

// TC-026 contact with letters
{
    await newClient({ last_name: 'QA-Ramos', first_name: 'Ana', civil_status: 'single', gender: 'female', contact_number: '0917ABC4567' });
    const p = await path(); const m = await b.messages();
    await b.scrollTo('#contact_number'); await b.shot('TC-026_contact_letters');
    const ok = p.endsWith('/create') && /contact/i.test(m);
    b.record('TC-026', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-026_contact_letters'], actual: `Stayed on ${p}; error: "${m}". Client not saved.` });
}

// TC-038 contact length 6/7/30/31
{
    const vals = { 6: '091712', 7: '0917123', 30: '09' + '1234567890'.repeat(2) + '87654321', 31: '09' + '1234567890'.repeat(2) + '876543219' };
    const res = []; const shots = [];
    for (const [len, v] of Object.entries(vals)) {
        if (v.length !== Number(len)) throw new Error('bad data length');
        await newClient({ last_name: `QA-Phone${len}`, first_name: 'Boundary', civil_status: 'single', gender: 'female', contact_number: v });
        const p = await path(); const saved = /^\/clients\/\d+$/.test(p);
        res.push({ len, saved, msg: saved ? 'saved' : await b.messages() });
        await b.scrollTo(saved ? 'body' : '#contact_number'); await b.shot(`TC-038_${len}chars`); shots.push(`TC-038_${len}chars`);
    }
    const ok = !res[0].saved && res[1].saved && res[2].saved && !res[3].saved;
    b.record('TC-038', { status: ok ? 'Pass' : 'Fail', evidence: shots,
        actual: res.map((r) => `${r.len} chars: ${r.saved ? 'accepted (client saved)' : 'rejected - "' + r.msg + '"'}`).join('; ') });
}

// TC-039 last name 101 / 100
{
    const res = [];
    for (const n of [101, 100]) {
        const r = await newClient({ last_name: 'Q'.repeat(n), first_name: 'Boundary', civil_status: 'single', gender: 'male', contact_number: n === 101 ? '0918 555 0101' : '0918 555 0100' });
        const p = await path(); const saved = /^\/clients\/\d+$/.test(p);
        res.push({ n, saved, msg: saved ? 'saved' : await b.messages(), br: r });
        await b.scrollTo(saved ? 'body' : '#last_name'); await b.shot(`TC-039_${n}chars`);
    }
    const ok = !res[0].saved && res[1].saved;
    b.record('TC-039', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-039_101chars', 'TC-039_100chars'],
        actual: res.map((r) => `${r.n} chars: ${r.saved ? 'accepted (client saved)' : 'rejected - "' + r.msg + '"'}${r.br.browserBlocked ? ' [browser also blocked: ' + r.br.browserMsg + ']' : ''}`).join('; ') + '. Note: the field has maxlength=100 so a user cannot type the 101st character in the browser; the 101-character value was sent with the browser limit bypassed.' });
}

// Cases
const CASEF = 'form[action$="/cases"]';
async function newCase(d) {
    await b.goto('/cases/create');
    await b.fill('#title', d.title);
    await b.pick('#client_id', ctx.clientCode);
    await b.fill('#case_type', d.type ?? 'civil'); await b.fill('#status', d.status ?? 'open');
    await b.fill('#date_opened', d.opened);
    if (d.closed) await b.fill('#date_closed', d.closed);
    if (d.shot) await b.shot(d.shot);
    return b.submitForm(CASEF);
}

// TC-004
{
    await newCase({ title: 'QA Collection of Sum of Money', opened: '2026-12-11', shot: 'TC-004_a_form' });
    const p = await path(); const t = await b.text(); const code = t.match(/RR-\d{4}-\d{4}/)?.[0];
    await b.shot('TC-004_b_case_page');
    ctx.caseId = p.match(/cases\/(\d+)/)?.[1]; ctx.caseCode = code; save();
    const ok = /^\/cases\/\d+$/.test(p) && /^RR-2026-\d{4}$/.test(code ?? '') && t.includes('QA-Delacruz');
    b.record('TC-004', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-004_a_form', 'TC-004_b_case_page'],
        actual: `Saved; opened ${p}; case code ${code}; client shown on case page: ${t.includes('QA-Delacruz') ? 'QA-Delacruz, Juan' : 'NOT shown'}; message "${await b.messages()}".` });
}

// TC-040 date opened tomorrow / today
{
    const r1 = await newCase({ title: 'QA Date Opened Tomorrow', opened: '2026-12-12' });
    const p1 = await path(); const m1 = await b.messages(); await b.scrollTo('#date_opened'); await b.shot('TC-040_a_tomorrow');
    await newCase({ title: 'QA Date Opened Today', opened: '2026-12-11' });
    const p2 = await path(); await b.shot('TC-040_b_today');
    const ok = !/^\/cases\/\d+$/.test(p1) && /^\/cases\/\d+$/.test(p2);
    b.record('TC-040', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-040_a_tomorrow', 'TC-040_b_today'],
        actual: `Tomorrow (2026-12-12): ${/^\/cases\/\d+$/.test(p1) ? 'accepted' : 'rejected - "' + m1 + '"'}${r1.browserBlocked ? ' [browser also blocked: ' + r1.browserMsg + ']' : ''}. Today (2026-12-11): ${/^\/cases\/\d+$/.test(p2) ? 'accepted, case saved (' + p2 + ')' : 'rejected'}.` });
}

// TC-041 date closed before / equal
{
    await newCase({ title: 'QA Closed Before Opened', status: 'closed', opened: '2026-12-01', closed: '2026-11-30' });
    const p1 = await path(); const m1 = await b.messages(); await b.scrollTo('#date_closed'); await b.shot('TC-041_a_closed_before');
    await newCase({ title: 'QA Case to Archive', status: 'closed', opened: '2026-12-01', closed: '2026-12-01' });
    const p2 = await path(); await b.shot('TC-041_b_closed_same_day');
    ctx.closedCaseId = p2.match(/cases\/(\d+)/)?.[1]; save();
    const ok = !/^\/cases\/\d+$/.test(p1) && /^\/cases\/\d+$/.test(p2);
    b.record('TC-041', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-041_a_closed_before', 'TC-041_b_closed_same_day'],
        actual: `Closed 2026-11-30 (before opened 2026-12-01): ${/^\/cases\/\d+$/.test(p1) ? 'accepted' : 'rejected - "' + m1 + '"'}. Closed 2026-12-01 (same day): ${/^\/cases\/\d+$/.test(p2) ? 'accepted (' + p2 + ', HTTP ' + b.status() + ')' : 'rejected - "' + (await b.messages()) + '"'}.` });
}

// Documents
const DF = 'form[action$="/documents"]';
async function newDoc(d) {
    await b.goto('/documents/create');
    await b.fill('#title', d.title); await b.fill('#document_type_id', d.type ?? '8');
    await b.pick('#client_id', ctx.clientCode);
    if (d.caseId) await b.fill('#legal_case_id', d.caseId);
    await b.fill('#date_received', d.date ?? '2026-12-11'); await b.fill('#current_holder_id', d.holder ?? '3');
    if (d.file) await b.upload('input[name="attachments[]"]', [d.file]);
    if (d.shot) await b.shot(d.shot);
    return b.submitForm(DF);
}

// TC-005
{
    await newDoc({ title: 'QA Demand Letter for Collection', caseId: ctx.caseId, file: '../test-data/qa_sample.pdf', shot: 'TC-005_a_form' });
    const p = await path(); const t = await b.text(); const code = t.match(/DOC-\d{4}-\d{5}/)?.[0];
    await b.shot('TC-005_b_document_page');
    await b.scrollTo('qa_sample.pdf'); await b.shot('TC-005_c_files');
    ctx.docId = p.match(/documents\/(\d+)/)?.[1]; ctx.docCode = code; save();
    const status = t.match(/STATUS\s*\n+\s*([^\n]+)/i)?.[1]; const holder = t.match(/CURRENTLY WITH\s*\n+\s*([^\n]+)/i)?.[1];
    const ok = /^DOC-2026-\d{5}$/.test(code ?? '') && /Request In|Received/i.test(status ?? '') && /Jessa Mae Torres/.test(holder ?? '') && t.includes('qa_sample.pdf');
    b.record('TC-005', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-005_a_form', 'TC-005_b_document_page', 'TC-005_c_files'],
        actual: `Saved (${p}); message "${await b.messages()}"; tracking code ${code}; status "${status}"; currently with "${holder}"; qa_sample.pdf listed: ${t.includes('qa_sample.pdf')}.` });
}

// TC-043 date received tomorrow / today
{
    const r1 = await newDoc({ title: 'QA Date Boundary Doc', date: '2026-12-12' });
    const p1 = await path(); const m1 = await b.messages(); await b.scrollTo('#date_received'); await b.shot('TC-043_a_tomorrow');
    await newDoc({ title: 'QA Date Boundary Doc', date: '2026-12-11', type: '10' });
    const p2 = await path(); await b.shot('TC-043_b_today');
    const ok = !/^\/documents\/\d+$/.test(p1) && /^\/documents\/\d+$/.test(p2);
    b.record('TC-043', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-043_a_tomorrow', 'TC-043_b_today'],
        actual: `Tomorrow (2026-12-12): ${/^\/documents\/\d+$/.test(p1) ? 'accepted' : 'rejected - "' + m1 + '"'}${r1.browserBlocked ? ' [browser also blocked: ' + r1.browserMsg + ']' : ''}. Today (2026-12-11): ${/^\/documents\/\d+$/.test(p2) ? 'accepted, recorded (' + p2 + ')' : 'rejected - "' + (await b.messages()) + '"'}.` });
}

// TC-028 duplicate document
{
    await newDoc({ title: 'QA Demand Letter for Collection', caseId: ctx.caseId });
    const p = await path(); const t = await b.text();
    await b.scrollTo('duplicate'); await b.shot('TC-028_duplicate_document');
    const warned = /duplicate|similar|already/i.test(t) && t.includes(ctx.docCode);
    const ok = warned && !/^\/documents\/\d+$/.test(p);
    b.record('TC-028', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-028_duplicate_document'],
        actual: `After submit: ${p}; duplicate warning shown: ${warned}; existing ${ctx.docCode} referenced: ${t.includes(ctx.docCode)}; new document recorded: ${/^\/documents\/\d+$/.test(p) ? 'yes' : 'no'}.` });
}

// Attachment upload helper (document page)
async function uploadTo(file) {
    await b.goto(`/documents/${ctx.docId}`);
    await b.upload('form[action$="/attachments"] input[type=file]', [file]);
    await b.submitForm('form[action$="/attachments"]');
    return { p: await path(), m: await b.messages(), t: await b.text() };
}

// TC-027 .txt upload
{
    const r = await uploadTo('../test-data/qa_notes.txt');
    await b.scrollTo('form[action$="/attachments"]'); await b.shot('TC-027_txt_rejected');
    const ok = /must be a file of type|type|allowed/i.test(r.m) && !r.t.includes('qa_notes.txt');
    b.record('TC-027', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-027_txt_rejected'], actual: `Message: "${r.m}"; qa_notes.txt listed under files: ${r.t.includes('qa_notes.txt')}.` });
}

// TC-042 10240 KB vs 10241 KB
{
    const a = await uploadTo('../test-data/qa_10240KB.pdf');
    await b.scrollTo('qa_10240KB.pdf'); await b.shot('TC-042_a_10240KB');
    const c = await uploadTo('../test-data/qa_10241KB.pdf');
    await b.scrollTo('form[action$="/attachments"]'); await b.shot('TC-042_b_10241KB');
    const ok = a.t.includes('qa_10240KB.pdf') && !c.t.includes('qa_10241KB.pdf') && /10240|10 MB|greater|kilobytes/i.test(c.m);
    b.record('TC-042', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-042_a_10240KB', 'TC-042_b_10241KB'],
        actual: `10,240 KB: message "${a.m}", listed: ${a.t.includes('qa_10240KB.pdf')}. 10,241 KB: message "${c.m}", listed: ${c.t.includes('qa_10241KB.pdf')}.` });
}
b.close();
