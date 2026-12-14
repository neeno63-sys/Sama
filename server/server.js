'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const adapter = require('./adapter');

const PORT = +process.env.PORT || 8080;
const POLL_MS = Math.max(1, +process.env.POLL_MIN || 5) * 60000;
const ROOT = path.join(__dirname, '..');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });

/* ---------- encryption at rest (AES-256-GCM) ---------- */
function loadKey() {
  if (process.env.CREWPULSE_KEY) {
    const k = Buffer.from(process.env.CREWPULSE_KEY, 'hex');
    if (k.length !== 32) throw Error('CREWPULSE_KEY must be 64 hex characters');
    return k;
  }
  const f = path.join(DATA, '.key');
  if (fs.existsSync(f)) return Buffer.from(fs.readFileSync(f, 'utf8').trim(), 'hex');
  const k = crypto.randomBytes(32); fs.writeFileSync(f, k.toString('hex'), { mode: 0o600 }); return k;
}
const KEY = loadKey();
const enc = t => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv), b = Buffer.concat([c.update(t, 'utf8'), c.final()]); return [iv, c.getAuthTag(), b].map(x => x.toString('base64')).join('.'); };
const dec = s => { const [iv, tag, b] = s.split('.').map(x => Buffer.from(x, 'base64')), d = crypto.createDecipheriv('aes-256-gcm', KEY, iv); d.setAuthTag(tag); return Buffer.concat([d.update(b), d.final()]).toString('utf8'); };
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

/* ---------- storage ---------- */
const DBF = path.join(DATA, 'users.json');
let DB = { users: {} };
try { DB = JSON.parse(fs.readFileSync(DBF, 'utf8')); } catch (e) {}
let saveT = null;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { const t = DBF + '.tmp'; fs.writeFileSync(t, JSON.stringify(DB), { mode: 0o600 }); fs.renameSync(t, DBF); }, 200); };

/* ---------- optional web-push ---------- */
let webpush = null, VAPID = null;
try {
  webpush = require('web-push');
  const f = path.join(DATA, 'vapid.json');
  VAPID = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : (() => { const k = webpush.generateVAPIDKeys(); fs.writeFileSync(f, JSON.stringify(k), { mode: 0o600 }); return k; })();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', VAPID.publicKey, VAPID.privateKey);
} catch (e) { webpush = null; console.log('web-push not installed: background notifications disabled (npm i web-push)'); }

/* ---------- roster normalisation + diff ---------- */
const keyOf = d => [d.date, d.type, d.no, d.origin, d.dest].join('|');
const lbl = d => d.no || d.type;
const FIELDS = { report: 'Report', std: 'STD', offset: 'UTC', minutes: 'المدة', nights: 'الليالي', aircraft: 'الطائرة', hotel: 'الفندق', crew: 'الطاقم', service: 'الخدمة' };
const SHOW = new Set(['report', 'std', 'offset', 'minutes', 'nights', 'aircraft']);

function prepare(list) {
  if (!Array.isArray(list)) throw Error('بيانات الجدول غير صالحة');
  const seen = new Map();
  return list.slice(0, 5000).map(r => {
    const d = { date: String(r.date || ''), type: String(r.type || 'FLT').toUpperCase(), no: String(r.no || ''), origin: String(r.origin || ''), dest: String(r.dest || ''), report: String(r.report || '00:00'), std: String(r.std || r.report || '00:00'), offset: String(r.offset || '+03:00'), minutes: Number(r.minutes || 0), nights: Number(r.nights || 0), aircraft: String(r.aircraft || ''), equipment: String(r.equipment || ''), hotel: String(r.hotel || ''), service: String(r.service || ''), crew: String(r.crew || '') };
    const k = keyOf(d), n = seen.get(k) || 0; seen.set(k, n + 1);
    d.id = 'p' + crypto.createHash('sha1').update(k + '#' + n).digest('hex').slice(0, 16);
    return d;
  }).sort((a, b) => (a.date + a.report).localeCompare(b.date + b.report));
}
function diff(oldL, newL) {
  const o = new Map(oldL.map(d => [d.id, d])), n = new Map(newL.map(d => [d.id, d])), out = [];
  for (const [id, d] of n) {
    const p = o.get(id);
    if (!p) { out.push({ kind: 'added', id, text: `مناوبة جديدة: ${lbl(d)} · ${d.date}` }); continue; }
    const ch = Object.keys(FIELDS).filter(f => String(p[f] ?? '') !== String(d[f] ?? ''));
    if (ch.length) out.push({ kind: 'changed', id, text: `تعديل ${lbl(d)} · ${d.date}: ` + ch.map(f => SHOW.has(f) ? `${FIELDS[f]} ${p[f] || '—'} ← ${d[f] || '—'}` : `${FIELDS[f]} تغيّر`).join('، ') });
  }
  for (const [id, p] of o) if (!n.has(id)) out.push({ kind: 'removed', id, text: `أُزيلت/أُلغيت: ${lbl(p)} · ${p.date}` });
  return out;
}

