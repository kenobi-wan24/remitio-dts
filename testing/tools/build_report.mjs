// Builds testing/reports/IT14_Second_Laboratory_Examination_Report.docx from the recorded data:
// test-cases/*.json, reports/results.json (round 1), reports/results_round2.json (re-test + regression),
// defects/defect_report.json and the screenshots in test-evidence/. Nothing in the report is typed by hand
// except the fixed explanatory text, so re-running this script after updating the JSON updates the report.
import fs from 'node:fs';
import path from 'node:path';
import {
    Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
    HeadingLevel, ImageRun, PageBreak, Footer, Header, PageNumber, LevelFormat, BorderStyle, TableOfContents,
    PageOrientation, VerticalAlign,
} from 'docx';

const ROOT = path.resolve(import.meta.dirname, '..');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const stories = J('test-cases/user_stories.json').stories;
const cases = J('test-cases/test_cases.json').cases;
const r1 = J('reports/results.json');
const r2 = J('reports/results_round2.json');
const defects = J('defects/defect_report.json').defects;

const FONT = 'Calibri';
const W = 12240 - 2 * 1080; // Letter, 0.75" margins -> 10080 DXA content width
const NAVY = '1F2A44', GREY = 'F2F4F7', LIGHT = 'E8EDF5';
const COLORS = { Pass: 'D9F2E3', Fail: 'F9D9D9', Blocked: 'FCEFD2' };

// ---------- helpers ----------
const run = (text, o = {}) => new TextRun({ text: String(text ?? ''), font: FONT, size: o.size ?? 20, bold: o.bold, italics: o.italics, color: o.color });
const p = (text, o = {}) => new Paragraph({ children: Array.isArray(text) ? text : [run(text, o)], alignment: o.align, spacing: { after: o.after ?? 100, before: o.before ?? 0 }, keepNext: o.keepNext });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t })] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t })] });
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t })] });
const bullet = (t, lvl = 0) => new Paragraph({ numbering: { reference: 'bullets', level: lvl }, children: Array.isArray(t) ? t : [run(t)], spacing: { after: 60 } });
const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFC5D2' };
const borders = { top: border, bottom: border, left: border, right: border };

function cell(content, width, o = {}) {
    const paras = (Array.isArray(content) ? content : [content]).map((c) => (c instanceof Paragraph ? c : p(c, { size: o.size ?? 18, bold: o.bold, color: o.color, after: 40 })));
    return new TableCell({
        children: paras, width: { size: width, type: WidthType.DXA }, borders,
        shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
        margins: { top: 60, bottom: 60, left: 100, right: 100 }, verticalAlign: o.vAlign,
    });
}
function table(widths, rows, { header = true } = {}) {
    const total = widths.reduce((a, b) => a + b, 0);
    return new Table({
        width: { size: total, type: WidthType.DXA }, columnWidths: widths,
        rows: rows.map((r, i) => new TableRow({
            tableHeader: header && i === 0, cantSplit: false,
            children: r.map((c, j) => (c instanceof TableCell ? c : cell(c, widths[j], header && i === 0 ? { bold: true, fill: NAVY, color: 'FFFFFF' } : {}))),
        })),
    });
}
const statusCell = (s, w) => cell(s || '—', w, { bold: true, fill: COLORS[s] });
const pngSize = (file) => { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
function image(name, maxW = 620, maxH = 820) {
    const file = path.join(ROOT, 'test-evidence', name + '.png');
    const { w, h } = pngSize(file);
    const s = Math.min(maxW / w, maxH / h, 1);
    return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: Math.round(w * s), height: Math.round(h * s) } })] });
}

// ---------- results merge ----------
const final = {};
for (const c of cases) final[c.id] = r2[c.id] ?? r1[c.id];
const cats = ['Positive', 'Negative', 'Boundary', 'Integration', 'Regression'];
const count = (ids, src, st) => ids.filter((id) => src[id]?.status === st).length;
const r1Ids = cases.filter((c) => c.category !== 'Regression').map((c) => c.id);
const allIds = cases.map((c) => c.id);
const retested = Object.keys(r2).filter((id) => r1[id]);
const totals = {
    planned: cases.length,
    r1: { exec: r1Ids.filter((id) => r1[id]).length, pass: count(r1Ids, r1, 'Pass'), fail: count(r1Ids, r1, 'Fail'), blocked: count(r1Ids, r1, 'Blocked') },
    fin: { exec: allIds.filter((id) => final[id]).length, pass: count(allIds, final, 'Pass'), fail: count(allIds, final, 'Fail'), blocked: count(allIds, final, 'Blocked') },
};
const pct = (a, b) => `${((a / b) * 100).toFixed(1)}%`;

