/* Station tips and reviews, shared with signed-in crew.
   Crew add restaurants, shops, transport and hotel reviews themselves (with optional photo, name or anonymous).
   Delivery and ride apps are general suggestions per country; check they work at the station. */
(function () {
  const T = (en, ar) => (typeof isEN === 'function' && isEN() ? en : ar);
  const esc4 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KIND = { hotel: T('Hotel', 'فندق'), restaurant: T('Restaurant', 'مطعم'), shop: T('Shop', 'محل'), transport: T('Transport', 'مواصلات'), delivery: T('Delivery', 'توصيل'), other: T('Other', 'أخرى') };
  // General suggestions per country (not verified per city).
  const APPS = {
    SA: { d: ['Jahez', 'HungerStation', 'Keeta'], r: ['Uber', 'Careem'] },
    ID: { d: ['GoFood', 'GrabFood', 'ShopeeFood'], r: ['Grab', 'Gojek'] },
    IN: { d: ['Zomato', 'Swiggy'], r: ['Uber', 'Ola'] },
    BD: { d: ['foodpanda', 'Pathao Food'], r: ['Pathao'] },
    PK: { d: ['foodpanda', 'Cheetay'], r: ['Careem', 'Uber'] },
    MY: { d: ['GrabFood', 'foodpanda'], r: ['Grab', 'Bolt'] },
    PH: { d: ['GrabFood', 'foodpanda'], r: ['Grab'] },
    TH: { d: ['Grab', 'LINE MAN', 'foodpanda'], r: ['Grab', 'Bolt'] },
    HK: { d: ['foodpanda', 'Deliveroo', 'Uber Eats'], r: ['Uber'] },
    CN: { d: ['Meituan', 'Ele.me'], r: ['Didi'] },
    GB: { d: ['Deliveroo', 'Uber Eats', 'Just Eat'], r: ['Uber', 'Bolt'] },
    DE: { d: ['Lieferando', 'Wolt', 'Uber Eats'], r: ['FreeNow', 'Uber'] },
    AT: { d: ['Lieferando', 'Wolt', 'Uber Eats'], r: ['Uber', 'Bolt'] },
    FR: { d: ['Uber Eats', 'Deliveroo', 'Just Eat'], r: ['Uber', 'Bolt'] },
    IT: { d: ['Deliveroo', 'Glovo', 'Just Eat'], r: ['Uber', 'FreeNow'] },
    ES: { d: ['Glovo', 'Uber Eats', 'Just Eat'], r: ['Uber', 'Cabify'] },
    NL: { d: ['Thuisbezorgd', 'Uber Eats', 'Deliveroo'], r: ['Uber', 'Bolt'] },
    CH: { d: ['Uber Eats', 'Just Eat'], r: ['Uber'] },
    US: { d: ['DoorDash', 'Uber Eats', 'Grubhub'], r: ['Uber', 'Lyft'] },
    CA: { d: ['Uber Eats', 'DoorDash'], r: ['Uber', 'Lyft'] },
    MA: { d: ['Glovo', 'Jumia Food'], r: ['Careem', 'inDrive'] },
    TN: { d: ['Glovo'], r: ['Bolt'] },
    DZ: { d: ['Yassir'], r: ['Yassir'] },
    RU: { d: ['Yandex Eda', 'Delivery Club'], r: ['Yandex Go'] }
  };
  const countryOf = code => ((window.HOTELS || {})[code] || {}).country || '';

  const st = document.createElement('style');
  st.textContent = '.pl-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.pl-chips span{font-size:12px;padding:3px 9px;border-radius:999px;background:#ffffff14}' +
    '.pl-entry{border-top:1px solid rgba(120,230,180,.12);padding:8px 0}.pl-entry .row{display:flex;justify-content:space-between;gap:8px;align-items:baseline}' +
    '.pl-kind{font-size:11px;color:#9fb6d8}.pl-stars{color:#ffc65c;letter-spacing:1px;font-size:13px}.pl-text{font-size:13px;margin:4px 0;white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.pl-entry{cursor:pointer}.pl-entry.open .pl-text{display:block;overflow:visible}.pl-entry .pl-img{width:84px;height:84px;object-fit:cover}.pl-entry.open .pl-img{width:100%;height:auto;object-fit:contain}' +
    '.pl-img{display:block;border-radius:10px;margin:6px 0}.pl-form{display:grid;gap:6px}.pl-anon{font-size:13px;display:flex;gap:6px;align-items:center}' +
    '.pl-acts{display:flex;gap:8px;margin-top:4px}';
  document.head.appendChild(st);

  window.placesBox = function (code) {
    const ap = APPS[countryOf(code)];
    const apps = ap ? '<div class="pl-apps"><div class="small muted">' + T('Delivery apps (general suggestions, check they work here)', 'تطبيقات التوصيل (اقتراحات عامة، تأكد إنها تشتغل هنا)') + '</div><div class="pl-chips">' + ap.d.map(x => '<span>' + esc4(x) + '</span>').join('') + '</div>' +
      '<div class="small muted" style="margin-top:6px">' + T('Rides', 'مواصلات') + '</div><div class="pl-chips">' + ap.r.map(x => '<span>' + esc4(x) + '</span>').join('') + '</div></div>' : '';
    const kinds = Object.keys(KIND).map(k => '<option value="' + k + '">' + esc4(KIND[k]) + '</option>').join('');
    const ratings = [1, 2, 3, 4, 5].map(n => '<option value="' + n + '">' + n + ' ★</option>').join('');
    return '<div class="card stack pl-box" data-code="' + esc4(code) + '"><h3>' + T('Tips & reviews', 'نصايح وتقييمات') + '</h3>' + apps +
      '<div class="pl-list"><small class="muted">' + T('Loading…', 'جاري التحميل…') + '</small></div>' +
      '<form class="pl-form" onsubmit="event.preventDefault();placesAdd(this)">' +
        '<select name="kind">' + kinds + '</select>' +
        '<input name="name" maxlength="80" placeholder="' + T('Name of the place', 'اسم المكان') + '">' +
        '<select name="rating"><option value="">' + T('Rating (optional)', 'التقييم (اختياري)') + '</option>' + ratings + '</select>' +
        '<textarea name="text" maxlength="600" placeholder="' + T('Your experience (optional)', 'تجربتك (اختياري)') + '"></textarea>' +
        '<label class="pl-anon"><input type="file" accept="image/*" onchange="placesPick(this)"> 📷 ' + T('Photo', 'صورة') + '</label>' +
        '<small class="pl-pick muted"></small>' +
        '<label class="pl-anon"><input type="checkbox" name="anon"> ' + T('Post anonymously', 'نشر بدون اسم') + '</label>' +
        '<button class="btn primary" type="submit">' + T('Post', 'نشر') + '</button>' +
      '</form></div>';
  };

  window.placesPick = function (inp) {
    const f = inp.files && inp.files[0], form = inp.closest('form'); if (!f || !form) return;
    const url = URL.createObjectURL(f), img = new Image(), msg = form.querySelector('.pl-pick');
    img.onload = () => {
      const k = Math.min(1, 800 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const data = cv.toDataURL('image/jpeg', 0.6); URL.revokeObjectURL(url);
      form._img = data.length <= 320000 ? data : '';
      if (msg) msg.textContent = form._img ? T('Photo ready', 'الصورة جاهزة') : T('Photo too large, pick a smaller one', 'الصورة كبيرة، اختر أصغر');
    };
    img.src = url;
  };

  window.placesAdd = async function (form) {
    const box = form.closest('.pl-box'), code = box && box.dataset.code, msg = form.querySelector('.pl-pick');
    const say = t => { if (msg) msg.textContent = t; };
    if (!(window.P && P.token)) return say(T('Connect the CAE portal to post.', 'اربط بوابة CAE عشان تنشر.'));
    const fd = new FormData(form);
    const payload = { station: code, kind: fd.get('kind'), name: fd.get('name'), text: fd.get('text'), rating: fd.get('rating') || 0, anon: !!fd.get('anon'), img: form._img || '', prn: window.myPrn ? window.myPrn() : '' };
    try {
      const r = await fetch('/api/places', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify(payload) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'error');
      form.reset(); form._img = ''; say(T('Posted', 'تم النشر'));
      window.placesLoad(box);
    } catch (e) { say(e.message); }
  };

  async function loadImg(im, code) {
    try {
      const r = await fetch('/api/places/img?station=' + encodeURIComponent(code) + '&id=' + encodeURIComponent(im.dataset.id), { headers: { Authorization: 'Bearer ' + P.token } });
      if (r.ok) im.src = URL.createObjectURL(await r.blob());
    } catch (e) {}
  }

  function entryHTML(e) {
    const stars = e.rating ? '★'.repeat(e.rating) + '☆'.repeat(5 - e.rating) : '';
    const who = e.author === null ? T('Anonymous', 'مجهول') : (/^\d+$/.test(e.author || '') ? 'PRN ' + esc4(e.author) : esc4(e.author || ''));
    const d = new Date(e.t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    const act = e.canDel ? '<button class="ghost-btn" data-id="' + esc4(e.id) + '" onclick="event.stopPropagation();placesDel(this)">' + T('Delete', 'حذف') + '</button>'
                       : '<button class="ghost-btn" data-id="' + esc4(e.id) + '" onclick="event.stopPropagation();placesReport(this)">' + T('Report', 'إبلاغ') + '</button>';
    return '<div class="pl-entry" onclick="this.classList.toggle(\'open\')"><div class="row"><b>' + esc4(e.name) + '</b><span class="pl-kind">' + esc4(KIND[e.kind] || e.kind) + '</span></div>' +
      (stars ? '<div class="pl-stars">' + stars + '</div>' : '') +
      (e.text ? '<div class="pl-text">' + esc4(e.text) + '</div>' : '') +
      (e.img ? '<img class="pl-img" alt="" data-id="' + esc4(e.id) + '">' : '') +
      '<small class="muted">' + who + ' · ' + d + '</small><div class="pl-acts">' + act + '</div></div>';
  }

  window.placesLoad = async function (box) {
    if (!box) return;
    const list = box.querySelector('.pl-list'), code = box.dataset.code;
    if (!(window.P && P.token)) { list.innerHTML = '<small class="muted">' + T('Connect the CAE portal to see tips.', 'اربط بوابة CAE عشان تشوف النصايح.') + '</small>'; return; }
    try {
      const r = await fetch('/api/places?station=' + encodeURIComponent(code), { headers: { Authorization: 'Bearer ' + P.token } });
      const j = await r.json();
      list.innerHTML = (j.entries || []).length ? j.entries.map(entryHTML).join('') : '<small class="muted">' + T('No tips yet. Be the first.', 'ما فيه نصايح بعد. كن أول واحد.') + '</small>';
      list.querySelectorAll('img.pl-img').forEach(im => loadImg(im, code));
    } catch (e) { list.innerHTML = '<small class="muted">' + T('Could not load tips.', 'ما قدرت أحمّل النصايح.') + '</small>'; }
  };

  window.placesDel = async function (btn) {
    const box = btn.closest('.pl-box'); if (!box || !(window.P && P.token)) return;
    if (!confirm(T('Delete this tip?', 'تحذف هذا؟'))) return;
    await fetch('/api/places/delete', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify({ station: box.dataset.code, id: btn.dataset.id }) });
    window.placesLoad(box);
  };

  window.placesReport = async function (btn) {
    const box = btn.closest('.pl-box'); if (!box || !(window.P && P.token)) return;
    await fetch('/api/places/report', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify({ station: box.dataset.code, id: btn.dataset.id }) });
    btn.textContent = T('Reported', 'تم الإبلاغ'); btn.disabled = true;
  };
})();
