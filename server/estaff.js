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
exports.diag = () => LOG.slice();

const cfgOf = html => { const m = html.match(/\$Config\s*=\s*(\{[\s\S]*?\});\s*\n/); if (!m) return null; try { return JSON.parse(m[1]); } catch (e) { return null; } };
const attr = (tag, a) => { const m = tag.match(new RegExp('\\b' + a + '\\s*=\\s*"([^"]*)"', 'i')) || tag.match(new RegExp('\\b' + a + "\\s*=\\s*'([^']*)'", 'i')); return m ? m[1].replace(/&amp;/g, '&') : ''; };
function forms(html, base) {
  const out = [];
  for (const f of html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)) {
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

async function signIn({ username, password }, start = HOME, jar = new Jar()) {
  let res = await request(jar, start), url = res.url || start, html = await res.text();
  log('start → ' + res.status + ' ' + host(url));
  let posted = 0;
  for (let step = 0; step < 12; step++) {
    const cfg = cfgOf(html);
    if (cfg) {
      const pg = cfg.pgid || cfg.sPageId || '';
      log('ms page=' + pg + (cfg.sErrorCode ? ' err=' + cfg.sErrorCode : '') + (cfg.urlPost ? ' post=' + host(new URL(cfg.urlPost, 'https://login.microsoftonline.com').href) : ''));
      // 50058 = 'no one signed in yet' on the first page: normal, carry on and sign in. Real errors only count after we sent the password.
      if (cfg.sErrorCode && (posted || !/^(50058|16000|50072|50074|50076)$/.test(String(cfg.sErrorCode))) && String(cfg.sErrorCode) !== '50058') { const c = String(cfg.sErrorCode); const e = new Error('MS ' + c); e.code = /^(50126|50034)$/.test(c) ? 'AUTH' : /^(50074|50076|50079|50072)$/.test(c) ? 'MFA' : /^(50053)$/.test(c) ? 'LOCKED' : 'MS'; throw e; }
      if (/ConvergedTFA|ConvergedProofUp|ConvergedChangePassword|ConvergedRemoteConnect/i.test(pg)) { const e = new Error('MFA'); e.code = 'MFA'; log('needs extra verification: ' + pg); throw e; }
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
        if (posted >= 2) { const e = new Error('Microsoft kept asking for the password'); e.code = 'FLOW'; throw e; }
        posted++;
        res = await post(jar, new URL(cfg.urlPost, base).href, { i13: '0', login: username, loginfmt: username, type: '11', LoginOptions: '3', passwd: password, ps: '2', canary, ctx, hpgrequestid: cfg.sessionId || '', flowToken: flow, NewUser: '1', fspost: '0', i21: '0', CookieDisclosure: '0', IsFidoSupported: '0', isSignupPost: '0', i19: '20000' });
      } else { log('unknown Microsoft page, stopping'); break; }
      url = res.url || url; html = await res.text(); continue;
    }
    // ADFS / company page or an auto-posting form (id_token / SAML back to the site)
    const fs = forms(html, url);
    const pw = fs.find(f => Object.keys(f.fields).some(k => /pass/i.test(k)) || /UserName|Password/.test(html.slice(0, 50000)) && Object.keys(f.fields).some(k => /user/i.test(k)));
    if (pw) {
      const d = { ...pw.fields }; for (const k of Object.keys(d)) { if (/user|login|email/i.test(k)) d[k] = username; if (/pass/i.test(k)) d[k] = password; }
      if (!Object.keys(d).some(k => /pass/i.test(k))) { d.UserName = username; d.Password = password; d.AuthMethod = d.AuthMethod || 'FormsAuthentication'; }
      log('company sign-in form at ' + host(pw.action) + ' fields=' + Object.keys(d).join(','));
      res = await post(jar, pw.action, d); url = res.url || pw.action; html = await res.text(); continue;
    }
    const auto = fs.find(f => f.method === 'POST' && Object.keys(f.fields).some(k => /code|id_token|SAMLResponse|wresult|state/i.test(k)));
    if (auto) { log('auto form → ' + host(auto.action) + ' fields=' + Object.keys(auto.fields).join(',')); res = await post(jar, auto.action, auto.fields); url = res.url || auto.action; html = await res.text(); continue; }
    break;
  }
  log('end at ' + host(url) + ' status=' + res.status + ' title=' + ((html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '').trim().slice(0, 60));
  if (/login\.microsoftonline/i.test(url)) { const e = new Error('Sign-in did not finish'); e.code = 'FLOW'; throw e; }
  return { jar, html, url };
}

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
async function explore(creds) {
  const { jar, html, url } = await signIn(creds);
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
exports.signIn = signIn; exports.explore = explore;
