/* Important numbers: Saudia managers and offices outside the Kingdom (Jun 2025 directory).
   Fields: [flag, country, city code, city, name, title, mobile, office, email]. Searchable. Tap a number to call. */
(function () {
  const esc3 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DIR = [
    ['🌐', 'International', 'JFK', 'New York', 'Bassam H. Alsadoon', 'GM International Stations "D"', '+966 53 318 8111', '', 'baalsadoon@saudia.com'],
    ['🇺🇸', 'USA', 'JFK', 'New York', 'Bassam H. Alsadoon', 'Manager Operations America "A"', '+966 53 318 8111', '+1 516 322 7771', 'baalsadoon@saudia.com'],
    ['🇺🇸', 'USA', 'IAD', 'Washington', 'Raymond F. Buhagiar', 'Executive Customer Service Rep', '+1 571 295 2006', 'AVAYA 7221863', 'rbuhagiar@saudia.com'],
    ['🇺🇸', 'USA', 'JFK', 'New York', 'Pio Neria Jr', 'Executive Customer Service Rep - JFK', '+1 646 772 1315', '+1 718 551 3063', 'pneria@saudia.com'],
    ['🇺🇸', 'USA', 'LAX', 'Los Angeles', 'Iman Abaza', 'Supervisor Customer Services - LAX', '+1 310 228 0519', '+1 310 484 1240 / AVAYA 8481240', 'iabaza@saudia.com'],
    ['🇨🇦', 'Canada', 'YYZ', 'Toronto', 'Faiza Sabah', 'Executive Customer Service Rep', '', '', 'fasabah@saudia.com'],
    ['🇩🇪', 'Germany', 'FRA', 'Frankfurt', 'Masfer Alkahtani', 'Mgr Ops Germany & Austria', '+966 55 688 9050', '+39 06 4203 0444 / AVAYA 2030438', 'mgropsde-at@saudia.com / msalkahtani@saudia.com'],
    ['🇩🇪', 'Germany', 'MUC', 'Munich', 'Ragab Azzab', 'Executive Customer Service Rep', '+49 162 260 8707', '+49 89 975 91130 / AVAYA 9818853', 'Razzab@saudia.com'],
    ['🇦🇹', 'Austria', 'VIE', 'Vienna', 'Mario Woller', 'Executive Customer Service Rep', '+43 660 586 91 91', '+43 1 7007 33312 / AVAYA 5863001', 'mwoller@saudia.com'],
    ['🇬🇧', 'UK', 'LHR', 'London', 'Hussam Muzafar', 'Mgr Ops UK & Portugal "A"', '+966 56 640 3330 / +44 7788 432260', '+44 208 564 4420 / AVAYA 5644420', 'Stnmgrlhr@saudia.com / halsayed@saudia.com'],
    ['🇬🇧', 'UK', 'LHR', 'London', 'Nahla Elsherbini', 'Executive Customer Service Rep', '+44 7727 118348', '+44 208 564 4428 / AVAYA 5644428', 'Saleem.Abdulhussein@saudia.com'],
    ['🇬🇧', 'UK', 'MAN', 'Manchester', 'Kathryn Dott', 'Executive Customer Service Rep', '+44 7899 795121', '+44 161 489 3050', 'kadott@saudia.com'],
    ['🇬🇧', 'UK', 'BHX', 'Birmingham', 'Amjid Hasnaat', 'Executive Customer Service Rep', '+44 7460 493323', '', 'Stnmgrlhr@saudia.com / halsayed@saudia.com'],
    ['🇬🇧', 'UK', 'LGW', 'Gatwick', 'Gauravdeep Kambo', 'Senior Customer Service Rep - LGW', '+44 7497 502335', '', 'Stnmgrlhr@saudia.com / halsayed@saudia.com'],
    ['🇫🇷', 'France', 'CDG', 'Paris', 'Omar Alshamrany', 'Mgr Ops France, Switzerland & Italy', '+966 50 466 4403 / +33 6 65 47 56 72', '+33 1 48 62 2059', 'oalshamrany@saudia.com'],
    ['🇨🇭', 'Switzerland', 'GVA', 'Geneva', 'Marah Shphia', 'Senior Customer Service Rep - GVA', '+33 6 69 60 5448', 'AVAYA 9394115', 'smrah@saudia.com'],
    ['🇨🇭', 'Switzerland', 'ZRH', 'Zurich', 'GHA Duty Manager', 'Duty Manager - ZRH', '+41 79 828 33 51', '', 'gvakksv@saudia.com'],
    ['🇮🇹', 'Italy', 'FCO', 'Rome', 'Najla Ouertani', 'Station Supervisor - FCO', '+39 347 794 5159', '+39 06 4203 0444 / AVAYA 2030438', 'nouertani@saudia.com'],
    ['🇮🇹', 'Italy', 'MXP', 'Milan', 'William Moura', 'Supervisor Customer Services - MXP', '+39 392 472 4201', '+39 06 4203 0418 / AVAYA 2030418', 'wmoura@saudia.com'],
    ['🇳🇱', 'Netherlands', 'AMS', 'Amsterdam', 'Wilfred', 'Duty Manager - AMS', '+31 642 714738', '', ''],
    ['🇪🇸', 'Spain', 'MAD', 'Madrid', 'Nasser Almolafekh', 'Mgr Ops Netherlands & Spain "A"', '+966 53 892 0580', '', 'nalmolafkh@saudia.com / stnmgrams@saudia.com'],
    ['🇪🇸', 'Spain', 'MAD', 'Madrid', 'Purificacion Garcia', 'Executive Customer Service Rep', '+34 659 749 920', '+34 913 010 515 / AVAYA 5473051', 'pquesada@saudia.com'],
    ['🇪🇸', 'Spain', 'BCN', 'Barcelona', 'Jose Garrido', 'Executive Customer Service Rep', '+34 644 646 337 / +34 692 026 507', '', 'joshernandez@saudia.com'],
    ['🇹🇷', 'Turkey', 'IST', 'Istanbul', 'Saad Alsharqi', 'Mgr Ops Turkey & Greece "A"', '+966 50 521 2125', '+90 312 506 616 / AVAYA 4653123', 'mgropstur@saudia.com / salsharqi@saudia.com'],
    ['🇹🇷', 'Turkey', 'IST', 'Istanbul', 'Rusen Karaer', 'Station Supervisor - IST', '+90 539 203 9054', 'AVAYA 4653116', 'mergin@saudia.com'],
    ['🇬🇷', 'Greece', 'ATH', 'Athens', 'Ioannidis Giannis', 'Supervisor - ATH', '+30 697 281 9840', '+30 210 353 1535', 'ATHstn@saudia.com / Gioannidis@saudia.com'],
    ['🇦🇪', 'UAE', 'DXB', 'Dubai', 'Bander Alfowzan', 'Mgr Ops Gulf, Yemen & Iran', '+971 54 792 9799', '+971 4 504 9658', 'mgropsuae&oman@saudia.com / balfowzan@saudia.com'],
    ['🇦🇪', 'UAE', 'AUH', 'Abu Dhabi', 'Mohamed Alksas', 'Executive Customer Service Rep', '+971 55 631 9991', '+971 2 505 2596', 'malkassas@saudia.com'],
    ['🇴🇲', 'Oman', 'MCT', 'Muscat', 'Mohammed Alabrawi', 'Station Supervisor - MCT', '+968 9506 6993', '+968 2451 0351', 'svapomct@saudia.com / malabrawi@saudia.com'],
    ['🇶🇦', 'Qatar', 'DOH', 'Doha', 'Muntasir Abdelgader', 'Executive Customer Service Rep', '+974 7042 4154', 'NA', 'mabduelgader@saudia.com'],
    ['🇶🇦', 'Qatar', 'DOH', 'Doha', 'Abdulrahim Chakkiparamban', 'Senior Customer Service Rep', '+974 5516 5569', 'NA', 'achakkiparamban@saudia.com'],
    ['🇧🇭', 'Bahrain', 'BAH', 'Bahrain', 'Samah Khamis', 'Customer Service Rep - BAH', '+973 1713 7831 / +973 3695 0055', '', 'SKhamis@saudia.com'],
    ['🇰🇼', 'Kuwait', 'KWI', 'Kuwait City', 'Mohammed Elhariri', 'Station Manager - KWI', '+965 5001 0500', '+965 2471 0330', 'stnmgrkwi@saudia.com'],
    ['🇰🇼', 'Kuwait', 'KWI', 'Kuwait City', 'Bader T. Alenazi', 'Executive Customer Service Rep - KWI', '+965 5001 0600', '+965 2471 0330', 'balenazi@saudia.com'],
    ['🇮🇩', 'Indonesia', 'CGK', 'Jakarta', 'Mohammed Alghamdi', 'Mgr Ops Indonesia, Malaysia & Singapore "A"', '+62 811 119 1517 / +966 50 299 2994', '+62 21 8082 2191 / AVAYA 5507922', 'moaalghamdi@saudia.com'],
    ['🇲🇾', 'Malaysia', 'KUL', 'Kuala Lumpur', 'Saleh Almanqour', 'Station Manager - KUL', '+966 54 900 0010', '', 'stnmgrkul@saudia.com / salmanqour@saudia.com'],
    ['🇸🇬', 'Singapore', 'SIN', 'Singapore', 'Raihanah Ghazali', 'Station Supervisor - SIN', '+65 9112 7672', '+62 21 8082 2191 / AVAYA 5507922', 'stnmgrjkt@saudia.com'],
    ['🇵🇭', 'Philippines', 'MNL', 'Manila', 'Ali Alkhudair', 'Mgr Ops China, Philippines, S. Korea, Thailand & Japan', '+63 908 850 5860', '+63 2 8833 2868 / AVAYA 3337701', 'stnmgrmnl@saudia.com / aalkhudair@saudia.com'],
    ['🇹🇭', 'Thailand', 'BKK', 'Bangkok', 'Rakan Kamas', 'Station Manager - BKK', '', '', 'rakamas@saudia.com'],
    ['🇨🇳', 'China', 'CAN', 'Guangzhou', 'Tim Tang Yiwen', 'Airport Manager - Guangzhou', '+86 139 2270 5505', '+86 20 3654 1028 / AVAYA 8552009', 'ttang@saudia.com'],
    ['🇨🇳', 'China', 'CAN', 'Guangzhou', 'King Lin Junjing', 'Supervisor - CAN', '+86 137 2753 0481', '+86 20 3654 1038 / AVAYA 8552010', 'klin@saudia.com'],
    ['🇯🇴', 'Jordan', 'AMM', 'Amman', 'Waddah Daghustani', 'Mgr Ops Jordan, Iraq & Lebanon "A"', '+966 56 789 2220 / +962 79 383 3330', '+962 6 401 0303', 'mgropsamm&bgw@saudia.com / wadaghustan@saudia.com'],
    ['🇯🇴', 'Jordan', 'AMM', 'Amman', 'Mohammed Alomary', 'Executive Customer Service Rep', '+962 79 542 3409', '+962 6 401 0303', 'malomari@saudia.com'],
    ['🇱🇧', 'Lebanon', 'BEY', 'Beirut', 'Khouloud Mohammad', 'Executive Customer Service Rep', '+961 3 734 961', '+961 1 629 376 / +961 1 629 366', 'kmohammad@saudia.com'],
    ['🇵🇰', 'Pakistan', 'KHI', 'Karachi', 'Saad Alsaleh', 'Mgr Ops Pakistan, Sri Lanka & Maldives "A"', '+966 54 567 7705', '+92 21 3468 0041 / +92 21 9907 1537', 'mgropspak@saudia.com / saalsaleh@saudia.com'],
    ['🇵🇰', 'Pakistan', 'KHI', 'Karachi', 'Atif Arif', 'Senior Customer Service Rep - KHI', '+92 345 263 8602', '+92 21 9907 1220 / +92 21 9907 1537', 'atarif@saudia.com'],
    ['🇵🇰', 'Pakistan', 'MUX', 'Multan', 'Faisal Riaz', 'Executive Customer Service Rep - MUX', '+92 335 420 0685', '+92 61 6306 862', 'friaz@saudia.com'],
    ['🇵🇰', 'Pakistan', 'ISB', 'Islamabad', 'Malik Omar Khalid', 'Customer Service Rep - ISB', '+92 336 500 4004', '+92 51 9555 6031 / +92 51 9555 6032', 'okhalid@saudia.com'],
    ['🇵🇰', 'Pakistan', 'LHE', 'Lahore', 'Tahir Nazir Butt', 'Senior Customer Service Rep - LHE', '+92 300 442 2122', '+92 42 3661 1451 / +92 42 3661 1453', 'tbutt@saudia.com'],
    ['🇵🇰', 'Pakistan', 'PEW', 'Peshawar', 'Shahid Ahmed Khan', 'Customer Service Rep - PEW', '+92 300 592 2120', '+92 91 525 3531', 'kshahid@saudia.com'],
    ['🇲🇻', 'Maldives', 'MLE', 'Male', 'Ali Ghasan Mohd', 'Senior Customer Service Rep - MLE', '+960 790 3343', '+960 333 00828 / AVAYA 3300826', 'csmle@saudia.com / srcsmle@saudia.com'],
    ['🇮🇳', 'India', 'BOM', 'Mumbai', 'Adel Alenad', 'Mgr Ops India & Bangladesh "A"', '+966 50 625 9000 / +91 773 870 0911', '+91 22 6685 9093', 'mgropsind@saudia.com / aalenad@saudia.com'],
    ['🇮🇳', 'India', 'BOM', 'Mumbai', 'Adil Khan', 'Executive Customer Service Rep - BOM', '+91 986 773 9905', '+91 22 2935 7032', 'qdiak@saudia.com'],
    ['🇮🇳', 'India', 'DEL', 'Delhi', 'Gaurav Rathore', 'Customer Service Rep - DEL', '+91 981 801 1115', '+91 11 2565 2913 / +91 11 4963 8907', 'grathore@saudia.com'],
    ['🇮🇳', 'India', 'COK', 'Kochi', 'Nadar Selveraj', 'Senior Customer Service Rep - COK', '+91 813 895 6263', '+91 484 261 1288 / 261 1290', 'snadar@saudia.com'],
    ['🇮🇳', 'India', 'HYD', 'Hyderabad', 'Mohamed Wahid Ali', 'Senior Customer Service Rep - HYD', '+91 994 922 0001', '+91 40 6660 5555 / 6660 5556', 'alim@saudia.com'],
    ['🇮🇳', 'India', 'LKO', 'Lucknow', 'Sanjay Singh', 'Senior Customer Service Rep - LKO', '+91 962 870 4538', '+91 522 243 9270', 'ssingh@saudia.com'],
    ['🇮🇳', 'India', 'BLR', 'Bengaluru', 'Nitin Krishnamurthy', 'Senior Customer Service Rep - BLR', '+91 990 013 9949', '+91 80 4740 6116', 'nkrishnamurhty@saudia.com'],
    ['🇧🇩', 'Bangladesh', 'DAC', 'Dhaka', 'Samir A. Gadi', 'Station Manager - DAC', '', '+880 2 8901873', 'svcs mgrdac@saudia.com / sagadi@saudia.com'],
    ['🇪🇬', 'Egypt', 'CAI', 'Cairo', 'Turki Alsurayyi', 'Mgr Ops Egypt "A"', '+966 55 518 5500 / +20 102 844 3443', '+2 226 966 667', 'mgropsegypt@saudia.com / talsareea@saudia.com'],
    ['🇪🇬', 'Egypt', 'HBE', 'Alexandria', 'Ehab Abdelraouf', 'Supervisor Customer Services - HBE', '+20 101 222 5515', '+20 34 631 066', 'eabdelrouf@saudia.com'],
    ['🇪🇬', 'Egypt', 'SSH', 'Sharm El Sheikh', 'Abdulmalik Almusfer', 'Station Manager - SSH', '+966 55 505 4740', '+20 2 2696 6676', 'abalmusfer@saudia.com'],
    ['🇪🇹', 'Ethiopia', 'ADD', 'Addis Ababa', 'Saleh Alghamdi', 'Mgr Ops Sudan, Ethiopia & Nigeria "A"', '+966 50 564 0378', '+251 9928 20029', 'mgropssudan@saudia.com / smghamdi@saudia.com'],
    ['🇪🇹', 'Ethiopia', 'ADD', 'Addis Ababa', 'Ahmed Abdulmelik', 'Senior Customer Service Rep - ADD', '+251 929 111 611', '+251 116 650 306', 'stnmgradd@saudia.com / fgebreyesus@saudia.com'],
    ['🇸🇩', 'Sudan', 'KRT', 'Khartoum', 'Ahmed Khalid', 'Executive Customer Service Rep - KRT', '+249 922 585 252', '+249 183 770 491', 'aharif@saudia.com'],
    ['🇸🇩', 'Sudan', 'PZU', 'Port Sudan', 'Mutasem Safwat Kamel', 'Customer Service Rep', '+249 912 532 447', '+249 912 678 800', 'mkamel@saudia.com'],
    ['🇳🇬', 'Nigeria', 'KAN', 'Kano', 'Abdulkadir A. Atiku', 'Supervisor Customer Services - KAN', '+234 813 111 9999', 'NA', 'aatiq@saudia.com / ateeqaliyu@yahoo.com'],
    ['🇲🇦', 'Morocco', 'CMN', 'Casablanca', 'Majed Almajed', 'Mgr Ops Morocco, Tunisia & Algeria "A"', '+966 50 380 8606 / +212 666 012 022', '+212 522 539 191 / AVAYA 245-5460', 'mgropsmorocco@saudia.com / malmajid@saudia.com'],
    ['🇹🇳', 'Tunisia', 'TUN', 'Tunis', 'Mazen Labban', 'Station Manager - TUN "A"', '+966 55 560 6900 / +216 99 408 291', '+216 71 289 455', 'malabban@saudia.com'],
    ['🇹🇳', 'Tunisia', 'TUN', 'Tunis', 'Anis Mellef', 'Customer Service Agent / Acting Supervisor', '+216 22 400 600', '+216 71 289 455', 'stnsupvtun@saudia.com / amellef@saudia.com'],
    ['🇩🇿', 'Algeria', 'ALG', 'Algiers', 'Azeddine Tahir', 'Supervisor Customer Services - ALG', '+213 561 606 334', '+213 21 207 520 / +213 21 509 175', 'aztahir@saudia.com / stnsupvalg@saudia.com'],
    ['🇰🇪', 'Kenya', 'NBO', 'Nairobi', 'Ahmed Almarwani', 'Mgr Ops Kenya, Mauritius, Ethiopia & South Africa, Madagascar "A"', '+966 50 333 0322 / +254 113 408 546', '', 'ahmalmarwani@saudia.com'],
    ['🇿🇦', 'South Africa', 'JNB', 'Johannesburg', 'Richard Omari', 'Senior Customer Service Rep - JNB', '+254 722 731 906 / +254 780 406 570', '+254 709 746 350', 'romari@saudia.com'],
    ['🇲🇺', 'Mauritius', 'MRU', 'Mauritius', 'Yaasir Anona', 'Airport Supervisor - MRU', '+230 5802 1507 / +230 5256 7534', 'NA', 'yanona@saudia.com'],
    ['🇲🇺', 'Mauritius', 'MRU', 'Mauritius', 'Goolamgowhas Oosman', 'Lead Customer Service Agent - MRU', '+230 5754 0471 / +230 5258 2752', 'NA', 'mgoolamgowhas@saudia.com']
  ];

  // Each number in a cell becomes a tap-to-call link (digits and + only); AVAYA extensions stay plain text.
  const numbers = (s, label) => String(s || '').split('/').map(x => x.trim()).filter(x => x && !/^NA$/i.test(x)).map(x => {
    const digits = x.replace(/[^\d+]/g, ''); return digits.length > 5 && /\d/.test(x) && !/AVAYA/i.test(x) ? '<a class="dir-tel" href="tel:' + esc3(digits) + '">' + esc3(x) + '</a>' : /AVAYA/i.test(x) ? '<span class="dir-int">Internal ' + esc3(x.replace(/AVAYA/i,'').trim()) + '</span>' : '<span>' + esc3(x) + '</span>';
  }).join(' · ');
  const mailList = s => String(s || '').split('/').map(x => x.trim()).filter(Boolean);
  const mails = s => mailList(s).map(m => '<span class="dir-mail">' + esc3(m) + '</span>').join('<br>');
  // Call: first dialable office or mobile number. Email: Outlook web compose (opens Outlook, not Gmail).
  const callBtn = r => { const t = [r[6], r[7]].join('/').split('/').map(x => x.trim()).find(x => x.replace(/[^\d+]/g, '').length > 5 && !/AVAYA/i.test(x)); return t ? '<a class="dir-btn" href="tel:' + esc3(t.replace(/[^\d+]/g, '')) + '">📞 Call</a>' : ''; };
  const mailBtn = r => { const l = mailList(r[8]); return l.length ? '<a class="dir-btn" target="_blank" rel="noopener" href="https://outlook.office.com/mail/deeplink/compose?to=' + encodeURIComponent(l.join(';')) + '">✉️ Email (Outlook)</a>' : ''; };

  let scope = 'intl';
  const DOM = []; // domestic contacts (Riyadh, Jeddah, etc.): add rows in the same shape as DIR
  // One contact block inside a station
  function contactHTML(r) {
    return '<div class="dir-row"><div class="dir-name">' + esc3(r[4]) + ' <small class="muted">' + esc3(r[5]) + '</small></div>' +
      (r[6] ? '<div class="dir-nums"><small class="muted">Mobile</small> ' + numbers(r[6]) + '</div>' : '') +
      (r[7] ? '<div class="dir-nums"><small class="muted">Office</small> ' + numbers(r[7]) + '</div>' : '') +
      (r[8] ? '<div class="dir-mails">' + mails(r[8]) + '</div>' : '') +
      '<div class="dir-btns">' + callBtn(r) + mailBtn(r) + '</div></div>';
  }
  // Country -> stations (one per city) -> tap a station to open its contacts
  function rowsHTML(q) {
    const s = String(q || '').trim().toLowerCase();
    if (scope === 'dom' && !DOM.length) return '<div class="notice">No domestic contacts added yet.</div>';
    const list = (scope === 'dom' ? DOM : DIR).filter(r => !s || r.join(' ').toLowerCase().includes(s));
    if (!list.length) return '<div class="notice">No match.</div>';
    const countries = {};
    list.forEach(r => { (countries[r[1]] = countries[r[1]] || []).push(r); });
    return Object.keys(countries).map(c => {
      const stations = {};
      countries[c].forEach(r => { const k = r[2] + '|' + r[3]; (stations[k] = stations[k] || []).push(r); });
      const body = Object.keys(stations).map(k => {
        const rows = stations[k];
        return '<details class="dir-st"><summary><b class="ltr">' + esc3(rows[0][2]) + '</b> <span>' + esc3(rows[0][3]) + '</span> <small class="muted">' + rows.length + '</small></summary>' + rows.map(contactHTML).join('') + '</details>';
      }).join('');
      return '<div class="dir-h"><span class="dir-flag">' + esc3(countries[c][0][0]) + '</span>' + esc3(c) + '</div>' + body;
    }).join('');
  }
  window.dirFilter = function () { const el = document.getElementById('dirlist'); if (el) el.innerHTML = rowsHTML((document.getElementById('dirq') || {}).value); };
  window.dirScope = function (v) { const q = (document.getElementById('dirq') || {}).value || ''; scope = v; window.openDirectory(); const e = document.getElementById('dirq'); if (e) { e.value = q; dirFilter(); } };
  // Flight panel: numbers for the flight's own stations only (origin and destination). No toggle, no search.
  window.stationContacts = function (codes) {
    const list = String(codes || '').toUpperCase().match(/[A-Z]{3}/g) || [];
    const rows = DIR.concat(DOM).filter(r => list.includes(String(r[2]).toUpperCase()));
    const body = rows.length ? rows.map(contactHTML).join('') : '<div class="notice">No contacts for this station.</div>';
    modalPush('Station numbers · ' + list.join(' / '), '<div id="dirlist">' + body + '</div>');
  };
  window.openDirectory = function () {
    modal('Important numbers', '<div class="grid2" style="margin-bottom:10px"><button class="btn' + (scope === 'intl' ? ' primary' : '') + '" onclick="dirScope(\'intl\')">International</button><button class="btn' + (scope === 'dom' ? ' primary' : '') + '" onclick="dirScope(\'dom\')">Domestic</button></div>' + '<input id="dirq" class="ltr" dir="ltr" autocomplete="off" placeholder="Search city, name, country…" oninput="dirFilter()" style="width:100%;margin-bottom:10px">' +
      '<div id="dirlist">' + rowsHTML('') + '</div>');
  };

  const st = document.createElement('style');
  st.textContent = '.dir-h{font-size:13px;font-weight:800;letter-spacing:.3px;color:#9fb6d8;margin:16px 0 4px}' +
    '.dir-row{padding:10px 0;border-bottom:1px solid rgba(120,230,180,.12)}.dir-top{display:flex;gap:8px;align-items:baseline}.dir-top b{color:#6fc8ff}' +
    '.dir-name{font-weight:600;margin-top:2px}.dir-nums{font-size:14px;margin-top:4px;line-height:1.6}.dir-mails{font-size:13px;margin-top:4px;word-break:break-all;color:#8fe6c0}' +
    '.dir-flag{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;overflow:hidden;background:none;border:0;margin-inline-end:10px;font-size:50px;line-height:1;vertical-align:middle;flex:0 0 auto;}.dir-st{padding:8px 0;border-bottom:1px solid rgba(120,230,180,.12)}.dir-st summary{cursor:pointer;list-style:none;font-size:16px;display:flex;gap:8px;align-items:baseline;padding:4px 0}.dir-st summary::-webkit-details-marker{display:none}.dir-st[open] summary{color:#8fe6c0}.dir-st .dir-row{border-bottom:0;padding:6px 0 4px 4px}.dir-tel{color:#6fc8ff;text-decoration:none;font-weight:600}.dir-int{color:#c9b8ff;font-weight:600}.dir-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.dir-btn{display:inline-block;padding:8px 12px;border-radius:10px;border:1px solid rgba(120,230,180,.35);background:rgba(61,220,151,.12);color:#e8fff5;text-decoration:none;font-size:14px;font-weight:700}.dir-mail{color:#8fe6c0;text-decoration:none}';
  document.head.appendChild(st);

  // More: the directory tile first in the grid.
  const _more = window.more;
  window.more = function () {
    const base = _more ? _more.apply(this, arguments) : '';
    try { return base.replace('class="grid2">', 'class="grid2">' + tile('book', 'Important numbers', 'Managers & offices abroad', 'openDirectory()')); } catch (e) { return base; }
  };
})();
