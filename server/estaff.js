'use strict';
/**
 * eStaff (saudia.sv.net) — signs in through the company's Microsoft login the same way a browser does,
 * then reads pages with that session. Used for passenger loads (and later crew base / seniority).
 *
 * Step 1 (this file now): sign in + map the site. Logs only page names, form names and link paths,
 * never passwords, tokens or personal values.
 */
const { Jar, request } = require('./adapter');
const HOME = 'https://saudia.sv.net/Applications.aspx';
const LOG = []; const log = x => { LOG.push(new Date().toISOString().slice(11, 19) + ' [estaff] ' + x); if (LOG.length > 120) LOG.shift(); console.log('[estaff] ' + x); };
exports.diag = () => LOG.slice(); exports.log = x => log(x);

const cfgOf = html => { const m = html.match(/\$Config\s*=\s*(\{[\s\S]*?\});\s*\n/); if (!m) return null; try { return JSON.parse(m[1]); } catch (e) { return null; } };
const attr = (tag, a) => { const m = tag.match(new RegExp('\\b' + a + '\\s*=\\s*"([^"]*)"', 'i')) || tag.match(new RegExp('\\b' + a + "\\s*=\\s*'([^']*)'", 'i')); return m ? m[1].replace(/&amp;/g, '&').replace(/&#x2f;/gi, '/').replace(/&#x3a;/gi, ':').replace(/&#x3d;/gi, '=').replace(/&quot;/g, '"') : ''; };
function forms(html, base) {
  const out = [];
  for (const f of html.matchAll(/<form\b[^>]*>[\s\S]*?(?:<\/form>|$)/gi)) {
    const tag = f[0].match(/<form\b[^>]*>/i)[0];
    const fields = {};
    for (const i of f[0].matchAll(/<input\b[^>]*>/gi)) { const n = attr(i[0], 'name'); if (n) fields[n] = attr(i[0], 'value'); }
    let action = attr(tag, 'action'); try { action = new URL(action || base, base).href; } catch (e) {}
    out.push({ action, method: (attr(tag, 'method') || 'GET').toUpperCase(), fields });
  }
  return out;
}
const form = o => new URLSearchParams(o).toString();
const post = (jar, url, data, extra = {}) => request(jar, url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...extra }, body: form(data) });
const host = u => { try { return new URL(u).host + new URL(u).pathname; } catch (e) { return '?'; } };

