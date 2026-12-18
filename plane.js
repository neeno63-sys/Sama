/* Floating "Where is my plane?" button. Shows the time left until the flight lands (KSA time),
   or that it has landed. Live position only appears if a live feed has coverage; the portal has none. */
(function () {
  const st = document.createElement('style');
  st.textContent =
    '#plane-fab{position:fixed;right:14px;bottom:92px;z-index:50;display:flex;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none}' +
    '#plane-fab button{pointer-events:auto}' +
    '.pf-btn{width:52px;height:52px;border-radius:50%;border:0;background:linear-gradient(135deg,#4cc2ff,#8a8cff);color:#06101a;display:grid;place-items:center;box-shadow:0 8px 24px #0008;cursor:pointer;font-size:22px}' +
    '.pf-tag{font-size:12px;font-weight:700;background:#0b1118ee;border:1px solid #1f2a37;border-radius:999px;padding:4px 10px;color:#e7edf5;white-space:nowrap;cursor:pointer}' +
    '.pf-tag.landed{color:#3ddc97}.pf-tag small{color:#8b98a9;font-weight:500;margin-inline-start:4px}.pf-tag.late b{color:#ff5c5c}';
  document.head.appendChild(st);

  const ksa = t => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hour12: false });
  const left = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm'; };

  // Active flight (in the air, or just landed) first; otherwise the next flight within 24 hours.
  function pick() {
    const now = Date.now();
    const F = S.duties.filter(isFlight).sort((a, b) => departure(a) - departure(b));
    const act = F.find(d => departure(d) - 30 * 60e3 <= now && now <= end(d) + 30 * 60e3);
    if (act) return now > end(act) ? { d: act, s: 'landed' } : { d: act, s: 'air' };
    const nx = F.find(d => departure(d) > now);
    return nx && departure(nx) - now <= 24 * 3600e3 ? { d: nx, s: 'soon' } : null;
  }

  let box = null;
  function ensure() {
    if (box) return box;
    box = document.createElement('div');
    box.id = 'plane-fab';
    document.body.appendChild(box);
    return box;
  }

  // Shown only inside a flight (flight dialog or trip view), not on other pages
  function inFlight() {
    const dlg = document.getElementById('dialog');
    return !!(dlg && dlg.open && (document.getElementById('trres') || document.querySelector('.tp-head')));
  }
  let lastHTML = '';
  function update() {
    const el = ensure(), dlg = document.getElementById('dialog');
    if (!inFlight()) { el.remove(); lastHTML = ''; return; }
    if (el.parentElement !== dlg) dlg.appendChild(el);
    // Follow the flight that is open (its live tracker sets TR.duty); otherwise the active/next flight
    const now = Date.now(), cur = document.getElementById('trres') && window.TR && window.TR.duty;
    let d, st;
    if (cur && isFlight(cur)) { d = cur; st = now < departure(d) ? 'soon' : now > end(d) ? 'landed' : 'air'; }
    else { const p = pick(); if (!p) { el.innerHTML = ''; lastHTML = ''; return; } d = p.d; st = p.s; }
    const late = (+d.delay || 0) > 0 ? ' late' : '';
    let tag;
    if (st === 'air') tag = '<span class="pf-tag' + late + '" onclick="planeOpen()">Arrives in <b>' + left(end(d) - now) + '</b><small>' + ksa(end(d)) + ' KSA</small></span>';
    else if (st === 'landed') tag = '<span class="pf-tag landed" onclick="planeOpen()">Landed ' + (d.dest || '') + '<small>' + ksa(end(d)) + ' KSA</small></span>';
    else tag = '<span class="pf-tag' + late + '" onclick="planeOpen()">Departs in <b>' + left(departure(d) - now) + '</b></span>';
    const html = tag + '<button class="pf-btn" aria-label="Where is my plane" onclick="planeOpen()">✈</button>';
    if (html !== lastHTML) { el.innerHTML = html; lastHTML = html; }
  }

  window.planeOpen = function () {
    const cur = window.TR && window.TR.duty, p = cur ? { d: cur } : pick(); if (!p) return;
    if (typeof trackOpen === 'function') trackOpen(String(p.d.no || '').replace(/\s+/g, ''));
    else detail(p.d.id);
  };

  update();
  setInterval(update, 2000);
  const _render = window.render;
  window.render = function () { const r = _render.apply(this, arguments); try { update(); } catch (e) {} return r; };
})();
