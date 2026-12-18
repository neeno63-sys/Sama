/* Crew trades: a shared list of swap requests, grouped by rank.
   Sama only relays: the request is made officially on eCrew by each person. Nothing is submitted or accepted from here. */
(function () {
  const T = (en, ar) => (typeof isEN === 'function' && isEN() ? en : ar);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const H = () => ({ 'Content-Type': 'application/json', Authorization: 'Bearer ' + (window.P && P.token) });
  const api = async (path, body) => {
    const r = await fetch(path, body ? { method: 'POST', headers: H(), body: JSON.stringify(body) } : { headers: H() });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error === 'auth' ? T('Sign in to CAE first', 'سجل دخول CAE أولاً') : (j.error || 'error'));
    return j;
  };
  // Anonymous device count: a random id per device, stored only as a hash on the server. No name, phone or IP.
  try {
    let dev = localStorage.getItem('sama-dev');
    if (!dev) { dev = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('sama-dev', dev); }
    fetch('/api/open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dev }), keepalive: true }).catch(() => {});
  } catch (e) {}
  const st = document.createElement('style');
  st.textContent = '.tr-group{margin:14px 0 6px;font-weight:700;color:#9fd8ff}.tr-card{border:1px solid rgba(120,200,255,.18);border-radius:12px;padding:10px;margin:8px 0;background:#ffffff08}' +
    '.tr-leg{font-size:14px;margin:2px 0}.tr-note{font-size:12px;color:#9fb6d8;margin-top:4px}.tr-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
    '.tr-msgs{margin-top:8px;border-top:1px solid rgba(120,200,255,.12);padding-top:6px;font-size:13px}.tr-msg{margin:4px 0}.tr-msg b{color:#cfe6ff}' +
    '.tr-form label{display:block;font-size:12px;color:#9fb6d8;margin-top:8px}.tr-form input,.tr-form select,.tr-form textarea{width:100%;box-sizing:border-box;margin-top:3px;padding:8px;border-radius:10px;border:1px solid rgba(120,200,255,.25);background:#0b1828;color:inherit}' +
    '.tr-ok{color:#7ee2a8;font-size:12px}.tr-no{color:#ffb4b4;font-size:12px}';
  document.head.appendChild(st);

  let LIST = [], MYRANK = '';
  // The app state is a top-level `let S` in index.html, so it is not on window.
  const dutiesList = () => { try { return (typeof S !== 'undefined' && S && Array.isArray(S.duties)) ? S.duties : []; } catch (e) { return []; } };
  const rosterMatch = (dt, fn) => dutiesList().filter(d => d.date === dt && (norm(d.no) === fn || norm(d.no) === fn.replace(/^[A-Z]{2}/, '')));

  function legText(dt, fn, from, to) { return `<b>${esc(fn)}</b> · ${esc(dt)}${from ? ' · ' + esc(from) + '→' + esc(to) : ''}`; }

  function card(t) {
    const want = t.want.fn || t.want.dt ? `${t.want.fn ? esc(t.want.fn) : T('any flight', 'أي رحلة')}${t.want.dt ? ' · ' + esc(t.want.dt) : ''}` : T('open to offers', 'مفتوح للعروض');
    const msgs = t.msgs.map(m => `<div class="tr-msg"><b>${esc(m.name)}${m.mine ? T(' (you)', ' (أنت)') : ''}:</b> ${esc(m.text)}</div>`).join('');
    return `<div class="tr-card">
      <div class="tr-leg">${T('Giving', 'يعطي')}: ${legText(t.give.dt, t.give.fn, t.give.from, t.give.to)}</div>
      <div class="tr-leg">${T('Wants', 'يبغى')}: ${want}</div>
      <div class="tr-note">${esc(t.name)} · ${esc(t.rank)}${t.note ? ' · ' + esc(t.note) : ''}</div>
      <div class="tr-acts">
        <button onclick="trCheck('${t.id}')">${T('Check my roster', 'شيك على جدولي')}</button>
        <button onclick="trThread('${t.id}')">${T('Conversation', 'المحادثة')} (${t.msgs.length})</button>
        ${t.canClose ? `<button onclick="trClose('${t.id}')">${T('Close', 'إغلاق')}</button>` : ''}
      </div>
      <div id="trc-${t.id}"></div>
      <div id="trt-${t.id}" class="tr-msgs" hidden>${msgs}
        <div class="tr-acts"><input id="trm-${t.id}" maxlength="300" placeholder="${T('Message', 'رسالة')}" style="flex:1"><button onclick="trSend('${t.id}')">${T('Send', 'إرسال')}</button></div>
      </div>
    </div>`;
  }

  function listHTML() {
    if (!LIST.length) return `<p class="muted small">${T('No open requests right now.', 'ما فيه طلبات مفتوحة الحين.')}</p>`;
    const groups = {};
    LIST.forEach(t => { (groups[t.rank] = groups[t.rank] || []).push(t); });
    return Object.keys(groups).map(r => `<div class="tr-group">${esc(r)}</div>` + groups[r].map(card).join('')).join('');
  }

  // Upcoming flights from the user's own roster, to pick instead of typing.
  const upcomingDuties = today => dutiesList()
    .filter(d => d.no && d.date >= today && d.origin && d.dest)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // Your upcoming flights as cards in a sheet, grouped by month. Picking one fills the request.
  let TP_LIST = [];
  const todayKey = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const dayLabel = d => new Date(d + 'T12:00:00').toLocaleDateString(T('en-GB', 'ar-SA'), { weekday: 'short', day: 'numeric', month: 'short' });
  const monthLabel = d => new Date(d + 'T12:00:00').toLocaleDateString(T('en-GB', 'ar-SA'), { month: 'long', year: 'numeric' });
  const pickedCard = d => d
    ? `<div class="tp-card on"><div class="tp-date"><b>${esc(d.date.slice(8))}</b><small>${esc(dayLabel(d.date))}</small></div><div class="tp-mid"><b>${esc(d.no)}</b><span>${esc(d.origin)} → ${esc(d.dest)}</span>${d.report ? `<small>${T('Report', 'تقرير')} ${esc(d.report)}</small>` : ''}</div></div>`
    : `<p class="muted small">${T('No flight picked yet.', 'ما اخترت رحلة بعد.')}</p>`;
  window.trSheetClose = () => document.querySelectorAll('.tp-sheet').forEach(x => x.remove());
  window.trPick = i => {
    const d = TP_LIST[i]; if (!d) return;
    const f = document.querySelector('.tr-form');
    if (f) { f.elements.fn.value = d.no; f.elements.dt.value = d.date; f.elements.from.value = d.origin; f.elements.to.value = d.dest; }
    const pk = document.getElementById('trPicked'); if (pk) pk.innerHTML = pickedCard(d);
    trSheetClose();
  };
  window.trPickSheet = () => {
    TP_LIST = upcomingDuties(todayKey());
    let html = '', cur = '';
    TP_LIST.forEach((d, i) => {
      const m = d.date.slice(0, 7);
      if (m !== cur) { cur = m; html += `<div class="tp-month">${esc(monthLabel(d.date))}</div>`; }
      const extra = [d.report ? T('Report', 'تقرير') + ' ' + d.report : '', d.aircraft ? esc(d.aircraft) : ''].filter(Boolean).join(' · ');
      html += `<button type="button" class="tp-card" onclick="trPick(${i})"><div class="tp-date"><b>${esc(d.date.slice(8))}</b><small>${esc(dayLabel(d.date))}</small></div><div class="tp-mid"><b>${esc(d.no)}</b><span>${esc(d.origin)} → ${esc(d.dest)}</span>${extra ? `<small>${extra}</small>` : ''}</div></button>`;
    });
    const s = document.createElement('div'); s.className = 'tp-sheet';
    s.innerHTML = `<div class="tp-panel"><div class="tp-top"><b>${T('Your upcoming flights', 'رحلاتك القادمة')}</b><button type="button" class="tp-x" onclick="trSheetClose()" aria-label="${T('Close', 'إغلاق')}">${IC.close}</button></div><div class="tp-scroll">${html || `<p class="muted small">${T('No upcoming flights on your roster.', 'ما فيه رحلات قادمة في جدولك.')}</p>`}</div></div>`;
    s.addEventListener('click', e => { if (e.target === s) trSheetClose(); });
    document.body.appendChild(s);
  };
  function formHTML() {
    const today = todayKey();
    return `<form class="tr-form" onsubmit="trSubmit(event)">
      <div id="trPicked">${pickedCard(null)}</div>
      <button type="button" class="tp-open" onclick="trPickSheet()">${T('Choose from your roster', 'اختر من جدولك')}</button>
      <details class="tr-manual"><summary>${T('Enter manually', 'إدخال يدوي')}</summary>
        <label>${T('Your flight number', 'رقم رحلتك')}<input name="fn" placeholder="SV1234"></label>
        <label>${T('Date', 'التاريخ')}<input name="dt" type="date" min="${today}"></label>
        <label>${T('From', 'من')}<input name="from" maxlength="3" placeholder="JED"></label>
        <label>${T('To', 'إلى')}<input name="to" maxlength="3" placeholder="CAI"></label>
      </details>
      <label>${T('Your rank (from Crew Access)', 'رتبتك (من الكرو اكسس)')}<input value="${esc(MYRANK)}" readonly disabled></label>
      <label>${T('Wanted flight number (optional)', 'رقم الرحلة اللي تبغاها (اختياري)')}<input name="wfn" placeholder=""></label>
      <label>${T('Wanted date (optional)', 'تاريخها (اختياري)')}<input name="wdt" type="date" min="${today}"></label>
      <label>${T('Note (optional)', 'ملاحظة (اختياري)')}<input name="note" maxlength="200"></label>
      <p class="muted small">${T('Sama only relays this request. Submit it officially on eCrew yourself.', 'سما توصل الطلب بس. ارفعه رسمياً على eCrew بنفسك.')}</p>
      <div class="tr-acts"><button type="submit">${T('Publish', 'نشر')}</button><button type="button" onclick="trList()">${T('Cancel', 'إلغاء')}</button></div>
    </form>`;
  }

  async function trList() {
    modal(T('Crew trades', 'تريدات الطاقم'), `<div class="tr-acts"><button onclick="trNew()">${T('New request', 'طلب جديد')}</button></div><div id="trbody"><p class="muted small">${T('Loading…', 'جاري التحميل…')}</p></div>`);
    try {
      const j = await api('/api/trades');
      LIST = j.trades; MYRANK = j.myRank || '';
      document.getElementById('trbody').innerHTML = listHTML();
    } catch (e) {
      document.getElementById('trbody').innerHTML = `<p class="tr-no">${esc(e.message)}</p>`;
    }
  }
  window.openTrades = trList;
  window.trList = trList;
  window.trNew = () => {
    if (!MYRANK) { modal(T('New request', 'طلب جديد'), `<p class="tr-no">${T('Your rank was not found on your roster. Sync the roster from Crew Access first.', 'ما لقينا رتبتك في جدولك. سوّ مزامنة للجدول من الكرو اكسس أولاً.')}</p>`); return; }
    modal(T('New request', 'طلب جديد'), formHTML());
  };

  window.trSubmit = async ev => {
    ev.preventDefault();
    const f = ev.target, v = n => f.elements[n].value.trim();
    if (!v('fn') || !v('dt') || !v('from') || !v('to')) { alert(T('Pick a flight from your roster or enter it manually', 'اختر رحلة من جدولك أو اكتبها يدوي')); return; }
    try {
      await api('/api/trades', { give: { fn: v('fn'), dt: v('dt'), from: v('from'), to: v('to') }, want: { fn: v('wfn'), dt: v('wdt') }, note: v('note') });
      trList();
    } catch (e) { alert(e.message); }
  };

  window.trCheck = id => {
    const t = LIST.find(x => x.id === id), out = document.getElementById('trc-' + id);
    if (!t || !out) return;
    const mine = rosterMatch(t.give.dt, t.give.fn);
    out.innerHTML = mine.length
      ? `<div class="tr-ok">${T('This flight is on your roster.', 'هذي الرحلة موجودة على جدولك.')}</div>`
      : `<div class="tr-no">${T('This flight is not on your roster (loaded roster only).', 'هذي الرحلة مو على جدولك (حسب الجدول المحمل).')}</div>`;
  };

  window.trThread = id => {
    const el = document.getElementById('trt-' + id);
    if (el) el.hidden = !el.hidden;
  };

  window.trSend = async id => {
    const inp = document.getElementById('trm-' + id), text = inp && inp.value.trim();
    if (!text) return;
    try { await api('/api/trades/msg', { id, text }); trList(); } catch (e) { alert(e.message); }
  };

  window.trClose = async id => {
    if (!confirm(T('Close this request? It will be removed from the list.', 'تقفل هذا الطلب؟ بينشال من القائمة.'))) return;
    try { await api('/api/trades/close', { id }); trList(); } catch (e) { alert(e.message); }
  };

  // Message icon in the header, next to the roster-changes bell: replies on the trades you posted or joined.
  const SEEN_KEY = 'sama-trade-seen';
  const seenMap = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch (e) { return {}; } };
  const involved = t => t.mine || t.msgs.some(m => m.mine);
  const unreadOf = t => { const seen = seenMap()[t.id] || 0; return t.msgs.filter(m => !m.mine && m.t > seen).length; };
  function paintBadge() {
    const b = document.getElementById('tmsgbadge'); if (!b) return;
    const n = LIST.filter(involved).reduce((s, t) => s + unreadOf(t), 0) + dmUnread();
    b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n;
  }
  async function refreshBadge() {
    if (!(window.P && P.token)) return;
    try { LIST = (await api('/api/trades')).trades; await refreshDM(); paintBadge(); } catch (e) {}
  }
  window.openInbox = async () => {
    await refreshBadge();
    const rows = LIST.filter(involved).map(t => {
      const last = t.msgs[t.msgs.length - 1];
      const n = unreadOf(t);
      return `<div class="tr-card" onclick="trOpenFromInbox('${t.id}')" role="button" tabindex="0">
        <div class="tr-leg"><b>${esc(t.give.fn)}</b> · ${esc(t.give.dt)}${n ? ` <span class="tr-no">(${n})</span>` : ''}</div>
        <div class="tr-note">${last ? esc(last.name) + ': ' + esc(last.text) : T('No replies yet', 'ما فيه ردود بعد')}</div></div>`;
    }).join('');
    modal(T('Messages', 'الرسائل'), `<p class="muted small">${T('Replies on the trade requests you posted or joined.', 'ردود على طلبات التبديل اللي نشرتها أو شاركت فيها.')}</p>${rows || `<p class="muted small">${T('No conversations yet.', 'ما فيه محادثات بعد.')}</p>`}
      <div class="tr-acts"><button onclick="openAlerts()">${T('Roster changes', 'تغييرات الجدول')}</button></div>`);
  };
  window.trOpenFromInbox = async id => {
    const s = seenMap(); s[id] = Date.now(); localStorage.setItem(SEEN_KEY, JSON.stringify(s));
    await trList();
    trThread(id);
    paintBadge();
  };
  function addMessageIcon() {
    const bell = document.getElementById('bell');
    if (!bell || document.getElementById('tmsg')) return;
    const btn = document.createElement('button');
    btn.className = 'iconbtn'; btn.id = 'tmsg';
    btn.setAttribute('aria-label', T('Messages', 'الرسائل'));
    btn.style.position = 'relative';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span id="tmsgbadge" hidden style="position:absolute;top:-3px;right:-3px;min-width:16px;height:16px;border-radius:8px;background:#ff5d5d;color:#fff;font-size:10px;line-height:16px;text-align:center;padding:0 4px"></span>';
    btn.onclick = window.openInbox;
    bell.parentNode.insertBefore(btn, bell);
    refreshBadge();
    setInterval(() => { if (!document.hidden) refreshBadge(); }, 120000);
  }
  addMessageIcon();

  // Direct messages by PRN (staff number). Sending never says whether the recipient uses Sama.
  let DMS = [], DMPEND = [], DMREC = null, DMREC_T = null, DMPEER = '';
  const DM_MAX = 5, DM_VOICE_MS = 60000;
  const dmv = id => (document.getElementById(id) || {}).value || '';
  const dmTime = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' });
  const SV = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    user: SV('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
    play: SV('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
    pause: SV('<path d="M8 5v14M16 5v14" stroke-width="2.6"/>'),
    back: SV('<path d="m15 18-6-6 6-6"/>'),
    photo: SV('<rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>'),
    mic: SV('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    send: SV('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'),
    trash: SV('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    lock: SV('<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    close: SV('<path d="M6 6l12 12M18 6 6 18"/>'),
    save: SV('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
    plus: SV('<path d="M12 5v14M5 12h14"/>'),
    doc: SV('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>'),
    film: SV('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>'),
    down: SV('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>')
  };
  const dmCss = document.createElement('style');
  dmCss.textContent = '.dm-wrap{display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow-y:auto;padding:4px 2px 8px}' +
    '.dm-b{max-width:80%;padding:8px 11px 6px;border-radius:16px;font-size:14px;line-height:1.45;word-break:break-word}' +
    '.dm-b.me{align-self:flex-end;background:#1f6f4f;color:#eafff5;border-bottom-right-radius:5px}' +
    '.dm-b.them{align-self:flex-start;background:#1a2638;color:#e6eef9;border-bottom-left-radius:5px}' +
    '.dm-meta{font-size:11px;opacity:.7;margin-top:4px;text-align:end;direction:ltr}' +
    '.dm-img{display:block;width:180px;max-width:100%;max-height:230px;object-fit:cover;border-radius:14px;margin-top:4px}' +
    '.dm-vn{display:flex;align-items:center;gap:8px;min-width:200px;max-width:230px;direction:ltr;margin-top:4px}' +
    'html body .dm-vn .dm-vn-b{width:34px;height:34px;min-height:0!important;padding:0!important;border-radius:50%!important;border:0!important;background:rgba(255,255,255,.2)!important;color:#fff!important;display:flex;align-items:center;justify-content:center;flex:0 0 auto;box-shadow:none!important}' +
    '.dm-vn-w{flex:1;display:flex;align-items:center;gap:2px;height:30px}.dm-vn-w i{display:block;width:3px;border-radius:3px;background:rgba(255,255,255,.35)}.dm-vn-w i.on{background:#fff}' +
    '.dm-vn-t{font-size:11px;opacity:.85;font-variant-numeric:tabular-nums;min-width:30px;text-align:end}' +
    '.dm-audio{display:block;width:100%;min-width:200px;margin-top:4px}' +
    '.dm-bar{display:flex;gap:6px;align-items:flex-end;padding-top:8px;border-top:1px solid rgba(120,200,255,.15)}' +
    '.dm-bar textarea{flex:1;min-height:40px;max-height:110px;border-radius:18px;padding:10px 13px;border:1px solid rgba(120,200,255,.25);background:#0b1828;color:inherit;resize:none;font-size:15px}' +
    'html body .dm-ic,html body .dm-send{border:0!important;border-radius:50%!important;width:40px!important;height:40px!important;min-height:0!important;padding:0!important;display:flex;align-items:center;justify-content:center;flex:0 0 auto;font-size:17px;box-shadow:none!important}' +
    'html body .dm-ic{background:transparent!important;color:#9fc3e8!important;border-radius:50%!important;width:40px!important;height:40px!important}' +
    'html body .dm-ic:active{background:#ffffff14!important}' +
    'html body .dm-ic.rec{background:#c0392b!important;color:#fff!important}' +
    'html body .dm-send{background:linear-gradient(135deg,#2bd08c,#17a86b)!important;color:#fff!important;box-shadow:0 6px 16px rgba(33,190,130,.35)!important}' +
    'html body .dm-ic.rec{background:linear-gradient(135deg,#ff6b6b,#d63b3b)!important;color:#fff!important;box-shadow:0 0 0 6px rgba(255,80,80,.18)!important}' +
    '.dm-pend{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px;font-size:12px}.dm-pend span{padding:3px 9px;border-radius:999px;background:#ffffff14}' +
    'html body.dm-open nav,html body.dm-open .tabbar{display:none!important}' +
    'html body .tr-form .tp-open{width:100%;margin:4px 0 10px;padding:13px;border-radius:16px!important;border:1px dashed rgba(120,200,255,.35)!important;background:transparent!important;color:#bfe3ff!important;font-weight:700;font-size:15px;min-height:0!important}' +
    '.tr-manual{margin:0 0 10px}.tr-manual summary{padding:8px 0;color:#8ea3bd;cursor:pointer;font-size:14px}' +
    'html body button.tp-card{display:flex;align-items:center;gap:12px;width:100%;padding:12px;margin:0 0 8px;border-radius:16px!important;background:#101b2d!important;border:1px solid rgba(120,200,255,.12)!important;color:inherit;text-align:start;min-height:0!important}' +
    '.tp-card.on{display:flex;align-items:center;gap:12px;padding:12px;margin:0 0 8px;border-radius:16px;background:#101b2d;border:1px solid #3ddc97}' +
    '.tp-date{width:54px;height:58px;border-radius:14px;background:rgba(61,220,151,.12);display:flex;flex-direction:column;align-items:center;justify-content:center;flex:0 0 auto}.tp-date b{font-size:20px;color:#f2f6fb}.tp-date small{font-size:11px;color:#9fd9bd}' +
    '.tp-mid{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.tp-mid b{font-size:16px;color:#f2f6fb;direction:ltr;text-align:start}.tp-mid span{font-size:14px;color:#cfe3ff;direction:ltr;text-align:start}.tp-mid small{font-size:12px;color:#8ea3bd}' +
    '.tp-month{font-size:13px;font-weight:700;color:#8ea3bd;margin:14px 2px 8px}' +
    '.tp-sheet{position:fixed;inset:0;z-index:95;background:#02040acc;display:flex;align-items:flex-end;justify-content:center}' +
    '.tp-panel{width:100%;max-width:600px;max-height:82dvh;background:#0d1828;border-radius:22px 22px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));display:flex;flex-direction:column}' +
    '.tp-top{display:flex;align-items:center;justify-content:space-between;padding:4px 4px 10px}.tp-top b{font-size:18px;color:#f2f6fb}' +
    'html body button.tp-x{width:36px;height:36px;min-height:0!important;padding:0!important;border-radius:50%!important;border:0!important;background:#ffffff14!important;color:#fff!important;display:flex;align-items:center;justify-content:center}' +
    '.tp-scroll{overflow:auto;-webkit-overflow-scrolling:touch}' +
    '.dm-full .dm-bar{position:fixed!important;left:0;right:0;bottom:0;z-index:3}' +
    '.dm-full .dm-wrap{padding-bottom:96px}' +
    '.dm-full.dm-kb .dm-bar{padding-bottom:8px!important}' +
    'html body .chips .chip{flex:1;text-align:center;padding:13px 18px!important;font-size:16px!important;font-weight:700!important;border-radius:999px!important}' +
    '.wa-head{display:flex;align-items:center;justify-content:space-between;padding:4px 2px 10px}' +
    '.wa-head b{font-size:20px;color:#f2f6fb}' +
    'html body .wa-head .wa-new{width:40px;height:40px;min-height:0!important;padding:0!important;border-radius:50%!important;border:0!important;background:#1f6f52!important;color:#fff!important;display:flex;align-items:center;justify-content:center;box-shadow:none!important}' +
    '.wa-list{display:flex;flex-direction:column}' +
    '.wa-row{display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid rgba(255,255,255,.07);cursor:pointer}' +
    '.wa-av{width:50px;height:50px;border-radius:50%;background:linear-gradient(135deg,#2a4a6b,#1b2f47);display:flex;align-items:center;justify-content:center;color:#cfe3ff;flex:0 0 auto}' +
    '.wa-main{flex:1;min-width:0}' +
    '.wa-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}' +
    '.wa-name{font-weight:700;font-size:16px;color:#f2f6fb;direction:ltr;text-align:start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.wa-time{font-size:12px;color:#8ea3bd;flex:0 0 auto}.wa-time.new{color:#3ddc97;font-weight:700}' +
    '.wa-bot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:3px}' +
    '.wa-prev{font-size:14px;color:#8ea3bd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}' +
    '.wa-badge{background:#3ddc97;color:#04110b;font-size:12px;font-weight:700;border-radius:999px;min-width:22px;height:22px;padding:0 6px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}' +
    '.dm-full{position:fixed;left:0;right:0;top:0;height:100vh;height:100dvh;z-index:60;background:radial-gradient(120% 60% at 50% -10%,#16304f 0%,#070d18 60%);display:flex;flex-direction:column;overflow:hidden}' +
    '.dm-full .dm-b{border-radius:20px;box-shadow:0 1px 0 rgba(255,255,255,.04)}' +
    '.dm-full .dm-b.me{background:linear-gradient(135deg,#2bb37a,#17875a);color:#fff;border-bottom-right-radius:6px}' +
    '.dm-full .dm-b.them{background:#162236;color:#e9f1fb;border-bottom-left-radius:6px;border:1px solid rgba(120,200,255,.08)}' +
    '.dm-full .dm-img{cursor:zoom-in}' +
    '.dm-viewer{position:fixed;inset:0;z-index:80;background:#000;display:flex;flex-direction:column}' +
    '.dm-viewer .dm-vtop{display:flex;justify-content:space-between;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 14px 10px}' +
    '.dm-viewer img{flex:1;min-height:0;object-fit:contain;width:100%}' +
    '.dm-head{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 14px 10px;border-bottom:1px solid rgba(120,200,255,.15)}' +
    'html body .dm-back{background:none!important;border:0!important;font-size:30px;line-height:1;padding:0 6px!important;color:inherit!important;box-shadow:none!important;min-height:0!important;border-radius:0!important}' +
    '.dm-full .dm-wrap{flex:1;max-height:none;padding:12px 12px 6px}' +
    '.dm-full .dm-bar{margin:0;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:rgba(7,13,24,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid rgba(120,200,255,.12);align-items:flex-end;gap:8px}' +
    '.dm-full .dm-bar .dm-field{flex:1;display:flex;align-items:flex-end;background:#0e1b2c;border:1px solid rgba(120,200,255,.18);border-radius:22px;padding:4px 6px 4px 12px}' +
    '.dm-full .dm-bar textarea{background:none!important;border:0!important;padding:8px 0!important;min-height:0!important}' +
    'html body .tr-form input,html body .tr-form select{width:100%;max-width:100%;min-width:0;box-sizing:border-box}' +
    '.dm-full .dm-bar{direction:ltr}.dm-full .dm-plus{order:0}.dm-full .dm-field{order:1}.dm-full #dmPhoto{order:2}.dm-full #dmMic{order:3}.dm-full #dmSendBtn{order:4}' +
    '.dm-vid{display:block;width:100%;max-width:260px;border-radius:14px;margin-top:4px;background:#000}' +
    '.dm-doc{display:flex;align-items:center;gap:10px;margin-top:4px;padding:9px 10px;border-radius:14px;background:rgba(255,255,255,.06);color:inherit;text-decoration:none;min-width:200px}' +
    '.dm-doc-ic{width:36px;height:36px;border-radius:10px;background:rgba(120,200,255,.15);display:flex;align-items:center;justify-content:center;flex:0 0 auto}' +
    '.dm-doc-t{flex:1;min-width:0;display:flex;flex-direction:column;direction:ltr;text-align:start}.dm-doc-t b{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dm-doc-t small{opacity:.7;font-size:11px}' +
    '.dm-doc-dl{opacity:.8}' +
    '.dm-sheet{position:fixed;left:0;right:0;bottom:0;z-index:90;padding:14px 14px calc(14px + env(safe-area-inset-bottom));background:#0d1828;border-radius:22px 22px 0 0;border-top:1px solid rgba(120,200,255,.15);box-shadow:0 -10px 40px rgba(0,0,0,.5);display:flex;flex-direction:column;gap:8px}' +
    '.dm-sheet button{display:flex;align-items:center;gap:12px;padding:13px 14px;border-radius:16px;background:#ffffff0c;color:inherit;border:0;font-size:15px;text-align:start}' +
    '.dm-sheet button span.ic{width:38px;height:38px;border-radius:12px;background:rgba(120,200,255,.15);display:flex;align-items:center;justify-content:center}' +
    '.dm-full .dm-bar textarea{min-height:40px}' +
    '.dm-row{display:block;padding:10px 12px;border-radius:14px;background:#ffffff08;border:1px solid rgba(120,200,255,.14);margin:6px 0;cursor:pointer}';
  document.head.appendChild(dmCss);

  const dmThreads = () => {
    const by = {};
    DMS.forEach(m => { (by[m.peer] = by[m.peer] || []).push(m); });
    return Object.entries(by).map(([peer, ms]) => ({ peer, ms: ms.sort((a, b) => a.t - b.t), last: ms[ms.length - 1] })).sort((a, b) => b.last.t - a.last.t);
  };
  const dmUnread = () => DMS.filter(m => !m.mine && !m.readAt).length;
  async function refreshDM() { try { DMS = (await api('/api/dm')).messages; } catch (e) {} }

  // Contact names: the first name comes from their messages; a name typed for a new chat is kept on this device only.
  const NMK = 'sama-dm-names';
  const dmNames = () => { try { return JSON.parse(localStorage.getItem(NMK) || '{}'); } catch (e) { return {}; } };
  const dmSaveName = (p, n) => { try { const o = dmNames(); o[p] = n; localStorage.setItem(NMK, JSON.stringify(o)); } catch (e) {} };
  const dmDisplay = peer => {
    const m = DMS.filter(x => x.peer === peer && x.peerName).pop();
    if (m) { const f = String(m.peerName).trim().split(/\s+/)[0]; if (f && f !== dmNames()[peer]) dmSaveName(peer, f); if (f) return f + ' · ' + peer; }
    const saved = dmNames()[peer];
    return saved ? saved + ' · ' + peer : ('PRN ' + peer);
  };
  function dmListHTML() {
    const threads = dmThreads().map(th => {
      const n = th.ms.filter(m => !m.mine && !m.readAt).length;
      const last = th.last.hasAudio ? T('Voice note', 'رسالة صوتية') : th.last.hasImg ? T('Photo', 'صورة') : th.last.file ? T('Attachment', 'مرفق') : esc(th.last.text);
      const tm = new Date(th.last.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' });
      return `<div class="wa-row" onclick="dmOpen('${th.peer}')" role="button" tabindex="0">
        <div class="wa-av">${IC.user}</div>
        <div class="wa-main">
          <div class="wa-top"><span class="wa-name">${esc(dmDisplay(th.peer))}</span><span class="wa-time${n ? ' new' : ''}">${tm}</span></div>
          <div class="wa-bot"><span class="wa-prev">${th.last.mine ? T('You: ', 'أنت: ') : ''}${last}</span>${n ? `<span class="wa-badge">${n}</span>` : ''}</div>
        </div></div>`;
    }).join('');
    return `<div class="wa-head"><b>${T('Messages', 'الرسائل')}</b><button class="wa-new" onclick="dmNew()" aria-label="${T('New message', 'رسالة جديدة')}">${IC.plus}</button></div>` +
      `<div class="wa-list">${threads}</div>` +
      (threads ? '' : `<p class="muted small">${T('No direct messages yet.', 'ما فيه رسائل مباشرة بعد.')}</p>`);
  }
  window.dmNew = () => modal(T('New message', 'رسالة جديدة'),
    `<div class="tr-form"><label>PRN<input id="dmTo" inputmode="numeric" maxlength="9" placeholder="PRN"></label>
     <label>${T('First name (optional, only on this device)', 'الاسم الأول (اختياري، يحفظ بهالجهاز فقط)')}<input id="dmName" maxlength="30"></label>
     <label>${T('Message', 'الرسالة')}<textarea id="dmTxt" rows="3" maxlength="300"></textarea></label>
     <div class="tr-acts"><button onclick="dmSendNew()">${T('Send', 'إرسال')}</button></div></div>`);
  window.dmSendNew = async () => {
    const to = dmv('dmTo').replace(/\D/g, ''), text = dmv('dmTxt').trim();
    if (!/^\d{5,9}$/.test(to) || !text) { alert(T('Check the PRN and message', 'تأكد من الـ PRN والرسالة')); return; }
    const nm = dmv('dmName').trim().split(/\s+/)[0];
    if (nm) dmSaveName(to, nm);
    try { await api('/api/dm/send', { to, text }); await window.dmOpen(to); } catch (e) { alert(e.message); }
  };

  function dmPendHTML() {
    if (!DMPEND.length) return '';
    const a = DMPEND.filter(x => x.audio).length, i = DMPEND.length - a;
    return `<div class="dm-pend">${i ? `<span>🖼 ${i}</span>` : ''}${a ? `<span>🎤 ${a}</span>` : ''}<span onclick="dmClearPend()" style="cursor:pointer">✕ ${T('Clear', 'مسح')}</span></div>`;
  }
  const dmShowPend = () => { const el = document.getElementById('dmPend'); if (el) el.innerHTML = dmPendHTML(); if (typeof dmRecUI === 'function') dmRecUI(!!DMREC); };
  window.dmClearPend = () => { DMPEND = []; dmShowPend(); };
  window.dmPick = () => document.getElementById('dmFile').click();
  window.dmPlusMenu = () => {
    document.querySelectorAll('.dm-sheet').forEach(x => x.remove());
    const s = document.createElement('div'); s.className = 'dm-sheet';
    s.innerHTML = `<button onclick="document.getElementById('dmMedia').click();this.closest('.dm-sheet').remove()"><span class="ic">${IC.film}</span>${T('Photo or video', 'صورة أو فيديو')}</button>
      <button onclick="document.getElementById('dmDoc').click();this.closest('.dm-sheet').remove()"><span class="ic">${IC.doc}</span>${T('Document', 'مستند')}</button>
      <button onclick="this.closest('.dm-sheet').remove()" style="justify-content:center;opacity:.75">${T('Cancel', 'إلغاء')}</button>`;
    document.body.appendChild(s);
    s.addEventListener('click', e => { if (e.target === s) s.remove(); });
  };
  window.dmSendFile = async input => {
    const f = input.files && input.files[0]; input.value = ''; if (!f) return;
    const peer = DMPEER;
    if (f.size > 20 * 1024 * 1024) { alert(T('File is too large (max 20 MB)', 'الملف كبير (الحد 20 ميجا)')); return; }
    try {
      const r = await fetch('/api/dm/file?to=' + encodeURIComponent(peer) + '&name=' + encodeURIComponent(f.name), { method: 'POST', headers: Object.assign(H(), { 'Content-Type': f.type || 'application/octet-stream' }), body: f });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'error');
      await window.dmRefresh();
    } catch (e) { alert(e.message); }
  };
  window.dmFile = async input => {
    const files = Array.from(input.files || []); input.value = '';
    for (const f of files) {
      if (DMPEND.length >= DM_MAX) { alert(T('Up to 5 attachments per message', 'الحد 5 مرفقات بالرسالة')); break; }
      await dmAddPhoto(f);
    }
  };
  const blobToDataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  async function dmAddPhoto(f) {
    try {
      const url = URL.createObjectURL(f), im = new Image();
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; });
      let max = 1024, q = 0.7, out = '';
      for (let i = 0; i < 4; i++) {
        const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        out = c.toDataURL('image/jpeg', q);
        if (out.length <= 320000) break;
        max = Math.round(max * 0.75); q = Math.max(0.4, q - 0.1);
      }
      URL.revokeObjectURL(url);
      if (out.length > 320000) { alert(T('Photo is too large', 'الصورة كبيرة')); return; }
      DMPEND.push({ img: out }); dmShowPend();
    } catch (e) { alert(T('Could not read this photo', 'ما قدرت أقرأ الصورة')); }
  }
  // Hold the mic to record. Release sends. Swipe up to lock (hands free), then tap send. Trash cancels. Max 60 s.
  let DMHOLD = null, DMLOCK = false, DMCANCEL = false, DMRECT0 = 0, DMRECT = null;
  const dmSet = (id, show) => { const el = document.getElementById(id); if (el) el.style.display = show ? '' : 'none'; };
  function dmRecUI(on) {
    // The mic stays in place while recording: it holds the pointer capture, and hiding it would cancel the recording.
    const has = !!dmv('dmReply').trim() || DMPEND.length > 0;
    dmSet('dmReply', !on); dmSet('dmPhoto', !on && !has); dmSet('dmMic', on || !has); dmSet('dmSendBtn', !on && has);
    dmSet('dmRecUI', on);
  }
  window.dmRecUI = dmRecUI; // inline oninput handlers in the chat HTML call this from global scope
  function dmTick() { const s = Math.floor((Date.now() - DMRECT0) / 1000); const el = document.getElementById('dmRecT'); if (el) el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  window.dmStopRec = send => { if (DMREC) { DMCANCEL = !send; DMREC.stop(); } };
  async function dmStartRec() {
    if (DMREC) return;
    if (DMPEND.length && DMPEND.length >= DM_MAX) { alert(T('Up to 5 attachments per message', 'الحد 5 مرفقات بالرسالة')); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [], rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 16000 } : undefined);
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        clearTimeout(DMREC_T); clearInterval(DMRECT); DMREC = null; DMLOCK = false; stream.getTracks().forEach(x => x.stop());
        dmRecUI(false);
        if (DMCANCEL) return;
        if (Date.now() - DMRECT0 < 1000) { if (window.toast) toast(T('Hold the mic to record', 'اضغط مطولاً على المايك للتسجيل')); return; }
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (!blob.size) return;
        const data = await blobToDataURL(blob);
        if (data.length > 300000) { alert(T('Voice note is too long', 'الرسالة الصوتية طويلة')); return; }
        try { await api('/api/dm/send', { to: DMPEER, audio: data }); await window.dmRefresh(); } catch (e) { alert(e.message); }
      };
      DMREC = rec; DMRECT0 = Date.now(); rec.start();
      dmRecUI(true); dmTick(); DMRECT = setInterval(dmTick, 500);
      DMREC_T = setTimeout(() => { if (DMREC) dmStopRec(true); }, DM_VOICE_MS);
      // The finger may have been lifted while the microphone was opening: then stop at once and send.
      if (!DMHOLD && !DMLOCK) dmStopRec(true);
    } catch (e) { alert(T('Microphone is not available', 'الميكروفون مو متاح')); }
  }
  function micBind(btn) {
    btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (x) {} DMHOLD = { y: e.clientY }; DMLOCK = false; dmStartRec(); });
    btn.addEventListener('pointermove', e => {
      if (!DMHOLD || DMLOCK || !DMREC) return;
      if (DMHOLD.y - e.clientY > 70) { DMLOCK = true; const lk = document.getElementById('dmLock'); if (lk) lk.style.display = ''; }
    });
    const up = () => { if (!DMHOLD) return; const locked = DMLOCK; DMHOLD = null; if (!locked) dmStopRec(true); };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', () => { if (!DMHOLD) return; DMHOLD = null; if (!DMLOCK) dmStopRec(false); });
  }

  // Media loads when a bubble scrolls into view, so the thread opens fast.
  // Media already downloaded in this session (by message id), so repainting the thread does not fetch it again.
  const DMMEDIA = new Map();
  function dmWatchMedia() {
    const wrap = document.getElementById('dmWrap');
    const mkAudio = (el, src) => {
      const seed = String(el.dataset.id || '');
      const bars = Array.from({ length: 26 }, (_, i) => 28 + Math.round(Math.abs(Math.sin(i * 1.9 + seed.charCodeAt(i % seed.length || 0))) * 72));
      el.innerHTML = `<div class="dm-vn"><button class="dm-vn-b" aria-label="${T('Play', 'تشغيل')}">${IC.play}</button><div class="dm-vn-w">${bars.map(h => `<i style="height:${h}%"></i>`).join('')}</div><span class="dm-vn-t">0:00</span><audio preload="metadata" src="${src}"></audio></div>`;
      const a = el.querySelector('audio'), b = el.querySelector('.dm-vn-b'), tt = el.querySelector('.dm-vn-t'), ws = el.querySelectorAll('.dm-vn-w i');
      const fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
      a.addEventListener('durationchange', function fixDur() {
        if (a.duration === Infinity) { a.currentTime = 1e101; a.addEventListener('timeupdate', function r() { a.removeEventListener('timeupdate', r); a.currentTime = 0; }); return; }
        tt.textContent = fmt(a.duration);
      });
      a.addEventListener('error', () => { b.innerHTML = IC.play; tt.textContent = T('Cannot play', 'تعذر التشغيل'); });
      a.addEventListener('timeupdate', () => { const p = a.currentTime / (a.duration || 1); ws.forEach((w, i) => w.classList.toggle('on', i / ws.length < p)); tt.textContent = fmt(a.currentTime); });
      a.addEventListener('ended', () => { b.innerHTML = IC.play; });
      b.addEventListener('click', () => {
        if (a.paused) { document.querySelectorAll('.dm-vn audio').forEach(x => { if (x !== a) x.pause(); }); b.innerHTML = IC.pause; const pr = a.play(); if (pr && pr.catch) pr.catch(() => { b.innerHTML = IC.play; tt.textContent = T('Cannot play', 'تعذر التشغيل'); }); }
        else { a.pause(); b.innerHTML = IC.play; }
      });
    };
    const els = wrap ? wrap.querySelectorAll('.dm-media') : [];
    const load = el => {
      if (el.dataset.done) return; el.dataset.done = '1';
      if (el.dataset.kind === 'v' || el.dataset.kind === 'f') {
        const fk = 'f:' + el.dataset.id;
        const fp = DMMEDIA.get(fk) || fetch('/api/dm/file?id=' + encodeURIComponent(el.dataset.id), { headers: H() }).then(r => { if (!r.ok) throw new Error('x'); return r.blob(); }).then(b => URL.createObjectURL(b));
        DMMEDIA.set(fk, fp);
        fp.then(u => {
          if (el.dataset.kind === 'v') el.innerHTML = `<video class="dm-vid" controls controlsList="nodownload" preload="metadata" src="${u}"></video>`;
          else el.innerHTML = `<a class="dm-doc" href="${u}" download="${esc(el.dataset.name)}"><span class="dm-doc-ic">${IC.doc}</span><span class="dm-doc-t"><b>${esc(el.dataset.name)}</b><small>${Math.max(1, Math.round(+el.dataset.size / 1024))} KB</small></span><span class="dm-doc-dl">${IC.down}</span></a>`;
        }).catch(() => { DMMEDIA.delete(fk); el.dataset.done = ''; el.innerHTML = `<div class="dm-meta">${T('Could not load', 'تعذر التحميل')}</div>`; });
        return;
      }
      const mk = 'm:' + el.dataset.id;
      const mp = DMMEDIA.get(mk) || api('/api/dm/media?id=' + encodeURIComponent(el.dataset.id));
      DMMEDIA.set(mk, mp);
      mp.then(j => {
        if (j.audio) mkAudio(el, j.audio);
        else if (j.img) { el.innerHTML = `<img class="dm-img" src="${j.img}" alt="">`; const im = el.querySelector('img'); if (im) im.addEventListener('load', dmStickNear); }
        else el.innerHTML = `<div class="dm-meta">${T('Unavailable', 'غير متاح')}</div>`;
      }).catch(() => { DMMEDIA.delete(mk); el.dataset.done = ''; el.innerHTML = `<div class="dm-meta">${T('Could not load', 'تعذر التحميل')}</div>`; });
    };
    if (!('IntersectionObserver' in window)) { els.forEach(load); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => { if (en.isIntersecting) { load(en.target); io.unobserve(en.target); } }), { root: wrap, rootMargin: '150px' });
    els.forEach(el => io.observe(el));
  }

  // Full-screen conversation. Swipe right from the left edge to go back.
  function dmBubbles(peer) {
    const th = dmThreads().find(x => x.peer === peer);
    return (th ? th.ms : []).map(m => `<div class="dm-b ${m.mine ? 'me' : 'them'}">${m.text ? esc(m.text) : ''}${(m.hasAudio || m.hasImg || m.file) ? `<div class="dm-media" data-id="${m.id}" data-kind="${m.file ? (String(m.file.mime).startsWith('video/') ? 'v' : 'f') : m.hasAudio ? 'a' : 'i'}" data-name="${esc(m.file ? m.file.name : '')}" data-size="${m.file ? m.file.size : 0}"></div>` : ''}<div class="dm-meta">${dmTime(m.t)}${m.mine ? (m.readAt ? ' · ✓✓' : ' · ✓') : ''}</div></div>`).join('') ||
      `<p class="muted small" style="text-align:center">${T('No messages yet.', 'ما فيه رسائل بعد.')}</p>`;
  }
  // Scroll to the newest message, but only if the reader is already near the bottom (or on first paint).
  function dmStickNear() {
    const w = document.getElementById('dmWrap'); if (!w) return;
    if (w.scrollHeight - w.scrollTop - w.clientHeight < 160) w.scrollTop = w.scrollHeight;
  }
  function dmPaintThread() {
    const w = document.getElementById('dmWrap'); if (!w) return;
    const html = dmBubbles(DMPEER);
    // Nothing changed: leave the DOM alone, so voice players and playback are not reset.
    if (w._dmH === html) { dmWatchMedia(); return; }
    const first = !w._dmH;
    const near = w.scrollHeight - w.scrollTop - w.clientHeight < 80;
    w._dmH = html;
    w.innerHTML = html;
    if (first || near) { w.scrollTop = w.scrollHeight; requestAnimationFrame(() => { w.scrollTop = w.scrollHeight; }); }
    dmWatchMedia();
  }
  window.dmRefresh = async () => { await refreshDM(); if (document.getElementById('dmFull')) dmPaintThread(); };
  // Fit the chat to the visible area, so the composer sits on the keyboard and no gap is left.
  // The composer is fixed to the bottom, so iOS keeps it right above the keyboard. Only the thread is scrolled here.
  function dmFit() {
    const el = document.getElementById('dmFull'); if (!el) return;
    el.style.top = ''; el.style.height = '';
    const w = document.getElementById('dmWrap'); if (w) w.scrollTop = w.scrollHeight;
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', dmFit); window.visualViewport.addEventListener('scroll', dmFit); }
  window.dmView = src => {
    const v = document.createElement('div'); v.className = 'dm-viewer';
    v.innerHTML = `<div class="dm-vtop"><button class="dm-ic" onclick="this.closest('.dm-viewer').remove()" aria-label="${T('Close', 'إغلاق')}">${IC.close}</button>
      <a class="dm-ic" href="${src}" download="sama-photo.jpg" aria-label="${T('Save', 'حفظ')}" style="display:flex;align-items:center;justify-content:center;text-decoration:none">${IC.save}</a></div>
      <img src="${src}" alt="">`;
    document.body.appendChild(v);
  };
  window.dmClose = () => {
    if (DMREC) dmStopRec(false);
    const el = document.getElementById('dmFull'); if (el) el.remove();
    document.body.classList.remove('dm-open');
    paintBadge(); mountLive();
    // Leaving the chat returns to the Crew tab, not to Home.
    if (typeof window.go === 'function') window.go('crew');
  };
  window.dmOpen = async peer => {
    DMPEER = peer; DMPEND = [];
    document.body.classList.add('dm-open');
    if (!document.getElementById('dmFull')) {
      const el = document.createElement('div');
      el.id = 'dmFull'; el.className = 'dm-full';
      el.innerHTML = `<div class="dm-head"><button class="dm-back" onclick="dmClose()" aria-label="${T('Back', 'رجوع')}">${IC.back}</button><b id="dmTitle"></b></div>
        <div class="dm-wrap" id="dmWrap"></div>
        <div id="dmPend" style="padding:0 12px"></div>
        <div class="dm-bar">
          <button class="dm-ic dm-plus" id="dmPlus" onclick="dmPlusMenu()" aria-label="${T('Attach', 'إرفاق')}">${IC.plus}</button>
          <div class="dm-field">
            <textarea id="dmReply" rows="1" maxlength="300" placeholder="${T('Message', 'رسالة')}" oninput="dmRecUI(false)"></textarea>
            <div id="dmRecUI" style="display:none;flex:1;align-items:center;gap:8px;padding:6px 0">
              <button class="dm-ic" onclick="dmStopRec(false)" aria-label="${T('Delete', 'حذف')}">${IC.trash}</button>
              <span style="flex:1;font-size:14px;direction:ltr;text-align:start"><span style="color:#ff6b6b">●</span> <span id="dmRecT">0:00</span> <span id="dmLock" style="display:none;vertical-align:middle">${IC.lock}</span></span>
            </div>
          </div>
          <button class="dm-ic" id="dmPhoto" onclick="dmPick()" aria-label="${T('Photo', 'صورة')}">${IC.photo}</button>
          <button class="dm-ic" id="dmMic" aria-label="${T('Hold to record', 'اضغط مطولاً للتسجيل')}">${IC.mic}</button>
          <button class="dm-send" id="dmSendBtn" onclick="dmReply()" style="display:none" aria-label="${T('Send', 'إرسال')}">${IC.send}</button>
          <input id="dmFile" type="file" accept="image/*" multiple hidden onchange="dmFile(this)">
          <input id="dmMedia" type="file" accept="video/*" hidden onchange="dmSendFile(this)">
          <input id="dmDoc" type="file" hidden onchange="dmSendFile(this)">
        </div>`;
      document.body.appendChild(el);
      micBind(document.getElementById('dmMic'));
      const wrapEl = document.getElementById('dmWrap');
      // Tapping the conversation dismisses the keyboard.
      const dropKb = () => { const ta0 = document.getElementById('dmReply'); if (ta0 && document.activeElement === ta0) ta0.blur(); };
      wrapEl.addEventListener('pointerdown', dropKb);
      wrapEl.addEventListener('touchstart', dropKb, { passive: true });
      // The + and photo buttons keep the keyboard where it is.
      ['dmPlus', 'dmPhoto', 'dmMic', 'dmSendBtn'].forEach(id => {
        const b = document.getElementById(id);
        if (b) b.addEventListener('pointerdown', e => e.preventDefault());
      });
      // The whole composer bar keeps the keyboard, except the text field itself.
      const bar = el.querySelector('.dm-bar');
      if (bar) bar.addEventListener('pointerdown', e => { if (!(e.target.closest && e.target.closest('#dmReply'))) e.preventDefault(); });
      wrapEl.addEventListener('click', e => { const im = e.target.closest && e.target.closest('.dm-img'); if (im) dmView(im.src); });
      el.addEventListener('touchstart', e => { el._sx = e.touches[0].clientX; el._sy = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchend', e => {
        const x = e.changedTouches[0].clientX, y = e.changedTouches[0].clientY;
        // A swipe that starts at the left edge belongs to the chat: stop it here so the app-wide back gesture does not also run.
        if (el._sx <= 28) e.stopPropagation();
        if (el._sx <= 28 && x - el._sx > 90 && Math.abs(y - el._sy) < 60) window.dmClose();
      }, { passive: true });
      const ta = document.getElementById('dmReply');
      ta.addEventListener('input', () => dmRecUI(false));
      // While typing: drop the home-indicator padding (the keyboard replaces it) and keep the overlay sized to the visible area.
      const kbOn = () => { const el = document.getElementById('dmFull'); if (el) el.classList.add('dm-kb'); [60, 180, 380, 700].forEach(ms => setTimeout(dmFit, ms)); };
      const kbOff = () => { const el = document.getElementById('dmFull'); if (el) el.classList.remove('dm-kb'); setTimeout(dmFit, 120); };
      ta.addEventListener('focus', kbOn);
      ta.addEventListener('blur', kbOff);
    }
    dmRecUI(!!DMREC);
    document.getElementById('dmTitle').textContent = dmDisplay(peer);
    dmPendHTMLUpdate();
    await refreshDM();
    document.getElementById('dmTitle').textContent = dmDisplay(peer);
    dmPaintThread();
    try { await api('/api/dm/read', { peer }); await refreshDM(); dmPaintThread(); paintBadge(); } catch (e) {}
  };
  function dmPendHTMLUpdate() { dmShowPend(); }
  window.dmReply = async () => {
    const peer = DMPEER, text = dmv('dmReply').trim();
    if (!peer || (!text && !DMPEND.length)) return;
    try {
      // Each attachment is its own message; the text goes with the first one.
      const items = DMPEND.length ? DMPEND : [{}];
      for (let i = 0; i < items.length; i++) await api('/api/dm/send', Object.assign({ to: peer, text: i === 0 ? text : '' }, items[i]));
      DMPEND = []; const ta = document.getElementById('dmReply'); if (ta) ta.value = '';
      dmShowPend(); dmRecUI(false);
      await window.dmRefresh();
    } catch (e) { alert(e.message); }
  };

  // Crew tab: live trade requests (Swap) and your threads (Messages). Rendered into #trlive.
  let lastMount = 0;
  function listOf(mode) {
    if (mode === 'chat') {
      const rows = LIST.filter(involved).map(t => {
        const last = t.msgs[t.msgs.length - 1], n = unreadOf(t);
        return `<div class="wa-row" onclick="trOpenFromInbox('${t.id}')" role="button" tabindex="0">
          <div class="wa-av">${IC.user}</div>
          <div class="wa-main">
            <div class="wa-top"><span class="wa-name">${esc(t.give.fn)} · ${esc(t.give.dt)}</span></div>
            <div class="wa-bot"><span class="wa-prev">${last ? esc(last.name) + ': ' + esc(last.text) : T('No replies yet', 'ما فيه ردود بعد')}</span>${n ? `<span class="wa-badge">${n}</span>` : ''}</div>
          </div></div>`;
      }).join('');
      return dmListHTML() + rows;
    }
    return `<div class="tr-acts"><button onclick="trNew()">${T('New request', 'طلب جديد')}</button></div>` + listHTML();
  }
  async function mountLive() {
    const el = document.getElementById('trlive');
    if (!el) return;
    if (!(window.P && P.token)) { el.innerHTML = `<div class="notice info">${T('Sign in to CAE to see trade requests from other crew.', 'سجّل دخول CAE عشان تشوف طلبات التبديل من الزملاء.')}</div>`; return; }
    if (Date.now() - lastMount < 3000 && el.dataset.loaded) return;
    lastMount = Date.now();
    const mode = el.dataset.mode || 'trade';
    try {
      const [j] = await Promise.all([api('/api/trades'), refreshDM()]);
      LIST = j.trades; MYRANK = j.myRank || '';
      const cur = document.getElementById('trlive');
      if (cur) { cur.innerHTML = listOf(mode); cur.dataset.loaded = '1'; }
      paintBadge();
    } catch (e) {
      const cur = document.getElementById('trlive');
      if (cur) cur.innerHTML = `<p class="tr-no">${esc(e.message)}</p>`;
    }
  }
  if (typeof window.render === 'function') {
    const _r = window.render;
    window.render = function () { _r.apply(this, arguments); try { mountLive(); } catch (e) {} try { mountOwner(); } catch (e) {} };
  }

  // Owner-only usage counts, shown as a tile under More. The server refuses everyone else, so nothing shows for them.
  let statsAt = 0, statsCache = null;
  async function ownerStats() {
    if (!(window.P && P.token)) return null;
    if (statsCache && Date.now() - statsAt < 60000) return statsCache;
    try { statsCache = await api('/api/admin/stats'); statsAt = Date.now(); return statsCache; } catch (e) { statsAt = Date.now(); statsCache = null; return null; }
  }
  async function mountOwner() {
    if (typeof tab === 'undefined' || tab !== 'more' || document.getElementById('ownertile')) return;
    const main = document.getElementById('main');
    if (!main) return;
    const s = await ownerStats();
    if (!s || document.getElementById('ownertile') || tab !== 'more') return;
    const d = document.createElement('div');
    d.id = 'ownertile';
    d.innerHTML = `<div class="tile" role="button" tabindex="0" onclick="openOwnerStats()"><b>${T('Usage (owner)', 'الاستخدام (المالك)')}</b><small>${s.users} ${T('accounts', 'حساب')} · ${s.synced7d} ${T('synced in 7 days', 'زامنوا خلال 7 أيام')}</small></div>`;
    main.appendChild(d);
  }
  window.openOwnerStats = async () => {
    const s = await ownerStats();
    if (!s) return;
    const row = (k, v) => `<div class="tr-leg"><b>${v}</b> · ${k}</div>`;
    modal(T('Usage (owner)', 'الاستخدام (المالك)'),
      row(T('Registered accounts', 'حسابات مسجلة'), s.users) +
      row(T('Synced in last 24 hours', 'زامنوا آخر 24 ساعة'), s.synced24h) +
      row(T('Synced in last 7 days', 'زامنوا آخر 7 أيام'), s.synced7d) +
      row(T('Accounts with failed CAE sign-in', 'حسابات فشل تسجيل CAE فيها'), s.authFailed) +
      row(T('Open trade requests', 'طلبات تبديل مفتوحة'), s.tradesOpen) +
      row(T('Trade requests, all time', 'طلبات التبديل، الكل'), s.tradesTotal) +
      row(T('Devices that opened the app today', 'أجهزة فتحت التطبيق اليوم'), s.devicesToday || 0) +
      row(T('Devices that opened the app, last 7 days', 'أجهزة فتحت التطبيق، آخر 7 أيام'), s.devices7d || 0) +
      `<p class="muted small">${T('Counts only. No names, staff numbers or flight details.', 'أرقام بس. بدون أسماء أو أرقام موظفين أو تفاصيل رحلات.')}</p>`);
  };
})();
