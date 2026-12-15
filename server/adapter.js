'use strict';
/**
 * Portal adapter — the ONLY file that knows how the CAE crew portal works.
 *
 *   fetchRoster({username, password}) -> Promise<Array<Duty>>
 *   throw Object.assign(new Error('AUTH'), {code:'AUTH'})  on wrong credentials
 *
 * Duty = { date:'YYYY-MM-DD', type:'FLT|LAY|SBY|OFF|TRN|LEAVE', no, origin, dest,
 *          report:'HH:MM', std:'HH:MM', offset:'+03:00', minutes:Number,
 *          nights, aircraft, hotel, service, crew }
 *
 * PORTAL_MODE=mock (default)  -> fake roster stored in data/mock-roster.json (edit it to simulate a change)
 * PORTAL_MODE=live            -> liveFetch() below, which must be completed against the real portal.
 */
const fs = require('fs'), path = require('path');
// trim: Windows "set X=live && node" keeps a trailing space in the value
const MODE = String(process.env.PORTAL_MODE || 'mock').trim().toLowerCase();
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PORTAL = {
  login: 'https://communityportal.flightservices.cae.com/nextgen/auth/login',
  app: 'https://caw-sv2.crew.flightservices.cae.com',
};

/* ---------- small HTTP helper with cookie jar + manual redirects (for liveFetch) ---------- */
class Jar {
  constructor() { this.c = new Map(); }
  put(host, res) { for (const s of res.headers.getSetCookie?.() || []) { const [kv] = s.split(';'); const i = kv.indexOf('='); if (i > 0) this.c.set(host + '|' + kv.slice(0, i).trim(), kv.slice(i + 1)); } }
  header(host) { return [...this.c].filter(([k]) => k.startsWith(host + '|')).map(([k, v]) => k.split('|')[1] + '=' + v).join('; '); }
}
async function request(jar, url, opts = {}, hops = 10) {
  for (; hops > 0; hops--) {
    const u = new URL(url);
    const res = await fetch(url, { ...opts, redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 CrewPulse', Cookie: jar.header(u.host), ...opts.headers } });
    jar.put(u.host, res);
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location'), url).href; opts = { method: 'GET' }; continue; }
    return res;
  }
  throw new Error('Too many redirects');
}

/* ---------- LIVE: CAE / Flightscape community portal ----------
 * Verified from a captured HAR (14 Dec 2026):
 *   1) GET  {PORTAL}/community/ws/v1/auth/csrf-token         -> CSRF token (JWT, short-lived)
 *   2) POST {PORTAL}/community/ws/v1/auth/authenticate        -> form: username, password
 *           headers: csrf-token, cp-client=nextgen-ui, cp-client-version=2026.12.0
 *   3) GET  {CREW}/?goto (session on the crew app), then GET {CREW}/rest/batch?includeUnpublished=true
 * The roster JSON parsing (mapBatchToDuties) is still TODO: its shape was not captured.
 */
const PORTAL_HOST = 'https://communityportal.flightservices.cae.com';
const CREW_HOST = 'https://caw-sv2.crew.flightservices.cae.com';
// staffNumber -> base, built from Crew Access searchCrew (querying each base airport returns the crew based there)
const BASES = ['JED', 'RUH', 'DMM', 'MED', 'AHB', 'ELQ', 'GIZ', 'TUF'];
const BASE_MAP = { map: Object.create(null), t: 0, airports: new Set() };
// Removed: searchCrew ignores airportCode (every airport returns the same list), so a per-airport map
// marked everyone with the last airport (RUH). Base now comes only from the crew member's own fields.
// Hire date (DIV_JOIN_DT) is read from the flight crew data itself.
// DIV_JOIN_DT lives inside crewMember.crewAttributes (nested, shape varies): walk it and take the date next to that name.
const findJoin = node => {
  if (!node || typeof node !== 'object') return '';
  if (Array.isArray(node)) { for (const x of node) { const v = findJoin(x); if (v) return v; } return ''; }
  const vals = Object.values(node);
  if (vals.some(v => typeof v === 'string' && /DIV_JOIN/i.test(v))) { const d = vals.find(v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)); if (d) return d.slice(0, 10); }
  for (const [k, v] of Object.entries(node)) {
    if (/join/i.test(k) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    const r = findJoin(v); if (r) return r;
  }
  return '';
};
const joinOf = m => findJoin(m.crewAttributes) || '';
exports.joinOf = joinOf;
exports.baseOf = () => '';

const CP_HEADERS = { 'cp-client': 'nextgen-ui', 'cp-client-version': '2026.12.0', 'Accept': '*/*', 'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8' };

// One cookie store shared by both hosts (the portal and the crew app share the .cae.com session).
class Cookies {
  constructor() { this.m = new Map(); }
  absorb(res) { for (const c of res.headers.getSetCookie?.() || []) { const kv = c.split(';')[0]; const i = kv.indexOf('='); if (i > 0) this.m.set(kv.slice(0, i).trim(), kv.slice(i + 1)); } }
  header() { return [...this.m].map(([k, v]) => k + '=' + v).join('; '); }
}
async function hit(jar, url, opts = {}) {
  let res = await fetch(url, { redirect: 'manual', ...opts, headers: { 'User-Agent': 'Mozilla/5.0 CrewPulse', Cookie: jar.header(), ...CP_HEADERS, ...(opts.headers || {}) } });
  jar.absorb(res);
  for (let i = 0; i < 8 && res.status >= 300 && res.status < 400 && res.headers.get('location'); i++) {
    const next = new URL(res.headers.get('location'), url).href;
    res = await fetch(next, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 CrewPulse', Cookie: jar.header(), ...CP_HEADERS } });
    jar.absorb(res); url = next;
  }
  return res;
}
const findJwt = txt => (txt.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/) || [])[0];

// Real rank of a crew member. On deadhead/positioning lines the activity code can sit in the rank field, so skip it.
const realRank = (x, m) => { const r = String(x.actingRankCode || '').toUpperCase(); return r && !/^(TVL|DH|PAX)$/.test(r) ? r : String(m.rankCode || r || ''); };
// Crew per flight. Only rank, name, staff number and seniority are kept; passports, visas, addresses etc. are ignored.
const DIAG = []; const dlog = x => { DIAG.push(new Date().toISOString().slice(11, 19) + ' ' + x); if (DIAG.length > 80) DIAG.shift(); console.log(x); };
exports.diag = () => DIAG.slice();
const crewCache = new Map(); // activity id -> { t, text }
const notCiSeen = new Map(); // activity id + staff -> last time we saw this person NOT checked in (to detect late check-in)
// pull a time out of the check-in value if the portal gives one (ISO string, epoch number, or an object holding one)
function ciTimeOf(v) {
  const t = x => { if (typeof x === 'number' && x > 1e11) return x; if (typeof x === 'string' && /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x)) { const n = Date.parse(x); return isNaN(n) ? 0 : n; } return 0; };
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) { const n = t(v[k]); if (n) return n; } return 0; }
  return t(v);
}
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// One-time discovery: read Crew Access's own web app code and list its REST paths that mention check-in / crew status.
// Logs only URL paths (no personal data).
async function probeCheckinApi(jar) {
  if (probeCheckinApi._done) return; probeCheckinApi._done = true;
  const html = await (await hit(jar, CREW_HOST + '/')).text();
  const srcs = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map(m => new URL(m[1], CREW_HOST + '/').href).slice(0, 25);
  const found = new Set(), all = new Set(), snips = [], apiMap = new Map(), loadSn = [], scSn = [];
  for (const u of srcs) {
    try {
      const js = await (await hit(jar, u)).text();
      for (const m of js.matchAll(/["'`](\/?(?:rest|api)\/[A-Za-z0-9_\-\/{}$.:]{2,120})["'`]/g)) all.add(m[1]);
      for (const m of js.matchAll(/["'`]([A-Za-z0-9_\-\/{}$.:]*(?:check.?in|checkIn|reportStatus|signOn|crewStatus)[A-Za-z0-9_\-\/{}$.:]*)["'`]/gi)) if (m[1].length < 120) found.add(m[1]);
      // code around the crew-on-flight call and check-in URLs (shows the real request paths and params)
      // full API map of the Crew Access web app: NAME:"".concat(BASE,"/path")
      for (const m of js.matchAll(/([A-Z][A-Z0-9_]{2,60})\s*:\s*""\.concat\(\s*[\w.]+\s*,\s*"([^"]{2,120})"/g)) apiMap.set(m[1], m[2]);
      for (const m of js.matchAll(/([A-Z][A-Z0-9_]{2,60})\s*:\s*"(\/[a-z][\w\-\/:{}.]{2,120})"/g)) if (!apiMap.has(m[1])) apiMap.set(m[1], m[2]);
      // Crew Access 'Search crew': how it is called (may give each crew member's base)
      for (const re of [/SEARCH_CREW_CREWS(?!=|\s*:)/g, /SEARCH_CREW_LEGS_V5(?!=|\s*:)/g]) { let n = 0; for (const m of js.matchAll(re)) { if (n++ >= 2 || scSn.length >= 4) break; scSn.push(js.slice(Math.max(0, m.index - 80), m.index + 420).replace(/\s+/g, ' ')); } }
      // Crew Access has a /load-data page: find how it asks for loads
      for (const re of [/LOAD_DATA(?!=)/g, /loadData|seatLoad|paxLoad|bookedSeats|booked:|capacity:/g]) { let n = 0; for (const m of js.matchAll(re)) { if (n++ >= 3 || loadSn.length >= 8) break; loadSn.push(js.slice(Math.max(0, m.index - 150), m.index + 250).replace(/\s+/g, ' ')); } }
      { const i = js.indexOf('URLS.GET.CREW_ON_FLIGHT'); if (0 && i > 0 && !probeCheckinApi._full) { probeCheckinApi._full = true; const chunk = js.slice(i, i + 2400).replace(/\s+/g, ' '); for (let k = 0; k < chunk.length; k += 300) dlog('[cofreq] ' + (k / 300) + ': ' + chunk.slice(k, k + 300)); } }
      for (const re of []) {
        let n = 0; for (const m of js.matchAll(re)) { if (n++ >= 4) break; snips.push(js.slice(Math.max(0, m.index - 260), m.index + 200).replace(/\s+/g, ' ')); }
      }
    } catch (e) {}
  }
  scSn.forEach((x, i) => dlog('[searchcrew] ' + i + ': ' + x));
  const ents = [...apiMap].map(([k, v]) => k + '=' + v);
  const hot = ents.filter(e => /BID|LINE|PBS|AWARD|PREF|PAIRING|TRIP|SWAP|TRADE|LEGAL|FTL|ROSTER|PERIOD|MONTH/i.test(e));
  if (0) for (let i = 0; i < hot.length && i < 120; i += 8) dlog('[api*] ' + hot.slice(i, i + 8).join(' ; '));
  const rest = ents.filter(e => !hot.includes(e));
  if (0) for (let i = 0; i < rest.length && i < 160; i += 10) dlog('[api] ' + rest.slice(i, i + 10).join(' ; '));
}
// Crew Access 'Search crew': try the likely request shapes once and log only status + field names (to find base / hire date)
async function probeSearchCrew(jar, staff) {
  if (probeSearchCrew._done || !staff) return; probeSearchCrew._done = true;
  const R = CREW_HOST + '/rest';
  const tries = [
    ['GET', R + '/searchCrew/crews?date=' + new Date().toISOString().slice(0, 10) + '&airportCode=JED&staffNumber=' + staff],
    ['GET', R + '/searchCrew/crews?date=' + new Date().toISOString().slice(0, 10) + '&airportCode=JED&searchText=' + staff],
    ['GET', R + '/searchCrew/crews?date=' + new Date().toISOString().slice(0, 10) + '&airportCode=JED'],
    ['GET', R + '/v5/search-crew/legs?date=' + new Date().toISOString().slice(0, 10) + '&departureDate=' + new Date().toISOString().slice(0, 10) + '&airportCode=JED&staffNumber=' + staff],
  ];
  const keysOf = j => { const arr = Array.isArray(j) ? j : (Object.values(j || {}).find(Array.isArray) || []); const o = arr[0] || j; const flat = (x, p) => Object.keys(x || {}).flatMap(k => x[k] && typeof x[k] === 'object' && !Array.isArray(x[k]) && p.length < 1 ? flat(x[k], p + k + '.') : [p + k + (Array.isArray(x[k]) ? '[' + (x[k][0] && typeof x[k][0] === 'object' ? Object.keys(x[k][0]).join('/') : '') + ']' : '')]); return (Array.isArray(j) ? 'array ' : 'object ') + 'rows=' + arr.length + ' fields=' + flat(o, '').join(',').slice(0, 700); };
  for (const [m, u, b] of tries) {
    try {
      const res = await hit(jar, u, m === 'POST' ? { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(b) } : { headers: { Accept: 'application/json' } });
      const t = await res.text(); let info = 'bytes=' + t.length;
      try { const j = JSON.parse(t); info += ' ' + keysOf(j); if (j.explanation || j.cause) info += ' | explanation=' + String(j.explanation || '').replace(/\d{6,}/g, 'ID').slice(0, 220) + ' | cause=' + String(j.cause || '').replace(/\d{6,}/g, 'ID').slice(0, 160); } catch (e) { info += ' text=' + t.replace(/\s+/g, ' ').slice(0, 120); }
      dlog('[searchcrew] ' + m + ' ' + u.replace(CREW_HOST, '').replace(staff, 'ID') + ' → ' + res.status + ' ' + info);
    } catch (e) { dlog('[searchcrew] ' + u + ' failed ' + e.message); }
  }
}
// Crew Access 'Search Crew by flight' (shows DIV_JOIN_DT + seniority per crew). Log status + field names + whether the join date is present; no values.
async function probeFlightSearch(jar, act) {
  probeFlightSearch._done = true;
  const fk = act.flightKey || {};
  const ymd = String(act.scheduledStartDateTimeLocal || '').slice(0, 10);
  const R = CREW_HOST + '/rest';
  const tries = [
    R + '/v5/search-crew/legs?airlineCode=' + (fk.airlineCode || 'SV') + '&flightNumber=' + fk.flightNumber + '&departureDate=' + ymd + '&departureAirportCode=' + (fk.departureAirportCode || 'JED'),
    R + '/v5/search-crew/legs?airlineCode=' + (fk.airlineCode || 'SV') + '&flightNumber=' + fk.flightNumber + '&departureDate=' + ymd,
  ];
  for (const u of tries) {
    try {
      const r = await hit(jar, u, { headers: { Accept: 'application/json' } });
      const t = await r.text();
      dlog('[fsearch] ' + u.replace(CREW_HOST, '').replace(/flightNumber=\w+/, 'flightNumber=N').replace(/departureDate=[\d-]+/, 'departureDate=D') + ' → ' + r.status + ' bytes=' + t.length + ' hasJoinDate=' + /DIV_JOIN_DT/.test(t));
      if (r.ok && t.length) { try { const j = JSON.parse(t); const arr = Array.isArray(j) ? j : (Object.values(j).find(Array.isArray) || []); dlog('[fsearch] rows=' + arr.length + ' keys=' + Object.keys(arr[0] || {}).join(',')); } catch (e) {} return; }
    } catch (e) { dlog('[fsearch] ' + e.message); }
  }
}
async function attachCrew(jar, json, me) {
  attachCrew._diag = attachCrew._diag2 = attachCrew._ciLogged = attachCrew._senLogged = false; attachCrew._d3 = 0; attachCrew._qlog = false; attachCrew._emp = false; attachCrew._jn = 0; attachCrew._jh = 0; attachCrew._jattr = new Set();
  let ok = 0, fail = 0;
  for (const act of Object.values(json.schedule.activities)) {
    if (act.activityType !== 'FLY') continue;
    const hit0 = crewCache.get(act.id);
    const soon = Math.abs(Date.parse(act.scheduledStartDateTime || 0) - Date.now()) < 12 * 3600e3;
    if (hit0 && Date.now() - hit0.t < (soon ? 2 * 60e3 : 6 * 3600e3)) { act.__crew = hit0.text; ok++; continue; }
    // report time of this duty (its CHECK-IN activity); check-in opens 60 min before it and is late after it
    const ciAct = Object.values(json.schedule.activities).find(a => a.activityType === 'CHECK' && a.activitySubType === 'IN' && a.dutyId === act.dutyId);
    const reportMs = Date.parse((ciAct && ciAct.scheduledStartDateTime) || 0) || (Date.parse(act.scheduledStartDateTime || 0) - 75 * 60e3);
    try {
      const fk = act.flightKey || {};
      const ymd = String(act.scheduledStartDateTimeLocal || '').slice(0, 10).split('-');
      const dateStr = ymd[0] + '-' + MON[Number(ymd[1]) - 1] + '-' + ymd[2];
      // same query Crew Access itself sends (arrival airport, leg sequence, operational suffix, UTC ISO times)
      const iso = t => { const d = new Date(t); return isNaN(d) ? t : d.toISOString(); };
      const qp = { arrivalAirportCode: fk.arrivalAirportCode || act.endAirportCode, legSequenceNumber: fk.legSequenceNumber, operationalSuffix: fk.operationalSuffix, scheduledDepartureTime: iso(act.scheduledStartDateTime), scheduledArrivalTime: iso(act.scheduledEndDateTime) };
      const q = '?' + Object.entries(qp).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
      if (!attachCrew._qlog) { attachCrew._qlog = true; dlog('[cofq] params=' + Object.keys(qp).filter(k => qp[k] !== undefined && qp[k] !== null && qp[k] !== '').join(',') + ' | flightKey keys=' + Object.keys(fk).join(',')); }
      const url = CREW_HOST + '/rest/crewonflight/' + fk.flightNumber + '/' + dateStr + '/' + fk.departureAirportCode + '/' + fk.airlineCode + q;
      const r = await hit(jar, url, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = JSON.parse(await r.text());
      const list = j.crewOnFlightList || [];
      if (list.length && !attachCrew._vals) { attachCrew._vals = true; const v = k => [...new Set(list.map(x => typeof x[k] === 'object' ? JSON.stringify(x[k]).slice(0, 60) : String(x[k])))].join('|'); console.log('[crew] values crewOnFlightType=' + v('crewOnFlightType') + ' crewType=' + v('crewType') + ' crewCategory=' + v('crewCategory') + ' member keys=' + Object.keys(list[0].crewMember || {}).join(',')); }
      if (Math.abs(Date.parse(act.scheduledStartDateTime || 0) - Date.now()) < 8 * 3600e3 && (attachCrew._d3 = (attachCrew._d3 || 0) + 1) <= 3) {
        const keys = new Set(); list.forEach(x => Object.keys(x).forEach(k => keys.add(k)));
        const mkeys = new Set(); list.forEach(x => Object.keys(x.crewMember || {}).forEach(k => mkeys.add(k)));
        const ca = (j.customAttributes || []).map(a => [a.key, a.label, a.type, (typeof a.value === 'string' && a.value.length <= 16) || typeof a.value === 'boolean' || typeof a.value === 'number' ? a.value : typeof a.value].join(':')).join(' ; ');
        const ib = list.find(x => x.inboundFlight); const ibShape = ib ? JSON.stringify(ib.inboundFlight, (k, v) => typeof v === 'string' && !/^[A-Z]{2,4}$/.test(v) && !/^\d{4}-\d{2}/.test(v) && !/^\d{1,5}$/.test(v) ? 's' : v).slice(0, 400) : 'none';
        const b0 = (list[0].crewMember || {}).crewBases; const bShape = JSON.stringify(b0, (k, v) => typeof v === 'string' && !/^[A-Z]{3}$/.test(v) && !/^\d{4}-\d{2}/.test(v) ? 's' : v).slice(0, 200);
        dlog('[diag3] ' + (act.flightKey || {}).flightNumber + ' dep ' + String(act.scheduledStartDateTime).slice(11, 16) + 'Z | n=' + list.length + ' | entry keys=' + [...keys].join(',') + ' | member+ ' + [...mkeys].filter(k => !Object.keys(list[0].crewMember || {}).includes(k)).join(',') + ' | custom=' + ca.slice(0, 600) + ' | bases=' + bShape + ' | inbound=' + ibShape);
      }
      if (list.length && !attachCrew._emp) {
        // hire date: look in every crew member for a filled employment / contract / function list and log its field names (no values)
        const pickK = k => { const x = list.map(e => (e.crewMember || {})[k]).find(v => Array.isArray(v) ? v.length : v && typeof v === 'object' && Object.keys(v).length); return x ? (Array.isArray(x) ? '[' + Object.keys(x[0] || {}).join('/') + ']' : '{' + Object.keys(x).join('/') + '}') : 'empty'; };
        const f = ['crewBases', 'crewTemporaryBases', 'crewEmploymentStatuses', 'crewContracts', 'crewFunctions', 'crewQualifications', 'crewTeams', 'crewFleets', 'crewAttributes'].map(k => k + '=' + pickK(k)).join(' ');
        if (!/=\[|=\{/.test(f)) {} else { attachCrew._emp = true; dlog('[hire] ' + f); }
      }
      if (list[0] && !attachCrew._diag2) { attachCrew._diag2 = true;
        const vals = k => [...new Set(list.map(x => { const v = x[k]; return v && typeof v === 'object' ? 'obj{' + Object.keys(v).join('/') + '}' : String(v); }))].join('|');
        const shape = v => Array.isArray(v) ? (v[0] && typeof v[0] === 'object' ? '[' + Object.keys(v[0]).join('/') + ']' : '[' + typeof v[0] + ']') : v && typeof v === 'object' ? '{' + Object.keys(v).join('/') + '}' : typeof v;
        const m0 = list[0].crewMember || {};
        dlog('[diag2] crewOnFlightType=' + vals('crewOnFlightType') + ' | crewType=' + vals('crewType') + ' | crewCategory=' + vals('crewCategory') + ' | act=' + vals('activityTypeCode') + ' | anc=' + (j.ancillaryCrewOnFlightList || []).length + ' other=' + (j.otherCompanyCrewOnFlightList || []).length + ' | crewBases=' + shape(m0.crewBases) + ' contracts=' + shape(m0.crewContracts) + ' employment=' + shape(m0.crewEmploymentStatuses) + ' seniorityNumber=' + typeof m0.seniorityNumber + ' custom=' + shape(j.customAttributes));
      }
      if (list[0] && !attachCrew._diag) { attachCrew._diag = true; const e0 = list[0], m0 = e0.crewMember || {}; dlog('[diag] me=' + (me ? 'yes' : 'NO') + ' | entry keys=' + Object.keys(e0).join(',') + ' | member keys=' + Object.keys(m0).join(',') + ' | top keys=' + Object.keys(j).join(',')); }
      if (list[0] && !attachCrew._logged) { attachCrew._logged = true; console.log('[crew] entry fields: ' + Object.keys(list[0]).join(',') + ' | member fields: ' + Object.keys(list[0].crewMember || {}).join(',')); }
      const text = list.map(x => {
        const m = x.crewMember || {};
        // crewBases is a list; take the entry valid today (or the last one) and its 3-letter base code
        const pickBase = arr => { if (arr && !Array.isArray(arr) && typeof arr === 'object') arr = arr.crewBases || arr.crewTemporaryBases || arr.items || Object.values(arr).find(Array.isArray); if (!Array.isArray(arr) || !arr.length) return ''; const now = Date.now();
          const cur = arr.find(b => { const st = Date.parse(b.startDate || b.validFrom || b.fromDate || 0), en = Date.parse(b.endDate || b.validTo || b.toDate || '2999-01-01'); return (isNaN(st) || st <= now) && (isNaN(en) || en >= now); }) || arr[arr.length - 1];
          if (typeof cur === 'string') return cur; const k = Object.keys(cur || {}).find(k => /code|base|station|airport/i.test(k) && /^[A-Z]{3}$/.test(String(cur[k]))); return k ? cur[k] : ''; };
        const base = m.currentCrewBase || m.baseCode || m.crewBase || pickBase(m.crewTemporaryBases) || pickBase(m.crewBases) || '';
        const hire = joinOf(m);
        attachCrew._jn++; if (hire) attachCrew._jh++; Object.keys(m.crewAttributes && typeof m.crewAttributes === 'object' ? (Array.isArray(m.crewAttributes) ? Object.fromEntries(m.crewAttributes.map(a => [a && (a.name || a.attributeName || a.code || a.key) || '', 1])) : m.crewAttributes) : {}).forEach(k => attachCrew._jattr.add(k));
        // what this person does on the flight (FLY = working, TVL/DH = positioning) and whether they checked in
        const act = String(x.activityTypeCode || x.activityType || x.crewActivityTypeCode || x.dutyCode || m.activityTypeCode || '').toUpperCase();
        // find the check-in field by name (any key on the entry or member that talks about check-in / sign-on)
        const ciKey = Object.keys(x).find(k => /check.?in|checked|sign.?on|signed|reported/i.test(k)) || Object.keys(m).find(k => /check.?in|checked|sign.?on|signed/i.test(k));
        const ciRaw = ciKey ? (ciKey in x ? x[ciKey] : m[ciKey]) : undefined;
        if (ciKey && !attachCrew._ciLogged) { attachCrew._ciLogged = true; dlog('[crew] checkin field: ' + ciKey + ' type=' + typeof ciRaw + (typeof ciRaw === 'boolean' || (typeof ciRaw === 'string' && ciRaw.length <= 20 && !/\d{4}/.test(ciRaw)) ? ' sample=' + ciRaw : '')); }
        if (!ciKey && !attachCrew._ciLogged) { attachCrew._ciLogged = true; dlog('[crew] checkin field: none found. keys=' + Object.keys(x).join(',')); }
        const ci = ciRaw === true || (ciRaw && typeof ciRaw === 'object' && Object.keys(ciRaw).length > 0) || (typeof ciRaw === 'string' && ciRaw !== '' && !/^(false|no|n|not.*|pending|none|null)$/i.test(ciRaw));
        // late = checked in after report time. Use the portal's own time if it gives one; otherwise we know it was late
        // if we saw this person still not checked in after report time and later saw them checked in.
        const key = act.id + ':' + (m.staffNumber || '');
        const now = Date.now();
        if (!ci && now > reportMs) notCiSeen.set(key, now);
        const ciAt = ci ? ciTimeOf(ciRaw) : 0;
        const late = ci && (ciAt ? ciAt > reportMs + 60e3 : (notCiSeen.get(key) || 0) > reportMs);
        // seniority date (shown in Crew Access as "30 Sep 2005 · 21y 2m")
        const senKey = Object.keys(m).find(k => /senior|dateOfJoin|joinDate|joiningDate|hireDate|hiringDate|employmentDate|dateOfHire|serviceDate/i.test(k) && /\d{4}-\d{2}-\d{2}/.test(String(m[k])));
        if (!attachCrew._senLogged) { attachCrew._senLogged = true; dlog('[crew] seniority field: ' + (senKey || 'none. member keys=' + Object.keys(m).join(','))); }
        const sen = senKey ? String(m[senKey]).match(/\d{4}-\d{2}-\d{2}/)[0] : '';
        return [realRank(x, m), [m.firstName, m.lastName].filter(Boolean).join(' '), m.staffNumber ? 'ID ' + m.staffNumber : '', base ? 'BASE ' + base : '', act ? 'ACT ' + act : '', sen ? 'SEN ' + sen : '', Number.isFinite(+m.seniorityNumber) && +m.seniorityNumber > 0 ? 'SNO ' + (+m.seniorityNumber) : '', hire ? 'HIRE ' + hire : '', ci ? (late ? 'CI LATE' : 'CI') : ''].filter(Boolean).join(' · ');
      }).join('\n');
      crewCache.set(act.id, { t: Date.now(), text });
      act.__crew = text; ok++;
    } catch (e) { fail++; }
  }
  console.log('[crew] flights with crew: ' + ok + ', failed: ' + fail);
  dlog('[join] members=' + attachCrew._jn + ' withJoinDate=' + attachCrew._jh + ' attrNames=' + [...attachCrew._jattr].slice(0, 30).join(','));
  if (!probeFlightSearch._done) { const a0 = Object.values(json.schedule.activities).find(a => a.activityType === 'FLY' && a.flightKey); if (a0) probeFlightSearch(jar, a0).catch(e => dlog('[fsearch] failed ' + e.message)); }
}

async function portalLogin(username, password) {
  const jar = new Cookies();
  // 1) CSRF token
  const tr = await hit(jar, PORTAL_HOST + '/community/ws/v1/auth/csrf-token', { headers: { Accept: 'application/json' } });
  const tok = findJwt(await tr.text());
  if (!tok) throw Object.assign(new Error('تعذر جلب رمز الأمان من البوابة'), { code: 'CONFIG' });
  // 2) Authenticate
  const body = new URLSearchParams({ username, password }).toString();
  const ar = await hit(jar, PORTAL_HOST + '/community/ws/v1/auth/authenticate', {
    method: 'POST', body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'csrf-token': tok, Origin: PORTAL_HOST, Referer: PORTAL_HOST + '/nextgen/auth/login' },
  });
  if (ar.status === 400 || ar.status === 401 || ar.status === 403) throw Object.assign(new Error('AUTH'), { code: 'AUTH' });
  if (!ar.ok) throw Object.assign(new Error('فشل تسجيل الدخول للبوابة (HTTP ' + ar.status + ')'), { code: 'CONFIG' });
  return jar;
}
async function liveFetch({ username, password }) {
  const jar = await portalLogin(username, password);
  // 3) Open the crew app once so its session cookies are set, then read the schedule
  await hit(jar, CREW_HOST + '/');
  const br = await hit(jar, CREW_HOST + '/rest/batch?includeUnpublished=true', { headers: { Accept: 'application/json' } });
  if (br.status === 401 || br.status === 403) throw Object.assign(new Error('AUTH'), { code: 'AUTH' });
  if (!br.ok) throw Object.assign(new Error('تعذر سحب الجدول (HTTP ' + br.status + ')'), { code: 'CONFIG' });
  const text = await br.text();
  let json; try { json = JSON.parse(text); } catch (e) { json = null; }
  const acts = json && json.schedule && json.schedule.activities ? Object.keys(json.schedule.activities).length : 0;
  if (!acts) {
    // Diagnostics only (no values): shows what the crew app returned to this session.
    console.log('[portal] batch returned no activities. status=' + br.status + ' jsonKeys=' + (json ? Object.keys(json).slice(0, 8).join(',') : 'NOT_JSON') + ' cookies=' + [...jar.m.keys()].join(','));
    throw Object.assign(new Error('البوابة رجعت جدول فاضي. تأكد إن حسابك فيه مناوبات، أو أرسل لي سطر [portal] اللي في نافذة السيرفر.'), { code: 'CONFIG' });
  }
  // Diagnostics (no personal values): activity types and how many rows we could map.
  const types = {};
  for (const x of Object.values(json.schedule.activities)) { const k = (x.activityType || "?") + "/" + (x.activitySubType || "?"); types[k] = (types[k] || 0) + 1; }
  // Crew Access asks for the crew list with the user's own staff number (cofStaffNumber); that is what adds checkedIn per crew member
  const sch = json.schedule || {};
  const me = String((sch.crewMember && sch.crewMember.staffNumber) || sch.staffNumber || (json.crewMember && json.crewMember.staffNumber) || json.staffNumber || (/^\d{5,}$/.test(String(username || '').trim()) ? String(username).trim() : '')).trim();
  if (0) dlog('[crew] own staff number ' + (me ? 'found' : 'NOT found') + ' (schedule keys: ' + Object.keys(sch).join(',') + ')');
  // fallback: the staff number that appears on almost every one of the user's flights is the user's own
  const meUse = me || liveFetch._me || '';
  await attachCrew(jar, json, meUse);
  if (!me) {
    const cnt = {};
    for (const a of Object.values(json.schedule.activities)) for (const m of String(a.__crew || '').matchAll(/ID (\d+)/g)) cnt[m[1]] = (cnt[m[1]] || 0) + 1;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (top && top[0] !== liveFetch._me) { liveFetch._me = top[0]; crewCache.clear(); dlog('[crew] own staff number learned from crew lists; next sync adds check-in'); }
  }
  const rows = mapBatchToDuties(json);
  console.log("[portal] activities=" + acts + " types=" + JSON.stringify(types) + " mapped=" + rows.length);
  // Diagnostics (codes only, no personal values): which fields could mark a deadhead / positioning leg
  try {
    const fly = Object.values(json.schedule.activities).filter(x => x.activityType === 'FLY');
    if (fly[0]) {
      const codeKeys = Object.keys(fly[0]).filter(k => /type|sub|code|dead|dh|pax|position|role|duty|kind|category|operat/i.test(k) && !/time|date|airport|aircraft|equipment|number/i.test(k));
      const vals = {}; fly.forEach(x => codeKeys.forEach(k => { const v = x[k]; if (v != null && typeof v !== 'object' && String(v).length <= 20) (vals[k] = vals[k] || new Set()).add(String(v)); }));
      console.log('[portal] FLY fields: ' + Object.keys(fly[0]).join(',') + ' | code values: ' + JSON.stringify(Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, [...v].slice(0, 8)]))));
    }
  } catch (e) {}
  if (!rows.length) throw Object.assign(new Error("البوابة رجعت " + acts + " نشاط لكن ما قدرنا نحولها لمناوبات. أرسل لي سطر [portal] من نافذة السيرفر."), { code: "CONFIG" });
  rows.profileName = [json.profile && json.profile.firstName, json.profile && json.profile.lastName].filter(Boolean).join(' ');
  return rows;
}

// Map the /rest/batch JSON (schedule.activities) to app Duty rows.
//   FLY  -> FLT row (one per leg); the first leg of a duty gets the CHECK-IN time as Report
//   HOTEL-> turns the leg that ends at that city into a LAY row with nights
//   NON_OP OFF/STANDBY/LEAVE -> OFF / SBY / LEAVE rows
// Actual / estimated times from the portal (field names auto-detected; Crew Access shows them as the red time with the schedule struck through)
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
function liveTimes(a) {
  const c = [];
  const scan = (o, pre, depth) => { for (const [k, v] of Object.entries(o || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && depth < 2) scan(v, pre + k + '.', depth + 1);
    else if (typeof v === 'string' && ISO.test(v)) c.push([pre + k, v]);
  } };
  scan(a, '', 0);
  const ok = k => !/scheduled|publish|creat|modif|updat|check|report|release|valid|birth|expir/i.test(k);
  const find = (dir, kinds) => { for (const kind of kinds) { const hit = c.find(([k]) => ok(k) && new RegExp(kind, 'i').test(k) && dir.test(k.split('.').pop())); if (hit) return { key: hit[0], ms: Date.parse(hit[1]), kind: /actual|off|out|on|in/i.test(kind) ? 'ACT' : 'EST' }; } return null; };
  let dep = find(/start|depart|off|out/i, ['actual', 'estimated', 'expected', 'revised', 'latest']);
  let arr = find(/end|arriv|on$|in$|landing/i, ['actual', 'estimated', 'expected', 'revised', 'latest']);
  // Crew Access keeps the current (estimated/actual) times in startTime/endTime next to scheduledStartDateTime/scheduledEndDateTime
  if (!dep && a.startTime && ISO.test(a.startTime)) dep = { key: 'startTime', ms: Date.parse(a.startTime), kind: 'EST' };
  if (!arr && a.endTime && ISO.test(a.endTime)) arr = { key: 'endTime', ms: Date.parse(a.endTime), kind: 'EST' };
  return { dep, arr, keys: c.map(([k]) => k).filter(k => !/^scheduled/i.test(k)) };
}
const hhmmAt = (ms, off) => { const m = /([+-])(\d{2}):?(\d{2})/.exec(off || '+00:00'); const o = m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0; return new Date(ms + o * 60000).toISOString().slice(11, 16); };

function mapBatchToDuties(json) {
  mapBatchToDuties._tl = false;
  const s = json && json.schedule;
  if (!s || !s.activities) throw Object.assign(new Error('رد الجدول غير متوقع من البوابة'), { code: 'CONFIG' });
  const all = Object.values(s.activities);
  dlog('[dbg] activities=' + all.length + ' canceled=' + all.filter(a => a.canceled).length + ' fly=' + all.filter(a => a.activityType === 'FLY').length + ' flyNoLocalTime=' + all.filter(a => a.activityType === 'FLY' && !a.scheduledStartDateTimeLocal).length + ' flyNoAirport=' + all.filter(a => a.activityType === 'FLY' && (!a.startAirportCode || !a.endAirportCode)).length);
  const acts = Object.values(s.activities).filter(a => !a.canceled).sort((a, b) => (a.scheduledStartDateTime || '').localeCompare(b.scheduledStartDateTime || ''));
  const loc = t => (t && t.length >= 22 ? { d: t.slice(0, 10), h: t.slice(11, 16), o: t.slice(16, 22) } : null);
  const mins = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000));
  const base = { offset: '+03:00', nights: 0, aircraft: '', hotel: '', service: '', crew: '', notes: '', alarm: true };
  const checkIn = {};
  for (const a of acts) if (a.activityType === 'CHECK' && a.activitySubType === 'IN') checkIn[a.dutyId] = a;
  const firstFly = {};
  for (const a of acts) if (a.activityType === 'FLY' && !(a.dutyId in firstFly)) firstFly[a.dutyId] = a.id;
  const rows = [];
  for (const a of acts) {
    const st = loc(a.scheduledStartDateTimeLocal);
    const en = loc(a.scheduledEndDateTimeLocal);
    if (!st) continue;
    const common = { ...base, offset: st.o, date: st.d };
    if (a.activityType === 'FLY') {
      const fk = a.flightKey || {};
      const ci = checkIn[a.dutyId];
      const report = firstFly[a.dutyId] === a.id && ci ? loc(ci.scheduledStartDateTimeLocal).h : st.h;
      const cont = !!(a.dutyId && firstFly[a.dutyId] && firstFly[a.dutyId] !== a.id); // later leg of the same duty: already checked in
      rows.push({ ...common, type: 'FLT', no: ((fk.airlineCode || 'SV') + (fk.flightNumber || '')).toUpperCase(),
        origin: a.startAirportCode, dest: a.endAirportCode, report, std: st.h,
        minutes: a.flightTime || mins(a.scheduledStartDateTime, a.scheduledEndDateTime),
        aircraft: a.aircraftCode || '', equipment: a.equipmentTypeCode || '', crew: a.__crew || '', notes: a.activitySubType === 'DEADHEAD' || a.activityTypeCode === 'TVL' || /DEADHEAD/i.test(String(a.subType || '')) ? 'Deadhead' : '',
        ...(cont ? { cont: true } : {}), _ref: a.id, _endUtc: a.scheduledEndDateTime, _endAirport: a.endAirportCode, ...(() => {
          const lt = liveTimes(a), out = {};
          const near = Math.abs(Date.parse(a.scheduledStartDateTime || 0) - Date.now()) < 24 * 3600e3;
          if (near && !mapBatchToDuties._tl) { mapBatchToDuties._tl = true; dlog('[times] ' + ((a.flightKey || {}).flightNumber || '') + ' dep=' + (lt.dep ? lt.dep.key : 'none') + ' arr=' + (lt.arr ? lt.arr.key : 'none') + ' | other time keys=' + lt.keys.join(',')); }
          const sd = Date.parse(a.scheduledStartDateTime || 0), se = Date.parse(a.scheduledEndDateTime || 0);
          if (lt.dep && !isNaN(lt.dep.ms) && Math.abs(lt.dep.ms - sd) >= 60000 && Math.abs(lt.dep.ms - sd) < 48 * 3600e3) { out.etd = hhmmAt(lt.dep.ms, st.o); out.tstat = lt.dep.kind; out.delay = Math.round((lt.dep.ms - sd) / 60000); }
          if (lt.arr && !isNaN(lt.arr.ms) && Math.abs(lt.arr.ms - se) >= 60000 && Math.abs(lt.arr.ms - se) < 48 * 3600e3) { out.eta = hhmmAt(lt.arr.ms, en ? en.o : st.o); }
          if (lt.dep && lt.dep.kind === 'ACT') out.departed = true;
          return out;
        })() });
    } else if (a.activityType === 'HOTEL' && en) {
      rows.push({ ...common, type: 'HOTEL', origin: a.startAirportCode, dest: a.startAirportCode, _start: a.scheduledStartDateTime, _end: a.scheduledEndDateTime, _airport: a.startAirportCode });
    } else if (a.activityType === 'NON_OP' || /STANDBY|RESERVE/.test(String(a.activityType || ''))) {
      const map = { OFF: 'OFF', STANDBY: 'SBY', RESERVE: 'SBY', RSV: 'SBY', SB: 'SBY', RR: 'SBY', LEAVE: 'LEAVE' };
      const type = /STANDBY|RESERVE/.test(String(a.activityType || '')) ? 'SBY' : map[a.activitySubType];
      if (!type) continue;
      const durMin = en ? mins(a.scheduledStartDateTime, a.scheduledEndDateTime) : 0;
      rows.push({ ...common, type, no: type === 'OFF' ? 'DAY OFF' : type === 'SBY' ? 'SB' : 'LEAVE', origin: '', dest: '',
        report: type === 'OFF' ? '00:00' : st.h, std: type === 'OFF' ? '00:00' : st.h, minutes: type === 'OFF' ? 0 : durMin });
    }
  }
  // Attach hotel stays to the leg that ended in that city (it becomes a layover row)
  const hotels = rows.filter(r => r.type === 'HOTEL');
  for (const h of hotels) {
    const legs = rows.filter(r => r.type === 'FLT' && r._endAirport === h._airport && Date.parse(r._endUtc) <= Date.parse(h._start) + 3600000);
    const leg = legs[legs.length - 1];
    if (leg) { leg.type = 'LAY'; leg.nights = Math.max(1, Math.round((Date.parse(h._end) - Date.parse(h._start)) / 864e5)); }
  }
  return rows.filter(r => r.type !== 'HOTEL').map(({ _ref, _endUtc, _endAirport, _start, _end, _airport, ...r }) => r)
    .sort((a, b) => (a.date + a.report).localeCompare(b.date + b.report));
}

/* ---------- MOCK ---------- */
function mockFetch({ password }) {
  if (password === 'wrong') throw Object.assign(new Error('AUTH'), { code: 'AUTH' });
  const f = path.join(DATA, 'mock-roster.json');
  if (!fs.existsSync(f)) {
    const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const base = { offset: '+03:00', nights: 0, aircraft: '', hotel: '', service: '', crew: '' };
    const r = [
      { ...base, date: day(1), type: 'FLT', no: 'SV301', origin: 'JED', dest: 'CAI', report: '12:30', std: '14:00', minutes: 135, aircraft: 'A330-300' },
      { ...base, date: day(2), type: 'OFF', no: 'DAY OFF', origin: 'JED', dest: 'JED', report: '00:00', std: '00:00', minutes: 0 },
      { ...base, date: day(3), type: 'LAY', no: 'SV111', origin: 'JED', dest: 'LHR', report: '07:45', std: '09:15', minutes: 405, nights: 2, aircraft: 'B777-300ER', hotel: 'Mock London hotel' },
      { ...base, date: day(6), type: 'FLT', no: 'SV1021', origin: 'JED', dest: 'RUH', report: '16:00', std: '17:15', minutes: 100, aircraft: 'A321neo' },
    ];
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(f, JSON.stringify(r, null, 2));
  }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

exports.mode = MODE;
exports.Jar = Jar; exports.request = request; exports.PORTAL = PORTAL;

// Any flight's crew (Crew Access search by flight number). Uses the same login; returns crew with join date.
async function flightCrew({ username, password }, no, ymd, dep) {
  const jar = await portalLogin(username, password);
  await hit(jar, CREW_HOST + '/');
  const lr = await hit(jar, CREW_HOST + '/rest/v5/search-crew/legs?airlineCode=SV&flightNumber=' + encodeURIComponent(no) + '&departureDate=' + ymd + '&departureAirportCode=' + encodeURIComponent(dep), { headers: { Accept: 'application/json' } });
  if (!lr.ok) throw new Error('legs HTTP ' + lr.status);
  const lj = JSON.parse(await lr.text());
  const rows = Array.isArray(lj) ? lj : (Object.values(lj).find(Array.isArray) || []);
  const row = rows.find(r => (r.flightKey || {}).departureAirportCode === dep) || rows[0];
  if (!row) return [];
  const fk = row.flightKey || {}, lt = row.flightLegTimes || {};
  const pick = re => { const k = Object.keys(lt).find(k => re.test(k)); return k ? lt[k] : undefined; };
  const iso = t => { const d = new Date(t); return isNaN(d) ? t : d.toISOString(); };
  const sd = pick(/sched.*dep|dep.*sched|schdep/i), sa = pick(/sched.*arr|arr.*sched|scharr/i);
  const qp = { arrivalAirportCode: fk.arrivalAirportCode, legSequenceNumber: fk.legSequenceNumber, scheduledDepartureTime: sd ? iso(sd) : undefined, scheduledArrivalTime: sa ? iso(sa) : undefined };
  const q = '?' + Object.entries(qp).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const [yy, mm, dd] = ymd.split('-');
  const url = CREW_HOST + '/rest/crewonflight/' + (fk.flightNumber || no) + '/' + yy + '-' + MON[Number(mm) - 1] + '-' + dd + '/' + (fk.departureAirportCode || dep) + '/' + (fk.airlineCode || 'SV') + q;
  const r = await hit(jar, url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('crew HTTP ' + r.status);
  const j = JSON.parse(await r.text());
  return (j.crewOnFlightList || []).map(x => {
    const m = x.crewMember || {};
    return { rank: realRank(x, m), name: [m.firstName, m.lastName].filter(Boolean).join(' '), id: String(m.staffNumber || ''), sen: Number.isFinite(+m.seniorityNumber) && +m.seniorityNumber > 0 ? String(+m.seniorityNumber) : '', hire: joinOf(m), act: String(x.activityTypeCode || '').toUpperCase(), ci: x.checkedIn === true };
  });
}
exports.flightCrew = flightCrew;
exports.fetchRoster = async creds => (MODE === 'live' ? liveFetch(creds) : mockFetch(creds));