// ---------- screenshot index ----------
const shots = []; const seen = new Set();
const descOf = (c, name) => {
    const n = name.replace(/^R2_/, '').replace(/^TC-\d+_?/, '').replace(/^[a-d]_/, '').replace(/_/g, ' ');
    return `${c.scenario}${n ? ' — ' + n : ''}${name.startsWith('R2_') ? ' (re-test / regression after correction)' : ''}`;
};
for (const c of cases) {
    for (const [round, src] of [['Round 1', r1], ['Round 2', r2]]) {
        const r = src[c.id]; if (!r) continue;
        for (const e of r.evidence) {
            if (/\.(csv|txt)$/.test(e) || seen.has(e)) continue; seen.add(e);
            shots.push({ id: `SS-${String(shots.length + 1).padStart(3, '0')}`, tc: c.id, name: e, round, status: r.status, desc: descOf(c, e), actual: r.actual });
        }
    }
}

// ---------- document ----------
const children = [];

// Cover
children.push(
    p('', { after: 1200 }),
    p([run('IT 14/L – IT Professional Track', { size: 28, bold: true, color: NAVY })], { align: AlignmentType.CENTER }),
    p([run('Second Laboratory Examination', { size: 44, bold: true, color: NAVY })], { align: AlignmentType.CENTER, after: 200 }),
    p([run('Software Testing Report', { size: 32 })], { align: AlignmentType.CENTER, after: 600 }),
    p([run('System under test: Remitio DTS — Document Tracking System', { size: 26, bold: true })], { align: AlignmentType.CENTER }),
    p([run('for Remitio & Remitio Law Offices, Davao City', { size: 24 })], { align: AlignmentType.CENTER, after: 800 }),
    table([3000, 5000], [
        ['Group No.', '____________'], ['Section', '____________'],
        ['Date of execution', 'December 11, 2026'], ['Build tested', 'Branch revision-2 (commit 1750f8d + Revision 2 notification changes, working copy)'],
    ].map((r) => r.map((t, j) => cell(t, [3000, 5000][j], { size: 20, bold: j === 0, fill: j === 0 ? GREY : undefined }))), { header: false }),
    p('', { after: 300 }),
    p([run('Group members and testing responsibilities', { bold: true, size: 22 })], { align: AlignmentType.LEFT }),
    table([2600, 2400, 5080], [
        ['Member name', 'Role', 'Test responsibility (test a function another member built)'],
        ['____________________', 'Test lead / recorder', 'Test plan, traceability (Section 1), summary report (Section 5)'],
        ['____________________', 'Functional tester', 'US-01, US-02, US-03, US-04 (sign-in, users, clients, cases)'],
        ['____________________', 'Functional tester', 'US-05, US-06, US-07, US-11 (documents, tracking, files, delete/restore)'],
        ['____________________', 'Integration / regression tester', 'TC-044 to TC-052, US-12, US-13, US-14, defect report (Section 4)'],
    ]),
    p([run('Fill in the names before submission. The exam asks that members test functions developed by another member.', { italics: true, size: 18, color: '666666' })], { before: 80 }),
    new Paragraph({ children: [new PageBreak()] }),
);

