// Builds the 5-minute presentation. Usage: node build_slides.cjs <folder with the screenshots and node_modules> <apply_theme.js> <out.pptx>
const path = require('path');
const [IMG, THEME_JS, OUT] = process.argv.slice(2);
const req = (m) => require(require.resolve(m, { paths: [IMG] }));
const pptxgen = req('pptxgenjs'), React = req('react'), { renderToStaticMarkup } = req('react-dom/server'), sharp = req('sharp'), fa = req('react-icons/fa');
const { applyTheme } = require(THEME_JS);

const THEME = { name: 'Remitio DTS', headFontFace: 'Cambria', bodyFontFace: 'Calibri', colors: { dk1: '0F172A', lt1: 'FFFFFF', dk2: '334155', lt2: 'F1F5F9', accent1: 'F59E0B', accent2: '1E3A5F', accent3: '64748B', accent4: 'B45309', accent5: '15803D', accent6: 'B91C1C', hlink: '1E3A5F', folHlink: '64748B' } };
const pres = new pptxgen(); pres.layout = 'LAYOUT_WIDE'; pres.title = 'Remitio DTS - IT 14/L Final Examination'; pres.author = 'TriDevs'; pres.theme = { headFontFace: 'Cambria', bodyFontFace: 'Calibri' };
const C = pres.SchemeColor;

const icon = async (name, color) => 'image/png;base64,' + (await sharp(Buffer.from(renderToStaticMarkup(React.createElement(fa[name], { color, size: '256' })))).png().toBuffer()).toString('base64');
const shot = async (n, crop) => { let s = sharp(path.join(IMG, n + '.png')); if (crop) s = s.extract(crop); const { data, info } = await s.png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer({ resolveWithObject: true }); return { data: 'image/png;base64,' + data.toString('base64'), r: info.width / info.height }; };

pres.defineSlideMaster({ title: 'COVER', background: { color: THEME.colors.dk1 }, objects: [
  { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 1.75, w: 5.9, h: 1.0, fontSize: 48, bold: true, color: C.background1, align: 'left', valign: 'middle', margin: 0 }, text: '' } },
  { placeholder: { options: { name: 'sub', type: 'body', x: 0.6, y: 2.8, w: 5.6, h: 0.95, fontSize: 20, color: C.background2, align: 'left', valign: 'top', margin: 0 }, text: '' } },
  { placeholder: { options: { name: 'team', type: 'body', x: 0.6, y: 4.35, w: 5.6, h: 1.9, fontSize: 16, color: C.background2, align: 'left', valign: 'top', margin: 0 }, text: '' } } ] });
pres.defineSlideMaster({ title: 'CONTENT', background: { color: THEME.colors.lt1 }, slideNumber: { x: 12.3, y: 7.02, w: 0.5, h: 0.3, fontSize: 11, color: C.accent3, align: 'right' }, objects: [
  { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.4, w: 12.1, h: 0.85, fontSize: 34, bold: true, color: C.text1, align: 'left', valign: 'middle', margin: 0 }, text: '' } } ] });

const T = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, color: C.text2, fontSize: 16, valign: 'top', align: 'left', ...o });
const card = (s, x, y, w, h, n, fill = C.background2) => s.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.1, fill: { color: fill }, line: { color: fill }, objectName: n });
async function badge(s, ic, x, y, d = 0.62, bg = C.text1, fg = '#F59E0B') {
  s.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: bg }, line: { color: bg }, objectName: 'Icon circle' });
  s.addImage({ data: await icon(ic, fg), x: x + d * 0.26, y: y + d * 0.26, w: d * 0.48, h: d * 0.48, altText: '', objectName: 'Icon' });
}
const picture = (s, im, x, y, w, alt) => { s.addShape(pres.ShapeType.rect, { x: x - 0.02, y: y - 0.02, w: w + 0.04, h: w / im.r + 0.04, fill: { color: C.background1 }, line: { color: C.accent3, width: 0.75 }, objectName: 'Picture frame' }); s.addImage({ data: im.data, x, y, w, h: w / im.r, altText: alt, objectName: alt }); return w / im.r; };

