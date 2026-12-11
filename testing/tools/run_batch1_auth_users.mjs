// Batch 1: US-01 Sign-in and US-02 User accounts
import * as b from './cdp.mjs';
await b.connect();
const flash = () => b.evaluate(`[...document.querySelectorAll('[role=alert], .bg-green-50, .bg-red-50, .bg-emerald-50, .bg-rose-50, .text-red-600, .text-sm.text-red-600')].map(e=>e.innerText.trim()).filter(Boolean).join(' | ')`);
const topbar = () => b.evaluate(`(document.querySelector('header')?.innerText ?? '').replace(/\\s+/g,' ').trim()`);

// TC-001
{
    await b.logout(); await b.goto('/login');
    await b.fill('#email', 'admin@remitio.test'); await b.fill('#password', 'password');
    await b.shot('TC-001_a_login_filled');
    await b.click('form button[type=submit]');
    const u = await b.url(); const t = await b.text();
    await b.shot('TC-001_b_dashboard');
    const ok = u.endsWith('/dashboard') && t.includes('Atty. Carmela Reyes') && /Administrator|Admin/i.test(t);
    b.record('TC-001', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-001_a_login_filled', 'TC-001_b_dashboard'],
        actual: `Redirected to ${new URL(u).pathname}; page shows user "Atty. Carmela Reyes"${/Administrator/i.test(t) ? ' with role "Administrator"' : ''}.` });
}

// TC-017 wrong password
{
    await b.logout(); await b.goto('/login');
    await b.fill('#email', 'secretary@remitio.test'); await b.fill('#password', 'WrongPass99');
    await b.click('form button[type=submit]');
    const u = await b.url(); const e = await flash();
    await b.shot('TC-017_wrong_password');
    const ok = u.endsWith('/login') && e.length > 0;
    b.record('TC-017', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-017_wrong_password'],
        actual: `Stayed on ${new URL(u).pathname}; message shown: "${e}".` });
}

// TC-018 empty fields
{
    await b.logout(); await b.goto('/login');
    await b.click('form button[type=submit]', { navigate: false });
    const u1 = await b.url();
    const msg = await b.evaluate(`document.querySelector('#email').validationMessage`);
    await b.shot('TC-018_a_browser_required');
    // also confirm the server refuses when the browser check is bypassed
    await b.evaluate(`document.querySelector('form[action$="/login"]').noValidate = true`);
    await b.click('form button[type=submit]');
    const u2 = await b.url(); const e = await flash();
    await b.shot('TC-018_b_server_required');
    const ok = u1.endsWith('/login') && u2.endsWith('/login') && msg && /required/i.test(e);
    b.record('TC-018', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-018_a_browser_required', 'TC-018_b_server_required'],
        actual: `Browser blocked the submit ("${msg}"). With the browser check bypassed, the server returned to /login with: "${e}". Not signed in.` });
}

// TC-020 protected page while signed out
{
    await b.logout(); await b.goto('/documents');
    const u = await b.url(); const t = await b.text();
    await b.shot('TC-020_redirect_login');
    const ok = u.endsWith('/login') && !t.includes('DOC-2026');
    b.record('TC-020', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-020_redirect_login'],
        actual: `Requested /documents; browser ended on ${new URL(u).pathname}; no document data displayed.` });
}

// TC-036 throttle (5 failures, 6th blocked)
{
    const msgs = [];
    for (let i = 1; i <= 6; i++) {
        await b.logout(); await b.goto('/login');
        await b.fill('#email', 'clerk@remitio.test'); await b.fill('#password', i <= 5 ? 'Wrong123' : 'password');
        await b.click('form button[type=submit]');
        msgs.push(`#${i}: ${(await flash()) || '(no message) url=' + new URL(await b.url()).pathname}`);
        if (i === 5) await b.shot('TC-036_a_attempt5');
        if (i === 6) await b.shot('TC-036_b_attempt6_blocked');
    }
    const ok = msgs.slice(0, 5).every((m) => /do not match|credentials/i.test(m)) && /too many/i.test(msgs[5]);
    b.record('TC-036', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-036_a_attempt5', 'TC-036_b_attempt6_blocked'], actual: msgs.join(' ; ') });
}

// TC-002 admin creates staff; new user signs in
{
    await b.login('admin@remitio.test');
    await b.goto('/admin/users/create');
    await b.fill('#name', 'QA Staff Tester'); await b.fill('#email', 'qa.staff@remitio.test');
    await b.fill('#role', 'staff'); await b.fill('#password', 'Qatest2026'); await b.fill('#password_confirmation', 'Qatest2026');
    await b.shot('TC-002_a_form');
    await b.clickText('Create Account');
    const f = await flash(); const u = await b.url();
    await b.goto('/admin/users'); const listed = await b.has('qa.staff@remitio.test');
    await b.scrollTo('QA Staff Tester'); await b.shot('TC-002_b_users_list');
    await b.login('qa.staff@remitio.test', 'Qatest2026');
    const u2 = await b.url(); const t2 = await topbar();
    await b.shot('TC-002_c_new_user_dashboard');
    const ok = listed && u2.endsWith('/dashboard') && t2.includes('QA Staff Tester');
    b.record('TC-002', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-002_a_form', 'TC-002_b_users_list', 'TC-002_c_new_user_dashboard'],
        actual: `After Create Account: ${new URL(u).pathname}, message "${f}". Listed in Users: ${listed ? 'yes' : 'no'}. New user signed in and reached ${new URL(u2).pathname} (top bar: "${t2.slice(0, 80)}").` });
}

