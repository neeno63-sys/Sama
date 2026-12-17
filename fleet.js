/* Saudia fleet configuration (from eCrew Fleet pages, 2026). Tails are stored without dashes, e.g. HZA-SH -> HZASH.
   layout = business seat layout: 121 (1-2-1), 222 (2-2-2), other, or null (unknown). Source: third-party seat maps, NOT yet confirmed in company documents. */
(function () {
  const T = (pre, list) => list.map(x => pre + x);
  window.FLEET_TYPES = [
    { code: '321', layout: 'other', fam: 'Airbus A320 family', model: 'Airbus A321XLR', F: 0, B: 20, Y: 145, conn: true, stream: false, jump: 6, lav: 3, galley: 2, ife: 'Thales i5', crew: { dom: 6, intl: 6, min: 5 }, aug: { full: 9, min: 8 }, tails: T('HZA', ['SH','SI','SJ','SK','SL','SM','SN','SO','SP','SQ','SR','ST','SU','SV','SW']) },
    { code: '323', layout: 'other', fam: 'Airbus A320 family', model: 'Airbus A321XLR', F: 0, B: 20, Y: 168, conn: true, stream: false, jump: 7, lav: 3, galley: 2, ife: 'Panasonic NEXT', crew: { dom: 6, intl: 6, min: 5 }, aug: { full: 9, min: 8 }, tails: T('HZA', ['SAA','SAB','SAC','SAD','SAE','SAG','SAH','SAJ','SAK','SAL','SAM','SAN','SAP','SAQ']) },
    { code: '324', layout: 'other', fam: 'Airbus A320 family', model: 'Airbus A321XLR', F: 0, B: 24, Y: 120, conn: true, stream: false, jump: 5, lav: 3, galley: 2, ife: 'Panasonic ASTROVA', crew: { dom: 6, intl: 6, min: 5 }, aug: { full: 9, min: 8 }, tails: T('HZA', ['SBA','SBB','SBC','SBD','SBE','SBF','SBG']) },
    { code: '32N', layout: 'other', fam: 'Airbus A320 family', model: 'Airbus A320ceo', F: 0, B: 12, Y: 132, conn: true, stream: true, jump: 6, lav: 3, galley: 2, ife: 'Panasonic eXO', crew: { dom: 5, intl: 5, min: 4 }, aug: null, tails: T('HZA', ['S51','S52','S53','S54','S55','S56','S57','S58','S59','S60','S61','S62','S63','S64','S65','S66','S67','S68','S69','S72','S73','S74','S75','S76','S77','S78','S79','S82','S83','S84']) },
    { code: '32U', layout: 'other', fam: 'Airbus A320 family', model: 'Airbus A320', F: 0, B: 20, Y: 90, conn: true, stream: true, jump: 6, lav: 3, galley: 2, ife: 'Panasonic eX1', crew: { dom: 5, intl: 5, min: 4 }, aug: { full: 8, min: 7 }, tails: T('HZA', ['SA','SB','SC','SD','SE','SF','SG']) },
    { code: '333', layout: '222', fam: 'Airbus A330', model: 'Airbus A330', F: 0, B: 36, Y: 262, conn: true, stream: false, jump: 13, lav: 9, galley: 3, ife: 'Thales i5', crew: { dom: 10, intl: 10, min: 8 }, aug: { full: 12, min: 11 }, tails: T('HZA', ['QA','QB','QC','QD','QE','QF','QG','QH']) },
    { code: '33D', layout: '222', fam: 'Airbus A330', model: 'Airbus A330', F: 0, B: 36, Y: 252, conn: true, stream: false, jump: 13, lav: 9, galley: 3, ife: 'Thales i5', crew: { dom: 10, intl: 10, min: 8 }, aug: { full: 12, min: 11 }, tails: T('HZA', ['QI','QJ','QK','QL']) },
    { code: '33R', layout: '222', fam: 'Airbus A330', model: 'Airbus A330', F: 0, B: 30, Y: 300, conn: true, stream: false, jump: 13, lav: 8, galley: 2, ife: 'Thales i5', crew: { dom: 10, intl: 11, min: 8 }, aug: { full: 12, min: 11 }, tails: T('HZA', ['Q11','Q12','Q13','Q14','Q15','Q16','Q17','Q18','Q19','Q20','Q21','Q22','Q23','Q24','Q25','Q26','Q27','Q28','Q29']) },
    { code: '773', layout: '222', fam: 'Boeing 777', model: 'Boeing 777-368ER', F: 0, B: 30, Y: 383, conn: false, stream: false, jump: 17, lav: 11, galley: 4, ife: 'Thales i5', crew: { dom: 11, intl: 13, min: 10 }, aug: { full: 14, min: 13 }, tails: T('HZA', ['K12','K13','K16']) },
    { code: '77D', layout: '222', fam: 'Boeing 777', model: 'Boeing 777-368ER', F: 0, B: 12, Y: 393, conn: true, stream: false, jump: 17, lav: 11, galley: 4, ife: 'Thales Gen III', crew: { dom: 11, intl: 13, min: 10 }, aug: { full: 14, min: 13 }, tails: T('HZA', ['K17','K18','K19','K20','K21','K22']) },
    { code: '77H', layout: '222', fam: 'Boeing 777', model: 'Boeing 777-368ER', F: 0, B: 30, Y: 351, conn: true, stream: false, jump: 17, lav: 11, galley: 4, ife: 'Thales Avant', crew: { dom: 11, intl: 13, min: 10 }, aug: { full: 14, min: 13 }, tails: T('HZA', ['K23','K24','K25','K26','K27','K28','K29','K30']) },
    { code: '77U', layout: null, fam: 'Boeing 777', model: 'Boeing 777-368ER', F: 0, B: 12, Y: 433, conn: true, stream: false, jump: 17, lav: 11, galley: 4, ife: 'Thales Avant', crew: { dom: 11, intl: 13, min: 10 }, aug: { full: 14, min: 13 }, tails: T('HZA', ['K11','K14','K15','K31','K32','K33','K34','K35']) },
    { code: '77Z', layout: '121', fam: 'Boeing 777', model: 'Boeing 777-368ER', F: 12, B: 36, Y: 242, conn: true, stream: false, jump: 17, lav: 11, galley: 4, ife: 'Thales Avant', crew: { dom: 11, intl: 14, min: 10 }, aug: { full: 15, min: 13 }, tails: T('HZA', ['K36','K37','K38','K39','K40','K41','K42','K43']) },
    { code: '780', layout: '121', fam: 'Boeing 787', model: 'Boeing 787-10', F: 0, B: 24, Y: 333, conn: false, stream: false, jump: 14, lav: 10, galley: 3, ife: 'Panasonic eX3', crew: { dom: 10, intl: 11, min: 8 }, aug: { full: 12, min: 11 }, tails: T('HZA', ['R24','R25','R26','R27','R28','R29','R32','R33']) },
    { code: '789', layout: '121', fam: 'Boeing 787', model: 'Boeing 787-9', F: 0, B: 24, Y: 274, conn: true, stream: false, jump: 13, lav: 9, galley: 3, ife: 'Thales Avant', crew: { dom: 10, intl: 11, min: 8 }, aug: { full: 12, min: 11 }, tails: T('HZA', ['R11','R12','R13','R22','R23','RA','RB','RC','RD','RE','RF','RG','RH']) }
  ];
  // normalised tail (no dashes) -> type record
  window.fleetOf = function (tail) {
    const t = String(tail || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return window.FLEET_TYPES.find(x => x.tails.some(r => r.replace(/-/g, '') === t)) || null;
  };
  window.FLEET_TYPES.forEach(x => { x.tails = x.tails.map(r => r.replace(/-/g, '')); });
})();
