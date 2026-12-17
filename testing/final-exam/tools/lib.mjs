// Shared helpers for run.mjs (real Chrome, real pages, separate test copy of the system)
import * as b from '../../tools/cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export { b, fs, path };
export const DIR = path.resolve(import.meta.dirname, '..');
// RUN=retest keeps the results and screenshots of a re-test apart from the first run
const SFX = process.env.RUN ? '_' + process.env.RUN : '';
export const EVD = path.join(DIR, 'evidence' + SFX); fs.mkdirSync(EVD, { recursive: true });
export const RES = path.join(DIR, `results${SFX}.json`), CTX = path.join(DIR, `context${SFX}.json`);
export const load = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
export const ctx = load(CTX);
export const file = (n) => path.join(DIR, 'data', n);
export const big = (n) => path.resolve(DIR, '../test-data', n);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Read-only look at the test database, used to double-check what the page shows. */
export const q = (sql, ...a) => { const d = new DatabaseSync(process.env.QA_DB, { readOnly: true }); try { return d.prepare(sql).all(...a); } finally { d.close(); } };
export const today = new Date().toISOString().slice(0, 10);
export const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

export const state = { shots: [] };
export async function shot(name, at) {
  if (at) {
    await b.evaluate(`(() => { const k=${JSON.stringify(at)}; let el=null; try { el=document.querySelector(k); } catch {}
      if (!el) { const t=k.toLowerCase(); el=[...document.querySelectorAll('main h1,main h2,main h3,main label,main p,main span,main a,main td,main li')].find(e=>e.offsetParent&&e.children.length<4&&e.textContent.toLowerCase().includes(t)); }
      el?.scrollIntoView({block:'center'}); })()`);
    await sleep(250);
  }
  const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(EVD, name + '.png'), Buffer.from(data, 'base64'));
  state.shots.push(name);
}
export const P = async () => new URL(await b.url()).pathname;
export const idOf = async (k) => (await P()).match(new RegExp(`/${k}/(\\d+)$`))?.[1];
export const field = async (l) => (await b.text()).match(new RegExp('(?:^|\\n)' + l + '\\s*\\n+\\s*([^\\n]+)', 'i'))?.[1]?.trim();
export const as = { admin: 'admin@remitio.test', lawyer: 'attorney@remitio.test', staff: 'secretary@remitio.test', clerk: 'clerk@remitio.test' };
export const login = (who) => b.login(as[who]);
export const hist = () => b.evaluate(`(() => { const h=[...document.querySelectorAll('h2,h3')].find(e=>/Tracking History/i.test(e.textContent)); let x=h; while(x && !x.querySelector('li')) x=x.parentElement; return [...(x?.querySelectorAll('li')??[])].map(e=>e.innerText.replace(/\\s+/g,' ').trim()); })()`);
export const actions = () => b.evaluate(`[...document.querySelectorAll('form[action$="/movements"] input[type=radio][name=action]')].map(e=>e.value)`);
export const files = () => b.evaluate(`(() => { const h=[...document.querySelectorAll('h2,h3')].find(e=>/Files & Versions/i.test(e.textContent)); let x=h; while(x && !/Add other files/i.test(x.textContent)) x=x.parentElement; return (x?.innerText??'').split(/Add other files/i)[0].replace(/\\s+/g,' '); })()`);
export const MF = 'form:has(input[type=radio][name=action])';
export const CF = 'form[action$="/clients"]', KF = 'form[action$="/cases"]', DF = 'form[action$="/documents"]';
export const code = async (re) => (await b.text()).match(re)?.[0];
export const DOC = /DOC-\d{4}-\d{5}/;
export const log = (like) => q('select a.action, a.description, a.ip_address ip, u.name from activity_logs a left join users u on u.id=a.user_id where a.description like ? order by a.id desc', like);
export const count = (t, w = '1=1') => q(`select count(*) n from ${t} where ${w}`)[0].n;

export async function client(d) {
  await b.goto('/clients/create');
  for (const [k, v] of Object.entries(d)) await b.fill('#' + k, v);
}
export async function kase(d, snap) {
  await b.goto('/cases/create'); await b.fill('#title', d.title);
  if (d.client) await b.pick('#client_id', d.client);
  await b.fill('#case_type', d.type ?? 'civil'); await b.fill('#status', d.status ?? 'active'); await b.fill('#date_opened', d.opened ?? today);
  if (d.closed) await b.fill('#date_closed', d.closed);
  if (d.docket) { await b.fill('#docket_number', d.docket); await b.fill('#court_or_venue', d.court); await b.fill('#handling_attorney_id', '2'); }
  if (snap) await shot(snap);
  await b.submitForm(KF);
}
export async function docForm(d) {
  await b.goto('/documents/create'); await b.fill('#title', d.title ?? ''); await b.fill('#document_type_id', d.type ?? '13');
  await b.pick('#client_id', d.client ?? ctx.clientCode);
  if (d.caseId) await b.fill('#legal_case_id', d.caseId);
  if (d.loc) await b.fill('#physical_location', d.loc);
  await b.fill('#date_received', d.date ?? today); await b.fill('#current_holder_id', d.holder ?? '3');
  if (d.conf) await b.fill('input[type=checkbox][name=is_confidential]', true);
}
export async function doc(d) {
  await docForm(d); await b.submitForm(DF);
  const id = await idOf('documents'); if (!id) throw new Error('document not saved: ' + (await b.messages()));
  return id;
}
export async function move(id, action, f = {}, up, snap) {
  await b.goto('/documents/' + id);
  await b.fill(`${MF} input[type=radio][name=action][value=${action}]`, true);
  for (const [k, v] of Object.entries(f)) await b.fill(`${MF} [name=${k}]`, v);
  if (up) await b.upload('#file', [up]);
  if (snap) await shot(snap, MF);
  await b.submitForm(MF); return b.messages();
}
export async function attach(id, f) {
  await b.goto('/documents/' + id);
  await b.upload('form[action$="/attachments"] input[type=file]', [f]);
  await b.submitForm('form[action$="/attachments"]'); return b.messages();
}
export async function notarial(no) {
  for (const [k, v] of Object.entries({ notary_id: '2', notarized_on: today, doc_no: no, page_no: '151', book_no: 'I', series: '2026' })) await b.fill('#' + k, v);
  await b.fill('input[name=act_type][value=jurat]', true);
  await b.fill('input[name="principals[0][name]"]', 'Ramon Dizon');
}
export async function search(s) {
  await b.evaluate(`document.querySelector('form[action$="/search"] input[name=q]').value=${JSON.stringify(s)}`);
  await b.submitForm('form[action$="/search"]');
}
