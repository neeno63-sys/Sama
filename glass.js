/* Visual pass: theme D (pill buttons, flat rows, deep blue). Pure CSS, no logic. */
(function () {
  const css = `
  body{background:#0b1220!important;color:#e8eef9!important}
  .card{background:transparent!important;border:0!important;border-bottom:1px solid rgba(120,230,180,.14)!important;border-radius:0!important;box-shadow:none!important;padding-left:2px!important;padding-right:2px!important;-webkit-backdrop-filter:none;backdrop-filter:none}
  .card.tile{padding:12px 6px!important}
  .lb-stat{background:none!important;border:0!important;padding:2px 0!important}
  .btn,button{border-radius:999px!important;background:transparent!important;border:1px solid rgba(80,210,160,.45)!important;color:#8fe6c0!important;box-shadow:none!important;font-weight:600!important;letter-spacing:.2px}
  .btn.primary{background:#1fbf7a!important;border-color:#1fbf7a!important;color:#fff!important}
  [onclick="pSyncNow()"]{background:none!important;border:0!important;color:#6fc8ff!important;box-shadow:none!important}
  .muted,small{color:#7f93b5!important}
  h1,h2,h3{font-weight:700!important;letter-spacing:-.3px}
  .tabbar,nav{background:#0b1220!important;border-top:1px solid rgba(120,230,180,.12)!important;-webkit-backdrop-filter:none;backdrop-filter:none}
  `;
  const s = document.createElement('style');
  s.id = 'glass-style';
  s.textContent = css;
  document.head.appendChild(s);
  // build stamp: shows in the corner when this file is loaded, so we can tell which version the phone is running
  const tag = document.createElement('div');
  tag.textContent = 'build 11f36d2 · v59';
  tag.style.cssText = 'position:fixed;top:4px;left:6px;z-index:9999;font:10px monospace;color:#6fc8ff;opacity:.8;pointer-events:none';
  // Buttons should not start text selection on a long press (iPhone showed Copy/Look Up on "Crew on flight")
  const noSel = document.createElement('style');
  noSel.textContent = 'button,[onclick],.fd-crewrow{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}';
  document.head.appendChild(noSel);
  // On-screen diagnostics (no Mac needed): shows whether the flight-panel code loaded and the first page error.
  const jsErr = [];
  const showDiag = () => { tag.textContent = 'build 11f36d2 · v59 · panel ' + (typeof window.fleetHTML === 'function' ? 'ok' : 'MISSING') + ' · errors ' + jsErr.length + (jsErr[0] ? ' · ' + jsErr[0] : ''); };
  window.addEventListener('error', e => { jsErr.push(String(e.message || 'error').slice(0, 70) + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0)); showDiag(); });
  window.addEventListener('unhandledrejection', e => { jsErr.push('promise: ' + String((e.reason && e.reason.message) || e.reason).slice(0, 60)); showDiag(); });
  setTimeout(showDiag, 4000);
  document.body.appendChild(tag);
})();