/* ---------- sync ---------- */
async function sendPush(u, payload) {
  if (!webpush || !u.push?.length) return;
  for (const sub of [...u.push]) {
    try { await webpush.sendNotification(sub, JSON.stringify(payload)); }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) u.push = u.push.filter(s => s.endpoint !== sub.endpoint); }
  }
}
async function notifyPush(u, changes) {
  const body = changes.length === 1 ? changes[0].text : `${changes.length} تغييرات جديدة في جدولك`;
  await sendPush(u, { title: 'CrewPulse · تحديث الجدول', body });
}

/* ---------- automatic duty alerts (server-side, per flight, no user action) ---------- */
const ALERTS = [
  ['ready', 180, 'Get ready · جهّز نفسك (قبل 3 ساعات)'],
  ['checkin', 60, 'افتح التشيك إن الآن (قبل ساعة)'],
  ['checkin10', 10, 'تذكير التشيك إن (قبل 10 دقايق)'],
  ['brief', 0, 'Briefing started · بدأ البريفنق'],
];
const reportMs = d => Date.parse(`${d.date}T${d.report}:00${d.offset || '+03:00'}`);
async function alertsTick() {
  if (!webpush) return;
  const now = Date.now();
  for (const u of Object.values(DB.users)) {
    if (!u.push?.length || !Array.isArray(u.roster)) continue;
    u.sent = u.sent || {};
    for (const d of u.roster) {
      if (['OFF', 'LEAVE'].includes(d.type)) continue;
      const r = reportMs(d);
      if (!Number.isFinite(r) || r < now - 3600e3) continue;
      for (const [k, m, title] of ALERTS) {
        const t = r - m * 60000, key = d.id + '|' + k;
        // fire once, within 5 minutes after the due time (so a restart does not replay old alerts)
        if (now >= t && now - t < 5 * 60000 && !u.sent[key]) {
          u.sent[key] = now;
          await sendPush(u, { title: 'CrewPulse · ' + title, body: `${d.no || d.type} · ${d.origin}→${d.dest} · Report ${d.report}`, tag: key });
        }
      }
    }
    for (const k of Object.keys(u.sent)) if (now - u.sent[k] > 3 * 86400e3) delete u.sent[k];
  }
  save();
}
setInterval(() => alertsTick().catch(e => console.log('[alerts] error:', e.message)), 30000).unref?.();
async function syncUser(id) {
  const u = DB.users[id]; if (!u || u.busy) return;
  u.busy = true;
  try {
    const raw = await adapter.fetchRoster({ username: dec(u.u), password: dec(u.p) });
    const roster = prepare(raw), first = !u.synced;
    const changes = first ? [] : diff(u.roster, roster);
    if (raw.profileName) u.name = raw.profileName;
    u.roster = roster; u.synced = true; u.lastSync = Date.now(); u.lastError = ''; u.authFailed = false;
    { const t = {}; roster.forEach(r => { t[r.type] = (t[r.type] || 0) + 1; }); console.log(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }), '[sync] ok: ' + roster.length + ' rows', JSON.stringify(t), first ? '(first sync)' : '', changes.length ? changes.length + ' changes' : 'no changes'); }
    if (changes.length) {
      const ts = Date.now();
      u.changes = [...changes.map(c => ({ ...c, ts })), ...(u.changes || [])].slice(0, 100);
      u.seq = (u.seq || 0) + 1;
      notifyPush(u, changes);
    } else if (first) u.seq = (u.seq || 0) + 1;
  } catch (e) {
    console.log(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }), '[sync] FAILED:', e.code || '', e.message);
    u.lastError = e.code === 'AUTH' ? 'بيانات الدخول لم تعد صحيحة. أعد إدخالها (تم إيقاف المزامنة لحماية حسابك من القفل).' : e.code === 'MFA' ? 'البوابة تطلب تحقق إضافي (MFA) وهذا غير مدعوم.' : (e.message || 'فشل غير معروف');
    if (e.code === 'AUTH' || e.code === 'MFA') u.authFailed = true;
  } finally { u.busy = false; save(); }
}
setInterval(async () => {
  for (const id of Object.keys(DB.users)) {
    if (DB.users[id].authFailed) continue;
    await syncUser(id); await new Promise(r => setTimeout(r, 1000 + Math.random() * 2000));
  }
}, POLL_MS).unref?.();

