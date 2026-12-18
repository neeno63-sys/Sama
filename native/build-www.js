// Builds native/www for the iOS wrapper.
// Only reviewed public app files are copied. Company-internal files are never bundled,
// and their <script> tags are removed from index.html.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(__dirname, 'www');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
if (!/^https:\/\//.test(cfg.apiBase) || cfg.apiBase.includes('REPLACE')) throw new Error('Set apiBase in native/config.json first');

// Reviewed public app files.
const ALLOW = ['portal.js', 'track.js', 'ui.js', 'trades.js', 'bids.js', 'glass.js', 'lock.js', 'i18n.js',
  'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
// Never bundled: company documents and data. ccom-rules.js is local only.
// Not reviewed yet, left out until checked: places.js, plane.js.
const NOT_BUNDLED = ['ccom-rules.js', 'fleet.js', 'hotels.js', 'directory.js', 'announce.js', 'announce-data.js', 'places.js', 'plane.js'];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ALLOW) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));

// index.html: drop script tags for files that are not bundled.
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<script src="([^"?]+)[^"]*"[^>]*><\/script>/g, (tag, file) => (NOT_BUNDLED.includes(file) ? '' : tag));

// Native shim: send API calls to the Render server, and hide the iOS keyboard accessory bar.
const shim = `<script>window.SAMA_NATIVE=1;window.SAMA_API=${JSON.stringify(cfg.apiBase)};
(function(){var f=window.fetch;window.fetch=function(u,o){if(typeof u==='string'&&/^\\/(api|cal|f)\\//.test(u))u=window.SAMA_API+u;return f.call(this,u,o)};})();
window.addEventListener('load',function(){var K=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Keyboard;if(K&&K.setAccessoryBarVisible)K.setAccessoryBarVisible({isVisible:false});});
</script>`;
html = html.replace('<head>', '<head>' + shim);
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('www built:', ALLOW.length + 1, 'files; not bundled:', NOT_BUNDLED.join(', '));
