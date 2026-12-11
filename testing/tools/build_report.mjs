// Builds testing/reports/IT14_Second_Laboratory_Examination_Report.docx (plain school-report layout).
// Data comes from: test-cases/*.json, reports/results.json (round 1), reports/results_round2.json (round 2),
// reports/actual_results_written.json (the same actual results written as sentences), defects/defect_report.json,
// tools/captions.json (screenshot captions) and the screenshots in test-evidence/.
// Re-run `node build_report.mjs` after editing any of these files.
import fs from 'node:fs';
import path from 'node:path';
import {
    Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
    HeadingLevel, ImageRun, PageBreak, Footer, PageNumber, LevelFormat, BorderStyle, TableOfContents,
    PageOrientation, VerticalAlign, SectionType, TableLayoutType,
} from 'docx';

const ROOT = path.resolve(import.meta.dirname, '..');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const stories = J('test-cases/user_stories.json').stories;
const cases = J('test-cases/test_cases.json').cases;
const r1 = J('reports/results.json');
const r2 = J('reports/results_round2.json');
const written = J('reports/actual_results_written.json');
const defects = J('defects/defect_report.json').defects;
const captions = J('tools/captions.json');

// Screenshot taken in the same round-2 run but not listed in the result record.
const extraEvidence = { 'TC-008': ['R2_TC-008_c_resubmit_v2'] };

const FONT = 'Arial';
const PW = 12240, PH = 15840, M = 1440;          // Letter, 1" margins
const WP = PW - 2 * M, WL = PH - 2 * M;           // 9360 portrait, 12960 landscape
const HEAD_FILL = 'D9D9D9';

// Plain hyphens instead of long dashes; "script" instead of "automated check".
const clean = (s) => String(s ?? '')
    .replace(/\s?—\s?/g, ' - ').replace(/–/g, '-')
    .replace(/The automated check/g, 'Our test script').replace(/automated check/g, 'test script')
    .replace(/\[impl\]\s*/g, '* ');

// ---------- helpers ----------
const run = (text, o = {}) => new TextRun({ text: clean(text), font: FONT, size: o.size ?? 22, bold: o.bold, italics: o.italics, underline: o.underline ? {} : undefined });
const p = (text, o = {}) => new Paragraph({
    children: Array.isArray(text) ? text : [run(text, o)],
    alignment: o.align ?? AlignmentType.JUSTIFIED,
    spacing: { after: o.after ?? 160, before: o.before ?? 0, line: o.line ?? 276 },
    keepNext: o.keepNext, indent: o.indent,
});
const center = (text, o = {}) => p(text, { ...o, align: AlignmentType.CENTER });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, children: [new TextRun({ text: t })] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t })] });
const bullet = (t) => new Paragraph({ numbering: { reference: 'bullets', level: 0 }, alignment: AlignmentType.JUSTIFIED, children: Array.isArray(t) ? t : [run(t)], spacing: { after: 80, line: 276 } });
const numbered = (t, ref = 'numbers') => new Paragraph({ numbering: { reference: ref, level: 0 }, alignment: AlignmentType.JUSTIFIED, children: [run(t)], spacing: { after: 80, line: 276 } });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });
const line = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const borders = { top: line, bottom: line, left: line, right: line };

