// Minimal Chrome DevTools Protocol driver used to execute the IT14 UI test cases
// against the running Remitio DTS (QA instance on http://127.0.0.1:8001).
// Real browser, real HTTP requests, real screenshots — no mocks.
import fs from 'node:fs';
import path from 'node:path';

export const BASE = process.env.QA_BASE ?? 'http://127.0.0.1:8001';
const PORT = process.env.CDP_PORT ?? '9223';
export const EVIDENCE = path.resolve(import.meta.dirname, '../test-evidence');

let ws, nextId = 1;
const pending = new Map();
const listeners = [];

export async function connect() {
    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
    let page = targets.find((t) => t.type === 'page');
    if (!page) page = await (await fetch(`http://127.0.0.1:${PORT}/json/new`, { method: 'PUT' })).json();
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.id && pending.has(m.id)) {
            const { res, rej } = pending.get(m.id); pending.delete(m.id);
            m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
        } else if (m.method) listeners.forEach((l) => l(m));
    };
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('DOM.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
}

export function send(method, params = {}) {
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => pending.set(id, { res, rej }));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function waitLoad(timeout = 15000) {
    return new Promise((res) => {
        const t = setTimeout(res, timeout);
        const l = (m) => { if (m.method === 'Page.loadEventFired') { clearTimeout(t); listeners.splice(listeners.indexOf(l), 1); res(); } };
        listeners.push(l);
    });
}

/** Last main-document HTTP status (for 403/404/500 checks). */
let lastStatus = null;
listeners.push((m) => {
    if (m.method === 'Network.responseReceived' && m.params.type === 'Document') lastStatus = m.params.response.status;
});
export const status = () => lastStatus;

export async function goto(url) {
    const p = waitLoad();
    await send('Page.navigate', { url: url.startsWith('http') ? url : BASE + url });
    await p; await sleep(300);
}

export async function evaluate(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
}

/** Set a field's value the way a user would (fires input/change so Alpine sees it). */
export async function fill(selector, value) {
    const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false;
        if (el.type === 'checkbox' || el.type === 'radio') { el.checked = ${JSON.stringify(!!value)}; }
        else { el.focus(); el.value = ${JSON.stringify(String(value))}; }
        el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); return true; })()`);
    if (!ok) throw new Error('fill: not found ' + selector);
    await sleep(80);
}

/** Click and wait for the resulting navigation (form submit / link). */
export async function click(selector, { navigate = true } = {}) {
    const p = navigate ? waitLoad() : null;
    const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
    if (!ok) throw new Error('click: not found ' + selector);
    if (p) await p;
    await sleep(navigate ? 400 : 250);
}

/** Click the first button/link whose visible text matches. */
export async function clickText(text, { scope = 'button, a, [role=button]', navigate = true } = {}) {
    const p = navigate ? waitLoad() : null;
    const ok = await evaluate(`(() => { const t = ${JSON.stringify(text)}.toLowerCase();
        const el = [...document.querySelectorAll(${JSON.stringify(scope)})].find(e => e.offsetParent !== null && e.textContent.trim().toLowerCase().includes(t));
        if (!el) return false; el.click(); return true; })()`);
    if (!ok) throw new Error('clickText: not found ' + text);
    if (p) await p;
    await sleep(navigate ? 400 : 250);
}

export async function upload(selector, files) {
    const { root } = await send('DOM.getDocument', { depth: -1 });
    const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error('upload: not found ' + selector);
    await send('DOM.setFileInputFiles', { nodeId, files: files.map((f) => path.resolve(f)) });
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new Event('change',{bubbles:true}))`);
}

export const text = () => evaluate('document.body.innerText');
export const url = () => evaluate('location.href');
export const has = async (s) => (await text()).toLowerCase().includes(s.toLowerCase());

/** Errors shown by the form (Laravel validation messages). */
export const errors = () => evaluate(`[...document.querySelectorAll('.text-red-600, .text-red-700, [role=alert], .text-rose-600')].map(e => e.innerText.trim()).filter(Boolean)`);