(async () => {
  const full = { left: 0, top: 0, width: 2700, height: 1800 };
  const dash = await shot('dash', full), search = await shot('search', { left: 520, top: 150, width: 2172, height: 1625 }), strip = await shot('doc', { left: 566, top: 320, width: 2080, height: 262 }), hist = await shot('hist', { left: 22, top: 12, width: 1361, height: 1090 });
  const half = await shot('dash', { left: 0, top: 0, width: 1700, height: 1800 });
  let s;

  pres.addSection({ title: 'Introduction' });
  s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Introduction' });
  s.addText('Remitio DTS', { placeholder: 'title' });
  s.addText('A document tracking system for Remitio & Remitio Law Offices', { placeholder: 'sub' });
  s.addText([{ text: 'TriDevs', options: { bold: true, breakLine: true, color: C.accent1 } }, { text: '[Member 1], [Member 2], [Member 3]', options: { breakLine: true } }, { text: 'IT 14/L - Software Engineering, Section [Section]', options: { breakLine: true } }, { text: 'University of Mindanao' }], { placeholder: 'team' });
  s.addImage({ data: half.data, x: 13.333 - 7.5 * half.r + 0.45, y: 0, w: 7.5 * half.r, h: 7.5, altText: 'Dashboard of Remitio DTS', objectName: 'Dashboard screenshot' });
  s.addNotes('(About 15 seconds)\nGood day. We are TriDevs. Our system is Remitio DTS, a document tracking system for Remitio and Remitio Law Offices in Davao City.');

  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Introduction' });
  s.addText('One system to track every document in the office', { placeholder: 'title' });
  const rows = [['FaBullseye', 'Purpose', 'Record each document once, then track its stage, its holder and its location until it is released and archived.'], ['FaUsers', 'Users', 'Administrator (Lawyer/Owner), Lawyers and Staff. Each role sees only the tools it needs.'], ['FaBalanceScale', 'Client', 'Remitio & Remitio Law Offices, Davao City. A law and notarial office since 2008.']];
  for (const [i, [ic, h, t]] of rows.entries()) { const y = 1.75 + i * 1.6; await badge(s, ic, 0.6, y); T(s, h, { x: 1.45, y: y - 0.03, w: 3.6, h: 0.36, fontSize: 20, bold: true, color: C.text1 }); T(s, t, { x: 1.45, y: y + 0.36, w: 3.75, h: 1.05 }); }
  picture(s, dash, 5.75, 1.6, 6.95, 'Dashboard with counts and the action queue');
  T(s, 'Dashboard, shown with demo data', { x: 5.75, y: 6.35, w: 6.95, h: 0.3, fontSize: 12, color: C.accent3 });
  s.addNotes('(About 40 seconds)\nRemitio DTS is a web system that runs on the office computer. Each document is recorded once and gets a tracking code. From then on, the office can see its stage, who is holding it, and where the paper is.\n\nIt has three kinds of users: the Administrator, who is the lawyer and owner, other lawyers, and the staff.\n\nThis is the dashboard. It shows what is in process and what the user needs to act on.');

  pres.addSection({ title: 'Background and problems' });
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Background and problems' });
  s.addText('The office still relies on paper, chat and memory', { placeholder: 'title' });
  const steps = [['FaUserEdit', 'Request', 'The client tells the Secretary what is needed'], ['FaFileWord', 'Draft', 'Typed in Word from a template'], ['FaComments', 'Review', 'Printed copy or Messenger; approval is verbal'], ['FaStamp', 'Sign', 'Signed, sealed and written in the register book'], ['FaArchive', 'File', 'Bundled in cabinets, laptop and Google Drive']];
  for (const [i, [ic, h, t]] of steps.entries()) {
    const w = 2.1, x = 0.6 + i * 2.5; await badge(s, ic, x, 1.6, 0.8);
    if (i < 4) s.addShape(pres.ShapeType.line, { x: x + 0.95, y: 2.0, w: 1.4, h: 0, line: { color: C.accent3, width: 1.5, endArrowType: 'triangle' }, objectName: 'Arrow' });
    T(s, h, { x, y: 2.55, w, h: 0.36, fontSize: 20, bold: true, color: C.text1 }); T(s, t, { x, y: 2.93, w, h: 0.95, fontSize: 15 });
  }
  card(s, 0.6, 4.25, 5.9, 2.4, 'Current situation'); card(s, 6.8, 4.25, 5.9, 2.4, 'Reason for the system', C.text1);
  T(s, 'Current situation', { x: 0.9, y: 4.47, w: 5.3, h: 0.36, fontSize: 20, bold: true, color: C.text1 });
  T(s, ['Five regular personnel and a growing number of clients', 'Nine full cabinets, with extra bundles on the office floor', 'The Secretary is the person who knows where files are'].map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < 2 } })), { x: 0.9, y: 4.93, w: 5.3, h: 1.55, paraSpaceAfter: 5 });
  T(s, 'Why a system is needed', { x: 7.1, y: 4.47, w: 5.3, h: 0.36, fontSize: 20, bold: true, color: C.accent1 });
  T(s, 'No single record shows the stage, holder and location of every document. The staff have to ask one another or search by hand.', { x: 7.1, y: 4.93, w: 5.3, h: 1.5, fontSize: 18, color: C.background1 });
  s.addNotes('(About 45 seconds)\nThis is how the office works today. A client makes a request. The Secretary drafts it in Word. The lawyer reviews a printed copy or a file in Messenger, and approval is only verbal. The document is signed and written in the register book, then filed.\n\nThe office has five regular personnel and more clients each year. Its nine cabinets are full, and some bundles are on the floor.\n\nThere is no single record of where each document is. The Secretary is usually the one who knows. That is why we made the system.');

  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Background and problems' });
  s.addText('The manual process causes three problems', { placeholder: 'title' });
  const probs = [['FaSearch', '3 days', 'Slow retrieval', 'This is how long it can take to find an old notarial document. Recent ones take 20 to 30 minutes.'], ['FaUnlockAlt', 'Once a month', 'Risk of loss and access', 'This is how often files are backed up, to a drive in the same office. Two people share one laptop password.'], ['FaQuestionCircle', 'No record', 'Hard to monitor status', 'Nothing shows the stage, holder and location of each document. Staff depend on memory and chat messages.']];
  for (const [i, [ic, big, h, t]] of probs.entries()) { const x = 0.6 + i * 4.1; card(s, x, 1.6, 3.9, 4.75, 'Problem ' + (i + 1)); await badge(s, ic, x + 0.3, 1.9, 0.7); T(s, 'Problem ' + (i + 1), { x: x + 1.2, y: 2.06, w: 2.4, h: 0.36, color: C.accent3, bold: true }); T(s, big, { x: x + 0.3, y: 2.85, w: 3.4, h: 0.75, fontSize: 38, bold: true, color: C.accent4, fontFace: 'Cambria', valign: 'middle' }); T(s, h, { x: x + 0.3, y: 3.75, w: 3.35, h: 0.4, fontSize: 20, bold: true, color: C.text1 }); T(s, t, { x: x + 0.3, y: 4.25, w: 3.35, h: 1.95, fontSize: 18 }); }
  T(s, 'Source: interview with the firm. Times are estimates of the personnel and were not measured.', { x: 0.6, y: 6.6, w: 11, h: 0.3, fontSize: 12, color: C.accent3 });
  s.addNotes('(About 45 seconds)\nWe found three problems.\n\nFirst, retrieval is slow. An old notarial document can take about three days to find, because the staff read the label of each bundle.\n\nSecond, records can be lost or seen by the wrong person. The laptop is backed up only once a month, and the backup is kept in the same office.\n\nThird, it is hard to know the status of a document. The staff depend on memory, file names and chat messages.\n\nThese times are estimates given by the office.');

  pres.addSection({ title: 'Objectives and system' });
  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Objectives and system' });
  s.addText('The objectives answer the three problems', { placeholder: 'title' });
  card(s, 0.6, 1.6, 4.2, 5.05, 'General objective', C.text1); await badge(s, 'FaFlag', 0.95, 1.95, 0.7, C.accent1, '#0F172A');
  T(s, 'General objective', { x: 0.95, y: 2.9, w: 3.5, h: 0.4, fontSize: 20, bold: true, color: C.accent1 });
  T(s, 'To develop a web-based system that records, tracks, finds and protects the documents of Remitio & Remitio Law Offices.', { x: 0.95, y: 3.4, w: 3.5, h: 2.9, fontSize: 20, color: C.background1 });
  const obj = [['Keep all client, case and document records in one place, each with a unique code', 'Problems 1, 3'], ['Track the location, holder and status of every document with a permanent history', 'Problem 3'], ['Reduce retrieval time from days to minutes through search, a dashboard and reports', 'Problem 1'], ['Protect confidential records with user roles and an activity log', 'Problem 2'], ['Keep records safe with backup and restore', 'Problem 2']];
  obj.forEach(([t, p], i) => { const y = 1.6 + i * 1.03; card(s, 5.1, y, 7.6, 0.93, 'Objective ' + (i + 1)); T(s, String(i + 1), { x: 5.3, y, w: 0.5, h: 0.93, fontSize: 28, bold: true, color: C.accent4, fontFace: 'Cambria', valign: 'middle' }); T(s, t, { x: 5.95, y, w: 4.95, h: 0.93, valign: 'middle', color: C.text1 }); T(s, p, { x: 11.05, y, w: 1.5, h: 0.93, fontSize: 14, valign: 'middle', align: 'right', color: C.accent3, bold: true }); });
  s.addNotes('(About 45 seconds)\nOur general objective is to develop a web-based system that records, tracks, finds and protects the documents of the office.\n\nWe have five specific objectives. The first two put all records in one place and track every document, so the status is always known. The third makes searching faster. The last two protect the records through user roles, an activity log, and backup and restore.\n\nEach one is linked to a problem in the previous slide.');

  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Objectives and system' });
  s.addText('The system has eight main modules', { placeholder: 'title' });
  const mods = [['FaUsers', 'Clients', 'Profiles, client codes, valid IDs and duplicate warnings'], ['FaBriefcase', 'Cases', 'Case codes, docket numbers, lawyer and archive'], ['FaFileAlt', 'Documents', 'Tracking codes, files and draft versions'], ['FaRoute', 'Tracking', 'Workflow steps, history and out-of-office log'], ['FaUniversity', 'Notarial Register', 'Doc., Page, Book and Series numbers'], ['FaBell', 'Dashboard and alerts', 'Counts, action queue and notifications'], ['FaChartBar', 'Search and reports', 'One search box, printable reports and CSV'], ['FaUserShield', 'Administration', 'Users, roles, activity log, backup and restore']];
  for (const [i, [ic, h, t]] of mods.entries()) { const x = 0.6 + (i % 4) * 3.075, y = 1.6 + Math.floor(i / 4) * 2.6; card(s, x, y, 2.875, 2.4, h); await badge(s, ic, x + 0.25, y + 0.25); T(s, h, { x: x + 0.25, y: y + 1.0, w: 2.45, h: 0.36, fontSize: 18, bold: true, color: C.text1 }); T(s, t, { x: x + 0.25, y: y + 1.38, w: 2.45, h: 0.9, fontSize: 15 }); }
  s.addNotes('(About 35 seconds)\nThe system has eight main modules. Clients, Cases and Documents keep the records. Tracking records each step. The Notarial Register matches the register book of the office.\n\nThe dashboard and notifications show what needs action. Search and reports help the office find and print records. Administration is for users, the activity log, and backup.\n\nWe will now show the two most important parts.');

  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Objectives and system' });
  s.addText('The staff can see where a document is right now', { placeholder: 'title' });
  const flow = ['Request In', 'Draft', 'Review', 'Approved', 'Finalized', 'Signed', 'Released'];
  flow.forEach((t, i) => s.addText(t, { shape: i ? pres.ShapeType.chevron : pres.ShapeType.homePlate, x: 0.6 + i * 1.72, y: 1.5, w: 1.78, h: 0.62, fill: { color: i === 5 ? C.accent1 : C.text1 }, line: { color: C.background1, width: 1 }, fontSize: 12, bold: true, color: i === 5 ? C.text1 : C.background1, align: 'center', valign: 'middle', margin: 0, objectName: 'Step ' + t }));
  const sh = picture(s, strip, 0.6, 2.45, 6.5, 'Tracking code, status, holder and location of a document');
  const pts = [['FaMapMarkerAlt', 'Status, holder and location in one view'], ['FaHistory', 'A history that cannot be edited or deleted'], ['FaCheckDouble', 'Only a lawyer can approve, and the approved file is marked FINAL']];
  for (const [i, [ic, t]] of pts.entries()) { const y = 2.45 + sh + 0.4 + i * 0.9; await badge(s, ic, 0.6, y); T(s, t, { x: 1.45, y, w: 5.5, h: 0.62, fontSize: 18, valign: 'middle', color: C.text1 }); }
  const hh = picture(s, hist, 7.5, 2.45, 5.2, 'Tracking history of the same document');
  T(s, 'Tracking history, newest first (demo data)', { x: 7.5, y: 2.45 + hh + 0.08, w: 5.2, h: 0.3, fontSize: 12, color: C.accent3 });
  s.addNotes('(About 45 seconds)\nThis is the main feature. A document follows these steps, from Request In to Released. This one is now signed and sealed.\n\nAt the top, the user sees its tracking code, status, who has it, and where the paper is. On the right is the history. It shows who did each step and when, and nobody can edit or delete it.\n\nOnly a lawyer can approve a draft. The approved file is marked FINAL, so the wrong version is not released.');

  s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Objectives and system' });
  s.addText('Records are easy to find and protected', { placeholder: 'title' });
  const se = picture(s, search, 0.6, 1.5, 6.55, 'Search results for one client name');
  T(s, 'One search shows the documents, cases and client (demo data)', { x: 0.6, y: 1.5 + se + 0.08, w: 6.55, h: 0.3, fontSize: 12, color: C.accent3 });
  const pr = [['FaUserLock', 'User roles', 'Administrator, Lawyer and Staff'], ['FaEyeSlash', 'Confidential records', 'For assigned people and the Administrator'], ['FaClipboardList', 'Activity log', 'Who did what, and when'], ['FaDatabase', 'Backup and restore', 'All records and files in one file']];
  for (const [i, [ic, h, t]] of pr.entries()) { const y = 1.6 + i * 1.02; await badge(s, ic, 7.95, y); T(s, h, { x: 8.8, y: y - 0.03, w: 3.9, h: 0.34, fontSize: 18, bold: true, color: C.text1 }); T(s, t, { x: 8.8, y: y + 0.31, w: 3.9, h: 0.32 }); }
  card(s, 7.95, 5.75, 4.75, 0.95, 'Testing result', C.text1);
  T(s, [{ text: '73 of 73', options: { bold: true, color: C.accent1, fontSize: 24 } }, { text: '  test cases passed after the corrections', options: { color: C.background1, fontSize: 14 } }], { x: 8.2, y: 5.75, w: 4.3, h: 0.95, valign: 'middle' });
  s.addNotes('(About 30 seconds)\nFrom one search box, the staff can find a client\'s documents and cases at once. The system also protects the records with user roles, confidential records, an activity log, and backup and restore.\n\nWe ran 73 test cases. In the first run, 71 passed. After we corrected the defects, all 73 passed.\n\nWe will now open our Excel workbook to show the WBS, risks, user stories and test cases. Thank you.');

  await pres.writeFile({ fileName: OUT }); await applyTheme(OUT, THEME); console.log('saved', OUT);
})();
