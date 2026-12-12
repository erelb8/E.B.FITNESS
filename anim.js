/* =====================================================================
   E.B FIT — הדמיות תרגילים
   ---------------------------------------------------------------------
   דמות מקלות שמבצעת את התנועה, מצוירת בזמן אמת על canvas. אין קבצים,
   אין אחסון ואין תעבורה — עובד גם בלי רשת. 855 סרטונים היו תופסים
   כשליש מהאחסון החינמי ושוחקים את מכסת הצפייה החודשית.

   איך זה בנוי:
   • תנוחה = מיקום האגן, זווית הגו, והיעדים של כפות הרגליים והידיים.
     הברכיים והמרפקים מחושבים בקינמטיקה הפוכה (IK) — כך אורכי הגפיים
     קבועים, והרגל שעל הרצפה נשארת על הרצפה.
   • תבנית תנועה = כמה תנוחות ברצף, בלולאה. בערך 40 תבניות מכסות את
     כל 855 התרגילים; הציוד (מוט, משקולות, כבל...) מצויר לפי התרגיל.
   • classify — מתאים לכל תרגיל תבנית לפי השם, השריר והציוד.

   ההדמיה היא תנועה כללית ולא הוראת טכניקה. סרטון אמיתי של המאמן
   (video.js) גובר עליה תמיד.

   מערכת צירים: הרצפה ב-y=0, למעלה שלילי. x חיובי = קדימה (אל מול
   הדמות). זווית 0 = למעלה, 90 = קדימה, 180 = למטה.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['anim'] = 'v302';

  var L = { shin: 62, thigh: 64, torso: 78, uarm: 46, farm: 42, neck: 9, head: 15, foot: 17 };
  var ARM = L.uarm + L.farm;

  function dir(a) { var r = a * Math.PI / 180; return [Math.sin(r), -Math.cos(r)]; }
  function add(p, v, k) { k = k == null ? 1 : k; return [p[0] + v[0] * k, p[1] + v[1] * k]; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpP(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }

  /* שתי עצמות מ-root אל target. pref קובע לאיזה צד המפרק מתכופף:
     R קדימה, L אחורה, U למעלה, D למטה; + ו-- — צד קבוע ביחס לקו
     root→target (מהצד: מרפק +, ברך - — הכיוון האנטומי, ראו anat).
     side (1/-1) — בין שתי תנוחות:
     באיזה צד של הקו root→target המפרק נמצא (ראו frame) */
  function ik(root, target, l1, l2, pref, side) {
    var dx = target[0] - root[0], dy = target[1] - root[1];
    var d = Math.hypot(dx, dy) || 0.001;
    var max = l1 + l2 - 0.01, min = Math.abs(l1 - l2) + 0.01;
    var dd = Math.max(min, Math.min(max, d));
    var end = [root[0] + dx / d * dd, root[1] + dy / d * dd];
    var a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd))));
    var base = Math.atan2(dy, dx);
    var c1 = [root[0] + l1 * Math.cos(base + a), root[1] + l1 * Math.sin(base + a)];
    var c2 = [root[0] + l1 * Math.cos(base - a), root[1] + l1 * Math.sin(base - a)];
    var pick = side ? (cross(root, end, c1) * side > 0 ? c1 : c2)
             : pref === '+' || pref === '-' ? (cross(root, end, c1) * (pref === '+' ? 1 : -1) > 0 ? c1 : c2)
             : pref === 'L' ? (c1[0] < c2[0] ? c1 : c2)
             : pref === 'U' ? (c1[1] < c2[1] ? c1 : c2)
             : pref === 'D' ? (c1[1] > c2[1] ? c1 : c2)
             : (c1[0] > c2[0] ? c1 : c2);
    return { mid: pick, end: end };
  }

  /* ---------- תנוחה ---------- */
  /* יעד: [x,y] מוחלט, או ['s',dx,dy] יחסית לכתף, או ['h',dx,dy] לאגן */
  function resolve(kf) {
    var hip = kf.hip, sh = add(hip, dir(kf.torso), L.torso);
    sh = [sh[0], sh[1] - (kf.shy || 0)];
    function res(p, near) {
      if (!p) return near ? [near[0] - 7, near[1]] : null;
      if (p[0] === 's') return [sh[0] + p[1], sh[1] + p[2]];
      if (p[0] === 'h') return [hip[0] + p[1], hip[1] + p[2]];
      return p.slice();
    }
    var f1 = res(kf.f1), h1 = res(kf.h1);
    return {
      hip: hip.slice(), torso: kf.torso, shy: kf.shy || 0, head: kf.head || 0, th: kf.th || 1, ah: kf.ah || 1, fs: kf.fs || 1, wf: kf.wf || 0,
      f1: f1, f2: res(kf.f2, f1), h1: h1, h2: res(kf.h2, h1),
      fa1: kf.fa1 == null ? 90 : kf.fa1, fa2: kf.fa2 == null ? (kf.fa1 == null ? 90 : kf.fa1) : kf.fa2,
      kb: kf.kb || 'R', kb2: kf.kb2 || kf.kb || 'R', eb: kf.eb || 'D', eb2: kf.eb2 || kf.eb || 'D',
      hs1: !!(kf.h1 && kf.h1[0] === 's'), hs2: kf.h2 ? kf.h2[0] === 's' : !!(kf.h1 && kf.h1[0] === 's'),
      fh1: !!(kf.f1 && kf.f1[0] === 'h'), fh2: kf.f2 ? kf.f2[0] === 'h' : !!(kf.f1 && kf.f1[0] === 'h')
    };
  }
  /* אינטרפולציה של היסט בזווית ובאורך — סיבוב סביב השורש, בכיוון הקצר */
  function arc(o, c, f) {
    var a1 = Math.atan2(o[1], o[0]), d = Math.atan2(c[1], c[0]) - a1;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    var r = lerp(Math.hypot(o[0], o[1]), Math.hypot(c[0], c[1]), f), a = a1 + d * f;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  function shoulderOf(p) { var sh = add(p.hip, dir(p.torso), L.torso); return [sh[0], sh[1] - p.shy]; }
  /* יד שמוגדרת ביחס לכתף נעה בקשת סביב הכתף ולא בקו ישר: הזרוע מסתובבת.
     בקו ישר היד עברה ליד הכתף (קפיצה, ברפי, סנאץ׳) והמרפק קפץ, ובהנפה
     קדמית המרפק התכופף באמצע. יד שעל הרצפה (ערך מוחלט) נשארת במקום. */
  function swing(a, b, t, m, k) {
    if (!a['hs' + k] || !b['hs' + k]) return;
    var sa = shoulderOf(a), sb = shoulderOf(b), sm = shoulderOf(m), h = 'h' + k;
    m[h] = add(sm, arc([a[h][0] - sa[0], a[h][1] - sa[1]], [b[h][0] - sb[0], b[h][1] - sb[1]], t));
  }
  /* אותו דבר לרגל שמוגדרת ביחס לאגן (סיבובי ירך) */
  function swingLeg(a, b, t, m, k) {
    if (!a['fh' + k] || !b['fh' + k]) return;
    var f = 'f' + k;
    m[f] = add(m.hip, arc([a[f][0] - a.hip[0], a[f][1] - a.hip[1]], [b[f][0] - b.hip[0], b[f][1] - b.hip[1]], t));
  }
  function mix(a, b, t) {
    var m = {
      hip: lerpP(a.hip, b.hip, t), torso: lerp(a.torso, b.torso, t), shy: lerp(a.shy, b.shy, t),
      head: lerp(a.head, b.head, t), th: lerp(a.th, b.th, t), ah: lerp(a.ah, b.ah, t), fs: lerp(a.fs, b.fs, t),
      f1: lerpP(a.f1, b.f1, t), f2: lerpP(a.f2, b.f2, t), h1: lerpP(a.h1, b.h1, t), h2: lerpP(a.h2, b.h2, t),
      fa1: lerp(a.fa1, b.fa1, t), fa2: lerp(a.fa2, b.fa2, t), wf: lerp(a.wf || 0, b.wf || 0, t),
      /* בלי צד (שתי התנוחות ישרות) — ה-pref של התנוחה הראשונה לכל המעבר.
         החלפה באמצע הזיזה מרפק "כמעט ישר" בבת אחת */
      kb: a.kb, kb2: a.kb2, eb: a.eb, eb2: a.eb2
    };
    swing(a, b, t, m, 1); swing(a, b, t, m, 2); swingLeg(a, b, t, m, 1); swingLeg(a, b, t, m, 2);
    return m;
  }
  /* מבט מלפנים: אותה דמות ואותו IK, אבל הירכיים והכתפיים זה ליד זה
     (ניצב לגו) במקום אחד מאחורי השני. כך רואים תנועה לצדדים — לאנג׳
     צידי, הרחקות צד, הרמת רגל בשכיבה על הצד — שמהצד פשוט לא נראית.
     th מקצר את הירך בישיבה: הירך מכוונת אל המצלמה ונראית קצרה. בלעדיו
     אי אפשר לצייר מכונת מקרבים/מרחיקים מלפנים. ah — אותו דבר לזרועות
     שמושטות קדימה (פתיחת גומייה). */
  var HW = 13, SW = 21;
  function bodyFront(p) {
    var hc = p.hip, sc = add(hc, dir(p.torso), L.torso); sc[1] -= p.shy;
    var tv = dir(p.torso), n = [-tv[1], tv[0]];
    var hd = add(sc, dir(p.torso + p.head), L.neck + L.head);
    var hR = [hc[0] + n[0] * HW, hc[1] + n[1] * HW], hL = [hc[0] - n[0] * HW, hc[1] - n[1] * HW];
    var sR = [sc[0] + n[0] * SW, sc[1] + n[1] * SW], sL = [sc[0] - n[0] * SW, sc[1] - n[1] * SW];
    var g = p.side || [];
    var k1 = ik(hR, p.f1, L.thigh * p.th, L.shin, p.kb, g[0]), k2 = ik(hL, p.f2, L.thigh * p.th, L.shin, p.kb2, g[1]);
    var e1 = ik(sR, p.h1, L.uarm * p.ah, L.farm * p.ah * p.fs, p.eb, g[2]), e2 = ik(sL, p.h2, L.uarm * p.ah, L.farm * p.ah * p.fs, p.eb2, g[3]);
    return {
      hip: hR, sh: sR, head: hd, hip2: hL, sh2: sL, hc: hc, sc: sc,
      knee1: k1.mid, ank1: k1.end, toe1: [k1.end[0] + n[0] * 7, k1.end[1] + n[1] * 7],
      knee2: k2.mid, ank2: k2.end, toe2: [k2.end[0] - n[0] * 7, k2.end[1] - n[1] * 7],
      elb1: e1.mid, wr1: e1.end, elb2: e2.mid, wr2: e2.end
    };
  }
  /* צד המפרק ביחס לקו מהשורש אל הקצה: חיובי או שלילי */
  function cross(r, e, m) { return (e[0] - r[0]) * (m[1] - r[1]) - (e[1] - r[1]) * (m[0] - r[0]); }
  function body(p, front) {
    if (front) return bodyFront(p);
    var sh = add(p.hip, dir(p.torso), L.torso); sh[1] -= p.shy;
    var hd = add(sh, dir(p.torso + p.head), L.neck + L.head);
    /* הצד הרחוק יוצא מנקודה מוזזת מעט — בלי זה הדמות נראית שטוחה,
       כאילו שתי הרגליים והידיים יוצאות מאותו מפרק */
    var tv = dir(p.torso), dep = [-tv[1] * 0 - 4, -2];
    var hip2 = [p.hip[0] + dep[0], p.hip[1] + dep[1]], sh2 = [sh[0] + dep[0], sh[1] + dep[1]];
    var g = p.side || [];
    var k1 = ik(p.hip, p.f1, L.thigh, L.shin, p.kb, g[0]), k2 = ik(hip2, p.f2, L.thigh, L.shin, p.kb2, g[1]);
    /* ah מהצד — רק הזרוע העליונה: המרפק יוצא הצידה, מחוץ למישור התמונה */
    var e1 = ik(sh, p.h1, L.uarm * p.ah, L.farm, p.eb, g[2]), e2 = ik(sh2, p.h2, L.uarm * p.ah, L.farm, p.eb2, g[3]);
    var out = {
      hip: p.hip, sh: sh, head: hd, hip2: hip2, sh2: sh2,
      knee1: k1.mid, ank1: k1.end, toe1: add(k1.end, dir(p.fa1), L.foot),
      knee2: k2.mid, ank2: k2.end, toe2: add(k2.end, dir(p.fa2), L.foot),
      elb1: e1.mid, wr1: e1.end, elb2: e2.mid, wr2: e2.end
    };
    /* wf — כפיפת שורש כף היד במעלות (חיובי = כף היד עולה כשהאמה מופנית
       קדימה). רק בכפיפת אמות; בשאר התבניות כף היד ממשיכה את האמה */
    if (p.wf) {
      var r = -p.wf * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r);
      [[e1, 'hand1'], [e2, 'hand2']].forEach(function (x) {
        var v = unit([x[0].end[0] - x[0].mid[0], x[0].end[1] - x[0].mid[1]]);
        out[x[1]] = add(x[0].end, [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca], 7);
      });
    }
    return out;
  }

  /* ---------- תנוחות בסיס ---------- */
  var HANG = ['s', 4, 86];
  function stand(o) { return Object.assign({ hip: [0, -125], torso: 0, f1: [0, 0], h1: HANG }, o || {}); }
  /* ידיים לפי ציוד, בתבניות שבהן זה משנה (סקוואט, לאנג׳, הליכה) */
  function holdFor(eq, mode) {
    if (mode === 'back' || (eq === 'bar' || eq === 'smith')) return { h: ['s', -12, 8], eb: 'D', hold: 'back' };
    if (eq === 'db' || eq === 'kb') return mode === 'side' ? { h: HANG, hold: 'hand' } : { h: ['s', 20, 34], eb: 'D', hold: 'hand' };
    if (eq === 'ball') return { h: ['s', 30, 34], eb: 'D', hold: 'ball' };
    if (eq === 'band') return { h: ['s', 10, 70], hold: 'band' };
    return { h: ['s', 84, 14], hold: null };
  }

  /* ---------- התבניות ----------
     כל תבנית מחזירה { kf:[{t,pose}], dur, props:[], hold } */
  var P = {};
  function seq(poses, dur) {
    var n = poses.length, kf = [];
    poses.forEach(function (p, i) { kf.push({ t: i / n, p: p }); });
    return { kf: kf, dur: dur || 2600 };
  }
  function bench(x, y, w) { return { k: 'bench', r: [x, y, w, 9] }; }

  P.squat = { he: 'סקוואט', hev: { deep: 'ישיבה בסקוואט נמוך', wall: 'סקוואט קיר' }, fn: function (eq, v) {
    var h = holdFor(eq);
    var A = stand({ h1: h.h, eb: h.eb }), B = stand({ hip: [-40, -66], torso: 38, h1: h.h, eb: h.eb });
    if (eq === 'machine') { A.torso = B.torso = 12; B.hip = [-30, -62]; }
    /* ישיבה בסקוואט נמוך: החזקה בתחתית, אגן נמוך מהברכיים, מרפקים בין
       הברכיים. סקוואט קיר: גב צמוד לקיר, ירכיים מקבילות לרצפה */
    if (v === 'deep') {
      var D = stand({ hip: [-30, -44], torso: 34, f1: [6, 0], h1: ['s', 40, 46], eb: 'D' });
      var s0 = seq([D, Object.assign({}, D, { hip: [-30, -46], torso: 31 })], 3600); s0.hold = null; return s0; }
    if (v === 'wall') {
      var Wl = { hip: [-22, -64], torso: 0, f1: [42, 0], kb: 'R', h1: ['s', 34, 56], eb: 'D' };
      var s1 = seq([Wl, Object.assign({}, Wl, { hip: [-22, -66] })], 3600); s1.props = [{ k: 'wall', x: -36 }]; return s1; }
    var s = seq([A, B], 2800); s.hold = h.hold; if (eq === 'smith') s.props = [{ k: 'rails' }];
    return s; } };
  P.jumpsquat = { anat: true, he: 'קפיצה', fn: function () {
    var s = seq([stand({ h1: ['s', 40, 60] }), stand({ hip: [-38, -70], torso: 40, h1: ['s', -30, 70] }),
                 stand({ hip: [0, -160], f1: [0, -34], fa1: 140, h1: ['s', 20, -84] }), stand({ hip: [-38, -70], torso: 40, h1: ['s', 50, 60] })], 2000);
    return s; } };
  P.boxjump = { anat: true, he: 'קפיצה לקופסה', fn: function () {
    var s = seq([stand({ hip: [-38, -70], torso: 40, h1: ['s', -30, 70] }), stand({ hip: [40, -190], f1: [60, -70], fa1: 120, h1: ['s', 30, -80] }),
                 stand({ hip: [55, -132], f1: [80, -55], torso: 25, h1: ['s', 50, 40] }), stand({ hip: [80, -180], f1: [80, -55], h1: HANG })], 2600);
    s.props = [{ k: 'box', r: [50, -55, 70, 55] }]; return s; } };
  P.lunge = { he: 'לאנג׳', fn: function (eq) {
    var h = holdFor(eq, 'side');
    var A = { hip: [-6, -122], torso: 3, f1: [42, 0], f2: [-62, 0], fa2: 125, h1: h.h, kb2: 'R' };
    var B = { hip: [-10, -64], torso: 6, f1: [42, 0], f2: [-62, 0], fa2: 125, h1: h.h, kb2: 'D' };
    var s = seq([A, B], 2800); s.hold = h.hold; return s; } };
  P.bulgarian = { he: 'סקוואט בולגרי', fn: function (eq) {
    var h = holdFor(eq, 'side');
    var A = { hip: [-4, -118], torso: 6, f1: [40, 0], f2: [-82, -48], fa2: 160, h1: h.h, kb2: 'D' };
    var B = { hip: [-14, -66], torso: 14, f1: [40, 0], f2: [-82, -48], fa2: 160, h1: h.h, kb2: 'D' };
    var s = seq([A, B], 2800); s.hold = h.hold; s.props = [bench(-130, -48, 70), { k: 'legs', r: [-125, -48, 60, 48] }]; return s; } };
  P.stepup = { he: 'עלייה על מדרגה', fn: function (eq) {
    var h = holdFor(eq, 'side');
    var A = { hip: [-4, -125], torso: 4, f1: [45, -52], f2: [-30, 0], h1: h.h };
    var B = { hip: [40, -178], torso: 2, f1: [45, -52], f2: [36, -60], fa2: 110, h1: h.h, kb2: 'R' };
    var s = seq([A, B], 3000); s.hold = h.hold; s.props = [{ k: 'box', r: [20, -52, 80, 52] }]; return s; } };
  P.hinge = { he: 'ציר ירך', fn: function (eq) {
    var back = eq === 'bar' && false;
    var A = stand({ h1: HANG }), B = stand({ hip: [-62, -110], torso: 76, h1: ['s', -4, 86] });
    var s = seq([A, B], 3000); s.hold = back ? 'back' : (eq === 'bar' ? 'plate' : (eq === 'db' || eq === 'kb') ? 'hand' : eq === 'band' ? 'bandfoot' : null);
    if (eq === 'cable') { s.hold = 'cable'; s.cable = [40, -6]; }
    return s; } };
  P.deadlift = { he: 'דדליפט', fn: function (eq) {
    var A = stand({ hip: [-54, -76], torso: 56, h1: ['s', -4, 86] }), B = stand({ h1: HANG });
    var s = seq([A, B], 3000); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : (eq === 'band' ? 'bandfoot' : 'hand'); return s; } };
  P.goodmorning = { he: 'גוד מורנינג', fn: function (eq) {
    var A = stand({ h1: ['s', -12, 8] }), B = stand({ hip: [-60, -112], torso: 76, h1: ['s', -12, 8] });
    var s = seq([A, B], 3000); s.hold = eq === 'bw' ? null : 'back'; return s; } };
  P.swing = { anat: true, he: 'סווינג', fn: function () {
    var A = stand({ hip: [-54, -102], torso: 70, h1: ['s', -28, 74] }), B = stand({ torso: -4, h1: ['s', 84, 6] });
    var s = seq([A, B], 1700); s.hold = 'kb'; return s; } };
  P.hipthrust = { he: 'היפ ת׳רסט', fn: function (eq) {
    var A = { hip: [0, -26], torso: -73, f1: [70, 0], h1: ['h', 4, -6], kb: 'U', eb: 'U' };
    var B = { hip: [6, -80], torso: -110, f1: [70, 0], h1: ['h', 4, -6], kb: 'U', eb: 'U' };
    var s = seq([A, B], 2600); s.props = [bench(-125, -46, 70), { k: 'legs', r: [-120, -46, 60, 46] }];
    s.hold = eq === 'bar' || eq === 'smith' || eq === 'db' || eq === 'machine' ? 'hipbar' : (eq === 'band' ? 'hipband' : null); return s; } };
  P.bridge = { he: 'גשר', fn: function (eq) {
    var A = { hip: [0, -10], torso: -92, f1: [56, 0], h1: [8, -3], kb: 'U', eb: 'U' };
    var B = { hip: [0, -56], torso: -121, f1: [56, 0], h1: [8, -3], kb: 'U', eb: 'U' };
    if (eq === 'ball') { A.f1 = B.f1 = [96, -40]; A.hip = [0, -14]; B.hip = [0, -52]; }
    var s = seq([A, B], 2600); s.hold = eq === 'ball' ? 'ballfeet' : (eq === 'band' ? 'hipband' : null);
    if (eq === 'trx') { A.f1 = B.f1 = [100, -40]; s.hold = 'trxfeet'; }
    return s; } };
  P.calf = { he: 'עליות עקבים', fn: function (eq, v) {
    if (v === 'seated') {
      var S1 = { hip: [0, -62], torso: 0, f1: [56, 0], fa1: 90, h1: ['s', 40, 70], kb: 'U', eb: 'D' };
      var S2 = { hip: [0, -62], torso: 0, f1: [56, -16], fa1: 145, h1: ['s', 40, 62], kb: 'U', eb: 'D' };
      var ss = seq([S1, S2], 2000); ss.props = [{ k: 'seat' }]; ss.hold = eq === 'machine' || eq === 'db' ? 'kneepad' : null; return ss; }
    /* קדמת השוק: העקב על הרצפה, האצבעות עולות */
    if (v === 'toes') return seq([stand({ fa1: 90, fa2: 90 }), stand({ fa1: 45, fa2: 45 })], 2000);
    if (v === 'legpress') { var lp = P.legpress.fn(); lp.kf[0].p = Object.assign({}, lp.kf[0].p, { fa1: 25 });
      lp.kf[1].p = Object.assign({}, lp.kf[0].p, { fa1: 75 }); lp.dur = 2000; return lp; }
    var h = holdFor(eq === 'machine' || eq === 'smith' ? 'bar' : eq, 'side');
    var A = stand({ h1: h.h, fa1: 90 }), B = stand({ hip: [0, -139], f1: [0, -14], fa1: 142, h1: h.h });
    var s = seq([A, B], 2000); s.hold = eq === 'machine' || eq === 'smith' || eq === 'bar' ? 'back' : h.hold; return s; } };
  P.legext = { he: 'פשיטת ברך', fn: function () {
    var A = { hip: [0, -62], torso: -8, f1: [64, -2], h1: ['h', 10, 8], kb: 'U' }, B = { hip: [0, -62], torso: -8, f1: [122, -78], h1: ['h', 10, 8], kb: 'U' };
    var s = seq([A, B], 2600); s.props = [{ k: 'seat' }]; s.hold = 'pad'; return s; } };
  P.legcurl = { he: 'כפיפת ברך', fn: function (eq, v) {
    if (eq === 'ball' || eq === 'trx' || eq === 'other') return P.bridge.fn(eq === 'other' ? 'bw' : eq);
    if (v === 'seated') {
      var S1 = { hip: [0, -62], torso: -8, f1: [122, -60], h1: ['h', 10, 8], kb: 'U' }, S2 = { hip: [0, -62], torso: -8, f1: [34, -2], h1: ['h', 10, 8], kb: 'U' };
      var ss = seq([S1, S2], 2600); ss.props = [{ k: 'seat' }]; ss.hold = 'pad'; return ss; }
    if (v === 'stand') {
      var side = eq === 'cable' || eq === 'band';
      var T1 = stand({ torso: 10, h1: ['s', 64, 20], eb: 'D' }), T2 = stand({ torso: 10, h1: ['s', 64, 20], eb: 'D' });
      if (side) { T1.f2 = [-4, -2]; T2.f2 = [-56, -84]; T2.kb2 = 'R'; T2.fa2 = 175; }
      else { T1.f1 = [4, -2]; T2.f1 = [-56, -84]; T2.fa1 = 175; T1.f2 = T2.f2 = [-6, 0]; }
      var st = seq([T1, T2], 2400); st.hold = side ? 'anklecable' : eq === 'db' ? 'footdb' : 'pad'; st.cable = [70, -10]; return st; }
    var A = { hip: [10, -60], torso: -90, f1: [134, -60], h1: ['s', -12, 24], kb: 'D', eb: 'D', fa1: 180 };
    var B = { hip: [10, -60], torso: -90, f1: [80, -122], h1: ['s', -12, 24], kb: 'D', eb: 'D', fa1: 180 };
    var s = seq([A, B], 2600); s.props = [bench(-100, -50, 200), { k: 'legs', r: [-90, -50, 170, 50] }]; s.hold = eq === 'band' ? 'bandfoot' : (eq === 'db' ? 'footdb' : 'pad'); return s; } };
  /* נורדיק: על הברכיים, העקבים מקובעים, הגוף נופל קדימה בקו ישר
     מהברך. הפוך — אותו דבר לאחור (ארבע ראשי) */
  P.nordic = { he: 'נורדיק', fn: function (eq, v) {
    function kneel(a) { var r = a * Math.PI / 180;
      return { hip: [64 * Math.sin(r), -64 * Math.cos(r)], torso: a, f1: [-62, -4], kb: 'D', fa1: 180, h1: ['s', 16, 30], eb: 'D' }; }
    var s = seq([kneel(0), kneel(v === 'rev' ? -36 : 52)], 3400);
    s.props = [{ k: 'ball', c: [-64, -15], r: 7 }]; if (eq === 'band') { s.hold = 'band'; s.cable = [150, -250]; } return s; } };
  P.legpress = { he: 'לחיצת רגליים', fn: function () {
    var A = { hip: [0, -42], torso: -58, f1: [112, -122], h1: ['h', 4, 8], kb: 'U', fa1: 30 }, B = { hip: [0, -42], torso: -58, f1: [62, -108], h1: ['h', 4, 8], kb: 'U', fa1: 30 };
    var s = seq([A, B], 2800); s.props = [{ k: 'sled' }]; return s; } };
  P.pushup = { he: 'שכיבת סמיכה', fn: function (eq, v) {
    var A = { hip: [-72, -55], torso: 67, f1: [-196, 0], h1: [0, 0], fa1: 160, kb: 'U', eb: 'L' };
    var B = { hip: [-74, -20], torso: 81, f1: [-196, 0], h1: [0, 0], fa1: 160, kb: 'U', eb: 'L' };
    /* פייק: אגן למעלה (V הפוך), הראש יורד אל בין הידיים */
    if (v === 'pike') { A = { hip: [-69, -114], torso: 110, f1: [-110, 0], h1: [0, 0], fa1: 150, kb: 'R', eb: 'L' };
      B = { hip: [-66, -104], torso: 140, f1: [-110, 0], h1: [0, 0], fa1: 150, kb: 'R', eb: 'L' }; }
    /* מהברכיים: הגוף מסתובב סביב הברך שעל הרצפה, השוקיים באוויר */
    if (v === 'knees') { A = { hip: [-60, -39], torso: 52, f1: [-150, -44], h1: [0, 0], fa1: 160, kb: 'D', eb: 'L' };
      B = { hip: [-50, -21], torso: 70, f1: [-150, -44], h1: [0, 0], fa1: 160, kb: 'D', eb: 'L' }; }
    var s = seq([A, B], 2400); if (eq === 'band') s.hold = 'bandback'; if (eq === 'trx') s.hold = 'trxhands';
    if (eq === 'ball') s.hold = 'ballhands'; return s; } };
  P.plank = { he: 'פלאנק', fn: function () {
    var A = { hip: [-72, -52], torso: 68, f1: [-196, 0], h1: [0, 0], fa1: 160, kb: 'U', eb: 'L' };
    var B = { hip: [-72, -58], torso: 66, f1: [-196, 0], h1: [0, 0], fa1: 160, kb: 'U', eb: 'L' };
    return seq([A, B], 3200); } };
  /* גלגלת בטן מהברכיים: הידיים על הגלגלת מתחת לכתפיים, מגלגלים קדימה עד
     שהגוף כמעט ישר מהברך ועד הכתף וחוזרים. האגן נשאר בקו — לא נופל */
  P.rollout = { anat: true, he: 'גלגלת בטן', fn: function () {
    var A = { hip: [-36, -60], torso: 58, f1: [-124, -4], fa1: 180, kb: 'D', h1: [40, -12], eb: 'L', head: 12 };
    var B = { hip: [-4, -26], torso: 84, f1: [-124, -4], fa1: 180, kb: 'D', h1: [152, -12], eb: 'L', head: 4 };
    var s = seq([A, B], 3400); s.hold = 'wheel'; return s; } };
  /* כפיפת אמות: יושבים, האמות על הירכיים וכפות הידיים מעבר לברכיים.
     רק שורש כף היד זז — המרפק והאמה לא זזים. הפוכה: אחיזה מלמעלה */
  P.wristcurl = { he: 'כפיפת שורש כף יד', hev: { rev: 'כפיפת שורש כף יד — אחיזה הפוכה' }, fn: function (eq, v) {
    var base = { hip: [0, -60], torso: 52, f1: [64, 0], f2: [58, 0], kb: 'R', kb2: 'R', h1: [78, -71], h2: [72, -71], eb: 'D', eb2: 'D', head: 26 };
    var lo = v === 'rev' ? -42 : -55, hi = v === 'rev' ? 28 : 48;
    var s = seq([Object.assign({}, base, { wf: lo }), Object.assign({}, base, { wf: hi })], 2000);
    s.props = [bench(-70, -58, 96), { k: 'legs', r: [-66, -58, 88, 58] }]; s.hold = eq === 'db' || eq === 'kb' ? 'hand' : 'smallplate'; return s; } };
  P.climber = { he: 'מטפס הרים', fn: function () {
    var A = { hip: [-72, -55], torso: 67, f1: [-120, -20], f2: [-196, 0], h1: [0, 0], fa1: 160, fa2: 160, kb: 'D', kb2: 'U', eb: 'L' };
    var B = { hip: [-72, -55], torso: 67, f1: [-196, 0], f2: [-120, -20], h1: [0, 0], fa1: 160, fa2: 160, kb: 'U', kb2: 'D', eb: 'L' };
    return seq([A, B], 1100); } };
  /* מקבילים: הדמות נתמכת על הידיים והרגליים באוויר, מקופלות לאחור. עד
     אוקטובר 2026 המוט היה בגובה האגן והרגליים כמעט נגעו ברצפה — זה נראה
     כמו עמידה ליד מעקה ולא כמו מקבילים. */
  var DIPY = -170;
  P.dip = { he: 'מקבילים', fn: function (eq) {
    var A = { hip: [-2, -176], torso: 0, f1: [-58, -96], fa1: 170, h1: [10, DIPY], kb: 'R', eb: 'L' };
    var B = { hip: [-18, -140], torso: 24, f1: [-80, -60], fa1: 170, h1: [10, DIPY], kb: 'R', eb: 'L' };
    var s = seq([A, B], 2600); s.props = [{ k: 'dipbar', y: DIPY }]; return s; } };
  P.scapdip = { he: 'דיפס שכמות', fn: function () {
    var A = { hip: [-2, -176], torso: 0, f1: [-58, -96], fa1: 170, h1: [10, DIPY], kb: 'R', eb: 'L' };
    var B = { hip: [-2, -162], torso: 0, shy: 12, f1: [-58, -82], fa1: 170, h1: [10, DIPY], kb: 'R', eb: 'L' };
    var s = seq([A, B], 2400); s.props = [{ k: 'dipbar', y: DIPY }]; return s; } };
  P.seatedlegpress = { he: 'לחיצת רגליים בישיבה', fn: function () {
    var A = { hip: [0, -60], torso: -18, f1: [64, -64], kb: 'U', fa1: 0, h1: ['h', 14, 6], eb: 'D' };
    var B = { hip: [0, -60], torso: -18, f1: [124, -66], kb: 'U', fa1: 0, h1: ['h', 14, 6], eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'seat' }]; return s; } };
  P.benchdip = { he: 'דיפס על ספסל', fn: function () {
    var A = { hip: [-4, -60], torso: -4, f1: [110, 0], h1: [-22, -48], kb: 'U', eb: 'L' };
    var B = { hip: [-6, -24], torso: 6, f1: [110, 0], h1: [-22, -48], kb: 'U', eb: 'L' };
    var s = seq([A, B], 2400); s.props = [bench(-70, -48, 60), { k: 'legs', r: [-65, -48, 50, 48] }]; return s; } };
  P.press = { he: 'לחיצה בשכיבה', fn: function (eq, v) {
    var t = v === 'incline' ? -62 : v === 'decline' ? -100 : -90;
    var A = { hip: [40, -58], torso: t, f1: [104, 0], h1: ['s', 18, -86], kb: 'U', eb: 'D' };
    var B = { hip: [40, -58], torso: t, f1: [104, 0], h1: ['s', 24, -16], kb: 'U', eb: 'D' };
    /* לחיצת רצפה: שוכבים על הרצפה, המרפקים נעצרים ברצפה */
    if (v === 'floor') { A.hip = B.hip = [40, -10]; A.f1 = B.f1 = [100, 0]; B.h1 = ['s', 30, -30]; }
    var s = seq([A, B], 2600); s.props = v === 'floor' ? [] : [{ k: 'pbench', v: v || 'flat' }];
    s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'band' ? 'bandback' : eq === 'machine' ? 'handle' : 'hand';
    if (eq === 'smith') s.props.push({ k: 'rails' }); return s; } };
  P.fly = { he: 'פרפר', fn: function (eq) {
    if (eq === 'machine' || eq === 'cable') {
      var A1 = { hip: [0, -62], torso: eq === 'cable' ? 14 : 0, f1: [52, 0], h1: ['s', -18, 30], eb: 'D' };
      var B1 = { hip: [0, -62], torso: eq === 'cable' ? 14 : 0, f1: [52, 0], h1: ['s', 74, 26], eb: 'D' };
      if (eq === 'cable') { A1.hip = B1.hip = [0, -125]; A1.f1 = B1.f1 = [0, 0]; A1.f2 = B1.f2 = [-50, 0]; }
      var s1 = seq([A1, B1], 2600); s1.props = eq === 'machine' ? [{ k: 'seat' }] : []; s1.hold = eq === 'cable' ? 'cable' : 'handle';
      s1.cable = [-60, -260]; return s1; }
    var A = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', 0, -84], kb: 'U', eb: 'D' };
    var B = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', -8, 2], kb: 'U', eb: 'D' };
    var s = seq([A, B], 2800); s.props = [{ k: 'pbench', v: 'flat' }]; s.hold = 'hand'; return s; } };
  P.pullover = { he: 'פולאובר', fn: function (eq) {
    var A = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', 0, -86], kb: 'U', eb: 'U' };
    var B = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', -84, 4], kb: 'U', eb: 'U' };
    var s = seq([A, B], 2800); s.props = [{ k: 'pbench', v: 'flat' }]; s.hold = eq === 'cable' || eq === 'machine' ? null : 'hand'; return s; } };
  P.ohp = { he: 'לחיצת כתפיים', fn: function (eq, v) {
    var seated = v === 'seated';
    var base = seated ? { hip: [0, -62], torso: 0, f1: [60, 0], kb: 'R' } : { hip: [0, -125], torso: 0, f1: [0, 0] };
    if (v === 'kneel') base = { hip: [-8, -64], torso: 0, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D' };
    var A = Object.assign({}, base, { h1: ['s', 16, -4], eb: 'R' }), B = Object.assign({}, base, { h1: ['s', 4, -86], eb: 'R' });
    var s = seq([A, B], 2600); if (seated) s.props = [{ k: 'seat' }];
    s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'band' ? 'bandfoot' : eq === 'machine' ? 'handle' : eq === 'cable' ? 'cable' : 'hand';
    s.cable = [20, 0]; if (eq === 'smith') s.props = (s.props || []).concat([{ k: 'rails' }]); return s; } };
  P.raise = { he: 'הרחקה / הנפה', fn: function (eq, v) {
    var up = v === 'front' ? ['s', 84, 2] : ['s', 40, 10];
    var A = stand({ h1: ['s', 6, 86] }), B = stand({ h1: up });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfoot' : eq === 'machine' ? 'handle' : 'hand'; s.cable = [-20, -4]; return s; } };
  P.reardelt = { he: 'כתף אחורית', fn: function (eq) {
    var A = stand({ hip: [-52, -108], torso: 70, h1: ['s', -4, 86] }), B = stand({ hip: [-52, -108], torso: 70, h1: ['s', -42, 26], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'hand'; s.cable = [80, -10]; return s; } };
  /* פייס פול: הידיים מגיעות לפנים והמרפקים נפתחים הצידה בגובה הכתף —
     מהצד הזרוע העליונה נראית קצרה (ah). עד אוקטובר 2026 המרפק הצביע
     מעל הראש באמצע התנועה. */
  P.facepull = { he: 'פייס פול', fn: function (eq) {
    var A = stand({ f2: [-40, 0], h1: ['s', 84, -4] }), B = stand({ f2: [-40, 0], ah: 0.35, h1: ['s', 24, -22], eb: 'L' });
    var s = seq([A, B], 2600); s.hold = eq === 'band' ? 'band' : 'cable'; s.cable = [190, -205]; return s; } };
  P.shrug = { he: 'שראגס', fn: function (eq) {
    var A = stand({ h1: HANG }), B = stand({ shy: 12, h1: ['s', 4, 86] });
    var s = seq([A, B], 2000); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'cable' ? 'cable' : 'hand'; s.cable = [10, -2]; return s; } };
  P.uprow = { he: 'אפרייט רואו', fn: function (eq) {
    var A = stand({ h1: ['s', 8, 84] }), B = stand({ h1: ['s', 12, 10], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'bar' ? 'plate' : 'hand'; s.cable = [14, -2]; return s; } };
  P.row = { he: 'חתירה', fn: function (eq) {
    var A = stand({ hip: [-52, -108], torso: 68, h1: ['s', -6, 86] }), B = stand({ hip: [-52, -108], torso: 68, h1: ['s', -42, 44], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'band' ? 'bandfoot' : 'hand'; return s; } };
  P.seatedrow = { he: 'חתירה בישיבה', fn: function (eq) {
    var A = { hip: [0, -30], torso: 8, f1: [110, -26], h1: ['s', 86, 12], kb: 'U', eb: 'L' }, B = { hip: [0, -30], torso: -6, f1: [110, -26], h1: ['s', 18, 42], kb: 'U', eb: 'L' };
    var s = seq([A, B], 2600); s.hold = eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'cable'; s.cable = [190, -40];
    s.props = eq === 'machine' ? [{ k: 'seat', low: true }] : [{ k: 'plate', r: [116, -60, 8, 60] }]; return s; } };
  P.invrow = { he: 'חתירה הפוכה', fn: function (eq) {
    var A = { hip: [-78, -16], torso: 84, f1: [-198, 0], h1: [0, -110], kb: 'U', eb: 'L', fa1: 160 };
    var B = { hip: [-73, -52], torso: 68, f1: [-198, 0], h1: [0, -110], kb: 'U', eb: 'L', fa1: 160 };
    var s = seq([A, B], 2600); s.hold = eq === 'trx' ? 'trxhands' : null; s.props = eq === 'trx' ? [] : [{ k: 'hbar', y: -110 }]; return s; } };
  P.pulldown = { he: 'משיכה לחזה', fn: function (eq) {
    var A = { hip: [0, -62], torso: -10, f1: [56, 0], h1: ['s', 10, -86], eb: 'R' }, B = { hip: [0, -62], torso: -14, f1: [56, 0], h1: ['s', 12, -2], eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'seat' }]; s.hold = eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'cable';
    s.cable = [20, -330]; return s; } };
  P.pullup = { he: 'מתח', fn: function (eq) {
    var A = { hip: [0, -132], torso: 0, f1: [-22, -18], h1: [6, -300], kb: 'L', eb: 'D' };
    var B = { hip: [0, -196], torso: 0, f1: [-22, -82], h1: [6, -300], kb: 'L', eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; if (eq === 'band') s.hold = 'bandpull';
    if (eq === 'machine') { s.ground = true; s.props.push({ k: 'pad' }); } return s; } };
  P.hangraise = { he: 'הרמות רגליים בתלייה', fn: function () {
    var A = { hip: [0, -132], torso: 0, f1: [6, -8], h1: [6, -300], kb: 'R', eb: 'D' };
    var B = { hip: [0, -132], torso: 0, f1: [120, -150], h1: [6, -300], kb: 'U', eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  P.lsitpull = { he: 'מתח L-sit', fn: function () {
    var A = { hip: [0, -132], torso: -4, f1: [122, -126], h1: [6, -300], kb: 'U', eb: 'D' };
    var B = { hip: [0, -196], torso: -4, f1: [122, -190], h1: [6, -300], kb: 'U', eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  P.dipraise = { he: 'הרמות רגליים במקבילים', hev: { hold: 'L-sit — החזקה' }, fn: function (eq, v) {
    var A = { hip: [-2, -176], torso: 0, f1: [-8, -52], fa1: 170, h1: [10, DIPY], kb: 'R', eb: 'L' };
    var B = { hip: [-2, -176], torso: -6, f1: [120, -168], fa1: 170, h1: [10, DIPY], kb: 'U', eb: 'L' };
    /* L-sit: לא מרימים ומורידים — מחזיקים את הרגליים ישרות במקביל לרצפה */
    if (v === 'hold') { A = Object.assign({}, B, { torso: -4, f1: [122, -170] }); }
    var s = seq([A, B], v === 'hold' ? 3600 : 2600); s.props = [{ k: 'dipbar', y: DIPY }]; return s; } };
  P.kpulldown = { anat: true, he: 'פולי עליון ביד אחת בכריעה', fn: function () {
    var A = { hip: [-8, -64], torso: -4, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D', h1: ['s', 14, -86], eb: 'R', h2: ['s', 2, 60] };
    var B = { hip: [-8, -64], torso: -6, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D', h1: ['s', 10, -4], eb: 'D', h2: ['s', 2, 60] };
    var s = seq([A, B], 2600); s.hold = 'cable'; s.cable = [20, -330]; return s; } };
  P.ropeclimb = { he: 'טיפוס חבל', fn: function () {
    var A = { hip: [0, -150], torso: 4, f1: [18, -100], f2: [12, -104], kb: 'R', kb2: 'R', h1: [22, -318], h2: [22, -262], eb: 'D' };
    var B = { hip: [0, -176], torso: 2, f1: [16, -58], f2: [12, -60], kb: 'R', kb2: 'R', h1: [22, -262], h2: [22, -318], eb: 'D' };
    var s = seq([A, B], 2400); s.props = [{ k: 'rope', x: 22 }]; s.ground = false; return s; } };
  P.pistol = { he: 'פיסטול סקוואט', fn: function () {
    var A = stand({ f2: [40, -34], kb2: 'R', h1: ['s', 70, 24] });
    var B = { hip: [-34, -56], torso: 30, f1: [0, 0], f2: [104, -46], kb: 'R', kb2: 'U', h1: ['s', 86, 8] };
    return seq([A, B], 3000); } };
  P.hip9090 = { he: 'סיבובי ירך 90/90', fn: function () {
    var A = { hip: [0, -18], torso: 0, f1: [10, -4], f2: [-58, -4], kb: 'R', kb2: 'L', fa1: 0, fa2: 180, h1: ['s', 30, 44] };
    var B = { hip: [0, -18], torso: 0, f1: [58, -4], f2: [-10, -4], kb: 'R', kb2: 'L', fa1: 0, fa2: 180, h1: ['s', 30, 44] };
    return seq([A, B], 3600); } };
  P.inchworm = { anat: true, he: 'תולעת מדידה', fn: function () {
    var K0 = stand(), K1 = { hip: [-8, -122], torso: 150, f1: [0, 0], h1: [34, 0], kb: 'R', eb: 'D' };
    var K2 = { hip: [40, -100], torso: 110, f1: [0, 0], h1: [140, 0], kb: 'U', eb: 'L', fa1: 120 };
    var K3 = { hip: [124, -52], torso: 68, f1: [0, 0], h1: [196, 0], kb: 'U', eb: 'L', fa1: 160 };
    return seq([K0, K1, K2, K3, K2, K1], 6400); } };
  P.legswing = { he: 'הנפות רגל', fn: function () {
    var A = stand({ f2: [-60, -20], kb2: 'R', h1: ['s', 30, 50] }), B = stand({ f2: [105, -62], kb2: 'U', h1: ['s', 30, 50] });
    return seq([A, B], 1800); } };
  P.pigeon = { he: 'מתיחת יונה', fn: function () {
    var A = { hip: [0, -22], torso: 6, f1: [40, -4], f2: [-124, -4], kb: 'R', kb2: 'D', fa1: 0, fa2: 180, h1: [34, -2], eb: 'R' };
    var B = { hip: [0, -20], torso: 62, f1: [40, -4], f2: [-124, -4], kb: 'R', kb2: 'D', fa1: 0, fa2: 180, h1: [96, -2], eb: 'D' };
    return seq([A, B], 3600); } };
  P.cobra = { he: 'קוברה', fn: function () {
    var A = { hip: [0, -9], torso: 90, f1: [-124, -4], fa1: 180, h1: [70, -2], kb: 'D', eb: 'U' };
    var B = { hip: [0, -9], torso: 58, f1: [-124, -4], fa1: 180, h1: [62, -2], kb: 'D', eb: 'U' };
    return seq([A, B], 3600); } };
  P.hang = { he: 'תלייה', fn: function () {
    var A = { hip: [0, -132], torso: 0, f1: [-6, -10], h1: [6, -300], kb: 'L', eb: 'D' };
    var B = { hip: [4, -132], torso: 3, f1: [-2, -10], h1: [6, -300], kb: 'L', eb: 'D' };
    var s = seq([A, B], 3600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  /* ---------- מוביליטי וגמישות ----------
     לכל סוג מתיחה תנוחה משלה. קודם 21 מתיחות שונות (חזה, צוואר, אמות…)
     הראו אותה דמות עם ידיים למעלה, ו-9 גלגולי גליל — גליל מתחת לאגן. */
  var QUAD = { hip: [-76, -62], torso: 66, f1: [-130, 0], h1: [0, 0], kb: 'D', eb: 'L', fa1: 180 };
  function quad(o) { return Object.assign({}, QUAD, o || {}); }
  P.doorchest = { he: 'מתיחת חזה', fn: function () {
    var A = stand({ h1: ['s', -34, -4], eb: 'D' }), B = stand({ hip: [6, -125], torso: 8, h1: ['s', -66, -6], eb: 'D' });
    var s = seq([A, B], 3600); s.props = [{ k: 'wall', x: -80 }]; return s; } };
  P.ohtri = { he: 'מתיחת יד אחורית', fn: function () {
    var A = stand({ h1: ['s', -12, -36], eb: 'U', h2: ['s', 4, -62], eb2: 'U' }), B = stand({ h1: ['s', -20, -26], eb: 'U', h2: ['s', -2, -58], eb2: 'U' });
    return seq([A, B], 3600); } };
  P.forearm = { he: 'מתיחת אמות', fn: function () {
    var A = stand({ h1: ['s', 86, 2], h2: ['s', 72, 6], eb2: 'D' }), B = stand({ h1: ['s', 84, 16], h2: ['s', 68, 20], eb2: 'D' });
    return seq([A, B], 3600); } };
  P.neck = { he: 'מתיחת צוואר', fn: function () {
    var A = stand({ head: 0, h1: ['s', 6, -50], eb: 'U' }), B = stand({ head: 30, h1: ['s', 12, -44], eb: 'U' });
    return seq([A, B], 3600); } };
  P.latstretch = { he: 'מתיחת רחב גבי', fn: function () {
    var A = { hip: [-40, -118], torso: 78, f1: [0, 0], h1: [124, -128], kb: 'R', eb: 'R' };
    var B = { hip: [-56, -116], torso: 92, f1: [0, 0], h1: [124, -128], kb: 'R', eb: 'R' };
    var s = seq([A, B], 3600); s.props = [{ k: 'box', r: [118, -126, 36, 126] }]; return s; } };
  P.openbook = { he: 'פתיחת ספר', fn: function () {
    var base = { hip: [0, -12], torso: -92, f1: [50, -2], kb: 'U', fa1: 0, h2: ['s', 60, -40], eb2: 'U' };
    var A = Object.assign({}, base, { h1: ['s', 60, -42], eb: 'U' }), B = Object.assign({}, base, { h1: ['s', 4, -86], eb: 'U' }),
        C = Object.assign({}, base, { h1: ['s', -80, -6], eb: 'U' });
    return seq([A, B, C, B], 5200); } };
  P.tkneel = { he: 'סיבוב חזה בכריעה', fn: function () {
    var A = quad({ h1: ['s', -16, 84], eb: 'D', h2: [0, 0] }), B = quad({ h1: ['s', 14, -84], eb: 'U', h2: [0, 0] });
    var M = quad({ h1: ['s', -84, 0], eb: 'U', h2: [0, 0] });
    return seq([A, M, B, M], 4400); } };
  P.seatedham = { he: 'מתיחת המסטרינג בישיבה', fn: function () {
    var A = { hip: [0, -14], torso: 4, f1: [124, -4], fa1: 20, h1: ['s', 50, 46], kb: 'U', eb: 'D' };
    var B = { hip: [0, -14], torso: 56, f1: [124, -4], fa1: 20, h1: [116, -14], kb: 'U', eb: 'D' };
    return seq([A, B], 3600); } };
  P.lyingham = { he: 'מתיחת המסטרינג בשכיבה', fn: function () {
    var A = { hip: [0, -8], torso: -92, f2: [124, -8], f1: [52, -112], kb: 'U', kb2: 'U', h1: ['s', 30, -50], eb: 'D' };
    var B = { hip: [0, -8], torso: -92, f2: [124, -8], f1: [24, -122], kb: 'U', kb2: 'U', h1: ['s', 34, -60], eb: 'D' };
    var s = seq([A, B], 3600); s.hold = 'bandpull'; return s; } };
  P.wallcalf = { he: 'מתיחת שוק על קיר', fn: function () {
    var A = { hip: [-20, -120], torso: 14, f1: [40, 0], f2: [-82, 0], kb: 'R', kb2: 'R', h1: ['s', 74, -4], eb: 'D' };
    var B = { hip: [-6, -116], torso: 22, f1: [40, 0], f2: [-82, 0], kb: 'R', kb2: 'R', h1: ['s', 66, -2], eb: 'D' };
    var s = seq([A, B], 3600); s.props = [{ k: 'wall', x: 118 }]; return s; } };
  P.figure4 = { he: 'מתיחת עכוז (ספרה 4)', fn: function () {
    var A = { hip: [0, -8], torso: -92, f2: [56, 0], kb2: 'U', f1: [30, -58], kb: 'U', fa1: 0, h1: ['s', 50, -12], eb: 'D' };
    var B = { hip: [0, -8], torso: -92, f2: [38, -52], kb2: 'U', f1: [12, -92], kb: 'U', fa1: 0, h1: ['s', 66, -46], eb: 'D' };
    return seq([A, B], 3600); } };
  P.stephams = { he: 'מתיחת המסטרינג בעמידה', fn: function () {
    var A = stand({ hip: [-8, -124], f1: [60, -32], kb: 'R', f2: [-8, 0], h1: ['s', 20, 60] });
    var B = { hip: [-14, -122], torso: 48, f1: [60, -32], kb: 'R', f2: [-10, 0], h1: ['s', 50, 52], eb: 'D' };
    var s = seq([A, B], 3600); s.props = [{ k: 'box', r: [44, -30, 56, 30] }]; return s; } };
  P.rolldown = { he: 'גלגול עמוד שדרה', fn: function () {
    var A = stand(), B = stand({ hip: [-10, -124], torso: 46, head: 20, h1: ['s', 20, 80] }),
        C = stand({ hip: [-18, -122], torso: 104, head: 20, h1: ['s', 10, 86] });
    return seq([A, B, C, B], 5200); } };
  P.ankle = { he: 'סיבוב קרסול', fn: function () {
    var kf = [30, 90, 150, 90].map(function (a) { return stand({ f2: [26, -34], kb2: 'R', fa2: a, h1: ['s', 30, 40] }); });
    return seq(kf, 3200); } };
  P.kneewall = { he: 'נדנוד קרסול על קיר', fn: function () {
    var A = { hip: [-12, -64], torso: 4, f1: [40, 0], f2: [-62, 0], fa2: 125, kb: 'R', kb2: 'D', h1: ['s', 70, 0], eb: 'D' };
    var B = { hip: [10, -60], torso: 8, f1: [40, 0], f2: [-62, 0], fa2: 125, kb: 'R', kb2: 'D', h1: ['s', 64, 2], eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'wall', x: 116 }]; return s; } };
  P.wristcar = { he: 'סיבוב שורש כף יד', fn: function () {
    var kf = [[86, -6], [92, 2], [86, 10], [80, 2]].map(function (h) { return stand({ h1: ['s', h[0], h[1]] }); });
    return seq(kf, 2800); } };
  P.quadhip = { anat: true, he: 'סיבוב ירך על ארבע', fn: function () {
    /* ביחס לאגן (h) — כך הרגל מקיפה את האגן בקשת ולא עוברת דרכו */
    var kf = [[-54, 62], [26, 26], [-42, -30], [-120, 14]].map(function (f) { return quad({ f2: ['h', f[0], f[1]], fa2: 180 }); });
    return seq(kf, 4400); } };
  P.downdog = { he: 'כלב מביט מטה', fn: function () {
    var A = { hip: [-50, -114], torso: 130, f1: [-122, 0], fa1: 120, h1: [62, 0], kb: 'R', eb: 'L' };
    var B = { hip: [-44, -124], torso: 134, f1: [-122, 0], fa1: 150, h1: [62, 0], kb: 'R', eb: 'L' };
    return seq([A, B], 3600); } };
  P.rollback = { he: 'גלגול גליל לגב', fn: function () {
    var A = { hip: [0, -30], torso: -100, f1: [56, 0], kb: 'U', fa1: 0, h1: ['s', -12, -22], eb: 'U' };
    var B = { hip: [14, -32], torso: -96, f1: [58, 0], kb: 'U', fa1: 0, h1: ['s', -12, -22], eb: 'U' };
    var s = seq([A, B], 3000); s.props = [{ k: 'rollerAt', at: 'sh' }]; return s; } };
  P.rollquad = { he: 'גלגול גליל לירך', fn: function () {
    var A = { hip: [0, -36], torso: 80, f1: [-124, -26], fa1: 180, h1: [118, -6], kb: 'D', eb: 'D' };
    var B = { hip: [22, -36], torso: 80, f1: [-102, -26], fa1: 180, h1: [140, -6], kb: 'D', eb: 'D' };
    var s = seq([A, B], 3000); s.props = [{ k: 'rollerAt', at: 'thigh' }]; return s; } };
  P.rollglute = { he: 'גלגול גליל לעכוז', fn: function () {
    var A = { hip: [0, -36], torso: -22, f1: [58, 0], kb: 'U', fa1: 0, h1: [-52, 0], eb: 'D' };
    var B = { hip: [12, -36], torso: -18, f1: [62, 0], kb: 'U', fa1: 0, h1: [-46, 0], eb: 'D' };
    var s = seq([A, B], 3000); s.props = [{ k: 'rollerAt', at: 'hip' }]; return s; } };
  P.rollcalf = { he: 'גלגול גליל לשוק', fn: function () {
    var A = { hip: [0, -24], torso: -32, f1: [122, -30], kb: 'U', fa1: 30, h1: [-42, 0], eb: 'D' };
    var B = { hip: [-16, -24], torso: -36, f1: [106, -30], kb: 'U', fa1: 30, h1: [-56, 0], eb: 'D' };
    var s = seq([A, B], 3000); s.props = [{ k: 'rollerAt', at: 'shin' }]; return s; } };
  P.rollfoot = { he: 'גלגול כדור לכף הרגל', fn: function () {
    var A = stand({ f2: [18, -14], kb2: 'R', fa2: 0, h1: ['s', 30, 40] }), B = stand({ f2: [42, -14], kb2: 'R', fa2: 0, h1: ['s', 30, 40] });
    var s = seq([A, B], 2400); s.props = [{ k: 'ball', c: [36, -7], r: 7 }]; return s; } };
  /* ---------- תבניות במבט מלפנים (s.front) ---------- */
  function fstand(o) { return Object.assign({ hip: [0, -125], torso: 0, f1: [20, 0], f2: [-20, 0], kb: 'R', kb2: 'L',
    h1: ['s', 30, 86], h2: ['s', -30, 86], eb: 'R', eb2: 'L', fa1: 90, fa2: 90 }, o || {}); }
  function front(s) { s.front = true; return s; }
  P.fsidelunge = { he: 'לאנג׳ צידי', fn: function (eq) {
    var hands = eq === 'db' || eq === 'kb' ? { h1: ['s', 8, 40], h2: ['s', -8, 40], eb: 'D', eb2: 'D' } : { h1: ['s', 6, 36], h2: ['s', -6, 36], eb: 'D', eb2: 'D' };
    var A = fstand(Object.assign({ f1: [40, 0], f2: [-40, 0] }, hands));
    var B = fstand(Object.assign({ hip: [-46, -74], torso: -4, f1: [74, 0], f2: [-86, 0], kb: 'R', kb2: 'L' }, hands));
    var s = seq([A, B], 3000); s.hold = eq === 'db' || eq === 'kb' ? 'goblet' : null; return front(s); } };
  P.fraise = { he: 'הרחקות צד', fn: function (eq) {
    var A = fstand({ h1: ['s', 30, 86], h2: ['s', -30, 86] });
    var B = fstand({ h1: ['s', 106, 6], h2: ['s', -106, 6], eb: 'D', eb2: 'D' });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? null : (eq === 'machine' ? null : 'hand'); return front(s); } };
  P.flegside = { he: 'הרחקת רגל בעמידה', fn: function (eq) {
    var A = fstand({ f1: [20, -4], f2: [-14, 0], h1: ['s', 44, 70], h2: ['s', -40, 76] });
    var B = fstand({ hip: [-8, -125], torso: -6, f1: [78, -36], f2: [-14, 0], h1: ['s', 44, 70], h2: ['s', -40, 76] });
    var s = seq([A, B], 2400); s.hold = eq === 'cable' ? 'anklecable' : eq === 'band' ? 'bandank' : null; return front(s); } };
  P.fskater = { he: 'סקוואט סקייטר', fn: function () {
    var L1 = fstand({ hip: [-60, -98], torso: -8, f1: [-30, -26], kb: 'L', f2: [-70, 0], kb2: 'L', h1: ['s', 50, 50], h2: ['s', -10, 60] });
    var M = fstand({ hip: [0, -150], f1: [16, -30], f2: [-16, -30], h1: ['s', 40, 60], h2: ['s', -40, 60] });
    var R1 = fstand({ hip: [60, -98], torso: 8, f1: [70, 0], kb: 'R', f2: [30, -26], kb2: 'R', h1: ['s', 10, 60], h2: ['s', -50, 50] });
    [L1, M, R1].forEach(function (k) { k.kb = '-'; k.kb2 = '+'; });
    var s = seq([L1, M, R1, M], 2800); s.ground = true; return front(s); } };
  P.fsidebend = { he: 'כפיפה לצד', fn: function () {
    var A = fstand({ f1: [26, 0], f2: [-26, 0], h1: ['s', 24, -80], eb: 'R', h2: ['s', -30, 80] });
    var B = fstand({ f1: [26, 0], f2: [-26, 0], torso: -24, h1: ['s', -46, -72], eb: 'R', h2: ['s', -30, 80] });
    return front(seq([A, B], 3600)); } };
  P.fsidewalk = { he: 'הליכה צידית עם גומייה', fn: function (eq) {
    var A = fstand({ hip: [0, -110], f1: [26, 0], f2: [-26, 0], h1: ['s', 24, 50], h2: ['s', -24, 50], eb: 'D', eb2: 'D' });
    var B = fstand({ hip: [14, -110], f1: [70, 0], f2: [-26, 0], h1: ['s', 24, 50], h2: ['s', -24, 50], eb: 'D', eb2: 'D' });
    var C2 = fstand({ hip: [40, -110], f1: [70, 0], f2: [14, 0], h1: ['s', 24, 50], h2: ['s', -24, 50], eb: 'D', eb2: 'D' });
    var s = seq([A, B, C2], 2700); s.hold = eq === 'band' ? 'bandknee' : null; return front(s); } };
  P.fstepside = { he: 'עלייה צידית', fn: function (eq) {
    var A = fstand({ f1: [56, -44], kb: 'R', f2: [-14, 0], h1: ['s', 30, 86], h2: ['s', -30, 86] });
    var B = fstand({ hip: [40, -164], f1: [56, -44], f2: [20, -50], kb2: 'L', h1: ['s', 30, 86], h2: ['s', -30, 86] });
    var s = seq([A, B], 2800); s.props = [{ k: 'box', r: [30, -44, 70, 44] }]; s.hold = eq === 'db' ? 'hand' : null; return front(s); } };
  P.fsidelie = { he: 'הרמת רגל בשכיבה על הצד', fn: function (eq) {
    var A = { hip: [0, -16], torso: -90, f1: [124, -18], f2: [124, -4], kb: 'U', kb2: 'U', h1: ['h', 16, -18], eb: 'U', h2: ['s', -40, 6], eb2: 'U', fa1: 90, fa2: 90 };
    var B = { hip: [0, -16], torso: -90, f1: [110, -72], f2: [124, -4], kb: 'U', kb2: 'U', h1: ['h', 16, -18], eb: 'U', h2: ['s', -40, 6], eb2: 'U', fa1: 90, fa2: 90 };
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'anklecable' : null; return front(s); } };
  P.fsideplank = { he: 'פלאנק צידי', fn: function (eq, v) {
    var A = { hip: [0, -20], torso: -72, f1: [118, -12], f2: [118, -2], kb: 'U', kb2: 'U', h1: ['h', 4, -14], eb: 'U', h2: [-62, -2], eb2: 'D', fa1: 90, fa2: 90 };
    var B = { hip: [0, -50], torso: -80, f1: [118, -12], f2: [118, -2], kb: 'U', kb2: 'U', h1: ['s', 6, -84], eb: 'U', h2: [-62, -2], eb2: 'D', fa1: 90, fa2: 90 };
    return front(seq([A, B], 3000)); } };
  /* מכונת מקרבים / מרחיקים מלפנים: יושבים, הירכיים (מקוצרות — מכוונות
     אלינו) נפתחות ונסגרות. קודם הוצגה כאן פשיטת ברך. */
  P.fhipmachine = { he: 'מקרבים / מרחיקים', fn: function (eq) {
    var arms = { h1: ['s', 36, 72], h2: ['s', -36, 72], eb: 'R', eb2: 'L' };
    var A = fstand(Object.assign({ hip: [0, -80], th: 0.3, f1: [15, 1], f2: [-15, 1] }, arms));
    var B = fstand(Object.assign({ hip: [0, -80], th: 0.3, f1: [32, -16], f2: [-32, -16] }, arms));
    var s = seq([A, B], 2600); s.props = [{ k: 'fseat' }]; s.hold = eq === 'band' ? 'bandknee' : 'kneepad'; return front(s); } };
  /* פתיחת גומייה: הידיים מושטות קדימה (מקוצרות) ונפתחות לצדדים */
  P.fpullapart = { he: 'פתיחת גומייה', fn: function (eq) {
    var A = fstand({ ah: 0.25, h1: ['s', 22, 4], h2: ['s', -22, 4], eb: 'R', eb2: 'L' });
    var B = fstand({ h1: ['s', 106, 4], h2: ['s', -106, 4], eb: 'R', eb2: 'L' });
    var s = seq([A, B], 2600); s.hold = eq === 'band' ? 'band' : 'hand'; return front(s); } };
  /* מתיחת כתף צולבת: יד אחת ישרה לרוחב החזה, השנייה מושכת אותה */
  P.fcrossarm = { he: 'מתיחת כתף', fn: function () {
    var A = fstand({ h1: ['s', -46, 14], eb: 'D', h2: ['s', -8, 22], eb2: 'D' });
    var B = fstand({ h1: ['s', -58, 8], eb: 'D', h2: ['s', -16, 16], eb2: 'D' });
    return front(seq([A, B], 3600)); } };
  /* מתיחת פרפר מלפנים: כפות הרגליים צמודות, הברכיים נפתחות לצדדים */
  P.fbutterfly = { he: 'מתיחת פרפר', fn: function () {
    var A = fstand({ hip: [0, -14], f1: [24, -2], f2: [-24, -2], kb: 'R', kb2: 'L', h1: ['s', 20, 86], h2: ['s', -20, 86] });
    var B = fstand({ hip: [0, -14], f1: [15, -4], f2: [-15, -4], kb: 'R', kb2: 'L', h1: ['s', 18, 86], h2: ['s', -18, 86] });
    return front(seq([A, B], 3600)); } };
  /* סיבוב חיצוני / פנימי: המרפק צמוד לגוף, האמה מסתובבת מהבטן החוצה.
     מהצד זה לא נראה בכלל — קודם הוצגה כאן הרחקת כתף. */
  /* סיבוב קובני ביד אחת, מלפנים: המרפק עולה הצידה לגובה הכתף (האמה
     תלויה), האמה מסתובבת למעלה (90/90), לחיצה מעל הראש וחזרה באותה דרך.
     קודם הוצגה כאן הנפה רגילה מהצד, בלי הסיבוב — שהוא כל העניין. */
  P.fcuban = { he: 'סיבוב קובני', fn: function (eq) {
    var hang = fstand({ h1: ['s', 30, 86] });
    var row = fstand({ h1: ['s', 67, 42], eb: 'U' });
    var up = fstand({ h1: ['s', 67, -42], eb: 'D' });
    var press = fstand({ h1: ['s', 40, -84], eb: 'D' });
    /* באמצע הסיבוב האמה מכוונת אלינו ונראית קצרה (fs) — בלי זה המרפק קפץ */
    var mid = fstand({ h1: ['s', 71, 0], eb: 'D', fs: 0.1 });
    var s = seq([hang, row, mid, up, press, up, mid, row], 5600); s.hold = eq === 'cable' ? 'sidecable' : eq === 'band' ? 'sideband' : 'hand1';
    return front(s); } };
  P.fextrot = { he: 'סיבוב כתף', fn: function (eq) {
    var A = fstand({ h1: ['s', -21, 46], eb: 'D' }), B = fstand({ h1: ['s', 63, 46], eb: 'D' });
    /* באמצע האמה מכוונת אלינו ונראית קצרה (fs) — בלי זה היד עברה דרך
       המרפק והמרפק קפץ */
    var M = fstand({ h1: ['s', 21, 50], eb: 'D', fs: 0.1 });
    var s = seq([A, M, B, M], 2800); s.hold = eq === 'cable' ? 'sidecable' : eq === 'band' ? 'sideband' : 'hand1'; return front(s); } };
  P.curl = { he: 'כפיפת מרפקים', fn: function (eq, v) {
    var A = stand({ h1: ['s', 6, 86] }), B = stand({ h1: ['s', 26, 18], eb: 'D' });
    /* סקוט: יושבים, הזרוע מונחת על כרית משופעת קדימה, רק האמה זזה */
    if (v === 'preacher') { A = { hip: [0, -62], torso: 10, f1: [58, 0], kb: 'R', h1: ['s', 67, 57], eb: 'D' };
      B = { hip: [0, -62], torso: 10, f1: [58, 0], kb: 'R', h1: ['s', 28, -12], eb: 'D' }; }
    var s = seq([A, B], 2400); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfoot' : eq === 'machine' || eq === 'bench' ? 'handle' : eq === 'trx' ? 'trxhands' : 'hand';
    s.cable = [30, -4]; if (v === 'preacher') { s.props = [{ k: 'seat', low: true }, { k: 'preacher' }]; if (s.hold === 'cable') s.cable = [130, -40]; else if (s.hold !== 'plate') s.hold = 'hand'; }
    return s; } };
  P.pushdown = { he: 'פשיטת מרפק', fn: function (eq) {
    var A = stand({ torso: 8, h1: ['s', 28, 20], eb: 'D' }), B = stand({ torso: 8, h1: ['s', 10, 86] });
    var s = seq([A, B], 2400); s.hold = eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'cable'; s.cable = [36, -330]; return s; } };
  P.ohext = { he: 'פשיטת מרפק מעל הראש', fn: function (eq) {
    var A = stand({ h1: ['s', -26, -14], eb: 'U' }), B = stand({ h1: ['s', 6, -86], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfoot' : eq === 'bar' ? 'plate' : 'hand'; s.cable = [-60, 0]; return s; } };
  P.skull = { he: 'צרפתי', fn: function (eq) {
    var A = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', 4, -86], kb: 'U', eb: 'U' };
    var B = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', -32, -40], kb: 'U', eb: 'U' };
    var s = seq([A, B], 2600); s.props = [{ k: 'pbench', v: 'flat' }]; s.hold = eq === 'bar' ? 'plate' : eq === 'cable' ? 'cable' : 'hand'; s.cable = [-110, -40]; return s; } };
  P.kickback = { he: 'קיקבק', fn: function (eq) {
    var A = stand({ hip: [-52, -108], torso: 72, h1: ['s', -18, 40], eb: 'D' }), B = stand({ hip: [-52, -108], torso: 72, h1: ['s', -84, 22] });
    var s = seq([A, B], 2400); s.hold = eq === 'cable' ? 'cable' : 'hand'; s.cable = [60, -10]; return s; } };
  P.crunch = { he: 'כפיפות בטן', fn: function (eq, v) {
    var top = v === 'situp' ? -12 : -58;
    var A = { hip: [0, -8], torso: -92, f1: [62, 0], h1: ['s', -10, -16], kb: 'U', eb: 'U' };
    var B = { hip: [0, -8], torso: top, f1: [62, 0], h1: ['s', -10, -16], kb: 'U', eb: 'U' };
    if (eq === 'cable') { A = stand({ hip: [-20, -60], torso: 30, f1: [10, 0], h1: ['s', 4, -20], eb: 'U' }); A.kb = 'D';
      B = stand({ hip: [-20, -60], torso: 80, f1: [10, 0], h1: ['s', 4, -20], eb: 'U' }); B.kb = 'D'; }
    var s = seq([A, B], 2200); if (eq === 'cable') { s.hold = 'cable'; s.cable = [40, -300]; s.kneel = true; }
    if (eq === 'ball') s.props = [{ k: 'ball', c: [0, -30], r: 30 }]; return s; } };
  P.legraise = { he: 'הרמות רגליים', fn: function () {
    var A = { hip: [0, -8], torso: -92, f1: [124, -8], h1: [6, -3], kb: 'U', eb: 'U' };
    var B = { hip: [0, -8], torso: -92, f1: [14, -126], h1: [6, -3], kb: 'U', eb: 'U' };
    return seq([A, B], 2600); } };
  P.twist = { he: 'סיבוב גו', fn: function (eq) {
    var A = { hip: [0, -10], torso: -38, f1: [74, -30], h1: ['s', 56, 34], kb: 'U', eb: 'D' };
    var B = { hip: [0, -10], torso: -38, f1: [74, -30], h1: ['s', 14, 44], kb: 'U', eb: 'D' };
    var s = seq([A, B], 1600); s.hold = eq === 'db' || eq === 'kb' ? 'hand' : eq === 'ball' || eq === 'other' ? 'ball' : null;
    if (eq === 'cable' || eq === 'band') { var p = P.woodchop.fn(eq); return p; } return s; } };
  P.woodchop = { he: 'וודצ׳ופר', fn: function (eq) {
    var A = stand({ f2: [-40, 0], h1: ['s', -24, -80], eb: 'U' }), B = stand({ f2: [-40, 0], hip: [-10, -112], torso: 12, h1: ['s', 70, 60] });
    var s = seq([A, B], 2200); s.hold = eq === 'band' ? 'band' : eq === 'cable' ? 'cable' : eq === 'bw' ? null : 'hand'; s.cable = [-90, -270]; return s; } };
  P.pallof = { he: 'פאלוף פרס', fn: function (eq) {
    var A = stand({ f2: [-40, 0], h1: ['s', 14, 34], eb: 'D' }), B = stand({ f2: [-40, 0], h1: ['s', 86, 30] });
    var s = seq([A, B], 2600); s.hold = eq === 'band' ? 'band' : 'cable'; s.cable = [-140, -110]; return s; } };
  P.deadbug = { he: 'דד באג', fn: function () {
    var A = { hip: [0, -8], torso: -92, f1: [60, -66], f2: [124, -12], h1: ['s', 0, -86], h2: ['s', -86, -6], kb: 'U', kb2: 'U', eb: 'U', eb2: 'U' };
    var B = { hip: [0, -8], torso: -92, f1: [124, -12], f2: [60, -66], h1: ['s', -86, -6], h2: ['s', 0, -86], kb: 'U', kb2: 'U', eb: 'U', eb2: 'U' };
    return seq([A, B], 2400); } };
  P.birddog = { he: 'בירד דוג', fn: function () {
    var A = { hip: [-76, -62], torso: 71, f1: [-130, 0], f2: [-130, 0], h1: [0, 0], h2: [0, 0], kb: 'D', kb2: 'D', eb: 'L', fa1: 180, fa2: 180 };
    var B = { hip: [-76, -64], torso: 71, f1: [-200, -66], f2: [-130, 0], h1: ['s', 86, -10], h2: [0, 0], kb: 'D', kb2: 'D', eb: 'L', fa1: 180, fa2: 180 };
    return seq([A, B], 2600); } };
  P.kickbackleg = { he: 'בעיטה לאחור', fn: function (eq, v) {
    if (eq === 'cable' || eq === 'band' || eq === 'machine' || v === 'stand') {
      var A1 = stand({ torso: 18, f2: [-10, -6], h1: ['s', 40, 30] }), B1 = stand({ torso: 22, f2: [-90, -70], fa2: 170, h1: ['s', 40, 30] });
      A1.kb2 = 'R'; B1.kb2 = 'D'; var s1 = seq([A1, B1], 2400); s1.hold = v === 'stand' && eq !== 'cable' && eq !== 'band' ? null : 'anklecable'; s1.cable = [50, -10]; return s1; }
    var A = { hip: [-76, -62], torso: 71, f1: [-130, 0], f2: [-130, 0], h1: [0, 0], kb: 'D', kb2: 'D', eb: 'L', fa1: 180, fa2: 180 };
    var B = { hip: [-76, -64], torso: 71, f1: [-150, -120], f2: [-130, 0], h1: [0, 0], kb: 'D', kb2: 'D', eb: 'L', fa1: 180, fa2: 180 };
    return seq([A, B], 2200); } };
  P.sidelying = { he: 'הרמת רגל בשכיבה', fn: function (eq) {
    var A = { hip: [0, -12], torso: -94, f1: [124, -10], f2: [124, -10], h1: ['s', -14, -30], kb: 'U', eb: 'U' };
    var B = { hip: [0, -12], torso: -94, f1: [108, -70], f2: [124, -10], h1: ['s', -14, -30], kb: 'U', eb: 'U' };
    if (eq === 'machine') return P.legext.fn('machine');
    return seq([A, B], 2400); } };
  /* זווית גו מתחת ל-90- מורידה את החזה. עד אוקטובר 2026 היה כאן 102-,
     והחזה שקע ברצפה בדיוק כשהיה צריך לעלות. */
  P.superman = { he: 'סופרמן', fn: function (eq) {
    var A = { hip: [0, -10], torso: -90, f1: [124, -6], h1: ['s', -86, 4], kb: 'D', eb: 'U' };
    var B = { hip: [0, -10], torso: -78, head: -10, f1: [122, -34], h1: ['s', -84, -24], kb: 'D', eb: 'U' };
    if (eq === 'ball') { A = { hip: [0, -50], torso: -122, f1: [116, 0], fa1: 150, h1: ['s', 10, 30], kb: 'D', eb: 'D' };
      B = { hip: [0, -50], torso: -84, head: -8, f1: [116, 0], fa1: 150, h1: ['s', 10, 30], kb: 'D', eb: 'D' };
      var sb = seq([A, B], 2600); sb.props = [{ k: 'ball', c: [-2, -24], r: 24 }]; return sb; }
    return seq([A, B], 2400); } };
  /* היפר-אקסטנשן על ספסל 45: הרגליים מקובעות, הירכיים על הכרית, הגו
     יורד מטה ועולה עד קו ישר עם הרגליים */
  P.hyper = { he: 'היפר-אקסטנשן', fn: function () {
    var A = { hip: [0, -110], torso: 150, f1: [-74, -10], fa1: 135, h1: ['s', 14, 30], kb: 'R', eb: 'D' };
    var B = { hip: [0, -110], torso: 38, f1: [-74, -10], fa1: 135, h1: ['s', 14, 30], kb: 'R', eb: 'D' };
    var s = seq([A, B], 2800); s.props = [{ k: 'hyper' }]; return s; } };
  /* רוורס היפר: שוכבים על הבטן על ספסל גבוה, האגן בקצה, הרגליים עולות לאחור */
  P.revhyper = { he: 'רוורס היפר', fn: function () {
    var A = { hip: [0, -130], torso: 90, f1: [-14, -6], fa1: 90, h1: [112, -112], kb: 'R', eb: 'D' };
    var B = { hip: [0, -130], torso: 90, f1: [-124, -140], fa1: 180, h1: [112, -112], kb: 'D', eb: 'D' };
    var s = seq([A, B], 2600); s.props = [bench(-6, -121, 140), { k: 'legs', r: [10, -121, 120, 121] }]; return s; } };
  /* משיכה בזרועות ישרות: עומדים מול כבל גבוה, הידיים ישרות יורדות עד הירכיים */
  P.straightpull = { he: 'משיכה בזרועות ישרות', fn: function (eq) {
    var A = stand({ hip: [-8, -124], torso: 16, f2: [-34, 0], h1: ['s', 66, -56], eb: 'D' });
    var B = stand({ hip: [-8, -124], torso: 16, f2: [-34, 0], h1: ['s', 22, 84], eb: 'D' });
    var s = seq([A, B], 2600); s.hold = eq === 'band' ? 'band' : 'cable'; s.cable = [150, -300]; return s; } };
  /* עמידת ידיים מול קיר: הפוך, הידיים על הרצפה, העקבים על הקיר */
  P.hspu = { he: 'עמידת ידיים', fn: function (eq, v) {
    var A = { hip: [-6, -166], torso: 176, f1: [-22, -290], fa1: 0, h1: [0, 0], kb: 'L', eb: 'R' };
    var B = v === 'hold' ? Object.assign({}, A, { hip: [-4, -164], f1: [-20, -288] })
      : { hip: [-4, -108], torso: 176, f1: [-20, -232], fa1: 0, h1: [0, 0], kb: 'L', eb: 'R' };
    var s = seq([A, B], v === 'hold' ? 3600 : 2800); s.props = [{ k: 'wall', x: -40 }]; return s; } };
  /* V-up: מהשכיבה הידיים והרגליים נפגשות למעלה. V-sit — מחזיקים את ה-V */
  P.vup = { he: 'V-up', fn: function (eq, v) {
    var flat = { hip: [0, -8], torso: -92, f1: [124, -8], h1: ['s', -86, -6], kb: 'U', eb: 'U' };
    var V = { hip: [0, -8], torso: -30, f1: [70, -100], h1: ['s', 60, -40], kb: 'U', eb: 'D' };
    if (v === 'hold') return seq([V, Object.assign({}, V, { torso: -36, f1: [76, -94] })], 3200);
    return seq([flat, V], 2200); } };
  /* הולו: על הגב, הכתפיים והרגליים מורמות מעט, הידיים מעל הראש */
  P.hollow = { he: 'הולו', fn: function (eq, v) {
    var A = { hip: [0, -8], torso: -80, f1: [122, -26], h1: ['s', -84, -14], kb: 'U', eb: 'U' };
    var B = Object.assign({}, A, { torso: -77, f1: [122, -30] });
    if (v === 'rock') { A = Object.assign({}, A, { torso: -88, f1: [116, -42] }); B = Object.assign({}, A, { torso: -70, f1: [124, -12] }); }
    var s = seq([A, B], v === 'rock' ? 1600 : 3200); if (eq === 'db') s.hold = 'hand'; return s; } };
  /* ריצה בארבעה שלבים: נחיתה מתחת לאגן, דחיפה לאחור כשהברך השנייה
     עולה קדימה, ואותו דבר לצד השני. רגל באוויר מתקפלת (עקב לישבן). */
  P.run = { anat: true, he: 'ריצה', fn: function () {
    function ph(near, far, up) {
      return { hip: [0, up ? -130 : -123], torso: 12, f1: near.f, f2: far.f, fa1: near.fa, fa2: far.fa, kb: near.kb, kb2: far.kb,
               h1: near.f[0] > 0 ? ['s', -34, 64] : ['s', 38, 48], h2: near.f[0] > 0 ? ['s', 38, 48] : ['s', -34, 64] };
    }
    var land = { f: [22, -2], fa: 95, kb: 'R' }, push = { f: [-44, -6], fa: 150, kb: 'R' },
        swingBack = { f: [-58, -52], fa: 170, kb: 'D' }, driveFwd = { f: [26, -54], fa: 120, kb: 'R' };
    var s = seq([ph(land, swingBack), ph(push, driveFwd, true), ph(swingBack, land), ph(driveFwd, push, true)], 900);
    s.cyc = true; s.props = [{ k: 'tread' }]; return s; } };
  /* הליכה: עקב נוחת, כף רגל שטוחה, דחיפה מהבהונות, והרגל השנייה עוברת
     קדימה בברך כפופה. תמיד רגל אחת על הקרקע. */
  P.walk = { he: 'הליכה', fn: function (eq, v) {
    var hh = eq === 'db' || eq === 'kb' || eq === 'other' ? ['s', 2, 86] : null;
    function ph(f1, f2, fa1, fa2, y, arm) {
      return { hip: [0, y], torso: 3, f1: f1, f2: f2, fa1: fa1, fa2: fa2, kb: 'R', kb2: 'R',
               h1: hh || ['s', arm, 84], h2: hh ? ['s', -4, 86] : ['s', -arm, 84] };
    }
    var s = seq([ph([30, 0], [-30, -2], 80, 140, -121, -14), ph([2, 0], [8, -20], 90, 110, -126, 0),
                 ph([-30, -2], [30, 0], 140, 80, -121, 14), ph([8, -20], [2, 0], 110, 90, -126, 0)], 1500);
    s.cyc = true; s.hold = eq === 'db' || eq === 'kb' ? 'hand' : eq === 'other' ? 'bag' : null;
    if (eq === 'water') s.water = -100; if (v === 'tread') s.props = [{ k: 'tread' }]; return s; } };
  P.bike = { he: 'אופניים', fn: function () {
    var c = [52, -50], r = 22, kf = [];
    for (var i = 0; i < 4; i++) { var a = i * 90;
      kf.push({ hip: [0, -112], torso: 42, f1: [c[0] + r * Math.sin(a * Math.PI / 180), c[1] - r * Math.cos(a * Math.PI / 180)],
                f2: [c[0] - r * Math.sin(a * Math.PI / 180), c[1] + r * Math.cos(a * Math.PI / 180)], h1: ['s', 52, 40], kb: 'R', kb2: 'R', fa1: 110, fa2: 110 }); }
    var s = seq(kf, 1400); s.props = [{ k: 'bike', c: c }]; return s; } };
  P.rower = { he: 'מכונת חתירה', fn: function () {
    var A = { hip: [40, -32], torso: 26, f1: [110, -26], h1: ['s', 66, 30], kb: 'U', eb: 'D' };
    var B = { hip: [-30, -32], torso: -24, f1: [110, -26], h1: ['s', 22, 48], kb: 'U', eb: 'L' };
    var s = seq([A, B], 2200); s.props = [{ k: 'rail' }]; return s; } };
  P.jumprope = { he: 'חבל קפיצה', fn: function () {
    var A = stand({ h1: ['s', 16, 70] }), B = stand({ hip: [0, -140], f1: [0, -15], fa1: 140, h1: ['s', 16, 70] });
    var s = seq([A, B], 700); s.hold = 'rope'; return s; } };
  P.box = { he: 'אגרוף', fn: function (eq) {
    var g = ['s', 28, -2], st = { hip: [0, -120], torso: 4, f1: [34, 0], f2: [-34, 0], eb: 'D', eb2: 'D' };
    var A = Object.assign({}, st, { h1: g, h2: ['s', 22, 6] });
    var B = Object.assign({}, st, { h1: ['s', 88, -4], h2: ['s', 22, 6], eb: 'R' });
    var C = Object.assign({}, st, { h1: g, h2: ['s', 88, -2], torso: 10, eb2: 'R' });
    var s = seq([A, B, A, C], 1600); if (eq === 'bag') s.props = [{ k: 'bag' }]; if (eq === 'mitts') s.props = [{ k: 'mitt' }];
    s.hold = eq === 'db' ? 'hand' : eq === 'band' ? 'bandback' : null; return s; } };
  P.kick = { he: 'בעיטה', fn: function (eq) {
    var st = { hip: [0, -120], torso: 4, f1: [24, 0], f2: [-34, 0], h1: ['s', 28, -2], h2: ['s', 22, 6] };
    var B = Object.assign({}, st, { torso: -14, f1: [112, -118], fa1: 100, kb: 'U' });
    var s = seq([st, B], 1500); if (eq === 'bag') s.props = [{ k: 'bag' }]; return s; } };
  P.swim = { he: 'שחייה', fn: function () {
    var A = { hip: [0, -150], torso: -90, f1: [124, -144], f2: [124, -156], h1: ['s', -86, 0], h2: ['s', 0, 80], kb: 'U', eb: 'D' };
    var B = { hip: [0, -150], torso: -90, f1: [124, -156], f2: [124, -144], h1: ['s', 0, 80], h2: ['s', -86, 0], kb: 'U', eb: 'D' };
    var s = seq([A, B], 1600); s.water = -158; s.ground = false; return s; } };
  P.popup = { anat: true, he: 'פופ-אפ', fn: function () {
    var A = { hip: [0, -10], torso: -90, f1: [124, -6], h1: ['s', 6, 14], kb: 'D', eb: 'U' };
    var B = { hip: [6, -38], torso: -70, f1: [124, -6], h1: [-74, 0], kb: 'D', eb: 'R' };
    var C = { hip: [20, -104], torso: -14, f1: [-30, 0], f2: [80, 0], h1: ['s', -60, 30], h2: ['s', 60, 30], kb: 'L', kb2: 'R' };
    var s = seq([A, B, C, C], 2400); s.props = [{ k: 'board' }]; return s; } };
  P.stretchham = { he: 'מתיחה אחורית', fn: function () {
    var A = stand({ hip: [-40, -120], torso: 68, f2: [40, -2], fa2: 40, h1: ['s', 20, 84] }), B = stand({ hip: [-52, -116], torso: 80, f2: [40, -2], fa2: 40, h1: ['s', 30, 86] });
    A.kb2 = 'U'; B.kb2 = 'U'; return seq([A, B], 3600); } };
  P.stretchquad = { he: 'מתיחה קדמית', fn: function () {
    var A = stand({ f2: [-30, -122], kb2: 'D', fa2: 0, h1: ['s', -10, 80], h2: [-30, -122] }), B = stand({ f2: [-34, -124], kb2: 'D', fa2: 0, h1: ['s', -10, 80], h2: [-34, -124] });
    return seq([A, B], 3600); } };
  P.stretchhip = { he: 'מתיחת ירך', hev: { spider: 'לאנג׳ ספיידרמן', wgs: 'המתיחה הגדולה בעולם', couch: 'מתיחת ספה' }, fn: function (eq, v) {
    var A = { hip: [-10, -60], torso: 0, f1: [50, 0], f2: [-80, -2], fa2: 180, h1: ['s', 40, 60], kb: 'R', kb2: 'D' };
    var B = { hip: [6, -52], torso: -4, f1: [50, 0], f2: [-80, -2], fa2: 180, h1: ['s', 40, 60], kb: 'R', kb2: 'D' };
    /* ספיידרמן: לאנג׳ נמוך, כף הרגל הקדמית ליד הידיים, הרגל האחורית ישרה,
       האגן שוקע. המתיחה הגדולה: אותו לאנג׳, והיד הפנימית נפתחת לתקרה */
    if (v === 'spider' || v === 'wgs') {
      var lo = { hip: [-12, -48], torso: 66, f1: [62, 0], f2: [-120, 0], fa1: 90, fa2: 150, h1: ['s', 15, 77], h2: [66, -2], kb: 'R', kb2: 'U', eb: '+', eb2: 'L' };
      var dn = Object.assign({}, lo, { hip: [-4, -38], torso: 72, h1: ['s', 4, 60] });
      if (v === 'spider') return seq([lo, dn], 3400);
      var up = Object.assign({}, dn, { h1: ['s', 10, -84], eb: '+', head: -30 });
      return seq([lo, dn, up, dn], 5600); }
    /* ספה: הברך האחורית על הרצפה צמוד לקיר והשוק עולה על הקיר, הגו זקוף,
       האגן נדחף קדימה */
    if (v === 'couch') {
      var C1 = { hip: [-20, -60], torso: 2, f1: [46, 0], f2: [-66, -64], fa2: 0, h1: ['s', 36, 62], kb: 'R', kb2: 'D' };
      var s0 = seq([C1, Object.assign({}, C1, { hip: [-8, -54], torso: -6 })], 3600); s0.props = [{ k: 'wall', x: -76 }]; return s0; }
    return seq([A, B], 3600); } };
  P.stretchup = { he: 'מתיחת פלג עליון', fn: function () {
    var A = stand({ h1: ['s', 4, -86], h2: ['s', -10, -84] }), B = stand({ torso: -6, h1: ['s', -20, -84], h2: ['s', -30, -80] });
    return seq([A, B], 3600); } };
  P.childpose = { he: 'תנוחת הילד', fn: function () {
    var A = { hip: [-70, -48], torso: 112, f1: [-124, -2], h1: [40, -2], kb: 'D', eb: 'U', fa1: 180 };
    var B = { hip: [-74, -60], torso: 76, f1: [-124, -2], h1: [40, -2], kb: 'D', eb: 'U', fa1: 180 };
    return seq([A, B], 3600); } };
  P.circles = { he: 'סיבובי מפרקים', fn: function () {
    var kf = [];
    for (var i = 0; i < 4; i++) { var a = i * 90 + 180, r = 86;
      kf.push(stand({ h1: ['s', r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)], h2: ['s', -6, 86] })); }
    return seq(kf, 3200); } };
  P.hipcar = { he: 'סיבוב ירך', fn: function () {
    var pts = [[30, -60], [60, -96], [20, -110], [-30, -70]], kf = [];
    pts.forEach(function (p) { kf.push(stand({ f2: p, kb2: 'R', h1: ['s', 40, 40] })); });
    return seq(kf, 3600); } };
  P.catcow = { he: 'חתול-פרה', fn: function () {
    var A = { hip: [-76, -62], torso: 66, head: 30, f1: [-130, 0], h1: [0, 0], kb: 'D', eb: 'L', fa1: 180 };
    var B = { hip: [-76, -66], torso: 78, head: -26, f1: [-130, 0], h1: [0, 0], kb: 'D', eb: 'L', fa1: 180 };
    return seq([A, B], 3200); } };
  P.roll = { he: 'גלגול גליל', fn: function () {
    var A = { hip: [0, -40], torso: -92, f1: [110, 0], h1: ['s', 20, 40], kb: 'U', eb: 'D' };
    var B = { hip: [30, -40], torso: -92, f1: [110, 0], h1: ['s', 20, 40], kb: 'U', eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'roller' }]; return s; } };
  P.sled = { he: 'דחיפת מזחלת', fn: function () {
    var A = { hip: [0, -104], torso: 52, f1: [36, -4], f2: [-60, -30], fa2: 160, h1: ['s', 62, 22], kb: 'R', kb2: 'D', eb: 'D' };
    var B = { hip: [0, -108], torso: 52, f1: [-60, -30], f2: [36, -4], fa1: 160, h1: ['s', 62, 22], kb: 'D', kb2: 'R', eb: 'D' };
    var s = seq([A, B], 1200); s.props = [{ k: 'sledbox' }]; return s; } };
  P.ropes = { he: 'באטל רופס', fn: function () {
    var A = stand({ hip: [-20, -94], torso: 22, f2: [-30, 0], h1: ['s', 60, 4] }), B = stand({ hip: [-20, -94], torso: 22, f2: [-30, 0], h1: ['s', 60, 52] });
    var s = seq([A, B], 700); s.hold = 'ropes'; return s; } };
  P.throw = { he: 'זריקת כדור', fn: function () {
    var A = stand({ hip: [-38, -70], torso: 40, h1: ['s', 30, 40] }), B = stand({ h1: ['s', 10, -86] });
    var s = seq([A, B], 1800); s.hold = 'ball'; return s; } };
  P.slam = { he: 'הטחת כדור', fn: function () {
    var A = stand({ h1: ['s', 6, -86], eb: 'U' }), B = stand({ hip: [-38, -78], torso: 56, h1: ['s', 40, 80] });
    var s = seq([A, B], 1400); s.hold = 'ball'; return s; } };
  P.thruster = { he: 'ת׳רסטר', fn: function (eq) {
    var A = stand({ hip: [-40, -66], torso: 36, h1: ['s', 16, -2], eb: 'R' }), B = stand({ h1: ['s', 4, -86] });
    var s = seq([A, B], 2200); s.hold = eq === 'bar' ? 'plate' : eq === 'ball' || eq === 'other' ? 'ball' : 'hand'; return s; } };
  P.clean = { he: 'קלין', fn: function (eq) {
    var A = stand({ hip: [-42, -82], torso: 60, h1: ['s', 6, 86] }), B = stand({ hip: [-10, -112], torso: 8, h1: ['s', 16, -2], eb: 'R' });
    var s = seq([A, B, B], 2400); s.hold = eq === 'bar' ? 'plate' : eq === 'other' ? 'bag' : 'hand'; return s; } };
  P.snatch = { he: 'הנפה מעל הראש', fn: function (eq) {
    var A = stand({ hip: [-42, -82], torso: 60, h1: ['s', 6, 86] }), B = stand({ h1: ['s', 0, -86] });
    var M = stand({ hip: [-14, -116], torso: 14, h1: ['s', 16, 8], eb: 'U' });
    var s = seq([A, M, B, B], 2400); s.hold = eq === 'bar' ? 'plate' : 'hand'; return s; } };
  P.carryover = { he: 'נשיאה מעל הראש', fn: function () {
    var s = P.walk.fn('kb'); s.kf.forEach(function (k) { k.p.h1 = ['s', 2, -86]; }); s.hold = 'hand'; return s; } };
  P.getup = { he: 'קימה מהרצפה', fn: function () {
    var A = { hip: [0, -8], torso: -92, f1: [62, 0], h1: ['s', 0, -86], h2: ['s', 60, 6], kb: 'U', eb: 'U', eb2: 'U' };
    var B = { hip: [0, -30], torso: -40, f1: [62, 0], h1: ['s', 0, -86], h2: [-60, 0], kb: 'U', eb: 'U', eb2: 'U' };
    var C = stand({ f2: [-50, 0], h1: ['s', 0, -86], h2: ['s', -4, 86] });
    var s = seq([A, B, C, B], 4400); s.hold = 'hand'; return s; } };
  P.burpee = { he: 'ברפי', fn: function () {
    var s = seq([stand({ h1: HANG }), stand({ hip: [-40, -60], torso: 60, h1: [40, 0] }),
                 { hip: [-72, -55], torso: 67, f1: [-196, 0], h1: [40, 0], fa1: 160, kb: 'U', eb: 'L' },
                 stand({ hip: [-40, -60], torso: 60, h1: [40, 0] }), stand({ hip: [-10, -116], torso: 12, h1: ['s', 84, 10] }),
                 stand({ hip: [0, -150], f1: [0, -26], fa1: 140, h1: ['s', 10, -84] })], 3400);
    return s; } };
  P.hold = { he: 'נשימה', fn: function () {
    return seq([stand({ h1: HANG }), stand({ hip: [0, -127], h1: ['s', 6, 84] })], 3600); } };

  /* ---------- סיווג תרגיל לתבנית ---------- */
  /* גבול מילה בעברית: \b של JS לא מכיר אותיות עבריות. בלי זה "שק" (שק
     אגרוף) נתפס בתוך "משקולות" ו"משקל", ו"מתח" בתוך "מתחת" — 94 תרגילי
     משקולות סווגו כאגרוף בגרסה הראשונה. W() עוטף מילים שחייבות לעמוד
     לבד, עם אותיות השימוש ו/ב/ל/מ/ה/ש בתחילתן. */
  function W(s) { return '(?:^|[^א-ת])[ובלמהש]?(?:' + s + ')(?=$|[^א-ת])'; }
  function R(s, f) { return new RegExp(s, f); }
  var RULES = [
    /* דצמבר 2026 — שמות מהתוכניות האמיתיות שקיבלו תנועה של תרגיל אחר:
       "פשיטת מרפק בפולי עליון" הוצגה כמשיכת פולי עליון, "הרחקת ירך בשכיבה"
       כהרחקת כתף, "הרחקת כתפיים"/"הרחקות צד בדמבלים" מהצד במקום מלפנים,
       "גלגלת בטן" כפלאנק סטטי, "כפיפת אמות" ככפיפת מרפקים, "חתירה בפולי"
       כחתירה בהטיה. הכללים האלה לפני כל השאר */
    [/קיקבא?ק פשיטת מרפק|קיקבק ליד אחורית/, 'kickback'],
    [/^פשיטת מרפק (עם |ב)משקולות?$/, 'ohext'],
    [/פשיטת מרפק(?!.*מעל הראש).*(פולי|כבל|חבל)|פשיטת מרפקים בכבל/, 'pushdown'],
    [/פולאובר.*פולי עליון/, 'straightpull'],
    [/הרחקת ירך בשכיבה|הרמת רגל צידית בשכיבה|מרחיקים בשכיבה על הצד/, 'fsidelie'],
    [/הרחקות אחוריות בגומייה/, 'fpullapart'],
    [/^(ליבה — )?פלאנק צד$/, 'fsideplank'],
    [/גלגלת בטן(?! \/ דד באג)|רולאאוט/, 'rollout'],
    [/^L-sit$/i, 'dipraise:hold'],
    [/כפיפת אמות הפוכה/, 'wristcurl:rev'],
    [/כפיפת אמות/, 'wristcurl'],
    [/ישיבה בסקוואט נמוך/, 'squat:deep'],
    [/^סקוואט קיר/, 'squat:wall'],
    [/חתירה (בפולי( תחתון)?$|בכבל$|בישיבה|עם משולש)/, 'seatedrow'],
    [/אינטרוולים בחתירה/, 'rower'],
    [/לאנג׳ים בהליכה/, 'lunge'],
    [/הליכת מפלצת/, 'fsidewalk'],
    [/סקיסורס/, 'legraise'],
    [/ברך-מרפק בעמידה/, 'hipcar'],
    [/קפיצה עם מוט משושה/, 'jumpsquat'],
    [/לאנג׳ ספיידרמן/, 'stretchhip:spider'],
    [/המתיחה הגדולה/, 'stretchhip:wgs'],
    [/מתיחת ספה/, 'stretchhip:couch'],
    [/לאנג׳ צידי|סקוואט קוזאק|עמידת קוזאק|ספליט צידי/, 'fsidelunge'],
    [/הרחקות צד (במשקולות|בכבל|במכונה|עם גומייה|יד אחת|בישיבה|מאחורי|בקטלבל)/, 'fraise'],
    [/הרחקות צד(?! (בשיפוע|בשכיבה))|הרחקת כתפ/, 'fraise'],
    [/מרחיקים בכבל בעמידה|הרחקת רגל בעמידה|בעיטה צידית בעמידה|הרחקת רגל לצד במים|נדנוד רגל צידי/, 'flegside'],
    [/סקוואט סקייטר|קפיצת סקייטר|קפיצה צידית/, 'fskater'],
    [/מתיחת מותניים בעמידה|מתיחת רצועת ה-IT|מתיחת צד בישיבה/, 'fsidebend'],
    [/(מקרבים|מרחיקים) (במכונה|בישיבה)|מכונת (מקרבים|מרחיקים)/, 'fhipmachine'],
    [/פול-אפארט|פתיחת גומייה לצדדים/, 'fpullapart'],
    [/הליכת גומייה צידית|הליכה צידית במים/, 'fsidewalk'],
    [/עלייה צידית על ספסל|סטפ-אפ צידי/, 'fstepside'],
    [/הרמת רגל צידית בשכיבה|מרחיקים בשכיבה על הצד/, 'fsidelie'],
    [/הרמת אגן צידית|פלאנק צידי עם ירידת אגן|^פלאנק צידי$|פלאנק צידי עם ברך/, 'fsideplank'],
    [/מתיחת חזה|גלגול כדור לחזה/, 'doorchest'],
    [/מתיחת כתף צולבת|מתיחת כתף אחורית/, 'fcrossarm'],
    [/מתיחת יד אחורית מעל הראש/, 'ohtri'],
    [/מתיחת אמות|מתיחת יד קדמית/, 'forearm'],
    [/מתיחת צוואר|מתיחת טרפז|סיבוב צוואר/, 'neck'],
    [/מתיחת רחב גבי בתלייה/, 'hang'],
    [/מתיחת רחב גבי/, 'latstretch'],
    [/פתיחת ספר|סיבוב חזה בשכיבה על הצד|מתיחת שינה|פיתול עמוד שדרה בשכיבה|ברצל/, 'openbook'],
    [/סיבוב חזה בכריעה|השחלת מחט/, 'tkneel'],
    [/מתיחת המסטרינג עם גומייה בשכיבה/, 'lyingham'],
    [/מתיחת המסטרינג בישיבה|מתיחת תאומים עם גומייה בישיבה|החלקת עצב הסיאטיקה/, 'seatedham'],
    [/מתיחת פרפר|מתיחת מקרבים בישיבה|מתיחת אגן בישיבה/, 'fbutterfly'],
    [/מתיחת שוק על קיר|מתיחת סוליאוס|מתיחת שוקיים/, 'wallcalf'],
    [/ספרה 4|פיריפורמיס/, 'figure4'],
    [/מתיחת המסטרינג בעמידה|מתיחת שרשרת אחורית/, 'stephams'],
    [/סיבוב עמוד שדרה/, 'rolldown'],
    [/סיבוב קרסול|סיבובי קרסול/, 'ankle'],
    [/נדנוד קרסול/, 'kneewall'],
    [/סיבוב שורש כף יד/, 'wristcar'],
    [/מוביליות שורש כף יד/, 'catcow'],
    [/סיבוב כתף מבוקר|סיבוב שכמות|סיבוב כתפיים עם מקל/, 'circles'],
    [/סיבובי ירך על ארבע|סיבוב ירך מבוקר/, 'quadhip'],
    [/כלב מביט מטה/, 'downdog'],
    [/גלגול גליל (לגב עליון|לרחב גבי)|פשיטת חזה על גליל/, 'rollback'],
    [/גלגול גליל (לארבע ראשי|ל-IT|למקרבים)/, 'rollquad'],
    [/גלגול גליל לעכוז/, 'rollglute'],
    [/גלגול גליל לשוק/, 'rollcalf'],
    [/גלגול כדור לכף הרגל/, 'rollfoot'],
    [/סומו דינמי/, 'squat'],
    [/90[\/-]90|מגבי שמשה/, 'hip9090'],
    [/יונה/, 'pigeon'],
    [/קוברה/, 'cobra'],
    [/תלייה על מתח|תלייה פסיבית|תלייה אקטיבית/, 'hang'],
    [/מתיחת צפרדע/, 'childpose'],
    [/זריקת כדור מהחזה בשכיבה/, 'press'],
    [/לחיצת רגליים (בישיבה|אופקית)/, 'seatedlegpress'],
    [/דיפס שכמות|שכמות במקבילים/, 'scapdip'],
    [/טיפוס חבל/, 'ropeclimb'],
    [/פולי עליון.*(בכריעה|יד אחת)|משיכת פולי עליון ביד אחת/, 'kpulldown'],
    [/פיסטול|סקוואט רגל אחת|שרימפ סקוואט|סקוואט על רגל אחת/, 'pistol'],
    [/90\/90/, 'hip9090'],
    [/תולעת/, 'inchworm'],
    [/נדנוד רגל קדימה|הנפות רגל קדימה/, 'legswing'],
    [/שחיי|שחית|חתירות.*במים|ספרינטי חתירה|בעיטות בקצה הבריכה/, 'swim'],
    [/פופ-אפ|פופ אפ/, 'popup'],
    [/ברפי|דוויל פרס|מן-מייקר/, 'burpee'],
    [/קימה מהרצפה|טורקיש|גט-אפ/, 'getup'],
    [/ת׳רסטר|וול בול|סקוואט עם לחיצה/, 'thruster'],
    [/הטחת|סלאם|מכות פטיש/, 'slam'],
    [/זריקת|זריקה|מסירת כדור/, 'throw'],
    [/באטל רופס/, 'ropes'],
    [/מזחלת/, 'sled'],
    [/סנאץ׳|ג׳רק|פוש פרס|קלין אנד פרס/, 'snatch'],
    [/קלין|הפיכת צמיג|ג׳אמפ שראג|היי פול/, 'clean'],
    [/סווינג/, 'swing'],
    [/נשיאת .*מעל הראש|הליכת מלצר/, 'carryover'],
    [/לאנג׳ הליכה|הליכת לאנג׳/, 'lunge'],
    [/הליכת (מפלצת|גומייה|סומו)/, 'walk'],
    [/הליכת חקלאי|נשיאת|הליכת מזוודה|הליכה על בהונות עם/, 'walk'],
    [/חבל קפיצה|קפיצות על הבהונות בחבל/, 'jumprope'],
    [/אופני כושר|אופני ספין|אסולט|על אופניים/, 'bike'],
    [/מכונת חתירה|סקי-ארג/, 'rower'],
    [/הליכון — הליכה/, 'walk:tread'],
    [/ריצ|ספרינט|הליכון|היי ניז|שאטל|פארטלק|A-skip|טבטה/, 'run'],
    [/הליכה|אליפטיקל|מכונת מדרגות|עליית מדרגות/, 'walk'],
    [/בעיטה (עגולה|קדמית)|מואי תאי/, 'kick'],
    [R(W('שק|פאדים|ג׳אב|קרוס|אפרקוט|ספארינג|התחמקויות|ספרול') + '|עבודת צל|עבודת רגליים בסולם|בטן לאגרוף|מכות התנגדות|סלואו'), 'box'],
    [/קפיצה לקופסה|בוקס ג׳אמפ|דפת עומק|קפיצה עם מוט/, 'boxjump'],
    [/קפיצ|פוגו|סקייטר|בונדינג|טאק|ג׳אמפינג/, 'jumpsquat'],
    [/גלגול גליל|גלגול כדור ל/, 'roll'],
    [/חתול-פרה|חתול פרה/, 'catcow'],
    [/תנוחת הילד|כלב מביט|קוברה/, 'childpose'],
    [/קלאמשל|הרמת רגל צידית|מרחיקים|מקרבים במכונה|הרחקת רגל|בעיטה צידית|הליכה צידית/, 'sidelying'],
    [/סיבוב ירך|סיבובי ירך|90-90|מבוקר|קופסה נשימתית|ירך מעל משוכות|פתיחת ירכיים|נדנוד רגל/, 'hipcar'],
    [/סיבובי מפרקים|סיבוב כתפיים עם מקל|סיבובי קרסול|שורש כף יד|פרונציה|העברת גומייה מעל|הילו|נדנוד קרסול|עצב הסיאטיקה|ברצל|מגבי שמשה/, 'circles'],
    [/מתיחת ארבע ראשי/, 'stretchquad'],
    [/כופפי ירך|לאנג׳ נמוך|יונה|ספה|ספליט קדמי|ספליט צידי|חצי ספליט|פתיחת ירך בכריעה|המתיחה הגדולה|לאנג׳ ספיידרמן|לוחם/, 'stretchhip'],
    [/מתיחת (המסטרינג|שוק|סוליאוס|תאומים|פרפר|מקרבים|צפרדע|פיריפורמיס|עכוז|רצועת|שוקיים|אגן|שרשרת)/, 'stretchham'],
    [/מתיחת (חזה|כתף|יד|אמות|צוואר|רחב|מותניים|צד|טרפז)|תלייה על מתח|השחלת מחט|פתיחת ספר|סיבוב חזה|פשיטת חזה|מתיחת שינה/, 'stretchup'],
    [/ג׳פרסון/, 'hinge'],
    [/V-up|טיזר/, 'vup'],
    [/V-sit/, 'vup:hold'],
    [/הולו רוק/, 'hollow:rock'],
    [/הולו/, 'hollow'],
    [/ברכיים לחזה בשכיבה|רול-אפ|גלגול ככדור|מאה \(|טיזר|המסור|מתיחת (רגל|שתי)/, 'crunch'],
    [/רוורס היפר/, 'revhyper'],
    [/היפר-אקסטנשן|בק אקסטנשן/, 'hyper'],
    [/סופרמן|שחיינים|שחייה על הבטן|היפר-אקסטנשן|בק אקסטנשן|אקסטנשן גב|רוורס היפר/, 'superman'],
    [/בירד דוג|ברך-מרפק/, 'birddog'],
    [/דד באג/, 'deadbug'],
    [/מטפס הרים/, 'climber'],
    [/מתח L-sit/, 'lsitpull'],
    [/הרמות רגליים במקבילים|הרמת רגליים במקבילים|^L-sit$/, 'dipraise'],
    [/שכיבת סמיכה על הראש|עמידת ידיים/, 'hspu'],
    [/דגל דרקון/, 'legraise'],
    [/גלגלת בטן|פלאנק|L-sit|V-sit|הולו|דגל|לוור|פלאנש|עמידת ידיים|זחילת דוב|הליכת דוב|תולעת|סקין דה קאט/, 'plank'],
    [/פאלוף|אנטי-רוטציה|דחיפת מים/, 'pallof'],
    [/וודצ׳ופר|סיבוב לנדמיין|הדף גומייה סיבובי|סיבוב מתפרץ/, 'woodchop'],
    [/הרמות רגליים בתלייה|ברכיים לחזה בתלייה|בהונות למוט|מגבים בתלייה/, 'hangraise'],
    [/רוסיאן|סיבוב גו|אלכסוניות|כפיפות אופניים/, 'twist'],
    [/הרמות רגליים|בעיטות (רפרוף|מספריים)|הרמת אגן הפוכה|כפיפות בטן הפוכות|פמוט|ברכיים לחזה/, 'legraise'],
    [/סיט-אפ|גלגול כדור מברכיים/, 'crunch:situp'],
    [/כפיפות בטן|קראנץ׳|העברת כדור בין/, 'crunch'],
    [/פייס פול|משיכה לפנים|משיכת פנים/, 'facepull'],
    [/פרפר הפוך|כתף אחורית|הרחקות בהטיה|הנפת Y|סקאפשן/, 'reardelt'],
    [R('מאסל-אפ|צ׳ין-אפ|' + W('מתח')), 'pullup'],
    [/פולי.*בזרועות ישרות/, 'straightpull'],
    [/משיכת פולי|פולי עליון|משיכה אנכית/, 'pulldown'],
    [/חתירה הפוכה|חתירה ברצועות/, 'invrow'],
    [/חתירה (בפולי תחתון|בכבל עם חבל|עם גומייה בישיבה|במכונה|במכונת|בכבל גבוה)|חתירת גב עליון במכונה/, 'seatedrow'],
    [/אפרייט/, 'uprow'],
    [/חתיר|פנדליי|ייטס|קרוק|מדוז|גורילה|כלב ים/, 'row'],
    [/שראגס|שראג/, 'shrug'],
    [/פולאובר/, 'pullover'],
    [/הנפה קדמית/, 'raise:front'],
    [/סיבוב (חיצוני|פנימי)|הרחקה בגומייה ב-90/, 'fextrot'],
    [/סיבוב קובני|קובני/, 'fcuban'],
    [/הרחק|בר זרוע/, 'raise'],
    [/מקבילים|דיפס במכונה/, 'dip'],
    [/דיפס על ספסל/, 'benchdip'],
    [/שכיבות סמיכה|שכיבת סמיכה|אטומיק|פושאפ|לחיצת חזה ברצועות/, 'pushup'],
    [/פרפר|קרוסאובר|פק-דק/, 'fly'],
    [/לחיצת כתפיים|לחיצה מעל הראש|ארנולד|ויקינג|בראדפורד|לחיצת Z|לחיצת משקולת יד אחת בעמידה|לחיצת קטלבל|לחיצת לנדמיין|גלישת קיר/, 'ohp'],
    [/לחיצת חזה|לחיצה צרה|לחיצת רצפה|לחיצת סקוויז|לחיצת סבנד|JM|טייט|דחיפה בכבל/, 'press'],
    [/צרפתי|סקאל קראשר|skull|פשיטת מרפק בשכיבה/, 'skull'],
    [/פשיטת מרפק.*מעל הראש|מעל הראש בחבל|מעל הראש בכבל/, 'ohext'],
    [/קיקבק בעמידה/, 'kickbackleg'],
    [/^קיקבק/, 'kickback'],
    [/פשיטת מרפק|טרייספס/, 'pushdown'],
    [/כפיפת אמות|כפיפ.*מרפק|כפיפה ב|כפיפה מרוכזת|פטישים|זוטמן|21ים|בייספס|כפיפת (פטיש|עכביש|דרג|בייסיאן)/, 'curl'],
    [/נורדיק הפוך/, 'nordic:rev'],
    [/נורדיק/, 'nordic'],
    [/כפיפת ברך|גלישת עקבים/, 'legcurl'],
    [/פשיטת ברך/, 'legext'],
    [/עליות עקבים בלחיצת רגליים/, 'calf'],
    [/לחיצת רגליים|הק סקוואט|סקוואט פנדולום|סקוואט במכונת בלט/, 'legpress'],
    [/עליות עקבים|קדמת השוק|טיביאליס|הרמת אצבעות רגל/, 'calf'],
    [/היפ ת׳רסט|פרוג פאמפ/, 'hipthrust'],
    [/גשר|הרמת אגן/, 'bridge'],
    [/בעיטה לאחור|דונקי|קיקבק בעמידה|ברז כיבוי|הרמת רגל לאחור/, 'kickbackleg'],
    [/גוד מורנינג/, 'goodmorning'],
    [/דדליפט רומני|רגליים ישרות|Stiff|דדליפט רגל אחת|פול-ת׳רו|מטוס ירך/, 'hinge'],
    [/דדליפט|Rack pull/, 'deadlift'],
    [/בולגרי/, 'bulgarian'],
    [/סטפ-אפ|עלייה על ספסל|עלייה צידית|עליית מדרגה|ירידה ממדרגה/, 'stepup'],
    [/לאנג׳|ספליט סקוואט|קידה/, 'lunge'],
    [/סקוואט|גובלט|כריעה|ישיבה בסקוואט|קוזאק|פיסטול|ברווז/, 'squat']
  ];
  /* סבב שני: שמות שהוקלדו ביד בתוכניות ("כפיפת ברכיים", "היפ תראסט",
     "הליכת פארמר", "חימום"). רץ רק כשאף כלל למעלה לא תפס — כך הוא לא
     יכול לשנות סיווג קיים. נמצאו 52 כאלה מתוך 411 שמות בתוכניות. */
  var SYN = [
    [/כפיפ\S* בר[כך]/, 'legcurl'],
    [/פטיש/, 'curl'],
    [/פארמר|farmer/i, 'walk'],
    [/לחיצת שיפוע/, 'press:incline'],
    [/שכיבות פייק|פייק/, 'pushup'],
    [/תאומים|הרמת עקבים/, 'calf'],
    [/(הנפ|הרמ)\S* (רגל|ברכ).*תלייה/, 'hangraise'],
    [/(הנפ|הרמ)\S* (רגל|ברכ)/, 'legraise'],
    [/תראסט|ת'רסט/, 'hipthrust'],
    [/חימום|סיבובי מפרק/, 'circles'],
    [/מתיחות|הרפיה|שחרור|מוביליטי|ניידות/, 'stretchham'],
    [/אירובי|Z[1-5]|אינטרוול|טמפו/, 'run'],
    [/צ׳ופ/, 'woodchop'],
    [/משיכה כנגד|bent over|בנט אובר/i, 'row'],
    [/פול אובר/, 'pullover'],
    [/מקרבים/, 'sidelying'],
    [/l-sit/i, 'plank'],
    [/הנפת זרוע|כתף קדמית/, 'raise:front'],
    [/russian/i, 'twist'],
    [/פשיטה עם חבל/, 'pushdown'],
    [/לאונג/, 'lunge'],
    [/גב תחתון/, 'superman'],
    [/בטן|ליבה/, 'crunch']
  ];
  var BY_MUSCLE = { chest: 'press', back: 'row', shoulders: 'ohp', biceps: 'curl', triceps: 'pushdown', quads: 'squat',
    hams: 'hinge', glutes: 'hipthrust', calves: 'calf', core: 'plank', full: 'squat', cardio: 'run', box: 'box',
    power: 'jumpsquat', surf: 'popup', mob: 'circles', flex: 'stretchham' };

  function libEntry(name) {
    var X = window.EBEx; if (!X || !X.ALL) return null;
    var k = String(name || '').replace(/\s+/g, ' ').trim();
    for (var i = 0; i < X.ALL.length; i++) if (X.ALL[i].n === k) return X.ALL[i];
    return null;
  }
  function eqFromName(n) {
    if (/במוט|מוט|בסמית׳/.test(n)) return /סמית׳/.test(n) ? 'smith' : 'bar';
    if (/קטלבל/.test(n)) return 'kb';
    if (/משקולת|משקולות|דמבל/.test(n)) return 'db';
    if (/בכבל|כבלים|בפולי|פולי/.test(n)) return 'cable';
    if (/גומייה/.test(n)) return 'band';
    if (/במכונ|מכונת|מכונה/.test(n)) return 'machine';
    if (/רצועות|TRX/.test(n)) return 'trx';
    if (/כדור/.test(n)) return 'ball';
    if (/במים/.test(n)) return 'water';
    return 'bw';
  }
  function classify(name, m, e) {
    var n = String(name || '');
    var lib = libEntry(n);
    m = m || (lib && lib.m) || '';
    e = e || (lib && lib.e) || eqFromName(n);
    if (e === 'water' && !/שחיי|שחית|חתירות/.test(n)) { var w = classify(n.replace(/במים/, ''), m, eqFromName(n.replace(/במים/, ''))); return { p: w ? w.p : 'walk', v: w && w.v, e: 'water', m: m }; }
    var p = null;
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(n)) { p = RULES[i][1]; break; }
    if (!p) for (var j = 0; j < SYN.length; j++) if (SYN[j][0].test(n)) { p = SYN[j][1]; break; }
    if (!p) p = BY_MUSCLE[m] || null;
    if (!p) return null;
    /* הליכת חקלאי בלי ציוד בשם — עדיין משקולות בידיים */
    if (p === 'walk' && e === 'bw' && /חקלאי|פארמר/.test(n)) e = 'db';
    var v = null;
    if (p.indexOf(':') > -1) { v = p.split(':')[1]; p = p.split(':')[0]; }
    if (p === 'press') v = /שיפוע שלילי/.test(n) ? 'decline' : /שיפוע/.test(n) ? 'incline' : v;
    if (p === 'ohp' && (/ישיבה|מכונה|מכונת/.test(n) || e === 'machine')) v = 'seated';
    if (p === 'ohp' && /בכריעה/.test(n)) v = 'kneel';
    if (p === 'press' && /לחיצת רצפה/.test(n)) v = 'floor';
    if (p === 'calf') v = /בלחיצת רגליים/.test(n) ? 'legpress' : /קדמת השוק|טיביאליס|אצבעות רגל/.test(n) ? 'toes' : /בישיבה/.test(n) ? 'seated' : v;
    if (p === 'curl' && /סקוט|preacher/.test(n)) v = 'preacher';
    if (p === 'legcurl') v = /בישיבה/.test(n) ? 'seated' : /בעמידה/.test(n) ? 'stand' : v;
    if (p === 'pushup') v = /פייק/.test(n) ? 'pike' : /על ברכיים/.test(n) ? 'knees' : v;
    if (p === 'kickbackleg' && /בעמידה/.test(n)) v = 'stand';
    if (p === 'press' && /בעמידה|בכבלים בעמידה|דחיפה בכבל/.test(n)) return { p: 'fly', v: null, e: 'cable', m: m };
    if (p === 'press' && (e === 'machine' || /בכבלים בישיבה/.test(n)) && !/שיפוע/.test(n)) return { p: 'ohp', v: 'seated', e: 'machine', alt: 'chestpress', m: 'chest' };
    return { p: p, v: v, e: e, m: m };
  }

  /* ---------- שרירים עובדים ----------
     העיקרי — קבוצת השריר של התרגיל בספרייה. אם אין (שם שהוקלד ביד, או
     קטגוריה כמו "גוף מלא"), הראשון ברשימה של התבנית. השאר — מסייעים. */
  var MUS_HE = { chest: 'חזה', back: 'גב', shoulders: 'כתפיים', biceps: 'יד קדמית', triceps: 'יד אחורית',
                 quads: 'ארבע ראשי', hams: 'המסטרינג', glutes: 'עכוז', calves: 'תאומים', core: 'בטן וליבה' };
  var PM = {
    squat: ['quads', 'glutes', 'core'], jumpsquat: ['quads', 'glutes', 'calves'], boxjump: ['quads', 'glutes', 'calves'],
    lunge: ['quads', 'glutes'], bulgarian: ['quads', 'glutes'], stepup: ['quads', 'glutes'],
    hinge: ['hams', 'glutes', 'back'], deadlift: ['back', 'glutes', 'hams'], goodmorning: ['hams', 'back'],
    swing: ['glutes', 'hams', 'core'], hipthrust: ['glutes', 'hams'], bridge: ['glutes', 'hams'], calf: ['calves'],
    legext: ['quads'], legcurl: ['hams'], legpress: ['quads', 'glutes'], pushup: ['chest', 'triceps', 'core'],
    plank: ['core', 'shoulders'], climber: ['core', 'quads'], dip: ['triceps', 'chest'], benchdip: ['triceps'],
    press: ['chest', 'triceps', 'shoulders'], fly: ['chest'], pullover: ['back', 'chest'], ohp: ['shoulders', 'triceps'],
    raise: ['shoulders'], reardelt: ['shoulders', 'back'], facepull: ['shoulders', 'back'], shrug: ['back'],
    uprow: ['shoulders', 'back'], row: ['back', 'biceps'], seatedrow: ['back', 'biceps'], invrow: ['back', 'biceps'],
    pulldown: ['back', 'biceps'], pullup: ['back', 'biceps'], hangraise: ['core'], lsitpull: ['back', 'biceps', 'core'], dipraise: ['core'], fpullapart: ['shoulders', 'back'], fsidelunge: ['quads', 'glutes'], fraise: ['shoulders'], flegside: ['glutes'], fskater: ['quads', 'glutes'], fsidebend: ['core'], fsidewalk: ['glutes'], fstepside: ['quads', 'glutes'], fsidelie: ['glutes'], fsideplank: ['core'], doorchest: ['chest', 'shoulders'], fcrossarm: ['shoulders'], ohtri: ['triceps'], forearm: ['biceps'], neck: ['back'], latstretch: ['back'], openbook: ['back', 'chest'], tkneel: ['back'], seatedham: ['hams'], lyingham: ['hams'], fbutterfly: ['glutes'], wallcalf: ['calves'], figure4: ['glutes'], stephams: ['hams', 'back'], rolldown: ['back', 'hams'], ankle: ['calves'], kneewall: ['calves'], wristcar: ['biceps'], quadhip: ['glutes'], downdog: ['hams', 'calves', 'shoulders'], rollback: ['back'], rollquad: ['quads'], rollglute: ['glutes'], rollcalf: ['calves'], rollfoot: ['calves'], pigeon: ['glutes'], cobra: ['core', 'back'], hang: ['back', 'shoulders'], kpulldown: ['back', 'biceps'], seatedlegpress: ['quads', 'glutes'], scapdip: ['shoulders', 'back', 'triceps'], ropeclimb: ['back', 'biceps', 'core'], pistol: ['quads', 'glutes', 'core'], hip9090: ['glutes'], inchworm: ['hams', 'shoulders', 'core'], legswing: ['hams', 'glutes'], curl: ['biceps'],
    pushdown: ['triceps'], ohext: ['triceps'], skull: ['triceps'], kickback: ['triceps'], crunch: ['core'],
    legraise: ['core'], twist: ['core'], woodchop: ['core', 'shoulders'], pallof: ['core'], deadbug: ['core'],
    birddog: ['core', 'glutes', 'back'], kickbackleg: ['glutes'], sidelying: ['glutes'], superman: ['back', 'glutes'],
    run: ['quads', 'hams', 'calves'], walk: ['quads', 'calves', 'core'], bike: ['quads', 'calves'],
    rower: ['back', 'quads', 'biceps'], jumprope: ['calves'], box: ['shoulders', 'core'], kick: ['glutes', 'core'],
    swim: ['back', 'shoulders'], popup: ['chest', 'triceps', 'quads'], stretchham: ['hams'], stretchquad: ['quads'],
    stretchhip: ['glutes', 'quads'], stretchup: ['chest', 'shoulders'], childpose: ['back'], circles: ['shoulders'],
    hipcar: ['glutes'], catcow: ['back', 'core'], roll: [], sled: ['quads', 'glutes'], ropes: ['shoulders', 'core'],
    throw: ['shoulders', 'core', 'quads'], slam: ['core', 'back'], thruster: ['quads', 'shoulders'],
    clean: ['back', 'glutes', 'quads'], snatch: ['shoulders', 'back', 'glutes'], carryover: ['shoulders', 'core'],
    getup: ['core', 'shoulders'], burpee: ['quads', 'chest', 'core'], hold: [],
    hyper: ['back', 'glutes', 'hams'], revhyper: ['glutes', 'hams', 'back'], straightpull: ['back', 'shoulders'],
    hspu: ['shoulders', 'triceps', 'core'], vup: ['core'], hollow: ['core'], nordic: ['hams', 'glutes'],
    fhipmachine: ['glutes'], fextrot: ['shoulders'], fcuban: ['shoulders', 'back'],
    rollout: ['core', 'back', 'shoulders'], wristcurl: ['forearms']
  };
  /* שמות לתצוגה בלבד. "אמות" לא נכנס ל-MUS_HE — משם נבנים מסנני הספרייה,
     ואין בספרייה קבוצת שריר כזו */
  var MUS_NAME = Object.assign({ forearms: 'אמות' }, MUS_HE);
  function musclesFor(c) {
    if (c.p === 'wristcurl') return ['forearms', 'biceps'];
    var list = (PM[c.p] || []).slice();
    var pri = MUS_HE[c.m] ? c.m : list[0];
    if (!pri) return [];
    return [pri].concat(list.filter(function (k) { return k !== pri; }));
  }
  function muscles(name) { var c = classify(name); return c ? musclesFor(c) : []; }

  /* ---------- ציור ---------- */
  /* דצמבר 2026: רקע פחם (#1E1E24) כמו בהדמיות וקטוריות שטוחות, וציוד
     בגווני פלדה ניטרליים — החום הישן נבלע ברקע החדש והתחרה בשריר הכתום */
  var BG = '#1E1E24';
  var C = { body: '#F2E9DD', far: '#8A7B6C', line: '#C9B9A6', eq: '#AEB4BE', eqDark: '#737985', gear: '#4A4E58', pad: '#30333B', floor: '#3A3D46', water: 'rgba(90,150,190,.22)' };
  function build(c) {
    var def = P[c.p]; if (!def) return null;
    var s = def.fn(c.e, c.v);
    if (s.kf.length === 2 && (ECC_FIRST[c.p] || STRENGTH[c.p])) s.dur = Math.max(s.dur, 3400);
    s.res = s.kf.map(function (k) { return resolve(k.p); });
    /* anat: מרפק וברך הם צירים — מהצד הם תמיד מתכופפים לאותו כיוון.
       בתבניות שבהן ה-pref של התנוחות סתר את זה (מרפק "הפוך" ברגע
       אחד), המפרק קפץ לצד השני באמצע התנועה. */
    if (def.anat && !s.front) s.res.forEach(function (r) { r.eb = r.eb2 = '+'; r.kb = r.kb2 = '-'; });
    s.e = c.e; s.p = c.p; s.mus = musclesFor(c);
    if (c.e === 'water' && s.water == null) s.water = -104;
    if (c.alt === 'chestpress') { s.res.forEach(function (r, i) { r.h1 = i === 0 ? add(body(r).sh, [84, 6]) : add(body(r).sh, [20, 30]); r.h2 = [r.h1[0] - 7, r.h1[1]]; r.eb = 'D'; r.eb2 = 'D'; }); }
    s.bb = bounds(s);
    return s;
  }
  /* קצב: בתרגילי כוח הירידה (האקסצנטרית) איטית, העלייה מהירה, ועצירה
     קצרה בכל קצה — כמו שמבצעים באמת. ECC_FIRST — תבניות שבהן התנוחה
     הראשונה היא למעלה והתנועה הראשונה היא ירידה. תנועות מחזוריות
     (ריצה, הליכה, אופניים) רצות ברצף, בלי עצירות. */
  var ECC_FIRST = { seatedlegpress: 1, pistol: 1, squat: 1, lunge: 1, bulgarian: 1, hinge: 1, goodmorning: 1, press: 1, fly: 1, pushup: 1, dip: 1,
                    benchdip: 1, legpress: 1, skull: 1, pullover: 1, nordic: 1, hspu: 1 };
  var STRENGTH = { deadlift: 1, calf: 1, legext: 1, legcurl: 1, pulldown: 1, pullup: 1, row: 1, seatedrow: 1, invrow: 1,
                   curl: 1, pushdown: 1, ohext: 1, kickback: 1, raise: 1, reardelt: 1, facepull: 1, shrug: 1, uprow: 1,
                   hipthrust: 1, bridge: 1, crunch: 1, legraise: 1, stepup: 1, kickbackleg: 1, sidelying: 1, superman: 1,
                   pallof: 1, hangraise: 1, ohp: 1, lsitpull: 1, dipraise: 1, fpullapart: 1, kpulldown: 1, scapdip: 1,
                   hyper: 1, revhyper: 1, straightpull: 1, vup: 1, fextrot: 1, fhipmachine: 1, rollout: 1, wristcurl: 1 };
  function smooth(f) { return f * f * f * (f * (f * 6 - 15) + 10); }
  function phase(s, t) {
    var n = s.res.length;
    if (s.cyc) { var x = (t % 1) * n, i = Math.floor(x); return { i: i, f: x - i }; }
    if (n === 2 && (ECC_FIRST[s.p] || STRENGTH[s.p])) {
      /* [עצירה בתנוחה 1, תנועה 1←2, עצירה בתנוחה 2, תנועה 2←1] */
      var tp = ECC_FIRST[s.p] ? [0.08, 0.46, 0.1, 0.36] : [0.08, 0.32, 0.16, 0.44];
      var u = t % 1;
      if (u < tp[0]) return { i: 0, f: 0 };
      u -= tp[0]; if (u < tp[1]) return { i: 0, f: smooth(u / tp[1]) };
      u -= tp[1]; if (u < tp[2]) return { i: 1, f: 0 };
      u -= tp[2]; return { i: 1, f: smooth(Math.min(1, u / tp[3])) };
    }
    var y = (t % 1) * n, j = Math.floor(y), g = y - j;
    var hold = 0.12, m = g < hold ? 0 : (g - hold) / (1 - hold);
    return { i: j, f: smooth(m) };
  }
  /* בין שתי תנוחות המרפק והברך נעים ברצף. עד אוקטובר 2026 צד הכיפוף
     (pref) התחלף בבת אחת באמצע התנועה, ובכמאה תבניות — חתירה, כתף
     אחורית, אפרייט, קלין, V-up — המרפק או הברך "קפצו" לצד השני בפריים
     אחד. עכשיו לכל מפרק יש צד קבוע ביחס לקו מהשורש אל הקצה, וכך הוא זז
     ברצף. כשהצד בתנוחה הבאה שונה, ההחלפה נעשית ברגע שהגפה הכי ישרה —
     שם שני הפתרונות כמעט באותה נקודה, והמעבר לא נראה. */
  var LIMBS = [['hip', 'knee1', 'ank1'], ['hip2', 'knee2', 'ank2'], ['sh', 'elb1', 'wr1'], ['sh2', 'elb2', 'wr2']];
  /* גפה כמעט ישרה — אין לה צד: שני הפתרונות כמעט באותה נקודה, והצד
     נלקח מהתנוחה השכנה במקום להכריח החלפה */
  function sides(b) {
    return LIMBS.map(function (l) {
      var r = b[l[0]], m = b[l[1]], e = b[l[2]], c = cross(r, e, m);
      var straight = Math.hypot(e[0] - r[0], e[1] - r[1]) > 0.96 * (Math.hypot(m[0] - r[0], m[1] - r[1]) + Math.hypot(e[0] - m[0], e[1] - m[1]));
      return straight || Math.abs(c) < 1 ? 0 : c > 0 ? 1 : -1;
    });
  }
  /* גפה "כמעט ישרה" (96% ומעלה) עדיין משאירה שני פתרונות במרחק של
     ~20 יחידות — וזו הקפיצה בהחלפת צד. מיישרים אותה עד הסוף (היד זזה
     לכל היותר כמה יחידות), ואז שני הפתרונות באותה נקודה. רגל שעל
     הרצפה לא נוגעים — היא הייתה שוקעת ברצפה. */
  var TGT = ['f1', 'f2', 'h1', 'h2'];
  function straighten(r, front) {
    var b = body(r, front);
    LIMBS.forEach(function (l, k) {
      var o = b[l[0]], m = b[l[1]], e = b[l[2]], len = Math.hypot(m[0] - o[0], m[1] - o[1]) + Math.hypot(e[0] - m[0], e[1] - m[1]);
      var d = Math.hypot(e[0] - o[0], e[1] - o[1]);
      if (d > 0.96 * len && d < len - 0.02 && (k > 1 || e[1] < -3)) {
        var f = (len - 0.005) / d; r[TGT[k]] = [o[0] + (e[0] - o[0]) * f, o[1] + (e[1] - o[1]) * f];
      }
    });
  }
  function prepSides(s) {
    var n = s.res.length;
    s.res.forEach(function (r) { straighten(r, s.front); });
    s.ks = s.res.map(function (r) { return sides(body(r, s.front)); });
    /* שתי התנוחות ישרות (הרחקות צד: יד ישרה למטה ויד ישרה בצד) — הצד
       נלקח מאמצע המעבר, לפי ה-pref של התנוחה הראשונה */
    s.kmid = s.res.map(function (r, i) { return sides(body(mix(r, s.res[(i + 1) % n], 0.49), s.front)); });
    s.kf2 = s.res.map(function (r, i) {
      var nx = s.res[(i + 1) % n], a = s.ks[i], c = s.ks[(i + 1) % n];
      return LIMBS.map(function (l, k) {
        if (!a[k] || !c[k] || a[k] === c[k]) return null;
        /* הרגע שבו הגפה הכי ישרה במעבר הזה */
        var best = 0.5, bd = -1;
        for (var q = 0; q <= 40; q++) {
          var b = body(mix(r, nx, q / 40), s.front), d = Math.hypot(b[l[2]][0] - b[l[0]][0], b[l[2]][1] - b[l[0]][1]);
          if (d > bd + 0.01) { bd = d; best = q / 40; }
        }
        return best;
      });
    });
  }
  function frame(s, t) {
    var ph = phase(s, t), n = s.res.length, j = (ph.i + 1) % n;
    if (!s.ks || s.ks.length !== n) prepSides(s);
    var m = mix(s.res[ph.i], s.res[j], ph.f), a = s.ks[ph.i], c = s.ks[j], sw = s.kf2[ph.i], md = s.kmid[ph.i];
    m.side = a.map(function (sa, k) {
      var sb = c[k];
      if (!sa) return sb || md[k]; if (!sb) return sa;
      return sa === sb ? sa : (ph.f < sw[k] ? sa : sb);
    });
    return body(m, s.front);
  }
  function bounds(s) {
    var xs = [], ys = [];
    for (var k = 0; k < 24; k++) {
      var b = frame(s, k / 24);
      Object.keys(b).forEach(function (j) { xs.push(b[j][0]); ys.push(b[j][1]); });
    }
    (s.props || []).forEach(function (p) {
      if (Array.isArray(p.r)) { xs.push(p.r[0], p.r[0] + p.r[2]); ys.push(p.r[1], p.r[1] + p.r[3]); }
      else if (p.c && p.r) { xs.push(p.c[0] - p.r, p.c[0] + p.r); ys.push(p.c[1] - p.r, p.c[1] + p.r); }
    });
    if (s.cable && s.hold && /cable/.test(s.hold)) { xs.push(s.cable[0]); ys.push(s.cable[1]); }
    var minY = Math.min.apply(null, ys) - L.head - 6, maxY = s.ground === false ? Math.max.apply(null, ys) + 10 : Math.max(4, Math.max.apply(null, ys) + 6);
    return { x0: Math.min.apply(null, xs) - 26, x1: Math.max.apply(null, xs) + 26, y0: minY, y1: maxY };
  }

  function draw(cv, s, t, fill, lite) {
    LITE = !!lite; PH = t; useFig(s.fig || FIG_DEF);
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var bb = s.bb, sc = Math.min(W / (bb.x1 - bb.x0), H / (bb.y1 - bb.y0)) * 0.92;
    if (!fill) sc = Math.min(sc, (H / 330));   // דמות לא מתנפחת בתבניות קטנות (fill — בסרטון, למלא את המסגרת)
    var ox = W / 2 - (bb.x0 + bb.x1) / 2 * sc, oy = H / 2 - (bb.y0 + bb.y1) / 2 * sc;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.setTransform(sc, 0, 0, sc, ox, oy);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var b = frame(s, t), lw = 9;

    function line(a, c2, col, w, alpha) { ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke(); ctx.globalAlpha = 1; }
    function rect(r, col) { ctx.fillStyle = col; ctx.fillRect(r[0], r[1], r[2], r[3]); }
    /* ציוד כמו בחדר כושר: צלחות גומי שחורות עם שפה ותוף מתכת. קודם
       הצלחות היו בצבע עץ בהיר ונראו כמו צעצוע */
    function plate(c, r) { r = r || 22; circ(c, r, '#2A2A2F', true); ctx.strokeStyle = '#4A4A52'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c[0], c[1], r - 3.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#3A3A41'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(c[0], c[1], r * 0.55, 0, Math.PI * 2); ctx.stroke();
      circ(c, 5, '#B9B9C0', true); circ(c, 2.2, '#6E6E76', true); }
    function circ(p, r, col, fill) { ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = col; ctx.fill(); } else { ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); } }

    if (s.water != null) { ctx.fillStyle = C.water; ctx.fillRect(bb.x0 - 40, s.water, bb.x1 - bb.x0 + 80, -s.water + 40); }
    if (s.ground !== false) line([bb.x0 - 30, 4], [bb.x1 + 30, 4], C.floor, 6);

    (s.props || []).forEach(function (p) {
      if (p.k === 'bench') { rect(p.r, C.pad); rect([p.r[0], p.r[1] + p.r[3] - 3, p.r[2], 3], C.gear); }
      else if (p.k === 'legs') { line([p.r[0] + 6, p.r[1]], [p.r[0] + 6, 0], C.gear, 6); line([p.r[0] + p.r[2] - 6, p.r[1]], [p.r[0] + p.r[2] - 6, 0], C.gear, 6); }
      else if (p.k === 'box') { ctx.globalAlpha = 0.9; rect(p.r, C.gear); ctx.globalAlpha = 1; }
      else if (p.k === 'seat') { rect([-38, p.low ? -26 : -58, 66, 9], C.gear); line([-30, p.low ? -26 : -58], [-30, 0], C.gear, 6);
        if (!p.low) line([-36, -58], [-48, -150], C.gear, 8); }
      else if (p.k === 'pbench') { var v = p.v;
        if (v === 'incline') { line([-50, -150], [10, -48], C.gear, 10); line([10, -50], [70, -50], C.gear, 10); }
        else if (v === 'decline') { line([-80, -40], [80, -64], C.gear, 10); }
        else { line([-110, -50], [80, -50], C.pad, 12); line([-110, -45], [80, -45], C.gear, 3); }
        line([-80, -50], [-80, 0], C.gear, 6); line([60, -50], [60, 0], C.gear, 6); }
      else if (p.k === 'rails') { line([b.wr1[0] - 30, -290], [b.wr1[0] - 30, 0], C.gear, 5); line([b.wr1[0] + 30, -290], [b.wr1[0] + 30, 0], C.gear, 5); }
      else if (p.k === 'hbar') line([-60, p.y], [80, p.y], C.gear, 7);
      else if (p.k === 'wall') line([p.x, -330], [p.x, 0], C.gear, 8);
      else if (p.k === 'rollerAt') { var q = p.at === 'sh' ? b.sh : p.at === 'hip' ? b.hip
          : p.at === 'thigh' ? [(b.hip[0] + b.knee1[0]) / 2, (b.hip[1] + b.knee1[1]) / 2]
          : [(b.knee1[0] + b.ank1[0]) / 2, (b.knee1[1] + b.ank1[1]) / 2];
        circ([q[0], Math.min(-16, q[1] + 18)], 16, C.gear, true); }
      else if (p.k === 'rope') line([p.x, -380], [p.x, -20], C.eq, 6);
      else if (p.k === 'dipbar') { line([-30, p.y], [50, p.y], C.gear, 7); line([40, p.y], [40, 0], C.gear, 6); }
      else if (p.k === 'sled') { line([-30, -20], [150, -150], C.gear, 6); }
      else if (p.k === 'tread') { line([-90, 2], [100, 2], C.gear, 10); line([90, 0], [110, -90], C.gear, 6); }
      else if (p.k === 'rail') { line([-60, -10], [150, -10], C.gear, 8); circ([150, -40], 22, C.gear, true); }
      else if (p.k === 'bike') { line([0, -110], [p.c[0], p.c[1]], C.gear, 7); line([p.c[0], p.c[1]], [110, -150], C.gear, 7); circ(p.c, 26, C.gear); line([-10, -112], [16, -112], C.gear, 8); }
      else if (p.k === 'bag') { line([150, -300], [150, -250], C.gear, 4); ctx.fillStyle = C.gear; ctx.fillRect(126, -250, 48, 150); }
      else if (p.k === 'mitt') { circ([142, -200], 16, C.eq, true); }
      else if (p.k === 'ball') circ(p.c, p.r, C.gear, true);
      else if (p.k === 'board') { line([-90, 4], [150, 4], C.eq, 8); }
      else if (p.k === 'roller') { circ([b.hip[0] - 4, -20], 16, C.gear, true); }
      else if (p.k === 'sledbox') { rect([b.wr1[0] + 2, b.wr1[1] - 4, 52, 4 - b.wr1[1]], C.gear); }
      else if (p.k === 'hyper') { line([-8, -72], [-8, 0], C.gear, 6); line([-30, -50], [10, -94], C.gear, 13); line([-90, -2], [-62, -2], C.gear, 6); circ([-84, -24], 7, C.gear, true); }
      else if (p.k === 'preacher') { line([10, -128], [56, -94], C.pad, 11); line([44, -100], [44, 0], C.gear, 6); }
      else if (p.k === 'fseat') { rect([-38, -76, 76, 9], C.gear); line([0, -70], [0, 0], C.gear, 6); }
      else if (p.k === 'plate') rect(p.r, C.gear);
      else if (p.k === 'pad') { rect([-30, -150, 60, 10], C.gear); }
    });

    /* צל על הרצפה — בלעדיו הדמות נראית מרחפת */
    if (s.ground !== false) {
      var fx = (b.ank1[0] + b.ank2[0] + b.toe1[0]) / 3, fy = Math.max(b.ank1[1], b.ank2[1]);
      if (fy > -14) { ctx.globalAlpha = 0.28; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(fx, 4, 42, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    }
    /* גוף עם נפח: כל איבר הוא צורה שמצטרת לכיוון המפרק (ירך עבה וברך
       צרה, זרוע ואמה), והצד הרחוק בגוון כהה ולא שקוף — שקיפות יצרה
       חפיפות מוזרות במקום שהגפיים נחצות. */
    if (s.front) { drawFront(ctx, b, s, C); frontHolds(ctx, b, s, t, line, rect, circ, plate); return; }
    bodySide(ctx, b, s.mus || []);

    var h = s.hold, w = b.hand1 || b.wr1, w2 = b.hand2 || b.wr2;
    if (h === 'plate') { line([w[0] - 4, w[1]], [w2[0] + 4, w2[1]], C.eqDark, 4); plate(w); }
    else if (h === 'smallplate') plate(w, 11);
    else if (h === 'back') { plate(add(b.sh, dir(s.res[0].torso - 90), 8)); }
    else if (h === 'hand') { line([w[0] - 10, w[1]], [w[0] + 10, w[1]], '#A9A9B0', 3.2);
      [[w[0] - 16, w[1] - 8], [w[0] + 8, w[1] - 8]].forEach(function (r) { rect([r[0], r[1], 8, 16], '#2A2A2F'); rect([r[0] + 1, r[1] + 1, 2, 14], '#4A4A52'); }); }
    else if (h === 'kb') { circ([w[0], w[1] + 14], 12, C.eq, true); line([w[0] - 6, w[1]], [w[0] + 6, w[1]], C.eq, 4); }
    else if (h === 'ball') circ([w[0] + 4, w[1] - 4], 16, C.eq, true);
    else if (h === 'cable' || h === 'anklecable') { var from = h === 'anklecable' ? b.ank2 : w; line(from, s.cable, C.eq, 2.5); circ(s.cable, 7, C.gear, true); }
    else if (h === 'band' || h === 'bandback') { ctx.setLineDash([6, 5]); line(w, h === 'band' ? (s.cable || [w[0] + 120, w[1]]) : [b.sh[0] - 30, b.sh[1]], C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'bandfoot' || h === 'bandpull') { ctx.setLineDash([6, 5]); line(w, h === 'bandpull' ? b.ank1 : [b.ank1[0] + 8, b.ank1[1]], C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'handle') { line([w[0], w[1] - 10], [w[0], w[1] + 10], C.eq, 6); line(w, [w[0] + (s.p === 'pulldown' ? 0 : -40), w[1] + (s.p === 'pulldown' ? -60 : 0)], C.gear, 4); }
    else if (h === 'hipbar') { plate([b.hip[0], b.hip[1] - 13], 15); }
    else if (h === 'hipband') { ctx.setLineDash([6, 5]); line([b.hip[0] - 20, b.hip[1] - 10], [b.hip[0] + 20, b.hip[1] - 10], C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'pad') { circ(b.ank1, 9, C.eq, true); }
    else if (h === 'kneepad') { rect([b.knee1[0] - 16, b.knee1[1] - 16, 30, 8], C.eq); }
    else if (h === 'footdb') { circ(b.ank1, 9, C.eq, true); }
    else if (h === 'ballfeet') { circ([b.ank1[0] + 4, b.ank1[1] + 20], 22, C.gear, true); }
    else if (h === 'ballhands') { circ([w[0], 10], 0.1, C.gear, true); }
    else if (h === 'trxhands') { line(w, [w[0] + 20, -330], C.eq, 2.5); }
    else if (h === 'trxfeet') { line(b.ank1, [b.ank1[0] + 10, -330], C.eq, 2.5); }
    else if (h === 'rope') { ctx.strokeStyle = C.eq; ctx.lineWidth = 2.5; ctx.beginPath();
      var up = Math.sin(t * Math.PI * 2) > 0, ry = up ? b.head[1] - 40 : 14;
      ctx.moveTo(w[0], w[1]); ctx.quadraticCurveTo((w[0] + w2[0]) / 2 - 20, ry, w2[0], w2[1]); ctx.stroke(); }
    else if (h === 'ropes') { ctx.strokeStyle = C.eq; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w[0], w[1]);
      for (var q = 1; q <= 8; q++) ctx.lineTo(w[0] + q * 22, -10 + Math.sin(q * 1.3 + t * 18) * 18 * (1 - q / 9) + (w[1] + 10) * (1 - q / 8)); ctx.stroke(); }
    else if (h === 'bag') { rect([w[0] - 16, w[1] - 6, 32, 22], C.eq); }
    else if (h === 'wheel') { circ([w[0], w[1] + 1], 11, '#2A2A2F', true); ctx.strokeStyle = C.eq; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(w[0], w[1] + 1, 9.5, 0, Math.PI * 2); ctx.stroke(); circ([w[0], w[1] + 1], 3.2, C.eq, true); }
    if (s.e === 'smith' && (h === 'plate' || h === 'back')) {}
  }

  /* ---------- דמות מלפנים ---------- */
  function drawFront(ctx, b, s, C) { bodyFrontDraw(ctx, b, s.mus || []); }
  function frontHolds(ctx, b, s, t, line, rect, circ, plate) {
    var h = s.hold, w = b.wr1, w2 = b.wr2;
    function db(q) { rect([q[0] - 2.5, q[1] - 12, 5, 24], '#A9A9B0'); rect([q[0] - 8, q[1] - 16, 16, 8], '#2A2A2F'); rect([q[0] - 8, q[1] + 8, 16, 8], '#2A2A2F');
      rect([q[0] - 7, q[1] - 15, 14, 2], '#4A4A52'); rect([q[0] - 7, q[1] + 9, 14, 2], '#4A4A52'); }
    if (h === 'hand') { db(w); db(w2); }
    else if (h === 'hand1') db(w);
    else if (h === 'sidecable' || h === 'sideband') { if (h === 'sideband') ctx.setLineDash([6, 5]);
      line(w, [w[0] - 130, w[1]], C.eq, 2.5); ctx.setLineDash([]); circ([w[0] - 130, w[1]], 7, C.gear, true); }
    else if (h === 'kneepad') { rect([b.knee1[0] + 4, b.knee1[1] - 12, 8, 24], C.eq); rect([b.knee2[0] - 12, b.knee2[1] - 12, 8, 24], C.eq); }
    else if (h === 'goblet') { circ([(w[0] + w2[0]) / 2, (w[1] + w2[1]) / 2 + 10], 13, C.eq, true); }
    else if (h === 'cable') { line(w, [w[0] - 60, 0], C.eq, 2.5); circ([w[0] - 60, -4], 7, C.gear, true); }
    else if (h === 'band') { ctx.setLineDash([6, 5]); line(w, w2, C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'bandank') { ctx.setLineDash([6, 5]); line(b.ank1, b.ank2, C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'bandknee') { ctx.setLineDash([6, 5]); line([(b.knee1[0] + b.ank1[0]) / 2, (b.knee1[1] + b.ank1[1]) / 2], [(b.knee2[0] + b.ank2[0]) / 2, (b.knee2[1] + b.ank2[1]) / 2], C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'anklecable') { line(b.ank1, [b.ank1[0] - 90, -6], C.eq, 2.5); circ([b.ank1[0] - 90, -6], 7, C.gear, true); }
  }

  /* ---------- גוף מאויר ----------
     עד נובמבר 2026 הדמות הייתה בובת מקלות שמנמנה: כל איבר היה צורה
     ישרה שמצטרת. עכשיו כל איבר מצויר לפי פרופיל אנטומי — שני צדדים
     שונים לאורך העצם: ארבע ראשי בולט מקדימה וההמסטרינג מאחור, השוק
     עבה מאחור (תאומים), דו-ראשי מקדימה ותלת-ראשי מאחור, וגו עם חזה,
     בטן, גב תחתון מעוקל וישבן. לדמות יש פנים, שיער, אוזן, חולצה,
     מכנסיים קצרים ונעליים, וקו מתאר כהה כמו באיור.

     פרופיל: [t, רוחב בצד הקדמי, רוחב בצד האחורי] — t לאורך העצם
     (0 בשורש, 1 בקצה). הצד הקדמי נגזר מכיפוף המפרק בכל פריים (אותו
     חישוב של צד השריר), ולכן הבליטות נשארות בצד הנכון גם כשהגוף שוכב,
     תלוי או מתהפך.

     השריר העובד מסומן בצורת השריר עצמו — עדשה כתומה שצמודה לדופן
     הנכונה של האיבר — במקום פס על קו העצם. */
  var MC = '#F28C38';
  var SK = {
    skin: '#D9A47E', skinFar: '#9C6B4E', line: '#131317',
    shirt: '#EFE6D8', shirtFar: '#A99C8C', shorts: '#6E4D34', shortsFar: '#4A3324',
    shoe: '#EDEDED', shoeFar: '#8E9096', sole: '#2A2B30', hair: '#2E1E14', hairLine: '#6A4A35',
    shade: 'rgba(70,32,12,.24)', lw: 1.5
  };
  var KT = {
    thigh: [[0, 9.5, 9.5], [0.3, 9.8, 8.8], [0.65, 7.8, 7.3], [0.92, 6, 5.8], [1, 5.7, 5.7]],
    shin:  [[0, 5.7, 5.5], [0.15, 4.9, 6.9], [0.3, 4.5, 7.6], [0.55, 4, 5.3], [0.85, 3.3, 3.5], [1, 3.2, 3.2]],
    uarm:  [[0, 7.6, 7.6], [0.15, 7.2, 7.7], [0.42, 6.8, 6.5], [0.72, 5.5, 5.3], [1, 4.4, 4.4]],
    farm:  [[0, 4.6, 4.6], [0.2, 5.4, 5], [0.5, 4.4, 4], [1, 2.9, 2.9]],
    hand:  [[0, 3, 3], [0.35, 4.4, 3.6], [0.75, 3.9, 3.3], [1, 2.7, 2.5]],
    torso: [[-0.19, 2.5, 5], [-0.12, 7, 12.5], [-0.05, 9.5, 16], [0, 11, 17.5], [0.12, 12, 15], [0.3, 12.5, 10.5], [0.45, 12, 11.5],
            [0.62, 14.5, 13.5], [0.76, 17, 14.5], [0.9, 14, 13], [1, 10, 10], [1.06, 6.5, 5.5]],
    neck:  [[0, 5.6, 6.4], [0.35, 4.8, 5.4], [0.7, 4.8, 5.2], [1, 4.8, 5]],
    shoe:  [[0, 3.8, 4.6], [0.25, 6.2, 4.6], [0.5, 4.8, 4.6], [0.8, 3.6, 4.4], [1, 2.6, 3]],
    /* מלפנים: "קדימה" = הצד החיצוני של הגפה */
    fthigh: [[0, 10, 8.5], [0.3, 10.2, 8.5], [0.7, 8, 7.2], [1, 6.2, 5.9]],
    fshin:  [[0, 6, 6], [0.25, 7.4, 6.8], [0.6, 5, 4.6], [1, 3.4, 3.4]],
    fuarm:  [[0, 7.4, 6.2], [0.3, 7.2, 6.2], [0.7, 5.6, 5.2], [1, 4.4, 4.4]],
    ftorso: [[-0.18, 17, 17], [0, 19, 19], [0.15, 17, 17], [0.38, 14.5, 14.5], [0.6, 16.5, 16.5], [0.8, 19.5, 19.5],
             [0.95, 22, 22], [1.02, 19, 19], [1.1, 8, 8]],
    fshoe:  [[0, 3.4, 4.4], [0.5, 4.8, 4.6], [1, 3.4, 4.4]]
  };
  /* ---------- שתי דמויות קבועות: גבר ואישה ----------
     דצמבר 2026, לפי מפרט הדמויות של אראל:
     הגבר — אראל עצמו: עור שזוף חם #D99B78, פייד קצר בצדדים ותלתלים
     צפופים עם נפח למעלה שנופלים מעט קדימה למצח, גבות עבות, זקן צרפתי
     (שפם מחובר לזקן סנטר צפוף, קו לסת מוגדר וזיפים עדינים בלחיים),
     גוף V עם כתפיים רחבות, קעקוע כהה קטן על האמה החיצונית השמאלית
     וקעקוע כהה על הזרוע הפנימית הימנית, גופייה #222428, מכנסיים קצרים
     #3A3D42 ונעלי ספורט.
     האישה — מתאמנת שחומה #B87A56: שיער כהה אסוף בקוקו גבוה שנופל עם
     הכובד ומתנדנד קלות עם הראש, טופ ספורט לבן, טייץ אפור כהה, גוף
     אתלטי. רק הצבעים, הפרופילים, הבגדים והשיער שונים — התנועה (IK) זהה. */
  var SK0 = SK, KT0 = KT;
  var FIGS = {
    m: { sk: Object.assign({}, SK0, { skin: '#D99B78', skinFar: '#A26C4E', shirt: '#222428', shirtFar: '#18191C',
                                      shorts: '#3A3D42', shortsFar: '#2A2C31', hair: '#1C1817', hairLine: '#3B312D',
                                      lip: '#7A4A3A', ear: '#C98A68', ink: '#1F2226', rim: 'rgba(214,220,232,.16)' }),
         kt: Object.assign({}, KT0, {
           uarm: [[0, 8.4, 8.4], [0.15, 8.2, 8.6], [0.42, 7.8, 7.1], [0.72, 5.9, 5.6], [1, 4.6, 4.6]],
           farm: [[0, 5.1, 5.1], [0.2, 6, 5.5], [0.5, 4.8, 4.3], [1, 3, 3]],
           torso: [[-0.19, 2.5, 5], [-0.12, 7, 12.5], [-0.05, 9.5, 15.5], [0, 10.5, 16.5], [0.12, 11, 14], [0.3, 11.5, 10],
                   [0.45, 11.5, 11.5], [0.62, 14.5, 14], [0.76, 17.5, 15], [0.9, 14.5, 13.5], [1, 10, 10], [1.06, 6.5, 5.5]],
           ftorso: [[-0.18, 16, 16], [0, 17.5, 17.5], [0.15, 15.5, 15.5], [0.38, 13.5, 13.5], [0.6, 16.5, 16.5], [0.8, 21, 21],
                    [0.95, 24.5, 24.5], [1.02, 20.5, 20.5], [1.1, 8, 8]],
           fuarm: [[0, 8.2, 6.8], [0.3, 8, 6.8], [0.7, 6, 5.5], [1, 4.6, 4.6]] }),
         top: [0.12, 1], legs: 'shorts', hair: 'fade', beard: true, tattoo: true },
    f: { sk: Object.assign({}, SK0, { skin: '#B87A56', skinFar: '#86553A', shirt: '#F2F1ED', shirtFar: '#B4B2AC',
                                      shorts: '#3A3D45', shortsFar: '#2A2C32', hair: '#1C1817', hairLine: '#43362F', shoe: '#F3F3F1',
                                      lip: '#8E4A40', ear: '#A86C4B', tie: '#F28C38', rim: 'rgba(214,220,232,.16)' }),
         kt: Object.assign({}, KT0, {
           thigh: [[0, 10.2, 10.4], [0.3, 10.2, 9.4], [0.65, 7.6, 7.1], [0.92, 5.4, 5.2], [1, 5, 5]],
           shin:  [[0, 5, 4.9], [0.15, 4.3, 6], [0.3, 4, 6.4], [0.55, 3.5, 4.6], [0.85, 2.9, 3], [1, 2.8, 2.8]],
           uarm:  [[0, 7, 7], [0.15, 6.6, 6.8], [0.42, 5.8, 5.5], [0.72, 4.6, 4.4], [1, 3.7, 3.7]],
           farm:  [[0, 3.9, 3.9], [0.2, 4.4, 4.1], [0.5, 3.7, 3.4], [1, 2.5, 2.5]],
           hand:  [[0, 2.6, 2.6], [0.35, 3.8, 3.1], [0.75, 3.4, 2.9], [1, 2.3, 2.2]],
           torso: [[-0.19, 2.5, 6.5], [-0.12, 7.5, 16], [-0.05, 10, 20], [0, 10.8, 20.5], [0.12, 10.2, 15.5], [0.3, 9.2, 8.6],
                   [0.45, 9.8, 9.6], [0.62, 12.5, 11.2], [0.74, 18, 12], [0.84, 16.2, 12], [0.92, 12.5, 11.6], [1, 9.2, 9.2], [1.06, 6, 5]],
           neck:  [[0, 4.8, 5.4], [0.35, 4.1, 4.6], [0.7, 4.1, 4.4], [1, 4.1, 4.4]],
           fthigh: [[0, 11.4, 9.2], [0.3, 10.8, 8.6], [0.7, 7.6, 6.9], [1, 5.6, 5.3]],
           fshin:  [[0, 5.4, 5.4], [0.25, 6.4, 5.9], [0.6, 4.4, 4.1], [1, 3, 3]],
           fuarm:  [[0, 7, 5.8], [0.3, 6.6, 5.6], [0.7, 5, 4.5], [1, 3.8, 3.8]],
           ftorso: [[-0.18, 13.5, 13.5], [-0.06, 19, 19], [0.02, 21, 21], [0.15, 17, 17], [0.38, 11.6, 11.6], [0.6, 13.8, 13.8], [0.8, 17.5, 17.5],
                    [0.95, 18.8, 18.8], [1.02, 16, 16], [1.1, 7, 7]] }),
         top: [0.6, 1], legs: 'leggings', hair: 'pony', beard: false }
  };
  var FIG = FIGS.m, FIG_DEF = 'm', PH = 0;
  function useFig(g) { FIG = FIGS[g] || FIGS.m; SK = FIG.sk; KT = FIG.kt; }
  function unit(v) { var l = Math.hypot(v[0], v[1]); return l < 0.001 ? [0, 0] : [v[0] / l, v[1] / l]; }
  function ease(x) { return (1 - Math.cos(Math.PI * x)) / 2; }
  function profAt(K, t) {
    if (t <= K[0][0]) return [K[0][1], K[0][2]];
    for (var i = 1; i < K.length; i++) if (t <= K[i][0]) {
      var a = K[i - 1], c = K[i], f = ease((t - a[0]) / (c[0] - a[0]));
      return [lerp(a[1], c[1], f), lerp(a[2], c[2], f)];
    }
    var z = K[K.length - 1]; return [z[1], z[2]];
  }
  /* איבר מ-a אל c. side — וקטור שמצביע לצד ה"קדמי" של האיבר */
  function part(a, c, K, side) {
    var v = unit([c[0] - a[0], c[1] - a[1]]), n = [-v[1], v[0]];
    if (n[0] * side[0] + n[1] * side[1] < 0) n = [-n[0], -n[1]];
    return { a: a, v: v, len: Math.hypot(c[0] - a[0], c[1] - a[1]) || 0.001, nf: n, K: K };
  }
  function frameOf(a, v, len, nf, K) { return { a: a, v: v, len: len, nf: nf, K: K }; }
  function at(P, t, w) { return [P.a[0] + P.v[0] * P.len * t + P.nf[0] * w, P.a[1] + P.v[1] * P.len * t + P.nf[1] * w]; }
  /* קו חלק דרך הנקודות (אמצעי קטעים כנקודות מעבר) */
  function smoothTo(p, pts) {
    p.lineTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) p.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    var z = pts[pts.length - 1]; p.lineTo(z[0], z[1]);
  }
  function capTo(p, to, v, from, round) {
    if (!round) { p.lineTo(to[0], to[1]); return; }
    var r = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2 * 1.33;
    p.bezierCurveTo(from[0] + v[0] * r, from[1] + v[1] * r, to[0] + v[0] * r, to[1] + v[1] * r, to[0], to[1]);
  }
  /* o: t0,t1 — טווח; g — הרחבה (בגדים); capA/capB — קצה מעוגל; fn(t,w,u) — פרופיל אחר */
  function outline(P, o) {
    o = o || {};
    var K = P.K, t0 = o.t0 != null ? o.t0 : K[0][0], t1 = o.t1 != null ? o.t1 : K[K.length - 1][0], g = o.g || 0, N = o.n || 16;
    var fr = [], bk = [];
    for (var i = 0; i <= N; i++) {
      var u = i / N, t = t0 + (t1 - t0) * u, w = profAt(K, t);
      if (o.fn) w = o.fn(t, w, u);
      fr.push(at(P, t, w[0] + g)); bk.push(at(P, t, -(w[1] + g)));
    }
    bk.reverse();
    var p = new Path2D(); p.moveTo(fr[0][0], fr[0][1]);
    smoothTo(p, fr);
    capTo(p, bk[0], P.v, fr[N], !o.fn && o.capB !== false);
    smoothTo(p, bk);
    capTo(p, fr[0], [-P.v[0], -P.v[1]], bk[N], !o.fn && o.capA !== false);
    p.closePath();
    return p;
  }
  /* צורת שריר: עדשה שצמודה לצד הקדמי (1), האחורי (-1) או במרכז (0) */
  function lens(P, sd, t0, t1, d) {
    return outline(P, { t0: t0, t1: t1, n: 14, fn: function (t, w, u) {
      var e = Math.pow(Math.sin(Math.PI * u), 0.7), tot = w[0] + w[1];
      if (sd === 1) return [w[0] - 1.2, -(w[0] - 1.2 - tot * d * e)];
      if (sd === -1) return [-(w[1] - 1.2 - tot * d * e), w[1] - 1.2];
      var h = tot * d * e / 2, c = (w[0] - w[1]) / 2;
      return [c + h, h - c];
    } });
  }
  /* קבוצה: קודם כל קווי המתאר ואחר כך המילוי — כך אין תפר בין ירך
     לשוק או בין זרוע לאמה, ורק הדופן החיצונית מקבלת קו */
  /* LITE — תמונה ממוזערת בספרייה: בלי קו מתאר ובלי צל. בגודל 150px הם
     כמעט לא נראים, והם רוב זמן הציור: הקו לבדו הוריד את גלילת הספרייה
     בטלפון חלש מ-45 ל-24 פריימים (נמדד בנובמבר 2026) */
  var LITE = false;
  function group(ctx, items) {
    ctx.strokeStyle = SK.line; ctx.lineWidth = SK.lw; ctx.lineJoin = 'round';
    if (!LITE) items.forEach(function (it) { ctx.stroke(it[0]); });
    items.forEach(function (it) { ctx.fillStyle = it[1]; ctx.fill(it[0]); });
  }
  /* צל בצד האחורי של האיבר — נותן נפח */
  /* נפח: אור על הדופן הקדמית וצל רך על האחורית, לרוחב האיבר — כמו
     גליל מואר. קודם היה כאן פס כהה אחד בצד האחורי, שנראה כמו מדבקה */
  function shade(ctx, P, o, k) {
    if (LITE) return;
    o = o || {};
    var wm = profAt(P.K, 0.4), a = at(P, 0.4, wm[0] + 1), c = at(P, 0.4, -(wm[1] + 1));
    var g = ctx.createLinearGradient(a[0], a[1], c[0], c[1]), d = k == null ? 0.3 : k;
    g.addColorStop(0, 'rgba(255,236,214,' + (0.26 * d / 0.3).toFixed(3) + ')');
    g.addColorStop(0.3, 'rgba(255,236,214,0)');
    g.addColorStop(0.62, 'rgba(40,16,6,0.04)');
    g.addColorStop(1, 'rgba(40,16,6,' + Math.min(0.42, 0.34 * d / 0.3).toFixed(3) + ')');
    ctx.save(); ctx.clip(outline(P, o)); ctx.fillStyle = g;
    var m = at(P, 0.5, 0), R = P.len + 40; ctx.fillRect(m[0] - R, m[1] - R, R * 2, R * 2);
    ctx.restore();
  }
  function bendDir(j, a, c, fb) {
    var m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], v = [j[0] - m[0], j[1] - m[1]];
    return Math.hypot(v[0], v[1]) < 3 ? fb : unit(v);
  }
  function paint(ctx, path, alpha) {
    ctx.globalAlpha = alpha; ctx.fillStyle = MC;
    if (!LITE) { ctx.shadowColor = 'rgba(242,140,56,0.95)'; ctx.shadowBlur = 9; }   /* השריר העובד זוהר */
    ctx.fill(path); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }

  /* ---------- מהצד ---------- */
  function sideLeg(h, k, a, toe, tn) {
    var kc = bendDir(k, h, a, tn);
    var fv = unit([toe[0] - a[0], toe[1] - a[1]]);
    return {
      th: part(h, k, KT.thigh, kc), sh: part(k, a, KT.shin, kc),
      shoe: part([a[0] - fv[0] * 6, a[1] - fv[1] * 6], [toe[0] + fv[0] * 2, toe[1] + fv[1] * 2], KT.shoe, [k[0] - a[0], k[1] - a[1]])
    };
  }
  /* המרפק בולט לצד התלת-ראשי; הדו-ראשי, כף היד והאמה — לצד השני */
  function sideArm(s, e, w, tn, hand) {
    var ec = bendDir(e, s, w, [-tn[0], -tn[1]]), fr = [-ec[0], -ec[1]];
    var fa = part(e, w, KT.farm, fr), hv = hand ? unit([hand[0] - w[0], hand[1] - w[1]]) : fa.v;
    return { ua: part(s, e, KT.uarm, fr), fa: fa, hd: part([w[0] - hv[0], w[1] - hv[1]], [w[0] + hv[0] * 9, w[1] + hv[1] * 9], KT.hand, fr) };
  }
  function drawLeg(ctx, L2, skin, shoe) {
    group(ctx, [[outline(L2.th), skin], [outline(L2.sh), skin]]);
    shade(ctx, L2.th); shade(ctx, L2.sh);
    var sp = outline(L2.shoe);
    group(ctx, [[sp, shoe]]);
    ctx.save(); ctx.clip(sp); ctx.fillStyle = SK.sole;
    ctx.fill(outline(L2.shoe, { fn: function (t, w) { return [-(w[1] - 1.9), w[1] + 2]; } }));
    ctx.restore();
  }
  function drawArm(ctx, A, skin, shirt) {
    group(ctx, [[outline(A.ua), skin], [outline(A.fa), skin], [outline(A.hd), skin]]);
    shade(ctx, A.ua); shade(ctx, A.fa);
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function poly(pts) { var p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); p.closePath(); return p; }
  /* צורה סגורה וחלקה דרך הנקודות (אמצעי קטעים כנקודות מעבר) */
  function blob(pts) {
    var n = pts.length, p = new Path2D(), m0 = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
    p.moveTo(m0[0], m0[1]);
    for (var i = 0; i < n; i++) { var a = pts[i], c = pts[(i + 1) % n]; p.quadraticCurveTo(a[0], a[1], (a[0] + c[0]) / 2, (a[1] + c[1]) / 2); }
    p.closePath(); return p;
  }
  /* קו בהיר דק סביב בגד או שיער כהים — בלעדיו הם נבלעים ברקע הכהה */
  /* key — גם בתמונה הממוזערת (LITE): גופייה, נפח השיער והקוקו. קו אחד
     זול; בלעדיו הגופייה הכהה נעלמת ברקע ונשארות רק הזרועות */
  function rim(ctx, path, key) {
    if ((LITE && !key) || !SK.rim) return;
    ctx.strokeStyle = SK.rim; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.stroke(path);
  }
  /* קוקו: יוצא מאחורי הראש, נופל עם הכובד (גם כשהגוף מתכופף, תלוי או
     הפוך) ומתנדנד קלות עם התנועה */
  function ponytail(ctx, B, back, up, swing) {
    /* כיוון: חצי "אחורה ולמטה" ביחס לראש, חצי כובד — כך הוא תלוי כשעומדים,
       ושוכב לאורך העורף כשמתכופפים, ולא עובר דרך הפנים */
    var r = unit([back[0] * 0.6 - up[0] * 0.8, back[1] * 0.6 - up[1] * 0.8]);
    var g = unit([r[0] * 0.55, r[1] * 0.55 + 0.45]), a = Math.sin(PH * Math.PI * 2) * swing, ca = Math.cos(a), sa = Math.sin(a);
    g = [g[0] * ca - g[1] * sa, g[0] * sa + g[1] * ca];
    var c = [B[0] + back[0] * 4 + g[0] * 6 + up[0] * 1.5, B[1] + back[1] * 4 + g[1] * 6 + up[1] * 1.5],
        e = [B[0] + back[0] * 3 + g[0] * 24, B[1] + back[1] * 3 + g[1] * 24];
    var N = 14, L1 = [], L2 = [], mid = [];
    for (var i = 0; i <= N; i++) {
      var u = i / N, k = 1 - u;
      var p = [k * k * B[0] + 2 * k * u * c[0] + u * u * e[0], k * k * B[1] + 2 * k * u * c[1] + u * u * e[1]];
      var d = unit([2 * k * (c[0] - B[0]) + 2 * u * (e[0] - c[0]), 2 * k * (c[1] - B[1]) + 2 * u * (e[1] - c[1])]), nn = [-d[1], d[0]];
      var w = 3.4 * Math.pow(k, 0.55) * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.5))) + 0.7;
      L1.push([p[0] + nn[0] * w, p[1] + nn[1] * w]); L2.push([p[0] - nn[0] * w, p[1] - nn[1] * w]); mid.push(p);
    }
    var tail = blob(L1.concat(L2.reverse()));
    rim(ctx, tail, true); group(ctx, [[tail, SK.hair]]);
    if (!LITE) {
      ctx.strokeStyle = SK.hairLine; ctx.lineWidth = 0.8; ctx.beginPath();
      for (var j = 2; j < N - 2; j++) { var m = mid[j]; j === 2 ? ctx.moveTo(m[0], m[1]) : ctx.lineTo(m[0], m[1]); }
      ctx.stroke();
    }
    return B;
  }
  function headSide(ctx, H, sh) {
    var hv = unit([H[0] - sh[0], H[1] - sh[1]]), f = [-hv[1], hv[0]];
    function q(x, y) { return [H[0] + f[0] * x + hv[0] * y, H[1] + f[1] * x + hv[1] * y]; }
    function Q(a) { return a.map(function (p) { return q(p[0], p[1]); }); }
    var neck = part(q(-2.5, -24), q(-1, -6), KT.neck, f);
    var sk = q(-1.5, 1.5), skull = circle(sk, 14.2);
    var tieAt = null;
    if (FIG.hair === 'pony') tieAt = ponytail(ctx, q(-12.4, 9.8), [-f[0], -f[1]], hv, 0.1);
    var face = poly(Q([[-3, 9], [6, 12.5], [12, 8.5], [14.3, 3.2], [13.6, 0.6], [15.4, -2], [17, -3.6],
      [14.6, -5.2], [14.8, -7.4], [13.8, -8.8], [14.3, -10.8], [11.5, -13.8], [4, -12.6], [-2.5, -6.5], [-5, 2]]));
    /* הצל של הצוואר לפני הראש — אחרת הוא נצבע גם על הלסת */
    group(ctx, [[outline(neck), SK.skin]]); shade(ctx, neck, null, 0.15);
    group(ctx, [[skull, SK.skin], [face, SK.skin]]);
    var ang = Math.atan2(hv[1], hv[0]);
    if (FIG.hair === 'fade') {
      /* פייד: שיער קצר בצדדים ובעורף שמתבהר כלפי מטה (העור נראה דרכו),
         פאה קצרה מול האוזן */
      ctx.save(); ctx.clip(circle(sk, 15.2));
      var gr = ctx.createLinearGradient(q(0, 9)[0], q(0, 9)[1], q(0, -6)[0], q(0, -6)[1]);
      gr.addColorStop(0, rgba(SK.hair, 0.95)); gr.addColorStop(0.4, rgba(SK.hair, 0.62)); gr.addColorStop(1, rgba(SK.hair, 0.2));
      ctx.fillStyle = gr;
      ctx.fill(poly(Q([[10.5, 9.5], [7.6, 7.4], [4.4, 6], [3.4, 2], [3.8, -2.4], [1.4, -2.6], [0.9, 2.2], [-2, 3.8], [-5.6, 2.2],
        [-7.2, -3], [-11.4, -6.4], [-22, -6], [-22, 26], [16, 26]])));
      ctx.restore();
      /* נפח מתולתל למעלה, נופל מעט קדימה למצח. העורף והצדדים קצרים */
      var top = [[13.2, 9.2], [14.6, 12], [12.8, 15.8], [8.4, 18.6], [2, 20], [-4.4, 19.6], [-9.6, 17.4], [-12.8, 13.4], [-13.6, 9.8],
                 [-10.6, 8.4], [-4, 8.6], [3, 8.2], [9.4, 8.2]];
      var items = [[blob(Q(top)), SK.hair]];
      for (var th = 16; th <= 152; th += 15) {
        var r = th * Math.PI / 180, rr = th > 140 ? 3 : 3.6;
        items.push([circle(q(-0.2 + 13 * Math.cos(r), 10 + 9.2 * Math.sin(r)), rr), SK.hair]);
      }
      items.push([circle(q(13.6, 10.3), 2.8), SK.hair], [circle(q(11.2, 9.2), 2.4), SK.hair]);
      /* קו בהיר רק על קו המתאר החיצוני: קודם כל הקווים, ואז מילוי שמכסה את הפנימיים */
      if (LITE) rim(ctx, items[0][0], true); else items.forEach(function (it) { rim(ctx, it[0]); });
      group(ctx, items);
      if (!LITE) {
        ctx.strokeStyle = SK.hairLine; ctx.lineWidth = 0.8;
        [[8.6, 14.6], [2.4, 16.6], [-4, 15.8], [-9, 12.6], [5, 11.6], [-1.6, 12.4]].forEach(function (c, i) {
          var p = q(c[0], c[1]); ctx.beginPath(); ctx.arc(p[0], p[1], 1.5, ang + i * 1.3, ang + i * 1.3 + 3.6); ctx.stroke();
        });
      }
    } else {
      /* שיער חלק אסוף לאחור */
      ctx.save(); ctx.clip(circle(sk, 15.6));
      var hp = poly(Q([[10.5, 9.5], [14, 22], [-32, 22], [-32, -12], [-12, -4], [-7, 2], [1, 7.5]]));
      ctx.fillStyle = SK.hair; ctx.fill(hp);
      ctx.restore();
      if (!LITE) {
        ctx.save(); ctx.clip(hp); rim(ctx, circle(sk, 15.1)); ctx.restore();
        ctx.strokeStyle = SK.hairLine; ctx.lineWidth = 1;
        [[[9.6, 10.4], [2, 14.2], [-11, 10.8]], [[7.6, 8.8], [-1, 11.4], [-11.6, 9.4]]].forEach(function (L3) {
          var a = q(L3[0][0], L3[0][1]), c = q(L3[1][0], L3[1][1]), e = q(L3[2][0], L3[2][1]);
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]); ctx.stroke();
        });
      }
      if (tieAt) seg(ctx, q(-11.8, 11.6), q(-13.2, 8.6), SK.tie || SK.hair, 3.4);   /* גומייה בבסיס הקוקו */
    }
    if (FIG.beard) {
      /* זיפים עדינים בלחי ובלסת */
      ctx.fillStyle = rgba(SK.hair, 0.26);
      ctx.fill(blob(Q([[3.6, -1.2], [7.4, -3.2], [11.4, -4.4], [13.4, -9], [13.4, -13.6], [11.6, -14.6], [4, -13.6], [-2.6, -7.4], [-0.8, -4.2], [1.8, -2.2]])));
      /* קו לסת מוגדר */
      ctx.fillStyle = rgba(SK.hair, 0.78);
      ctx.fill(blob(Q([[-2.6, -7.2], [4, -13.6], [11.6, -14.9], [12.8, -12.6], [4.8, -11.6], [-0.4, -6.4]])));
      /* זקן צרפתי: שפם מחובר לזקן סנטר צפוף */
      ctx.fillStyle = SK.hair;
      ctx.fill(blob(Q([[10.6, -6.4], [11.8, -5], [13.8, -4.8], [15.8, -5.7], [15.6, -6.9], [13.6, -6.6], [11.8, -7.5], [11.7, -8.7], [14.2, -9.1],
        [15.2, -10.6], [14.8, -12.8], [13.1, -15.1], [10.4, -15.6], [8.6, -14], [9.4, -10.2]])));
    }
    /* אוזן, עין, גבה, פה */
    var ear = q(-2.5, -1.5);
    ctx.beginPath(); ctx.ellipse(ear[0], ear[1], 4.6, 3, ang, 0, Math.PI * 2);
    ctx.fillStyle = SK.ear || '#C08B66'; ctx.fill(); ctx.strokeStyle = rgba(SK.line, 0.7); ctx.lineWidth = 0.8; ctx.stroke();
    if (!LITE) { ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(ear[0], ear[1], 2.4, 1.4, ang, 0.4, 2.6); ctx.stroke(); }
    var eye = q(10.2, 1.2); ctx.fillStyle = SK.line; ctx.beginPath(); ctx.arc(eye[0], eye[1], 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SK.hair;
    ctx.fill(FIG.beard ? blob(Q([[7.2, 3.6], [11, 4.4], [14, 4.3], [13.8, 5.7], [10.6, 6], [7.6, 5.3]]))
                       : blob(Q([[7.8, 4], [11.2, 4.7], [13.8, 4.4], [13.6, 5.3], [10.8, 5.7], [8, 5.1]])));
    seg(ctx, q(12.6, -7.7), q(14.4, -7.6), SK.lip || '#7A4A3A', FIG.beard ? 1.1 : 1.6);
    if (FIG.hair === 'pony') seg(ctx, q(10, 2.2), q(12.6, 2.9), SK.line, 0.9);   /* ריסים */
  }
  function circle(c, r) { var p = new Path2D(); p.arc(c[0], c[1], r, 0, Math.PI * 2); return p; }
  function seg(ctx, a, c, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }

  /* קעקועים (הגבר): חרב עם נחש לאורך האמה החיצונית השמאלית — היד
     הקרובה במבט צד — וסימן כהה קטן על הזרוע הפנימית הימנית */
  function tattooForearm(ctx, A) {
    if (LITE || !FIG.tattoo) return;
    var P = A.fa;
    function pt(t, w) { return at(P, t, w); }
    function ln(a, c, w) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = SK.ink; ctx.fillStyle = SK.ink; ctx.lineCap = 'round';
    ln(pt(0.2, 0), pt(0.64, 0), 0.9);
    ln(pt(0.64, -2.3), pt(0.64, 2.3), 1.1);
    ln(pt(0.64, 0), pt(0.74, 0), 1.4);
    var pm = pt(0.775, 0); ctx.beginPath(); ctx.arc(pm[0], pm[1], 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 0.75; ctx.beginPath();
    for (var i = 0; i <= 18; i++) { var t = 0.24 + 0.36 * i / 18, p = pt(t, 1.5 * Math.sin(i / 18 * Math.PI * 3)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.stroke();
    var hd = pt(0.6, 0); ctx.beginPath(); ctx.arc(hd[0], hd[1], 0.75, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function tattooInner(ctx, A, far) {
    if (LITE || !FIG.tattoo) return;
    var P = A.ua;
    ctx.save(); ctx.globalAlpha = far ? 0.55 : 0.75; ctx.strokeStyle = SK.ink; ctx.lineCap = 'round'; ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (var i = 0; i <= 14; i++) { var t = 0.48 + 0.3 * i / 14, p = at(P, t, -1.2 + 1.3 * Math.sin(i / 14 * Math.PI * 2.5)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.stroke();
    var c = at(P, 0.46, -1.4); ctx.beginPath(); ctx.arc(c[0], c[1], 1.1, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  /* בגד כהה מקבל קו בהיר דק (ראו rim) */
  function isDark(hex) { var n = parseInt(hex.slice(1), 16); return ((n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) < 90; }

  function bodySide(ctx, b, mus) {
    var tv = unit([b.sh[0] - b.hip[0], b.sh[1] - b.hip[1]]), tn = [-tv[1], tv[0]];
    var T = frameOf(b.hip, tv, L.torso, tn, KT.torso);
    var far = sideLeg(b.hip2, b.knee2, b.ank2, b.toe2, tn), near = sideLeg(b.hip, b.knee1, b.ank1, b.toe1, tn);
    var farA = sideArm(b.sh2, b.elb2, b.wr2, tn, b.hand2), nearA = sideArm(b.sh, b.elb1, b.wr1, tn, b.hand1);

    var leg = FIG.legs === 'leggings';
    drawLeg(ctx, far, SK.skinFar, SK.shoeFar);
    group(ctx, [[outline(far.th, { t0: 0.04, t1: leg ? 1.04 : 0.45, g: leg ? 0.4 : 1, capA: false, capB: leg }), SK.shortsFar]]
      .concat(leg ? [[outline(far.sh, { t0: -0.04, t1: 0.9, g: 0.4, capA: false, capB: false }), SK.shortsFar]] : []));
    drawArm(ctx, farA, SK.skinFar, SK.shirtFar); tattooInner(ctx, farA, true);

    group(ctx, [[outline(T), SK.skin]]); shade(ctx, T, null, 0.2);
    var shirt = { t0: FIG.top[0], t1: FIG.top[1], g: 0.9, capA: false, capB: false };
    group(ctx, [[outline(T, shirt), SK.shirt]]); shade(ctx, T, shirt, 0.15);
    if (isDark(SK.shirt)) rim(ctx, outline(T, shirt), true);

    drawLeg(ctx, near, SK.skin, SK.shoe);
    var shT = { t0: -0.19, t1: leg ? 0.14 : 0.18, g: leg ? 0.6 : 1.1, capB: false },
        shL = { t0: -0.05, t1: leg ? 1.04 : 0.45, g: leg ? 0.4 : 1, capB: leg }, shS = { t0: -0.04, t1: 0.9, g: 0.4, capA: false, capB: false };
    group(ctx, [[outline(T, shT), SK.shorts], [outline(near.th, shL), SK.shorts]].concat(leg ? [[outline(near.sh, shS), SK.shorts]] : []));
    shade(ctx, near.th, shL, 0.2); if (leg) shade(ctx, near.sh, shS, 0.2);
    rim(ctx, outline(near.th, shL)); if (leg) rim(ctx, outline(near.sh, shS));

    var A = function (i) { return i === 0 ? 0.88 : 0.48; };
    mus.forEach(function (k, i) {
      if (k === 'quads') paint(ctx, lens(near.th, 1, 0.12, 0.92, 0.55), A(i));
      else if (k === 'hams') paint(ctx, lens(near.th, -1, 0.1, 0.9, 0.55), A(i));
      else if (k === 'glutes') paint(ctx, lens(T, -1, -0.17, 0.24, 0.32), A(i));
      else if (k === 'calves') paint(ctx, lens(near.sh, -1, 0.06, 0.64, 0.6), A(i));
      else if (k === 'chest') paint(ctx, lens(T, 1, 0.58, 0.95, 0.36), A(i));
      else if (k === 'core') paint(ctx, lens(T, 1, 0.04, 0.58, 0.28), A(i));
      else if (k === 'back') paint(ctx, lens(T, -1, 0.3, 0.98, 0.34), A(i));
    });

    headSide(ctx, b.head, b.sh);
    drawArm(ctx, nearA, SK.skin, SK.shirt); tattooForearm(ctx, nearA);
    mus.forEach(function (k, i) {
      if (k === 'shoulders') paint(ctx, lens(nearA.ua, 0, -0.02, 0.42, 0.9), A(i));
      else if (k === 'biceps') paint(ctx, lens(nearA.ua, 1, 0.2, 0.92, 0.55), A(i));
      else if (k === 'triceps') paint(ctx, lens(nearA.ua, -1, 0.12, 0.92, 0.55), A(i));
      else if (k === 'forearms') paint(ctx, lens(nearA.fa, 1, 0.06, 0.72, 0.5), A(i));
    });
  }

  /* ---------- מלפנים ---------- */
  function bodyFrontDraw(ctx, b, mus) {
    var tv = unit([b.sc[0] - b.hc[0], b.sc[1] - b.hc[1]]), n = [-tv[1], tv[0]], nn = [-n[0], -n[1]];
    var T = frameOf(b.hc, tv, L.torso, n, KT.ftorso);
    function leg(h, k, a, out) {
      return { th: part(h, k, KT.fthigh, out), sh: part(k, a, KT.fshin, out),
               shoe: part([a[0] - out[0] * 4.5, a[1] - out[1] * 4.5], [a[0] + out[0] * 4.5, a[1] + out[1] * 4.5], KT.fshoe, [k[0] - a[0], k[1] - a[1]]) };
    }
    function arm(s, e, w, out) {
      var fa = part(e, w, KT.farm, out);
      return { ua: part(s, e, KT.fuarm, out), fa: fa, hd: part([w[0] - fa.v[0], w[1] - fa.v[1]], [w[0] + fa.v[0] * 9, w[1] + fa.v[1] * 9], KT.hand, out) };
    }
    var LR = leg(b.hip, b.knee1, b.ank1, n), LL = leg(b.hip2, b.knee2, b.ank2, nn);
    var AR = arm(b.sh, b.elb1, b.wr1, n), AL = arm(b.sh2, b.elb2, b.wr2, nn);

    drawLeg(ctx, LL, SK.skin, SK.shoe); drawLeg(ctx, LR, SK.skin, SK.shoe);
    group(ctx, [[outline(T), SK.skin]]);
    var leg = FIG.legs === 'leggings';
    var shirt = { t0: FIG.top[0] + 0.02, t1: 1.0, g: 0.9, capA: false, capB: false };
    group(ctx, [[outline(T, shirt), SK.shirt]]);
    if (isDark(SK.shirt)) rim(ctx, outline(T, shirt), true);
    /* קו צוואר: גופייה — מחשוף עגול; טופ ספורט — רחב ונמוך */
    var nc = at(T, 1.0, 0), fem = FIG.hair === 'pony'; ctx.beginPath(); ctx.ellipse(nc[0], nc[1], fem ? 11 : 8.5, fem ? 7.5 : 5.5, Math.atan2(n[1], n[0]), 0, Math.PI);
    ctx.fillStyle = SK.skin; ctx.fill(); ctx.strokeStyle = SK.line; ctx.lineWidth = 1.2; ctx.stroke();
    var shT = { t0: -0.2, t1: leg ? 0.15 : 0.2, g: leg ? 0.6 : 1.1, capB: false },
        shL = { t0: -0.02, t1: leg ? 1.04 : 0.42, g: leg ? 0.4 : 1, capB: leg }, shS = { t0: -0.04, t1: 0.9, g: 0.4, capA: false, capB: false };
    group(ctx, [[outline(T, shT), SK.shorts], [outline(LR.th, shL), SK.shorts], [outline(LL.th, shL), SK.shorts]]
      .concat(leg ? [[outline(LR.sh, shS), SK.shorts], [outline(LL.sh, shS), SK.shorts]] : []));
    /* קו אמצע בין שתי הרגליים של המכנסיים */
    seg(ctx, at(T, 0.06, 0), at(T, -0.17, 0), SK.line, 1.2);
    /* בטן חשופה (טופ ספורט): קו אמצע וקווי אלכסון עדינים — בטן מעוצבת */
    if (FIG.top[0] > 0.3 && !LITE) {
      ctx.globalAlpha = 0.35;
      seg(ctx, at(T, 0.24, 0), at(T, 0.56, 0), SK.skinFar, 1.4);
      [-1, 1].forEach(function (sd) { seg(ctx, at(T, 0.2, 6.5 * sd), at(T, 0.4, 8.2 * sd), SK.skinFar, 1.2); });
      ctx.globalAlpha = 1;
    }

    var A = function (i) { return i === 0 ? 0.88 : 0.48; };
    function both(fn) { fn(LR, 1); fn(LL, -1); }
    function ell(c, rx, ry, al) { ctx.globalAlpha = al; ctx.fillStyle = MC; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, Math.atan2(n[1], n[0]), 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    mus.forEach(function (k, i) {
      var al = A(i);
      if (k === 'quads') both(function (Lg) { paint(ctx, lens(Lg.th, 0, 0.14, 0.9, 0.62), al); });
      else if (k === 'hams') both(function (Lg) { paint(ctx, lens(Lg.th, -1, 0.15, 0.85, 0.4), al * 0.7); });
      else if (k === 'calves') both(function (Lg) { paint(ctx, lens(Lg.sh, 1, 0.08, 0.56, 0.35), al); paint(ctx, lens(Lg.sh, -1, 0.08, 0.56, 0.35), al); });
      else if (k === 'glutes') { paint(ctx, lens(T, 1, -0.16, 0.2, 0.22), al); paint(ctx, lens(T, -1, -0.16, 0.2, 0.22), al); }
      else if (k === 'chest') { ell(at(T, 0.8, 9.5), 8.5, 6.2, al); ell(at(T, 0.8, -9.5), 8.5, 6.2, al); }
      else if (k === 'core') ell(at(T, 0.36, 0), 6.5, 16, al);
      else if (k === 'back') { paint(ctx, lens(T, 1, 0.45, 0.92, 0.22), al); paint(ctx, lens(T, -1, 0.45, 0.92, 0.22), al); }
    });

    var neck = part(at(T, 1.0, 0), b.head, [[0, 6.5, 6.5], [0.45, 5.6, 5.6], [1, 5.6, 5.6]], n);
    headFront(ctx, b.head, tv, n, neck);
    drawArm(ctx, AL, SK.skin, SK.shirt); drawArm(ctx, AR, SK.skin, SK.shirt);
    tattooForearm(ctx, AR); tattooInner(ctx, AL, false);
    mus.forEach(function (k, i) {
      var al = A(i);
      [AR, AL].forEach(function (Ar) {
        if (k === 'shoulders') paint(ctx, lens(Ar.ua, 0, -0.02, 0.42, 0.9), al);
        else if (k === 'biceps') paint(ctx, lens(Ar.ua, 0, 0.24, 0.9, 0.5), al);
        else if (k === 'triceps') paint(ctx, lens(Ar.ua, 1, 0.15, 0.9, 0.45), al);
      });
    });
  }
  function headFront(ctx, H, hv, n, neck) {
    function q(x, y) { return [H[0] + n[0] * x + hv[0] * y, H[1] + n[1] * x + hv[1] * y]; }
    function Q(a) { return a.map(function (p) { return q(p[0], p[1]); }); }
    var ang = Math.atan2(n[1], n[0]);
    /* קוקו מאחורי הראש — מציץ ליד הצוואר ומתנדנד לצדדים */
    if (FIG.hair === 'pony') ponytail(ctx, q(0, 11), [-hv[0] * 0.15 + n[0] * 0.25, -hv[1] * 0.15 + n[1] * 0.25], hv, 0.3);
    [-1, 1].forEach(function (sd) { var e = q(12.6 * sd, -1); ctx.beginPath(); ctx.ellipse(e[0], e[1], 2.8, 4.4, ang, 0, Math.PI * 2);
      ctx.fillStyle = SK.ear || '#C08B66'; ctx.fill(); ctx.strokeStyle = SK.line; ctx.lineWidth = 1.1; ctx.stroke(); });
    var hd = new Path2D(), pts = [];
    for (var i = 0; i < 28; i++) {
      var a = i / 28 * Math.PI * 2, x = Math.cos(a) * 12.6, y = Math.sin(a) * 15;
      if (y < 0) x *= 1 - 0.28 * Math.pow(-y / 15, 2);   /* לסת צרה מהמצח */
      pts.push(q(x, y + 0.5));
    }
    hd.moveTo(pts[0][0], pts[0][1]); pts.forEach(function (p) { hd.lineTo(p[0], p[1]); }); hd.closePath();
    group(ctx, [[outline(neck), SK.skin]]); shade(ctx, neck, null, 0.6);
    group(ctx, [[hd, SK.skin]]);
    ctx.save(); ctx.clip(hd);
    if (FIG.hair === 'fade') {
      /* פייד: הצדדים קצרים ושקופים למחצה, הנפח למעלה */
      ctx.fillStyle = rgba(SK.hair, 0.5);
      ctx.fill(poly(Q([[-20, -1], [-12.4, -1], [-10.6, 7.6], [0, 9.6], [10.6, 7.6], [12.4, -1], [20, -1], [20, 30], [-20, 30]])));
      ctx.fillStyle = SK.hair; ctx.fill(poly(Q([[-11, 8.4], [-6, 9.4], [0, 8.6], [6, 9.4], [11, 8.4], [11.6, 30], [-11.6, 30]])));
    } else {
      ctx.fillStyle = SK.hair;
      ctx.fill(poly(Q([[-20, -14], [-12.4, -9], [-11.4, 3], [-4, 8.6], [4, 8.6], [11.4, 3], [12.4, -9], [20, -14], [20, 30], [-20, 30]])));
    }
    if (FIG.beard) {
      ctx.fillStyle = rgba(SK.hair, 0.26);   /* זיפים בלחיים */
      ctx.fill(poly(Q([[-12.6, -1], [-12.8, -6], [-8.5, -13], [0, -15.8], [8.5, -13], [12.8, -6], [12.6, -1], [9, -5], [4, -6.3], [-4, -6.3], [-9, -5]])));
      ctx.fillStyle = rgba(SK.hair, 0.75);   /* קו לסת */
      ctx.fill(poly(Q([[-11.6, -7.6], [-8, -13.4], [0, -16], [8, -13.4], [11.6, -7.6], [7.4, -11.6], [0, -13.4], [-7.4, -11.6]])));
      ctx.fillStyle = SK.hair;   /* זקן צרפתי: שפם וזקן סנטר */
      ctx.fill(blob(Q([[-5.4, -5.2], [0, -4.8], [5.4, -5.2], [6, -7.2], [4.6, -11.6], [2.6, -15.4], [0, -16.4], [-2.6, -15.4], [-4.6, -11.6], [-6, -7.2]])));
    }
    ctx.restore();
    if (FIG.hair === 'fade') {
      var cl = [];
      for (var th = 20; th <= 160; th += 14) { var r = th * Math.PI / 180; cl.push([circle(q(Math.cos(r) * 11.8, Math.sin(r) * 13.4 + 3.4), th < 30 || th > 150 ? 3.1 : 3.9), SK.hair]); }
      cl.push([circle(q(-2.6, 9), 2.7), SK.hair], [circle(q(2.8, 8.6), 2.7), SK.hair]);
      cl.forEach(function (c) { rim(ctx, c[0]); });
      group(ctx, cl);
      ctx.fillStyle = SK.hair; ctx.fill(blob(Q([[-10.6, 10], [-8, 14.6], [0, 16.4], [8, 14.6], [10.6, 10], [0, 9.6]])));
    }
    if (FIG.hair === 'pony') { var tp = q(0, 14.2); group(ctx, [[circle(tp, 4.2), SK.hair]]); seg(ctx, q(-2.8, 12.4), q(2.8, 12.4), SK.tie || SK.hair, 2.2); }
    [-1, 1].forEach(function (sd) {
      var e = q(4.8 * sd, 0.5); ctx.fillStyle = SK.line; ctx.beginPath(); ctx.arc(e[0], e[1], 1.4, 0, Math.PI * 2); ctx.fill();
      seg(ctx, q(2.4 * sd, 3.9), q(7.6 * sd, 4.3), SK.hair, FIG.beard ? 2.1 : 1.6);
    });
    seg(ctx, q(0, -1.5), q(0.9, -5.2), rgba('#000000', 0.22), 1.2);
    if (FIG.beard) seg(ctx, q(-2.4, -7.6), q(2.4, -7.6), SK.lip || '#7A4A3A', 1.1);
    else seg(ctx, q(-2.8, -8.8), q(2.8, -8.8), SK.lip || '#A8463E', 1.6);
  }

  /* ---------- לולאה אחת לכל הקנבסים ---------- */
  var LIVE = [], RAF = 0, T0 = performance.now();
  /* הדמות המאוירת כבדה פי ~9 מדמות המקלות (נמדד בנובמבר 2026: 2.7ms
     לדמות בטלפון חלש). בספרייה רואים כמה בבת אחת — אז כשיותר משתיים
     גלויות מציירים 30 פעם בשנייה ולא 60. בלולאה של הדמיה ההבדל לא נראה,
     והגלילה נשארת חלקה. חלון של תרגיל אחד נשאר ב-60. */
  var LAST = 0;
  function tick(now) {
    LIVE = LIVE.filter(function (x) { return x.cv.isConnected; });
    RAF = LIVE.length ? requestAnimationFrame(tick) : 0;
    var vis = LIVE.filter(function (x) { return x.vis; });
    if (vis.length > 2 && now - LAST < 30) return;
    LAST = now;
    vis.forEach(function (x) { draw(x.cv, x.s, ((now - T0) / x.s.dur) % 1, false, x.lite); });
  }
  var IO = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(function (ents) {
    ents.forEach(function (en) { LIVE.forEach(function (x) { if (x.cv === en.target) x.vis = en.isIntersecting; }); });
  }) : null;

  function mount(cv, name, opt) {
    opt = opt || {};
    var c = opt.cls || classify(name, opt.m, opt.e); if (!c) return false;
    var s = build(c); if (!s) return false;
    /* דמות קבועה לקנבס הזה (חלון ההתאמה האישית מציג גבר ואישה זה ליד זה) */
    if (opt.fig && FIGS[opt.fig]) s = Object.assign({}, s, { fig: opt.fig });
    var dpr = Math.min(2, window.devicePixelRatio || 1), cssW = cv.clientWidth || +cv.getAttribute('width') || 300, cssH = cv.clientHeight || +cv.getAttribute('height') || cssW;
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    /* בתוך רשת הספרייה — ציור קל (LITE); חלון של תרגיל אחד — מלא */
    var item = { cv: cv, s: s, vis: !IO, lite: !!(cv.closest && cv.closest('[data-animgrid]')) };
    LIVE = LIVE.filter(function (x) { return x.cv !== cv; }); LIVE.push(item);
    if (IO) IO.observe(cv);
    draw(cv, s, 0.25, false, item.lite);
    if (!RAF) RAF = requestAnimationFrame(tick);
    return true;
  }
  /* כל הקנבסים בתוך root שמסומנים data-anim="שם התרגיל" */
  function mountAll(root) {
    (root || document).querySelectorAll('canvas[data-anim]').forEach(function (cv) {
      if (cv.__animOn) return; cv.__animOn = 1; mount(cv, cv.getAttribute('data-anim'));
    });
  }
  function has(name) { return !!classify(name); }
  /* שם התנועה שמופיע מתחת לשם התרגיל. וריאציה עם שם משלה (L-sit, ישיבה
     בסקוואט) גוברת, ולחיצת חזה במכונה — שמצוירת בישיבה כמו לחיצת
     כתפיים — נקראת לחיצת חזה */
  function heOf(c) {
    if (!c || !P[c.p]) return '';
    if (c.alt === 'chestpress') return 'לחיצת חזה';
    return (P[c.p].hev && c.v && P[c.p].hev[c.v]) || P[c.p].he;
  }
  function label(name) { return heOf(classify(name)); }

  /* ---------- חלון הדמיה — משותף למאמן ולמתאמן ----------
     עצמאי ולא דרך openModal: בדף המתאמן אין openModal, ובאפליקציה
     המאמן אפשר לפתוח אותו מעל חלון אחר (חלון הסרטון). */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var EQ_HE = { bar: 'מוט', db: 'משקולות', kb: 'קטלבל', cable: 'כבל', band: 'גומייה', machine: 'מכונה', smith: 'סמית׳',
                trx: 'רצועות', ball: 'כדור', bw: 'משקל גוף', water: 'מים', bench: 'ספסל', bike: 'מכשיר', other: '', bag: 'שק', mitts: 'פאדים', rope: 'חבל' };
  /* ההסבר מתחת להדמיה. שם שהמאמן הקליד ביד ("פשיטת מרפק בפולי עליון עם
     חבל") אינו בספרייה, וקודם נשאר בלי הסבר. עכשיו נלקח ההסבר של התרגיל
     הקרוב בספרייה — רק אם הוא מקבל בדיוק אותה תנועה, ורוב המילים שלו
     מופיעות בשם */
  function words(n) {
    return String(n || '').replace(/[()\/—\-–,.:+]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1; })
      .map(function (w) { return w.length > 3 ? w.replace(/^[בהול]/, '') : w; });   /* "במשקולות" = "משקולות" */
  }
  var EQW = /מוט|משקול|כבל|גומי|מכונ|קטלבל|סמית|פולי|כרית|רצועות/;
  function libNear(name) {
    var e = libEntry(name); if (e) return e;
    var X = window.EBEx, c = classify(name); if (!X || !X.ALL || !c) return null;
    var W = words(name), best = null, bs = 0;
    X.ALL.forEach(function (x) {
      if (!x.note) return;
      var cx = classify(x.n, x.m, x.e); if (!cx || cx.p !== c.p || (cx.v || '') !== (c.v || '') || (cx.alt || '') !== (c.alt || '')) return;
      if (c.e !== 'bw' && cx.e !== c.e) return;   /* "עם משקולות" לא יקבל הסבר של גומייה */
      var xw = words(x.n);
      /* שם בלי ציוד ("לחיצת כתפיים בישיבה") לא יקבל הסבר שמדבר על מוט או מכונה */
      if (c.e === 'bw' && x.e !== 'bw' && (EQW.test(x.note) || xw.some(function (w) { return EQW.test(w) && W.indexOf(w) < 0; }))) return;
      var hit = xw.filter(function (w) { return W.indexOf(w) > -1; }).length;
      var sc = hit / xw.length + hit * 0.01;
      if (hit >= Math.min(2, xw.length) && sc > bs) { bs = sc; best = x; }
    });
    return bs >= 0.75 ? best : null;
  }
  /* ואם אין תרגיל קרוב — הסבר כללי של התנועה עצמה, בלי ציוד ובלי וריאציה */
  var DEF_NOTE = {
    squat: 'עומק עד מקביל לפחות, ברכיים בקו הבהונות, גב זקוף', deadlift: 'גב ניטרלי, המשקל צמוד לרגליים, דוחפים את הרצפה',
    hinge: 'אגן אחורה, ברכיים רכות, גב ניטרלי עד מתיחה בהמסטרינג', lunge: 'צעד ארוך ויציב, הברך הקדמית בקו כף הרגל',
    bulgarian: 'הרגל האחורית רק מייצבת, המשקל על הרגל הקדמית', stepup: 'כל כף הרגל על הספסל, עולים מהרגל העליונה',
    legpress: 'לא לנעול את הברכיים בסוף, הגב צמוד', legext: 'עצירה כשהרגל ישרה, ירידה איטית', legcurl: 'הירכיים לא זזות, ירידה איטית',
    calf: 'טווח מלא, עצירה למטה ולמעלה', hipthrust: 'סנטר לחזה, דוחפים דרך העקבים, סחיטה בשיא',
    bridge: 'דוחפים דרך העקבים, סוחטים את העכוז בלי לקמר את הגב', press: 'שכמות צמודות לספסל, מרפקים ב-45 מעלות',
    fly: 'מרפקים כפופים קלות וקבועים, הידיים נפגשות מול החזה', pushup: 'ליבה אסופה, גוף בקו ישר',
    dip: 'כתפיים רחוק מהאוזניים, יורדים עד 90 מעלות במרפק', ohp: 'ליבה אסופה, בלי קשת בגב',
    fraise: 'משקל קל, עולים עד גובה הכתף בלי תנופה', raise: 'עד גובה הכתף, בלי תנופה', reardelt: 'גו מוטה, המרפקים מובילים לצדדים',
    facepull: 'משיכה לגובה העיניים, מרפקים גבוהים', row: 'גב ישר, משיכה לכיוון הטבור', seatedrow: 'גו זקוף ויציב, משיכה לבטן',
    pulldown: 'חזה למעלה, משיכה לחזה העליון', pullup: 'חזה למעלה, לא למשוך רק עם הידיים, טווח מלא',
    straightpull: 'ידיים ישרות, משיכה מהגב עד הירכיים', pullover: 'ידיים כמעט ישרות, התנועה מהכתף',
    curl: 'מרפקים צמודים לגוף, בלי להניף עם הגב', pushdown: 'מרפקים צמודים לגוף, יישור מלא', ohext: 'מרפקים קבועים ליד הראש, יישור מלא',
    kickback: 'הזרוע צמודה לגוף, רק האמה זזה', skull: 'מרפקים קבועים, רק האמה זזה', crunch: 'עולים מהבטן, לא מושכים בצוואר',
    legraise: 'גב תחתון צמוד לרצפה, בלי תנופה', hangraise: 'בלי תנופה, האגן מתגלגל למעלה', dipraise: 'כתפיים למטה, בלי תנופה',
    plank: 'גוף בקו ישר, עכוז אסוף', fsideplank: 'מרפק מתחת לכתף, גוף בקו ישר', twist: 'הסיבוב מהגו, הגב ישר',
    woodchop: 'הסיבוב מהאגן והכתפיים, ידיים ישרות', superman: 'עולים לאט, הצוואר בהמשך הגב',
    run: 'קצב שאפשר להחזיק, נחיתה מתחת לאגן', walk: 'גו זקוף, קצב קבוע', rower: 'רגליים, גו, ידיים, וחזרה בסדר הפוך',
    bike: 'מושב בגובה שבו הברך כמעט ישרה בתחתית', circles: 'תנועה איטית ומלאה בכל מפרק, בלי כאב',
    stretchham: 'מתיחה עד תחושת משיכה ולא כאב, נשימה איטית', nordic: 'גוף ישר מהברך לראש, ירידה איטית',
    sidelying: 'האגן לא מתגלגל אחורה, תנועה מבוקרת', fpullapart: 'ידיים ישרות, פותחים עד שהגומייה נוגעת בחזה',
    kickbackleg: 'הגב לא מתקמר, הרגל נדחפת אחורה מהעכוז', jumpsquat: 'נחיתה רכה, הברכיים לא קורסות פנימה',
    swing: 'הדחיפה מהאגן, לא מהידיים', hip9090: 'ישיבה זקופה, תנועה איטית', fsidelunge: 'אגן אחורה, הרגל השנייה ישרה',
    burpee: 'חזה לרצפה, קפיצה למעלה, קצב שאפשר לשמור', box: 'הידיים חוזרות לשמירה אחרי כל מכה',
    kick: 'רגל העמידה מסתובבת, חוזרים לעמידה מאוזנת', fsidelie: 'העקב מוביל, הבהונות לא פונות לתקרה', rollout: 'האגן נשאר בקו, הגב לא מתקמר', wristcurl: 'האמות נשענות, רק שורש כף היד זז'
  };
  function noteOf(name) {
    var e = libNear(name); if (e && e.note) return e.note;
    var c = classify(name); return c ? DEF_NOTE[c.p] || '' : '';
  }
  function open(name, opt) {
    opt = opt || {};
    var c = classify(name); if (!c) return false;
    close();
    var note = opt.note != null ? opt.note : noteOf(name);
    var ov = document.createElement('div');
    ov.id = 'ebAnimModal';
    ov.style.cssText = 'position:fixed;inset:0;z-index:300;background:rgba(10,7,5,.72);display:flex;align-items:center;justify-content:center;padding:14px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="width:min(430px,100%);max-height:92vh;overflow:auto;background:#241B14;'
      + 'border:1px solid #47372A;border-radius:18px;padding:14px 14px 16px;color:#F2E9DD;font-family:inherit;direction:rtl">'
      + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">'
      + '<div style="flex:1;min-width:0"><div style="font-weight:800;font-size:17px;line-height:1.3">' + esc(name) + '</div>'
      + '<div style="font-size:12px;color:#B8A898">' + esc(heOf(c)) + (EQ_HE[c.e] ? ' · ' + esc(EQ_HE[c.e]) : '') + '</div></div>'
      + '<button aria-label="סגירה" onclick="EBAnim.close()" style="width:34px;height:34px;border-radius:50%;border:1px solid #47372A;'
      + 'background:transparent;color:#F2E9DD;font-size:18px;cursor:pointer">×</button></div>'
      + '<canvas data-anim="' + esc(name) + '" style="width:100%;aspect-ratio:1/1;display:block;border-radius:12px;background:' + BG + '"></canvas>'
      + musLegend(musclesFor(c))
      + (note ? '<div style="font-size:13.5px;color:#C49A6C;margin-top:10px;line-height:1.55">' + esc(note) + '</div>' : '')
      + '<div style="font-size:11.5px;color:#9A8A7C;margin-top:8px;line-height:1.5">הדמיה כללית של התנועה. את הטכניקה המדויקת שלך — המשקל, הטווח והקצב — קובע המאמן.</div>'
      + '</div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.body.appendChild(ov);
    var cv = ov.querySelector('canvas'); cv.__animOn = 1;
    /* מיד ולא ב-requestAnimationFrame: בלשונית ברקע הוא לא רץ, והחלון
       נשאר ריק. mount מצייר פריים ראשון בעצמו, והלולאה ממשיכה כשנראים. */
    mount(cv, name);
    document.addEventListener('keydown', escKey);
    return true;
  }
  function musLegend(mus) {
    if (!mus.length) return '';
    return '<div style="display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin-top:10px;font-size:12.5px">'
      + '<span style="color:#B8A898">שרירים עובדים:</span>'
      + mus.map(function (k, i) {
          return '<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:10px;height:10px;border-radius:50%;background:' + MC
            + ';opacity:' + (i === 0 ? 1 : 0.5) + ';display:inline-block"></i>' + esc(MUS_NAME[k]) + (i === 0 ? ' <b style="font-weight:600;color:#B8A898">(עיקרי)</b>' : '') + '</span>';
        }).join('') + '</div>';
  }
  function escKey(e) { if (e.key === 'Escape') { if (document.getElementById('ebAnimModal')) close(); else closeLibrary(); } }
  function close() {
    var m = document.getElementById('ebAnimModal'); if (m) m.remove();
    document.removeEventListener('keydown', escKey);
  }

  /* ---------- ספריית ההדמיות ----------
     אותו תוכן בשני מקומות: מסך באפליקציית המאמן, וחלון בדף המתאמן.
     כל מיכל מסומן data-animlib; החיפוש מחליף רק את הרשת (כדי לא לאבד
     את המיקוד בשדה), ובחירת שריר מחליפה גם את הכפתורים. */
  var LQ = '', LM = 'all', LLIM = 48;
  function libItems() {
    var X = window.EBEx; if (!X) return [];
    var q = LQ.trim();
    return X.ALL.filter(function (x) {
      var c = classify(x.n, x.m, x.e); if (!c) return false;
      if (LM !== 'all' && x.m !== LM && musclesFor(c).indexOf(LM) < 0) return false;
      if (q && x.n.indexOf(q) < 0 && ((P[c.p] || {}).he || '').indexOf(q) < 0) return false;
      return true;
    });
  }
  function libGrid() {
    var items = libItems(), shown = items.slice(0, LLIM);
    var h = '<div style="font-size:12.5px;color:var(--mut,#9A8A7C);margin:4px 0 10px">' + items.length + ' תרגילים</div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px">';
    shown.forEach(function (x) {
      var c = classify(x.n, x.m, x.e), mus = musclesFor(c);
      h += '<button onclick="EBAnim.open(this.dataset.n)" data-n="' + esc(x.n) + '" style="text-align:right;cursor:pointer;'
        + 'background:var(--card,#2A2019);border:1px solid var(--line,#47372A);border-radius:12px;padding:8px;color:inherit;font:inherit">'
        + '<canvas data-anim="' + esc(x.n) + '" style="width:100%;aspect-ratio:1/1;display:block;border-radius:9px;background:' + BG + '"></canvas>'
        + '<div style="font-weight:700;font-size:13px;line-height:1.3;margin-top:7px">' + esc(x.n) + '</div>'
        + '<div style="font-size:11.5px;color:var(--mut,#9A8A7C)">' + esc(heOf(c)) + (EQ_HE[c.e] ? ' · ' + esc(EQ_HE[c.e]) : '') + '</div>'
        + (mus.length ? '<div style="font-size:11.5px;color:' + MC + ';margin-top:2px">' + mus.slice(0, 2).map(function (k) { return esc(MUS_NAME[k]); }).join(' · ') + '</div>' : '')
        + '</button>';
    });
    h += '</div>';
    if (items.length > shown.length) h += '<button class="btn ghost" style="width:100%;margin-top:12px;padding:11px;border-radius:10px;cursor:pointer;'
      + 'background:transparent;border:1px solid var(--line,#47372A);color:inherit;font:inherit" onclick="EBAnim.more()">הצג עוד (' + (items.length - shown.length) + ')</button>';
    return h;
  }
  function chips() {
    var X = window.EBEx, h = chip('all', 'הכול');
    Object.keys(MUS_HE).forEach(function (k) { h += chip(k, MUS_HE[k]); });
    if (X) ['full', 'cardio', 'mob', 'flex', 'box', 'power', 'surf'].forEach(function (k) { if (X.MUSCLES[k]) h += chip(k, X.MUSCLES[k]); });
    return h;
  }
  /* בחירת דמות בספרייה — גבר או אישה. הקנבסים מצוירים מחדש בכל פריים
     עם הדמות הנוכחית, אז מספיק לשנות ברירת מחדל */
  function figBtns() {
    return [['m', '🧔 גבר'], ['f', '👩 אישה']].map(function (x) {
      var on = FIG_DEF === x[0];
      return '<button onclick="EBAnim.libFig(\'' + x[0] + '\')" style="font:inherit;font-size:13px;padding:6px 14px;border-radius:20px;cursor:pointer;'
        + 'border:1px solid ' + (on ? 'var(--or,#C49A6C)' : 'var(--line,#47372A)') + ';background:' + (on ? 'var(--or,#C49A6C)' : 'transparent') + ';color:' + (on ? '#221A12' : 'inherit') + '">' + x[1] + '</button>';
    }).join('');
  }
  function libFig(g) {
    if (FIGS[g]) FIG_DEF = g;
    /* בדף המתאמן הבחירה בספרייה נזכרת גם לפעם הבאה (EBTheme.figure ב-t.html) */
    if (FIGS[g] && window.EBTheme && EBTheme.figure && EBTheme.figure.remember) EBTheme.figure.remember(g);
    document.querySelectorAll('[data-animfig]').forEach(function (b) { b.innerHTML = figBtns(); });
    document.querySelectorAll('canvas[data-anim]').forEach(function (cv) { var it = LIVE.filter(function (x) { return x.cv === cv; })[0]; if (it) draw(cv, it.s, 0.25, false, it.lite); });
  }
  function libInner() {
    return '<div data-animfig style="display:flex;gap:8px;margin-bottom:10px">' + figBtns() + '</div>'
      + '<input id="anim_q" placeholder="חיפוש לפי שם תרגיל או תנועה" value="' + esc(LQ) + '" oninput="EBAnim.search(this.value)" '
      + 'style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:11px 12px;border-radius:10px;border:1px solid var(--line,#47372A);'
      + 'background:var(--ink,#1C150F);color:inherit;font:inherit;font-size:14px">'
      + '<div data-animchips style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">' + chips() + '</div>'
      + '<div data-animgrid>' + libGrid() + '</div>';
  }
  function libView() {
    var X = window.EBEx; if (!X) return '<div class="empty">ספריית התרגילים לא נטענה.</div>';
    return '<div class="head"><div><h1>ספריית הדמיות</h1>'
      + '<p class="muted">דמות שמבצעת את התנועה, לכל ' + X.ALL.length + ' התרגילים, והשרירים שעובדים מסומנים עליה. '
      + 'המתאמן רואה אותה בכפתור "▶ הדמיה" מתחת לתרגיל ובספריית ההדמיות שלו — אלא אם העלית סרטון משלך, ואז הוא רואה את הסרטון.</p></div></div>'
      + clipsCard()
      + '<div class="card" data-animlib>' + libInner() + '</div>';
  }

  /* ---------- הסרטונים שלי · טיוטה ----------
     סרטוני המאמן עם ההדמיה וההסבר על גביהם, לפני שמחליטים לפרסם.
     הרשימה יושבת בקובץ משלה באחסון (clips/index.json בדלי programs — דלי
     הסרטונים מקבל רק וידאו) ולא
     בהגדרות: ההגדרות נשמרות כגוש אחד, וחלון ישן של האפליקציה שפתוח
     במכשיר אחר דרס אותן פעמיים עם רשימה ישנה. את הקובץ הזה כותבים רק
     כשמוסיפים או מוחקים סרטון. trainee_videos מחזיר למתאמן רק את
     exVideos, כך שהמתאמן לא רואה אותם בשום מסך עד שהם עוברים לשם. */
  var CLIPS = null, clipsBusy = false;
  /* שם הקובץ כולל מפתח אקראי ששמור בהגדרות המאמן: הדלי ציבורי, ובלי
     המפתח אי אפשר לנחש את הנתיב ולראות את רשימת הטיוטות */
  function clipsKey() {
    var st = window.S && window.S.settings; if (!st) return null;
    if (!st.clipsKey) {
      var a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (v, i) { a[i] = Math.random() * 256; });
      st.clipsKey = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      if (typeof save === 'function') save();
    }
    return st.clipsKey;
  }
  function clipsPath() {
    var k = clipsKey();
    return window.EBSync && EBSync.user() && k ? EBSync.user().id + '/clips/index-' + k + '.json' : null;
  }
  function legacyPath() { return EBSync.user().id + '/clips/index.json'; }
  async function readJson(path) {
    var su = await EBSync.client().storage.from('programs').createSignedUrl(path, 60);
    if (su.error) return null;
    var res = await fetch(su.data.signedUrl + '&t=' + Date.now(), { cache: 'no-store' });
    return res.ok ? JSON.parse(await res.text()) : null;
  }
  function clips() {
    if (CLIPS) return CLIPS;
    var st = (window.S && window.S.settings) || {}; return st.coachClips || [];
  }
  async function clipsLoad() {
    var path = clipsPath(); if (!path || clipsBusy) return;
    clipsBusy = true;
    try {
      /* קישור חתום עם no-store: download() רגיל החזיר עותק ישן מהמטמון
         של הדפדפן, ואז הוספה חדשה נכתבה מעל רשימה ישנה */
      var list = await readJson(path);
      if (list) CLIPS = list;
      else {
        /* אין עדיין קובץ במפתח הזה: מעבירים אליו מהקובץ הישן (בלי מפתח)
           או מההגדרות, פעם אחת, ומוחקים את הישן */
        var old = await readJson(legacyPath());
        var st = (window.S && window.S.settings) || {};
        var from = old || (st.coachClips && st.coachClips.length ? st.coachClips.slice() : null);
        if (from) {
          await clipsSave(from);
          if (old) await EBSync.client().storage.from('programs').remove([legacyPath()]);
        }
      }
    } catch (e) {} finally { clipsBusy = false; }
    var box = document.querySelector('[data-animclips]');
    if (box) box.innerHTML = clipsInner();
  }
  async function clipsSave(list) {
    var path = clipsPath(); if (!path) throw new Error('not signed in');
    var blob = new Blob([JSON.stringify(list)], { type: 'text/plain' });
    var r = await EBSync.client().storage.from('programs').upload(path, blob, { upsert: true, contentType: 'text/plain', cacheControl: '0' });
    if (r.error) throw r.error;
    CLIPS = list;
    return list.length;
  }
  /* ---------- פרסום למתאמנים ----------
     סרטון טיוטה עובר למתאמן דרך exVideos — אותו מנגנון כמו "סרטון כללי":
     כל מתאמן שיש לו תרגיל באחד השמות האלה רואה "▶ צפייה בביצוע".
     השמות כוללים את הכתיבים שבאמת מופיעים בתוכניות. בכוונה לא מקשרים
     תרגיל דומה אבל שונה (שכיבות סמיכה רגילות לסרטון עם עצירה, מקבילים
     לסרטון על מוט ישר) — המתאמן יראה ביצוע אחר ממה שכתוב לו. */
  var PUBLISH = {
    'IMG_1078': ['לחיצת חזה בשיפוע במוט', 'לחיצת חזה בשיפוע עם מוט', 'לחיצת חזה בשיפוע חיובי - מוט', 'לחיצת חזה בשיפוע'],
    'IMG_1615': ['לחיצת רגליים', 'לחיצת רגליים במכונה', 'לחיצת רגליים בשיפוע'],
    'IMG_0257': ['פשיטת ברך במכונה', 'פשיטת ברך'],
    'IMG_0268': ['משיכת פולי עליון בכריעה יד אחת'],
    'IMG_0084': ['דיפס שכמות במקבילים'],
    'IMG_0075': ['הרמות רגליים במקבילים'],
    'IMG_0074': ['מתח L-sit'],
    'IMG_1077': ['דדליפט רגליים ישרות (Stiff leg)'],
    'IMG_0094': ['טיפוס חבל'],
    'A97-a': ['L-sit'],
    'IMG_0253': ['לאנג׳ בסמית׳'],
    'IMG_1511': ['פתיחת גומייה לצדדים'],
    'IMG_0260': ['לחיצת רגליים בישיבה'],
    'IMG_5096': ['כפיפת מרפקים במוט EZ', 'כפיפות מרפק במוט EZ'],
    '91A01D94-b': ['פיסטול סקוואט'],
    'IMG_3448-a': ['פתיחת ירך בכריעה על ברך'],
    'IMG_3449-a': ['תולעת מדידה'],
    'clip-36-pushup-front': ['שכיבות סמיכה'],
    'clip-37-cuban-press': ['סיבוב קובני עם משקולות', 'סיבוב קובני ביד אחת'],
    'clip-38-dead-hang': ['תלייה על מתח']
  };
  /* סרטונים שאסור שיגיעו למתאמנים: אנשים אחרים בפריים (מתאמנים ברקע,
     מישהו על ההליכון, יד בפינה). הכלל של אראל — רק הוא בפריים, גם לא
     לרגע. נמצאו בבדיקה פריים-פריים בנובמבר 2026 והורדו מ-PUBLISH. דף
     המתאמן מסנן אותם גם אם הם עדיין רשומים ב-exVideos, והאפליקציה של
     המאמן מוחקת אותם משם כשנפתחת ספריית ההדמיות. */
  var CLIP_BLOCK = { 'IMG_0553': 1, 'IMG_1079': 1, 'IMG_1081': 1, 'IMG_5651': 1, 'IMG_5652': 1,
                     'IMG_1865-a': 1, 'IMG_1865-b': 1, 'A97-b': 1, 'IMG_5093': 1 };
  function blocked(v) { return !!(v && v.clip && CLIP_BLOCK[v.clip]); }
  function clipsPurge() {
    var m = window.S && window.S.settings && window.S.settings.exVideos; if (!m) return 0;
    var n = 0; Object.keys(m).forEach(function (k) { if (blocked(m[k])) { delete m[k]; n++; } });
    if (n && typeof save === 'function') save();
    return n;
  }
  function vkey(n) { return String(n || '').replace(/\s+/g, ' ').trim(); }
  function exv() { var st = window.S.settings; return (st.exVideos = st.exVideos || {}); }
  function namesFor(c) { return PUBLISH[c.src] || []; }
  function publishedCount(c) {
    var m = (window.S && window.S.settings && window.S.settings.exVideos) || {};
    return namesFor(c).filter(function (n) { var v = m[vkey(n)]; return v && v.path === c.path; }).length;
  }
  /* סרטון כללי שהמאמן העלה בעצמו (לא מהטיוטות) לא נדרס */
  function clipsPublish() {
    var m = exv(), n = 0, kept = 0;
    clips().forEach(function (c) {
      namesFor(c).forEach(function (name) {
        var k = vkey(name), cur = m[k];
        if (cur && cur.url && !cur.clip && cur.path !== c.path) { kept++; return; }
        m[k] = { url: c.url, path: c.path, size: c.size, at: c.at, clip: c.src }; n++;
      });
    });
    if (typeof save === 'function') save();
    if (typeof toast === 'function') toast('פורסם: ' + n + ' תרגילים עם סרטון אצל המתאמנים' + (kept ? ' · ' + kept + ' סרטונים שהעלית בעצמך נשארו' : ''));
    var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner();
    return n;
  }
  function clipsUnpublish() {
    if (!confirm('להסתיר את כל סרטוני הטיוטה מהמתאמנים? הסרטונים עצמם נשארים כאן.')) return 0;
    var m = exv(), n = 0;
    Object.keys(m).forEach(function (k) { if (m[k] && m[k].clip) { delete m[k]; n++; } });
    if (typeof save === 'function') save();
    var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner();
    return n;
  }
  function clipsCard() {
    setTimeout(function () { clipsPurge(); clipsLoad(); }, 0);
    return '<div data-animclips>' + clipsInner() + '</div>';
  }
  /* הוספה לטיוטות מהאפליקציה עצמה — בלי סקריפט ובלי תוסף כרום. המקור
     (src) הוא שם הקובץ בלי הסיומת, וכך גם המפתח ב-PUBLISH. קובץ באותו
     שם מחליף את הקודם. נכנס כטיוטה בלבד — למתאמנים רק אחרי "פרסם הכול". */
  function addBtn() {
    return '<label style="font:inherit;font-size:12.5px;padding:6px 12px;border-radius:8px;cursor:pointer;border:1px solid var(--line,#47372A);color:inherit">'
      + '➕ הוספה לטיוטות<input type="file" accept="video/*" multiple hidden onchange="EBAnim.clipsAdd(this)"></label>';
  }
  async function clipsAdd(inp) {
    var files = Array.prototype.slice.call(inp.files || []); inp.value = '';
    if (!files.length || !window.EBVideo || !EBVideo.upload) return;
    var list = clips().slice(), n = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i], src = f.name.replace(/\.[^.]+$/, '');
      var v = await EBVideo.upload(f, 'clips'); if (!v) continue;
      var ex = (PUBLISH[src] || [])[0] || src;
      var old = list.filter(function (c) { return c.src === src; });
      list = list.filter(function (c) { return c.src !== src; });
      list.push({ url: v.url, path: v.path, size: v.size, at: v.at, exercise: ex, name: ex, src: src });
      n++;
      old.forEach(function (c) { try { if (c.path) EBSync.client().storage.from('videos').remove([c.path]); } catch (e) {} });
    }
    if (!n) return;
    try { await clipsSave(list); } catch (e) { alert('הסרטונים עלו אבל הרשימה לא נשמרה — בדקו את החיבור ונסו שוב.'); return; }
    if (typeof toast === 'function') toast(n === 1 ? 'הסרטון נוסף לטיוטות' : n + ' סרטונים נוספו לטיוטות');
    var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner();
  }
  function clipsInner() {
    var list = clips();
    if (!list.length) return '<div class="card" style="margin-bottom:12px;display:flex;align-items:center;gap:8px"><h3 style="flex:1;font-size:16px;margin:0">🎬 הסרטונים שלי · טיוטה</h3>' + addBtn() + '</div>';
    var mb = list.reduce(function (a, c) { return a + (c.size || 0); }, 0) / 1048576;
    var h = '<div class="card" style="margin-bottom:12px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">'
      + '<h3 style="flex:1;font-size:16px;margin:0">🎬 הסרטונים שלי · טיוטה</h3>'
      + (list.some(function (c) { return publishedCount(c); })
        ? '<span style="font-size:12px;padding:3px 10px;border-radius:20px;border:1px solid #3F7D4E;color:#7FC28E">✅ מפורסם למתאמנים</span>'
          + '<button onclick="EBAnim.clipsUnpublish()" style="font:inherit;font-size:12px;padding:5px 10px;border-radius:8px;cursor:pointer;background:transparent;border:1px solid var(--line,#47372A);color:var(--mut,#9A8A7C)">הסתרה מהמתאמנים</button>'
        : '<span style="font-size:12px;padding:3px 10px;border-radius:20px;border:1px solid var(--line,#47372A);color:var(--mut,#9A8A7C)">🔒 לא גלוי למתאמנים</span>')
      + '<button onclick="EBAnim.clipsPublish()" style="font:inherit;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:8px;cursor:pointer;background:#E4622F;border:0;color:#fff">📢 פרסם הכול למתאמנים</button>'
      + addBtn() + '<span style="font-size:12px;color:var(--mut,#9A8A7C)">' + list.length + ' סרטונים · ' + mb.toFixed(1) + 'MB</span></div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">';
    list.forEach(function (c, i) {
      h += '<div style="background:var(--ink,#1C150F);border:1px solid var(--line,#47372A);border-radius:12px;padding:8px">'
        + '<video src="' + esc(c.url) + '" controls playsinline preload="metadata" style="width:100%;border-radius:8px;background:#000;display:block"></video>'
        + '<div style="display:flex;align-items:center;gap:6px;margin-top:7px"><div style="flex:1;min-width:0">'
        + '<div style="font-weight:700;font-size:13.5px">' + esc(c.exercise || c.name) + '</div>'
        + '<div style="font-size:11.5px;color:var(--mut,#9A8A7C)">' + esc(c.at || '') + (c.src ? ' · ' + esc(c.src) : '')
        + (publishedCount(c) ? ' · <span style="color:#7FC28E">גלוי ב-' + publishedCount(c) + ' שמות תרגיל</span>' : (namesFor(c).length ? '' : ' · לא משויך לתרגיל בתוכניות')) + '</div></div>'
        + '<button onclick="EBAnim.clipDelete(' + i + ')" style="font:inherit;font-size:12px;padding:5px 10px;border-radius:8px;cursor:pointer;'
        + 'background:transparent;border:1px solid var(--line,#47372A);color:var(--mut,#9A8A7C)">מחיקה</button></div></div>';
    });
    return h + '</div></div>';
  }
  async function clipDelete(i) {
    var list = clips(), c = list[i]; if (!c) return;
    if (!confirm('למחוק את הסרטון "' + (c.exercise || c.name) + '"?')) return;
    list = list.slice(); list.splice(i, 1);
    var m = (window.S.settings || {}).exVideos || {};
    Object.keys(m).forEach(function (k) { if (m[k] && m[k].path === c.path) delete m[k]; });
    if (typeof save === 'function') save();
    try { await clipsSave(list); } catch (e) { alert('המחיקה לא נשמרה — בדקו את החיבור ונסו שוב.'); return; }
    try { if (c.path) await EBSync.client().storage.from('videos').remove([c.path]); } catch (e) {}
    var box = document.querySelector('[data-animclips]');
    if (box) box.innerHTML = clipsInner();
  }
  /* חלון הספרייה בדף המתאמן */
  function openLibrary() {
    closeLibrary();
    var ov = document.createElement('div');
    ov.id = 'ebAnimLib';
    ov.style.cssText = 'position:fixed;inset:0;z-index:250;background:rgba(10,7,5,.72);display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="width:min(760px,100%);height:min(92vh,100%);overflow:auto;background:#241B14;'
      + 'border:1px solid #47372A;border-radius:18px 18px 0 0;padding:16px 14px 28px;color:#F2E9DD;direction:rtl;-webkit-overflow-scrolling:touch">'
      + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><div style="flex:1">'
      + '<div style="font-weight:800;font-size:20px">ספריית הדמיות</div>'
      + '<div style="font-size:12px;color:#B8A898">לחיצה על תרגיל פותחת אותו בגדול, עם השרירים שעובדים</div></div>'
      + '<button aria-label="סגירה" onclick="EBAnim.closeLibrary()" style="width:36px;height:36px;border-radius:50%;border:1px solid #47372A;'
      + 'background:transparent;color:#F2E9DD;font-size:20px;cursor:pointer">×</button></div>'
      + '<div data-animlib>' + libInner() + '</div></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) closeLibrary(); });
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', escKey);
    mountAll(ov);
  }
  function closeLibrary() {
    var m = document.getElementById('ebAnimLib'); if (!m) return;
    m.remove();
    if (!document.getElementById('categoryModal') && !document.getElementById('exModal')) document.body.style.overflow = '';
  }
  function chip(k, t) {
    var on = LM === k;
    return '<button onclick="EBAnim.muscle(\'' + k + '\')" style="font:inherit;font-size:12.5px;padding:5px 11px;border-radius:20px;cursor:pointer;'
      + 'border:1px solid ' + (on ? 'var(--or,#C49A6C)' : 'var(--line,#47372A)') + ';background:' + (on ? 'var(--or,#C49A6C)' : 'transparent') + ';'
      + 'color:' + (on ? '#221A12' : 'inherit') + '">' + esc(t) + '</button>';
  }
  function regrid(withChips) {
    document.querySelectorAll('[data-animlib]').forEach(function (box) {
      var g = box.querySelector('[data-animgrid]'); if (g) { g.innerHTML = libGrid(); mountAll(g); }
      var ch = box.querySelector('[data-animchips]'); if (ch && withChips) ch.innerHTML = chips();
    });
  }
  function search(q) { LQ = q; LLIM = 48; regrid(); }
  function muscle(m) { LM = m; LLIM = 48; regrid(true); }
  function more() { LLIM += 48; regrid(); }

  window.EBAnim = { classify: classify, mount: mount, mountAll: mountAll, has: has, label: label,
                    open: open, close: close, view: libView, search: search, muscle: muscle, more: more,
                    openLibrary: openLibrary, closeLibrary: closeLibrary, muscles: muscles, MUSCLES: MUS_HE, clipDelete: clipDelete, clipsPublish: clipsPublish, clipsUnpublish: clipsUnpublish, clipsLoad: clipsLoad, clipsSave: clipsSave, clips: clips, blocked: blocked, clipsPurge: clipsPurge, clipsAdd: clipsAdd, libFig: libFig, figure: function (g) { if (FIGS[g]) FIG_DEF = g; return FIG_DEF; },
                    PATTERNS: P, _frame: frame, _build: build, _draw: draw, _near: libNear, note: noteOf };
})();
