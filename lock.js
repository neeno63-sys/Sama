/* سما — app lock: 4-digit PIN + Face ID / fingerprint (WebAuthn platform authenticator). Loaded last.
   This is a privacy lock on this device (like a banking app's quick unlock). It does not encrypt localStorage. */
(function () {
  'use strict';
  const K = 'sama-lock';
  const T = (en, ar) => (typeof isEN === 'function' && isEN() ? en : ar);
  const L = window.SL = Object.assign({ on: false, salt: '', hash: '', bio: '', after: 1, fails: 0, until: 0 }, read());
  let entry = '', hiddenAt = 0, unlocked = !L.on;

  function read() { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch (e) { return {}; } }
  function write() { try { localStorage.setItem(K, JSON.stringify(L)); } catch (e) {} }
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const canHash = () => !!(window.crypto && crypto.subtle);
  async function hashPin(pin, salt) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 150000, hash: 'SHA-256' }, k, 256));
  }
  const isApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  const bioName = () => isApple() ? 'Face ID' : T('Fingerprint', 'البصمة');
  async function bioAvailable() {
    try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
  }

  /* ---------- icons ---------- */
  const IC = {
    face: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16c1.5 1 3.5 1 5 0"/></svg>',
    finger: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6.5 6.5A8 8 0 0 1 19 9.5M4.5 11a8 8 0 0 1 .7-2.5M19.6 12.5v1.5M8 19a12 12 0 0 1-1.5-5.5 5.5 5.5 0 0 1 11 0v.5M11 20.5a14 14 0 0 1-1.5-7 2.5 2.5 0 0 1 5 0 17 17 0 0 0 .7 4.5M12 13.5c0 3 .7 5.5 2 7.5"/></svg>',
    del: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M21 5H9l-6 7 6 7h12z"/><path d="M13 9.5l5 5M18 9.5l-5 5"/></svg>'
  };

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = '#samalock{position:fixed;inset:0;z-index:2147483000;background:radial-gradient(120% 70% at 80% 110%,#1d120a 0,#0a0a0c 55%,#060607 100%);color:#f2f4f8;display:flex;flex-direction:column;align-items:center;padding:calc(56px + env(safe-area-inset-top)) 24px calc(28px + env(safe-area-inset-bottom));font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;user-select:none;-webkit-user-select:none;touch-action:manipulation}' +
    '#samalock[hidden]{display:none}#samalock img{width:64px;height:64px;border-radius:18px;margin-bottom:18px}#samalock h1{margin:0;font-size:30px;font-weight:800;letter-spacing:-.5px;text-align:center}#samalock p{margin:6px 0 0;color:#8e8e98;font-size:16px;text-align:center;min-height:24px}#samalock p.err{color:#ff6b6b}' +
    '#samalock .dots{display:flex;gap:22px;margin:44px 0 auto;direction:ltr}#samalock .dots i{width:16px;height:16px;border-radius:50%;border:1.6px solid #4a4a52;transition:.15s}#samalock .dots i.f{background:#ff8a3d;border-color:#ff8a3d;transform:scale(1.08)}#samalock .dots.shake{animation:slsh .4s}@keyframes slsh{20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}' +
    '#samalock .pad{display:grid;grid-template-columns:repeat(3,78px);gap:18px 28px;direction:ltr;margin-top:24px}#samalock .pad button{width:78px;height:78px;border-radius:50%;border:1px solid #2a2a30;background:#1a1b1f;color:#f2f4f8;font-size:30px;font-weight:500;display:grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}#samalock .pad button:active{background:#33343a}#samalock .pad button.ghost{background:transparent}#samalock .pad button:disabled{opacity:.25}' +
    '#samalock .forgot{margin-top:30px;border:1px solid #2a2a30;border-radius:999px;background:transparent;color:#f2f4f8;font-weight:700;font-size:16px;padding:13px 30px;cursor:pointer}' +
    '@media (max-height:700px){#samalock{padding-top:calc(24px + env(safe-area-inset-top))}#samalock .pad{grid-template-columns:repeat(3,68px);gap:12px 24px}#samalock .pad button{width:68px;height:68px;font-size:26px}#samalock .dots{margin-top:26px}#samalock img{width:48px;height:48px;margin-bottom:10px}}' +
    '.slrow{display:flex;justify-content:space-between;align-items:center;gap:10px}.slpin{font-size:22px;letter-spacing:10px;text-align:center}';
  document.head.appendChild(st);

  /* ---------- lock screen ---------- */
  const el = document.createElement('div');
  el.id = 'samalock'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  document.body.appendChild(el);

  async function paint(msg, isErr) {
    const bio = L.bio && await bioAvailable(), wait = Math.max(0, Math.ceil((L.until - Date.now()) / 1000));
    const k = n => '<button type="button" data-k="' + n + '"' + (wait ? ' disabled' : '') + '>' + n + '</button>';
    el.setAttribute('dir', T('ltr', 'rtl'));
    el.innerHTML = '<img src="icon-192.png" alt=""><h1>' + T('Welcome to Sama', 'أهلًا بك في سما') + '</h1>' +
      '<p class="' + (isErr || wait ? 'err' : '') + '">' + (wait ? T('Too many attempts. Try again in ', 'محاولات كثيرة. حاول بعد ') + wait + T('s', ' ث') : (msg || (bio ? T('Tap ' + bioName() + ' or enter your PIN', 'اضغط ' + bioName() + ' أو أدخل الرمز') : T('Please enter your PIN code', 'أدخل رمز الدخول')))) + '</p>' +
      '<div class="dots">' + [0, 1, 2, 3].map(i => '<i class="' + (i < entry.length ? 'f' : '') + '"></i>').join('') + '</div>' +
      '<div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k).join('') +
      (bio ? '<button type="button" class="ghost" data-k="bio" aria-label="' + bioName() + '">' + (isApple() ? IC.face : IC.finger) + '</button>' : '<span></span>') +
      k(0) + '<button type="button" class="ghost" data-k="del" aria-label="' + T('Delete', 'حذف') + '">' + IC.del + '</button></div>' +
      '<button type="button" class="forgot" data-k="forgot">' + T('Forgot PIN code?', 'نسيت رمز الدخول؟') + '</button>';
    if (wait) setTimeout(() => { if (!el.hidden) paint(); }, 1000);
  }
  function dots() { el.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('f', i < entry.length)); }
  el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
  document.addEventListener('keydown', e => {
    if (el.hidden) return;
    if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del');
  });

  async function press(k) {
    if (k === 'bio') return tryBio(true);
    if (k === 'forgot') return forgot();
    if (Date.now() < L.until) return;
    if (k === 'del') { entry = entry.slice(0, -1); return dots(); }
    if (entry.length >= 4) return;
    entry += k; dots();
    if (entry.length === 4) {
      const ok = (await hashPin(entry, L.salt)) === L.hash;
      if (ok) { L.fails = 0; L.until = 0; write(); return unlock(); }
      L.fails++;
      if (L.fails >= 5) L.until = Date.now() + 30000 * Math.pow(2, Math.min(5, L.fails - 5));
      write(); entry = '';
      await paint(T('Wrong PIN', 'رمز غير صحيح'), true);
      const d = el.querySelector('.dots'); d.classList.add('shake'); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {}
    }
  }

  // iPhone only shows Face ID when the request starts immediately inside the tap, so nothing is awaited before credentials.get()
  let bioCtl = null;
  function tryBio(fromTap) {
    if (!L.bio || !window.PublicKeyCredential || !navigator.credentials) return;
    if (!fromTap && isApple()) return; // iOS refuses without a tap; the Face ID button does it
    try { if (bioCtl) bioCtl.abort(); } catch (e) {}
    const ctl = bioCtl = new AbortController();
    navigator.credentials.get({ signal: ctl.signal, publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: unb64(L.bio), transports: ['internal', 'hybrid'] }], userVerification: 'required', timeout: 60000 } })
      .then(a => { if (a) { L.fails = 0; L.until = 0; write(); unlock(); } })
      .catch(e => { if (fromTap && e && e.name !== 'AbortError') paint(T(bioName() + ' was not recognised. Use your PIN.', 'تعذر التحقق بـ' + bioName() + '. استخدم الرمز.'), true); });
  }

  function lock() {
    if (!L.on || !L.hash) return;
    unlocked = false; entry = '';
    try { const d = document.getElementById('dialog'); if (d && d.open) d.close(); } catch (e) {}
    el.hidden = false; document.documentElement.classList.add('locked');
    paint();
    tryBio(false); // works where the browser allows it without a tap (Android); iOS needs the Face ID button
  }
  function unlock() {
    unlocked = true; entry = ''; el.hidden = true;
    document.documentElement.classList.remove('locked');
  }
  function forgot() {
    if (!confirm(T('Reset the lock? For your privacy this also erases everything Sama saved on this device (roster, notes, settings). A roster from the crew portal can be synced again after you reconnect.',
      'إعادة تعيين القفل؟ للحفاظ على خصوصيتك سيتم أيضًا حذف كل بيانات سما المحفوظة على هذا الجهاز (الجدول، الملاحظات، الإعدادات). جدول البوابة يمكن جلبه من جديد بعد إعادة الربط.'))) return;
    try { Object.keys(localStorage).filter(x => /^(crewpulse|sama)/.test(x)).forEach(x => localStorage.removeItem(x)); } catch (e) {}
    location.reload();
  }

  /* auto-lock when the app comes back after being in the background */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); if (L.on && +L.after === 0) lock(); }
    else if (L.on && unlocked && hiddenAt && Date.now() - hiddenAt >= L.after * 60000) lock();
  });
  window.addEventListener('pageshow', e => { if (e.persisted && L.on) lock(); });

  /* ---------- settings (More → App lock) ---------- */
  async function settingsHTML(msg) {
    const bioOK = await bioAvailable(), opt = (v, t) => '<option value="' + v + '"' + (+L.after === v ? ' selected' : '') + '>' + t + '</option>';
    let h = '<div class="modal stack">' + (msg ? '<div class="notice">' + msg + '</div>' : '');
    if (!canHash()) return h + '<div class="notice">' + T('The lock needs the app to be opened over HTTPS (installed from its link).', 'القفل يحتاج فتح التطبيق من رابط HTTPS (التطبيق المثبت من الرابط).') + '</div></div>';
    if (!L.on) {
      return h + '<p class="muted">' + T('Protect Sama with a 4-digit PIN. You can add ' + bioName() + ' after that.', 'احمِ سما برمز من 4 أرقام، وبعدها تقدر تفعّل ' + bioName() + '.') + '</p>' +
        '<input id="slp1" class="slpin ltr" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="new-password" placeholder="••••">' +
        '<input id="slp2" class="slpin ltr" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="new-password" placeholder="' + T('Repeat', 'أعد الرمز') + '">' +
        '<button class="btn primary" onclick="samaLockSet()">' + T('Turn on lock', 'تفعيل القفل') + '</button></div>';
    }
    h += '<div class="card stack"><div class="slrow"><b>' + T('App lock', 'قفل التطبيق') + '</b><span class="pill">' + T('ON', 'مفعّل') + '</span></div>';
    h += '<div class="slrow"><span>' + bioName() + '</span>' + (bioOK ? (L.bio ? '<button class="btn" onclick="samaBioOff()">' + T('Turn off', 'إيقاف') + '</button>' : '<button class="btn primary" onclick="samaBioOn()">' + T('Turn on', 'تفعيل') + '</button>') : '<span class="small muted">' + T('Not available on this device/browser', 'غير متاح على هذا الجهاز أو المتصفح') + '</span>') + '</div>';
    h += '<div class="slrow"><span>' + T('Lock after', 'القفل بعد') + '</span><select style="width:auto" onchange="SL.after=+this.value;localStorage.setItem(\'sama-lock\',JSON.stringify(SL))">' + opt(0, T('Immediately', 'فورًا')) + opt(1, T('1 minute', 'دقيقة')) + opt(5, T('5 minutes', '5 دقائق')) + opt(15, T('15 minutes', '15 دقيقة')) + '</select></div>';
    h += '<button class="btn" onclick="samaLockNow()">' + T('Lock now', 'اقفل الآن') + '</button></div>';
    h += '<div class="card stack"><b>' + T('Change PIN or turn off', 'تغيير الرمز أو إيقاف القفل') + '</b><input id="slc" class="slpin ltr" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="current-password" placeholder="' + T('Current PIN', 'الرمز الحالي') + '">' +
      '<input id="sln" class="slpin ltr" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="new-password" placeholder="' + T('New PIN', 'الرمز الجديد') + '">' +
      '<div class="grid2"><button class="btn primary" onclick="samaLockChange()">' + T('Change PIN', 'تغيير الرمز') + '</button><button class="btn" onclick="samaLockOff()">' + T('Turn off lock', 'إيقاف القفل') + '</button></div></div>';
    h += '<p class="small muted">' + T('The lock keeps others from opening Sama on this device. It is not encryption of the stored data.', 'القفل يمنع غيرك من فتح سما على هذا الجهاز، لكنه لا يشفّر البيانات المحفوظة.') + '</p>';
    return h + '</div>';
  }
  const title = () => T('App lock', 'قفل التطبيق');
  window.openLock = async function (msg) { modal(title(), await settingsHTML(msg)); };
  const v = id => (document.getElementById(id) || {}).value || '';
  window.samaLockSet = async function () {
    const a = v('slp1'), b = v('slp2');
    if (!/^\d{4}$/.test(a)) return openLock(T('Enter 4 digits.', 'أدخل 4 أرقام.'));
    if (a !== b) return openLock(T('The two PINs do not match.', 'الرمزان غير متطابقين.'));
    L.salt = hex(crypto.getRandomValues(new Uint8Array(16))); L.hash = await hashPin(a, L.salt); L.on = true; L.fails = 0; unlocked = true; write();
    openLock(T('Lock is on.', 'تم تفعيل القفل.') + (await bioAvailable() ? ' ' + T('You can now turn on ' + bioName() + '.', 'تقدر الحين تفعّل ' + bioName() + '.') : ''));
  };
  async function checkCurrent() { const c = v('slc'); return /^\d{4}$/.test(c) && (await hashPin(c, L.salt)) === L.hash; }
  window.samaLockChange = async function () {
    if (!await checkCurrent()) return openLock(T('Current PIN is wrong.', 'الرمز الحالي غير صحيح.'));
    const n = v('sln'); if (!/^\d{4}$/.test(n)) return openLock(T('New PIN must be 4 digits.', 'الرمز الجديد لازم 4 أرقام.'));
    L.salt = hex(crypto.getRandomValues(new Uint8Array(16))); L.hash = await hashPin(n, L.salt); write(); openLock(T('PIN changed.', 'تم تغيير الرمز.'));
  };
  window.samaLockOff = async function () {
    if (!await checkCurrent()) return openLock(T('Enter your current PIN to turn the lock off.', 'أدخل الرمز الحالي لإيقاف القفل.'));
    Object.assign(L, { on: false, salt: '', hash: '', bio: '', fails: 0, until: 0 }); write(); openLock(T('Lock is off.', 'تم إيقاف القفل.'));
  };
  window.samaBioOn = async function () {
    try {
      const c = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Sama', id: location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'sama-lock', displayName: 'Sama' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
      L.bio = b64(c.rawId); write(); openLock(bioName() + T(' is on.', ' مفعّل.'));
    } catch (e) { openLock(T('Could not turn on ', 'تعذر تفعيل ') + bioName() + (e && e.name === 'NotAllowedError' ? T(' (cancelled).', ' (تم الإلغاء).') : '.')); }
  };
  window.samaBioOff = function () { L.bio = ''; write(); openLock(bioName() + T(' is off.', ' متوقف.')); };
  window.samaLockNow = function () { lock(); };

  if (L.on && L.hash && canHash()) lock(); else document.documentElement.classList.remove('locked');
})();