export async function scrollTo(selectorOrText) {
    await evaluate(`(() => { let el = document.querySelector(${JSON.stringify(selectorOrText)});
        if (!el) { const t = ${JSON.stringify(selectorOrText)}.toLowerCase(); el = [...document.querySelectorAll('h1,h2,h3,h4,label,p,div,span,td,li')].find(e => e.children.length < 3 && e.textContent.trim().toLowerCase().includes(t)); }
        if (el) el.scrollIntoView({block: 'center'}); })()`);
    await sleep(200);
}

/** Save a screenshot of the visible page (or full page) as evidence. */
export async function shot(name, { full = false } = {}) {
    fs.mkdirSync(EVIDENCE, { recursive: true });
    const params = { format: 'png' };
    if (full) {
        const h = await evaluate('Math.min(document.documentElement.scrollHeight, 4000)');
        params.clip = { x: 0, y: 0, width: 1366, height: h, scale: 1 }; params.captureBeyondViewport = true;
    }
    const { data } = await send('Page.captureScreenshot', params);
    const file = path.join(EVIDENCE, name + '.png');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
}

export async function logout() {
    await send('Network.clearBrowserCookies');
}

export async function login(email, password = 'password') {
    await logout();
    await goto('/login');
    await fill('#email', email);
    await fill('#password', password);
    await click('form button[type=submit]');
}

export function close() { ws?.close(); }

/** Choose an option in the searchable Alpine "combobox" (client picker). */
export async function pick(buttonSelector, label) {
    await click(buttonSelector, { navigate: false });
    await clickText(label, { scope: 'button', navigate: false });
}

/** Submit a form from inside the page with fetch (same session + CSRF), for direct-request checks. */
export async function request(method, path, fields = {}) {
    return evaluate(`(async () => {
        const fd = new FormData(); fd.append('_token', document.querySelector('meta[name=csrf-token]')?.content ?? document.querySelector('input[name=_token]')?.value);
        const f = ${JSON.stringify(fields)}; for (const k in f) fd.append(k, f[k]);
        const m = ${JSON.stringify(method)}; if (!['GET','POST'].includes(m)) fd.append('_method', m);
        const r = await fetch(${JSON.stringify(path)}, { method: m === 'GET' ? 'GET' : 'POST', body: m === 'GET' ? undefined : fd, redirect: 'manual', headers: {'Accept':'text/html'} });
        return { status: r.type === 'opaqueredirect' ? '3xx redirect' : r.status, type: r.type };
    })()`);
}

/** Record one executed test case into testing/reports/results.json */
export function record(id, r) {
    const file = path.resolve(import.meta.dirname, '../reports/' + (process.env.RESULTS ?? 'results.json'));
    const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    all[id] = { ...r, executed_at: new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' }), method: r.method ?? 'UI (real browser: headless Chrome via DevTools protocol)' };
    fs.writeFileSync(file, JSON.stringify(all, null, 2));
    console.log(`${id}: ${r.status} -- ${r.actual}`);
}

/** Flash messages and validation errors only. */
export const messages = () => evaluate(`[...document.querySelectorAll('[role=alert], ul.text-red-600, p.text-red-600')].map(e=>e.innerText.trim().replace(/\\s+/g,' ')).filter(Boolean).join(' | ')`);

/**
 * Submit a form like a user, but report the browser's own check too.
 * Returns { browserBlocked, browserMsg } — if the browser blocks, it bypasses (noValidate)
 * and submits again so the server-side rule is also verified.
 */
export async function submitForm(formSelector) {
    const v = await evaluate(`(() => { const f = document.querySelector(${JSON.stringify(formSelector)}); const bad = [...f.elements].filter(e => e.willValidate && !e.checkValidity());
        return { blocked: bad.length > 0, msg: bad.map(e => (e.name || e.id) + ': ' + e.validationMessage).join('; ') }; })()`);
    const p = (async () => {
        await evaluate(`(() => { const f = document.querySelector(${JSON.stringify(formSelector)}); f.noValidate = true; f.requestSubmit ? f.requestSubmit() : f.submit(); })()`);
    });
    const done = new Promise((res) => { const t = setTimeout(res, 20000); const l = (m) => { if (m.method === 'Page.loadEventFired') { clearTimeout(t); listeners.splice(listeners.indexOf(l), 1); res(); } }; listeners.push(l); });
    await p(); await done; await new Promise((r) => setTimeout(r, 400));
    return { browserBlocked: v.blocked, browserMsg: v.msg };
}