// TC-021 duplicate email
{
    await b.login('admin@remitio.test');
    await b.goto('/admin/users/create');
    await b.fill('#name', 'QA Duplicate'); await b.fill('#email', 'secretary@remitio.test');
    await b.fill('#role', 'staff'); await b.fill('#password', 'Qatest2026'); await b.fill('#password_confirmation', 'Qatest2026');
    await b.clickText('Create Account');
    const e = await flash(); const u = await b.url();
    await b.scrollTo('#email'); await b.shot('TC-021_duplicate_email');
    await b.goto('/admin/users'); const created = await b.has('QA Duplicate');
    const ok = /taken|already/i.test(e) && !created;
    b.record('TC-021', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-021_duplicate_email'],
        actual: `Stayed on ${new URL(u).pathname} with message "${e}". "QA Duplicate" in user list: ${created ? 'yes' : 'no'}.` });
}

// TC-037 password 7 vs 8 chars
{
    await b.goto('/admin/users/create');
    await b.fill('#name', 'QA Pw Seven'); await b.fill('#email', 'qa.pw7@remitio.test');
    await b.fill('#role', 'staff'); await b.fill('#password', 'Abcde12'); await b.fill('#password_confirmation', 'Abcde12');
    await b.clickText('Create Account');
    const e7 = await flash(); await b.scrollTo('#password'); await b.shot('TC-037_a_7chars_rejected');
    await b.goto('/admin/users/create');
    await b.fill('#name', 'QA Pw Eight'); await b.fill('#email', 'qa.pw8@remitio.test');
    await b.fill('#role', 'staff'); await b.fill('#password', 'Abcdef12'); await b.fill('#password_confirmation', 'Abcdef12');
    await b.clickText('Create Account');
    const e8 = await flash(); const u8 = await b.url(); await b.shot('TC-037_b_8chars_accepted');
    await b.goto('/admin/users'); const list = await b.text();
    const ok = /8 characters/i.test(e7) && !list.includes('qa.pw7@') && list.includes('qa.pw8@');
    b.record('TC-037', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-037_a_7chars_rejected', 'TC-037_b_8chars_accepted'],
        actual: `7 chars: "${e7}" (created: ${list.includes('qa.pw7@') ? 'yes' : 'no'}). 8 chars: ${new URL(u8).pathname}, "${e8}" (created: ${list.includes('qa.pw8@') ? 'yes' : 'no'}).` });
}

// TC-023 admin deactivates own account
{
    await b.goto('/admin/users/1/edit');
    const disabled = await b.evaluate(`[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Deactivate'))?.disabled ?? null`);
    await b.shot('TC-023_a_own_deactivate_disabled');
    const r = await b.request('PATCH', '/admin/users/1/toggle');
    await b.goto('/admin/users/1/edit');
    const e = await flash(); const stillActive = await b.has('Active');
    await b.shot('TC-023_b_after_direct_request');
    const ok = disabled === true && stillActive && /own account/i.test(e);
    b.record('TC-023', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-023_a_own_deactivate_disabled', 'TC-023_b_after_direct_request'],
        actual: `Deactivate button disabled on own account: ${disabled}. Direct toggle request -> HTTP ${r.status}${r.type === 'opaqueredirect' ? ' (redirect)' : ''}; message after: "${e}"; account still Active: ${stillActive}.` });
}

// TC-019 deactivated account cannot sign in
{
    await b.goto('/admin/users');
    const id = await b.evaluate(`(()=>{const row=[...document.querySelectorAll('tr, li, div')].reverse().find(r=>r.innerText?.includes('qa.staff@remitio.test') && r.querySelector('a[href*="/edit"]')); return row?.querySelector('a[href*="/edit"]').getAttribute('href').match(/users\\/(\\d+)/)[1];})()`);
    await b.goto(`/admin/users/${id}/edit`);
    await b.clickText('Deactivate');
    const f = await flash(); await b.shot('TC-019_a_deactivated');
    await b.login('qa.staff@remitio.test', 'Qatest2026');
    const u = await b.url(); const e = await flash();
    await b.shot('TC-019_b_signin_refused');
    const ok = !u.endsWith('/dashboard') && e.length > 0;
    b.record('TC-019', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-019_a_deactivated', 'TC-019_b_signin_refused'],
        actual: `Admin deactivated user #${id} ("${f}"). Sign-in attempt ended on ${new URL(u).pathname} with message "${e}".` });
}

// TC-022 staff opens admin pages
{
    await b.login('secretary@remitio.test');
    const menu = await b.has('Backup & Restore');
    const res = [];
    for (const p of ['/admin/users', '/admin/activity-logs', '/admin/backups']) {
        await b.goto(p); res.push(`${p} -> HTTP ${b.status()}`);
        if (p === '/admin/users') await b.shot('TC-022_staff_admin_users_403');
    }
    const ok = res.every((r) => r.endsWith('403')) && !menu;
    b.record('TC-022', { status: ok ? 'Pass' : 'Fail', evidence: ['TC-022_staff_admin_users_403'],
        actual: `${res.join('; ')}. Administration menu visible to Staff: ${menu ? 'yes' : 'no'}.` });
}
b.close();