function cell(content, width, o = {}) {
    const size = o.size ?? 18;
    const paras = (Array.isArray(content) ? content : [content]).map((c) => (c instanceof Paragraph ? c
        : new Paragraph({ alignment: o.align ?? AlignmentType.LEFT, spacing: { after: 30 }, children: [run(c, { size, bold: o.bold })] })));
    return new TableCell({
        children: paras, width: { size: width, type: WidthType.DXA }, borders,
        shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
        margins: { top: 50, bottom: 50, left: 80, right: 80 }, verticalAlign: o.vAlign, columnSpan: o.span,
    });
}
function table(widths, rows, { size = 18, header = true } = {}) {
    return new Table({
        width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
        rows: rows.map((r, i) => new TableRow({
            tableHeader: header && i === 0, cantSplit: true,
            children: r.map((c, j) => (c instanceof TableCell ? c
                : header && i === 0 ? cell(c, widths[j], { bold: true, fill: HEAD_FILL, size, align: AlignmentType.CENTER, vAlign: VerticalAlign.CENTER })
                    : cell(c, widths[j], { size }))),
        })),
    });
}
const spanRow = (text, widths, size) => [cell(text, widths.reduce((a, b) => a + b, 0), { bold: true, fill: 'F2F2F2', size, span: widths.length })];
const STATUS = { Pass: 'PASS', Fail: 'FAIL', Blocked: 'BLOCKED' };
const pngSize = (file) => { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
function image(name, maxW = 520, maxH = 280) {
    const file = path.join(ROOT, 'test-evidence', name + '.png');
    const { w, h } = pngSize(file);
    const s = Math.min(maxW / w, maxH / h, 1);
    return new Paragraph({
        alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: true,
        border: { top: line, bottom: line, left: line, right: line },
        children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: Math.round(w * s), height: Math.round(h * s) } })],
    });
}

// ---------- results ----------
const final = {};
for (const c of cases) final[c.id] = r2[c.id] ?? r1[c.id];
const cats = ['Positive', 'Negative', 'Boundary', 'Integration', 'Regression'];
const count = (ids, src, st) => ids.filter((id) => src[id]?.status === st).length;
const r1Ids = cases.filter((c) => c.category !== 'Regression').map((c) => c.id);
const allIds = cases.map((c) => c.id);
const retested = Object.keys(r2).filter((id) => r1[id]).sort();
const totals = {
    planned: cases.length,
    r1: { exec: r1Ids.filter((id) => r1[id]).length, pass: count(r1Ids, r1, 'Pass'), fail: count(r1Ids, r1, 'Fail'), blocked: count(r1Ids, r1, 'Blocked') },
    fin: { exec: allIds.filter((id) => final[id]).length, pass: count(allIds, final, 'Pass'), fail: count(allIds, final, 'Fail'), blocked: count(allIds, final, 'Blocked') },
};
const pct = (a, b) => `${((a / b) * 100).toFixed(1)}%`;
const actual = (round, id) => written[round]?.[id] ?? (round === 'R1' ? r1 : r2)[id]?.actual ?? '';
const defectFor = (id) => defects.filter((d) => d.tc.some((t) => t.startsWith(id))).map((d) => d.id);

// ---------- screenshot index ----------
const shots = []; const seen = new Set();
for (const c of cases) {
    for (const [round, src, key] of [['Round 1', r1, 'R1'], ['Round 2', r2, 'R2']]) {
        const r = src[c.id]; if (!r) continue;
        const ev = [...r.evidence, ...(key === 'R2' ? extraEvidence[c.id] ?? [] : [])];
        for (const e of ev) {
            if (/\.(csv|txt)$/.test(e) || seen.has(e) || !fs.existsSync(path.join(ROOT, 'test-evidence', e + '.png'))) continue;
            seen.add(e);
            shots.push({ id: `SS-${String(shots.length + 1).padStart(2, '0')}`, tc: c.id, name: e, round, key, status: r.status, desc: captions[e] ?? e.replace(/_/g, ' ') });
        }
    }
}
const shotIds = (id, key) => shots.filter((s) => s.tc === id && s.key === key).map((s) => s.id);
const seeShots = (id, key) => { const s = shotIds(id, key); return s.length ? ` (See ${s.length > 1 ? s[0] + ' to ' + s[s.length - 1] : s[0]}.)` : ''; };

