/* Home widgets: prayer (next prayer + live qibla needle) and currency (SAR to the overnight station). */
(function () {
  'use strict';
  const MAKKAH = { lat: 21.4225, lng: 39.8262 };
  const BASE_FALLBACK = { lat: 21.4858, lng: 39.1925, label: 'Jeddah (default)' };
  const PRAYERS = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
  const KSA_CUR = 'SAR';

  const I = {
    moon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    exchange: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>'
  };
  const needleSvg = (q) => '<svg class="wg-compass" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" class="wg-ring"/><text x="24" y="9" class="wg-n">N</text><g class="wg-needle" data-q="' + q.toFixed(1) + '" style="transform-origin:24px 24px;transform:rotate(' + q.toFixed(1) + 'deg)"><path d="M24 7 L30 25 L24 22 L18 25 Z" class="wg-arrow"/><circle cx="24" cy="24" r="2.2" class="wg-hub"/></g></svg>';

  const rad = x => x * Math.PI / 180, deg = x => x * 180 / Math.PI;
  function qiblaDeg(lat, lng) {
    const dl = rad(MAKKAH.lng - lng);
    const y = Math.sin(dl), x = Math.cos(rad(lat)) * Math.tan(rad(MAKKAH.lat)) - Math.sin(rad(lat)) * Math.cos(dl);
    return (deg(Math.atan2(y, x)) + 360) % 360;
  }
  function kmToMakkah(lat, lng) {
    const dLat = rad(MAKKAH.lat - lat), dLng = rad(MAKKAH.lng - lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(MAKKAH.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a));
  }
  const cacheGet = (k, maxAge) => { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return o && Date.now() - o.t < maxAge ? o.v : null; } catch (e) { return null; } };
  const cacheSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} };

  // Location: device GPS, else Jeddah
  let loc = null, locPromise = null;
  function getLoc() {
    if (loc) return Promise.resolve(loc);
    if (locPromise) return locPromise;
    locPromise = new Promise(res => {
      if (!navigator.geolocation) return res(Object.assign({ src: 'default' }, BASE_FALLBACK));
      navigator.geolocation.getCurrentPosition(
        p => res({ lat: p.coords.latitude, lng: p.coords.longitude, src: 'gps' }),
        () => res(Object.assign({ src: 'default' }, BASE_FALLBACK)),
        { timeout: 8000, maximumAge: 30 * 60 * 1000 });
    }).then(v => (loc = v));
    return locPromise;
  }

  // Prayer times from aladhan (method 4 = Umm al-Qura), cached per day and place
  async function getTimes(l) {
    const now = new Date(), dd = String(now.getDate()).padStart(2, '0'), mm = String(now.getMonth() + 1).padStart(2, '0');
    const key = 'sama-pt-' + dd + mm + '-' + l.lat.toFixed(2) + ',' + l.lng.toFixed(2);
    const hit = cacheGet(key, 12 * 3600e3); if (hit) return hit;
    const r = await fetch('https://api.aladhan.com/v1/timings/' + dd + '-' + mm + '-' + now.getFullYear() + '?latitude=' + l.lat + '&longitude=' + l.lng + '&method=4');
    const j = await r.json(); const t = j.data.timings;
    const out = {}; PRAYERS.forEach(([k]) => (out[k] = String(t[k]).slice(0, 5)));
    cacheSet(key, out); return out;
  }
  function nextPrayer(times) {
    const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    for (const [k, ar] of PRAYERS) {
      const [h, m] = times[k].split(':').map(Number);
      if (h * 60 + m > mins) return { k, ar, dayAfter: false, time: times[k] };
    }
    return { k: 'Fajr', ar: 'الفجر', dayAfter: true, time: times.Fajr };
  }

  // Currency: station you stay at overnight now, or the next overnight, else next flight. KSA needs no conversion.
  function targetStation() {
    if (window.currencyStation) { try { return window.currencyStation(); } catch (e) {} }
    const S = window.S; if (!S) return null;
    const now = Date.now();
    const nxt = (S.duties || []).filter(d => d.dest && !['OFF', 'LEAVE'].includes(d.type) && d.date && Date.parse(d.date + 'T00:00:00Z') + 86400e3 > now).sort((a, b) => a.date.localeCompare(b.date))[0];
    return nxt ? nxt.dest : (S.prefs && S.prefs.base) || 'JED';
  }
  async function getRates() {
    const hit = cacheGet('sama-fx-sar', 6 * 3600e3); if (hit) return hit;
    const r = await fetch('https://open.er-api.com/v6/latest/SAR'); const j = await r.json();
    cacheSet('sama-fx-sar', j.rates); return j.rates;
  }

  // Live heading: iOS webkitCompassHeading, Android absolute alpha
  let heading = null;
  function updateNeedles() {
    document.querySelectorAll('.wg-needle').forEach(n => {
      const q = +n.dataset.q, a = heading == null ? q : (q - heading + 360) % 360;
      n.style.transform = 'rotate(' + a.toFixed(1) + 'deg)';
    });
  }
  function onOrient(e) {
    let h = null;
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) h = e.webkitCompassHeading;
    else if (e.absolute && e.alpha != null) h = (360 - e.alpha + 360) % 360;
    if (h == null) return;
    heading = h; updateNeedles();
  }
  window.enableCompass = async function (btn) {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { btn.textContent = 'البوصلة مرفوضة'; return; }
      }
      window.addEventListener('deviceorientationabsolute', onOrient, true);
      window.addEventListener('deviceorientation', onOrient, true);
      btn.textContent = 'البوصلة مفعّلة';
    } catch (e) { btn.textContent = 'البوصلة غير متاحة'; }
  };

  function tile(cls, icon, label, big, sub, action, extra) {
    return '<button class="wg-tile ' + cls + '" onclick="' + action + '">' +
      '<span class="wg-badge">' + icon + '</span>' +
      '<small class="wg-label">' + label + '</small>' +
      (extra || '') +
      '<b class="wg-big">' + big + '</b>' +
      '<span class="wg-sub">' + sub + '</span></button>';
  }

  async function prayerTile(l) {
    try {
      const times = await getTimes(l), np = nextPrayer(times), q = qiblaDeg(l.lat, l.lng);
      return tile('wg-pray', I.moon, np.dayAfter ? 'الفجر بكرة' : 'الصلاة الجاية', np.ar + ' · ' + np.time, 'القبلة ' + Math.round(q) + '°', 'openPrayerDetail()', needleSvg(q));
    } catch (e) { return tile('wg-pray', I.moon, 'الصلاة', 'تعذّر التحميل', 'تحقق من الاتصال', 'openPrayerDetail()', ''); }
  }
  async function currencyTile() {
    try {
      const st = targetStation(), stn = (window.STN || {})[st] || [];
      const cur = stn[2];
      if (!cur || st === 'JED' || cur === KSA_CUR) return '';
      const rates = await getRates(), rate = rates[cur];
      return tile('wg-cur', I.exchange, stn[0] || st, '1 SAR = ' + (rate ? rate.toFixed(2) : '—'), cur + ' · اضغط للتحويل', 'openCurrencyDetail()', '');
    } catch (e) { return tile('wg-cur', I.exchange, 'العملة', 'تعذّر التحميل', 'تحقق من الاتصال', 'openCurrencyDetail()', ''); }
  }

  window.openPrayerDetail = async function () {
    const l = await getLoc();
    try {
      const times = await getTimes(l), np = nextPrayer(times), q = qiblaDeg(l.lat, l.lng), km = Math.round(kmToMakkah(l.lat, l.lng));
      const rows = PRAYERS.map(([k, ar]) => '<div class="wg-row' + (np.k === k ? ' on' : '') + '"><span>' + ar + '</span><b>' + times[k] + '</b></div>').join('');
      modal('الصلاة والقبلة',
        '<div class="wg-detail">' +
          '<div class="wg-hero">' + needleSvg(q).replace('class="wg-compass"', 'class="wg-compass wg-compass-lg"') + '<div><small class="wg-label">القبلة</small><b class="wg-big">' + Math.round(q) + '°</b><small class="wg-sub">' + km.toLocaleString('en') + ' km إلى الكعبة</small></div></div>' +
          '<div class="wg-next"><small class="wg-label">' + (np.dayAfter ? 'الفجر بكرة' : 'الصلاة الجاية') + '</small><b>' + np.ar + '</b><span class="wg-big">' + np.time + '</span></div>' +
          '<div class="wg-list">' + rows + '</div>' +
          '<button class="wg-btn" onclick="enableCompass(this)">تفعيل البوصلة (تدور الإبرة مع الجهاز)</button>' +
          '<small class="muted">الموقع: ' + l.lat.toFixed(3) + ', ' + l.lng.toFixed(3) + (l.src === 'gps' ? ' · GPS' : ' · جدة افتراضياً') + '</small>' +
          '<small class="muted">أوقات الصلاة من aladhan.com بطريقة أم القرى. قارنها مع الأوقات الرسمية.</small>' +
        '</div>');
      updateNeedles();
    } catch (e) { modal('الصلاة والقبلة', '<div class="notice">تعذّر تحميل أوقات الصلاة. تأكد من الاتصال.</div>'); }
  };
  window.openCurrencyDetail = async function () {
    const st = targetStation(), stn = (window.STN || {})[st] || [];
    const cur = stn[2];
    if (!cur || cur === KSA_CUR) return modal('العملة', '<div class="notice">لا يحتاج تحويل في هذه المحطة.</div>');
    try {
      const rates = await getRates(), rate = rates[cur];
      modal('تحويل العملة',
        '<div class="wg-detail">' +
          '<div class="wg-next"><small class="wg-label">' + (stn[0] || st) + '</small><b>SAR → ' + cur + '</b></div>' +
          '<div class="wg-chips">' + [100, 500, 1000].map(v => '<button class="wg-chip" data-v="' + v + '">' + v + ' SAR</button>').join('') + '</div>' +
          '<label class="wg-input"><input id="wgSar" type="number" inputmode="decimal" value="100" min="0"><span>SAR</span></label>' +
          '<div class="wg-out"><span>=</span><b id="wgOut">' + (100 * rate).toFixed(2) + '</b><span>' + cur + '</span></div>' +
          '<small class="muted">أسعار من open.er-api.com. مرجع تقريبي وليست أسعار البنك.</small>' +
        '</div>');
      setTimeout(() => {
        const el = document.getElementById('wgSar'), out = document.getElementById('wgOut');
        const calc = () => { if (out) out.textContent = ((+el.value || 0) * rate).toFixed(2); };
        if (el) el.oninput = calc;
        document.querySelectorAll('.wg-chip').forEach(b => b.onclick = () => { el.value = b.dataset.v; calc(); });
      }, 0);
    } catch (e) { modal('تحويل العملة', '<div class="notice">تعذّر تحميل أسعار الصرف.</div>'); }
  };

  // Fill every home slot once. The slot is part of the home markup, so it exists after each render.
  async function fillSlot(slot) {
    slot.innerHTML = '<div class="wg-wrap"><div class="wg-grid"><div class="wg-tile wg-busy"></div><div class="wg-tile wg-busy"></div></div></div>';
    let p = '', c = '';
    try { const l = await getLoc(); [p, c] = await Promise.all([prayerTile(l), currencyTile()]); } catch (e) { console.error('[widgets]', e); }
    if (!slot.isConnected) return;
    slot.innerHTML = '<div class="wg-wrap"><div class="wg-grid' + (c ? '' : ' wg-one') + '">' + p + c + '</div></div>';
    updateNeedles();
  }
  window.placeWidgetsRow = function () {
    document.querySelectorAll('.wg-slot').forEach(s => { if (s.dataset.wg) return; s.dataset.wg = '1'; fillSlot(s); });
  };
  // Re-check after every change in the page (renders replace the home markup)
  (function () {
    const main = document.getElementById('main');
    if (main) new MutationObserver(() => { try { window.placeWidgetsRow(); } catch (e) { console.error('[widgets]', e); } }).observe(main, { childList: true, subtree: true });
    try { window.placeWidgetsRow(); } catch (e) {}
  })();
  const st = document.createElement('style');
  st.textContent =
    '.wg-wrap{margin:16px 0 6px}.wg-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.wg-grid.wg-one{grid-template-columns:1fr;max-width:50%}' +
    '.wg-tile{position:relative;aspect-ratio:1/1;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:2px;padding:12px;border-radius:20px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(160deg,#17264a 0%,#0b1426 100%);box-shadow:0 10px 26px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06);color:inherit;font:inherit;text-align:start;cursor:pointer;overflow:hidden}' +
    '.wg-tile:active{transform:scale(.98)}' +
    '.wg-badge{position:absolute;top:12px;inset-inline-start:12px;width:34px;height:34px;border-radius:12px;display:flex;align-items:center;justify-content:center}' +
    '.wg-pray .wg-badge{background:rgba(255,200,87,.16);color:#ffc857}.wg-cur .wg-badge{background:rgba(61,220,151,.16);color:#3ddc97}' +
    '.wg-label{font-size:10px;letter-spacing:.06em;color:#9fb2d4}.wg-big{font-size:17px;font-weight:800;direction:ltr;color:#f5f8ff;line-height:1.15}.wg-sub{font-size:10px;color:#8ea3c6;direction:ltr}' +
    '.wg-compass{position:absolute;inset-inline-end:-6px;top:-4px;width:78px;height:78px;opacity:.95}.wg-ring{fill:rgba(255,255,255,.03);stroke:rgba(255,255,255,.18);stroke-width:1.5}.wg-n{font-size:7px;fill:#9fb2d4;text-anchor:middle;font-weight:700}' +
    '.wg-needle{transition:transform .25s ease-out}.wg-arrow{fill:#ffc857}.wg-hub{fill:#0b1426;stroke:#ffc857;stroke-width:1}' +
    '.wg-busy{opacity:.35}.wg-detail{display:flex;flex-direction:column;gap:12px}' +
    '.wg-hero{display:flex;align-items:center;gap:14px}.wg-compass-lg{position:static;width:110px;height:110px}' +
    '.wg-next{display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:16px;background:rgba(255,200,87,.08);border:1px solid rgba(255,200,87,.22)}' +
    '.wg-list{display:flex;flex-direction:column;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,.08)}' +
    '.wg-row{display:flex;justify-content:space-between;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}.wg-row:last-child{border-bottom:0}.wg-row.on{background:rgba(255,200,87,.1);color:#ffc857;font-weight:700}' +
    '.wg-btn{padding:12px;border-radius:14px;border:1px solid rgba(61,220,151,.4);background:rgba(61,220,151,.1);color:#3ddc97;font:inherit;font-weight:700;cursor:pointer}' +
    '.wg-chips{display:flex;gap:8px}.wg-chip{flex:1;padding:8px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:inherit;font:inherit;cursor:pointer}' +
    '.wg-input{display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}.wg-input input{flex:1;background:none;border:0;color:inherit;font:inherit;font-size:22px;font-weight:700;direction:ltr;outline:none}.wg-input span{color:#9fb2d4;font-size:13px}' +
    '.wg-out{display:flex;align-items:baseline;gap:8px;justify-content:center;padding:10px;color:#9fb2d4}.wg-out b{font-size:30px;color:#3ddc97;direction:ltr}';
  document.head.appendChild(st);
  // Keep the widget row present while on home (a render can finish before this file loads, or replace the page).
  setInterval(() => { try { if (typeof tab !== 'undefined' && tab === 'home' && document.getElementById('main') && !document.querySelector('.wg-wrap')) window.placeWidgetsRow(); } catch (e) { console.error('[widgets]', e); } }, 1500);
  // The first render can run before this file loads, so draw the row once now when on home
  if (document.getElementById('main') && typeof tab !== 'undefined' && tab === 'home') window.placeWidgetsRow();
})();