// TOC + intro
children.push(
    h1('Contents'),
    new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
    p([run('(If the table of contents is empty, right-click it in Word and choose Update Field.)', { italics: true, size: 18, color: '666666' })]),
    new Paragraph({ children: [new PageBreak()] }),
    h1('Introduction and Test Approach'),
    p('This report documents the testing of the information system developed in IT12/L, Remitio DTS, a web-based document tracking system built with Laravel 12 (PHP 8.2), Blade, Tailwind CSS and Alpine.js. Every test case is traceable to a user story and its acceptance criteria, covers one of the five required testing categories, and was executed against the actual running system.'),
    h2('Basis of the test cases'),
    p('No formal user stories existed from IT12/L, so — as the exam allows ("you may add accordingly") — the group prepared 14 user stories (US-01 to US-14) from the approved Chapter 3 Functional and Non-Functional Requirements and from the panel-revision checklists kept in the project. Expected results were written from these acceptance criteria before execution. Limits marked [impl] (for example the 5-attempt sign-in lock and the 7–30 character phone rule) are taken from the implemented validation rules because Chapter 3 does not state them.'),
    h2('Test environment'),
    table([2700, 7380], [
        ['Item', 'Detail'],
        ['Application', 'Remitio DTS working copy, served by PHP 8.2.12 built-in web server at http://127.0.0.1:8001'],
        ['Database', 'Separate QA database (SQLite file testing/test-data/qa.sqlite) migrated and filled with the project\'s own demo seeders. The firm\'s MariaDB database was not touched. Note: production uses MariaDB/MySQL; the application code is identical.'],
        ['E-mail', 'Mail driver set to "log" so no real e-mails were sent during testing (bell notifications are tested; Gmail delivery is listed as a manual check).'],
        ['Accounts', 'Seeded demo accounts (password "password"): admin@remitio.test (Administrator), attorney@remitio.test (Lawyer), secretary@remitio.test and clerk@remitio.test (Staff); plus accounts created during the tests.'],
        ['UI execution', 'Google Chrome (headless) driven step by step through the Chrome DevTools Protocol by scripts in testing/tools/. The browser loads the real pages, fills the real forms, clicks/submits them and saves a screenshot of what the system displayed. Where a browser-side check (required field, max length, max date) blocked a value, the server-side rule was also verified by submitting with the browser check bypassed; both results are recorded.'],
        ['Automated tests', 'The project\'s PHPUnit feature suite (151 tests, SQLite in-memory) — reported separately as supporting evidence, not as a substitute for UI execution.'],
        ['Test data files', 'testing/test-data/: qa_sample.pdf (605 B), qa_draft_v1.docx, qa_notes.txt, qa_10240KB.pdf (10,485,760 B), qa_10241KB.pdf (10,486,784 B)'],
    ]),
    h2('Execution rounds'),
    bullet([run('Round 1 (before corrections): ', { bold: true }), run(`all ${totals.r1.exec} non-regression test cases executed; failures documented as defects without changing the system.`)]),
    bullet([run('Corrections: ', { bold: true }), run('the group authorized corrections for DEF-001, DEF-002 and DEF-003 (Section 4).')]),
    bullet([run('Round 2 (after corrections): ', { bold: true }), run(`the failed/blocked test cases (${retested.join(', ')}) were re-tested and the regression test cases TC-048 to TC-052 were executed. Round 1 results are kept unchanged; round 2 results are recorded separately.`)]),
    new Paragraph({ children: [new PageBreak()] }),
);

// Section 1
children.push(h1('Section 1: User Story and Function Mapping'));
children.push(p('Draft user stories prepared from Chapter 3 requirements and the panel-revision checklists. Each row lists the system functions tested and the test cases that cover the story.'));
const usRows = [['US ID', 'User story', 'Module / functions', 'Acceptance criteria', 'Test cases']];
for (const s of stories) {
    const tcs = cases.filter((c) => c.us.split(/,\s*/).includes(s.id) || c.us === 'All').map((c) => c.id);
    usRows.push([
        cell([p(s.id, { bold: true, size: 18 })], 800),
        cell([p(s.story, { size: 17 }), p(`Source: ${s.source}`, { size: 15, italics: true, color: '666666' })], 2500),
        cell([p(s.module, { size: 17, bold: true }), ...s.functions.map((f) => p('• ' + f, { size: 16, after: 0 }))], 1800),
        cell(s.ac.map((a) => p(a, { size: 16, after: 30 })), 3780),
        cell(tcs.join(', '), 1200, { size: 16 }),
    ]);
}
children.push(table([800, 2500, 1800, 3780, 1200], usRows));
children.push(h2('Test case distribution'));
const distRows = [['Testing category', 'Test cases', 'Count']];
for (const ct of cats) { const ids = cases.filter((c) => c.category === ct).map((c) => c.id); distRows.push([ct, ids.join(', '), String(ids.length)]); }
distRows.push([cell('Total', 2200, { bold: true }), cell('', 6680), cell(String(cases.length), 1200, { bold: true })]);
children.push(table([2200, 6680, 1200], distRows));
children.push(new Paragraph({ children: [new PageBreak()] }));

