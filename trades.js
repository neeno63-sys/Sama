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
  const rosterMatch = (dt, fn) => (window.S && S.duties ? S.duties : []).filter(d => d.date === dt && (norm(d.no) === fn || norm(d.no) === fn.replace(/^[A-Z]{2}/, '')));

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

  function formHTML() {
    const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    return `<form class="tr-form" onsubmit="trSubmit(event)">
      <label>${T('Your flight number', 'رقم رحلتك')}<input name="fn" required placeholder="SV1234"></label>
      <label>${T('Date', 'التاريخ')}<input name="dt" type="date" min="${today}" required></label>
      <label>${T('From', 'من')}<input name="from" maxlength="3" required placeholder="JED"></label>
      <label>${T('To', 'إلى')}<input name="to" maxlength="3" required placeholder="CAI"></label>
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

  // Direct messages by staff number. Sending never says whether the recipient uses Sama.
  let DMS = [];
  const dmThreads = () => {
    const by = {};
    DMS.forEach(m => { (by[m.peer] = by[m.peer] || []).push(m); });
    return Object.entries(by).map(([peer, ms]) => ({ peer, ms: ms.sort((a, b) => a.t - b.t), last: ms[ms.length - 1] })).sort((a, b) => b.last.t - a.last.t);
  };
  const dmUnread = () => DMS.filter(m => !m.mine && !m.readAt).length;
  async function refreshDM() { try { DMS = (await api('/api/dm')).messages; } catch (e) {} }
  function dmHTML() {
    const form = `<div class="tr-card"><div class="tr-form">
      <label>${T('Staff number', 'الرقم الوظيفي')}<input id="dmTo" inputmode="numeric" maxlength="9" placeholder="30004804"></label>
      <label>${T('Message', 'الرسالة')}<textarea id="dmTxt" maxlength="300" rows="2"></textarea></label>
      <div class="tr-acts"><button onclick="dmSend()">${T('Send', 'إرسال')}</button></div></div></div>`;
    const threads = dmThreads().map(th => {
      const n = th.ms.filter(m => !m.mine && !m.readAt).length;
      return `<div class="tr-card" onclick="dmOpen('${th.peer}')" role="button" tabindex="0">
        <div class="tr-leg"><b>${esc(th.peer)}</b>${n ? ` <span class="tr-no">(${n})</span>` : ''}</div>
        <div class="tr-note">${th.last.mine ? T('You: ', 'أنت: ') : ''}${esc(th.last.text)}</div></div>`;
    }).join('');
    return form + (threads || `<p class="muted small">${T('No direct messages yet.', 'ما فيه رسائل مباشرة بعد.')}</p>`);
  }
  window.dmSend = async () => {
    const to = (document.getElementById('dmTo').value || '').replace(/\D/g, '');
    const text = (document.getElementById('dmTxt').value || '').trim();
    if (!/^\d{5,9}$/.test(to) || !text) { alert(T('Check the staff number and message', 'تأكد من الرقم الوظيفي والرسالة')); return; }
    try {
      await api('/api/dm/send', { to, text });
      if (window.toast) toast(T('Sent', 'تم الإرسال'));
      await mountLive();
    } catch (e) { alert(e.message); }
  };
  // Pending attachment for the open thread: one voice note or one photo.
  const DM_MAX = 5, DM_VOICE_MS = 60000;
  let DMPEND = [], DMREC = null, DMREC_T = null;
  const blobToDataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
  function dmPendHTML() {
    if (!DMPEND.length) return '';
    const a = DMPEND.filter(x => x.audio).length, i = DMPEND.length - a;
    return `<div class="tr-note">${T('Attached', 'مرفقات')}: ${i ? i + ' ' + T('photo(s)', 'صورة') : ''}${i && a ? ' · ' : ''}${a ? a + ' ' + T('voice note(s)', 'رسالة صوتية') : ''} <button onclick="dmClearPend()">${T('Remove all', 'إزالة الكل')}</button></div>`;
  }
  window.dmClearPend = () => { DMPEND = []; const el = document.getElementById('dmPend'); if (el) el.innerHTML = ''; };
  const dmShowPend = () => { const el = document.getElementById('dmPend'); if (el) el.innerHTML = dmPendHTML(); };
  window.dmPick = () => document.getElementById('dmFile').click();
  window.dmFile = async input => {
    const files = Array.from(input.files || []); input.value = '';
    for (const f of files) {
      if (DMPEND.length >= DM_MAX) { alert(T('Up to 5 attachments per message', 'الحد 5 مرفقات بالرسالة')); break; }
      await dmAddPhoto(f);
    }
  };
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
  window.dmRecToggle = async btn => {
    if (DMREC) { DMREC.stop(); return; }
    if (DMPEND.length >= DM_MAX) { alert(T('Up to 5 attachments per message', 'الحد 5 مرفقات بالرسالة')); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [], rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 16000 } : undefined);
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        clearTimeout(DMREC_T); DMREC = null; stream.getTracks().forEach(x => x.stop());
        if (btn) btn.textContent = T('Record voice note', 'تسجيل رسالة صوتية');
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (!blob.size) return;
        const data = await blobToDataURL(blob);
        if (data.length > 300000) { alert(T('Voice note is too long', 'الرسالة الصوتية طويلة')); return; }
        DMPEND.push({ audio: data }); dmShowPend();
      };
      DMREC = rec; rec.start();
      if (btn) btn.textContent = T('Stop recording', 'إيقاف التسجيل');
      DMREC_T = setTimeout(() => { if (DMREC) DMREC.stop(); }, DM_VOICE_MS);
    } catch (e) { alert(T('Microphone is not available', 'الميكروفون مو متاح')); }
  };
  window.dmMedia = async (id, btn) => {
    try {
      const j = await api('/api/dm/media?id=' + encodeURIComponent(id));
      const box = btn.parentNode;
      if (j.audio) box.innerHTML = `<audio controls preload="none" src="${j.audio}" style="width:100%"></audio>`;
      else if (j.img) box.innerHTML = `<img src="${j.img}" alt="" style="max-width:100%;border-radius:10px">`;
    } catch (e) { btn.textContent = T('Could not load', 'تعذر التحميل'); }
  };
  window.dmOpen = async peer => {
    await refreshDM();
    DMPEND = [];
    const th = dmThreads().find(x => x.peer === peer);
    const msgs = (th ? th.ms : []).map(m => {
      const media = m.hasAudio || m.hasImg ? `<div class="tr-note"><button onclick="dmMedia('${m.id}', this)">${m.hasAudio ? T('Play voice note', 'تشغيل الرسالة الصوتية') : T('Show photo', 'عرض الصورة')}</button></div>` : '';
      return `<div class="tr-msg"><b>${m.mine ? T('You', 'أنت') : esc(m.peerName || peer)}:</b> ${esc(m.text)}${media}${m.mine ? ` <small class="muted">${m.readAt ? T('Seen', 'تم الاستلام') : T('Sent', 'تم الإرسال')}</small>` : ''}</div>`;
    }).join('');
    modal(T('Messages with ', 'رسائل مع ') + esc(peer),
      `<div class="tr-msgs" style="border-top:0;margin-top:0">${msgs}</div>
       <div id="dmPend"></div>
       <div class="tr-acts"><button onclick="dmRecToggle(this)">${T('Record voice note', 'تسجيل رسالة صوتية')}</button><button onclick="dmPick()">${T('Photo', 'صورة')}</button><input id="dmFile" type="file" accept="image/*" multiple hidden onchange="dmFile(this)"></div>
       <div class="tr-form"><label>${T('Reply', 'رد')}<textarea id="dmReply" maxlength="300" rows="2"></textarea></label>
       <div class="tr-acts"><button onclick="dmReply('${peer}')">${T('Send', 'إرسال')}</button></div></div>`);
    try { await api('/api/dm/read', { peer }); await refreshDM(); paintBadge(); } catch (e) {}
  };
  window.dmReply = async peer => {
    const text = (document.getElementById('dmReply').value || '').trim();
    if (!text && !DMPEND.length) return;
    try {
      // Each attachment is its own message; the text goes with the first one.
      const items = DMPEND.length ? DMPEND : [{}];
      for (let i = 0; i < items.length; i++) await api('/api/dm/send', Object.assign({ to: peer, text: i === 0 ? text : '' }, items[i]));
      DMPEND = []; await window.dmOpen(peer);
    } catch (e) { alert(e.message); }
  };

  // Crew tab: live trade requests (Swap) and your threads (Messages). Rendered into #trlive.
  let lastMount = 0;
  function listOf(mode) {
    if (mode === 'chat') {
      const rows = dmHTML() + LIST.filter(involved).map(t => {
        const last = t.msgs[t.msgs.length - 1], n = unreadOf(t);
        return `<div class="tr-card" onclick="trOpenFromInbox('${t.id}')" role="button" tabindex="0">
          <div class="tr-leg"><b>${esc(t.give.fn)}</b> · ${esc(t.give.dt)}${n ? ` <span class="tr-no">(${n})</span>` : ''}</div>
          <div class="tr-note">${last ? esc(last.name) + ': ' + esc(last.text) : T('No replies yet', 'ما فيه ردود بعد')}</div></div>`;
      }).join('');
      return rows || `<p class="muted small">${T('No conversations yet.', 'ما فيه محادثات بعد.')}</p>`;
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
