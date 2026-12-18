/* Sama — Next-duty card, trip (pairing) timeline and flight page. Loaded after track.js. */
(function () {
  'use strict';
  const T = (en, ar) => (typeof isEN === 'function' && isEN() ? en : ar);
  const H = 3600000, M = 60000;
  const tz = c => (window.tzOf && tzOf(c)) || 'UTC';
  const loc = () => (typeof isEN === 'function' && isEN() ? 'en-GB' : 'ar-SA-u-nu-latn');
  const f = (ts, z, o) => { try { return new Intl.DateTimeFormat(loc(), Object.assign({ timeZone: z }, o)).format(new Date(ts)); } catch (e) { return ''; } };
  const hhmm = (ts, z) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ts)); } catch (e) { return '--:--'; } };
  const dkey = (ts, z) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts)); } catch (e) { return new Date(ts).toISOString().slice(0, 10); } };
  const dmy = (ts, z) => f(ts, z, { day: '2-digit', month: 'short', year: 'numeric' });
  const dm = (ts, z) => f(ts, z, { day: 'numeric', month: 'short' });
  const dmt = (ts, z) => f(ts, z, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  // Hotel to airport transit (minutes). Default 60; pickup = next report minus this.
  const transitMin = () => Math.min(180, Math.max(15, +((S.prefs && S.prefs.transit) || 60)));
  window.cdHTML = t => { const df = t - Date.now(); const txt = df <= 0 ? T('Pickup time passed', 'وقت البك أب مرّ') : (Math.floor(df / 36e5) + 'h ' + String(Math.floor(df % 36e5 / 6e4)).padStart(2, '0') + 'm'); return '⏳ ' + T('Pickup in ', 'باقي على البك أب ') + txt; };
  setInterval(() => document.querySelectorAll('.tp-cd').forEach(el => { el.textContent = window.cdHTML(+el.dataset.t); }), 30000);
  const dur = ms => { let m = Math.max(0, Math.round(ms / M)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60; return (d ? d + T('d ', 'ي ') : '') + (d || h ? h + 'h ' : '') + String(mm).padStart(d || h ? 2 : 1, '0') + 'm'; };
  const longDur = ms => { let m = Math.max(0, Math.round(ms / M)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60; return [d ? d + T(d > 1 ? ' days' : ' day', ' يوم') : '', h ? h + 'h' : '', mm ? mm + 'min' : ''].filter(Boolean).join(' ') || '0min'; };
  const repT = d => { let r = report(d), dp = departure(d); return r > dp ? r - 864e5 : r; };
  // later legs of a duty (you checked in for the first leg): count down to departure, not report
  const cdT = d => d.cont ? departure(d) + (+d.delay || 0) * 60000 : repT(d);
  // high-speed Wi-Fi fleet (Cabin Crew Information Bulletin IFS/130/159/26, 13 Dec 2026)
  const HSI_TAILS = new Set(["HZAS51","HZAS53","HZAS54","HZAS55","HZAS56","HZAS57","HZAS58","HZAS59","HZAS60","HZAS61","HZAS62","HZAS63","HZAS64","HZAS65","HZAS66","HZAS67","HZAS68","HZAS72","HZAS73","HZAS74","HZAS75","HZAS76","HZAS79","HZASC","HZASD","HZASE","HZASF","HZASJ","HZASK","HZASL","HZASN","HZASO","HZASP","HZASQ","HZASU","HZASV","HZASW","HZASAA","HZASAB","HZASAC","HZASAD","HZASAE","HZASAH","HZASBA","HZASBB","HZASBC","HZASBE","HZAQA","HZAQH","HZAQJ","HZAQK","HZAQL","HZAQG"].map(x => x));
  const hsWifi = d => HSI_TAILS.has(regOf(d));
  window.hsWifi = hsWifi;
  const regOf = d => { const m = String(d.aircraft || '').toUpperCase().replace(/\s+/g, '').match(/^HZ-?([A-Z0-9]{3,4})$/); return m ? 'HZ' + m[1] : ''; };
  const acLine = d => [d.equipment, regOf(d) || (d.aircraft && !regOf(d) ? d.aircraft : '')].filter(Boolean).join(' · ');
  const service = d => d.service || (d.minutes >= 360 ? T('Long haul', 'رحلة طويلة') : d.minutes >= 180 ? T('Medium haul', 'رحلة متوسطة') : T('Short haul', 'رحلة قصيرة'));
  const svc = d => d.service ? d.service : d.minutes >= 360 ? 'LH' : d.minutes >= 180 ? 'MH' : 'SH';
  const SV = { plane: '<path transform="rotate(90 12 12)" fill="currentColor" stroke="none" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>', report: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>', release: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', bed: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8M2 16h20M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>', check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>', tag: '<path d="M3 7v10M21 7v10M7 7h10v10H7z"/>', seat: '<path d="M7 4v9a2 2 0 0 0 2 2h7l2 5M7 13h9"/>', moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>', grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>', chev: '<path d="m9 6 6 6-6 6"/>' };
  const ic = (k, s) => '<svg viewBox="0 0 24 24" width="' + (s || 16) + '" height="' + (s || 16) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SV[k] + '</svg>';

  /* ================= Next duty card ================= */
  // shows the new (actual/estimated) time in red with the scheduled time struck through, like Crew Access
  const tNew = (sched, neu) => neu && neu !== sched ? '<span class="nd-t t-late">' + esc(neu) + '</span><s class="t-old">' + esc(sched) + '</s>' : '<span class="nd-t">' + esc(sched) + '</span>';
  window.tNew = tNew;
  const delayTag = d => d.delay ? '<span class="t-tag ' + (d.delay > 0 ? 'late' : 'early') + '">' + (d.delay > 0 ? T('Delayed', 'متأخرة') + ' ' + dur(d.delay * M) : T('Early', 'مبكرة') + ' ' + dur(-d.delay * M)) + '</span>' : '';
  window.delayTag = delayTag;
  (function () { const st = document.createElement('style'); st.textContent = '.nx2{padding:18px 18px 14px}.nx2-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.nx2-k{font-size:11px;letter-spacing:.14em;color:#ffc65c;font-weight:700;display:flex;align-items:center;gap:6px}.nx2-no{font-size:13px;color:var(--muted);font-weight:600}.nx2-route{display:flex;align-items:center;justify-content:space-between;gap:8px}.nx2-end{display:flex;flex-direction:column;gap:2px}.nx2-end b{font-size:34px;letter-spacing:.02em}.nx2-end small{font-size:15px;color:#3ddc97;font-weight:600}.nx2-r{text-align:right}.nx2-arrow{opacity:.45;color:var(--muted)}.nx2-day{font-size:12px;color:var(--muted);margin-top:10px}.nx2-cd{margin:16px 0 14px;display:flex;justify-content:space-between;align-items:baseline}.nx2-cd small{color:var(--muted);font-size:12px}.nx2-cd .nd-boxes{display:block;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}.nx2-cd .nd-boxes b{font-size:20px;background:none!important;border:0!important;padding:0!important;min-width:0!important;box-shadow:none!important}.nx2-cd .nd-boxes small{font-size:12px;color:var(--muted);margin:0 8px 0 2px;font-weight:500}.nx2-cells{display:grid;border-top:1px solid #1f2a37;padding-top:12px}.nx2-cells div{display:flex;flex-direction:column;gap:2px;text-align:left}.nx2-cells b{font-size:15px}.nx2-cells small{font-size:11px;color:var(--muted)}'; document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = '#main .row:first-child h1{font-size:24px;line-height:1.15}.nx2{padding:14px 14px 12px}.nx2-top{margin-bottom:10px}.nx2-end b{font-size:28px}.nx2-end small{font-size:14px}.nx2-day{margin-top:8px}.nx2-cd{margin:12px 0 10px}.nx2-cd .nd-boxes b{font-size:17px}.nx2-cd .nd-boxes small{font-size:11px}.nx2-cells{padding-top:10px}.nx2-cells b{font-size:14px}'; document.head.appendChild(st); })();
  /* Roster calendar: no outlines, no pills, brighter text */
  (function () { const st = document.createElement('style'); st.textContent =
    '.cal2 .cd{border:0!important;border-radius:10px!important;background:none!important;box-shadow:none!important;padding:6px 0!important;min-height:0!important}' +
    '.cal2 .cd b{background:none!important;border:0!important;color:#f1f6ff!important;font-weight:700!important;min-width:0!important;padding:0!important}' +
    '.cal2 .cd i{color:#e4ecf8!important}' +
    '.cal2 .cd small{color:#b7c6dd!important}' +
    '.cal2 .cd.td b{background:#1fbf7a!important;color:#fff!important;border-radius:999px!important;padding:1px 8px!important}' +
    '.cal2 .cd.sel{background:#ffffff0d!important;border-radius:10px!important}';
    document.head.appendChild(st); })();
  /* Brighter palette: lighter background and cards, softer text */
  (function () { const st = document.createElement('style'); st.textContent =
    'html body{background:#0c2a20!important;color:#f1f6ff!important}' +
    'html body .tabbar,html body nav{background:#0c2a20!important}' +
    'html body .card{background:#1e2a47!important}' +
    'html body .muted,html body .small{color:#bccbe3!important}';
    document.head.appendChild(st); })();
  /* Roster: airy look. no card boxes, soft day tiles, flight days as gradient tiles */
  (function () { const st = document.createElement('style'); st.textContent =
    '.card:has(.cal2){background:none!important;border:0!important;box-shadow:none!important;padding:0!important}' +
    '.cal2{gap:6px!important;margin:6px 0 0!important}' +
    '.cal2 .cd{background:#ffffff0a!important;border-radius:16px!important;padding:8px 0 6px!important;min-height:78px}' +
    '.cal2 .cd:has(i:not(:empty)){background:#ffffff14!important;box-shadow:inset 0 0 0 1px #ffffff1f!important}' +
    '.cal2 .cd:has(i:not(:empty)) b,.cal2 .cd:has(i:not(:empty)) small{color:#f1f6ff!important}' +
    '.cal2 .cd.td{outline:2px solid #7fe0b4;outline-offset:2px;border-radius:16px}' +
    '.cal2 .cd.td b{background:#ffffff!important;color:#17213a!important}' +
    '.cal2 .cd i{font-size:14px!important}' +
    '.cal2 .cd small{font-size:10.5px!important;letter-spacing:.6px;font-weight:700!important}' +
    '.wk2{margin-bottom:2px}.calendar .weekday{font-size:11px;letter-spacing:1px;color:#8ea3c6!important;text-transform:uppercase}';
    document.head.appendChild(st); })();
  /* Floating aircraft pill on the flight page (sticks to the bottom of the sheet) */
  (function () { const st = document.createElement('style'); st.textContent = '.fd-float{position:sticky;bottom:12px;align-self:flex-start;margin:12px 0 0;width:max-content;max-width:100%;display:flex;align-items:center;gap:6px;background:#0b1424e8;border:1px solid #ffffff26;border-radius:999px;padding:8px 14px;font-weight:700;font-size:13px;color:#e9f0fb;box-shadow:0 8px 20px #0008;z-index:5}'; document.head.appendChild(st); })();
  /* Roster day colours: deadhead orange, international green, domestic blue, days off/bank purple, training blue */
  (function () { const st = document.createElement('style'); st.textContent = '.cal2 .cd.c-dh:has(i:not(:empty)){background:#ff9a3d1f!important;box-shadow:inset 0 0 0 1px #ff9a3d80!important}.cal2 .cd.c-dh:has(i:not(:empty)) b,.cal2 .cd.c-dh:has(i:not(:empty)) small,.cal2 .cd.c-dh:has(i:not(:empty)) i{color:#ff9a3d!important}.cal2 .cd.c-intl:has(i:not(:empty)){background:#3ddc971f!important;box-shadow:inset 0 0 0 1px #3ddc9780!important}.cal2 .cd.c-intl:has(i:not(:empty)) b,.cal2 .cd.c-intl:has(i:not(:empty)) small,.cal2 .cd.c-intl:has(i:not(:empty)) i{color:#3ddc97!important}.cal2 .cd.c-dom:has(i:not(:empty)){background:#4cc2ff1f!important;box-shadow:inset 0 0 0 1px #4cc2ff80!important}.cal2 .cd.c-dom:has(i:not(:empty)) b,.cal2 .cd.c-dom:has(i:not(:empty)) small,.cal2 .cd.c-dom:has(i:not(:empty)) i{color:#4cc2ff!important}.cal2 .cd.off:has(i:not(:empty)){background:#b57bff1f!important;box-shadow:inset 0 0 0 1px #b57bff80!important}.cal2 .cd.off:has(i:not(:empty)) b,.cal2 .cd.off:has(i:not(:empty)) small,.cal2 .cd.off:has(i:not(:empty)) i{color:#b57bff!important}.cal2 .cd.lv:has(i:not(:empty)){background:#b57bff1f!important;box-shadow:inset 0 0 0 1px #b57bff80!important}.cal2 .cd.lv:has(i:not(:empty)) b,.cal2 .cd.lv:has(i:not(:empty)) small,.cal2 .cd.lv:has(i:not(:empty)) i{color:#b57bff!important}.cal2 .cd.trn:has(i:not(:empty)){background:#ffc65c1f!important;box-shadow:inset 0 0 0 1px #ffc65c80!important}.cal2 .cd.trn:has(i:not(:empty)) b,.cal2 .cd.trn:has(i:not(:empty)) small,.cal2 .cd.trn:has(i:not(:empty)) i{color:#ffc65c!important}.cal2 .cd.mtg:has(i:not(:empty)){background:#d2b3ff1f!important;box-shadow:inset 0 0 0 1px #d2b3ff80!important}.cal2 .cd.mtg:has(i:not(:empty)) b,.cal2 .cd.mtg:has(i:not(:empty)) small,.cal2 .cd.mtg:has(i:not(:empty)) i{color:#d2b3ff!important}';
    document.head.appendChild(st); })();
  /* Roster: flat. no tiles, no outlines. flight type shows as colour on the icon and code */
  (function () { const st = document.createElement('style'); st.textContent =
    '.cal2 .cd.cd{background:none!important;border:0!important;box-shadow:none!important;border-radius:0!important;padding:6px 0!important}' +
    '.cal2 .cd.cd:has(i:not(:empty)){background:none!important;box-shadow:none!important;border:0!important}' +
    '.cal2 .cd.cd.td b{background:none!important;color:#3ddc97!important;border-radius:0!important;padding:0!important;text-decoration:underline;text-underline-offset:4px}' +
    '.cal2 .cd.cd.td{outline:none!important;box-shadow:none!important}.cd.cd.td{background:rgba(255,255,255,.16)!important;box-shadow:inset 0 0 0 1.5px #ffffff!important;border-radius:12px!important}' +
    '.cal2 .cd.cd.sel{background:none!important}' +
    '.cal2 .cd.cd b{background:none!important;color:#e9f0fb!important;font-weight:600!important}' +
    '.cal2 .cd.cd i{font-size:18px!important;height:auto!important}' +
    '.cal2 .cd.cd small{font-size:10px!important;letter-spacing:.8px}' +
    '.cal2 .wk2{row-gap:10px!important}';
    document.head.appendChild(st); })();
  /* Buttons: flat, soft fill, no blue outline rings */
  (function () { const st = document.createElement('style'); st.textContent =
    'html body button{border:0!important;border-radius:999px!important;background:#ffffff0d!important;color:#dfe9ff!important;box-shadow:none!important;font-weight:600!important}' +
    'html body button.primary,html body button.btn.primary{background:#1fbf7a!important;color:#ffffff!important}' +
    'html body .iconbtn{border:0!important;border-radius:12px!important;background:#ffffff0d!important;width:40px;height:40px}' +
    'html body nav button,html body .tabbar button{background:none!important;border:0!important;border-radius:14px!important}' +
    'html body .chip{border:0!important;border-radius:999px!important;background:#ffffff0d!important;color:#c9d8f0!important}' +
    'html body .chip.active{background:#1fbf7a!important;color:#fff!important}' +
    'html body .btn{border:0!important;border-radius:999px!important;background:#ffffff0d!important;color:#cfe0ff!important;box-shadow:none!important}' +
    'html body .btn.primary{background:#1fbf7a!important;color:#fff!important}';
    document.head.appendChild(st); })();
  /* Green accent instead of blue (buttons, active chip, next-flight banner, today) */
  (function () { const st = document.createElement('style'); st.textContent =
    'html body .btn.primary,html body button.primary{background:linear-gradient(135deg,#1fbf7a 0%,#0f8f5c 100%)!important;color:#fff!important;box-shadow:0 6px 16px #12a86a40!important}' +
    'html body .chip.active{background:linear-gradient(135deg,#1fbf7a 0%,#0f8f5c 100%)!important;color:#fff!important}' +
    'html body .hero.nx2,html body button.hero.nx2{border-radius:26px!important;background:linear-gradient(155deg,#4cc2ff 0%,#2a8fd6 55%,#1b64a8 100%)!important;border:1px solid #9ddcff!important;box-shadow:0 10px 30px rgba(76,194,255,.35),inset 0 1px 0 rgba(255,255,255,.25)!important}' +
    '.hero.nx2 .nx2-end small,.hero.nx2 .nx2-arrow{color:#eaf8ff!important}' +
    '.hero.nx2 .nx2-day,.hero.nx2 .nx2-cd small,.hero.nx2 .nx2-cells small,.hero.nx2 .nx2-no,.hero.nx2 .nx2-k{color:#ffffffe6!important}' +
    '.hero.nx2 .nx2-arrow{color:#ffffff!important;opacity:1!important}' +
    '.hero.nx2 .nd-boxes small{color:#ffffffb3!important}' +
    '.hero.nx2 .nx2-cells{border-top:1px solid rgba(255,255,255,.35)!important}' +
    '.cal2 .cd.cd.td b{color:#3ddc97!important;text-decoration-color:#3ddc97}';
    document.head.appendChild(st); })();
  /* CrewPays-style: eyebrow section labels, cabin load bars, NEW badges */
  (function () { const st = document.createElement('style'); st.textContent =
    '.section h2{font-size:11px!important;letter-spacing:.16em!important;text-transform:uppercase;color:#9fd9bd!important;font-weight:700!important}' +
    '.nx-row{grid-template-columns:auto 1fr auto auto!important;row-gap:6px}.nx-cab{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:2px}' +
    '.nx-cb{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;font-size:11px;color:#c9d8f0}.nx-cb small{letter-spacing:.8px;font-weight:700}.nx-cb i{height:4px;border-radius:4px;background:#ffffff1a;overflow:hidden;display:block}.nx-cb u{display:block;height:100%;background:#3ddc97;border-radius:4px}' +
    '.nb{display:inline-block;margin-inline-start:6px;font-size:9.5px;font-weight:800;letter-spacing:.12em;color:#06241a;background:#3ddc97;border-radius:999px;padding:2px 7px;font-style:normal;vertical-align:middle}';
    document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = '.ccom-line{margin-top:6px}.ccom-line.ok{color:#3ddc97}.ccom-line.bad{color:#ff6b6b}.ccom-ref{margin-left:6px;opacity:.55;font-size:9px;letter-spacing:.02em}'; document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = '.nx2-ccom{margin-top:8px;text-align:start}.nx2-ccom .ccom-line{margin-top:2px}'; document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = '.nd-star{width:13px;height:13px;fill:#c9b8ff;margin-inline-end:8px;vertical-align:middle;filter:drop-shadow(0 0 4px rgba(201,184,255,.8));animation:ndStar 3.6s ease-in-out infinite;transform-origin:center}@keyframes ndStar{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1.12)}}#ndcd,#ndcd *{color:var(--cd)!important}'; document.head.appendChild(st); })();
  /* Compact flight header chips: smaller type, smaller boxes */
  (function () { const st = document.createElement('style'); st.textContent = '.fd-head .fd-chip.wifi{font-size:9px;padding:2px 6px;border-radius:6px;line-height:1.2;white-space:nowrap}'; document.head.appendChild(st); })();
  /* Whole app slightly smaller (about 92%) */
  (function () { const st = document.createElement('style'); st.textContent = 'html body{zoom:.92}' +
    /* Keep the page slightly taller than the screen so it can scroll; WebKit then places the fixed bottom bar correctly. */
    'html body .shell{min-height:calc(100dvh / .92 + 2px)}'; document.head.appendChild(st); })();
  /* High-speed Wi-Fi chip on flights whose tail is in the fleet list */
  (function () { const st = document.createElement('style'); st.textContent = '.fd-chip.wifi{background:#3ddc9726;color:#3ddc97;box-shadow:inset 0 0 0 1px #3ddc9766}';
    document.head.appendChild(st); })();
  /* Full redesign pass: ink base, sky accent, glass cards, compact ticket next-duty */
  (function () { const st = document.createElement('style'); st.textContent = "\nhtml body{background:radial-gradient(900px 520px at 8% -8%,#15406a 0%,transparent 60%),radial-gradient(700px 480px at 110% 30%,#0f2d4d 0%,transparent 55%),#060b16!important;color:#eef6ff!important}\nhtml body .tabbar,html body nav{background:#0a1424e6!important;border:1px solid #ffffff14!important;border-radius:26px!important;backdrop-filter:blur(18px)!important;-webkit-backdrop-filter:blur(18px)!important;box-shadow:0 14px 40px #00000080!important}\nhtml body .card{background:linear-gradient(180deg,#111c33 0%,#0c1528 100%)!important;border:1px solid #ffffff12!important;border-radius:22px!important;box-shadow:0 12px 30px #00000059!important}\nhtml body h1,html body h2,html body h3{letter-spacing:-.02em!important;font-weight:800!important}\nhtml body .section h2{font-size:11px!important;letter-spacing:.2em!important;color:#7fd3ff!important}\nhtml body .btn.primary,html body button.primary{background:linear-gradient(135deg,#63d0ff 0%,#2f86e6 100%)!important;color:#03121f!important;box-shadow:0 8px 22px #3aa8ff40!important}\nhtml body .btn,html body button{background:#ffffff0c!important;color:#dbe9ff!important}\nhtml body .chip.active{background:linear-gradient(135deg,#63d0ff,#2f86e6)!important;color:#03121f!important}\nhtml body .iconbtn{border-radius:999px!important}\n/* next duty: compact sky ticket */\nhtml body .hero.nx2,html body button.hero.nx2{display:block!important;padding:16px 18px!important;border-radius:22px!important;background:linear-gradient(135deg,#7ad8ff 0%,#3aa6f0 50%,#2b74d4 100%)!important;border:0!important;box-shadow:0 14px 34px #3aa8ff47!important;color:#03121f!important;text-align:start!important;min-height:0!important}\nhtml body .hero.nx2 *{color:inherit}\nhtml body .hero.nx2 .nx2-top{display:flex!important;justify-content:space-between!important;align-items:center!important;margin:0 0 12px!important}\nhtml body .hero.nx2 .nx2-k{color:#03121f!important;font-size:11px!important;letter-spacing:.18em!important;font-weight:800!important}\nhtml body .hero.nx2 .nx2-k .nd-dot{background:#03121f!important;box-shadow:none!important}\nhtml body .hero.nx2 .nx2-no{color:#03121f!important;opacity:.7;font-weight:800!important}\nhtml body .hero.nx2 .nx2-route{display:grid!important;grid-template-columns:1fr auto 1fr!important;align-items:center!important;gap:6px!important;padding:6px 0 12px!important;border-bottom:1px dashed #03121f55!important}\nhtml body .hero.nx2 .nx2-end{display:flex!important;flex-direction:column!important;gap:2px!important}\nhtml body .hero.nx2 .nx2-end b{font-size:30px!important;font-weight:900!important;letter-spacing:-.01em!important;line-height:1!important}\nhtml body .hero.nx2 .nx2-end small{font-size:14px!important;font-weight:700!important;color:#03121fb3!important}\nhtml body .hero.nx2 .nx2-r{text-align:end!important;align-items:flex-end!important}\nhtml body .hero.nx2 .nx2-arrow{color:#03121f!important;opacity:.85!important;text-align:center!important}\nhtml body .hero.nx2 .nx2-day{font-size:12px!important;font-weight:700!important;color:#03121fb3!important;margin:8px 0 0!important}\nhtml body .hero.nx2 .nx2-cd{display:flex!important;justify-content:space-between!important;align-items:center!important;margin:12px 0 0!important}\nhtml body .hero.nx2 .nx2-cd small{font-size:12px!important;font-weight:700!important;color:#03121fb3!important;letter-spacing:.04em}\nhtml body .hero.nx2 .nd-boxes{font-size:18px!important;font-weight:900!important}\nhtml body .hero.nx2 .nd-boxes b{font-size:18px!important;color:#03121f!important}\nhtml body .hero.nx2 .nd-boxes small{font-size:10.5px!important;color:#03121fb3!important}\nhtml body .hero.nx2 .nx2-cells{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:8px!important;margin:12px 0 0!important;padding:10px 0 0!important;border-top:1px solid #03121f33!important;text-align:start!important}\nhtml body .hero.nx2 .nx2-cells div{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:1px!important}\nhtml body .hero.nx2 .nx2-cells b{font-size:15px!important;font-weight:800!important;color:#03121f!important}\nhtml body .hero.nx2 .nx2-cells small{font-size:10.5px!important;letter-spacing:.06em;color:#03121fb3!important;text-transform:uppercase}\n";
    document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = "\nhtml body .hero.nx2,html body button.hero.nx2{padding:12px 14px!important;border-radius:14px!important;background:linear-gradient(120deg,#5eead4 0%,#38bdf8 38%,#6366f1 72%,#a855f7 100%)!important;box-shadow:0 10px 26px #6366f13d!important;min-height:0!important}\nhtml body .hero.nx2 .nx2-top{margin:0 0 8px!important}\nhtml body .hero.nx2 .nx2-k{font-size:10px!important;letter-spacing:.14em!important}\nhtml body .hero.nx2 .nx2-no{font-size:12px!important}\nhtml body .hero.nx2 .nx2-route{padding:2px 0 8px!important}\nhtml body .hero.nx2 .nx2-end b{font-size:22px!important}\nhtml body .hero.nx2 .nx2-end small{font-size:11px!important}\nhtml body .hero.nx2 .nx2-arrow{font-size:14px!important}\nhtml body .hero.nx2 .nx2-day{font-size:11px!important;margin:4px 0 0!important}\nhtml body .hero.nx2 .nx2-cd{margin:8px 0 0!important}\nhtml body .hero.nx2 .nx2-cd small{font-size:10px!important}\nhtml body .hero.nx2 .nd-boxes{font-size:14px!important}\nhtml body .hero.nx2 .nd-boxes b{font-size:14px!important}\nhtml body .hero.nx2 .nx2-cells{gap:6px!important;margin:8px 0 0!important;padding:8px 0 0!important}\nhtml body .hero.nx2 .nx2-cells b{font-size:12px!important}\nhtml body .hero.nx2 .nx2-cells small{font-size:9px!important}\nhtml body .nx-wrap{border-radius:12px!important;padding:8px 10px!important;margin:8px 0 10px!important;background:linear-gradient(135deg,#1a1c3a 0%,#0f2238 55%,#0b2a2a 100%)!important;border:1px solid #a78bfa33!important;box-shadow:0 8px 20px #0000004d!important}\nhtml body .nx-wrap .nx-head{font-size:9px!important;letter-spacing:.16em!important;color:#c4b5fd!important;padding-bottom:2px!important}\nhtml body .nx-wrap .nx-row{padding:5px 0!important;font-size:11px!important}\nhtml body .nx-wrap .nx-row b{font-size:12px!important;color:#fde68a!important}\nhtml body .nx-wrap .nx-rt{font-size:10px!important;color:#7dd3fc!important}\nhtml body .nx-wrap .nx-ld{color:#5eead4!important}\nhtml body .nx-wrap .nx-cab{gap:6px!important;margin-top:0!important}\nhtml body .nx-wrap .nx-cb{font-size:9px!important;gap:5px!important}\nhtml body .nx-wrap .nx-cb small{color:#f0abfc!important}\nhtml body .nx-wrap .nx-cb i{height:3px!important;background:#ffffff14!important}\nhtml body .nx-wrap .nx-cb u{background:linear-gradient(90deg,#facc15,#fb923c)!important}\nhtml body .nx-wrap .nx-cb:last-child small{color:#67e8f9!important}\nhtml body .nx-wrap .nx-cb:last-child u{background:linear-gradient(90deg,#22d3ee,#34d399)!important}\n"; document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = "\nhtml body .hero.nx2,html body button.hero.nx2{background:linear-gradient(135deg,#1a1c3a 0%,#0f2238 55%,#0b2a2a 100%)!important;border:1px solid #a78bfa33!important;box-shadow:0 8px 20px #0000004d!important;color:#eef6ff!important;padding:14px 16px!important}\nhtml body .hero.nx2 *{color:#eef6ff}\nhtml body .hero.nx2 .nx2-k{color:#c4b5fd!important;font-size:11px!important;letter-spacing:.16em!important}\nhtml body .hero.nx2 .nx2-no{color:#fde68a!important;font-size:14px!important;font-weight:900!important;opacity:1!important}\nhtml body .hero.nx2 .nx2-route{border-bottom:1px dashed #a78bfa55!important;padding:4px 0 10px!important}\nhtml body .hero.nx2 .nx2-end b{color:#fde68a!important;font-size:28px!important}\nhtml body .hero.nx2 .nx2-end small{color:#67e8f9!important;font-size:14px!important;font-weight:800!important}\nhtml body .hero.nx2 .nx2-arrow{color:#67e8f9!important;opacity:1!important}\nhtml body .hero.nx2 .nx2-day{color:#c4b5fd!important;font-size:13px!important;font-weight:800!important}\nhtml body .hero.nx2 .nx2-cd{margin:10px 0 0!important}\nhtml body .hero.nx2 .nx2-cd small{color:#c4b5fd!important;font-size:12px!important}\nhtml body .hero.nx2 .nd-boxes,html body .hero.nx2 .nd-boxes b{color:#67e8f9!important;font-size:18px!important;font-weight:900!important}\nhtml body .hero.nx2 .nd-boxes small{color:#c4b5fd!important;font-size:11px!important}\nhtml body .hero.nx2 .nx2-cells{border-top:1px solid #a78bfa33!important;margin:10px 0 0!important;padding:10px 0 0!important;gap:8px!important}\nhtml body .hero.nx2 .nx2-cells b{color:#5eead4!important;font-size:15px!important}\nhtml body .hero.nx2 .nx2-cells small{color:#c4b5fd!important;font-size:10px!important}\n"; document.head.appendChild(st); })();
  (function () { const st = document.createElement('style'); st.textContent = "\nhtml body .hero.nx2,html body button.hero.nx2{padding:10px 14px!important;border-radius:14px!important}\nhtml body .hero.nx2 .nx2-top{margin:0 0 4px!important}\nhtml body .hero.nx2 .nx2-route{padding:2px 0 6px!important}\nhtml body .hero.nx2 .nx2-end b{font-size:24px!important}\nhtml body .hero.nx2 .nx2-end small{font-size:12px!important}\nhtml body .hero.nx2 .nx2-day{margin:2px 0 0!important;font-size:12px!important}\nhtml body .hero.nx2 .nx2-cd{margin:6px 0 0!important}\nhtml body .hero.nx2 .nd-boxes,html body .hero.nx2 .nd-boxes b{font-size:16px!important}\n"; document.head.appendChild(st); })();

  (function () { const st = document.createElement('style'); st.textContent = '.cal-top{position:fixed;top:var(--hdr,72px);left:0;right:0;max-width:600px;margin:0 auto;z-index:4;background:#060b16;padding:6px 16px 6px;border-bottom:1px solid rgba(255,255,255,.06)}.cal-top .row{margin:0}.cal-top h1,.cal-top .brand-title{font-size:26px!important}.cal-top .small{margin:2px 0 0!important}html body .btn.cal-today{position:fixed;right:16px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:6;min-height:0;padding:10px 18px;box-shadow:0 8px 20px #0008!important;background:#3ddc97!important;color:#04110b!important;border:0!important;font-weight:700}';
    document.head.appendChild(st); })();
  /* Roster: compact summary, stacked months (oldest to next month), opens at the active month */
  (function () {
    const addM = (k, n) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
    window._calGo = true;
    window.goToday = function () { month = monthNow(); selected = ''; window._calGo = true; render(); };
    window.calendar = function () {
      const cur = month, nowM = monthNow(), nextM = addM(nowM, 1);
      const dm = S.duties.map(d => d.date.slice(0, 7)).filter(Boolean).sort();
      const back = addM(nowM, -6); const startM = dm.length && dm[0] < back ? dm[0] : back;
      const endM = dm.length && dm[dm.length - 1] > nextM ? dm[dm.length - 1] : nextM;
      const wk = ['أحد','اثن','ثلا','أرب','خمي','جمع','سبت'].map(x => '<span class="weekday">' + x + '</span>').join('');
      let blocks = '', active = null;
      for (let k = startM, g = 0; k <= endM && g < 240; k = addM(k, 1), g++) {
        month = k;
        const st = stats(monthDuties());
        if (k === cur) active = st;
        const dt = new Date(k + '-01T00:00:00Z');
        const days = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
        blocks += '<div class="card stack mo" id="mo-' + k + '"><div class="row"><h2>' + monthName(k) + '</h2><span class="muted small ltr">' + hm(st.minutes) + ' · ' + st.flights + '</span></div><div class="calendar">' + wk + '</div>' + weekRows(days, dt.getUTCDay()) + '</div>';
      }
      month = cur;
      const a = active || stats(monthDuties());
      const go = window._calGo; window._calGo = false;
      setTimeout(() => { const ct = document.querySelector('.cal-top'), sp = document.querySelector('.cal-spacer'); if (ct && sp) sp.style.height = ct.offsetHeight + 'px'; const h = document.querySelector('header'); if (h) document.documentElement.style.setProperty('--hdr', Math.round(h.getBoundingClientRect().bottom) + 'px'); if (go) { const e = document.getElementById('mo-' + cur); if (e) e.scrollIntoView({ block: 'start' }); } }, 0);
      const head = '<div class="row">' + title('Roster', '') + '</div>';
      const strip = '<div class="row small" style="justify-content:space-around;margin:6px 0 12px"><span><b class="ltr">' + hm(a.minutes) + '</b> <span class="muted">block</span></span><span><b>' + a.flights + '</b> <span class="muted">flights</span></span><span><b>' + a.off + '</b> <span class="muted">days off</span></span></div>';
      const nav = '<div class="row small"><button class="btn" onclick="goToday()">اليوم</button></div>';
      const sel = selected ? '<div class="row"><h2>' + esc(selected) + '</h2></div>' + (dayGroups(S.duties.filter(d => d.date === selected)) || '') : '';
      return '<div class="cal-top">' + head + '</div><div class="cal-spacer"></div>' + blocks + LEGEND + sel + '<button class="btn cal-today" onclick="goToday()">Today</button>';
    };
  })();
  /* ================= Sync button: visible progress, then a quiet confirmation ================= */
  (function () { const st = document.createElement('style'); st.textContent =
    '.sy-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#3ddc97;margin-inline-end:8px;vertical-align:middle;animation:syPulse 1s ease-in-out infinite}' +
    '@keyframes syPulse{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.15)}}' +
    '.sy-ok{color:#3ddc97;font-weight:700}' +
    '.cal2 .cd b{font-size:12.5px;font-weight:600}.cal2{gap:3px!important}.cal2 .cd{padding:4px 2px!important}' +
    '.cal2 .cd i{font-size:9px!important}'; document.head.appendChild(st); })();
  const _pSyncNow = window.pSyncNow;
  window.pSyncNow = async function () {
    const b = document.querySelector('[onclick="pSyncNow()"]');
    const label = b ? b.textContent : '';
    if (b) { b.disabled = true; b.innerHTML = '<i class="sy-dot"></i>' + T('Syncing…', 'جاري المزامنة…'); }
    try { return await _pSyncNow.apply(this, arguments); }
    finally {
      if (b && b.isConnected) { b.disabled = false; b.innerHTML = '<span class="sy-ok">✓</span> ' + T('Synced', 'تمت المزامنة'); setTimeout(() => { if (b.isConnected) b.textContent = label; }, 2000); }
    }
  };

  window.nextCard = function (d) {
    const needAlerts = window.P && P.token && window.Notification && Notification.permission !== 'granted';
    const banner = needAlerts ? '<button class="card nd-alert" onclick="portalPush()">' + ic('clock', 18) + '<div><b>' + T('Turn on duty alerts', 'فعّل تنبيهات الرحلات') + '</b><small>' + T('12h · 3h · 1h · 10 min · report time — even when the app is closed', '12 ساعة · 3 ساعات · ساعة · 10 دقائق · وقت الريبورت — حتى والتطبيق مقفل') + '</small></div></button>' : '';
    return banner + nextCardInner(d);
  };
  /* Rest and duty line on the next-trip card (uses ccomTripLine from the local rules file) */
  function tripCardLine(d) {
    if (!d || !window.ccomTripLine || !window.CCOM) return '';
    const P = pairings().find(p => p.some(x => x.id === d.id)); if (!P || !P.length) return '';
    const first = items(P)[0], lastLeg = P[P.length - 1], endT = end(lastLeg);
    const nd = S.duties.filter(x => !["OFF", "LEAVE"].includes(x.type) && repT(x) > endT).sort((a, b) => repT(a) - repT(b))[0];
    return "<div class=\"nx2-ccom\">" + window.ccomTripLine(P, nd, lastLeg, first) + "</div>";
  }
  /* Station where the crew is staying overnight now, or the next overnight layover (drives the currency widget) */
  window.currencyStation = function () {
    const now = Date.now();
    for (const P of pairings()) for (let k = 0; k < P.length - 1; k++) { const L = P[k], N = P[k + 1]; if (L.type === 'LAY' && end(L) < now && repT(N) > now) return L.dest; }
    const lays = []; for (const P of pairings()) for (const L of P) if (L.type === 'LAY' && end(L) > now) lays.push(L);
    lays.sort((x, y) => end(x) - end(y));
    if (lays.length) return lays[0].dest;
    const nd = nextDuty(); return nd && nd.dest ? nd.dest : (S.prefs.base || 'JED');
  };
  // Report time from the roster. In a multi-sector pairing (round trip, 4 sectors) only the first sector has a report.
  function reportOf(d) {
    const P = pairingOf(d.id);
    if (P && P.length > 1 && P[0].id !== d.id) return '';
    return d.report || hhmm(repT(d), tz(d.origin) || 'UTC');
  }
  function nextCardInner(d) {
    if (!d) return '<div class="hero card stack next"><div class="row"><span class="kicker">NEXT DUTY</span><span class="pill">NO DUTY</span></div><div class="empty">' + T('Add your roster to see the countdown and alarm.', 'أضيفي جدول الرحلات لعرض العد التنازلي والمنبه.') + '</div><button class="btn primary" onclick="editDuty()">+ ' + T('Add duty', 'إضافة مناوبة') + '</button><button class="btn" onclick="loadDemo()">' + T('Trial with sample roster', 'تجربة بجدول افتراضي') + '</button></div>';
    const fl = isFlight(d), oz = tz(d.origin) || 'UTC', az = tz(d.dest);
    const repChip = fl && reportOf(d) ? '<span class="nx2-rep" style="margin-inline-start:10px;font-size:11px;font-weight:700;letter-spacing:.08em;color:#5eead4">REPORT ' + reportOf(d) + '</span>' : '';
    const top0 = '<div class="nx2-top"><span class="nx2-k"><svg class="nd-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C12.6 7.4 16.6 11.4 24 12C16.6 12.6 12.6 16.6 12 24C11.4 16.6 7.4 12.6 0 12C7.4 11.4 11.4 7.4 12 0Z"/></svg>' + (fl ? T('NEXT FLIGHT', 'الرحلة القادمة') : T('NEXT DUTY', 'المناوبة القادمة')) + delayTag(d) + '</span><span class="nx2-no">' + esc(fl ? d.no : label(d)) + '</span></div>';
    const top = top0.replace('</span><span class="nx2-no">', () => repChip + '</span><span class="nx2-no">');
    const route = fl ? '<div class="nx2-route"><div class="nx2-end"><b>' + esc(d.origin) + '</b><small>' + esc(d.std || '') + '</small></div><div class="nx2-arrow">' + ic('plane', 18) + (fl ? '<small style="display:block;font-size:12px;font-weight:700;color:#eaf8ff;margin-top:2px;white-space:nowrap">' + dur(d.minutes * M) + '</small>' : '') + '</div><div class="nx2-end nx2-r"><b>' + esc(d.dest) + '</b><small>' + esc(hhmm(end(d), az)) + '</small></div></div>'
      : '<div class="nx2-route"><div class="nx2-end"><b>' + esc(label(d)) + '</b></div></div>';
    const meta = fl ? '<div class="nx2-day">' + esc(dm(repT(d), oz)) + (acLine(d) ? ' · ' + esc(acLine(d)) : '') + '</div>' : '';
    const cd = '<div class="nx2-cd"><small>' + (d.cont ? T('Departure in', 'الإقلاع بعد') : T('Report in', 'التحضير بعد')) + '</small><div class="nd-boxes" id="ndcd" style="--cd:' + cdColor(cdT(d)) + '">' + boxes(cdT(d)) + '</div></div>';
    const cells = fl ? [[T('Report', 'التحضير'), reportOf(d) || '—'], [T('Service', 'السيرفس'), svc(d)], [T('Block', 'الوقت'), dur(d.minutes * M)]] : [[T('Duration', 'المدة'), dur(d.minutes * M)]];
    const row = '';
    return '<div role="button" tabindex="0" class="hero card nd nx2" onclick="detail(\'' + d.id + '\')">' + top + route + meta + cd + row + (fl ? cabinBars(d) : '') + tripCardLine(d) + '</div>';
  };
  function boxes(t) {
    const q = Math.max(0, Math.floor((t - Date.now()) / 1000)), d = Math.floor(q / 86400), h = Math.floor(q % 86400 / 3600), m = Math.floor(q % 3600 / 60), s = q % 60;
    const p = v => String(v).padStart(2, '0');
    return (d ? '<b>' + d + '</b><small>d</small> ' : '') + '<b>' + p(h) + '</b><small>h</small> <b>' + p(m) + '</b><small>m</small> <b>' + p(s) + '</b><small>s</small>';
  }
  const cdColor = ms => { const left = ms - Date.now(); const t = Math.max(0, Math.min(1, left / (6 * 36e5))); return 'hsl(' + Math.round(120 * t) + ',85%,62%)'; };
  window.cdColor = cdColor;
  setInterval(() => { const el = document.getElementById('ndcd'); if (!el) return; const d = nextDuty(); if (d) { const ms = cdT(d); el.innerHTML = boxes(ms); el.style.setProperty('--cd', cdColor(ms)); } }, 1000);

  /* ================= Pairings ================= */
  function pairings() {
    const L = S.duties.filter(isFlight).sort((a, b) => departure(a) - departure(b)), out = [];
    let cur = [];
    for (const leg of L) {
      const p = cur[cur.length - 1];
      const linked = p && p.dest === leg.origin && p.dest !== (S.prefs.base || cur[0].origin) && departure(leg) - end(p) < (p.type === 'LAY' ? (p.nights + 2) * 864e5 : 14 * H);
      if (!linked && cur.length) { out.push(cur); cur = []; }
      cur.push(leg);
    }
    if (cur.length) out.push(cur);
    return out;
  }
  const pairingOf = id => pairings().find(p => p.some(x => x.id === id));

  function crewParse(line) {
    const parts = String(line).split('·').map(x => x.trim());
    const id = (line.match(/\b\d{7,8}\b/) || [''])[0], base = (line.match(/BASE\s+([A-Z]{3})/) || [])[1] || '', act = (line.match(/\bACT\s+([A-Z]+)/) || [])[1] || '';
    const sen = (line.match(/SEN\s+(\d{4}-\d{2}-\d{2})/) || [])[1] || ''; const sno = (line.match(/SNO\s+(\d+)/) || [])[1] || '';
    const join = (line.match(/HIRE\s+(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
    return { rank: parts[0] || '', name: parts.length > 2 ? parts[1] : '', id, base, act, sen, sno, join, ci: parts.some(x => x === 'CI' || x === 'CI LATE'), late: parts.some(x => x === 'CI LATE') };
  }
  let myIdCache = null;
  window.myPrn = () => { try { return myId(); } catch (e) { return ''; } };
  function myId() {
    const sig = S.duties.length + ':' + (S.duties[0] || {}).id; if (myIdCache && myIdCache.sig === sig) return myIdCache.v;
    const cnt = {}; let n = 0;
    S.duties.forEach(d => { if (d.crew) { n++; new Set((d.crew.match(/\b\d{7,8}\b/g) || [])).forEach(i => cnt[i] = (cnt[i] || 0) + 1); } });
    const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const v = best && n >= 2 && best[1] >= Math.max(2, n * 0.8) ? best[0] : ''; myIdCache = { sig, v }; return v;
  }
  const isDH = d => /deadhead/i.test(d.notes || '') || (() => { const me = myId(); if (!me || !d.crew) return false; const l = d.crew.split('\n').find(x => x.includes(me)); return !!l && /^(TVL|DH|PAX)$/.test(crewParse(l).act); })();
  window.isDH = isDH;
  // standby that runs before the first flight of a duty (called out from standby)
  function sbyBefore(leg) {
    const dep = departure(leg);
    return S.duties.filter(d => d.type === 'SBY').find(d => { const s = repT(d), e = s + (d.minutes || 0) * M; return s <= dep && e >= repT(leg) - H && dep - s < 16 * H; });
  }
  function items(P) {
    const out = [];
    P.forEach((leg, k) => {
      const prev = P[k - 1], next = P[k + 1];
      const newDuty = !prev || prev.type === 'LAY' || departure(leg) - end(prev) > 6 * H;
      if (newDuty) {
        const sb = sbyBefore(leg), r = sb ? Math.min(repT(sb), repT(leg)) : repT(leg);
        if (sb) { const s0 = repT(sb), e0 = Math.min(s0 + (sb.minutes || 0) * M, departure(leg)); out.push({ k: 'report', at: leg.origin, from: r, to: r, z: tz(leg.origin), leg, start: true }); out.push({ k: 'sby', at: sb.origin || leg.origin, from: s0, to: e0, z: tz(leg.origin), leg: sb }); }
        else out.push({ k: 'report', at: leg.origin, from: r, to: departure(leg), z: tz(leg.origin), leg });
      }
      out.push({ k: 'flight', at: leg.origin, from: departure(leg), to: end(leg), z: tz(leg.origin), leg });
      const same = next && leg.type !== 'LAY' && departure(next) - end(leg) <= 6 * H;
      if (same) out.push({ k: 'gap', from: end(leg), to: departure(next), z: tz(leg.dest), sit: true });
      else {
        out.push({ k: 'release', at: leg.dest, from: end(leg), to: end(leg) + 30 * M, z: tz(leg.dest), leg });
        if (next) { const rp = repT(next), lead = Math.min(120, Math.max(60, +(S.prefs.lead || 120))) * M, T1 = transitMin() * M, a = end(leg) + 30 * M, from0 = a + T1, pick = Math.max(from0, rp - T1);
          out.push({ k: 'transit', dir: 'in', at: leg.dest, from: a, to: from0, z: tz(leg.dest), leg });
          out.push({ k: 'hotel', at: leg.dest, from: from0, to: pick, wake: Math.max(from0, rp - lead), rep: rp, z: tz(leg.dest), leg });
          out.push({ k: 'transit', dir: 'out', at: leg.dest, from: pick, to: Math.max(pick, rp), z: tz(leg.dest), leg }); }
      }
    });
    return out;
  }
  function days(it) {
    const s = new Set();
    it.forEach(x => { if (x.k === 'gap') return; s.add(dkey(x.from, x.z)); if (x.k === 'hotel') for (let t = x.from; t < x.to; t += 864e5) s.add(dkey(t, x.z)); if (x.k === 'hotel') s.add(dkey(x.to - 1, x.z)); });
    return [...s].sort();
  }
  const onDay = (x, day) => x.k === 'hotel' ? dkey(x.from, x.z) <= day && dkey(x.to - 1, x.z) >= day : dkey(x.from, x.z) === day;

  function itemHTML(x) {
    const badge = (t, c) => '<span class="tp-badge ' + (c || '') + '">' + t + '</span>';
    const row = (lbl, v) => '<div><small>' + lbl + '</small><b>' + v + '</b></div>';
    if (x.k === 'gap') return '<div class="tp-gap"><span>' + ic('check', 14) + ' ' + dur(x.to - x.from) + (x.sit ? ' · ' + T('connection', 'ترانزيت') : '') + '</span></div>';
    if (x.k === 'sby') return '<div class="tp-item tp-sby"><div class="tp-ic">' + ic('clock', 20) + '</div><div class="tp-body"><div class="row"><b class="tp-title">' + T('Standby', 'استعداد') + ' <span class="muted small">(' + esc(x.leg.no || 'SB') + ')</span></b>' + badge(ic('clock', 12) + ' ' + dur(x.to - x.from), 'g') + '</div><div class="tp-cols">' + row(T('Location', 'المكان'), esc(x.at)) + row(T('From', 'من'), hhmm(x.from, x.z)) + row(T('To', 'إلى'), hhmm(x.to, x.z)) + '</div></div></div>';
    if (x.k === 'report' && x.start) return '<div class="tp-item tp-report"><div class="tp-ic">' + ic('report', 20) + '</div><div class="tp-body"><b class="tp-title">' + T('Report', 'التحضير') + '</b><div class="tp-cols">' + row(T('Location', 'المكان'), esc(x.at)) + row(T('Start', 'البداية'), hhmm(x.from, x.z)) + '</div></div></div>';
    if (x.k === 'report' || x.k === 'release') return '<div class="tp-item tp-' + x.k + '"><div class="tp-ic">' + ic(x.k, 20) + '</div><div class="tp-body"><div class="row"><b class="tp-title">' + (x.k === 'report' ? T('Report', 'التحضير') : T('Release', 'الانصراف')) + '</b>' + badge(ic('clock', 12) + ' ' + dur(x.to - x.from), 'o') + '</div><div class="tp-cols">' + row(T('Location', 'المكان'), esc(x.at)) + row(T('From', 'من'), hhmm(x.from, x.z)) + row(T('To', 'إلى'), hhmm(x.to, x.z)) + '</div></div></div>';
    if (x.k === 'transit') return '<div class="tp-item tp-sby"><div class="tp-ic">' + ic('clock', 20) + '</div><div class="tp-body"><div class="row"><b class="tp-title">' + (x.dir === 'in' ? T('Transit to hotel', 'ترانزيت للفندق') : T('Transit to airport', 'ترانزيت للمطار')) + '</b>' + badge(ic('clock', 12) + ' ' + dur(x.to - x.from), 'g') + '</div><div class="tp-cols">' + row(T('From', 'من'), hhmm(x.from, x.z)) + row(T('To', 'إلى'), hhmm(x.to, x.z)) + '</div></div></div>';
    if (x.k === 'hotel') return '<div class="tp-item tp-hotel" role="button" onclick="openStation(\'' + x.at + '\')"><div class="tp-ic">' + ic('bed', 20) + '</div><div class="tp-body"><div class="row"><b class="tp-title">' + esc(x.leg.hotel || T('Hotel', 'الفندق')) + '</b>' + badge(ic('bed', 12) + ' ' + dur(x.to - x.from), 'p') + '</div><div class="tp-line">' + esc(x.at) + ' · ' + hhmm(x.from, x.z) + ' - ' + hhmm(x.to, x.z) + '</div><div class="tp-line">' + T('Wake up ', 'الصحيان ') + hhmm(x.wake, x.z) + ' · ' + T('Pickup ', 'البك أب ') + hhmm(x.to, x.z) + '</div><div class="tp-cd small" data-t="' + x.to + '">' + window.cdHTML(x.to) + '</div><small class="muted">' + dm(x.from, x.z) + ' - ' + dmy(x.to, x.z) + (STN[x.at] ? ' · ' + esc(STN[x.at][0]) + ' · 💱 ' + esc(STN[x.at][2]) : '') + '</small>' + (x.leg.crew ? '<button class="ghost-btn lay-crew" onclick="event.stopPropagation();crewView(\'' + x.leg.id + '\')">👥 ' + T('Layover crew', 'طاقم المبيت') + ' (' + x.leg.crew.split(/\n/).filter(Boolean).length + ')</button>' : '') + '</div></div>';
    const L = x.leg, az = tz(L.dest), plus = dkey(end(L), az) > dkey(departure(L), x.z) ? '<sup>+1</sup>' : '';
    const dh = isDH(L);
    return '<button class="tp-item tp-flight' + (dh ? ' tp-dh' : '') + '" onclick="flightDetail(\'' + L.id + '\')"><div class="tp-ic">' + ic('plane', 20) + '</div><div class="tp-body"><div class="row"><b class="tp-title ltr">' + (dh ? T('Deadhead', 'ديدهد') + ' (' + esc(L.no) + ')' : esc(L.no)) + '</b>' + badge(ic('clock', 12) + ' ' + dur(L.minutes * M)) + '</div>' + (window.destAnnCount && window.destAnnCount(L) ? badge('📢 ' + window.destAnnCount(L) + ' ' + T('announcements', 'إعلانات'), 'p') : '') +
      '<div class="tp-fl"><div><small>' + T('Departs from', 'الإقلاع من') + '</small><b>' + esc(L.origin) + ' ' + (L.etd ? '<s class="tp-old">' + hhmm(departure(L), x.z) + '</s>' : hhmm(departure(L), x.z)) + '</b>' + (L.etd ? '<b class="tp-new">' + esc(L.etd) + '</b>' : '') + '<small>' + dmy(departure(L), x.z) + '</small></div><span>→</span><div><small>' + T('Arrives in', 'الوصول إلى') + '</small><b>' + esc(L.dest) + ' ' + (L.eta ? '<s class="tp-old">' + hhmm(end(L), az) + '</s>' : hhmm(end(L), az) + plus) + '</b>' + (L.eta ? '<b class="tp-new">' + esc(L.eta) + '</b>' : '') + '<small>' + dmy(end(L), az) + '</small></div></div>' +
      '<small class="muted ltr">' + esc([acLine(L), service(L)].filter(Boolean).join(' · ')) + '</small></div><div class="tp-chev">' + ic('chev', 18) + '</div></button>';
  }

  let tripDay = 'ALL';
  window.openTrip = function (id, day) {
    const P = pairingOf(id); if (!P) return flightDetail(id);
    tripDay = day || 'ALL';
    const it = items(P), first = it[0], last = it[it.length - 1], ds = days(it);
    const route = [P[0].origin, ...P.map(x => x.dest)].join(' → ');
    const chips = '<div class="tp-chips"><button class="' + (tripDay === 'ALL' ? 'on' : '') + '" onclick="openTrip(\'' + id + '\')">' + ic('grid', 18) + '<b>' + T('All', 'الكل') + '</b></button>' +
      ds.map(day => { const di = it.filter(x => onDay(x, day)), k = di.some(x => x.k === 'flight') ? 'plane' : di.some(x => x.k === 'report') ? 'report' : 'bed', t = Date.parse(day + 'T12:00:00Z');
        return '<button class="' + (tripDay === day ? 'on' : '') + '" onclick="openTrip(\'' + id + '\',\'' + day + '\')"><small>' + f(t, 'UTC', { weekday: 'short' }) + '</small><b>' + +day.slice(8) + '</b>' + ic(k, 14) + '</button>'; }).join('') + '</div>';
    let body = '';
    const shown = tripDay === 'ALL' ? ds : [tripDay];
    shown.forEach(day => {
      const di = it.filter((x, i) => x.k === 'gap' ? onDay(it[i - 1], day) : (onDay(x, day) && !(x.k === 'hotel' && dkey(x.from, x.z) !== day)));
      const n = di.filter(x => x.k !== 'gap').length;
      const startDay = dkey(it[0].from, it[0].z), cont = day > startDay ? '<div class="tp-cont small muted">' + T('Continues from the duty that started ', 'مستمرة من مناوبة بدأت ') + f(it[0].from, it[0].z, { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) + '</div>' : '';
      body += '<div class="tp-day"><span>' + f(Date.parse(day + 'T12:00:00Z'), 'UTC', { weekday: 'short', day: '2-digit', month: 'short' }) + '</span><small class="muted">' + n + ' ' + T(n === 1 ? 'activity' : 'activities', 'نشاط') + '</small></div>' + cont + di.map(itemHTML).join('');
    });
    // rest until the next duty after this trip
    const lastLeg = P[P.length - 1], nd = S.duties.filter(x => !['OFF', 'LEAVE'].includes(x.type) && repT(x) > end(lastLeg)).sort((a, b) => repT(a) - repT(b))[0];
    if (tripDay === 'ALL' || tripDay === ds[ds.length - 1]) body += '<div class="tp-rest">' + ic('moon', 18) + '<div><b>' + (nd ? T('Rest until next duty: ', 'الراحة حتى المناوبة التالية: ') + dur(repT(nd) - last.to) : T('No next duty in your roster yet', 'لا توجد مناوبة تالية في جدولك بعد')) + '</b>' + (nd ? '<small>' + esc(label(nd)) + ' · ' + T('Report ', 'التحضير ') + esc(nd.report) + ' · ' + f(repT(nd), tz(nd.origin) || 'Asia/Riyadh', { weekday: 'short', day: 'numeric', month: 'short' }) + '</small>' : '') + '<small>' + T('Check minimum rest against the official FTL rules.', 'تحقق من الحد الأدنى للراحة حسب أنظمة FTL الرسمية.') + '</small></div></div>';
    if (window.ccomTripLine && (tripDay === 'ALL' || tripDay === ds[ds.length - 1])) body += window.ccomTripLine(P, nd, lastLeg, first);
    modal(T('Trip', 'الرحلة') + ' · ' + route,
      '<div class="tp-head"><div><b class="ltr">' + dm(first.from, first.z) + ' ' + hhmm(first.from, first.z) + ' - ' + dm(last.to, last.z) + ' ' + hhmm(last.to, last.z) + '</b><small class="muted">' + longDur(last.to - first.from) + ' · ' + P.length + ' ' + T(P.length === 1 ? 'flight' : 'flights', 'رحلات') + '</small></div></div>' + chips + '<div class="stack tp-list">' + body + '</div>');
  };

  /* ================= Station info (airport, city, currency, local time) ================= */
  const STN = window.STN = {JED:["Jeddah", "King Abdulaziz Intl", "SAR"],RUH:["Riyadh", "King Khalid Intl", "SAR"],DMM:["Dammam", "King Fahd Intl", "SAR"],MED:["Madinah", "Prince Mohammad bin Abdulaziz Intl", "SAR"],ELQ:["Qassim", "Prince Naif bin Abdulaziz Intl", "SAR"],TIF:["Taif", "Taif Intl", "SAR"],GIZ:["Jazan", "King Abdullah bin Abdulaziz Intl", "SAR"],AHB:["Abha", "Abha Intl", "SAR"],TUU:["Tabuk", "Prince Sultan bin Abdulaziz Airport", "SAR"],YNB:["Yanbu", "Prince Abdulmohsin bin Abdulaziz Airport", "SAR"],ABT:["Al Baha", "Al Baha Airport", "SAR"],HAS:["Hail", "Hail Intl", "SAR"],EAM:["Najran", "Najran Airport", "SAR"],AJF:["Al Jouf", "Al Jouf Airport", "SAR"],BHH:["Bisha", "Bisha Airport", "SAR"],DWD:["Dawadmi", "Dawadmi Airport", "SAR"],RAE:["Arar", "Arar Airport", "SAR"],URY:["Gurayat", "Gurayat Airport", "SAR"],TUI:["Turaif", "Turaif Airport", "SAR"],ULH:["AlUla", "AlUla Intl", "SAR"],AQI:["Hafr Al Batin", "Al Qaisumah Airport", "SAR"],HOF:["Al Ahsa", "Al Ahsa Intl", "SAR"],RSI:["Red Sea", "Red Sea Intl", "SAR"],NUM:["NEOM", "NEOM Bay Airport", "SAR"],EJH:["Al Wajh", "Al Wajh Airport", "SAR"],CAI:["Cairo", "Cairo Intl", "EGP"],HBE:["Alexandria", "Borg El Arab Intl", "EGP"],SSH:["Sharm El Sheikh", "Sharm El Sheikh Intl", "EGP"],HRG:["Hurghada", "Hurghada Intl", "EGP"],LXR:["Luxor", "Luxor Intl", "EGP"],SPX:["Giza", "Sphinx Intl", "EGP"],IST:["Istanbul", "Istanbul Airport", "TRY"],SAW:["Istanbul", "Sabiha Gokcen Intl", "TRY"],ESB:["Ankara", "Esenboga Intl", "TRY"],ADB:["Izmir", "Adnan Menderes Intl", "TRY"],AYT:["Antalya", "Antalya Airport", "TRY"],TZX:["Trabzon", "Trabzon Airport", "TRY"],DXB:["Dubai", "Dubai Intl", "AED"],AUH:["Abu Dhabi", "Zayed Intl", "AED"],DOH:["Doha", "Hamad Intl", "QAR"],BAH:["Bahrain", "Bahrain Intl", "BHD"],KWI:["Kuwait", "Kuwait Intl", "KWD"],MCT:["Muscat", "Muscat Intl", "OMR"],AMM:["Amman", "Queen Alia Intl", "JOD"],BEY:["Beirut", "Rafic Hariri Intl", "LBP"],CMN:["Casablanca", "Mohammed V Intl", "MAD"],RBA:["Rabat", "Rabat-Sale Airport", "MAD"],ATH:["Athens", "Athens Intl", "EUR"],FRA:["Frankfurt", "Frankfurt Airport", "EUR"],MUC:["Munich", "Munich Airport", "EUR"],CDG:["Paris", "Charles de Gaulle", "EUR"],NCE:["Nice", "Nice Cote d Azur", "EUR"],FCO:["Rome", "Fiumicino", "EUR"],MXP:["Milan", "Malpensa", "EUR"],MAD:["Madrid", "Adolfo Suarez Madrid-Barajas", "EUR"],BCN:["Barcelona", "Josep Tarradellas Barcelona-El Prat", "EUR"],VIE:["Vienna", "Vienna Intl", "EUR"],LHR:["London", "Heathrow", "GBP"],MAN:["Manchester", "Manchester Airport", "GBP"],GVA:["Geneva", "Geneva Airport", "CHF"],ZRH:["Zurich", "Zurich Airport", "CHF"],SJJ:["Sarajevo", "Sarajevo Intl", "BAM"],DEL:["Delhi", "Indira Gandhi Intl", "INR"],BOM:["Mumbai", "Chhatrapati Shivaji Maharaj Intl", "INR"],HYD:["Hyderabad", "Rajiv Gandhi Intl", "INR"],BLR:["Bengaluru", "Kempegowda Intl", "INR"],MAA:["Chennai", "Chennai Intl", "INR"],COK:["Kochi", "Cochin Intl", "INR"],CCJ:["Kozhikode", "Calicut Intl", "INR"],TRV:["Thiruvananthapuram", "Trivandrum Intl", "INR"],LKO:["Lucknow", "Chaudhary Charan Singh Intl", "INR"],AMD:["Ahmedabad", "Sardar Vallabhbhai Patel Intl", "INR"],CCU:["Kolkata", "Netaji Subhas Chandra Bose Intl", "INR"],KHI:["Karachi", "Jinnah Intl", "PKR"],ISB:["Islamabad", "Islamabad Intl", "PKR"],LHE:["Lahore", "Allama Iqbal Intl", "PKR"],PEW:["Peshawar", "Bacha Khan Intl", "PKR"],MUX:["Multan", "Multan Intl", "PKR"],SKT:["Sialkot", "Sialkot Intl", "PKR"],DAC:["Dhaka", "Hazrat Shahjalal Intl", "BDT"],CMB:["Colombo", "Bandaranaike Intl", "LKR"],MLE:["Male", "Velana Intl", "MVR"],KTM:["Kathmandu", "Tribhuvan Intl", "NPR"],KBL:["Kabul", "Kabul Intl", "AFN"],KUL:["Kuala Lumpur", "Kuala Lumpur Intl", "MYR"],CGK:["Jakarta", "Soekarno-Hatta Intl", "IDR"],BKK:["Bangkok", "Suvarnabhumi", "THB"],HKT:["Phuket", "Phuket Intl", "THB"],MNL:["Manila", "Ninoy Aquino Intl", "PHP"],SIN:["Singapore", "Changi", "SGD"],CAN:["Guangzhou", "Baiyun Intl", "CNY"],PEK:["Beijing", "Capital Intl", "CNY"],PVG:["Shanghai", "Pudong Intl", "CNY"],NRT:["Tokyo", "Narita Intl", "JPY"],ICN:["Seoul", "Incheon Intl", "KRW"],TUN:["Tunis", "Tunis-Carthage Intl", "TND"],ALG:["Algiers", "Houari Boumediene", "DZD"],ADD:["Addis Ababa", "Bole Intl", "ETB"],NBO:["Nairobi", "Jomo Kenyatta Intl", "KES"],JNB:["Johannesburg", "O. R. Tambo Intl", "ZAR"],KRT:["Khartoum", "Khartoum Intl", "SDG"],PZU:["Port Sudan", "Port Sudan New Intl", "SDG"],LOS:["Lagos", "Murtala Muhammed Intl", "NGN"],KAN:["Kano", "Mallam Aminu Kano Intl", "NGN"],DKR:["Dakar", "Blaise Diagne Intl", "XOF"],JFK:["New York", "John F. Kennedy Intl", "USD"],IAD:["Washington", "Dulles Intl", "USD"],LAX:["Los Angeles", "Los Angeles Intl", "USD"],YYZ:["Toronto", "Pearson Intl", "CAD"],TAS:["Tashkent", "Islam Karimov Tashkent Intl", "UZS"],ALA:["Almaty", "Almaty Intl", "KZT"],GYD:["Baku", "Heydar Aliyev Intl", "AZN"],TBS:["Tbilisi", "Tbilisi Intl", "GEL"]};
  // Temperature chip, filled in after the card is in the DOM (all cities, domestic and international)
  window.wxTemp = async code => { const w = await weather(code); return w && w.current ? Math.round(w.current.temperature_2m) : null; };
  function queueWx(code) {
    setTimeout(async () => {
      const w = await weather(code);
      const t = w && w.current ? Math.round(w.current.temperature_2m) + '\u00b0' : '\u2014';
      document.querySelectorAll('.stn-wx[data-wx="' + code + '"]').forEach(el => { el.textContent = '\ud83c\udf21 ' + t; });
    }, 0);
  }
  // Domestic legs show only name and temperature; international legs also show currency and local time
  function stationHTML(code, ts) {
    const i = STN[code], z = tz(code);
    if (!i) return '<div class="stn"><b>' + esc(code) + '</b><small class="muted">' + T('No airport info', 'لا توجد معلومات') + '</small></div>';
    const domestic = KSA_AP.has(code) && (!ts || KSA_AP.has(ts));
    const tags = domestic ? '' : '<span>\ud83d\udcb1 ' + esc(i[2]) + '</span>' + (z !== 'UTC' ? '<span>\ud83d\udd50 ' + hhmm(Date.now(), z) + ' ' + T('now', 'الآن') + '</span>' : '');
    queueWx(code);
    return '<div class="stn" role="button" onclick="openStation(\'' + code + '\')"><b>' + esc(code) + ' <span>' + esc(i[0]) + '</span></b><small>' + esc(i[1]) + '</small><div class="stn-tags">' + tags + '<span class="stn-wx" data-wx="' + esc(code) + '">\u2026</span></div></div>';
  }
  window.STN = STN;

  /* ================= World clock: English names, no flicker ================= */
  let clockHTML = '';
  window.updateClocks = function () {
    const box = document.getElementById('worldClocks'); if (!box) { clockHTML = ''; return; }
    const codes = [...new Set([S.prefs.base || 'JED', 'LHR', 'JFK', 'CAN', 'DXB', 'CAI', ...S.duties.map(d => d.dest).filter(Boolean)])].filter(k => tz(k) !== 'UTC');
    const now = Date.now();
    const html = codes.map(k => '<div class="row"><div><b class="ltr">' + esc(k) + '</b> <span>' + esc((STN[k] || [k])[0]) + '</span><div class="small muted ltr">' + f(now, tz(k), { weekday: 'short', day: 'numeric', month: 'short' }) + '</div></div><b class="stat ltr">' + hhmm(now, tz(k)) + '</b></div>').join('<hr class="divider">');
    if (html !== clockHTML) { box.innerHTML = html; clockHTML = html; }
  };
  /* ================= English only: no language switch button ================= */
  try { if (S.prefs.lang !== 'en') { S.prefs.lang = 'en'; save(); } } catch (e) {}
  window.langBtn = function () { const b = document.getElementById('langbtn'); if (b) b.remove(); };

  /* ================= Flight page ================= */
  const origDetail = window.detail;
  window.flightDetail = function (id) {
    const d = S.duties.find(x => x.id === id); if (!d) return;
    if (!isFlight(d)) return origDetail(id);
    const oz = tz(d.origin), az = tz(d.dest), P = pairingOf(id), up = repT(d) > Date.now();
    const chip = (isDH(d) ? '<span class="fd-chip dh">DEADHEAD</span> ' : '') + (hsWifi(d) ? '<span class="fd-chip wifi">HIGH-SPEED WI-FI</span> ' : '') + (acLine(d) ? '<span class="fd-chip">' + ic('plane', 13) + ' ' + esc(acLine(d)) + '</span>' : '') + '';
    const h = '<div class="card fd-head"><div class="row"><span class="muted">' + f(departure(d), oz, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) + '</span>' + chip + '</div>' +
      (d.delay ? '<div style="margin-bottom:6px">' + delayTag(d) + (d.tstat === 'ACT' ? ' <span class="small muted">' + T('Actual times', 'أوقات فعلية') + '</span>' : '') + '</div>' : '') +
      '<div class="fd-times"><div><small>' + esc(d.origin) + '</small><b' + (d.etd ? ' class="t-late"' : '') + '>' + (d.etd || hhmm(departure(d), oz)) + '</b>' + (d.etd ? '<s class="t-old">' + hhmm(departure(d), oz) + '</s>' : '') + '</div><div class="fd-mid"><small>' + dur(d.minutes * M) + '</small><span>' + ic('plane', 16) + '</span></div><div class="fd-r"><small>' + esc(d.dest) + '</small><b' + (d.eta ? ' class="t-late"' : '') + '>' + (d.eta || hhmm(end(d), az)) + '</b>' + (d.eta ? '<s class="t-old">' + hhmm(end(d), az) + '</s>' : '') + '</div></div>' +
      '<div class="row small muted"><span>' + T('Report ', 'التحضير ') + '<b class="ltr" style="color:var(--gold)">' + esc(reportOf(d) || '—') + '</b>' + (up ? ' · ' + T('in ', 'بعد ') + dur(repT(d) - Date.now()) : '') + '</span><span>LT</span></div></div>' +
      '<div class="stn-row">' + stationHTML(d.origin, d.dest) + stationHTML(d.dest, d.origin) + '</div>' +
      '<div id="fdload"></div>' +
      (up && repT(d) - Date.now() < 3 * 864e5 && !S.duties.some(x => isFlight(x) && x.id !== d.id && end(x) <= departure(d) && departure(d) - end(x) < 6 * H && x.type !== 'LAY') ? restPlan(d) : '') +
      (d.demo ? '<div class="notice">' + T('Sample only, not an official roster.', 'مثال تجريبي وليس جدولًا رسميًا.') + '</div>' : '') +
      '<div class="card stack"><div class="row"><h3>' + T('Live Flight Status', 'حالة الرحلة المباشرة') + '</h3><button class="iconbtn" style="width:34px;height:34px" aria-label="Refresh" onclick="trackEmbed(S.duties.find(x=>x.id===\'' + id + '\'),true)">↻</button></div><div id="trres" class="stack"></div></div>' +
      '<div class="fd-float ltr">' + ic('plane', 14) + ' ' + esc(acLine(d) || '—') + (service(d) ? ' · ' + esc(service(d)) : '') + '</div>' +
      ((d.type === 'LAY' || d.notes) ? '<div class="card stack fd-oldinfo">' + (d.type === 'LAY' ? '<div class="row"><span class="muted">' + T('Hotel', 'الفندق') + '</span><b>' + esc(d.hotel || '—') + '</b></div>' : '') + (d.notes ? '<div class="row"><span class="muted">' + T('Notes', 'ملاحظات') + '</span><b>' + esc(d.notes) + '</b></div>' : '') + '</div>' : '') +
      '<button class="btn primary fd-crew" onclick="crewView(\'' + id + '\')">' + T('Crew on flight', 'طاقم الرحلة') + '</button>';
    modal(T('Flight ', 'رحلة ') + d.no + ' | ' + d.origin + ' → ' + d.dest, h);
    if (window.trackEmbed) trackEmbed(d, true);
  };
  // Tapping a flight anywhere opens its trip; other duties keep the original details
  window.detail = function (id) { const d = S.duties.find(x => x.id === id); if (d && isFlight(d)) return openTrip(id); return origDetail(id); };

  /* ================= Roster calendar (compact, Crew Access style) ================= */
  const CI = {
    plane: '<svg viewBox="0 0 24 24" width="22" height="22"><path transform="rotate(90 12 12)" fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>',
    bed: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8M2 16h20M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 6.5V12H8" stroke="#0b0b0d" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    leave: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="15.5" cy="15" r="1.6" fill="currentColor"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/></svg>'
  };
  const KSA_AP = new Set(['JED', 'RUH', 'MED', 'DMM', 'EJH', 'DWD', 'TIF', 'AHB', 'GIZ', 'TUU', 'EAM', 'AJF', 'ELQ', 'HAS', 'ABT', 'YNB', 'RAE', 'WAE', 'URY']);
  // colour family for a flight: deadhead orange, domestic blue, international green
  function dayCat(d) { if (isDH(d)) return 'c-dh'; return KSA_AP.has(d.origin) && KSA_AP.has(d.dest) ? 'c-dom' : 'c-intl'; }
  function dayMap() {
    const map = {}, base = S.prefs.base || 'JED';
    const put = (k, v) => { if (!map[k] || v.r >= map[k].r) map[k] = v; };
    S.duties.slice().sort((a, b) => repT(a) - repT(b)).forEach(d => {
      // Arrow markers so duties that cross midnight show on both days (low priority: real entries win)
      if ((isFlight(d) || d.type === 'SBY') && d.type !== 'LAY') {
        const fl = isFlight(d), zs = tz(d.origin || base), rd = dkey(repT(d), zs), endMs = fl ? end(d) : repT(d) + (d.minutes || 0) * M, ed = dkey(endMs, fl ? tz(d.dest) : zs);
        const cls = fl ? 'fl ' + dayCat(d) : 'sby';
        if (rd < d.date) put(rd, { k: fl ? 'plane' : 'clock', code: '→', id: d.id, r: 0.5, cls });
        if (ed > d.date) put(ed, { k: fl ? 'plane' : 'clock', code: '←', id: d.id, r: 0.5, cls });
      }
      if (isFlight(d)) {
        put(d.date, { k: 'plane', code: d.dest, id: d.id, r: 5, cls: 'fl ' + dayCat(d) });
        if (d.type === 'LAY') for (let i = 1; i <= d.nights; i++) put(addDays(d.date, i), { k: 'bed', code: d.dest, id: d.id, r: 3, cls: 'lay' });
      } else if (d.type === 'SBY') put(d.date, { k: 'clock', code: d.origin || base, id: d.id, r: 4, cls: 'sby' });
      else if (d.type === 'OFF') put(d.date, { k: 'star', code: d.origin || base, id: d.id, r: 2, cls: 'off' });
      else if (d.type === 'LEAVE') put(d.date, { k: 'leave', code: d.origin || base, id: d.id, r: 1, cls: 'lv' });
      else if (d.type === 'MT' || d.type === 'MTG') put(d.date, { k: 'book', code: 'MT', id: d.id, r: 4, cls: 'mtg' });
      else put(d.date, { k: 'book', code: 'TR', id: d.id, r: 4, cls: 'trn' });
    });
    return map;
  }
  function segments() {
    const out = pairings().map(P => { const L = P[P.length - 1]; let en = dkey(end(L), tz(L.dest)); if (en < P[0].date) en = P[0].date; return { st: P[0].date, en, cls: 'trip' }; });
    S.duties.filter(d => d.type === 'SBY').forEach(d => out.push({ st: d.date, en: d.date, cls: 'sby' }));
    return out;
  }
  window.weekRows = function (days, first) {
    const map = dayMap(), segs = segments(), td = today();
    const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => month + '-' + String(i + 1).padStart(2, '0'))];
    while (cells.length % 7) cells.push(null);
    let out = '<div class="cal2">';
    for (let w = 0; w < cells.length / 7; w++) {
      const row = cells.slice(w * 7, w * 7 + 7), ins = row.filter(Boolean), a = ins[0], b = ins[ins.length - 1];
      let html = row.map((d, i) => {
        if (!d) return '<span style="grid-column:' + (i + 1) + '"></span>';
        const m = map[d];
        return '<button class="cd ' + (m ? m.cls : '') + (d === td ? ' td' : '') + (selected === d ? ' sel' : '') + '" style="grid-column:' + (i + 1) + '" onclick="dayTap(\'' + d + '\')"><b>' + +d.slice(8) + '</b><i>' + (m ? CI[m.k] : '') + '</i><small>' + (m ? esc(m.code) : '&nbsp;') + '</small></button>';
      }).join('');
      const lanes = [];
      segs.filter(s => s.en >= a && s.st <= b).forEach(s => {
        let c0 = row.findIndex(d => d && d >= s.st), c1 = -1; row.forEach((d, i) => { if (d && d <= s.en) c1 = i; });
        if (c0 < 0 || c1 < c0) return;
        let L = lanes.findIndex(e => e < c0); if (L < 0) { L = lanes.length; lanes.push(-1); } lanes[L] = c1;
        html += '<i class="ln ' + s.cls + (s.st < row[c0] ? ' cs' : '') + (s.en > row[c1] ? ' ce' : '') + '" style="grid-column:' + (c0 + 1) + '/span ' + (c1 - c0 + 1) + ';grid-row:' + (L + 2) + '"></i>';
      });
      out += '<div class="wk2">' + html + '</div>';
    }
    return out + '</div>';
  };
  window.dayTap = function (d) {
    const m = dayMap()[d];
    if (m && m.id) return detail(m.id);
    selectDay(d);
  };

  /* ================= copy staff ID with a visible confirmation (also inside open sheets) ================= */
  function miniToast(text) {
    const host = $('dialog') && $('dialog').open ? $('dialog') : document.body;
    let el = document.getElementById('minitoast');
    if (!el || el.parentNode !== host) { if (el) el.remove(); el = document.createElement('div'); el.id = 'minitoast'; host.appendChild(el); }
    el.textContent = text; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1600);
  }
  window.copyText = async function (t) {
    let ok = false;
    try { await navigator.clipboard.writeText(String(t)); ok = true; } catch (e) {
      try { const host = $('dialog') && $('dialog').open ? $('dialog') : document.body, ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0'; host.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (_) {}
    }
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
    miniToast(ok ? T('Copied ✓  ', 'تم النسخ ✓  ') + (String(t).length > 20 ? '' : t) : T('Copy failed', 'تعذر النسخ'));
  };

  /* ================= Crew: colored dot next to the name, tap name for notes + "flown together" ================= */
  let lastCrewFlight = '';
  const _crewView = window.crewView;
  const RANK_NAME = { CA: 'Captain', CP: 'Captain', RC: 'Relief Captain', TRI: 'Training Captain', TRE: 'Examiner', FO: 'First Officer', SO: 'Second Officer', FE: 'Flight Engineer',
    GD: 'Guest Director', SNF: 'SNF', YC: 'Guest Class Cabin Crew', BT: 'Butler', BC: 'Business Class Cabin Crew', FC: 'First Class Cabin Crew', PCC: 'PCC', COB: 'Cabin Observer', IFS: 'In-flight Supervisor' };
  const DECK = ['CA', 'CP', 'FO', 'SO', 'FE', 'RC', 'TRI', 'TRE'], ORD = ['CA', 'CP', 'RC', 'TRI', 'TRE', 'FO', 'SO', 'FE', 'COB', 'IFS', 'GD', 'PCC', 'SNF', 'CH', 'FC', 'FA1', 'PC', 'BC', 'BT', 'YC', 'FA', 'SF', 'JC'];
  const isPos = p => /^(TVL|DH|PAX)$/.test(p.act);
  function parseDate(x) {
    if (!x) return null; x = String(x).trim();
    let m = x.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    m = x.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/); if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    m = x.match(/^(\d{1,2})[\s\-]([A-Za-z]{3})[A-Za-z]*[\s\-](\d{2,4})/); if (m) { const mo = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].toLowerCase()); if (mo >= 0) return new Date(Date.UTC(+m[3] < 100 ? 2000 + +m[3] : +m[3], mo, +m[1])); }
    const n = Date.parse(x); return isNaN(n) ? null : new Date(n);
  }
  function seniority(sen) {
    if (!sen) return '';
    const d = parseDate(sen); if (!d || isNaN(d)) return '';
    const now = new Date(); let mo = (now.getUTCFullYear() - d.getUTCFullYear()) * 12 + now.getUTCMonth() - d.getUTCMonth(); if (now.getUTCDate() < d.getUTCDate()) mo--;
    const y = Math.floor(mo / 12), m = mo % 12;
    return d.getUTCDate().toString().padStart(2, '0') + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' · ' + (y ? y + 'y ' : '') + m + 'm';
  }
  const baseSplit = arr => { const c = {}; arr.forEach(p => { if (p.base) c[p.base] = (c[p.base] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' · '); };
  window.crewView = function (id) {
    lastCrewFlight = id;
    const d = S.duties.find(x => x.id === id); if (!d) return;
    const L = (d.crew || '').split('\n').filter(Boolean).map(crewParse);
    const ord = p => { const i = ORD.indexOf(p.rank); return i < 0 ? 99 : i; }, by = (a, b) => ord(a) - ord(b) || String(a.sen || '9').localeCompare(String(b.sen || '9'));
    const work = L.filter(p => !isPos(p)), pos = L.filter(isPos);
    const lateN = work.filter(p => p.late).length, ckd = work.filter(p => p.ci).length, hasCI = L.some(p => p.ci);
    const sec = (t, arr, cls) => arr.length ? '<div class="cw-h ' + (cls || '') + '"><span>' + t + '</span><i>' + arr.length + '</i>' + (baseSplit(arr) ? '<small>⌂ ' + baseSplit(arr) + '</small>' : '') + '</div>' + arr.sort(by).map(p => crewCard(p)).join('') : '';
    // complement: how many of each rank are working this flight
    const obs = work.filter(p => p.rank === 'COB');
    const cab = work.filter(p => !DECK.includes(p.rank) && p.rank !== 'COB'), dk = work.filter(p => DECK.includes(p.rank));
    const cnt = arr => { const c = {}; arr.forEach(p => c[p.rank] = (c[p.rank] || 0) + 1); return Object.entries(c).sort((a, b) => ORD.indexOf(a[0]) - ORD.indexOf(b[0])); };
    const comp = L.length ? '<div class="cw-comp"><div class="cw-comp-h"><b>👥 ' + T('Cabin complement', 'طاقم الضيافة') + '</b><span>' + cab.length + '</span></div>' +
      '<div class="cw-chips">' + (obs.length ? '<span class="cob-chip">👁 COB <b>' + obs.length + '</b></span>' : '') + cnt(cab).map(([r, n]) => '<span>' + esc(r) + ' <b>' + n + '</b></span>').join('') + '</div>' +
      (dk.length ? '<div class="small muted">✈ ' + T('Cockpit', 'القمرة') + ': ' + dk.length + ' ' + T(dk.length === 1 ? 'pilot' : 'pilots', 'طيارين') + ' (' + cnt(dk).map(([r, n]) => r + ' ' + n).join(' · ') + ')</div>' : '') +
      (d.aircraft || d.equipment ? '<div class="small muted ltr">' + esc([d.aircraft, d.equipment].filter(Boolean).join(' · ')) + '</div>' : '') + '</div>' + (window.compNote ? window.compNote(d, cab.length) : '') : '';
    modalPush(T('Crew on flight · ', 'طاقم ') + d.no,
      L.length ? comp + (hasCI ? '<div class="ci-sum"><i class="ci-ok">✓</i> ' + T(ckd + ' of ' + work.length + ' working crew checked in', ckd + ' من ' + work.length + ' سجلوا حضور') + (lateN ? ' <span class="ci-late-sum"><i class="ci-ok ci-late">✓</i>' + lateN + ' late</span>' : '') + '</div>' : '') +
        (obs.length ? '<div class="cw-obs-h">👁 ' + T('Observer on board', 'أوبزيرفر على الرحلة') + ' <i>' + obs.length + '</i></div>' + obs.map(p => crewCard(p)).join('') : '') +
        sec(T('Cockpit crew', 'القمرة'), dk) + sec(T('Cockpit crew TVL', 'القمرة TVL'), pos.filter(p => DECK.includes(p.rank)), 'pos-h') +
        sec(T('Cabin crew', 'الضيافة'), cab) + sec(T('Cabin crew TVL', 'الضيافة TVL'), pos.filter(p => !DECK.includes(p.rank)), 'pos-h')
        : '<div class="empty">' + T('No crew listed for this flight.', 'لا يوجد طاقم مسجل لهذي الرحلة.') + '</div>');
  };
  const dotHTML = r => r ? '<i class="cdot ' + (r === 'bad' ? 'r' : 'g') + '"></i>' : '';
  // rank colours: GD green, SNF sky, PC/BT navy, YC (tourist/economy) blue
  const rankGroup = r => ({ CA: 'gl', CP: 'gl', FO: 'gl', SO: 'gl', FE: 'gl', GD: 'gd', SNF: 'snf', PC: 'pc', BT: 'pc', YC: 'yc' }[String(r || '').toUpperCase()] || 'x');
    function crewCard(p) {
    const n = p.id ? noteOf(p.id) : {}, tvl = isPos(p), me = p.id && p.id === myId();
    const nowMs = Date.now(), others = p.id && !me ? flownWith(p.id).filter(x => x.id !== lastCrewFlight) : [];
    const togetherPast = others.filter(x => departure(x) < nowMs).length, togetherNext = others.length - togetherPast;
    const open = 'crewPerson(\'' + esc(p.id) + '\',\'' + encodeURIComponent(p.name) + '\',\'' + esc(p.rank) + '\')';
    const info = (p.id && window.CREWINFO) ? CREWINFO[p.id] : null;        // base + hire date (Crew Access, else eCrew)
    const base = p.base || (info && info.base) || '';
    const hire = p.join ? seniority(p.join) : (info && info.hire) ? seniority(info.hire) : (p.sen ? seniority(p.sen) : '');
    const realRk = p.rank && !/^(TVL|DH|PAX)$/i.test(p.rank) ? p.rank : '', grp = realRk ? rankGroup(realRk) : (tvl ? 'tvl' : rankGroup(p.rank)), rk = realRk || (tvl ? 'TVL' : (p.rank || ''));
    return '<div class="cw2' + (me ? ' me' : '') + '"><i class="cw2-rail rl-' + grp + '"></i><div class="cw2-main">' +
      '<div class="cw2-name" onclick="' + open + '">' + esc(p.name) + dotHTML(n.rating) +
        (p.ci ? (p.late ? ' <span class="cw-ci late">✓ C/I late</span>' : ' <span class="cw-ci">✓ C/I</span>') : '') + (me ? ' <span class="cw-you">YOU</span>' : '') + '</div>' +
      '<div class="cw2-meta"><span class="cw2-rk c-' + grp + '">' + esc(rk) + '</span>' + (tvl && realRk ? '<span class="cw2-tvl">TVL</span>' : '') +
        (p.id ? '<button class="cw-prn" onclick="copyText(\'' + p.id + '\')"><small>PRN</small> <b>' + esc(p.id) + '</b></button>' : '') +
        (base ? '<span>⌂ ' + esc(base) + '</span>' : '') +
        (hire ? '<span class="cw2-sen">' + hire + '</span>' : '') +
        (p.rank === 'COB' ? '<span>' + T('Observer', 'أوبزيرفر') + '</span>' : '') + '</div></div>' +
      '<div class="cw-side">' + (n.note ? '<button class="cw-btn note" onclick="' + open + '" title="Your note">✎</button>' : '') +
        (p.id && !me ? '<button class="cw-btn hist" onclick="' + open + '" title="Flown together">↺' + (togetherPast ? '<i>' + togetherPast + '</i>' : '') + (togetherNext ? '<i class="up" style="right:auto;left:-5px;top:auto;bottom:-5px;background:#ffb547;color:#1a1000">' + togetherNext + '</i>' : '') + '</button>' : '') + '</div></div>';
  }
  window.crewRow = line => crewCard(crewParse(line));

  /* ================= Search crew or flight (Crew Access) ================= */
  const _crewTab = window.crew;
  const riyadhToday = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const lineOf = p => [p.rank, p.name, p.id ? 'ID ' + p.id : '', p.sen ? 'SNO ' + p.sen : '', p.hire ? 'HIRE ' + p.hire : '', p.act ? 'ACT ' + p.act : '', p.ci ? 'CI' : ''].filter(Boolean).join(' · ');
  window.crew = function () {
    // Keep the page title first, then the search card, then the Swap/Messages chips and list.
    const base = _crewTab ? _crewTab() : '';
    const card = '<div class="card stack"><h3>Search crew or flight</h3>' +
      '<input id="csq" placeholder="Flight number (e.g. 1037) or crew name from your flights" autocomplete="off" style="width:100%" onkeydown="if(event.key===\'Enter\')runCrewSearch()">' +
      '<div class="row" style="gap:8px"><input id="csd" type="date" value="' + riyadhToday() + '" style="flex:1"><button class="btn primary" onclick="runCrewSearch()">Search</button></div>' +
      '<div id="csres" class="stack"></div></div>';
    const at = base.indexOf('<div class="chips"');
    return at >= 0 ? base.slice(0, at) + card + base.slice(at) : card + base;
  };
  window.runCrewSearch = async function () {
    const q = (document.getElementById('csq').value || '').trim(), date = document.getElementById('csd').value || riyadhToday();
    const out = document.getElementById('csres'); if (!q || !out) return;
    if (/^\d{3,4}$/.test(q)) {
      out.innerHTML = '<p class="muted">Loading SV' + esc(q) + '…</p>';
      try {
        const r = await fetch('/api/crew/flight?no=' + encodeURIComponent(q) + '&date=' + encodeURIComponent(date) + '&dep=JED', { headers: { Authorization: 'Bearer ' + P.token } });
        const j = await r.json();
        if (!r.ok) { out.innerHTML = '<div class="notice">' + esc(j.error || 'Lookup failed') + '</div>'; return; }
        out.innerHTML = '<h3>SV' + esc(q) + ' · ' + esc(date) + ' · ' + j.crew.length + ' crew' + (j.cached ? ' (cached)' : '') + '</h3>' +
          (j.crew.map(p => crewRow(lineOf(p))).join('') || '<div class="empty">No crew found for this flight.</div>');
      } catch (e) { out.innerHTML = '<div class="notice">Network error, try again</div>'; }
      return;
    }
    // name or staff ID: search the crew already in your flights
    const ql = q.toLowerCase(), seen = new Map();
    S.duties.forEach(d => (d.crew || '').split('\n').filter(Boolean).forEach(l => {
      const p = crewParse(l);
      if (p.id && !seen.has(p.id) && (p.id.includes(q) || (p.name || '').toLowerCase().includes(ql))) seen.set(p.id, l);
    }));
    out.innerHTML = seen.size ? '<h3>' + seen.size + ' found in your flights</h3>' + [...seen.values()].map(l => crewRow(l)).join('')
      : '<div class="empty">No match in your flights. Type a flight number to search Crew Access.</div>';
  };
  /* ================= Crew base + hire date (eCrew My File) ================= */
  window.CREWINFO = {};
  try { Object.assign(CREWINFO, JSON.parse(localStorage.getItem('sama-crewinfo') || '{}')); } catch (e) {}
  window.loadCrewInfo = async function () {
    if (!(window.P && P.token)) return;
    try { const r = await fetch('/api/estaff/crewinfo', { headers: { Authorization: 'Bearer ' + P.token } }); const j = await r.json(); if (j && j.info) { Object.assign(CREWINFO, j.info); localStorage.setItem('sama-crewinfo', JSON.stringify(CREWINFO)); if (document.querySelector('.cw-card')) { const d = S.duties.find(x => x.id === lastCrewFlight); if (d) crewView(lastCrewFlight); } } } catch (e) {}
  };
  setTimeout(() => window.loadCrewInfo && loadCrewInfo(), 3000);
  /* ================= Swipe right from the left edge to go back ================= */
  const tabHist = [];
  if (typeof go === 'function') { const _go = go; window.go = function (t) { try { if (typeof tab !== 'undefined' && tab && tab !== t) { tabHist.push(tab); if (tabHist.length > 20) tabHist.shift(); } if (t === 'calendar' && typeof tab !== 'undefined' && tab !== 'calendar') window._calGo = true; if (t === 'calendar' && typeof tab !== 'undefined' && tab === 'calendar' && typeof window.goToday === 'function') { window.goToday(); return; } } catch (e) {} return _go.apply(this, arguments); }; }
  window.goBack = function () {
    const dlg = document.getElementById('dialog');
    if (dlg && dlg.open) { closeModal(); return true; }
    const t = tabHist.pop(); if (t) { const keep = tabHist.slice(); window.go(t); tabHist.length = 0; tabHist.push(...keep); return true; }
    if (typeof tab !== 'undefined' && tab !== 'home') { window.go('home'); tabHist.length = 0; return true; }
    return false;
  };
  (() => {
    let sx = 0, sy = 0, st = 0, on = false, hint = null;
    const show = dx => { if (!hint) { hint = document.createElement('div'); hint.className = 'swipe-hint'; hint.textContent = '‹'; document.body.appendChild(hint); } hint.style.opacity = Math.min(1, dx / 90); hint.style.transform = 'translateY(-50%) translateX(' + Math.min(40, dx / 3) + 'px)'; };
    const hide = () => { if (hint) { hint.remove(); hint = null; } };
    document.addEventListener('touchstart', e => { const t = e.touches[0]; on = t.clientX < 28 && e.touches.length === 1; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    document.addEventListener('touchmove', e => { if (!on) return; const t = e.touches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy); if (dy > 60 && dy > dx) { on = false; hide(); return; } if (dx > 10) show(dx); }, { passive: true });
    document.addEventListener('touchend', e => { if (!on) return; on = false; const t = e.changedTouches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy); hide(); if (dx > 80 && dy < 70 && Date.now() - st < 900) { if (navigator.vibrate) try { navigator.vibrate(8); } catch (x) {} goBack(); } }, { passive: true });
  })();
  /* ================= Seat loads (eStaff Travel Portal) ================= */
  const LOADC = {};
  try { Object.assign(LOADC, JSON.parse(localStorage.getItem('sama-loads') || '{}')); } catch (e) {}
  const saveLoads = () => { try { const now = Date.now(); for (const k of Object.keys(LOADC)) if (now - LOADC[k].t > 2 * 864e5) delete LOADC[k]; localStorage.setItem('sama-loads', JSON.stringify(LOADC)); } catch (e) {} };
  window.cachedLoad = d => { const c = d && LOADC[d.no + '|' + d.date]; return c ? c.v : null; };
  // the server lost the eStaff session (restart): give it back the one this phone keeps
  async function esRestore() { try { const v = await samaVault.load('esjar'); if (!v || !v.jar) return false; const r = await fetch('/api/estaff/restore', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify(v) }); return r.ok; } catch (e) { return false; } }
  window.esRestore = esRestore;
  window.getLoad = async function (d, force, retried) {
    if (!d || !/^[A-Z0-9]{2}\d{1,4}$/i.test(d.no || '') || !(window.P && P.token)) return null;
    const k = d.no + '|' + d.date, c = LOADC[k];
    if (!force && c && Date.now() - c.t < 90000) return c.v;
    try {
      const r = await fetch('/api/estaff/load?no=' + encodeURIComponent(d.no) + '&date=' + d.date, { headers: { Authorization: 'Bearer ' + P.token } }); const j = await r.json();
      if (r.status === 409) { if (!retried && await esRestore()) return getLoad(d, true, true); return { none: true }; }
      if (!r.ok) return c ? c.v : { err: j.error };
      LOADC[k] = { t: Date.now(), v: j }; saveLoads(); return j;
    } catch (e) { return c ? c.v : { err: e.message }; }
  };
  const CABN = { J: 'Business', C: 'Business', F: 'First', Y: 'Guest', W: 'Premium' };
  window.loadHTML = function (j) {
    if (!j) return '';
    if (j.none) return '<div class="card ld-card"><div class="row"><h3>' + T('Seat load', 'الحمولة') + '</h3></div><button class="ghost-btn" onclick="openEstaff()">' + T('Connect eStaff to see loads', '') + '</button></div>';
    if (j.err) return '<div class="card ld-card"><div class="row"><h3>' + T('Seat load', 'الحمولة') + '</h3></div><div class="small muted">' + esc(j.err) + '</div></div>';
    if (!j.cabins || !j.cabins.length) return '<div class="card ld-card"><div class="row"><h3>' + T('Seat load', 'الحمولة') + '</h3></div><div class="small muted">' + T('No load published for this flight yet.', '') + '</div></div>';
    const tot = j.cabins.reduce((a, c) => a + (c.avail || 0), 0);
    return '<div class="card ld-card"><div class="row"><h3>' + T('Seat load', 'الحمولة') + '</h3><span class="ld-free ' + (tot <= 0 ? 'full' : '') + '">' + (tot > 0 ? tot + ' free' : tot === 0 ? 'Full' : 'Overbooked ' + (-tot)) + '</span></div><div class="ld-grid">' +
      j.cabins.map(c => { const pct = c.cap ? Math.min(100, Math.round(100 * c.booked / c.cap)) : 0, over = c.avail < 0; return '<div class="ld-c"><div class="row"><small>' + esc(c.cls) + ' · ' + esc(CABN[c.cls] || '') + '</small><b class="' + (c.avail <= 0 ? 'ld-full' : '') + '">' + (over ? '+' + (-c.avail) : c.avail) + '</b></div><div class="ld-bar"><i style="width:' + pct + '%" class="' + (over ? 'over' : pct > 90 ? 'hi' : '') + '"></i></div><small class="ld-n"><b>' + c.booked + '</b> / ' + c.cap + (over ? ' · ' + T('overbooked', '') : ' ' + T('booked', '')) + '</small></div>'; }).join('') +
      '</div><div class="small muted ltr">eStaff · ' + new Date(j.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + '</div></div>';
  };
  const _fd = window.flightDetail;
  window.flightDetail = function (id) {
    const r = _fd.apply(this, arguments);
    const d = S.duties.find(x => x.id === id), el = document.getElementById('fdload');
    if (d && el && isFlight(d)) {
      const c = cachedLoad(d);
      el.innerHTML = c ? loadHTML(c) : '<div class="card ld-card"><div class="row"><h3>' + T('Seat load', 'الحمولة') + '</h3><span class="small muted">…</span></div></div>';
      const upd = force => getLoad(d, force).then(j => { const e2 = document.getElementById('fdload'); if (e2 && j) e2.innerHTML = loadHTML(j); });
      upd(!!c);
      clearInterval(window._ldT); window._ldT = setInterval(() => { if (!document.getElementById('fdload')) return clearInterval(window._ldT); if (!document.hidden) upd(true); }, 60000);
    }
    return r;
  };
  /* iOS: after the keyboard closes the fixed bottom bar can be left mid-screen; nudge it back */
  const fixNav = () => { const n = document.querySelector('.nav'); if (!n) return; n.style.display = 'none'; void n.offsetHeight; n.style.display = ''; };
  document.addEventListener('focusout', () => setTimeout(() => { window.scrollTo(window.scrollX, window.scrollY); fixNav(); }, 300));
  if (window.visualViewport) { visualViewport.addEventListener('resize', () => setTimeout(fixNav, 120)); visualViewport.addEventListener('scroll', () => { if (Math.abs(visualViewport.offsetTop) < 2) fixNav(); }); }
  window.addEventListener('pageshow', fixNav); document.addEventListener('visibilitychange', () => setTimeout(fixNav, 200));
  if (typeof alarmEvents === 'function') { const _ae = alarmEvents; window.alarmEvents = function () { return _ae().filter(a => !(a.d && a.d.cont && !/snooze/.test(a.key || ''))); }; }
  /* ================= eStaff (company site) — for passenger loads ================= */
  window.openEstaff = async function () {
    const saved = await (window.samaVault ? samaVault.load('estaff') : null);
    let st = {}; try { st = await (await fetch('/api/estaff/status', { headers: { Authorization: 'Bearer ' + P.token } })).json(); } catch (e) {}
    modal('eStaff', '<div class="small muted">' + T('Sign in once with your Saudia eStaff (Microsoft) account and approve it in Microsoft Authenticator.', '') + '</div>' +
      (st.connected ? '<div class="ci-sum"><i class="ci-ok">✓</i> ' + T('Connected', 'مربوط') + (saved ? ' · ' + esc(saved.username) : '') + '</div>' : '') +
      (localStorage.getItem('sama-es-expired') ? '<div class="notice">' + T('Your eStaff session expired. Tap Reconnect and approve in Authenticator.', '') + '</div>' : '') +
      '<form id="esform" class="stack" onsubmit="event.preventDefault();esConnect()" autocomplete="on"><input name="username" type="email" autocomplete="username" placeholder="eStaff email (name@saudia.com)" value="' + esc(saved ? saved.username : '') + '" required><input name="password" type="password" autocomplete="current-password" placeholder="Password" required>' +
      '<div class="small muted">' + T('Your password is saved encrypted on this phone only, so eCrew stays signed in.', '') + '</div><button class="btn primary" type="submit" id="esbtn">' + T(st.connected ? 'Reconnect eStaff' : 'Connect eStaff', 'ربط') + '</button></form><div id="esmsg" class="small"></div>' +
      (st.connected ? '<button class="ghost-btn" onclick="esForget()">' + T('Disconnect eStaff', 'فصل') + '</button>' : ''));
  };
  const esApi = async (path, body) => { const r = await fetch('/api/estaff/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify(body || {}) }); return { ok: r.ok, j: await r.json().catch(() => ({})) }; };
  const esSay = (html, color) => { const m = document.getElementById('esmsg'); if (m) m.innerHTML = '<span style="color:' + (color || 'inherit') + '">' + html + '</span>'; };
  const esDone = async (username, j) => { if (j && j.jar) await samaVault.save('esjar', { jar: j.jar, cobs: !!j.cobs }); const prev = await samaVault.load('estaff'); await samaVault.save('estaff', { username, password: window._esPw || (prev && prev.password) || '' }); window._esPw = ''; esSay(T('Connected ✓ eStaff', '') + (j && j.cobs ? T(' · eCrew (COBS) ✓', '') : T(' · eCrew (COBS) not signed in', '')), '#3ddc97'); const b = document.getElementById('esbtn'); if (b) b.disabled = false; };
  window.esConnect = async function () {
    const f = document.getElementById('esform'); if (!f) return;
    const username = f.username.value.trim(), password = f.password.value, b = document.getElementById('esbtn'); window._esPw = password;
    if (b) b.disabled = true;
    esSay(T('Signing in to eStaff…', ''));
    try {
      const { ok, j } = await esApi('connect', { username, password });
      f.password.value = '';
      if (!ok) { if (b) b.disabled = false; return esSay(esc(j.error || 'Failed'), '#ff7a59'); }
      if (j.ok) return esDone(username, j);
      if (j.mfa) {
        if (j.needCode) {
          esSay('<b>' + T('Enter the code from Microsoft Authenticator', '') + '</b><div class="row" style="gap:8px;margin-top:8px"><input id="escode" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" style="flex:1"><button class="btn primary" onclick="esCode()">' + T('Verify', 'تحقق') + '</button></div>');
          window._esUser = username; return;
        }
        esSay('<div class="es-mfa"><b>' + T('Approve the sign-in in Microsoft Authenticator', '') + '</b>' + (j.number ? '<div class="es-num">' + esc(String(j.number)) + '</div><small>' + T('Type this number in Authenticator', '') + '</small>' : '<small>' + T('Open Authenticator on your phone and tap Approve', '') + '</small>') + '<small id="eswait">' + T('Waiting…', '') + '</small></div>');
        for (let i = 0; i < 60; i++) {
          await new Promise(r => setTimeout(r, 3000));
          const p = await esApi('mfa');
          if (!p.ok) { if (b) b.disabled = false; return esSay(esc(p.j.error || 'Failed'), '#ff7a59'); }
          if (p.j.ok) return esDone(username, p.j);
          const w = document.getElementById('eswait'); if (w) w.textContent = T('Waiting… ', '') + (i + 1) * 3 + 's';
          if (!document.getElementById('esmsg')) return; // sheet closed
        }
        if (b) b.disabled = false; esSay(T('Approval timed out, try again', ''), '#ff7a59');
      }
    } catch (e) { if (b) b.disabled = false; esSay(esc(e.message), '#ff7a59'); }
  };
  window.esCode = async function () {
    const c = (document.getElementById('escode') || {}).value; if (!c) return;
    const p = await esApi('mfa', { code: c });
    if (p.ok && p.j.ok) return esDone(window._esUser || '', p.j);
    if (p.ok && p.j.pending) return esSay(T('Still waiting… tap Verify again', ''));
    esSay(esc(p.j.error || 'Failed'), '#ff7a59'); const b = document.getElementById('esbtn'); if (b) b.disabled = false;
  };
  // renew the eCrew (COBS) session from the password kept on this phone, at most every 20 minutes
  async function esRefresh() {
    try {
      if (!(window.P && P.token) || document.hidden) return;
      const last = +localStorage.getItem('sama-es-refresh') || 0; if (Date.now() - last < 20 * 60000) return;
      const c = await samaVault.load('estaff'); if (!c || !c.password) return;
      localStorage.setItem('sama-es-refresh', String(Date.now()));
      const r = await esApi('refresh', { password: c.password });
      if (!r.ok && r.j.code === 'NOJAR' && await esRestore()) return;
      if (!r.ok && r.j.code === 'RELOGIN') localStorage.setItem('sama-es-expired', '1'); else if (r.ok) { localStorage.removeItem('sama-es-expired'); if (r.j.jar) await samaVault.save('esjar', { jar: r.j.jar, cobs: true }); }
    } catch (e) {}
  }
  const warm = async () => { try { if (!(window.P && P.token) || document.hidden) return; const st = await (await fetch('/api/estaff/status', { headers: { Authorization: 'Bearer ' + P.token } })).json().catch(() => ({})); if (!st.connected) { if (!(await esRestore())) return; } let r = await fetch('/api/estaff/prefetch', { method: 'POST', headers: { Authorization: 'Bearer ' + P.token } }); } catch (e) {} };
  setTimeout(warm, 2500); setInterval(warm, 2 * 60000);
  setTimeout(esRefresh, 4000); setInterval(esRefresh, 5 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(esRefresh, 1500); });
  window.esForget = async function () { try { await fetch('/api/estaff/disconnect', { method: 'POST', headers: { Authorization: 'Bearer ' + P.token } }); } catch (e) {} await samaVault.drop('estaff'); closeModal(); miniToast(T('eStaff login removed', '')); };
  // Diagnostics: field names/codes only (no personal data) so the user can paste them to support
  window.openDiag = async function () {
    modal(T('Diagnostics', 'تشخيص'), '<div class="small muted">' + T('Syncing with the portal…', 'جاري المزامنة…') + '</div>');
    try { await fetch('/api/sync', { method: 'POST', headers: { Authorization: 'Bearer ' + P.token } }); } catch (e) {}
    let lines = []; try { lines = (await (await fetch('/api/diag', { headers: { Authorization: 'Bearer ' + P.token } })).json()).lines || []; } catch (e) {}
    const txt = lines.join('\n') || 'No diagnostics yet';
    window._diagTxt = txt;
    modal(T('Diagnostics', 'تشخيص'), '<div class="small muted">' + T('Field names and codes only. Tap Copy and paste it in the chat.', 'أسماء خانات وأكواد فقط') + '</div><textarea readonly class="diag-ta">' + esc(txt) + '</textarea><button class="btn primary" onclick="copyText(window._diagTxt)">' + T('Copy', 'نسخ') + '</button>');
  };
  function flownWith(id) {
    return S.duties.filter(d => isFlight(d) && d.crew && d.crew.includes(id)).sort((a, b) => departure(b) - departure(a));
  }
  window.crewPerson = function (id, name, rank) {
    name = decodeURIComponent(name || ''); const n = noteOf(id), nm = n.name || name;
    const hist = id ? flownWith(id) : [], past = hist.filter(d => departure(d) < Date.now()), next = hist.filter(d => departure(d) >= Date.now());
    const opt = (v, cls) => '<label class="cpick"><input type="radio" name="rating" value="' + v + '"' + ((n.rating || '') === v ? ' checked' : '') + '><i class="cdot big ' + cls + '"></i></label>';
    modal(nm || ('ID ' + id),
      '<div class="cp-head"><span class="rk">' + esc(rank || '') + '</span>' + (id ? '<span class="pid" onclick="copyText(\'' + id + '\')">' + esc(id) + '</span>' : '') + '</div>' +
      '<form class="stack" onsubmit="crewPersonSave(event,\'' + esc(id) + '\')"><input type="hidden" name="name" value="' + esc(nm) + '">' +
      '<div class="cp-dots">' + opt('good', 'g') + opt('bad', 'r') + opt('', 'n') + '</div>' +
      '<textarea name="note" maxlength="300" placeholder="' + T('Your private note about this crew member…', 'ملاحظتك الخاصة عن الزميل…') + '">' + esc(n.note || '') + '</textarea>' +
      '<button class="btn primary">' + T('Save', 'حفظ') + '</button></form>' +
      '<div class="card stack"><h3>' + T('Flown together', 'طرتوا مع بعض') + '</h3>' +
      (hist.length ? '<div class="small muted">' + T(past.length + ' past · ' + next.length + ' upcoming', past.length + ' سابقة · ' + next.length + ' قادمة') + '</div>' +
        hist.slice(0, 12).map(d => '<button class="fw-row" onclick="flightDetail(\'' + d.id + '\')"><span class="ltr">' + dm(departure(d), tz(d.origin)) + '</span><b class="ltr">' + esc(d.no) + '</b><span class="ltr muted">' + esc(d.origin) + '→' + esc(d.dest) + '</span></button>').join('')
        : '<div class="small muted">' + T('No other flights with this crew member in your roster.', 'لا توجد رحلات أخرى معه في جدولك.') + '</div>') + '</div>' +
      (lastCrewFlight ? '<button class="btn" onclick="crewView(\'' + lastCrewFlight + '\')">← ' + T('Back to crew list', 'رجوع لقائمة الطاقم') + '</button>' : ''));
  };
  window.crewPersonSave = function (e, id) {
    e.preventDefault(); const fd = new FormData(e.target);
    const note = String(fd.get('note') || '').trim().slice(0, 300), rating = ['good', 'bad'].includes(fd.get('rating')) ? fd.get('rating') : '', name = String(fd.get('name') || '').slice(0, 60);
    S.crewNotes = S.crewNotes || {}; if (note || rating) S.crewNotes[id] = { note, rating, name, updated: Date.now() }; else delete S.crewNotes[id];
    save(); miniToast(T('Saved ✓', 'تم الحفظ ✓'));
    if (lastCrewFlight) crewView(lastCrewFlight); else openCrewNotes();
  };
  window.openCrewNote = (id, name) => window.crewPerson(id, name, '');
  window.openCrewNotes = function () {
    lastCrewFlight = '';
    const list = Object.entries(S.crewNotes || {}).filter(([, v]) => v && (typeof v === 'string' || v.note || v.rating)).map(([id]) => [id, noteOf(id)]).sort((a, b) => (a[1].rating === 'bad') - (b[1].rating === 'bad') || String(a[1].name).localeCompare(String(b[1].name)));
    modal(T('Crew notes', 'ملاحظات الزملاء'), list.length ? '<input id="cnq" placeholder="' + T('Search name or ID', 'بحث بالاسم أو الرقم') + '" oninput="document.querySelectorAll(\'.cn-item\').forEach(x=>x.style.display=x.textContent.toLowerCase().includes(this.value.toLowerCase())?\'\':\'none\')">' +
      list.map(([id, n]) => '<button class="cn-item" onclick="crewPerson(\'' + id + '\',\'' + encodeURIComponent(n.name || '') + '\',\'\')"><div><b>' + esc(n.name || 'ID ' + id) + '</b>' + dotHTML(n.rating) + '<small class="ltr">' + esc(id) + (flownWith(id).length ? ' · ' + flownWith(id).length + T(' flights', ' رحلات') : '') + '</small>' + (n.note ? '<p>' + esc(n.note) + '</p>' : '') + '</div></button>').join('')
      : '<div class="empty">' + T('No notes yet. Tap a crew member\'s name in any flight to add one.', 'لا توجد ملاحظات بعد. اضغط على اسم أي زميل في الرحلة لإضافة ملاحظة.') + '</div>');
  };

  /* ================= Station guide: weather, hotel notes, your spots ================= */
  const WMO = c => c == null ? '' : c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 57 ? '🌦️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌧️' : c <= 86 ? '🌨️' : '⛈️';
  const wxCache = {};
  async function weather(code) {
    const ap = window.AP_COORDS && AP_COORDS[code]; if (!ap) return null;
    const c = wxCache[code]; if (c && Date.now() - c.t < 3 * 3600e3) return c.v;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + ap[0] + '&longitude=' + ap[1] + '&daily=weather_code,temperature_2m_max,temperature_2m_min&current=temperature_2m,weather_code&timezone=auto&forecast_days=7');
      if (!r.ok) return null; const v = await r.json(); wxCache[code] = { t: Date.now(), v }; return v;
    } catch (e) { return null; }
  }
  const stData = code => ((S.stations = S.stations || {})[code] = S.stations[code] || {});
  function visits(code) { return S.duties.filter(d => d.type === 'LAY' && d.dest === code).sort((a, b) => departure(b) - departure(a)); }
  window.openStation = function (code) {
    const i = STN[code] || [code, '', ''], z = tz(code), st = stData(code), v = visits(code);
    const lastHotel = st.hotel || (v.find(d => d.hotel) || {}).hotel || '';
    const diff = z !== 'UTC' ? Math.round((new Date(new Date().toLocaleString('en-US', { timeZone: z })) - new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Riyadh' }))) / 3600000 * 2) / 2 : null;
    const tag = (val, label, cls) => '<label class="tagpick ' + cls + '"><input type="radio" name="tag" value="' + val + '"' + ((st.tag || '') === val ? ' checked' : '') + '><span>' + label + '</span></label>';
    modal(code + ' · ' + i[0],
      '<div class="card stack"><div class="small muted">' + esc(i[1]) + '</div><div class="stn-tags" style="justify-content:flex-start">' + (i[2] ? '<span>💱 ' + esc(i[2]) + '</span>' : '') + (z !== 'UTC' ? '<span>🕐 ' + hhmm(Date.now(), z) + '</span>' : '') + (diff !== null ? '<span>' + (diff === 0 ? T('Same time as KSA', 'نفس توقيت السعودية') : (diff > 0 ? '+' : '') + diff + 'h ' + T('vs KSA', 'عن السعودية')) + '</span>' : '') + (v.length ? '<span>🛏 ' + v.length + T(v.length === 1 ? ' layover' : ' layovers', ' مبيت') + '</span>' : '') + '</div></div>' +
      '<div class="card stack"><h3>' + T('Weather', 'الطقس') + '</h3><div id="wx" class="wx muted small">' + T('Loading…', 'جاري التحميل…') + '</div></div>' +
      (window.hotelHTML ? window.hotelHTML({ dest: code }) : '') +
      (window.placesBox ? window.placesBox(code) : '') +
      (v.length ? '<div class="card stack"><h3>' + T('Your layovers here', 'مبيتاتك هنا') + '</h3>' + v.slice(0, 8).map(d => { const s0 = departure(d) + (Number(d.minutes) || 0) * 60000; const nx = S.duties.filter(x => isFlight(x) && x.origin === code && departure(x) > s0).sort((a, b) => departure(a) - departure(b))[0]; const e0 = nx ? departure(nx) : s0 + (Number(d.nights) || 0) * 86400000; return '<button class="fw-row" onclick="openTrip(\'' + d.id + '\')"><b class="ltr">' + esc(d.no) + '</b><span class="ltr">' + dmt(s0, tz(code)) + ' → ' + dmt(e0, tz(code)) + '</span></button>'; }).join('') + '</div>' : ''));
    const plb = document.querySelector('.pl-box'); if (plb && window.placesLoad) window.placesLoad(plb);
    const nextLay = v.filter(d => end(d) > Date.now()).pop();
    weather(code).then(w => {
      const pt = document.getElementById('packtips'); if (pt) { const tips = packTips(w, nextLay ? nextLay.nights : 0); pt.innerHTML = tips.length ? tips.map(t => '<div class="pack-tip">' + t + '</div>').join('') : ''; }
      const el = document.getElementById('wx'); if (!el) return;
      if (!w || !w.daily) { el.textContent = T('Weather not available right now.', 'الطقس غير متاح الآن.'); return; }
      const lay = new Set(); v.forEach(d => { for (let k = 0; k <= d.nights; k++) lay.add(addDays(d.date, k)); });
      el.classList.remove('muted', 'small');
      el.innerHTML = (w.current ? '<div class="wx-now">' + WMO(w.current.weather_code) + ' <b>' + Math.round(w.current.temperature_2m) + '°</b> <span class="muted small">' + T('now', 'الآن') + '</span></div>' : '') +
        '<div class="wx-days">' + w.daily.time.map((t, k) => '<div class="' + (lay.has(t) ? 'lay' : '') + '"><small>' + f(Date.parse(t + 'T12:00:00Z'), 'UTC', { weekday: 'short' }) + '</small><span>' + WMO(w.daily.weather_code[k]) + '</span><b>' + Math.round(w.daily.temperature_2m_max[k]) + '°</b><small>' + Math.round(w.daily.temperature_2m_min[k]) + '°</small></div>').join('') + '</div>' +
        (lay.size ? '<small class="muted">' + T('Highlighted = your layover days', 'المظلل = أيام مبيتك') + '</small>' : '');
    });
  };
  window.saveStation = function (e, code) {
    e.preventDefault(); const fd = new FormData(e.target), st = stData(code);
    st.hotel = String(fd.get('hotel') || '').slice(0, 100); st.tag = String(fd.get('tag') || ''); st.notes = String(fd.get('notes') || '').slice(0, 600); st.spots = String(fd.get('spots') || '').slice(0, 600); st.updated = Date.now();
    save(); miniToast(T('Saved ✓', 'تم الحفظ ✓'));
  };
  window.openStations = function () {
    const codes = [...new Set(S.duties.filter(isFlight).map(d => d.dest).concat(Object.keys(S.stations || {})))].filter(c => c && c !== (S.prefs.base || 'JED'));
    codes.sort((a, b) => visits(b).length - visits(a).length || a.localeCompare(b));
    modal(T('Stations', 'المحطات'), codes.length ? codes.map(c => { const st = (S.stations || {})[c] || {}, i = STN[c] || [c]; return '<button class="cn-item" onclick="openStation(\'' + c + '\')"><div><b class="ltr">' + esc(c) + ' · ' + esc(i[0]) + '</b>' + (st.tag === 'fav' ? ' <span style="color:#ff6b81">♥</span>' : st.tag === 'avoid' ? ' <span style="color:#ff6b81">✕</span>' : '') + '<small>' + visits(c).length + T(visits(c).length === 1 ? ' layover' : ' layovers', ' مبيت') + (st.hotel ? ' · ' + esc(st.hotel) : '') + '</small></div></button>'; }).join('') : '<div class="empty">' + T('Your destinations appear here after your roster syncs.', 'محطاتك تظهر هنا بعد مزامنة الجدول.') + '</div>');
  };

  /* ================= Layover expenses (local currency -> SAR) ================= */
  const RK2 = 'sama-fx';
  async function fxRates() {
    try { const c = JSON.parse(localStorage.getItem(RK2) || 'null'); if (c && Date.now() - c.t < 12 * 3600e3) return c.r; } catch (e) {}
    try { const r = await fetch('https://open.er-api.com/v6/latest/SAR'); const j = await r.json(); if (j && j.rates) { try { localStorage.setItem(RK2, JSON.stringify({ t: Date.now(), r: j.rates })); } catch (e) {} return j.rates; } } catch (e) {}
    try { const c = JSON.parse(localStorage.getItem(RK2) || 'null'); return c && c.r; } catch (e) { return null; }
  }
  const toSAR = (amt, cur, rates) => cur === 'SAR' ? amt : rates && rates[cur] ? amt / rates[cur] : null;
  const money = (n, cur) => (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + cur;
  const CATS = [['food', '🍽', 'Food'], ['transport', '🚕', 'Transport'], ['shop', '🛍', 'Shopping'], ['other', '•', 'Other']];
  function expenseForm(code) {
    const cur = (STN[code] || [])[2] || 'SAR';
    return '<form class="exp-form" onsubmit="addExpense(event,\'' + code + '\')"><input name="amt" inputmode="decimal" placeholder="' + T('Amount', 'المبلغ') + '" required><input name="cur" value="' + cur + '" maxlength="3" style="text-transform:uppercase"><select name="cat">' + CATS.map(c => '<option value="' + c[0] + '">' + c[1] + ' ' + c[2] + '</option>').join('') + '</select><input name="note" placeholder="' + T('Note (optional)', 'ملاحظة (اختياري)') + '" maxlength="60"><button class="btn primary">+ ' + T('Add', 'إضافة') + '</button></form>';
  }
  async function expenseList(code, el) {
    const list = (S.expenses || []).filter(x => !code || x.st === code).sort((a, b) => b.t - a.t);
    if (!list.length) { el.innerHTML = '<div class="small muted">' + T('No expenses yet.', 'لا توجد مصاريف بعد.') + '</div>'; return; }
    const rates = await fxRates(); let sar = 0, unk = false; const byCur = {};
    list.forEach(x => { byCur[x.cur] = (byCur[x.cur] || 0) + x.amt; const v = toSAR(x.amt, x.cur, rates); if (v == null) unk = true; else sar += v; });
    el.innerHTML = '<div class="exp-total"><b>' + money(sar, 'SAR') + (unk ? ' +' : '') + '</b><small>' + Object.entries(byCur).map(([c, v]) => money(v, c)).join(' · ') + '</small></div>' +
      list.slice(0, 30).map(x => { const c = CATS.find(k => k[0] === x.cat) || CATS[3], v = toSAR(x.amt, x.cur, rates); return '<div class="exp-row"><span>' + c[1] + '</span><div><b>' + money(x.amt, x.cur) + '</b><small>' + (code ? '' : esc(x.st) + ' · ') + dm(x.t, 'Asia/Riyadh') + (x.note ? ' · ' + esc(x.note) : '') + '</small></div><span class="muted small">' + (v != null && x.cur !== 'SAR' ? '≈ ' + money(v, 'SAR') : '') + '</span><button class="ghost-btn" onclick="delExpense(\'' + x.id + '\',\'' + (code || '') + '\')">✕</button></div>'; }).join('') +
      (rates ? '<small class="muted">' + T('Rates: open.er-api.com, refreshed every 12h', 'الأسعار من open.er-api.com وتتحدث كل 12 ساعة') + '</small>' : '<small class="muted">' + T('Exchange rates unavailable offline; totals shown per currency.', 'أسعار الصرف غير متاحة؛ المجاميع بكل عملة.') + '</small>');
  }
  window.addExpense = function (e, code) {
    e.preventDefault(); const fd = new FormData(e.target), amt = parseFloat(String(fd.get('amt')).replace(',', '.'));
    if (!(amt > 0)) return miniToast(T('Enter an amount', 'أدخل المبلغ'));
    (S.expenses = S.expenses || []).push({ id: Math.random().toString(36).slice(2), st: code, amt, cur: String(fd.get('cur') || 'SAR').toUpperCase().slice(0, 3), cat: String(fd.get('cat') || 'other'), note: String(fd.get('note') || '').slice(0, 60), t: Date.now() });
    save(); e.target.reset(); e.target.cur.value = (STN[code] || [])[2] || 'SAR'; miniToast(T('Added ✓', 'تمت الإضافة ✓'));
    const el = document.getElementById('explist'); if (el) expenseList(code, el);
  };
  window.delExpense = function (id, code) {
    S.expenses = (S.expenses || []).filter(x => x.id !== id); save();
    const el = document.getElementById('explist'); if (el) expenseList(code || '', el);
  };
  window.openExpenses = function () {
    modal(T('Layover expenses', 'مصاريف المبيت'), '<div id="explist" class="stack"></div>');
    expenseList('', document.getElementById('explist'));
  };

  /* ================= Packing helper (from weather + nights) ================= */
  const BASE_PACK = ['Passport', 'Crew ID & licence', 'Uniform & spare shirt', 'Phone charger & power bank', 'Plug adapter', 'Medication', 'Local cash / card'];
  function packTips(w, nights) {
    const t = [];
    if (w && w.daily) {
      const mx = Math.max(...w.daily.temperature_2m_max), mn = Math.min(...w.daily.temperature_2m_min), wet = w.daily.weather_code.some(c => c >= 51 && c <= 82 || c >= 95), snow = w.daily.weather_code.some(c => c >= 71 && c <= 77 || c === 85 || c === 86);
      if (mn <= 12) t.push('🧥 ' + T('Warm jacket (lows ' + Math.round(mn) + '°)', 'جاكيت ثقيل (أقل حرارة ' + Math.round(mn) + '°)'));
      else if (mn <= 18) t.push('🧶 ' + T('Light layer for evenings', 'لبس خفيف للمساء'));
      if (mx >= 32) t.push('🕶 ' + T('Sunscreen & light clothes (highs ' + Math.round(mx) + '°)', 'واقي شمس ولبس خفيف (أعلى حرارة ' + Math.round(mx) + '°)'));
      if (wet) t.push('☂️ ' + T('Umbrella — rain expected', 'شمسية — متوقع أمطار'));
      if (snow) t.push('🧤 ' + T('Gloves & boots — snow', 'قفازات وجزمة — ثلج'));
    }
    if (nights) t.push('👕 ' + T((nights + 1) + ' outfits for ' + nights + ' night' + (nights > 1 ? 's' : ''), (nights + 1) + ' طقم لـ ' + nights + ' ليلة'));
    return t;
  }
  window.togglePack = function (code, i, on) { const st = stData(code); st.pack = st.pack || {}; st.pack[i] = on; save(); };
  window.resetPack = function (code) { stData(code).pack = {}; save(); openStation(code); };

  /* ================= Logbook & yearly stats ================= */
  window.openLogbook = function (year) {
    const flights = S.duties.filter(d => isFlight(d) && departure(d) < Date.now());
    const years = [...new Set(flights.map(d => d.date.slice(0, 4)))].sort().reverse(); year = year || years[0] || String(new Date().getFullYear());
    const L = flights.filter(d => d.date.startsWith(year));
    const mins = L.reduce((a, d) => a + d.minutes, 0), nights = L.filter(d => d.type === 'LAY').reduce((a, d) => a + d.nights, 0);
    const count = arr => { const m = {}; arr.forEach(x => { if (x) m[x] = (m[x] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const dests = count(L.map(d => d.dest).filter(c => c !== (S.prefs.base || 'JED'))), regs = count(L.map(d => regOf(d) || d.aircraft)), types = count(L.map(d => d.equipment));
    const CUR_C = { SAR: 'Saudi Arabia', EGP: 'Egypt', TRY: 'Turkey', AED: 'UAE', QAR: 'Qatar', BHD: 'Bahrain', KWD: 'Kuwait', OMR: 'Oman', JOD: 'Jordan', LBP: 'Lebanon', MAD: 'Morocco', GBP: 'United Kingdom', CHF: 'Switzerland', BAM: 'Bosnia', INR: 'India', PKR: 'Pakistan', BDT: 'Bangladesh', LKR: 'Sri Lanka', MVR: 'Maldives', NPR: 'Nepal', AFN: 'Afghanistan', MYR: 'Malaysia', IDR: 'Indonesia', THB: 'Thailand', PHP: 'Philippines', SGD: 'Singapore', CNY: 'China', JPY: 'Japan', KRW: 'South Korea', TND: 'Tunisia', DZD: 'Algeria', ETB: 'Ethiopia', KES: 'Kenya', ZAR: 'South Africa', SDG: 'Sudan', NGN: 'Nigeria', CAD: 'Canada', UZS: 'Uzbekistan', KZT: 'Kazakhstan', AZN: 'Azerbaijan', GEL: 'Georgia' };
    const EU = { ATH: 'Greece', FRA: 'Germany', MUC: 'Germany', CDG: 'France', NCE: 'France', FCO: 'Italy', MXP: 'Italy', MAD: 'Spain', BCN: 'Spain', VIE: 'Austria', JFK: 'USA', IAD: 'USA', LAX: 'USA', DKR: 'Senegal' };
    const countryOf = c => (typeof COUNTRY !== 'undefined' && COUNTRY[c]) || EU[c] || (STN[c] && CUR_C[STN[c][2]]) || '';
    const countries = new Set(L.map(d => countryOf(d.dest)).filter(Boolean));
    const longest = L.slice().sort((a, b) => b.minutes - a.minutes)[0];
    const stat = (v, l) => '<div class="lb-stat"><b>' + v + '</b><small>' + l + '</small></div>';
    const bar = (rows, lbl) => rows.length ? '<div class="card stack"><h3>' + lbl + '</h3>' + rows.slice(0, 6).map(([k, n]) => '<div class="lb-bar"><span class="ltr">' + esc(k) + (STN[k] ? ' <small class="muted">' + esc(STN[k][0]) + '</small>' : '') + '</span><i style="width:' + Math.max(8, Math.round(n / rows[0][1] * 100)) + '%"></i><b>' + n + '</b></div>').join('') + '</div>' : '';
    modal(T('My logbook', 'سجلي'),
      (years.length > 1 ? '<div class="tp-chips">' + years.map(y => '<button class="' + (y === year ? 'on' : '') + '" onclick="openLogbook(\'' + y + '\')"><b>' + y + '</b></button>').join('') + '</div>' : '') +
      (L.length ? '<div class="lb-grid">' + stat(L.length, T('Flights', 'رحلات')) + stat(Math.floor(mins / 60) + 'h', T('Block', 'بلوك')) + stat(nights, T('Layover nights', 'ليالي مبيت')) + stat(countries.size, T('Countries', 'دول')) + stat(dests.length, T('Cities', 'مدن')) + stat(regs.length, T('Aircraft', 'طائرات')) + '</div>' +
        (longest ? '<div class="card"><small class="muted">' + T('Longest flight', 'أطول رحلة') + '</small><div class="row"><b class="ltr">' + esc(longest.no) + ' ' + esc(longest.origin) + '→' + esc(longest.dest) + '</b><b>' + dur(longest.minutes * M) + '</b></div></div>' : '') +
        bar(dests, T('Top destinations', 'أكثر الوجهات')) + bar(types, T('Aircraft types', 'أنواع الطائرات')) + bar(regs, T('Most flown aircraft', 'أكثر طائرة طرت عليها')) +
        (countries.size ? '<div class="card stack"><h3>' + T('Countries', 'الدول') + '</h3><div class="stn-tags" style="justify-content:flex-start">' + [...countries].sort().map(c => '<span>' + esc(c) + '</span>').join('') + '</div></div>' : '')
        : '<div class="empty">' + T('Completed flights from your roster appear here.', 'الرحلات المنتهية من جدولك تظهر هنا.') + '</div>') +
      '<small class="muted">' + T('Based on the roster stored in Sama (portal history is limited to what the portal returns).', 'محسوبة من الجدول المحفوظ في سما (حسب ما ترجعه البوابة من تاريخ).') + '</small>');
  };

  /* ================= Share with family (read-only link) ================= */
  window.openFamilyShare = async function (reset) {
    if (!(window.P && P.token)) return modal(T('Share with family', 'مشاركة مع الأهل'), '<div class="notice">' + T('Connect the CAE portal first. The family page is built from your synced roster.', 'اربط بوابة CAE أولًا. صفحة الأهل تُبنى من جدولك المتزامن.') + '</div>');
    let path = ''; try { const r = await fetch('/api/share' + (reset ? '?reset=1' : ''), { headers: { Authorization: 'Bearer ' + P.token } }); path = (await r.json()).path; } catch (e) {}
    if (!path) return modal(T('Share with family', 'مشاركة مع الأهل'), '<div class="notice">' + T('Could not reach the server.', 'تعذر الوصول للسيرفر.') + '</div>');
    const url = location.origin + path;
    modal(T('Share with family', 'مشاركة مع الأهل'), '<p class="muted">' + T('A simple page for your family: where you are now (flying, on layover, at base) and your next 14 days in Saudi time. No crew names, IDs or hotel names.', 'صفحة بسيطة لأهلك: وينك الحين (في الجو، مبيت، في البيس) وجدولك 14 يوم الجاية بتوقيت السعودية. بدون أسماء الطاقم أو أرقامهم أو الفنادق.') + '</p>' +
      '<button class="btn primary" onclick="(navigator.share?navigator.share({title:\'My roster\',url:\'' + url + '\'}).catch(()=>{}):copyText(\'' + url + '\'))">' + T('Share link', 'مشاركة الرابط') + '</button>' +
      '<button class="btn" onclick="copyText(\'' + url + '\')">' + T('Copy link', 'نسخ الرابط') + '</button><a class="btn" style="display:block;text-align:center;text-decoration:none" href="' + url + '" target="_blank" rel="noopener">' + T('Preview', 'معاينة') + '</a>' +
      '<p class="small muted">' + T('Anyone with the link can see it. Reset to stop the old link working.', 'أي أحد معه الرابط يقدر يشوفه. أعد إنشاءه لإيقاف الرابط القديم.') + '</p><button class="btn danger" onclick="openFamilyShare(true)">' + T('Reset link', 'إعادة إنشاء الرابط') + '</button>');
  };

  /* ================= Rest plan for a duty ================= */
  function restPlan(d) {
    const rep = repT(d), lead = Math.min(120, Math.max(60, +(S.prefs.lead || 120))) * M, wake = rep - lead, sleep = wake - 8 * H, z = tz(d.origin) || 'Asia/Riyadh';
    const hr = +hhmm(rep, z).slice(0, 2), early = hr >= 2 && hr < 8, night = hr >= 20 || hr < 2;
    const tip = early ? T('Early report: nap in the afternoon and avoid screens 1h before sleep.', 'تحضير بدري: نام قيلولة العصر وابتعد عن الجوال قبل النوم بساعة.') : night ? T('Night duty: take a 90-min nap before leaving and keep caffeine for after take-off.', 'دوام ليلي: خذ قيلولة 90 دقيقة قبل الطلعة وخلّ القهوة بعد الإقلاع.') : T('Day duty: keep your normal sleep and eat before report.', 'دوام نهاري: نومك العادي وكُل قبل التحضير.');
    return '<div class="card rest"><div class="row"><b>' + T('Rest plan', 'خطة الراحة') + '</b><span class="muted small">' + esc(d.origin) + ' LT</span></div><div class="rest-grid"><div><small>' + T('Sleep by', 'نام قبل') + '</small><b>' + hhmm(sleep, z) + '</b></div><div><small>' + T('Wake up', 'اصحَ') + '</small><b>' + hhmm(wake, z) + '</b></div><div><small>' + T('Report', 'التحضير') + '</small><b>' + hhmm(rep, z) + '</b></div></div><small class="muted">' + tip + '</small></div>';
  }

  /* ================= Roster changes (bell) ================= */
  const enChange = t => String(t || '').replace('مناوبة جديدة:', 'New duty:').replace(/^تعديل /, 'Changed ').replace('أُزيلت/أُلغيت:', 'Removed:').replace(/ ← /g, ' → ').replace(/، /g, ', ')
    .replace('المدة', 'Block (min)').replace('الليالي', 'Nights').replace('الطائرة', 'Aircraft').replace('الفندق', 'Hotel').replace('الطاقم', 'Crew').replace('الخدمة', 'Service').replace(/تغيّر/g, 'changed');
  window.openAlerts = function () {
    const ch = (window.P && P.changes) || [], connected = window.P && P.token;
    if (window.P) { P.viewed = Date.now(); P.unseen = 0; try { localStorage.setItem('crewpulse-portal', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('crewpulse-portal') || '{}'), { viewed: P.viewed }))); } catch (e) {} }
    const K = { added: ['+', 'g'], changed: ['~', 'y'], removed: ['−', 'r'] };
    const groups = {}; ch.forEach(c => { const k = dkey(c.ts, 'Asia/Riyadh'); (groups[k] = groups[k] || []).push(c); });
    modal(T('Roster changes', 'تغييرات الجدول'),
      '<div class="card row"><div><b>' + (connected ? T('CAE portal connected', 'بوابة CAE مربوطة') : T('Portal not connected', 'البوابة غير مربوطة')) + '</b><div class="small muted">' + (P && P.lastSync ? T('Last sync ', 'آخر مزامنة ') + dm(P.lastSync, 'Asia/Riyadh') + ' ' + hhmm(P.lastSync, 'Asia/Riyadh') : T('Not synced yet', 'لم تتم المزامنة بعد')) + '</div></div>' + (connected ? '<button class="btn" onclick="window.pSyncNow&&pSyncNow()">' + T('Sync now', 'مزامنة الآن') + '</button>' : '<button class="btn primary" onclick="openPortal()">' + T('Connect', 'ربط') + '</button>') + '</div>' +
      (connected ? '<button class="ghost-btn diag-btn" onclick="openDiag()">🛠 ' + T('Diagnostics for support', 'تشخيص') + '</button>' : '') +
      (ch.length ? Object.keys(groups).sort().reverse().map(k => '<div class="tp-day"><span>' + f(Date.parse(k + 'T12:00:00Z'), 'UTC', { weekday: 'short', day: '2-digit', month: 'short' }) + '</span></div>' + groups[k].map(c => { const kk = K[c.kind] || ['•', 'y'], d = S.duties.find(x => x.id === c.id);
        return '<button class="chg ' + kk[1] + '"' + (d ? ' onclick="detail(\'' + d.id + '\')"' : '') + '><i>' + kk[0] + '</i><div><span>' + esc(enChange(c.text)) + '</span><small>' + hhmm(c.ts, 'Asia/Riyadh') + ' KSA</small></div></button>'; }).join('')).join('')
        : '<div class="empty">' + T('No changes yet. When the portal changes your roster, it shows up here and you get a notification.', 'لا توجد تغييرات بعد. لما يتغير جدولك في البوابة يطلع هنا وتوصلك تنبيه.') + '</div>'));
  };

  /* ================= Today strip on Home ================= */
  function todayHTML() {
    const td = dkey(Date.now(), 'Asia/Riyadh'), now = Date.now();
    const P2 = pairings().find(P => P.some(l => dkey(departure(l), tz(l.origin)) === td || (l.type === 'LAY' && departure(l) < now && repT(P[P.indexOf(l) + 1] || l) > now)));
    if (!P2) return '';
    // home base is JED: no hotel line there, only away from base (layovers)
    const it = items(P2).filter(x => x.k !== 'gap' && x.k !== 'transit' && !(x.k === 'hotel' && x.at === 'JED') && (onDay(x, td) || (x.from <= now && x.to >= now))).slice(0, 4);
    if (!it.length) return '';
    const lbl = x => x.k === 'flight' ? esc(x.leg.no) + ' ' + esc(x.leg.origin) + '→' + esc(x.leg.dest) : x.k === 'report' ? T('Report', 'التحضير') + ' ' + esc(x.at) : x.k === 'release' ? T('Release', 'الانصراف') + ' ' + esc(x.at) : T('Hotel', 'الفندق') + ' ' + esc(x.at);
    return '<div class="card today"><div class="row"><b>' + T('Today', 'اليوم') + '</b><span class="muted small">' + f(now, 'Asia/Riyadh', { weekday: 'long', day: 'numeric', month: 'short' }) + '</span></div>' +
      it.map(x => '<div class="td-row' + (x.from <= now && x.to >= now ? ' now' : x.to < now ? ' done' : '') + '"><span class="ltr">' + hhmm(x.from, x.z) + '</span><i></i><b>' + lbl(x) + '</b></div>').join('') + '</div>';
  }

  const todayCss = document.createElement('style');
  todayCss.textContent = '.card.today{padding:10px 12px!important;margin-bottom:10px}.card.today .row{margin-bottom:4px}.card.today .td-row{padding:3px 0!important;font-size:12.5px;gap:8px}.card.today .td-row b{font-size:12.5px;font-weight:600}.card.today .td-row span{font-size:12px}';
  document.head.appendChild(todayCss);
  /* Home polish: colored next-flight banner, and the Today + load lists as one plain rectangle (no dots, no dividers) */
  (function () { const st = document.createElement('style'); st.textContent =
    '.hero.nx2{background:linear-gradient(155deg,#16356e 0%,#0d1f42 55%,#0a1528 100%)!important;border:1px solid #1f8f5c!important;box-shadow:0 10px 30px rgba(31,80,180,.28),inset 0 1px 0 rgba(160,200,255,.12)!important;border-radius:18px!important}' +
    '.hero.nx2 .nx2-k{color:#ffffff!important}' +
    '.hero.nx2 .nx2-end b{color:#f2f7ff}' +
    '.hero.nx2 .nx2-end small{color:#eaf8ff!important}' +
    '.hero.nx2 .nx2-arrow{color:#7fe0b4!important;opacity:.9!important}' +
    '.hero.nx2 .nx2-cells{border-top:1px solid rgba(127,224,180,.25)!important}' +
    '.hero.nx2 .nx2-cells b{color:#eaf2ff}' +
    '.hero.nx2 .nd-boxes b{color:#ffffff;}' +
    '.card.today{background:var(--panel);border:1px solid var(--line);border-radius:14px}' +
    '.card.today .td-row i{display:none!important}' +
    '.card.today .td-row{grid-template-columns:52px 1fr!important;border:0!important;background:none!important}' +
    '.card.today .td-row.now b{color:#3ddc97}' +
    '.nx-wrap{border-radius:14px!important;border:1px solid var(--line)!important;padding:10px 12px!important;gap:0!important}' +
    '.nx-wrap .nx-head{padding-bottom:6px}' +
    '.nx-wrap .nx-row{border:0!important;background:none!important;border-radius:0!important;padding:8px 0!important}';
    document.head.appendChild(st); })();

  /* ================= Layover status on Home ================= */
  function layoverNow() {
    const now = Date.now();
    for (const P of pairings()) for (let k = 0; k < P.length - 1; k++) { const L = P[k], N = P[k + 1]; if (L.type === 'LAY' && end(L) < now && repT(N) > now) return { at: L.dest, until: repT(N), next: N, leg: L }; }
    return null;
  }
  const _nextCard = window.nextCard;
  window.nextCard = function (d) {
    const lv = layoverNow(); let h = '';
    if (lv) { const i = STN[lv.at] || [lv.at]; h = '<button class="card lay-now" onclick="openStation(\'' + lv.at + '\')">' + ic('bed', 20) + '<div><b>' + T('On layover in ', 'مبيت في ') + esc(i[0]) + ' · ' + esc(lv.at) + '</b><small>' + dur(lv.until - Date.now()) + T(' until report', ' حتى التحضير') + ' · ' + esc(lv.next.no) + ' ' + T('report ', 'التحضير ') + esc(lv.next.report) + ' LT · 🕐 ' + hhmm(Date.now(), tz(lv.at)) + '</small></div></button>'; }
    return h + _nextCard(d) + (d && ['FLT', 'LAY'].includes(d.type) ? '<div id="nxlive" class="nx-live" onclick="event.stopPropagation()"></div>' : '') + '<div class="wg-slot"><div class="wg-grid"><div class="wg-tile wg-busy"><small class="wg-label">Prayer</small></div><div class="wg-tile wg-busy"><small class="wg-label">Currency</small></div></div></div>';
  };

  /* ================= Calendar subscription (auto-updating) ================= */
  window.openCalSync = async function (reset) {
    if (!(window.P && P.token)) return modal(T('Calendar sync', 'مزامنة التقويم'), '<div class="notice">' + T('Connect the CAE portal first (More → Connect CAE portal). The calendar link is built from your synced roster.', 'اربط بوابة CAE أولًا (المزيد ← ربط البوابة). رابط التقويم يُبنى من جدولك المتزامن.') + '</div>');
    let path = '';
    try { const r = await fetch('/api/calendar' + (reset ? '?reset=1' : ''), { headers: { Authorization: 'Bearer ' + P.token } }); path = (await r.json()).path; } catch (e) {}
    if (!path) return modal(T('Calendar sync', 'مزامنة التقويم'), '<div class="notice">' + T('Could not reach the server.', 'تعذر الوصول للسيرفر.') + '</div>');
    const https = location.origin + path, webcal = https.replace(/^https?:/, 'webcal:');
    modal(T('Calendar sync', 'مزامنة التقويم'), '<p class="muted">' + T('Subscribe once and your iPhone calendar follows your roster automatically (iOS refreshes subscriptions every few hours).', 'اشترك مرة وحدة، وتقويم الآيفون يتبع جدولك تلقائيًا (الآيفون يحدّث الاشتراك كل كم ساعة).') + '</p>' +
      '<a class="btn primary" style="display:block;text-align:center;text-decoration:none" href="' + webcal + '">' + T('Subscribe in Calendar', 'اشترك في التقويم') + '</a>' +
      '<button class="btn" onclick="copyText(\'' + https + '\')">' + T('Copy link (Google Calendar / Outlook)', 'نسخ الرابط (قوقل / أوتلوك)') + '</button>' +
      '<p class="small muted">' + T('Keep this link private: anyone with it can see your roster. Reset it if you shared it by mistake.', 'لا تشارك هذا الرابط: أي أحد معه يشوف جدولك. أعد إنشاءه إذا انتشر بالغلط.') + '</p><button class="btn danger" onclick="openCalSync(true)">' + T('Reset link', 'إعادة إنشاء الرابط') + '</button>');
  };

  /* ================= Bottom bar without Pay (Pay moves to More) ================= */
  const _render = window.render;
  window.render = function () {
    _render.apply(this, arguments);
    try {
      const nav = document.getElementById('nav');
      if (nav) { nav.querySelectorAll('button').forEach(b => { if ((b.getAttribute('onclick') || '').includes("'pay'")) b.remove(); }); nav.style.gridTemplateColumns = 'repeat(' + nav.children.length + ',1fr)'; }
      if (tab === 'more') {
        const g = document.querySelector('#main .grid2');
        if (g && !document.getElementById('stationstile')) { const s2 = document.createElement('div'); s2.innerHTML = tile('map', T('Stations', 'المحطات'), T('Weather, hotel, notes', 'الطقس، الفندق، ملاحظات'), 'openStations()'); s2.firstElementChild.id = 'stationstile'; g.prepend(s2.firstElementChild); const l2 = document.createElement('div'); l2.innerHTML = tile('chart', T('My logbook', 'سجلي'), T('Yearly stats', 'إحصائيات سنوية'), 'openLogbook()'); g.prepend(l2.firstElementChild); const f2 = document.createElement('div'); f2.innerHTML = tile('users', T('Share with family', 'مشاركة مع الأهل'), T('Read-only link', 'رابط للعرض فقط'), 'openFamilyShare()'); g.prepend(f2.firstElementChild); const es = document.createElement('div'); es.innerHTML = tile('plane', T('eStaff', 'eStaff'), T('Loads & lines (company login)', 'ربط حساب الشركة'), 'openEstaff()'); g.prepend(es.firstElementChild); }
      }
    } catch (e) {}
  };

  /* ================= Home: countdown first, then a compact load strip for the next two flights ================= */
  const _home = window.home;
  const loadTried = new Map();
  const nextFlights = () => { const now = Date.now(); return S.duties.filter(d => isFlight(d) && departure(d) > now).sort((a, b) => departure(a) - departure(b)).slice(0, 2); };
  const loadText = d => { const j = cachedLoad(d); if (!j || !j.cabins || !j.cabins.length) return '—'; const cap = j.cabins.reduce((a, c) => a + (c.cap || 0), 0), bk = j.cabins.reduce((a, c) => a + (c.booked || 0), 0); return bk + '/' + cap + (cap - bk < 0 ? ' · over ' + (bk - cap) : ' · ' + (cap - bk) + ' free'); };
  window.home = function () {
    const base = _home ? _home.apply(this, arguments) : '';
    try {
      nextFlights().forEach(d => {                       // fetch missing loads once a minute (no render loop without eStaff)
        const k = d.no + '|' + d.date, last = loadTried.get(k) || 0;
        if (!cachedLoad(d) && Date.now() - last > 60000) { loadTried.set(k, Date.now()); getLoad(d).then(() => { if (tab === 'home') render(); }).catch(() => {}); }
      });
    } catch (e) {}
    return base;
  };
  // placed right under the countdown card (or at the top if there is none)
  function cabinBars(d) {
    const j = cachedLoad(d); if (!j || !j.cabins || !j.cabins.length) return '';
    const name = c => ({ J: 'BC', Y: 'YC', F: 'FC', P: 'PC' })[String(c.cls || '').toUpperCase()] || esc(c.cls || '');
    const tone = pct => pct >= 90 ? '#ff6b6b' : pct >= 60 ? '#ffb347' : '3ddc97';
    const chip = c => {
      const cap = c.cap || 0, bk = c.booked || 0, ratio = cap ? 100 * bk / cap : 0, pct = Math.min(100, Math.round(ratio)), over = cap ? Math.max(0, bk - cap) : 0, col = tone(ratio);
      return '<div style="flex:1;min-width:0;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);direction:ltr">' +
        '<div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:11px;font-weight:700;letter-spacing:.08em;color:#9fb2d4">' + name(c) + '</span><span style="font-size:11px;color:' + col + ';font-weight:700">' + (over ? '+' + over : pct + '%') + '</span></div>' +
        '<div style="margin-top:4px;font-size:20px;font-weight:800;color:#f5f8ff;line-height:1.1">' + bk + '<span style="font-size:13px;font-weight:600;color:#8ea3c6"> / ' + cap + '</span></div>' +
        '<div style="margin-top:8px;height:5px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden"><div style="height:100%;width:' + pct + '%;background:' + col + ';border-radius:5px"></div></div></div>';
    };
    return '<div class="nx-cab" style="display:flex;gap:10px;margin-top:12px">' + j.cabins.map(chip).join('') + '</div>';
  }

  function placeNextStrip() {
    document.querySelectorAll('.nx-wrap').forEach(n => n.remove());
    return; // removed: the seat load now sits inside the next-flight card
    if (tab !== 'home') return;
    const flights = nextFlights(); if (!flights.length) return;
    const rows = flights.map(d => '<div class="nx-row" role="button" onclick="detail(\'' + d.id + '\')"><b>' + esc(d.no || '') + '</b>' + cabinBars(d) + '<span class="nx-rt">' + esc(d.origin || '—') + ' → ' + esc(d.dest || '—') + '</span><span class="ltr">' + esc(d.std || '--:--') + '</span><span>' + esc(d.equipment || d.aircraft || '—') + '</span><span class="ltr nx-ld">' + esc(loadText(d)) + '</span></div>').join('');
    const html = '<div class="nx-wrap"><div class="nx-head">Next flights · load</div>' + rows + '</div>';
    const main = document.getElementById('main'); if (!main) return;
    const anchor = main.querySelector('.nd, .hero.next');
    if (anchor) anchor.insertAdjacentHTML('afterend', html); else main.insertAdjacentHTML('afterbegin', html);
  }
  const _render2 = window.render;
  window.render = function () { _render2.apply(this, arguments); try { placeNextStrip(); } catch (e) {} try { if (window.placeWidgetsRow && tab === 'home') window.placeWidgetsRow(); else document.querySelectorAll('.wg-wrap').forEach(n => n.remove()); } catch (e) {} };
  const rankCss = document.createElement('style');
  rankCss.textContent = [
    '.cw-av.rg-gd{background:#3ddc9718!important;box-shadow:inset 0 0 0 1.5px #3ddc97}.rgb-gd{background:#3ddc97!important;color:#03140c!important}',
    '.cw-av.rg-snf{background:#4cc2ff18!important;box-shadow:inset 0 0 0 1.5px #4cc2ff}.rgb-snf{background:#4cc2ff!important;color:#031523!important}',
    '.cw-av.rg-pc{background:#12603d33!important;box-shadow:inset 0 0 0 1.5px #1f8f5c}.rgb-pc{background:#12603d!important;color:#e6edff!important}',
    '.cw-av.rg-yc{background:#3d6bff18!important;box-shadow:inset 0 0 0 1.5px #3d6bff}.rgb-yc{background:#3d6bff!important;color:#fff!important}',
    '.cw-av i{font-style:normal;font-weight:800;letter-spacing:.02em}'
  ].join('');
  document.head.appendChild(rankCss);
  const cw2Css = document.createElement('style');
  cw2Css.textContent = ['.cw2{display:grid;grid-template-columns:4px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 10px 12px 0;background:var(--panel);border:1px solid var(--line);border-radius:14px;margin-bottom:8px}',
    '.cw2.me{border-color:#3ddc9766}.cw2-rail{align-self:stretch;border-radius:4px;background:var(--line)}',
    '.rl-gd{background:#3ddc97!important}.rl-snf{background:#4cc2ff!important}.rl-gl{background:#ffc65c!important}.rl-pc{background:#b58cff!important}.rl-yc{background:#2d5bff!important}.rl-tvl{background:#ff9a4d!important}',
    '.cw2-main{min-width:0}.cw2-name{font-size:15px;font-weight:600;letter-spacing:.01em;cursor:pointer}',
    '.cw2-meta{font-size:12px;color:var(--muted);display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px;font-variant-numeric:tabular-nums}',
    '.cw2-rk{font-size:11px;font-weight:700;letter-spacing:.06em}.cw2-tvl{font-size:10px;font-weight:700;letter-spacing:.06em;color:#ff9a4d;border:1px solid #ff9a4d55;border-radius:6px;padding:1px 5px;margin-left:6px}.c-gd{color:#3ddc97}.c-snf{color:#4cc2ff}.c-gl{color:#ffc65c}.c-pc{color:#b58cff}.c-yc{color:#6f94ff}.c-tvl{color:#ff9a4d}.c-x{color:var(--muted)}',
    '.cw2-sen{color:#b7a6ff}'].join('');
  document.head.appendChild(cw2Css);
  const calm = document.createElement('style');
  calm.textContent = '.nx-wrap{margin:10px 0 14px;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--panel);display:grid;gap:8px}'+
    '.nx-head{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}'+
    '.nx-row{display:grid;grid-template-columns:auto 1fr auto auto auto;gap:10px;align-items:center;font-size:13px;cursor:pointer}'+
    '.nx-row b{font-size:13px}.nx-rt{color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nx-ld{font-weight:600}'+
    '.primary{background:#e8edf5!important;color:#06101c!important}.tile>svg{background:#ffffff0f!important;color:#c9d3e3!important}.hero,.hero.next,.nd{background:#0d141f!important;border-color:#1d2838!important}';
  document.head.appendChild(calm);

  /* ================= styles (incl. smaller icons) ================= */
  const st = document.createElement('style');
  st.textContent = [
    // smaller, tidier icons
    '.iconbtn{width:36px;height:36px;border-radius:11px}.iconbtn svg{width:16px;height:16px}nav svg{width:20px;height:20px}.logo{width:32px!important;height:32px!important;border-radius:10px}',
    '.tile{min-height:0;grid-template-columns:30px 1fr;align-items:center;align-content:center;gap:10px;padding:11px}.tile>svg{width:30px;height:30px;padding:7px;border-radius:9px;background:#3ddc971f;box-sizing:border-box}.tile b{font-size:13px}.tile small{font-size:10.5px}',
    // next duty
    '.nd{display:grid;gap:9px;width:100%;text-align:start;color:inherit;padding:13px 14px;font:inherit}.nd:after{display:none}.nd-k{display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:800;letter-spacing:1.4px;color:var(--gold);direction:ltr}.nd-dot{width:7px;height:7px;border-radius:50%;background:var(--gold);box-shadow:0 0 8px var(--gold)}',
    '.nd-type{border:1px solid var(--mint);color:var(--mint);border-radius:5px;padding:0 6px;margin-inline-start:3px}.nd-no{background:#ffffff14;border-radius:999px;padding:2px 10px;font-weight:700;font-size:12px;direction:ltr}',
    '.nd-route{display:flex;align-items:center;justify-content:space-between;direction:ltr}.nd-route b{font-size:22px;font-weight:850;letter-spacing:-.3px}.nd-t{color:#5fe0a0;font-weight:700;font-size:16px;margin:0 6px;font-variant-numeric:tabular-nums}.nd-mid{color:var(--text);flex:1;display:flex;align-items:center;justify-content:center;gap:6px}.nd-mid:before,.nd-mid:after{content:"";flex:1;max-width:34px;border-top:1px dashed #ffffff40}',
    '.nd-alert{display:flex;gap:11px;align-items:center;width:100%;text-align:start;color:inherit;font:inherit;border-color:#3fbf7f66;background:#3fbf7f14;padding:11px 13px}.nd-alert svg{color:#3fbf7f;flex-shrink:0}.nd-alert b{display:block;font-size:14px}.nd-alert small{color:var(--muted);font-size:11px}',
    '.nd-sub{direction:ltr;color:var(--muted);font-size:11.5px;text-align:left;margin-top:-6px}',
    '.nd-cd{display:flex;align-items:center;justify-content:space-between;direction:ltr;border-top:1px solid #ffffff14;padding-top:9px}.nd-cd small{color:var(--muted);font-weight:700;font-size:12px}.nd-boxes{display:flex;align-items:center;gap:3px}.nd-boxes div{display:flex;align-items:baseline;gap:2px}.nd-boxes b{min-width:34px;padding:3px 4px;border-radius:8px;background:#ffffff10;border:1px solid #ffffff22;font-size:17px;font-weight:800;font-variant-numeric:tabular-nums;text-align:center}.nd-boxes small{font-size:9px;letter-spacing:.5px;color:var(--muted)}.nd-boxes i{font-style:normal;color:var(--muted);font-size:13px}',
    '.nd-cells{display:grid;gap:2px;background:#ffffff0c;border-radius:11px;padding:7px 4px;direction:ltr}.nd-cells div{display:grid;justify-items:center;gap:1px;min-width:0}.nd-cells svg{color:var(--muted);width:13px;height:13px}.nd-cells b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.nd-cells small{font-size:9px;color:var(--muted)}',
    // trip
    '.tp-head{display:flex;justify-content:space-between;align-items:center}.tp-head b{display:block;font-size:16px}.tp-chips{display:flex;gap:8px;overflow-x:auto;padding:4px 0 8px;direction:ltr;justify-content:center}.tp-chips button{min-width:54px;border-radius:13px;background:var(--panel2);border:1px solid var(--line);display:grid;justify-items:center;gap:1px;padding:6px 6px;color:var(--muted)}.tp-chips button b{color:var(--text);font-size:15px}.tp-chips button.on{border-color:var(--mint);background:#3ddc9726;color:var(--mint)}',
    '.tp-day{display:flex;align-items:center;gap:10px;margin-top:6px}.tp-day span{background:#ffffff14;border-radius:8px;padding:4px 11px;font-weight:700;font-size:13px}',
    '.tp-item{display:flex;gap:12px;align-items:center;width:100%;text-align:start;color:inherit;background:var(--panel2);border:1px solid var(--line);border-inline-start:4px solid #ffffff44;border-radius:16px;padding:13px 12px;font:inherit}.tp-report,.tp-release{border-inline-start-color:#ffb547}.tp-report .tp-ic,.tp-release .tp-ic{color:#ffb547}.tp-ic{color:var(--muted);flex-shrink:0}.tp-body{flex:1;min-width:0;display:grid;gap:5px}.tp-title{font-size:16px}',
    '.tp-badge{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;background:#ffffff14;color:var(--muted);display:inline-flex;gap:4px;align-items:center;white-space:nowrap}.tp-badge.o{background:#ffb5471f;color:#ffb547}.tp-badge.p{background:#b57bff22;color:#c99bff}',
    '.tp-cols{display:flex;gap:22px}.tp-cols small,.tp-fl small{display:block;font-size:11px;color:var(--muted)}.tp-cols b{font-size:16px;font-variant-numeric:tabular-nums}.tp-fl{display:flex;align-items:center;gap:10px;direction:ltr}.tp-fl b{font-size:16px;white-space:nowrap}.tp-fl sup{font-size:10px;color:var(--gold)}.tp-fl>span{color:var(--muted)}.tp-line{font-size:15px}.tp-chev{color:var(--muted)}',
    '.tp-gap{display:flex;align-items:center;gap:10px}.tp-gap:before,.tp-gap:after{content:"";flex:1;border-top:1px solid var(--line)}.tp-gap span{border:1px solid #2f6b45;background:#5fe0a014;color:#5fe0a0;border-radius:999px;padding:3px 11px;font-size:12px;font-weight:700;display:flex;gap:5px;align-items:center}',
    '.tp-rest{display:flex;gap:10px;align-items:flex-start;background:#5fe0a012;border:1px solid #2f6b45;color:#5fe0a0;border-radius:16px;padding:12px}.tp-rest small{display:block;color:#5fe0a0b0;font-size:11.5px}',
    // flight page
    '.fd-head{display:grid;gap:12px}.fd-chip{background:#ffffff12;border-radius:9px;padding:4px 9px;font-size:12px;font-weight:700;direction:ltr;display:inline-flex;gap:5px;align-items:center}.fd-times{display:flex;justify-content:space-between;align-items:center;direction:ltr}.fd-times small{display:block;color:#eef3fb;font-weight:800;font-size:18px;letter-spacing:.5px}.fd-times b{font-size:34px;color:var(--mint);font-weight:850;font-variant-numeric:tabular-nums}.fd-r{text-align:right}.fd-mid{display:grid;justify-items:center;color:#7fe0b4}.fd-mid small{color:#7fe0b4}.fd-crew{width:100%;background:#1fbf7a;border-color:#1fbf7a;color:#fff}',
    '.legend{display:none}.cal2{margin:2px -6px 0}.wk2{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));column-gap:2px;row-gap:3px;direction:rtl;margin-bottom:8px}html[dir=ltr] .wk2{direction:ltr}',
    '.cd{grid-row:1;display:grid;justify-items:center;gap:3px;padding:4px 0 2px;color:var(--text);background:none;border:0;border-radius:12px;min-width:0}.cd b{font-size:17px;font-weight:600;min-width:32px;padding:1px 6px;border-radius:999px;line-height:1.5}.cd i{height:22px;display:grid;place-items:center;color:#c9ced8}.cd small{font-size:11.5px;color:#c9ced8;letter-spacing:.3px}',
    '.cd.td b{background:#ffffff26}.cd.sel{background:#ffffff0d}.cd.off i,.cd.lv i{color:#e0559a}.cd.sby i{color:#3fbf7f}.cd.lay i{color:#e9ecf2}.cd.trn i{color:#7fe0b4}',
    '.wk2 .ln{height:4px;border-radius:9px;background:#5b6070;align-self:center;margin:0 6px}.wk2 .ln.cs{margin-inline-start:0;border-start-start-radius:0;border-end-start-radius:0}.wk2 .ln.ce{margin-inline-end:0;border-start-end-radius:0;border-end-end-radius:0}.wk2 .ln.sby{background:#3a3f4b}',
    '.light .nd-boxes b,.light .nd-cells{background:#00000008}',
    'html,body{overflow-x:clip;max-width:100%}dialog{overflow-x:hidden;overscroll-behavior-x:none;touch-action:pan-y}#modalBody,.modal{min-width:0;max-width:100%;overflow-x:hidden}#modalBody{overflow-wrap:anywhere}.modalhead h2{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}main{overflow-x:hidden}',
    '.stn-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.stn{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:9px 11px;display:grid;gap:2px;min-width:0}.stn b{font-size:14px;direction:ltr;text-align:left}.stn b span{color:var(--muted);font-weight:600;font-size:12px}.stn>small{font-size:11px;color:var(--muted);direction:ltr;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stn-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:3px;direction:ltr}.stn-tags span{font-size:10.5px;font-weight:700;background:#ffffff10;border-radius:6px;padding:2px 6px}',
    ':root{--bg:#04070d;--panel:#0b111b;--panel2:#111a27;--line:#1d2838;--text:#eef3fb;--muted:#8794a8;--mint:#3ddc97;--gold:#ffc65c;--blue:#8fe6c0;--red:#ff6b81;--sky2:#3ddc97;--ok:#3ddc97}',
    'body{background:radial-gradient(120% 60% at 50% -10%,#0d1b33 0%,#04070d 55%) fixed}header{background:#04070de6;backdrop-filter:blur(10px)}.nav{background:#070c15f2!important;border-top-color:#16202e}',
    '.primary{background:linear-gradient(135deg,#3ddc97,#3ddc97)!important;color:#03101d!important;border-color:transparent!important}.chip.active{background:linear-gradient(135deg,#3ddc97,#3ddc97);color:#03101d;border-color:transparent}',
    '.hero,.hero.next,.nd{background:linear-gradient(150deg,#12284a 0%,#0b111b 60%)!important;border-color:#244672!important}.nd-k,.kicker{color:#ffc65c}.nd-type{border-color:#3ddc97!important;color:#3ddc97!important}.nd-t{color:#3ddc97!important}',
    '.tile>svg{background:#3ddc971f!important;color:#3ddc97}.crew-row .rk,.cp-head .rk{color:#8fe6c0;background:#4c8dff22}.tp-badge.o{background:#ffc65c1f!important;color:#ffc65c!important}.tp-report,.tp-release{border-inline-start-color:#ffc65c!important}.tp-report .tp-ic,.tp-release .tp-ic{color:#ffc65c!important}',
    '.tp-chips button.on{border-color:#3ddc97!important;background:#3ddc9722!important;color:#3ddc97!important}.fd-times b{color:#eef3fb!important}.fd-times div:first-child b{color:#3ddc97!important}.fd-r b{color:#ffc65c!important}.trmap .done{stroke:#3ddc97}.trmap .pl{fill:#ffc65c}.trbar i{background:linear-gradient(90deg,#3ddc97,#3ddc97)}',
    '.pill.FLT{background:#3ddc9722;color:#3ddc97}.pill.OFF{background:#3ddc9722;color:#3ddc97}nav button.active{color:#3ddc97!important}nav button.active svg{filter:drop-shadow(0 0 8px #3ddc9766)!important}',
    '.cdot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-inline-start:8px;vertical-align:middle;box-shadow:0 0 0 2px #00000066}.cdot.g{background:#3ddc97}.cdot.r{background:#ff5c6c}.cdot.n{background:transparent;border:2px dashed #8794a8}.cdot.big{width:34px;height:34px;margin:0}',
    '.crew-row .nm{background:none;border:0;color:inherit;text-align:start;padding:0;font:inherit;cursor:pointer}.has-note{color:#ffc65c;margin-inline-start:6px}.cp-head{display:flex;gap:10px;align-items:center}.cp-head .rk{font-weight:800;border-radius:7px;padding:3px 10px}',
    '.cp-dots{display:flex;gap:18px;justify-content:center;padding:6px 0}.cpick input{position:absolute;opacity:0;pointer-events:none}.cpick{cursor:pointer;border-radius:50%;padding:5px;border:2px solid transparent}.cpick:has(input:checked){border-color:#eef3fb}',
    '.fw-row{display:grid;grid-template-columns:64px 70px 1fr;gap:8px;align-items:center;width:100%;text-align:start;background:var(--panel2);border:1px solid var(--line);border-radius:11px;padding:9px 11px;color:inherit;font:inherit}',
    '.cn-item{display:block;width:100%;text-align:start;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:11px 13px;color:inherit;font:inherit}.cn-item small{display:block;color:var(--muted)}.cn-item p{margin:6px 0 0;color:#ffc65c;font-size:13px}',
    '.stn{cursor:pointer}.tp-hotel{cursor:pointer}.wx-now{font-size:22px}.wx-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:8px}.wx-days div{display:grid;justify-items:center;gap:1px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:6px 0}.wx-days div.lay{border-color:#3ddc97;background:#3ddc971a}.wx-days b{font-size:13px}.wx-days small{font-size:10px}',
    '.tagrow{display:flex;gap:8px}.tagpick input{position:absolute;opacity:0;pointer-events:none}.tagpick span{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer}.tagpick.fav input:checked+span{background:#ff6b8126;border-color:#ff6b81;color:#ff8da0}.tagpick.ok input:checked+span{background:#3ddc9722;border-color:#3ddc97;color:#3ddc97}.tagpick.avoid input:checked+span{background:#ffc65c22;border-color:#ffc65c;color:#ffc65c}',
    '.lay-now{display:flex;gap:11px;align-items:center;width:100%;text-align:start;color:inherit;font:inherit;border-color:#3ddc9766;background:linear-gradient(135deg,#3ddc971f,#3ddc9712);padding:11px 13px}.lay-now svg{color:#8fe6c0;flex-shrink:0}.lay-now b{display:block;font-size:14px}.lay-now small{color:var(--muted);font-size:11.5px}',
    '.exp-form{display:grid;grid-template-columns:1fr 70px;gap:7px}.exp-form select,.exp-form input[name=note]{grid-column:1/-1}.exp-form .btn{grid-column:1/-1}.exp-total{display:grid;gap:2px;background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:10px 12px}.exp-total b{font-size:20px;color:#3ddc97}.exp-total small{color:var(--muted)}',
    '.exp-row{display:grid;grid-template-columns:22px 1fr auto auto;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)}.exp-row small{display:block;color:var(--muted);font-size:11px}.pack-tip{background:#ffc65c14;border:1px solid #ffc65c44;border-radius:10px;padding:7px 10px;font-size:13px}.pack-row{display:flex;gap:9px;align-items:center;font-size:14px;padding:3px 0}',
    '.lb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.lb-stat{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:11px;display:grid;gap:2px}.lb-stat b{font-size:22px;color:#3ddc97}.lb-stat small{font-size:11px;color:var(--muted)}.lb-bar{display:grid;grid-template-columns:110px 1fr 30px;gap:8px;align-items:center;font-size:13px}.lb-bar i{height:8px;border-radius:9px;background:linear-gradient(90deg,#3ddc97,#3ddc97)}.lb-bar b{text-align:end}',
    '.rest{display:grid;gap:8px}.rest-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center}.rest-grid div{background:var(--panel2);border:1px solid var(--line);border-radius:11px;padding:7px 0}.rest-grid small{display:block;font-size:10.5px;color:var(--muted)}.rest-grid b{font-size:18px;font-variant-numeric:tabular-nums}.rest-grid div:first-child b{color:#8fe6c0}.rest-grid div:nth-child(2) b{color:#ffc65c}',
    '.chg{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:start;background:var(--panel);border:1px solid var(--line);border-radius:13px;padding:10px 12px;color:inherit;font:inherit}.chg i{font-style:normal;font-weight:900;width:22px;height:22px;border-radius:7px;display:grid;place-items:center;flex-shrink:0}.chg.g i{background:#3ddc9722;color:#3ddc97}.chg.y i{background:#ffc65c22;color:#ffc65c}.chg.r i{background:#ff6b8122;color:#ff6b81}.chg small{display:block;color:var(--muted);font-size:11px}.chg span{font-size:13.5px}',
    '.today{display:grid;gap:6px;padding:12px 14px}.td-row{display:grid;grid-template-columns:44px 10px 1fr;gap:8px;align-items:center;font-size:13.5px}.td-row span{color:var(--muted);font-variant-numeric:tabular-nums}.td-row i{width:8px;height:8px;border-radius:50%;background:#2a3648}.td-row.now i{background:#3ddc97;box-shadow:0 0 8px #3ddc97}.td-row.now b{color:#3ddc97}.td-row.done{opacity:.5}.lay-crew{margin-top:6px;justify-self:start}',
    '.fd-chip.dh{background:#ff8a3d26;color:#ff9f5a}',
    '.tp-old{color:#c9d2df;text-decoration-thickness:2px}.tp-new{display:block;color:#ff7a59!important}.tp-fl div:last-child .tp-new{text-align:end}.tp-sby{border-inline-start-color:#3ddc97!important}.tp-sby .tp-ic{color:#3ddc97}.tp-badge.g{background:#3ddc9722;color:#3ddc97}.tp-dh{border-inline-start-color:#ff8a3d!important}.tp-dh .tp-ic,.tp-dh .tp-title{color:#ff9f5a}',
    '.cw-comp{background:#ffffff08;border:1px solid #ffffff14;border-radius:12px;padding:10px;display:grid;gap:6px;font-size:13px}.cw-comp-h{display:flex;justify-content:space-between;align-items:center}.cw-comp-h span{background:#ffffff14;border-radius:8px;padding:2px 9px;font-weight:800}.cw-chips{display:flex;flex-wrap:wrap;gap:6px}.cw-chips span{border:1px solid #ffffff22;border-radius:7px;padding:2px 8px;font-size:11.5px;font-weight:700}.cw-chips b{color:var(--mint)}',
    '.cw-h{display:flex;align-items:center;gap:7px;margin:12px 2px 2px;font-weight:700;font-size:13px;color:#aab6c8}.cw-h i{font-style:normal;background:#ffffff14;border-radius:50%;min-width:20px;height:20px;display:grid;place-items:center;font-size:10.5px;color:#fff}.cw-h small{color:#8a96a8;font-weight:700;font-size:11px}.cw-h.pos-h>span{color:#ff9f5a}',
    '.cw-card{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:10px;align-items:center;background:#ffffff06;border:1px solid #ffffff10;border-radius:12px;padding:8px 10px;margin:6px 0;direction:ltr}.cw-card.me{border-color:#3ddc9766;background:#3ddc970d}',
    '.cw-av{position:relative;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:12.5px;cursor:pointer;background:#3ddc972e;color:#b8c1ff}.cw-av.dk{background:#ffc65c2e;color:#ffc65c}.cw-av i{position:absolute;right:-7px;bottom:-5px;font-style:normal;font-size:8.5px;font-weight:900;border-radius:5px;padding:1px 4px;background:#3b4bd6;color:#fff}.cw-av i.dk{background:#e2552d}.cw-av i.tvl{background:#ff8a1f}',
    '.cw-main{min-width:0;display:grid;gap:4px}.cw-name{font-weight:800;font-size:13px;letter-spacing:.2px;line-height:1.3;cursor:pointer;word-break:break-word}.cw-ci{display:inline-block;font-size:9.5px;font-weight:800;color:#3ddc97;background:#3ddc971f;border-radius:20px;padding:1px 6px;vertical-align:1px}.cw-ci.late{color:#ff9f43;background:#ff9f431f}.cw-you{display:inline-block;font-size:9.5px;font-weight:800;color:#c9f27a;background:#c9f27a1f;border-radius:20px;padding:1px 6px;vertical-align:1px}',
    '.cw-tags{display:flex;flex-wrap:wrap;align-items:center;gap:5px}.cw-rank{font-size:10.5px;font-weight:700;color:#9cb2ff;background:#3ddc971c;border-radius:6px;padding:2px 6px}.cw-rank.dk{color:#ffb35c;background:#ffc65c1c}.cw-base{font-size:10.5px;font-weight:700;color:#c7cfdb;background:#ffffff10;border-radius:6px;padding:2px 6px}',
    '.cw-prn{background:#ffffff0d;border:1px solid #ffffff18;border-radius:6px;padding:1px 6px;color:#fff;font:inherit;font-size:11.5px;cursor:pointer}.cw-prn small{color:#8a96a8;font-weight:700;font-size:9px}.cw-prn b{font-weight:800;letter-spacing:.3px}.cw-sen{font-size:10.5px;color:#e8a66a;font-weight:600}',
    '.cw-side{display:flex;flex-direction:column;gap:5px}.cw-btn{position:relative;width:28px;height:28px;border-radius:50%;border:0;font-size:13px;cursor:pointer;background:#4c8dff22;color:#7fb0ff}.cw-btn.hist{background:#ff5c8a1c;color:#ff7aa0}.cw-btn i{position:absolute;top:-5px;right:-5px;font-style:normal;background:#e8264f;color:#fff;font-size:8.5px;font-weight:800;border-radius:9px;min-width:14px;height:14px;display:grid;place-items:center;padding:0 4px}',
    '.diag-btn{margin-top:8px;font-size:12px;opacity:.75}.diag-ta{width:100%;min-height:320px;font:11px/1.4 ui-monospace,Menlo,monospace;background:#000;color:#cfe;border:1px solid #ffffff22;border-radius:10px;padding:8px;direction:ltr}',
    '.t-late,.fd-times div:first-child b.t-late,.fd-times .fd-r b.t-late{color:#ff7a59!important}.fd-times .t-old{font-size:13px}.t-old{display:block;font-size:11px;color:#8a96a8;font-weight:600}.nd-r .t-old{text-align:end}.t-tag{display:inline-block;margin-inline-start:6px;font-size:10px;font-weight:800;border-radius:20px;padding:2px 8px;vertical-align:1px}.t-tag.late{background:#ff6a3d;color:#fff}.t-tag.early{background:#3ddc9733;color:#3ddc97}',
    '.cw-card.cob{border:1.5px solid #c58bff;background:linear-gradient(135deg,#7b3fe42b,#ff8bd61a);box-shadow:0 0 0 3px #b06bff14}.cw-card.cob .cw-av{background:#b06bff33;color:#e2c6ff}.cw-card.cob .cw-av i{background:#9b4dff}.cw-card.cob .cw-rank{color:#e2c6ff;background:#9b4dff33}',
    '.cw-obs-h{display:flex;align-items:center;gap:7px;margin:12px 2px 2px;font-weight:800;font-size:13px;color:#d6a8ff}.cw-obs-h i{font-style:normal;background:#9b4dff44;border-radius:50%;min-width:20px;height:20px;display:grid;place-items:center;font-size:10.5px;color:#fff}.cw-obs-h small{margin-inline-start:auto;color:#b98ce8;font-weight:700;font-size:11px}.cob-chip{border-color:#c58bff!important;color:#e2c6ff}',
    'html,body{overflow-x:clip;max-width:100%}#dialog{overflow-x:hidden}#dialog .modal{max-width:100%;overflow-x:hidden}#dialog .row{min-width:0}#dialog .row>b,#dialog .row>span{min-width:0;overflow-wrap:anywhere}#dialog .row>b{text-align:end}#dialog .btn{white-space:normal;min-width:0}#dialog .grid2>*{min-width:0}',
    '.es-mfa{display:grid;gap:6px;justify-items:center;text-align:center;border:1px solid #3ddc9755;border-radius:14px;padding:14px;margin-top:8px;background:#3ddc970f}.es-num{font-size:44px;font-weight:900;letter-spacing:4px;color:#3ddc97;line-height:1}',
    'input,select,textarea{font-size:16px!important}#dialog input,#dialog select{max-width:100%;box-sizing:border-box;width:100%}#dialog .row input{width:auto}#onboard input{max-width:100%;box-sizing:border-box}',
    '.ld-card{gap:10px}.ld-card h3{white-space:nowrap;margin:0}.ld-free{font-weight:800;color:#3ddc97;font-size:13px}.ld-free.full{color:#ff7a59}.ld-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ld-c{border:1px solid #ffffff14;border-radius:12px;padding:10px;display:grid;gap:6px;background:#ffffff06}.ld-c b{font-size:22px;color:#3ddc97}.ld-c b.ld-full{color:#ff7a59}.ld-bar{height:5px;border-radius:5px;background:#ffffff14;overflow:hidden}.ld-bar i{display:block;height:100%;background:#3ddc97}.ld-bar i.hi{background:#ffc65c}.ld-bar i.over{background:#ff6a3d}.ld-n{color:#9aa6b8}.ld-n b{font-size:13px!important;color:#e8eef7!important}',
    '.nav{left:0!important;right:0!important;margin:0 auto!important;transform:none!important;-webkit-transform:none!important;will-change:auto!important}',
    '.swipe-hint{position:fixed;left:6px;top:50%;z-index:9999;width:38px;height:38px;border-radius:50%;background:#3ddc9733;color:#3ddc97;display:grid;place-items:center;font-size:28px;font-weight:700;pointer-events:none;transform:translateY(-50%)}',
    '.ci-ok{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:50%;background:#3ddc97;color:#04120b;font-style:normal;font-size:10px;font-weight:900;margin-inline-end:7px;vertical-align:1px}.ci-ok.ci-late{background:#ff9f43;color:#1a0d00}.ci-late-sum{margin-inline-start:auto;color:#ffb46b;display:inline-flex;align-items:center}.ci-sum{display:flex;align-items:center;gap:4px;background:#3ddc9712;border:1px solid #3ddc9744;color:#7ff0bd;border-radius:11px;padding:8px 11px;font-size:13px;font-weight:700}',
    '.crew-row.tvl{opacity:.75}.crew-row.tvl .rk{background:#ff8a3d22!important;color:#ff9f5a!important}h3.pos-h{color:#ff9f5a!important}.crew-row.me .nm{color:#3ddc97}',
    '.crew-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:10px;padding:11px 2px;font-size:14px;direction:ltr}.crew-row>span[style]{display:none}.crew-row .rk{font-size:12px;font-weight:800;color:var(--mint);background:#3ddc971a;border-radius:7px;padding:3px 0;text-align:center;min-width:0}.crew-row .nm{font-weight:600;font-size:13.5px;letter-spacing:.2px;white-space:normal;overflow:visible;line-height:1.3}.crew-row .bs{display:none}',
    '.pid{font-family:inherit;font-weight:900;font-size:15px;color:#fff;text-decoration:none;font-variant-numeric:tabular-nums;letter-spacing:.3px;background:#ffffff0f;border:1px solid var(--line);border-radius:8px;padding:4px 8px;cursor:pointer}.pid:active{background:#1f8f5544}.ghost-btn{padding:4px 9px;font-size:11.5px}',
    '#modalBody h3{margin-top:6px;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:var(--muted)}',
    '#minitoast{position:fixed;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translate(-50%,20px);background:#1f8f55;color:#fff;font-weight:700;font-size:14px;padding:9px 16px;border-radius:999px;opacity:0;pointer-events:none;transition:.2s;z-index:2147483001;direction:ltr;white-space:nowrap;box-shadow:0 6px 20px #0008}#minitoast.on{opacity:1;transform:translate(-50%,0)}'
  ].join('');
  document.head.appendChild(st);

  /* ================= First-open sign-in (Crew Access) ================= */
  const ob = document.createElement('div'); ob.id = 'onboard'; ob.hidden = true; document.body.appendChild(ob);
  function showOnboard() {
    if (!window.P || P.token || sessionStorage.getItem('sama-ob-skip')) return;
    // a saved login is being used to sign in silently; only ask if that fails
    if (window.samaHasCred && window.samaHasCred() && window.samaRelogin && !showOnboard._tried) { showOnboard._tried = true; window.samaRelogin().then(ok => { if (!ok) showOnboard(); }); return; }
    ob.innerHTML = '<div class="ob-in"><img src="icon-192.png" alt=""><h1>' + T('Welcome to Sama', 'أهلًا بك في سما') + '</h1><p>' + T('Sign in with your Crew Access (CAE) account to load your roster, crew lists and alerts.', 'سجّل دخولك بحساب Crew Access (CAE) عشان نجيب جدولك والطاقم والتنبيهات.') + '</p>' +
      '<form id="obform" autocomplete="on" onsubmit="obLogin(event)"><input name="username" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="' + T('Crew Access username', 'اسم المستخدم') + '" required maxlength="100">' +
      '<input name="password" type="password" autocomplete="current-password" placeholder="' + T('Password', 'كلمة المرور') + '" required maxlength="200">' +
      '<label class="ob-ok"><input type="checkbox" required> <span>' + T('I agree Sama keeps my login encrypted (on this phone and its server) so I stay signed in and my roster syncs.', 'أوافق إن سما تحفظ بيانات دخولي مشفّرة في سيرفرها لمزامنة جدولي.') + '</span></label>' +
      '<div id="oberr" class="ob-err" hidden></div><button class="btn primary" type="submit">' + T('Sign in & load my roster', 'دخول وجلب جدولي') + '</button></form>' +
      '<small>' + T('Your phone can save this login in iCloud Keychain and fill it with Face ID. Sama is independent and not affiliated with Saudia or CAE.', 'جوالك يقدر يحفظ بيانات الدخول في Keychain ويعبيها بـ Face ID. سما تطبيق مستقل وغير تابع للسعودية أو CAE.') + '</small>' +
      '<button class="ob-skip" onclick="obSkip()">' + T('Not now', 'لاحقًا') + '</button></div>';
    ob.hidden = false; document.documentElement.classList.add('ob-open');
  }
  window.obSkip = function () { try { sessionStorage.setItem('sama-ob-skip', '1'); } catch (e) {} ob.hidden = true; document.documentElement.classList.remove('ob-open'); };
  window.obLogin = async function (e) {
    e.preventDefault(); const err = document.getElementById('oberr'); err.hidden = true;
    try { await window.portalLogin(e); } catch (x) {}
    if (P.token) {
      ob.hidden = true; document.documentElement.classList.remove('ob-open');
      try { closeModal(); } catch (x) {}
      miniToast(T('Signed in ✓ roster loaded', 'تم الدخول ✓ وجلب الجدول'));
      if (!(window.SL && SL.on)) setTimeout(() => openLock(T('Protect Sama with a PIN and Face ID.', 'احمِ سما برمز و Face ID.')), 600);
    } else {
      const b = e.target.querySelector('button[type=submit]'); b.disabled = false; b.textContent = T('Sign in & load my roster', 'دخول وجلب جدولي');
      err.textContent = T('Could not sign in. Check your username and password, then try again.', 'تعذر الدخول. تأكد من اسم المستخدم وكلمة المرور وحاول مرة ثانية.'); err.hidden = false;
    }
  };
  const obCss = document.createElement('style');
  obCss.textContent = '#onboard{position:fixed;inset:0;z-index:2147482000;background:#02040acc;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);overflow-y:auto;display:flex;align-items:center;justify-content:center;padding:calc(20px + env(safe-area-inset-top)) 16px calc(20px + env(safe-area-inset-bottom))}.ob-in{background:linear-gradient(160deg,#13284a 0%,#0b111b 55%);border:1px solid #244672;border-radius:26px;padding:24px 20px;box-shadow:0 24px 60px #000a,0 0 0 1px #ffffff08 inset;animation:obUp .35s ease}@keyframes obUp{from{opacity:0;transform:translateY(24px) scale(.97)}to{opacity:1;transform:none}}#onboard[hidden]{display:none}html.ob-open body{overflow:hidden}' +
    '.ob-in{width:100%;max-width:400px;display:grid;gap:12px;text-align:center}.ob-in img{width:60px;height:60px;border-radius:16px;margin:auto}.ob-in h1{margin:2px 0 0;font-size:24px}.ob-in p{margin:0;color:#8794a8}.ob-in form{display:grid;gap:10px;text-align:start;margin-top:8px}.ob-in input[name]{font-size:16px;padding:14px;border-radius:14px}' +
    '.ob-ok{display:flex;gap:9px;align-items:flex-start;font-size:12.5px;color:#aab6c8}.ob-ok input{margin-top:3px}.ob-err{background:#ff6b8118;border:1px solid #ff6b8155;color:#ff9fb0;border-radius:11px;padding:9px 11px;font-size:13px}.ob-in small{color:#6f7d92;font-size:11.5px}.ob-skip{background:none;border:0;color:#8794a8;font:inherit;font-size:14px;padding:8px;text-decoration:underline}';
  document.head.appendChild(obCss);
  setTimeout(showOnboard, 300);
  setInterval(() => { if (window.P && P.token && !ob.hidden) { ob.hidden = true; document.documentElement.classList.remove('ob-open'); } }, 1000);
  window.showOnboard = showOnboard;

  try { if (typeof render === 'function') render(); } catch (e) {}
  /* Trip rest and duty line with CCOM reference (rules live in ccom-rules.js, local only) */
  window.ccomTripLine = function (P, nd, lastLeg, first) {
    const C = window.CCOM; if (!C || !P || !P.length) return '';
    const home = S.prefs.base || 'JED', station = lastLeg.dest, az = tz(station);
    const aug = P.some(x => x.crewMode === 'Augmented');
    // Shift a scheduled time to the estimated/actual one (portal gives HH:MM in local time)
    const toMin = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
    const shift = (ms, z, est) => { const sm = toMin(hhmm(ms, z)), em = toMin(est); if (sm == null || em == null) return ms; let df = em - sm; if (df > 720) df -= 1440; if (df < -720) df += 1440; return ms + df * 60000; };
    const blockIn = shift(end(lastLeg), az, lastLeg.eta);
    const minR = C.minRest(station, home);
    const legalAt = blockIn + minR.h * 36e5;
    const now = Date.now(), leftH = (legalAt - now) / 36e5;
    const dpH = (blockIn - first.from) / 36e5, dl = C.dutyLimit(aug, P.length), over = dpH - dl.h;
    let out = '<div class="ccom-line small">' + T('Legal rest from ', 'الراحة القانونية من ') + '<b>' + hhmm(legalAt, az) + '</b>' + (leftH > 0 ? ' · ' + T('in ', 'بعد ') + dur(leftH * 36e5) : ' · ' + T('done', 'اكتملت')) + ' <span class="ccom-ref">' + esc(minR.ref) + ' · ' + minR.h + 'h</span></div>';
    if (nd) {
      const outAt = shift(departure(nd), tz(nd.origin), nd.etd), restH = (outAt - blockIn) / 36e5;
      const ok = restH >= minR.h;
      out += '<div class="ccom-line small ' + (ok ? 'ok' : 'bad') + '">' + (ok ? T('Next duty: rest met', 'المناوبة الجاية: الراحة مكتملة') : T('Next duty: short by ', 'المناوبة الجاية: ناقص ') + dur((minR.h - restH) * 36e5)) + ' · ' + T('rest ', 'الراحة ') + dur(restH * 36e5) + '</div>';
    }
    out += '<div class="ccom-line small ' + (over <= 0 && dl.segOk !== false ? 'ok' : 'bad') + '">' + T('Duty ', 'الدوام ') + dpH.toFixed(1) + 'h · ' + T('limit ', 'الحد ') + dl.h + 'h' + (over > 0 ? ' · ' + T('over by ', 'تجاوز ') + over.toFixed(1) + 'h' : '') + ' <span class="ccom-ref">' + esc(dl.ref) + '</span></div>';
    return out;
  };

})();

  (function () { const _rnd = window.render; window.render = function () { _rnd.apply(this, arguments); try { if (tab !== 'more') return; document.querySelectorAll('#main .tile').forEach(t => { const oc = t.getAttribute('onclick') || ''; if (/openAnnounce|openDirectory/.test(oc) && !t.querySelector('.nb')) { const b = t.querySelector('b'); if (b) b.insertAdjacentHTML('beforeend', '<em class="nb">NEW</em>'); } }); } catch (e) {} }; })();

/* Home widgets (prayer and currency), merged here so they load with ui.js */
/* Home widgets: prayer (next prayer + live qibla needle) and currency (SAR to the overnight station). */
(function () {
  'use strict';
  const MAKKAH = { lat: 21.4225, lng: 39.8262 };
  const BASE_FALLBACK = { lat: 21.4858, lng: 39.1925, label: 'Jeddah (default)' };
  const PRAYERS = [['Fajr', 'Fajr'], ['Dhuhr', 'Dhuhr'], ['Asr', 'Asr'], ['Maghrib', 'Maghrib'], ['Isha', 'Isha']];
  const KSA_CUR = 'SAR';

  const I = {
    moon: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    exchange: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    passport: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="3.2"/><path d="M9 17h6"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>'
  };
  const needleSvg = (q) => '<svg class="wg-compass" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" class="wg-ring"/><text x="24" y="9" class="wg-n">N</text><g class="wg-needle" data-q="' + q.toFixed(1) + '" style="transform-origin:24px 24px;transform:rotate(' + q.toFixed(1) + 'deg)"><path d="M24 7 L30 25 L24 22 L18 25 Z" class="wg-arrow"/><circle cx="24" cy="24" r="2.2" class="wg-hub"/></g></svg>';

  // Kaaba drawn as an icon (black cube, gold kiswa band, door)
  const KAABA_SVG = '<svg class="wg-kaaba" viewBox="0 0 120 110" aria-label="Kaaba" role="img">' +
    '<polygon points="22,34 60,12 98,34 60,56" fill="#2b3442"/>' +
    '<polygon points="22,34 60,56 60,104 22,82" fill="#0b0f14" stroke="#2b3442" stroke-width="1.5"/>' +
    '<polygon points="60,56 98,34 98,82 60,104" fill="#12171f" stroke="#2b3442" stroke-width="1.5"/>' +
    '<polygon points="22,58 60,80 60,88 22,66" fill="#c9a24a"/>' +
    '<polygon points="60,80 98,58 98,66 60,88" fill="#b8913c"/>' +
    '<polygon points="34,73 46,80 46,96 34,89" fill="#c9a24a"/>' +
    '</svg>';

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
    return { k: 'Fajr', ar: 'Fajr', dayAfter: true, time: times.Fajr };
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
  let qAligned = false;
  function updateNeedles() {
    let aligned = false;
    document.querySelectorAll('.wg-needle').forEach(n => {
      const q = +n.dataset.q, a = heading == null ? q : (q - heading + 360) % 360;
      n.style.transform = 'rotate(' + a.toFixed(1) + 'deg)';
      if (heading != null && (a <= 4 || a >= 356)) aligned = true;
    });
    // Facing the qibla: one short buzz on entering the direction, and the needle turns green
    if (aligned && !qAligned) { try { if (navigator.vibrate) navigator.vibrate([60, 80, 60]); } catch (e) {} }
    qAligned = aligned;
    document.body.classList.toggle('qibla-on', aligned);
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
        const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { btn.textContent = 'Compass denied'; return; }
      }
      window.addEventListener('deviceorientationabsolute', onOrient, true);
      window.addEventListener('deviceorientation', onOrient, true);
      btn.textContent = 'Compass on';
    } catch (e) { btn.textContent = 'Compass unavailable'; }
  };

  function tile(cls, icon, label, big, sub, action, extra) {
    return '<div role="button" tabindex="0" class="wg-tile ' + cls + '" onclick="' + action + '">' +
      '<span class="wg-badge">' + icon + '</span>' +
      '<small class="wg-label">' + label + '</small>' +
      (extra || '') +
      '<b class="wg-big">' + big + '</b>' +
      '<span class="wg-sub">' + sub + '</span></div>';
  }

  async function prayerTile(l) {
    try {
      const times = await getTimes(l), np = nextPrayer(times), q = qiblaDeg(l.lat, l.lng);
      return tile('wg-pray', I.moon, np.dayAfter ? 'Fajr tomorrow' : 'Next prayer', np.ar + ' · ' + np.time, 'Qibla ' + Math.round(q) + '°', 'openPrayerDetail()', needleSvg(q));
    } catch (e) { return tile('wg-pray', I.moon, 'Prayer', 'Failed to load', 'Check connection', 'openPrayerDetail()', ''); }
  }
  // Currency code → country (for flags). EUR shows the EU flag.
  const CUR_CC = { AED:'AE',AFN:'AF',AZN:'AZ',BAM:'BA',BDT:'BD',BHD:'BH',CAD:'CA',CHF:'CH',CNY:'CN',DZD:'DZ',EGP:'EG',ETB:'ET',EUR:'EU',GBP:'GB',GEL:'GE',IDR:'ID',INR:'IN',JOD:'JO',JPY:'JP',KES:'KE',KRW:'KR',KWD:'KW',KZT:'KZ',LBP:'LB',LKR:'LK',MAD:'MA',MVR:'MV',MYR:'MY',NGN:'NG',NPR:'NP',OMR:'OM',PHP:'PH',PKR:'PK',QAR:'QA',SAR:'SA',SDG:'SD',SGD:'SG',THB:'TH',TND:'TN',TRY:'TR',USD:'US',UZS:'UZ',XOF:'SN',ZAR:'ZA',ARS:'AR',BRL:'BR',MXN:'MX',CLP:'CL',COP:'CO',PEN:'PE',RUB:'RU',UAH:'UA',PLN:'PL',CZK:'CZ',HUF:'HU',RON:'RO',BGN:'BG',SEK:'SE',NOK:'NO',DKK:'DK',ISK:'IS',NZD:'NZ',AUD:'AU',HKD:'HK',TWD:'TW',VND:'VN',BND:'BN',KHR:'KH',LAK:'LA',MMK:'MM',ILS:'IL',IQD:'IQ',IRR:'IR',SYP:'SY',YER:'YE',LYD:'LY',MRU:'MR',MUR:'MU',SCR:'SC',TZS:'TZ',UGX:'UG',RWF:'RW',GHS:'GH',XAF:'CM',MZN:'MZ',AOA:'AO',ZMW:'ZM',BWP:'BW',NAD:'NA',MWK:'MW',KGS:'KG',TJS:'TJ',TMT:'TM',AMD:'AM',BYN:'BY',MDL:'MD',ALL:'AL',MKD:'MK',RSD:'RS',GTQ:'GT',HNL:'HN',NIO:'NI',CRC:'CR',PAB:'PA',DOP:'DO',JMD:'JM',TTD:'TT',BSD:'BS',UYU:'UY',PYG:'PY',BOB:'BO',VES:'VE',FJD:'FJ',PGK:'PG',MOP:'MO',BIF:'BI',DJF:'DJ',ERN:'ER',SOS:'SO',KMF:'KM',GMD:'GM',SLE:'SL',LRD:'LR',GNF:'GN',XPF:'PF',CVE:'CV',STN:'ST',MGA:'MG',BTN:'BT',MNT:'MN',KPW:'KP',CUP:'CU',HTG:'HT',ANG:'CW',AWG:'AW',XCD:'AG',KZT:'KZ' };
  const flagOf = c => { const cc = CUR_CC[c]; if (!cc) return '🏳️'; return String.fromCodePoint(...[...cc].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65)); };
  async function currencyTile() {
    try {
      const st = targetStation(), stn = (window.STN || {})[st] || [];
      const cur = stn[2];
      if (!cur || st === 'JED' || cur === KSA_CUR) return '';
      const rates = await getRates(), rate = rates[cur];
      return tile('wg-cur', I.exchange, stn[0] || st, '1 SAR = ' + (rate ? rate.toFixed(2) : '—') + ' ' + cur, flagOf('SAR') + ' → ' + flagOf(cur) + ' · tap to convert', 'openCurrencyDetail()', '');
    } catch (e) { return tile('wg-cur', I.exchange, 'Currency', 'Failed to load', 'Check connection', 'openCurrencyDetail()', ''); }
  }

  window.openPrayerDetail = async function () {
    const l = await getLoc();
    try {
      const times = await getTimes(l), np = nextPrayer(times), q = qiblaDeg(l.lat, l.lng), km = Math.round(kmToMakkah(l.lat, l.lng));
      const rows = PRAYERS.map(([k, ar]) => '<div class="wg-row' + (np.k === k ? ' on' : '') + '"><span>' + ar + '</span><b>' + times[k] + '</b></div>').join('');
      modal('Prayer & Qibla',
        '<div class="wg-detail">' +
          '<div class="wg-hero wg-hero-col">' + KAABA_SVG + needleSvg(q).replace('class="wg-compass"', 'class="wg-compass wg-compass-lg"') + '</div>' +
          '<div class="wg-next"><small class="wg-label">' + (np.dayAfter ? 'Fajr tomorrow' : 'Next prayer') + '</small><b>' + np.ar + '</b><span class="wg-big">' + np.time + '</span></div>' +
          '<div class="wg-list">' + rows + '</div>' +
          '<button class="wg-btn" onclick="enableCompass(this)">Enable compass (needle turns with the device)</button>' +
          '<small class="muted">Location: ' + l.lat.toFixed(3) + ', ' + l.lng.toFixed(3) + (l.src === 'gps' ? ' · GPS' : ' · Jeddah by default') + '</small>' +
          '<small class="muted">Prayer times from aladhan.com, Umm al-Qura method. Compare with official times.</small>' +
        '</div>');
      updateNeedles();
    } catch (e) { modal('Prayer & Qibla', '<div class="notice">Could not load prayer times. Check your connection.</div>'); }
  };
  window.openCurrencyDetail = async function () {
    const st = targetStation(), stn = (window.STN || {})[st] || [];
    const layCur = stn[2];
    if (!layCur || layCur === KSA_CUR) return modal('Currency', '<div class="notice">No conversion needed at this station.</div>');
    try {
      const rates = await getRates();
      if (!rates[layCur]) throw new Error('no rate');
      let dn = null; try { dn = new Intl.DisplayNames(['en'], { type: 'currency' }); } catch (e) {}
      const nameOf = c => { try { return (dn && dn.of(c)) || c; } catch (e) { return c; } };
      const COMMON = ['USD', 'EUR', 'GBP', 'TRY', 'EGP', 'INR', 'PKR', 'AED', 'THB', 'MYR', 'IDR', 'PHP', 'JPY', 'CNY'];
      // Overnight currency first, then common ones for crew, then every other currency A-Z.
      const order = [layCur].concat(COMMON, Object.keys(rates).sort()).filter((c, i, arr) => arr.indexOf(c) === i && c !== 'SAR' && rates[c]);
      // rev false: SAR to currency. rev true: currency to SAR. Swap keeps the same money and flips the direction.
      const s = { cur: layCur, rev: false, amt: 100, turn: 0, open: false, q: '' };
      const rate = () => rates[s.cur];
      const outOf = () => (s.rev ? s.amt / rate() : s.amt * rate());
      const listHTML = () => {
        const q = s.q.trim().toLowerCase();
        const items = order.filter(c => !q || c.toLowerCase().includes(q) || nameOf(c).toLowerCase().includes(q));
        if (!items.length) return '<div class="muted small">No match</div>';
        return items.map(c => '<button class="wg-cp' + (c === s.cur ? ' on' : '') + '" data-c="' + c + '">' + flagOf(c) + ' <b>' + c + '</b> <small>' + esc(nameOf(c)) + '</small>' + (c === layCur ? ' <i>Overnight</i>' : '') + '</button>').join('');
      };
      const paint = () => {
        const body = document.getElementById('wgFxBody'); if (!body) return;
        const cur = s.cur, rt = rate();
        const from = s.rev ? cur : 'SAR', to = s.rev ? 'SAR' : cur;
        const unit = s.rev ? 1 / rt : rt;
        body.innerHTML =
          '<div class="wg-next"><small class="wg-label">' + (cur === layCur ? esc(stn[0] || st) + ' · Overnight' : 'Other currency') + '</small></div>' +
          '<button class="wg-selcur" id="wgSel">' + flagOf(cur) + ' <b>' + cur + '</b> <small>' + esc(nameOf(cur)) + '</small><span>' + (s.open ? '▴' : '▾') + '</span></button>' +
          (s.open ? '<input id="wgQ" class="wg-q" type="search" placeholder="Search currency" value="' + esc(s.q) + '"><div class="wg-cpl" id="wgList">' + listHTML() + '</div>' : '') +
          '<div class="wg-pair">' +
            '<div class="wg-cc"><span class="wg-flag">' + flagOf(from) + '</span><small>' + from + '</small></div>' +
            '<button class="wg-swap" id="wgSwap" aria-label="Swap" style="transform:rotate(' + s.turn + 'deg)">⇄</button>' +
            '<div class="wg-cc"><span class="wg-flag">' + flagOf(to) + '</span><small>' + to + '</small></div>' +
          '</div>' +
          '<div class="wg-chips">' + [100, 500, 1000].map(v => '<button class="wg-chip" data-v="' + v + '">' + v + ' ' + from + '</button>').join('') + '</div>' +
          '<label class="wg-input"><input id="wgAmt" type="number" inputmode="decimal" min="0" value="' + s.amt + '"><span>' + from + '</span></label>' +
          '<div class="wg-out"><span>=</span><b id="wgOut">' + outOf().toFixed(2) + '</b><span>' + to + '</span></div>' +
          '<small class="muted">1 ' + from + ' = ' + unit.toFixed(2) + ' ' + to + ' · Rates from open.er-api.com. Approximate, not bank rates.</small>';
        document.getElementById('wgSel').onclick = () => { s.open = !s.open; s.q = ''; paint(); };
        if (s.open) {
          const q = document.getElementById('wgQ');
          q.oninput = () => { s.q = q.value; document.getElementById('wgList').innerHTML = listHTML(); wireList(); };
          wireList();
        }
        document.getElementById('wgAmt').oninput = e => { s.amt = +e.target.value || 0; document.getElementById('wgOut').textContent = outOf().toFixed(2); };
        body.querySelectorAll('.wg-chip').forEach(b => b.onclick = () => { s.amt = +b.dataset.v; paint(); });
        document.getElementById('wgSwap').onclick = () => { s.amt = Math.round(outOf() * 100) / 100; s.rev = !s.rev; s.turn += 180; paint(); };
      };
      const wireList = () => document.querySelectorAll('#wgList .wg-cp').forEach(b => b.onclick = () => { s.cur = b.dataset.c; s.open = false; s.q = ''; paint(); });
      modal('Currency converter', '<div class="wg-detail" id="wgFxBody"></div>');
      setTimeout(paint, 0);
    } catch (e) { modal('Currency converter', '<div class="notice">Could not load exchange rates.</div>'); }
  };

  /* ================= Crew passport ================= */
  // Airport code → ISO country (geography only)
  const COUNTRY_OF = {JED:'SA',RUH:'SA',DMM:'SA',MED:'SA',ELQ:'SA',TIF:'SA',GIZ:'SA',AHB:'SA',TUU:'SA',YNB:'SA',ABT:'SA',HAS:'SA',EAM:'SA',AJF:'SA',BHH:'SA',DWD:'SA',RAE:'SA',URY:'SA',TUI:'SA',ULH:'SA',AQI:'SA',HOF:'SA',RSI:'SA',NUM:'SA',EJH:'SA',
    CAI:'EG',HBE:'EG',SSH:'EG',HRG:'EG',LXR:'EG',SPX:'EG',IST:'TR',SAW:'TR',ESB:'TR',ADB:'TR',AYT:'TR',TZX:'TR',DXB:'AE',AUH:'AE',DOH:'QA',BAH:'BH',KWI:'KW',MCT:'OM',AMM:'JO',BEY:'LB',CMN:'MA',RBA:'MA',
    ATH:'GR',FRA:'DE',MUC:'DE',CDG:'FR',NCE:'FR',FCO:'IT',MXP:'IT',MAD:'ES',BCN:'ES',VIE:'AT',DKR:'SN',LHR:'GB',MAN:'GB',GVA:'CH',ZRH:'CH',SJJ:'BA',
    DEL:'IN',BOM:'IN',HYD:'IN',BLR:'IN',MAA:'IN',COK:'IN',CCJ:'IN',TRV:'IN',LKO:'IN',AMD:'IN',CCU:'IN',KHI:'PK',ISB:'PK',LHE:'PK',PEW:'PK',MUX:'PK',SKT:'PK',DAC:'BD',CMB:'LK',MLE:'MV',KTM:'NP',KBL:'AF',
    KUL:'MY',CGK:'ID',BKK:'TH',HKT:'TH',MNL:'PH',SIN:'SG',CAN:'CN',PEK:'CN',PVG:'CN',NRT:'JP',ICN:'KR',TUN:'TN',ALG:'DZ',ADD:'ET',NBO:'KE',JNB:'ZA',KRT:'SD',PZU:'SD',LOS:'NG',KAN:'NG',
    JFK:'US',IAD:'US',LAX:'US',YYZ:'CA',TAS:'UZ',ALA:'KZ',GYD:'AZ',TBS:'GE' };
  const isoFlag = cc => (cc && cc.length === 2) ? String.fromCodePoint(...[...cc].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65)) : '🏳️';
  const coordsOf = () => window.AP_COORDS || {};
  const hav = (a, b) => { const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]); const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(x)); };
  let regionNames = null; try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  const countryName = cc => { try { return (regionNames && regionNames.of(cc)) || cc; } catch (e) { return cc; } };

  // Everything from completed flights in the roster
  function passportData() {
    const AP = coordsOf(), today0 = today();
    const flights = (S.duties || []).filter(d => isFlight(d) && d.date && d.date < today0 && d.origin && d.dest);
    const codes = {}, countries = {}, landings = {}, routes = {}, touched = new Set();
    let km = 0, missing = 0, mins = 0;
    flights.forEach(d => {
      mins += d.minutes || 0;
      [d.origin, d.dest].forEach(c => { codes[c] = (codes[c] || 0) + 1; touched.add(c); });
      const cc = COUNTRY_OF[d.dest]; if (cc) landings[cc] = (landings[cc] || 0) + 1;
      const key = d.origin + '-' + d.dest; routes[key] = { o: d.origin, t: d.dest, n: (routes[key] ? routes[key].n : 0) + 1 };
      const a = AP[d.origin], b = AP[d.dest];
      if (a && b) km += hav(a, b); else missing++;
    });
    touched.forEach(c => { const cc = COUNTRY_OF[c]; if (cc) countries[cc] = (countries[cc] || 0) + 1; });
    const nights = (S.duties || []).filter(d => d.type === 'LAY' && d.date && d.date < today0).reduce((s, d) => s + (d.nights || 0), 0);
    return { flights: flights.length, codes, landings, countries, routes, km: Math.round(km), missing, mins, nights, touched: [...touched] };
  }

  let leafletP = null;
  function loadLeaflet() {
    if (leafletP) return leafletP;
    leafletP = new Promise((res, rej) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
      const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
      // Leaflet takes the global L, which the app already uses: noConflict gives it back
      sc.onload = () => { try { res(window.L.noConflict()); } catch (e) { rej(e); } };
      sc.onerror = () => rej(new Error('leaflet'));
      document.head.appendChild(sc);
    });
    return leafletP;
  }
  async function drawPassportMap(el, pp) {
    const LF = await loadLeaflet(), AP = coordsOf();
    const map = LF.map(el, { zoomControl: false, attributionControl: true, worldCopyJump: true });
    LF.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 6, attribution: '&copy; OpenStreetMap &copy; CARTO' }).addTo(map);
    Object.values(pp.routes).forEach(r => { const a = AP[r.o], b = AP[r.t]; if (a && b) LF.polyline([a, b], { color: '#3ddc97', weight: 1.2 + Math.min(r.n, 6) * 0.4, opacity: 0.75 }).addTo(map); });
    const pts = [];
    pp.touched.forEach(c => { const p = AP[c]; if (!p) return; pts.push(p); LF.circleMarker(p, { radius: 4, color: '#ffc857', fillColor: '#ffc857', fillOpacity: 1, weight: 0 }).bindTooltip(c).addTo(map); });
    if (pts.length) map.fitBounds(pts, { padding: [20, 20] }); else map.setView([24, 45], 3);
    setTimeout(() => map.invalidateSize(), 150);
  }

  function passTile(pp) {
    return tile('wg-pass wg-full', I.passport, 'Crew passport', Object.keys(pp.countries).length + ' countries', pp.touched.length + ' airports · ' + pp.km.toLocaleString('en') + ' km', 'openPassport()', '');
  }
  window.openPassport = function () {
    const pp = passportData();
    const stat = (v, l) => '<div class="pp-stat"><b>' + v + '</b><small>' + l + '</small></div>';
    const cRows = Object.entries(pp.landings).sort((a, b) => b[1] - a[1]);
    const cMax = cRows[0] ? cRows[0][1] : 1;
    const countryRows = Object.keys(pp.countries).map(cc => [cc, pp.landings[cc] || 0]).sort((a, b) => b[1] - a[1] || countryName(a[0]).localeCompare(countryName(b[0])));
    const crow = ([cc, n]) => '<div class="pp-row"><span class="pp-flag">' + isoFlag(cc) + '</span><span>' + esc(countryName(cc)) + '</span><div class="pp-bar"><i style="width:' + Math.max(6, Math.round(n / cMax * 100)) + '%"></i></div><b>' + n + '</b></div>';
    const airRows = pp.touched.map(c => [c, pp.codes[c] || 0]).sort((a, b) => b[1] - a[1]);
    const aMax = airRows[0] ? airRows[0][1] : 1;
    const arow = ([c, n]) => { const stn = (window.STN || {})[c] || [c]; return '<div class="pp-row"><span class="pp-flag">' + isoFlag(COUNTRY_OF[c]) + '</span><span><b class="ltr">' + esc(c) + '</b> <small class="muted">' + esc(stn[0]) + '</small></span><div class="pp-bar"><i style="width:' + Math.max(6, Math.round(n / aMax * 100)) + '%"></i></div><b>' + n + '</b></div>'; };
    const empty = '<div class="empty">Completed flights from your roster appear here.</div>';
    modal('Crew passport',
      '<div class="pp-grid">' +
        stat(Object.keys(pp.countries).length, 'Countries') + stat(pp.touched.length, 'Airports') + stat(pp.flights, 'Flights') +
        stat(pp.km.toLocaleString('en'), 'km flown') + stat(Math.floor(pp.mins / 60) + 'h', 'Block') + stat(pp.nights, 'Layover nights') +
      '</div>' +
      (pp.flights ? '<div id="ppMap" class="pp-map"></div>' : '') +
      (pp.flights ? '<div class="card stack"><h3>Most visited countries</h3>' + (countryRows.length ? countryRows.sort((a, b) => (pp.landings[b[0]] || 0) - (pp.landings[a[0]] || 0)).map(crow).join('') : '<div class="muted small">—</div>') + '</div>' +
        '<div class="card stack"><h3>Airports</h3>' + airRows.map(arow).join('') + '</div>' +
        '<small class="muted">Distance = great-circle distance between airports. Landings count flights arriving in that country.' + (pp.missing ? ' ' + pp.missing + ' flight(s) skipped, no airport coordinates.' : '') + '</small>'
        : empty));
    if (pp.flights) setTimeout(() => {
      const el = document.getElementById('ppMap');
      if (el) drawPassportMap(el, pp).catch(() => { el.innerHTML = '<div class="notice">The map needs an internet connection.</div>'; });
    }, 0);
  };

  // Fill every home slot once. The slot is part of the home markup, so it exists after each render.
  async function fillSlot(slot) {
    slot.innerHTML = '<div class="wg-wrap"><div class="wg-grid"><div class="wg-tile wg-busy"></div><div class="wg-tile wg-busy"></div></div></div>';
    let p = '', c = '';
    try { const l = await getLoc(); [p, c] = await Promise.all([prayerTile(l), currencyTile()]); } catch (e) { console.error('[widgets]', e); }
    if (!slot.isConnected) return;
    // Crew community sits under the Qibla tile. The passport tile is hidden for now (its code stays in place).
    const commSvg = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2a5 5 0 0 1 5 5.3"/></svg>';
    let comm = ''; try { comm = tile('wg-crew', commSvg, 'Crew community', 'Trades & messages', 'Swap requests and PRN messages', "go('crew')", ''); } catch (e) { console.error('[crew tile]', e); }
    slot.innerHTML = '<div class="wg-wrap"><div class="wg-grid' + (c ? '' : ' wg-one') + '"><div style="display:flex;flex-direction:column;gap:10px;min-width:0">' + p + comm + '</div>' + c + '</div></div>';
    updateNeedles();
  }
  window.placeWidgetsRow = function () {
    document.querySelectorAll('.wg-slot').forEach(s => { if (s.dataset.wg) return; s.dataset.wg = '1'; fillSlot(s); });
    const nx = document.getElementById('nxlive');
    if (nx && nx.previousElementSibling && nx.previousElementSibling.classList.contains('nx2')) { const card = nx.previousElementSibling; if (nx.parentElement !== card) { card.appendChild(nx); nx.style.cssText = 'margin-top:12px;border-top:1px solid rgba(255,255,255,.12);padding-top:10px'; } }
    if (nx && !nx.dataset.l && window.trackHome && typeof nextDuty === 'function') { nx.dataset.l = '1'; try { window.trackHome(nextDuty()); } catch (e) { console.error('[nxlive]', e); } }
  };
  // Re-check after every change in the page (renders replace the home markup)
  (function () {
    const main = document.getElementById('main');
    if (main) new MutationObserver(() => { try { window.placeWidgetsRow(); } catch (e) { console.error('[widgets]', e); } }).observe(main, { childList: true, subtree: true });
    try { window.placeWidgetsRow(); } catch (e) {}
  })();
  const st = document.createElement('style');
  st.textContent =
    '.wg-wrap{margin:12px 0 6px}.wg-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.wg-grid.wg-one{grid-template-columns:1fr}' +
    '.wg-tile{position:relative;min-width:0;min-height:120px;transition:transform .15s ease,box-shadow .2s ease;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:1px;padding:10px 12px 11px;border-radius:18px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(160deg,#17264a 0%,#0b1426 100%);box-shadow:0 8px 20px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.06);color:inherit;font:inherit;text-align:start;cursor:pointer;overflow:hidden}' +
    '.wg-tile:active{transform:scale(.98)}' +
    '.wg-badge{position:absolute;top:10px;inset-inline-start:10px;width:42px;height:42px;border-radius:14px;display:flex;align-items:center;justify-content:center}.wg-badge svg{width:24px;height:24px}' +
    '.wg-tile:hover{box-shadow:0 12px 26px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.08)}' +
    '.wg-pair{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 12px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}' +
    '.wg-cc{display:flex;flex-direction:column;align-items:center;gap:4px;flex:1;min-width:0}.wg-cc small{font-weight:800;letter-spacing:.08em;color:#dfe9ff;font-size:13px}' +
    '.wg-flag{font-size:44px;line-height:1;font-family:"Apple Color Emoji","Segoe UI Emoji",sans-serif}' +
    '.wg-swap{width:54px;height:54px;flex:0 0 54px;border:0!important;border-radius:50%!important;background:linear-gradient(135deg,#3ddc97,#2a9d78)!important;color:#06121f!important;font-size:24px;font-weight:800;cursor:pointer;box-shadow:0 8px 18px rgba(61,220,151,.3)!important;transition:transform .45s cubic-bezier(.3,1.4,.5,1)}.wg-swap:active{filter:brightness(.92)}' +
    '.wg-chip{background:rgba(255,255,255,.06)!important;border-radius:12px!important;color:#dfe9ff!important;font-weight:700}' +
    '.wg-pray .wg-badge{background:rgba(255,200,87,.16);color:#ffc857}.wg-cur .wg-badge{background:rgba(61,220,151,.16);color:#3ddc97}' +
    '.wg-label{font-size:10px;letter-spacing:.04em;color:#9fb2d4;margin-top:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.wg-big{font-size:15px;font-weight:800;direction:ltr;color:#f5f8ff;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.wg-sub{font-size:10px;color:#8ea3c6;direction:ltr;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}' +
    '.wg-compass{position:absolute;inset-inline-end:4px;top:2px;width:66px;height:66px;opacity:.95}.wg-ring{fill:rgba(255,255,255,.03);stroke:rgba(255,255,255,.18);stroke-width:1.5}.wg-n{font-size:7px;fill:#9fb2d4;text-anchor:middle;font-weight:700}' +
    '.wg-needle{transition:transform .25s ease-out}.wg-arrow{fill:#ffc857}.wg-hub{fill:#0b1426;stroke:#ffc857;stroke-width:1}' +
    '.wg-busy{opacity:.35}.wg-detail{display:flex;flex-direction:column;gap:12px}' +
    '.wg-hero{display:flex;align-items:center;gap:14px}.wg-compass-lg{position:static;width:170px;height:170px}' +
    '.wg-hero-col{flex-direction:column;justify-content:center;gap:14px;padding:6px 0}.wg-kaaba{width:120px;height:auto;filter:drop-shadow(0 8px 16px rgba(0,0,0,.45))}' +
    '.qibla-on .wg-arrow{fill:#3ddc97!important}.qibla-on .wg-compass{filter:drop-shadow(0 0 12px rgba(61,220,151,.6))}' +
    '.wg-curpick{display:flex;gap:8px;overflow-x:auto;padding:2px 0 4px;scrollbar-width:none}.wg-curpick::-webkit-scrollbar{display:none}' +
    '.wg-cp{flex:0 0 auto;padding:9px 12px;border-radius:14px!important;border:1px solid rgba(255,255,255,.12)!important;background:rgba(255,255,255,.05)!important;color:#dfe9ff!important;font:inherit;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap}.wg-cp small{color:#9fb2d4;font-size:10px;font-weight:600}' +
    '.wg-selcur{display:flex;align-items:center;gap:8px;width:100%;padding:12px 14px;border-radius:16px!important;border:1px solid rgba(255,255,255,.12)!important;background:rgba(255,255,255,.05)!important;color:#f5f8ff!important;font:inherit;font-size:14px;cursor:pointer;text-align:start}.wg-selcur b{font-size:15px}.wg-selcur small{color:#9fb2d4;flex:1}.wg-selcur span{color:#9fb2d4}' +
    '.wg-q{width:100%;padding:11px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:inherit;font:inherit;font-size:15px;outline:none;box-sizing:border-box}' +
    '.wg-cpl{display:flex;flex-direction:column;gap:6px;max-height:300px;overflow-y:auto;-webkit-overflow-scrolling:touch}.wg-cpl .wg-cp{flex:0 0 auto;width:100%;display:flex;align-items:center;gap:8px;text-align:start;padding:10px 12px}.wg-cpl .wg-cp small{flex:1;color:#9fb2d4;font-size:12px;font-weight:600}.wg-cpl .wg-cp i{font-style:normal;color:#3ddc97;font-size:11px}' +
    '.wg-full{grid-column:1/-1}' +
    '.pp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}.pp-stat{padding:12px 8px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);text-align:center}.pp-stat b{display:block;font-size:18px;color:#f5f8ff}.pp-stat small{font-size:11px;color:#9fb2d4}' +
    '.pp-map{height:260px;border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,.1);margin-bottom:10px;background:#0b1426}' +
    '.pp-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06)}.pp-row:last-child{border-bottom:0}.pp-flag{font-size:22px;line-height:1}.pp-row>span:nth-child(2){flex:1;font-size:14px;min-width:0}.pp-row b{font-size:14px}.pp-bar{height:6px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden;flex:0 0 35%}.pp-bar i{display:block;height:100%;background:linear-gradient(90deg,#3ddc97,#ffc857)}' +
    '.wg-cp.on{border-color:#3ddc97!important;background:rgba(61,220,151,.14)!important;color:#3ddc97!important}' +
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