// =====================================================================
// PART A (portrait): cover, contents, introduction, Section 1
// =====================================================================
const A = [];
A.push(
    center('[NAME OF SCHOOL]', { bold: true, size: 26, after: 0 }),
    center('[College / Department]', { size: 22, after: 0 }),
    center('[City]', { size: 22, after: 1400 }),
    center('IT 14/L', { bold: true, size: 26, after: 80 }),
    center('SECOND LABORATORY EXAMINATION', { bold: true, size: 28, after: 80 }),
    center('SOFTWARE TESTING REPORT', { bold: true, size: 32, after: 1000 }),
    center('Remitio DTS', { bold: true, size: 26, after: 40 }),
    center('A Web-Based Document Tracking System for', { size: 22, after: 0 }),
    center('Remitio & Remitio Law Office, Davao City', { size: 22, after: 1400 }),
    center('Submitted by:', { bold: true, size: 22, after: 120 }),
    center('Group No. _____     Section: __________', { size: 22, after: 160 }),
    ...[1, 2, 3, 4].map(() => center('______________________________', { size: 22, after: 120 })),
    center('', { after: 600 }),
    center('Submitted to:', { bold: true, size: 22, after: 160 }),
    center('______________________________', { size: 22, after: 0 }),
    center('Instructor', { size: 22, after: 600 }),
    center('December 2026', { size: 22, after: 0 }),
    pageBreak(),
);

A.push(
    center('TABLE OF CONTENTS', { bold: true, size: 26, after: 240 }),
    new TableOfContents('Table of Contents', { hyperlink: true, headingStyleRange: '1-2' }),
    pageBreak(),
);

A.push(
    h1('INTRODUCTION'),
    p('This report presents the testing that our group did on Remitio DTS, the document tracking system we developed in IT 12/L for Remitio & Remitio Law Office. The system is a web application built with Laravel 12 (PHP 8.2), Blade, Tailwind CSS and Alpine.js. It lets the office record clients, cases and documents, track who is holding each document and what stage it is in (request in, draft, review, approved, released, archived), upload files with versions, search records, print reports, and manage user accounts and backups.'),
    p('The purpose of the testing is to check if the system works the way the user stories and their acceptance criteria say it should. For each test case we wrote the expected result first, then ran the test on the actual system, recorded what happened, and marked it as PASS, FAIL or BLOCKED. When a test failed, we recorded the defect first. We only corrected the system after the defects were documented, and then we tested the affected functions again.'),
    h2('Objectives'),
    numbered('To prepare test cases that are traceable to the user stories and acceptance criteria of the system.', 'obj'),
    numbered('To cover the five testing categories: positive, negative, boundary, integration and regression testing.', 'obj'),
    numbered('To execute the test cases on the working system and record the actual results with screenshots.', 'obj'),
    numbered('To identify and document the defects found, and to re-test the functions after correction.', 'obj'),
    h2('Basis of the Test Cases'),
    p('Our group did not have a separate list of user stories from IT 12/L, so as the exam allows, we wrote 14 user stories (US-01 to US-14) based on the functional and non-functional requirements in our Chapter 3 and on the revisions requested by the panel. Each user story has acceptance criteria (AC), and every test case refers to the user story and criterion it checks. Some limits are not stated in Chapter 3, such as the 5 sign-in attempts or the 7 to 30 characters for a contact number. For these we used the limits set in the system, and they are marked with an asterisk (*).'),
    h2('Test Environment'),
    table([2400, WP - 2400], [
        ['Item', 'Details'],
        ['System tested', 'Remitio DTS, branch revision-2, running on the PHP 8.2.12 built-in server (http://127.0.0.1:8001)'],
        ['Database', 'A separate test database (SQLite) created with the system\'s own migrations and demo data. We did not use the office\'s real database so that no real records would be changed.'],
        ['Browser', 'Google Chrome'],
        ['E-mail', 'Mail was set to "log" so that no real e-mails were sent during testing. Notifications were checked through the bell icon in the system.'],
        ['User accounts', 'Demo accounts of the system: admin@remitio.test (Administrator), attorney@remitio.test (Lawyer), secretary@remitio.test and clerk@remitio.test (Staff), plus the accounts we created during testing.'],
        ['Test files', 'qa_sample.pdf, qa_draft_v1.docx, qa_notes.txt, qa_10240KB.pdf (exactly 10 MB) and qa_10241KB.pdf (10 MB + 1 KB), saved in testing/test-data.'],
    ], { size: 20 }),
    h2('How the Tests Were Executed'),
    p('The tests were done in the Chrome browser on the real pages of the system. To make the steps repeatable and to get the same screenshots every time, we wrote small scripts (in testing/tools) that control Chrome: they open the page, fill in the form, click the button, and save a screenshot of what the system showed. Where the browser itself stopped a wrong value (for example a required field or a maximum length), we also sent the value to the server with the browser check turned off so that the system\'s own validation was tested too. We also ran the project\'s automated PHPUnit tests (151 tests) as extra proof.'),
    p('Testing was done in two rounds:'),
    bullet([run('Round 1 (before correction): ', { bold: true }), run(`We executed all ${totals.r1.exec} test cases except the regression test cases. Failed tests were recorded as defects without changing the system.`)]),
    bullet([run('Correction: ', { bold: true }), run('After the defects were documented, the group approved the correction of DEF-001, DEF-002 and DEF-003.')]),
    bullet([run('Round 2 (after correction): ', { bold: true }), run(`We re-tested the failed and blocked test cases (${retested.join(', ')}) and executed the regression test cases TC-048 to TC-052. The round 1 results were kept as they were, and the round 2 results are written in separate rows.`)]),
    pageBreak(),
);

