/* Visual pass: soft glass surfaces (iPhone / Mac style), fewer hard boxes. Pure CSS, no logic. */
(function () {
  const css = `
  body{background:radial-gradient(1200px 600px at 10% -10%,rgba(76,194,255,.10),transparent 60%),radial-gradient(900px 500px at 110% 10%,rgba(181,140,255,.08),transparent 60%),#000}
  .card{background:rgba(255,255,255,.055)!important;border:1px solid rgba(255,255,255,.09)!important;border-radius:18px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 8px 24px rgba(0,0,0,.25);-webkit-backdrop-filter:blur(22px) saturate(160%);backdrop-filter:blur(22px) saturate(160%)}
  .lb-stat{background:none!important;border:0!important;padding:2px 0!important}
  .lb-grid{gap:4px 14px!important}
  .btn{border-radius:12px!important;background:rgba(255,255,255,.07)!important;border:1px solid rgba(255,255,255,.08)!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
  .btn.primary{background:linear-gradient(180deg,#5ab8ff,#3a8fe6)!important;border-color:transparent!important}
  .tabbar,nav{-webkit-backdrop-filter:blur(26px) saturate(180%);backdrop-filter:blur(26px) saturate(180%);background:rgba(10,10,14,.6)!important}
  `;
  const s = document.createElement('style');
  s.id = 'glass-style';
  s.textContent = css;
  document.head.appendChild(s);
})();