/* Swipe left or right on a page to move between the bottom-bar tabs (edge swipe stays for going back). */
(() => {
  const order = () => Array.from(document.querySelectorAll('#nav button')).map(b => ((b.getAttribute('onclick') || '').match(/go\('(\w+)'\)/) || [])[1]).filter(Boolean);
  let sx = 0, sy = 0, st = 0, on = false;
  const skip = t => !!(t && t.closest && t.closest('.dm-full, .dm-viewer, .tp-sheet, dialog, input, textarea, select, [data-noswipe]'));
  const scrollsX = t => { for (let n = t; n && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 4) { const ov = getComputedStyle(n).overflowX; if (ov === 'auto' || ov === 'scroll') return true; } } return false; };
  document.addEventListener('touchstart', e => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now();
    on = e.touches.length === 1 && t.clientX >= 28 && !skip(e.target) && !scrollsX(e.target) && !document.getElementById('dmFull');
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy);
    if (Math.abs(dx) < 70 || dy > 50 || Date.now() - st > 800) return;
    const tabs = order(), i = tabs.indexOf(tab);
    if (i < 0) return;
    const j = dx < 0 ? i + 1 : i - 1; // swipe left goes to the next tab, swipe right to the previous one
    if (j < 0 || j >= tabs.length) return;
    window.go(tabs[j]);
  }, { passive: true });
})();

