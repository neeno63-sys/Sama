/* Bid lines: a personal ranking of the monthly lines.
   Everything stays on this device (localStorage). Nothing here is sent to the server. */
(() => {
  const KEY = 'sama-bids-v1';
  const FIELDS = ['no', 'type', 'off', 'credit', 'block', 'co', 'legs', 'four', 'intl', 'lo'];
  let F = { minOff: 0, minCredit: 0, hideCO: false, type: '' };

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { month: '', lines: [], rank: [] }; } catch (e) { return { month: '', lines: [], rank: [] }; } };
  const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { alert('Storage is full or unavailable'); } };
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  const norm = o => ({ no: String(o.no == null ? '' : o.no).trim(), type: String(o.type || '').trim(), off: num(o.off), credit: num(o.credit), block: num(o.block), co: num(o.co), legs: num(o.legs), four: num(o.four), intl: num(o.intl), lo: num(o.lo) });

  // Accepts a JSON array of line objects, or CSV/TSV rows: no,type,off,credit,block,co,legs,four,intl,lo
  function parseText(text) {
    const t = String(text || '').trim();
    if (!t) return [];
    if (t[0] === '[') return JSON.parse(t).map(norm).filter(l => l.no);
    return t.split(/\r?\n/)
      .map(s => s.split(/[,\t;]/))
      .filter(c => c.length >= 2 && /^\d+$/.test(String(c[0]).trim()))
      .map(c => { const o = {}; FIELDS.forEach((f, i) => { o[f] = c[i]; }); return norm(o); });
  }

  const passes = l => l.off >= F.minOff && l.credit >= F.minCredit && (!F.hideCO || l.co === 0) && (!F.type || l.type === F.type);

  window.bidImport = text => {
    let lines;
    try { lines = parseText(text); } catch (e) { alert('Could not read this data'); return; }
    if (!lines.length) { alert('No lines found'); return; }
    const d = load();
    const keep = new Set(lines.map(l => l.no));
    d.lines = lines;
    d.rank = d.rank.filter(n => keep.has(n));
    save(d);
    openBids();
  };
  window.bidFile = input => {
    const f = input.files && input.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => window.bidImport(r.result);
    r.readAsText(f);
  };
  window.bidMove = (no, dir) => {
    const d = load(); const i = d.rank.indexOf(no); const j = i + dir;
    if (i < 0 || j < 0 || j >= d.rank.length) return;
    [d.rank[i], d.rank[j]] = [d.rank[j], d.rank[i]];
    save(d); openBids();
  };
  window.bidAdd = no => { const d = load(); if (!d.rank.includes(no)) d.rank.push(no); save(d); openBids(); };
  window.bidDel = no => { const d = load(); d.rank = d.rank.filter(n => n !== no); save(d); openBids(); };
  window.bidSetF = () => {
    const g = id => document.getElementById(id);
    F = { minOff: num(g('bfOff') && g('bfOff').value), minCredit: num(g('bfCr') && g('bfCr').value), hideCO: !!(g('bfCO') && g('bfCO').checked), type: (g('bfType') && g('bfType').value) || '' };
    openBids();
  };
  // The line type this person must choose from (the eCrew message). Typed per month, kept on this device only.
  window.bidSetMyType = () => {
    const v = document.getElementById('bmType') ? document.getElementById('bmType').value : '';
    const d = load(); d.myType = String(v || '').trim().toUpperCase(); save(d); openBids();
  };
  // Closing time is typed once per month (Saudi time). It is kept on this device only.
  window.bidSetClose = () => {
    const v = document.getElementById('bcTime') && document.getElementById('bcTime').value;
    const d = load(); d.closes = v || ''; save(d); openBids();
  };
  const closeText = closes => {
    if (!closes) return 'Enter the closing time to see the countdown.';
    const end = new Date(closes + ':00+03:00').getTime();
    if (!isFinite(end)) return 'Closing time is not valid.';
    const ms = end - Date.now();
    if (ms <= 0) return 'Bidding is closed.';
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return 'Closes in ' + (h >= 24 ? Math.floor(h / 24) + 'd ' : '') + (h % 24) + 'h ' + m + 'm';
  };
  // Copies the ranking as one line number per line, ready to paste in eCrew.
  window.bidCopy = () => {
    const d = load();
    const txt = d.rank.join('\n');
    if (!txt) { alert('The ranking is empty'); return; }
    const done = () => alert('Copied ' + d.rank.length + ' lines');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, () => alert(txt));
    } else { alert(txt); }
  };
  window.bidClear = () => { if (confirm('Delete the saved lines and ranking from this device?')) { try { localStorage.removeItem(KEY); } catch (e) {} openBids(); } };

  const row = (l, btns) => `<div class="card" style="display:flex;align-items:center;gap:10px;padding:8px 10px;margin:0">
    <b class="ltr" style="min-width:46px;font-size:16px">${l.no}</b>
    <div class="small ltr" style="flex:1;line-height:1.5">${l.type} · OFF ${l.off} · CRDT ${l.credit.toFixed(2)} · BLK ${l.block.toFixed(2)}${l.co ? ' · C/O ' + l.co.toFixed(2) : ''}</div>
    ${btns}</div>`;
  const btn = (label, action, aria) => `<button class="btn" style="min-width:38px;padding:6px 8px" aria-label="${aria}" onclick="${action}">${label}</button>`;

  window.openBids = () => {
    const d = load();
    const by = new Map(d.lines.map(l => [l.no, l]));
    const rankedNos = d.rank.filter(n => by.has(n));
    const inRank = new Set(rankedNos);
    const types = [...new Set(d.lines.map(l => l.type).filter(Boolean))];

    const ranked = rankedNos.length
      ? rankedNos.map((n, i) => row(by.get(n), `<div style="display:flex;gap:4px">${btn('▲', `bidMove('${n}',-1)`, 'Up')}${btn('▼', `bidMove('${n}',1)`, 'Down')}${btn('✕', `bidDel('${n}')`, 'Remove')}</div>`)).join('')
      : '<div class="empty">No lines ranked yet. Add lines from the list below. The top line is your first choice.</div>';

    const mine = d.myType || '';
    const pool = d.lines.filter(l => !inRank.has(l.no) && passes(l) && (!mine || l.type === mine)).slice(0, 60)
      .map(l => row(l, btn('+', `bidAdd('${l.no}')`, 'Add')))
      .join('') || '<div class="empty">No lines match these filters.</div>';

    const typeOpts = ['<option value="">All types</option>'].concat(types.map(t => `<option value="${t}" ${F.type === t ? 'selected' : ''}>${t}</option>`)).join('');

    window.modal('Bid lines', `<div class="stack">
      <div class="notice">Saved only on this device. Not uploaded.</div>
      <details ${d.lines.length ? '' : 'open'}><summary>Import lines (${d.lines.length} loaded)</summary>
        <div class="stack">
          <input type="file" accept=".json,.csv,.txt" onchange="bidFile(this)">
          <textarea id="bidText" rows="4" placeholder="Paste JSON or CSV rows: no,type,off,credit,block,co,legs,four,intl,lo"></textarea>
          <div class="grid2"><button class="btn primary" onclick="bidImport(document.getElementById('bidText').value)">Import</button><button class="btn" onclick="bidClear()">Clear data</button></div>
        </div>
      </details>
      <div class="notice">${mine ? 'You should choose from: <b>' + mine + '</b>' : 'Type the line type from your eCrew message below.'}</div>
      <label class="small">Your line type<input id="bmType" type="text" maxlength="12" value="${mine}" placeholder="e.g. COCH" onchange="bidSetMyType()"></label>
      <h3>Closing time</h3>
      <div class="grid2">
        <label class="small">Closes (Saudi time)<input id="bcTime" type="datetime-local" value="${d.closes || ''}" onchange="bidSetClose()"></label>
        <div class="small" style="align-self:end;color:#6ee7b7">${closeText(d.closes)}</div>
      </div>
      <h3>Ranking (${rankedNos.length})</h3>
      <div class="grid2"><button class="btn primary" onclick="bidCopy()" ${rankedNos.length ? '' : 'disabled'}>Copy ranking</button><span class="small muted" style="align-self:center">One line number per line</span></div>
      <div class="stack">${ranked}</div>
      <h3>Filters</h3>
      <div class="grid2">
        <label class="small">Min days off<input id="bfOff" type="number" min="0" value="${F.minOff || ''}" onchange="bidSetF()"></label>
        <label class="small">Min credit<input id="bfCr" type="number" min="0" step="0.5" value="${F.minCredit || ''}" onchange="bidSetF()"></label>
        <label class="small">Type<select id="bfType" onchange="bidSetF()">${typeOpts}</select></label>
        <label class="small" style="display:flex;align-items:center;gap:8px"><input id="bfCO" type="checkbox" ${F.hideCO ? 'checked' : ''} onchange="bidSetF()">Hide carry-over</label>
      </div>
      <h3>Lines</h3>
      <div class="stack">${pool}</div>
    </div>`);
  };
})();
