/* Announcements per flight. Each flight opens with its own facts (flight, captain, guest director,
   route, airports, and for international flights currency and local time). Every script from the
   company PDF is listed in phase order, English title first with the Arabic title under it.
   Anything the roster does not know is a [blank] to fill by hand. Source list: announce-data.js. */
(function () {
  // fleet.js may be missing or stale on a phone; never let that break the flight panel
  const fleetOf = t => (typeof window.fleetOf === 'function' ? window.fleetOf(t) : null);
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Airports inside Saudi Arabia (domestic). Everything else is international.
  const KSA = new Set(['JED', 'RUH', 'MED', 'DMM', 'EJH', 'DWD', 'TIF', 'AHB', 'GIZ', 'TUU', 'EAM', 'AJF', 'ELQ', 'HAS', 'ABT', 'YNB', 'RAE', 'WAE', 'URY']);
  // English city names only where they are certain; other codes show the code.
  const EN = { JED: 'Jeddah', RUH: 'Riyadh', MED: 'Madinah', DMM: 'Dammam', TIF: 'Taif', AHB: 'Abha', GIZ: 'Jazan', TUU: 'Tabuk', EAM: 'Najran', AJF: 'Al-Jouf', ELQ: 'Qassim', HAS: 'Hail', ABT: 'Al-Baha', YNB: 'Yanbu', LHR: 'London Heathrow', CAI: 'Cairo', CAN: 'Guangzhou', IST: 'Istanbul', JFK: 'New York JFK', CDG: 'Paris CDG', DXB: 'Dubai', ATH: 'Athens', BKK: 'Bangkok', CGK: 'Jakarta', FCO: 'Rome', MNL: 'Manila', KUL: 'Kuala Lumpur' };
  const CUR = { 'Asia/Riyadh': 'SAR', 'Europe/London': 'GBP', 'Africa/Cairo': 'EGP', 'Asia/Shanghai': 'CNY', 'Europe/Istanbul': 'TRY', 'America/New_York': 'USD', 'Europe/Paris': 'EUR', 'Asia/Dubai': 'AED', 'Europe/Athens': 'EUR', 'Asia/Bangkok': 'THB', 'Asia/Jakarta': 'IDR', 'Europe/Rome': 'EUR', 'Asia/Manila': 'PHP', 'Asia/Kuala_Lumpur': 'MYR' };

  const tzOf = code => (window.tzOf && window.tzOf(code)) || ((typeof airport !== 'undefined' && airport[code]) ? airport[code][1] : '');
  const isDomestic = d => KSA.has(d.origin) && KSA.has(d.dest);
  const cityOf = code => EN[code] || code;
  // Arabic city names for the station list (English city -> Arabic). Used in Arabic announcement text.
  const AR_CITY = {'Jeddah':'جدة','Riyadh':'الرياض','Dammam':'الدمام','Madinah':'المدينة المنورة','Qassim':'القصيم','Taif':'الطائف','Jazan':'جازان','Abha':'أبها','Tabuk':'تبوك','Yanbu':'ينبع','Al Baha':'الباحة','Hail':'حائل','Najran':'نجران','Al Jouf':'الجوف','Bisha':'بيشة','Dawadmi':'الدوادمي','Arar':'عرعر','Gurayat':'القريات','Turaif':'طريف','AlUla':'العلا','Hafr Al Batin':'حفر الباطن','Al Ahsa':'الأحساء','Red Sea':'البحر الأحمر','NEOM':'نيوم','Al Wajh':'الوجه','Cairo':'القاهرة','Alexandria':'الإسكندرية','Sharm El Sheikh':'شرم الشيخ','Hurghada':'الغردقة','Luxor':'الأقصر','Giza':'الجيزة','Istanbul':'إسطنبول','Ankara':'أنقرة','Izmir':'إزمير','Antalya':'أنطاليا','Trabzon':'طرابزون','Dubai':'دبي','Abu Dhabi':'أبوظبي','Doha':'الدوحة','Bahrain':'البحرين','Kuwait':'الكويت','Muscat':'مسقط','Amman':'عمّان','Beirut':'بيروت','Casablanca':'الدار البيضاء','Rabat':'الرباط','Athens':'أثينا','Frankfurt':'فرانكفورت','Munich':'ميونخ','Paris':'باريس','Nice':'نيس','Rome':'روما','Milan':'ميلانو','Madrid':'مدريد','Barcelona':'برشلونة','Vienna':'فيينا','London':'لندن','Manchester':'مانشستر','Geneva':'جنيف','Zurich':'زيورخ','Sarajevo':'سراييفو','Delhi':'دلهي','Mumbai':'مومباي','Hyderabad':'حيدر آباد','Bengaluru':'بنغالور','Chennai':'تشيناي','Kochi':'كوتشي','Kozhikode':'كوزيكود','Thiruvananthapuram':'تيروفانانثابورام','Lucknow':'لكناو','Ahmedabad':'أحمد آباد','Kolkata':'كولكاتا','Karachi':'كراتشي','Islamabad':'إسلام آباد','Lahore':'لاهور','Peshawar':'بيشاور','Multan':'ملتان','Sialkot':'سيالكوت','Dhaka':'دكا','Colombo':'كولومبو','Male':'ماليه','Kathmandu':'كاتماندو','Kabul':'كابول','Kuala Lumpur':'كوالالمبور','Jakarta':'جاكرتا','Bangkok':'بانكوك','Phuket':'بوكيت','Manila':'مانيلا','Singapore':'سنغافورة','Guangzhou':'قوانغتشو','Beijing':'بكين','Shanghai':'شنغهاي','Tokyo':'طوكيو','Seoul':'سيول','Tunis':'تونس','Algiers':'الجزائر','Addis Ababa':'أديس أبابا','Nairobi':'نيروبي','Johannesburg':'جوهانسبرغ','Khartoum':'الخرطوم','Port Sudan':'بورتسودان','Lagos':'لاغوس','Kano':'كانو','Dakar':'داكار','New York':'نيويورك','Washington':'واشنطن','Los Angeles':'لوس أنجلوس','Toronto':'تورونتو','Tashkent':'طشقند','Almaty':'ألماتي','Baku':'باكو','Tbilisi':'تبليسي'};
  // Arabic airport names by station code (used in the Arabic landing announcement).
  const AR_AP = {JED:'مطار الملك عبدالعزيز الدولي',RUH:'مطار الملك خالد الدولي',DMM:'مطار الملك فهد الدولي',MED:'مطار الأمير محمد بن عبدالعزيز الدولي',ELQ:'مطار الأمير نايف بن عبدالعزيز الدولي',TIF:'مطار الطائف الدولي',GIZ:'مطار الملك عبدالله بن عبدالعزيز الدولي',AHB:'مطار أبها الدولي',TUU:'مطار الأمير سلطان بن عبدالعزيز',YNB:'مطار الأمير عبدالمحسن بن عبدالعزيز',ABT:'مطار الباحة',HAS:'مطار حائل الدولي',EAM:'مطار نجران',AJF:'مطار الجوف',BHH:'مطار بيشة',DWD:'مطار الدوادمي',RAE:'مطار عرعر',URY:'مطار القريات',TUI:'مطار طريف',ULH:'مطار العلا الدولي',AQI:'مطار القيصومة',HOF:'مطار الأحساء الدولي',RSI:'مطار البحر الأحمر الدولي',NUM:'مطار نيوم',EJH:'مطار الوجه',CAI:'مطار القاهرة الدولي',HBE:'مطار برج العرب الدولي',SSH:'مطار شرم الشيخ الدولي',HRG:'مطار الغردقة الدولي',LXR:'مطار الأقصر الدولي',SPX:'مطار أبو الهول الدولي',IST:'مطار إسطنبول',SAW:'مطار صبيحة غوكتشن الدولي',ESB:'مطار أسنبوغا الدولي',ADB:'مطار عدنان مندريس الدولي',AYT:'مطار أنطاليا',TZX:'مطار طرابزون',DXB:'مطار دبي الدولي',AUH:'مطار زايد الدولي',DOH:'مطار حمد الدولي',BAH:'مطار البحرين الدولي',KWI:'مطار الكويت الدولي',MCT:'مطار مسقط الدولي',AMM:'مطار الملكة علياء الدولي',BEY:'مطار رفيق الحريري الدولي',CMN:'مطار محمد الخامس الدولي',RBA:'مطار الرباط سلا',ATH:'مطار أثينا الدولي',FRA:'مطار فرانكفورت',MUC:'مطار ميونخ',CDG:'مطار شارل ديغول',NCE:'مطار نيس كوت دازور',FCO:'مطار فيوميتشينو',MXP:'مطار ماربينسا',MAD:'مطار مدريد باراخاس',BCN:'مطار برشلونة إل برات',VIE:'مطار فيينا الدولي',LHR:'مطار هيثرو',MAN:'مطار مانشستر',GVA:'مطار جنيف',ZRH:'مطار زيورخ',SJJ:'مطار سراييفو الدولي',DEL:'مطار إنديرا غاندي الدولي',BOM:'مطار تشاتراباتي شيفاجي الدولي',HYD:'مطار راجيف غاندي الدولي',BLR:'مطار كمبيغودا الدولي',MAA:'مطار تشيناي الدولي',COK:'مطار كوتشي الدولي',CCJ:'مطار كاليكوت الدولي',TRV:'مطار ثيروفانانثابورام الدولي',LKO:'مطار لكناو الدولي',AMD:'مطار سردار فالابهاي باتيل الدولي',CCU:'مطار نيتاجي سوبهاس تشاندرا بوس الدولي',KHI:'مطار جناح الدولي',ISB:'مطار إسلام آباد الدولي',LHE:'مطار علامة إقبال الدولي',PEW:'مطار باشا خان الدولي',MUX:'مطار ملتان الدولي',SKT:'مطار سيالكوت الدولي',DAC:'مطار حضرت شاه جلال الدولي',CMB:'مطار باندارانايكي الدولي',MLE:'مطار فيلانا الدولي',KTM:'مطار تريبهوفان الدولي',KBL:'مطار كابول الدولي',KUL:'مطار كوالالمبور الدولي',CGK:'مطار سوكارنو هاتا الدولي',BKK:'مطار سوفارنابومي',HKT:'مطار بوكيت الدولي',MNL:'مطار نينوي أكينو الدولي',SIN:'مطار تشانغي',CAN:'مطار بايون الدولي',PEK:'مطار بكين الدولي',PVG:'مطار بودونغ الدولي',NRT:'مطار ناريتا الدولي',ICN:'مطار إنتشون الدولي',TUN:'مطار تونس قرطاج الدولي',ALG:'مطار هواري بومدين الدولي',ADD:'مطار بولي الدولي',NBO:'مطار جومو كينياتا الدولي',JNB:'مطار أو آر تامبو الدولي',KRT:'مطار الخرطوم الدولي',PZU:'مطار بورتسودان الدولي الجديد',LOS:'مطار مرتالا محمد الدولي',KAN:'مطار مالم أمينو كانو الدولي',DKR:'مطار بلايز ديانيه الدولي',JFK:'مطار جون اف كينيدي الدولي',IAD:'مطار دالاس الدولي',LAX:'مطار لوس أنجلوس الدولي',YYZ:'مطار بيرسون الدولي',TAS:'مطار إسلام كريموف الدولي',ALA:'مطار ألماتي الدولي',GYD:'مطار حيدر علييف الدولي',TBS:'مطار تبليسي الدولي'};
  const arApName = code => AR_AP[code] || ('مطار ' + arCity(code));
  const arCity = code => { const en = (window.STN && window.STN[code] && window.STN[code][0]) || ''; if (AR_CITY[en]) return AR_CITY[en]; return (typeof airport !== 'undefined' && airport[code]) ? airport[code][0] : ''; };

  // Captain name from the crew list (rank CA). Crew lines are "CA · NAME · ID …".
  function captainOf(d) {
    const line = String(d.crew || '').split('\n').find(l => (l.split('·')[0] || '').trim() === 'CA');
    return line ? (line.split('·')[1] || '').trim() : '';
  }
  function gdFirstName() {
    const n = String((S.prefs && S.prefs.name) || '').trim();
    return n ? n.split(/\s+/)[0] : '';
  }
  const hm = min => { const m = Math.max(0, Math.round(+min || 0)); return { h: Math.floor(m / 60), m: m % 60 }; };

  // Fill slot: a green value if the roster has it, otherwise a visible blank to type in.
  const slot = (v, label) => v ? '<span class="an-fill">' + esc2(v) + '</span>' : '<span class="an-blank">[' + esc2(label) + ']</span>';

  // Arrival local time (HH:MM at the destination) and the destination's English airport name.
  const nowLocal = d => (d.dest && tzOf(d.dest)) ? new Intl.DateTimeFormat('en-GB', { timeZone: tzOf(d.dest), hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()) : '';
  const localTime = d => (typeof end === 'function' && d.origin && tzOf(d.dest)) ? new Intl.DateTimeFormat('en-GB', { timeZone: tzOf(d.dest), hour: '2-digit', minute: '2-digit', hour12: false }).format(end(d)) : '';
  // Timing phrases (after take-off, before landing, after welcome announcement...) shown in a highlight colour.
  const WHEN_RE = /\b(?:immediately\s+)?(?:after|before|during|prior to|upon)\s+(?:(?:the|a|all)\s+)?(?!(?:on|in|for|to|and|or|with|at|from|by|is|are|be|made|turned|if|when|that|which|of|the|a|all|inbound|domestic|international)\b)[\w\u2019'-]+(?:\s+(?!(?:on|in|for|to|and|or|with|at|from|by|is|are|be|made|turned|if|when|that|which|of|the|a|all|inbound|domestic|international)\b)[\w\u2019'-]+){0,2}/gi;
  const whenHL = txt => esc2(txt || '').replace(WHEN_RE, m => '<mark class="an-when">' + m.trim() + '</mark>');
  const whenStyle = document.createElement('style');
  whenStyle.textContent = 'mark.an-when{background:rgba(255,196,80,.16);color:#ffd27a;border-radius:6px;padding:0 4px;font-weight:700}';
  document.head.appendChild(whenStyle);
  const TT = (en, ar) => (typeof isEN === 'function' && isEN() ? en : ar);
  const apName = code => (window.STN && window.STN[code] && window.STN[code][1]) || '';

  // Facts shown at the top of each flight's announcements.
  function factsOf(d) {
    const dom = isDomestic(d);
    const rows = [
      ['Flight', esc2(d.no || '')], ['Captain', slot(captainOf(d), 'captain')], ['Guest Director', slot(gdFirstName(), 'first name')],
      ['From', esc2(cityOf(d.origin)) + ' <small class="muted">' + esc2(arCity(d.origin)) + '</small>'],
      ['To', esc2(cityOf(d.dest)) + ' <small class="muted">' + esc2(arCity(d.dest)) + '</small>']
    ];
    if (!dom) {
      const cur = CUR[tzOf(d.dest)] || '';
      rows.push(['Local time at arrival', localTime(d) ? esc2(localTime(d)) + ' <small class="muted">' + esc2(tzOf(d.dest)) + '</small>' : slot('', 'local time')]);
      rows.push(['Currency', cur ? esc2(cur) : slot('', 'currency')]);
    }
    rows.push(['Temperature', '<span class="an-blank small">[°C]</span>']);
    return '<div class="an-facts">' + rows.map(r => '<div><span class="muted small">' + r[0] + '</span><b>' + r[1] + '</b></div>').join('') + '</div>';
  }

  // The welcome script (English, company file) with the flight's own details filled in.
  function welcomeHTML(d) {
    const t = hm(d.minutes);
    return '<p>“Good morning/afternoon/evening, and welcome on board, ladies and gentlemen. My name is ' + slot(gdFirstName(), 'first name') +
      ', your Guest Director. On behalf of Captain ' + slot(captainOf(d), 'captain') + ' and our crew, we are delighted to have you with us on SAUDIA flight SV ' +
      slot(String(d.no || '').replace(/^SV\s*/i, ''), 'flight') + ' to airport ' + slot(apName(d.dest), 'airport name') + ' in ' + slot(cityOf(d.dest), 'city/country') + '. Our journey today will take us ' +
      slot(t.h ? String(t.h) : '', 'hours') + ' hours and ' + slot(String(t.m), 'minutes') + ' minutes.</p>' +
      '<p>As members of the SkyTeam alliance and in appreciation of your loyalty, SAUDIA extends a special welcome to our Al-Fursan, Elite, and Elite Plus members.</p>' +
      '<p class="an-note">(The following announcement shall be made if an In-flight Chef [and Butler] is on board)</p>' +
      '<p>For those travelling in our premium cabins, SAUDIA is proud to elevate your experience with exceptional hospitality, including an In-Flight Chef in Business Class [and First Suite, as well as a Butler serving our First Suite guests].</p>' +
      '<p>Our Cabin Crew are pleased to assist you in multiple languages to make your flight as comfortable as possible, including ' + slot('', 'language') + ' and ' + slot('', 'language') + '. Please let us know if we can be of assistance.</p>' +
      '<p>Thank you for choosing SAUDIA. We hope you enjoy your journey with us.”</p>';
  }

  const st = document.createElement('style');
  st.textContent = '.an-fill{color:#3ddc97;font-weight:600}.an-blank{background:#ffc65c22;color:#ffc65c;border-radius:4px;padding:0 3px}' +
    '.an-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin:6px 0 10px}.an-facts div{display:grid;gap:1px}' +
    '.an-list details{border-top:1px solid rgba(255,255,255,.07);padding:8px 0}.an-list summary{cursor:pointer;list-style:none;display:grid;gap:2px}' +
    '.an-list summary::-webkit-details-marker{display:none}.an-ar{direction:rtl;text-align:right;color:var(--muted);font-size:13px}' +
    '.an-tag{font-size:11px;color:#8e8e98}.an-tag.an-cc,.an-dest summary .an-tag.an-cc{color:#5aa9ff!important;font-weight:700}.an-chip2.an-cc{border-color:#5aa9ff!important;box-shadow:inset 3px 0 0 #5aa9ff!important}.an-chip2.an-cc small{color:#5aa9ff!important}.an-txt{font-size:14px;line-height:1.5;margin-top:6px}.an-h{font-size:12px;letter-spacing:1.5px;color:#8e8e98;margin:14px 0 2px}' +
    '.an-bar{display:flex;justify-content:flex-end;margin:0 0 10px}.an-mini{padding:4px 10px!important;font-size:12px!important;opacity:.9}' +
    '.an-note{color:#8fa3c2;font-size:13px}.an-ar-body p,.an-txt p{margin:0 0 8px}.an-ar-body{direction:rtl;text-align:right;font-size:15px;line-height:1.9;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.08);color:#dfe7f3}' +
    '.an-dest summary{display:block;line-height:1.4}.an-dest summary>b{display:block;font-size:16px;font-weight:700;color:#f2f6fc}.an-dest summary .an-ar{display:block;direction:rtl;text-align:right;font-size:15px;margin-top:4px;color:#b9c8dd}.an-dest summary .an-tag{display:block;margin-top:6px;font-size:12px;color:#8fa3c2}.an-dest .an-txt{font-size:14px;line-height:1.5;margin-top:8px}' +
    '.an-chips2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.an-chip2{text-align:start;padding:10px;border-radius:12px;border:1px solid rgba(120,230,180,.25);background:rgba(255,255,255,.04);color:#f2f6fc;font-size:13px;font-weight:600;line-height:1.3;font-family:inherit}.an-chip2 small{display:block;color:#8fa3c2;font-weight:400;margin-top:3px;font-size:11px}' +
    'html body .an-chips2{grid-template-columns:1fr!important;gap:6px!important}html body .an-chip2{display:block!important;width:100%!important;height:auto!important;min-height:0!important;aspect-ratio:auto!important;border-radius:14px!important;padding:12px 34px 12px 14px!important;position:relative!important;text-align:start!important;background:rgba(255,255,255,.05)!important;box-shadow:none!important;font-size:15px!important;line-height:1.35!important}html body .an-chip2::after{content:"›";position:absolute;inset-inline-end:14px;top:50%;transform:translateY(-50%);font-size:22px;color:#8fa3c2}html body .an-chip2 small{font-size:12px!important}' +
    'html body .hot-chip{display:flex!important;align-items:center;gap:12px;width:100%!important;margin-top:8px;padding:12px 14px!important;border-radius:14px!important;border:1px solid rgba(120,230,180,.2)!important;background:rgba(255,255,255,.05)!important;color:#f2f6fc!important;text-align:start!important;font-family:inherit;box-shadow:none!important;height:auto!important}.hot-ic{font-size:22px}.hot-t{flex:1;display:flex;flex-direction:column;min-width:0}.hot-t b{font-size:15px}.hot-t small{color:#8fa3c2;font-size:12px;margin-top:2px}.hot-go{color:#8fa3c2;font-size:22px}.hot-addr{color:#b9c8dd;font-size:14px;line-height:1.5;margin-bottom:10px}.hot-tags{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.hot-tags span{font-size:12px;padding:4px 10px;border-radius:999px;background:rgba(61,220,151,.14);color:#8fe6c0}' +
    'html body .hot-more[hidden]{display:none!important}html body .hot-more{margin:-2px 2px 10px;padding:12px 14px;border-radius:0 0 14px 14px;background:rgba(255,255,255,.03)}' +
    'html body .fd-panel .fd-crew-green{background:linear-gradient(135deg,#3ddc97 0%,#1fbf7a 100%)!important;color:#03121f!important;border:0!important;border-radius:14px!important;font-weight:800!important;margin:4px 0}html body .fd-crew-green span{color:#03121f!important}html body .fd-crew-green .fd-chev{color:#03121f!important}';
  document.head.appendChild(st);

  // Arabic welcome script (FAIC version, company file), filled from the roster.
  function arWelcomeHTML(d) {
    const t = hm(d.minutes), fl = String(d.no || '').replace(/^SV\s*/i, '');
    return '<p>ضيوفنا الأعزاء، السلام عليكم ورحمة الله تعالى وبركاته، مرحباً بكم على متن الطائرة. انا ' + slot(gdFirstName(), 'first name') + '، مدير/مديرة المقصورة. نيابةً عن قائد الطائرة الكابتن ' + slot(captainOf(d), 'captain') +
      ' وطاقم الرحلة، يسعدنا أن تكونوا معنا على متن رحلة السعودية ' + slot(fl, 'flight') + ' والمتجهة بإذن الله تعالى إلى مطار ' + slot(arApName(d.dest), 'airport name') + ' في مدينة ' + slot(arCity(d.dest), 'city/country') +
      '. ستستغرق رحلتنا اليوم ' + slot(t.h ? String(t.h) : '', 'hours') + ' ساعات و' + slot(String(t.m), 'minutes') + ' دقيقة/دقائق.</p>' +
      '<p>نيابة عن السعودية وتحالف سكاي تيم وتقديراً لولائكم، تتوجه السعودية بترحيب خاص لأعضاء الفرسان، وبرنامج ايليت وإيليت بلس.</p>' +
      '<p class="an-note">(يتم الإعلان التالي إذا كان هناك طاهٍ جوي [والمضيف الشخصي] على متن الطائرة)</p>' +
      '<p>للضيوف في مقصوراتنا الفاخرة، تفخر السعودية بتعزيز تجربتكم بضيافة استثنائية، بما في ذلك الطاهي الجوي في درجتي الجناح والأعمال [والمضيف الشخصي في درجة الجناح].</p>' +
      '<p>كما يسرنا لفت انتباهكم لوجود ملاحين يتحدثون اللغة ' + slot('', 'language') + ' واللغة ' + slot('', 'language') + ' واللغة ' + slot('', 'language') + '. شكراً لاختياركم السعودية. نأمل أن تستمتعوا برحلتكم معنا.</p>';
  }
  // Delegated welcome (said by a delegated cabin crew member on behalf of the Guest Director): own wording, no GD self-introduction.
  function delWelcomeHTML(d) {
    const t = hm(d.minutes);
    return '<p>“Good morning/afternoon/evening, and welcome on board, ladies and gentlemen. On behalf of Captain ' + slot(captainOf(d), 'captain') + ', our Guest Director Mr./Ms. ' + slot(gdFirstName(), 'first name') + ', and our crew, we are delighted to have you with us on SAUDIA flight SV ' +
      slot(String(d.no || '').replace(/^SV\s*/i, ''), 'flight') + ' to airport ' + slot(apName(d.dest), 'airport name') + ' in ' + slot(cityOf(d.dest), 'city/country') + '. Our journey today will take us ' +
      slot(t.h ? String(t.h) : '', 'hours') + ' hours and ' + slot(String(t.m), 'minutes') + ' minutes.</p>' +
      '<p>As members of the SkyTeam alliance and in appreciation of your loyalty, SAUDIA extends a special welcome to our Al-Fursan, Elite, and Elite Plus members.</p>' +
      '<p class="an-note">(The following announcement shall be made if an In-flight Chef [and Butler] is on board)</p>' +
      '<p>For those travelling in our premium cabins, SAUDIA is proud to elevate your experience with exceptional hospitality, including an In-Flight Chef in Business Class [and First Suite, as well as a Butler serving our First Suite guests].</p>' +
      '<p>Our Cabin Crew are pleased to assist you in multiple languages to make your flight as comfortable as possible, including ' + slot('', 'language') + ' and ' + slot('', 'language') + '. Please let us know if we can be of assistance.</p>' +
      '<p>Thank you for choosing SAUDIA. We hope you enjoy your journey with us.”</p>';
  }
  function delArWelcomeHTML(d) {
    const t = hm(d.minutes), fl = String(d.no || '').replace(/^SV\s*/i, '');
    return '<p class="an-note">(يتم الإعلان التالي من قبل المضيف الجوي المفوض نيابةً عن مدير المقصورة)</p>' +
      '<p>ضيوفنا الأعزاء، السلام عليكم ورحمة الله تعالى وبركاته، مرحباً بكم على متن الطائرة. نيابةً عن قائد الطائرة الكابتن ' + slot(captainOf(d), 'captain') + '، ومدير/مديرة المقصورة ' + slot(gdFirstName(), 'first name') +
      ' وطاقم الرحلة، يسعدنا أن تكونوا معنا على متن رحلة السعودية ' + slot(fl, 'flight') + ' والمتجهة بإذن الله تعالى إلى مطار ' + slot(arApName(d.dest), 'airport name') + ' في مدينة ' + slot(arCity(d.dest), 'city/country') +
      '. ستستغرق رحلتنا اليوم ' + slot(t.h ? String(t.h) : '', 'hours') + ' ساعات و' + slot(String(t.m), 'minutes') + ' دقيقة/دقائق.</p>' +
      '<p>نيابة عن السعودية وتحالف سكاي تيم وتقديراً لولائكم، تتوجه السعودية بترحيب خاص لأعضاء الفرسان، وبرنامج ايليت وإيليت بلس.</p>' +
      '<p class="an-note">(يتم الإعلان التالي إذا كان هناك طاهٍ جوي [والمضيف الشخصي] على متن الطائرة)</p>' +
      '<p>للضيوف في مقصوراتنا الفاخرة، تفخر السعودية بتعزيز تجربتكم بضيافة استثنائية، بما في ذلك الطاهي الجوي في درجتي الجناح والأعمال [والمضيف الشخصي في درجة الجناح].</p>' +
      '<p>كما يسرنا لفت انتباهكم لوجود ملاحين يتحدثون اللغة ' + slot('', 'language') + ' واللغة ' + slot('', 'language') + ' واللغة ' + slot('', 'language') + '. شكراً لاختياركم السعودية. نأمل أن تستمتعوا برحلتكم معنا.</p>';
  }
  // Landing script (EN and AR), with the destination airport name, local time and temperature.
  // Landing continuation (company landing announcement, after the first part) and delay notices.
  const LAND_CONT_EN = ['As we taxi to the gate, we ask that you remain seated with your seatbelt fastened until the captain has turned the seatbelt sign off.', 'On behalf of SAUDIA and the SkyTeam alliance, we extend our heartfelt appreciation for choosing to fly with us. It has been our pleasure to have you on board, and we look forward to welcoming you again soon.', 'Before you leave us, please take a moment to ensure you have all your belongings with you. Should you need any assistance, our crew is here to help.', 'As a courtesy to your fellow guests, we kindly ask that you allow those seated in the rows ahead of you to disembark first.'];
  const LAND_CONT_AR = ['ضيوفنا الأعزاء، المرجو إبقاء أحزمة مقاعدكم مربوطة، حتى تُطفأ إشارة ربط الأحزمة.', 'نيابة عن السعودية وتحالف سكاي تيم وحلفائنا حول العالم، نشكركم لمشاركتكم الرحلة معنا. فلقد سعدنا بوجودكم ونأمل أن نراكم قريباً على متن إحدى رحلاتنا.', 'نرجو التأكد من اصطحاب جميع أمتعتكم الشخصية قبل مغادرة الطائرة. وإذا احتجتم أي مساعدة، طاقم المقصورة هنا لخدمتكم.', 'مجاملة منكم للضيوف الآخرين، يرجى التكرم بإعطاء الأولوية للضيوف في الصفوف التي أمامكم لمغادرة الطائرة أولاً.'];
  const DELAY_NOTICES = {
    dep: { h: 'Departure delayed', en: 'Dear guests, on behalf of SAUDIA, we sincerely apologize for the delay in our departure today. Thank you for your patience and understanding.', ar: 'ضيوفنا الأعزاء، نيابة عن السعودية، نود أن نتقدم بإعتذارنا لكم عن التأخير الذي طرأ على موعد اقلاع رحلتنا والخارج عن ارادتنا، شاكرين ومقدرين لكم حُسن تفهمكم.' },
    depOnTime: { h: 'Departure delayed, arrival on time', en: 'Dear guests, we are pleased to inform you that we have arrived on time at our destination, despite the earlier delay.', ar: 'ضيوفنا الأعزاء، يسرنا ابلاغكم بوصولنا في الوقت المحدد لهذه الرحلة برغم التأخير الذي حصل على موعد الإقلاع.' },
    arr: { h: 'Arrival delayed', en: 'Dear guests, on behalf of SAUDIA, we sincerely apologize for the delay in our arrival today. Thank you for your patience and understanding.', ar: 'ضيوفنا الأعزاء، نيابة عن السعودية، نود أن نتقدم بإعتذارنا لكم عن التأخير الذي طرأ على موعد وصول الرحلة والخارج عن ارادتنا، شاكرين ومقدرين لكم حُسن تفهمكم.' },
    early: { h: 'Arrived ahead of schedule', en: 'Dear guests, we are pleased to announce that we have arrived ahead of schedule. Thank you again for flying with SAUDIA.', ar: 'ضيوفنا الأعزاء، يسرنا أن نخبركم بوصولنا قبل الوقت المحدد لهذه الرحلة، ونشكركم مرة أخرى لاختياركم السعودية.' }
  };
  // Delay state: d.delay is minutes (positive late, negative early); d.etd is set when the departure time changed.
  function delayNoticeHTML(d) {
    if (!d || !isFlight(d)) return '';
    const dl = +d.delay || 0, late = dl >= 5, early = dl < 0, depChanged = !!d.etd;
    const keys = [];
    if (depChanged && late) keys.push('dep');
    if (depChanged && !late) keys.push('depOnTime');
    if (late) keys.push('arr');
    if (early) keys.push('early');
    return keys.map(k => { const x = DELAY_NOTICES[k]; return '<div class="notice an-delay"><b>' + esc2(x.h) + '</b><div class="an-txt">' + esc2(x.en) + '</div><div class="an-ar-body" dir="rtl">' + esc2(x.ar) + '</div></div>'; }).join('');
  }
  function landingHTML(d) {
    const lt = nowLocal(d);
    if (d.dest) setTimeout(async () => { const t = window.wxTemp ? await window.wxTemp(d.dest) : null; if (t == null) return; document.querySelectorAll('.an-wx[data-wx="' + d.dest + '"]').forEach(el => { el.textContent = t; el.classList.remove('an-blank'); }); }, 0);
    const en = 'Dear guests, welcome to ' + slot(apName(d.dest), 'airport name') + ' in ' + slot(cityOf(d.dest), 'city/country') + '. The local time is ' + slot(lt, 'time') +
      ', and the outside temperature is <span class="an-blank an-wx" data-wx="' + d.dest + '">[temperature]</span> degrees centigrade.';
    const ar = 'ضيوفنا الأعزاء، مرحباً بكم في ' + slot(arApName(d.dest), 'airport name') + ' في ' + slot(arCity(d.dest), 'city/country') + '، حيث التوقيت المحلي هو الساعة ' + slot(lt, 'time') +
      ' ودرجة الحرارة الخارجية ' + '<span class="an-blank an-wx" data-wx="' + d.dest + '">[temperature]</span>' + ' درجة مئوية.';
    const contEn = LAND_CONT_EN.concat(['Thank you, and enjoy your time in ' + cityOf(d.dest) + '.']);
    const contAr = LAND_CONT_AR.concat(['نتمنى لكم وقتاً ممتعاً في ' + arCity(d.dest) + '. وشكراً.']);
    return { en: en + '<br><br>' + contEn.join('<br><br>'), ar: ar + '<br><br>' + contAr.join('<br><br>') };
  }
  const arBox = html => '<div class="an-ar-body" dir="rtl">' + html + '</div>';

  // Flight-specific body text: welcome and landing in English and Arabic, filled from the roster; the rest is the PDF note.
  function bodyOf(item, d) {
    if (/^Welcome announcement \(delegated\)/.test(item.en)) return delWelcomeHTML(d) + arBox(delArWelcomeHTML(d));
    if (/^Welcome announcement/.test(item.en)) return welcomeHTML(d) + arBox(arWelcomeHTML(d));
    if (/^Landing announcement \((cabin crew|FAIC)\)/.test(item.en)) { const L = landingHTML(d); return '<p>' + L.en + '</p>' + arBox(L.ar); }
    return item.note ? esc2(item.note) : '<span class="muted">Read as written in the company script.</span>';
  }

  // Only the welcome and landing scripts appear inside a flight, to keep it short.
  const KEEP = it => /^Welcome announcement/.test(it.en) || /^Landing announcement \((cabin crew|FAIC)\)/.test(it.en);
  function listFor(d) {
    return (window.ANN_SECTIONS || []).map(sec => sec[1].filter(KEEP).length ? '<div class="an-h">' + esc2(sec[0]).toUpperCase() + '</div><div class="an-list">' +
      sec[1].filter(KEEP).map(it => '<details><summary><b>' + esc2(it.en) + '</b><span class="an-ar">' + esc2(it.ar) + '</span>' +
        '<span class="an-tag' + (it.t === 'CC' ? ' an-cc' : '') + '">' + esc2(annTag(it)) + ' · ' + whenHL(it.when) + '</span></summary>' +
        '<div class="an-txt">' + bodyOf(it, d) + '</div></details>').join('') + '</div>' : '').join('');
  }

  function upcoming() {
    const now = Date.now();
    return S.duties.filter(d => isFlight(d) && departure(d) > now).sort((a, b) => departure(a) - departure(b)).slice(0, 8);
  }

  // More > Announcements: the full library (63 scripts, company file order). Search, language switch, and quick chips.
  let annLang = 'all';
  const annTag = it => it.t === 'FAIC' ? 'GD / FAIC' : it.t === 'DEL' ? 'Delegated crew' : it.t === 'REC' ? 'Pre-recorded' : it.t === 'CC' ? 'Onboard reminder' : 'Reference';
  function annRender() {
    const el = document.getElementById('annlist'); if (!el) return;
    const q = ((document.getElementById('annq') || {}).value || '').trim().toLowerCase();
    let shown = 0;
    const html = (window.ANN_SECTIONS || []).map(sec => {
      const items = sec[1].filter(it => !q || (it.en + ' ' + it.ar + ' ' + it.note + ' ' + it.at + ' ' + it.when).toLowerCase().includes(q));
      if (!items.length) return '';
      shown += items.length;
      return '<div class="an-h">' + esc2(sec[0]).toUpperCase() + '</div><div class="an-list">' + items.map(it =>
        '<details><summary><b>' + esc2(it.en) + '</b><span class="an-ar" dir="rtl">' + esc2(it.ar) + '</span>' +
        '<span class="an-tag' + (it.t === 'CC' ? ' an-cc' : '') + '">' + esc2(annTag(it)) + (it.when ? ' · ' + whenHL(it.when) : '') + '</span></summary>' +
        (annLang !== 'ar' ? '<div class="an-txt">' + (it.note ? esc2(it.note) : '<span class="muted">—</span>') + '</div>' : '') +
        (annLang !== 'en' ? '<div class="an-ar-body" dir="rtl">' + (it.at ? esc2(it.at) : '<span class="muted">لا يوجد نص عربي لهذا الإعلان في الملف</span>') + '</div>' : '') +
        '</details>').join('') + '</div>';
    }).join('');
    el.innerHTML = shown ? html : '<div class="notice">No match.</div>';
  }
  window.annFilter = annRender;
  window.annSet = function (l) { annLang = l; document.querySelectorAll('.an-seg button').forEach(b => b.classList.toggle('on', b.getAttribute('data-l') === l)); annRender(); };
  window.annChip = function (q) { const i = document.getElementById('annq'); if (i) i.value = q; annRender(); };
  window.openAnnounce = function () {
    annLang = 'all';
    const chips = ['Welcome', 'Landing', 'Seat belt', 'Delay', 'Safety', 'Entering KSA', 'Iftar', 'Ihram', 'Internet', 'Umrah'];
    modal('Announcements',
      '<input id="annq" dir="auto" autocomplete="off" placeholder="Search: welcome, delay, iftar, USA…" oninput="annFilter()" style="width:100%;margin-bottom:10px">' +
      '<div class="an-seg" style="display:flex;gap:6px;margin-bottom:10px">' +
      '<button class="btn on" data-l="all" onclick="annSet(\'all\')">الكل / All</button>' +
      '<button class="btn" data-l="ar" onclick="annSet(\'ar\')">عربي</button>' +
      '<button class="btn" data-l="en" onclick="annSet(\'en\')">English</button></div>' +
      '<div class="an-chips" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">' + chips.map(c => '<button class="btn an-mini" onclick="annChip(\'' + c + '\')">' + c + '</button>').join('') + '</div>' +
      '<div id="annlist"></div>');
    annRender();
  };

  window.openAnnounceFor = function (id) {
    const d = S.duties.find(x => x.id === id);
    if (!d) return;
    modal('Announcements · ' + (d.no || ''), '<div class="an-bar"><button class="btn an-mini" onclick="trackOpen(\'' + esc2(String(d.no || '').replace(/\s+/g, '')) + '\')">Track plane</button></div>' + factsOf(d) + listFor(d));
  };

  // Flight detail: the announcements and the live plane button sit inside each flight.
  const _openTrip = window.openTrip;
  window.openTrip = function (id, day) {
    const r = _openTrip.apply(this, arguments);
    try {
      const d = S.duties.find(x => x.id === id);
      /* floating radar removed: the track button lives only in the flight panel */
      const body = document.getElementById('modalBody');
      if (d && body && !body.querySelector('.an-bar')) {
        const no = String(d.no || '').replace(/\s+/g, '');
        body.insertAdjacentHTML('afterbegin', '<div class="an-bar"><button class="btn an-mini" onclick="openAnnounceFor(\'' + esc2(d.id) + '\')">Announcements</button></div>');
      }
    } catch (e) {}
    return r;
  };

  // Floating radar inside the open trip: a plane while it is coming or in the air, a globe once it is on the ground.
  // The label above says the time left to landing (or where it is), and the tap opens the live tracker for that flight.
  const ksaHM = t => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hour12: false }).format(t);
  const leftTxt = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm'; };
  function placeRadar(d) {
    const dlg = document.getElementById('dialog'); if (!dlg) return;
    let box = document.getElementById('trip-radar');
    if (box) box.remove();
    if (!d || !isFlight(d)) return;
    const now = Date.now(), dep = departure(d), arr = end(d), no = String(d.no || '').replace(/\s+/g, '');
    let label, icon = '✈', cls = '';
    if (now < dep) label = 'Departs in <b>' + leftTxt(dep - now) + '</b>';
    else if (now <= arr) { label = 'Lands in <b>' + leftTxt(arr - now) + '</b><small>' + ksaHM(arr) + ' KSA</small>'; }
    else { icon = '🌍'; cls = ' landed'; label = 'On ground · ' + esc2(d.dest || '') + '<small>' + ksaHM(arr) + ' KSA</small>'; }
    box = document.createElement('div');
    box.id = 'trip-radar';
    box.setAttribute('data-id', d.id);
    box.className = 'tr-wrap' + cls;
    box.innerHTML = '<span class="tr-tag">' + label + '</span><button class="tr-btn" aria-label="Track ' + esc2(no) + '" onclick="radarOpen(\'' + esc2(d.id) + '\')">' + icon + '</button>';
    dlg.appendChild(box);
  }
  const trStyle = document.createElement('style');
  trStyle.textContent = '#trip-radar{position:fixed;right:14px;bottom:24px;z-index:5;display:flex;flex-direction:column;align-items:flex-end;gap:6px}' +
    '.tr-btn{width:52px;height:52px;border-radius:50%;border:0;background:linear-gradient(135deg,#3ddc97,#8a8cff);font-size:22px;box-shadow:0 8px 24px #0008;cursor:pointer}' +
    '.tr-wrap.landed .tr-btn{background:linear-gradient(135deg,#3ddc97,#2aa77a)}' +
    '.tr-tag{font-size:12px;font-weight:700;background:#0b1118ee;border:1px solid #1f2a37;border-radius:999px;padding:4px 10px;color:#e7edf5;white-space:nowrap}' +
    '.tr-tag small{color:#8b98a9;font-weight:500;margin-inline-start:4px}';
  document.head.appendChild(trStyle);
  setInterval(() => { const box = document.getElementById('trip-radar'); if (!box) return; const id = box.getAttribute('data-id'); const d = id && S.duties.find(x => x.id === id); if (d) placeRadar(d); }, 30000);

  // Flight detail: the Live Flight Status card becomes a small panel: Crew on flight, then the radar (right)
  // with the Announcements button under it. The old Crew button at the bottom is removed.
  function radarParts(d) {
    const now = Date.now(), dep = departure(d), arr = end(d), no = String(d.no || '').replace(/\s+/g, '');
    let label, icon = '✈';
    if (now < dep) label = 'Departs in <b>' + leftTxt(dep - now) + '</b>';
    else if (now <= arr) label = 'Lands in <b>' + leftTxt(arr - now) + '</b><small>' + ksaHM(arr) + ' KSA</small>';
    else { icon = '🌍'; label = 'On ground · ' + esc2(d.dest || '') + '<small>' + ksaHM(arr) + ' KSA</small>'; }
    return { label, icon, no };
  }
  const _fdOuter = window.flightDetail;
  // If something redraws the old flight card after this panel is built (slow live-status load on a phone),
  // put the new panel back. Limited to 3 tries per flight so it can never loop.
  let fdLast = null, fdTries = 0;
  const mbox = document.getElementById('modalBody');
  if (mbox) new MutationObserver(() => {
    if (!fdLast || fdTries >= 3) return;
    const h = [...mbox.querySelectorAll('h3')].some(x => /Live Flight Status|حالة الرحلة/.test(x.textContent));
    if (h && !mbox.querySelector('.fd-panel')) { fdTries++; window.flightDetail(fdLast); }
  }).observe(mbox, { childList: true, subtree: true });
  window.flightDetail = function (id) {
    if (id !== fdLast) { fdLast = id; fdTries = 0; }
    const r = _fdOuter.apply(this, arguments);
    try {
      const d = S.duties.find(x => x.id === id);
      const body = document.getElementById('modalBody');
      if (!d || !body || !isFlight(d)) return r;
      const head = [...body.querySelectorAll('h3')].find(h => /Live Flight Status|حالة الرحلة/.test(h.textContent));
      const card = head && head.closest('.card');
      if (card) {
        const rp = radarParts(d);
        const panel = document.createElement('div');
        panel.className = 'card stack fd-panel';
        panel.innerHTML = '<button class="fd-crewrow fd-crew-green" onclick="crewView(\'' + esc2(d.id) + '\')"><span>Crew on flight</span><span class="fd-chev">›</span></button>' + delayNoticeHTML(d) + fleetHTML(d) + hotelHTML(d) + bandHTML(d) + checklistHTML(d) + gdChecklistHTML(d) + destAnnHTML(d) + (isMeGD(d) ? logHTML(d) : '') +
          '<button class="fd-crewrow" onclick="stationContacts(\'' + esc2([d.origin, d.dest].filter(Boolean).join(' ')) + '\')"><span>Station contacts · ' + esc2([d.origin, d.dest].filter(Boolean).join(' / ')) + '</span><span class="fd-chev">›</span></button>' +
          '<button class="btn fd-ann" onclick="openAnnounceFor(\'' + esc2(d.id) + '\')">Announcements</button>' +

        card.replaceWith(panel);
        const lbx = panel.querySelector('.fd-logbook'); if (lbx) loadLogbook(lbx);
      }
      body.querySelectorAll('.fd-crew').forEach(el => { if (!el.closest('.fd-panel')) el.remove(); });
      // Leftovers from the old flight view: live-tracking card (removed on request) and stray text such as "undefined".
      body.querySelectorAll('#trres').forEach(el => { const c = el.closest('.card'); if (c && !c.closest('.fd-panel')) c.remove(); });
      const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT); const stray = []; while (tw.nextNode()) { if (tw.currentNode.textContent.trim() === 'undefined') stray.push(tw.currentNode); } stray.forEach(n => n.remove());
      // Old flight-info pieces (aircraft pill, hotel/notes card) removed on request.
      body.querySelectorAll('.fd-float, .fd-oldinfo').forEach(el => { if (!el.closest('.fd-panel')) el.remove(); });
    } catch (e) {}
    return r;
  };
  // Radar tap: only this flight's plane (status and position), not the whole tracker.
  window.radarOpen = function (id) {
    const d = S.duties.find(x => x.id === id);
    if (!d) return;
    modal('✈ ' + (d.no || ''), '<div id="trres" class="stack"></div>');
    if (window.trackEmbed) window.trackEmbed(d, true);
  };
  const fdStyle = document.createElement('style');
  fdStyle.textContent = '.fd-panel{gap:10px;padding:0!important;background:none!important;border:0!important}' +
    '.fd-crewrow{display:flex;justify-content:space-between;align-items:center;width:100%;background:none;border:0;border-top:1px solid rgba(120,230,180,.14);border-bottom:1px solid rgba(120,230,180,.14);padding:12px 2px;color:#e8eef9;font-size:15px;font-weight:700;text-align:start;cursor:pointer}' +
    '.fd-chev{color:#7f93b5;font-size:20px}' +
    '.fd-radar{display:flex;flex-direction:column;align-items:flex-end;gap:8px}.fd-radar .tr-btn{position:static;width:44px;height:44px;font-size:20px}.fd-panel .fd-ann{width:100%}.fd-crewrow{justify-content:center!important;text-align:center!important;position:relative}.fd-crewrow .fd-chev{position:absolute;inset-inline-end:6px}';
  document.head.appendChild(fdStyle);

  // Flight tracker and map get their own screen from More.
  // Service bands, economy (tourist) class, by block time. Source: Bandings 2024. Business class bands to be added separately.
  const BANDS = [
    { id: '2', name: 'Ultra short haul', range: '01:31–02:30', min: 91, max: 150, ground: false, dests: [],
      phases: [['02:31–11:00', 'SB', ['Croissant & muffins', 'Clearance (cart)']], ['11:01–22:00', 'SL', ['Pizza & muffins', 'Clearance (cart)']], ['22:01–02:30', 'SL', ['Pizza & muffins', 'Clearance (cart)']]] },
    { id: '3', name: 'Short haul', range: '02:31–04:00', min: 151, max: 240, ground: true, dests: ['AAE', 'ADD', 'ATH', 'BEY', 'BLR', 'BOM', 'COK', 'DAC', 'DEL', 'DOH', 'DXB', 'EBL', 'HYD', 'IST', 'ISB', 'KHI', 'LHE', 'LKO', 'MAA', 'MCT', 'MUX', 'NBO', 'PEW', 'CAI'],
      phases: [['02:31–11:00', 'LBP', ['LBP meal service (juices)', 'Hot drinks service', 'Clearance (box)']], ['11:01–22:00', 'LMP', ['LMP meal service (juices)', 'Hot drinks service', 'Clearance (box)']], ['22:01–02:30', 'LMP', ['LMP meal service (juices)', 'Hot drinks service', 'Clearance (box)']]] },
    { id: '4', name: 'Medium haul', range: '04:01–06:30', min: 241, max: 390, ground: true, dests: ['ALG', 'AMS', 'BCN', 'CDG', 'DAR', 'EBB', 'FCO', 'FRA', 'GVA', 'KAN', 'MAD', 'MLE', 'MUC', 'MXP', 'TUN', 'VIE'],
      phases: [['02:31–09:30', 'FB-MS', ['FB meal service (juices & hot drinks)', 'Movie snack (box)', 'Juices (tray)']], ['09:31–22:00', 'FM-MS', ['FM meal service (juices)', 'Hot drinks service (patchi)', 'Saudi coffee from 11:00–22:00', 'Movie snack (box)', 'Juices (tray)']], ['22:01–02:30', 'MS-FB', ['Movie snack (box)', 'Juices (tray)', 'FB meal service (juices & hot drinks)']]] },
    { id: '5', name: 'Long haul', range: '06:31–08:30', min: 391, max: 510, ground: true, dests: ['BHX', 'BKK', 'CGK', 'CMN', 'JNB', 'KUL', 'LGW', 'LHR', 'MAN', 'MRU', 'SIN'],
      phases: [['02:31–09:30', 'FB-SL', ['FB meal service (juices & hot drinks)', 'SL snack service (juices & hot drinks)']], ['09:31–22:00', 'FM-SL', ['FM meal service (juices)', 'Hot drinks service (patchi)', 'SL snack service (juices & hot drinks)', 'Saudi coffee from 11:00–22:00']], ['22:01–02:30', 'SL-FB', ['SL snack service (juices & hot drinks)', 'FB meal service (juices & hot drinks)']]] },
    { id: '6', name: 'Long haul plus', range: '08:31–11:00', min: 511, max: 660, ground: true, dests: ['CAN', 'ICN', 'MNL', 'PKK'],
      phases: [['02:31–09:30', 'FB-MS-LM', ['FB meal service (juices & hot drinks)', 'Movie snack (box)', 'Juices (tray)', 'LM meal service (juices & hot drinks)']], ['09:31–22:00', 'FM-MS-LM', ['FM meal service (juices)', 'Hot drinks service (patchi)', 'Movie snack (box)', 'Juices (tray)', 'LM meal service (juices & hot drinks)', 'Saudi coffee from 11:00–22:00']], ['22:01–02:30', 'LM-MS-FB', ['LM meal service (juices & hot drinks)', 'Movie snack (box)', 'Juices (tray)', 'FB meal service (juices & hot drinks)']]] },
    { id: '7', name: 'Ultra long haul', range: 'Above 11:01', min: 661, max: 99999, ground: true, dests: ['IAD', 'JFK', 'LAX', 'YYZ'],
      phases: [['02:31–09:30', 'FB-MS-SL-LMP', ['FB meal service (juices & hot drinks)', 'Movie snack (box)', 'Juices (tray)', 'SL snack service (juices & hot drinks)', 'LMP meal service (juices)', 'Hot drinks service (patchi)']], ['09:31–22:00', 'FM-MS-SL-LMP', ['FM meal service (juices)', 'Hot drinks service (patchi)', 'Movie snack (box)', 'Juices (tray)', 'SL snack service (juices & hot drinks)', 'LMP meal service (juices)', 'Saudi coffee from 11:00–22:00']], ['22:01–02:30', 'LMP-MS-SL-FB', ['LMP meal service (juices)', 'Hot drinks service (patchi)', 'Movie snack (box)', 'Juices (tray)', 'SL snack service (juices & hot drinks)', 'FB meal service (juices & hot drinks)']]] }
  ];
  const GROUND_STEPS = ['Distribute hot towels', 'Clearance by box', 'Distribute headsets', 'Distribute child bags'];
  window.bandHTML = function (d) {
    const m = Number(d.minutes) || 0;
    // Private flights to Cairo and Dubai always use Band 3 (short haul), whatever the block time.
    const FIXED_BAND3 = ([d.origin, d.dest].map(x => String(x || '').toUpperCase())).some(x => x === 'CAI' || x === 'DXB');
    const B = FIXED_BAND3 ? BANDS.find(b => b.id === '3') : BANDS.find(b => m >= b.min && m <= b.max);
    if (!B) return '';
    const dest = String(d.dest || '').toUpperCase();
    const list = B.dests.slice().sort((a, b) => (a === dest ? -1 : b === dest ? 1 : a.localeCompare(b)));
    const ground = B.ground ? '<div class="fb-sec"><b>On ground</b><div>' + GROUND_STEPS.map(x => esc2(x)).join(' · ') + '</div></div>' : '';
    const dests = list.length ? '<div class="fb-sec"><b>Destinations in this band</b><div class="fb-dest">' + list.map(c => c === dest ? '<b>' + esc2(c) + '</b>' : esc2(c)).join(' · ') + '</div></div>' : '';
    // Active phase = the window that contains take-off time (KSA clock)
    const dep = (typeof departure === 'function' ? departure(d) : 0) || 0;
    const kt = new Date(dep + 3 * 3600e3), tm = kt.getUTCHours() * 60 + kt.getUTCMinutes();
    const WIN = [[151, 570], [571, 1320], [1321, 150]];
    const inWin = (x, w) => (w[0] <= w[1] ? (x >= w[0] && x <= w[1]) : (x >= w[0] || x <= w[1]));
    const CONTAINER = /\((box|tray|cart|patchi)\)/;
    // Illustrated setup tiles for boxes, trays, carts and hot-drink containers (drawn in-app, not photos)
    const KIT = {
      box: ['Box', '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'],
      tray: ['Tray', '<path d="M3 15h18M5 15a7 7 0 0 1 14 0M8 19h8"/>'],
      cart: ['Cart', '<path d="M3 4h2l2.4 10.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'],
      patchi: ['Hot drinks', '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h2a2 2 0 0 1 0 4h-2M9 3v2M12 3v2"/>']
    };
    const kitHTML = items => {
      const g = {};
      items.forEach(x => { const m = x.match(/\((box|tray|cart|patchi)\)/); if (m) (g[m[1]] = g[m[1]] || []).push(x.replace(/\s*\(.*\)\s*$/, '')); });
      return '<div class="fb-kit"><div class="fb-kit-h">Cart & box setup</div>' + Object.keys(g).map(k => '<div class="fb-tile"><img class="fb-kit-img" src="/kit/' + k + '.jpg" alt="" onerror="this.remove()"><div><b>' + KIT[k][0] + '</b><small>' + g[k].map(x => esc2(x)).join(' · ') + '</small></div></div>').join('') + '</div>';
    };
    const ph = B.phases.map((p, k) => {
      const now = !!dep && inWin(tm, WIN[k]);
      const setup = p[2].filter(x => CONTAINER.test(x));
      return '<div class="fb-ph' + (now ? ' fb-now' : '') + '"><b class="ltr">' + esc2(p[0]) + '</b> <span class="ltr">' + esc2(p[1]) + '</span>' + (now ? ' <em>· at take-off</em>' : '') +
        '<div class="fb-items">' + p[2].map(x => esc2(x)).join(' · ') + '</div>' +
        (now && setup.length ? kitHTML(setup) : '') + '</div>';
    }).join('');
    const tourist = '<details class="fd-band"><summary><span>YC · Band ' + B.id + '</span><small>' + esc2(B.name) + ' · ' + esc2(B.range) + '</small></summary>' + ground + dests + '<div class="fb-sec"><b>After take-off</b></div>' + ph + '</details>';
    const premium = '<details class="fd-band"><summary><span>PC</span><small>' + esc2(TT('Business bands not added yet', 'بيانات البريميوم ما أضيفت بعد')) + '</small></summary><div class="fb-sec"><div>' + esc2(TT('Business service bands need the company Bandings table. Once added, the sequences for this block time and service type appear here.', 'جداول خدمة الأعمال تحتاج جدول Bandings من الشركة. بعد إضافته تظهر هنا السيكونس حسب وقت الإقلاع ونوع الخدمة.')) + '</div></div></details>';
    const svcItems = ((window.ANN_SECTIONS || []).find(x => x[0] === 'Service and internet') || [0, []])[1].filter(it => it.svc && (!it.snf || isSNFMe(d)) && /^7/.test(String(d.equipment || d.aircraft || '')) && Number(B.id) >= 2);
    const pcBody = svcItems.length ? svcItems.map(it => '<div class="fb-sec"><b>' + esc2(it.en) + '</b><div class="small muted">' + esc2(it.note || '') + '</div><div class="an-ar-body" dir="rtl">' + esc2(it.at || '') + '</div></div>').join('') : '<div class="fb-sec"><div>' + esc2(TT('Business service bands need the company Bandings table.', 'جداول خدمة الأعمال تحتاج جدول Bandings من الشركة.')) + '</div></div>';
    return '<details class="fd-band"><summary><span>🍽 Service</span><small>YC · PC</small></summary>' + tourist + '<details class="fd-band"><summary><span>PC · Business &amp; First</span><small>' + esc2('Band 2+') + '</small></summary>' + pcBody + '</details></details>';
  };
  (function () { const st = document.createElement('style'); st.textContent = '.fd-band{background:#ffffff08;border:1px solid rgba(120,230,180,.14);border-radius:14px;padding:10px 12px;margin-top:8px}.fd-band summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-weight:700;font-size:15px}.fd-band summary::-webkit-details-marker{display:none}.fd-band summary small{color:#9fb6d8;font-weight:600;font-size:12px}.fb-sec{margin-top:10px;font-size:13px}.fb-sec b{color:#8fe6c0}.fb-dest{color:#9fb6d8;line-height:1.7;font-size:12px}.fb-dest b{color:#fde68a}.fb-ph{margin-top:8px;font-size:13px}.fb-ph > b{color:#6fc8ff}.fb-ph > span{color:#c4b5fd;font-weight:700}.fb-items{color:#dbe7f7;line-height:1.6;font-size:12px;margin-top:2px}.fb-now{border:1px solid #3ddc97;border-radius:12px;padding:8px 10px;background:#3ddc9714}.fb-now em{color:#3ddc97;font-style:normal;font-size:12px;font-weight:700}.fb-setup{margin-top:6px;font-size:12px;color:#8fe6c0}.fb-setup b{color:#8fe6c0}.fb-kit{margin-top:8px;display:grid;gap:6px}.fb-kit-h{font-size:12px;font-weight:800;color:#8fe6c0;letter-spacing:.04em}.fb-tile{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;background:#0b1a1c;border:1px solid #3ddc9733;color:#3ddc97}.fb-kit-img{width:72px;height:54px;object-fit:cover;border-radius:10px;flex:0 0 auto}.fb-tile b{display:block;color:#eafff5;font-size:13px}.fb-tile small{display:block;color:#9fd8bd;font-size:11px;line-height:1.4}'; document.head.appendChild(st); })();
  // Shared aircraft logbook: every signed-in crew member sees and can add open defects for the tail
  const tailOf = d => String(d.aircraft || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const row2 = (k, v) => '<div class="row"><span class="muted">' + k + '</span><b>' + v + '</b></div>';
  const yn = v => v ? '✔' : '❌';
  const typeCard = x => '<div class="fb-kit-h">' + esc2(x.model) + ' · ' + esc2(x.code) + '</div>' +
    row2('Business / Economy', (x.B || '—') + ' / ' + (x.Y || '—')) + (x.F ? row2('First', x.F) : '') +
    row2('Connectivity', yn(x.conn)) + row2('Streaming', yn(x.stream)) + row2('Entertainment', esc2(x.ife)) +
    row2('Jump seats · Lavs · Galleys', x.jump + ' · ' + x.lav + ' · ' + x.galley) +
    row2('Crew, un-augmented (Dom / Intl / Min)', x.crew.dom + ' / ' + x.crew.intl + ' / ' + x.crew.min) +
    (x.aug ? row2('Crew, augmented (Full / Min)', x.aug.full + ' / ' + x.aug.min) : '');
  // Crew mode comes only from the flight record (d.crewMode), set from the scheduled complement.
  // Block time does not decide augmentation (CCOM 1.7.3.1 and 1.8.1), so nothing is guessed here.
  // Complement check on the crew screen: compares the cabin crew listed with the fleet complement.
  // Duty is an estimate: block + 1h30 report + 30m release (the same defaults the flight panel shows). Limit: CCOM Table A (14 h un-augmented).
  window.compNote = function (d, cabN) {
    const x = fleetOf(tailOf(d)) || fleetOf(d.aircraft); if (!x) return '';
    const dom = KSA.has(d.origin) && KSA.has(d.dest);
    const duty = (Number(d.minutes) || 0) + 120;
    const needAug = duty > 14 * 60;
    let reg, min, mode;
    if (needAug) {
      if (!x.aug) return '<div class="small" style="color:#ff6b6b">Duty ~' + Math.floor(duty / 60) + 'h is over 14h, and this type has no augmented complement.</div>';
      reg = x.aug.full; min = x.aug.min; mode = 'Augmented';
    } else { reg = dom ? x.crew.dom : x.crew.intl; min = x.crew.min; mode = 'Un-augmented'; }
    const n = Number(cabN) || 0;
    const st = n < min ? ['#ff6b6b', 'SHORT: below minimum'] : n < reg ? ['#ffc65c', 'Below planned complement'] : ['#3ddc97', 'Complement OK'];
    return '<div class="small" style="margin-top:6px"><b style="color:' + st[0] + '">' + st[1] + '</b> · ' + esc2(mode) + ' · ' + (dom ? 'domestic' : 'international') +
      '<br>Listed cabin ' + n + ' · planned ' + reg + ' · minimum ' + min + ' · est. duty ' + Math.floor(duty / 60) + 'h ' + String(duty % 60).padStart(2, '0') + 'm</div>';
  };
  window.augMode = function (d) { return d && (d.crewMode === 'Augmented' || d.crewMode === 'Un-augmented') ? d.crewMode : ''; };
  // Business class service, Top5 manual (Band 4 to 7). Source: Business Class Service Process 1-2-1 (30 JUL) and 2-2-2 (02 MAR 2023).
  // Newer source wins on conflict. BEYOND is a separate programme and is not mixed in here.
  // Layout (1-2-1 or 2-2-2) comes from fleet.js, which is still to be confirmed against company documents.
  const BIZ_LAYOUT = { '121': '1-2-1', '222': '2-2-2' };
  const BIZ_FLOW = [
    { ph: 'On ground · T5.1 Get Ready', items: ['Cabin preset: water on side panel with label visible', 'Galley: welcome glasses, hot towels with holders, linen coasters, amenity kits, Saudi coffee and dates', 'Toilets: amenities, paper hand towels, cleanliness', 'Guest Director at the door for boarding'], layout: { '222': ['Seat setup: headsets and water'] } },
    { ph: 'On ground · T5.2 Great to See You', items: ['Greet by name, escort to seat, offer to hang jacket', 'Welcome drink and hot towel (max 2 guests at a time)', 'Self and seat introduction, amenity kit on tray (max 4)', 'Saudi coffee and dates, minimum two rounds'] },
    { ph: 'On ground · Secure for take-off', items: ['Secure cabin and galley per SAUDIA safety standard', 'Dialogue: "Allow me... for take-off"'] },
    { ph: 'In flight · T5.3 Drinks & Delicacies', items: ['Present menu and introduce Dine on Demand', 'Take drink order and discuss menu (chef takes orders, min 2 guests per zone)', 'Warmed mixed nuts with first drink', 'Refresh drinks and nuts without waiting to be asked'] },
    { ph: 'In flight · T5.4 Nourish (per dining service)', items: ['Breakfast, Lunch/Dinner or All Day Dine per the dining service sequence', 'Table set-up: linen, drink at top right, water poured', 'Cross out dish on order form when taken from galley; name dish with open palm', 'Clear dishes main first, near to far; hot towel and chocolate after the meal', 'Meet the GM moment: GD checks satisfaction'] },
    { ph: 'In flight · T5.5 Unwind', items: ['Distribute immigration documents', 'Offer extra blanket/pillow, then sleep-time water or herbal tea', 'Cabin walk-around every 20 minutes', 'Offer SkySales; offer drink and snack to awake guests at least every 20 minutes', 'Ask if guest wants a meal before landing and the wake-up time'], dep: 'Departure 22:00–04:59: ask if guest will dine in the air or retire straight away; offer turndown to guests who wish to retire' },
    { ph: 'In flight · T5.6 Revive', items: ['Wake guests by name at their requested time (max twice), then offer juice or tea/coffee', 'Wake-up drink and hot towel, served on the left-hand tray', 'Offer to remove blanket if guest wishes', 'Menu discussion and dining as per the dining service'] },
    { ph: 'Descent · T5.7 It\'s been Good', items: ['Bid farewells with guest and thank them; check for feedback', 'Return personal belongings', 'Secure and prepare for landing, check personal grooming'] },
    { ph: 'On ground · T5.8 Return Soon', items: ['Curtains drawn so First guests disembark first, then Business', 'Final goodbyes and hand over to ground staff', 'After all guests disembark: security checks per SAUDIA safety standard', 'GD gathers crew: flight experience, guest feedback, team performance, goals for next sector'] }
  ];
  window.bizBandHTML = function (d) {
    const m = Number(d.minutes) || 0;
    const x = fleetOf(tailOf(d)) || fleetOf(d.aircraft);
    const lay = x && x.layout;
    const head = '<summary><span>Service · Business class</span><small>' + (BIZ_LAYOUT[lay] ? esc2(BIZ_LAYOUT[lay]) + ' layout · ' : '') + 'Top5 Band 4–7</small></summary>';
    if (m < 241) return '<details class="fd-band">' + head + '<div class="fb-sec"><small class="muted">Business service in the manual covers Band 4 to 7 only (block 04:01 and above).</small></div></details>';
    if (!BIZ_LAYOUT[lay]) return '<details class="fd-band">' + head + '<div class="fb-sec"><small class="muted">Layout for this aircraft is not confirmed yet, so the business sequence is not shown.</small></div></details>';
    const flow = BIZ_FLOW.map(p => {
      const extra = (p.layout && p.layout[lay]) || [];
      const items = p.items.concat(extra);
      return '<div class="fb-ph"><b class="ltr">' + esc2(p.ph) + '</b><div class="fb-items">' + items.map(i => esc2(i)).join(' · ') + '</div>' + (p.dep ? '<div class="fb-items"><em>' + esc2(p.dep) + '</em></div>' : '') + '</div>';
    }).join('');
    return '<details class="fd-band">' + head + '<div class="fb-sec"><small class="muted">Layout ' + esc2(BIZ_LAYOUT[lay]) + ' from third-party seat maps, pending company confirmation.</small></div>' + flow + '</details>';
  };
  // Business service band removed from the flight page (not ready).
  // Preflight checklists for each flight, written as short steps in our own words (not the manual text).
  // Tick state is kept on this device only, per flight. The company checklists and CCOM remain the reference.
  const CHK_GROUPS = [
    { id: 'cabin', name: 'Cabin', items: [
      'Doors and slides: preflight checks done, mode selectors and indicators set',
      'Emergency equipment: all items present (first aid kit, oxygen, AED, flashlight, ELT, life vests)',
      'Cabin lights on at boarding, kept on at least 30 minutes (A330, A320, B777)',
      'Seats: safety card in every seat, exit cards at exit rows, life vests in place',
      'Lavatories and galley secured: carts locked, waste empty'
    ] },
    { id: 'security', name: 'Security', items: [
      'Overhead bins, seat pockets, under seats and between seats checked for hidden items',
      'Lavatories and galleys checked (drawers, bins, behind mirrors); report any broken seal to the PIC',
      'Life vests: 5 to 10 percent checked at random',
      'Search top to bottom, right to left; confirm completion to the FAIC'
    ] }
  ];
  const chkKey = (d, g, i) => 'sama-chk-' + d.id + '-' + g + '-' + i;
  window.chkTick = function (el) { try { localStorage.setItem(el.dataset.k, el.checked ? '1' : '0'); } catch (e) {} };
  window.checklistHTML = function (d) {
    if (!d || !isFlight(d)) return '';
    const groups = CHK_GROUPS.map(g => {
      const rows = g.items.map((t, i) => {
        let on = false; try { on = localStorage.getItem(chkKey(d, g.id, i)) === '1'; } catch (e) {}
        const k = chkKey(d, g.id, i);
        return '<label class="fb-chk"><input type="checkbox" data-k="' + esc2(k) + '"' + (on ? ' checked' : '') + ' onchange="chkTick(this)"><span>' + esc2(t) + '</span></label>';
      }).join('');
      return '<div class="fb-sec"><b>' + esc2(g.name) + '</b>' + rows + '</div>';
    }).join('');
    return '<details class="fd-band"><summary><span>Preflight checklist</span><small>Cabin · Security</small></summary>' + groups + '</details>';
  };
  (function () { const st = document.createElement('style'); st.textContent = '.fb-chk{display:flex;gap:8px;align-items:flex-start;margin-top:6px;font-size:12px;line-height:1.5;color:#dbe7f7}.fb-chk input{width:16px;height:16px;min-width:16px;margin:2px 0 0;padding:0;flex:0 0 16px;accent-color:#3ddc97;background:transparent}.fb-chk span{flex:1 1 auto;min-width:0;white-space:normal;word-break:normal}'; document.head.appendChild(st); })();
  // Guest Director checklists. Shown only when the signed-in user is listed as GD on this flight's crew.
  // Service checklist: every GD flight. USA briefing: only when the destination is a US station (USD in STN).
  const GD_SERVICE = [
    { h: 'Prior flight', items: ['Check flight details, aircraft configuration and service type', 'Review cabin crew positions and duties, destination requirements and bulletins', 'Review general declaration and crew names', 'Conduct briefing per CCOM'] },
    { h: 'Boarding', items: ['Check logbook, water, waste, connectivity and IFE', 'Prepare Business cabin, seats and lavatory (narrow body)', 'Security check completed; cabin temperature 18–29 °C', 'Tell ground staff and PIC the cabin is ready; pass special meals to galley', 'Greet guests at the door; final check with FCM before door close'] },
    { h: 'Cruise', items: ['Check service techniques before cabin crew start, and supervise all services', 'Introduce yourself to First Suite and Business guests', 'Collect guest feedback and check satisfaction', 'Inbound international to KSA: airspace announcement with FCM; currency declaration; entry cards'] },
    { h: 'Descent and after landing', items: ['Landing safety video; cabin and galleys secured; tell PIC cabin ready', 'Farewell at the door; collect headsets and menu cards', 'Walk the cabin for belongings; collect crew feedback', 'Submit flight report with guest and crew feedback in CARE'] }
  ];
  const GD_USA = { h: 'Pre-flight briefing (USA sector, 12 min)', items: [
    'Introduction (2 min): welcome crew, language, flight details, aircraft and sector, working positions and emergency duties, announcements, CARE operational info',
    'Safety (5 min): crew duties and rest; normal door operation (only assigned crew operate doors); essential emergency procedure; emergency equipment ready; security (pre-flight check, hijack/bomb, unruly guest); cabin logbook; customs, immigration and security rules; bulletins acknowledged',
    'Hospitality (3 min): warm greetings; VIP list and non-serviceable items; service bulletins; guest handling; journey plan (band, meals, dine any time); guest checks; wake-up protocol; farewell; professional appearance',
    'Goals (2 min): ask crew about challenges; set goals for guest needs (elderly guests, lavatory checks on long flights, transit guests needing meal and IFE help)'
  ] };
  const gdKey = (d, g, i) => 'sama-gd-' + d.id + '-' + g + '-' + i;
  // Is the signed-in user listed as GD on this flight? Matches the crew line "GD · NAME · ID" by name tokens.
  // Is the signed-in user listed as SNF on this flight? Same name match as the GD check.
  function isSNFMe(d) {
    const toks = x => String(x || '').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(t => t.length > 1);
    const me = toks((S.prefs && S.prefs.name) || '');
    if (!me.length) return false;
    return String(d.crew || '').split('\n').some(l => {
      const p = l.split('·').map(x => x.trim());
      if (p[0] !== 'SNF' || !p[1]) return false;
      const n = toks(p[1]), shared = n.filter(t => me.includes(t)).length;
      return shared > 0 && shared >= Math.min(2, n.length, me.length);
    });
  }
  function isMeGD(d) {
    const toks = x => String(x || '').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(t => t.length > 1);
    const me = toks((S.prefs && S.prefs.name) || '');
    if (!me.length) return false;
    return String(d.crew || '').split('\n').some(l => {
      const p = l.split('·').map(s => s.trim());
      if (p[0] !== 'GD' || !p[1]) return false;
      const gd = toks(p[1]);
      const shared = gd.filter(t => me.includes(t)).length;
      return shared >= Math.min(2, gd.length, me.length) && shared > 0; // same person even if the roster name is shortened or spelled differently
    });
  }
  const isUSStation = code => !!(window.STN && window.STN[code] && window.STN[code][2] === 'USD');
  window.gdChecklistHTML = function (d) {
    if (!d || !isFlight(d) || !isMeGD(d)) return '';
    const groups = GD_SERVICE.map((g, gi) => ({ id: 's' + gi, h: g.h, items: g.items }));
    if (isUSStation(d.dest)) groups.push({ id: 'usa', h: GD_USA.h, items: GD_USA.items });
    const body = groups.map(g => {
      const rows = g.items.map((t, i) => {
        const k = gdKey(d, g.id, i);
        let on = false; try { on = localStorage.getItem(k) === '1'; } catch (e) {}
        return '<label class="fb-chk"><input type="checkbox" data-k="' + esc2(k) + '"' + (on ? ' checked' : '') + ' onchange="chkTick(this)"><span>' + esc2(t) + '</span></label>';
      }).join('');
      return '<div class="fb-sec"><b>' + esc2(g.h) + '</b>' + rows + '</div>';
    }).join('');
    return '<details class="fd-band"><summary><span>Guest Director checklists</span><small>' + (isUSStation(d.dest) ? 'Service · USA briefing' : 'Service') + '</small></summary>' + body + '</details>';
  };
  // Destination-specific announcements (from the announcement library). Shown inside a flight only when it flies to that destination.
  // Rules follow each script's own condition: Toronto landing (YYZ); currency to Qatar (QAR) / UAE (AED) / Singapore arrival (SIN);
  // KSA-inbound international: currency declaration, entry cards, Entering KSA airspace; any flight landing in KSA: no-smoking at KSA airports.
  // Night at arrival: from sunset to sunrise at the destination (approximate solar formula, about a minute of error).
  // Station coordinates are approximate and only used for the Saudi entry announcements.
  const SUN_LL = { JED:[21.68,39.16], RUH:[24.96,46.70], DMM:[26.47,49.79], MED:[24.55,39.71], ELQ:[26.30,43.77], TIF:[21.48,40.54], GIZ:[16.90,42.58], AHB:[18.24,42.66], TUU:[28.37,36.62], YNB:[24.14,38.06], ABT:[20.30,41.63], HAS:[27.44,41.48], EAM:[17.61,44.42], AJF:[29.79,40.10], BHH:[19.98,42.61], DWD:[24.49,44.42], RAE:[31.40,37.26], URY:[31.40,37.26], TUI:[31.67,38.73], ULH:[26.30,37.91], HOF:[25.29,49.49], NUM:[27.16,35.48] };
  function sunTimesUTC(lat, lon, dayMs) {
    const r = Math.PI / 180, dayStart = Math.floor(dayMs / 86400000) * 86400000;
    const dd = (dayStart / 86400000 + 2440587.5 + 0.5) - 2451545.0;
    const g = (357.529 + 0.98560028 * dd) * r, q = (280.459 + 0.98564736 * dd) % 360;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * r, e = (23.439 - 0.00000036 * dd) * r;
    const RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    let eot = ((q - RA / r) % 360 + 540) % 360 - 180; // equation of time, degrees
    const noon = 720 - 4 * lon - 4 * eot; // minutes UTC
    const x = (Math.sin(-0.833 * r) - Math.sin(lat * r) * Math.sin(dec)) / (Math.cos(lat * r) * Math.cos(dec));
    const H = Math.acos(Math.max(-1, Math.min(1, x))) / r * 4; // minutes
    return { rise: dayStart + (noon - H) * 60000, set: dayStart + (noon + H) * 60000 };
  }
  function isNightAt(d) {
    if (typeof end !== 'function') return false;
    const t = new Date(end(d)); if (isNaN(t.getTime())) return false;
    const ll = SUN_LL[d.dest] || SUN_LL.RUH, s = sunTimesUTC(ll[0], ll[1], t.getTime());
    return t.getTime() < s.rise || t.getTime() >= s.set;
  }
  // Fill the name, airport and city placeholders in an announcement from the roster (plain text, escaped by the caller).
  const fillAnn = (txt, d, ar) => {
    if (!txt) return txt;
    let out = txt;
    const gd = gdFirstName();
    if (gd) out = out.replace(/\(Guest Director name\)|\(Guest Director First Name\)|\[Guest Director First Name\]|\(اسم مدير\/مديرة المقصورة\)/g, gd);
    const ap = ar ? arApName(d.dest) : apName(d.dest), city = ar ? arCity(d.dest) : cityOf(d.dest);
    if (ar) out = out.split('(اسم المطار)').join(arApName(d.dest)); else out = out.split('(airport name)').join(apName(d.dest));
    if (ap && city) out = ar ? out.replace("في مدينة (......)", "في مطار " + ap + " في مدينة " + city) : out.replace("land in (city name)", "land at " + ap + " in " + city);
    return out;
  };
  // Announcements added from the company PA pages: before landing, after landing, code shares, service and internet.
  // Filters: always (every flight), dests (arrival station), route (KSA to a station), flights (flight numbers), boeing (Boeing only).
  const NEW_SECTIONS = [
    ["Before landing", [
      { t: 'FAIC', en: 'Pre-top of descent (10 minutes before top of descent)', ar: 'قبل بدء النزول (قبل 10 دقائق من نقطة بدء النزول)', when: 'Made 10 minutes before top of descent.',
        note: 'Dear guests, we have started our descent into (airport name). In preparation for landing, please place your hand luggage in the overhead stowage compartment or under the seat in front of you. Ensure that your seatback is upright, your tray table and remote control are stowed, and your window blinds are open. Guests seated at emergency exit and front row seats are reminded to keep the area clear of all items. Electronic devices and mobile phones must now be in flight mode. If you wish to use the washroom, you may do so now. Once the seatbelt sign is switched on, please return to your seat and remain seated with your seat belt fastened. All washrooms will be locked, and our cabin crew will pass through shortly to ensure the cabin is secured for landing. Thank you for your cooperation.',
        at: 'ضيوفنا الأعزاء، بدأنا الآن مرحلة النزول التدريجي باتجاه (اسم المطار). استعداداً للهبوط، نرجو التكرم بوضع الحقائب اليدوية في الخزائن العلوية أو أسفل المقعد أمامكم، والتأكد من إعادة ظهر المقعد إلى وضعه الصحيح، وإغلاق طاولة الطعام وحفظ جهاز التحكم في مكانه المخصص، مع إبقاء ستائر النوافذ مفتوحة. كما نود تذكير الضيوف الجالسين في صفوف مخارج الطوارئ والصفوف الأمامية بضرورة إبقاء المنطقة المحيطة بالمقاعد خالية من جميع الأغراض. ويجب الآن وضع جميع الأجهزة الإلكترونية والهواتف المحمولة في وضع الطيران. وفي حال رغبتكم باستخدام دورات المياه، نرجو القيام بذلك الآن. وعند تشغيل إشارة ربط الأحزمة، نأمل منكم العودة إلى مقاعدكم وربط أحزمتكم. وسيتم إغلاق جميع دورات المياه، كما سيقوم طاقم المقصورة بجولة قصيرة للتأكد من جاهزية المقصورة للهبوط. شكراً لتعاونكم.' },
      { t: 'FAIC', en: 'Seatbelt sign ON (20,000 ft / 20 minutes before arrival)', ar: 'تشغيل إشارة ربط الأحزمة (20,000 قدم / قبل الوصول بـ 20 دقيقة)', when: 'At 20,000 ft, 20 minutes before arrival.',
        note: 'Dear guests, the seatbelt sign is now on. Please return to your seat and fasten your seatbelt.', at: 'ضيوفنا الأعزاء، تم الآن تشغيل إشارة ربط الأحزمة، نرجو منكم العودة إلى مقاعدكم والتأكد من ربط أحزمة المقاعد.' }
    ]],
    ["After landing", [
      { t: 'REF', en: 'Landing video (outbound flights to USA: LAX, IAD, JFK)', ar: 'فيديو الوصول (الرحلات المتجهة لأمريكا)', when: 'Played manually by FAIC from the IFE system before landing, after the seatbelt sign ON landing video. File by arrival station: LAX_ArrivalVideo, IAD_ArrivalVideo, JFK_ArrivalVideo. PA volume not to exceed 30%.', dests: ['LAX', 'IAD', 'JFK'],
        note: 'Landing video, played manually from the IFE system by FAIC. Arrival file: LAX_ArrivalVideo / IAD_ArrivalVideo / JFK_ArrivalVideo. PA volume shall not exceed 30%.', at: 'فيديو الوصول يُشغَّل يدوياً من نظام الترفيه بواسطة المضيف الأول (FAIC) قبل الهبوط، بعد تشغيل إشارة ربط الأحزمة. ملف الوصول حسب المحطة: LAX / IAD / JFK. مستوى صوت الإعلانات لا يتجاوز 30%.' },
      { t: 'FAIC', en: 'Transit arrival (added to the landing announcement)', ar: 'الرحلات المواصلة (يضاف للإعلان السابق)', when: 'Transit flights only. Added to the landing announcement.',
        note: 'If you are continuing your journey to the next station, kindly note our ground time is approximately one hour.', at: 'ضيوفنا الأعزاء، المواصلين سفرهم معنا، سوف تكون مدة توقفنا في هذه المحطة حوالي الساعة. وشكراً.' }
    ]],
    ["Code share", [
      { t: 'FAIC', en: 'Code share – China Southern (SV882, SV883, SV884, SV885, SV594, SV595, SV552, SV597)', ar: 'الرمز المشترك – China Southern', when: 'Made by cabin crew immediately after the welcome announcement, on these flight numbers only.', flights: '^SV\\s*(882|883|884|885|594|595|552|597)$',
        note: 'SAUDIA is proud to announce that this flight is operated under a code sharing agreement with China Southern Airlines.', at: 'تفخر السعودية بإعلان اتفاقية الرمز المشترك مع (China Southern Airlines) لتشغيل هذه الرحلة.' },
      { t: 'FAIC', en: 'Code share – Air France (JED/RUH – CDG)', ar: 'الرمز المشترك – Air France', when: 'Immediately after the welcome announcement, on flights between KSA (JED/RUH) and Paris (CDG).', route: ['CDG'],
        note: 'SAUDIA is proud to announce that this flight is operated under a code sharing agreement with Air France.', at: 'تفخر السعودية بإعلان اتفاقية الرمز المشترك مع (Air France) لتشغيل هذه الرحلة.' },
      { t: 'FAIC', en: 'Code share – Alitalia (JED/RUH – MXP/FCO)', ar: 'الرمز المشترك – Alitalia', when: 'Immediately after the welcome announcement, on flights between KSA (JED/RUH) and Milan (MXP) or Rome (FCO).', route: ['MXP', 'FCO'],
        note: 'SAUDIA is proud to announce that this flight is operated under a code sharing agreement with Alitalia.', at: 'تفخر السعودية بإعلان اتفاقية الرمز المشترك مع (Alitalia) لتشغيل هذه الرحلة.' },
      { t: 'FAIC', en: 'Code share – Air Europa (JED/RUH – MAD)', ar: 'الرمز المشترك – Air Europa', when: 'Immediately after the welcome announcement, on flights between KSA (JED/RUH) and Madrid (MAD).', route: ['MAD'],
        note: 'SAUDIA is proud to announce that this flight is operated under a code sharing agreement with Air Europa.', at: 'تفخر السعودية بإعلان اتفاقية الرمز المشترك مع (Air Europa) لتشغيل هذه الرحلة.' },
      { t: 'FAIC', en: 'Code share – Kenya Airways (JED/RUH – NBO)', ar: 'الرمز المشترك – Kenya Airways', when: 'Immediately after the welcome announcement, on flights between KSA (JED/RUH) and Nairobi (NBO).', route: ['NBO'],
        note: 'SAUDIA is proud to announce that this flight is operated under a code sharing agreement with Kenya Airways.', at: 'تفخر السعودية بإعلان اتفاقية الرمز المشترك مع (Kenya Airways) لتشغيل هذه الرحلة.' }
    ]],
    ["Service and internet", [
      { t: 'FAIC', en: 'High-speed internet activation', ar: 'تفعيل الإنترنت عالي السرعة', when: 'Made by FAIC after the connectivity validation procedure is completed. Aircraft on the high-speed Wi-Fi list only.', netTails: true,
        note: 'Dear guests, we are proud to announce that Saudia\u2019s new high-speed Wi-Fi experience is now available on board this aircraft. This is the most advanced in-flight Wi-Fi in the Kingdom, bringing a new level of connectivity to your journey. Stay connected, stream, and browse seamlessly throughout your flight. As part of this experience, Saudia is offering this service complimentary for all guests. Welcome to a new standard of connectivity in the sky. We hope you enjoy, and thank you for flying with Saudia.',
        at: 'نفخر بالإعلان عن إتاحة تجربة الإنترنت عالي السرعة الجديدة من السعودية على متن هذه الطائرة، وهي أحدث تقنيات الإنترنت على متن الطائرات في المملكة. يمكنكم الآن البقاء على اتصال، وبث المحتوى، وتصفح الإنترنت بكل سلاسة طوال رحلتكم. وكجزء من هذه التجربة، تتيح السعودية هذه الخدمة مجاناً لجميع الضيوف. مرحباً بكم في معيار جديد للاتصال في الأجواء. نتمنى لكم رحلة ممتعة، وشكراً لطيرانكم مع السعودية.' },
      { t: 'FAIC', en: 'Premium cabin service after take-off (Boeing, category 2 and above)', ar: 'إعلان درجة الضيافة بعد الإقلاع (طائرات بوينغ، رحلات الفئة 2 وما فوق)', when: 'Made by senior GD or qualified cabin crew after the captain turns off the seatbelt sign. Boeing, band 2 and above. SNF only. English translated, verify.', boeing: true, svc: true, snf: true,
        note: 'Dear guests, for your comfort, please ensure your mobile devices are set to silent mode or used with headphones at all times to maintain a peaceful cabin.', at: 'ضيوفنا الأعزاء، من أجل راحتكم، يرجى التأكد من ضبط أجهزتكم المحمولة على الوضع الصامت أو استخدامها مع سماعات في جميع الأوقات للحفاظ على هدوء المقصورة.' },
      { t: 'FAIC', en: 'Meal service – one meal', ar: 'خدمة الطعام – وجبة واحدة', when: 'Choose by the number of meals served on board. Boeing flights only. English translated, verify.', boeing: true, svc: true,
        note: 'We will soon begin meal service, which includes [breakfast / lunch / dinner / light meal service]. Our cabin crew are pleased to offer the available options during the service.', at: 'سنبدأ قريباً خدمة الطعام، والتي تشمل وجبة [الإفطار / الغداء / العشاء / خدمة الوجبات الخفيفة]. ويُسعد ملاحي المقصورة تقديم الخيارات المتاحة أثناء الخدمة.' },
      { t: 'FAIC', en: 'Meal service – two meals', ar: 'خدمة الطعام – وجبتان', when: 'Choose by the number of meals served on board. Boeing flights only. English translated, verify.', boeing: true, svc: true,
        note: 'We will soon begin meal service, which includes [breakfast / lunch / dinner / light meal service], followed by a [breakfast / lunch / dinner / light meal service] before landing. Our cabin crew are pleased to offer the available options during the service.', at: 'سنبدأ قريباً خدمة الطعام، والتي تشمل وجبة [الإفطار / الغداء / العشاء / خدمة الوجبات الخفيفة]، تليها وجبة [الإفطار / الغداء / العشاء / خدمة الوجبات الخفيفة] قبل الهبوط. ويُسعد ملاحي المقصورة تقديم الخيارات المتاحة أثناء الخدمة.' },
      { t: 'FAIC', en: 'Meal service – three meals', ar: 'خدمة الطعام – ثلاث وجبات', when: 'Choose by the number of meals served on board. Boeing flights only. English translated, verify.', boeing: true, svc: true,
        note: 'We will soon begin meal service, which includes [breakfast / lunch / dinner / light meal service], followed by a [breakfast / lunch / dinner / light meal service], and ending with a [breakfast / lunch / dinner / light meal service] before landing. Our cabin crew are pleased to offer the available options during the service.', at: 'سنبدأ قريباً خدمة الطعام، والتي تشمل وجبة [الإفطار / الغداء / العشاء / خدمة الوجبات الخفيفة]، تليها وجبة [الإفطار / الغداء / العشاء / خدمة الوجبات الخفيفة]، وتنتهي بوجبة [الإفطار / الغداء / العشاء / خدمة الوجبات الخفيفة] قبل الهبوط. ويُسعد ملاحي المقصورة تقديم الخيارات المتاحة أثناء الخدمة.' }
    ]]
  ];
  if (window.ANN_SECTIONS && !window.ANN_SECTIONS.some(s => s[0] === 'Before landing')) window.ANN_SECTIONS = window.ANN_SECTIONS.concat(NEW_SECTIONS);
  window.destAnnHTML = function (d) {
    if (!d || !isFlight(d)) return '';
    const stn = window.STN || {};
    const cur = c => (stn[c] && stn[c][2]) || '';
    const ksaIn = cur(d.dest) === 'SAR' && cur(d.origin) !== 'SAR';
    const want = it => {
      const t = it.en || '';
      if (it.netTails) return !!(window.hsWifi && window.hsWifi(d));
      if (it.hidden || it.svc) return false;
      if (it.dests && it.dir === 'out') return it.dests.includes(d.dest) && cur(d.origin) === 'SAR';
      if (it.dests && it.dir === 'in') return it.dests.includes(d.origin) && cur(d.dest) === 'SAR';
      if (it.dests) return it.dests.includes(d.dest);
      if (it.flights) return new RegExp(it.flights).test(String(d.no || '').trim().toUpperCase());
      if (it.route) { const KSA = ['JED', 'RUH'], r = it.route; return (r.includes(d.dest) && KSA.includes(d.origin)) || (r.includes(d.origin) && KSA.includes(d.dest)); }
      if (it.boeing) return /^7/.test(String(d.equipment || d.aircraft || ''));
      if (it.dest) return cur(d.dest) === it.dest;
      if (/^Landing announcement – Toronto/.test(t)) return d.dest === 'YYZ';
      if (/^Currency declaration – flights to Qatar/.test(t)) return cur(d.dest) === 'QAR';
      if (/^Currency declaration – flights to UAE/.test(t)) return cur(d.dest) === 'AED';
      if (/^Currency declaration – flights to KSA/.test(t)) return ksaIn;
      if (/^Entry cards \(international flights to KSA\)/.test(t)) return ksaIn;
      if (/^Entering KSA airspace/.test(t)) {
        if (!ksaIn) return false;
        if (/– night flights/.test(t) && !isNightAt(d)) return false;
        if (/– day flights/.test(t) && isNightAt(d)) return false;
        return /Guest Director/.test(t) ? isMeGD(d) : !isMeGD(d); // GD variants (Saudi and non-Saudi GD) for the GD only, the cabin crew variant for the rest
      }
      if (/^No smoking policy – KSA airports/.test(t)) return cur(d.dest) === 'SAR';
      if (/^Singapore – arrival card/.test(t)) return d.dest === 'SIN';
      return false;
    };
    const items = [];
    (window.ANN_SECTIONS || []).forEach(sec => sec[1].forEach(it => { if (want(it)) items.push({ sec: sec[0], it }); }));
    if (!items.length) return '';
    return '<details class="fd-band"><summary><span>Destination announcements</span><small>' + items.length + '</small></summary>' +
      '<div class="an-chips2">' + items.map((x, i) => '<button class="an-chip2' + (x.it.t === 'CC' ? ' an-cc' : '') + '" onclick="inlineToggle(\'ann-' + i + '\')">' + esc2(x.it.en) + (x.it.when ? '<small>' + whenHL(x.it.when) + '</small>' : '') + '</button>' +
        '<div class="hot-more" id="ann-' + i + '" hidden><div class="an-txt">' + (x.it.note ? esc2(fillAnn(x.it.note, d, false)) : '<span class="muted">—</span>') + '</div>' + (x.it.ar ? '<div class="an-ar" dir="rtl" style="margin-top:8px;font-size:15px">' + esc2(x.it.ar) + '</div>' : '') + (x.it.at ? '<div class="an-ar-body" dir="rtl">' + esc2(fillAnn(x.it.at, d, true)) + '</div>' : '') + '</div>').join('') + '</div></details>';
  };
  window.destAnnOpen = function (i) {
    const it = (window.DEST_ANN || [])[i]; if (!it) return;
    modalPush(it.en, '<div class="an-tag">' + whenHL(it.when) + '</div>' + '<div class="an-txt">' + (it.note ? esc2(it.note) : '<span class="muted">—</span>') + '</div>' +
      (it.ar ? '<div class="an-ar" dir="rtl" style="margin-top:8px;font-size:15px">' + esc2(it.ar) + '</div>' : '') +
      (it.at ? '<div class="an-ar-body" dir="rtl">' + esc2(it.at) + '</div>' : ''));
  };
  // Count of destination announcements for a flight (shown as a badge on the flight card).
  window.destAnnCount = function (d) { const h = window.destAnnHTML ? window.destAnnHTML(d) : ''; return (h.match(/an-chip2"/g) || []).length; };
  window.fleetHTML = function (d) {
    const x = fleetOf(tailOf(d)) || fleetOf(d.aircraft); const t = tailOf(d); const m = Number(d.minutes) || 0;
    const aug = d.crewMode === 'Augmented';
    const hm2 = v => Math.floor(v / 60) + 'h ' + String(v % 60).padStart(2, '0') + 'm';
    if (!x) return '<div class="fd-band fd-info"><div class="fb-kit-h">Fleet info · ' + esc2(t || '—') + '</div><small class="muted">No fleet data for this tail yet.</small></div>';
    const crew = aug ? row2('Crew (augmented, Full / Min)', x.aug.full + ' / ' + x.aug.min) : row2('Crew (Dom / Intl / Min)', x.crew.dom + ' / ' + x.crew.intl + ' / ' + x.crew.min);
    const more = row2('Block', hm2(m)) + row2('Max duty (CCOM Table A)', aug ? '20 h (only with takeoff/landing outside KSA), else 18 h' : '14 h') + crew +
      row2('Aircraft', esc2(x.model)) + row2('Business / Economy', (x.B || '—') + ' / ' + (x.Y || '—')) +
      row2('Connectivity · Streaming', yn(x.conn) + ' · ' + yn(x.stream)) + row2('Entertainment', esc2(x.ife)) +
      row2('Jump seats · Lavs · Galleys', x.jump + ' · ' + x.lav + ' · ' + x.galley);
    return '<div class="fd-band fd-info"><div class="fb-kit-h">Fleet info · ' + esc2(t || '—') + ' · ' + esc2(x.code) + '</div>' +
      '<button class="hot-chip" onclick="inlineToggle(\'fleet-more\')"><span class="hot-ic">✈️</span><span class="hot-t"><b>' + esc2(x.model) + '</b><small>' + esc2(t || '—') + ' · ' + esc2(x.code) + '</small></span><span class="hot-go">›</span></button>' +
      '<div class="hot-more" id="fleet-more" hidden>' + more + '</div></div>';
  };
  window.fleetOpen = function () { modalPush(window.FLEET_TITLE || 'Fleet info', '<div class="fd-info">' + (window.FLEET_DETAIL || '') + '</div>'); };
  window.openFleet = function () {
    const fam = {};
    (window.FLEET_TYPES || []).forEach(x => { (fam[x.fam] = fam[x.fam] || []).push(x); });
    modal('Saudia fleet', Object.keys(fam).map(k => '<h3>' + esc2(k) + '</h3>' + fam[k].map(x =>
      '<details class="fd-band lb-eq" ontoggle="if(this.open)loadFleetDiag(this.querySelector(\'.fd-diag\'))"><summary><span>' + esc2(x.code) + ' · ' + esc2(x.model) + '</span><small>' + x.tails.length + '</small></summary>' +
      typeCard(x) + fleetDiagHTML(x.code) + '<div class="muted ltr" style="margin-top:6px;font-size:12px">' + esc2(x.tails.join(' · ')) + '</div></details>').join('')).join(''));
  };
  // Accordion for the flight page sections: opening one closes the others in the same flight panel.
  document.addEventListener("toggle", e => {
    const t = e.target;
    if (!(t instanceof HTMLDetailsElement) || !t.open || !t.classList.contains("fd-band")) return;
    const scope = t.closest(".fd-panel"); if (!scope) return;
    scope.querySelectorAll("details.fd-band[open]").forEach(x => { if (x !== t && !x.contains(t) && !t.contains(x)) x.open = false; }); // keep the parent Service block open when YC or PC opens
    scope.querySelectorAll(".hot-more:not([hidden])").forEach(x => { if (!t.contains(x)) x.hidden = true; });
  }, true);
  // Opening one inline detail closes the others in the same flight panel, so the page stays tidy.
  window.inlineToggle = function (id) {
    const el = document.getElementById(id); if (!el) return;
    if (!el.hidden) { el.hidden = true; return; }
    const scope = el.closest('.fd-panel') || document;
    scope.querySelectorAll('.hot-more:not([hidden])').forEach(x => { if (x !== el && !x.contains(el)) x.hidden = true; });
    scope.querySelectorAll('details.fd-band[open]').forEach(x => { if (!x.contains(el)) x.open = false; });
    el.hidden = false;
  };
  window.hotelHTML = function (d) {
    const code = String(d.dest || '').toUpperCase(); const st = (window.HOTELS || {})[code];
    // Flights back to base: crew go home, so no hotel card.
    if (!st || !(st.hotels || []).length || code === String((window.S && S.prefs && S.prefs.base) || 'JED').toUpperCase()) return '';
    const rows = st.hotels.map((h, i) => {
      const id = 'hot-' + code + '-' + i, q = encodeURIComponent(h.name + ' ' + h.address);
      const more = '<div class="hot-addr">' + esc2(h.address) + '</div>' +
        (h.phone ? row2('Phone', '<span class="ltr">' + esc2(h.phone) + '</span>') : '') +
        ((h.benefits || []).length ? '<div class="hot-tags">' + h.benefits.map(b => '<span>' + esc2(b) + '</span>').join('') + '</div>' : '') +
        ((h.details || []).length ? '<ul class="fd-hd">' + h.details.map(x => '<li>' + esc2(x) + '</li>').join('') + '</ul>' : '') +
        '<button class="btn primary" style="margin-top:10px;width:100%" onclick="window.open(\'https://www.google.com/maps/search/?api=1&query=' + q + '\',\'_blank\')">Open in Google Maps</button>';
      return '<button class="hot-chip" onclick="inlineToggle(\'' + id + '\')"><span class="hot-ic">🏨</span><span class="hot-t"><b>' + esc2(h.name) + '</b><small>' + esc2(String(h.address || '').split(',')[0]) + '</small></span><span class="hot-go">›</span></button>' +
        '<div class="hot-more" id="' + id + '" hidden>' + more + '</div>';
    }).join('');
    return '<div class="fd-band fd-info"><div class="fb-kit-h">Hotel · ' + esc2(code) + ' · ' + esc2(st.airport || '') + '</div>' + rows + '</div>';
  };

  window.logHTML = function (d) {
    const t = tailOf(d); if (!t) return '';
    return '<div class="fd-logbook fd-band" data-tail="' + esc2(t) + '"><div class="fb-kit-h">Aircraft logbook · ' + esc2(t) + '</div><div class="lb-list"><small class="muted">Loading…</small></div>' +
      '<form class="lb-form" onsubmit="event.preventDefault();lbAdd(this)"><input name="text" maxlength="300" autocomplete="off" placeholder="Write a defect or note"><label class="lb-cam" title="Add photo">📷<input type="file" accept="image/*" capture="environment" hidden onchange="lbPick(this)"></label><button class="btn primary" type="submit">Add</button></form><small class="lb-pick muted"></small></div>';
  };
  const lbQueue = () => { try { return JSON.parse(localStorage.getItem("sama-lb-queue") || "[]"); } catch (e) { return []; } };
  const lbQueueSave = q => { try { localStorage.setItem("sama-lb-queue", JSON.stringify(q)); } catch (e) {} };
  const lbRowsHTML = (ents, tail) => ents.length ? ents.map(e => '<div class="lb-row' + (e.open ? '' : ' lb-closed') + '"><div><small class="muted ltr">' + esc2(new Date(e.t).toLocaleString('en-GB', { timeZone: 'Asia/Riyadh', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</small>' + (e.open ? ' <small class="muted ltr">PRN ' + esc2(e.prn || '—') + '</small>' : '') + '<div>' + esc2(e.text || '') + '</div>' + (e.img ? '<img class="lb-img" alt="" data-id="' + esc2(e.id) + '" data-tail="' + esc2(tail) + '">' : '') + '</div>' + (e.open ? '<button class="btn lb-done" data-id="' + esc2(e.id) + '" onclick="lbClose(this)">Resolved</button>' : '<small class="muted">Resolved</small>') + (e.canDel ? ' <button class="btn lb-done" data-id="' + esc2(e.id) + '" onclick="lbDelete(this)">Delete</button>' : '') + '</div>').join("") : "<small class=\"muted\">No entries yet.</small>";
  const lbPendHTML = tail => lbQueue().filter(q => q.tail === tail).map(q => "<div class=\"lb-row lb-pend\"><div><small class=\"muted ltr\">Waiting to send</small><div>" + esc2(q.text || "(photo)") + "</div></div></div>").join("");
  window.lbFlush = async function () {
    if (!(window.P && P.token) || !navigator.onLine) return;
    let q = lbQueue(), sent = 0;
    while (q.length) {
      const x = q[0];
      try {
        const r = await fetch("/api/logbook", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + P.token }, body: JSON.stringify({ tail: x.tail, text: x.text, img: x.img, prn: x.prn }) });
        if (!r.ok) break;
      } catch (e) { break; }
      q.shift(); lbQueueSave(q); sent++;
    }
    if (sent) document.querySelectorAll(".fd-logbook").forEach(b => loadLogbook(b));
  };
  window.addEventListener("online", () => { lbFlush(); });
  window.loadLogbook = async function (box) {
    if (!box) return;
    const list = box.querySelector('.lb-list');
    if (!(window.P && P.token)) { list.innerHTML = '<small class="muted">Connect the CAE portal to use the logbook.</small>'; return; }
    try {
      const r = await fetch('/api/logbook?tail=' + encodeURIComponent(box.dataset.tail), { headers: { Authorization: 'Bearer ' + P.token } });
      const j = await r.json();
      const ents = j.entries || []; try { localStorage.setItem('sama-lb-' + box.dataset.tail, JSON.stringify(ents)); } catch (e) {}
      list.innerHTML = lbPendHTML(box.dataset.tail) + lbRowsHTML(ents, box.dataset.tail); lbFlush();
      list.querySelectorAll('img.lb-img').forEach(async im => {
        try {
          const ir = await fetch('/api/logbook/img?tail=' + encodeURIComponent(im.dataset.tail) + '&id=' + encodeURIComponent(im.dataset.id), { headers: { Authorization: 'Bearer ' + P.token } });
          if (ir.ok) im.src = URL.createObjectURL(await ir.blob()); else im.remove();
        } catch (e) { im.remove(); }
      });
    } catch (e) { let c = []; try { c = JSON.parse(localStorage.getItem('sama-lb-' + box.dataset.tail) || '[]'); } catch (_) {} list.innerHTML = lbPendHTML(box.dataset.tail) + (c.length ? '<small class="muted">Offline: saved copy</small>' : '') + lbRowsHTML(c, box.dataset.tail); }
  };
  window.lbPick = function (input) {
    const form = input.closest('form'), box = input.closest('.fd-logbook'), hint = box.querySelector('.lb-pick');
    const file = input.files && input.files[0]; if (!file) return;
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      let w = im.width, h = im.height, q = 0.8, out = '';
      const sc = Math.min(1, 1280 / Math.max(w, h));
      const cv = document.createElement('canvas'); cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      for (let i = 0; i < 6; i++) { out = cv.toDataURL('image/jpeg', q); if (out.length <= 300000) break; q -= 0.12; }
      URL.revokeObjectURL(url);
      if (out.length > 300000) { input.value = ''; hint.textContent = 'Photo too large, choose a smaller one'; return; }
      form.dataset.img = out; hint.textContent = 'Photo attached ✓';
    };
    im.onerror = () => { URL.revokeObjectURL(url); hint.textContent = 'Could not read photo'; };
    im.src = url;
  };
  window.lbAdd = async function (form) {
    const text = form.text.value.trim(), img = form.dataset.img || ''; if (!text && !img) return;
    const box = form.closest('.fd-logbook');
    try {
      const r = await fetch('/api/logbook', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify({ tail: box.dataset.tail, text, img, prn: window.myPrn ? window.myPrn() : '' }) });
      if (r.ok) { form.reset(); delete form.dataset.img; box.querySelector('.lb-pick').textContent = ''; loadLogbook(box); } else toast('Not saved');
    } catch (e) { const q = lbQueue(); q.push({ tail: box.dataset.tail, text, img, prn: window.myPrn ? window.myPrn() : '', t: Date.now() }); lbQueueSave(q); form.reset(); delete form.dataset.img; box.querySelector('.lb-pick').textContent = ''; loadLogbook(box); toast('Saved on device, will send when online'); }
  };
  window.lbClose = async function (btn) {
    const box = btn.closest('.fd-logbook');
    try {
      const r = await fetch('/api/logbook/close', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify({ tail: box.dataset.tail, id: btn.dataset.id, prn: window.myPrn ? window.myPrn() : '' }) });
      if (r.ok) loadLogbook(box); else toast('Not saved');
    } catch (e) { toast('Not saved'); }
  };
  window.lbDelete = async function (btn) {
    const box = btn.closest('.fd-logbook');
    if (!confirm('Delete this resolved entry? This cannot be undone.')) return;
    try {
      const r = await fetch('/api/logbook/delete', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + P.token }, body: JSON.stringify({ tail: box.dataset.tail, id: btn.dataset.id }) });
      if (r.ok) loadLogbook(box); else toast('Not allowed');
    } catch (e) { toast('Not saved'); }
  };
  (function () { const st = document.createElement('style'); st.textContent = '.lb-open{margin-inline-start:6px;background:#ffb547;color:#1a1000;border-radius:999px;padding:1px 7px;font-size:11px;font-weight:800;vertical-align:middle}.lb-row{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(120,230,180,.12);font-size:13px}.lb-closed{opacity:.5}.lb-form{display:flex;gap:8px;margin-top:10px}.lb-form input{flex:1;min-width:0}.lb-tail{margin-top:8px;border:0;padding:0}.lb-tail summary{cursor:pointer;font-weight:700;padding:6px 0}.lb-eq{margin-top:8px}.fd-hd{margin:6px 0 0;padding-inline-start:18px;font-size:13px;line-height:1.6}.fd-hotel{padding:8px 0;border-bottom:1px solid rgba(120,230,180,.12)}.aug-tag{font-size:9px;letter-spacing:.05em;opacity:.75;margin-inline-start:4px;white-space:nowrap}.lb-img{display:block;max-width:100%;max-height:220px;border-radius:10px;margin-top:6px}.lb-cam{display:grid;place-items:center;width:44px;border-radius:12px;background:rgba(120,230,180,.12);cursor:pointer;font-size:18px;flex:none}.lb-pick{display:block;margin-top:6px;font-size:12px}.lb-done{min-height:0;padding:4px 10px;font-size:12px;white-space:nowrap}'; document.head.appendChild(st); })();
  // Aircraft logbook, organised as fleet -> equipment -> tail. Tails come from the flights in the roster.
  async function openCounts() {
    if (!(window.P && P.token)) return {};
    try { const r = await fetch('/api/logbook/summary', { headers: { Authorization: 'Bearer ' + P.token } }); const j = await r.json(); return j.counts || {}; } catch (e) { return {}; }
  }
  window.openLogbook = async function () {
    const tails = {};
    S.duties.filter(isFlight).forEach(d => { const t = tailOf(d); if (!t) return; const eq = String(d.equipment || '').toUpperCase() || '—'; if (!tails[t] || tails[t] === '—') tails[t] = eq; });
    // every tail in the fleet list shows, even if none of your flights were on it (crew can write on any tail)
    (window.FLEET_TYPES || []).forEach(x => (x.tails || []).forEach(t => { if (!tails[t]) tails[t] = x.code; }));
    const fam = eq => /^77/.test(eq) ? 'Boeing 777' : /^78/.test(eq) ? 'Boeing 787' : /^33/.test(eq) ? 'Airbus A330' : /^32/.test(eq) ? 'Airbus A320 family' : 'Other';
    const tree = {};
    Object.keys(tails).forEach(t => { const eq = tails[t], F = fam(eq); (tree[F] = tree[F] || {}); (tree[F][eq] = tree[F][eq] || []).push(t); });
    const fams = Object.keys(tree).sort();
    const cnt = await openCounts(), ob = n => n ? '<b class="lb-open" title="open">' + n + '</b>' : '';
    const sumT = list => list.reduce((a, t) => a + (cnt[t] || 0), 0);
    const body = fams.length ? fams.map(F => '<details class="fd-band"><summary><span>' + esc2(F) + '</span>' + ob(sumT([].concat(...Object.values(tree[F])))) + '</summary>' +
      Object.keys(tree[F]).sort().map(eq => '<details class="fd-band lb-eq"><summary><span>' + esc2(eq) + '</span>' + ob(sumT(tree[F][eq])) + '<small>' + tree[F][eq].length + '</small></summary>' +
        tree[F][eq].sort().map(t => '<details class="lb-tail" ontoggle="if(this.open)loadLogbook(this.querySelector(\'.fd-logbook\'))"><summary><span class="ltr">' + esc2(t) + '</span>' + ob(cnt[t] || 0) + '</summary>' + logHTML({ aircraft: t }) + '</details>').join('') +
        '</details>').join('') + '</details>').join('')
      : '<div class="notice">No aircraft yet. Tails appear here after your flights are loaded from the roster.</div>';
    modal('Aircraft logbook', '<div class="notice">Shared with crew who use this app. Entries show no names. Official defects still go through the official tech log.</div>' + body);
  };
  window.openTracker = function () { modal('Flight tracker', window.trackCard ? trackCard() : ''); };

  // More: Announcements and Flight tracker tiles, first in the grid.
  const _more = window.more;
  window.more = function () {
    const base = _more ? _more.apply(this, arguments) : '';
    try {
      return base.replace('class="grid2">', 'class="grid2">' + tile('plane', 'Announcements', 'Per flight, auto-filled', 'openAnnounce()') + tile('book', 'Aircraft logbook', 'Shared defects per tail', 'openLogbook()') + tile('map', 'Flight tracker', 'Map & live tracking', 'openTracker()'));
    } catch (e) { return base; }
  };
})();