async function signIn(creds, start = HOME, jar = new Jar()) {
  const res = await request(jar, start), url = res.url || start, html = await res.text();
  log('start → ' + res.status + ' ' + host(url));
  return drive(creds || {}, jar, res, url, html);
}
async function drive({ username, password }, jar, res, url, html, posted = 0) {
  for (let step = 0; step < 14; step++) {
    const cfg = cfgOf(html);
    if (cfg) {
      const pg = cfg.pgid || cfg.sPageId || '';
      log('ms page=' + pg + (cfg.sErrorCode ? ' err=' + cfg.sErrorCode : '') + (cfg.urlPost ? ' post=' + host(new URL(cfg.urlPost, 'https://login.microsoftonline.com').href) : ''));
      // 50058 = 'no one signed in yet' on the first page: normal, carry on and sign in. Real errors only count after we sent the password.
      if (cfg.sErrorCode && (posted || !/^(50058|16000|50072|50074|50076)$/.test(String(cfg.sErrorCode))) && String(cfg.sErrorCode) !== '50058') { const c = String(cfg.sErrorCode); const e = new Error('MS ' + c); e.code = /^(50126|50034)$/.test(c) ? 'AUTH' : /^(50074|50076|50079|50072)$/.test(c) ? 'MFA' : /^(50053)$/.test(c) ? 'LOCKED' : 'MS'; throw e; }
      if (/ConvergedTFA/i.test(pg)) { const e = new Error('MFA'); e.code = 'MFA'; e.state = { jar, cfg, url, username }; log('needs approval: methods=' + (cfg.arrUserProofs || []).map(p => p.authMethodId + (p.isDefault ? '*' : '')).join(',')); throw e; }
      if (/ConvergedProofUp|ConvergedChangePassword|ConvergedRemoteConnect/i.test(pg)) { const e = new Error('Microsoft asks for a setup step (' + pg + '); finish it once in a browser'); e.code = 'SETUP'; throw e; }
      const ctx = cfg.sCtx, flow = cfg.sFT, canary = cfg.canary, base = 'https://login.microsoftonline.com';
      if (/KmsiInterrupt/i.test(pg)) { res = await post(jar, base + '/kmsi', { LoginOptions: '1', type: '28', ctx, hpgrequestid: cfg.sessionId || '', flowToken: flow, canary, i19: '1000' }); }
      else if (cfg.urlPost && /Converged.*Sign|ConvergedSignIn|Login/i.test(pg + ' ' + (cfg.urlPost || ''))) {
        // federated accounts (company ADFS) are sent to their own sign-in page first
        try {
          const ct = await request(jar, base + '/common/GetCredentialType', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, flowToken: flow, isOtherIdpSupported: true, originalRequest: ctx }) });
          const cj = await ct.json().catch(() => ({}));
          const fed = cj.Credentials && cj.Credentials.FederationRedirectUrl;
          log('account type: ' + (fed ? 'federated → ' + host(fed) : 'cloud') + ' ifExists=' + cj.IfExistsResult);
          if (fed) { res = await request(jar, fed); url = res.url || fed; html = await res.text(); continue; }
        } catch (e) { log('credtype failed: ' + e.message); }
        if (!password) { const e = new Error('Session expired, sign in again'); e.code = 'RELOGIN'; throw e; }
        if (posted >= 2) { const e = new Error('Microsoft kept asking for the password'); e.code = 'FLOW'; throw e; }
        posted++;
        res = await post(jar, new URL(cfg.urlPost, base).href, { i13: '0', login: username, loginfmt: username, type: '11', LoginOptions: '3', passwd: password, ps: '2', canary, ctx, hpgrequestid: cfg.sessionId || '', flowToken: flow, NewUser: '1', fspost: '0', i21: '0', CookieDisclosure: '0', IsFidoSupported: '0', isSignupPost: '0', i19: '20000' });
      } else { log('unknown Microsoft page, stopping'); break; }
      url = res.url || url; html = await res.text(); continue;
    }
    // ADFS / company page or an auto-posting form (id_token / SAML back to the site)
    const fs = forms(html, url);
    const pw = fs.find(f => Object.keys(f.fields).some(k => /pass/i.test(k)) || /UserName|Password/.test(html.slice(0, 50000)) && Object.keys(f.fields).some(k => /user/i.test(k)));
    if (pw && password) {
      const d = { ...pw.fields }; for (const k of Object.keys(d)) { if (/user|login|email/i.test(k)) d[k] = username; if (/pass/i.test(k)) d[k] = password; }
      if (!Object.keys(d).some(k => /pass/i.test(k))) { d.UserName = username; d.Password = password; d.AuthMethod = d.AuthMethod || 'FormsAuthentication'; }
      log('company sign-in form at ' + host(pw.action) + ' fields=' + Object.keys(d).join(','));
      res = await post(jar, pw.action, d); url = res.url || pw.action; html = await res.text(); continue;
    }
    const auto = fs.find(f => f.method === 'POST' && Object.keys(f.fields).some(k => /^(code|id_token|SAMLResponse|wresult|state)$/i.test(k)) && !Object.keys(f.fields).some(k => /^__VIEWSTATE$/.test(k)));
    if (auto) { log('auto form → ' + host(auto.action) + ' fields=' + Object.keys(auto.fields).join(',')); res = await post(jar, auto.action, auto.fields); url = res.url || auto.action; html = await res.text(); continue; }
    break;
  }
  log('end at ' + host(url) + ' status=' + res.status + ' title=' + ((html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim().slice(0, 60));
  if (/login\.microsoftonline/i.test(url)) { const e = new Error('Sign-in did not finish'); e.code = 'FLOW'; throw e; }
  return { jar, html, url };
}

/* ---------- Approval in Microsoft Authenticator (the user approves on their own phone) ---------- */
const MS = 'https://login.microsoftonline.com';
const sasHeaders = cfg => ({ 'Content-Type': 'application/json', Accept: 'application/json', canary: cfg.apiCanary || '', hpgrequestid: cfg.sessionId || '', hpgid: String(cfg.hpgid || ''), hpgact: String(cfg.hpgact || ''), 'client-request-id': cfg.correlationId || '' });
async function sas(jar, cfg, url, body) { const r = await request(jar, new URL(url, MS).href, { method: 'POST', headers: sasHeaders(cfg), body: JSON.stringify(body) }); return r.json().catch(() => ({})); }
async function beginMfa(state) {
  const { jar, cfg } = state, proofs = cfg.arrUserProofs || [];
  const pick = proofs.find(p => p.authMethodId === 'PhoneAppNotification') || proofs.find(p => p.isDefault) || proofs[0];
  if (!pick) { const e = new Error('No approval method on this account'); e.code = 'SETUP'; throw e; }
  const j = await sas(jar, cfg, cfg.urlBeginAuth || '/common/SAS/BeginAuth', { AuthMethodId: pick.authMethodId, Method: 'BeginAuth', ctx: cfg.sCtx, flowToken: cfg.sFT });
  log('mfa begin ' + pick.authMethodId + ' → ' + (j.Success ? 'ok' : 'fail ' + (j.ResultValue || j.ErrCode || '')) + (j.Entropy ? ' (number shown)' : ''));
  if (!j.Success) { const e = new Error('Microsoft did not start the approval (' + (j.ResultValue || j.Message || j.ErrCode || '?') + ')'); e.code = 'MS'; throw e; }
  Object.assign(state, { method: pick.authMethodId, sid: j.SessionId, flow: j.FlowToken, ctx: j.Ctx, polls: 0, t: Date.now() });
  return { method: pick.authMethodId, number: j.Entropy || null, needCode: pick.authMethodId !== 'PhoneAppNotification', display: pick.display || '' };
}
// one check per call; returns { pending } or { done, jar, html, url }
async function pollMfa(state, code) {
  const { jar, cfg } = state;
  if (Date.now() - state.t > 4 * 60000) { const e = new Error('Approval timed out, try again'); e.code = 'TIMEOUT'; throw e; }
  const body = { AuthMethodId: state.method, Method: 'EndAuth', SessionId: state.sid, FlowToken: state.flow, Ctx: state.ctx, PollCount: ++state.polls };
  if (code) body.AdditionalAuthData = String(code).trim();
  const j = await sas(jar, cfg, cfg.urlEndAuth || '/common/SAS/EndAuth', body);
  if (j.FlowToken) state.flow = j.FlowToken; if (j.Ctx) state.ctx = j.Ctx;
  if (!j.Success) {
    if (/Pending|Waiting|InProgress/i.test(j.ResultValue || '') || (!code && !j.ResultValue)) return { pending: true };
    log('mfa end → ' + (j.ResultValue || j.ErrCode || 'fail'));
    const e = new Error(/Denied|Reject/i.test(j.ResultValue || '') ? 'Approval was denied' : /OathCode|Invalid/i.test(j.ResultValue || '') ? 'Wrong code' : 'Approval failed (' + (j.ResultValue || '?') + ')'); e.code = 'MFAFAIL'; throw e;
  }
  log('mfa approved');
  const res = await request(jar, new URL(cfg.urlPost || '/common/SAS/ProcessAuth', MS).href, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ type: '22', request: state.ctx, mfaAuthMethod: state.method, canary: cfg.canary || '', otc: code || '', rememberMFA: 'false', login: state.username || '', flowToken: state.flow, hpgrequestid: cfg.sessionId || '', sacxt: '', hideSmsInMfaProofs: 'false', i19: '' }) });
  const r = await drive({ username: state.username }, jar, res, res.url || MS, await res.text(), 1);
  return { done: true, ...r };
}
const saveJar = jar => JSON.stringify([...jar.c]);
const loadJar = txt => { const j = new Jar(); try { for (const [k, v] of JSON.parse(txt)) j.c.set(k, v); } catch (e) {} return j; };
exports.beginMfa = beginMfa; exports.pollMfa = pollMfa; exports.saveJar = saveJar; exports.loadJar = loadJar;