// Section 2
children.push(h1('Section 2: Test Case Documentation'));
children.push(p('Each test case shows the specification written before execution and the actual result observed. Where a test case was executed again after a correction, the round 2 result is shown in its own rows below the round 1 result.'));
for (const ct of cats) {
    children.push(h2(`${ct} Testing`));
    for (const c of cases.filter((x) => x.category === ct)) {
        const a = r1[c.id], b = r2[c.id];
        const L = 2100, R = W - L;
        const rows = [
            [cell('Test Case ID', L, { bold: true, fill: NAVY, color: 'FFFFFF' }), cell(`${c.id} — ${c.scenario}`, R, { bold: true, fill: LIGHT })],
            ['User Story ID', `${c.us} (${c.ac})`], ['Testing Category', c.category + (c.retest_of ? ` (re-execution of ${c.retest_of})` : '')],
            ['Test Scenario', c.scenario], ['Preconditions', c.pre],
            [cell('Test Steps', L, { bold: true, fill: GREY }), cell(c.steps.map((s, i) => p(`${i + 1}. ${s}`, { size: 18, after: 20 })), R)],
            ['Test Data', c.data], ['Expected Result', c.expected],
        ];
        if (a) rows.push([b ? 'Actual Result (Round 1)' : 'Actual Result', a.actual], [cell(b ? 'Status (Round 1)' : 'Status', L, { bold: true, fill: GREY }), statusCell(a.status, R)], [b ? 'Remarks (Round 1)' : 'Remarks', a.remarks ?? (a.status === 'Pass' ? 'Matches the expected result.' : '')]);
        if (b) rows.push([a ? 'Actual Result (Round 2 – after correction)' : 'Actual Result', b.actual], [cell(a ? 'Status (Round 2)' : 'Status', L, { bold: true, fill: GREY }), statusCell(b.status, R)], [a ? 'Remarks (Round 2)' : 'Remarks', b.remarks ?? (a ? 'Re-tested after the correction; now matches the expected result.' : 'Regression: matches the expected result after the corrections.')]);
        if (!a && !b) rows.push(['Actual Result', ''], [cell('Status', L, { bold: true, fill: GREY }), statusCell('', R)], ['Remarks', 'Not executed']);
        const ev = [...(a?.evidence ?? []), ...(b?.evidence ?? [])].map((e) => shots.find((s) => s.name === e)?.id ?? e).join(', ');
        rows.push(['Evidence', ev]);
        children.push(table([L, R], rows.map((r) => (r[0] instanceof TableCell ? r : [cell(r[0], L, { bold: true, fill: GREY }), cell(r[1], R)])), { header: false }));
        children.push(p('', { after: 160 }));
    }
}
children.push(new Paragraph({ children: [new PageBreak()] }));

// Section 3
children.push(h1('Section 3: Test Execution Evidence'));
children.push(p(`${shots.length} screenshots captured from the running system during execution (files in testing/test-evidence/). Each one is labelled with its screenshot ID, the related test case, a short description and the actual result observed. Two CSV exports (TC-012, TC-047) and the two automated-suite logs (TC-052) are kept as files in the same folder and in testing/reports/.`));
children.push(table([1100, 1100, 1100, 6780], [['Screenshot', 'Test case', 'Round', 'Description'], ...shots.map((s) => [s.id, s.tc, s.round, s.desc])]));
for (const s of shots) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(h3(`${s.id} — ${s.tc} (${s.round})`));
    children.push(p([run('Description: ', { bold: true }), run(s.desc)]));
    children.push(image(s.name));
    children.push(p([run('Actual observed result: ', { bold: true }), run(s.actual, { size: 18 }), run(`  [Status: ${s.status}]`, { bold: true, size: 18 })]));
}
children.push(new Paragraph({ children: [new PageBreak()] }));

