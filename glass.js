/* Visual pass: soft glass surfaces (iPhone / Mac style), fewer hard boxes. Pure CSS, no logic. */
(function () {
  const css = `
  body{background:#000}
  .card{background:rgba(255,255,255,.03)!important;border:1px solid rgba(255,255,255,.06)!important;border-radius:16px!important;box-shadow:none!important;-webkit-backdrop-filter:none;backdrop-filter:none}
  .card.tile{padding:12px 10px!important;border-radius:14px!important}
  .card.tile svg{width:18px;height:18px}
  .lb-stat{background:none!important;border:0!important;padding:2px 0!important}
  .btn{padding:6px 12px!important;font-size:13px!important;min-height:0!important;border-radius:10px!important;background:rgba(255,255,255,.05)!important;border:1px solid rgba(255,255,255,.07)!important;box-shadow:none!important}
  .btn.primary{background:none!important;border:0!important;color:#6fc8ff!important;padding:6px 4px!important;box-shadow:none!important}
  [onclick="pSyncNow()"]{background:none!important;border:0!important;color:#6fc8ff!important;padding:6px 4px!important;box-shadow:none!important;font-size:13px!important}
  .tabbar,nav{-webkit-backdrop-filter:blur(26px) saturate(180%);backdrop-filter:blur(26px) saturate(180%);background:rgba(10,10,14,.6)!important}
  `;
  const s = document.createElement('style');
  s.id = 'glass-style';
  s.textContent = css;
  document.head.appendChild(s);
})();
