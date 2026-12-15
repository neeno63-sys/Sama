/* Announcements per flight: scripts are filled from the roster and the crew list.
   Only the flight, destination, captain, guest director and flying time are filled automatically.
   Temperature, local time and arrival city stay as blanks the crew types by hand. */
(function () {
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Captain name from the crew list (rank CA). Crew lines are "CA · NAME · ID …".
  function captainOf(d) {
    const line = String(d.crew || '').split('\n').find(l => (l.split('·')[0] || '').trim() === 'CA');
    if (!line) return '';
    return (line.split('·')[1] || '').trim();
  }

  // Guest director first name from the profile (first word only, as the script asks).
  function gdFirstName() {
    const n = String((S.prefs && S.prefs.name) || '').trim();
    return n ? n.split(/\s+/)[0] : '';
  }

  function hm(min) {
    const m = Math.max(0, Math.round(+min || 0));
    return { h: Math.floor(m / 60), m: m % 60 };
  }

  // Fill slot: a value in green if known, otherwise a visible blank the crew fills in.
  const slot = (v, label) => v ? '<span class="an-fill">' + esc2(v) + '</span>' : '<span class="an-blank">[' + esc2(label) + ']</span>';

  function welcomeScript(d) {
    const t = hm(d.minutes);
    return {
      titleEn: 'Welcome announcement',
      titleAr: 'إعلان الترحيب',
      who: 'GD / FAIC · after boarding, before doors close',
      html:
        '"Good morning, ladies and gentlemen. My name is ' + slot(gdFirstName(), 'first name') +
        ', your Guest Director. On behalf of Captain ' + slot(captainOf(d), 'captain') +
        ' and our crew, we are delighted to have you with us on SAUDIA flight SV ' + slot(String(d.no || '').replace(/^SV\s*/i, ''), 'flight') +
        ' to ' + slot(d.dest || '', 'destination') +
        '. Our journey today will take us ' + slot(t.h ? String(t.h) : '', 'hours') + ' hours and ' + slot(String(t.m), 'minutes') + ' minutes."'
    };
  }

  const st = document.createElement('style');
  st.textContent = '.an-fill{color:#3ddc97;font-weight:600}.an-blank{background:#ffc65c22;color:#ffc65c;border-radius:4px;padding:0 3px}.an-ar{direction:rtl;text-align:right;color:var(--muted);font-size:13px}.an-txt{font-size:14px;line-height:1.6}';
  document.head.appendChild(st);
  const LIST = [welcomeScript];

  function upcoming() {
    const now = Date.now();
    return S.duties.filter(d => isFlight(d) && departure(d) > now)
      .sort((a, b) => departure(a) - departure(b)).slice(0, 8);
  }

  window.openAnnounce = function () {
    const list = upcoming();
    const body = list.length
      ? '<div class="stack">' + list.map(d => '<button class="fw-row" onclick="openAnnounceFor(\'' + esc2(d.id) + '\')"><b class="ltr">' + esc2(d.no || '') + '</b><span>' + esc2(d.origin || '') + ' → ' + esc2(d.dest || '') + '</span><small class="ltr">' + esc2(d.std || '') + '</small></button>').join('') + '</div>'
      : '<div class="notice">No upcoming flights in your roster.</div>';
    modal('Announcements', '<p class="muted small">Pick a flight. Known details fill in automatically; the rest are blanks you fill by hand.</p>' + body);
  };

  window.openAnnounceFor = function (id) {
    const d = S.duties.find(x => x.id === id);
    if (!d) return;
    const items = LIST.map(f => f(d)).map(a =>
      '<div class="card stack"><small class="muted">' + esc2(a.who) + '</small><b>' + esc2(a.titleEn) + '</b><div class="an-ar">' + esc2(a.titleAr) + '</div><div class="an-txt">' + a.html + '</div></div>'
    ).join('');
    modal('Announcement · ' + (d.no || ''), items + '<p class="small muted">Blank fields in [brackets] are not in the roster. Fill them before you read.</p>');
  };

  // Flight tracker and map get their own screen from More.
  window.openTracker = function () { modal('Flight tracker', window.trackCard ? trackCard() : ''); };

  // Add the Announcements tile to More, first in the grid.
  const _more = window.more;
  window.more = function () {
    const base = _more ? _more.apply(this, arguments) : '';
    try {
      return base.replace('class="grid2">', 'class="grid2">' + tile('plane', 'Announcements', 'Per flight, auto-filled', 'openAnnounce()') + tile('map', 'Flight tracker', 'Map & live tracking', 'openTracker()'));
    } catch (e) { return base; }
  };
})();