// Section 4
children.push(h1('Section 4: Defect Report'));
children.push(p(`${defects.length} defects were identified from failed test cases and failed automated tests. Defects were documented first; the group then authorized corrections for DEF-001, DEF-002 and DEF-003, which were re-tested together with regression tests. DEF-004 is a requirement decision and remains open.`));
children.push(table([900, 1300, 3000, 900, 1680, 2300], [
    ['Defect ID', 'Test case(s)', 'Description', 'Severity', 'Status', 'Re-test result'],
    ...defects.map((d) => [d.id, d.tc.join(', '), d.title, d.severity, d.status, d.retest]),
]));
for (const d of defects) {
    children.push(h2(`${d.id}: ${d.title}`));
    const L = 2100, R = W - L;
    children.push(table([L, R], [
        ['Defect ID', d.id], ['Test Case ID', d.tc.join(', ')], ['Description', d.description],
        [cell('Steps to Reproduce', L, { bold: true, fill: GREY }), cell(d.steps.map((s, i) => p(`${i + 1}. ${s}`, { size: 18, after: 20 })), R)],
        ['Expected Result', d.expected], ['Actual Result', d.actual], ['Severity', d.severity],
        ['Recommended Fix', d.fix], ['Correction applied', d.correction], ['Status / Re-test', `${d.status}. ${d.retest}`],
    ].map((r) => (r[0] instanceof TableCell ? r : [cell(r[0], L, { bold: true, fill: GREY }), cell(r[1], R)])), { header: false }));
}
children.push(new Paragraph({ children: [new PageBreak()] }));

