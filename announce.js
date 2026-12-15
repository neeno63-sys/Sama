/* Announcements per flight. Each flight opens with its own facts (flight, captain, guest director,
   route, airports, and for international flights currency and local time). Every script from the
   company PDF is listed in phase order, English title first with the Arabic title under it.
   Anything the roster does not know is a [blank] to fill by hand. Source list: announce-data.js. */
(function () {
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Airports inside Saudi Arabia (domestic). Everything else is international.
  const KSA = new Set(['JED', 'RUH', 'MED', 'DMM', 'EJH', 'DWD', 'TIF', 'AHB', 'GIZ', 'TUU', 'EAM', 'AJF', 'ELQ', 'HAS', 'ABT', 'YNB', 'RAE', 'WAE', 'URY']);
  // English city names only where they are certain; other codes show the code.
  const EN = { JED: 'Jeddah', RUH: 'Riyadh', MED: 'Madinah', DMM: 'Dammam', TIF: 'Taif', AHB: 'Abha', GIZ: 'Jazan', TUU: 'Tabuk', EAM: 'Najran', AJF: 'Al-Jouf', ELQ: 'Qassim', HAS: 'Hail', ABT: 'Al-Baha', YNB: 'Yanbu', LHR: 'London Heathrow', CAI: 'Cairo', CAN: 'Guangzhou', IST: 'Istanbul', JFK: 'New York JFK', CDG: 'Paris CDG', DXB: 'Dubai', ATH: 'Athens', BKK: 'Bangkok', CGK: 'Jakarta', FCO: 'Rome', MNL: 'Manila', KUL: 'Kuala Lumpur' };
  const CUR = { 'Asia/Riyadh': 'SAR', 'Europe/London': 'GBP', 'Africa/Cairo': 'EGP', 'Asia/Shanghai': 'CNY', 'Europe/Istanbul': 'TRY', 'America/New_York': 'USD', 'Europe/Paris': 'EUR', 'Asia/Dubai': 'AED', 'Europe/Athens': 'EUR', 'Asia/Bangkok': 'THB', 'Asia/Jakarta': 'IDR', 'Europe/Rome': 'EUR', 'Asia/Manila': 'PHP', 'Asia/Kuala_Lumpur': 'MYR' };

  const tzOf = code => (typeof airport !== 'undefined' && airport[code]) ? airport[code][1] : '';
  const isDomestic = d => KSA.has(d.origin) && KSA.has(d.dest);
  const cityOf = code => EN[code] || code;
  const arCity = code => (typeof airport !== 'undefined' && airport[code]) ? airport[code][0] : '';

  // Captain name from the crew list (rank CA). Crew lines are "CA · NAME · ID …".
  function captainOf(d) {
    const line = String(d.crew || '').split('\n').find(l => (l.split('·')[0] || '').trim() === 'CA');
    return line ? (line.split('·')[1] || '').trim() : '';
  }
  function gdFirstName() {
    const n = String((S.prefs && S.prefs.name) || '').trim();
    return n ? n.split(/\s+/)[0] : '';
  }
  const hm = min => { const m = Math.max(0, Math.round(+min || 0)); return { h: Math.floor(m / 60), m: m % 60 }; };

  // Fill slot: a green value if the roster has it, otherwise a visible blank to type in.
  const slot = (v, label) => v ? '<span class="an-fill">' + esc2(v) + '</span>' : '<span class="an-blank">[' + esc2(label) + ']</span>';

  // Facts shown at the top of each flight's announcements.
  function factsOf(d) {
    const dom = isDomestic(d);
    const rows = [
      ['Flight', esc2(d.no || '')], ['Captain', slot(captainOf(d), 'captain')], ['Guest Director', slot(gdFirstName(), 'first name')],
      ['From', esc2(cityOf(d.origin)) + ' <small class="muted">' + esc2(arCity(d.origin)) + '</small>'],
      ['To', esc2(cityOf(d.dest)) + ' <small class="muted">' + esc2(arCity(d.dest)) + '</small>']
    ];
    if (!dom) {
      const cur = CUR[tzOf(d.dest)] || '';
      const local = typeof end === 'function' && d.origin ? new Intl.DateTimeFormat('en-GB', { timeZone: tzOf(d.dest) || 'UTC', hour: '2-digit', minute: '2-digit', hour12: false }).format(end(d)) : '';
      rows.push(['Local time at arrival', local ? esc2(local) + ' <small class="muted">' + esc2(tzOf(d.dest)) + '</small>' : slot('', 'local time')]);
      rows.push(['Currency', cur ? esc2(cur) : slot('', 'currency')]);
      rows.push(['Temperature', '<span class="an-blank small">[°C]</span>']);
    }
    return '<div class="an-facts">' + rows.map(r => '<div><span class="muted small">' + r[0] + '</span><b>' + r[1] + '</b></div>').join('') + '</div>';
  }

  // The welcome script with the flight's own details filled in (the rest stay as blanks).
  function welcomeHTML(d) {
    const t = hm(d.minutes);
    return '"Good morning, ladies and gentlemen. My name is ' + slot(gdFirstName(), 'first name') +
      ', your Guest Director. On behalf of Captain ' + slot(captainOf(d), 'captain') +
      ' and our crew, we are delighted to have you with us on SAUDIA flight SV ' + slot(String(d.no || '').replace(/^SV\s*/i, ''), 'flight') +
      ' to ' + slot(cityOf(d.dest), 'destination') +
      '. Our journey today will take us ' + slot(t.h ? String(t.h) : '', 'hours') + ' hours and ' + slot(String(t.m), 'minutes') + ' minutes."';
  }

  const st = document.createElement('style');
  st.textContent = '.an-fill{color:#3ddc97;font-weight:600}.an-blank{background:#ffc65c22;color:#ffc65c;border-radius:4px;padding:0 3px}' +
    '.an-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin:6px 0 10px}.an-facts div{display:grid;gap:1px}' +
    '.an-list details{border-top:1px solid rgba(255,255,255,.07);padding:8px 0}.an-list summary{cursor:pointer;list-style:none;display:grid;gap:2px}' +
    '.an-list summary::-webkit-details-marker{display:none}.an-ar{direction:rtl;text-align:right;color:var(--muted);font-size:13px}' +
    '.an-tag{font-size:11px;color:#8e8e98}.an-txt{font-size:14px;line-height:1.5;margin-top:6px}.an-h{font-size:12px;letter-spacing:1.5px;color:#8e8e98;margin:14px 0 2px}' +
    '.an-bar{display:flex;justify-content:flex-end;margin:0 0 10px}.an-mini{padding:4px 10px!important;font-size:12px!important;opacity:.9}';
  document.head.appendChild(st);

  // Flight-specific body text: the welcome script is filled from the roster, the rest is the PDF note.
  function bodyOf(item, d) {
    if (/^Welcome announcement/.test(item.en)) return welcomeHTML(d);
    return item.note ? esc2(item.note) : '<span class="muted">Read as written in the company script.</span>';
  }

  // Only the welcome and landing scripts appear inside a flight, to keep it short.
  const KEEP = it => /^Welcome announcement/.test(it.en) || /^Landing announcement \((cabin crew|FAIC)\)/.test(it.en);
  function listFor(d) {
    return (window.ANN_SECTIONS || []).map(sec => sec[1].filter(KEEP).length ? '<div class="an-h">' + esc2(sec[0]).toUpperCase() + '</div><div class="an-list">' +
      sec[1].filter(KEEP).map(it => '<details><summary><b>' + esc2(it.en) + '</b><span class="an-ar">' + esc2(it.ar) + '</span>' +
        '<span class="an-tag">' + esc2(it.t === 'FAIC' ? 'GD / FAIC' : it.t === 'DEL' ? 'Delegated crew' : it.t === 'REC' ? 'Pre-recorded' : 'Reference') + ' · ' + esc2(it.when || '') + '</span></summary>' +
        '<div class="an-txt">' + bodyOf(it, d) + '</div></details>').join('') + '</div>' : '').join('');
  }

  function upcoming() {
    const now = Date.now();
    return S.duties.filter(d => isFlight(d) && departure(d) > now).sort((a, b) => departure(a) - departure(b)).slice(0, 8);
  }

  window.openAnnounce = function () {
    const list = upcoming();
    const body = list.length
      ? '<div class="stack">' + list.map(d => '<button class="fw-row" onclick="openAnnounceFor(\'' + esc2(d.id) + '\')"><b class="ltr">' + esc2(d.no || '') + '</b><span>' + esc2(d.origin || '') + ' → ' + esc2(d.dest || '') + '</span><small class="muted">' + esc2(isDomestic(d) ? 'Domestic' : 'International') + '</small></button>').join('') + '</div>'
      : '<div class="notice">No upcoming flights in your roster.</div>';
    modal('Announcements', '<p class="muted small">Pick a flight. Details fill in from the roster; the rest are [blanks] you type.</p>' + body);
  };

  window.openAnnounceFor = function (id) {
    const d = S.duties.find(x => x.id === id);
    if (!d) return;
    modal('Announcements · ' + (d.no || ''), '<div class="an-bar"><button class="btn an-mini" onclick="trackOpen(\'' + esc2(String(d.no || '').replace(/\s+/g, '')) + '\')">Track plane</button></div>' + factsOf(d) + listFor(d));
  };

  // Flight detail: the announcements and the live plane button sit inside each flight.
  const _openTrip = window.openTrip;
  window.openTrip = function (id, day) {
    const r = _openTrip.apply(this, arguments);
    try {
      const d = S.duties.find(x => x.id === id);
      if (d) { placeRadar(d); const rb = document.getElementById('trip-radar'); if (rb) rb.setAttribute('data-id', d.id); }
      const body = document.getElementById('modalBody');
      if (d && body && !body.querySelector('.an-bar')) {
        const no = String(d.no || '').replace(/\s+/g, '');
        body.insertAdjacentHTML('afterbegin', '<div class="an-bar"><button class="btn an-mini" onclick="openAnnounceFor(\'' + esc2(d.id) + '\')">Announcements</button></div>');
      }
    } catch (e) {}
    return r;
  };

  // Floating radar inside the open trip: a plane while it is coming or in the air, a globe once it is on the ground.
  // The label above says the time left to landing (or where it is), and the tap opens the live tracker for that flight.
  const ksaHM = t => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hour12: false }).format(t);
  const leftTxt = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm'; };
  function placeRadar(d) {
    const dlg = document.getElementById('dialog'); if (!dlg) return;
    let box = document.getElementById('trip-radar');
    if (box) box.remove();
    if (!d || !isFlight(d)) return;
    const now = Date.now(), dep = departure(d), arr = end(d), no = String(d.no || '').replace(/\s+/g, '');
    let label, icon = '✈', cls = '';
    if (now < dep) label = 'Departs in <b>' + leftTxt(dep - now) + '</b>';
    else if (now <= arr) { label = 'Lands in <b>' + leftTxt(arr - now) + '</b><small>' + ksaHM(arr) + ' KSA</small>'; }
    else { icon = '🌍'; cls = ' landed'; label = 'On ground · ' + esc2(d.dest || '') + '<small>' + ksaHM(arr) + ' KSA</small>'; }
    box = document.createElement('div');
    box.id = 'trip-radar';
    box.setAttribute('data-id', d.id);
    box.className = 'tr-wrap' + cls;
    box.innerHTML = '<span class="tr-tag">' + label + '</span><button class="tr-btn" aria-label="Track ' + esc2(no) + '" onclick="trackOpen(\'' + esc2(no) + '\')">' + icon + '</button>';
    dlg.appendChild(box);
  }
  const trStyle = document.createElement('style');
  trStyle.textContent = '#trip-radar{position:fixed;right:14px;bottom:24px;z-index:5;display:flex;flex-direction:column;align-items:flex-end;gap:6px}' +
    '.tr-btn{width:52px;height:52px;border-radius:50%;border:0;background:linear-gradient(135deg,#4cc2ff,#8a8cff);font-size:22px;box-shadow:0 8px 24px #0008;cursor:pointer}' +
    '.tr-wrap.landed .tr-btn{background:linear-gradient(135deg,#3ddc97,#2aa77a)}' +
    '.tr-tag{font-size:12px;font-weight:700;background:#0b1118ee;border:1px solid #1f2a37;border-radius:999px;padding:4px 10px;color:#e7edf5;white-space:nowrap}' +
    '.tr-tag small{color:#8b98a9;font-weight:500;margin-inline-start:4px}';
  document.head.appendChild(trStyle);
  setInterval(() => { const box = document.getElementById('trip-radar'); if (!box) return; const id = box.getAttribute('data-id'); const d = id && S.duties.find(x => x.id === id); if (d) placeRadar(d); }, 30000);

  // Flight detail: the Live Flight Status card becomes a small panel: Crew on flight, then the radar (right)
  // with the Announcements button under it. The old Crew button at the bottom is removed.
  function radarParts(d) {
    const now = Date.now(), dep = departure(d), arr = end(d), no = String(d.no || '').replace(/\s+/g, '');
    let label, icon = '✈';
    if (now < dep) label = 'Departs in <b>' + leftTxt(dep - now) + '</b>';
    else if (now <= arr) label = 'Lands in <b>' + leftTxt(arr - now) + '</b><small>' + ksaHM(arr) + ' KSA</small>';
    else { icon = '🌍'; label = 'On ground · ' + esc2(d.dest || '') + '<small>' + ksaHM(arr) + ' KSA</small>'; }
    return { label, icon, no };
  }
  const _fdOuter = window.flightDetail;
  window.flightDetail = function (id) {
    const r = _fdOuter.apply(this, arguments);
    try {
      const d = S.duties.find(x => x.id === id);
      const body = document.getElementById('modalBody');
      if (!d || !body || !isFlight(d)) return r;
      const head = [...body.querySelectorAll('h3')].find(h => /Live Flight Status|حالة الرحلة/.test(h.textContent));
      const card = head && head.closest('.card');
      if (card) {
        const rp = radarParts(d);
        const panel = document.createElement('div');
        panel.className = 'card stack fd-panel';
        panel.innerHTML = '<button class="btn primary fd-crew" onclick="crewView(\'' + esc2(d.id) + '\')">Crew on flight</button>' +
          '<div class="fd-radar"><span class="tr-tag">' + rp.label + '</span><button class="tr-btn" aria-label="Track ' + esc2(rp.no) + '" onclick="trackOpen(\'' + esc2(rp.no) + '\')">' + rp.icon + '</button>' +
          '<button class="btn an-mini" onclick="openAnnounceFor(\'' + esc2(d.id) + '\')">Announcements</button></div>';
        card.replaceWith(panel);
      }
      body.querySelectorAll('.fd-crew').forEach(el => { if (!el.closest('.fd-panel')) el.remove(); });
    } catch (e) {}
    return r;
  };
  const fdStyle = document.createElement('style');
  fdStyle.textContent = '.fd-panel{gap:10px}.fd-panel .fd-crew{width:100%}.fd-radar{display:flex;flex-direction:column;align-items:flex-end;gap:6px}' +
    '.fd-radar{gap:8px}.fd-radar .tr-btn{position:static;width:44px;height:44px;font-size:20px;margin-top:2px}.fd-radar .an-mini{margin-top:0}';
  document.head.appendChild(fdStyle);

  // Flight tracker and map get their own screen from More.
  window.openTracker = function () { modal('Flight tracker', window.trackCard ? trackCard() : ''); };

  // More: Announcements and Flight tracker tiles, first in the grid.
  const _more = window.more;
  window.more = function () {
    const base = _more ? _more.apply(this, arguments) : '';
    try {
      return base.replace('class="grid2">', 'class="grid2">' + tile('plane', 'Announcements', 'Per flight, auto-filled', 'openAnnounce()') + tile('map', 'Flight tracker', 'Map & live tracking', 'openTracker()'));
    } catch (e) { return base; }
  };
})();