/* Smoother tab changes: a short fade-in of the page and a stable bottom bar layer. */
(() => {
  const st = document.createElement('style');
  st.textContent = '#main.tab-in{animation:tabIn .22s cubic-bezier(.2,.7,.2,1)}' +
    '@keyframes tabIn{from{opacity:0;transform:translate3d(0,6px,0)}to{opacity:1;transform:none}}' +
    '@media (prefers-reduced-motion:reduce){#main.tab-in{animation:none}}' +
    '';
  document.head.appendChild(st);
})();

/* Roster: a soft red circle around today's cell. */
(function () {
  const st = document.createElement('style');
  st.textContent = '.cal2 .cd.cd.td{border-radius:50%!important;background:rgba(255,70,70,.16)!important;box-shadow:0 0 0 1px rgba(255,90,90,.45)!important;outline:none!important}';
  document.head.appendChild(st);
})();

/* Visual style switch: 'classic' (default) or 'glass'. Saved on this device only. */
(() => {
  const K = 'sama-look';
  const CSS = 'body.look-glass{background:radial-gradient(circle at 18% 8%,#2a4a9e 0,transparent 42%),radial-gradient(circle at 90% 40%,#0f9d7a 0,transparent 38%),#05070d!important}' +
    'body.look-glass .card,body.look-glass .tile,body.look-glass .block{background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.05))!important;backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);border:1px solid rgba(255,255,255,.18)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 10px 30px rgba(0,0,0,.3)}' +
    'body.look-glass nav,body.look-glass .tabbar{background:rgba(255,255,255,.08)!important;backdrop-filter:blur(24px) saturate(160%);-webkit-backdrop-filter:blur(24px) saturate(160%);border:1px solid rgba(255,255,255,.18)!important}' +
    'body.look-glass #dialog .modal{background:rgba(16,24,40,.78)!important;backdrop-filter:blur(28px) saturate(160%);-webkit-backdrop-filter:blur(28px) saturate(160%);border:1px solid rgba(255,255,255,.18)!important;border-radius:32px!important}' +
    'body.look-glass .iconbtn{background:rgba(255,255,255,.12)!important;border:1px solid rgba(255,255,255,.2)!important;backdrop-filter:blur(18px) saturate(160%);-webkit-backdrop-filter:blur(18px) saturate(160%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22)}' +
    'body.look-glass input,body.look-glass select,body.look-glass textarea{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;border-radius:16px!important;color:inherit}' +
    'body.look-glass .tile svg{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);border-radius:50%;padding:8px;box-sizing:border-box;width:34px;height:34px;flex:0 0 34px}' +
    'body.look-glass #dialog input,body.look-glass #dialog select,body.look-glass #dialog textarea{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;border-radius:16px!important}' +
    '#dialog input[type=datetime-local],#dialog input[type=number],#dialog input[type=text]{width:100%;min-width:0;box-sizing:border-box}';
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  // Glass is the default look now; 'classic' is saved only when the user switches back.
  const isGlass = () => localStorage.getItem(K) !== 'classic';
  const apply = () => { if (document.body) document.body.classList.toggle('look-glass', isGlass()); };
  window.toggleLook = () => { const on = !isGlass(); try { localStorage.setItem(K, on ? 'glass' : 'classic'); } catch (e) {} apply(); if (typeof window.render === 'function') window.render(); };
  // Add the switch tile to the More page.
  const prev = window.render;
  window.render = function () {
    const r = prev.apply(this, arguments);
    try {
      if (typeof tab !== 'undefined' && tab === 'more') {
        const g = document.querySelector('#main .grid2');
        if (g && !document.getElementById('looktile')) {
          const on = isGlass();
          const d = document.createElement('div'); d.id = 'looktile';
          d.innerHTML = tile('users', on ? 'Classic style' : 'Glass style', on ? 'Switch back to the current look' : 'Try the glass look', 'toggleLook()');
          g.prepend(d.firstElementChild);
        }
      }
    } catch (e) {}
    apply();
    return r;
  };
  apply();
})();