// Section 1
A.push(h1('SECTION 1: USER STORY AND FUNCTION MAPPING'));
A.push(p('Table 1 shows each user story, the functions of the system that it covers, its acceptance criteria and the test cases that check it.'));
A.push(p([run('Table 1. ', { bold: true }), run('User stories, functions and test cases')], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
const usW = [800, 2300, 1700, 3260, 1300];
const usRows = [['US ID', 'User Story', 'Module / Functions', 'Acceptance Criteria', 'Test Cases']];
for (const s of stories) {
    const tcs = cases.filter((c) => c.us.split(/,\s*/).includes(s.id) || c.us === 'All').map((c) => c.id);
    usRows.push([
        cell(s.id, usW[0], { bold: true }),
        cell(s.story, usW[1]),
        cell([new Paragraph({ spacing: { after: 30 }, children: [run(s.module, { size: 18, bold: true })] }), ...s.functions.map((f) => new Paragraph({ spacing: { after: 0 }, children: [run('- ' + f, { size: 17 })] }))], usW[2]),
        cell(s.ac.map((a) => new Paragraph({ spacing: { after: 30 }, children: [run(a, { size: 17 })] })), usW[3]),
        cell(tcs.join(', '), usW[4], { size: 17 }),
    ]);
}
A.push(table(usW, usRows));
A.push(p('* Limit taken from the system\'s validation rules because Chapter 3 does not state the exact value.', { size: 18, italics: true, before: 60, align: AlignmentType.LEFT }));

A.push(h2('Number of Test Cases per Category'));
A.push(p([run('Table 2. ', { bold: true }), run('Test cases per testing category')], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
const distRows = [['Testing Category', 'Test Cases', 'No. of Test Cases']];
for (const ct of cats) { const ids = cases.filter((c) => c.category === ct).map((c) => c.id); distRows.push([ct, `${ids[0]} to ${ids[ids.length - 1]}`, String(ids.length)]); }
distRows.push([cell('Total', 3000, { bold: true }), cell('', 4060), cell(String(cases.length), 2300, { bold: true, align: AlignmentType.CENTER })]);
A.push(table([3000, 4060, 2300], distRows.map((r, i) => (i === 0 || r[0] instanceof TableCell ? r : [r[0], r[1], cell(r[2], 2300, { align: AlignmentType.CENTER })])), { size: 20 }));

A.push(h2('Testing Assignments'));
A.push(p('As required, each member tested functions that were developed by another member. (Write the names of the members.)'));
A.push(p([run('Table 3. ', { bold: true }), run('Testing assignments of the members')], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
A.push(table([2600, 2200, WP - 4800], [
    ['Member', 'Role', 'Functions / Test Cases Tested'],
    ['', 'Test lead and recorder', 'Test plan, Section 1 mapping and Section 5 summary'],
    ['', 'Tester', 'US-01 to US-04 (sign in, users, clients, cases)'],
    ['', 'Tester', 'US-05, US-06, US-07, US-11 (documents, tracking, files, delete and restore)'],
    ['', 'Tester', 'TC-044 to TC-052, US-12 to US-14, and the defect report (Section 4)'],
], { size: 20 }));

// =====================================================================
// PART B (landscape): Section 2 test case table
// =====================================================================
const B = [];
B.push(h1('SECTION 2: TEST CASE DOCUMENTATION'));
B.push(p('Table 4 lists all the test cases grouped by testing category. The Expected Result was written before the test was run. Test cases that were tested again after a correction have a second row marked "(Re-test)" with the round 2 result.', { size: 20 }));
B.push(p([run('Table 4. ', { bold: true, size: 20 }), run('Test cases', { size: 20 })], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
const tcW = [760, 640, 860, 1300, 1300, 1800, 1200, 1460, 1880, 680, 1080];
const TS = 15;
const tcRows = [['Test Case ID', 'User Story ID', 'Testing Category', 'Test Scenario', 'Preconditions', 'Test Steps', 'Test Data', 'Expected Result', 'Actual Result', 'Status', 'Remarks']];
const stepsCell = (steps, w) => cell(steps.map((s, i) => new Paragraph({ spacing: { after: 20 }, children: [run(`${i + 1}. ${s}`, { size: TS })] })), w, { size: TS });
for (const ct of cats) {
    tcRows.push(spanRow(`${ct.toUpperCase()} TESTING`, tcW, 17));
    for (const c of cases.filter((x) => x.category === ct)) {
        const a = r1[c.id], b = r2[c.id];
        const first = a ?? b; const key = a ? 'R1' : 'R2';
        let remarks = clean(first?.remarks ?? '');
        if (!remarks) remarks = key === 'R2' ? 'Regression test after the corrections. Result matches the expected result.' : 'Result matches the expected result.';
        if (a && a.status !== 'Pass' && !/DEF-/.test(remarks)) remarks += ` See ${defectFor(c.id).join(', ')}.`;
        remarks += seeShots(c.id, key);
        tcRows.push([
            cell(c.id, tcW[0], { size: TS, bold: true }), cell(`${c.us} (${c.ac})`, tcW[1], { size: TS }), cell(c.category + (c.retest_of ? ` (repeats ${c.retest_of})` : ''), tcW[2], { size: TS }),
            cell(c.scenario, tcW[3], { size: TS }), cell(c.pre, tcW[4], { size: TS }), stepsCell(c.steps, tcW[5]), cell(c.data, tcW[6], { size: TS }),
            cell(c.expected, tcW[7], { size: TS }), cell(actual(key, c.id), tcW[8], { size: TS }),
            cell(first ? STATUS[first.status] : '', tcW[9], { size: TS, bold: true, align: AlignmentType.CENTER }), cell(remarks, tcW[10], { size: TS }),
        ]);
        if (a && b) {
            const defs = defectFor(c.id);
            tcRows.push([
                cell(`${c.id} (Re-test)`, tcW[0], { size: TS, bold: true }), cell(`${c.us} (${c.ac})`, tcW[1], { size: TS }), cell(c.category, tcW[2], { size: TS }),
                cell('Same as above', tcW[3], { size: TS }), cell(`Same as above, after the correction of ${defs.join(', ')}.`, tcW[4], { size: TS }), cell('Same as above', tcW[5], { size: TS }),
                cell('Same as above', tcW[6], { size: TS }), cell('Same as above', tcW[7], { size: TS }), cell(actual('R2', c.id), tcW[8], { size: TS }),
                cell(STATUS[b.status], tcW[9], { size: TS, bold: true, align: AlignmentType.CENTER }),
                cell(`Re-tested after correcting ${defs.join(', ')}. Now matches the expected result.${seeShots(c.id, 'R2')}`, tcW[10], { size: TS }),
            ]);
        }
    }
}
B.push(table(tcW, tcRows, { size: 16 }));

// =====================================================================
// PART C (portrait): Section 3 evidence
// =====================================================================
const C = [];
C.push(h1('SECTION 3: TEST EXECUTION EVIDENCE'));
C.push(p(`This section contains the ${shots.length} screenshots we took while running the test cases on the system. Each screenshot has a Screenshot ID, the related test case, a short description and the actual result that we observed. The image files are in the testing/test-evidence folder. The CSV files exported in TC-012 and TC-047 and the automated test logs for TC-052 are also kept in the testing folder.`));
C.push(p([run('Table 5. ', { bold: true }), run('List of screenshots')], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
C.push(table([1100, 1100, 1100, WP - 3300], [['Screenshot ID', 'Test Case', 'Round', 'Description'], ...shots.map((s) => [s.id, s.tc, s.round, s.desc])]));
C.push(pageBreak());
const evW = [2000, WP - 2000];
shots.forEach((s, i) => {
    C.push(image(s.name));
    C.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 }, keepNext: true, children: [run(`Figure ${i + 1}. ${s.desc}`, { size: 18, italics: true })] }));
    C.push(table(evW, [
        [cell('Screenshot ID', evW[0], { bold: true, fill: 'F2F2F2' }), cell(s.id, evW[1])],
        [cell('Related Test Case', evW[0], { bold: true, fill: 'F2F2F2' }), cell(`${s.tc} (${s.round})`, evW[1])],
        [cell('Description', evW[0], { bold: true, fill: 'F2F2F2' }), cell(s.desc, evW[1])],
        [cell('Actual Result', evW[0], { bold: true, fill: 'F2F2F2' }), cell(`${actual(s.key, s.tc)} Status: ${STATUS[s.status]}.`, evW[1])],
    ], { header: false }));
    C.push(p('', { after: 240 }));
});

// =====================================================================
// PART D (landscape): Section 4 defects
// =====================================================================
const D = [];
D.push(h1('SECTION 4: DEFECT REPORT'));
D.push(p(`We found ${defects.length} defects during testing. These came from the failed test cases and from the automated tests that failed in round 1. Table 6 is the defect report and Table 7 shows what was done about each defect.`, { size: 20 }));
D.push(p([run('Table 6. ', { bold: true, size: 20 }), run('Defect report', { size: 20 })], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
const dW = [820, 1100, 2300, 1900, 1700, 1800, 840, 2500];
D.push(table(dW, [
    ['Defect ID', 'Test Case ID', 'Description', 'Steps to Reproduce', 'Expected Result', 'Actual Result', 'Severity', 'Recommended Fix'],
    ...defects.map((d) => [
        cell(d.id, dW[0], { size: 16, bold: true }), cell(d.tc.join(', '), dW[1], { size: 16 }),
        cell([new Paragraph({ spacing: { after: 40 }, children: [run(d.title, { size: 16, bold: true })] }), new Paragraph({ children: [run(d.description, { size: 16 })] })], dW[2]),
        cell(d.steps.map((s, i) => new Paragraph({ spacing: { after: 20 }, children: [run(`${i + 1}. ${s}`, { size: 16 })] })), dW[3]),
        cell(d.expected, dW[4], { size: 16 }), cell(d.actual, dW[5], { size: 16 }),
        cell(d.severity, dW[6], { size: 16, bold: true, align: AlignmentType.CENTER }), cell(d.fix, dW[7], { size: 16 }),
    ]),
], { size: 16 }));
D.push(p('Severity: High = a main function cannot be used; Medium = a function gives a wrong result but there is a workaround; Low = wording or a missing display that does not stop the work.', { size: 18, italics: true, before: 80, align: AlignmentType.LEFT }));
D.push(h2('Correction and Re-test'));
D.push(p('Following the exam instructions, we did not change the system while doing round 1. After the defects above were written down, the group approved the correction of DEF-001, DEF-002 and DEF-003. Each correction was then re-tested, and the regression test cases were run to make sure the corrections did not break other functions.', { size: 20 }));
D.push(p([run('Table 7. ', { bold: true, size: 20 }), run('Correction and re-test of the defects', { size: 20 })], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
D.push(table([1000, 4300, 5160, 2500], [
    ['Defect ID', 'Correction Applied', 'Re-test Result', 'Status'],
    ...defects.map((d) => [d.id, d.correction, d.retest, d.status]),
], { size: 17 }));

// =====================================================================
// PART E (portrait): Section 5 summary
// =====================================================================
const E = [];
E.push(h1('SECTION 5: TEST SUMMARY REPORT'));
E.push(h2('Summary of Results'));
E.push(p([run('Table 8. ', { bold: true }), run('Overall test results')], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
E.push(table([3760, 2800, 2800], [
    ['', 'Round 1 (Before Correction)', 'Final (After Re-test and Regression)'],
    ['Total test cases planned', String(totals.planned), String(totals.planned)],
    ['Test cases executed', `${totals.r1.exec} (regression cases were run after the corrections)`, String(totals.fin.exec)],
    ['Passed', String(totals.r1.pass), String(totals.fin.pass)],
    ['Failed', String(totals.r1.fail), String(totals.fin.fail)],
    ['Blocked', String(totals.r1.blocked), String(totals.fin.blocked)],
    ['Test coverage (executed / planned)', pct(totals.r1.exec, totals.planned), pct(totals.fin.exec, totals.planned)],
    ['Pass rate (passed / executed)', pct(totals.r1.pass, totals.r1.exec), pct(totals.fin.pass, totals.fin.exec)],
    ['User stories covered', `${stories.length} of ${stories.length}`, `${stories.length} of ${stories.length}`],
], { size: 20 }));
E.push(h2('Results per Testing Category'));
E.push(p([run('Table 9. ', { bold: true }), run('Results per testing category')], { align: AlignmentType.LEFT, after: 80, keepNext: true }));
const catW = [1960, 1050, 1050, 1050, 1050, 1066, 1066, 1068];
const catRows = [['Category', 'Planned', 'R1 Pass', 'R1 Fail', 'R1 Blocked', 'Final Pass', 'Final Fail', 'Final Blocked']];
for (const ct of cats) {
    const ids = cases.filter((c) => c.category === ct).map((c) => c.id);
    const r1n = ct === 'Regression' ? ['-', '-', '-'] : [count(ids, r1, 'Pass'), count(ids, r1, 'Fail'), count(ids, r1, 'Blocked')];
    catRows.push([ct, ids.length, ...r1n, count(ids, final, 'Pass'), count(ids, final, 'Fail'), count(ids, final, 'Blocked')].map(String));
}
catRows.push(['Total', totals.planned, totals.r1.pass, totals.r1.fail, totals.r1.blocked, totals.fin.pass, totals.fin.fail, totals.fin.blocked].map(String));
E.push(table(catW, catRows.map((r, i) => (i === 0 ? r : r.map((t, j) => cell(t, catW[j], { size: 20, bold: i === catRows.length - 1 || j === 0, align: j ? AlignmentType.CENTER : AlignmentType.LEFT })))), { size: 20 }));
E.push(h2('Automated Tests'));
E.push(p('Aside from the test cases, we ran the project\'s automated tests (php artisan test). Before the corrections, 138 to 139 of the 151 tests passed. Eleven archive tests failed because of DEF-001, one dashboard test failed because of DEF-002, and one role test failed only sometimes because it randomly creates a Closed case. After the corrections, all 151 tests passed (634 assertions). The logs are in testing/reports.'));
E.push(h2('Major Defects Found'));
for (const d of defects) E.push(bullet([run(`${d.id} (${d.severity}): `, { bold: true }), run(`${d.title}. Status: ${d.status}.`)]));
E.push(h2('Analysis'));
E.push(
    p('Most of the functions worked correctly in the first round. Signing in, access control, user management, recording clients, cases and documents, tracking, search, reports, delete and restore, backup and notifications all gave the expected results. The negative and boundary tests showed that the system rejects missing, invalid, duplicate and out-of-range input, and that it refuses actions a user is not allowed to do, even when the request is sent directly instead of through the page.'),
    p('The most serious defect, DEF-001, was caused by a later change. When we added the notifications for Revision 2, part of the case archive feature that was already finished was removed by mistake, so every Closed case page showed an error. Both our test cases and the automated tests found it, which shows why the old tests should be run again after every revision. DEF-003 only appeared when two features were used together (uploading a supporting file and then submitting a draft for review). Without the fix, the lawyer could lose track of the supporting file.'),
    p(`After the corrections, all re-tested and regression test cases passed and all 151 automated tests passed. The only test case that still fails is TC-016 (DEF-004). This is not an error in the program: the dashboard in Chapter 3 includes overdue documents, but the due date feature was turned off in a later revision of the system.`),
);
E.push(h2('Recommendations'));
for (const t of [
    'Run the automated tests (php artisan test) before saving every revision, so that a problem like DEF-001 is found right away.',
    'Run the regression test cases (TC-048 to TC-052) again on the MariaDB database used in the office after updating the system there.',
    'Decide DEF-004 together with the adviser and the client: either turn on due dates (DTS_DEADLINES=true) so the dashboard can show overdue documents, or update Chapter 3 and US-09 to match the current dashboard.',
    'Add an automated test for DEF-003 so that the draft and the supporting files stay separate in future changes.',
    'Check the e-mail notifications with a real Gmail account and try a full Restore on a copy of the data, since these were not included in this testing.',
    'Have the user stories (US-01 to US-14) checked and approved so that they can also be used in future testing.',
]) E.push(bullet(t));
E.push(h2('Limitations'));
for (const t of [
    'Testing was done on a separate test database (SQLite) instead of the office\'s MariaDB server. The program code is the same.',
    'Sending real e-mails through Gmail and restoring a backup were not tested, because restoring replaces the data in the system.',
    `For four test cases (TC-008, TC-016, TC-026, TC-031) our test script first gave the wrong pass or fail result. We corrected them after looking at the screenshots, and the reason is written in the Remarks of each one.`,
]) E.push(bullet(t));
E.push(h2('Overall Assessment'));
E.push(p(`Out of ${totals.fin.exec} executed test cases, ${totals.fin.pass} passed (${pct(totals.fin.pass, totals.fin.exec)}) after the approved corrections. All five testing categories were covered, each test case is linked to a user story, and all test cases were run on the working system. Three of the four defects were corrected and re-tested, and the regression tests showed that the corrections did not break the other functions. Based on these results, we consider Remitio DTS ready for use by the law office, once the DEF-004 decision is made and the e-mail and restore checks are done.`));

// =====================================================================
const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] });
const emptyFooter = new Footer({ children: [new Paragraph({ children: [] })] });
const portrait = { size: { width: PW, height: PH, orientation: PageOrientation.PORTRAIT }, margin: { top: M, bottom: M, left: M, right: M } };
const landscape = { size: { width: PW, height: PH, orientation: PageOrientation.LANDSCAPE }, margin: { top: M, bottom: M, left: M, right: M } };
const sec = (page, children, extra = {}) => ({ properties: { page, type: SectionType.NEXT_PAGE, ...extra }, footers: { default: footer, ...(extra.titlePage ? { first: emptyFooter } : {}) }, children });

const doc = new Document({
    creator: 'IT 14/L Group', title: 'IT 14/L Second Laboratory Examination - Software Testing Report',
    styles: {
        default: { document: { run: { font: FONT, size: 22 } } },
        paragraphStyles: [
            { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 26, bold: true, color: '000000' }, paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 0, after: 240 }, keepNext: true, outlineLevel: 0 } },
            { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 22, bold: true, color: '000000' }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
        ],
    },
    numbering: {
        config: [
            { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
            { reference: 'obj', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
            { reference: 'numbers', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
        ],
    },
    features: { updateFields: true },
    sections: [sec(portrait, A, { titlePage: true }), sec(landscape, B), sec(portrait, C), sec(landscape, D), sec(portrait, E)],
});
const out = path.join(ROOT, 'reports', 'IT14_Second_Laboratory_Examination_Report.docx');
fs.writeFileSync(out, await Packer.toBuffer(doc));
console.log('written', out, (fs.statSync(out).size / 1048576).toFixed(1) + ' MB', '| shots', shots.length, '| totals', JSON.stringify(totals));