// Section 5
children.push(h1('Section 5: Test Summary Report'));
children.push(h2('Overall results'));
children.push(table([4080, 3000, 3000], [
    ['Measure', 'Round 1 (before corrections)', 'Final (after re-test + regression)'],
    ['Test cases planned', String(totals.planned), String(totals.planned)],
    ['Test cases executed', `${totals.r1.exec} (regression cases wait for corrections)`, String(totals.fin.exec)],
    ['Passed', String(totals.r1.pass), String(totals.fin.pass)],
    ['Failed', String(totals.r1.fail), String(totals.fin.fail)],
    ['Blocked', String(totals.r1.blocked), String(totals.fin.blocked)],
    ['Execution coverage (executed / planned)', pct(totals.r1.exec, totals.planned), pct(totals.fin.exec, totals.planned)],
    ['Pass rate (passed / executed)', pct(totals.r1.pass, totals.r1.exec), pct(totals.fin.pass, totals.fin.exec)],
    ['User stories covered', `${stories.length} of ${stories.length}`, `${stories.length} of ${stories.length}`],
]));
children.push(h2('Testing category breakdown'));
const catRows = [['Category', 'Planned', 'R1 Pass', 'R1 Fail', 'R1 Blocked', 'Final Pass', 'Final Fail', 'Final Blocked']];
for (const ct of cats) {
    const ids = cases.filter((c) => c.category === ct).map((c) => c.id);
    catRows.push([ct, String(ids.length), String(count(ids, r1, 'Pass')), String(count(ids, r1, 'Fail')), String(count(ids, r1, 'Blocked')), String(count(ids, final, 'Pass')), String(count(ids, final, 'Fail')), String(count(ids, final, 'Blocked'))]);
}
children.push(table([1900, 1000, 1000, 1000, 1200, 1300, 1300, 1380], catRows));
children.push(h2('Automated test suite (supporting evidence)'));
children.push(table([3360, 3360, 3360], [
    ['Run', 'Result', 'Notes'],
    ['Before corrections', '138–139 passed, 12–13 failed of 151', 'ArchiveTest (11) and RoleAccessTest (intermittent; random Closed case) fail with "Route [cases.archive] not defined" (DEF-001); DashboardKpiTest wording (DEF-002).'],
    ['After corrections (TC-052)', '151 passed, 0 failed (634 assertions)', 'testing/reports/automated_run_2_after_correction.txt'],
]));
children.push(h2('Major defects'));
for (const d of defects) children.push(bullet([run(`${d.id} (${d.severity}) — `, { bold: true }), run(`${d.title}. ${d.status}.`)]));
children.push(h2('Analysis'));
children.push(
    p('Most functions behaved as specified on the first run: sign-in and access control, user management, client/case/document recording, validation limits, duplicate warnings, tracking history protection, search, reports, delete/restore, backup protection and notifications. The positive, negative and boundary cases show that the system rejects incomplete, invalid, duplicate and out-of-range input and refuses unauthorized actions both in the user interface and when a request is sent directly.'),
    p('The most serious problem (DEF-001) was a regression: the Revision 2 notification changes accidentally removed the case archive feature that had been completed earlier, which made every Closed case page crash. It was caught both by the UI test cases and by the project\'s automated tests, which shows the value of re-running existing tests after each revision. DEF-003 was only visible through an integration of features (supporting file upload followed by the review workflow) and would have caused lawyers to lose track of supporting files.'),
    p('After the corrections, every re-tested and regression test case passed, and the full automated suite passed (151/151). The one remaining failure (TC-016 / DEF-004) is a difference between the Chapter 3 requirement and the revised design, not a malfunction.'),
);
children.push(h2('Recommendations'));
for (const t of [
    'Run the full automated suite (php artisan test) before committing each revision; DEF-001 would have been caught before integration.',
    'Commit the corrections together with the Revision 2 notification work, then repeat the regression set (TC-048 to TC-052) on the MariaDB database used at the firm.',
    'Decide DEF-004 with the adviser/firm: enable due dates (DTS_DEADLINES=true) to show overdue documents, or update Chapter 3 and US-09 to the revised dashboard.',
    'Add an automated test for DEF-003 (supporting file uploaded before Submit for review must stay a separate file) to keep the correction from regressing.',
    'Have the group complete the manual checks that need real accounts: Gmail e-mail delivery of notifications (TEST_CHECKLIST_REVISION2_NOTIFICATIONS.txt) and a full Restore on a spare copy of the data.',
    'Formally review and approve the draft user stories (US-01 to US-14) so they can be used for future testing.',
]) children.push(bullet(t));
children.push(h2('Limitations'));
for (const t of [
    'Tests ran on a QA copy with SQLite instead of the firm\'s MariaDB server (the MariaDB root account on the test PC needs a password that is not in .env).',
    'UI steps were executed by scripts driving a real Chrome browser; screenshots are of the actual pages returned by the system. E-mail delivery through Gmail and a real backup Restore were not executed (a Restore would replace data).',
    'Test cases TC-026, TC-031, TC-016 and TC-008 needed their automated pass/fail check corrected after reviewing the screenshot; the correction and reason are written in each test case\'s Remarks.',
]) children.push(bullet(t));
children.push(h2('Overall assessment'));
children.push(p(`Remitio DTS meets ${totals.fin.pass} of ${totals.fin.exec} executed test cases (${pct(totals.fin.pass, totals.fin.exec)}) after the authorized corrections. All five testing categories were covered with traceable test cases, all test cases were executed on the working system, and the defects found were documented, corrected (3 of 4) and re-tested with regression testing. The system is considered ready for continued use, subject to the DEF-004 requirement decision and the manual e-mail and restore checks above.`));

const doc = new Document({
    creator: 'IT14 Group', title: 'IT14 Second Laboratory Examination Report — Remitio DTS',
    styles: {
        default: { document: { run: { font: FONT, size: 20 } } },
        paragraphStyles: [
            { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 0 } },
            { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 26, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
            { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 22, bold: true, color: '333333' }, paragraph: { spacing: { before: 120, after: 80 }, keepNext: true, outlineLevel: 2 } },
        ],
    },
    numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }, { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 270 } } } }] }] },
    features: { updateFields: true },
    sections: [{
        properties: { page: { size: { width: 12240, height: 15840, orientation: PageOrientation.PORTRAIT }, margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } },
        headers: { default: new Header({ children: [p([run('IT 14/L Second Laboratory Examination — Remitio DTS Testing Report', { size: 16, color: '888888' })], { align: AlignmentType.RIGHT })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: '888888' })] })] }) },
        children,
    }],
});
const out = path.join(ROOT, 'reports', 'IT14_Second_Laboratory_Examination_Report.docx');
fs.writeFileSync(out, await Packer.toBuffer(doc));
console.log('written', out, (fs.statSync(out).size / 1048576).toFixed(1) + ' MB', '| shots', shots.length, '| totals', JSON.stringify(totals));
