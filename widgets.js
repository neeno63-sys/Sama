/* Home widgets: prayer (next prayer + qibla) and currency (SAR to the station you are at). */
(function () {
  'use strict';
  const MAKKAH = { lat: 21.4225, lng: 39.8262 };
  const BASE_FALLBACK = { lat: 21.4858, lng: 39.1925, label: 'Jeddah (default)' };
  const PRAYERS = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
  const KSA_CUR = 'SAR';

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
  const hm = ms => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(ms);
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
      if (h * 60 + m > mins) return { k, ar, at: h * 60 + m, dayAfter: false, time: times[k] };
    }
    const [h, m] = times.Fajr.split(':').map(Number);
    return { k: 'Fajr', ar: 'الفجر', at: h * 60 + m + 1440, dayAfter: true, time: times.Fajr };
  }

  // Currency: station you are at, or the next flight destination. Return to KSA needs no conversion.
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

  function tileBase(inner, action) {
    return '<button class="wg-tile" onclick="' + action + '">' + inner + '</button>';
  }
  async function prayerTile(l) {
    try {
      const times = await getTimes(l), np = nextPrayer(times);
      const q = qiblaDeg(l.lat, l.lng);
      return tileBase('<small>' + (np.dayAfter ? 'الفجر بكرة' : 'الصلاة الجاية') + '</small><b>' + np.ar + '</b><span class="wg-big">' + np.time + '</span><small class="wg-q"><span style="display:inline-block;transform:rotate(' + Math.round(q) + 'deg)">▲</span> القبلة ' + Math.round(q) + '°</small>', 'openPrayerDetail()');
    } catch (e) { return tileBase('<small>الصلاة</small><b>تعذّر التحميل</b>', 'openPrayerDetail()'); }
  }
  async function currencyTile() {
    try {
      const st = targetStation(), stn = (window.STN || {})[st] || [];
      const cur = stn[2];
      if (!cur || st === 'JED' || cur === KSA_CUR) return '';
      const rates = await getRates(), rate = rates[cur];
      return tileBase('<small>' + (stn[0] || st) + '</small><b>1 SAR</b><span class="wg-big">' + (rate ? rate.toFixed(2) : '—') + ' ' + cur + '</span>', 'openCurrencyDetail()');
    } catch (e) { return tileBase('<small>العملة</small><b>تعذّر التحميل</b>', 'openCurrencyDetail()'); }
  }

  window.openPrayerDetail = async function () {
    const l = await getLoc();
    try {
      const times = await getTimes(l), q = qiblaDeg(l.lat, l.lng), km = Math.round(kmToMakkah(l.lat, l.lng));
      const rows = PRAYERS.map(([k, ar]) => '<div class="wg-row"><span>' + ar + '</span><b>' + times[k] + '</b></div>').join('');
      modal('الصلاة والقبلة · Prayer & Qibla',
        '<div class="small muted">الموقع: ' + l.lat.toFixed(3) + ', ' + l.lng.toFixed(3) + (l.src === 'gps' ? ' (GPS)' : ' · جدة افتراضياً') + '</div>' +
        '<div class="wg-row"><span>اتجاه القبلة</span><b>' + Math.round(q) + '° من الشمال</b></div>' +
        '<div class="wg-row"><span>المسافة للكعبة</span><b>' + km.toLocaleString('en') + ' km</b></div>' + rows +
        '<small class="muted">أوقات الصلاة من aladhan.com (طريقة أم القرى). الاتجاه محسوب من إحداثياتك ولا يعتمد على بوصلة الجهاز.</small>');
    } catch (e) { modal('الصلاة والقبلة', '<div class="notice">تعذّر تحميل أوقات الصلاة. تأكد من الاتصال.</div>'); }
  };
  window.openCurrencyDetail = async function () {
    const st = targetStation(), stn = (window.STN || {})[st] || [];
    const cur = stn[2];
    if (!cur || cur === KSA_CUR) return modal('العملة', '<div class="notice">ما يحتاج تحويل لهذه المحطة.</div>');
    try {
      const rates = await getRates(), rate = rates[cur];
      modal('تحويل العملة · ' + cur, '<div class="small muted">المحطة: ' + (stn[0] || st) + ' · ' + cur + '</div>' +
        '<label class="small">SAR <input id="wgSar" type="number" value="100" min="0" style="width:120px"></label>' +
        '<div id="wgOut" class="wg-big" style="margin-top:8px">' + (100 * rate).toFixed(2) + ' ' + cur + '</div>' +
        '<small class="muted">أسعار من open.er-api.com (مرجع تقريبي، ليست أسعار صرف البنك).</small>' +
        '');
      setTimeout(() => { const el = document.getElementById('wgSar'); if (el) el.oninput = () => { document.getElementById('wgOut').textContent = ((+el.value || 0) * rate).toFixed(2) + ' ' + cur; }; }, 0);
    } catch (e) { modal('تحويل العملة', '<div class="notice">تعذّر تحميل أسعار الصرف.</div>'); }
  };

  window.placeWidgetsRow = async function () {
    document.querySelectorAll('.wg-wrap').forEach(n => n.remove());
    const main = document.getElementById('main'); if (!main) return;
    const wrap = document.createElement('div'); wrap.className = 'wg-wrap';
    wrap.innerHTML = '<div class="wg-grid"><div class="wg-tile wg-busy">…</div><div class="wg-tile wg-busy">…</div></div>';
    main.appendChild(wrap);
    const l = await getLoc();
    const [p, c] = await Promise.all([prayerTile(l), currencyTile()]);
    if (!wrap.isConnected) return;
    wrap.innerHTML = '<div class="wg-grid">' + p + c + '</div>';
  };
  const st = document.createElement('style');
  st.textContent = '.wg-wrap{margin:14px 0}.wg-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}' +
    '.wg-tile{aspect-ratio:1/1;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;border-radius:18px;border:1px solid #ffffff1f;background:#ffffff0d;color:inherit;font:inherit;text-align:center;padding:10px;cursor:pointer;overflow:hidden}' +
    '.wg-tile small{font-size:10px;opacity:.7}.wg-tile b{font-size:14px}.wg-big{font-size:17px;font-weight:700;direction:ltr}.wg-q{font-size:10px}' +
    '.wg-row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #ffffff14}.wg-busy{opacity:.4}';
  document.head.appendChild(st);
})();
