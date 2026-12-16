/* CrewPulse — CAE crew-portal sync (talks to server/server.js). Loaded after the main script. */
(function () {
  const K = 'crewpulse-portal';
  const P = window.P = { token: '', user: '', seq: -1, lastSync: null, err: '', authFailed: false, viewed: 0, notified: 0, unseen: 0, changes: [], busy: false, mode: '', offline: false };
  try { const s = JSON.parse(localStorage.getItem(K) || '{}'); for (const k of ['token', 'user', 'seq', 'viewed', 'notified']) if (s[k] !== undefined) P[k] = s[k]; } catch (e) {}
  const pSave = () => { try { localStorage.setItem(K, JSON.stringify({ token: P.token, user: P.user, seq: P.seq, viewed: P.viewed, notified: P.notified })); } catch (e) {} };
  const ksa = t => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }) + ' KSA';
  const portalOpen = () => $('dialog').open && $('modalTitle').textContent === 'ربط بوابة CAE';

  /* ---- Remembered login: kept on this device only, encrypted (AES-GCM) with a key the browser can't export (IndexedDB).
     If the server forgets the session (restart / redeploy), Sama signs in again silently. ---- */
  const VK = 'sama-cred-set';
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open('sama-vault', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const idbGet = async k => { const db = await idb(); return new Promise((ok, no) => { const q = db.transaction('v').objectStore('v').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  const idbPut = async (k, v) => { const db = await idb(); return new Promise((ok, no) => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').put(v, k); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); };
  const idbDel = async k => { const db = await idb(); return new Promise(ok => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').delete(k); t.oncomplete = () => ok(); t.onerror = () => ok(); }); };
  async function vaultKey() { let k = await idbGet('key'); if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await idbPut('key', k); } return k; }
  async function saveCred(username, password) {
    try { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vaultKey(), new TextEncoder().encode(JSON.stringify({ username, password })));
      await idbPut('cred', { iv, ct }); localStorage.setItem(VK, '1'); } catch (e) {}
  }
  async function loadCred() {
    try { const c = await idbGet('cred'); if (!c) return null; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: c.iv }, await vaultKey(), c.ct))); } catch (e) { return null; }
  }
  async function forgetCred() { try { localStorage.removeItem(VK); await idbDel('cred'); } catch (e) {} }
  window.samaHasCred = () => { try { return localStorage.getItem(VK) === '1'; } catch (e) { return false; } };
  let reloginP = null;
  // returns true if we got a fresh token
  function relogin() {
    if (reloginP) return reloginP;
    reloginP = (async () => {
      const c = await loadCred(); if (!c) return false;
      try {
        const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) });
        const j = await r.json().catch(() => ({}));
        if (r.status === 401) { await forgetCred(); return false; }   // password changed: ask again
        if (!r.ok || !j.token) return false;
        P.token = j.token; P.busy = false; pSave(); ingest(j); setTimeout(() => window.portalPushSilent && window.portalPushSilent(), 500);
        return true;
      } catch (e) { return false; }
    })().finally(() => setTimeout(() => { reloginP = null; }, 0));
    return reloginP;
  }
  window.samaRelogin = relogin;
  // generic encrypted store on this device (used for the eStaff login too)
  window.samaVault = {
    async save(k, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vaultKey(), new TextEncoder().encode(JSON.stringify(obj))); await idbPut('v:' + k, { iv, ct }); },
    async load(k) { try { const c = await idbGet('v:' + k); if (!c) return null; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: c.iv }, await vaultKey(), c.ct))); } catch (e) { return null; } },
    async drop(k) { await idbDel('v:' + k); }
  };
  async function lostSession() { if (await relogin()) return true; P.token = ''; pSave(); render(); return false; }

  async function api(path, opts = {}) {
    let r;
    try { r = await fetch('/api' + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(P.token ? { Authorization: 'Bearer ' + P.token } : {}) } }); }
    catch (e) { P.offline = true; throw Error('تعذر الوصول للسيرفر'); }
    P.offline = false;
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const e = Error(j.error || 'خطأ ' + r.status); e.status = r.status; throw e; }
    return j;
  }

  function applyRoster(list) {
    const out = []; 
    for (const r of list) { try { const d = normalize(r); d.id = r.id; for (const k of ['etd', 'eta', 'tstat', 'delay', 'departed', 'cont']) if (r[k] !== undefined) d[k] = r[k]; d.src = 'portal'; d.demo = false; out.push(d); } catch (e) {} }
    const k = d => [d.date, d.type, d.no, d.origin, d.dest].join('|'), pk = new Set(out.map(k));
    const minD = out.length ? out.reduce((m, d) => (d.date < m ? d.date : m), out[0].date) : '';
    // keep synced history that has rolled out of the portal window (only when the window returned something)
    const keepOld = d => d.src === 'portal' && minD && d.date < minD && !pk.has(k(d));
    S.duties = [...S.duties.filter(d => (d.src !== 'portal' && !d.demo && !pk.has(k(d))) || keepOld(d)), ...out];
    save();
    if (out.length && !out.some(d => d.date.slice(0, 7) === month)) { const today = new Date().toISOString().slice(0, 10); const up = out.map(d => d.date).sort(); month = ((up.find(x => x >= today)) || up[0]).slice(0, 7); }
  }

  function alertChanges(fresh) {
    const text = fresh.length === 1 ? fresh[0].text : fresh.length + ' تغييرات جديدة في جدولك';
    toast(text);
    if (document.hidden && window.Notification && Notification.permission === 'granted' && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(r => r.showNotification('سما · تحديث الجدول', { body: text, icon: 'icon-192.png', tag: 'crewpulse-change', dir: 'rtl', lang: 'ar' })).catch(() => {});
  }

  function ingest(r) {
    P.lastSync = r.lastSync; P.err = r.lastError || ''; P.authFailed = !!r.authFailed; P.changes = r.changes || []; P.mode = r.mode || P.mode; P.user = r.user || P.user; if (r.name && typeof S !== 'undefined' && !S.prefs.name) { S.prefs.name = r.name; save(); }
    const rosterBefore = JSON.stringify(S.duties);
    if (r.roster) applyRoster(r.roster);
    const rosterChanged = rosterBefore !== JSON.stringify(S.duties);
    P.seq = r.seq;
    const fresh = P.changes.filter(c => c.ts > P.notified);
    if (fresh.length) { P.notified = Math.max(...fresh.map(c => c.ts)); alertChanges(fresh); }
    P.unseen = P.changes.filter(c => c.ts > P.viewed).length;
    pSave();
    // Re-render the roster only when its data changed, so a background sync does not redraw (and jolt) the open calendar
    if (!$('dialog').open) { if (rosterChanged || tab !== 'calendar') render(); } else if (portalOpen() && P.token) openPortal(true);
  }

  async function pSync(manual) {
    if (!P.token || P.busy) return;
    P.busy = true;
    try { ingest(manual ? await api('/sync', { method: 'POST' }) : await api('/roster?seq=' + P.seq)); if (manual) toast('تمت المزامنة'); }
    catch (e) { if (e.status === 401) { P.busy = false; if (!(await lostSession())) toast('Session ended, please sign in again'); } else if (manual) toast(e.message); }
    finally { P.busy = false; }
  }

  window.openPortal = function (quiet) {
    if (!P.token) {
      modal('ربط بوابة CAE', `<div class="notice info">يُرسل اسم المستخدم وكلمة المرور إلى سيرفر التطبيق عبر HTTPS ويُحفظان <b>مشفّرين</b> هناك (لا يُحفظان في المتصفح). يجلب السيرفر جدولك تلقائيًا ويُنبّهك عند أي تغيير. يمكنك حذفهما في أي وقت.</div>
      <form class="stack" onsubmit="portalLogin(event)">${field('اسم المستخدم', inp('username', '', 'text', 'required autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="200"'))}${field('كلمة المرور', inp('password', '', 'password', 'required autocomplete="current-password" maxlength="500"'))}
      <label class="check"><input type="checkbox" required> أوافق على حفظ بيانات دخولي مشفّرة لجلب جدولي ومراقبة تغييراته.</label><button class="btn primary">ربط وجلب الجدول</button></form>`);
      return;
    }
    if (!quiet) { P.viewed = Date.now(); P.unseen = 0; pSave(); }
    const kind = { added: '＋', changed: '↻', removed: '－' };
    modal('ربط بوابة CAE', `${P.mode === 'mock' ? '<div class="notice">وضع تجريبي: السيرفر يعمل ببيانات وهمية وليست من البوابة الحقيقية.</div>' : ''}
      <div class="card stack"><div class="row"><span class="muted">الحساب</span><b class="ltr">${esc(P.user)}</b></div><div class="row"><span class="muted">آخر مزامنة</span><b class="ltr">${P.lastSync ? ksa(P.lastSync) : '—'}</b></div>${P.offline ? '<div class="notice">لا يوجد اتصال بالسيرفر حاليًا.</div>' : ''}${P.err ? `<div class="notice">${esc(P.err)}</div>` : ''}</div>
      <div class="notice info">المناوبات القادمة من البوابة تتحدّث تلقائيًا، وأي تعديل يدوي عليها يُستبدل بنسخة البوابة.</div>
      <div class="grid2"><button class="btn primary" onclick="pSyncNow()">${P.authFailed ? 'إعادة المحاولة' : 'مزامنة الآن'}</button><button class="btn" onclick="portalPush()">تفعيل الإشعارات</button></div>
      <h3>آخر التغييرات</h3>${P.changes.map(c => `<div class="card row"><span>${kind[c.kind] || ''} ${esc(c.text)}</span><small class="ltr">${ksa(c.ts)}</small></div>`).join('') || '<div class="empty">لا توجد تغييرات بعد.</div>'}
      <button class="btn danger" onclick="portalLogout()">قطع الربط وحذف بيانات الدخول</button>`);
    render();
  };
  window.pSyncNow = () => pSync(true);

  window.portalLogin = async function (e) {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'جارٍ التحقق…';
    try {
      const r = await api('/login', { method: 'POST', body: JSON.stringify({ username: f.username.value, password: f.password.value }) });
      P.token = r.token; P.busy = false; saveCred(f.username.value, f.password.value);
      P.notified = P.viewed = Math.max(0, ...(r.changes || []).map(c => c.ts));
      ingest(r); toast(r.mode === 'mock' ? 'تم الربط (وضع تجريبي)' : 'تم الربط وجلب الجدول'); openPortal(true);
    } catch (err) { btn.disabled = false; btn.textContent = 'ربط وجلب الجدول'; toast(err.message); }
  };

  window.portalLogout = async function () {
    if (!confirm('سيتم حذف بيانات الدخول من السيرفر وحذف الجدول المسحوب من البوابة من جهازك. متابعة؟')) return;
    try { await api('/logout', { method: 'POST' }); } catch (e) { if (e.status !== 401) { toast(e.message); return; } }
    P.token = ''; P.user = ''; P.seq = -1; P.changes = []; P.unseen = 0; pSave(); forgetCred();
    S.duties = S.duties.filter(d => d.src !== 'portal'); save(); closeModal(); render(); toast('تم قطع الربط وحذف البيانات');
  };

  const b64 = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  window.portalPush = async function () {
    try {
      if (!window.Notification || !navigator.serviceWorker || !window.PushManager) throw Error('المتصفح لا يدعم الإشعارات (على الآيفون أضف التطبيق للشاشة الرئيسية أولًا)');
      if (await Notification.requestPermission() !== 'granted') throw Error('لم يتم السماح بالإشعارات');
      const { key } = await api('/push-key'), reg = await navigator.serviceWorker.ready;
      await subscribe(key, reg);
      toast('تم تفعيل التنبيهات');
      if (typeof render === 'function') render();
    } catch (e) { toast(e.message); }
  };
  // (re)subscribe; if the server's push key changed (e.g. server restarted without its disk) replace the old subscription
  async function subscribe(key, reg) {
    let sub = await reg.pushManager.getSubscription();
    const want = b64(key);
    if (sub) {
      const have = sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
      if (!have || have.length !== want.length || have.some((v, i) => v !== want[i])) { try { await sub.unsubscribe(); } catch (e) {} sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
    await api('/push', { method: 'POST', body: JSON.stringify({ subscription: sub }) });
  }
  window.portalPushSilent = async function () {
    try {
      if (!P.token || !window.Notification || Notification.permission !== 'granted' || !navigator.serviceWorker || !window.PushManager) return;
      const { key } = await api('/push-key'), reg = await navigator.serviceWorker.ready;
      await subscribe(key, reg);
    } catch (e) {}
  };

  setInterval(() => { if (!document.hidden) pSync(false); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pSync(false); });
  // Keep the roster fresh from Crew Access: pull the latest from the portal on open, when the app comes back, and every 3 min while open
  let lastPull = 0;
  async function autoPull() {
    if (!P.token || P.busy || document.hidden) return;
    if (Date.now() - lastPull < 60000) return pSync(false);
    lastPull = Date.now();
    P.busy = true;
    try { ingest(await api('/sync', { method: 'POST' })); } catch (e) { if (e.status === 401) { P.busy = false; lostSession(); } else { P.busy = false; return pSync(false); } }
    finally { P.busy = false; }
  }
  if (!P.token && window.samaHasCred()) relogin().then(ok => { if (!ok) render(); });
  render(); setTimeout(autoPull, 400); setTimeout(() => window.portalPushSilent(), 2500);
  setInterval(autoPull, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { autoPull(); window.portalPushSilent(); } });
})();