// Map the site: link texts + paths (no query values) so we can find the load page.
const linkList = (html, url) => [...html.matchAll(/<a\b[^>]*href\s*=\s*"([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(m => { let abs = m[1]; try { abs = new URL(m[1], url).href; } catch (e) {} return { text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40), abs }; }).filter(l => /^https?:/i.test(l.abs));
const shortPath = abs => { try { const u = new URL(abs); return u.host + u.pathname + (u.search ? '?' + [...u.searchParams.keys()].join('&') : ''); } catch (e) { return abs; } };
async function mapPage(creds, jar, abs, label) {
  try {
    const r = await signIn(creds, abs, jar);
    const ls = linkList(r.html, r.url);
    log(label + ' page ' + shortPath(r.url) + ' title=' + ((r.html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim().slice(0, 50) + ' links=' + ls.length + ' forms=' + forms(r.html, r.url).map(f => f.method + ' ' + shortPath(f.action) + ' [' + Object.keys(f.fields).filter(k => !/^__|token|code|state/i.test(k)).slice(0, 12).join(',') + ']').slice(0, 3).join(' | '));
    const u = [...new Set(ls.map(l => (l.text || '-') + ' => ' + shortPath(l.abs)))];
    for (let i = 0; i < u.length && i < 48; i += 6) log(label + ' links: ' + u.slice(i, i + 6).join(' | '));
    const scripts = [...r.html.matchAll(/<script[^>]+src="([^"]+)"/gi)].map(m => shortPath(new URL(m[1], r.url).href)).slice(0, 8);
    if (scripts.length) log(label + ' scripts: ' + scripts.join(', '));
    return r;
  } catch (e) { log(label + ' failed: ' + (e.code || '') + ' ' + e.message); return null; }
}
async function explore(creds, done) {
  const { jar, html, url } = done || await signIn(creds);
  // open the crew tools (COBS), loads, bids and staff travel apps listed on the home page
  const apps = linkList(html, url).filter(l => /cobs|crew|bid|line|load|staff ?travel|id ?90|roster/i.test(l.text + ' ' + l.abs)).slice(0, 5);
  log('apps to open: ' + (apps.map(a => (a.text || '-') + ' => ' + shortPath(a.abs)).join(' | ') || 'none'));
  for (const a of apps) await mapPage(creds, jar, a.abs, '[' + (a.text || 'app').slice(0, 12) + ']');
  const links = [...html.matchAll(/<a\b[^>]*href\s*=\s*"([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map(m => { let p = m[1]; try { const u = new URL(p, url); p = u.host + u.pathname + (u.search ? '?' + [...u.searchParams.keys()].join('&') : ''); } catch (e) {} return (m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || '-') + ' => ' + p; });
  const uniq = [...new Set(links)].filter(l => !/javascript:|mailto:/i.test(l));
  for (let i = 0; i < uniq.length && i < 60; i += 6) log('links: ' + uniq.slice(i, i + 6).join(' | '));
  const frames = [...html.matchAll(/<iframe\b[^>]*src\s*=\s*"([^"]+)"/gi)].map(m => host(new URL(m[1], url).href));
  if (frames.length) log('frames: ' + frames.join(', '));
  return { ok: true, links: uniq.length };
}
// Second pass with a saved session: crew tools (COBS / eCrew), staff travel (seat loads), departure control.
const TARGETS = [
  ['COBS', 'https://saudia.sv.net/Apps/FOP/COBS/'],
  ['COBS login', 'https://saudia.sv.net/Apps/FOP/COBS/Account/Login'],
  ['Travel', 'https://saudia.sv.net/apps/corp/travelportal/'],
  ['DM', 'https://dm.sv.net/default'],
  ['DCS', 'https://dcs.sv.net/'],
  ['SKD', 'https://saudia.sv.net/apps/com/svskd/'],
];
async function exploreTargets(jar) {
  for (const [label, u] of TARGETS) {
    const r = await mapPage({}, jar, u, '[' + label + ']');
    if (!r) continue;
    // show the inputs of any form (names, types and select options) so we know what COBS / Travel ask for
    for (const f of [...r.html.matchAll(/<form\b[^>]*>[\s\S]*?(?:<\/form>|$)/gi)].slice(0, 2)) {
      const ins = [...f[0].matchAll(/<(input|select|textarea)\b[^>]*>/gi)].map(m => { const t = m[0]; return (attr(t, 'name') || attr(t, 'id') || '?') + ':' + (m[1].toLowerCase() === 'input' ? (attr(t, 'type') || 'text') : m[1].toLowerCase()); }).filter(x => !/^__|RequestVerificationToken/.test(x));
      log('[' + label + '] form fields: ' + ins.slice(0, 30).join(', '));
    }
    const heads = [...r.html.matchAll(/<(h1|h2|h3|label|th|button)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).filter(x => x && x.length < 40);
    if (heads.length) log('[' + label + '] text: ' + [...new Set(heads)].slice(0, 30).join(' | '));
  }
  return jar;
}
/* ---------- Seat loads: Travel Portal → Flight Capacity ---------- */
const TP = 'https://saudia.sv.net/apps/corp/travelportal/';
// the page's own form values (hidden fields, text boxes, selected options), like a browser would send
function aspForm(html) {
  const out = {};
  for (const m of html.matchAll(/<input\b[^>]*>/gi)) { const t = m[0], n = attr(t, 'name'), ty = (attr(t, 'type') || 'text').toLowerCase(); if (!n) continue; if (/^(hidden|text|password|date|number)$/.test(ty)) out[n] = attr(t, 'value'); else if (/^(checkbox|radio)$/.test(ty) && /\bchecked\b/i.test(t)) out[n] = attr(t, 'value') || 'on'; }
  for (const m of html.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/gi)) { const n = attr(m[0].match(/<select\b[^>]*>/i)[0], 'name'); if (!n) continue; const sel = m[1].match(/<option\b[^>]*selected[^>]*>/i) || m[1].match(/<option\b[^>]*>/i); out[n] = sel ? attr(sel[0], 'value') : ''; }
  return out;
}
const cellText = h => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function tables(html) {
  return [...html.matchAll(/<table\b[\s\S]*?<\/table>/gi)].map(t => [...t[0].matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map(r => [...r[0].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(c => cellText(c[1]))).filter(r => r.some(Boolean)));
}
const MONS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
// Flight capacity: dd/MM/yyyy is the format the portal accepts. Always post from a fresh copy of the portal page
// (a result page can't be posted again), and keep that page to skip one round trip next time.
async function flightCapacity(jar, flightNo, ymd, cache) {
  const [y, mo, d] = ymd.split('-'), dt = d + '/' + mo + '/' + y, no = String(flightNo).replace(/^SV/i, '');
  for (let attempt = 0; attempt < 2; attempt++) {
    let html = cache && cache.page && Date.now() - cache.at < 10 * 60000 ? cache.page : null;
    if (!html) { const r0 = await signIn({}, TP, jar); html = r0.html; if (cache) { cache.page = html; cache.at = Date.now(); } }
    const f = aspForm(html);
    for (const k of Object.keys(f)) if (/\$Btn|\$Button|Link$/.test(k)) delete f[k];
    const key = k => Object.keys(f).find(x => x.endsWith(k)) || ('ctl00$MainContent$' + k);
    f[key('TxtFlightNoCap')] = no; f[key('TxtFlightDate')] = dt; f['ctl00$MainContent$BtnFlightCapacity'] = 'Capacity';
    const res = await request(jar, TP, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(f) });
    const h = await res.text();
    const tb = tables(h).filter(t => t.length > 1 && t.some(r => r.some(c => /^-?\d{1,4}$/.test(c))));
    if (tb.length) return { format: dt, tables: tb };
    const err = cellText((h.match(/<span[^>]*(?:Err|Msg|lbl)[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '').slice(0, 80);
    log('[load] SV' + no + ' ' + dt + ' → no table' + (err ? ' msg="' + err + '"' : '') + (attempt ? '' : ', retrying with a fresh page'));
    if (cache) cache.page = null;
    if (/not recognized|no flight|not found|invalid flight/i.test(err)) break;
  }
  return null;
}
/* ---------- COBS / eCrew (own login: staff number + the same eStaff password) ---------- */
const COBS = 'https://saudia.sv.net/Apps/FOP/COBS/';
async function cobsLogin(jar, staffId, password) {
  const r0 = await signIn({}, COBS + 'Account/Login', jar);
  const f = aspForm(r0.html); f.LoginId = staffId; f.Password = password;
  const res = await request(jar, COBS + 'Account/Login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(f) });
  const h = await res.text(), title = ((h.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim();
  const err = cellText((h.match(/validation-summary-errors[\s\S]*?<li>([\s\S]*?)<\/li>/i) || h.match(/class="[^"]*(?:text-danger|alert)[^"]*"[^>]*>([\s\S]*?)<\//i) || [])[1] || '').slice(0, 100);
  log('[cobs] login → ' + res.status + ' title=' + title + (err ? ' msg="' + err + '"' : ''));
  if (/Login/i.test(title) && /name="Password"/i.test(h)) { const e = new Error(err || 'COBS did not accept the staff number / password'); e.code = 'COBSAUTH'; throw e; }
  return { html: h, url: res.url || COBS };
}
async function cobsMap(jar) {
  const r = await signIn({}, COBS, jar);
  const title = ((r.html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim();
  log('[cobs] home title=' + title + ' at ' + shortPath(r.url));
  const ls = [...new Set(linkList(r.html, r.url).filter(l => /sv\.net/i.test(l.abs)).map(l => (l.text || '-') + ' => ' + shortPath(l.abs)))];
  for (let i = 0; i < ls.length && i < 80; i += 8) log('[cobs] links: ' + ls.slice(i, i + 8).join(' | '));
  const heads = [...r.html.matchAll(/<(h1|h2|h3|h4|th|label|button)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => cellText(m[2])).filter(x => x && x.length < 40);
  if (heads.length) log('[cobs] text: ' + [...new Set(heads)].slice(0, 30).join(' | '));
  return ls;
}
// parsed seat load: [{ cls:'J', route:'JEDRUH', ac:'320', cap:12, avail:1, booked:11 }]
function parseLoad(tb) {
  for (const t of tb || []) {
    const h = (t[0] || []).map(x => x.toLowerCase()), ix = k => h.findIndex(x => x.includes(k));
    const ci = ix('class'), cap = ix('capacity'), av = ix('available'), bk = ix('booked'), rt = ix('from'), ac = ix('aircraft');
    if (ci < 0 || cap < 0) continue;
    const rows = t.slice(1).filter(r => r[ci]).map(r => ({ cls: r[ci], route: rt >= 0 ? r[rt] : '', ac: ac >= 0 ? r[ac] : '', cap: parseInt(r[cap], 10) || 0, avail: av >= 0 ? parseInt(r[av], 10) || 0 : null, booked: bk >= 0 ? parseInt(r[bk], 10) || 0 : null }));
    if (rows.length) return rows;
  }
  return null;
}
// COBS lines: dump the structure of the pages we will turn into the Lines screen (tables / headings only)
async function cobsProbe(jar) {
  const r0 = await signIn({}, COBS, jar);
  const view = linkList(r0.html, r0.url).find(l => /Lines\/\d+\/View/i.test(l.abs));
  if (!view) { log('[lines] no lines link on COBS home' + (/Account\/Login/i.test(r0.url) ? ' (COBS session expired)' : '')); return; }
  const pkg = (view.abs.match(/Lines\/(\d+)\/View/i) || [])[1];
  const v = await signIn({}, view.abs, jar);
  // the lines table is loaded by the page with an AJAX call: Lines/{id}/Get
  for (const [k, u, method] of [['get', COBS + 'Lines/' + pkg + '/Get', 'GET'], ['getpost', COBS + 'Lines/' + pkg + '/Get', 'POST']]) {
    try {
      const res = await request(jar, u, { method, headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*', ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, body: method === 'POST' ? 'draw=1&start=0&length=10' : undefined });
      const t = await res.text(), ct = res.headers.get('content-type') || '';
      let shape = '';
      try { const j = JSON.parse(t); const arr = Array.isArray(j) ? j : (j.data || j.Data || j.lines || j.Lines || Object.values(j).find(Array.isArray) || []); shape = 'json keys=' + (Array.isArray(j) ? '[array]' : Object.keys(j).join(',')) + ' rows=' + arr.length + (arr[0] ? ' row0 keys=' + (typeof arr[0] === 'object' ? Object.keys(arr[0]).join(',') : typeof arr[0]) : ''); if (arr[0]) shape += ' sample=' + JSON.stringify(arr[0]).replace(/"[A-Z][A-Z ,.'-]{6,}"/g, '"NAME"').slice(0, 700); } catch (e) { shape = 'text ' + cellText(t).slice(0, 200); }
      log('[lines] ' + k + ' → ' + res.status + ' ' + ct.split(';')[0] + ' bytes=' + t.length + ' ' + shape);
      if (/json/.test(ct) && t.length > 50) break;
    } catch (e) { log('[lines] ' + k + ' failed ' + e.message); }
  }
  // how the page asks for a line's pairings (the script that calls GetLinePairings)
  const sn = [...v.html.matchAll(/GetLinePairings[\s\S]{0,260}/g)].slice(0, 2).map(m => m[0].replace(/\s+/g, ' '));
  sn.forEach((x, i) => log('[lines] pairings call ' + i + ': ' + x));
  // seniority list (names are not logged: only the column headers and the number of rows)
  const sen = linkList(v.html, v.url).find(l => /seniority/i.test(l.text + ' ' + l.abs));
  if (sen) {
    const r = await signIn({}, sen.abs, jar);
    const tb = tables(r.html);
    log('[lines] seniority page ' + shortPath(r.url) + ' tables=' + tb.length + (tb[0] ? ' headers=' + (tb[0][0] || []).join(' | ') + ' rows=' + tb[0].length : '') + ' urls=' + [...new Set([...r.html.matchAll(/["'](\/Apps\/FOP\/COBS\/[A-Za-z0-9_\/\-]+)["']/gi)].map(m => m[1]))].filter(x => /senior|list|get/i.test(x)).slice(0, 8).join(','));
  } else log('[lines] no seniority link');
}
exports.parseLoad = parseLoad; exports.cobsProbe = cobsProbe;
exports.cobsLogin = cobsLogin; exports.cobsMap = cobsMap;
// eCrew pages where a GD/purser picks a crew member (evaluations, line checks): find how they look a person up
async function cobsCrewProbe(jar) {
  for (const [k, u] of [['eval', COBS + 'Evaluations/Create'], ['linecheck', COBS + 'LineChecks/Create'], ['myfile', COBS + 'MyFile'], ['apps', 'https://apps.sv.net/']]) {
    try {
      const r = await signIn({}, u, jar);
      const title = ((r.html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim();
      const fields = [...r.html.matchAll(/<(input|select|textarea)\b[^>]*>/gi)].map(m => (attr(m[0], 'name') || attr(m[0], 'id') || '?') + ':' + (m[1].toLowerCase() === 'input' ? (attr(m[0], 'type') || 'text') : m[1].toLowerCase())).filter(x => !/^__|RequestVerificationToken/.test(x));
      const labels = [...r.html.matchAll(/<(label|th|dt|h4|h5|strong)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => cellText(m[2])).filter(x => x && x.length < 35);
      const urls = [...new Set([...r.html.matchAll(/["'](\/Apps\/FOP\/COBS\/[A-Za-z0-9_\/\-?=]+)["']/gi)].map(m => m[1]))].filter(x => /crew|staff|emp|search|find|lookup|get|auto/i.test(x));
      log('[crewsrc] ' + k + ' ' + shortPath(r.url) + ' title=' + title + ' | fields=' + fields.slice(0, 20).join(',') + ' | labels=' + [...new Set(labels)].slice(0, 30).join(' / ') + ' | ajax=' + urls.slice(0, 15).join(','));
      if (k === 'apps') { const ls = [...new Set(linkList(r.html, r.url).map(l => (l.text || '-') + ' => ' + shortPath(l.abs)))]; for (let i = 0; i < ls.length && i < 40; i += 8) log('[crewsrc] apps links: ' + ls.slice(i, i + 8).join(' | ')); }
    } catch (e) { log('[crewsrc] ' + k + ' failed ' + e.message); }
  }
}

// Look up ONE crew member's base + seniority date from eCrew My File (nothing else is read or kept).
// Returns { base, seniorityDate } or null. Access is whatever the signed-in account is allowed to see.
const AFTER = (html, label) => {
  // value in the cell / tag right after a label cell, for the page shapes eCrew uses
  const re = new RegExp('>\\s*' + label.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\s*<\\/[^>]+>\\s*<[^>]+>([\\s\\S]{0,60}?)<', 'i');
  const m = html.match(re); return m ? cellText(m[1]) : '';
};
async function cobsPerson(jar, empId) {
  for (const t of ['MyFile?empId=' + empId, 'MyFile/Index?empId=' + empId, 'MyFile/' + empId, 'CrewFile?empId=' + empId]) {
    try {
      const r = await signIn({}, COBS + t, jar);
      if (/Account\/Login/i.test(r.url)) return { expired: true };
      const h = r.html;
      if (!/Seniority Date/i.test(h)) continue;
      const sen = AFTER(h, 'Seniority Date');
      // base: the 3-letter code in the header line "JED, Guest Director 9 Z"
      const hdr = cellText((h.match(/>\s*([A-Z]{3})\s*,\s*[^<]{2,40}<\/[^>]+>/) || [])[0] || '');
      const base = (hdr.match(/\b([A-Z]{3})\b/) || [])[1] || (AFTER(h, 'Base').match(/[A-Z]{3}/) || [''])[0];
      // only the empId on the page tells us whose file it is
      const onPage = (h.match(/empId=(\d+)/) || [])[1] || '';
      return { base, seniorityDate: sen, onPage, forId: String(empId) };
    } catch (e) { return { err: e.message }; }
  }
  return null;
}
async function cobsPersonProbe(jar, otherId, meId) {
  // test with one colleague's id (not the user's own) so we know whether other files are visible
  const target = otherId && String(otherId) !== String(meId) ? otherId : meId;
  const r = await cobsPerson(jar, target);
  if (!r) return log('[person] no My File shape worked');
  if (r.expired) return log('[person] COBS session expired');
  if (r.err) return log('[person] error ' + r.err);
  // log only: did it load, is it the right person, base present, seniority present (not the actual date)
  log('[person] id=' + (String(target) === String(meId) ? 'self' : 'other') + ' served=' + (r.onPage === String(target) ? 'match' : r.onPage ? 'DIFFERENT(' + (r.onPage === String(meId) ? 'own file' : '?') + ')' : 'unknown') + ' base=' + (r.base || 'none') + ' seniorityDate=' + (r.seniorityDate ? 'found' : 'none'));
}

// The user's OWN file from eCrew (eCrew ignores empId and always returns the signed-in user): base + hire date.
async function cobsMyFile(jar) {
  const r = await signIn({}, COBS + 'MyFile', jar);
  if (/Account\/Login/i.test(r.url)) return { expired: true };
  const h = r.html;
  const sen = AFTER(h, 'Seniority Date');
  const hdr = cellText((h.match(/>\s*([A-Z]{3})\s*,\s*[^<]{2,40}<\/[^>]+>/) || [])[0] || '');
  const base = (hdr.match(/\b([A-Z]{3})\b/) || [])[1] || (AFTER(h, 'Base').match(/[A-Z]{3}/) || [''])[0];
  return { base, seniorityDate: sen };
}
exports.cobsMyFile = cobsMyFile;

// GetPairingWithDetails (seen in My File ajax) may list crew on a pairing WITH their base/seniority. Log structure only.
async function cobsPairingProbe(jar) {
  const r0 = await signIn({}, COBS + 'MyFile', jar);
  const pn = (r0.html.match(/GetPairingWithDetails\?pairingNo=(\d+)/) || [])[1];
  if (!pn) return log('[pairing] no pairingNo on My File');
  try {
    const res = await request(jar, COBS + 'CrewDuty/GetPairingWithDetails?pairingNo=' + pn, { headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*' } });
    const t = await res.text(), ct = res.headers.get('content-type') || '';
    let shape = '';
    try {
      const j = JSON.parse(t);
      const walk = (o, d) => { if (!o || typeof o !== 'object' || d > 3) return []; if (Array.isArray(o)) return o[0] ? walk(o[0], d + 1) : []; return Object.keys(o).flatMap(k => (o[k] && typeof o[k] === 'object') ? [k + (Array.isArray(o[k]) ? '[]' : '{}'), ...walk(o[k], d + 1).map(x => k + '.' + x)] : [k]); };
      const keys = [...new Set(walk(j, 0))];
      const interesting = keys.filter(k => /base|senior|join|hire|date|rank|staff|name|crew/i.test(k));
      shape = 'keys(crew-ish)=' + interesting.slice(0, 40).join(',');
    } catch (e) { shape = 'text=' + cellText(t).slice(0, 150); }
    log('[pairing] → ' + res.status + ' ' + ct.split(';')[0] + ' bytes=' + t.length + ' ' + shape);
  } catch (e) { log('[pairing] failed ' + e.message); }
}
exports.cobsPairingProbe = cobsPairingProbe;

// Full seniority list for the user's category (linked from Lines/{id}/View). This is the CrewLoyal-style source:
// every crew member in the category with (likely) name, staff number and seniority date. Logs structure only.
async function cobsSeniorityProbe(jar) {
  const r0 = await signIn({}, COBS, jar);
  const view = linkList(r0.html, r0.url).find(l => /Lines\/\d+\/View/i.test(l.abs));
  if (!view) return log('[seniority] no lines view link');
  const pkg = (view.abs.match(/Lines\/(\d+)\/View/i) || [])[1];
  const v = await signIn({}, view.abs, jar);
  // every link / ajax url on the lines view that mentions seniority
  const links = linkList(v.html, v.url).filter(l => /senior/i.test(l.text + ' ' + l.abs)).map(l => (l.text || '-') + ' => ' + shortPath(l.abs));
  const ajax = [...new Set([...v.html.matchAll(/["']([^"']*[Ss]eniorit[^"']*)["']/g)].map(m => m[1]))].filter(x => x.length < 120);
  const onclicks = [...v.html.matchAll(/(?:href|onclick|data-url)\s*=\s*["']([^"']*[Ss]eniorit[^"']*)["']/gi)].map(m => m[1]);
  log('[seniority] links=' + (links.join(' | ') || 'none') + ' | strings=' + ajax.slice(0, 10).join(' , ') + ' | on=' + onclicks.slice(0, 5).join(' , '));
  // try the usual urls
  const cands = [...new Set([...ajax, ...onclicks].map(u => { try { return new URL(u, v.url).href; } catch (e) { return null; } }).filter(Boolean))];
  for (const u of ['/Apps/FOP/COBS/Lines/' + pkg + '/Seniority', '/Apps/FOP/COBS/Lines/Seniority/' + pkg, '/Apps/FOP/COBS/Seniority/' + pkg, '/Apps/FOP/COBS/Lines/' + pkg + '/GetSeniority'].map(x => 'https://saudia.sv.net' + x).concat(cands)) {
    try {
      const r = await request(jar, u, { headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/html, */*' } });
      const t = await r.text(), ct = r.headers.get('content-type') || '';
      if (r.status !== 200 || t.length < 200) { log('[seniority] try ' + shortPath(u) + ' → ' + r.status + ' bytes=' + t.length); continue; }
      let info;
      try { const j = JSON.parse(t); const arr = Array.isArray(j) ? j : (Object.values(j).find(Array.isArray) || []); info = 'json rows=' + arr.length + ' fields=' + (arr[0] ? Object.keys(arr[0]).join(',') : ''); }
      catch (e) { const tb = tables(t); info = 'html tables=' + tb.length + (tb[0] ? ' headers=' + (tb[0][0] || []).join('|') + ' rows=' + tb[0].length : ''); }
      log('[seniority] ✓ ' + shortPath(u) + ' → ' + r.status + ' ' + ct.split(';')[0] + ' ' + info);
      if (/senior|date|join|rows=[1-9]/i.test(info)) return;
    } catch (e) { log('[seniority] ' + shortPath(u) + ' failed ' + e.message); }
  }
}
exports.cobsSeniorityProbe = cobsSeniorityProbe;
// Seniority list for a base/category (Crew ID + Seniority Date), from the COBS bid seniority page.
// Returns { staffNumber: 'yyyy-mm-dd' }. Only the dates are kept; names are read but not stored or logged.
const SEN_URL = 'https://saudia.sv.net/Apps/FOP/COBS/bidseniority/2026/12/JED/GD/13';
function isoDate(v) {
  const s = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);          // Saudi dd/mm/yyyy
  if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  const d = Date.parse(s); return isNaN(d) ? '' : new Date(d).toISOString().slice(0, 10);
}
async function cobsSeniorityList(jar) {
  const r = await request(jar, SEN_URL, { headers: { Accept: 'text/html, */*' } });
  const t = await r.text();
  const tb = tables(t)[0] || [];
  const head = (tb[0] || []).map(h => String(h).trim().toLowerCase());
  const iId = head.findIndex(h => /crew\s*id|staff/.test(h)), iDate = head.findIndex(h => /senior.*date/.test(h));
  const out = Object.create(null);
  if (iId < 0 || iDate < 0) { log('[senlist] status=' + r.status + ' rows=' + tb.length + ' columns not found'); return out; }
  for (const row of tb.slice(1)) {
    const id = String(row[iId] || '').replace(/\D/g, ''), d = isoDate(row[iDate]);
    if (id && d) out[id] = d;
  }
  log('[senlist] status=' + r.status + ' rows=' + Object.keys(out).length + ' of ' + (tb.length - 1));
  return out;
}
exports.cobsSeniorityList = cobsSeniorityList; exports.isoDate = isoDate;


exports.cobsPerson = cobsPerson; exports.cobsPersonProbe = cobsPersonProbe;
exports.cobsCrewProbe = cobsCrewProbe;
exports.flightCapacity = flightCapacity; exports.tables = tables;
exports.signIn = signIn; exports.explore = explore; exports.exploreTargets = exploreTargets;
