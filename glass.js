/* Visual pass: theme D (pill buttons, flat rows, deep blue). Pure CSS, no logic. */
(function () {
  const css = `
  body{background:#0b1220!important;color:#e8eef9!important}
  .card{background:transparent!important;border:0!important;border-bottom:1px solid rgba(160,190,255,.14)!important;border-radius:0!important;box-shadow:none!important;padding-left:2px!important;padding-right:2px!important;-webkit-backdrop-filter:none;backdrop-filter:none}
  .card.tile{padding:12px 6px!important}
  .lb-stat{background:none!important;border:0!important;padding:2px 0!important}
  .btn,button{border-radius:999px!important;background:transparent!important;border:1px solid rgba(120,170,255,.45)!important;color:#9cc8ff!important;box-shadow:none!important;font-weight:600!important;letter-spacing:.2px}
  .btn.primary{background:#3d7bff!important;border-color:#3d7bff!important;color:#fff!important}
  [onclick="pSyncNow()"]{background:none!important;border:0!important;color:#6fc8ff!important;box-shadow:none!important}
  .muted,small{color:#7f93b5!important}
  h1,h2,h3{font-weight:700!important;letter-spacing:-.3px}
  .tabbar,nav{background:#0b1220!important;border-top:1px solid rgba(160,190,255,.12)!important;-webkit-backdrop-filter:none;backdrop-filter:none}
  `;
  const s = document.createElement('style');
  s.id = 'glass-style';
  s.textContent = css;
  document.head.appendChild(s);
  // build stamp: shows in the corner when this file is loaded, so we can tell which version the phone is running
  const tag = document.createElement('div');
  tag.textContent = 'build 7ef2608+theme-D';
  tag.style.cssText = 'position:fixed;top:4px;left:6px;z-index:9999;font:10px monospace;color:#6fc8ff;opacity:.8;pointer-events:none';
  document.body.appendChild(tag);
})();
