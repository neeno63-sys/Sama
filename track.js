/* CrewPulse — live flight tracker. Loaded after portal.js.
   Data: free public ADS-B feeds (adsb.lol / airplanes.live / adsb.fi) + adsbdb for the route.
   The server proxies them at /api/track (no CORS issues, cached); on a static host the browser calls them directly. */
(function () {
  'use strict';
  const T = (en, ar) => (typeof isEN === 'function' && isEN() ? en : ar);
  const RK = 'crewpulse-track-recent';
  const TR = window.TR = { q: '', res: null, busy: false, err: '', timer: null, from: '' };

  /* ---------- airports: lat, lon (used for distance / ETA when the route comes from the roster) ---------- */
  const AP = {
    JED: [21.6796, 39.1565], RUH: [24.9576, 46.6988], DMM: [26.4712, 49.7979], MED: [24.5534, 39.7051], ELQ: [26.3028, 43.774], TIF: [21.4834, 40.5443],
    CAI: [30.1219, 31.4056], IST: [41.2753, 28.7519], SAW: [40.8986, 29.3092], DXB: [25.2528, 55.3644], AUH: [24.433, 54.6511], DOH: [25.2731, 51.608],
    BAH: [26.2708, 50.6336], KWI: [29.2266, 47.9689], MCT: [23.5933, 58.2844], AMM: [31.7226, 35.9932], BEY: [33.8209, 35.4884], CMN: [33.3675, -7.5898],
    ATH: [37.9364, 23.9445], FRA: [50.0379, 8.5622], LHR: [51.47, -0.4543], CDG: [49.0097, 2.5479], DEL: [28.5562, 77.1], BOM: [19.0896, 72.8656],
    KUL: [2.7456, 101.7099], CGK: [-6.1256, 106.6559], BKK: [13.69, 100.7501], HKT: [8.1132, 98.3169], MNL: [14.5086, 121.0194], CAN: [23.3924, 113.2988],
    PEK: [40.0801, 116.5846], PVG: [31.1443, 121.8083], NRT: [35.772, 140.3929], ICN: [37.4602, 126.4407], SIN: [1.3644, 103.9915], KHI: [24.9065, 67.1608],
    ISB: [33.5605, 72.8495], LHE: [31.5216, 74.4036], DAC: [23.8433, 90.3978], TUN: [36.851, 10.2272], ALG: [36.691, 3.2154], ADD: [8.9779, 38.7993],
    NBO: [-1.3192, 36.9278], JNB: [-26.1392, 28.246], JFK: [40.6413, -73.7781], FCO: [41.8003, 12.2389],
    GIZ: [16.9011, 42.5858], AHB: [18.2404, 42.6566], TUU: [28.3654, 36.6189], YNB: [24.1442, 38.0634], HAS: [27.4379, 41.6863], AJF: [29.7851, 40.1], EAM: [17.6114, 44.4192], HOF: [25.2853, 49.4852],
    ULH: [26.4834, 38.117], BHH: [19.9844, 42.6209], RAE: [30.9066, 41.1382], EJH: [26.1986, 36.4764], AQI: [28.3352, 46.1251], URY: [31.4117, 37.2795], TUI: [31.6927, 38.7312], DWD: [24.4499, 44.1212],
    HYD: [17.2403, 78.4294], BLR: [13.1986, 77.7066], MAA: [12.9941, 80.1709], COK: [10.152, 76.4019], CCJ: [11.1368, 75.9553], LKO: [26.7606, 80.8893], TRV: [8.4821, 76.92], AMD: [23.0772, 72.6347], CCU: [22.6547, 88.4467],
    VIE: [48.1103, 16.5697], MUC: [48.3538, 11.7861], GVA: [46.2381, 6.1089], ZRH: [47.4647, 8.5492], MAN: [53.3537, -2.275], MXP: [45.6306, 8.7281], NCE: [43.6584, 7.2159], MAD: [40.4983, -3.5676], BCN: [41.2974, 2.0833],
    ESB: [40.1281, 32.9951], HBE: [30.9177, 29.6964], SSH: [27.9773, 34.395], HRG: [27.1783, 33.7994], LXR: [25.671, 32.7066], CMB: [7.1808, 79.8841], MLE: [4.1918, 73.529], KTM: [27.6966, 85.3591],
    PEW: [33.9939, 71.5146], MUX: [30.2032, 71.4191], SKT: [32.5356, 74.3639], KRT: [15.5895, 32.5532], TAS: [41.2579, 69.2812], ALA: [43.3521, 77.0405], GYD: [40.4675, 50.0467], TBS: [41.6692, 44.9547],
    IAD: [38.9531, -77.4565], LAX: [33.9416, -118.4085], YYZ: [43.6777, -79.6248], LOS: [6.5774, 3.3215], DKR: [14.67, -17.073], KAN: [12.0476, 8.5246]
  };
  const TZ = { ELQ: 'Asia/Riyadh', TIF: 'Asia/Riyadh', SAW: 'Europe/Istanbul', AUH: 'Asia/Dubai', DOH: 'Asia/Qatar', BAH: 'Asia/Bahrain', KWI: 'Asia/Kuwait', MCT: 'Asia/Muscat', AMM: 'Asia/Amman', BEY: 'Asia/Beirut', CMN: 'Africa/Casablanca', FRA: 'Europe/Berlin', DEL: 'Asia/Kolkata', BOM: 'Asia/Kolkata', HKT: 'Asia/Bangkok', PEK: 'Asia/Shanghai', PVG: 'Asia/Shanghai', NRT: 'Asia/Tokyo', ICN: 'Asia/Seoul', SIN: 'Asia/Singapore', KHI: 'Asia/Karachi', ISB: 'Asia/Karachi', LHE: 'Asia/Karachi', DAC: 'Asia/Dhaka', TUN: 'Africa/Tunis', ALG: 'Africa/Algiers', ADD: 'Africa/Addis_Ababa', NBO: 'Africa/Nairobi', JNB: 'Africa/Johannesburg',
    HYD: 'Asia/Kolkata', BLR: 'Asia/Kolkata', MAA: 'Asia/Kolkata', COK: 'Asia/Kolkata', CCJ: 'Asia/Kolkata', TRV: 'Asia/Kolkata', LKO: 'Asia/Kolkata', AMD: 'Asia/Kolkata', CCU: 'Asia/Kolkata',
    VIE: 'Europe/Vienna', MUC: 'Europe/Berlin', GVA: 'Europe/Zurich', ZRH: 'Europe/Zurich', MAN: 'Europe/London', MXP: 'Europe/Rome', NCE: 'Europe/Paris', MAD: 'Europe/Madrid', BCN: 'Europe/Madrid', SJJ: 'Europe/Sarajevo',
    ESB: 'Europe/Istanbul', ADB: 'Europe/Istanbul', AYT: 'Europe/Istanbul', TZX: 'Europe/Istanbul', IAD: 'America/New_York', LAX: 'America/Los_Angeles', YYZ: 'America/Toronto',
    CMB: 'Asia/Colombo', MLE: 'Indian/Maldives', KTM: 'Asia/Kathmandu', PEW: 'Asia/Karachi', MUX: 'Asia/Karachi', SKT: 'Asia/Karachi', KBL: 'Asia/Kabul', TAS: 'Asia/Tashkent', ALA: 'Asia/Almaty', GYD: 'Asia/Baku', TBS: 'Asia/Tbilisi',
    KRT: 'Africa/Khartoum', PZU: 'Africa/Khartoum', HBE: 'Africa/Cairo', SSH: 'Africa/Cairo', HRG: 'Africa/Cairo', LXR: 'Africa/Cairo', SPX: 'Africa/Cairo', RBA: 'Africa/Casablanca', LOS: 'Africa/Lagos', KAN: 'Africa/Lagos', DKR: 'Africa/Dakar',
    GIZ: 'Asia/Riyadh', AHB: 'Asia/Riyadh', TUU: 'Asia/Riyadh', YNB: 'Asia/Riyadh', ABT: 'Asia/Riyadh', HAS: 'Asia/Riyadh', EAM: 'Asia/Riyadh', AJF: 'Asia/Riyadh', BHH: 'Asia/Riyadh', DWD: 'Asia/Riyadh', RAE: 'Asia/Riyadh',
    URY: 'Asia/Riyadh', TUI: 'Asia/Riyadh', ULH: 'Asia/Riyadh', AQI: 'Asia/Riyadh', HOF: 'Asia/Riyadh', RSI: 'Asia/Riyadh', NUM: 'Asia/Riyadh', EJH: 'Asia/Riyadh', RBA: 'Africa/Casablanca' };
  const tzOf = window.tzOf = c => ((typeof airport !== 'undefined' ? airport : {})[c] || [])[1] || TZ[c] || '';
  window.AP_COORDS = AP;
  /* airline IATA prefix -> ICAO callsign prefix */
  const AIRLINE = { SV: 'SVA', XY: 'KNE', F3: 'FAD', EK: 'UAE', QR: 'QTR', MS: 'MSR', TK: 'THY', BA: 'BAW', EY: 'ETD', GF: 'GFA', WY: 'OMA', KU: 'KAC', RJ: 'RJA', AI: 'AIC', PK: 'PIA', LH: 'DLH', AF: 'AFR' };

  /* ---------- helpers ---------- */
  const rad = x => x * Math.PI / 180, deg = x => x * 180 / Math.PI;
  function nm(a, b) { // haversine, nautical miles
    const dLa = rad(b[0] - a[0]), dLo = rad(b[1] - a[1]);
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLo / 2) ** 2;
    return 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function gcPoints(a, b, n) { // great-circle interpolation
    const A = [rad(a[0]), rad(a[1])], B = [rad(b[0]), rad(b[1])];
    const d = 2 * Math.asin(Math.sqrt(Math.sin((A[0] - B[0]) / 2) ** 2 + Math.cos(A[0]) * Math.cos(B[0]) * Math.sin((A[1] - B[1]) / 2) ** 2));
    if (!d) return [a, b];
    const out = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n, s1 = Math.sin((1 - f) * d) / Math.sin(d), s2 = Math.sin(f * d) / Math.sin(d);
      const x = s1 * Math.cos(A[0]) * Math.cos(A[1]) + s2 * Math.cos(B[0]) * Math.cos(B[1]);
      const y = s1 * Math.cos(A[0]) * Math.sin(A[1]) + s2 * Math.cos(B[0]) * Math.sin(B[1]);
      const z = s1 * Math.sin(A[0]) + s2 * Math.sin(B[0]);
      out.push([deg(Math.atan2(z, Math.hypot(x, y))), deg(Math.atan2(y, x))]);
    }
    return out;
  }
  const dur = min => { min = Math.max(0, Math.round(min)); const h = Math.floor(min / 60), m = min % 60; return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + 'm'; };
  const fmtT = (ms, tz) => { try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz || 'UTC' }).format(new Date(ms)); } catch (e) { return '--:--'; } };
  const num = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });

  /* ---------- query -> lookup kind ---------- */
  function parse(raw) {
    const q = String(raw || '').toUpperCase().replace(/\s+/g, '').trim();
    if (!/^[A-Z0-9-]{2,10}$/.test(q)) return null;
    let m = q.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);
    if (m && AIRLINE[m[1]]) return { kind: 'callsign', value: AIRLINE[m[1]] + m[2], label: q };
    if (/^[A-Z]{3}\d{1,4}[A-Z]?$/.test(q)) return { kind: 'callsign', value: q, label: q };
    if (/^HZ[A-Z0-9]{3,4}$/.test(q)) return { kind: 'reg', value: 'HZ-' + q.slice(2), label: 'HZ-' + q.slice(2) };
    return { kind: 'reg', value: q, label: q };
  }

  const callsignOf = no => { const q = parse(no); return q && q.kind === 'callsign' ? q.value : ''; };
  const regOf = d => { const m = String((d && d.aircraft) || '').toUpperCase().replace(/\s+/g, '').match(/^HZ-?([A-Z0-9]{3,4})$/); return m ? 'HZ-' + m[1] : ''; };

  /* ---------- fetching ---------- */
  const PROVIDERS = [
    ['https://api.adsb.lol/v2/', { callsign: 'callsign/', reg: 'reg/' }],
    ['https://api.airplanes.live/v2/', { callsign: 'callsign/', reg: 'reg/' }],
    ['https://opendata.adsb.fi/api/v2/', { callsign: 'callsign/', reg: 'registration/' }]
  ];
  async function getJSON(url, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 5000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  async function direct(p, onlyPhoneFeed) {
    let ac = null, err = '';
    for (const [base, paths] of (onlyPhoneFeed ? PROVIDERS.filter(x => /airplanes/.test(x[0])) : PROVIDERS)) {
      try { const j = await getJSON(base + paths[p.kind] + encodeURIComponent(p.value)); const list = (j.ac || j.aircraft || []).filter(a => a.lat != null || a.alt_baro === 'ground'); if (ac === null) ac = []; if (list.length) { ac = list; break; } } catch (e) { err = e.message; }
    }
    if (ac === null) throw Error(err || 'no data');
    let route = null;
    const cs = p.kind === 'callsign' ? p.value : ((ac[0] && ac[0].flight) || '').trim();
    if (cs) { try { const j = await getJSON('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(cs), 6000); route = j.response && j.response.flightroute || null; } catch (e) {} }
    return { ac, route };
  }
  async function fetchLive(p) {
    let srv = null;
    try { const r = await fetch('/api/track?q=' + encodeURIComponent(p.label)); if (r.ok) { const j = await r.json(); if (j && Array.isArray(j.ac)) srv = j; } } catch (e) {}
    if (srv && (srv.ac.length || srv.mock)) return srv;
    try { const d = await direct(p, !!srv); if (d.ac.length || !srv) return srv ? Object.assign({}, srv, { ac: d.ac, src: 'airplanes.live' }) : d; } catch (e) { if (!srv) throw e; }
    return srv;
  }

  /* ---------- roster match: find the duty for a flight number ---------- */
  function dutyFor(label) {
    if (TR.duty) return TR.duty;
    const list = (window.S && S.duties || []).filter(d => d.no && d.no.replace(/\s+/g, '').toUpperCase() === label && ['FLT', 'LAY'].includes(d.type));
    if (!list.length) return null;
    const now = Date.now();
    return list.map(d => ({ d, t: Math.abs(end(d) - now) })).sort((a, b) => a.t - b.t)[0].d;
  }

  /* ---------- build the view-model ---------- */
  function model(p, data) {
    const duty = dutyFor(p.label);
    const ac = (data.ac || [])[0] || null, r = data.route;
    let o = null, d = null, oc = '', dc = '';
    if (r && r.origin && r.destination) {
      oc = r.origin.iata_code; dc = r.destination.iata_code;
      o = [r.origin.latitude, r.origin.longitude]; d = [r.destination.latitude, r.destination.longitude];
    } else if (data.fa && data.fa.origin && data.fa.dest && AP[data.fa.origin] && AP[data.fa.dest]) {
      oc = data.fa.origin; dc = data.fa.dest; o = AP[oc]; d = AP[dc];
    } else if (duty && (p.kind === 'callsign' || (ac && callsignOf(duty.no) === (ac.flight || '').trim()))) {
      oc = duty.origin; dc = duty.dest; o = AP[oc] || null; d = AP[dc] || null;
    }
    const m = { p, ac, duty, oc, dc, o, d, mock: !!data.mock, found: !!ac, errors: data.errors || [], src: data.src || '', landed: data.landed || null };
    // No live signal but this is the user's own flight and it should be airborne now -> estimate from the schedule
    if (!ac && duty && ['FLT', 'LAY'].includes(duty.type)) {
      // use the portal's estimated / actual times when the flight is delayed (never assume it left on schedule)
      const dly = (+duty.delay || 0) * 60000, dep = departure(duty) + dly, arr = end(duty) + dly, now = Date.now(), O = AP[duty.origin], D = AP[duty.dest];
      if (now <= dep && now > dep - 12 * 3600e3) Object.assign(m, { notYet: true, etdMs: dep, delayed: dly > 0 });
      if (now > dep && now < arr && O && D) {
        const f = (now - dep) / (arr - dep), pts = gcPoints(O, D, 200), i = Math.min(199, Math.round(f * 200)), a = pts[i], b = pts[i + 1];
        const brg = (deg(Math.atan2(Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0])), Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1])))) + 360) % 360;
        const total = nm(O, D);
        Object.assign(m, { found: true, est: true, oc: duty.origin, dc: duty.dest, o: O, d: D, pos: a, call: callsignOf(duty.no) || duty.no, reg: regOf(duty), type: duty.equipment || '', ground: false, alt: 0,
          gs: Math.round(total / ((arr - dep) / 3600000)), hdg: brg, vs: 0, seen: 0, total, left: nm(a, D), prog: f, minLeft: (arr - now) / 60000, eta: arr });
      }
    }
    if (ac) {
      m.reg = ac.r || ''; m.type = ac.t || ''; m.call = (ac.flight || '').trim() || p.value;
      m.ground = ac.alt_baro === 'ground';
      m.alt = m.ground ? 0 : Math.round(+ac.alt_baro || +ac.alt_geom || 0);
      m.gs = Math.round(+ac.gs || 0); m.hdg = +(ac.track ?? ac.true_heading ?? 0); m.vs = Math.round(+ac.baro_rate || 0);
      m.pos = (ac.lat != null && ac.lon != null) ? [+ac.lat, +ac.lon] : null;
      m.seen = Math.round(+ac.seen_pos || +ac.seen || 0);
      if (m.ground && m.pos) m.at = nearestAirport(m.pos);
      if (m.pos && d && !m.ground) {
        m.left = nm(m.pos, d);
        const spd = m.gs > 150 ? m.gs : 430;
        m.eta = Date.now() + m.left / spd * 3600000;
        m.minLeft = m.left / spd * 60;
        if (o) { m.total = nm(o, d); m.prog = m.total > 0 ? Math.min(1, Math.max(0, 1 - m.left / m.total)) : 0; }
        const faEta = data.fa && data.fa.eta && Date.parse(data.fa.eta);
        if (faEta && faEta > Date.now()) { m.eta = faEta; m.minLeft = (faEta - Date.now()) / 60000; }
      }
    }
    return m;
  }

  function fr24(m) {
    const reg = m.reg || (m.p.kind === 'reg' ? m.p.value : '') || (m.duty ? regOf(m.duty) : '');
    const url = reg ? 'https://www.flightradar24.com/data/aircraft/' + reg.toLowerCase() : 'https://www.flightradar24.com/data/flights/' + String((m.duty && m.duty.no) || m.p.label).toLowerCase();
    if (TR.target === 'nxlive') return '<a class="pl-mini" href="' + url + '" target="_blank" rel="noopener">Flightradar24 ↗</a>';
    return '<a class="btn fr24" href="' + url + '" target="_blank" rel="noopener">' + T('Open in Flightradar24 ↗', 'افتح في Flightradar24 ↗') + '</a>';
  }
  function diag(m) {
    return '<div class="small muted">' + T('Checked 3 free live ADS-B feeds — this aircraft is outside their coverage right now (often over sea or remote areas).', 'بحثت في 3 مصادر ADS-B مجانية — الطائرة خارج تغطيتها الآن (غالبًا فوق البحر أو مناطق بعيدة).') +
      (m.errors && m.errors.length ? '<br><span class="ltr" style="font-size:10.5px">' + esc(m.errors.join(' · ')) + '</span>' : '') + '</div>';
  }

  function nearestAirport(pos) {
    let best = '', bd = 1e9;
    for (const c in AP) { const dd = nm(pos, AP[c]); if (dd < bd) { bd = dd; best = c; } }
    return bd < 25 ? best : '';
  }
  const cityOf = c => (window.STN && STN[c] ? STN[c][0] : '');
  // "Landed in Jeddah (JED) at 15:52 LT" — exact time only from FlightAware; otherwise the place from the live position
  function landedLine(m) {
    const L = m.landed;
    if (L && L.at) { const z = tzOf(L.at), t = L.time ? fmtT(Date.parse(L.time), z || 'UTC') : ''; return T('Landed in ', 'هبطت في ') + esc(cityOf(L.at) || L.at) + ' (' + esc(L.at) + ')' + (t ? T(' at ', ' الساعة ') + t + (z ? ' LT' : ' UTC') : '') + (L.flight ? ' · ' + esc(L.flight) : ''); }
    if (m.ground && m.at) return T('On ground in ', 'على الأرض في ') + esc(cityOf(m.at) || m.at) + ' (' + esc(m.at) + ')';
    if (m.ground) return T('On ground', 'على الأرض');
    return '';
  }

  /* ---------- SVG map (no tiles: works offline, no external requests) ---------- */
  function mapSVG(m) {
    const W = 340, H = 190, pts = [m.o, m.d, m.pos].filter(Boolean);
    if (!pts.length) return '';
    const base = (m.o || m.pos)[1], wrap = lo => { let x = lo - base; while (x > 180) x -= 360; while (x < -180) x += 360; return x; };
    const P = pts.map(p => [p[0], wrap(p[1])]);
    const mid = P.reduce((s, p) => s + p[0], 0) / P.length, k = Math.max(0.2, Math.cos(rad(mid)));
    let minX = Math.min(...P.map(p => p[1] * k)), maxX = Math.max(...P.map(p => p[1] * k)), minY = Math.min(...P.map(p => p[0])), maxY = Math.max(...P.map(p => p[0]));
    const padX = Math.max(2, (maxX - minX) * 0.18), padY = Math.max(2, (maxY - minY) * 0.25);
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;
    const sc = Math.min(W / (maxX - minX), H / (maxY - minY)), ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
    const X = lo => ox + (wrap(lo) * k - minX) * sc, Y = la => oy + (maxY - la) * sc;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="trmap" role="img" aria-label="Flight map">';
    for (let i = 1; i < 4; i++) s += '<line x1="' + (W * i / 4) + '" y1="0" x2="' + (W * i / 4) + '" y2="' + H + '" class="g"/>';
    for (let i = 1; i < 3; i++) s += '<line x1="0" y1="' + (H * i / 3) + '" x2="' + W + '" y2="' + (H * i / 3) + '" class="g"/>';
    if (m.o && m.d) {
      const path = gcPoints(m.o, m.d, 48).map(p => X(p[1]).toFixed(1) + ',' + Y(p[0]).toFixed(1));
      if (m.pos) {
        let bi = 0, bd = 1e9; gcPoints(m.o, m.d, 48).forEach((p, i) => { const dd = nm(p, m.pos); if (dd < bd) { bd = dd; bi = i; } });
        s += '<polyline points="' + path.slice(0, bi + 1).join(' ') + '" class="done"/><polyline points="' + path.slice(bi).join(' ') + '" class="todo"/>';
      } else s += '<polyline points="' + path.join(' ') + '" class="todo"/>';
    }
    [[m.o, m.oc], [m.d, m.dc]].forEach(([p, c]) => { if (p) s += '<circle cx="' + X(p[1]).toFixed(1) + '" cy="' + Y(p[0]).toFixed(1) + '" r="4.5" class="ap"/><text x="' + X(p[1]).toFixed(1) + '" y="' + (Y(p[0]) - 9).toFixed(1) + '" class="apt">' + esc(c) + '</text>'; });
    if (m.pos) s += '<g transform="translate(' + X(m.pos[1]).toFixed(1) + ' ' + Y(m.pos[0]).toFixed(1) + ') rotate(' + m.hdg.toFixed(0) + ')"><path d="M0 -13 L3 -4 L12 1 L12 4 L3 2 L2.5 9 L6 11.5 L6 13 L0 11.5 L-6 13 L-6 11.5 L-2.5 9 L-3 2 L-12 4 L-12 1 L-3 -4 Z" class="pl"/></g>';
    return s + '</svg>';
  }

  /* ---------- result view ---------- */
  function stat(k, v) { return '<div><small>' + k + '</small><b class="stat ltr" style="font-size:18px">' + v + '</b></div>'; }
  function resultHTML() {
    if (TR.compact) return compactHTML();
    const m = TR.res;
    if (TR.busy && !m) return '<div class="card muted">' + T('Searching…', 'جاري البحث…') + '</div>';
    if (TR.err) return '<div class="notice">' + esc(TR.err) + '</div>';
    if (!m) return '<div class="muted small">' + T('Enter a flight number (SV758) or a registration (HZ-AK28) to see where the aircraft is now.', 'اكتب رقم الرحلة (SV758) أو تسجيل الطائرة (HZ-AK28) لمعرفة مكان الطائرة الآن.') + '</div>';
    let h = '';
    if (m.mock) h += '<div class="notice">' + T('DEMO DATA — not a real aircraft.', 'بيانات تجريبية — ليست طائرة حقيقية.') + '</div>';
    if (!m.found) {
      if (m.landed) {
        h += '<div class="card stack"><div class="row"><b class="ltr">' + esc(m.p.label) + '</b><span class="pill OFF">' + T('LANDED', 'هبطت') + '</span></div>';
      } else {
      h += '<div class="card stack"><div class="row"><b class="ltr">' + esc(m.p.label) + '</b><span class="pill">' + T('NOT AIRBORNE / NOT FOUND', 'غير ظاهرة حاليًا') + '</span></div>' +
        '<div class="muted small">' + T('No live position for this flight right now. It may not have departed yet, may have landed, or its transponder is not covered by the free feeds.', 'ما في موقع مباشر لهذه الرحلة الحين. يمكن ما أقلعت بعد، أو وصلت، أو ما تغطيها المصادر المجانية.') + '</div>';
      }
      if (m.landed) h += '<div class="landed">✓ ' + landedLine(m) + '</div>';
      if (m.duty) h += '<div class="divider"></div><div class="row"><span class="muted">' + T('Scheduled', 'حسب الجدول') + '</span><b class="ltr">' + esc(m.duty.origin) + ' → ' + esc(m.duty.dest) + ' · ' + esc(m.duty.date) + ' · STD ' + esc(m.duty.std) + '</b></div>' +
        '<div class="row"><span class="muted">' + T('Scheduled arrival', 'الوصول المجدول') + '</span><b class="ltr">' + fmtT(end(m.duty), tzOf(m.duty.dest)) + ' LT</b></div>';
      return h + (m.landed ? '' : diag(m)) + fr24(m) + '</div>';
    }
    const status = m.est ? T('ESTIMATED', 'تقديري') : m.ground ? T('LANDED', 'هبطت') : T('IN FLIGHT', 'في الجو');
    h += '<div class="card stack"><div class="row"><div><b class="ltr" style="font-size:20px">' + esc(m.call) + '</b><div class="small muted ltr">' + esc([m.reg, m.type].filter(Boolean).join(' · ')) + '</div></div><span class="pill ' + (m.ground ? '' : 'FLT') + '">' + status + '</span></div>';
    if (m.duty && m.p.kind === 'reg' && m.call && callsignOf(m.duty.no) !== m.call) h += '<div class="notice">' + T('Your aircraft ' + esc(m.reg || m.p.label) + ' is now operating ' + esc(m.call) + ', not ' + esc(m.duty.no) + '.', 'طائرتك ' + esc(m.reg || m.p.label) + ' تشغّل الآن رحلة ' + esc(m.call) + '، وليست رحلتك ' + esc(m.duty.no) + '.') + '</div>';
    if (m.ground && landedLine(m)) h += '<div class="landed">✓ ' + landedLine(m) + '</div>';
    if (m.notYet && !m.found) h += '<div class="notice">' + (m.delayed ? T('Delayed · not departed yet. New departure ', 'متأخرة · لم تقلع بعد. الإقلاع الجديد ') : T('Not departed yet. Departure ', 'لم تقلع بعد. الإقلاع ')) + fmtT(m.etdMs, tzOf(m.duty.origin) || 'UTC') + ' LT</div>';
    if (m.est) h += '<div class="notice">' + T('No live signal right now (outside ADS-B coverage). Position and time remaining are estimated from your roster schedule.', 'لا توجد إشارة مباشرة الآن (خارج تغطية ADS-B). الموقع والوقت المتبقي تقديريان حسب جدولك.') + '</div>';
    if (m.oc || m.dc) h += '<div class="route"><span>' + esc(m.oc || '—') + '</span><span class="plane">✈</span><span>' + esc(m.dc || '—') + '</span></div>';
    if (m.prog != null) h += '<div class="trbar"><i style="width:' + Math.round(m.prog * 100) + '%"></i></div><div class="row small muted"><span>' + Math.round(m.prog * 100) + '%</span><span class="ltr">' + num(m.left) + ' nm ' + T('to go', 'متبقي') + '</span></div>';
    if (m.minLeft != null) {
      const tz = tzOf(m.dc);
      h += '<div class="grid2"><div><small>' + T('Time remaining', 'الوقت المتبقي للوصول') + '</small><b class="time ltr">' + dur(m.minLeft) + '</b></div>' +
        '<div><small>' + T('ETA', 'الوصول المتوقع') + (tz ? ' LT' : ' UTC') + '</small><b class="time ltr">' + fmtT(m.eta, tz) + '</b><div class="small muted ltr">' + fmtT(m.eta, 'Asia/Riyadh') + ' KSA</div></div></div>';
    } else if (!m.ground) h += '<div class="muted small">' + T('Destination unknown for this flight — showing position only. Add it to your roster or search by flight number to get the time remaining.', 'الوجهة غير معروفة لهذه الرحلة — أعرض الموقع فقط. أضفها لجدولك أو ابحث برقم الرحلة لمعرفة الوقت المتبقي.') + '</div>';
    h += mapSVG(m);
    h += '<div class="grid3">' + stat(T('Altitude', 'الارتفاع'), m.est ? '—' : m.ground ? 'GND' : num(m.alt) + ' ft') + stat(T('Speed', 'السرعة'), num(m.gs) + ' kt') + stat(T('Heading', 'الاتجاه'), Math.round(m.hdg) + '°') + '</div>';
    h += '<div class="small muted ltr">' + (m.est ? T('Estimated from schedule', 'تقدير حسب الجدول') : T('Updated ', 'آخر تحديث ') + (m.seen ? m.seen + 's ago' : 'now') + (m.src ? ' · ' + esc(m.src) : '')) + ' · ' + T('auto-refresh 20s', 'تحديث تلقائي كل 20 ث') + '</div>' + fr24(m) + '</div>';
    return h;
  }

  // Small plane badge: time left to landing (red if the flight is late), and where it is now
  function chipHTML(m) {
    const late = m.duty && (+m.duty.delay || 0) > 0;
    let when = '', where = '';
    if (m.ground) when = 'On ground';
    else if (m.minLeft != null) when = 'Lands in ' + '<b class="ltr" style="color:' + (late ? '#ff5c5c' : 'var(--mint)') + '">' + dur(Math.max(0, m.minLeft)) + '</b>';
    if (m.ground && m.at) where = 'at ' + esc(cityOf(m.at) || m.at) + ' (' + esc(m.at) + ')';
    else if (!m.ground && m.pos) { const c = nearestAirport(m.pos); where = c ? 'near ' + esc(c) : 'en route'; }
    const hdg = m.hdg != null ? Math.round(m.hdg) : (m.ac && m.ac.track != null ? Math.round(m.ac.track) : 0);
    return '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:rgba(76,194,255,.08);border:1px solid rgba(76,194,255,.25);margin-bottom:8px">' +
      '<span style="width:40px;height:40px;flex:0 0 40px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#4cc2ff,#8a8cff);color:#06101a">' +
        '<svg viewBox="0 0 24 24" width="22" height="22" style="transform:rotate(' + hdg + 'deg)"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg></span>' +
      '<div style="min-width:0"><div style="font-size:15px">' + when + '</div>' + (where ? '<small class="muted">' + where + '</small>' : '') + '</div>' +
      (late ? '<span class="pill" style="margin-inline-start:auto;color:#ff5c5c;border-color:#ff5c5c">' + 'Late' + '</span>' : '') +
    '</div>';
  }
  function compactHTML() {
    const m = TR.res, pill = (t, c) => '<span class="pill ' + (c || '') + '">' + t + '</span>';
    const btn = TR.target === 'nxlive' ? '<button class="pl-mini" onclick="trackRefreshHome()">⟳ Refresh</button>' : '<button class="btn primary wimp" onclick="trackOpen(\'' + esc(TR.q) + '\',\'' + esc(TR.duty ? TR.duty.id : '') + '\')">' + T('◎ Where is my plane?', '◎ وين طيارتي؟') + '</button>';
    if (TR.busy && !m) return '<div class="row"><span class="muted small">' + T('Checking live data…', 'جاري جلب البيانات المباشرة…') + '</span></div>' + btn;
    if (TR.err) return '<div class="muted small">' + esc(TR.err) + '</div>' + btn;
    if (!m) return btn;
    let h = '';
    if (!m.found) {
      const past = m.duty && end(m.duty) + (+m.duty.delay || 0) * 60000 < Date.now();
      if (m.landed) return h + '<div class="landed">✓ ' + landedLine(m) + '</div>' + btn;
      h += '<div class="row"><span class="muted small">' + (past ? T('Landed · scheduled arrival ', 'وصلت · الوصول المجدول ') + fmtT(end(m.duty), tzOf(m.duty.dest) || 'UTC') + ' LT' + (cityOf(m.duty.dest) ? ' · ' + esc(cityOf(m.duty.dest)) : '') : (m.notYet ? (m.delayed ? T('Delayed · not departed · new departure ', 'متأخرة · لم تقلع · الإقلاع ') : T('Not departed yet · departure ', 'لم تقلع بعد · الإقلاع ')) + fmtT(m.etdMs, tzOf(m.duty.origin) || 'UTC') + ' LT' : T('No live position yet', 'لا يوجد موقع مباشر حاليًا'))) + '</span>' + pill(past ? T('Landed', 'وصلت') : m.delayed ? T('Delayed', 'متأخرة') : T('Scheduled', 'مجدولة')) + '</div>';
      if (m.p.kind === 'reg' && !past) h += diag(m);
      return h + btn + (past ? '' : fr24(m));
    }
    h += chipHTML(m) + '<div class="row"><b class="ltr">' + esc(m.call) + ' <span class="muted small">' + esc([m.reg, m.type].filter(Boolean).join(' · ')) + '</span></b>' + pill(m.est ? T('Estimated', 'تقديري') : m.ground ? T('Landed', 'هبطت') : T('In flight', 'في الجو'), m.ground ? 'OFF' : 'FLT') + '</div>' + (m.ground && landedLine(m) ? '<div class="landed">✓ ' + landedLine(m) + '</div>' : '');
    if (m.duty && m.p.kind === 'reg' && m.call && callsignOf(m.duty.no) !== m.call) h += '<div class="small" style="color:var(--gold)">' + T('Your aircraft is now operating ' + esc(m.call) + (m.oc ? ' ' + esc(m.oc) + '→' + esc(m.dc) : '') + '.', 'طائرتك تشغّل الآن ' + esc(m.call) + (m.oc ? ' ' + esc(m.oc) + '→' + esc(m.dc) : '') + '.') + '</div>';
    if (m.prog != null) h += '<div class="trbar"><i style="width:' + Math.round(m.prog * 100) + '%"></i></div>';
    if (m.minLeft != null) h += '<div class="row small"><span class="muted">' + T('Remaining', 'المتبقي') + ' <b class="ltr" style="color:var(--mint)">' + dur(m.minLeft) + '</b></span><span class="muted ltr">ETA ' + fmtT(m.eta, tzOf(m.dc)) + ' LT</span></div>';
    return h + btn;
  }

  /* ---------- recent searches ---------- */
  const recent = () => { try { return JSON.parse(localStorage.getItem(RK) || '[]'); } catch (e) { return []; } };
  const remember = q => { try { localStorage.setItem(RK, JSON.stringify([q, ...recent().filter(x => x !== q)].slice(0, 5))); } catch (e) {} };

  /* ---------- screens ---------- */
  const title = () => T('Track flight', 'تتبع رحلة');
  // TR.target: where the result goes. Empty = the flight dialog; 'nxlive' = the next-flight card on Home.
  const open = () => (TR.target ? !!$(TR.target) : ($('dialog').open && !!$('trres')));
  function paint() {
    const el = $(TR.target || 'trres'); if (el) { el.innerHTML = resultHTML(); if (window.applyLang) applyLang(); }
  }
  function formHTML() {
    const rc = recent();
    return '<div class="modal stack">' +
      (TR.from ? '<button class="btn" onclick="(window.flightDetail||detail)(\'' + esc(TR.from) + '\')">← ' + T('Back to flight', 'رجوع للرحلة') + '</button>' : '') +
      '<form class="row" onsubmit="event.preventDefault();trackGo($(\'trq\').value)" style="gap:8px"><input id="trq" class="ltr" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + T('FLIGHT NUMBER OR REGISTRATION', 'رقم الرحلة أو تسجيل الطائرة') + '" value="' + esc(TR.q) + '"><button class="btn primary" type="submit" style="white-space:nowrap">' + T('Track', 'تتبع') + '</button></form>' +
      (rc.length ? '<div class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:6px"><span class="small muted">' + T('Recent:', 'الأخيرة:') + '</span>' + rc.map(x => '<button class="btn" style="min-height:34px;padding:4px 10px" onclick="trackGo(\'' + esc(x) + '\')">' + esc(x) + '</button>').join('') + '</div>' : '') +
      '<div id="trres" class="stack"></div></div>';
  }
  window.trackOpen = function (q, from) {
    TR.from = from || ''; TR.compact = false; TR.duty = from ? (S.duties || []).find(x => x.id === from) || null : null; TR.q = q || TR.q || ''; TR.res = null; TR.err = '';
    modal(title(), formHTML());
    paint();
    if (TR.q) window.trackGo(TR.q, !!TR.duty);
  };
  window.trackFlight = (no, id) => window.trackOpen(no, id);
  window.trackEmbed = function (d, compact) {
    if (!$('trres')) return;
    const reg = regOf(d), q = reg || String(d.no || '').replace(/\s+/g, '');
    TR.target = ''; TR.from = ''; TR.compact = !!compact; TR.duty = d; TR.res = null; TR.err = '';
    TR.q = q;
    if (!q) { $('trres').innerHTML = '<div class="muted small">' + T('No aircraft registration or flight number for this duty.', 'لا يوجد تسجيل طائرة أو رقم رحلة لهذه المناوبة.') + '</div>'; return; }
    window.trackGo(q, true);
  };
  window.trackRefreshHome = function () { if (TR.q) window.trackGo(TR.q, true); };
  (function () { const st = document.createElement('style'); st.textContent = '.pl-mini{display:inline-block;margin:6px 6px 0 0;padding:6px 12px;border-radius:999px!important;border:1px solid rgba(255,255,255,.22)!important;background:rgba(255,255,255,.07)!important;color:#eef6ff!important;font-size:12px;font-weight:700;text-decoration:none;cursor:pointer;box-shadow:none!important;min-height:0!important}'; document.head.appendChild(st); })();
  // Next flight on Home: live status by itself, refreshed while the card is on screen
  window.trackHome = function (d) {
    if (!d || !['FLT', 'LAY'].includes(d.type) || !$('nxlive')) return;
    const reg = regOf(d), q = reg || String(d.no || '').replace(/\s+/g, '');
    if (!q) return;
    if (TR.target === 'nxlive' && TR.q === q && TR.res) { paint(); return; }
    TR.target = 'nxlive'; TR.compact = true; TR.duty = d; TR.res = null; TR.err = ''; TR.q = q;
    window.trackGo(q, true);
  };
  const _detail = window.detail;
  if (typeof _detail === 'function') window.detail = function (id) { _detail(id); const d = (S.duties || []).find(x => x.id === id); if (d && ['FLT', 'LAY'].includes(d.type)) window.trackEmbed(d); };
  window.trackGo = async function (raw, keepDuty) {
    if (!keepDuty) TR.duty = null;
    const p = parse(raw);
    clearTimeout(TR.timer);
    if (!p) { TR.err = T('Enter a valid flight number or registration.', 'اكتب رقم رحلة أو تسجيل طائرة صحيح.'); TR.res = null; paint(); return; }
    TR.q = p.label; TR.err = ''; TR.busy = true; paint();
    const inp = $('trq'); if (inp) inp.value = p.label;
    try {
      let data = await fetchLive(p);
      if (!data.ac.length && p.kind === 'reg' && TR.duty && callsignOf(TR.duty.no)) {
        const p2 = parse(TR.duty.no);
        try { const d2 = await fetchLive(p2); if (d2.ac.length) data = d2; } catch (e) {}
      }
      TR.res = model(p, data); TR.busy = false; remember(p.label);
    } catch (e) {
      TR.busy = false; TR.res = null;
      TR.err = T('Could not reach the flight data service. Check your connection and try again.', 'تعذر الوصول لخدمة بيانات الرحلات. تأكد من الاتصال وحاول مرة ثانية.');
    }
    paint();
    if (TR.res && TR.res.found && !TR.res.ground) TR.timer = setTimeout(() => { if (open() && TR.q === p.label) window.trackGo(p.label, true); }, 20000);
  };

  /* ---------- Home card ---------- */
  window.trackCard = function () {
    const rc = recent(), nd = typeof nextDuty === 'function' ? nextDuty() : null, next = nd && nd.no && ['FLT', 'LAY'].includes(nd.type) ? nd.no.replace(/\s+/g, '') : '';
    return '<div class="card stack"><div class="row"><h2>' + T('Flight tracker', 'تتبع الرحلات') + '</h2></div>' +
      '<form class="row" onsubmit="event.preventDefault();trackOpen($(\'trhome\').value)" style="gap:8px"><input id="trhome" class="ltr" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="' + T('FLIGHT NUMBER OR REGISTRATION', 'رقم الرحلة أو تسجيل الطائرة') + '"><button class="btn primary" type="submit" style="white-space:nowrap">' + T('Track', 'تتبع') + '</button></form>' +
      '<div class="row" style="justify-content:flex-start;flex-wrap:wrap;gap:6px">' +
      (next ? '<button class="btn" style="min-height:34px;padding:4px 10px" onclick="trackOpen(\'' + esc(next) + '\')">✈ ' + T('My next: ', 'رحلتي: ') + esc(next) + '</button>' : '') +
      rc.slice(0, 3).map(x => '<button class="btn" style="min-height:34px;padding:4px 10px" onclick="trackOpen(\'' + esc(x) + '\')">' + esc(x) + '</button>').join('') + '</div></div>';
  };

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = '.landed{background:#3fbf7f17;border:1px solid #3fbf7f55;color:#5fe0a0;border-radius:12px;padding:9px 11px;font-weight:700;font-size:13.5px}.fr24{display:block;text-align:center;text-decoration:none;color:var(--text);margin-top:6px}.wimp{width:100%;background:#4f63e0;color:#fff;border-color:#4f63e0}.trmap{width:100%;height:auto;background:var(--panel2);border:1px solid var(--line);border-radius:14px}.trmap .g{stroke:var(--line);stroke-width:.6}.trmap .todo{fill:none;stroke:var(--muted);stroke-width:1.6;stroke-dasharray:4 4}.trmap .done{fill:none;stroke:var(--mint);stroke-width:2.2}.trmap .ap{fill:var(--bg);stroke:var(--text);stroke-width:1.5}.trmap .apt{fill:var(--text);font:700 10px system-ui;text-anchor:middle}.trmap .pl{fill:var(--mint);stroke:#000;stroke-width:.6}.trbar{height:7px;background:var(--panel2);border-radius:9px;overflow:hidden;border:1px solid var(--line)}.trbar i{display:block;height:100%;background:var(--mint)}';
  document.head.appendChild(st);

  /* the inline script rendered Home before this file loaded; render again so the card appears */
  try { if (typeof render === 'function') render(); } catch (e) {}
})();