/* ---------- http ---------- */
const hits = new Map();
const limited = ip => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 15 * 60000); a.push(now); hits.set(ip, a); return a.length > 10; };
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise((ok, no) => { let b = ''; req.on('data', c => { b += c; if (b.length > 20000) { no(Error('too large')); req.destroy(); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { no(Error('bad json')); } }); });
function authed(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer /, ''), [id, rnd] = t.split('.');
  const u = id && DB.users[id];
  return u && rnd && (u.tokens || []).includes(sha(rnd)) ? { id, u } : null;
}
const view = (u, seq) => ({ ok: true, seq: u.seq || 0, lastSync: u.lastSync || null, lastError: u.lastError || '', authFailed: !!u.authFailed, user: dec(u.u), name: u.name || '', mode: adapter.mode, changes: (u.changes || []).slice(0, 30), ...(+seq === (u.seq || 0) && u.synced ? { notModified: true } : { roster: u.roster || [] }) });

/* ---------- live flight tracking proxy (free public ADS-B feeds; no key, no login needed) ---------- */
const TRACK_MOCK = /^(1|true|mock)$/i.test((process.env.TRACK_MODE || '').trim());
const TRACK_SRC = [['https://api.adsb.lol/v2/', 'callsign/', 'reg/'], ['https://api.airplanes.live/v2/', 'callsign/', 'reg/']];
const AIRLINE = { SV: 'SVA', XY: 'KNE', F3: 'FAD', EK: 'UAE', QR: 'QTR', MS: 'MSR', TK: 'THY', BA: 'BAW', EY: 'ETD', GF: 'GFA', WY: 'OMA', KU: 'KAC', RJ: 'RJA', AI: 'AIC', PK: 'PIA', LH: 'DLH', AF: 'AFR' };
const trackCache = new Map(), trackHits = new Map();
function trackParse(raw) {
  const q = String(raw || '').toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9-]{2,10}$/.test(q)) return null;
  let m = q.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);
  if (m && AIRLINE[m[1]]) return { kind: 'callsign', value: AIRLINE[m[1]] + m[2] };
  if (/^[A-Z]{3}\d{1,4}[A-Z]?$/.test(q)) return { kind: 'callsign', value: q };
  if (/^HZ[A-Z0-9]{3,4}$/.test(q)) return { kind: 'reg', value: 'HZ-' + q.slice(2) };
  return { kind: 'reg', value: q };
}
async function fetchJ(url, ms) { const r = await fetch(url, { signal: AbortSignal.timeout(ms || 8000), headers: { 'User-Agent': 'CrewPulse/1.0' } }); if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }
function mockTrack(p) { // demo aircraft 40% of the way JED -> DEL, only when TRACK_MODE=mock
  const o = [21.6796, 39.1565], d = [28.5562, 77.1], f = 0.4;
  return { mock: true, ac: [{ hex: 'DEMO01', flight: p.kind === 'callsign' ? p.value : 'SVA758', r: p.kind === 'reg' ? p.value : 'HZ-DEMO', t: 'B77W', lat: o[0] + (d[0] - o[0]) * f + 2.5, lon: o[1] + (d[1] - o[1]) * f, alt_baro: 37000, gs: 485, track: 62, baro_rate: 0, seen_pos: 3 }],
    route: { origin: { iata_code: 'JED', latitude: o[0], longitude: o[1] }, destination: { iata_code: 'DEL', latitude: d[0], longitude: d[1] } } };
}
async function trackApi(req, res, url, ip) {
  const p = trackParse(url.searchParams.get('q'));
  if (!p) return send(res, 400, { error: 'رقم رحلة غير صالح' });
  const now = Date.now(), h = (trackHits.get(ip) || []).filter(t => now - t < 60000);
  if (h.length >= 40) return send(res, 429, { error: 'طلبات كثيرة، انتظر دقيقة' });
  h.push(now); trackHits.set(ip, h);
  if (TRACK_MOCK) return send(res, 200, mockTrack(p));
  const key = p.kind + p.value, c = trackCache.get(key);
  if (c && now - c.t < 15000) return send(res, 200, c.v);
  let ac = null;
  for (const [base, cs, rg] of TRACK_SRC) {
    try { const j = await fetchJ(base + (p.kind === 'callsign' ? cs : rg) + encodeURIComponent(p.value)); ac = (j.ac || []).filter(a => a.lat != null || a.alt_baro === 'ground'); break; } catch (e) { console.log('[track]', base, e.message); }
  }
  if (ac === null) return send(res, 502, { error: 'تعذر الوصول لمصدر بيانات الرحلات' });
  let route = null;
  if (p.kind === 'callsign') { try { const j = await fetchJ('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(p.value), 6000); route = j.response && j.response.flightroute || null; } catch (e) {} }
  const v = { ac, route }; trackCache.set(key, { t: now, v });
  if (trackCache.size > 300) trackCache.delete(trackCache.keys().next().value);
  return send(res, 200, v);
}

async function api(req, res, url) {
  const ip = (process.env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress;
  if (url.pathname === '/api/track' && req.method === 'GET') return trackApi(req, res, url, ip);
  if (url.pathname === '/api/health') return send(res, 200, { ok: true, mode: adapter.mode, push: !!webpush });
  if (url.pathname === '/api/login' && req.method === 'POST') {
    if (limited(ip)) return send(res, 429, { error: 'محاولات كثيرة، انتظر 15 دقيقة' });
    const { username, password } = await body(req);
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password || username.length > 200 || password.length > 500) return send(res, 400, { error: 'أدخل اسم المستخدم وكلمة المرور' });
    const name = username.trim(), id = sha(name.toLowerCase()).slice(0, 24);
    let raw;
    try { raw = await adapter.fetchRoster({ username: name, password }); }
    catch (e) { console.log(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }), '[login] FAILED:', e.code || '', e.message); return send(res, e.code === 'AUTH' ? 401 : 502, { error: e.code === 'AUTH' ? 'اسم المستخدم أو كلمة المرور غير صحيحة' : e.code === 'MFA' ? 'البوابة تطلب تحقق إضافي (MFA) وهذا غير مدعوم' : (e.message || 'تعذر الاتصال بالبوابة') }); }
    { const t = {}; raw.forEach(r => { t[r.type] = (t[r.type] || 0) + 1; }); console.log(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }), '[login] ok: ' + raw.length + ' rows', JSON.stringify(t)); }
    const roster = prepare(raw), rnd = crypto.randomBytes(24).toString('hex');
    const old = DB.users[id], prev = old?.roster || [];
    const changes = old?.synced ? diff(prev, roster) : [];
    DB.users[id] = { u: enc(name), p: enc(password), tokens: [...(old?.tokens || []).slice(-4), sha(rnd)], roster, synced: true, lastSync: Date.now(), lastError: '', authFailed: false, seq: (old?.seq || 0) + 1, changes: [...changes.map(c => ({ ...c, ts: Date.now() })), ...(old?.changes || [])].slice(0, 100), push: old?.push || [], name: raw.profileName || old?.name || '' };
    save();
    return send(res, 200, { token: id + '.' + rnd, ...view(DB.users[id], -1) });
  }
  const a = authed(req);
  if (!a) return send(res, 401, { error: 'غير مسجل الدخول' });
  if (url.pathname === '/api/roster' && req.method === 'GET') return send(res, 200, view(a.u, url.searchParams.get('seq')));
  if (url.pathname === '/api/sync' && req.method === 'POST') { a.u.authFailed = false; await syncUser(a.id); return send(res, 200, view(a.u, -1)); }
  if (url.pathname === '/api/push-key') return webpush ? send(res, 200, { key: VAPID.publicKey }) : send(res, 404, { error: 'الإشعارات في الخلفية غير مفعلة على السيرفر' });
  if (url.pathname === '/api/push' && req.method === 'POST') {
    const { subscription: s } = await body(req);
    if (!s?.endpoint || !s?.keys) return send(res, 400, { error: 'اشتراك غير صالح' });
    a.u.push = [...(a.u.push || []).filter(x => x.endpoint !== s.endpoint), s].slice(-5); save(); return send(res, 200, { ok: true });
  }
  if (url.pathname === '/api/logout' && req.method === 'POST') { delete DB.users[a.id]; save(); return send(res, 200, { ok: true }); }
  return send(res, 404, { error: 'not found' });
}

const STATIC = { '/': 'index.html', '/index.html': 'index.html', '/sw.js': 'sw.js', '/portal.js': 'portal.js', '/track.js': 'track.js', '/lock.js': 'lock.js', '/icon.svg': 'icon.svg', '/apple-touch-icon.png': 'apple-touch-icon.png', '/i18n.js': 'i18n.js', '/manifest.webmanifest': 'manifest.webmanifest', '/icon-192.png': 'icon-192.png', '/icon-512.png': 'icon-512.png' };
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };
http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const f = STATIC[url.pathname];
    if (!f) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': f === 'sw.js' ? 'no-cache' : 'public, max-age=300' });
    fs.createReadStream(path.join(ROOT, f)).pipe(res);
  } catch (e) { if (!res.headersSent) send(res, 500, { error: e.message || 'server error' }); }
}).listen(PORT, () => console.log(`CrewPulse on :${PORT} · portal mode: ${adapter.mode} · poll every ${POLL_MS / 60000} min`));
