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

  (window.EB_MOD = window.EB_MOD || {})['anim'] = 'v320';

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
    var o = {
      hip: hip.slice(), torso: kf.torso, shy: kf.shy || 0, head: kf.head || 0, th: kf.th || 1, th2: kf.th2 || kf.th || 1, tl: kf.tl || 1, tl2: kf.tl2 || 1, ss1: kf.ss1 || 1, ss2: kf.ss2 || 1, nk: kf.nk || 1, tk2: kf.tk2 || 1, ah: kf.ah || 1, au2: kf.au2 || 1, fs2: kf.fs2 || 1, fs1: kf.fs1 || 1, fs: kf.fs || 1, wf: kf.wf || 0, wd: kf.wd || 0,
      /* tk2 — קיצור הירך השנייה לבד, בנוסף ל-th; nk — הראש נוטה אל הצופה */
      /* au1 / fs1 — רק הזרוע הקרובה מתקצרת; wf2 — כפיפת היד השנייה לבד; bow — עיגול הגב (שלילי: גב מעוגל, חיובי: גב שקוע) */
      au1: kf.au1 || 1, wf2: kf.wf2 == null ? null : kf.wf2, bow: kf.bow || 0,
      f1: f1, f2: res(kf.f2, f1), h1: h1, h2: res(kf.h2, h1),
      fa1: kf.fa1 == null ? 90 : kf.fa1, fa2: kf.fa2 == null ? (kf.fa1 == null ? 90 : kf.fa1) : kf.fa2,
      kb: kf.kb || 'R', kb2: kf.kb2 || kf.kb || 'R', eb: kf.eb || 'D', eb2: kf.eb2 || kf.eb || 'D',
      hs1: !!(kf.h1 && kf.h1[0] === 's'), hs2: kf.h2 ? kf.h2[0] === 's' : !!(kf.h1 && kf.h1[0] === 's'),
      fh1: !!(kf.f1 && kf.f1[0] === 'h'), fh2: kf.f2 ? kf.f2[0] === 'h' : !!(kf.f1 && kf.f1[0] === 'h'),
      /* z1 / z2 — כמה הידיים לצדדים (חיובי = ימין הדמות), לתנועה שחוצה את הגוף
         ונראית רק מלפנים: גרירת משקולת, נגיעות כתף. בלי ערך — לפי האחיזה */
      z1: kf.z1 == null ? null : kf.z1, z2: kf.z2 == null ? null : kf.z2
    };
    /* זרוע בתלת-ממד (ראו arm3) — גם h1/h2 נגזרים ממנה, למי שמסתכל רק על המישור */
    if (kf.a1) {
      o.a1 = kf.a1; o.a2 = kf.a2 || kf.a1; o.yaw = kf.yaw || 0; o.lat = kf.lat || [0, 0]; o.g1 = kf.g1 || null; o.g2 = kf.g2 || kf.g1 || null;
      [[o.a1, 'h1', 1], [o.a2, 'h2', -1]].forEach(function (q) { var a = q[0], w = yawOff(o.yaw)[0] * q[2]; o[q[1]] = a.v ? [sh[0] + w + a.v[0], sh[1] + a.v[1]] : [a.p[0], a.p[1]]; });
    }
    return o;
  }
  /* ---------- זרועות בתלת-ממד ----------
     30.12.2026. בציור מהצד הזרועות נעו רק במישור התמונה, ולכן שכיבת סמיכה
     רחבה, יהלום וארצ׳ר, הרחקות בהטיה, הוק, כפיפה לרוחב הגוף והטיית כבל — כולם
     נראו אותו דבר. תנוחה יכולה עכשיו להגדיר a1 (יד ימין, הקרובה) ו-a2 (שמאל):
       v: [קדימה, למטה, החוצה] — היד ביחס לכתף;  p: [x, y, z] — מקום קבוע (רצפה, ידית),
       z נמדד מאמצע הגוף החוצה;  e — לאן המרפק פונה.
     yaw — סיבוב קו הכתפיים במעלות (חיובי: כתף ימין קדימה). lat — הזזה לצד ימין:
     [אגן, כתפיים וראש] (ארצ׳ר, התחמקות באגרוף). g1/g2 — ציר האחיזה
     (הידית שבתוך כף היד). המרפק מחושב ב-IK תלת-ממדי, ולנקודות המרפק והיד יש
     קואורדינטה שלישית — כך כל הזוויות והציוד נשארים נכונים. */
  function yawOff(y) { var r = (y || 0) * Math.PI / 180; return [SW * Math.sin(r), SW * Math.cos(r)]; }
  function len3(v) { return Math.hypot(v[0], v[1], v[2]) || 0.001; }
  function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function arm3(sh, sz, a) {
    var v = a.v || [a.p[0] - sh[0], a.p[1] - sh[1], a.p[2] - sz], d = len3(v), u = [v[0] / d, v[1] / d, v[2] / d];
    var dd = Math.max(L.uarm - L.farm + 0.01, Math.min(ARM - 0.01, d)), e = a.e, k = e[0] * u[0] + e[1] * u[1] + e[2] * u[2];
    var n = [e[0] - k * u[0], e[1] - k * u[1], e[2] - k * u[2]], nl = len3(n);
    var ca = (L.uarm * L.uarm + dd * dd - L.farm * L.farm) / (2 * L.uarm * dd), sa = Math.sqrt(Math.max(0, 1 - ca * ca)) * L.uarm / nl;
    ca *= L.uarm;
    return { mid: [sh[0] + u[0] * ca + n[0] * sa, sh[1] + u[1] * ca + n[1] * sa, sz + u[2] * ca + n[2] * sa],
             end: [sh[0] + u[0] * dd, sh[1] + u[1] * dd, sz + u[2] * dd] };
  }
  /* מעבר בין שתי תנוחות: היד מסתובבת סביב הכתף (ולא חוצה אותה בקו ישר);
     יד שמקומה קבוע (רצפה) נעה בקו ישר */
  function mixArm(a, b, t, sa, sb) {
    var e = lerp3(a.e, b.e, t);
    if (a.p && b.p) return { p: lerp3(a.p, b.p, t), e: e };
    function rel(q, s) { return q.v || [q.p[0] - s[0], q.p[1] - s[1], q.p[2] - s[2]]; }
    var x = rel(a, sa), y = rel(b, sb), lx = len3(x), ly = len3(y), c = Math.max(-1, Math.min(1, (x[0] * y[0] + x[1] * y[1] + x[2] * y[2]) / lx / ly)), w = Math.acos(c), l = lerp(lx, ly, t);
    var k0 = w < 0.01 ? 1 - t : Math.sin((1 - t) * w) / Math.sin(w), k1 = w < 0.01 ? t : Math.sin(t * w) / Math.sin(w);
    var r = [0, 1, 2].map(function (i) { return x[i] / lx * k0 + y[i] / ly * k1; }), rl = len3(r);
    return { v: [r[0] / rl * l, r[1] / rl * l, r[2] / rl * l], e: e };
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
      head: lerp(a.head, b.head, t), th: lerp(a.th, b.th, t), th2: lerp(a.th2 || a.th, b.th2 || b.th, t), tl: lerp(a.tl || 1, b.tl || 1, t), tl2: lerp(a.tl2 || 1, b.tl2 || 1, t), ss1: lerp(a.ss1 || 1, b.ss1 || 1, t), ss2: lerp(a.ss2 || 1, b.ss2 || 1, t), au2: lerp(a.au2 || 1, b.au2 || 1, t), fs2: lerp(a.fs2 || 1, b.fs2 || 1, t), fs1: lerp(a.fs1 || 1, b.fs1 || 1, t), nk: lerp(a.nk || 1, b.nk || 1, t), tk2: lerp(a.tk2 || 1, b.tk2 || 1, t), ah: lerp(a.ah, b.ah, t), fs: lerp(a.fs, b.fs, t),
      f1: lerpP(a.f1, b.f1, t), f2: lerpP(a.f2, b.f2, t), h1: lerpP(a.h1, b.h1, t), h2: lerpP(a.h2, b.h2, t),
      fa1: lerp(a.fa1, b.fa1, t), fa2: lerp(a.fa2, b.fa2, t), wf: lerp(a.wf || 0, b.wf || 0, t),
      /* בלי צד (שתי התנוחות ישרות) — ה-pref של התנוחה הראשונה לכל המעבר.
         החלפה באמצע הזיזה מרפק "כמעט ישר" בבת אחת */
      kb: a.kb, kb2: a.kb2, eb: a.eb, eb2: a.eb2, wd: a.wd,
      au1: lerp(a.au1 || 1, b.au1 || 1, t), fs1: lerp(a.fs1 || 1, b.fs1 || 1, t), bow: lerp(a.bow || 0, b.bow || 0, t),
      wf2: a.wf2 == null && b.wf2 == null ? null : lerp(a.wf2 == null ? a.wf : a.wf2, b.wf2 == null ? b.wf : b.wf2, t)
    };
    swing(a, b, t, m, 1); swing(a, b, t, m, 2); swingLeg(a, b, t, m, 1); swingLeg(a, b, t, m, 2);
    if (a.a1 && b.a1) {
      m.yaw = lerp(a.yaw, b.yaw, t); m.lat = lerpP(a.lat, b.lat, t);
      [[1, 'a1', 'g1'], [-1, 'a2', 'g2']].forEach(function (q) {
        function s3(p) { var s = shoulderOf(p), y = yawOff(p.yaw); return [s[0] + y[0] * q[0], s[1], y[1] + p.lat[1] * q[0]]; }
        m[q[1]] = mixArm(a[q[1]], b[q[1]], t, s3(a), s3(b));
        m[q[2]] = a[q[2]] && b[q[2]] ? lerp3(a[q[2]], b[q[2]], t) : null;
      });
    }
    if (a.z1 != null && b.z1 != null) { m.z1 = lerp(a.z1, b.z1, t); m.z2 = lerp(a.z2, b.z2, t); }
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
    /* nk — הראש נוטה אל הצופה (סנטר לחזה) ונראה קרוב יותר לקו הכתפיים */
    var hd = add(sc, dir(p.torso + p.head), (L.neck + L.head) * (p.nk || 1));
    var hR = [hc[0] + n[0] * HW, hc[1] + n[1] * HW], hL = [hc[0] - n[0] * HW, hc[1] - n[1] * HW];
    var sR = [sc[0] + n[0] * SW, sc[1] + n[1] * SW], sL = [sc[0] - n[0] * SW, sc[1] - n[1] * SW];
    var g = p.side || [];
    /* ss1 — שוק עליונה שפונה אחורה (מתיחת ארבע ראשי בשכיבה על הצד).
       tl / tk2 — ירך 1 / 2 לבד, ss1 / ss2 — שוק 1 / 2 לבד: כשכל רגל פונה
       לכיוון אחר (90/90, סיבובי ירך) הקיצור שלהן שונה */
    var k1 = ik(hR, p.f1, L.thigh * p.th * (p.tl || 1), L.shin * (p.ss1 || 1), p.kb, g[0]), k2 = ik(hL, p.f2, L.thigh * (p.th2 || p.th) * (p.tk2 || 1), L.shin * (p.ss2 || 1), p.kb2, g[1]);   /* th2 / ss2 — קיצור נפרד לרגל השנייה (לאנג׳ קידה, צדפה) */
    /* au2 / fs2 — רק הזרוע השנייה מתקצרת (מתיחת שינה: הזרוע התחתונה מושטת אל הצופה); fs1 — רק האמה הראשונה */
    var e1 = ik(sR, p.h1, L.uarm * p.ah, L.farm * p.ah * p.fs * (p.fs1 || 1), p.eb, g[2]), e2 = ik(sL, p.h2, L.uarm * p.ah * (p.au2 || 1), L.farm * p.ah * p.fs * (p.fs2 || 1), p.eb2, g[3]);
    var out = {
      hip: hR, sh: sR, head: hd, hip2: hL, sh2: sL, hc: hc, sc: sc,
      knee1: k1.mid, ank1: k1.end, toe1: [k1.end[0] + n[0] * 7, k1.end[1] + n[1] * 7],
      knee2: k2.mid, ank2: k2.end, toe2: [k2.end[0] - n[0] * 7, k2.end[1] - n[1] * 7],
      elb1: e1.mid, wr1: e1.end, elb2: e2.mid, wr2: e2.end
    };
    /* wf מלפנים — הכיוון שאליו פונה הכלי שביד (פטיש): 0 למעלה, 90 ימינה */
    if (p.wd) out.hand1 = add(e1.end, dir(p.wf), 7);
    return out;
  }
  /* צד המפרק ביחס לקו מהשורש אל הקצה: חיובי או שלילי */
  function cross(r, e, m) { return (e[0] - r[0]) * (m[1] - r[1]) - (e[1] - r[1]) * (m[0] - r[0]); }
  function body(p, front) {
    if (front) return bodyFront(p);
    var sh = add(p.hip, dir(p.torso), L.torso); sh[1] -= p.shy;
    var hd = add(sh, dir(p.torso + p.head), (L.neck + L.head) * (p.nk || 1));
    /* הצד הרחוק יוצא מנקודה מוזזת מעט — בלי זה הדמות נראית שטוחה,
       כאילו שתי הרגליים והידיים יוצאות מאותו מפרק */
    var tv = dir(p.torso), dep = [-tv[1] * 0 - 4, -2];
    var hip2 = [p.hip[0] + dep[0], p.hip[1] + dep[1]], sh2 = [sh[0] + dep[0], sh[1] + dep[1]];
    var g = p.side || [];
    /* tl — הירך הקרובה מכוונת אל הצופה (ברז כיבוי) ונראית קצרה; tk2 — הרחוקה,
       ss1 / ss2 — השוקיים (קרסול על הברך, ברכיים שנופלות לצד) */
    var k1 = ik(p.hip, p.f1, L.thigh * (p.tl || 1), L.shin * (p.ss1 || 1), p.kb, g[0]), k2 = ik(hip2, p.f2, L.thigh * (p.tl2 || 1) * (p.tk2 || 1), L.shin * (p.ss2 || 1), p.kb2, g[1]);   /* tl2, ss1, ss2 — כשהברכיים נפתחות לצדדים (פרוג פאמפ) */
    /* ah מהצד — רק הזרוע העליונה: המרפק יוצא הצידה, מחוץ למישור התמונה */
    var e1 = ik(sh, p.h1, L.uarm * p.ah * (p.au1 || 1), L.farm * p.fs * (p.fs1 || 1), p.eb, g[2]), e2 = ik(sh2, p.h2, L.uarm * p.ah, L.farm * p.fs, p.eb2, g[3]);
    var out = {
      hip: p.hip, sh: sh, head: hd, hip2: hip2, sh2: sh2,
      knee1: k1.mid, ank1: k1.end, toe1: add(k1.end, dir(p.fa1), L.foot),
      knee2: k2.mid, ank2: k2.end, toe2: add(k2.end, dir(p.fa2), L.foot),
      elb1: e1.mid, wr1: e1.end, elb2: e2.mid, wr2: e2.end
    };
    if (p.a1) {
      var yo = yawOff(p.yaw), t1 = [sh[0] + yo[0], sh[1]], t2 = [sh2[0] - yo[0], sh2[1]];
      var far = p.a2.p ? { p: [p.a2.p[0] + dep[0], p.a2.p[1] + dep[1], p.a2.p[2]], e: p.a2.e } : p.a2;
      var la = p.lat || [0, 0], q1 = arm3(t1, yo[1] + la[1], p.a1), q2 = arm3(t2, yo[1] - la[1], far);
      out.sc = [sh[0], sh[1], la[1]]; out.sh = [t1[0], t1[1], yo[1] + la[1]]; out.sh2 = [t2[0], t2[1], yo[1] - la[1]]; out.hip = [p.hip[0], p.hip[1], la[0]];
      out.elb1 = q1.mid; out.wr1 = q1.end; out.elb2 = q2.mid; out.wr2 = q2.end;
      [[p.g1, q1, 'gr1'], [p.g2, q2, 'gr2']].forEach(function (q) { if (!q[0]) return; var l = 10 / len3(q[0]), w = q[1].end; out[q[2]] = [w[0] + q[0][0] * l, w[1] + q[0][1] * l, w[2] + q[0][2] * l]; });
      return out;
    }
    /* wf — כפיפת שורש כף היד במעלות (חיובי = כף היד עולה כשהאמה מופנית
       קדימה). רק בכפיפת אמות; בשאר התבניות כף היד ממשיכה את האמה */
    if (p.wf || p.wf2) {
      [[e1, 'hand1', p.wf], [e2, 'hand2', p.wf2 == null ? p.wf : p.wf2]].forEach(function (x) {
        var r = -x[2] * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r);
        var v = unit([x[0].end[0] - x[0].mid[0], x[0].end[1] - x[0].mid[1]]);
        out[x[1]] = add(x[0].end, [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca], 7);
      });
    }
    /* לא נספר עם המפרקים (שעליהם עוברים בלולאות) — רק lift קורא אותו */
    if (p.z1 != null) Object.defineProperty(out, 'hz', { value: [p.z1, p.z2], enumerable: false });
    /* bow — נקודת אמצע עמוד השדרה כשהגב מעוגל או שקוע (חתול-פרה, גלגול חוליות) */
    if (p.bow) { var bt = unit([sh[0] - p.hip[0], sh[1] - p.hip[1]]); out.bow = [(sh[0] + p.hip[0]) / 2 - bt[1] * p.bow, (sh[1] + p.hip[1]) / 2 + bt[0] * p.bow]; }
    return out;
  }

  /* ---------- תנוחות בסיס ---------- */
  var HANG = ['s', 4, 86];
  /* אגן ב-125.8: ברכיים כמעט ישרות (כ-6°) — ב-125 הברך הקרובה נשארה
     כפופה 14° גם בנעילה */
  function stand(o) { return Object.assign({ hip: [0, -125.8], torso: 0, f1: [0, 0], h1: HANG }, o || {}); }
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
  /* רצף עם קצב: כל תנוחה — [תנוחה, משך המעבר לבאה, עצירה בה] (ראו phase) */
  function flow(rows, dur) {
    var s = seq(rows.map(function (r) { return r[0]; }), dur);
    s.tm = rows.map(function (r) { return r[1]; }); s.hd = rows.map(function (r) { return r[2] || 0; }); return s;
  }
  /* שם לכל מעבר, לתווית שמעל ההדמיה ("משיכה · מאמץ", "תפיסה"): c מאמץ, e בשליטה,
     a מעבר. בתרגיל של כמה שלבים הניחוש לפי זווית אחת קרא לתפיסה בקלין "הורדה" */
  function named(s, str) { s.pn = str.split('|'); return s; }

  /* סקוואט רגליים צמודות מלפנים (הק סקוואט): הפנים אלינו, כפות הרגליים
     ברוחב האגן, הברכיים מעל הבהונות. הירך שפונה אלינו מתקצרת (th) והגו
     הנוטה קדימה מתקצר (shy). הידיים מחוברות מול החזה */
  P.fsquat = { he: 'סקוואט רגליים צמודות', hev: { sumo: 'סקוואט סומו' }, fn: function (eq, v) {
    if (v === 'sumo') {
      /* סומו מלפנים: עמידה רחבה, אצבעות החוצה, הברכיים נפתחות בקו הבהונות */
      var sb = { torso: 0, f1: [36, 0], f2: [-36, 0], kb: 'R', kb2: 'L', fa1: 70, fa2: 110, eb: 'D', eb2: 'D' };
      /* משקולת: גובלט מול החזה (ולא תלויה בין הרגליים) */
      var arm = eq === 'bar' || eq === 'smith' ? { h1: ['s', 30, -2], h2: ['s', -30, -2] } : { h1: ['s', 6, 28], h2: ['s', -6, 28] };
      var SA = Object.assign({}, sb, arm, { hip: [0, -123] }), SB = Object.assign({}, sb, arm, { hip: [0, -76], th: 0.62, shy: -6 });
      var ss = front(seq([SA, SB], 3000)); ss.hold = eq === 'bar' || eq === 'smith' ? 'fbarback' : eq === 'bw' ? null : 'fdbv'; return ss;
    }
    var base = { torso: 0, f1: [11, 0], f2: [-11, 0], kb: 'R', kb2: 'L', h1: ['s', -16, 26], h2: ['s', 16, 26], eb: 'D', eb2: 'D', fa1: 90, fa2: 90 };
    var A = Object.assign({}, base, { hip: [0, -125.6] }), B = Object.assign({}, base, { hip: [0, -70], th: 0.2, shy: -12 });
    return front(seq([A, B], 3000)); } };
  P.squat = { he: 'סקוואט', hev: { deep: 'ישיבה בסקוואט נמוך', wall: 'סקוואט קיר' }, fn: function (eq, v) {
    var h = holdFor(eq);
    var A = stand({ h1: h.h, eb: h.eb }), B = stand({ hip: [-40, -66], torso: 38, h1: h.h, eb: h.eb });
    if (eq === 'machine') { A.torso = B.torso = 12; B.hip = [-30, -62]; }
    /* ישיבה בסקוואט נמוך: החזקה בתחתית, אגן נמוך מהברכיים, מרפקים בין
       הברכיים. סקוואט קיר: גב צמוד לקיר, ירכיים מקבילות לרצפה */
    if (v === 'deep') {
      var D = stand({ hip: [-30, -44], torso: 34, f1: [6, 0], h1: ['s', 40, 46], eb: 'D' });
      var s0 = seq([D, Object.assign({}, D, { hip: [-30, -46], torso: 31 })], 3600); s0.hold = null; return s0; }
    /* סיסי: על קדמת כף הרגל, הברכיים יוצאות רחוק קדימה והגוף נוטה לאחור
       בקו ישר מהברך לכתף */
    if (v === 'sissy') { var Y1 = stand({ hip: [0, -136], f1: [0, -14], fa1: 142, h1: ['s', 60, 30], eb: 'D' });
      var Y2 = { hip: [4, -98], torso: -34, f1: [0, -14], fa1: 142, kb: 'R', h1: ['s', 74, 10], eb: 'D' };
      return seq([Y1, Y2], 3000); }
    if (v === 'wall') {
      var Wl = { hip: [-22, -64], torso: 0, f1: [42, 0], kb: 'R', h1: ['s', 34, 56], eb: 'D' };
      var s1 = seq([Wl, Object.assign({}, Wl, { hip: [-22, -66] })], 3600); s1.props = [{ k: 'wall', x: -36 }]; return s1; }
    var s = seq([A, B], 2800); s.hold = h.hold; if (eq === 'smith') s.props = [{ k: 'rails' }];
    return s; } };
  P.jumpsquat = { anat: true, he: 'קפיצה', hev: { pogo: 'קפיצות קרסול', pogo1: 'קפיצות על רגל אחת', tuck: 'קפיצת טאק', split: 'קפיצת פיצול' }, fn: function (eq, v) {
    /* פוגו: ברכיים כמעט ישרות, הקפיצה מהקרסול. רגל אחת — השנייה מקופלת */
    if (v === 'pogo' || v === 'pogo1') {
      var o = v === 'pogo1' ? { f2: [-24, -50], fa2: 160, kb2: 'R' } : {};
      var G1 = stand(Object.assign({ hip: [0, -124], f1: [0, -3], fa1: 110, h1: ['s', 30, 60] }, o)), G2 = stand(Object.assign({ hip: [0, -142], f1: [0, -16], fa1: 150, h1: ['s', 30, 56] }, o));
      if (v === 'pogo1') { G1.f2 = [-24, -50]; G2.f2 = [-24, -66]; }
      return seq([G1, G2], 700); }
    /* טאק: באוויר הברכיים נמשכות אל החזה */
    if (v === 'tuck') return seq([stand({ hip: [-38, -70], torso: 40, h1: ['s', -30, 70] }), stand({ hip: [0, -196], torso: 10, f1: ['h', 44, 52], kb: 'U', fa1: 120, h1: ['s', 50, 40] }),
      stand({ hip: [-30, -82], torso: 32, h1: ['s', 50, 50] })], 1800);
    /* פיצול: לאנג׳ — קפיצה — לאנג׳ עם הרגל השנייה מקדימה */
    if (v === 'split') { var LA = { hip: [-6, -68], torso: 6, f1: [42, 0], f2: [-62, 0], fa2: 125, kb2: 'D', h1: ['s', -30, 70], h2: ['s', 40, 50] };
      var LM = { hip: [-6, -150], torso: 4, f1: [18, -34], f2: [-30, -40], fa1: 120, fa2: 140, kb2: 'R', h1: ['s', 10, 80], h2: ['s', 10, 80] };
      var LB = { hip: [-6, -68], torso: 6, f1: [-62, 0], f2: [42, 0], fa1: 125, kb: 'D', kb2: 'R', h1: ['s', 40, 50], h2: ['s', -30, 70] };
      return seq([LA, LM, LB, LM], 2000); }
    var s = seq([stand({ h1: ['s', 40, 60] }), stand({ hip: [-38, -70], torso: 40, h1: ['s', -24, 72] }),
                 stand({ hip: [0, -160], f1: [0, -34], fa1: 140, h1: ['s', 46, -74] }), stand({ hip: [-38, -70], torso: 40, h1: ['s', 50, 60] })], 2000);
    /* הידיים מונפות דרך הצד הקדמי: עם יד זקופה לגמרי הקשת הקצרה עברה מאחורי הגב */
    return s; } };
  P.boxjump = { anat: true, he: 'קפיצה לקופסה', fn: function () {
    var s = seq([stand({ hip: [-38, -70], torso: 40, h1: ['s', -24, 72] }), stand({ hip: [40, -190], f1: [60, -70], fa1: 120, h1: ['s', 46, -74] }),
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
  P.stepup = { he: 'עלייה על מדרגה', hev: { press: 'סטפ-אפ עם לחיצת כתפיים' }, fn: function (eq, v) {
    var h = holdFor(eq, 'side');
    /* סטפ-אפ עם לחיצה: המשקולת על הכתף בעלייה, ובשיא לוחצים מעל הראש */
    if (v === 'press') { var PA = { hip: [-4, -125], torso: 4, f1: [45, -52], f2: [-30, 0], h1: ['s', 20, 0], eb: '+', eb2: '+' };
      var PB = { hip: [40, -178], torso: 2, f1: [45, -52], f2: [36, -60], fa2: 110, h1: ['s', -1, -88], kb2: 'R', eb: '+', eb2: '+' };
      var ps = seq([PA, PB], 3000); ps.hold = 'hand'; ps.props = [{ k: 'box', r: [20, -52, 80, 52] }]; return ps; }
    var A = { hip: [-4, -125], torso: 4, f1: [45, -52], f2: [-30, 0], h1: h.h };
    var B = { hip: [40, -178], torso: 2, f1: [45, -52], f2: [36, -60], fa2: 110, h1: h.h, kb2: 'R' };
    var s = seq([A, B], 3000); s.hold = h.hold; s.props = [{ k: 'box', r: [20, -52, 80, 52] }]; return s; } };
  P.hinge = { he: 'ציר ירך', hev: { single: 'דדליפט רגל אחת', jeff: 'ג׳פרסון קרל', pt: 'פול-ת׳רו' }, fn: function (eq, v) {
    var back = eq === 'bar' && false;
    var hh = eq === 'bar' ? 'plate' : (eq === 'db' || eq === 'kb') ? 'hand' : eq === 'band' ? 'bandfoot' : eq === 'cable' ? 'cable' : null;
    /* רגל אחת: הרגל האחורית עולה בקו אחד עם הגב, הברך של רגל העמידה רכה.
       עד דצמבר 2026 צויר דדליפט רומני על שתי רגליים */
    if (v === 'single') { var SA = stand({ f2: [-8, -2], h1: ['s', 4, 86], eb: 'L' });
      var SB = { hip: [-40, -114], torso: 76, f1: [0, 0], kb: 'R', f2: [-162, -82], fa2: 175, kb2: 'D', h1: ['s', 0, 86], eb: 'L' };
      var ss = seq([SA, SB], 3200); ss.hold = hh; ss.cable = [60, -6]; return ss; }
    /* ג׳פרסון קרל: על קופסה, מתגלגלים מטה חוליה-חוליה, הראש מוביל */
    if (v === 'jeff') { var JA = stand({ hip: [0, -155.8], f1: [0, -30], h1: ['s', 4, 86] });
      var JB = { hip: [-12, -152], torso: 112, head: 40, f1: [0, -30], kb: 'R', h1: ['s', 14, 86], eb: 'L' };
      var js = seq([JA, JB], 3600); js.props = [{ k: 'box', r: [-34, -30, 72, 30] }]; js.hold = eq === 'db' || eq === 'kb' ? 'hand' : null; return js; }
    /* פול-ת׳רו: הגב לכבל, החבל עובר בין הרגליים; הידיים נגררות אחורה */
    if (v === 'pt') { var TA = { hip: [-50, -108], torso: 70, f1: [0, 0], kb: 'R', h1: ['s', -34, 78], eb: 'L' };
      var TB = stand({ h1: ['s', 6, 86], eb: 'L' }); var ts = seq([TB, TA], 2800); ts.hold = 'cable'; ts.cable = [-170, -14]; return ts; }
    /* רומני: הברכיים נשארות רכות (~20°) ולא ננעלות בתחתית, האגן הולך
       אחורה, והמוט גולש צמוד לירכיים בקו אנכי */
    var A = stand({ h1: ['s', 4, 86], eb: 'L' }), B = stand({ hip: [-58, -108], torso: 72, h1: ['s', -8, 87], eb: 'L' });
    var s = seq([A, B], 3000); s.via = stand({ hip: [-28, -121], torso: 38, h1: ['s', -8, 87], eb: 'L' }); s.hold = back ? 'back' : (eq === 'bar' ? 'plate' : (eq === 'db' || eq === 'kb') ? 'hand' : eq === 'band' ? 'bandfoot' : null);
    if (eq === 'cable') { s.hold = 'cable'; s.cable = [40, -6]; }
    return s; } };
  P.deadlift = { he: 'דדליפט', hev: { sumo: 'דדליפט סומו' }, fn: function (eq, v) {
    /* המוט נע בקו אנכי מעל אמצע כף הרגל; מהרצפה עד הברך הברכיים נפשטות
       והגב שומר על הזווית, ורק אחרי שהמוט עבר את הברך האגן נפתח */
    var bar = eq === 'bar' || eq === 'smith';
    /* פתיחה: צלחות בקוטר 45 ס״מ (המוט כ-22 ס״מ מהרצפה), הכתפיים מעט לפני
       המוט, הזרועות אנכיות, אגן גבוה מהברך — לא סקוואט. עד דצמבר 2026 המוט
       היה נמוך מדי והאגן ירד כמעט לגובה הברך */
    var A = stand({ hip: [-48, -78], torso: 57, h1: ['s', -8, bar ? 87 : 79], eb: 'L' }),
        V = stand({ hip: [-49, -107], torso: 55, h1: ['s', -6, 87], eb: 'L' }), B = stand({ h1: ['s', 4, 86], eb: 'L' });
    /* סומו: עמידה רחבה וגו זקוף יותר; הרוחב נראה במבט מלפנים ומאחור */
    if (v === 'sumo') { A = stand({ hip: [-36, -74], torso: 40, h1: ['s', -4, bar ? 87 : 79], eb: 'L' }); V = stand({ hip: [-34, -100], torso: 36, h1: ['s', -2, 87], eb: 'L' }); }
    var s = seq([A, B], 3000); s.via = V; s.plateR = 28; s.hold = bar ? 'plate' : (eq === 'band' ? 'bandfoot' : 'hand'); if (v === 'sumo') s.wide = 30; return s; } };
  P.goodmorning = { he: 'גוד מורנינג', hev: { seated: 'גוד מורנינג בישיבה' }, fn: function (eq, v) {
    /* בישיבה: יושבים על ספסל, המוט על הגב, הגו נוטה קדימה מהאגן */
    if (v === 'seated') { var GA = { hip: [0, -62], torso: 0, f1: [56, 0], f2: [50, 0], kb: 'R', kb2: 'R', h1: ['s', -12, 8], eb: 'D' };
      var gs = seq([GA, Object.assign({}, GA, { torso: 70 })], 3000); gs.props = [bench(-50, -58, 80), { k: 'legs', r: [-46, -58, 72, 58] }]; gs.hold = eq === 'bw' ? null : 'back'; return gs; }
    var A = stand({ h1: ['s', -12, 8] }), B = stand({ hip: [-60, -112], torso: 76, h1: ['s', -12, 8] });
    var s = seq([A, B], 3000); s.hold = eq === 'bw' ? null : eq === 'band' ? 'bandneck' : 'back'; return s; } };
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
    /* דונקי: הגו מוטה קדימה, הידיים על תמיכה, רק הקרסול זז */
    if (v === 'donkey') { var D1 = { hip: [0, -126], torso: 80, f1: [0, 0], fa1: 90, h1: [86, -100], eb: 'D' };
      var dk = seq([D1, Object.assign({}, D1, { hip: [0, -139], f1: [0, -14], fa1: 142, h1: [86, -100] })], 2000); dk.props = [{ k: 'box', r: [72, -100, 40, 100] }]; return dk; }
    /* קדמת השוק: העקב על הרצפה, האצבעות עולות */
    if (v === 'toes') return seq([stand({ fa1: 90, fa2: 90 }), stand({ fa1: 45, fa2: 45 })], 2000);
    if (v === 'legpress') { var lp = P.legpress.fn(); lp.kf[0].p = Object.assign({}, lp.kf[0].p, { fa1: 25 });
      lp.kf[1].p = Object.assign({}, lp.kf[0].p, { fa1: 75 }); lp.dur = 2000; return lp; }
    var h = holdFor(eq === 'machine' || eq === 'smith' ? 'bar' : eq, 'side');
    var A = stand({ h1: h.h, fa1: 90 }), B = stand({ hip: [0, -139], f1: [0, -14], fa1: 142, h1: h.h });
    var s = seq([A, B], 2000); s.hold = eq === 'machine' || eq === 'smith' || eq === 'bar' ? 'back' : h.hold; return s; } };
  P.legext = { he: 'פשיטת ברך', fn: function (eq) {
    var A = { hip: [0, -62], torso: -8, f1: [64, -2], h1: ['h', 10, 8], kb: 'U' }, B = { hip: [0, -62], torso: -8, f1: [122, -78], h1: ['h', 10, 8], kb: 'U' };
    /* ישיבה על כדור: רגל אחת עולה, השנייה על הרצפה */
    if (eq === 'ball') { A.torso = B.torso = 0; A.f2 = B.f2 = [58, 0]; A.kb2 = B.kb2 = 'R'; A.h1 = B.h1 = ['h', -6, 10];
      var bs = seq([A, B], 2600); bs.props = [{ k: 'ball', c: [-4, -32], r: 30 }]; return bs; }
    var s = seq([A, B], 2600); s.props = [{ k: 'seat' }]; s.hold = eq === 'band' ? 'bandleg' : 'pad'; return s; } };
  P.legcurl = { he: 'כפיפת ברך', fn: function (eq, v) {
    /* כדור / רצועות / סליידרים: על הגב, האגן למעלה, העקבים מתגלגלים אל
       העכוז — כפיפת ברך אמיתית. עד דצמבר 2026 הוצג כאן גשר */
    if (eq === 'ball' || eq === 'trx' || eq === 'other' || v === 'ball') {
      var fy = eq === 'ball' || eq === 'trx' ? -44 : -2;
      var C1 = { hip: [0, fy < -10 ? -34 : -26], torso: -104, f1: [118, fy], kb: 'U', fa1: 30, h1: [-10, -3], eb: 'U' };
      var C2 = { hip: [0, -56], torso: -120, f1: [58, fy], kb: 'U', fa1: 60, h1: [-10, -3], eb: 'U' };
      var cs = seq([C1, C2], 2600); cs.hold = eq === 'ball' ? 'ballfeet' : eq === 'trx' ? 'trxfeet' : null; return cs; }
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
  P.pushup = { he: 'שכיבת סמיכה', hev: { incline: 'שכיבות סמיכה בשיפוע', decline: 'שכיבות סמיכה בשיפוע שלילי' }, fn: function (eq, v) {
    /* הגוף קו ישר מהעקבים לכתפיים, מסתובב סביב כפות הרגליים; הידיים מתחת
       לכתפיים למעלה, והחזה כמעט נוגע ברצפה למטה. קודם הברכיים התכופפו
       בתחתית והרגליים לא הגיעו לרצפה בעליונה */
    var A = px(plk(25, -196, 0), { h1: [-10, 0] });
    var B = px(plk(5.2, -196, 0), { h1: [-10, 0] });
    /* פייק: אגן למעלה (V הפוך), הראש יורד אל בין הידיים */
    if (v === 'pike') { A = { hip: [-69, -114], torso: 110, f1: [-110, 0], h1: [0, 0], fa1: 150, kb: 'R', eb: 'L' };
      B = { hip: [-66, -104], torso: 140, f1: [-110, 0], h1: [0, 0], fa1: 150, kb: 'R', eb: 'L' }; }
    /* מהברכיים: הגוף מסתובב סביב הברך שעל הרצפה, השוקיים באוויר */
    if (v === 'knees') { A = { hip: [-57.7, -40], torso: 52.8, f1: [-154, -46.5], h1: [12, 0], fa1: 160, kb: 'D', eb: 'L' };
      B = { hip: [-46.9, -14], torso: 80, f1: [-154, -46.5], h1: [12, 0], fa1: 160, kb: 'D', eb: 'L' }; }
    /* בשיפוע: הידיים על ספסל (קל יותר) / שיפוע שלילי: כפות הרגליים על ספסל.
       עד דצמבר 2026 שתיהן צוירו כשכיבות סמיכה רגילות על הרצפה */
    if (v === 'incline') {
      var ic = seq([{ hip: [-48, -84], torso: 48, f1: [-142, 0], h1: [10, -48], fa1: 150, kb: 'U', eb: 'L' },
                    { hip: [-48, -62], torso: 66, f1: [-142, 0], h1: [10, -48], fa1: 150, kb: 'U', eb: 'L' }], 2400);
      ic.props = [bench(-14, -48, 50), { k: 'legs', r: [-10, -48, 42, 48] }]; return ic; }
    if (v === 'decline') {
      var dc = seq([px(plk(7.4, -200, -60), { h1: [-10, 0] }), px(plk(-7, -200, -60), { h1: [-10, 0] })], 2400);
      dc.props = [bench(-236, -48, 60), { k: 'legs', r: [-232, -48, 52, 48] }]; return dc; }
    /* על כדור: הידיים על הכדור (הגוף בשיפוע), או כפות הרגליים על הכדור */
    if (eq === 'ball' && !v) {
      var bh = seq([{ hip: [-48, -84], torso: 48, f1: [-142, 0], h1: [10, -50], fa1: 150, kb: 'U', eb: 'L' },
                    { hip: [-48, -62], torso: 66, f1: [-142, 0], h1: [10, -50], fa1: 150, kb: 'U', eb: 'L' }], 2400);
      bh.props = [{ k: 'ball', c: [10, -24], r: 24 }]; return bh; }
    if (eq === 'ball' && v === 'feet') {
      var bf = seq([{ hip: [-74, -73], torso: 78, f1: [-196, -48], h1: [-10, 0], fa1: 170, kb: 'U', eb: 'L' },
                    { hip: [-70, -43], torso: 92, f1: [-196, -48], h1: [-10, 0], fa1: 170, kb: 'U', eb: 'L' }], 2400);
      bf.hold = 'ballfeet'; return bf; }
    var s = seq([A, B], 2400); if (eq === 'band') s.xp = xPuBand; if (eq === 'trx') s.hold = 'trxhands';
    return s; } };
  /* "פלאנק" בלי תוספת = על האמות: המרפק מתחת לכתף, האמה על הרצפה, קו ישר
     מהכתף לקרסול. על ידיים ישרות רק כשהשם אומר (גבוה, נגיעות כתף, ...).
     עד דצמבר 2026 כל פלאנק צויר על ידיים ישרות */
  /* דצמבר 2026: "פלאנק עם ..." — לכל תרגיל התנועה שלו. עד אז נגיעות כתף,
     זחילת דוב, פלאנק לפייק, גרירת משקולת והושטת יד הראו כולם פלאנק סטטי */
  P.plank = { he: 'פלאנק', hev: { taps: 'פלאנק עם נגיעות כתף', reach: 'פלאנק עם הושטת יד', bear: 'זחילת דוב', bearb: 'הליכת דוב אחורה', pike: 'פלאנק לפייק',
    drag: 'פלאנק עם גרירת משקולת', lean: 'הטיית פלאנש', pppu: 'שכיבת סמיכה פסאודו-פלאנש', row: 'פלאנק עם חתירה' }, fn: function (eq, v) {
    var HP = { hip: [-82, -53], torso: 65, f1: [-196, 0], h1: [-10, 0], h2: [-17, 0], fa1: 160, kb: 'U', eb: 'L', eb2: 'L' };
    function hp(o) { return Object.assign({}, HP, o || {}); }
    /* נגיעות כתף: היד עולה מהרצפה אל הכתף הנגדית וחוזרת, לסירוגין. האגן לא זז */
    if (v === 'taps') {
      var t0 = hp({ z1: 28, z2: -28 });
      var tp = seq([t0, hp({ h1: ['s', 5, 7], eb: 'D', z1: -14, z2: -28 }), t0, hp({ h2: ['s', 1, 5], eb2: 'D', z1: 28, z2: 14 })], 3200); tp.wide = 8; return tp; }
    /* על האמות: יד אחת נשלחת ישר קדימה וחוזרת, לסירוגין */
    if (v === 'reach') {
      var f0 = { hip: [-76, -33], torso: 77.5, f1: [-198, -5], h1: [42, -4], h2: [36, -4], fa1: 160, kb: 'U', eb: 'D', eb2: 'D' };
      var rp = seq([f0, Object.assign({}, f0, { h1: ['s', 87, 6] }), f0, Object.assign({}, f0, { h2: ['s', 87, 6] })], 4400); rp.wide = 12; return rp; }
    /* זחילת דוב: על ארבע, הברכיים מעט מעל הרצפה, יד ורגל נגדית זזות יחד.
       היד והרגל שעל הרצפה נשארות עליה (הגוף עובר מעליהן), והשנייה מתרוממת
       ועוברת. אחורה — אותו דבר בכיוון ההפוך */
    if (v === 'bear' || v === 'bearb') {
      var st = 16, g = function (a, b, la, lb) { return { hip: [-76, -77], torso: 83.4, kb: 'D', kb2: 'D', eb: 'L', eb2: 'L', head: -14,
        h1: [a, -la], f2: [-132 + a, -14 - la], fa2: 150, h2: [b - 4, -lb], f1: [-130 + b, -14 - lb], fa1: 150 }; };
      var bp = [g(st, -st, 0, 0), g(0, 0, 0, 13), g(-st, st, 0, 0), g(0, 0, 13, 0)];
      if (v === 'bearb') bp.reverse();
      var bs0 = seq(bp, 2000); bs0.cyc = true; bs0.gz = 26; return bs0; }
    /* לפייק: כפות הידיים והרגליים במקום, האגן עולה ל-V הפוך וחוזר לפלאנק */
    if (v === 'pike') {
      var pk = seq([hp({ kb: '-' }), hp({ hip: [-133, -109], torso: 126, kb: '-', eb: 'L' })], 3400);
      pk.via = hp({ hip: [-103.4, -84.9], torso: 89, kb: '-' }); return pk; }
    /* גרירת משקולת: פלאנק גבוה, המשקולת מונחת לצד הגוף; היד הרחוקה ממנה
       עוברת מתחת לחזה, אוחזת וגוררת אותה לצד השני. ואז היד השנייה */
    if (v === 'drag') {
      var d0 = hp({ hip: [-82, -52], z1: 30, z2: -30 });
      var L1 = hp({ h2: [-38, -7], eb2: 'L', z1: 30, z2: 44 }), L2 = hp({ h2: [-38, -7], eb2: 'L', z1: 30, z2: -48 });
      var R1 = hp({ h1: [-38, -7], eb: 'L', z1: -44, z2: -30 }), R2 = hp({ h1: [-38, -7], eb: 'L', z1: 48, z2: -30 });
      var ds = seq([d0, L1, L2, d0, R1, R2], 6600); ds.wide = 16; ds.view0 = 'front';
      ds.parts = function (J, t) { var k = (t % 1) * 6, z = k < 1 ? 48 : k < 3 ? J.wrL[2] : k < 4 ? -48 : k < 6 ? J.wrR[2] : 48;
        if (k >= 1 && k < 2 && J.wrL[2] > 44) z = J.wrL[2]; if (k < 1) z = 46; if (k >= 3 && k < 4) z = -46;
        return [{ t: 'dbell', c: [-38, -9, z], fg: true, end: true }]; };
      return ds; }
    /* הטיית פלאנש: ידיים ישרות, מתגלגלים קדימה על הבהונות עד שהכתפיים
       הרבה לפני כפות הידיים, ומחזיקים */
    if (v === 'lean') {
      return seq([{ hip: [-65.7, -57.1], torso: 67.1, f1: [-181.7, -8], fa1: 130, h1: [0, 0], h2: [-6, 0], kb: 'U', eb: 'L' },
                  { hip: [-43.3, -55.3], torso: 70, f1: [-161.7, -12.2], fa1: 196, h1: [0, 0], h2: [-6, 0], kb: 'U', eb: 'L' }], 3600); }
    /* פסאודו-פלאנש: כפות הידיים ליד המותן, הכתפיים לפניהן גם למעלה וגם למטה */
    if (v === 'pppu') {
      return seq([{ hip: [-39.4, -54.6], torso: 70.2, f1: [-158, -12], fa1: 175, h1: [0, 0], h2: [-6, 0], kb: 'U', eb: 'U', eb2: 'U' },
                  { hip: [-31.9, -16.4], torso: 87.2, f1: [-157, -11], fa1: 175, h1: [0, 0], h2: [-6, 0], kb: 'U', eb: 'U', eb2: 'U' }], 2600); }
    /* עם משיכה: יד אחת חותרת אל המותן, השנייה תומכת, לסירוגין */
    if (v === 'row') {
      var w0 = hp({ h1: [-10, -8], h2: [-17, -8], hip: [-82, -57], torso: 64 });
      var rw = seq([w0, Object.assign({}, w0, { h1: ['s', -40, 34], eb: 'U' }), w0, Object.assign({}, w0, { h2: ['s', -40, 34], eb2: 'U' })], 4200); rw.wide = 14; rw.hold = 'hand';
      rw.parts = function (J) { return [{ t: 'dbell', c: J.wrL, back: true, end: true }]; }; return rw; }
    if (v === 'fore') {
      var F = { hip: [-76, -33], torso: 77.5, f1: [-198, -5], h1: [42, -4], fa1: 160, kb: 'U', eb: 'D', eb2: 'D' };
      /* אמות על כדור: המרפקים על הכדור, הגוף בשיפוע */
      if (eq === 'ball') { F = { hip: [-92, -50], torso: 64, f1: [-208, -4], h1: [22, -50], fa1: 160, kb: 'U', eb: 'D', eb2: 'D' };
        var bs = seq([F, Object.assign({}, F, { hip: [-92, -51.5], torso: 63.5 })], 3200); bs.props = [{ k: 'ball', c: [4, -26], r: 26 }]; return bs; }
      return seq([F, Object.assign({}, F, { hip: [-76, -34.5], torso: 77 })], 3200);
    }
    var A = { hip: [-82, -52], torso: 65, f1: [-196, 0], h1: [-10, 0], fa1: 160, kb: 'U', eb: 'L' };
    var B = { hip: [-82, -54], torso: 64, f1: [-196, 0], h1: [-10, 0], fa1: 160, kb: 'U', eb: 'L' };
    /* ברצועות: כפות הרגליים ברצועות, מורמות מהרצפה, וקו ישר מהכתף לקרסול
       (עד דצמבר 2026 הברכיים היו כפופות והאגן גבוה) */
    if (eq === 'trx') { A = Object.assign(A, { hip: [-85.4, -68], torso: 75.2, f1: [-207, -36], kb: '-' }); B = Object.assign(B, { hip: [-85.4, -69.5], torso: 74.2, f1: [-207, -36], kb: '-' });
      var ts = seq([A, B], 3200); ts.hold = 'trxfeet'; return ts; }
    return seq([A, B], 3200); } };
  /* גלגלת בטן מהברכיים: הידיים על הגלגלת מתחת לכתפיים, מגלגלים קדימה עד
     שהגוף כמעט ישר מהברך ועד הכתף וחוזרים. האגן נשאר בקו — לא נופל */
  P.rollout = { anat: true, he: 'גלגלת בטן', fn: function (eq) {
    /* הברך נעוצה ברצפה והירך מסתובבת סביבה. הזרועות ישרות מתחילת הגלגול ועד
       סופו — עד דצמבר 2026 המרפקים התקפלו באמצע עד שהאמות שכבו על הרצפה */
    function rp(hip, a, h, hd) { return { hip: hip, torso: a, f1: [-123, -13], fa1: 170, h1: h, head: hd }; }
    /* מהברכיים על כדור: הידיים על הכדור, הוא מתגלגל קדימה */
    if (eq === 'ball') {
      var bs = seq([rp([-53, -67.4], 50, [54, -52], 10), rp([-7.7, -38], 70, [150, -52], 4)], 3400); bs.via = rp([-26.2, -57], 62, [113, -52], 8); bs.hold = 'ballunder'; return bs; }
    var s = seq([rp([-51, -67], 65.8, [20, -12], 10), rp([-5.5, -34], 80, [151, -12], 2)], 3400); s.via = rp([-24.4, -55.8], 73, [107, -12], 6); s.hold = 'wheel'; return s; } };
  /* כפיפת אמות: יושבים, האמות על הירכיים וכפות הידיים מעבר לברכיים.
     רק שורש כף היד זז — המרפק והאמה לא זזים. הפוכה: אחיזה מלמעלה */
  P.wristcurl = { he: 'כפיפת שורש כף יד', hev: { rev: 'כפיפת שורש כף יד — אחיזה הפוכה' }, fn: function (eq, v) {
    var base = { hip: [0, -60], torso: 52, f1: [64, 0], f2: [58, 0], kb: 'R', kb2: 'R', h1: [78, -71], h2: [72, -71], eb: 'D', eb2: 'D', head: 26 };
    var lo = v === 'rev' ? -42 : -55, hi = v === 'rev' ? 28 : 48;
    var s = seq([Object.assign({}, base, { wf: lo }), Object.assign({}, base, { wf: hi })], 2000);
    s.props = [bench(-70, -58, 96), { k: 'legs', r: [-66, -58, 88, 58] }]; s.hold = eq === 'db' || eq === 'kb' ? 'hand' : 'smallplate'; return s; } };
  P.climber = { he: 'מטפס הרים', hev: { tuck: 'ברכיים לחזה בפלאנק' }, fn: function (eq, v) {
    /* ברך אחת נמשכת עד מתחת לחזה כשהשנייה ישרה מאחור, והרגליים מתחלפות באוויר.
       עד דצמבר 2026 הברך נשארה מתחת לאגן ושקעה ברצפה */
    if (v !== 'tuck') {
      var cb = function (f1, f2, hy) { return { hip: [-82, hy], torso: 74, f1: f1, f2: f2, h1: [-6, 0], fa1: 155, fa2: 155, kb: '-', kb2: '-', eb: 'L' }; };
      var inn = [-84, -17], bck = [-188, -2], md = [-140, -36], cs0 = flow([[cb(inn, bck, -66), 0.2, 0.3], [cb(md, md, -74), 0.2], [cb(bck, inn, -66), 0.2, 0.3], [cb(md, md, -74), 0.2]], 1300);
      cs0.gz = 26; return cs0; }
    /* ברכיים לחזה ברצועות: פלאנק, כפות הרגליים ברצועות, שתי הברכיים יחד */
    if (v === 'tuck') { /* כפות הידיים נשארות על הרצפה והכתפיים מעליהן; רק הברכיים והאגן זזים */
      var T1 = { hip: [-85.4, -68], torso: 75.2, f1: [-207, -36], h1: [-10, 0], fa1: 160, kb: '-', eb: 'L' };
      var ts = seq([T1, Object.assign({}, T1, { hip: [-86.8, -74.5], torso: 80, f1: [-122, -38], fa1: 175 })], 2200); ts.hold = eq === 'trx' ? 'trxfeet' : null; return ts; }
    var A = { hip: [-82, -53], torso: 65, f1: [-120, -24], f2: [-196, 0], h1: [-10, 0], fa1: 160, fa2: 160, kb: 'D', kb2: 'U', eb: 'L' };
    var B = { hip: [-82, -53], torso: 65, f1: [-196, 0], f2: [-120, -24], h1: [-10, 0], fa1: 160, fa2: 160, kb: 'U', kb2: 'D', eb: 'L' };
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
  P.press = { he: 'לחיצה בשכיבה', hev: { stand: 'לחיצת חזה בעמידה' }, fn: function (eq, v) {
    /* בעמידה: צעד קדימה, הידיים יוצאות מהחזה קדימה. כבל / גומייה מאחור,
       לנדמיין — המוט נשען על ציר ברצפה מאחור, סבנד — צלחת בין הכפות */
    if (v === 'stand') {
      var SA = stand({ torso: 8, f1: [24, 0], f2: [-40, 0], h1: ['s', 14, 24], eb: 'D' }), SB = stand({ torso: 10, f1: [24, 0], f2: [-40, 0], h1: ['s', 84, 16], eb: 'D' });
      var ss = seq([SA, SB], 2400); ss.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'bandback' : eq === 'bar' ? 'lmine' : eq === 'machine' || eq === 'other' ? 'smallplate' : 'hand';
      ss.cable = [-150, -122]; return ss; }
    var t = v === 'incline' ? -62 : v === 'decline' ? -100 : -90;
    var A = { hip: [40, -58], torso: t, f1: [104, 0], h1: ['s', 6, -86], kb: 'U', eb: 'D' };
    var B = { hip: [40, -58], torso: t, f1: [104, 0], h1: ['s', 24, -16], kb: 'U', eb: 'D' };
    /* לחיצת רצפה: שוכבים על הרצפה, המרפקים נעצרים ברצפה */
    if (v === 'floor') { A.hip = B.hip = [40, -10]; A.f1 = B.f1 = [100, 0]; B.h1 = ['s', 30, -30]; }
    var s = seq([A, B], 2600); s.props = v === 'floor' ? [] : [{ k: 'pbench', v: v || 'flat' }];
    /* על כדור פיזיו: הכתפיים על הכדור, האגן גבוה, כפות הרגליים על הרצפה */
    if (eq === 'ball' && !v) s.props = [{ k: 'ball', c: [-36, -28], r: 30 }];
    s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'band' ? 'bandback' : eq === 'machine' ? 'handle' : 'hand';
    if (eq === 'smith') s.props.push({ k: 'rails' }); return s; } };
  P.fly = { he: 'פרפר', fn: function (eq, v) {
    /* ברצועות: הגוף נוטה קדימה, הזרועות נפתחות לצדדים (מהצד — מתקצרות) ונסגרות מול החזה */
    if (eq === 'trx') { var TA = { hip: [70, -104], torso: 38, f1: [0, 0], kb: 'R', h1: ['s', 8, 10], eb: 'D', ah: 0.35, fs: 0.5 };
      var TB = { hip: [42, -118], torso: 22, f1: [0, 0], kb: 'R', h1: ['s', 82, -22], eb: 'D', ah: 1 };
      var tf = seq([TA, TB], 2600); tf.hold = 'trxhands'; return tf; }
    if (eq === 'cable' && v !== 'lying') {
      /* קרוס אובר מלפנים: הכבלים מגלגלות גבוהות בשני הצדדים, הידיים נסגרות
         בקשת עד שהן נפגשות מול הבטן — הזרועות מתקצרות כשהן באות לקראתנו */
      var XA = fstand({ f1: [20, 0], f2: [-20, 0], h1: ['s', 84, -26], h2: ['s', -84, -26], eb: 'D', eb2: 'D' });
      var XB = fstand({ f1: [20, 0], f2: [-20, 0], ah: 0.55, h1: ['s', -12, 44], h2: ['s', 12, 44], eb: 'D', eb2: 'D', shy: -3 });
      var xs = front(seq([XA, XB], 2600)); xs.hold = 'xcable'; return xs;
    }
    if (eq === 'machine') {
      var A1 = { hip: [0, -62], torso: eq === 'cable' ? 14 : 0, f1: [52, 0], h1: ['s', -18, 30], eb: 'D' };
      var B1 = { hip: [0, -62], torso: eq === 'cable' ? 14 : 0, f1: [52, 0], h1: ['s', 74, 26], eb: 'D' };
      if (eq === 'cable') { A1.hip = B1.hip = [0, -125]; A1.f1 = B1.f1 = [0, 0]; A1.f2 = B1.f2 = [-50, 0]; }
      var s1 = seq([A1, B1], 2600); s1.props = eq === 'machine' ? [{ k: 'seat' }] : []; s1.hold = eq === 'cable' ? 'cable' : 'handle';
      s1.cable = [-60, -260]; return s1; }
    var A = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', 0, -84], kb: 'U', eb: 'D' };
    var B = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', -8, 2], kb: 'U', eb: 'D' };
    var s = seq([A, B], 2800); s.props = [{ k: 'pbench', v: 'flat' }]; s.hold = 'hand';
    /* בכבלים בשכיבה: הכבל יורד מהידיים אל גלגלת נמוכה בצד הספסל */
    if (eq === 'cable') { s.hold = 'cable'; s.cable = [-40, -6]; }
    return s; } };
  /* פולאובר: משקולת אחת בשתי הידיים מעל החזה, מרפקים מעט כפופים וקבועים,
     הזרועות יורדות בקשת אל מאחורי הראש עד קו הספסל וחוזרות. במכונה:
     בישיבה, המרפקים על הכריות יורדים מעל הראש אל הבטן. בכבל = משיכה
     בזרועות ישרות. עד דצמבר 2026: משקולת ביד אחת וזרועות נעולות, ובכבל
     ובמכונה — שכיבה בלי כבל ובלי מכונה */
  P.pullover = { he: 'פולאובר', fn: function (eq) {
    if (eq === 'cable' || eq === 'band') return P.straightpull.fn(eq);
    if (eq === 'machine') {
      var MA = { hip: [0, -62], torso: -4, f1: [56, 0], f2: [50, 0], h1: ['s', -14, -80], h2: ['s', -14, -80], eb: 'L', eb2: 'L' };
      var MB = { hip: [0, -62], torso: -2, f1: [56, 0], f2: [50, 0], h1: ['s', 34, 44], h2: ['s', 34, 44], eb: 'L', eb2: 'L' };
      var ms = seq([MA, MB], 2800); ms.props = [{ k: 'seat' }]; ms.hold = 'handle'; return ms;
    }
    var A = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', 4, -86], h2: ['s', 4, -86], kb: 'U', eb: '+', eb2: '+' };
    var B = { hip: [40, -58], torso: -90, f1: [104, 0], h1: ['s', -86, -6], h2: ['s', -86, -6], kb: 'U', eb: '+', eb2: '+' };
    var s = seq([A, B], 3000); s.props = [{ k: 'pbench', v: 'flat' }]; s.hold = eq === 'bar' ? 'plate' : 'onedb'; return s; } };
  P.ohp = { he: 'לחיצת כתפיים', hev: { db: 'לחיצת כתפיים במשקולות' }, fn: function (eq, v) {
    if (v === 'db' || v === 'dbstand') {
      /* משקולות מלפנים: המרפקים בגובה הכתפיים והאמות זקופות, לוחצים עד מעל
         הראש והמשקולות מתקרבות. יושבים עם גב משענת; "בעמידה" — עומדים */
      var seat = v === 'dbstand' ? { hip: [0, -125], f1: [20, 0], f2: [-20, 0], kb: 'R', kb2: 'L', torso: 0, fa1: 90, fa2: 90, eb: 'D', eb2: 'D' }
        : { hip: [0, -80], th: 0.3, f1: [22, 1], f2: [-22, 1], kb: 'R', kb2: 'L', torso: 0, fa1: 90, fa2: 90, eb: 'D', eb2: 'D' };
      var DA = Object.assign({}, seat, { h1: ['s', 44, -40], h2: ['s', -44, -40] }), DB = Object.assign({}, seat, { h1: ['s', 14, -86], h2: ['s', -14, -86] });
      var ds = front(seq([DA, DB], 2600)); ds.props = v === 'dbstand' ? [] : [{ k: 'fback' }, { k: 'fseat' }]; ds.hold = eq === 'kb' ? 'hkb' : 'hdb'; return ds;
    }
    var seated = v === 'seated';
    var base = seated ? { hip: [0, -62], torso: 0, f1: [60, 0], kb: 'R' } : { hip: [0, -125.8], torso: 0, f1: [0, 0] };
    if (v === 'kneel') base = { hip: [-8, -64], torso: 0, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D' };
    /* לחיצת Z: יושבים על הרצפה, רגליים ישרות קדימה, בלי משענת */
    if (v === 'z') base = { hip: [0, -14], torso: 0, f1: [124, -4], fa1: 20, kb: 'U' };
    /* עמדת פתיחה (front rack): האמות אנכיות, המרפקים מתחת למוט ומעט לפניו.
       עד דצמבר 2026 המרפק היה מעל הכתף והאמה הצביעה מטה, ובמהלך הלחיצה
       המרפק עבר מלפנים לאחור — '+' שומר את המרפק תמיד בצד הקדמי של הקו */
    var A = Object.assign({}, base, { h1: ['s', 20, 0], eb: '+', eb2: '+' }), B = Object.assign({}, base, { h1: ['s', -1, -88], eb: '+', eb2: '+' });
    var s = seq([A, B], 2600); if (seated) s.props = [{ k: 'seat' }];
    /* המוט עולה ישר מול הפנים, הראש זז מעט אחורה ואז חוזר מתחת למוט */
    s.via = Object.assign({}, base, { h1: ['s', 12, -42], eb: '+', eb2: '+', head: -14, torso: (base.torso || 0) - 3 });
    s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'band' ? 'bandfoot' : eq === 'machine' ? 'handle' : eq === 'cable' ? 'cable' : eq === 'lmine' ? 'lmine' : 'hand';
    /* לנדמיין: הלחיצה באלכסון — קדימה ולמעלה, בקשת של המוט */
    if (eq === 'lmine') { s.kf[1].p = Object.assign({}, s.kf[1].p, { h1: ['s', 50, -66] }); s.via = null; }
    s.cable = [20, 0]; if (eq === 'smith') s.props = (s.props || []).concat([{ k: 'rails' }]); return s; } };
  P.raise = { he: 'הרחקה / הנפה', fn: function (eq, v) {
    var up = v === 'front' ? ['s', 84, 2] : ['s', 40, 10];
    var A = stand({ h1: ['s', 6, 86] }), B = stand({ h1: up });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfoot' : eq === 'machine' ? 'handle' : eq === 'bar' ? 'plate' : 'hand'; s.cable = [-20, -4]; return s; } };
  P.reardelt = { he: 'כתף אחורית', fn: function (eq, v) {
    if (v === 'chest') {
      var hp = [-34, -96], CA = { hip: hp, torso: 50, f1: [6, 0], kb: 'R', h1: ['s', 0, 86], eb: 'L' }, CB = Object.assign({}, CA, { h1: ['s', -44, 28], eb: 'U' });
      var cs = seq([CA, CB], 2600); cs.props = [chestPad(hp, 50)]; cs.hold = 'hand'; return cs;
    }
    var A = stand({ hip: [-52, -108], torso: 70, h1: ['s', -4, 86] }), B = stand({ hip: [-52, -108], torso: 70, h1: ['s', -42, 26], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'hand'; s.cable = [80, -10]; return s; } };
  /* פייס פול: הידיים מגיעות לפנים והמרפקים נפתחים הצידה בגובה הכתף —
     מהצד הזרוע העליונה נראית קצרה (ah). עד אוקטובר 2026 המרפק הצביע
     מעל הראש באמצע התנועה. */
  /* פייס פול מאחור: הגב אלינו והכבל מולו. בהתחלה הזרועות מושטות אל החבל
     (מקוצרות — הן פונות הרחק מאיתנו), ובסוף המרפקים גבוהים בצדדים, האמות
     זקופות והידיים ליד האוזניים — הרחקה אופקית, סיבוב חיצוני ונסיגת שכמות */
  P.facepull = { he: 'פייס פול', fn: function (eq) {
    /* '+' / '-': המרפק נשאר בצד החיצוני לאורך כל התנועה (עם 'D' הוא עבר פנימה ולמעלה) */
    var A = fstand({ f1: [16, 0], f2: [-16, 0], ah: 0.32, h1: ['s', 7, -6], h2: ['s', -7, -6], eb: '+', eb2: '-' });
    var B = fstand({ f1: [16, 0], f2: [-16, 0], ah: 1, shy: 2, h1: ['s', 34, -44], h2: ['s', -34, -44], eb: '+', eb2: '-' });
    var s = front(seq([A, B], 2800)); s.back = true; s.hold = eq === 'band' ? 'faceband' : 'facerope'; return s; } };
  P.shrug = { he: 'שראגס', fn: function (eq) {
    /* מאחור: הכתפיים עולות אל האוזניים — הטרפז העליון בעבודה */
    if (eq !== 'cable') {
      var FA = fstand({ f1: [16, 0], f2: [-16, 0], h1: ['s', 8, 86], h2: ['s', -8, 86] }), FB = fstand({ f1: [16, 0], f2: [-16, 0], shy: 13, h1: ['s', 8, 86], h2: ['s', -8, 86] });
      var fs = front(seq([FA, FB], 2000)); fs.back = true; fs.hold = eq === 'bar' || eq === 'smith' ? 'fbarlow' : eq === 'bw' ? null : 'enddb'; return fs;
    }
    var A = stand({ h1: HANG }), B = stand({ shy: 12, h1: ['s', 4, 86] });
    var s = seq([A, B], 2000); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'cable' ? 'cable' : 'hand'; s.cable = [10, -2]; return s; } };
  P.uprow = { he: 'אפרייט רואו', fn: function (eq) {
    if (eq !== 'cable') {
      /* מלפנים: הידיים צמודות למרכז, המרפקים מובילים החוצה ולמעלה עד גובה הכתף */
      var UA = fstand({ f1: [18, 0], f2: [-18, 0], h1: ['s', 8, 84], h2: ['s', -8, 84], eb: 'R', eb2: 'L' });
      var UB = fstand({ f1: [18, 0], f2: [-18, 0], h1: ['s', 8, 14], h2: ['s', -8, 14], eb: 'R', eb2: 'L' });
      var us = front(seq([UA, UB], 2600)); us.hold = eq === 'bar' || eq === 'smith' ? 'fbarshort' : 'hdb'; return us;
    }
    var A = stand({ h1: ['s', 8, 84] }), B = stand({ h1: ['s', 12, 10], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'bar' ? 'plate' : 'hand'; s.cable = [14, -2]; return s; } };
  /* כרית משופעת מתחת לחזה (חתירה / כתף אחורית בשכיבה על ספסל בשיפוע) */
  function chestPad(hip, torso) {
    var r = torso * Math.PI / 180, d = [Math.sin(r), -Math.cos(r)], n = [Math.cos(r), Math.sin(r)];
    var a = [hip[0] + n[0] * 17 - d[0] * 6, hip[1] + n[1] * 17 - d[1] * 6], b = [hip[0] + n[0] * 17 + d[0] * 74, hip[1] + n[1] * 17 + d[1] * 74];
    return { k: 'ipad', a: a, b: b };
  }
  P.row = { he: 'חתירה', hev: { chest: 'חתירה בשכיבה על ספסל בשיפוע', one: 'חתירה בכבל ביד אחת', seal: 'חתירת כלב ים', paddle: 'חתירת גלישה על ספסל',
    onedb: 'חתירה ביד אחת על ספסל', gorilla: 'חתירת גורילה', meadows: 'חתירת מדוז', tbar: 'חתירה במוט T', pendlay: 'חתירת פנדליי', yates: 'חתירת ייטס',
    onekb: 'חתירת קטלבל ביד אחת בהטיה', rdlrow: 'דדליפט רומני וחתירה', lungerow: 'לאנג׳ לאחור עם חתירה', water: 'משיכת מים אחורה' }, fn: function (eq, v) {
    /* יד אחת: היד והברך של הצד הרחוק על הספסל, הרגל הקרובה על הרצפה, המשקולת
       יורדת עד יד ישרה ועולה אל המותן. עד דצמבר 2026 — שתי ידיים בהטיה */
    if (v === 'onedb') {
      var o1 = { hip: [-40, -112], torso: 79, f1: [-70, 0], kb: 'R', f2: [-98, -55], fa2: 180, kb2: 'D', h1: ['s', 0, 87], h2: [40, -50], eb: 'U', eb2: 'L', head: -8 };
      var od = seq([o1, Object.assign({}, o1, { h1: ['s', -44, 36], torso: 77 })], 2600); od.props = [bench(-116, -48, 172), { k: 'legs', r: [-108, -48, 156, 48] }]; od.hold = 'parts';
      od.parts = function (J) { return [eq === 'kb' ? { t: 'bell', c: J.wrR, o: [0, 15, 0], fg: true } : { t: 'dbell', c: J.wrR, fg: true }]; }; return od; }
    /* גורילה: שני קטלבלים על הרצפה בין כפות הרגליים, אגן נמוך; יד אחת חותרת
       והשנייה לוחצת על הקטלבל שנשאר על הרצפה, לסירוגין */
    if (v === 'gorilla') {
      var g0 = stand({ hip: [-46, -80], torso: 70, h1: [23, -28], h2: [19, -28], eb: 'U', eb2: 'U', head: -10 });
      var go = seq([g0, Object.assign({}, g0, { h1: ['s', -42, 30], torso: 67 }), g0, Object.assign({}, g0, { h2: ['s', -42, 30], torso: 67 })], 4200); go.wide = 24; go.gz = 13; go.hold = 'parts';
      go.parts = function (J) { return [{ t: 'bell', c: J.wrR, o: [0, 15, 0], fg: true }, { t: 'bell', c: J.wrL, o: [0, 15, 0], back: true }]; }; return named(go, 'c:משיכה|e:הורדה|c:משיכה|e:הורדה'); }
    /* מדוז: עומדים בצד המוט שקצהו נעוץ בלנדמיין, רגליים מפוסקות קדימה-אחורה, יד
       אחת אוחזת בקצה המוט והשנייה נשענת על הברך הקדמית */
    if (v === 'meadows') {
      var me = { hip: [-16, -102], torso: 66, f1: [-52, 0], fa1: 90, kb: 'R', f2: [36, 0], kb2: 'R', h1: ['s', -4, 84], h2: [30, -66], eb: 'U', eb2: 'U', head: -10 };
      var ms = seq([me, Object.assign({}, me, { h1: ['s', -38, 28], torso: 64 })], 2600); ms.hold = 'parts';
      ms.parts = function (J) { var w = J.wrR, p = v3(w[0] + 62, -3, -170); function at3(f) { return mMid(w, p, f); }
        /* המוט בשני קטעים: קטע אחד גבוה היה נחשב מלפנים לעמוד של מכונה ונעלם בשיא המשיכה */
        return [mT(at3(0.5), p, 4.4, { keep: 1, col: GC.sleeve, back: true }), mT(at3(-0.05), at3(0.5), 4.4, { keep: 1, col: GC.sleeve, back: true }), mDisc(at3(0.09), 20, at3(0.09)[2], { col: '#202126', back: true }), mDisc(at3(0.12), 20, at3(0.12)[2], { col: '#202126', back: true }), mBox(p[0] - 10, p[0] + 10, -8, 2, -180, -160, MS.steelD, { back: true }), mGrip(at3(-0.04), at3(0.03), { fg: true })]; };
      return ms; }
    /* קטלבל ביד אחת בעמידה: רגל אחת קדימה, היד השנייה נשענת על הברך הקדמית,
       הגב ישר והקטלבל נמשך מיד ישרה אל הטבור */
    if (v === 'onekb') {
      var k0 = { hip: [-20, -104], torso: 68, f1: [-56, 0], kb: 'R', f2: [34, 0], kb2: 'R', h1: ['s', -4, 87], h2: [28, -66], eb: 'U', eb2: 'U', head: -10 };
      var ko = seq([k0, Object.assign({}, k0, { h1: ['s', -44, 34], torso: 66 })], 2600); ko.hold = 'parts'; ko.wide = 6;
      ko.parts = function (J) { return [{ t: 'bell', c: J.wrR, o: [0, 15, 0], fg: true }]; }; return ko; }
    /* מוט T: המוט בין הרגליים, קצהו נעוץ ברצפה מאחור והצלחות מלפנים, אחיזה צרה */
    if (v === 'tbar') {
      var t0 = stand({ hip: [-50, -102], torso: 58, h1: ['s', -10, 86], eb: 'L', head: -10 }), tr = seq([t0, Object.assign({}, t0, { h1: ['s', -36, 42], eb: 'U' })], 2600); tr.hold = 'parts'; tr.gz = 9; tr.wide = 12;
      tr.parts = function (J) { var w = mMid(J.wrR, J.wrL), p = v3(-190, -3, 0), d = u2(p, w), c = [w[0] + d[0] * 10, w[1] + d[1] * 10 + 8, 0]; function q(k) { return v3(c[0] + d[0] * k, c[1] + d[1] * k, 0); }
        return [mT(p, mMid(p, q(44), 0.5), 4.4, { keep: 1, col: GC.shaft, back: true }), mT(mMid(p, q(44), 0.5), q(44), 4.4, { keep: 1, col: GC.shaft, back: true }), mDisc(q(26), 21, 0, { col: '#202126', fg: true }), mDisc(q(32), 21, 0, { col: '#202126', fg: true }), mBox(-200, -180, -8, 2, -10, 10, MS.steelD, { back: true }),
          mGrip(v3(w[0] - 7, w[1], 9), v3(w[0] + 7, w[1], 9), { fg: true }), mGrip(v3(w[0] - 7, w[1], -9), v3(w[0] + 7, w[1], -9), { back: true })]; };
      tr.ext = [[-196, -4, 0]]; return tr; }
    /* פנדליי: הגב כמעט מקביל לרצפה, המוט מתחיל מהרצפה בכל חזרה ונמשך מהר אל
       החזה התחתון. ייטס: הגו זקוף יותר (כ-45°) והמוט נמשך אל הבטן */
    if (v === 'pendlay') {
      var p0 = stand({ hip: [-56, -100], torso: 80, h1: [14, -27], eb: 'L', head: -12 }), pn = flow([[p0, 0.5, 0.35], [Object.assign({}, p0, { h1: ['s', -26, 25], eb: 'U' }), 0.8, 0.12]], 2600); pn.hold = 'plate'; pn.plateR = 27; return pn; }
    if (v === 'yates') {
      var y0 = stand({ hip: [-34, -116], torso: 40, h1: ['s', -4, 87], eb: 'L' }), ya = seq([y0, Object.assign({}, y0, { h1: ['s', -32, 46], eb: 'L' })], 2600); ya.hold = 'plate'; return ya; }
    /* דדליפט רומני, ובתחתית חתירה: עמידה, ירידה בגב ישר, משיכה, הורדה, ועמידה */
    if (v === 'rdlrow') {
      var r0 = stand({ h1: ['s', 4, 86], eb: 'L' }), r1 = stand({ hip: [-54, -110], torso: 70, h1: ['s', -6, 86], eb: 'L', head: -8 }), r2 = Object.assign({}, r1, { h1: ['s', -42, 42], eb: 'U' });
      var rr = flow([[r0, 1.3, 0.25], [r1, 0.8, 0.15], [r2, 0.8, 0.25], [r1, 0.9, 0.15]], 5200); rr.hold = 'hand'; return named(rr, 'e:ירידה|c:משיכה|e:הורדה|c:עלייה'); }
    /* צעד אחורה ללאנג׳ בידיים ישרות, ובתחתית מושכים את הגומייה אל הגוף */
    if (v === 'lungerow') {
      var l0 = { hip: [0, -125], torso: 2, f1: [6, 0], f2: [-2, 0], kb: 'R', kb2: 'R', h1: ['s', 84, 16], eb: 'D' }, lm = Object.assign({}, l0, { hip: [-12, -106], f2: [-44, -16], fa2: 120 });
      var l1 = Object.assign({}, l0, { hip: [-41, -70], torso: 5, f2: [-92, 0], fa2: 125, kb2: 'D', h1: ['s', 84, 14] }), l2 = Object.assign({}, l1, { h1: ['s', -10, 40], eb: 'L' });
      var lr = flow([[l0, 0.6, 0.25], [lm, 0.6], [l1, 0.7, 0.12], [l2, 0.7, 0.25], [l1, 0.6, 0.1], [lm, 0.6]], 5000); lr.hold = 'band'; lr.cable = [190, -116]; return named(lr, 'e:צעד אחורה|e:ירידה|c:משיכה|e:שחרור|c:עלייה|c:עלייה'); }
    /* במים: עומדים זקוף, כפות הידיים פתוחות, והזרועות גורפות את המים מלפנים אל
       מאחורי הירכיים */
    if (v === 'water') {
      var q0 = stand({ torso: 10, hip: [-8, -124], f2: [-36, 0], h1: ['s', 80, 34], eb: 'D' }), wq = seq([q0, Object.assign({}, q0, { h1: ['s', -38, 78], eb: 'L' })], 2400); wq.water = -184; return wq; }
    /* כלב ים: שוכבים על הבטן על ספסל גבוה, הזרועות תלויות ומושכות למעלה.
       חתירת גלישה: אותה שכיבה, הידיים חותרות לסירוגין כמו על הגלשן */
    if (v === 'seal' || v === 'paddle') {
      var base = { hip: [-40, -112], torso: 90, f1: [-162, -106], fa1: 185, kb: 'U' };
      if (v === 'paddle') { var P1 = Object.assign({}, base, { h1: ['s', 52, 68], eb: 'D', h2: ['s', -64, 34], eb2: 'U' }), P2 = Object.assign({}, base, { h1: ['s', -64, 34], eb: 'U', h2: ['s', 52, 68], eb2: 'D' });
        var pd = seq([P1, P2], 1400); pd.cyc = true; pd.props = [bench(-120, -100, 140), { k: 'legs', r: [-114, -100, 126, 100] }]; pd.hold = eq === 'band' ? 'band' : null; pd.cable = [220, -60]; return pd; }
      var SA = Object.assign({}, base, { h1: ['s', 2, 86], eb: 'L' }), SB = Object.assign({}, base, { h1: ['s', -36, 34], eb: 'U' });
      var se = seq([SA, SB], 2600); se.props = [bench(-120, -100, 160), { k: 'legs', r: [-114, -100, 146, 100] }]; se.hold = eq === 'bar' ? 'plate' : 'hand'; return se; }
    if (v === 'chest') {
      var hp = [-34, -96], CA = { hip: hp, torso: 50, f1: [6, 0], kb: 'R', h1: ['s', 0, 86], eb: 'L' }, CB = Object.assign({}, CA, { h1: ['s', -40, 40], eb: 'U' });
      var cs = seq([CA, CB], 2600); cs.props = [chestPad(hp, 50)]; cs.hold = eq === 'bar' ? 'plate' : 'hand'; return cs;
    }
    if (eq === 'cable' && v === 'one') {
      /* בעמידה, רגל אחת קדימה, הכבל בגובה המותן מלפנים */
      var OA = stand({ torso: 16, f2: [-46, 0], h1: ['s', 84, 14], eb: 'D' }), OB = stand({ torso: 12, f2: [-46, 0], h1: ['s', -6, 44], eb: 'L' });
      var os = seq([OA, OB], 2400); os.hold = 'cable'; os.cable = [190, -104]; return os;
    }
    var A = stand({ hip: [-52, -108], torso: 68, h1: ['s', -6, 86] }), B = stand({ hip: [-52, -108], torso: 68, h1: ['s', -42, 44], eb: 'U' });
    var s = seq([A, B], 2600); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'band' ? 'bandfoot' : eq === 'kb' ? 'kb' : 'hand'; return s; } };
  P.seatedrow = { he: 'חתירה בישיבה', hev: { high: 'חתירה בכבל גבוה לפנים', one: 'חתירה במכונה ביד אחת', upper: 'חתירת גב עליון במכונה', wide: 'חתירה בישיבה באחיזה רחבה' }, fn: function (eq, v) {
    if (v) {
      var b0 = { hip: [0, -30], torso: 6, f1: [110, -26], h1: ['s', 86, 12], kb: 'U', eb: 'L' }, b1 = Object.assign({}, b0, { torso: -5 }), bs;
      /* כבל גבוה אל הפנים: המרפקים גבוהים ולצדדים, הידיים מסיימות ליד הפנים */
      if (v === 'high') { b0.h1 = ['s', 84, -26]; b0.eb = 'D'; b0.ah = b1.ah = 0.96; Object.assign(b1, { h1: ['s', 26, -20], eb: 'U', ah: 0.6 }); }
      /* אחיזה רחבה / גב עליון: המרפקים יוצאים לצדדים בגובה החזה (הזרוע פונה אלינו ונראית קצרה) */
      else if (v === 'upper' || v === 'wide') { b0.h1 = ['s', 86, v === 'wide' ? 14 : 6]; b0.ah = 1; Object.assign(b1, { h1: ['s', 22, v === 'wide' ? 26 : 12], eb: 'D', ah: 0.62 }); }
      /* יד אחת: היד השנייה נשארת ישרה על הידית, הגו לא מסתובב */
      else { b0.torso = b1.torso = 2; b0.h2 = b1.h2 = ['s', 84, 12]; b0.eb2 = b1.eb2 = 'D'; b1.h1 = ['s', 14, 42]; }
      bs = seq([b0, b1], 2600); if (v === 'wide') bs.gz = 40; if (v === 'high') bs.gz = 14; bs.hold = eq === 'machine' ? 'handle' : 'cable'; bs.cable = [190, v === 'high' ? -130 : -40];
      bs.props = eq === 'machine' ? [{ k: 'seat', low: true }] : [{ k: 'plate', r: [116, -60, 8, 60] }]; return bs; }
    var A = { hip: [0, -30], torso: 8, f1: [110, -26], h1: ['s', 86, 12], kb: 'U', eb: 'L' }, B = { hip: [0, -30], torso: -6, f1: [110, -26], h1: ['s', 18, 42], kb: 'U', eb: 'L' };
    var s = seq([A, B], 2600); s.hold = eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'cable'; s.cable = [190, -40];
    s.props = eq === 'machine' ? [{ k: 'seat', low: true }] : [{ k: 'plate', r: [116, -60, 8, 60] }]; return s; } };
  P.invrow = { he: 'חתירה הפוכה', hev: { feet: 'חתירה הפוכה ברגליים מורמות', one: 'חתירה ברצועות ביד אחת' }, fn: function (eq, v) {
    /* הגוף קו ישר אחד מהעקב לכתף שמסתובב סביב העקבים (g — כמה מעלות הוא מורם),
       והמוט מגיע אל החזה. עד דצמבר 2026 הברכיים התכופפו, האגן צנח ליד הרצפה,
       והמוט הגיע אל הצוואר; ולפני כן הדמות שכבה על הבטן */
    function bodyAt(g, ft, o) {
      var c = Math.cos(g * Math.PI / 180), q = Math.sin(g * Math.PI / 180);
      return Object.assign({ hip: [ft[0] - 125.9 * c, ft[1] - 125.9 * q], torso: g - 90, f1: ft, fa1: 10, kb: '-', eb: '+', eb2: '+', head: 6 }, o);
    }
    var FL = [202.8, 0];
    /* רגליים מורמות: העקבים על ספסל, הגוף אופקי — קשה יותר */
    if (v === 'feet') {
      var FB = [202.9, -57.7], fh = { h1: [22, -110], fa1: 0 }, fe = seq([bodyAt(-8.5, FB, fh), bodyAt(11.5, FB, fh)], 2600); fe.via = bodyAt(1.5, FB, fh);
      fe.props = [{ k: 'hbar', y: -110 }, bench(182, -48, 60), { k: 'legs', r: [186, -48, 52, 48] }]; return fe; }
    /* ברצועות: ידית אחת או שתיים, מיד ישרה בקו הרצועה ועד צד החזה */
    var ST = [bodyAt(8, FL, { h1: ['s', 16.9, -86.2] }), bodyAt(33, FL, { h1: ['s', 19.5, 1] }), bodyAt(20.5, FL, { h1: ['s', 22, -42] })];
    if (v === 'one') {
      /* היד השנייה על המותן, והאגן לא מסתובב */
      ST.forEach(function (q) { q.h2 = ['h', -12, -14]; }); var oi = seq(ST.slice(0, 2), 2600); oi.via = ST[2];
      oi.hold = 'parts'; oi.wide = 14; oi.parts = function (J) { var w = J.wrR; return [mCab(w, v3(60, -330, 0), { w: 2.6, col: '#D7B65A', fg: true }), mGrip(v3(w[0], w[1], w[2] - 9), v3(w[0], w[1], w[2] + 9), { fg: true })]; }; oi.ext = [[50, -240, 0]]; return oi; }
    if (eq === 'trx') { var tr = seq(ST.slice(0, 2), 2600); tr.via = ST[2]; tr.hold = 'trxhands'; return tr; }
    var s = seq([bodyAt(9.4, FL, { h1: [48, -108] }), bodyAt(30, FL, { h1: [48, -108] })], 2600); s.via = bodyAt(19.7, FL, { h1: [48, -108] }); s.props = [{ k: 'hbar', y: -108 }]; return s; } };
  P.pulldown = { he: 'משיכה לחזה', fn: function (eq, v) {
    if (v !== 'side' && eq !== 'band') {
      /* מאחור: יושבים, המוט רחב למעלה ויורד עד החזה העליון; הכבל עולה מאמצע המוט */
      var seat = { hip: [0, -80], th: 0.3, f1: [22, 1], f2: [-22, 1], kb: 'R', kb2: 'L', torso: 0, fa1: 90, fa2: 90, eb: 'D', eb2: 'D' };
      var LA = Object.assign({}, seat, { h1: [50, -238], h2: [-50, -238] }), LB = Object.assign({}, seat, { h1: [46, -150], h2: [-46, -150], torso: -2 });
      var ls = front(seq([LA, LB], 2600)); ls.back = true; ls.props = [{ k: 'fseat' }]; ls.hold = 'latbar'; return ls;
    }
    var A = { hip: [0, -62], torso: -10, f1: [56, 0], h1: ['s', 10, -86], eb: 'R' }, B = { hip: [0, -62], torso: -14, f1: [56, 0], h1: ['s', 12, -2], eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'seat' }]; s.hold = eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'cable';
    s.cable = [20, -330]; return s; } };
  /* מתח מאחור: אחיזה רחבה, הגב אלינו — רואים את הרחב הגבי, את השכמות
     יורדות ואת המרפקים יורדים לצדדים בצורת W. סנטר / אחיזה צרה נשארים מהצד */
  function backPull(eq, v) {
    var A = { hip: [0, -138], torso: 0, f1: [7, -12], f2: [-7, -12], kb: 'R', kb2: 'L', h1: [48, -300], h2: [-48, -300], eb: 'D', eb2: 'D', fa1: 90, fa2: 90 };
    var B = Object.assign({}, A, { hip: [0, -200], f1: [7, -74], f2: [-7, -74] });
    /* ארצ׳ר: אחיזה רחבה מאוד, מושכים אל יד אחת כשהשנייה נשארת ישרה ומסייעת,
       ולסירוגין. עד דצמבר 2026 צויר מתח צר מהצד */
    if (v === 'archer') {
      var W0 = Object.assign({}, A, { h1: [78, -300], h2: [-78, -300], hip: [0, -148], f1: [7, -22], f2: [-7, -22] });
      var WR = Object.assign({}, W0, { hip: [38, -200], torso: 3, f1: [40, -74], f2: [26, -74] }), WL = Object.assign({}, W0, { hip: [-38, -200], torso: -3, f1: [-26, -74], f2: [-40, -74] });
      var as = front(flow([[W0, 1, 0.3], [WR, 1.5, 0.35], [W0, 1, 0.3], [WL, 1.5, 0.35]], 6400)); as.back = true; as.props = [{ k: 'fbar', y: -300 }]; as.ground = false; return as; }
    /* מתפרץ: מושכים מהר וגבוה — המוט מגיע לחזה ולא לסנטר — ויורדים בשליטה */
    if (v === 'ctb') {
      var CT = Object.assign({}, A, { hip: [0, -216], f1: [7, -92], f2: [-7, -92] });
      var cb = front(flow([[A, 0.55, 0.25], [CT, 1.4, 0.18]], 2400)); cb.back = true; cb.props = [{ k: 'fbar', y: -300 }]; cb.ground = false; return cb; }
    /* מתח שכמתי: הידיים ישרות; רק השכמות יורדות והגוף עולה מעט */
    if (v === 'scap') { A = Object.assign({}, A, { hip: [0, -130], f1: [7, -4], f2: [-7, -4], shy: 10 }); B = Object.assign({}, A, { hip: [0, -142], f1: [7, -16], f2: [-7, -16], shy: -2 }); }
    var s = front(seq([A, B], 2600)); s.back = true; s.props = [{ k: 'fbar', y: -300 }]; s.ground = false;
    if (v === 'band' || eq === 'band') s.hold = 'fband';
    if (eq === 'machine') { s.ground = true; s.props.push({ k: 'pad' }); }
    return s;
  }
  P.pullup = { he: 'מתח', hev: { side: 'מתח', scap: 'מתח שכמתי', neutral: 'מתח אחיזה נייטרלית', chin: 'מתח סופינציה (צ׳ין-אפ)', mu: 'מאסל-אפ', archer: 'מתח ארצ׳ר', ctb: 'מתח מתפרץ — חזה למוט' }, fn: function (eq, v) {
    /* מאסל-אפ: מתח מתפרץ, הגו עובר מעל המוט, ודיפס עד נעילה. עד דצמבר 2026
       הוצג מתח רגיל, בלי המעבר ובלי הדחיפה */
    if (v === 'mu') {
      var mh = { h1: [6, -300], eb: '+', eb2: '+', kb: '-' };
      var m0 = Object.assign({ hip: [-2, -132], torso: 0, f1: ['h', -20, 118] }, mh), m1 = Object.assign({ hip: [-18, -224], torso: -12, f1: ['h', 12, 122] }, mh);
      var m2 = Object.assign({ hip: [-24, -248], torso: 6, f1: ['h', 16, 121] }, mh), m3 = Object.assign({ hip: [-16, -258], torso: 32, f1: ['h', -6, 122] }, mh);
      var m4 = Object.assign({ hip: [-10, -309], torso: 7, f1: ['h', -14, 121] }, mh);
      var mu = flow([[m0, 0.7, 0.3], [m1, 0.25], [m2, 0.3], [m3, 0.8], [m4, 0.8, 0.45], [m3, 0.4], [m2, 0.4], [m1, 0.9]], 5200);
      mu.props = [{ k: 'hbar', y: -300 }]; mu.ground = false; return named(mu, 'c:משיכה|c:מעבר מעל המוט|c:מעבר מעל המוט|c:דחיפה|e:ירידה|e:ירידה|e:ירידה|e:ירידה'); }
    if (v !== 'side' && v !== 'neutral' && v !== 'chin') return backPull(eq, v);
    /* הברכיים כפופות קלות והשוקיים מאחור — עד דצמבר 2026 הברך התכופפה לאחור */
    var A = { hip: [0, -132], torso: 0, f1: ['h', -34, 110], f2: ['h', -40, 104], fa1: 132, h1: [6, -300], kb: '-', eb: 'D' };
    /* למעלה: החזה אל המוט, הגוף נוטה מעט לאחור, הידיים לפני הכתפיים
       והמרפקים מצביעים מטה-קדימה — לא מתרוממים לצדדים */
    var B = { hip: [-6, -216], torso: -12, head: -6, f1: ['h', -34, 110], f2: ['h', -40, 104], fa1: 132, h1: [6, -300], kb: '-', eb: 'D', eb2: 'D' };
    A.eb2 = 'D';
    var s = seq([A, B], 2600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; if (eq === 'band') s.hold = 'bandpull';
    /* נייטרלית: כפות הידיים זו מול זו, על שתי ידיות מקבילות (לאורך הגוף) */
    if (v === 'neutral') { s.gz = 20; s.parts = function (J) { var o = []; [20, -20].forEach(function (z) {
      o.push(mT(v3(-22, -300, z), v3(-22, -322, z), 5, { back: true }), mT(v3(34, -300, z), v3(34, -322, z), 5, { back: true }), mT(v3(-22, -300, z), v3(34, -300, z), 5, { fg: true }));
      if (z < 0) o.push(mT(v3(-40, -322, 0), v3(56, -322, 0), 7, { back: true })); }); return o; }; s.props = []; s.ext = [[0, -326, 0]]; }
    if (eq === 'machine') { s.ground = true; s.props.push({ k: 'pad' }); } return s; } };
  /* הרגליים מסתובבות סביב האגן (יעד 'h') ונשארות ישרות. עד דצמבר 2026 כף
     הרגל נעה בקו ישר והברך התקפלה ל-90° באמצע ההרמה */
  P.hangraise = { he: 'הרמות רגליים בתלייה', hev: { knees: 'ברכיים לחזה בתלייה', ttb: 'בהונות למוט', wipers: 'מגבים בתלייה', obl: 'הרמות רגליים אלכסוניות בתלייה' }, fn: function (eq, v) {
    var A = { hip: [0, -133], torso: 0, f1: ['h', 4, 125], h1: [6, -300], kb: '-', eb: 'D' }, s;
    /* ברכיים לחזה: הברכיים מקופלות ועולות אל החזה, האגן מתגלגל */
    if (v === 'knees') s = seq([A, { hip: [12, -138], torso: -11, f1: ['h', 40, 6], h1: [6, -300], kb: '-', eb: 'D' }], 2600);
    /* בהונות למוט: רגליים ישרות עולות עד שהבהונות נוגעות במוט, הגו נשען לאחור */
    else if (v === 'ttb') s = flow([[A, 0.9, 0.35], [{ hip: [6, -145], torso: -20, f1: ['h', 124, 12], h1: [6, -300], kb: '-', eb: 'D', fa1: 40 }, 0.8],
      [{ hip: [6, -167], torso: -39, f1: ['h', 9, -125], h1: [6, -300], kb: '-', eb: 'D', fa1: -45 }, 1.1, 0.25],
      [{ hip: [6, -145], torso: -20, f1: ['h', 124, 12], h1: [6, -300], kb: '-', eb: 'D', fa1: 40 }, 1.1]], 4000);
    /* מגבים ואלכסון — תנועה לצדדים, רואים אותה מאחור */
    else if (v === 'wipers' || v === 'obl') {
      var bk = { torso: 0, h1: [48, -300], h2: [-48, -300], eb: 'D', eb2: 'D', fa1: 90, fa2: 90 };
      if (v === 'wipers') {
        /* הרגליים ישרות וצמודות למעלה ונעות מצד לצד כמו מגב, הגו נשען לאחור (נראה קצר) */
        var wp = function (x1, y1, x2, y2, hx, tt) { return Object.assign({}, bk, { hip: [hx, -163], shy: -16, torso: tt, f1: ['h', x1, y1], f2: ['h', x2, y2], kb: '-', kb2: '+' }); };
        s = front(flow([[wp(136, -22, 106, -42, -10, -6), 0.9, 0.2], [wp(20, -122, -4, -122, 0, 0), 0.9], [wp(-106, -42, -136, -22, 10, 6), 0.9, 0.2], [wp(4, -122, -20, -122, 0, 0), 0.9]], 4200)); s.lay = true;
      } else {
        var ob = Object.assign({}, bk, { hip: [0, -138], f1: ['h', 13, 125], f2: ['h', -13, 125], kb: 'R', kb2: 'L' });
        var o1 = Object.assign({}, bk, { hip: [-6, -140], torso: -5, th: 0.86, f1: ['h', 118, 50], f2: ['h', 88, 62], kb: 'R', kb2: 'R' }), o2 = Object.assign({}, bk, { hip: [6, -140], torso: 5, th: 0.86, f1: ['h', -88, 62], f2: ['h', -118, 50], kb: 'L', kb2: 'L' });
        s = front(flow([[ob, 0.9, 0.25], [o1, 1.2, 0.25], [ob, 0.9, 0.25], [o2, 1.2, 0.25]], 5200)); named(s, 'c:הרמה|e:הורדה|c:הרמה|e:הורדה');
      }
      s.back = true; s.props = [{ k: 'fbar', y: -300 }]; s.ground = false; return s;
    }
    else s = seq([A, { hip: [6, -136], torso: -7, f1: ['h', 124, -14], h1: [6, -300], kb: '-', eb: 'D' }], 2600);
    s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  P.lsitpull = { he: 'מתח L-sit', fn: function () {
    /* שתי הרגליים ישרות ומקבילות לרצפה לכל אורך המתח */
    var A = { hip: [0, -132], torso: -4, f1: ['h', 125, -2], fa1: 30, h1: [6, -300], kb: '-', eb: 'D' };
    var B = { hip: [0, -196], torso: -6, f1: ['h', 125, -2], fa1: 30, h1: [6, -300], kb: '-', eb: 'D' };
    var s = seq([A, B], 2600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  P.dipraise = { he: 'הרמות רגליים במקבילים', hev: { hold: 'L-sit — החזקה', knees: 'ברכיים לחזה במקבילים' }, fn: function (eq, v) {
    var A = { hip: [-2, -176], torso: 0, f1: ['h', -6, 124], fa1: 110, h1: [10, DIPY], kb: '-', eb: 'L' };
    var B = { hip: [-2, -176], torso: -6, f1: ['h', 124, 4], fa1: 20, h1: [10, DIPY], kb: '-', eb: 'L' };
    /* ברכיים לחזה: הברכיים מתקפלות ועולות מעל קו האגן, השוק תלויה */
    if (v === 'knees') { B = { hip: [-1, -178], torso: 6, f1: ['h', 48, 14], h1: [10, DIPY], kb: '-', eb: 'L', fa1: 100 }; }
    /* L-sit: לא מרימים ומורידים — מחזיקים את הרגליים ישרות במקביל לרצפה */
    if (v === 'hold') { A = Object.assign({}, B, { torso: -4, f1: ['h', 124, 2] }); }
    var s = seq([A, B], v === 'hold' ? 3600 : 2600); s.props = [{ k: 'dipbar', y: DIPY }]; return s; } };
  P.kpulldown = { anat: true, he: 'פולי עליון ביד אחת בכריעה', hev: { seat: 'פולי עליון ביד אחת בישיבה' }, fn: function (eq, v) {
    /* בישיבה: יד אחת מושכת אל צד הגוף, השנייה מונחת על הירך */
    if (v === 'seat') {
      var S0 = { hip: [0, -62], torso: -6, f1: [58, 0], kb: 'R', h1: ['s', 12, -87], eb: 'D', h2: ['s', 4, 80], eb2: 'L' }, ks = seq([S0, Object.assign({}, S0, { torso: -9, h1: ['s', 14, 3] })], 2600);
      ks.props = [bench(-34, -50, 68)]; ks.parts = function () { return [mT(v3(0, -44), v3(0, -3), 8, { back: true }), mT(v3(-26, -3), v3(26, -3), 7, { back: true })]; }; ks.hold = 'cable'; ks.cable = [22, -330]; return ks; }
    var A = { hip: [-8, -64], torso: -4, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D', h1: ['s', 14, -86], eb: 'R', h2: ['s', 2, 60] };
    var B = { hip: [-8, -64], torso: -6, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D', h1: ['s', 10, -4], eb: 'D', h2: ['s', 2, 60] };
    var s = seq([A, B], 2600); s.hold = 'cable'; s.cable = [20, -330]; return s; } };
  P.ropeclimb = { he: 'טיפוס חבל', hev: { sit: 'טיפוס חבל מישיבה' }, fn: function (eq, v) {
    /* מישיבה על הרצפה: יד אחר יד מושכות את הגוף למעלה, הרגליים ישרות מלפנים
       ולא עוזרות, ובירידה — אותו דבר לאט */
    if (v === 'sit') {
      var rs = function (y, f, a, b) { return { hip: [0, y], torso: -6, f1: ['h', f[0], f[1]], fa1: 30, h1: [22, a], h2: [22, b], kb: '-', eb: 'D', eb2: 'D' }; };
      var r0 = rs(-10, [125, 4], -168, -128), r1 = rs(-54, [124, 18], -168, -212), r2 = rs(-98, [122, 30], -256, -212), r3 = rs(-142, [118, 42], -256, -300);
      var ss = flow([[r0, 0.9, 0.35], [r1, 0.9, 0.1], [r2, 0.9, 0.1], [r3, 1.1, 0.3], [r2, 1.1, 0.1], [r1, 1.1, 0.1]], 7400); ss.props = [{ k: 'rope', x: 22 }];
      return named(ss, 'c:משיכה|c:משיכה|c:משיכה|e:ירידה|e:ירידה|e:ירידה'); }
    var A = { hip: [0, -150], torso: 4, f1: [18, -100], f2: [12, -104], kb: 'R', kb2: 'R', h1: [22, -318], h2: [22, -262], eb: 'D' };
    var B = { hip: [0, -176], torso: 2, f1: [16, -58], f2: [12, -60], kb: 'R', kb2: 'R', h1: [22, -262], h2: [22, -318], eb: 'D' };
    var s = seq([A, B], 2400); s.props = [{ k: 'rope', x: 22 }]; s.ground = false; return s; } };
  P.pistol = { he: 'פיסטול סקוואט', fn: function () {
    var A = stand({ f2: [40, -34], kb2: 'R', h1: ['s', 70, 24] });
    var B = { hip: [-34, -56], torso: 30, f1: [0, 0], f2: [104, -46], kb: 'R', kb2: 'U', h1: ['s', 86, 8] };
    return seq([A, B], 3000); } };
  P.hip9090 = { he: 'סיבובי ירך 90/90', hev: { rot: '90/90 עם סיבוב גוף', rear: 'הרמת רגל אחורית ב-90/90', breath: 'נשימה 90/90 בשכיבה' }, fn: function (eq, v) {
    /* שכיבה על הגב, השוקיים על ספסל: ירך וברך ב-90. האגן מתגלגל מעט מהרצפה
       בנשיפה, והיד על הצלעות עולה ויורדת עם הנשימה */
    if (v === 'breath') {
      var N1 = { hip: [0, -9], torso: -90, f1: [66, -75], f2: [62, -73], fa1: 20, fa2: 20, kb: 'U', kb2: 'U', h1: ['s', 50, -14], eb: 'U', h2: ['s', 84, 6], eb2: 'U' };
      var N2 = Object.assign({}, N1, { hip: [-1, -14], torso: -94, h1: ['s', 50, -17] });
      var br = seq([N1, N2], 5200); br.props = [{ k: 'box', r: [32, -67, 58, 67] }]; return br; }
    /* הרמת רגל אחורית, מצד הרגל האחורית: הירך שלה פונה אל הצופה והברך נעוצה ברצפה,
       השוק פונה אחורה ורק כף הרגל עולה — סיבוב פנימי של הירך. עד 30.12.2026 צויר
       מלפנים, הרגל נראתה ישרה הצידה והברך התרוממה איתה */
    if (v === 'rear') { var R0 = { hip: [0, -15], torso: 6, tl: 0.2, f1: [-54, -5], fa1: 262, kb: 'D', f2: [58, -5], ss2: 0.22, fa2: 60, kb2: 'U', h1: [40, -3], h2: [46, -3], eb: 'L', eb2: 'L' };
      return seq([R0, Object.assign({}, R0, { f1: [-49, -30], fa1: 290 })], 3200); }
    /* 90/90 עם סיבוב, מלפנים: הרגל הקדמית (ימין המסך) — הברך בצד והשוק חוצה לפני
       הגוף; האחורית — הברך לצד השני, והשוק והנעל פונים אחורה מאחורי הברך */
    if (v === 'rot') { var sit = { hip: [0, -17], f1: [2, 0], tl: 0.8, ss1: 0.97, kb: 'D', f2: [-66, -13], tk2: 0.93, ss2: 0.16, kb2: 'D' };
      var T1 = fstand(Object.assign({}, sit, { torso: 12, h1: ['s', 52, 62], h2: ['s', 40, 66], eb: 'R', eb2: 'D' }));
      var T2 = fstand(Object.assign({}, sit, { torso: -5, h1: ['s', 28, 86], h2: ['s', -92, -52], eb: 'R', eb2: 'D' }));
      var tr = front(seq([T1, T2], 4200)); tr.fwd = { k: 10, a: 30 }; tr.shoeBack = 2; return tr; }
    /* סיבובי ירך: ישיבה, כפות הרגליים רחבות על הרצפה ולא זזות; שתי הברכיים
       נופלות יחד לצד אחד ואז לשני. עד 30.12.2026 צויר מהצד, וברך אחת עלתה בכל פעם */
    var up = fstand({ hip: [0, -14], f1: [52, -5], f2: [-52, -5], tl: 0.785, ss1: 0.694, tk2: 0.785, ss2: 0.694, kb: 'U', kb2: 'U', h1: ['s', 38, 82], h2: ['s', -38, 82], eb: 'R', eb2: 'L' });
    var toR = Object.assign({}, up, { tl: 0.987, ss1: 0.39, tk2: 0.346, ss2: 1, torso: 4 });
    var toL = Object.assign({}, up, { tk2: 0.987, ss2: 0.39, tl: 0.346, ss1: 1, torso: -4 });
    var s = front(seq([up, toR, up, toL], 5200)); s.fwd = { k: 6, a: 46 }; s.armsBack = true; return s; } };
  P.inchworm = { anat: true, he: 'תולעת מדידה', fn: function () {
    /* הברכיים כמעט ישרות כל הדרך, הבהונות על הרצפה והידיים הולכות עד פלאנק וחזרה */
    var K0 = stand(), K1 = { hip: [-14, -124], torso: 126, f1: [0, 0], h1: [52, -1], kb: 'R', eb: 'D' };
    var K2 = { hip: [50, -112], torso: 112, f1: [-1, -5], h1: [150, -1], kb: 'U', eb: 'L', fa1: 108 };
    var K3 = { hip: [108, -64], torso: 73, f1: [-3, -14], h1: [192, -1], kb: 'U', eb: 'L', fa1: 146 };
    return seq([K0, K1, K2, K3, K2, K1], 6400); } };
  P.legswing = { he: 'הנפות רגל', fn: function () {
    /* מטוטלת מהירך: הרגל כמעט ישרה, חולפת מעל הרצפה, והגו לא זז */
    var A = stand({ f1: ['h', -58, 103], f2: [0, 0], fa1: 122, fa2: 90, kb: 'R', kb2: 'R', h1: ['s', 30, 50] }), B = stand({ f1: ['h', 98, 72], f2: [0, 0], fa1: 48, fa2: 90, kb: 'R', kb2: 'R', h1: ['s', 30, 50] });
    return seq([A, B], 1800); } };
  P.pigeon = { he: 'מתיחת יונה', fn: function () {
    /* הברך הקדמית על הרצפה לפני האגן והשוק מקופלת מתחתיו, הרגל האחורית ישרה
       לאחור. עד 30.12.2026 כף הרגל הקדמית עמדה על הרצפה והברך הייתה באוויר */
    var base = { hip: [0, -21], f1: [2, -6], f2: [-126, -5], kb: 'R', kb2: 'D', fa1: 262, fa2: 262, eb: '+' };
    var A = Object.assign({}, base, { torso: 14, h1: [56, -14], h2: [50, -12] });
    var M = Object.assign({}, base, { torso: 44, h1: [104, -2], h2: [98, -2] });
    var B = Object.assign({}, base, { torso: 76, h1: [152, -2], h2: [146, -2], head: 8 });
    return seq([A, M, B, B, M], 6000); } };
  P.cobra = { he: 'קוברה', fn: function () {
    var A = { hip: [0, -9], torso: 90, f1: [-124, -5], fa1: 262, h1: [70, -2], kb: 'D', eb: 'U' };
    var B = { hip: [0, -9], torso: 56, head: -10, f1: [-124, -5], fa1: 262, h1: [62, -2], kb: 'D', eb: 'L' };
    return seq([A, B], 3600); } };
  P.hang = { he: 'תלייה', fn: function () {
    var A = { hip: [0, -132], torso: 0, f1: ['h', -6, 124], fa1: 140, h1: [6, -300], h2: [2, -302], kb: '-', eb: '+' };
    var B = { hip: [4, -132], torso: 3, f1: ['h', -2, 124], fa1: 140, h1: [6, -300], h2: [2, -302], kb: '-', eb: '+' };
    var s = seq([A, B], 3600); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  /* ---------- מוביליטי וגמישות ----------
     לכל סוג מתיחה תנוחה משלה. קודם 21 מתיחות שונות (חזה, צוואר, אמות…)
     הראו אותה דמות עם ידיים למעלה, ו-9 גלגולי גליל — גליל מתחת לאגן. */
  var QUAD = { hip: [-76, -62], torso: 66, f1: [-130, 0], h1: [0, 0], kb: 'D', eb: 'L', fa1: 180 };
  function quad(o) { return Object.assign({}, QUAD, o || {}); }
  /* אותה עמידת שש, וגב כף הרגל שטוח על הרצפה (ב-quad הבהונות מצביעות למטה) */
  function quadFlat(o) { return quad(Object.assign({ f1: [-130, -2], fa1: 262 }, o || {})); }
  /* כריעה: הברך נעוצה ברצפה ב-kx והאגן נע סביבה בקשת של ירך שלמה (a — מעלות
     אחורה מעל הברך). כך הברך לא מחליקה על הרצפה כשהאגן זז */
  function kneelHip(kx, a, k) { var r = a * Math.PI / 180, l = L.thigh * (k || 1); return [kx - l * Math.sin(r), -5 - l * Math.cos(r)]; }
  /* כף רגל מונחת על הגב שלה (כריעה, שכיבה על הבטן): ממשיכה את השוק לאורך הרצפה */
  var FLATFOOT = 262;
  P.doorchest = { he: 'מתיחת חזה', hev: { wall: 'מתיחת חזה על קיר', ball: 'מתיחת חזה על כדור', roll: 'גלגול כדור לחזה' }, fn: function (eq, v) {
    /* על הקיר: יד אחת ישרה בגובה הכתף, הכף על הקיר מאחור, והגוף מסתובב ומתרחק */
    if (v === 'wall') {
      var W1 = { hip: [-16, -125], torso: 0, f1: [-24, 0], f2: [10, 0], kb: 'R', kb2: 'R', h1: [-88, -202], ah: 0.82, fs: 0.82, eb: 'D', h2: ['s', 10, 84], eb2: '+' };
      var W2 = Object.assign({}, W1, { hip: [-1, -124], torso: 3, ah: 1, fs: 1, h1: [-84, -200], h2: ['s', 16, 82] });
      var w = seq([W1, W2], 3800); w.props = [{ k: 'wall', x: -100 }]; return w; }
    /* על הכדור: הגב העליון שוכב על הכדור, הזרועות נפתחות לצדדים ויורדות */
    if (v === 'ball') {
      var B1 = { hip: [36, -58], torso: -84, f1: [90, 0], kb: 'U', fa1: 90, h1: ['s', 16, -78], h2: ['s', 10, -80], eb: '-', eb2: '-' };
      var B2 = Object.assign({}, B1, { hip: [38, -52], torso: -96, h1: ['s', -50, 30], h2: ['s', -54, 24], ah: 0.7, fs: 0.7, head: -10 });
      var bl = seq([B1, B2], 4400); bl.props = [{ k: 'ball', c: [-14, -26], r: 26 }]; return bl; }
    /* גלגול: כדור קטן בין החזה לקיר, הגוף עולה ויורד מעט ומגלגל אותו */
    if (v === 'roll') {
      var R1 = stand({ hip: [-2, -122], torso: 7, f1: [-14, 0], f2: [6, 0], h1: ['s', -10, 84], h2: ['s', -2, 85], eb: '+', eb2: '+' });
      var R2 = Object.assign({}, R1, { hip: [-4, -107] });
      var rl = seq([R1, R2], 3000); rl.props = [{ k: 'wall', x: 43 }, { k: 'ball', c: [31, -181], r: 9 }]; return rl; }
    /* פתח דלת: המרפקים בגובה הכתפיים והאמות על המשקוף; צעד קדימה — הגוף עובר את
       המשקוף והזרועות נשארות מאחור. עד 30.12.2026 צוירו ידיים כפופות מאחורי הגב */
    var A = { hip: [-4, -125], torso: 0, f1: [-34, 0], f2: [22, 0], kb: 'R', kb2: 'R', h1: [-6, -244], h2: [-12, -246], ah: 0.2, eb: 'L', eb2: 'L' };
    var B = Object.assign({}, A, { hip: [14, -118], torso: 5, ah: 0.6, fa1: 100 });
    var s = seq([A, B], 3600); s.props = [{ k: 'wall', x: -14 }]; return s; } };
  P.ohtri = { he: 'מתיחת יד אחורית', fn: function () {
    /* המרפק מצביע לתקרה וכף היד יורדת מאחורי הראש; היד השנייה דוחפת את המרפק לאחור */
    var A = stand({ h1: ['s', -12, -14], eb: 'U', h2: ['s', 6, -50], eb2: 'R' }), B = stand({ h1: ['s', -24, -4], eb: 'U', h2: ['s', -8, -50], eb2: 'R', torso: -1 });
    return seq([A, B], 3600); } };
  P.forearm = { he: 'מתיחת אמות', hev: { wall: 'מתיחת יד קדמית על קיר' }, fn: function (eq, v) {
    /* על הקיר: הזרוע ישרה מאחור, הכף על הקיר והאצבעות למטה, והגוף מסתובב ממנה */
    if (v === 'wall') {
      var W1 = { hip: [-20, -125], torso: 0, f1: [-28, 0], f2: [6, 0], kb: 'R', kb2: 'R', h1: [-88, -178], wf: 92, ah: 0.84, fs: 0.84, eb: 'D', h2: ['s', -6, 84], eb2: '+' };
      var W2 = Object.assign({}, W1, { hip: [-8, -124.6], torso: 3, ah: 1, fs: 1, h1: [-88, -177] });
      var w = seq([W1, W2], 3800); w.props = [{ k: 'wall', x: -95 }]; return w; }
    /* יד אחת ישרה לפנים, היד השנייה מושכת את האצבעות לאחור */
    var A = stand({ h1: ['s', 87, 4], h2: ['s', 85, -5], eb2: 'U', wf: 8, wf2: -4 }),
        B = stand({ h1: ['s', 87, 4], h2: ['s', 78, -15], eb2: 'U', wf: 84, wf2: 0 });
    return seq([A, B], 3600); } };
  P.neck = { he: 'מתיחת צוואר', hev: { side: 'מתיחת צוואר צידית', fwd: 'מתיחת צוואר קדימה', car: 'סיבוב צוואר מבוקר', trap: 'מתיחת טרפז עליון' }, fn: function (eq, v) {
    /* קדימה: סנטר לחזה, הגב זקוף, בלי ידיים */
    if (v === 'fwd') return seq([stand(), stand({ head: 46 })], 3600);
    /* מעגל: צד, סנטר לחזה, צד שני, ומעלה — מלפנים */
    if (v === 'car') return front(seq([fstand({ head: 27 }), fstand({ nk: 0.72 }), fstand({ head: -27 }), fstand({ nk: 1.04 })], 6400));
    /* טרפז עליון: היד מעל הראש רק מניחה משקל, היד השנייה נמשכת אל הרצפה */
    if (v === 'trap') return front(seq([fstand({ h1: ['s', -10, -36], eb: 'R', h2: ['s', -28, 86] }),
                                        fstand({ head: 30, h1: ['s', 1, -37], eb: 'R', h2: ['s', -26, 90], torso: 1 })], 3600));
    /* צידית: אוזן לכתף, פעם לכל צד, הידיים רפויות לצד הגוף */
    return front(seq([fstand(), fstand({ head: 34 }), fstand(), fstand({ head: -34 })], 6400)); } };
  P.latstretch = { he: 'מתיחת רחב גבי', hev: { kneel: 'מתיחת רחב גבי בכריעה' }, fn: function (eq, v) {
    /* בכריעה: כפות הידיים על ספסל, האגן יורד אל העקבים והחזה שוקע בין הזרועות */
    if (v === 'kneel') {
      var K1 = { hip: kneelHip(-58, 14), torso: 66, f1: [-120, -5], fa1: 262, h1: [62, -54], kb: 'D', eb: '+' };
      var K2 = Object.assign({}, K1, { hip: kneelHip(-58, 42), torso: 97, bow: 6, head: -4 });
      /* via — הזרועות נשארות ישרות והכפות לא זזות על הספסל גם באמצע הדרך */
      var ks = seq([K1, K2], 3800); ks.via = Object.assign({}, K1, { hip: kneelHip(-58, 34), torso: 80, bow: 3 });
      ks.props = [bench(50, -49, 74), { k: 'legs', r: [54, -49, 66, 49] }]; return ks; }
    /* על הקיר: הכפות על הקיר מעל גובה הכתפיים, האגן נע לאחור והחזה יורד מתחת
       לקו הידיים. עד 30.12.2026 הידיים נחו על קופסה */
    var A = { hip: [-27, -121], torso: 52, f1: [0, 0], h1: [116, -146], kb: 'R', eb: '+' };
    var B = { hip: [-42, -117], torso: 94, bow: 5, f1: [0, 0], h1: [116, -146], kb: 'R', eb: '+', head: -4 };
    var s = seq([A, B], 3600); s.via = Object.assign({}, A, { hip: [-45, -116.8], torso: 73, bow: 2 }); s.props = [{ k: 'wall', x: 131 }]; return s; } };
  P.openbook = { he: 'פתיחת ספר', hev: { twist: 'פיתול עמוד שדרה בשכיבה', brettzel: 'ברצל' }, fn: function (eq, v) {
    /* פיתול בשכיבה: שתי הכתפיים על הרצפה, שתי הברכיים הכפופות נופלות יחד לצד
       (אל הצופה — הירכיים נראות קצרות) */
    if (v === 'twist') {
      var T0 = { hip: [0, -9], torso: -90, f1: [68, -72], f2: [64, -74], kb: 'U', kb2: 'U', fa1: 20, fa2: 20, h1: ['s', 40, 5], h2: ['s', 40, 5], ah: 0.6, fs: 0.7, eb: 'U', eb2: 'U' };
      var T1 = Object.assign({}, T0, { f1: [74, -6], f2: [72, -20], tl: 0.34, tk2: 0.34, fa1: 60, fa2: 60, head: -4 });
      var tw = seq([T0, T1], 4400); tw.sway = true; return tw; }
    /* ברצל, מלפנים: שוכבים על הצד. הברך העליונה משוכה לפני הגוף והיד התחתונה
       מצמידה אותה לרצפה; הרגל התחתונה מקופלת לאחור והיד העליונה אוחזת בכף הרגל.
       החזה נפתח לאחור — הכתף העליונה יורדת אל הרצפה */
    if (v === 'brettzel') {
      var Z1 = fstand({ hip: [0, -20], torso: -86, f1: [34, -8], tl: 0.5, kb: 'D', f2: [14, -30], ss2: 0.9, kb2: 'D',
        h2: [-14, -6], eb2: 'U', h1: [2, -38], eb: 'U' });
      var Z2 = Object.assign({}, Z1, { torso: -92, h1: [2, -36], head: -8 });
      var bz = front(seq([Z1, Z2], 4600)); bz.legFront = true; return bz; }
    /* פתיחת ספר, מלפנים: שוכבים על הצד, הברכיים כפופות וצמודות (הירכיים פונות אל
       הצופה), היד העליונה עולה מהרצפה שלפני החזה, עוברת דרך התקרה ונפתחת לאחור.
       עד 30.12.2026 צוירה שכיבה על הגב עם כפות רגליים על הרצפה */
    var base = fstand({ hip: [0, -22], torso: -88, f1: [52, -22], f2: [56, -7], tl: 0.3, tk2: 0.12, kb: 'D', kb2: 'D', h2: ['s', 16, 12], eb2: 'U' });
    var A = Object.assign({}, base, { ah: 0.34, h1: ['s', 18, 2], eb: 'U' });
    var M = Object.assign({}, base, { au2: 0.36, fs2: 0.36, h1: ['s', 4, -108], eb: 'U' });
    var C = Object.assign({}, base, { ah: 0.6, au2: 0.6, fs2: 1, h1: ['s', -26, -66], eb: 'U', head: -6 });
    return front(seq([A, M, C, M], 5600)); } };
  /* סיבוב חזה בישיבה עם מקל: יושבים על ספסל, המקל על הכתפיים, האגן נעול
     ורק הגו מסתובב. מהצד הסיבוב נראה כשהיד הקרובה יוצאת קדימה והרחוקה
     נסוגה, והמקל מתארך ומתקצר. עד דצמבר 2026 צויר כמתיחה בעמידה */
  P.trotseat = { he: 'סיבוב חזה בישיבה', fn: function () {
    /* הזרועות פרושות לצדדים, אל הצופה — ah/fs מקצרים אותן כפי שהן נראות מהצד */
    var base = { hip: [0, -60], torso: 2, f1: [60, 0], f2: [54, 0], kb: 'R', kb2: 'R', eb: 'D', eb2: 'D', ah: 0.35, fs: 0.5 };
    var N = Object.assign({}, base, { h1: ['s', -6, -10], h2: ['s', -6, -10] }),
        L = Object.assign({}, base, { h1: ['s', 18, -10], h2: ['s', -28, -10], head: 4 }),
        R = Object.assign({}, base, { h1: ['s', -28, -10], h2: ['s', 18, -10], head: 4 });
    var s = seq([N, L, N, R], 4800); s.hold = 'stick'; s.props = [bench(-46, -58, 70), { k: 'legs', r: [-42, -58, 62, 58] }]; return s; } };
  P.tkneel = { he: 'סיבוב חזה בכריעה', hev: { needle: 'השחלת מחט' }, fn: function (eq, v) {
    /* היד עולה הצידה, דרך הצופה (הזרוע נראית קצרה), עד התקרה — ולא לאחור לאורך
       הגוף, כמו שצויר עד 30.12.2026 */
    var up = quadFlat({ h1: ['s', 6, -84], eb: '+', h2: [0, 0], head: -14 });
    /* au1 / fs1 — רק הזרוע הנעה מתקצרת; היד התומכת נשארת ישרה על הרצפה */
    var side = quadFlat({ h1: ['s', -20, 12], au1: 0.5, fs1: 0.5, eb: '+', h2: [0, 0] });
    var dn = quadFlat({ h1: ['s', 6, 86], eb: '+', h2: [0, 0] });
    if (v !== 'needle') return seq([dn, side, up, side], 4800);
    /* השחלת מחט: מהתקרה היד יורדת ומושחלת מתחת לגוף אל הצד השני, והכתף והראש
       יורדים אל הרצפה. האגן נשאר מעל הברכיים */
    var thread = quadFlat({ torso: 121, h1: ['s', -44, 15], au1: 0.56, fs1: 0.56, eb: '+', h2: [26, 0], eb2: 'U', head: -12 });
    var near = quadFlat({ torso: 92, h1: ['s', -22, 42], au1: 0.62, fs1: 0.62, eb: '+', h2: [16, 0], eb2: 'U' });
    return seq([up, side, near, thread, thread, near, side], 7000); } };
  P.seatedham = { he: 'מתיחת המסטרינג בישיבה', hev: { band: 'מתיחת תאומים עם גומייה בישיבה', floss: 'החלקת עצב הסיאטיקה' }, fn: function (eq, v) {
    /* גומייה סביב כף הרגל: הגב זקוף והברך ישרה, רק הקרסול נע — האצבעות נמשכות אל הגוף */
    if (v === 'band') {
      var G1 = { hip: [0, -14], torso: 2, f1: [124, -6], fa1: 62, f2: [50, 0], fa2: 90, kb: 'U', kb2: 'U', h1: ['s', 56, 48], eb: '+' };
      var G2 = Object.assign({}, G1, { torso: -6, fa1: -8, h1: ['s', 40, 46] });
      var g = seq([G1, G2], 3200); g.hold = 'bandtoe'; return g; }
    /* החלקת עצב: ישיבה על ספסל. ברך כפופה עם סנטר לחזה וגב מעוגל — ואז הברך
       נפשטת והראש עולה. תנועה רציפה, לא החזקה */
    if (v === 'floss') {
      var F1 = { hip: [0, -60], torso: 20, shy: -4, head: 40, f1: [54, 0], f2: [58, 0], fa1: 96, fa2: 90, kb: 'R', kb2: 'R', h1: ['s', -36, 58], h2: ['s', -40, 56], eb: 'L' };
      var F2 = Object.assign({}, F1, { torso: 2, shy: 0, head: -16, f1: [120, -48], fa1: 10, kb: 'U', h1: ['s', -22, 78], h2: ['s', -26, 76] });
      var fl = seq([F1, F2], 3000); fl.props = [bench(-50, -52, 76), { k: 'legs', r: [-46, -52, 66, 52] }]; return fl; }
    var A = { hip: [0, -14], torso: 4, f1: [124, -4], fa1: 20, h1: ['s', 50, 46], kb: 'U', eb: 'D' };
    var B = { hip: [0, -14], torso: 56, f1: [124, -4], fa1: 20, h1: [116, -14], kb: 'U', eb: 'D' };
    return seq([A, B], 3600); } };
  P.lyingham = { he: 'מתיחת המסטרינג בשכיבה', fn: function () {
    /* הרגל המורמת ישרה, הגומייה על כף הרגל; הרגל השנייה ישרה על הרצפה */
    var A = { hip: [0, -8], torso: -92, f2: [124, -8], f1: [66, -114.5], kb: 'U', kb2: 'U', h1: ['s', 30, -50], eb: 'D' };
    var B = { hip: [0, -8], torso: -92, f2: [124, -8], f1: [16, -132], kb: 'U', kb2: 'U', h1: ['s', 34, -60], eb: 'D' };
    var s = seq([A, B], 3600); s.hold = 'bandpull'; return s; } };
  P.wallcalf = { he: 'מתיחת שוק על קיר', hev: { soleus: 'מתיחת סוליאוס', squat: 'מתיחת שוקיים בכריעה', brick: 'מתיחת שוק על לבנה' }, fn: function (eq, v) {
    /* כריעה עמוקה: כפות הרגליים שלמות על הרצפה, המשקל עובר קדימה והברכיים
       עוברות את הבהונות */
    if (v === 'squat') {
      var Q1 = stand({ hip: [-40, -34], torso: 26, h1: ['s', 34, 44], eb: 'D' }), Q2 = stand({ hip: [-24, -36], torso: 34, h1: ['s', 28, 42], eb: 'D' });
      return seq([Q1, Q2], 3400); }
    /* לבנה: קדמת כף הרגל על הלבנה, העקב על הרצפה, הברך ישרה והאגן נע קדימה */
    if (v === 'brick') {
      var K1 = { hip: [-20, -122.3], torso: 4, f1: [10, 0], fa1: 48, f2: [-34, 0], fa2: 90, kb: 'R', kb2: 'R', h1: ['s', 6, 85], h2: ['s', -2, 85] };
      var K2 = Object.assign({}, K1, { hip: [6, -125], torso: 8, f2: [-34, -5], fa2: 108 });
      var bk = seq([K1, K2], 3600); bk.props = [{ k: 'box', r: [18, -11, 26, 15] }]; return bk; }
    /* סוליאוס: אותה עמידה מול הקיר, אבל הברך האחורית כפופה — העקב נשאר למטה */
    if (v === 'soleus') {
      var S1 = { hip: [-8, -114], torso: 8, f1: [-40, 0], f2: [26, 0], kb: 'R', kb2: 'R', h1: [98, -184], eb: 'D' };
      var S2 = Object.assign({}, S1, { hip: [2, -101], torso: 10, h1: [98, -178] });
      var ss = seq([S1, S2], 3600); ss.props = [{ k: 'wall', x: 104 }]; return ss; }
    /* הרגל הנמתחת — האחורית, ישרה עם עקב על הרצפה — היא הקרובה לצופה, כך
       שההדגשה הכתומה יושבת עליה. עד 30.12.2026 הודגשה הרגל הקדמית */
    var A = { hip: [-20, -114], torso: 10, f1: [-74, 0], f2: [26, 0], kb: 'R', kb2: 'R', h1: [98, -178], eb: 'D' };
    var B = Object.assign({}, A, { hip: [-6, -105.6], torso: 14, h1: [98, -175] });
    var s = seq([A, B], 3600); s.props = [{ k: 'wall', x: 104 }]; return s; } };
  P.figure4 = { he: 'מתיחת עכוז (ספרה 4)', hev: { seated: 'מתיחת פיריפורמיס בישיבה' }, fn: function (eq, v) {
    /* בישיבה: הקרסול על הברך השנייה והברך פתוחה הצידה, אל הצופה (הירך והשוק
       נראות קצרות); הגב ישר והחזה מתקרב לשוק */
    if (v === 'seated') {
      var S1 = { hip: [0, -60], torso: 4, f2: [58, 0], fa2: 90, kb2: 'R', f1: [54, -76], tl: 0.46, ss1: 0.5, fa1: 60, kb: 'D', h1: ['h', 34, -14], h2: ['h', 40, -20], eb: '+', eb2: '+' };
      var S2 = Object.assign({}, S1, { torso: 40, h1: ['h', 40, -14], h2: ['h', 48, -18] });
      var st = seq([S1, S2], 3800); st.props = [bench(-46, -52, 70), { k: 'legs', r: [-42, -52, 62, 52] }]; return st; }
    /* בשכיבה: הקרסול על הברך השנייה, הברך נפתחת הצידה, ושתי הידיים מושכות את
       הירך השנייה לחזה */
    var A = { hip: [0, -9], torso: -90, f2: [56, 0], kb2: 'U', f1: [42, -66], tl: 0.5, ss1: 0.5, kb: 'D', fa1: 20, h1: ['s', 78, -36], h2: ['s', 76, -38], eb: 'U' };
    var B = Object.assign({}, A, { f2: [58, -66], fa2: 70, f1: [14, -78], h1: ['s', 74, -40], h2: ['s', 72, -42] });
    return seq([A, B], 3800); } };
  P.stephams = { he: 'מתיחת המסטרינג בעמידה', hev: { fold: 'מתיחת שרשרת אחורית בעמידה', brick: 'התקפלות עם אצבעות על לבנה' }, fn: function (eq, v) {
    /* התקפלות: מעמידה זקופה הגו יורד מהאגן והידיים יורדות אל הרצפה. fold — ברכיים
       רכות; brick — קדמת כפות הרגליים על לבנה, הבהונות מורמות והברכיים ישרות */
    if (v === 'fold' || v === 'brick') {
      var bk = v === 'brick', fa = bk ? 48 : 90;
      var U = stand({ hip: [0, bk ? -125.5 : -124], fa1: fa, fa2: fa, h1: ['s', 4, 86] });
      var MD = stand({ hip: [-16, -122], torso: 66, head: 10, fa1: fa, fa2: fa, h1: ['s', 6, 85] });
      var D = stand({ hip: bk ? [-18, -122] : [-20, -115], torso: 128, head: 14, fa1: fa, fa2: fa, h1: [bk ? 50 : 40, bk ? -4 : -1], eb: '+' });
      var fd = seq([U, MD, D, D, MD], 6000); if (bk) fd.props = [{ k: 'box', r: [6, -10, 30, 14] }]; return fd; }
    /* עקב על מדרגה, הרגל הקדמית ישרה והבהונות למעלה, הגב ישר ונוטה מהאגן */
    var A = { hip: [-10, -124], torso: 6, f1: [74, -34], fa1: 24, kb: 'U', f2: [-10, 0], fa2: 90, kb2: 'R', h1: ['s', 24, 70], eb: 'D' };
    var B = Object.assign({}, A, { hip: [-14, -123], torso: 54, h1: ['s', 22, 74] });
    var s = seq([A, B], 3600); s.props = [{ k: 'box', r: [58, -30, 56, 30] }]; return s; } };
  P.rolldown = { he: 'גלגול עמוד שדרה', fn: function () {
    var A = stand(), B = stand({ hip: [-10, -124], torso: 46, head: 34, bow: -13, h1: ['s', 14, 84] }),
        C = stand({ hip: [-18, -122], torso: 112, head: 22, bow: -15, h1: ['s', 8, 86] });
    return seq([A, B, C, B], 5200); } };
  P.ankle = { he: 'סיבוב קרסול', fn: function () {
    /* הרגל שבאוויר היא הקרובה, ורק כף הרגל מסתובבת */
    var kf = [38, 90, 142, 90].map(function (a) { return stand({ f1: [30, -36], kb: 'R', fa1: a, f2: [0, 0], fa2: 90, kb2: 'R', h1: ['s', 30, 40] }); });
    return seq(kf, 3200); } };
  P.kneewall = { he: 'נדנוד קרסול על קיר', fn: function () {
    /* כף הרגל קרובה לקיר והעקב על הרצפה; הברך עוברת את הבהונות עד הקיר וחוזרת.
       הברך האחורית נשארת במקומה. עד 30.12.2026 הקיר היה רחוק והידיים באוויר */
    var A = { hip: kneelHip(-14, -5), torso: 6, f1: [40, 0], fa1: 90, f2: [-76, -5], fa2: 262, kb: 'R', kb2: 'D', h1: [76, -142], h2: [72, -140], eb: 'D', eb2: 'D' };
    var B = Object.assign({}, A, { hip: kneelHip(-14, -24), torso: 4 });
    var s = seq([A, B], 2600); s.props = [{ k: 'wall', x: 87 }]; return s; } };
  P.wristcar = { he: 'סיבוב שורש כף יד', hev: { hammer: 'פרונציה וסופינציה עם פטיש' }, fn: function (eq, v) {
    /* פטיש, מלפנים: המרפק צמוד לגוף והאמה פונה אל הצופה; רק האמה מסתובבת והפטיש
       נוטה פעם פנימה ופעם החוצה */
    if (v === 'hammer') {
      var hm = [0, 78, 0, -78].map(function (a) { return fstand({ h1: ['s', 30, 40], ah: 1, fs: 0.22, eb: 'R', h2: ['s', -28, 86], fs2: 4.545, wd: 1, wf: a }); });
      var h = front(seq(hm, 4800)); h.hold = 'hammer'; return h; }
    /* הזרוע ישרה לפנים ולא זזה, רק כף היד מציירת מעגל. עד 30.12.2026 זזה כל הזרוע */
    var kf = [[60, -3], [4, 0], [-60, 3], [-4, 0]].map(function (q) { return stand({ h1: ['s', 86, 4 + q[1]], h2: ['s', 86, 4 + q[1]], eb: 'D', eb2: 'D', wf: q[0] }); });
    return seq(kf, 3600); } };
  P.quadhip = { anat: true, he: 'סיבוב ירך על ארבע', fn: function () {
    /* ביחס לאגן (h) — כך הרגל מקיפה את האגן בקשת ולא עוברת דרכו */
    /* הברך אל החזה (כפיפת ירך כ-120°), החוצה-למעלה, פשיטה לאחור וחזרה.
       עד דצמבר 2026 הברך עלתה עד מעל קו הגו — כפיפת ירך של 180°.
       30.12.2026: הרגל שמסתובבת היא הקרובה, ובצד היא נראית קצרה (פונה אל הצופה) */
    var kf = [[-54, 56, 262, 1], [-4, 48, 215, 1], [-44, -6, 250, 0.5], [-120, 10, 262, 1]].map(function (f) { return quadFlat({ f1: ['h', f[0], f[1]], fa1: f[2], tl: f[3], f2: [-134, -2], fa2: 262 }); });
    return seq(kf, 4400); } };
  P.downdog = { he: 'כלב מביט מטה', fn: function () {
    var A = { hip: [-50, -114], torso: 130, f1: [-122, 0], fa1: 120, h1: [62, 0], kb: 'R', eb: 'L' };
    var B = { hip: [-44, -124], torso: 134, f1: [-122, 0], fa1: 150, h1: [62, 0], kb: 'R', eb: 'L' };
    return seq([A, B], 3600); } };
  P.rollback = { he: 'גלגול גליל לגב', hev: { ext: 'פשיטת חזה על גליל', lat: 'גלגול גליל לרחב גבי' }, fn: function (eq, v) {
    /* פשיטה: הישבן על הרצפה, הגליל נשאר במקום מתחת לשכמות, והכתפיים והראש
       נפתחים מעליו לאחור — בלי גלגול */
    if (v === 'ext') {
      var X1 = { hip: [0, -12], torso: -58, bow: -5, f1: [62, 0], kb: 'U', fa1: 90, h1: ['s', -10, -18], h2: ['s', -14, -16], eb: 'U', eb2: 'U', head: 24 };
      var X2 = Object.assign({}, X1, { torso: -72, bow: 5, head: -28, h1: ['s', -20, -8], h2: ['s', -24, -6] });
      var x = seq([X1, X2], 4200); x.props = [{ k: 'ball', c: [-46, -10], r: 10 }]; return x; }
    /* רחב גבי, מלפנים: שוכבים על הצד, הזרוע התחתונה מעל הראש, הגליל מתחת לבית השחי */
    if (v === 'lat') {
      var L1 = fstand({ hip: [8, -20], torso: -67, f1: [84, -3], tl: 0.84, f2: [126, -6], kb: 'U', kb2: 'U', h1: [-26, -4], eb: 'U', h2: [-150, -10], eb2: 'U' });
      var L2 = Object.assign({}, L1, { hip: [-10, -22], f2: [108, -6], h2: [-168, -10], torso: -69 });
      var lt = front(seq([L1, L2], 3400)); lt.props = [{ k: 'ball', c: [-58, -13], r: 13 }]; return lt; }
    /* גב עליון: הידיים מאחורי הראש, האגן באוויר, והגוף נע מעל הגליל הלוך ושוב */
    var A = { hip: [-4, -30], torso: -80, f1: [58, 0], kb: 'U', fa1: 90, h1: ['s', -14, -18], h2: ['s', -18, -16], eb: 'U', eb2: 'U', head: 12 };
    var B = Object.assign({}, A, { hip: [18, -36], torso: -86 });
    var s = seq([A, B], 3000); s.props = [{ k: 'ball', c: [-54, -14], r: 16 }]; return s; } };
  P.rollquad = { he: 'גלגול גליל לירך', hev: { it: 'גלגול גליל ל-IT', add: 'גלגול גליל למקרבים' }, fn: function (eq, v) {
    /* IT, מלפנים: על הצד, נשענים על האמה, הגליל מתחת לצד הירך התחתונה והרגל
       העליונה חוצה ותומכת על הרצפה */
    if (v === 'it') {
      var I1 = fstand({ hip: [-8, -44], torso: -73, f1: [22, -3], tl: 0.86, kb: 'U', f2: [112, -14], kb2: 'U', h1: ['h', 10, -20], eb: 'U', h2: [-66, -5], fs2: 0.3, eb2: '+' });
      var I2 = Object.assign({}, I1, { hip: [14, -44], f2: [134, -14] });
      var it = front(seq([I1, I2], 3400)); it.props = [{ k: 'ball', c: [66, -11], r: 11 }]; return it; }
    /* מקרבים, מלפנים: שכיבה על האמות עם הפנים אל הצופה, ירך אחת פתוחה הצידה
       והגליל (מקצהו — עיגול) מתחת לפנים הירך; הגוף זז הצידה מעל הגליל, מהברך אל המפשעה */
    if (v === 'add') {
      var D1 = fstand({ hip: [-14, -34], torso: 0, shy: -64, nk: 0.35, f1: [62, -7], tl: 0.98, ss1: 0.36, kb: 'U', f2: [-26, -8], tk2: 0.3, ss2: 0.2, kb2: 'L', h1: [6, -4], h2: [-34, -4], fs: 0.2, eb: 'R', eb2: 'L' });
      var D2 = Object.assign({}, D1, { hip: [6, -34], f1: [82, -7], f2: [-8, -8] });
      var ad = front(seq([D1, D2], 3200)); ad.shoeBack = 1; ad.props = [{ k: 'ball', c: [44, -12], r: 12, deep: [-24, 40] }]; return ad; }
    /* ארבע ראשי: על האמות, הגוף ישר והרגליים באוויר; האמות נעוצות והגוף נע מעל הגליל */
    var A = { hip: [-8, -39], torso: 82, head: -10, f1: [-132, -28], fa1: 200, h1: [124, -3], h2: [118, -3], kb: 'D', eb: 'D', eb2: 'D' };
    var B = Object.assign({}, A, { hip: [18, -39], f1: [-106, -28] });
    var s = seq([A, B], 3000); s.props = [{ k: 'ball', c: [-36, -13], r: 14 }]; return s; } };
  P.rollglute = { he: 'גלגול גליל לעכוז', fn: function () {
    /* הקרסול על הברך השנייה והברך פתוחה הצידה (אל הצופה), המשקל על צד הרגל המוצלבת */
    var A = { hip: [-6, -42], torso: -50, head: 20, f2: [58, 0], kb2: 'U', fa2: 90, f1: [44, -70], tl: 0.52, ss1: 0.5, kb: 'D', fa1: 50, h1: [-72, -4], h2: [-76, -4], eb: 'L' };
    var B = Object.assign({}, A, { hip: [12, -42], torso: -57, head: 26, f1: [56, -68] });
    var s = seq([A, B], 3000); s.props = [{ k: 'ball', c: [0, -14], r: 15 }]; return s; } };
  P.rollcalf = { he: 'גלגול גליל לשוק', fn: function () {
    /* רגל על רגל: השוק התחתונה על הגליל, השנייה מונחת עליה, האגן באוויר על הידיים */
    var A = { hip: [0, -28], torso: -39, head: 16, f1: [122, -34], f2: [112, -46], kb: 'U', kb2: 'U', fa1: 24, fa2: 24, h1: [-54, -2], eb: 'L' };
    var B = Object.assign({}, A, { hip: [-20, -28], torso: -41, head: 18, f1: [102, -34], f2: [92, -46] });
    var s = seq([A, B], 3000); s.props = [{ k: 'ball', c: [78, -13], r: 14 }]; return s; } };
  P.rollfoot = { he: 'גלגול כדור לכף הרגל', fn: function () {
    /* כף הרגל שטוחה מעל הכדור ומגלגלת אותו מהעקב אל הבהונות (קודם היא עמדה זקוף לידו) */
    var A = stand({ f1: [6, -17], fa1: 84, f2: [-14, 0], fa2: 90, h1: ['s', 6, 85] }), B = stand({ f1: [28, -17], fa1: 96, f2: [-14, 0], fa2: 90, h1: ['s', 6, 85] });
    var s = seq([A, B], 2600); s.props = [{ k: 'ball', c: [26, -3], r: 7 }]; return s; } };
  /* ---------- תבניות במבט מלפנים (s.front) ---------- */
  function fstand(o) { return Object.assign({ hip: [0, -125], torso: 0, f1: [20, 0], f2: [-20, 0], kb: 'R', kb2: 'L',
    h1: ['s', 30, 86], h2: ['s', -30, 86], eb: 'R', eb2: 'L', fa1: 90, fa2: 90 }, o || {}); }
  function front(s) { s.front = true; return s; }
  P.fsidelunge = { he: 'לאנג׳ צידי', fn: function (eq) {
    var hands = eq === 'db' || eq === 'kb' ? { h1: ['s', 8, 40], h2: ['s', -8, 40], eb: 'D', eb2: 'D' } : { h1: ['s', 6, 36], h2: ['s', -6, 36], eb: 'D', eb2: 'D' };
    var A = fstand(Object.assign({ f1: [40, 0], f2: [-40, 0] }, hands));
    var B = fstand(Object.assign({ hip: [-46, -74], torso: -4, f1: [74, 0], f2: [-86, 0], kb: 'R', kb2: 'L' }, hands));
    var s = seq([A, B], 3000); s.hold = eq === 'db' || eq === 'kb' ? 'goblet' : null; return front(s); } };
  P.fraise = { he: 'הרחקות צד', hev: { seated: 'הרחקות צד בישיבה' }, fn: function (eq, v) {
    var seat = v === 'seated' ? { hip: [0, -80], th: 0.3, f1: [22, 1], f2: [-22, 1] } : {};
    var A = fstand(Object.assign({ h1: ['s', 30, 86], h2: ['s', -30, 86] }, seat));
    var B = fstand(Object.assign({ h1: ['s', 106, 6], h2: ['s', -106, 6], eb: 'D', eb2: 'D' }, seat));
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfeet' : (eq === 'machine' ? null : 'hand');
    if (v === 'seated') s.props = [{ k: 'fseat' }]; return front(s); } };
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
  P.fsidebend = { he: 'כפיפה לצד', fn: function (eq, v) {
    var A = fstand({ f1: [26, 0], f2: [-26, 0], h1: ['s', 24, -80], eb: 'R', h2: ['s', -30, 80] });
    var B = fstand({ f1: [26, 0], f2: [-26, 0], torso: -24, h1: ['s', -46, -72], eb: 'R', h2: ['s', -30, 80] });
    /* בישיבה: שיכול רגליים על הרצפה, היד השנייה נשענת על הרצפה */
    if (v === 'seated') { var sl = { hip: [0, -14], f1: [24, -2], f2: [-24, -2], h2: ['s', -46, 64] };
      A = Object.assign(A, sl); B = Object.assign(B, sl, { h2: ['s', -40, 56] }); }
    var fsb = front(seq([A, B], 3600)); if (v === 'seated') fsb.fwd = { k: 26, a: 44 }; return fsb; } };
  /* מתיחת רצועת ה-IT, מלפנים: רגל אחת חוצה מאחורי השנייה, האגן נדחף אל הצד
     שלה והזרוע מעל הראש נוטה לצד הנגדי. עד 30.12.2026 צוירה כהטיה לצד רגילה */
  P.itstretch = { he: 'מתיחת רצועת ה-IT', fn: function () {
    var A = fstand({ f1: [-6, 0], f2: [9, 0], kb: 'R', kb2: 'L', hip: [0, -124], h1: ['h', 24, -18], eb: 'R', h2: ['s', -8, -87], eb2: 'L' });
    var B = Object.assign({}, A, { hip: [-13, -121], torso: 14, h1: ['h', 26, -14], h2: ['s', 36, -80] });
    return front(seq([A, B], 3600)); } };
  P.fsidewalk = { he: 'הליכה צידית עם גומייה', fn: function (eq) {
    var A = fstand({ hip: [0, -110], f1: [26, 0], f2: [-26, 0], h1: ['s', 30, 62], h2: ['s', -30, 62], eb: 'R', eb2: 'L' });
    var B = fstand({ hip: [14, -110], f1: [70, 0], f2: [-26, 0], h1: ['s', 30, 62], h2: ['s', -30, 62], eb: 'R', eb2: 'L' });
    var C2 = fstand({ hip: [40, -110], f1: [70, 0], f2: [14, 0], h1: ['s', 30, 62], h2: ['s', -30, 62], eb: 'R', eb2: 'L' });
    var s = seq([A, B, C2], 2700); s.hold = eq === 'band' ? 'bandknee' : null; return front(s); } };
  P.fstepside = { he: 'עלייה צידית', fn: function (eq) {
    var A = fstand({ f1: [56, -44], kb: 'R', f2: [-14, 0], h1: ['s', 30, 86], h2: ['s', -30, 86] });
    var B = fstand({ hip: [40, -164], f1: [56, -44], f2: [20, -50], kb2: 'L', h1: ['s', 30, 86], h2: ['s', -30, 86] });
    var s = seq([A, B], 2800); s.props = [{ k: 'box', r: [30, -44, 70, 44] }]; s.hold = eq === 'db' ? 'hand' : null; return front(s); } };
  P.fsidelie = { he: 'הרמת רגל בשכיבה על הצד', fn: function (eq) {
    var A = { hip: [0, -16], torso: -90, f1: [124, -18], f2: [124, -4], kb: 'U', kb2: 'U', h1: ['h', 16, -18], eb: 'U', h2: ['s', -40, 6], eb2: 'U', fa1: 90, fa2: 90 };
    var B = { hip: [0, -16], torso: -90, f1: [110, -72], f2: [124, -4], kb: 'U', kb2: 'U', h1: ['h', 16, -18], eb: 'U', h2: ['s', -40, 6], eb2: 'U', fa1: 90, fa2: 90 };
    var s = seq([A, B], 2600); s.hold = eq === 'cable' ? 'anklecable' : null; return front(s); } };
  P.fsideplank = { he: 'פלאנק צידי', hev: { star: 'פלאנק כוכב', cph: 'פלאנק קופנהגן', rot: 'פלאנק צידי עם סיבוב', dip: 'פלאנק צידי עם ירידת אגן', knee: 'פלאנק צידי עם ברך מורמת' }, fn: function (eq, v) {
    var A = { hip: [0, -20], torso: -72, f1: [118, -12], f2: [118, -2], kb: 'U', kb2: 'U', h1: ['h', 4, -14], eb: 'U', h2: [-62, -2], eb2: 'D', fa1: 90, fa2: 90 };
    var B = { hip: [0, -50], torso: -80, f1: [118, -12], f2: [118, -2], kb: 'U', kb2: 'U', h1: ['s', 3, -108], eb: 'U', h2: [-62, -2], eb2: 'D', fa1: 90, fa2: 90 };
    /* קופנהגן: הרגל העליונה על ספסל, התחתונה באוויר מתחתיו — המקרבים מחזיקים */
    if (v === 'cph') { A = Object.assign({}, A, { hip: [0, -34], torso: -76, f1: [118, -48], f2: [112, -24] }); B = Object.assign({}, A, { hip: [0, -48], torso: -82, f2: [116, -40] });
      var cs = front(seq([A, B], 3000)); cs.props = [bench(100, -48, 50), { k: 'legs', r: [104, -48, 42, 48] }]; return cs; }
    /* כוכב (15 שניות לכל צד): על יד אחת ישרה ועל הצד של כף הרגל התחתונה, הגוף
       בקו ישר, היד העליונה לתקרה והרגל העליונה פתוחה למעלה */
    if (v === 'star') { var S1 = { hip: [8.5, -66.4], torso: -60.3, f1: [131, -125], f2: [118, -3], kb: 'U', kb2: 'U', h1: ['s', 11, -108], eb: '+', h2: [-69, -1], eb2: '+', fa1: 90, fa2: 90 };
      return front(seq([S1, Object.assign({}, S1, { hip: [8.5, -67.6], torso: -60.9, f1: [130, -128] })], 3400)); }
    /* עם סיבוב: היד העליונה מהתקרה עוברת מתחת לגוף וחוזרת */
    if (v === 'rot') { var R1 = Object.assign({}, B, { h1: ['s', 3, -108], eb: 'U' }), R2 = Object.assign({}, B, { hip: [0, -46], shy: 16, h1: ['s', -6, 44], eb: 'D' });
      return front(seq([R1, R2], 3000)); }
    /* ירידת אגן: האגן יורד כמעט עד הרצפה ועולה. ברך מורמת: מחזיקים, והברך
       העליונה נמשכת אל החזה (אלינו — הירך נראית קצרה) */
    if (v === 'dip') { var dp = { f1: [123, -12], f2: [123, -2], h1: ['h', 4, -14], h2: [-59, -2] };
      return front(seq([Object.assign({}, B, dp, { hip: [-5.6, -27], torso: -62.5 }), Object.assign({}, B, dp, { hip: [2, -50] })], 3000)); }
    if (v === 'knee') return front(seq([Object.assign({}, B, { h1: ['h', 4, -14], th2: 1 }), Object.assign({}, B, { h1: ['h', 4, -14], th: 0.36, th2: 1, f1: [70, -58] })], 2800));
    /* פלאנק צידי רגיל הוא החזקה — עד דצמבר 2026 האגן ירד ועלה בכל אחד מהם */
    return front(seq([B, Object.assign({}, B, { hip: [0, -51.5], torso: -79.5 })], 3400)); } };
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
  P.fcrossarm = { he: 'מתיחת כתף', hev: { wall: 'מתיחת כתף אחורית על הקיר' }, fn: function (eq, v) {
    /* על הקיר: הזרוע חוצה את החזה וכף היד על הקיר שבצד הנגדי; הגוף נצמד ומסתובב
       אליו, והיד השנייה משוחררת */
    if (v === 'wall') {
      var W1 = fstand({ hip: [14, -125], h1: [-66, -198], eb: 'D', h2: ['s', -26, 86] });
      var W2 = fstand({ hip: [-6, -124], torso: -3, f1: [16, 0], f2: [-24, 0], h1: [-66, -200], ah: 0.86, eb: 'D', h2: ['s', -26, 86] });
      W1.f1 = [16, 0]; W1.f2 = [-24, 0];
      var w = front(seq([W1, W2], 3800)); w.props = [{ k: 'wall', x: -80 }]; return w; }
    var A = fstand({ h1: ['s', -46, 14], eb: 'D', h2: ['s', -8, 22], eb2: 'D' });
    var B = fstand({ h1: ['s', -58, 8], eb: 'D', h2: ['s', -16, 16], eb2: 'D' });
    return front(seq([A, B], 3600)); } };
  /* מתיחת פרפר מלפנים: כפות הרגליים צמודות, הברכיים נפתחות לצדדים */
  P.fbutterfly = { he: 'מתיחת פרפר', hev: { wide: 'מתיחת מקרבים בישיבה רחבה', saw: 'המסור (פילאטיס)', cross: 'מתיחת אגן בישיבה מוצלבת' }, fn: function (eq, v) {
    /* ישיבה רחבה: הרגליים ישרות לצדדים, הגו נוטה קדימה (אל הצופה — מתקצר).
       24.12.2026: shy היה חיובי — הכתפיים עלו במקום לרדת, הגו נשאר באורכו והצוואר
       נמתח כמו של ג׳ירפה. שלילי = קו הכתפיים יורד, כמו בסקוואט מלפנים */
    if (v === 'wide') { var W1 = fstand({ hip: [0, -14], f1: [126, -6], f2: [-126, -6], tl: 0.905, ss1: 0.905, tk2: 0.905, ss2: 0.905, kb: 'U', kb2: 'U', fa1: 90, fa2: 90, h1: ['s', 40, 70], h2: ['s', -40, 70] });
      var ws = front(seq([W1, Object.assign({}, W1, { shy: -34, ah: 0.6, h1: ['s', 30, 40], h2: ['s', -30, 40] })], 3600)); ws.fwd = { k: 27, a: 53 }; return ws; }
    /* המסור: ישיבה רחבה, הידיים לצדדים; הגו מסתובב ונוטה, היד מגיעה לכף הרגל הנגדית */
    if (v === 'saw') { var S0 = fstand({ hip: [0, -14], f1: [122, -6], f2: [-122, -6], tl: 0.875, ss1: 0.875, tk2: 0.875, ss2: 0.875, kb: 'U', kb2: 'U', h1: ['s', 108, -6], h2: ['s', -108, -6], eb: 'D', eb2: 'D' });
      var SR = Object.assign({}, S0, { torso: -46, shy: -12, h1: [-104, -13], h2: ['s', -10, -84], eb: 'D', eb2: 'L' }), SL = Object.assign({}, S0, { torso: 46, shy: -12, h1: ['s', 10, -84], h2: [104, -13], eb: 'R', eb2: 'D' });
      var sw = front(seq([S0, SR, S0, SL], 5200)); sw.fwd = { k: 31, a: 61 }; return sw; }
    /* ישיבה מוצלבת: השוקיים מצטלבות לפני הגוף, והגו כולו נוטה קדימה מהאגן */
    if (v === 'cross') { var C1 = fstand({ hip: [0, -14], f1: [-8, -4], f2: [8, -8], tl: 0.582, ss1: 0.94, tk2: 0.582, ss2: 0.94, kb: 'R', kb2: 'L', h1: ['s', 34, 72], h2: ['s', -34, 72] });
      var cs = front(seq([C1, Object.assign({}, C1, { shy: -36, ah: 0.62, h1: ['s', 24, 46], h2: ['s', -24, 46] })], 3800)); cs.fwd = { k: 26, a: 44 }; return cs; }
    var A = fstand({ hip: [0, -14], f1: [24, -2], f2: [-24, -2], kb: 'R', kb2: 'L', h1: ['s', 20, 86], h2: ['s', -20, 86] });
    var B = fstand({ hip: [0, -14], f1: [15, -4], f2: [-15, -4], kb: 'R', kb2: 'L', h1: ['s', 18, 86], h2: ['s', -18, 86] });
    var bs = front(seq([A, B], 3600)); bs.fwd = { k: 26, a: 44 }; return bs; } };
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
  P.curl = { he: 'כפיפת מרפקים', hev: { spider: 'כפיפת עכביש', high: 'כפיפה בכבל גבוה', conc: 'כפיפה מרוכזת', trx: 'כפיפת מרפקים ברצועות', seated: 'כפיפת מרפקים בישיבה', lying: 'כפיפת מרפקים בשכיבה' }, fn: function (eq, v) {
    var A = stand({ h1: ['s', 6, 86] }), B = stand({ h1: ['s', 26, 18], eb: 'D' });
    /* סקוט: יושבים, הזרוע מונחת על כרית משופעת קדימה, רק האמה זזה */
    /* בשיפוע: גב על ספסל משופע, הזרועות תלויות אנכית מאחורי קו הגו */
    if (v === 'incline') { A = { hip: [40, -58], torso: -55, f1: [104, 0], kb: 'U', h1: ['s', 0, 86], eb: 'D' };
      B = { hip: [40, -58], torso: -55, f1: [104, 0], kb: 'U', h1: ['s', 30, 18], eb: 'D' }; }
    if (v === 'preacher') { A = { hip: [0, -62], torso: 10, f1: [58, 0], kb: 'R', h1: ['s', 67, 57], eb: 'D' };
      B = { hip: [0, -62], torso: 10, f1: [58, 0], kb: 'R', h1: ['s', 28, -12], eb: 'D' }; }
    /* בכבל גבוה (תנוחת פוזה), מלפנים: הזרועות פרושות לצדדים בגובה הכתפיים,
       המרפקים נשארים במקום והידיים נמשכות אל הראש */
    if (v === 'high' || v === 'highseat') { var hb = v === 'highseat' ? { hip: [0, -80], th: 0.3, f1: [22, 1], f2: [-22, 1] } : {};
      var HA = fstand({ h1: ['s', 104, -4], h2: ['s', -104, -4], eb: 'D', eb2: 'D' }), HB = fstand({ h1: ['s', 46, -38], h2: ['s', -46, -38], eb: 'D', eb2: 'D' });
      var hs = front(seq([Object.assign(HA, hb), Object.assign(HB, hb)], 2400)); hs.hold = eq === 'band' ? 'hband' : 'hcable'; if (v === 'highseat') hs.props = [{ k: 'fseat' }]; return hs; }
    /* עכביש: החזה על ספסל משופע, הזרועות תלויות אנכית מול הכרית, רק האמה
       עולה. עד דצמבר 2026 צויר בעמידה */
    if (v === 'spider') {
      var hp = [-34, -96]; A = { hip: hp, torso: 50, f1: [6, 0], kb: 'R', h1: ['s', 6, 86], eb: 'D' };
      B = Object.assign({}, A, { h1: ['s', 36, 22], eb: 'D' });
      var sp = seq([A, B], 2400); sp.props = [chestPad(hp, 50)]; sp.hold = eq === 'bar' ? 'plate' : 'hand'; return sp; }
    /* מרוכזת: יושבים, הגו נוטה קדימה, המרפק נשען על פנים הירך והזרוע תלויה */
    if (v === 'conc') {
      A = { hip: [0, -62], torso: 38, f1: [56, 0], f2: [40, 0], kb: 'R', kb2: 'R', h1: ['s', 0, 88], eb: 'D', h2: ['h', 40, -6], eb2: 'D' };
      B = Object.assign({}, A, { h1: ['s', -28, 18], eb: 'U' });
      var cs = seq([A, B], 2400); cs.props = [bench(-60, -58, 76), { k: 'legs', r: [-56, -58, 68, 58] }];
      cs.hold = eq === 'cable' ? 'cable' : 'hand'; cs.cable = [70, -4]; return cs; }
    /* ברצועות: הגוף ישר ונוטה לאחור, הידיים אוחזות ברצועות מולו */
    if (v === 'trx') {
      A = { hip: [-72, -103], torso: -35, f1: [0, 0], kb: 'R', h1: ['s', 60, -58], eb: 'D' };
      B = { hip: [-33, -122], torso: -15, f1: [0, 0], kb: 'R', h1: ['s', 14, -40], eb: 'D' };
      var ts = seq([A, B], 2400); ts.hold = 'trxhands'; return ts; }
    /* בישיבה: על ספסל בלי משענת. משקולות תלויות לצד הגוף; מוט מתחיל מעל הירכיים */
    if (v === 'seated') { var CS = { hip: [0, -62], torso: 0, f1: [58, 0], f2: [50, 0], kb: 'R', kb2: 'R' }, sb = eq === 'bar' || eq === 'cable';
      A = Object.assign({}, CS, { h1: sb ? ['s', 52, 34] : ['s', 2, 86], eb: 'D' }); B = Object.assign({}, CS, { h1: ['s', 28, 12], eb: 'D' }); }
    /* בשכיבה על הגב: הזרוע לאורך הגוף, רק האמה עולה */
    if (v === 'lying') { A = { hip: [40, -58], torso: -90, f1: [104, 0], kb: 'U', h1: ['s', 84, -6], eb: 'D' }; B = Object.assign({}, A, { h1: ['s', 26, -26], eb: 'D' }); }
    /* בייסיאן: הגב לכבל, הזרוע מתחילה מאחורי הגוף. דראג: המרפקים נסוגים והמוט צמוד לגוף */
    if (v === 'bayes') { A = stand({ torso: 6, f1: [20, 0], f2: [-26, 0], h1: ['s', -40, 76], eb: 'D' }); B = stand({ torso: 6, f1: [20, 0], f2: [-26, 0], h1: ['s', 14, 22], eb: 'D' }); }
    if (v === 'drag') B = stand({ h1: ['s', 14, 34], eb: 'L' });
    if (v === 'iso') { A = stand({ h1: ['s', 46, 42], eb: 'D' }); B = stand({ h1: ['s', 46, 40], eb: 'D' }); }
    var s = seq([A, B], 2400); s.hold = eq === 'bar' || eq === 'smith' ? 'plate' : eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfoot' : eq === 'machine' || eq === 'bench' ? 'handle' : eq === 'trx' ? 'trxhands' : eq === 'kb' ? 'kb' : 'hand';
    s.cable = v === 'bayes' ? [-120, -6] : v === 'lying' ? [190, -10] : v === 'seated' ? [110, -6] : [30, -4]; if (v === 'towel') s.hold = null;
    if (v === 'lying') s.props = [{ k: 'pbench', v: 'flat' }]; if (v === 'seated') s.props = [bench(-50, -58, 80), { k: 'legs', r: [-46, -58, 72, 58] }];
    if (v === 'incline') s.props = [{ k: 'pbench', v: 'incline' }];
    if (v === 'preacher') { s.props = [{ k: 'seat', low: true }, { k: 'preacher' }]; if (s.hold === 'cable') s.cable = [130, -40]; else if (s.hold !== 'plate') s.hold = 'hand'; }
    return s; } };
  P.pushdown = { he: 'פשיטת מרפק', hev: { seated: 'פשיטת מרפק במכונה בישיבה', seatc: 'פשיטת מרפק בישיבה' }, fn: function (eq, v) {
    /* במכונה בישיבה: הידיות לצד הגוף, דוחפים מטה עד יישור */
    if (v === 'seated' || v === 'seatc') { var MA = { hip: [0, -62], torso: 4, f1: [56, 0], kb: 'R', h1: ['s', 26, 22], eb: 'D' };
      var ms = seq([MA, Object.assign({}, MA, { h1: ['s', 4, 84], eb: 'D' })], 2400); ms.props = [{ k: 'seat' }]; ms.hold = 'handle'; if (eq === 'cable' || eq === 'band') { ms.hold = eq; ms.cable = [44, -300]; ms.props = [bench(-50, -58, 80), { k: 'legs', r: [-46, -58, 72, 58] }]; } return ms; }
    var A = stand({ torso: 8, h1: ['s', 28, 20], eb: 'D' }), B = stand({ torso: 8, h1: ['s', 10, 86] });
    var s = seq([A, B], 2400); s.hold = eq === 'band' ? 'band' : eq === 'machine' ? 'handle' : 'cable'; s.cable = [36, -330]; return s; } };
  P.ohext = { he: 'פשיטת מרפק מעל הראש', hev: { kneel: 'פשיטת מרפק בכריעה עם הגב לכבל', trx: 'פשיטת מרפק בהטיה קדימה', seated: 'פשיטת מרפק מעל הראש בישיבה', incline: 'פשיטת מרפק מעל הראש בשיפוע' }, fn: function (eq, v) {
    /* ברצועות / על הקיר: הגוף ישר ונוטה קדימה, הידיים מעל הראש; מיישרים
       את המרפקים והגוף חוזר לזקוף יותר */
    if (v === 'trx' || v === 'wall') {
      var wall = v === 'wall';
      var TA = { hip: [wall ? 67 : 63, wall ? -107 : -109], torso: wall ? 32 : 30, f1: [0, 0], kb: 'R', h1: wall ? [136, -251] : ['s', 30, -50], eb: wall ? 'U' : 'D' };
      var TB = { hip: [wall ? 43 : 33, wall ? -118 : -122], torso: wall ? 20 : 15, f1: [0, 0], kb: 'R', h1: wall ? [136, -251] : ['s', 62, -60], eb: wall ? 'U' : 'D' };
      var ts = seq([TA, TB], 2400); if (wall) ts.props = [{ k: 'wall', x: 142 }]; else ts.hold = 'trxhands'; return ts; }
    var A = stand({ h1: ['s', -26, -14], eb: 'U' }), B = stand({ h1: ['s', 6, -86], eb: 'U' });
    if (v === 'kneel') { var kb0 = { hip: [-8, -64], torso: 6, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D' };
      A = Object.assign({}, kb0, { h1: ['s', -26, -14], eb: 'U' }); B = Object.assign({}, kb0, { h1: ['s', 22, -82], eb: 'U' });
      var ks = seq([A, B], 2600); ks.hold = 'cable'; ks.cable = [-110, -60]; return ks; }
    /* בישיבה: על ספסל, המשקל יורד מאחורי הראש והמרפקים נשארים גבוה */
    if (v === 'seated') { var S0 = { hip: [0, -62], torso: 0, f1: [58, 0], f2: [50, 0], kb: 'R', kb2: 'R' };
      A = Object.assign({}, S0, { h1: ['s', -26, -14], eb: 'U' }); B = Object.assign({}, S0, { h1: ['s', 6, -86], eb: 'U' }); }
    /* בשיפוע: הגב על ספסל משופע, הזרועות בהמשך הגוף, האמה יורדת אל מאחורי הראש */
    if (v === 'incline') { A = { hip: [40, -58], torso: -55, f1: [104, 0], kb: 'U', h1: ['s', -66, -22], eb: 'U' }; B = Object.assign({}, A, { h1: ['s', -34, -80], eb: 'U' }); }
    var s = seq([A, B], 2600); s.props = v === 'seated' ? [bench(-50, -58, 80), { k: 'legs', r: [-46, -58, 72, 58] }] : v === 'incline' ? [{ k: 'pbench', v: 'incline' }] : [];
    s.hold = eq === 'cable' ? 'cable' : eq === 'band' ? 'bandfoot' : eq === 'bar' ? 'plate' : eq === 'kb' ? 'kb' : 'hand'; s.cable = v === 'incline' ? [-150, -20] : [-60, 0]; return s; } };
  P.skull = { he: 'צרפתי', hev: { incline: 'פשיטת מרפק בשיפוע', decline: 'פשיטת מרפק בשיפוע שלילי' }, fn: function (eq, v) {
    /* בשיפוע / שיפוע שלילי: אותה תנועה, הזרוע אנכית והגב על הספסל המשופע */
    var t = v === 'incline' ? -62 : v === 'decline' ? -102 : -90;
    var A = { hip: [40, -58], torso: t, f1: [104, 0], h1: ['s', 4, -86], kb: 'U', eb: 'U' };
    var B = { hip: [40, -58], torso: t, f1: [104, 0], h1: ['s', -32, -40], kb: 'U', eb: 'U' };
    var s = seq([A, B], 2600); s.props = [{ k: 'pbench', v: v || 'flat' }]; s.hold = eq === 'bar' ? 'plate' : eq === 'cable' ? 'cable' : eq === 'band' ? 'band' : eq === 'kb' ? 'kb' : 'hand'; s.cable = [-110, -40]; return s; } };
  P.kickback = { he: 'קיקבק', fn: function (eq) {
    var A = stand({ hip: [-52, -108], torso: 72, h1: ['s', -18, 40], eb: 'D' }), B = stand({ hip: [-52, -108], torso: 72, h1: ['s', -84, 22] });
    var s = seq([A, B], 2400); s.hold = eq === 'cable' ? 'cable' : 'hand'; s.cable = [60, -10]; return s; } };
  /* נקודה על החזה ביחס לכתף, לפי זווית הגו: k — לאורך הגו, f — קדימה ממנו */
  function chestAt(a, k, f) { var r = a * Math.PI / 180; return ['s', -Math.sin(r) * k + Math.cos(r) * f, Math.cos(r) * k + Math.sin(r) * f]; }
  P.crunch = { he: 'כפיפות בטן', hev: { wt: 'כפיפות בטן עם משקולת', decl: 'כפיפות בטן על ספסל שיפוע שלילי', tsu: 'סיט-אפ טורקי', rollup: 'רול-אפ', obl: 'כפיפות אלכסוניות' }, fn: function (eq, v) {
    /* משקולת על החזה בשתי ידיים; ועל ספסל בשיפוע שלילי — הרגליים נעולות
       בצד הגבוה, הראש בצד הנמוך, הידיים שלובות על החזה */
    if (v === 'wt' || v === 'decl') {
      var cp = function (a, o) { return Object.assign({ torso: a, h1: chestAt(a, 22, 19), eb: 'D', ah: 0.55, fs: 0.75 }, o); };
      if (v === 'wt') {
        var wo = { hip: [0, -8], f1: [62, 0], kb: 'U' }, ws = seq([cp(-92, wo), cp(-58, wo)], 2200); ws.hold = 'parts'; ws.gz = 12;
        ws.parts = function (J) { var m = mMid(J.wrR, J.wrL), a = Math.atan2(J.sc[1] - J.hc[1], J.sc[0] - J.hc[0]); return [{ t: 'dbell', c: [m[0], m[1] - 2, 0], rot: a, fg: true, x: true }]; }; return ws; }
      var dq = { hip: [0, -62], f1: [82, -46], kb: 'U', fa1: 60 }, dc = seq([cp(-108, dq), cp(-22, dq)], 2800); dc.gz = 8;
      dc.props = [{ k: 'ipad', a: [33, -59], b: [-114, -5] }];
      dc.parts = function () { var B = { back: true }; return [mT(v3(33, -56), v3(72, -34), 7, B), mT(v3(72, -34), v3(84, -62), 5, B), mRoll([90, -60], 7, 4, 26, { fg: true }), mRoll([90, -60], 7, -26, -4, B), mRoll([64, -44], 7, 4, 26, B), mT(v3(-84, -14), v3(-84, 0), 7, B)]; };
      return dc; }
    /* סיט-אפ טורקי: יד אחת נעולה מעל הכתף עם משקולת ונשארת אנכית לתקרה
       לכל אורך העלייה, היד השנייה נשענת על הרצפה */
    if (v === 'tsu') {
      var tk = { hip: [0, -8], f1: [125.5, -6], f2: [118, -6], kb: 'U', h1: ['s', 0, -87.5], h2: [6, -3], eb: '+', eb2: '+' };
      var ts0 = seq([Object.assign({ torso: -92 }, tk), Object.assign({ torso: -5 }, tk)], 3000); ts0.hold = 'parts'; ts0.wide = 14;
      ts0.parts = function (J) { return [{ t: 'dbell', c: [J.wrR[0], J.wrR[1] - 4, J.wrR[2]], fg: true, x: true }]; }; return ts0; }
    /* רול-אפ (פילאטיס): רגליים ישרות, הידיים מעל הראש; מתגלגלים חוליה-חוליה
       עד קיפול לפנים אל כפות הרגליים, וחוזרים באותה דרך */
    if (v === 'rollup') {
      var ru = function (a, h, hd) { return { hip: [0, -8], torso: a, head: hd || 0, f1: [125.5, -6], fa1: 10, kb: 'U', h1: h, eb: '+' }; };
      return flow([[ru(-92, ['s', -87, -4]), 0.8, 0.3], [ru(-86, ['s', 12, -87], 16), 1], [ru(-44, ['s', 86, -16], 34), 1], [ru(36, ['s', 76, 44], 26), 1.1, 0.4], [ru(-44, ['s', 86, -16], 34), 1.1], [ru(-86, ['s', 12, -87], 16), 0.9]], 6400); }
    /* על הכדור: הגב התחתון והאגן על הכדור, כפות הרגליים על הרצפה; הגו נפתח אחורה
       מעבר לאופקי (הטווח הגדול) ומתקפל למעלה. עד דצמבר 2026 שכבו על הרצפה לידו */
    if (eq === 'ball') {
      var bc = { hip: [16, -76], torso: -104, f1: [92, 0], h1: ['s', -10, -16], kb: '-', eb: 'U', head: -4 };
      var bq = seq([bc, Object.assign({}, bc, { hip: [18, -74], torso: -60, head: 8 })], 2400); bq.props = [{ k: 'ball', c: [-14, -32], r: 32 }]; return bq; }
    /* אלכסוניות: יד אחת מאחורי הראש והשנייה על הרצפה; הכתף של אותו צד עולה אל הברך
       הנגדית (מלפנים — המרפק חוצה את קו האמצע), ואז הצד השני */
    if (v === 'obl') {
      var ob = function (a, near, up) { var hd = ['s', -10, -16], fl = up ? ['s', 72, 50] : ['s', 87, 6], z = up ? -30 : 16;
        return { hip: [0, -8], torso: a, head: up ? 10 : 0, f1: [62, 0], kb: 'U', h1: near ? hd : fl, h2: near ? fl : hd, eb: 'U', eb2: 'U', z1: near ? z : 44, z2: near ? -44 : -z }; };
      return named(flow([[ob(-92, 1), 0.8, 0.1], [ob(-52, 1, 1), 0.9, 0.2], [ob(-92, 1), 0.5], [ob(-92, 0), 0.8, 0.1], [ob(-52, 0, 1), 0.9, 0.2], [ob(-92, 0), 0.5]], 5400), 'c:כפיפה וסיבוב|e:חזרה|a:החלפת יד|c:כפיפה וסיבוב|e:חזרה|a:החלפת יד'); }
    var top = v === 'situp' ? -12 : -58;
    var A = { hip: [0, -8], torso: -92, f1: [62, 0], h1: ['s', -10, -16], kb: 'U', eb: 'U' };
    var B = { hip: [0, -8], torso: top, f1: [62, 0], h1: ['s', -10, -16], kb: 'U', eb: 'U' };
    if (eq === 'cable') { A = stand({ hip: [-20, -60], torso: 30, f1: [10, 0], h1: ['s', 4, -20], eb: 'U' }); A.kb = 'D';
      B = stand({ hip: [-20, -60], torso: 80, f1: [10, 0], h1: ['s', 4, -20], eb: 'U' }); B.kb = 'D'; }
    /* במכונה: יושבים, הידיות ליד החזה, הגו מתקפל קדימה */
    if (v === 'machine') { var M1 = { hip: [0, -62], torso: -4, f1: [56, 0], kb: 'R', h1: ['s', 16, 26], eb: 'D' };
      var ms = seq([M1, Object.assign({}, M1, { torso: 32 })], 2200); ms.props = [{ k: 'seat' }]; return ms; }
    /* אופניים / מתיחת רגל אחת (פילאטיס): ראש וכתפיים מורמים, רגל אחת
       מתקפלת אל החזה והשנייה נשלחת — לסירוגין. עד דצמבר 2026 — סיבוב בישיבה */
    if (v === 'bike' || v === 'sls') {
      var hb = v === 'sls' ? ['s', 46, 26] : ['s', -10, -16], eh = v === 'sls' ? 'D' : 'U';
      var K1 = { hip: [0, -8], torso: -66, f1: [36, -64], f2: [118, -40], kb: 'U', kb2: 'U', h1: hb, eb: eh, h2: hb, eb2: eh };
      var K2 = Object.assign({}, K1, { torso: -64, f1: [118, -40], f2: [36, -64] });
      var bs = seq([K1, K2], 1800); bs.cyc = true; return bs; }
    var s = seq([A, B], 2200); if (eq === 'cable') { s.hold = 'cable'; s.cable = [40, -300]; s.kneel = true; }
    return s; } };
  P.legraise = { he: 'הרמות רגליים', hev: { seated: 'הרמת ברכיים בישיבה', march: 'צעידה בשכיבה', rev: 'כפיפות בטן הפוכות', hiplift: 'הרמת אגן הפוכה', flutter: 'בעיטות רפרוף', scissor: 'בעיטות מספריים',
    dflag: 'דגל דרקון', candle: 'פמוט (candlestick)', decl: 'הרמות רגליים על ספסל שיפוע שלילי', water: 'ברכיים לחזה במים' }, fn: function (eq, v) {
    var LY = { hip: [0, -8], torso: -92, h1: [6, -3], kb: '-', kb2: '-', eb: 'U' };
    function ly(o) { return Object.assign({}, LY, o); }
    /* הפוכות: הברכיים נמשכות אל החזה והאגן מתגלגל ועולה מהרצפה */
    if (v === 'rev') return seq([ly({ f1: ['h', 62, -60], fa1: 40 }), ly({ hip: [-3.4, -28], torso: -107, head: 15, f1: ['h', 16, -85], fa1: 10 })], 2400);
    /* הרמת אגן: הרגליים ישרות לתקרה ורק האגן עולה ישר למעלה */
    if (v === 'hiplift') return seq([ly({ f1: ['h', 5, -125], fa1: 0 }), ly({ hip: [-5, -32], torso: -110, head: 18, f1: ['h', 1, -125], fa1: 0 })], 2200);
    /* רפרוף — בעיטות קטנות ומהירות ליד הרצפה; מספריים — פתיחה גדולה ואיטית יותר */
    if (v === 'flutter' || v === 'scissor') {
      var fl = v === 'flutter', up = fl ? ['h', 119, -41] : ['h', 82, -95], lo = fl ? ['h', 125, -10] : ['h', 124.5, -14];
      var fk = seq([ly({ f1: up, f2: lo, fa1: 50, fa2: 70 }), ly({ f1: lo, f2: up, fa1: 70, fa2: 50 })], fl ? 620 : 1500); if (fl) fk.cyc = true; return fk; }
    /* דגל דרקון: שוכבים על ספסל ואוחזים בו מאחורי הראש; הגוף קו ישר אחד
       מהכתפיים עד כפות הרגליים, ורק הכתפיים נשענות */
    if (v === 'dflag') {
      var df = function (g) { var r = g * Math.PI / 180, u = [Math.cos(r), -Math.sin(r)]; return { hip: [-78 + 78 * u[0], -60 + 78 * u[1]], torso: -(90 + g), head: g - 2, f1: [-78 + 207 * u[0], -60 + 207 * u[1]], fa1: 90 - g, kb: '-', h1: [-116, -54], eb: 'U' }; };
      var ds = seq([df(70), df(7)], 3400); ds.via = df(38.5); ds.props = [bench(-146, -48, 172), { k: 'legs', r: [-138, -48, 156, 48] }]; return ds; }
    /* פמוט: מישיבה מתגלגלים לאחור על הכתפיים, האגן והרגליים נשלחים ישר למעלה, וחוזרים */
    if (v === 'candle') {
      var c0 = { hip: [0, -14], torso: 18, f1: ['h', 44, 10], fa1: 90, kb: '-', h1: ['s', 78, 37], eb: '+', head: 6 };
      var c1 = { hip: [-12, -16], torso: -84, f1: ['h', 44, -56], fa1: 30, kb: '-', h1: [-4, -4], eb: '+', head: 10 };
      var c2 = { hip: [-82, -92], torso: -177, f1: ['h', 4, -125.8], fa1: 0, kb: '-', h1: [-2, -4], eb: '+', head: 84 };
      return named(flow([[c0, 0.8, 0.3], [c1, 0.8], [c2, 0.9, 0.7], [c1, 0.8]], 4200), 'a:גלגול לאחור|c:הרמה|e:ירידה|c:חזרה לישיבה'); }
    /* ספסל בשיפוע שלילי: הראש בצד הגבוה, הידיים אוחזות בספסל מאחוריו, הרגליים
       הישרות יורדות עד קו הגוף ועולות */
    if (v === 'decl') {
      var db0 = { hip: [0, -56.5], torso: -64.5, h1: [-110, -107], eb: 'U', kb: '-' };
      var dl = seq([Object.assign({ f1: ['h', 119, 40], fa1: 60 }, db0), Object.assign({}, db0, { f1: ['h', 48, -116], fa1: 10, hip: [-3, -59], torso: -66 })], 2800);
      dl.props = [{ k: 'ipad', a: [12, -35], b: [-112, -94] }]; dl.parts = function () { return [mT(v3(-98, -88), v3(-98, 0), 7, { back: true }), mT(v3(-112, -94), v3(-112, -112), 5, { back: true }), mRoll([-112, -110], 5, -20, 20, { back: true })]; }; return dl; }
    /* במים: הגוף זקוף ושקוע עד החזה, הברכיים נמשכות יחד אל החזה והידיים מייצבות */
    if (v === 'water') {
      var wa = { hip: [0, -134], torso: 2, f1: ['h', 2, 125], kb: '-', h1: ['s', 62, 34], h2: ['s', 54, 40], eb: 'D' };
      var wt = seq([wa, Object.assign({}, wa, { hip: [-6, -140], torso: 8, f1: ['h', 44, 8], fa1: 110, h1: ['s', 50, 58], h2: ['s', 42, 62] })], 2600); wt.water = -176; return wt; }
    /* בישיבה: נשענים על הידיים מאחור, הברכיים עולות אל החזה */
    if (v === 'seated') { var S1 = { hip: [0, -12], torso: -34, f1: [118, -24], kb: 'U', h1: [-46, 0], eb: 'L' };
      return seq([S1, Object.assign({}, S1, { torso: -26, f1: [40, -46] })], 2400); }
    /* צעידה בשכיבה: רגל אחת על הרצפה, השנייה עולה ישרה ויורדת לאט */
    if (v === 'march') { var M1 = { hip: [0, -8], torso: -92, f1: [124, -8], f2: [124, -4], h1: [6, -3], kb: 'U', kb2: 'U', eb: 'U' };
      M1.f1 = ['h', 125, 0]; M1.f2 = [124, -4];
      return seq([M1, Object.assign({}, M1, { f1: ['h', 72, -102] })], 3000); }
    return seq([ly({ f1: ['h', 125.5, -2], fa1: 60 }), ly({ f1: ['h', 16, -124], fa1: 0 })], 2600); } };
  /* סיבוב מצד לצד: הידיים יחד, z — כמה הן לצד (חיובי = ימין הדמות). מהצד
     סיבוב לא נראה, ולכן זווית הפתיחה מלפנים */
  function hz(p, z, w) { w = w == null ? 6 : w; return Object.assign({}, p, { z1: z + w, z2: z - w }); }
  /* עמוד כבלים / עוגן גומייה בצד הדמות, וקו ממנו אל הידיים */
  function sidePull(eq, a) {
    return function (J) {
      var m = mMid(J.wrR, J.wrL), B = { back: true }, o = [mGrip(v3(m[0], m[1], m[2] - 8), v3(m[0], m[1], m[2] + 8), { fg: true })];
      if (eq === 'band') o.push(mCab(m, a, { w: 3, col: BAND }), mT(v3(a[0], -300, a[2]), v3(a[0], -3, a[2]), 6, B), mPul(a, 5, a[2], B));
      else o.push(mCab(m, a, { w: 2 }), mT(v3(a[0] - 9, -306, a[2]), v3(a[0] - 9, -3, a[2]), 7, B), mT(v3(a[0] + 9, -306, a[2]), v3(a[0] + 9, -3, a[2]), 7, B), mT(v3(a[0], -306, a[2] - 12), v3(a[0], -306, a[2] + 12), 8, B), mT(v3(a[0] - 14, -3, a[2]), v3(a[0] + 14, -3, a[2]), 8, B), mPul(a, 7, a[2], B));
      return o; };
  }
  P.twist = { he: 'סיבוב גו', fn: function (eq) {
    if (eq === 'cable' || eq === 'band') return P.woodchop.fn(eq);
    /* רוסיאן טוויסט: יושבים בנטייה לאחור, והידיים עם המשקל עוברות מעל הירכיים
       מצד לצד: לצד הקרוב — לפני הגוף, לצד הרחוק — המשקל נעלם מאחורי הירכיים */
    var T0 = { hip: [0, -10], torso: -36, f1: [78, -22], fa1: 70, kb: 'U', eb: 'D' };
    var c = hz(Object.assign({}, T0, { h1: ['s', 62, 22] }), 0), r = hz(Object.assign({}, T0, { h1: ['s', 20, 58] }), 44), l = hz(Object.assign({}, T0, { h1: ['s', 50, 46] }), -44);
    var s = flow([[r, 0.7, 0.12], [c, 0.7], [l, 0.7, 0.12], [c, 0.7]], 2400);
    if (eq !== 'bw') { s.hold = 'parts'; s.parts = function (J) { var m = mMid(J.wrR, J.wrL); return [eq === 'db' || eq === 'kb' || eq === 'bar' ? { t: 'dbell', c: [m[0] + 3, m[1] + 2, m[2]], x: true, fg: true } : { t: 'sph', c: [m[0] + 6, m[1], m[2]], r: 15, fg: true }]; }; }
    return s; } };
  P.woodchop = { he: 'וודצ׳ופר', hev: { up: 'וודצ׳ופר מלמטה למעלה', lmine: 'סיבוב לנדמיין', rotpress: 'הדף גומייה סיבובי', trx: 'סיבוב מתפרץ ברצועות' }, fn: function (eq, v) {
    var st = stand({ f1: [2, 0], f2: [-4, 0], eb: 'D' }), s;
    function w(o) { return Object.assign({}, st, o); }
    /* לנדמיין: קצה המוט בשתי ידיים כמעט ישרות, קשת מירך לירך דרך גובה הפנים */
    if (v === 'lmine') {
      var LR = w({ hip: [-6, -119], torso: 10, h1: ['s', 32, 53] }), LT = w({ hip: [-4, -123], torso: 8, h1: ['s', 72, -8] });
      s = flow([[hz(LR, 46), 0.9, 0.15], [hz(LT, 0), 0.9], [hz(LR, -46), 0.9, 0.15], [hz(LT, 0), 0.9]], 3600); s.hold = 'parts'; s.wide = 12; s.view0 = 'front';
      s.parts = function (J) { var m = mMid(J.wrR, J.wrL), p = v3(236, -3, 0); function k(f) { return mMid(m, p, f); }
        return [mT(k(-0.05), p, 4.6, { keep: 1, col: GC.shaft, fg: true }), mDisc(k(0.1), 15, k(0.1)[2], { col: '#202126', fg: true }), mBox(226, 246, -8, 2, -10, 10, MS.steelD, { back: true })]; };
      return s; }
    /* הדף סיבובי: הגומייה מהצד בגובה החזה; מסתובבים מהאגן ודוחפים מהר הרחק
       מהעוגן, עד זרועות ישרות (מהצד הן נראות קצרות כי הן פונות הצידה) */
    if (v === 'rotpress') {
      s = flow([[hz(w({ hip: [-10, -114], torso: 4, h1: ['s', 14, 26] }), 26), 0.45, 0.35], [hz(w({ hip: [0, -122], torso: 8, h1: ['s', 56, 8], ah: 0.64, fs: 0.64 }), -62), 1.3, 0.25]], 2300);
      s.hold = 'parts'; s.wide = 16; s.view0 = 'front'; s.parts = sidePull('band', v3(-6, -178, 165)); s.ext = [[-6, -300, 170], [0, 0, -90]]; return s; }
    /* ברצועות: נשענים לאחור בזרועות ישרות והגו מסתובב מהר מצד לצד */
    if (v === 'trx') {
      var T0 = { hip: [-12, -122], torso: -9, f1: [18, 0], f2: [12, 0], kb: 'R', eb: 'D' }, tS = Object.assign({}, T0, { h1: ['s', 58, 4], ah: 0.66, fs: 0.66 }), tC = Object.assign({}, T0, { h1: ['s', 87, 4] });
      s = flow([[hz(tS, 56), 0.6, 0.2], [hz(tC, 0), 0.6], [hz(tS, -56), 0.6, 0.2], [hz(tC, 0), 0.6]], 2600); s.hold = 'parts'; s.wide = 12; s.view0 = 'front';
      s.parts = function (J) { var a = v3(150, -330, 0); return [J.wrR, J.wrL].map(function (q) { return mCab(q, a, { w: 2.6, col: '#D7B65A', fg: true }); }).concat([mGrip(v3(J.wrR[0], J.wrR[1] - 6, J.wrR[2]), v3(J.wrR[0], J.wrR[1] + 6, J.wrR[2]), { fg: true }), mGrip(v3(J.wrL[0], J.wrL[1] - 6, J.wrL[2]), v3(J.wrL[0], J.wrL[1] + 6, J.wrL[2]), { fg: true })]); };
      return s; }
    /* באלכסון על פני הגוף: מגבוה בצד אחד אל הירך הנגדית, או מלמטה למעלה.
       עד דצמבר 2026 שניהם צוירו מהצד כתנועה מלמעלה למטה */
    var hi = w({ hip: [0, -125], torso: 2, h1: ['s', 16, -60] }), lo = w({ hip: [-12, -110], torso: 16, h1: ['s', 32, 53] });
    s = v === 'up' ? seq([hz(lo, 46), hz(hi, -46)], 2600) : seq([hz(hi, 46), hz(lo, -46)], 2600); s.wide = 14; s.view0 = 'front';
    if (eq === 'bw') return s;
    s.hold = 'parts';
    if (eq === 'cable' || eq === 'band') { s.parts = sidePull(eq, v3(0, v === 'up' ? -24 : -288, 150)); s.ext = [[0, -304, 160], [0, 0, -80]]; }
    else s.parts = function (J) { var m = mMid(J.wrR, J.wrL); return [eq === 'ball' || eq === 'other' ? { t: 'sph', c: [m[0] + 6, m[1], m[2]], r: 15, fg: true } : { t: 'dbell', c: m, x: true, fg: true }]; };
    return s; } };
  P.pallof = { he: 'פאלוף פרס', hev: { kneel: 'פאלוף פרס בכריעה', water: 'דחיפת מים קדימה' }, fn: function (eq, v) {
    /* הכבל מגיע מהצד — הוא מנסה לסובב את הגוף והידיים דוחפות ישר קדימה. עד
       דצמבר 2026 הוא צויר מאחור, כמו לחיצת חזה */
    var b = v === 'kneel' ? { hip: [-8, -64], torso: 0, f1: [44, 0], f2: [-64, 0], fa2: 125, kb: 'R', kb2: 'D', eb: 'D' } : stand({ hip: [-4, -121], torso: 2, f2: [-6, 0], eb: 'D' });
    var A = Object.assign({}, b, { h1: ['s', 17, 26] }), B = Object.assign({}, b, { h1: ['s', 86, 20] });
    var s = seq([A, B], 2600);
    if (v === 'water' || eq === 'water') { s.water = -184; return s; }
    /* העמוד עומד בדיוק בצד הדמות, ולכן פותחים מלפנים: רואים את הכבל מושך הצידה
       והידיים נדחפות אל הצופה. מהצד הוא נראה מאחוריה, והדחיפה קדימה */
    s.gz = 6; if (v !== 'kneel') s.wide = 14; s.hold = 'parts'; s.view0 = 'front'; s.parts = sidePull(eq, v3(-10, v === 'kneel' ? -120 : -176, -150)); s.ext = [[-10, v === 'kneel' ? -220 : -304, -150]]; return s; } };
  P.deadbug = { he: 'דד באג', hev: { wt: 'דד באג עם משקולת' }, fn: function (eq, v) {
    /* עם משקולת: שתי הידיים מחזיקות אותה מעל החזה ולא זזות, רק הרגליים לסירוגין */
    if (v === 'wt') {
      var w0 = { hip: [0, -8], torso: -92, h1: ['s', 4, -87], h2: ['s', 2, -87], kb: 'U', kb2: 'U', eb: 'D', eb2: 'D' }, tb = ['h', 60, -58], ex = ['h', 125, -6];
      var dw = seq([Object.assign({ f1: tb, f2: tb }, w0), Object.assign({ f1: ex, f2: tb }, w0), Object.assign({ f1: tb, f2: tb }, w0), Object.assign({ f1: tb, f2: ex }, w0)], 4400); dw.hold = 'parts'; dw.gz = 10;
      dw.parts = function (J) { var m = mMid(J.wrR, J.wrL); return [{ t: 'dbell', c: [m[0], m[1] - 7, 0], fg: true, x: true }]; }; return dw; }
    /* יד ורגל נגדיות נשלחות יחד וחוזרות, ואז הצד השני. עד דצמבר 2026 נשלחו
       היד והרגל של אותו צד */
    var up = ['s', 0, -87], ov = ['s', -86, -8], tt = ['h', 60, -58], st = ['h', 125, -6];
    function db(h1, h2, f1, f2) { return { hip: [0, -8], torso: -92, h1: h1, h2: h2, f1: f1, f2: f2, kb: '-', kb2: '-', eb: '+', eb2: '+' }; }
    return named(seq([db(up, up, tt, tt), db(ov, up, tt, st), db(up, up, tt, tt), db(up, ov, st, tt)], 4800), 'e:פתיחה|c:חזרה|e:פתיחה|c:חזרה'); } };
  P.birddog = { he: 'בירד דוג', fn: function () {
    /* יד אחת והרגל הנגדית נשלחות ישר עד קו הגב, חוזרות, ואז הצד השני. עד דצמבר
       2026 נשלחו היד והרגל של אותו צד */
    var Q = { hip: [-76, -62], torso: 71, f1: [-131, -13], f2: [-131, -13], h1: ['s', 2, 87], h2: ['s', -3, 87], kb: 'D', kb2: 'D', eb: '+', eb2: '+', fa1: 170, fa2: 170 };
    var N = Object.assign({}, Q, { h1: ['s', 86, -10], h2: [-5, 0], f2: ['h', -125.3, -12] }), R = Object.assign({}, Q, { h1: [0, 0], h2: ['s', 86, -10], f1: ['h', -125.3, -12] });
    return named(seq([Q, N, Q, R], 5200), 'c:הרמה|e:הורדה|c:הרמה|e:הורדה'); } };
  P.kickbackleg = { he: 'בעיטה לאחור', fn: function (eq, v) {
    if (eq === 'cable' || eq === 'band' || eq === 'machine' || v === 'stand') {
      var A1 = stand({ torso: 18, f2: [-10, -6], h1: ['s', 40, 30] }), B1 = stand({ torso: 22, f2: [-90, -70], fa2: 170, h1: ['s', 40, 30] });
      A1.kb2 = 'R'; B1.kb2 = 'D'; var s1 = seq([A1, B1], 2400); s1.hold = v === 'stand' && eq !== 'cable' && eq !== 'band' ? null : eq === 'band' ? 'ankleband' : 'anklecable'; s1.cable = [50, -10]; return s1; }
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
  P.superman = { he: 'סופרמן', hev: { swimmers: 'שחיינים בשכיבה על הבטן', swim: 'שחייה על הבטן' }, fn: function (eq, v) {
    /* שחיינים: החזה מורם מעט, הזרועות נעות בקשת רחבה לצדדים — מעל הראש ועד
       הירכיים וחזרה (באמצע הן מכוונות אל הצופה ונראות קצרות) */
    if (v === 'swimmers') {
      var W = { hip: [0, -10], torso: 80, head: 6, f1: [-125, -6], fa1: 200, kb: 'D', eb: 'U' };
      function sw(h, k, z) { return hz(Object.assign({}, W, { h1: h, ah: k, fs: k }), 0, z); }
      return flow([[sw(['s', 86, -10], 1, 24), 0.9, 0.2], [sw(['s', 5, -11], 0.16, 98), 0.9], [sw(['s', -84, -2], 1, 22), 0.9, 0.3], [sw(['s', 5, -11], 0.16, 98), 0.9]], 4000); }
    /* שחייה: יד ורגל נגדיות עולות לסירוגין, קטן ומהיר, והחזה נשאר מורם */
    if (v === 'swim') {
      var X = { hip: [0, -10], torso: 80, head: 6, kb: 'D', kb2: 'D', fa1: 200, eb: 'U', eb2: 'U' }, hu = ['s', 82, -30], hd = ['s', 87, -4], fu = ['h', -120, -34], fd = ['h', -125, 1];
      var x1 = seq([Object.assign({ h1: hu, h2: hd, f1: fd, f2: fu }, X), Object.assign({ h1: hd, h2: hu, f1: fu, f2: fd }, X)], 1000); x1.cyc = true; return x1; }
    /* על הבטן — החזה כלפי הרצפה. עד דצמבר 2026 הדמות שכבה על הגב */
    var A = { hip: [0, -10], torso: 90, f1: [-124, -6], h1: ['s', 86, 4], kb: 'D', eb: 'U', fa1: 200 };
    var B = { hip: [0, -10], torso: 78, head: 10, f1: [-122, -34], h1: ['s', 84, -24], kb: 'D', eb: 'U', fa1: 200 };
    /* על הכדור: הבטן והאגן עליו, הרגליים ישרות והבהונות ברצפה, הידיים שלובות על
       החזה; הגו יורד ועולה עד קו ישר עם הרגליים ולא יותר */
    if (eq === 'ball') { var xb = function (a, hd) { return { hip: [0, -71], torso: a, head: hd, f1: [-112, -14], fa1: 150, h1: chestAt(a, 22, 17), kb: '-', eb: 'D', ah: 0.55, fs: 0.75 }; };
      var sb = seq([xb(116, 0), xb(62, 4)], 2600); sb.gz = 8; sb.props = [{ k: 'ball', c: [16, -30], r: 30 }]; return sb; }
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
  P.vup = { he: 'V-up', hev: { hold: 'V-sit', teaser: 'טיזר', pass: 'העברת כדור בין ידיים לרגליים' }, fn: function (eq, v) {
    var flat = { hip: [0, -8], torso: -92, f1: ['h', 125, -2], h1: ['s', -86, -6], kb: '-', eb: '+', fa1: 50 };
    var V = { hip: [0, -8], torso: -30, f1: ['h', 76, -99], h1: ['s', 74, -44], kb: '-', eb: '+', fa1: 20 };
    /* טיזר: הרגליים מוחזקות ב-45° לכל אורך התרגיל, הגו מתגלגל למעלה חוליה-חוליה
       עד V והזרועות מקבילות לרגליים */
    if (v === 'teaser') {
      var tz = function (a, h, hd) { return { hip: [0, -8], torso: a, head: hd || 0, f1: ['h', 89, -88], h1: h, kb: '-', eb: '+', fa1: 45 }; };
      return flow([[tz(-92, ['s', -86, -6]), 0.8, 0.3], [tz(-84, ['s', 14, -86], 18), 1.1], [tz(-36, ['s', 66, -56]), 1.2, 0.8], [tz(-84, ['s', 14, -86], 18), 0.8]], 5000); }
    /* העברת כדור: מהידיים לרגליים במפגש למעלה, שניהם יורדים, ובמפגש הבא חזרה */
    if (v === 'pass') {
      var V2 = { hip: [0, -8], torso: -18, f1: ['h', 60, -110], h1: ['s', 80, -30], kb: '-', eb: '+', fa1: 20 };
      var ps = seq([flat, V2, flat, V2], 5600); ps.gz = 16;
      ps.parts = function (J, t) { var k = Math.floor((t % 1) * 4), m;
        if (k === 1 || k === 2) { m = mMid(J.ankR, J.ankL); return [{ t: 'sph', c: [m[0] + 6, m[1] - 8, 0], r: 15, fg: true }]; }
        m = mMid(J.wrR, J.wrL); var e = mMid(J.elbR, J.elbL), d = u2(e, m); return [{ t: 'sph', c: [m[0] + d[0] * 14, m[1] + d[1] * 14 - 2, 0], r: 15, fg: true }]; };
      return ps; }
    if (v === 'hold') return seq([V, Object.assign({}, V, { torso: -34, f1: ['h', 80, -96] })], 3200);
    var vs = seq([flat, V], 2200); if (eq === 'ball') vs.hold = 'ball'; return vs; } };
  /* הולו: על הגב, הכתפיים והרגליים מורמות מעט, הידיים מעל הראש */
  P.hollow = { he: 'הולו', fn: function (eq, v) {
    var A = { hip: [0, -8], torso: -80, f1: ['h', 124, -18], h1: ['s', -84, -14], kb: '-', eb: 'U' };
    var B = Object.assign({}, A, { torso: -77, f1: ['h', 123.5, -23] });
    /* רוק: כל הגוף קשת קשיחה אחת שמתנדנדת — כשהרגליים עולות הכתפיים יורדות, בלי
       לכופף ברכיים או מרפקים */
    if (v === 'rock') { A = Object.assign({}, A, { hip: [-3, -13], torso: -90, f1: ['h', 117, -44], h1: ['s', -86, -1] }); B = Object.assign({}, A, { hip: [4, -8], torso: -68, f1: ['h', 125, 3], h1: ['s', -78, -36] }); }
    /* מאה: ראש וכתפיים מורמים, רגליים ב-45°, הידיים לצד הגוף "פועמות" */
    if (v === 'hundred') { A = { hip: [0, -8], torso: -70, f1: ['h', 100, -76], fa1: 50, kb: '-', h1: ['s', 84, 2], eb: 'D' };
      B = Object.assign({}, A, { h1: ['s', 84, 14] }); var hs = seq([A, B], 700); hs.cyc = true; return hs; }
    /* מתיחת שתי רגליים: מקיפול (ברכיים לחזה) ידיים ורגליים נשלחות יחד */
    if (v === 'dls') { /* הידיים עוברות מעל החזה — עד דצמבר 2026 הן עברו מתחת לרצפה */
      var dl = function (f, h) { return { hip: [0, -8], torso: -71, f1: f, fa1: 45, kb: '-', h1: h, eb: '+' }; };
      return named(flow([[dl(['h', 30, -56], ['s', 64, 14]), 0.7, 0.25], [dl(['h', 74, -78], ['s', 22, -84]), 0.7], [dl(['h', 100, -76], ['s', -82, -30]), 0.8, 0.35], [dl(['h', 74, -78], ['s', 22, -84]), 0.7]], 3600), 'c:פתיחה|c:פתיחה|e:קיפול|e:קיפול'); }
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
  /* שחייה: חופשית / חזה / בעיטות בקיר — על הבטן (הראש קדימה); גב — על
     הגב, היד מתקדמת מעל המים. עד דצמבר 2026 כל השחיות צוירו על הגב */
  P.swim = { he: 'שחייה', hev: { back: 'שחיית גב', breast: 'שחיית חזה', kick: 'בעיטות בקצה הבריכה' }, fn: function (eq, v) {
    var s;
    if (v === 'back') {
      var arm = [['s', -86, 0], ['s', 40, 70], ['s', 84, 6], ['s', 6, -86]];
      var kf = [0, 1, 2, 3].map(function (i) { return { hip: [0, -150], torso: -90, f1: [124, i % 2 ? -144 : -156], f2: [124, i % 2 ? -156 : -144], h1: arm[i], h2: arm[(i + 2) % 4], kb: 'U', kb2: 'U', eb: '+', eb2: '+' }; });
      s = seq(kf, 2400);
    } else if (v === 'breast') {
      var B1 = { hip: [0, -150], torso: 90, f1: [-124, -150], f2: [-124, -146], h1: ['s', 86, 2], h2: ['s', 84, 6], kb: 'D', kb2: 'D', eb: 'D', eb2: 'D', fa1: 258, fa2: 258 };
      var B2 = Object.assign({}, B1, { h1: ['s', 22, 44], h2: ['s', 20, 46], f1: ['h', -64, -34], f2: ['h', -60, -30], fa1: 220, fa2: 220 });
      s = seq([B1, B2], 1800);
    } else {
      var arms = v === 'kick' ? [['s', 76, -6], ['s', 76, -6], ['s', 76, -6], ['s', 76, -6]] : [['s', 86, 0], ['s', 30, 70], ['s', -40, 40], ['s', 10, -60]];
      var kf2 = [0, 1, 2, 3].map(function (i) { return { hip: [0, -150], torso: 90, f1: [-124, i % 2 ? -142 : -158], f2: [-124, i % 2 ? -158 : -142], h1: arms[i], h2: arms[(i + 2) % 4], kb: 'D', kb2: 'D', eb: '+', eb2: '+', fa1: 256, fa2: 256 }; });
      s = seq(kf2, v === 'kick' ? 1000 : 2000);
      if (v === 'kick') s.props = [{ k: 'wall', x: 150 }];
    }
    s.cyc = true; s.water = -158; s.ground = false; return s; } };
  P.popup = { he: 'פופ-אפ', hev: { clap: 'פופ-אפ עם מחיאת כף', ball: 'פופ-אפ על כדור פיזיו', burpee: 'ברפי פופ-אפ' }, fn: function (eq, v) {
    /* שכיבה על הבטן על הגלשן, הידיים מתחת לחזה; דחיפה אחת, הרגליים עוברות
       מתחת לגוף ונוחתות יחד בעמידת גלישה — רגל אחת לפנים, ברכיים כפופות.
       עד 30.12.2026 צוירה שכיבה על הגב, והברך האחורית התכופפה לאחור */
    var prone = { hip: [0, -13], torso: 86, head: -22, f1: [-124, -5], fa1: 262, h1: [58, -3], h2: [52, -3], kb: 'D', kb2: 'D', eb: 'U', eb2: 'U' };
    var push = { hip: [-6, -46], torso: 66, head: -14, f1: [-122, -12], fa1: 160, h1: [60, -3], h2: [54, -3], kb: 'D', kb2: 'D', eb: 'L', eb2: 'L' };
    /* האגן עולה והברכיים נשלפות מתחת לחזה — אף ברך לא נוגעת בגלשן בדרך */
    var pull = { hip: [-12, -92], torso: 88, head: -20, f1: [-84, -32], f2: [-78, -34], fa1: 130, fa2: 130, h1: [60, -3], h2: [54, -3], kb: 'R', kb2: 'R', eb: 'L', eb2: 'L' };
    var fly = { hip: [4, -92], torso: 58, head: -10, f1: [-32, -30], f2: [18, -36], fa1: 120, fa2: 110, h1: [70, -44], h2: [64, -44], kb: 'R', kb2: 'R', eb: 'L', eb2: 'L' };
    var land = { hip: [14, -82], torso: 28, f1: [-24, 0], f2: [56, 0], fa1: 90, fa2: 90, h1: ['s', -34, 44], h2: ['s', 52, 34], kb: 'R', kb2: 'R', eb: 'L', eb2: 'D' };
    var surf = { hip: [18, -96], torso: 12, f1: [-24, 0], f2: [56, 0], fa1: 90, fa2: 90, h1: ['s', -58, 28], h2: ['s', 72, 12], kb: 'R', kb2: 'R', eb: 'L', eb2: 'D' };
    var down = { hip: [-4, -84], torso: 66, head: -8, f1: [-44, -6], f2: [10, 0], fa1: 120, fa2: 90, h1: [62, -3], h2: [56, -3], kb: 'R', kb2: 'R', eb: 'L', eb2: 'L' };
    var s;
    /* מחיאת כף: הדחיפה מעיפה את החזה, הכפות נפגשות באוויר ורק אז הרגליים נוחתות */
    if (v === 'clap') { var cl = Object.assign({}, fly, { hip: [6, -98], torso: 40, f1: [-34, -40], f2: [22, -44], h1: ['s', 40, 26], h2: ['s', 40, 24] });
      s = seq([prone, push, pull, cl, land, surf, surf, down, pull, push], 6200); }
    /* ברפי: מתחילים בעמידת גלישה, ידיים לרצפה, זריקת רגליים לאחור, חזה לרצפה —
       ופופ-אפ חזרה אל אותה עמידה, עם קפיצה קטנה */
    else if (v === 'burpee') { var hop = Object.assign({}, surf, { hip: [14, -138], torso: 4, f1: [-14, -30], f2: [34, -30], fa1: 135, fa2: 135, h1: ['s', 46, -62], h2: ['s', 52, -58], eb: 'D', eb2: 'D' });
      s = seq([surf, surf, land, down, pull, push, prone, push, pull, fly, Object.assign({}, land, { h1: ['s', 46, 46] }), hop], 7400); }
    /* כדור פיזיו: החזה על הכדור והידיים על הכדור; דחיפה ממנו לעמידת גלישה מאחוריו */
    else if (v === 'ball') {
      var b0 = { hip: [-6, -58], torso: 72, head: -14, f1: [-118, -12], f2: [-116, -12], fa1: 150, fa2: 150, h1: [78, -50], h2: [72, -50], kb: 'D', kb2: 'D', eb: 'L', eb2: 'L' };
      var b1 = Object.assign({}, b0, { hip: [-20, -84], torso: 56, h1: [74, -56], h2: [68, -56], eb: 'L', eb2: 'L' });
      var b2 = Object.assign({}, b1, { hip: [-26, -100], torso: 40, f1: [-74, -34], f2: [-30, -38], fa1: 120, fa2: 110, h1: [56, -72], h2: [50, -72], kb: 'R', kb2: 'R' });
      var mv = function (q) { return Object.assign({}, q, { hip: [q.hip[0] - 48, q.hip[1]], f1: [q.f1[0] - 48, 0], f2: [q.f2[0] - 48, 0] }); };
      s = seq([b0, b1, b2, mv(land), mv(surf), mv(surf), b2, b1], 5200);
      s.props = [{ k: 'ball', c: [52, -30], r: 30 }]; return s; }
    else s = seq([prone, push, pull, fly, land, surf, surf, down, pull, push], 6000);
    s.props = [{ k: 'board' }]; return s; } };
  /* סקוואט עמוק ↔ כריעה על הברכיים, וקפיצה מהברכיים לסקוואט (תרגילים שאראל צילם) */
  P.squatkneel = { he: 'סקוואט עמוק לכריעה', fn: function () {
    var deep = { hip: [-30, -36], torso: 28, f1: [0, 0], fa1: 90, h1: ['s', 74, 14], kb: 'R', eb: 'D' };
    var toes = { hip: [-8, -34], torso: 18, f1: [-2, -13], fa1: 128, h1: ['s', 72, 20], kb: 'R', eb: 'D' };
    var kneel = { hip: kneelHip(58, 14), torso: 6, f1: [-2, -14], fa1: 132, h1: ['s', 66, 34], kb: 'R', eb: 'D' };
    var tall = Object.assign({}, kneel, { hip: kneelHip(58, 1), torso: 0, h1: ['s', 58, 50] });
    return seq([deep, toes, kneel, tall, kneel, toes], 5600); } };
  P.kneeljump = { he: 'קפיצה מהברכיים לסקוואט', fn: function () {
    /* על הברכיים וגב כף הרגל: האגן נטען לאחור, הידיים מונפות, הברכיים נקרעות
       מהרצפה וכפות הרגליים נוחתות מתחת לגוף בסקוואט */
    var K0 = { hip: kneelHip(40, 4), torso: 2, f1: [-22, -5], fa1: 262, h1: ['s', 20, 80], kb: 'R', eb: 'D' };
    var K1 = Object.assign({}, K0, { hip: kneelHip(40, 48), torso: 34, h1: ['s', -52, 60], eb: 'L' });
    var K2 = Object.assign({}, K0, { hip: [34, -92], torso: 4, f1: [-10, -34], fa1: 220, h1: ['s', 74, -30] });
    var K3 = { hip: [22, -82], torso: 26, f1: [44, -26], fa1: 100, h1: ['s', 82, 6], kb: 'R', eb: 'D' };
    var K4 = { hip: [8, -52], torso: 34, f1: [44, 0], fa1: 90, h1: ['s', 78, 18], kb: 'R', eb: 'D' };
    var K5 = { hip: [44, -120], torso: 2, f1: [44, 0], fa1: 90, h1: ['s', 14, 84], kb: 'R', eb: 'D' };
    var K6 = { hip: [25.5, -46], torso: 20, f1: [14, -14], fa1: 130, h1: ['s', 60, 40], kb: 'R', eb: 'D' };
    return seq([K0, K1, K2, K3, K4, K5, K4, K6], 6400); } };
  /* שיווי משקל: רגל אחת באוויר, הידיים שלובות מאחורי הגב, הגו זקוף */
  P.onelegstand = { he: 'עמידה על רגל אחת', fn: function () {
    var A = stand({ f1: [0, 0], f2: [18, -58], kb2: 'R', fa2: 100, h1: ['s', -20, 60], h2: ['s', -22, 58], eb: 'L', eb2: 'L' });
    var B = stand({ hip: [2, -125.6], torso: 1.5, f1: [0, 0], f2: [30, -72], kb2: 'R', fa2: 100, h1: ['s', -20, 60], h2: ['s', -22, 58], eb: 'L', eb2: 'L' });
    return seq([A, B], 4200); } };
  P.stretchham = { he: 'מתיחה אחורית', fn: function () {
    /* עקב לפני הגוף עם בהונות למעלה והרגל הקדמית ישרה, הרגל האחורית רכה, והגו
       נוטה מהאגן. הרגל הנמתחת היא הקרובה */
    var A = { hip: [-20, -115], torso: 58, f1: [36, -4], fa1: 34, f2: [-14, 0], fa2: 90, kb: 'U', kb2: 'R', h1: ['s', 6, 80], eb: '+' };
    var B = Object.assign({}, A, { hip: [-24, -112], torso: 80, h1: ['s', 0, 84] });
    return seq([A, B], 3600); } };
  P.stretchquad = { he: 'מתיחה קדמית', hev: { side: 'מתיחת ארבע ראשי בשכיבה על הצד', band: 'מתיחת ארבע ראשי עם גומייה' }, fn: function (eq, v) {
    /* בשכיבה על הצד, מלפנים: הברך העליונה מתכופפת והעקב נמשך אל העכוז —
       השוק פונה אחורה, הרחק מהצופה, ולכן נראית קצרה */
    if (v === 'side') { var Q1 = { hip: [0, -16], torso: -90, f1: [124, -16], f2: [124, -4], kb: 'D', kb2: 'U', h2: [-164, -1], eb2: 'U', fa1: 90, fa2: 90, h1: ['h', 8, -22], eb: 'U' };
      /* הירך נשארת בקו הגוף והשוק מתקפלת לאחור (מתרחקת מהצופה), עד שהיד אוחזת בכף הרגל
         והעקב ליד העכוז. עד 30.12.2026 הברך התרוממה לתקרה והיד לא נגעה ברגל */
      var QM = Object.assign({}, Q1, { f1: [70, -31], ss1: 0.12, h1: ['h', 9, -24] });
      var Q2 = Object.assign({}, Q1, { f1: [17, -47], ss1: 0.82, h1: ['h', 9, -31] });
      return front(seq([Q1, QM, Q2, Q2, QM], 5200)); }
    /* עם גומייה: שכיבה על הבטן, הגומייה סביב כף הרגל ומעל הכתף אל היד — היד
       מושכת והעקב מתקרב לעכוז */
    if (v === 'band') { var G1 = { hip: [0, -10], torso: 88, head: -14, f1: [-104, -46], f2: [-131, -5], kb: 'D', kb2: 'D', fa1: 330, fa2: 262, h1: ['s', 4, -26], eb: 'U', h2: ['s', 40, 6], eb2: 'U' };
      var G2 = Object.assign({}, G1, { f1: [-40, -62], fa1: 30, h1: ['s', 46, -16] });
      /* via — כף הרגל עוברת בקשת מעל הברך, והברך לא שוקעת לתוך הרצפה באמצע הדרך */
      var sg = seq([G1, G2], 3800); sg.via = Object.assign({}, G1, { f1: [-74, -65], fa1: 0, h1: ['s', 24, -30] }); sg.hold = 'bandpull'; return sg; }
    /* הרגל הנמתחת והיד שאוחזת בה — הקרובות לצופה, כך שההדגשה עליהן */
    var A = stand({ f1: [-30, -122], f2: [0, 0], kb: 'D', kb2: 'R', fa1: 0, fa2: 90, h2: ['s', -10, 80], h1: [-30, -122] }), B = stand({ f1: [-34, -124], f2: [0, 0], kb: 'D', kb2: 'R', fa1: 0, fa2: 90, h2: ['s', -10, 80], h1: [-34, -124] });
    return seq([A, B], 3600); } };
  P.stretchhip = { he: 'מתיחת ירך', hev: { spider: 'לאנג׳ ספיידרמן', wgs: 'המתיחה הגדולה בעולם', couch: 'מתיחת ספה', thomas: 'מתיחת תומס', warrior: 'לוחם 2', split: 'ספליט קדמי', halfsplit: 'חצי ספליט', flow: 'מעבר מלאנג׳ להמסטרינג' }, fn: function (eq, v) {
    /* הרגל הנמתחת — האחורית, הברך על הרצפה — היא הקרובה לצופה, וההדגשה עליה */
    var A = { hip: [-10, -68], torso: 0, f1: [-80, -4], f2: [50, 0], fa1: 262, fa2: 90, h1: ['s', 40, 60], kb: 'D', kb2: 'R' };
    var B = { hip: [14, -60], torso: -4, f1: [-80, -4], f2: [50, 0], fa1: 262, fa2: 90, h1: ['s', 40, 60], kb: 'D', kb2: 'R' };
    /* לוחם 2, מלפנים: עמידה רחבה, הברך הקדמית מעל הקרסול, הרגל השנייה ישרה,
       הזרועות פרושות בגובה הכתפיים והגו זקוף בין הרגליים */
    if (v === 'warrior') {
      var W1 = fstand({ hip: [-2, -87], f1: [80, 0], f2: [-105.2, 0], kb: 'R', kb2: 'L', h1: ['s', 108, 0], h2: ['s', -108, 0], eb: 'D', eb2: 'D' });
      return front(seq([W1, Object.assign({}, W1, { hip: [8, -76] })], 4200)); }
    /* ספליט קדמי: רגל אחת ישרה לפנים והשנייה ישרה לאחור, האגן יורד לאט ונשאר ישר */
    if (v === 'split') {
      var S1 = { hip: [0, -34], torso: 40, f1: [122, -5], f2: [-126, -5], fa1: 30, fa2: 262, kb: 'U', kb2: 'D', h1: [66, -3], h2: [56, -3], eb: '+', eb2: '+' };
      return seq([S1, Object.assign({}, S1, { hip: [0, -20], torso: 14, f1: [125, -5], f2: [-129, -5], h1: [44, -8], h2: [34, -8] })], 4600); }
    /* חצי ספליט: האגן נעצר מעל הברך האחורית, הרגל הקדמית ישרה עם בהונות למעלה,
       והגו נוטה מעליה */
    if (v === 'halfsplit') {
      var H1 = { hip: kneelHip(4, 6), torso: 22, f1: [104, -5], f2: [-62, -5], fa1: 22, fa2: 262, kb: 'U', kb2: 'D', h1: ['s', 30, 78], h2: ['s', 24, 80], eb: '+', eb2: '+' };
      return seq([H1, Object.assign({}, H1, { torso: 66, h1: [84, -14], h2: [78, -12], head: 6 })], 4000); }
    /* מלאנג׳ נמוך עם ידיים למעלה אל חצי ספליט עם ידיים אל כף הרגל, וחזרה.
       הברך האחורית וכף הרגל הקדמית לא זזות */
    if (v === 'flow') {
      var L1 = { hip: kneelHip(0, -32), torso: -3, f1: [102, 0], f2: [-64, -5], fa1: 90, fa2: 262, kb: 'U', kb2: 'D', h1: ['s', 4, -87], h2: ['s', -4, -87], eb: '+', eb2: '+' };
      var L2 = Object.assign({}, L1, { hip: kneelHip(0, 6), torso: 62, f1: [102, -5], fa1: 24, h1: ['s', 70, 46], h2: ['s', 66, 50], head: 6 });
      var LM = Object.assign({}, L1, { hip: kneelHip(0, -14), torso: 24, f1: [102, -2], fa1: 60, h1: ['s', 86, -14], h2: ['s', 82, -12] });
      return seq([L1, LM, L2, L2, LM], 5600); }
    /* ספיידרמן: לאנג׳ נמוך, כף הרגל הקדמית ליד הידיים, הרגל האחורית ישרה,
       האגן שוקע. המתיחה הגדולה: אותו לאנג׳, והיד הפנימית נפתחת לתקרה */
    if (v === 'spider' || v === 'wgs') {
      /* 30.12.2026: השוק הקדמית הוסתרה מאחורי הזרוע, הברך האחורית הייתה כפופה והבהונות
         שקעו מתחת לרצפה. עכשיו הידיים לפני כף הרגל, הרגל האחורית ישרה על הבהונות */
      var lo = { hip: [-7, -48], torso: 66, f1: [46, 0], f2: [-127, -14], fa1: 90, fa2: 152, h1: [94, -2], h2: [86, -2], kb: 'R', kb2: 'U', eb: 'L', eb2: 'L' };
      var dn = Object.assign({}, lo, { hip: [-4, -38], torso: 72 });
      if (v === 'spider') return seq([lo, dn], 3400);
      var up = Object.assign({}, dn, { h1: ['s', 10, -84], eb: 'R', head: -30 });
      /* באמצע הסיבוב היד פתוחה הצידה, אל הצופה — לא עוברת דרך הפנים */
      var side = Object.assign({}, dn, { h1: ['s', 22, -6], au1: 0.5, fs1: 0.5, eb: 'D', head: -12 });
      return seq([lo, dn, side, up, up, side, dn], 6400); }
    /* תומס: שוכבים על קצה ספסל, ברך אחת מחובקת לחזה, הרגל השנייה תלויה */
    if (v === 'thomas') { var T1 = { hip: [0, -80], torso: -92, f1: ['h', 34, -42], kb: 'U', fa1: 20, f2: [62, -2], kb2: 'U', h1: ['h', -4, -50], eb: 'D' };
      var th = seq([T1, Object.assign({}, T1, { f2: [58, -2], f1: ['h', 22, -52], h1: ['h', -12, -56] })], 3600); th.props = [bench(-120, -74, 120), { k: 'legs', r: [-114, -74, 108, 74] }]; return th; }
    /* ספה: הברך האחורית על הרצפה צמוד לקיר והשוק עולה על הקיר, הגו זקוף,
       האגן נדחף קדימה */
    if (v === 'couch') {
      var C1 = { hip: [-20, -60], torso: 2, f1: [-66, -64], f2: [46, 0], fa1: 0, fa2: 90, h1: ['s', 36, 62], kb: 'D', kb2: 'R' };
      var s0 = seq([C1, Object.assign({}, C1, { hip: [-8, -54], torso: -6 })], 3600); s0.props = [{ k: 'wall', x: -76 }]; return s0; }
    return seq([A, B], 3600); } };
  P.stretchup = { he: 'מתיחת פלג עליון', hev: { reach: 'שילוב אצבעות והושטה קדימה', reachup: 'שילוב אצבעות והושטה קדימה ולמעלה' }, fn: function (eq, v) {
    /* האצבעות שלובות: מהחזה הידיים נדחפות קדימה, הגב העליון מתעגל לאחור והסנטר
       יורד. reachup — ומשם, בזרועות ישרות, עד מעל הראש */
    if (v === 'reach' || v === 'reachup') {
      var R0 = stand({ h1: ['s', 24, 14], h2: ['s', 20, 14], eb: 'D', eb2: 'D' });
      var R1 = stand({ hip: [-6, -125], torso: 9, shy: -5, head: 26, h1: ['s', 86, 8], h2: ['s', 85, 10], eb: 'D', eb2: 'D' });
      var RU = stand({ hip: [1, -125.6], torso: -4, head: 2, shy: 3, h1: ['s', 4, -87], h2: ['s', 2, -87], eb: 'D', eb2: 'D' });
      return v === 'reach' ? seq([R0, R1, R1], 4600) : seq([R0, R1, RU, RU, R1], 6800); }
    var A = stand({ h1: ['s', 4, -86], h2: ['s', -10, -84] }), B = stand({ torso: -6, h1: ['s', -20, -84], h2: ['s', -30, -80] });
    return seq([A, B], 3600); } };
  P.childpose = { he: 'תנוחת הילד', hev: { frog: 'מתיחת צפרדע' }, fn: function (eq, v) {
    /* צפרדע: על האמות, הברכיים רחוקות זו מזו (הירכיים פונות הצידה ונראות קצרות),
       האגן נע לאט לאחור. נפתח מלפנים — משם רואים את רוחב הברכיים */
    if (v === 'frog') {
      var F1 = { hip: [-6, -48], torso: 88, tl: 0.68, tk2: 0.68, f1: [-62, -5], f2: [-66, -5], fa1: 262, fa2: 262, kb: 'D', kb2: 'D', h1: [112, -2], h2: [106, -2], eb: 'D', eb2: 'D', head: -8 };
      var F2 = Object.assign({}, F1, { hip: [-34, -36], torso: 83 });
      var fr = seq([F1, F2], 3800); fr.view0 = 'front'; fr.splay = 5; fr.shoeBack = 1; return fr; }
    /* מעמידת שש האגן יורד אל העקבים, החזה בין הברכיים והידיים מושטות קדימה.
       עד 30.12.2026 האגן נשאר גבוה באוויר */
    var A = { hip: kneelHip(0, 12), torso: 82, f1: [-62, -5], h1: [102, -2], kb: 'D', eb: '+', fa1: 262 };
    /* המצח נוגע ברצפה והפנים למטה — הראש לא נתחב מתחת לכתפיים */
    var B = { hip: kneelHip(0, 71), torso: 96, bow: -9, f1: [-62, -5], h1: [102, -2], kb: 'D', eb: '+', fa1: 262, head: -6 };
    var M = Object.assign({}, A, { hip: kneelHip(0, 44), torso: 92, bow: -5, head: -4 });
    return seq([A, M, B, B, M], 6000); } };
  P.circles = { he: 'סיבובי מפרקים', hev: { scap: 'סיבוב שכמות מבוקר' }, fn: function (eq, v) {
    /* שכמה בלבד: הזרוע תלויה רפויה והכתף מציירת מעגל — למעלה, אחורה, למטה, קדימה */
    if (v === 'scap') {
      var sc = [[-1, 10], [-6, 2], [1, -5], [6, 2]].map(function (q) { return stand({ torso: q[0], head: -q[0], shy: q[1], nk: 1 - q[1] / 24, h1: ['s', 3, 86], h2: ['s', -3, 86] }); });
      return seq(sc, 5200); }
    var kf = [];
    for (var i = 0; i < 4; i++) { var a = i * 90 + 180, r = 86;
      kf.push(stand({ h1: ['s', r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)], h2: ['s', -6, 86] })); }
    return seq(kf, 3200); } };
  /* העברת גומייה מעל הראש: שתי הידיים על הגומייה, זרועות ישרות, מלפני
     הירכיים מעל הראש אל מאחורי הגב וחזרה. עד דצמבר 2026 — יד אחת
     מסתובבת בלי גומייה */
  P.dislocate = { he: 'העברת גומייה מעל הראש', hev: { stick: 'סיבוב כתפיים עם מקל' }, fn: function (eq, v) {
    var pts = [[16, 84], [62, -58], [2, -88], [-60, -58], [-44, 74], [-60, -58], [2, -88], [62, -58]], kf = [];
    /* מקל: אותה תנועה, עם מקל קשיח באחיזה רחבה (מהצד הוא פונה אל הצופה ונראה קצר) */
    var st = v === 'stick', dx = st ? 11 : 4, dy = st ? -4 : 3;
    pts.forEach(function (p) { kf.push(stand({ h1: ['s', p[0], p[1]], h2: ['s', p[0] - dx, p[1] + dy], eb: '+', eb2: '+' })); });
    var s = seq(kf, 6400); s.hold = st ? 'stick' : 'bandpair'; return s; } };
  /* היילו: פלטה בשתי ידיים, מעגל סביב הראש — מלפנים, צד, מאחור, צד */
  P.halo = { he: 'סיבוב היילו', fn: function (eq) {
    var pts = [[0, -12], [42, -38], [0, -66], [-42, -38]], kf = [];
    pts.forEach(function (p) { kf.push(fstand({ h1: ['s', p[0] + 15, p[1]], h2: ['s', p[0] - 15, p[1]], eb: '+', eb2: '-' })); });
    var s = seq(kf, 4400); s.hold = 'smallplate'; s.kbell = eq === 'kb'; return front(s); } };
  P.hipcar = { he: 'סיבוב ירך', hev: { hurdle: 'צעידת ירך מעל משוכה', elbow: 'ברך-מרפק בעמידה' }, fn: function (eq, v) {
    /* משוכה מהצד: הברך עולה, נפתחת הצידה ועוברת מעל המשוכה, כף הרגל נוחתת בצד
       השני והרגל השנייה עוברת אחריה — ואז חזרה */
    if (v === 'hurdle') {
      var arms = { h1: ['s', 44, 62], h2: ['s', -44, 62], eb: 'R', eb2: 'L' };
      var H = function (x, a, b2, o) { return fstand(Object.assign({ hip: [x, -124], f1: a, f2: b2, kb: '-', kb2: '+' }, arms, o || {})); };
      var L0 = H(-40, [-24, 0], [-60, 0]), L1 = H(-46, [4, -74], [-58, 0], { tl: 0.86, ss1: 0.94, torso: -3 }), MID = H(0, [44, 0], [-44, 0], { hip: [0, -118] }),
          R1 = H(46, [58, 0], [-4, -74], { tk2: 0.86, ss2: 0.94, torso: 3 }), R0 = H(40, [60, 0], [24, 0]);
      var hs = front(seq([L0, L1, MID, R1, R0, R1, MID, L1], 8800)); hs.props = [{ k: 'box', r: [-3, -46, 6, 46] }, { k: 'box', r: [-14, -2, 28, 5] }]; return hs; }
    /* ברך-מרפק: הידיים ליד הראש, ברך עולה באלכסון אל המרפק הנגדי, לסירוגין */
    if (v === 'elbow') {
      var E0 = stand({ f1: [2, 0], f2: [-6, 0], h1: ['s', 13, -15], h2: ['s', 9, -15], ah: 0.42, fs: 0.72, eb: 'D', eb2: 'D' });
      var kn = { hip: [-4, -124], torso: 24, shy: -5, head: 8, h1: ['s', 14, -11], h2: ['s', 10, -11], ah: 1, fs: 1 };
      var E1 = Object.assign({}, E0, kn, { f2: ['h', 50, 2], kb2: 'U', fa2: 105 }), E2 = Object.assign({}, E0, kn, { f1: ['h', 52, 2], kb: 'U', fa1: 105 });
      return seq([E0, E1, E0, E2], 3600); }
    /* סיבוב ירך, מלפנים: ברך למעלה לפני הגוף, נפתחת הצידה, יורדת לאחור וחוזרת.
       מהצד הפתיחה הצידה לא נראתה בכלל */
    var side = { hip: [-6, -125], f2: [-16, 0], h1: ['s', 48, 58], h2: ['s', -48, 58], eb: 'R', eb2: 'L', kb: '-', kb2: 'L' };
    var c1 = fstand(Object.assign({}, side, { f1: [20, -66], tl: 0.4, ss1: 0.98 })), c2 = fstand(Object.assign({}, side, { f1: [52, -76], tl: 0.98, ss1: 0.98, torso: -4 })),
        c3 = fstand(Object.assign({}, side, { f1: [44, -30], tl: 0.98, ss1: 0.66 })), c4 = fstand(Object.assign({}, side, { f1: [16, -12], tl: 0.94, ss1: 0.92 }));
    return front(seq([c1, c2, c3, c4], 4400)); } };
  P.catcow = { he: 'חתול-פרה', hev: { wrist: 'מוביליות שורש כף יד על הרצפה' }, fn: function (eq, v) {
    /* שורש כף היד: על שש, הזרועות ישרות והכפות נעוצות ברצפה; כל הגוף נע קדימה
       ואחורה והכתפיים עוברות מאחורי כפות הידיים אל לפניהן */
    if (v === 'wrist') {
      var W1 = { hip: kneelHip(-72, 17), torso: 70, f1: [-134, -5], h1: [0, -2], kb: 'D', eb: 'L', fa1: 262, head: -10 };
      var W2 = Object.assign({}, W1, { hip: kneelHip(-72, -13), torso: 72 });
      return seq([W1, W2], 3000); }
    /* חתול: הגב מתעגל אל התקרה והסנטר יורד; פרה: הבטן שוקעת, החזה והמבט עולים.
       הזרועות ישרות כל הזמן — התנועה מעמוד השדרה (bow), לא מהמרפקים */
    var A = { hip: [-76, -62], torso: 70, head: 44, bow: -17, f1: [-130, -2], h1: [0, 0], kb: 'D', eb: 'L', fa1: 262 };
    var B = { hip: [-77, -66], torso: 74, head: -38, bow: 11, f1: [-130, -2], h1: [0, 0], kb: 'D', eb: 'L', fa1: 262 };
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
  /* ערכים שמתקדמים יחד עם התנוחות (זווית הצמיג, הפטיש, הדרך של הכדור): שורה לכל תנוחה */
  function track(s, t, rows) {
    var h = phase(s, t), a = rows[h.i], b = rows[(h.i + 1) % rows.length];
    return a.map(function (v, i) { return v + (b[i] - v) * h.f; });
  }
  function handsMid(J) { return mMid(J.wrR, J.wrL); }
  function medBall(c) { return { t: 'sph', c: c, r: 15, fg: true }; }
  /* על קצות האצבעות, כל המפרקים ישרים (סוף הדחיפה בקפיצה, בקלין ובזריקה) */
  function onToes(o) { return stand(Object.assign({ hip: [5, -137], torso: -3, f1: [5, -12], fa1: 135 }, o)); }
  /* כדור שעף: עד דצמבר 2026 הוא נשאר בידיים לכל אורך הזריקה, וזריקה לאחור,
     זריקה סיבובית ומסירה מהחזה צוירו אותו דבר */
  P.throw = { he: 'זריקת כדור', hev: { rot: 'זריקת כדור סיבובית לקיר', back: 'זריקת כדור לאחור מעל הראש', up: 'זריקת כדור מסקוואט למעלה', chest: 'מסירת כדור מהחזה לקיר' }, fn: function (eq, v) {
    var s;
    function at(J, dx, dy) { var m = handsMid(J); return [m[0] + (dx || 0), m[1] + (dy || 0), m[2]]; }
    if (v === 'rot') {
      /* הקיר בצד: טוענים ליד הירך הרחוקה, האגן מסתובב ראשון, ומשחררים אל הקיר */
      var rA = stand({ hip: [-14, -112], torso: 14, h1: ['s', 28, 54], eb: 'D' }), rB = stand({ hip: [-4, -121], torso: 6, h1: ['s', 52, 24], eb: 'D' });
      s = flow([[hz(rA, 44), 0.32, 0.3], [hz(rB, -44), 0.7], [hz(Object.assign({}, rB, { h1: ['s', 54, 20] }), -40), 0.55]], 2500);
      s.view0 = 'front'; s.wide = 16; s.hold = 'parts'; s.ext = [[0, -240, -178], [0, 0, 70]];
      s.parts = function (J, t) { var h = phase(s, t), c = at(J, 6, 0); if (h.i === 1) c[2] += (-156 - c[2]) * Math.sin(Math.PI * h.f);
        return [medBall(c), mBox(-46, 66, -286, 0, -180, -172, '#4B4D58', { back: true })]; };
      return named(s, 'c:זריקה|a:תפיסה|e:טעינה'); }
    if (v === 'back') {
      /* הגב אל הכיוון: הכדור נמוך בין הרגליים, קפיצת אגן, והוא עף מעל הראש לאחור */
      var bS = stand({ hip: [-46, -66], torso: 60, h1: ['s', -7, 87], eb: '+', head: -10 });
      s = flow([[bS, 0.2, 0.25], [stand({ hip: [-14, -118], torso: 12, h1: ['s', 84, 14], eb: '+' }), 0.14], [onToes({ hip: [10, -136], torso: -16, h1: ['s', -32, -81], eb: '+' }), 0.4],
                [stand({ torso: -6, h1: ['s', 6, -86], eb: '+' }), 0.4], [stand({ torso: 4, h1: ['s', 78, 30], eb: '+' }), 0.5]], 2900);
      s.hold = 'parts'; s.ext = [[-170, -330, 0], [60, 0, 0]];
      s.parts = function (J, t) { var h = phase(s, t), f = h.f;
        if (h.i === 2) return [medBall([-54 - 300 * f, -300 - 150 * f + 90 * f * f, 0])];
        if (h.i === 3) return []; if (h.i === 4) return [medBall([-250 + 266 * Math.min(1, f * 1.25), -15, 0])];
        return [medBall(at(J, 2, 4))]; };
      return named(s, 'c:זריקה|c:זריקה|a:שחרור|a:חזרה|e:ירידה לכדור'); }
    if (v === 'chest') {
      var cA = stand({ hip: [-14, -115], torso: 8, f1: [14, 0], f2: [-24, 0], h1: ['s', 18, 24], eb: 'L' }), cB = Object.assign({}, cA, { hip: [-6, -119], torso: 10, h1: ['s', 86, 10] });
      s = flow([[cA, 0.16, 0.12], [cB, 0.62], [Object.assign({}, cB, { hip: [-8, -118], h1: ['s', 82, 12] }), 0.35]], 1900);
      s.hold = 'parts'; s.props = [{ k: 'wall', x: 224 }]; s.ext = [[234, -230, 0]];
      s.parts = function (J, t) { var h = phase(s, t), c = at(J, 13, 0); if (h.i === 1) c = [c[0] + (207 - c[0]) * Math.sin(Math.PI * h.f), c[1], 0]; return [medBall(c)]; };
      return named(s, 'c:מסירה|a:תפיסה|e:חזרה לחזה'); }
    /* מסקוואט למעלה: קפיצה ושחרור הכי גבוה; נותנים לכדור ליפול לרצפה ומרימים אותו */
    var uS = stand({ hip: [-38, -64], torso: 30, h1: ['s', 26, 26], eb: 'D' });
    s = flow([[uS, 0.28, 0.15], [onToes({ h1: ['s', 8, -87], eb: 'D' }), 0.2], [onToes({ hip: [4, -152], f1: [4, -28], fa1: 145, h1: ['s', 10, -86], eb: 'D' }), 0.25], [stand({ hip: [-6, -120], torso: 4, h1: ['s', 60, -40], eb: 'D' }), 0.6],
              [stand({ hip: [-14, -118], torso: 2, h1: ['s', 40, 66], eb: 'D' }), 0.55], [stand({ hip: [-42, -64], torso: 62, h1: ['s', 32, 78], eb: 'D', head: -8 }), 0.45, 0.06]], 3600);
    s.hold = 'parts'; s.ext = [[0, -350, 0]];
    s.parts = function (J, t) { var h = phase(s, t), i = h.i;
      if (i >= 1 && i <= 3) { var e = (i === 1 ? 0.2 * h.f : i === 2 ? 0.2 + 0.25 * h.f : 0.45 + 0.6 * h.f) / 1.05; return [medBall([14 + 48 * e, -308 - 300 * e + 593 * e * e, 0])]; }
      if (i === 4) return [medBall([62, -15 - 14 * Math.max(0, Math.sin(Math.PI * h.f * 1.6)), 0])];
      return [medBall(at(J, 4, 3))]; };
    return named(s, 'c:זריקה|c:זריקה|a:נחיתה|a:הכדור נופל|e:ירידה לכדור|c:הרמה'); } };
  P.slam = { he: 'הטחת כדור', hev: { hammer: 'מכות פטיש על צמיג', side: 'הטחת כדור לצד' }, fn: function (eq, v) {
    var s;
    if (v === 'hammer') {
      /* הפטיש עולה מעל הכתף, האגן והגב מטיחים, והראש נוחת על הצמיג; הצד מתחלף */
      var hU = stand({ hip: [2, -124], torso: -8, h1: ['s', 6, -62], eb: 'D' }), hD = stand({ hip: [-30, -92], torso: 44, h1: ['s', 60, 56], eb: 'D' }), hL = stand({ hip: [-10, -118], torso: 14, h1: ['s', 46, 30], eb: 'D' });
      s = flow([[hz(hU, 16), 0.24, 0.1], [hz(hD, 2), 0.4, 0.2], [hz(hL, 0), 0.4], [hz(hU, -16), 0.24, 0.1], [hz(hD, -2), 0.4, 0.2], [hz(hL, 0), 0.4]], 3600); s.hold = 'parts'; s.wide = 18;
      var HA = [[-78], [127], [62], [-78], [127], [62]], HZ = [[14], [0], [0], [-14], [0], [0]]; s.ext = [[212, 0, 0], [-90, -300, 0]];
      s.parts = function (J, t) { var m = handsMid(J), a = track(s, t, HA)[0], z = track(s, t, HZ)[0], d = dir(a), e = v3(m[0] + d[0] * 78, m[1] + d[1] * 78, m[2] + z), n = [-d[1], d[0]], o = [];
        [-34, 0, 34].forEach(function (q) { o.push(mT(v3(120, -17, q), v3(196, -17, q), 34, { keep: 1, col: '#1D1E23', back: true })); });
        o.push(mT(v3(128, -31, 0), v3(188, -31, 0), 3, { col: '#3A3B43', back: true }));
        o.push(mT(v3(m[0] - d[0] * 14, m[1] - d[1] * 14, m[2]), e, 4.4, { keep: 1, col: '#A67C4E', fg: true }), mT(v3(e[0] - n[0] * 13, e[1] - n[1] * 13, e[2]), v3(e[0] + n[0] * 13, e[1] + n[1] * 13, e[2]), 14, { keep: 1, col: '#5B5E68', fg: true })); return o; };
      return named(s, 'c:הטחה|a:חזרה|e:הנפה|c:הטחה|a:חזרה|e:הנפה'); }
    var pk = stand({ hip: [-40, -64], torso: 64, h1: ['s', 12, 81], eb: 'L', head: -8 }), ov = onToes({ torso: -6, h1: ['s', 6, -87], eb: 'D' }), dn = stand({ hip: [-30, -84], torso: 48, h1: ['s', 32, 81], eb: 'D' });
    if (v === 'side') {
      /* סיבובית: מעל הראש, והכדור מוטח ליד כף הרגל — פעם לימין ופעם לשמאל */
      s = flow([[hz(pk, 40), 0.45, 0.1], [hz(ov, 0), 0.24, 0.06], [hz(dn, -44), 0.16], [hz(dn, -42), 0.3], [hz(pk, -40), 0.45, 0.1], [hz(ov, 0), 0.24, 0.06], [hz(dn, 44), 0.16], [hz(dn, 42), 0.3]], 4200); s.view0 = 'front'; s.wide = 14; }
    else s = flow([[pk, 0.5, 0.12], [ov, 0.24, 0.12], [dn, 0.16], [Object.assign({}, dn, { hip: [-32, -80] }), 0.35]], 2300);
    /* הכדור עוזב את הידיים בסוף הירידה, פוגע ברצפה וקופץ מעט, ומשם מרימים אותו */
    s.hold = 'parts'; s.parts = function (J, t) { var h = phase(s, t), i = h.i % 4, m = handsMid(J), z = m[2];
      var c = i === 2 ? [m[0] + 2 - 4 * h.f, m[1] + (-15 - m[1]) * h.f, z] : i === 3 ? [50 - 4 * h.f, -15 - 12 * Math.sin(Math.PI * h.f), z] : [m[0] + 3, m[1] + 2, z];
      return [medBall(c)]; };
    var sn = 'c:הרמה|c:הטחה|a:שחרור|e:ירידה לכדור'; return named(s, v === 'side' ? sn + '|' + sn : sn); } };
  P.thruster = { he: 'ת׳רסטר', hev: { wall: 'וול בול', goblet: 'סקוואט גובלט עם לחיצה' }, fn: function (eq, v) {
    var A = stand({ hip: [-40, -66], torso: 32, h1: ['s', 17, -1], eb: '+' }), M = stand({ hip: [-3, -124], torso: 2, h1: ['s', 18, -12], eb: '+' }), B = stand({ h1: ['s', 1, -88], eb: '+' }), s;
    /* וול בול: הכדור עף אל המטרה בקיר וחוזר, ותופסים אותו בירידה לסקוואט */
    if (v === 'wall') {
      var bH = ['s', 24, 24];
      s = flow([[Object.assign({}, A, { h1: bH }), 0.3, 0.08], [Object.assign({}, M, { h1: ['s', 24, -14] }), 0.15], [onToes({ h1: ['s', 14, -86], eb: '+' }), 0.85], [stand({ h1: ['s', 22, -78], eb: '+' }), 0.5]], 2700);
      s.hold = 'parts'; s.props = [{ k: 'wall', x: 104 }]; s.ext = [[108, -372, 0]];
      s.parts = function (J, t) { var h = phase(s, t), m = handsMid(J), c = [m[0] + 5, m[1] - 2, 0];
        if (h.i === 2) { var u = Math.sin(Math.PI * h.f); c = [c[0] + (86 - c[0]) * u, c[1] + (-352 - c[1]) * u, 0]; }
        return [mBox(98, 103, -374, -332, -16, 16, '#D9772B', { keep: 1, back: true }), medBall(c)]; };
      return named(s, 'c:עלייה|c:זריקה|a:הכדור באוויר|e:ירידה'); }
    /* גובלט: משקולת אחת בשתי ידיים מול החזה, ובעלייה נלחצת מעל הראש */
    if (v === 'goblet') {
      s = flow([[Object.assign({}, A, { torso: 26, h1: ['s', 20, 20] }), 0.5, 0.12], [Object.assign({}, M, { h1: ['s', 20, 4] }), 0.25], [Object.assign({}, B, { h1: ['s', 3, -86] }), 0.45, 0.25], [Object.assign({}, M, { h1: ['s', 20, 4] }), 0.45]], 3000);
      s.gz = 7; s.wide = 10; s.hold = 'parts'; s.parts = function (J) { var m = handsMid(J); return [{ t: 'dbell', c: [m[0] + 2, m[1] + 6, m[2]], up: true, fg: true }]; }; return named(s, 'c:עלייה|c:לחיצה|e:הורדה|e:ירידה'); }
    s = flow([[A, 0.42, 0.1], [M, 0.24], [B, 0.45, 0.25], [M, 0.45]], 2700);
    s.hold = eq === 'bar' ? 'plate' : eq === 'ball' || eq === 'other' ? 'ball' : 'hand';
    if (eq === 'kb') { s.hold = 'parts'; s.parts = twoBells; } return named(s, 'c:עלייה|c:לחיצה|e:הורדה|e:ירידה'); } };
  function twoBells(J) { return [bellAt(J, 'R'), bellAt(J, 'L')]; }
  /* הרמות אולימפיות — התנוחות המשותפות לקלין, לסנאץ׳ ולג׳רק. w — אחיזה רחבה
     (סנאץ׳): הזרועות נפתחות לצדדים ולכן נראות קצרות מהצד, והכתפיים נמוכות יותר.
     עד דצמבר 2026 כולן צוירו כשתיים-שלוש תנוחות, בלי משיכה, תפיסה וקימה */
  function olyP(w) {
    var a = w ? { ah: 0.86, fs: 0.86 } : {}, p = function (o) { return stand(Object.assign({ eb: '+' }, a, o)); };
    return {
      floor: p(w ? { hip: [-48, -66], torso: 63, h1: ['s', -12.5, 73.5], head: -14 } : { hip: [-48, -72], torso: 57, h1: ['s', -8.4, 86.6], head: -12 }),
      knee: p(w ? { hip: [-44, -102], torso: 56, h1: ['s', -11, 74.5], head: -8 } : { hip: [-44, -104], torso: 54, h1: ['s', -10, 87], head: -8 }),
      hang: p(w ? { hip: [-36, -110], torso: 42, h1: ['s', -4, 75.5], head: -6 } : { hip: [-36, -112], torso: 42, h1: ['s', -5, 87.5], head: -6 }),
      power: p({ hip: [-14, -115], torso: 12, h1: ['s', 6, w ? 75 : 87] }),
      ext: p({ hip: [5, -137], torso: -3, f1: [5, -12], fa1: 135, shy: 8, h1: ['s', 9, w ? 75 : 87] }),
      pull: p({ hip: [4, -132], torso: 0, f1: [4, -8], fa1: 122, shy: 8, h1: ['s', 17, w ? 22 : 32], eb: 'U', ah: 0.5, fs: 0.8 }),
      /* המרפקים מסתובבים מסביב למוט — מהצדדים (פונים אלינו, הזרוע נראית קצרה) אל מתחת למוט */
      whip: p({ hip: [-4, -121], torso: 4, h1: ['s', 23, 12], h2: ['s', 23, 12], ah: 0.3, fs: 0.3 }),
      rack: p({ torso: -2, h1: ['s', 20, 0] }), rackFull: p({ hip: [-34, -52], torso: 22, h1: ['s', 20, 0] }), rackSoft: p({ hip: [-20, -104], torso: 12, h1: ['s', 20, 0] }),
      dip: p({ hip: [-3, -111], torso: 0, h1: ['s', 20, 0] }), drive: p({ hip: [5, -137], torso: -2, f1: [5, -12], fa1: 135, h1: ['s', 19, -26] }),
      /* מעל הראש הידיים נעולות — ישרות לגמרי כבר בתפיסה */
      top: p({ h1: ['s', 1, w ? -76 : -88] }), topFull: p({ hip: [-34, -52], torso: 18, h1: ['s', 14, w ? -75.5 : -87.4] }), topSoft: p({ hip: [-16, -106], torso: 7, h1: ['s', 7, w ? -76 : -88] }),
      split: p({ hip: [-4, -90], f1: [44, 0], f2: [-54, -5], fa2: 130, kb: 'R', kb2: 'R', h1: ['s', 0, -88] }), splitIn: p({ hip: [-2, -115], f1: [18, 0], f2: [-44, -3], fa2: 115, kb: 'R', kb2: 'R', h1: ['s', 0, -88] }),
      press: p({ h1: ['s', 21, -34] })
    };
  }
  /* קטלבל / משקולת ביד אחת: הינג׳ עם המשקל בין הרגליים, יישור אגן כשהמרפק קרוב, רק עם האמה אנכית, ומעל הראש */
  function oneP() {
    var p = function (o) { return stand(Object.assign({ eb: '+', eb2: '+', h2: ['s', -12, 84] }, o)); };
    return {
      back: p({ hip: [-50, -100], torso: 62, h1: ['s', -44, 74], h2: ['s', -30, 78], head: -10 }), floor: p({ hip: [-46, -68], torso: 58, h1: ['s', -10, 86.5], h2: ['s', 14, 62], head: -10 }),
      swing: p({ h1: ['s', 86, 8], torso: -3, h2: ['s', -24, 80] }), ext: p({ hip: [2, -126], torso: -3, h1: ['s', 22, 52] }), high: p({ hip: [3, -134], f1: [4, -8], fa1: 122, torso: -3, h1: ['s', 20, 14], eb: 'U', ah: 0.6, fs: 0.86 }),
      soft: p({ hip: [-10, -118], torso: 4, h1: ['s', 14, 3] }), rack: p({ torso: -2, h1: ['s', 14, 3] }), top: p({ h1: ['s', 0, -88], h2: ['s', -18, 82] }), front: p({ hip: [-6, -122], torso: 6, h1: ['s', 60, 40] })
    };
  }
  function oneLoad(eq) { return function (J) { return [eq === 'kb' ? bellAt(J, 'R') : { t: 'dbell', c: J.wrR, fg: true }]; }; }
  P.clean = { he: 'קלין', hev: { power: 'פאוור קלין', hang: 'האנג קלין', jshrug: 'ג׳אמפ שראג', hpull: 'היי פול', kb: 'קלין קטלבל', kb2: 'קלין קטלבל כפול', complex: 'סווינג, קלין ולחיצה', bag: 'קלין שק חול לכתף', tire: 'הפיכת צמיג', db: 'קלין במשקולות' }, fn: function (eq, v) {
    var o = olyP(), k, s, KBC = 'c:דחיפת אגן|a:תפיסה|c:עלייה|e:הורדה|e:הורדה';
    if (v === 'kb' || v === 'complex') {
      k = oneP();
      s = v === 'kb' ? flow([[k.back, 0.3, 0.06], [k.ext, 0.22], [k.soft, 0.25, 0.1], [k.rack, 0.35, 0.35], [k.ext, 0.3]], 2900)
        : flow([[k.back, 0.42, 0.06], [k.swing, 0.45, 0.08], [k.back, 0.3, 0.06], [k.ext, 0.22], [k.soft, 0.25, 0.08], [k.rack, 0.3, 0.2], [stand({ h1: ['s', 19, -36], eb: '+', h2: ['s', -14, 84], eb2: '+' }), 0.3], [k.top, 0.5, 0.25], [k.rack, 0.3, 0.12], [k.ext, 0.3]], 6400);
      s.hold = 'parts'; s.wide = 14; s.parts = oneLoad('kb');
      return named(s, v === 'kb' ? KBC : 'c:סווינג|e:חזרה|c:דחיפת אגן|a:תפיסה|c:עלייה|c:לחיצה|c:לחיצה|e:הורדה|e:הורדה|e:הורדה'); }
    if (v === 'kb2') {
      k = function (h1, h) { return stand(Object.assign({ h1: h1, eb: '+' }, h || {})); };
      s = flow([[k(['s', -44, 74], { hip: [-50, -100], torso: 62, head: -10 }), 0.3, 0.06], [k(['s', 22, 52], { hip: [2, -126], torso: -3 }), 0.22], [k(['s', 14, 3], { hip: [-10, -118], torso: 4 }), 0.25, 0.1], [k(['s', 14, 3], { torso: -2 }), 0.35, 0.35], [k(['s', 22, 52], { hip: [2, -126], torso: -3 }), 0.3]], 2900);
      s.hold = 'parts'; s.wide = 18; s.gz = 14; s.parts = twoBells; return named(s, KBC); }
    if (v === 'db') {
      s = flow([[stand({ hip: [-46, -100], torso: 56, h1: ['s', -6, 87], eb: '+', head: -8 }), 0.35, 0.12], [o.ext, 0.14], [Object.assign({}, o.pull, { h1: ['s', 18, 34] }), 0.14], [o.whip, 0.26], [stand({ hip: [-14, -110], torso: 8, h1: ['s', 16, 0], eb: '+' }), 0.35, 0.12], [stand({ torso: -2, h1: ['s', 16, 0], eb: '+' }), 0.55, 0.25], [o.power, 0.45]], 3600);
      s.hold = 'hand'; return named(s, 'c:דחיפת אגן|c:משיכה|c:משיכה|a:תפיסה|c:עלייה|e:הורדה|e:הורדה'); }
    if (v === 'jshrug') {
      /* קפיצה מהאגן עם משיכת כתפיים, הזרועות נשארות ישרות */
      s = flow([[o.hang, 0.24, 0.25], [o.power, 0.14], [Object.assign({}, o.ext, { hip: [5, -150], f1: [4, -25], fa1: 145, shy: 13 }), 0.24, 0.06], [stand({ hip: [-10, -116], torso: 10, h1: ['s', 6, 87], eb: '+' }), 0.35, 0.05]], 2300);
      s.hold = 'plate'; s.gz = 26; return named(s, 'c:דחיפת אגן|c:קפיצה|a:נחיתה|e:ירידה'); }
    if (v === 'hpull') {
      /* אותה דחיפת אגן, וכשהמוט עף המרפקים עולים גבוה ולצדדים, המוט צמוד לגוף עד החזה */
      s = flow([[o.hang, 0.26, 0.25], [o.power, 0.14], [o.ext, 0.16], [Object.assign({}, o.pull, { h1: ['s', 15, 22], ah: 0.42 }), 0.4, 0.12], [o.power, 0.4]], 2500);
      s.hold = 'plate'; s.gz = 30; return named(s, 'c:דחיפת אגן|c:דחיפת אגן|c:משיכה|e:הורדה|e:הורדה'); }
    if (v === 'bag') {
      /* חיבוק השק מהרצפה, האגן מעלה אותו לחזה ומשם הוא מתגלגל אל הכתף; כל חזרה לצד אחר */
      var bf = stand({ hip: [-46, -58], torso: 62, h1: ['s', 0, 82], eb: '+', head: -8 }), bl = stand({ hip: [-34, -78], torso: 34, h1: ['s', 32, 50], eb: '+' }), bc = onToes({ torso: -6, h1: ['s', 28, 16], eb: '+' }), bs = stand({ torso: 0, h1: ['s', 18, -8], eb: '+' });
      s = flow([[bf, 0.6, 0.2], [bl, 0.35, 0.12], [bc, 0.35], [bs, 0.5, 0.3], [bl, 0.5], [bf, 0.6, 0.2], [bl, 0.35, 0.12], [bc, 0.35], [bs, 0.5, 0.3], [bl, 0.5]], 7000); s.hold = 'parts'; s.gz = 15; s.wide = 12;
      /* מרכז השק ביחס לידיים, ולצד; הכיוון: לרוחב הגוף (0) או מלפנים לאחור על הכתף (1) */
      var BG = [[2, 2, 0, 0], [6, -8, 0, 0], [2, -14, 6, 0.2], [-18, -7, 24, 1], [4, -8, 0, 0], [2, 2, 0, 0], [6, -8, 0, 0], [2, -14, -6, 0.2], [-18, -7, -24, 1], [4, -8, 0, 0]];
      s.parts = function (J, t) { var g = track(s, t, BG), m = handsMid(J), c = [m[0] + g[0], m[1] + g[1], g[2]], q = Math.max(0.9, Math.sin(g[3] * Math.PI / 2) * 30), z = Math.cos(g[3] * Math.PI / 2) * 30;
        return [mT(v3(c[0] - q, c[1] + q * 0.14, c[2] - z), v3(c[0] + q, c[1] + q * 0.14, c[2] + z), 25, { keep: 1, col: '#6B5B45', fg: g[2] >= -1, back: g[2] < -1 })]; };
      return named(s, 'c:הרמה|c:הרמה|c:אל הכתף|e:הורדה|e:הורדה|c:הרמה|c:הרמה|c:אל הכתף|e:הורדה|e:הורדה'); }
    if (v === 'tire') {
      /* שוקעים עם החזה אל הצמיג, הרגליים והאגן מעלים את הקצה, נכנסים מתחת
         ודוחפים אותו עד שהוא נופל לצד השני; אחר כך צועדים אליו (הוא מתקרב) */
      var TX = 176, TL = 124; /* קצה רחוק ואורך */
      var tq = function (th, l, h) { return v3(TX - Math.cos(th * Math.PI / 180) * l + Math.sin(th * Math.PI / 180) * (h || 0), -Math.sin(th * Math.PI / 180) * l - Math.cos(th * Math.PI / 180) * (h || 0), 0); };
      var tp = function (o2) { return Object.assign({ kb: 'R', kb2: 'R', eb: '+', fa1: 90 }, o2); }, e0 = tq(0, TL), e1 = tq(34, TL), e2 = tq(58, TL - 6), e3 = tq(84, 108), e4 = tq(112, 100);
      s = flow([[tp({ hip: [-26, -62], torso: 62, f1: [-6, 0], f2: [-22, 0], h1: [e0[0] + 6, -6] }), 0.75, 0.3], [tp({ hip: [10, -112], torso: 34, f1: [-6, 0], f2: [-22, 0], h1: [e1[0], e1[1]] }), 0.4],
                [tp({ hip: [38, -110], torso: 20, f1: [56, 0], f2: [-18, -4], fa2: 115, h1: [e2[0] - 2, e2[1]] }), 0.45, 0.06], [tp({ hip: [74, -112], torso: 22, f1: [92, 0], f2: [26, -6], fa2: 120, h1: [e3[0] - 4, e3[1]] }), 0.35], [tp({ hip: [94, -112], torso: 26, f1: [104, 0], f2: [44, -10], fa2: 125, h1: ['s', 80, -8] }), 0.4],
                [tp({ hip: [82, -124], torso: 4, f1: [92, 0], f2: [66, 0], h1: ['s', 30, 78] }), 0.35, 0.05], [tp({ hip: [40, -121], torso: 6, f1: [66, 0], f2: [10, -4], fa2: 118, h1: ['s', 14, 84] }), 0.35], [tp({ hip: [4, -118], torso: 14, f1: [-6, 0], f2: [22, -12], fa2: 105, h1: ['s', 10, 84] }), 0.5]], 6400);
      s.hold = 'parts'; s.gz = 20; s.wide = 14; s.ext = [[300, 0, 0], [180, -170, 0]];
      var TH = [[0, 0], [34, 0], [58, 0], [84, 0], [112, 0], [180, 0], [180, 0], [180, 0]];
      s.parts = function (J, t) { var g = track(s, t, TH), h = phase(s, t), a = h.i === 7 ? 180 : g[0], sh = h.i === 5 ? -56 * h.f : h.i === 6 ? -56 - 56 * h.f : h.i === 7 ? -112 - (TL - 112) * h.f : 0, out = [];
        /* אחרי ההיפוך המרחק עד הצמיג הוא כמו בתחילת החזרה — הצמיג שנפל הוא הצמיג הבא */
        if (h.i === 4) a = 112 + 68 * h.f * h.f;
        [-46, 0, 46].forEach(function (z) { var A = tq(a, TL - 17, a > 90 ? -17 : 17), B = tq(a, 17, a > 90 ? -17 : 17); out.push(mT(v3(A[0] + sh, A[1], z), v3(B[0] + sh, B[1], z), 34, { keep: 1, col: '#1D1E23', back: z < 0 })); });
        return out; };
      return named(s, 'c:הרמה|c:הרמה|c:דחיפה|c:דחיפה|a:הצמיג נופל|a:צעד קדימה|a:צעד קדימה|e:ירידה'); }
    if (eq !== 'bar') { s = flow([[o.floor, 0.5, 0.2], [o.power, 0.2], [o.ext, 0.14], [o.rackSoft, 0.4, 0.15], [o.rack, 0.6, 0.25], [o.power, 0.5]], 3600); s.hold = eq === 'other' ? 'bag' : 'hand'; return named(s, 'c:דחיפת אגן|c:משיכה|a:תפיסה|c:עלייה|e:הורדה|e:הורדה'); }
    var up = [[o.power, 0.16], [o.ext, 0.12], [o.pull, 0.14], [o.whip, 0.26]], dw = [[o.power, 0.42]];
    /* פאוור — תפיסה בברכיים רכות בלי סקוואט. האנג — מתחילים מעל הברך. קלין מלא — תפיסה בסקוואט קדמי ועלייה */
    if (v === 'power') s = flow([[o.floor, 0.5, 0.35], [o.knee, 0.3]].concat(up, [[o.rackSoft, 0.35, 0.15], [o.rack, 0.6, 0.3]], dw, [[o.knee, 0.4]]), 4300);
    else if (v === 'hang') s = flow([[o.hang, 0.3, 0.3]].concat(up, [[o.rackFull, 0.65, 0.15], [o.rack, 0.6, 0.3]], dw), 3700);
    else s = flow([[o.floor, 0.5, 0.35], [o.knee, 0.3]].concat(up, [[o.rackFull, 0.7, 0.18], [o.rack, 0.6, 0.3]], dw, [[o.knee, 0.4]]), 4800);
    s.hold = 'plate'; s.gz = 26; if (v !== 'hang') s.plateR = 28;
    return named(s, (v === 'hang' ? '' : 'c:הרמה מהרצפה|') + 'c:דחיפת אגן|c:דחיפת אגן|c:משיכה|c:משיכה|a:תפיסה|c:עלייה|e:הורדה|e:הורדה' + (v === 'hang' ? '' : '|e:הורדה')); } };
  P.snatch = { he: 'הנפה מעל הראש', hev: { cj: 'קלין אנד ג׳רק', cp: 'קלין ולחיצה בקטלבל', power: 'פאוור סנאץ׳', hang: 'האנג סנאץ׳', one: 'סנאץ׳ ביד אחת', pp: 'פוש פרס', pj: 'פוש ג׳רק', sj: 'ספליט ג׳רק', kbj: 'ג׳רק קטלבל כפול' }, fn: function (eq, v) {
    var w = olyP(true), o = olyP(), k = oneP(), s;
    if (v === 'one') {
      s = eq === 'kb' ? flow([[k.back, 0.3, 0.06], [Object.assign({}, k.ext, { h1: ['s', 20, 85] }), 0.16], [k.high, 0.24], [k.top, 0.45, 0.35], [k.front, 0.28]], 2900)
        : flow([[k.floor, 0.4, 0.2], [Object.assign({}, k.ext, { hip: [-14, -115], torso: 12, h1: ['s', 10, 87] }), 0.16], [k.high, 0.24], [k.top, 0.6, 0.35], [Object.assign({}, k.front, { h1: ['s', 22, 40] }), 0.5]], 3200);
      s.hold = 'parts'; s.wide = 14; s.parts = oneLoad(eq); return named(s, (eq === 'kb' ? 'c:דחיפת אגן' : 'c:הרמה מהרצפה') + '|c:משיכה|c:משיכה|e:הורדה|e:הורדה'); }
    if (v === 'cp') {
      s = flow([[k.back, 0.3, 0.06], [k.ext, 0.22], [k.soft, 0.25, 0.08], [k.rack, 0.35, 0.45], [stand({ h1: ['s', 19, -36], eb: '+', h2: ['s', -14, 84], eb2: '+' }), 0.4], [k.top, 0.55, 0.3], [k.rack, 0.3, 0.12], [k.ext, 0.3]], 4600);
      s.hold = 'parts'; s.wide = 14; s.parts = oneLoad('kb'); return named(s, 'c:דחיפת אגן|a:תפיסה|c:עלייה|c:לחיצה|c:לחיצה|e:הורדה|e:הורדה|e:הורדה'); }
    /* הדחיפות מהכתפיים: כפיפה קצרה, דחיפה מהרגליים, ואז — פוש פרס: לחיצה בברכיים ישרות;
       פוש ג׳רק: כפיפה שנייה מתחת למוט; ספליט ג׳רק: נחיתה בפיצול וחזרה לרגליים צמודות */
    var dd = [[o.rack, 0.3, 0.35], [o.dip, 0.16, 0.05], [o.drive, 0.16]], lower = [[o.press, 0.3]], DD = 'e:כפיפה קצרה|c:דחיפה מהרגליים|', PN = {
      pp: DD + 'c:לחיצה|c:לחיצה|e:הורדה|e:הורדה', pj: DD + 'a:תפיסה|c:עלייה|e:הורדה|e:הורדה', sj: DD + 'a:תפיסה בפיצול|c:חזרה לעמידה|c:חזרה לעמידה|e:הורדה|e:הורדה',
      cj: 'c:הרמה מהרצפה|c:דחיפת אגן|c:דחיפת אגן|c:משיכה|c:משיכה|a:תפיסה|c:עלייה|' + DD + 'a:תפיסה בפיצול|c:חזרה לעמידה|c:חזרה לעמידה|e:הורדה|e:הורדה|e:הורדה|e:הורדה|e:הורדה' };
    if (v === 'pp') s = flow(dd.concat([[o.press, 0.3], [o.top, 0.4, 0.35]], lower), 3000);
    else if (v === 'pj') s = flow(dd.concat([[o.topSoft, 0.4, 0.2], [o.top, 0.4, 0.35]], lower), 3100);
    else if (v === 'sj') s = flow(dd.concat([[o.split, 0.35, 0.3], [o.splitIn, 0.35, 0.08], [o.top, 0.4, 0.3]], lower), 3900);
    else if (v === 'kbj') {
      var q = function (p, h) { return Object.assign({}, p, { h1: h || ['s', 14, 3] }); };
      s = flow([[q(o.rack), 0.3, 0.35], [q(o.dip), 0.16, 0.05], [q(o.drive, ['s', 18, -24]), 0.16], [o.topSoft, 0.4, 0.2], [o.top, 0.4, 0.35], [q(o.press, ['s', 19, -30]), 0.3]], 3100);
      s.hold = 'parts'; s.gz = 17; s.wide = 14; s.parts = twoBells; return named(s, PN.pj); }
    else if (v === 'cj') s = flow([[o.floor, 0.5, 0.35], [o.knee, 0.3], [o.power, 0.16], [o.ext, 0.12], [o.pull, 0.14], [o.whip, 0.3], [o.rackFull, 0.7, 0.15], [o.rack, 0.3, 0.45], [o.dip, 0.16, 0.05], [o.drive, 0.16], [o.split, 0.35, 0.3], [o.splitIn, 0.35, 0.08], [o.top, 0.4, 0.3], [o.press, 0.3], [o.rack, 0.6, 0.1], [o.power, 0.42], [o.knee, 0.4]], 8600);
    if (v === 'pp' || v === 'pj' || v === 'sj' || v === 'cj') { s.hold = eq === 'bar' ? 'plate' : 'hand'; s.gz = 26; if (v === 'cj') s.plateR = 28; return named(s, PN[v]); }
    var up = [[w.power, 0.16], [w.ext, 0.12], [w.pull, 0.2]], fall = [[Object.assign({}, w.pull, { hip: [-6, -122], torso: 4, f1: [0, 0], fa1: 90, shy: 0 }), 0.3], [w.power, 0.42]];
    if (v === 'power') s = flow([[w.floor, 0.5, 0.35], [w.knee, 0.3]].concat(up, [[w.topSoft, 0.35, 0.18], [w.top, 0.45, 0.35]], fall, [[w.knee, 0.4]]), 4600);
    else if (v === 'hang') s = flow([[w.hang, 0.3, 0.3]].concat(up, [[w.topFull, 0.7, 0.2], [w.top, 0.45, 0.35]], fall), 4100);
    else s = flow([[w.floor, 0.5, 0.35], [w.knee, 0.3]].concat(up, [[w.topFull, 0.75, 0.22], [w.top, 0.45, 0.35]], fall, [[w.knee, 0.4]]), 5200);
    s.hold = eq === 'bar' ? 'plate' : 'hand'; s.gz = 46; if (v !== 'hang' && eq === 'bar') s.plateR = 28;
    return named(s, (v === 'hang' ? '' : 'c:הרמה מהרצפה|') + 'c:דחיפת אגן|c:דחיפת אגן|c:משיכה|a:תפיסה|c:עלייה|e:הורדה|e:הורדה' + (v === 'hang' ? '|e:הורדה' : '|e:הורדה|e:הורדה')); } };
  P.carryover = { he: 'נשיאה מעל הראש', fn: function () {
    /* יד אחת נעולה מעל הכתף והשנייה פתוחה לצד הגוף — עד דצמבר 2026 שתי הידיים היו למעלה עם משקולות */
    var s = P.walk.fn('kb'); s.kf.forEach(function (k) { k.p = Object.assign({}, k.p, { torso: 0, h1: ['s', 0, -88], h2: ['s', -8, 84], eb: '+', eb2: '+' }); });
    s.hold = 'parts'; s.parts = function (J) { return [bellAt(J, 'R')]; }; return s; } };
  /* טורקיש גט-אפ בכל השלבים: שכיבה — הישענות על המרפק — על כף היד — הרמת אגן
     והעברת הרגל מתחת לגוף — כריעה על ברך אחת — עמידה, ובחזרה באותה דרך.
     הזרוע עם המשקל נעולה ואנכית כל הזמן. עד דצמבר 2026 הדמות קפצה מישיבה
     לעמידה. "קימה מהרצפה" — אותם שלבים בלי משקל */
  P.getup = { he: 'קימה מהרצפה', hev: { floor: 'קימה מהרצפה לעמידה' }, fn: function (eq, v) {
    var W = v !== 'floor' && eq !== 'bw', up = ['s', 0, -87.5];
    function g(o, free) { return Object.assign({ kb: '-', kb2: '-', eb: '+', eb2: '+', fa1: 90, h1: W ? up : free }, o); }
    var G0 = g({ hip: [0, -8], torso: -92, f1: [58, 0], f2: [124, -5], fa2: 40, h2: [4, -3] }, [9, -4]);
    var G1 = g({ hip: [0, -8], torso: -57, f1: [58, 0], f2: [124, -5], fa2: 40, h2: [-28, -4] }, ['s', 64, 34]);
    var G2 = g({ hip: [0, -9], torso: -32, f1: [58, 0], f2: [124, -5], fa2: 40, h2: [-72, 0] }, ['s', 62, 30]);
    var G3 = g({ hip: [6, -50], torso: -61, f1: [58, 0], f2: [118, -3], fa2: 50, h2: [-72, 0] }, [40, -58]);
    var G4 = g({ hip: [-6, -58], torso: -66, f1: [58, 0], f2: [-78, -4], fa2: 150, h2: [-78, 0] }, [44, -62]);
    var G5 = g({ hip: [6, -64], torso: 2, f1: [58, 0], f2: [-50, -2], fa2: 125, h2: ['s', -4, 84] }, [46, -70]);
    var G6 = g({ hip: [44, -110], torso: 10, f1: [58, 0], f2: [6, -20], fa2: 130, h2: ['s', 6, 84] }, ['s', 24, 78]);
    var G7 = g({ hip: [58, -125.8], torso: 0, f1: [58, 0], f2: [50, 0], fa2: 90, h2: ['s', 0, 86] }, ['s', 4, 86]);
    /* הרגל הרחוקה עוברת מתחת לאגן המורם — כפופה */
    var Gx = g({ hip: [2, -57], torso: -63, f1: [58, 0], f2: [16, -12], fa2: 110, h2: [-75, 0] }, [44, -62]);
    var s = flow([[G0, 0.8, 0.4], [G1, 0.5, 0.1], [G2, 0.6, 0.15], [G3, 0.35, 0.1], [Gx, 0.35], [G4, 0.6, 0.1], [G5, 0.5, 0.2], [G6, 0.4], [G7, 0.5, 0.5],
                  [G6, 0.5], [G5, 0.6, 0.15], [G4, 0.35, 0.1], [Gx, 0.35], [G3, 0.5, 0.1], [G2, 0.5, 0.1], [G1, 0.7, 0.1]], 12500);
    if (W) { s.hold = 'parts'; s.parts = function (J) { return [eq === 'kb' ? bellAt(J, 'R') : { t: 'dbell', c: J.wrR, x: true, fg: true }]; }; }
    return s; } };
  /* קטלבל ביד: תלוי מתחת לכף כשהזרוע למטה, ונח על גב האמה כשהאמה למעלה (קלין, לחיצה) */
  function bellAt(J, k) {
    var w = J['wr' + k], u = u2(J['elb' + k], w), q = Math.max(0, -u[1]), z = k === 'R' ? 1 : -1;
    return { t: 'bell', c: w, o: [u[0] * 15 * (1 - q) - 13 * q, u[1] * 15 * (1 - q) + 8 * q + 0.01, z * 5 * q], fg: k === 'R', back: false };
  }
  P.burpee = { he: 'ברפי', hev: { sprawl: 'ספרול', devil: 'דוויל פרס', mm: 'מן-מייקר', box: 'ברפי עם קפיצה לקופסה', bar: 'ברפי מעל המוט' }, fn: function (eq, v) {
    /* ספרול: מעמידת קרב הידיים לרצפה, הרגליים נזרקות אחורה והאגן נוחת
       על הרצפה, ומיד חזרה לעמידה */
    if (v === 'sprawl') { var guard = { hip: [0, -120], torso: 4, f1: [34, 0], f2: [-34, 0], h1: ['s', 28, -2], h2: ['s', 22, 6], kb: '-', kb2: '-', eb: '+', eb2: '+' };
      /* הרגליים עפות אחורה באוויר — עד דצמבר 2026 הן גררו על הרצפה והברכיים שקעו בה */
      var dn = stand({ hip: [-46, -53], torso: 65, h1: [34, 0], kb: '-', eb: '+' }), fly = { hip: [-47, -66], torso: 75, f1: [-150, -26], f2: [-154, -25], fa1: 150, h1: [34, 0], kb: '-', eb: '+' };
      var flat = { hip: [-72, -15], torso: 64, f1: [-196, -10], fa1: 160, h1: [34, 0], kb: '-', eb: '+', head: -6 };
      return named(flow([[guard, 0.34, 0.3], [dn, 0.2], [fly, 0.2], [flat, 0.28, 0.2], [fly, 0.26], [dn, 0.34]], 2600), 'e:ידיים לרצפה|a:רגליים אחורה|a:נחיתה על האגן|c:דחיפה|c:קפיצה פנימה|c:חזרה לעמידה'); }
    /* כפות הידיים על הרצפה מהסקוואט ועד הקפיצה חזרה. הרגליים קופצות אחורה
       לפלאנק ובחזרה באוויר — קודם הן גררו על הרצפה
       והברכיים נפלו לרצפה באמצע, כאילו כורעים */
    var squatH = stand({ hip: [-44, -53], torso: 65, h1: [36, 0], kb: '-' });
    var air = { hip: [-41, -66], torso: 75, f1: [-149, -25], f2: [-146, -24], fa1: 150, h1: [38, 0], kb: '-', eb: 'L' };
    var up = stand({ h1: HANG }), plank = { hip: [-36, -53], torso: 65, f1: [-150, 0], h1: [40, 0], fa1: 160, kb: '-', eb: 'L' };
    /* החזה יורד עד הרצפה — עד דצמבר 2026 הברפי עצר בפלאנק */
    var chest = { hip: [-24, -12], torso: 86, f1: [-150, 0], h1: [40, 0], fa1: 160, kb: '-', eb: 'L' };
    /* עם משקולות: הידיים על הידיות (גבוה מעט מהרצפה) לכל אורך הירידה */
    var K = function (p, x) { return Object.assign({}, p, { h1: [40, -9], h2: [33, -9] }, x || {}); };
    var legsOut = { hip: [-42, -59], torso: 65, f1: [0, 0], fa1: 90, kb: '-', eb: 'L' }, s;
    if (v === 'devil') {
      /* ברפי על המשקולות, ואז סנאץ׳ כפול: מהרצפה, בין הרגליים, ובתנועה אחת עד מעל הראש */
      var back = stand({ hip: [-52, -100], torso: 66, h1: ['s', -44, 66], eb: 'L' }), top = stand({ h1: ['s', -1, -88], eb: 'D' }), fr = stand({ hip: [-8, -122], torso: 6, h1: ['s', 62, 22], eb: 'D' });
      s = flow([[top, 0.5, 0.35], [stand({ hip: [-10, -118], torso: 12, h1: ['s', 46, 60], eb: 'D' }), 0.35], [K(legsOut), 0.32], [K(air, { hip: [-41, -70] }), 0.24], [K(plank, { hip: [-36, -57], torso: 64 }), 0.35], [K(chest, { hip: [-24, -13] }), 0.35, 0.15], [K(plank, { hip: [-36, -57], torso: 64 }), 0.22],
                [K(air, { hip: [-41, -70] }), 0.32], [K(legsOut), 0.3, 0.06], [back, 0.32], [fr, 0.3]], 6000); s.hold = 'hand'; s.wide = 14; return s; }
    if (v === 'mm') {
      /* שכיבת סמיכה, חתירה לכל צד, קפיצה פנימה, קלין לכתפיים, סקוואט ולחיצה */
      var pl = K(plank, { hip: [-36, -57], torso: 64 }), rack = ['s', 16, 2];
      s = flow([[stand({ h1: ['s', 4, 86], eb: 'L' }), 0.45, 0.2], [K(legsOut), 0.32], [K(air, { hip: [-41, -70] }), 0.24], [pl, 0.4, 0.1], [K(chest, { hip: [-24, -13] }), 0.4, 0.06], [pl, 0.4, 0.08],
                [Object.assign({}, pl, { h1: ['s', -40, 34], eb: 'U', eb2: 'L' }), 0.4, 0.12], [pl, 0.4, 0.08], [Object.assign({}, pl, { h2: ['s', -40, 34], eb2: 'U' }), 0.4, 0.12], [pl, 0.25, 0.06], [K(air, { hip: [-41, -70] }), 0.32], [K(legsOut), 0.45, 0.06],
                [stand({ hip: [-6, -122], torso: 4, h1: rack, eb: 'D' }), 0.35, 0.08], [stand({ hip: [-38, -68], torso: 30, h1: rack, eb: 'D' }), 0.45], [stand({ h1: ['s', 0, -88], eb: 'D' }), 0.6, 0.25], [stand({ h1: rack, eb: 'D' }), 0.45]], 9800); s.hold = 'hand'; s.wide = 10;
      s.parts = function (J) { return [{ t: 'dbell', c: J.wrL, back: true, end: true }]; }; return s; }
    if (v === 'box') {
      /* אחרי הברפי קופצים על הקופסה, מתיישרים עליה, ויורדים אחורה בצעד ולא בקפיצה.
         הקופסה רחוקה מספיק כדי שהראש לא ייתקע בה כששוכבים */
      var bx = 102, onB = stand({ hip: [bx + 24, -170], f1: [bx + 24, -44] }), dw = function (h, a, b, fa) { return { hip: h, torso: 8, f1: a, f2: b, kb: '-', kb2: '-', fa1: fa || 90, fa2: 105, h1: ['s', 14, 84], eb: '+', eb2: '+' }; };
      s = flow([[up, 0.3, 0.12], [squatH, 0.26], [air, 0.22], [plank, 0.3], [chest, 0.35, 0.12], [plank, 0.2], [air, 0.27], [squatH, 0.25], [stand({ hip: [-30, -92], torso: 38, h1: ['s', -44, 62], eb: '+' }), 0.3, 0.05],
                [{ hip: [62, -184], torso: 14, f1: [bx - 2, -76], fa1: 105, kb: '-', h1: ['s', 62, -30], eb: '+' }, 0.25], [stand({ hip: [bx - 6, -118], torso: 34, f1: [bx + 24, -44], h1: ['s', 64, 40], eb: '+' }), 0.35, 0.12], [onB, 0.5, 0.25],
                [dw([bx - 4, -146], [bx + 20, -44], [bx - 34, -26]), 0.35], [dw([bx - 38, -119], [bx + 10, -44], [bx - 44, 0], 100), 0.3], [dw([bx - 62, -121], [40, -14], [bx - 44, 0], 110), 0.28], [dw([20, -122], [20, 0], [34, -12]), 0.28]], 7200);
      s.props = [{ k: 'box', r: [bx, -44, 64, 44] }]; return s; }
    if (v === 'bar') {
      /* המוט מונח לאורך הגוף; אחרי החזה לרצפה קופצים בשתי רגליים לצד השני שלו.
         המוט מצויר מאחורי הדמות ואחרי הקפיצה — לפניה, ואז ברפי נוסף וקפיצה חזרה */
      var hop = stand({ hip: [0, -160], torso: 10, f1: ['h', 16, 104], fa1: 120, h1: ['s', 44, 30], eb: 'D' }), ld = stand({ hip: [-26, -98], torso: 34, h1: ['s', 40, 62], eb: 'D' });
      var one = [[squatH, 0.26], [air, 0.22], [plank, 0.28], [chest, 0.32, 0.12], [plank, 0.2], [air, 0.27], [squatH, 0.25, 0.04], [ld, 0.28], [hop, 0.28], [ld, 0.25]];
      s = flow(one.concat(one), 7000);
      s.parts = function (J, t) {
        /* החלק של הקפיצה בתוך כל חצי: שם המוט עובר מצד לצד מתחת לרגליים */
        var tot = one.reduce(function (a, q) { return a + q[1] + (q[2] || 0); }, 0), h0 = (tot - 0.81) / tot, h1 = (tot - 0.25) / tot, u = ((t % 1) * 2) % 1, half = (t % 1) < 0.5 ? 1 : -1;
        var f = u < h0 ? 0 : u > h1 ? 1 : (u - h0) / (h1 - h0), z = half * (-46 + 92 * f), o = { keep: 1, fg: z > 0, back: z <= 0 }, x0 = -58;
        var P0 = [mT(v3(x0 - 118, -21, z), v3(x0 + 118, -21, z), 3.6, Object.assign({ col: GC.shaft }, o))];
        [-1, 1].forEach(function (sg) { P0.push(mBox(x0 + sg * 86 - 4, x0 + sg * 86 + 4, -42, 0, z - 21, z + 21, '#202126', o), mBox(x0 + sg * 94 - 3, x0 + sg * 94 + 3, -38, -4, z - 17, z + 17, '#2A2B31', o)); }); return P0; };
      s.ext = [[-180, -10, 0], [64, -10, 0]]; return s; }
    s = flow([[up, 0.35, 0.15], [squatH, 0.26], [air, 0.22], [plank, 0.3], [chest, 0.35, 0.12], [plank, 0.2], [air, 0.27], [squatH, 0.25], [stand({ hip: [-22, -98], torso: 30, h1: ['s', 10, 86], eb: 'D' }), 0.25],
              [stand({ hip: [0, -152], f1: [0, -27], fa1: 145, h1: ['s', 14, -86], eb: 'D' }), 0.35]], 4400);
    return s; } };
  P.hold = { he: 'נשימה', fn: function () {
    return seq([stand({ h1: HANG }), stand({ hip: [0, -127], h1: ['s', 6, 84] })], 3600); } };
  /* ---------- דצמבר 2026: תנועות שחסרו (בדיקת כל התרגילים) ---------- */
  /* ברכיים לחזה בשכיבה (שחרור לגב) וגלגול ככדור (פילאטיס) */
  P.tuck = { he: 'ברכיים לחזה', hev: { hug: 'ברכיים לחזה בשכיבה', rock: 'גלגול ככדור' }, fn: function (eq, v) {
    if (v === 'rock') {
      var R1 = { hip: [0, -12], torso: -30, f1: ['h', 40, -10], kb: 'U', fa1: 60, h1: ['h', 44, -24], eb: 'D', head: 20 };
      var R2 = { hip: [8, -40], torso: -116, f1: ['h', 4, -58], kb: 'U', fa1: 60, h1: ['h', 18, -54], eb: 'D', head: 30 };
      return seq([R1, R2], 2000); }
    var H1 = { hip: [0, -8], torso: -92, f1: ['h', 34, -42], kb: 'U', fa1: 20, h1: ['h', -4, -50], eb: 'D' };
    return seq([H1, Object.assign({}, H1, { f1: ['h', 22, -52], h1: ['h', -12, -56] })], 3600); } };
  /* ברז כיבוי: על ארבע, הברך עולה לצד בלי שהגו זז. מהצד הירך פונה אל
     הצופה ונראית קצרה (tl); מאחור רואים את הברך יוצאת הצידה — זו זווית
     הפתיחה של התרגיל. עד דצמבר 2026 הוצגה כאן בעיטה לאחור */
  P.hydrant = { he: 'ברז כיבוי', fn: function () {
    var A = quad({ f1: [-130, 0], f2: [-130, 0], kb2: 'D', fa2: 180 });
    var B = quad({ f1: [-138, -42], tl: 0.34, fa1: 180, kb: 'D', f2: [-130, 0], kb2: 'D', fa2: 180, hip: [-76, -63] });
    var s = seq([A, B], 2400); s.view0 = 'back'; return s; } };
  /* לוור מקופל / סקין דה קאט: תלייה על מוט, הזרועות ישרות, הגוף אופקי
     והברכיים צמודות לחזה. קדמי — הפנים למעלה; אחורי — הפנים למטה */
  P.lever = { he: 'לוור', hev: { front: 'פרונט לוור מקופל', back: 'בק לוור מקופל', skin: 'סקין דה קאט' }, fn: function (eq, v) {
    /* הזרועות ישרות ונעולות כל הזמן: a — הכיוון מהמוט אל הכתף (180 = הכתף ישר
       מתחת למוט, יותר = מאחוריו), g — זווית הגו. עד דצמבר 2026 המרפקים היו כפופים */
    function lv(a, g, f, fa) { var sh = add([6, -300], dir(a), 87.9), d = dir(g); return { hip: [sh[0] - d[0] * L.torso, sh[1] - d[1] * L.torso], torso: g, f1: ['h', f[0], f[1]], kb: '-', fa1: fa, h1: [6, -300], h2: [2, -302], eb: '+' }; }
    var s, FT = [-18, -50], BT = [18, 46];
    /* סקין דה קאט: מסתובבים לאחור בין הזרועות — הגו 0° → -90° (אופקי,
       פנים למעלה) → -180° (הפוך) → -285° (תלייה גרמנית) וחזרה */
    if (v === 'skin') {
      var kf = [lv(180, 0, [30, 40], 40), lv(200, -45, [14, -50], 10), lv(208, -90, [-14, -52], 0), lv(196, -135, [-46, -28], 0), lv(180, -180, [-50, 20], 0), lv(160, -230, [-24, 48], 90), lv(142, -285, [22, 50], 180)];
      s = seq(kf.concat([kf[5], kf[4], kf[3], kf[2], kf[1]]), 9000); s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; }
    /* בק לוור: הפנים לרצפה, הזרועות ישרות מאחורי הגב והאגן מתחת למוט */
    s = v === 'back' ? seq([lv(142, 90, BT, 180), lv(141, 89, BT, 180)], 3200) : seq([lv(208, -90, FT, 0), lv(209, -89, FT, 0)], 3200);
    s.props = [{ k: 'hbar', y: -300 }]; s.ground = false; return s; } };
  /* דגל אנושי מקופל, מלפנים: ידיים ישרות נעולות על עמוד, הגוף אופקי לצד, הברכיים
     מקופלות אל החזה (הירך פונה אל הצופה ונראית קצרה) */
  P.fflag = { he: 'דגל אנושי', fn: function () {
    var A = fstand({ hip: [110, -176], torso: -90, th: 0.3, f1: ['h', 44, -13], f2: ['h', 44, 13], kb: 'U', kb2: 'D', h1: [-2, -276], h2: [-2, -76], eb: 'D', eb2: 'D', fa1: 0, fa2: 180 });
    var s = seq([A, Object.assign({}, A, { hip: [110, -177.5] })], 3200); s.props = [{ k: 'wall', x: -6 }]; return front(s); } };
  /* ג׳אמפינג ג׳ק מלפנים: רגליים ויד נפתחות יחד ונסגרות */
  P.fjack = { anat: true, he: 'ג׳אמפינג ג׳ק', fn: function () {
    var A = fstand({ hip: [0, -125], f1: [12, 0], f2: [-12, 0], h1: ['s', 26, 86], h2: ['s', -26, 86] });
    var B = fstand({ hip: [0, -128], f1: [50, 0], f2: [-50, 0], h1: ['s', 50, -78], h2: ['s', -50, -78], eb: 'D', eb2: 'D' });
    var s = seq([A, B], 1000); s.cyc = true; return front(s); } };
  /* שכיבה על הצד מלפנים — היד העליונה: הרחקה (הרמה לתקרה), סיבוב חיצוני
     (המרפק צמוד לגוף, האמה עולה מהבטן), מתיחת שינה (היד התחתונה), בר זרוע */
  P.fsidearm = { he: 'שכיבה על הצד', hev: { raise: 'הרחקה בשכיבה על הצד', er: 'סיבוב חיצוני בשכיבה על הצד', sleeper: 'מתיחת שינה לכתף', armbar: 'בר זרוע' }, fn: function (eq, v) {
    var base = { hip: [0, -16], torso: -90, f1: [124, -16], f2: [124, -4], kb: 'U', kb2: 'U', h2: ['s', -40, 6], eb2: 'U', fa1: 90, fa2: 90 };
    var s;
    if (v === 'er') {
      /* המרפק נעוץ לצד הגוף והאמה מסתובבת סביבו: מהבטן (מתקצרת מולנו) אל התקרה.
         קודם הזרוע העליונה כולה התרוממה — הרחקה, לא סיבוב */
      var ps = [];
      for (var i = 0; i < 24; i++) { var r = lerp(-25, 75, 0.5 - 0.5 * Math.cos(i / 24 * Math.PI * 2)) * Math.PI / 180, k = Math.max(0.02, Math.abs(Math.sin(r)));
        ps.push(Object.assign({}, base, { h1: ['s', 46, (r > 0.01 ? -42 : 42) * k - SW], eb: r > 0.01 ? 'D' : 'U', fs1: k })); }
      s = seq(ps, 3200); s.cyc = true; s.conc0 = ps.map(function (q, i) { return i < 12; }); s.hold = 'x3'; s.xp = xDb('L');
    } else if (v === 'sleeper') {
      var SA = Object.assign({}, base, { au2: 0.12, h2: ['s', 3, -24], eb2: 'U', h1: ['s', 10, -22], eb: 'U' }), SB = Object.assign({}, SA, { fs2: 0.3, h2: ['s', 5, 10], h1: ['s', 12, 6] });
      s = seq([SA, SB], 3600);
    } else if (v === 'armbar') {
      var AA = Object.assign({}, base, { h1: ['s', 0, -111], eb: 'D' }), AB = Object.assign({}, AA, { f1: [92, -40], kb: 'U' });
      s = seq([AA, AB], 3600); s.hold = 'hand1'; if (eq === 'kb') { s.hold = 'x3'; s.xp = xKb('L'); }
    } else {
      var RA = Object.assign({}, base, { h1: ['h', 8, -21], eb: 'U' }), RB = Object.assign({}, base, { h1: ['s', 0, -107], eb: 'U' });
      s = seq([RA, RB], 2600); s.via = Object.assign({}, base, { h1: ['s', 61, -82], eb: 'U' }); s.hold = eq === 'cable' ? null : 'hand1';
    }
    return front(s); } };

  /* ==========================================================================
     גרסאות של תרגילי דחיפה, ידיים, כתפיים ואגרוף — 30.12.2026
     עד עכשיו עשרות תרגילים שונים צוירו באותה תנועה בדיוק: שכיבת סמיכה רחבה,
     יהלום וארצ׳ר; פטישים, זוטמן ולרוחב הגוף; כל 22 תרגילי השק והפאדים. כאן לכל
     אחד מהם יש התנועה שלו. VX['תבנית:גרסה'] או VX['תבנית:גרסה/ציוד'] — מה שלא
     מופיע כאן ממשיך לתבנית המקורית. הזרועות בתלת-ממד (ראו arm3).
     ========================================================================== */
  var VX = {};
  /* זרוע: v — היד ביחס לכתף [קדימה, למטה, החוצה], p — מקום קבוע, e — לאן המרפק פונה */
  function av(x, y, z, e) { return { v: [x, y, z], e: e }; }
  function ap(x, y, z, e) { return { p: [x, y, z], e: e }; }
  /* וקטור במערכת של הגו: a — לכיוון האגן, c — קדימה מהחזה, z — החוצה */
  function tf(T, a, c, z) { var d = dir(T); return [-d[0] * a - d[1] * c, -d[1] * a + d[0] * c, z]; }
  function at3(T, a, c, z, e) { return { v: tf(T, a, c, z), e: tf(T, e[0], e[1], e[2]) }; }
  /* יד על המותן / יד תלויה רפויה */
  function hipHand(T) { return at3(T, 66, 6, 1, [0, -0.6, 1]); }
  function hangA(T) { return av(4, 86, 3, [-1, 0, 0.3]); }
  function vseq(poses, dur, o) { return Object.assign(seq(poses, dur), { hold: 'x3', trk: true }, o || {}); }
  function px(o, q) { return Object.assign({}, o, q); }

  /* ---------- שכיבות סמיכה ----------
     הגוף קו ישר שמסתובב סביב כפות הרגליים: th — הזווית מהרצפה. fy = 0 — על הרצפה:
     נשענים על הבהונות, ולכן הקרסול 12 מעליה (קודם כף הרגל שקעה מתחת לקו הרצפה) */
  var PU0 = { fa1: 160, kb: 'U', eb: 'L' };
  function plk(th, fx, fy) { var r = th * Math.PI / 180; if (!fy) { r = Math.asin(Math.sin(r) - 12 / 204); fy = -12; fx -= 3; } return px(PU0, { hip: [fx + 126 * Math.cos(r), fy - 126 * Math.sin(r)], torso: 90 - th, f1: [fx, fy] }); }
  function puArm(z, e) { return ap(-10, 0, z, e || [-1, 0.1, 0.8]); }
  VX['pushup:wide'] = function () { var h = puArm(58, [-0.35, 0, 1]);
    return vseq([px(plk(23, -196, 0), { a1: h }), px(plk(4.5, -196, 0), { a1: h })], 2400, { hold: null, trk: false, noTrail: true, view0: 'front' }); };
  /* יהלום: האגודלים והאצבעות נוגעים מתחת לחזה, המרפקים נסוגים לאחור */
  VX['pushup:diamond'] = function () { var h = ap(-6, 0, 5, [-1, 0.05, 0.75]);
    return vseq([px(plk(24.6, -196, 0), { a1: h }), px(plk(6.5, -196, 0), { a1: h })], 2400, { hold: null, trk: false, noTrail: true, view0: 'front' }); };
  /* ארצ׳ר: ידיים רחבות, הגוף יורד אל יד אחת והשנייה נשארת ישרה — לסירוגין */
  VX['pushup:archer'] = function (eq) {
    if (eq === 'ball') {
      /* יד אחת ישרה הצידה על הכדור, השנייה עובדת על הרצפה */
      var b1 = ap(-8, 0, 42, [-0.8, 0, 1]), b2 = ap(-8, -46, 104, [-1, 0, 0.2]);
      var bs = vseq([px(plk(24, -196, 0), { a1: b1, a2: b2 }), px(plk(7, -196, 0), { a1: b1, a2: b2 })], 2600, { hold: null, trk: false, noTrail: true, view0: 'front' });
      bs.xp = function (s, J) { return [{ t: 'orb', c: [J.wrL[0], -22, J.wrL[2] - 3], r: 22 }]; }; return bs; }
    var h = puArm(68, [-0.4, 0, 1]), U = px(plk(20.6, -196, 0), { a1: h });
    var R1 = px(plk(5, -196, 0), { a1: h, lat: [36, 37] }), L1 = px(R1, { lat: [-36, -37] });
    return vseq([U, R1, U, L1], 4800, { hold: null, trk: false, noTrail: true, view0: 'front', conc0: [false, true, false, true] }); };
  /* שכמתית: הזרועות ישרות לגמרי. בית החזה שוקע בין השכמות ונדחף חזרה למעלה */
  VX['pushup:scap'] = function () { var A = px(plk(25, -196, 0), { h1: [-10, 0], shy: 2 });
    return Object.assign(seq([A, px(plk(23, -196, 0), { h1: [-10, 0], ah: 0.9, fs: 0.9, shy: -1, head: -6 })], 2200), { hold: null }); };
  /* ספיידרמן: בכל ירידה הברך עולה הצידה אל המרפק, לסירוגין */
  VX['pushup:spider'] = function () { var h = puArm(30, [-1, 0, 0.7]), ps = [];
    /* הירך נפתחת הצידה (מתקצרת על המסך) ואז קדימה, והשוק נגרר אחריה — הברך לא יורדת לרצפה */
    function leg(hp, u) { var tl = u < 0.5 ? lerp(1, 0.08, u * 2) : lerp(0.08, 0.62, u * 2 - 1), y = lerp(-12, -20, u), c = 62 + 63 * tl * Math.max(-1, Math.min(1, (0.5 - u) / 0.06));
      return { f: [hp[0] - Math.sqrt(Math.max(1, c * c - (hp[1] - y) * (hp[1] - y))), y], tl: tl, fa: lerp(160, 200, u) }; }
    for (var i = 0; i < 28; i++) { var u = 0.5 - 0.5 * Math.cos(i / 14 * Math.PI * 2), b = plk(lerp(24.4, 7, u), -196, 0), g = leg(b.hip, u);
      ps.push(px(b, i < 14 ? { a1: h, f1: g.f, tl: g.tl, fa1: g.fa, f2: b.f1, fa2: 160 } : { a1: h, f2: g.f, tl2: g.tl, fa2: g.fa })); }
    return vseq(ps, 5200, { hold: null, trk: false, cyc: true }); };
  /* פליומטרית: דחיפה מתפרצת, כפות הידיים עוזבות את הרצפה; עם מחיאת כף — נפגשות באוויר */
  function plyo(clap) { return function () { var e = [-1, 0.1, 0.8], h = ap(-10, 0, 32, e), U = px(plk(24, -196, 0), { a1: h }), D = px(plk(6, -196, 0), { a1: h });
    var air = clap ? ap(8, -36, 4, [-0.6, 0.2, 1]) : ap(-4, -26, 30, e);
    return vseq([D, U, px(plk(30, -196, 0), { a1: air }), U], 1900, { hold: null, trk: false, view0: clap ? 'front' : null, cyc: true, conc0: [true, true, false, false] }); }; }
  VX['pushup:plyo'] = plyo(false); VX['pushup:clap'] = plyo(true);
  /* מקופסאות: הידיים על שתי קופסאות, נופלים לרצפה ביניהן, סופגים ומזנקים חזרה */
  VX['pushup:drop'] = function () { var e = [-1, 0.1, 0.8], bx = ap(-10, -31, 54, e), fl = ap(-10, 0, 30, e), aU = plk(31, -196, 0);
    var s = vseq([px(aU, { a1: bx }), px(plk(20, -196, 0), { a1: fl }), px(plk(5.5, -196, 0), { a1: fl }), px(plk(32, -196, 0), { a1: ap(-10, -44, 46, e) })], 2600, { hold: null, trk: false, noTrail: true, view0: 'front' });
    s.xp = function () { return [54, -54].map(function (z) { return mBox(-28, 8, -23, 0, z - 14, z + 14, '#4A4E58', { back: true }); }); }; return s; };
  /* על טבעות / ברצועות: הידיים באוויר על הטבעות, מעט מעל הרצפה */
  function hung(ring) { return function () { var e = [-1, 0.1, 0.8], U = ap(-8, -26, 24, e), D = ap(-10, -26, 34, e);
    var s = vseq([px(plk(31.5, -190, 0), { a1: U }), px(plk(13.5, -190, 0), { a1: D })], 2600, { trk: false });
    s.xp = function (s, J) { var o = []; ['R', 'L'].forEach(function (k) { var w = palm3(J, k), z = w[2] > 0 ? 1 : -1;
      o.push(mCab(v3(w[0] + 14, -330, z * 26), v3(w[0], w[1] - (ring ? 15 : 8), w[2]), { w: 2.6, col: ring ? '#D8C9A8' : '#C9A24A', back: false }));
      if (ring) o.push({ t: 'ring', fg: true, c: [w[0], w[1] - 9, w[2]], r: 11 }); else o.push(mGrip(v3(w[0], w[1], w[2] - 8), v3(w[0], w[1], w[2] + 8), { fg: true }), mCab(v3(w[0], w[1] - 8, w[2]), v3(w[0], w[1], w[2] + 7), { w: 2, col: '#C9A24A' }), mCab(v3(w[0], w[1] - 8, w[2]), v3(w[0], w[1], w[2] - 7), { w: 2, col: '#C9A24A' })); }); return o; };
    return s; }; }
  VX['pushup:rings'] = hung(true); VX['pushup:/trx'] = hung(false);
  /* על קטלבלים: הידיים על הידיות, החזה יורד נמוך מהן */
  VX['pushup:kb'] = function () { var h = ap(-10, -27, 34, [-1, 0.1, 0.8]);
    var s = vseq([px(plk(31, -196, 0), { a1: h }), px(plk(11.5, -196, 0), { a1: h })], 2600, { trk: false });
    s.xp = function () { return [34, -34].map(function (z) { return { t: 'kbell', c: [-10, -27, z], fg: true }; }); }; return s; };
  /* טייגר בנד: מפלאנק על האמות לידיים ישרות וחזרה — כף היד לא זזה, המרפק יורד לרצפה */
  VX['pushup:tiger'] = function () { var h = ap(38, 0, 24, [-0.4, 1, 0.15]);
    return vseq([px(plk(21, -196, 0), { a1: h }), px(plk(12.6, -196, 0), { a1: h })], 2800, { hold: null, trk: false }); };
  /* פייק: הרגליים ישרות, האגן גבוה, והראש יורד אל הרצפה לפני כפות הידיים */
  VX['pushup:pike'] = function () { var h = ap(91, 0, 26, [-1, -0.25, 1]);
    var A = { hip: [0, -123], torso: 120, f1: [-55, -10], fa1: 145, kb: 'R', a1: h, head: -14 };
    return vseq([A, px(A, { hip: [28, -105], torso: 140, f1: [-51, -12], fa1: 160, head: 6 })], 2800, { hold: null, trk: false }); };
  /* פייק ברצועות: כפות הרגליים ברצועות, האגן נשאר למעלה והמרפקים מתכופפים */
  VX['pushup:piketrx'] = function () { var h = ap(56, 0, 26, [-1, -0.1, 1]);
    var A = { hip: [-32, -144], torso: 134, f1: [-98, -37], fa1: 160, kb: 'R', a1: h }, B = px(A, { hip: [-2, -111], torso: 144, f1: [-102, -36], head: 4 });
    return vseq([A, B], 2800, { hold: 'trxfeet', trk: false }); };
  /* פייק מהפלאנק: הזרועות והרגליים ישרות כל הזמן, רק האגן עולה (רצועות / כדור מתחת לרגליים) */
  VX['pushup:pikeup'] = function (eq) { var fy = eq === 'ball' ? -48 : -36, h = ap(-10, 0, 25, [-1, 0, 0.6]), N = 12, ps = [];
    for (var i = 0; i < N; i++) { var u = 0.5 - 0.5 * Math.cos(i / N * Math.PI * 2), T = lerp(eq === 'ball' ? 79 : 76, 147, u), hp = add([-6, -87], dir(T), -78);
      ps.push(px(PU0, { hip: hp, torso: T, f1: [hp[0] - Math.sqrt(125.6 * 125.6 - (hp[1] - fy) * (hp[1] - fy)), fy], fa1: 165, a1: h, head: 16 * u })); }
    return vseq(ps, 3400, { hold: eq === 'ball' ? 'ballfeet' : 'trxfeet', trk: false, cyc: true }); };
  /* אטומיק: כפות הרגליים ברצועות — שכיבת סמיכה, ואז שתי הברכיים אל החזה */
  VX['pushup:atomic'] = function () { var h = ap(-10, 0, 28, [-1, 0.1, 0.8]), U = px(plk(14, -196, -36), { a1: h }), D = px(plk(-3.5, -196, -36), { a1: h });
    var T = px(PU0, { hip: [-80, -74], torso: 80, f1: [-94, -36], fa1: 175, kb: 'R', a1: h });
    return vseq([U, D, U, T], 4400, { hold: 'trxfeet', trk: false }); };
  /* לחיצה ברצועה ביד אחת: הגוף ישר ונוטה קדימה, יד שנייה על המותן */
  VX['pushup:trx1'] = function () {
    function P0(th, k) { var b = plk(th, -120, 0), sh = add(b.hip, dir(b.torso), 78); return px(b, { a1: ap(sh[0] + (k ? 26 : 62), sh[1] + (k ? 26 : 60), k ? 20 : 16, [-0.6, 0.4, 1]), a2: hipHand(b.torso) }); }
    var A = P0(52, 0), B = P0(41, 1); B.a1 = ap(A.a1.p[0] - 6, A.a1.p[1] + 1, 20, [-0.6, 0.4, 1]);
    var s = vseq([A, B], 2800, {}); s.xp = function (s, J) { var w = palm3(J, 'R'); return [mCab(v3(w[0] + 26, -330, 14), v3(w[0], w[1] - 7, w[2]), { w: 2.8, col: '#C9A24A' }), mGrip(v3(w[0], w[1], w[2] - 8), v3(w[0], w[1], w[2] + 8), { fg: true })]; }; return s; };
  /* ידיים גבוה (ספסל / כדור): הגוף קו ישר גם בתחתית — קודם הברכיים התכופפו */
  function puInc(ball) { return function () { var h = { h1: [10, ball ? -49 : -54] }, s = seq([px(plk(ball ? 41.4 : 43.6, -142, 0), h), px(plk(ball ? 27.5 : 29.5, -142, 0), h)], 2400); s.flatH = true;
    s.props = ball ? [{ k: 'ball', c: [10, -24], r: 24 }] : [bench(-14, -48, 50), { k: 'legs', r: [-10, -48, 42, 48] }]; return s; }; }
  VX['pushup:incline'] = puInc(false); VX['pushup:/ball'] = puInc(true);

  /* ---------- לחיצות בשכיבה ----------
     המרפק ב-45° מהגוף והאמה אנכית מתחת למשקל; אחיזה צרה — המרפק צמוד לגוף */
  function lie(T, y) { return { hip: [40, y == null ? -58 : y], torso: T, f1: [y == null ? 104 : 100, 0], kb: 'U' }; }
  var PRB = { flat: [24, -22, [0.35, 0.9, 1]], incline: [23, -8, [0.2, 1, 0.55]], decline: [26, -27, [0.4, 0.9, 0.9]] };
  function pbenchOf(v) { return [{ k: 'pbench', v: v || 'flat' }]; }
  function dbx(s) { s.xp = xDb(); return s; }
  /* מכונת סמית׳: היד נוסעת בקו ישר על המסילה ולא בקשת סביב הכתף */
  function onRail(s) { s.kf.forEach(function (k) { var c = add(k.p.hip, dir(k.p.torso), L.torso), a = k.p.a1; k.p.a1 = ap(c[0] + a.v[0], c[1] + a.v[1], SW + a.v[2], a.e); });
    s.props.push({ k: 'rails' }); return s; }
  function prs(v, eq) {
    var k = v || 'flat', T = v === 'incline' ? -62 : v === 'decline' ? -100 : -90, q = PRB[k], b = lie(T), db = eq === 'db', zt = db ? -3 : 19, zb = db ? 25 : 20;
    /* סמית׳: המוט על מסילה אנכית — אותו מקום למעלה ולמטה */
    if (eq === 'smith') q = { flat: [17, -22, q[2]], incline: [14, -13, q[2]], decline: [18, -25, q[2]] }[k];
    var s = vseq([px(b, { a1: av(eq === 'smith' ? q[0] : 5, eq === 'smith' ? -84 : -86, zt, [0.35, 0.9, 1]) }), px(b, { a1: av(q[0], q[1], zb, q[2]) })], 2600, { props: pbenchOf(v) });
    if (db) return dbx(s); s.hold = 'plate'; return eq === 'smith' ? onRail(s) : s; }
  ['', 'incline', 'decline'].forEach(function (v) { ['bar', 'db', 'smith'].forEach(function (e) { VX['press:' + v + '/' + e] = function () { return prs(v, e); }; }); });
  /* אחיזה צרה: הידיים ברוחב הכתפיים, המרפקים נעים לאורך הגוף */
  VX['press:narrow'] = function (eq) { var b = lie(-90), db = eq === 'db', z = db ? -8 : -4, sm = eq === 'smith';
    var s = vseq([px(b, { a1: av(sm ? 26 : 8, sm ? -82 : -86, z, [0.6, 1, 0.05]), g1: [1, 0, 0] }), px(b, { a1: av(sm ? 26 : 42, -26, z, [0.6, 1, 0.05]), g1: [1, 0, 0] })], 2600, { props: pbenchOf() });
    if (db) return dbx(s); s.hold = 'plate'; return eq === 'smith' ? onRail(s) : s; };
  /* JM: המוט יורד אל הסנטר, המרפקים נדחפים קדימה — חצי לחיצה חצי צרפתי */
  VX['press:jm'] = function () { var b = lie(-90);
    return vseq([px(b, { a1: av(2, -86, -3, [1, 0, 0.1]) }), px(b, { a1: av(-7, -32, -3, [1, 0, 0.12]) })], 2600, { props: pbenchOf(), hold: 'plate' }); };
  /* טייט: המרפקים נפתחים הצידה והמשקולות יורדות אל אמצע החזה */
  VX['press:tate'] = function () { var b = lie(-90);
    return dbx(vseq([px(b, { a1: av(4, -87, -6, [0.1, 0.3, 1]), g1: [0, 0, 1] }), px(b, { a1: av(14, -28, -8, [0.05, 0.1, 1]), g1: [0, 1, 0.15] })], 2800, { props: pbenchOf(), view0: 'back' })); };
  /* נייטרלית: כפות הידיים זו מול זו. סקוויז: המשקולות לחוצות זו לזו כל הדרך */
  VX['press:neutral'] = function () { var b = lie(-90);
    return dbx(vseq([px(b, { a1: av(5, -87, -4, [0.5, 1, 0.3]), g1: [1, 0, 0] }), px(b, { a1: av(36, -24, 6, [0.5, 1, 0.3]), g1: [1, 0, 0] })], 2600, { props: pbenchOf() })); };
  VX['press:squeeze'] = function () { var b = lie(-90);
    return dbx(vseq([px(b, { a1: av(4, -86, -12, [0.4, 1, 0.8]), g1: [1, 0, 0] }), px(b, { a1: av(26, -26, -12, [0.4, 1, 0.8]), g1: [1, 0, 0] })], 2800, { props: pbenchOf(), view0: 'back' })); };
  /* יד אחת: היד השנייה מונחת על הבטן */
  VX['press:one'] = function () { var b = lie(-90), r = at3(-90, 48, 16, -12, [0, 0.2, 1]);
    var s = vseq([px(b, { a1: av(5, -87, 2, [0.35, 0.9, 1]), a2: r }), px(b, { a1: av(24, -22, 24, [0.35, 0.9, 1]), a2: r })], 2600, { props: pbenchOf(), view0: 'back' }); s.xp = xDb('R'); return s; };
  /* על הרצפה: הזרוע העליונה נעצרת ברצפה */
  VX['press:floor'] = function (eq) { var b = lie(-90, -11), db = eq === 'db', kb = eq === 'kb';
    var s = vseq([px(b, { a1: av(5, -86, db || kb ? 0 : 19, [0.6, 0.4, 1]) }), px(b, { a1: av(27, -35, db || kb ? 22 : 20, [0.6, 0.35, 1]) })], 2600, {});
    if (kb) { s.xp = xKb(); return s; } if (db) return dbx(s); s.hold = 'plate'; return s; };
  VX['press:floorn'] = function () { var b = lie(-90, -11);
    return vseq([px(b, { a1: av(8, -86, -4, [1, 0.3, 0.05]) }), px(b, { a1: av(44, -35, -4, [1, 0.3, 0.05]) })], 2600, { hold: 'plate' }); };
  /* שיפוע נמוך (15°) */
  VX['press:lowinc'] = function () { var b = lie(-75);
    var s = vseq([px(b, { a1: av(5, -86, -3, [0.35, 0.9, 1]) }), px(b, { a1: av(24, -16, 25, [0.3, 0.95, 0.8]) })], 2600, {}), B = { back: true };
    s.xp = function (s, J) { return xDb()(s, J).concat([mPad(v3(-56, -74), v3(28, -50), 11, -18, 18, B), mPad(v3(30, -48), v3(70, -48), 11, -18, 18, B), mT(v3(-40, -64), v3(-52, -3), 8, B), mT(v3(48, -46), v3(48, -3), 8, B), mT(v3(-70, -3), v3(72, -3), 7, B), mT(v3(-70, -3, -26), v3(-70, -3, 26), 7, B), mT(v3(72, -3, -26), v3(72, -3, 26), 7, B)]); }; return s; };
  /* בכבלים בשיפוע: גלגלת נמוכה מכל צד, הידיים נפגשות מעל החזה העליון */
  VX['press:incline/cable'] = function () { var b = lie(-62);
    var s = vseq([px(b, { a1: av(14, -84, -12, [0.2, 1, 0.55]) }), px(b, { a1: av(23, -8, 30, [0.2, 1, 0.7]) })], 2800, { props: pbenchOf('incline') });
    s.xp = function (s, J) { return xCable([-46, -22, 96], 'R', 'dhandle', 1)(s, J).concat(xCable([-46, -22, -96], 'L', 'dhandle', 1)(s, J)); }; return s; };
  /* זריקת כדור מהחזה: דחיפה מתפרצת, הכדור עוזב את הידיים, תופסים ומורידים */
  VX['press:throw'] = function () { var b = lie(-90, -11), up = av(10, -86, -12, [0.5, 0.8, 0.8]), dn = av(22, -26, -12, [0.5, 0.8, 0.9]);
    var s = vseq([px(b, { a1: dn }), px(b, { a1: up }), px(b, { a1: px(up, {}) })], 2300, { trk: false });
    s.xp = function (s, J) { var m = mMid(palm3(J, 'R'), palm3(J, 'L')), u = PH % 1, f = u > 0.33 && u < 0.72 ? (u - 0.33) / 0.39 : 0; return [{ t: 'orb', fg: true, c: [m[0], m[1] - 9 - 4 * 74 * f * (1 - f), 0], r: 15, col: '#3E4049' }]; }; return s; };
  /* דחיפה בכבל ביד אחת בעמידה: הגו לא מסתובב, היד השנייה על המותן */
  VX['press:stand1'] = function () { var b = stand({ torso: 8, f1: [-38, 0], f2: [26, 0], a2: hipHand(8) });
    var s = vseq([px(b, { a1: av(10, 14, 10, [-1, 0.5, 0.7]) }), px(b, { a1: av(85, 4, -8, [-0.2, 1, 0.6]) })], 2400, {}); s.xp = xCable([-120, -186, 30], 'R'); return s; };
  /* לנדמיין: קדימה ולמעלה, בקשת שהמוט מכתיב (המרחק מהציר ברצפה קבוע) */
  VX['press:stand/bar'] = function () { var b = stand({ torso: 8, f1: [24, 0], f2: [-40, 0] });
    return Object.assign(seq([px(b, { h1: ['s', 22, 26], eb: 'D' }), px(b, { torso: 11, h1: ['s', 70, -40], eb: 'D' })], 2400), { hold: 'lmine' }); };

  /* ---------- פרפר ----------
     המרפק כמעט ישר ונעול; התנועה כולה מהכתף, בקשת רחבה */
  VX['fly:/db'] = function () { var b = lie(-90);
    return dbx(vseq([px(b, { a1: av(3, -83, -12, [0.1, 0.2, 1]), g1: [1, 0, 0] }), px(b, { a1: av(8, 4, 79, [0.1, 1, 0.1]), g1: [1, 0, 0] })], 3000, { props: pbenchOf(), view0: 'back' })); };
  VX['fly:/bw'] = VX['fly:/db'];
  VX['fly:incline'] = function () { var b = lie(-62), g = tf(-62, 1, 0, 0);
    return dbx(vseq([px(b, { a1: av(10, -82, -12, [0.1, 0.2, 1]), g1: g }), px(b, { a1: av(12, 2, 79, [0.1, 1, 0.1]), g1: g })], 3000, { props: pbenchOf('incline'), view0: 'front' })); };
  /* בכבלים: הידיים נפתחות לצדדים ונסגרות מולנו. הגובה הוא ההבדל — אמצעי מול
     החזה, גבוה יורד אל הבטן, נמוך עולה אל הפנים, קרוסאובר חוצה את האמצע */
  function flyc(open, close, o) { return function () { var b = stand({ torso: 8, hip: [-2, -124], f1: [-30, 0], f2: [22, 0] });
    return vseq([px(b, px({ a1: open }, o && o.A)), px(b, px({ a1: close }, o && o.B))], 2800, { hold: 'xcable', view0: 'front', lvl: o && o.lvl }); }; }
  VX['fly:/cable'] = flyc(av(8, 8, 83, [-0.3, 1, 0.2]), av(82, 12, -18, [0, 1, 0.7]), { lvl: 'mid' });
  VX['fly:high'] = flyc(av(10, -44, 73, [-0.4, 0.5, 0.6]), av(52, 66, -17, [-0.2, 0.2, 1]));
  VX['fly:low'] = flyc(av(4, 62, 60, [-1, 0.2, 0.3]), av(78, -30, -18, [0, 1, 0.7]));
  VX['fly:cross'] = flyc(av(10, -44, 73, [-0.4, 0.5, 0.6]), av(56, 52, -34, [-0.2, 0.3, 1]), { B: { a2: av(48, 62, -34, [-0.2, 0.3, 1]) } });
  VX['fly:one'] = function () { var b = stand({ torso: 6, hip: [-2, -124], f1: [-28, 0], f2: [22, 0], a2: hipHand(6) });
    var s = vseq([px(b, { a1: av(8, 8, 83, [-0.3, 1, 0.2]) }), px(b, { a1: av(80, 10, -26, [0, 1, 0.7]) })], 2800, { view0: 'front' }); s.xp = xCable([-8, -204, 142], 'R', 'dhandle', 1); return s; };
  /* פק-דק: יושבים, הזרועות נפתחות בגובה החזה ונסגרות */
  function pec(T) { return function () { var b = { hip: [0, -62], torso: T, f1: [54, 0], kb: 'R' };
    return vseq([px(b, { a1: at3(T, 14, 10, 80, [0.6, -0.4, 0.2]) }), px(b, { a1: at3(T, T ? 2 : 14, 80, -16, [0.6, 0, 1]) })], 2800, { hold: 'handle', props: [{ k: 'seat' }], view0: 'front' }); }; }
  VX['fly:/machine'] = pec(0); VX['fly:incmach'] = pec(-22);
  VX['fly:/trx'] = function () {
    return vseq([{ hip: [70, -104], torso: 38, f1: [0, 0], kb: 'R', a1: at3(38, 10, 8, 80, [0.3, -1, 0]) }, { hip: [42, -118], torso: 22, f1: [0, 0], kb: 'R', a1: at3(22, 4, 86, -10, [0.8, 0, 0.6]) }], 2800, { hold: 'trxhands' }); };

  /* ---------- מקבילים ----------
     ליד אחורית — גו זקוף, המרפקים נסוגים לאחור; לחזה — גו נוטה קדימה, מרפקים נפתחים */
  function dipz(o) { return function () { var h1 = ap(10, DIPY, 25, o.e);
    var s = vseq([{ hip: [-2 - o.x, -176 + o.y], torso: o.T0, f1: [-58 - o.x + o.f, -96 + o.y], fa1: 170, a1: h1, kb: 'R' }, { hip: [-6 - o.x2, -136], torso: o.T1, f1: [-66 - o.x2 + o.f, -56], fa1: 170, a1: h1, kb: 'R', head: o.h || 0 }], 2600, { props: [{ k: 'dipbar', y: DIPY }], trk: false });
    if (o.w) s.xp = function (s, J) { var x = J.hc[0] + 8, y = J.hc[1] + 62; return [mCab(v3(J.hc[0] + 6, J.hc[1] - 8, 12), v3(x, y - 14, 0), { w: 2.4, col: MS.steelD }), mCab(v3(J.hc[0] + 6, J.hc[1] - 8, -12), v3(x, y - 14, 0), { w: 2.4, col: MS.steelD }), mDisc(v3(x, y), 17, 0, { fg: true, col: '#202126' })]; };
    return s; }; }
  VX['dip:/bw'] = dipz({ T0: 1, T1: 9, x: 0, y: 0, x2: 0, f: 0, e: [-1, 0, 0.25] });
  VX['dip:weight'] = dipz({ T0: 3, T1: 14, x: 0, y: 0, x2: 2, f: 0, e: [-1, 0, 0.35], w: 1 });
  VX['dip:chest'] = dipz({ T0: 24, T1: 40, x: 24, y: 5, x2: 30, f: -6, h: -12, e: [-0.7, 0, 1] });
  /* דיפס במכונה: יושבים, הגב על הכרית, הידיות בצדדים ודוחפים מטה עד יישור */
  /* מושב, משענת, בסיס ומגדל משקולות מאחור — למכונות ישיבה */
  function mSeat(s, up) { var B = { back: true }, o = mBase(-78, 62, 30, B);
    o.push(mPad(v3(-26, -50), v3(30, -50), 10, -20, 20, B), mT(v3(0, -45), v3(0, -3), 10, B), mPad(v3(-20, -62), v3(-22, -146), 10, -20, 20, B), mT(v3(-28, -100), v3(-50, -100), 7, B));
    return o.concat(mTower(-62, 0, -250, up, B)); }
  function xDipM(s, J) { var B = { back: true }, o = mBase(-78, 62, 30, B), J0 = mState(s).J0, hl = mStat(s, 'dl', function () { return mRange(s, function (J) { return J.wrR[1]; }); });
      o.push(mPad(v3(-26, -50), v3(30, -50), 10, -20, 20, B), mT(v3(0, -45), v3(0, -3), 10, B), mPad(v3(-20, -62), v3(-22, -146), 10, -20, 20, B), mT(v3(-28, -100), v3(-50, -100), 7, B));
      o = o.concat(mTower(-62, 0, -250, (J.wrR[1] - hl[0]) * 0.6, B));
      [J.wrR, J.wrL].forEach(function (w) { var z = w[2] + (w[2] > 0 ? 9 : -9); o.push(mT(v3(-46, -128, z), v3(w[0], w[1] + 2, z), 7, { back: true }), mDisc(v3(-46, -128), 6, z, { col: MS.steelD, back: true }), mGrip(v3(w[0] - 9, w[1] + 4, w[2]), v3(w[0] + 9, w[1] + 4, w[2]), { fg: true })); });
      return o; }
  VX['dip:/machine'] = function () { var b = { hip: [0, -62], torso: 2, f1: [54, 0], kb: 'R' }, e = [-1, 0, 0.3];
    var s = vseq([px(b, { a1: av(12, 36, 7, e) }), px(b, { a1: av(8, 85, 7, e) })], 2600, {});
    s.xp = xDipM; return s; };
  /* מקבילים בעזרת מכונה: הברכיים על המשטח שדוחף למעלה, והגוף עולה ויורד איתו */
  VX['dip:assist'] = function () { var h1 = ap(10, DIPY, 25, [-1, 0, 0.3]);
    var s = vseq([{ hip: [-2, -176], torso: 2, f1: [-62, -106], fa1: 185, a1: h1, kb: 'R' }, { hip: [-8, -137], torso: 10, f1: [-68, -67], fa1: 185, a1: h1, kb: 'R' }], 2600, { props: [{ k: 'dipbar', y: DIPY }], trk: false });
    s.xp = function (s, J) { var B = { back: true }, x = J.kneeR[0], y = J.kneeR[1] + 13; return mTower(-104, 0, -290, -(y + 60), B).concat([mPad(v3(x - 46, y), v3(x + 16, y), 10, -26, 26, B), mT(v3(-94, y + 8, 0), v3(x + 6, y + 8, 0), 7, B)]); }; return s; };
  /* בין קופסאות, הרגליים מורמות על קופסה מלפנים */
  VX['benchdip:feet'] = function () { var h = { h1: [-8, -50], eb: 'L', fa1: 20, kb: 'U' };
    return Object.assign(seq([px(h, { hip: [2, -60], torso: -3, f1: [126, -46] }), px(h, { hip: [6, -22], torso: 6, f1: [126, -46] })], 2600), { hold: null, props: [{ k: 'box', r: [-44, -48, 46, 48] }, { k: 'box', r: [108, -40, 44, 40] }] }); };

  /* ---------- לחיצות כתפיים ---------- */
  function sitB(T) { return { hip: [0, -62], torso: T || 0, f1: [54, 0], kb: 'R' }; }
  /* ארנולד: מתחילים עם כפות הידיים אל הפנים והמרפקים מלפנים, נפתחים ומסתובבים בזמן הלחיצה */
  VX['ohp:arnold'] = function () { var b = sitB(0);
    var A = px(b, { a1: av(24, -14, -7, [0.7, 1, 0]), g1: [0, 0, 1] }), M = px(b, { a1: av(8, -40, 26, [0.1, 1, 0.9]), g1: [0.3, 0, 1] }), T = px(b, { a1: av(2, -87, -6, [0, 0.3, 1]), g1: [0, 0, 1] });
    return dbx(vseq([A, M, T, M], 4600, { props: [{ k: 'seat' }], view0: 'front' })); };
  /* משקולת ביד אחת בעמידה: היד השנייה על המותן והגו לא נוטה */
  function one(P0, kb, up, o) { return function () { var b = P0(), H = (o && o.rest) || hipHand(0);
    var s = vseq([px(b, { a1: av(6, -34, 20, [0.25, 1, 0.45]), a2: H }), px(b, { a1: av(0, -87, -4, [0, 0.2, 1]), a2: H })], 2800, Object.assign({ view0: 'front' }, o || {})); s.xp = kb ? xKb('R', up) : xDb('R'); return s; }; }
  VX['ohp:one'] = one(function () { return stand({ f1: [0, 0] }); }, false);
  VX['ohp:bup'] = one(function () { return stand({ f1: [0, 0] }); }, true, true);
  function halfKneel() { return { hip: [-8, -64], torso: 0, f1: [-64, 0], f2: [44, 0], fa1: 125, fa2: 90, kb: 'D', kb2: 'R' }; }
  VX['ohp:kneel/db'] = one(halfKneel, false, false, { view0: null, rest: hipB(0) }); VX['ohp:kneel/kb'] = one(halfKneel, true, false, { view0: null, rest: hipB(0) });
  /* לנדמיין ביד אחת: ציר ברצפה מלפנים, צלחת ליד הקצה שביד */
  function xLm(s, J) { var pv = [236, -4, 0], w = palm3(J, 'R'), f = 13 / dist3(w, pv), c = mMid(w, pv, f); return [mT(v3(w[0] + (w[0] - pv[0]) * 0.02, w[1] + (w[1] - pv[1]) * 0.02, w[2]), pv, 4.6, { col: GC.knurl, fg: true }), mDisc(v3(c[0], c[1]), 14, c[2], { fg: true, col: '#202126' }), mDisc(v3(pv[0], pv[1] + 1), 5, 0, { col: MS.steelD })]; }
  /* לנדמיין בכריעה: יד אחת, הלחיצה קדימה ולמעלה */
  VX['ohp:kneel/lmine'] = function () { var b = px(halfKneel(), { a2: hipB(0) });
    return vseq([px(b, { a1: av(20, 0, -4, [0.3, 1, 0.3]) }), px(b, { torso: 5, a1: av(56, -66, -8, [0.2, 1, 0.4]), a2: hipB(5) })], 2600, { xp: xLm }); };
  /* לנדמיין סיבובית מתפרצת: מהירך האחורית — האגן והכתפיים מסתובבים והיד נשלחת */
  VX['ohp:lmrot'] = function () { var g = av(26, 2, -14, [0.1, 1, 0.5]);
    return vseq([{ hip: [-12, -104], torso: 10, f1: [-38, 0], f2: [34, 0], a1: av(24, 12, -10, [0, 1, 0.5]), a2: g, yaw: -34 }, { hip: [14, -121], torso: 13, f1: [-38, -9], fa1: 135, f2: [34, 0], fa2: 90, a1: av(62, -60, -14, [0.2, 1, 0.4]), a2: av(16, 24, -4, [-1, 0.6, 0.4]), yaw: 38 }], 1700, { xp: xLm }); };
  /* מאחורי הראש / בראדפורד: המוט עובר מעל הראש בין הכתפיים הקדמיות לעורף */
  VX['ohp:bneck'] = function () { var b = stand({}), e = [0.05, 1, 0.45];
    return vseq([px(b, { a1: av(-17, -10, 25, e), head: 12 }), px(b, { a1: av(-4, -82, 26, e), head: 6 })], 2600, { hold: 'plate' }); };
  VX['ohp:brad'] = function () { var b = stand({}), e = [0.15, 1, 0.45], F = px(b, { a1: av(20, -6, 25, e), head: -8 }), O = px(b, { a1: av(4, -50, 27, e), head: 2 }), K = px(b, { a1: av(-17, -10, 25, e), head: 12 });
    return vseq([F, O, K, O], 3600, { hold: 'plate' }); };
  /* אחיזה נייטרלית: כפות הידיים זו מול זו, המרפקים מעט קדימה */
  VX['ohp:neutral'] = function () { var b = sitB(0);
    return dbx(vseq([px(b, { a1: av(16, -30, 6, [0.5, 1, 0.3]), g1: [1, 0, 0] }), px(b, { a1: av(2, -87, -2, [0.3, 0.3, 1]), g1: [1, 0, 0] })], 2800, { props: [{ k: 'seat' }], view0: 'front' })); };
  /* גלישת קיר: הגב, המרפקים וגב כפות הידיים צמודים לקיר, מ-W ל-Y */
  VX['ohp:slide'] = function () { var b = stand({ hip: [0, -122], f1: [14, 0], torso: -2 });
    return vseq([px(b, { a1: av(-5, -30, 36, [0, 1, 0.6]) }), px(b, { a1: av(-5, -78, 32, [0, 0.6, 1]) })], 3200, { hold: null, view0: 'front', props: [{ k: 'wall', x: -17 }] }); };
  /* לחיצת חזה במכונה ביד אחת: הידית השנייה נשארת במקום, היד השנייה על הירך */
  VX['ohp:seated1'] = function () { var b = sitB(0), r = av(40, 65, -6, [-1, 0.4, 0.4]);
    var s = vseq([px(b, { a1: av(20, 18, 4, [-1, 0.5, 0.8]), a2: r }), px(b, { a1: av(85, 10, 0, [-0.2, 0.8, 1]), a2: r })], 2600, { hold: 'handle', props: [{ k: 'seat' }] }); s.restL = [20, 18, 4]; return s; };
  /* לחיצת חזה בכבלים בישיבה: הכבלים מגיעים מאחור, משני הצדדים */
  VX['ohp:cabseat'] = function () { var b = sitB(-4);
    var s = vseq([px(b, { a1: av(16, 14, 26, [-1, 0.4, 0.9]) }), px(b, { a1: av(83, 8, -12, [-0.1, 0.8, 1]) })], 2600, { props: [{ k: 'seat' }] });
    s.xp = function (s, J) { return xCable([-96, -190, 70], 'R')(s, J).concat(xCable([-96, -190, -70], 'L')(s, J)); }; return s; };

  /* ---------- הנפות והרחקות ---------- */
  /* כבל ביד אחת: הכבל יוצא מהצד הנגדי ועובר מול הגוף (או מאחוריו) */
  function lat1(back) { return function () { var b = stand({ a2: hipHand(0) }), x = back ? -14 : 14;
    var s = vseq([px(b, { a1: av(back ? -14 : 12, 85, -14, [-1, 0, 0.4]), g1: [1, 0, 0] }), px(b, { a1: av(6, 8, 86, [-0.4, 1, 0]), g1: [1, 0, 0] })], 2800, { view0: back ? 'back' : 'front' });
    s.xp = xCable([x, -14, -112], 'R', 'dhandle', 1); return s; }; }
  VX['fraise:/cable'] = lat1(false); VX['fraise:behind'] = lat1(true);
  /* מכונה: יושבים, המרפקים כפופים ומובילים — הכריות על צד הזרוע */
  VX['fraise:/machine'] = function () { var b = sitB(0);
    var s = vseq([px(b, { a1: av(40, 44, 8, [-1, 1, 0.2]) }), px(b, { a1: av(40, 6, 46, [-1, 0.1, 1]) })], 2800, { view0: 'front', conc0: [true, false] });
    s.xp = function (s, J) { var B = { back: true }, o = mBase(-70, 50, 30, B), l0 = mStat(s, 'fl', function () { return mRange(s, function (J) { return -J.elbR[1]; }); });
      o.push(mPad(v3(-24, -50), v3(26, -50), 10, -22, 22, B), mT(v3(0, -45), v3(0, -3), 10, B), mPad(v3(-20, -62), v3(-20, -140), 10, -18, 18, B)); o = o.concat(mTower(-60, 0, -270, (-J.elbR[1] - l0[0]) * 0.6, B));
      [[J.shR, J.elbR], [J.shL, J.elbL]].forEach(function (q) { var sg = q[0][2] > 0 ? 1 : -1, a = q[0], c = q[1], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = len3(u), n = [0, u[2] / l * sg * -1, Math.abs(u[1]) / l * sg];
        var p1 = [a[0] + u[0] * 0.55 + n[0] * 9, a[1] + u[1] * 0.55 + n[1] * 9, a[2] + u[2] * 0.55 + n[2] * 9], p2 = [c[0] + n[0] * 9, c[1] + n[1] * 9, c[2] + n[2] * 9];
        o.push(mT(p1, p2, 9, { col: MS.pad, fg: true }), mT(v3(-24, a[1] - 2, a[2] * 0.6), v3(-24, p2[1], p2[2]), 6, B), mT(v3(-24, p2[1], p2[2]), p2, 5, B), mDisc(v3(-24, a[1] - 2), 6, a[2] * 0.6, { back: true, col: MS.steelD })); });
      return o; }; return s; };
  VX['fraise:/kb'] = function () { var b = stand({}); var s = vseq([px(b, { a1: av(6, 85, 5, [-1, 0, 0.4]) }), px(b, { a1: av(8, 4, 86, [-0.4, 1, 0]) })], 2800, { view0: 'front' }); s.xp = xKb(); return s; };
  /* סקאפשן: במישור השכמה — 30° לפני קו הכתפיים, האגודלים למעלה */
  VX['raise:scap'] = function () { var b = stand({});
    return dbx(vseq([px(b, { a1: av(8, 85, 8, [-1, 0, 0.4]), g1: [1, 0, 0] }), px(b, { a1: av(44, -8, 74, [-0.4, 1, -0.1]), g1: [-0.1, -1, 0] })], 2800, { view0: 'front' })); };
  /* הנפה קדמית עם פלטה: שתי הידיים בצדי הצלחת, עד גובה העיניים */
  VX['raise:front/other'] = function () { var b = stand({});
    var s = vseq([px(b, { a1: av(20, 78, -7, [-1, 0.2, 0.7]) }), px(b, { a1: av(82, -12, -7, [0, 1, 0.7]) })], 2800, {});
    s.xp = function (s, J) { var m = mMid(palm3(J, 'R'), palm3(J, 'L')); return [-3, 3].map(function (z) { return mDisc(v3(m[0], m[1]), 19, z, { fg: true, col: '#202126' }); }).concat([{ t: 'ring', fg: true, c: [m[0], m[1], 4], r: 15, col: '#4A4A52' }]); }; return s; };

  /* ---------- כתף אחורית ----------
     הזרועות כמעט ישרות ונפתחות לצדדים כמו כנפיים. קודם צוירה כאן חתירה: המרפק
     התכופף והיד הגיעה אל החזה */
  function rev(T) { return { A: at3(T, 4 + 78 * Math.cos(T * Math.PI / 180) * 0, 84, -8, [0.4, 0, 1]), B: at3(T, 6, 14, 83, [0.3, -1, 0.1]) }; }
  VX['reardelt:/db'] = function () { var b = stand({ hip: [-52, -108], torso: 72, head: -10 }), g = [1, 0, 0];
    return dbx(vseq([px(b, { a1: av(6, 85, -8, [-0.2, 0, 1]), g1: g }), px(b, { a1: at3(72, 4, 16, 83, [0.3, -1, 0.1]), g1: g })], 2800, { view0: 'front' })); };
  VX['reardelt:/bw'] = VX['reardelt:/db'];
  /* שכיבה על הבטן על ספסל משופע: הגוף קו ישר מהבהונות לכתפיים, והכרית מתחת לחזה
     ולבטן — גם מלפנים רואים אותה (קודם מלפנים זה נראה כמו הרמה בעמידה) */
  function prone(o) { return px({ hip: [-34, -96], torso: 50, f1: [-124, -11], fa1: 142, kb: 'R', head: -6 }, o); }
  function xProne() { var d = dir(50), n = [-d[1], d[0]], B = { back: true }; function q(a, c) { return v3(-34 + d[0] * a + n[0] * c, -96 + d[1] * a + n[1] * c); }
    return [mPad(q(-6, 21), q(66, 21), 11, -15, 15, { col: '#454B59' }), mT(q(30, 24), v3(26, -3), 9, B), mT(v3(-44, -3), v3(64, -3), 7, B), mT(v3(-44, -3, -24), v3(-44, -3, 24), 7, B), mT(v3(64, -3, -24), v3(64, -3, 24), 7, B)]; }
  VX['reardelt:chest'] = function () { var g = [1, -0.4, 0];
    return vseq([prone({ a1: av(4, 86, -8, [-0.2, 0, 1]), g1: g }), prone({ a1: at3(50, 4, 18, 82, [0.3, -1, 0.1]), g1: g })], 2800, { view0: 'front', xp: function (s, J) { return xProne().concat(xDb()(s, J)); } }); };
  /* מכונה: יושבים מול הכרית, הידיות מלפנים ונפתחים לאחור בגובה הכתף */
  VX['reardelt:/machine'] = function () { var b = sitB(6);
    var s = vseq([px(b, { a1: av(84, 14, -6, [0, 0.4, 1]) }), px(b, { a1: av(-2, 12, 84, [-1, 0.5, 0.1]) })], 2800, { view0: 'back' });
    s.xp = function (s, J) { var B = { back: true }, o = mBase(-40, 118, 30, B), sx = J.sc[0], py = J.sc[1] - 50, l0 = mStat(s, 'rl', function () { return mRange(s, function (J) { return J.wrR[2]; }); });
      o.push(mPad(v3(-24, -50), v3(26, -50), 10, -20, 20, B), mT(v3(0, -45), v3(0, -3), 10, B), mPad(v3(sx + 18, -72), v3(sx + 22, -140), 10, -14, 14, B), mT(v3(sx + 26, -100), v3(100, -100), 7, B)); o = o.concat(mTower(112, 0, -290, (J.wrR[2] - l0[0]) * 0.35, B));
      o.push(mT(v3(100, py, 0), v3(sx, py, 0), 8, B)); [J.wrR, J.wrL].forEach(function (w) { o.push(mT(v3(sx, py, 0), v3(w[0], py, w[2]), 6, B), mT(v3(w[0], py, w[2]), v3(w[0], w[1] - 11, w[2]), 6, B), mGrip(v3(w[0], w[1] - 12, w[2]), v3(w[0], w[1] + 9, w[2]), { fg: true })); });
      return o; }; return s; };
  /* כבלים מוצלבים: כל יד מחזיקה את הכבל של הצד הנגדי, ונפתחים לצדדים */
  VX['reardelt:/cable'] = function () { var b = stand({ torso: 2 });
    var s = vseq([px(b, { a1: av(74, 4, -44, [0, 1, 0.6]), a2: av(80, 14, -38, [0, 1, 0.6]) }), px(b, { a1: av(2, 4, 86, [-1, 0.6, 0.1]) })], 2800, { view0: 'back' });
    s.xp = function (s, J) { var y = J.sc[1] + 4; return xCable([64, -210, -138], 'R', 'dhandle', 1)(s, J).concat(xCable([64, -210, 138], 'L', 'dhandle', 1)(s, J)); }; return s; };
  VX['reardelt:one'] = function () { var b = stand({ torso: 2, a2: hipHand(2) });
    var s = vseq([px(b, { a1: av(70, 6, -50, [0, 1, 0.6]) }), px(b, { a1: av(0, 4, 86, [-1, 0.6, 0.1]) })], 2800, { view0: 'back' }); s.xp = xCable([50, -206, -138], 'R', 'dhandle', 1); return s; };
  /* הנפת Y: הזרועות הישרות עולות באלכסון מעל הראש, האגודלים למעלה */
  VX['reardelt:y'] = function () { var b = stand({ hip: [-52, -108], torso: 66, head: -8 });
    return dbx(vseq([px(b, { a1: av(6, 86, -6, [-0.2, 0, 1]), g1: [1, 0, 0] }), px(b, { a1: at3(66, -70, 6, 50, [0, -1, 0.6]), g1: tf(66, 0, 1, 0) })], 2800, { view0: 'front' })); };
  VX['reardelt:ytrx'] = function () { function P0(ph, a) { var r = ph * Math.PI / 180, h = [-126 * Math.sin(r), -126 * Math.cos(r)]; return { hip: h, torso: -ph, f1: [0, 0], kb: 'R', fa1: 80, a1: a }; }
    return vseq([P0(33, av(72, -48, -8, [0, 1, 0.5])), P0(18, av(24, -73, 41, [0, 1, 0.4]))], 2800, { hold: 'trxhands' }); };
  /* שראגס: מאחור, הידיים ברוחב הכתפיים, רק הכתפיים עולות. קודם הידיים צוירו צמודות
     באמצע והמוט עבר מאחורי הירכיים */
  function shr(o) { return function () { var a = av(o.x, 84, o.z, [-1, 0, 0.3]), b = { a1: a, g1: [1, 0, 0] };
    return Object.assign(vseq([stand(b), stand(px(b, { shy: 13 }))], 2000, { view0: 'back', trk: false }), o.s()); }; }
  VX['shrug:/bar'] = shr({ x: 15, z: 5, s: function () { return { hold: 'plate' }; } });
  VX['shrug:/smith'] = shr({ x: 15, z: 5, s: function () { return { hold: 'plate', props: [{ k: 'rails' }] }; } });
  VX['shrug:/db'] = shr({ x: 4, z: 9, s: function () { return { xp: xDb() }; } });
  /* שראגס איזומטרי: הכתפיים מורמות ונשארות למעלה */
  VX['shrug:iso'] = function () { var A = fstand({ f1: [16, 0], f2: [-16, 0], shy: 12, h1: ['s', 30, 86], h2: ['s', -30, 86] }); var s = front(seq([A, px(A, { shy: 13.5 })], 3600)); s.back = true; s.hold = null; return s; };
  /* הרחקה בשיפוע: נשענים עם הצד על ספסל משופע — היד העליונה עולה מהירך עד מעל קו
     הכתף. (קודם: שכיבה מלאה על הרצפה) */
  function inclRaise() { var b = { hip: [0, -66], torso: -46, f1: [106, -2], f2: [98, -2], fa1: 90, fa2: 90, kb: 'U', kb2: 'U', h2: ['s', -30, 34], eb2: 'D' };
    var s = front(seq([px(b, { h1: ['s', 89, 24], eb: 'U' }), px(b, { h1: ['s', 63, -86], eb: 'U' })], 2800)); s.hold = 'hand1'; s.via = px(b, { h1: ['s', 98, -36], eb: 'U' });
    s.xp = function () { var B = { back: true }, P = MS.pad; function q(x, y) { return v3(0, y, -x); }
      return [mT(q(8, -34), q(-78, -118), 12, { col: P, back: true }), mT(q(0, -40), q(40, -40), 10, { col: P, back: true }), mT(q(20, -36), q(20, -3), 6, B), mT(q(-52, -88), q(-66, -3), 6, B), mT(q(-80, -3), q(44, -3), 6, B)]; };
    return s; }
  /* סיבוב חיצוני ב-90°: המרפק בגובה הכתף, האמה עולה מקדימה אל למעלה */
  VX['fextrot:up90'] = function () { var b = stand({ a2: hipB(0) }), e = [0, 0.02, 1];
    var s = vseq([px(b, { a1: av(42, 5, 46, e) }), px(b, { a1: av(-3, -41, 46, e) })], 2800); s.xp = function (s, J) { return [{ t: 'cable', fg: true, dash: true, a: [118, J.shR[1] + 34, 66], b: J.wrR, w: 3, col: BAND }, mDisc(v3(118, J.shR[1] + 34), 4, 66, { col: MS.steelD })]; }; return s; };

  /* יד מנוחה על המותן כשמסתכלים מהצד: המרפק בולט מאחורי הגב, כדי שיראו שרק יד אחת עובדת */
  function hipB(T) { return at3(T, 62, 8, 3, [0.1, -1, 0.35]); }
  /* ---------- כפיפות מרפק ----------
     A למטה, B למעלה. g — ציר הידית: לרוחב הגוף (סופינציה / פרונציה), או קדימה (פטיש) */
  var GZ = [0, 0, 1], CU = { A: av(5, 86, 2, [-1, 0.6, 0.12]), B: av(27, 16, 0, [-0.7, 1, 0.1]), H0: [1, 0, 0], H1: [-0.76, -0.65, 0] };
  function curlP(g0, g1, up) { return [stand({ a1: CU.A, g1: g0 }), stand({ a1: up || CU.B, g1: g1 })]; }
  VX['curl:/db'] = function () { return dbx(vseq(curlP(CU.H0, GZ), 2400)); };
  VX['curl:hammer'] = function () { return dbx(vseq(curlP(CU.H0, CU.H1), 2400)); };
  VX['curl:/kb'] = function () { var s = vseq(curlP(), 2400); s.xp = xKb(); return s; };
  /* הפוכה: כף היד למטה לאורך כל התנועה, טווח קצר יותר בעלייה */
  VX['curl:rev'] = function () { return dbx(vseq([stand({ a1: av(7, 86, 2, [-1, 0.6, 0.2]), g1: GZ }), stand({ a1: av(37, 24, 1, [-0.7, 1, 0.25]), g1: GZ })], 2400)); };
  /* זוטמן: עולים עם כף היד למעלה, מסובבים בשיא, ויורדים עם כף היד למטה */
  function zott(P0) { return function () { function q(a, g) { return P0(a, g); }
    var s = vseq([q('A', [0.35, 0, 1]), q('B', GZ), q('B', CU.H1), q('B', [-0.76, -0.65, -1]), q('A', [0.35, 0, -1]), q('A', CU.H0)], 6000); return dbx(s); }; }
  VX['curl:zott'] = zott(function (k, g) { return stand({ a1: CU[k], g1: g }); });
  /* לרוחב הגוף: יד אחת בכל פעם, המשקולת עולה מול החזה אל הכתף הנגדית */
  VX['curl:cross'] = function () { var X = av(34, 8, -30, [-0.5, 1, 0.5]), D = CU.A, h = [-0.3, -0.7, 0.75], b = stand({ a1: D, g1: CU.H0 });
    return dbx(vseq([b, px(b, { a1: X, a2: D, g1: h, g2: CU.H0 }), b, px(b, { a1: D, a2: X, g1: CU.H0, g2: h })], 4400, { view0: 'front', conc0: [true, false, true, false] })); };
  /* איזומטרית: המרפק ב-90° והאמה מקבילה לרצפה — מחזיקים */
  VX['curl:iso'] = function () { var a = stand({ a1: av(42, 46, 1, [-1, 1, 0.1]), g1: GZ });
    return dbx(vseq([a, px(a, { a1: av(42, 44.5, 1, [-1, 1, 0.1]) })], 3600, { trk: false })); };
  /* מוט: רחבה — הידיים מחוץ לכתפיים; צרה — קרובות זו לזו. המרפקים בצדי הגוף */
  function cbar(z, ez) { return function () { return vseq([stand({ a1: av(8, z > 20 ? 80 : 84, z - 21, [-1, 0.6, ez]) }), stand({ a1: av(30, 18, z - 21, [-0.7, 1, ez]) })], 2400, { hold: 'plate', view0: 'front' }); }; }
  VX['curl:wide'] = cbar(48, 0.1); VX['curl:narrow'] = cbar(8, 0.55);
  /* 21: חצי תחתון, חצי עליון, ואז טווח מלא */
  VX['curl:s21'] = function () { var A = { h1: ['s', 6, 86] }, M = { h1: ['s', 45, 44], eb: 'D' }, T = { h1: ['s', 26, 18], eb: 'D' };
    return Object.assign(seq([A, M, A, M, T, M, T, A, T].map(function (q) { return stand(q); }), 9000), { hold: 'plate' }); };
  /* דראג: המוט נגרר צמוד לגוף והמרפקים נסוגים לאחור */
  VX['curl:drag'] = function () { return vseq([stand({ a1: av(11, 85, 1, [-1, 0.2, 0.15]) }), stand({ a1: av(17, 38, 1, [-1, 0.25, 0.2]) })], 2400, { hold: 'plate' }); };
  /* בייסיאן: הגב לכבל והזרוע נמתחת מאחורי הגוף */
  VX['curl:bayes'] = function () { var b = stand({ torso: 5, hip: [2, -123.5], f1: [-26, 0], f2: [30, 0], a2: hipB(5) });
    var s = vseq([px(b, { a1: av(-38, 77, 6, [-0.6, 1, 0.1]) }), px(b, { a1: av(6, 12, 2, [-1, 0.7, 0.1]) })], 2600); s.xp = xCable([-126, -12, 24], 'R'); return s; };
  /* כבל ביד אחת: הכבל מלפנים, היד השנייה על המותן */
  VX['curl:one'] = function () { var b = stand({ a2: hipB(0) });
    var s = vseq([px(b, { a1: CU.A }), px(b, { a1: CU.B })], 2400); s.xp = xCable([66, -12, 21], 'R'); return s; };
  /* מגבת סביב ידית הדלת: נשענים לאחור והמרפקים מושכים את הגוף אל הדלת */
  VX['curl:towel'] = function () { function P0(ph, a) { var r = ph * Math.PI / 180, h = [-126 * Math.sin(r), -126 * Math.cos(r)]; return { hip: h, torso: -ph, f1: [0, 0], kb: 'R', a1: a }; }
    var s = vseq([P0(31, av(73, 48, -12, [-0.4, 1, 0.2])), P0(12, av(30, 38, -12, [-0.6, 1, 0.2]))], 2600);
    s.xp = function (s, J) { var B = { back: true }, o = [mBox(46, 54, -262, 0, -44, 44, '#5A4636', B), mBox(44, 56, -268, -260, -50, 50, '#3F3227', B), mGrip(v3(40, -102, -8), v3(40, -102, 8), { fg: true }), mT(v3(46, -102, 0), v3(38, -102, 0), 5, {})];
      ['R', 'L'].forEach(function (k) { o.push(mCab(v3(40, -101, 0), palm3(J, k), { w: 6, col: '#E3DCCB', fg: true })); }); return o; }; return s; };
  /* בשיפוע: הזרועות תלויות מאחורי הגוף */
  function inc(k, g, kb) { var b = { hip: [40, -58], torso: -55, f1: [104, 0], kb: 'U' }; return px(b, { a1: k === 'A' ? (kb ? av(16, 78, 2, [-1, 0.6, 0.1]) : av(0, 87, 2, [-1, 0.6, 0.1])) : av(30, 17, 0, [-0.7, 1, 0.1]), g1: g }); }
  function incl(g0, g1, kb) { return function () { var s = vseq([inc('A', g0, kb), inc('B', g1, kb)], 2600, { props: pbenchOf('incline') }); s.xp = kb ? xKb() : xDb(); return s; }; }
  VX['curl:incline/db'] = incl(CU.H0, GZ); VX['curl:incline/kb'] = incl(GZ, GZ, true); VX['curl:inchammer'] = incl(CU.H0, CU.H1);
  /* פטיש בישיבה: אותה אחיזה כמו בעמידה, על ספסל */
  VX['curl:seatham'] = function () { var b = { hip: [0, -62], torso: 0, f1: [58, 0], f2: [50, 0], kb: 'R', kb2: 'R' };
    return dbx(vseq([px(b, { a1: CU.A, g1: CU.H0 }), px(b, { a1: CU.B, g1: CU.H1 })], 2400, { props: [bench(-50, -58, 80), { k: 'legs', r: [-46, -58, 72, 58] }] })); };
  VX['curl:inczott'] = function () { var s = zott(inc)(); s.props = pbenchOf('incline'); return s; };
  /* סקוט ביד אחת: היד השנייה על הירך */
  function pr1(k, r) { var b = { hip: [0, -62], torso: 10, f1: [58, 0], kb: 'R' }; return px(b, { a1: k ? av(28, -12, -3, [0.7, 1, 0]) : av(66, 57, -3, [-0.5, 1, 0]), a2: av(34, 64, -6, [-1, 0.3, 0.6]), g1: GZ }); }
  VX['curl:preacher1'] = function (eq) { var s = vseq([pr1(0), pr1(1)], 2600, { props: [{ k: 'seat', low: true }, { k: 'preacher' }] }); if (eq === 'machine') s.hold = 'handle'; else s.xp = xDb('R'); return s; };
  VX['curl:preacher/bench'] = function () { return P.curl.fn0('bar', 'preacher'); };

  /* ---------- פשיטות מרפק ---------- */
  VX['pushdown:one'] = function () { var b = stand({ torso: 6, a2: hipB(6) });
    var s = vseq([px(b, { a1: av(30, 20, -2, [-0.6, 1, 0.1]) }), px(b, { a1: av(10, 86, 2, [-1, 0.4, 0.1]) })], 2400); s.xp = xCable([50, -318, 18], 'R'); return s; };
  /* לרוחב הגוף: הכבל מהצד הנגדי, האמה נפתחת מהכתף הנגדית אל הירך של אותו צד */
  VX['pushdown:cross'] = function () { var b = stand({ a2: hipHand(0) });
    var s = vseq([px(b, { a1: av(24, 8, -26, [0, 1, 0.6]) }), px(b, { a1: av(16, 78, 34, [0, 1, 0.5]) })], 2600, { view0: 'front' }); s.xp = xCable([26, -252, -112], 'R', 'dhandle', 1); return s; };
  /* במכונה: יושבים, הזרועות על כרית משופעת, האמות נפשטות קדימה ומטה */
  VX['pushdown:pad'] = function () { var s = P.curl.fn0('machine', 'preacher'); s.kf.reverse(); s.kf.forEach(function (k, i) { k.t = i / 2; }); return s; };
  /* במכונה בישיבה: גב צמוד, המרפקים ליד הגוף ורק האמה יורדת */
  VX['pushdown:seated'] = function () { var b = { hip: [0, -62], torso: 2, f1: [54, 0], kb: 'R' };
    var s = vseq([px(b, { a1: av(36, 16, 6, [-0.7, 1, 0.15]) }), px(b, { a1: av(20, 82, 6, [-1, 0.3, 0.15]) })], 2600, {}); s.xp = xDipM; return s; };
  /* מעל הראש ביד אחת: המרפק ליד הראש, היד השנייה על המותן */
  VX['ohext:one'] = function () { var b = stand({ a2: hipHand(0) });
    var s = vseq([px(b, { a1: av(-26, -20, -10, [0.4, -1, 0.15]), g1: GZ }), px(b, { a1: av(-2, -87, -2, [0.6, -0.4, 0.3]), g1: GZ })], 2600, { view0: 'back' }); s.xp = xDb('R'); return s; };
  VX['ohext:/db'] = function () { var s = P.ohext.fn0('db'); s.hold = 'onedb'; return s; };
  VX['ohext:/kb'] = function () { var s = P.ohext.fn0('db'); s.hold = 'kb'; return s; };

  /* ---------- תיקוני תנועה: תרגילים שצוירו בתנועה אחרת ---------- */
  /* דגימה רציפה של מסלול: f(u), u מ-0 ל-1 וחזרה — לסיבוב סביב המרפק, שבו היד עוברת בקשת */
  function wave(f, n, dur, o) { var ps = [], c = []; for (var i = 0; i < n; i++) { ps.push(f(0.5 - 0.5 * Math.cos(i / n * Math.PI * 2))); c.push(i < n / 2); } return vseq(ps, dur, Object.assign({ cyc: true, trk: false, conc0: c }, o || {})); }
  /* כפיפה מרוכזת: המרפק נעוץ בפנים הירך ולא זז, רק האמה עולה אל הכתף. (קודם
     הזרוע כולה התרוממה לאחור — חתירה) */
  function conCurl(xp) { return function () { var b = { hip: [0, -62], torso: 42, f1: [60, 0], f2: [46, 0], kb: 'R', kb2: 'R', a2: av(10, 50, -4, [-1, -0.1, 0.5]), g1: GZ }, e = [-0.1, 1, 0.02];
    var s = vseq([px(b, { a1: av(-1, 86, -6, e) }), px(b, { a1: av(24, 15, -6, e) })], 2400, { props: [bench(-60, -58, 76), { k: 'legs', r: [-56, -58, 68, 58] }] }); s.xp = xp(); return s; }; }
  VX['curl:conc/db'] = conCurl(function () { return xDb('R'); }); VX['curl:conc/cable'] = conCurl(function () { return xCable([104, -12, 15], 'R'); });
  /* עכביש: החזה על כרית משופעת והרגליים מאחור, הזרועות תלויות מול הכרית ורק האמה עולה.
     (קודם הברכיים עברו דרך הכרית, והיא כמעט לא נראתה) */
  VX['curl:spider'] = function (eq) {
    var s = vseq([prone({ a1: av(5, 86, 0, [-1, 0.3, 0.1]) }), prone({ a1: av(35, 21, 0, [0.2, 1, 0.1]) })], 2400, {});
    if (eq === 'bar') s.hold = 'plate'; s.xp = function (s, J) { return eq === 'bar' ? xProne() : xProne().concat(xDb()(s, J)); }; return s; };
  /* "הרחקה" שהוקלדה בלי פירוט: זרועות ישרות עד גובה הכתף (קודם המרפק התכופף כמו בכפיפה) */
  VX['raise:/db'] = VX['raise:/bw'] = VX['raise:scap'];
  /* סיבוב כתף: המרפק צמוד לגוף ב-90°, רק האמה נעה. חיצוני — מהבטן החוצה, הכבל מהצד הנגדי.
     פנימי — מבחוץ אל הבטן, הכבל מהצד של היד העובדת. (קודם שניהם צוירו באותו כיוון) */
  function rot(inn) { return function (eq) { var b = stand({ a2: hipHand(0) }), sg = inn ? 1 : -1, y = -158;
    var s = wave(function (u) { var r = lerp(-52, 48, inn ? 1 - u : u) * Math.PI / 180; return px(b, { a1: av(42 * Math.cos(r), 46, 42 * Math.sin(r) + 2, [0, 1, 0.03]) }); }, 16, 3000, { view0: 'front' });
    s.xp = eq === 'cable' ? xCable([24, y, sg * 132], 'R', 'dhandle', 1) : function (s, J) { return [{ t: 'cable', fg: true, dash: true, a: [24, y, sg * 118], b: J.wrR, w: 3, col: BAND }, mT(v3(24, 0, sg * 121), v3(24, -260, sg * 121), 6, { back: true, ghost: true })]; }; return s; }; }
  VX['fextrot:'] = rot(false); VX['fextrot:in'] = rot(true);
  ['cable', 'band'].forEach(function (e) { VX['fextrot:/' + e] = VX['fextrot:']; });
  /* סיבוב קובני, שתי הידיים: מרפקים עולים לגובה הכתף, ואז האמות מסתובבות מלמטה למעלה */
  VX['fcuban:/db'] = function () { var b = stand({ g1: GZ });
    return dbx(wave(function (u) { if (u < 0.42) { var k = smooth(u / 0.42); return px(b, { a1: { v: lerp3([6, 85, 5], [2, 42, 46], k), e: [-0.4 * (1 - k), -0.25 * k, 1] } }); }
      var r = lerp(-88, 88, (u - 0.42) / 0.58) * Math.PI / 180; return px(b, { a1: av(42 * Math.cos(r), -42 * Math.sin(r), 46, [0, -0.02, 1]) }); }, 28, 5200, { view0: 'front' })); };
  /* פרפר בכבלים בשכיבה: כמו פרפר על ספסל, הכבלים מגיעים מלמטה משני הצדדים */
  VX['fly:lying/cable'] = function () { var b = lie(-90);
    var s = vseq([px(b, { a1: av(3, -83, -12, [0.1, 0.2, 1]) }), px(b, { a1: av(8, 4, 79, [0.1, 1, 0.1]) })], 3000, { props: pbenchOf(), view0: 'back' });
    s.xp = function (s, J) { return xCable([-34, -14, 146], 'R', 'dhandle', 1)(s, J).concat(xCable([-34, -14, -146], 'L', 'dhandle', 1)(s, J)); }; return s; };
  /* אפרייט רואו בכבל: המרפקים מובילים החוצה ולמעלה, הידיים צמודות לגוף */
  VX['uprow:/cable'] = function () { var b = stand({});
    var s = vseq([px(b, { a1: av(17, 80, -11, [-0.3, 0, 1]) }), px(b, { a1: av(17, 12, -11, [0, -0.3, 1]) })], 2600, { view0: 'front' }); s.xp = xCable([26, -12, 0], 'M', 'straight'); return s; };
  /* סבנד: לוחצים את הצלחת בין כפות הידיים ושולחים אותה קדימה */
  VX['press:stand/machine'] = VX['press:stand/other'] = function () { var b = stand({ torso: 4, f1: [24, 0], f2: [-40, 0], hip: [0, -122] });
    var s = vseq([px(b, { a1: av(24, 16, -15, [-0.5, 0.8, 0.9]) }), px(b, { a1: av(83, 8, -15, [0, 1, 0.8]) })], 2600, {});
    s.xp = function (s, J) { var m = mMid(palm3(J, 'R'), palm3(J, 'L')); return [mDisc(v3(m[0] + 4, m[1]), 16, 0, { fg: true, col: '#202126' }), { t: 'ring', fg: true, c: [m[0] + 4, m[1], 1], r: 12, col: '#4A4A52' }]; }; return s; };
  /* לחיצות כתפיים בקטלבל: יד אחת (כך בספרייה — "לכל צד"), הקטלבל נשען על האמה בהתחלה */
  VX['ohp:db/kb'] = one(function () { return sitB(0); }, true, null, { rest: av(36, 65, -6, [-1, 0.2, 0.3]), props: [{ k: 'seat' }] }); VX['ohp:dbstand/kb'] = one(function () { return stand({}); }, true);
  /* לנדמיין בעמידה: יד אחת (בספרייה "לכל צד"), רגל אחורית בצד הלוחץ. שתי ידיים — "לחיצת חזה בלנדמיין" */
  VX['ohp:/lmine'] = function () { var b = stand({ hip: [2, -121], torso: 6, f1: [-32, 0], f2: [36, 0], a2: hipB(6) });
    return vseq([px(b, { a1: av(20, 0, -4, [0.3, 1, 0.3]) }), px(b, { torso: 11, a1: av(56, -66, -8, [0.2, 1, 0.4]), a2: hipB(11) })], 2600, { xp: xLm }); };
  /* מכונות לחיצה בשיפוע: זרועות מכונה עם ציר מאחורי הראש, והידיות נעות איתן */
  function lev(v, T, top, dn, pv) { return function () { var b = lie(T);
    var s = vseq([px(b, { a1: top }), px(b, { a1: dn })], 2600, { props: pbenchOf(v) });
    s.xp = function (s, J) { var B = { back: true }, o = mTower(pv[0] - 18, 0, -250, (J.sc[1] + 90 - J.wrR[1]) * 0.6, B); o.push(mDisc(v3(pv[0], pv[1]), 9, 0, { back: true, col: MS.steelD }));
      [J.wrR, J.wrL].forEach(function (w) { var z = w[2] + (w[2] > 0 ? 12 : -12); o.push(mT(v3(pv[0], pv[1], z), v3(w[0], w[1], z), 7, B), mGrip(v3(w[0], w[1] - 2, w[2] - 9), v3(w[0], w[1] - 2, w[2] + 9), { fg: true })); });
      return o; }; return s; }; }
  VX['press:incline/machine'] = lev('incline', -62, av(5, -86, 4, [0.35, 0.9, 1]), av(23, -13, 22, [0.35, 0.9, 1]), [-97, -124]);
  VX['press:decline/machine'] = lev('decline', -100, av(5, -86, 4, [0.35, 0.9, 1]), av(27, -14, 22, [0.35, 0.9, 1]), [-106, -74]);
  /* פולאובר במכונה: הזרועות על מסגרת שמסתובבת סביב הכתף */
  VX['pullover:/machine'] = function () { var s = P.pullover.fn0('machine'); s.hold = 'x3';
    s.xp = function (s, J) { var B = { back: true }, o = mSeat(s, (J.wrR[1] + 330) * 0.35), w = palm3(J, 'R');
      [36, -36].forEach(function (z) { o.push(mDisc(v3(J.sc[0], J.sc[1]), 8, z, { back: z < 0, fg: z > 0, col: MS.steelD }), mT(v3(J.sc[0], J.sc[1], z), v3(w[0], w[1], z), 6, z > 0 ? { fg: true } : B)); });
      o.push(mT(v3(w[0], w[1], -36), v3(w[0], w[1], 36), 6, { fg: true })); return o; }; return s; };
  ['', 'incline', 'decline'].forEach(function (v) { VX['press:' + v + '/bw'] = VX['press:' + v + '/db']; });

  /* ---------- אגרוף ----------
     עמידה רגילה: רגל ויד שמאל מלפנים (הרחוקות מהמצלמה), ימין מאחור. הכוח מהרגל
     והאגן: האגן נע קדימה, הכתפיים מסתובבות (yaw), והעקב האחורי מתרומם. היד שלא
     מכה נשארת בשמירה ליד הסנטר, וכל מכה חוזרת לשמירה */
  var BG1 = av(25, -3, -8, [0.2, 1, 0.15]), BG2 = av(31, -2, -8, [0.2, 1, 0.15]);
  var BX0 = { hip: [0, -115], torso: 7, yaw: -20, f1: [-38, -2], fa1: 98, f2: [32, 0], fa2: 90, a1: BG1, a2: BG2, kb: 'R', kb2: 'R' };
  function bx(o) { return px(BX0, o); }
  function heel(o) { return px(o, { f1: [-36, -10], fa1: 130 }); }
  /* צעד קטן פנימה: שתי הרגליים והאגן יחד — להוק ולאפרקוט צריך להתקרב */
  function near(o, d) { var q = bx(o); return px(q, { hip: [q.hip[0] + d, q.hip[1]], f1: [q.f1[0] + d, q.f1[1]], f2: [q.f2[0] + d, q.f2[1]] }); }
  var IN = 20, HK = [0.05, -0.2, 1];
  var BX = {
    G: bx({}),
    J: bx({ hip: [7, -114], torso: 9, yaw: -36, a2: av(85, -5, -12, [0, 1, 0.6]) }),
    C: heel(bx({ hip: [10, -113], torso: 11, yaw: 34, a1: av(85, -5, -16, [0, 1, 0.6]) })),
    /* הוק: המרפק בגובה האגרוף ובזווית 90°, היד מקיפה מהצד */
    wL: near({ torso: 8, yaw: -40, a2: av(36, 2, 27, HK) }, IN * 0.6), HL: near({ hip: [10, -114], torso: 9, yaw: 30, a2: av(54, -4, -14, HK) }, IN),
    wR: near({ torso: 8, yaw: -6, a1: av(33, 2, 29, HK) }, IN * 0.6), HR: heel(near({ hip: [12, -114], torso: 10, yaw: 46, a1: av(54, -4, -16, HK) }, IN)),
    /* אפרקוט: יורדים בברכיים ועולים עם כל הגוף, כף היד אל הפנים */
    wuR: near({ hip: [2, -103], torso: 14, yaw: -4, a1: av(20, 46, 4, [-1, 0.6, 0.3]) }, IN * 0.6), UR: heel(near({ hip: [12, -118], torso: 4, yaw: 40, a1: av(48, -10, -14, [0.1, 1, 0.15]) }, IN)),
    wuL: near({ hip: [2, -103], torso: 14, yaw: 10, a2: av(20, 46, 4, [-1, 0.6, 0.3]) }, IN * 0.6), UL: near({ hip: [10, -118], torso: 3, yaw: -42, a2: av(46, -10, -10, [0.1, 1, 0.15]) }, IN),
    /* לגוף: יורדים ברגליים, הגב נשאר זקוף */
    wbL: near({ hip: [0, -94], torso: 12, yaw: -36, a2: av(32, 30, 26, [0, 0.4, 1]) }, IN * 0.6), BL: near({ hip: [8, -92], torso: 13, yaw: 30, a2: av(54, 26, -14, [0, 0.4, 1]) }, IN),
    wbR: near({ hip: [0, -94], torso: 12, yaw: -6, a1: av(30, 32, 28, [0, 0.4, 1]) }, IN * 0.6), BR: heel(near({ hip: [10, -92], torso: 14, yaw: 46, a1: av(54, 26, -16, [0, 0.4, 1]) }, IN)),
    SJ: bx({ hip: [6, -90], torso: 15, yaw: -36, a2: av(83, 20, -12, [0, 1, 0.6]) }), SC: heel(bx({ hip: [9, -89], torso: 17, yaw: 34, a1: av(83, 20, -16, [0, 1, 0.6]) })),
    /* מרפק: האמה מקופלת אל החזה והמרפק הוא שפוגע */
    weR: near({ torso: 8, yaw: -14, a1: av(18, -4, 10, [0, 0.2, 1]) }, IN), ER: heel(near({ hip: [14, -114], torso: 11, yaw: 56, a1: av(20, 2, -22, [1, -0.15, 0.25]) }, IN * 1.2)),
    weL: near({ torso: 8, yaw: -8, a2: av(18, -4, 10, [0, 0.2, 1]) }, IN), EL: near({ hip: [12, -114], torso: 10, yaw: -56, a2: av(20, 2, -22, [1, -0.15, 0.25]) }, IN * 1.2),
    /* סליפ: ברכיים וסיבוב קטן מוציאים את הראש מהקו; רול — עוברים מתחת למכה */
    sR: bx({ hip: [2, -106], torso: 13, yaw: 10, lat: [7, 25] }), sL: bx({ hip: [2, -106], torso: 13, yaw: -34, lat: [-7, -25] }),
    roll: bx({ hip: [-6, -80], torso: 24, yaw: -14, head: -14 })
  };
  function fists(o) { return Object.assign({ hold: 'x3', trk: false }, o || {}); }
  function rnd(list, ms, o) { return Object.assign(seq(list.split(' ').map(function (k) { return BX[k]; }), list.split(' ').length * ms), fists(o)); }
  /* שק: x — המרכז. מכות ישרות מרחוק, הוקים ואפרקוטים מקרוב */
  function gloves(J) { return ['R', 'L'].map(function (k) { return { t: 'glove', a: J['wr' + k], b: palm3(J, k) }; }); }
  function xBag(x) { return function (s, J) { return gloves(J).concat([{ t: 'bag', c: v3(x, -170, 0), r: 24, y0: -266, y1: -92 }]); }; }
  /* פאדים: כל אחד מחכה במקום שבו היד שמולו תפגע — ישרה, הוק (מהצד) או לגוף */
  /* המאמן שמחזיק את הפאדים / בן הזוג לספארינג: צללית אפורה שעומדת מולנו. h — שתי הידיים
     שלו. (קודם הפאדים ריחפו באוויר.) מלפנים הוא בין המצלמה לדמות ולכן לא מצויר */
  function xMan(x, h) { var A = '#5A5F6B', F = '#474B55';
    function g(col, o) { return Object.assign({ back: true, ghost: true, col: col }, o || {}); }
    function arm(z, q, col) { var sh = v3(x - 1, -175, z), el = v3((sh[0] + q[0]) / 2 + 5, Math.max(sh[1], q[1]) + 19, z); return [mT(sh, el, 12, g(col)), mT(el, v3(q[0], q[1], z), 9.5, g(col))]; }
    return arm(-19, h[1], F).concat([mT(v3(x + 6, -114, -9), v3(x + 10, -60, -9), 16, g(F)), mT(v3(x + 10, -60, -9), v3(x + 20, -7, -9), 12, g(F)), mT(v3(x + 18, -3, -9), v3(x + 6, -2, -9), 8, g(F)),
      mT(v3(x + 4, -172), v3(x + 4, -121), 30, g(A)), mT(v3(x, -192), v3(x + 2, -180), 11, g(A)), { t: 'orb', c: [x - 2, -209, 0], r: 14.5, col: A, back: true, ghost: true },
      mT(v3(x + 2, -114, 2), v3(x - 12, -60, 2), 17, g(A)), mT(v3(x - 12, -60, 2), v3(x - 8, -7, 2), 12.5, g(A)), mT(v3(x - 8, -3, 2), v3(x - 22, -2, 2), 8, g(A))], arm(3, h[0], A)); }
  function xSpar(s, J) { var h = [v3(153, -190, 3), v3(146, -196, -19)]; return gloves(J).concat(xMan(182, h), h.map(function (q) { return { t: 'glove', a: v3(q[0] + 4, q[1] + 6, q[2]), b: v3(q[0] + 1, q[1] + 1, q[2]), back: true, ghost: true }; })); }
  function xMitts(low) { return function (s, J) { var pads = mitts(low, J); return gloves(J).concat(xMan(200, pads.map(function (p) { return [p.c[0] + 7, p.c[1] + 2]; })), pads); }; }
  function mitts(low, J) {
    return [['R', 1], ['L', -1]].map(function (k) { var w = J['wr' + k[0]], e = J['elb' + k[0]], sh = J['sh' + k[0]], c = Math.max(0, Math.min(1, ((e[2] - w[2]) * k[1] - 22) / 22)) * Math.max(0, Math.min(1, (w[0] - sh[0] - 30) / 16));
      return { t: 'mitt', fg: true, c: v3(lerp(k[1] > 0 ? 133 : 139, 124, c), lerp((low ? -146 : -196) - (k[1] > 0 ? 0 : 9), -192, low ? 0 : c), k[1] * lerp(9, 6, c)) }; }); }
  /* גומייה מאחורי הגב: מכל יד, לאורך הצד החיצוני של הכתף, אל השכמות */
  function xBackBand(s, J) { var c = v3(J.sc[0] - 15, J.sc[1] + 16, 0), o = [];
    ['R', 'L'].forEach(function (k) { var sg = k === 'R' ? 1 : -1, m = v3(J['sh' + k][0] - 11, J['sh' + k][1] + 10, J['sh' + k][2] + sg * 8); o.push(mCab(J['wr' + k], m, { w: 3, col: BAND, fg: true }), mCab(m, c, { w: 3, col: BAND, back: true })); }); return o; }
  /* שכיבות סמיכה עם גומייה: הגומייה עוברת על הגב העליון ונלחצת לרצפה מתחת לכפות הידיים */
  function xPuBand(s, J) { var dx = J.sc[0] - J.hipR[0], dy = J.sc[1] - J.hipR[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, o = [];
    function on(p, up, back, z) { return v3(p[0] + ux * up + uy * back, p[1] + uy * up - ux * back, z); }
    var c = on(J.sc, -12, 17, 0);
    ['R', 'L'].forEach(function (k) { var sg = k === 'R' ? 1 : -1, m = on(J['sh' + k], -8, 13, J['sh' + k][2] + sg * 7); o.push(mCab(J['wr' + k], m, { w: 3, col: BAND, fg: true }), mCab(m, c, { w: 3, col: BAND, back: true })); }); return o; }
  function boxv(list, ms, bag, view) { return function (eq) { var o = { view0: view || null };
    if (eq === 'bag') o.xp = xBag(bag || 148); else if (eq === 'mitts') o.xp = xMitts(bag === 'low'); else if (eq === 'db') o.xp = xDb(); else if (eq === 'band') o.xp = xBackBand;
    return rnd(list, ms, o); }; }
  ['bag', 'mitts', 'band', 'db', 'bw'].forEach(function (e) { VX['box:/' + e] = boxv('G J G C', 360); });
  VX['box:jab'] = boxv('G J', 520);
  VX['box:djab'] = boxv('G J G J G C', 330);
  VX['box:c123'] = boxv('G J G C wL HL', 330, 142);
  VX['box:c1232'] = boxv('G J G C wL HL C', 330, 142);
  VX['box:hookbody'] = boxv('G wbL BL G wbR BR', 330, 130, 'front');
  VX['box:hooks'] = boxv('G wL HL G wR HR', 330, 133, 'front');
  VX['box:upper'] = boxv('G wuR UR G wuL UL', 360, 122);
  VX['box:upperhook'] = boxv('G wuR UR wL HL', 360, 126);
  VX['box:bodyhead'] = boxv('G wbL BL wbR BR wL HL', 330, 132);
  VX['box:free'] = boxv('G J G C sR wbR BR G sL', 330, 142);
  VX['box:elbows'] = boxv('G weR ER G weL EL', 340, 130);
  VX['box:slipc'] = boxv('G sR C G sL wL HL', 340, 142, 'front');
  VX['box:slip12'] = boxv('G J G C G sL G', 340);
  VX['box:counter'] = boxv('G sR C G roll wL HL', 340);
  VX['box:m4'] = boxv('G J C wL HL C', 330);
  VX['box:mbody'] = boxv('G SJ G SC', 420, 'low');
  VX['box:shadow'] = boxv('G J C wL HL G sR', 380);
  VX['box:spar'] = function (eq) { var s = boxv('G J G sR G C G sL', 620)(eq); s.xp = xSpar; return s; };
  VX['box:dodge'] = function () { return rnd('G sR G sL G roll', 520, { view0: 'front' }); };
  /* ג׳אב בתנועה: צעד קטן פנימה עם הג׳אב, וצעד החוצה */
  VX['box:jabstep'] = function () { var d = 24, H = BX.G;
    function at(q, x) { return px(q, { hip: [q.hip[0] + x, q.hip[1]], f1: [q.f1[0] + x, q.f1[1]], f2: [q.f2[0] + x, q.f2[1]] }); }
    var up = px(at(H, d * 0.4), { f1: H.f1, f2: [32 + d * 0.6, -7], fa2: 80 }), J = at(BX.J, d), o1 = px(at(H, d * 0.5), { f1: [H.f1[0] + d * 0.4, -9], fa1: 110, f2: [32 + d, 0] });
    return Object.assign(seq([H, up, J, at(H, d), o1], 1900), fists({ xp: xBag(166) })); };
  /* רגליים בסולם: צעדים קצרים ומהירים על הכריות, הידיים בקצב נגדי */
  VX['box:ladder'] = function () { var F = av(34, 22, -4, [-1, 0.8, 0.2]), K = av(-4, 44, 2, [-1, 0.3, 0.2]), M = av(16, 36, -1, [-1, 0.7, 0.2]);
    var b = { torso: 10, hip: [0, -117], kb: 'R', kb2: 'R', a1: M, f1: [-6, -8], f2: [14, -8], fa1: 122, fa2: 122 };
    return Object.assign(seq([px(b, { f1: [10, -34], fa1: 118, a1: K, a2: F }), px(b, {}), px(b, { f2: [26, -34], fa2: 118, a1: F, a2: K }), px(b, {})], 760), fists({ cyc: true, ground: true,
      xp: function () { var o = [mT(v3(-80, -1, 27), v3(80, -1, 27), 2.4, { col: '#C9A53A', back: true }), mT(v3(-80, -1, -27), v3(80, -1, -27), 2.4, { col: '#C9A53A', back: true })];
        [-80, -40, 0, 40, 80].forEach(function (x) { o.push(mT(v3(x, -1, -27), v3(x, -1, 27), 3.4, { col: '#C9A53A', back: true })); }); return o; } })); };

  /* ---------- בעיטות ----------
     הרגל האחורית (ימין) בועטת: קודם הברך עולה, אחר כך האגן והשוק. רגל העמידה על הרצפה */
  var KK = { hip: [0, -117], torso: 5, yaw: -16, f1: [-36, -2], fa1: 98, f2: [16, 0], fa2: 90, a1: BG1, a2: BG2, kb: 'R', kb2: 'R' };
  function kik(ps, dur, x, o) { return Object.assign(seq(ps.map(function (q) { return px(KK, q); }), dur), fists(Object.assign({ xp: xBag(x) }, o || {}))); }
  /* בעיטה עגולה: השוק פוגע בצד השק, הגו נשען לאחור והיד יורדת לאיזון */
  VX['kick:round'] = function () { return kik([{}, { hip: [5, -121], torso: -4, yaw: 6, f1: [22, -84], fa1: 130 }, { hip: [10, -122], torso: -22, yaw: 26, f1: [128, -156], fa1: 96, a1: av(-22, 62, 22, [-1, 0.4, 0.4]) }, { hip: [5, -121], torso: -4, yaw: 6, f1: [22, -84], fa1: 130 }], 2300, 108, { conc0: [true, true, false, false] }); };
  /* טיפ: הברך עולה גבוה, ודוחפים קדימה עם כף הרגל */
  VX['kick:front'] = function () { var c = { hip: [4, -121], torso: -8, yaw: 4, f1: [44, -96], fa1: 62 };
    return kik([{}, c, { hip: [12, -122], torso: -20, yaw: 14, f1: [136, -132], fa1: 4 }, c], 2300, 170, { conc0: [true, true, false, false] }); };
  /* ברך: מושכים את השק אל הגוף והאגן נדחף קדימה */
  VX['kick:knee'] = function () { var h = [0.1, 1, 0.8];
    return kik([{ torso: 9, yaw: 0, hip: [-4, -116], a1: av(72, -14, -4, h) }, { hip: [16, -122], torso: -10, yaw: 0, f1: [46, -94], fa1: 150, a1: av(78, -4, -4, h) }], 1500, 106); };

  /* כותרות לגרסאות החדשות (השורה הקטנה מתחת לשם התרגיל) */
  (function (T) { Object.keys(T).forEach(function (p) { P[p].hev = Object.assign(P[p].hev || {}, T[p]); }); })({
    pushup: { wide: 'שכיבת סמיכה רחבה', diamond: 'שכיבת סמיכה יהלום', archer: 'שכיבת סמיכה ארצ׳ר', scap: 'שכיבת סמיכה שכמתית', spider: 'שכיבת סמיכה ספיידרמן', plyo: 'שכיבת סמיכה מתפרצת', clap: 'שכיבת סמיכה עם מחיאת כף', drop: 'שכיבת סמיכה מקופסאות',
      rings: 'שכיבת סמיכה על טבעות', kb: 'שכיבת סמיכה על קטלבלים', tiger: 'מאמות לידיים ישרות', pike: 'שכיבת סמיכה פייק', piketrx: 'שכיבת סמיכה פייק', pikeup: 'קיפול פייק', atomic: 'שכיבת סמיכה וקיפול ברכיים', trx1: 'לחיצת חזה ביד אחת' },
    press: { narrow: 'לחיצה באחיזה צרה', jm: 'לחיצת JM', tate: 'לחיצת טייט', neutral: 'לחיצת חזה באחיזה נייטרלית', squeeze: 'לחיצת סקוויז', one: 'לחיצת חזה ביד אחת', floor: 'לחיצת רצפה', floorn: 'לחיצת רצפה צרה', lowinc: 'לחיצת חזה בשיפוע נמוך', 'throw': 'זריקה מהחזה', stand1: 'דחיפה ביד אחת בעמידה' },
    fly: { high: 'פרפר מלמעלה למטה', low: 'פרפר מלמטה למעלה', cross: 'קרוסאובר', one: 'פרפר ביד אחת', incline: 'פרפר בשיפוע', incmach: 'פרפר בשיפוע' },
    dip: { chest: 'מקבילים בהטיה לחזה', weight: 'מקבילים עם משקל', assist: 'מקבילים בעזרת מכונה' }, benchdip: { feet: 'מקבילים עם רגליים מורמות' },
    ohp: { arnold: 'לחיצת ארנולד', one: 'לחיצת כתפיים ביד אחת', bup: 'לחיצת קטלבל הפוכה', bneck: 'לחיצה מאחורי הראש', brad: 'לחיצת בראדפורד', lmrot: 'לחיצה סיבובית', neutral: 'לחיצת כתפיים באחיזה נייטרלית', slide: 'גלישת קיר', kneel: 'לחיצה בכריעה ביד אחת' },
    raise: { scap: 'הרמה במישור השכמה', front: 'הנפה קדמית' }, fraise: { behind: 'הרחקת צד מאחורי הגב' }, reardelt: { one: 'כתף אחורית ביד אחת', y: 'הנפת Y', ytrx: 'הנפת Y' }, shrug: { iso: 'שראגס — החזקה' }, fextrot: { in: 'סיבוב פנימי', up90: 'סיבוב חיצוני ב-90 מעלות' },
    curl: { hammer: 'כפיפת פטיש', seatham: 'כפיפת פטיש בישיבה', inchammer: 'כפיפת פטיש בשיפוע', cross: 'כפיפת פטיש לרוחב הגוף', zott: 'כפיפת זוטמן', inczott: 'כפיפת זוטמן בשיפוע', rev: 'כפיפה באחיזה הפוכה', iso: 'כפיפת מרפקים — החזקה', wide: 'כפיפה באחיזה רחבה', narrow: 'כפיפה באחיזה צרה', s21: 'כפיפה בשיטת 21', drag: 'כפיפת דראג', bayes: 'כפיפה עם הגב לכבל', one: 'כפיפת מרפק ביד אחת', preacher1: 'כפיפה בסקוט ביד אחת', towel: 'כפיפה עם מגבת' },
    pushdown: { one: 'פשיטת מרפק ביד אחת', cross: 'פשיטת מרפק לרוחב הגוף', pad: 'פשיטת מרפק במכונה' }, ohext: { one: 'פשיטה מעל הראש ביד אחת' }, hspu: { hold: 'עמידת ידיים — החזקה' },
    box: { jab: 'ג׳אב', djab: 'ג׳אב כפול וקרוס', jabstep: 'ג׳אב עם צעד', c123: 'ג׳אב, קרוס, הוק', c1232: 'ג׳אב, קרוס, הוק, קרוס', hookbody: 'הוקים לגוף', hooks: 'הוקים', upper: 'אפרקוט', upperhook: 'אפרקוט והוק', bodyhead: 'גוף וראש', free: 'קומבינציה', elbows: 'מרפקים', slipc: 'סליפ ומכה נגדית', slip12: '1-2 והתחמקות', counter: 'הגנה ומכה נגדית', m4: 'ארבע מכות', mbody: 'מכות לגוף', shadow: 'עבודת צל', spar: 'ספארינג קל', dodge: 'סליפ ורול', ladder: 'עבודת רגליים' },
    kick: { knee: 'ברך', round: 'בעיטה עגולה', front: 'בעיטה קדמית' }
  });
  /* חיבור הגרסאות לתבניות. fn0 — התבנית המקורית */
  Object.keys(VX).map(function (k) { return k.split(':')[0]; }).filter(function (p, i, a) { return a.indexOf(p) === i; }).forEach(function (p) {
    var f0 = P[p].fn0 = P[p].fn; P[p].fn = function (eq, v) { var g = VX[p + ':' + (v || '') + '/' + eq] || (v ? VX[p + ':' + v] : null); return g ? g(eq, v) : f0(eq, v); };
  });


  /* ---------- וריאציות: רגליים, קפיצות, עכוז ואירובי (דצמבר 2026) ----------
     אראל: תרגילים שונים קיבלו בדיוק אותה הדמיה. לאנג׳ הליכה נראה כמו ספליט
     סקוואט, גשר על רגל אחת כמו גשר רגיל, פרוג פאמפ על ספסל, אליפטיקל
     וסקי-ארג כמו הליכה וחתירה. כאן כל וריאציה שמתאמן באמת מרגיש בביצוע
     מקבלת תנועה משלה. מה ששונה רק בקצב, בעצירה או במשקל נשאר משותף.

     lv('תבנית:וריאציה@ציוד', שם לתצוגה, פונקציה). בלי @ — לכל ציוד.
     s.xp — ציוד נוסף בתלת-ממד (כמו המכונות), ולכן נכון מכל זווית.
     s.mk — שם המכונה, s.rk — כן סקוואט, s.bc — איפה המוט, s.gz — חצי המרחק
     בין הידיים, s.grip — הידיים אוחזות, s.one — רק הרגל הקרובה על המשטח */
  var LV = {}, LVB = {};
  function lv(key, he, fn) {
    var p = key.split(/[:@]/)[0], v = (key.match(/:([a-z0-9]+)/) || [])[1];
    LV[key] = fn; if (v && he) P[p].hev = Object.assign({}, P[p].hev, (function (o) { o[v] = he; return o; })({}));
    if (LVB[p]) return;
    LVB[p] = P[p].fn;
    P[p].fn = function (eq, v2) { var k = p + (v2 ? ':' + v2 : ''), g = LV[k + '@' + eq] || LV[k], s = g ? g(eq, v2) : LVB[p](eq, v2); if (g) s.near = true; return s; };   /* near — הציוד צמוד לגוף, והמסגרת לא מתרחבת בשבילו */
  }
  /* התנועה הרגילה עם שינוי לכל תנוחה: f(מספר התנוחה, התנוחה) מחזיר מה להחליף */
  function tw(p, eq, v, f) { var s = (LVB[p] || P[p].fn)(eq, v); s.kf.forEach(function (k, i) { k.p = Object.assign({}, k.p, f(i, k.p)); }); return s; }
  /* תנועה מחזורית: n תנוחות מתוך פונקציה של השלב (0 עד 1), בלי עצירות */
  function cyc(n, dur, f) { var ks = []; for (var i = 0; i < n; i++) ks.push(f(i / n)); var s = seq(ks, dur); s.cyc = true; return s; }
  function wv(u, sh) { return Math.sin((u + (sh || 0)) * Math.PI * 2); }
  var ONHIP = { h1: ['h', 4, -18], eb: 'L' };
  /* כף הרגל בהליכה: d — חלק המחזור שהרגל על הקרקע; נוחתת ב-S, נגררת אחורה עד S-, ומתנופפת קדימה בגובה up */
  function step1(u, S, up, d, flat) { u = ((u % 1) + 1) % 1; var e = flat ? 0 : 1;
    if (u < d) { var q = u / d, a = q < 0.15 ? 78 : q < 0.7 ? 90 : 90 + (q - 0.7) / 0.3 * 45; return { f: [S - 2 * S * q, e * toeY(a)], a: a }; }
    var w = (u - d) / (1 - d); return { f: [-S + 2 * S * smooth(w), e * toeY(135) * (1 - w) - up * Math.sin(Math.PI * w)], a: 135 - 57 * smooth(w) }; }
  /* גובה הקרסול כשהבהונות על הרצפה והעקב באוויר (a מעל 90) */
  function toeY(a) { return a > 95 ? Math.min(0, 17 * Math.cos(a * Math.PI / 180) + 3) : 0; }
  /* רגל שדוחפת מהבהונות: הקרסול עולה, והבהונות לא נכנסות אל תוך הרצפה */
  function toes(s) { s.kf.forEach(function (k) { var p = k.p = Object.assign({}, k.p); [['f1', p.fa1 || 90], ['f2', p.fa2 || p.fa1 || 90]].forEach(function (q) { var f = p[q[0]]; if (f && typeof f[0] === 'number' && q[1] < 170 && f[1] > toeY(q[1])) p[q[0]] = [f[0], toeY(q[1])]; }); }); return s; }
  /* ציוד ביד בתלת-ממד: item — משקולת / קטלבל / כדור בנקודה; band — גומייה בין שתי נקודות */
  function xi(k, c, o) { return Object.assign({ t: 'item', k: k, c: c, fg: true }, o || {}); }
  function xb(a, b, o) { return Object.assign({ t: 'band', a: a, b: b, fg: true }, o || {}); }
  function hold2(s, gz, f) { s.hold = null; s.grip = true; s.gz = gz; s.xp = f; return s; }
  function gob(s, eq) { return hold2(s, 6, function (s, J) { var m = mMid(J.wrR, J.wrL); return eq === 'kb' ? [xi('kb', [m[0] + 3, m[1] - 4, 0])] : [xi('dbv', [m[0] + 5, m[1] + 9, 0])]; }); }
  function straps(s, ax, ay, back) { return hold2(s, 22, function (s, J) { return [J.wrR, J.wrL].map(function (w) { return mCab(w, [ax, ay || -330, w[2] * 0.4], { w: 3, col: '#E0B04A', fg: !back, back: !!back }); }).concat([mGrip(v3(J.wrR[0], J.wrR[1] - 6, J.wrR[2]), v3(J.wrR[0], J.wrR[1] + 6, J.wrR[2])), mGrip(v3(J.wrL[0], J.wrL[1] - 6, J.wrL[2]), v3(J.wrL[0], J.wrL[1] + 6, J.wrL[2]))]); }); }
  function add2(s, f) { var g = s.xp; s.xp = g ? function (s, J) { return g(s, J).concat(f(s, J)); } : f; return s; }
  function P1(eq) { var h = holdFor(eq, 'side'); return eq === 'db' || eq === 'kb' || eq === 'bar' || eq === 'smith' ? { h: { h1: h.h, eb: h.eb || 'D' }, hold: h.hold } : { h: ONHIP, hold: null }; }

  /* --- סקוואט --- */
  lv('squat:box', 'סקוואט לקופסה', function (eq) {
    /* יושבים אחורה אל הקופסה: השוקיים כמעט אנכיות. בסמית׳ — כפות הרגליים מעט קדימה, והמוט יורד ישר */
    var sm = eq === 'smith', dx = sm ? 14 : 0, s = tw('squat', eq, null, function (i) { return { hip: i ? [-58 + dx, -62] : [0, -125.8], torso: i ? 34 : 0, f1: [dx, 0] }; });
    /* via — האגן זז אחורה מההתחלה; בלעדיו הברכיים נסעו קדימה באמצע הירידה וחזרו */
    s.via = Object.assign({}, s.kf[0].p, { hip: [-37 + dx, -103], torso: sm ? 17 : 26 });
    s.props = (s.props || []).concat([{ k: 'box', r: [-104 + dx, -54, 62, 54] }]); s.rk = 'squat'; return s; });
  lv('squat:heels', 'סקוואט עם עקבים מוגבהים', function (eq) {
    var s = tw('squat', eq, null, function (i) { return { hip: i ? [-22, -62] : [0, -132.4], torso: i ? 20 : 0, f1: [0, -7], fa1: 113 }; });
    s.rk = 'squat'; if (eq === 'db' || eq === 'kb') { s.kf.forEach(function (k) { k.p.h1 = ['s', 22, 24]; }); gob(s, eq); }
    /* הצלחת שמתחת לעקבים — בהירה, אחרת היא נבלעת בצל */
    return add2(s, function () { return [mBox(-25, 3, -4, 2, -26, 26, '#9AA0AC', { back: true })]; }); });
  lv('squat:goblet', 'סקוואט גובלט', function (eq) {
    return gob(tw('squat', eq, null, function (i) { return Object.assign({ h1: ['s', 22, 24], eb: 'D' }, i ? { hip: [-37, -64], torso: 29 } : {}); }), eq); });
  lv('squat:front2', 'סקוואט קדמי', function (eq) {
    var kb = eq === 'kb', s = tw('squat', eq, null, function (i) { return Object.assign(kb ? { h1: ['s', 17, 14], eb: 'D' } : { h1: ['s', 3, -8], h2: ['s', -1, -10], eb: 'R' }, i ? { hip: [-35, -64], torso: 27 } : {}); });
    return hold2(s, kb ? 17 : 22, function (s, J) { return [J.wrR, J.wrL].map(function (w) { return xi(kb ? 'kb' : 'db', [w[0] + (kb ? -2 : 3), w[1] - (kb ? 1 : 2), w[2]]); }); }); });
  lv('squat:zercher', 'סקוואט זרקר', function (eq) {
    var s = tw('squat', eq, null, function (i) { return Object.assign({ h1: ['s', 25, 2], eb: 'D' }, i ? { hip: [-36, -64], torso: 32 } : {}); });
    s.hold = 'front'; s.rk = 'squat'; s.bc = function (s, J) { var m = mMid(J.elbR, J.elbL); return v3(m[0] + 9, m[1] - 9, 0); }; return s; });
  lv('squat:pins', 'סקוואט אנדרסון', function (eq) { var s = LVB.squat(eq); s = seq([s.kf[1].p, s.kf[0].p], s.dur); s.hold = 'back'; s.rk = 'squat'; s.pins = 1; return s; });
  lv('squat:ssb', 'סקוואט עם מוט בטחון', function (eq) {
    var s = tw('squat', eq, null, function (i) { return Object.assign({ h1: ['s', 27, 14], eb: 'D' }, i ? { torso: 30, hip: [-38, -65] } : {}); });
    s.hold = 'back'; s.rk = 'squat'; s.grip = true; s.gz = 14;
    s.xp = function (s, J) { return [J.wrR, J.wrL].map(function (w) { return mT(v3(J.sc[0] + 2, J.sc[1] - 2, w[2]), v3(w[0] + 5, w[1] + 1, w[2]), 5, { col: MS.rub, fg: true }); }); }; return s; });
  lv('squat@band', '', function (eq) {
    var s = tw('squat', 'bw', null, function (i) { return Object.assign({ h1: ['s', 13, 6], eb: 'D' }, i ? { hip: [-38, -66], torso: 33 } : {}); });
    return hold2(s, 23, function (s, J) { return [['R', J.wrR], ['L', J.wrL]].map(function (q) { var a = J['ank' + q[0]]; return xb(q[1], [a[0] + 7, a[1] + 3, a[2]]); }); }); });
  lv('squat:spanish', 'סקוואט ספרדי', function () {
    var s = tw('squat', 'bw', null, function (i) { return i ? { hip: [-61, -63], torso: 9 } : {}; });
    s.via = Object.assign({}, s.kf[0].p, { hip: [-40, -106], torso: 8 });   /* השוק אנכית לכל אורך הירידה */
    s.xp = function (s, J) { var kr = J.kneeR, kl = J.kneeL, ax = 124, o = [mT(v3(ax + 6, 0), v3(ax + 6, -150), 8, { back: true })];
      [kr, kl].forEach(function (k) { o.push(xb([k[0] - 7, k[1] + 9, k[2]], [ax, -56, k[2] * 0.3])); }); o.push(xb([kr[0] - 7, kr[1] + 9, kr[2]], [kl[0] - 7, kl[1] + 9, kl[2]])); return o; }; return s; });
  lv('squat:ankle', 'ניידות קרסול עם גומייה', function () {
    /* הברך האחורית נשארת על הרצפה, והברך הקדמית נוסעת מעבר לבהונות כשהעקב למטה */
    var A = { hip: [-21, -69], torso: 4, f1: [30, 0], f2: [-88, -5], fa1: 90, fa2: 270, kb: '-', kb2: '-', h1: ['s', 52, 58], eb: 'D' };
    var s = seq([A, Object.assign({}, A, { hip: [9, -57], torso: 12, h1: ['s', 48, 56] })], 3400);
    s.xp = function (s, J) { var a = J.ankR; return [xb([a[0] - 1, a[1] - 7, a[2]], [-150, -12, a[2]]), mT(v3(-156, 0, a[2]), v3(-156, -70, a[2]), 8, { back: true })]; }; return s; });
  lv('squat:ballup', 'סקוואט עם כדור מעל הראש', function () { return tw('squat', 'ball', null, function (i) { return i ? { h1: ['s', 36, 22], torso: 32 } : { h1: ['s', 6, -84] }; }); });
  lv('squat:ballwall', 'סקוואט עם כדור על הקיר', function () {
    var s = seq([stand({ hip: [-10, -117], f1: [30, 0], h1: ['s', 78, 26] }), stand({ hip: [-10, -63], f1: [30, 0], h1: ['s', 86, 10] })], 2800);
    s.props = [{ k: 'wall', x: -74 }]; s.xp = function (s, J) { return [xi('ball', [J.hc[0] - 37, (J.hc[1] - 30) * 0.55 - 58, 0], { r: 23, back: true, fg: false })]; }; return s; });
  lv('squat@trx', '', function () {
    return straps(tw('squat', 'bw', null, function (i) { return i ? { hip: [-50, -60], torso: 20, h1: ['s', 84, -10] } : { hip: [-8, -125.4], torso: -5, h1: ['s', 62, 30], eb: 'D' }; }), 104); });
  lv('squat@machine', '', function () {
    /* סקוואט בלט: החגורה על האגן מחוברת לזרוע עם משקולות מתחת למשטח, הידיים רק מחזיקות בידית */
    var s = seq([stand({ hip: [0, -139.8], f1: [0, -14], h1: [62, -152], eb: 'D' }), stand({ hip: [-36, -76], f1: [0, -14], torso: 24, h1: [62, -152], eb: 'D' })], 2800);
    s.hold = null; s.grip = true; s.gz = 20;
    s.xp = function (s, J) { var h = J.hc, o = [mBox(-34, 44, -10, -2, -44, -12, MS.rub, { back: true }), mBox(-34, 44, -10, -2, 12, 44, MS.rub, { back: true })], ly = -30 + (h[1] + 139.8) * 0.36;
      o.push(mT(v3(72, -3), v3(72, -156), 8, { back: true }), mT(v3(62, -152, -26), v3(62, -152, 26), 5, { back: true }), mT(v3(72, -152), v3(62, -152), 5, { back: true }), mT(v3(-110, -3), v3(76, -3), 8, { back: true }));
      o.push(mT(v3(-104, -26), v3(2, ly), 8, { back: true }), mDisc(v3(-104, -26), 6, 10, { col: MS.steelD, back: true })); o = o.concat(mPlates(v3(-40, (-26 + ly) / 2 - 6), 16, 18, { back: true }));
      o.push(mT(v3(h[0] + 1, h[1] + 6), v3(2, ly), 4, { col: '#3B3D46', back: true }), mPad(v3(h[0] - 13, h[1] - 12), v3(h[0] + 10, h[1] - 6), 7, -15, 15, { col: '#4A4D58', fg: true })); return o; }; return s; });
  lv('squat:duck', 'הליכת ברווז', function () {
    return cyc(16, 1700, function (u) { var a = step1(u, 26, 12, 0.6), b = step1(u + 0.5, 26, 12, 0.6);
      return Object.assign({ hip: [-8, -50 - 3 * wv(2 * u, 0.1)], torso: 18, f1: a.f, f2: b.f, fa1: Math.max(100, a.a), fa2: Math.max(100, b.a), kb: '-', kb2: '-' }, { h1: ['s', 14, 30], h2: ['s', 10, 32], eb: 'D' }); }); });
  lv('squat:pry', 'כריעה עמוקה עם דחיפה', function () {
    /* מלפנים: נשארים למטה, כפות הידיים צמודות מול החזה, והמרפקים דוחפים את הברכיים החוצה מבפנים */
    var o = { torso: 0, shy: -14, f1: [31, 0], f2: [-31, 0], h1: ['s', 10, 22], h2: ['s', -10, 22], eb: 'R', eb2: 'L' };
    return front(seq([fstand(Object.assign({ hip: [0, -50], th: 0.46, ss1: 0.98, ss2: 0.98, ah: 0.94, fs: 0.8 }, o)), fstand(Object.assign({ hip: [0, -48], th: 0.7, ss1: 0.99, ss2: 0.99, ah: 1, fs: 1 }, o))], 3600)); });
  /* הק סקוואט הפוך: הפנים אל הכרית, האגן נשלח אחורה, והכל נוסע לאורך המסילה */
  lv('fsquat:rev', 'הק סקוואט הפוך', function () {
    var A = stand({ hip: [-10, -125], torso: 16, h1: ['s', 30, 6], eb: 'D' }), B = stand({ hip: [-42, -68], torso: 26, h1: ['s', 30, 6], eb: 'D' });
    var s = seq([A, B], 3000); s.mk = 'hackrev'; s.grip = true; s.gz = 26; return s; });

  ['kb', 'db'].forEach(function (eq) { lv('fsquat:sumo@' + eq, '', function () { var s = LVB.fsquat(eq, 'sumo'); s.hold = null; s.grip = true; s.xp = function (s, J) { var m = mMid(J.wrR, J.wrL); return [xi(eq === 'kb' ? 'kb' : 'dbv', [m[0] + 4, m[1] + (eq === 'kb' ? -4 : 9), m[2]])]; }; return s; }); });

  /* --- קפיצות --- */
  lv('jumpsquat:load', 'סקוואט קפיצה עם משקל', function (eq) {
    var h = ['s', 2, 86], s = seq([stand({ h1: h }), stand({ hip: [-34, -80], torso: 34, h1: ['s', -4, 86] }), stand({ hip: [0, -154], f1: [0, -29], fa1: 145, h1: h }), stand({ hip: [-30, -88], torso: 30, h1: ['s', -2, 86] })], 2000);
    s.hold = eq === 'bar' ? 'plate' : eq === 'kb' ? 'kb' : 'hand'; return s; });
  lv('jumpsquat:hurdle', 'קפיצות מעל משוכות', function () {
    var K = [stand({ hip: [-4, -114], torso: 18, h1: ['s', 10, 70] }), stand({ hip: [-18, -96], torso: 30, h1: ['s', -36, 62] }), stand({ hip: [4, -132], f1: [0, -12], fa1: 140, torso: 12, h1: ['s', 40, 50] }),
      { hip: [4, -168], torso: 14, f1: ['h', 0, 92], fa1: 140, h1: ['s', 62, 4] }, { hip: [2, -182], torso: 22, f1: ['h', 24, 62], fa1: 120, h1: ['s', 66, 10] }, { hip: [0, -160], torso: 16, f1: ['h', 16, 104], fa1: 100, h1: ['s', 48, 44] }];
    var s = seq(K, 1300); s.cyc = true;
    s.xp = function (s, J) { var o = [], q = ((PH - 4 / 6 + 0.5) % 1 + 1) % 1, x = 105 - 210 * q; [x - 210, x, x + 210].forEach(function (hx) { if (hx < -118 || hx > 118) return;
      [-34, 34].forEach(function (z) { o.push(mT(v3(hx, 0, z), v3(hx, -44, z), 6, { back: z < 0, fg: z > 0 }), mT(v3(hx - 13, 1, z), v3(hx + 13, 1, z), 5, { back: z < 0, fg: z > 0 })); });
      o.push(mT(v3(hx, -44, -34), v3(hx, -44, 34), 6, { col: '#E0533D', back: true })); }); return o; }; return s; });
  lv('jumpsquat:bound', 'קפיצות בונדינג', function () {
    /* צעדי ענק: נחיתה, דחיפה לאחור, ריחוף ארוך עם ברך גבוהה — והרגל השנייה נוחתת */
    var F = [[28, 0, 84], [-6, 0, 92], [-46, -8, 150], [-66, -54, 165], [-46, -84, 160], [6, -74, 130], [46, -82, 110], [54, -46, 95]], Y = [-122, -115, -129, -150];
    var s = seq([0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var a = F[i], b = F[(i + 4) % 8], w = Math.cos(i / 8 * Math.PI * 2);
      return { hip: [0, Y[i % 4]], torso: 12, f1: [a[0], a[1]], f2: [b[0], b[1]], fa1: a[2], fa2: b[2], kb: '-', kb2: '-', h1: ['s', 6 - 42 * w, 58 - 8 * w], h2: ['s', 6 + 42 * w, 58 + 8 * w] }; }), 1500);
    s.cyc = true; return s; });
  lv('jumpsquat:triple', 'קפיצה משולשת', function () {
    var s = seq([{ hip: [-8, -114], torso: 14, f1: [2, 0], f2: [-44, -58], fa2: 160, h1: ['s', -34, 60], h2: ['s', 44, 40] },
      { hip: [0, -158], torso: 10, f1: [-48, -44], f2: [48, -70], fa1: 160, fa2: 110, h1: ['s', 48, 34], h2: ['s', -38, 58] },
      { hip: [-8, -114], torso: 14, f1: [-44, -58], f2: [2, 0], fa1: 160, fa2: 90, h1: ['s', 44, 40], h2: ['s', -34, 60] },
      { hip: [0, -166], torso: 16, f1: ['h', 38, 88], f2: ['h', 32, 88], fa1: 95, fa2: 95, h1: ['s', 60, -20], h2: ['s', 56, -16] },
      stand({ hip: [-36, -80], torso: 34, h1: ['s', 56, 40] }), stand({ hip: [-36, -80], torso: 34, h1: ['s', 56, 40] }), stand({})], 4200);
    return s; });
  lv('jumpsquat:land1', 'קפיצה ונחיתה על רגל אחת', function () {
    var L1 = { hip: [-20, -100], torso: 28, f1: [0, 0], f2: [-52, -42], fa2: 165, h1: ['s', 46, 48], h2: ['s', 40, 50] };
    return seq([stand({}), stand({ hip: [-32, -82], torso: 34, h1: ['s', -34, 66] }), { hip: [0, -156], torso: 6, f1: [4, -34], f2: [-22, -44], fa1: 125, fa2: 140, h1: ['s', 40, 40] }, L1, L1, stand({ f2: [-22, -30], fa2: 140 })], 3800); });
  lv('jumpsquat:stance', 'קפיצות בעמידת קרב', function () {
    var o = { torso: 4, h1: ['s', 28, -2], h2: ['s', 22, 6], eb: 'D' };
    return seq([Object.assign({ hip: [0, -119], f1: [28, -3], f2: [-30, -6], fa1: 108, fa2: 122 }, o), Object.assign({ hip: [0, -129], f1: [28, -12], f2: [-30, -15], fa1: 135, fa2: 145 }, o)], 640); });
  lv('jumpsquat:surf', 'קפיצה לעמידת גלישה', function () {
    /* מזנקים קדימה ונוחתים בעמידת גלישה: רגל מלפנים, רגל מאחור, ברכיים כפופות וידיים פתוחות */
    /* הגוף מסובב אל הצופה, ולכן הברך האחורית פונה אלינו והרגל נראית קצרה (tl2, ss2) */
    var S = { hip: [58, -86], torso: 8, f1: [100, 0], f2: [18, 0], fa1: 90, fa2: 90, tl2: 0.78, ss2: 0.8, kb: '-', kb2: '-', h1: ['s', 68, 22], h2: ['s', -58, 30] };
    return seq([stand({ hip: [-70, -125.8], f1: [-70, 0] }), stand({ hip: [-100, -78], f1: [-70, 0], torso: 38, h1: ['s', -40, 62] }), { hip: [-2, -150], torso: 18, f1: ['h', 34, 88], f2: ['h', -8, 96], fa1: 95, fa2: 120, kb: '-', kb2: '-', h1: ['s', 66, -10] }, S, S,
      /* חוזרים אחורה בשני צעדים */ { hip: [28, -121], torso: 4, f1: [44, -24], f2: [18, 0], fa1: 100, fa2: 90, kb: '-', kb2: '-', h1: HANG }, { hip: [-46, -121], torso: 2, f1: [-70, 0], f2: [-10, -22], fa1: 90, fa2: 100, kb: '-', kb2: '-', h1: HANG }], 4600); });
  lv('jumpsquat:turn', 'סקוואט קפיצה עם סיבוב', function (eq) {
    /* חצי סיבוב באוויר: בכל קפיצה הדמות מתהפכת לצד השני */
    var s = LVB.jumpsquat(eq); s = seq(s.kf.concat(s.kf).map(function (k) { return k.p; }), 4000);
    s.spin = function (t) { t = t % 1; function k(a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); } var a = k(0.19, 0.31) - k(0.69, 0.81); return Math.cos(a * Math.PI); }; return s; });
  lv('boxjump:depth', 'דפת עומק', function () {
    /* עומדים על קופסה נמוכה, פוסעים ממנה, נוגעים ברצפה ומיד מזנקים */
    var s = seq([stand({ hip: [-84, -167.8], f1: [-84, -42] }), { hip: [-50, -158], torso: 6, f1: [-22, -34], f2: [-78, -44], fa1: 100, fa2: 130, h1: ['s', 20, 78] }, stand({ hip: [-22, -86], torso: 34, h1: ['s', -24, 70] }),
      stand({ hip: [0, -172], f1: [0, -46], fa1: 145, h1: ['s', 46, -74] }), stand({ hip: [-28, -90], torso: 30, h1: ['s', 50, 44] }), { hip: [-42, -128], torso: 14, f1: [-4, -1], f2: [-78, -42], fa1: 110, fa2: 90, h1: HANG }], 3600);
    s.props = [{ k: 'box', r: [-118, -42, 62, 42] }]; return s; });
  /* יורדים מהקופסה בצעד לאחור, רגל אחרי רגל. קודם הדמות החליקה למטה דרך הקופסה */
  function boxDown(h, o) { return [{ hip: [70, -h - 121], torso: 8, f1: [80, -h], f2: [40, -h - 10], fa1: 90, fa2: 112 }, { hip: [18, -121.5], torso: 13, f1: [80, -h], f2: [0, 0], fa1: 90, fa2: 90 },
    { hip: [4, -125], torso: 5, f1: [36, -h - 8], f2: [0, 0], fa1: 110, fa2: 90 }, stand({})].map(function (p) { return Object.assign({ h1: HANG, kb: '-', kb2: '-' }, p, o || {}); }); }
  lv('boxjump', '', function (eq) { var s = LVB.boxjump(eq), p = s.props; s = seq(s.kf.map(function (k) { return k.p; }).concat(boxDown(55)), 5200); s.props = p; return s; });
  lv('boxjump:one', 'קפיצה לקופסה על רגל אחת', function () {
    var s = seq([{ hip: [-24, -92], torso: 32, f1: [0, 0], f2: [-48, -36], fa2: 160, h1: ['s', -34, 64] }, { hip: [38, -168], torso: 12, f1: [58, -56], f2: [16, -66], fa1: 115, fa2: 150, h1: ['s', 50, -40] },
      { hip: [56, -118], torso: 24, f1: [80, -34], f2: [38, -62], fa2: 160, h1: ['s', 48, 44] }, stand({ hip: [80, -159.8], f1: [80, -34] })].concat(boxDown(34)), 5200);
    s.props = [{ k: 'box', r: [50, -34, 66, 34] }]; return s; });
  lv('boxjump:low', 'קפיצה לקופסה מכריעה', function () {
    /* מתחילים בכריעה נמוכה ונשארים בה רגע; הידיים על האגן כל הזמן, בלי תנופה */
    var L0 = stand(Object.assign({ hip: [-34, -48], torso: 34 }, ONHIP));
    var s = seq([L0, L0, stand(Object.assign({ hip: [38, -184], torso: 10, f1: [60, -72], fa1: 115 }, ONHIP)), stand(Object.assign({ hip: [54, -128], f1: [80, -55], torso: 26 }, ONHIP)), stand(Object.assign({ hip: [80, -180.8], f1: [80, -55] }, ONHIP))].concat(boxDown(55, ONHIP)), 5800);
    s.props = [{ k: 'box', r: [50, -55, 70, 55] }]; return s; });

  /* --- לאנג׳ --- */
  function lungeWalk(eq, back) {
    /* הולכים: כל צעד הוא לאנג׳ מלא, והרגל האחורית עוברת קדימה (או אחורה) לצעד הבא */
    var h = P1(eq), fr = [42, 0], bk = [-62, 0], sw = [8, -34];
    function low(a, b) { return Object.assign({ hip: [-10, -64], torso: 6, f1: a, f2: b, fa1: a === fr ? 90 : 125, fa2: b === fr ? 90 : 125, kb: '-', kb2: '-' }, h.h); }
    function up(a, b) { return Object.assign({ hip: [0, -124.6], torso: 4, f1: a, f2: b, fa1: a === sw ? 115 : 90, fa2: b === sw ? 115 : 90, kb: '-', kb2: '-' }, h.h); }
    var s = seq(back ? [low(fr, bk), up(sw, [0, 0]), low(bk, fr), up([0, 0], sw)] : [low(fr, bk), up([0, 0], sw), low(bk, fr), up(sw, [0, 0])], 4400); s.hold = h.hold; return s; }
  lv('lunge:walk', 'לאנג׳ הליכה', function (eq) { return lungeWalk(eq); });
  lv('lunge:back', 'לאנג׳ הליכה לאחור', function (eq) { return lungeWalk(eq, 1); });
  lv('lunge:rev', 'לאנג׳ הפוך', function (eq) {
    var h = P1(eq), ex = eq === 'cable' ? { h1: ['s', 40, 58], eb: 'D' } : h.h;
    var s = seq([stand(Object.assign({ kb2: '-', kb: '-' }, ex)), Object.assign({ hip: [-46, -64], torso: 9, f1: [0, 0], f2: [-100, 0], fa2: 126, kb: '-', kb2: '-' }, ex)], 3200);
    s.via = Object.assign({ hip: [-16, -112], torso: 7, f1: [0, 0], f2: [-54, -12], fa2: 118, kb: '-', kb2: '-' }, ex); s.hold = eq === 'cable' ? 'cable' : h.hold; if (eq === 'cable') s.cable = [150, -14]; return s; });
  lv('lunge:revdef', 'לאנג׳ הפוך מדפיסיט', function (eq) {
    var h = P1(eq), s = seq([stand(Object.assign({ hip: [0, -141.8], f1: [0, -16], kb2: '-', kb: '-' }, h.h)), Object.assign({ hip: [-46, -68], torso: 10, f1: [0, -16], f2: [-100, 0], fa2: 126, kb: '-', kb2: '-' }, h.h)], 3200);
    s.via = Object.assign({ hip: [-16, -122], torso: 7, f1: [0, -16], f2: [-56, -20], fa2: 118, kb: '-', kb2: '-' }, h.h); s.hold = h.hold; s.props = [{ k: 'box', r: [-22, -16, 52, 16] }]; return s; });
  lv('lunge:ffe', 'ספליט סקוואט עם רגל קדמית מוגבהת', function (eq) {
    var s = tw('lunge', eq, null, function (i) { return { hip: i ? [-8, -66] : [-6, -128], f1: [42, -18], kb: '-', kb2: '-' }; }); s.props = [{ k: 'box', r: [22, -18, 50, 18] }]; return s; });
  lv('lunge:hold', 'החזקה בלאנג׳', function (eq) { var h = P1(eq), A = Object.assign({ hip: [-10, -68], torso: 5, f1: [42, 0], f2: [-62, 0], fa2: 125, kb: '-', kb2: '-' }, h.h);
    var s = seq([A, Object.assign({}, A, { hip: [-10, -66] })], 3600); s.hold = h.hold; return s; });
  lv('lunge:goblet', 'לאנג׳ בגובלט', function (eq) { return gob(tw('lunge', eq, null, function () { return { h1: ['s', 22, 24], eb: 'D' }; }), eq); });
  lv('lunge@trx', '', function () { return straps(tw('lunge', 'bw', null, function (i) { return { h1: i ? ['s', 72, -8] : ['s', 60, 26], eb: 'D' }; }), 110); });
  lv('lunge:curtsy', 'לאנג׳ קידה', function (eq) {
    /* מלפנים: הרגל האחורית נחצית אל מאחורי הרגל הקדמית ולצד השני */
    var a = { h1: ['s', 30, 62], h2: ['s', -30, 62], eb: 'R', eb2: 'L' };
    var s = seq([fstand(Object.assign({ f1: [14, 0], f2: [-14, 0], th2: 1 }, a)), fstand(Object.assign({ hip: [6, -82], torso: 2, f1: [18, 0], f2: [70, -5], th: 0.36, th2: 1, shy: -5 }, a))], 3200);
    s.via = fstand(Object.assign({ hip: [4, -112], torso: 1, f1: [16, 0], f2: [22, -12], th: 0.8, th2: 1 }, a)); s.bk2 = 74; return front(s); });
  /* לאנג׳ צידי: רגל אחת נשארת במקום, השנייה פוסעת לצד — קודם שתי הרגליים החליקו */
  lv('fsidelunge', '', function (eq) {
    var w = eq === 'db' || eq === 'kb', hh = w ? { h1: ['s', 6, 34], h2: ['s', -6, 34], eb: 'D', eb2: 'D' } : { h1: ['s', 6, 36], h2: ['s', -6, 36], eb: 'D', eb2: 'D' };
    var s = seq([fstand(Object.assign({ f1: [16, 0], f2: [-16, 0] }, hh)), fstand(Object.assign({ hip: [-92, -76], torso: -5, shy: -4, f1: [16, 0], f2: [-128, 0] }, hh))], 3000);
    s.via = fstand(Object.assign({ hip: [-38, -114], torso: -3, f1: [16, 0], f2: [-84, -14] }, hh));
    if (w) { s.grip = true; s.xp = function (s, J) { var m = mMid(J.wrR, J.wrL); return eq === 'kb' ? [xi('kb', [m[0] + 4, m[1] - 4, m[2]])] : [xi('dbv', [m[0] + 4, m[1] + 9, m[2]])]; }; } return front(s); });
  lv('fsidelunge:cossack', 'סקוואט קוזאק', function () {
    /* עמידה רחבה קבועה, יורדים לצד אחד ואז לשני; הרגל השנייה ישרה */
    var hh = { h1: ['s', 6, 36], h2: ['s', -6, 36], eb: 'D', eb2: 'D' }, M = fstand(Object.assign({ hip: [0, -104], f1: [72, 0], f2: [-72, 0] }, hh));
    function sd(k) { return fstand(Object.assign({ hip: [52 * k, -55], torso: 7 * k, shy: -8, f1: [72, 0], f2: [-72, 0] }, hh)); }
    return front(seq([M, sd(-1), M, sd(1)], 5200)); });
  lv('fsidelunge:split', 'ספליט צידי', function () {
    var s = seq([fstand({ hip: [0, -109], f1: [75, 0], f2: [-75, 0], shy: -44, h1: ['s', 6, 78], h2: ['s', -6, 78], eb: 'R', eb2: 'L' }), fstand({ hip: [0, -61], f1: [122, 0], f2: [-122, 0], shy: -48, h1: ['s', 4, 85], h2: ['s', -4, 85], eb: 'R', eb2: 'L' })], 4200); return front(s); });
  /* בולגרי */
  lv('bulgarian:lean', 'סקוואט בולגרי עם הטיה קדימה', function (eq) { return tw('bulgarian', eq, null, function (i) { return i ? { torso: 38, hip: [-26, -68] } : { torso: 16, hip: [-8, -117] }; }); });
  lv('bulgarian@trx', '', function () {
    var s = tw('bulgarian', 'bw', null, function (i) { return Object.assign({ f2: i ? [-92, -44] : [-74, -48], kb2: '-' }, ONHIP); }); s.props = [];
    s.xp = function (s, J) { var a = J.ankL; return [mCab([a[0] - 2, a[1] - 5, a[2]], [-78, -330, a[2]], { w: 3, col: '#E0B04A', back: true }), mT(v3(a[0] - 8, a[1] + 4, a[2]), v3(a[0] + 5, a[1] - 7, a[2]), 5, { col: MS.rub, back: true })]; }; return s; });

  /* --- מדרגה ופיסטול --- */
  lv('stepup:high', 'עלייה על ספסל גבוה', function (eq) {
    var s = tw('stepup', eq, null, function (i) { return i ? { hip: [44, -201.8], f1: [48, -76], f2: [40, -84] } : { hip: [-8, -124.6], torso: 10, f1: [48, -76] }; }); s.props = [{ k: 'box', r: [22, -76, 80, 76] }]; return s; });
  lv('stepup:down', 'ירידה ממדרגה', function (eq) {
    /* מתחילים למעלה: רגל אחת נשארת על המדרגה ומורידה את השנייה לאט אל הרצפה מלפנים */
    var h = P1(eq), s = seq([stand(Object.assign({ hip: [30, -161.6], f1: [30, -36], f2: [40, -40], kb: '-', kb2: '-' }, h.h)), Object.assign({ hip: [6, -112], torso: 18, f1: [30, -36], f2: [66, -3], fa2: 100, kb: '-', kb2: '-' }, h.h)], 3400);
    s.hold = h.hold; s.props = [{ k: 'box', r: [-22, -36, 72, 36] }]; return s; });
  lv('stepup:rev', 'ירידה לאחור מספסל', function (eq) {
    var s = LVB.stepup(eq), d = s.dur, o = s; s = seq([s.kf[1].p, Object.assign({}, s.kf[0].p, { torso: 14, hip: [2, -123] })], d); s.hold = o.hold; s.props = o.props; return s; });
  lv('stepup:pet', 'פטרסן סטפ-אפ', function (eq) {
    /* העקב על המדרגה מורם והברך עוברת את הבהונות; עולים תוך כדי הורדת העקב */
    var h = P1(eq), s = seq([Object.assign({ hip: [-2, -121], torso: 5, f1: [16, -32], fa1: 128, f2: [-2, 0], fa2: 90, kb: '-', kb2: '-' }, h.h), Object.assign({ hip: [16, -147.6], torso: 1, f1: [16, -22], fa1: 90, f2: [24, -24], fa2: 96, kb: '-', kb2: '-' }, h.h)], 2600);
    s.hold = h.hold; s.props = [{ k: 'box', r: [8, -22, 60, 22] }]; return s; });
  lv('pistol:box', 'סקוואט רגל אחת לספסל', function (eq) {
    var s = tw('pistol', eq, null, function (i) { return i ? { hip: [-52, -62], torso: 34, f2: [66, -40], kb2: '-' } : { f2: [40, -26], kb2: '-' }; }); s.via = Object.assign({}, s.kf[0].p, { hip: [-32, -104], torso: 24, f2: [58, -34] }); s.props = [bench(-116, -54, 74), { k: 'legs', r: [-112, -54, 66, 54] }]; return s; });
  lv('pistol:post', 'פיסטול עם אחיזה', function () {
    var s = tw('pistol', 'bw', null, function (i) { return i ? { torso: 20, h1: [58, -142], h2: [58, -132], eb: 'D' } : { h1: [58, -142], h2: [58, -132], eb: 'D' }; });
    s.grip = true; s.gz = 4; s.xp = function () { return [mT(v3(64, 0), v3(64, -300), 9, { back: true }), mBox(44, 84, -4, 0, -20, 20, MS.steelD, { back: true })]; }; return s; });
  lv('pistol@trx', '', function () { return straps(tw('pistol', 'bw', null, function (i) { return i ? { torso: 22, h1: ['s', 84, -14] } : { hip: [-6, -125.4], torso: -3, h1: ['s', 62, 30], eb: 'D' }; }), 108); });
  lv('pistol:skater', 'סקוואט סקייטר', function () {
    return seq([stand({ f2: [-26, -34], fa2: 160, kb: '-', kb2: '-', h1: ['s', 40, 60], eb: 'D' }), { hip: [-42, -76], torso: 42, f1: [0, 0], f2: [-122, -40], fa2: 185, kb: '-', kb2: '-', h1: ['s', 76, 26], eb: 'D' }], 3000); });
  lv('pistol:shrimp', 'שרימפ סקוואט', function () {
    /* היד אוחזת בכף הרגל האחורית כל הדרך, והברך האחורית נוגעת ברצפה */
    return seq([stand({ torso: 8, f2: [-22, -118], fa2: 300, kb: '-', kb2: '-', h1: ['s', 70, 34], h2: [-24, -122], eb: 'D', eb2: 'L' }), { hip: [-46, -68], torso: 32, f1: [0, 0], f2: [-74, -76], fa2: 300, kb: '-', kb2: '-', h1: ['s', 80, 20], h2: [-74, -80], eb: 'D', eb2: 'L' }], 3200); });

  /* --- ציר ירך, דדליפט וסווינג --- */
  /* משקולת שמונחת לרוחב (על האגן, מאחורי הברך): מהצד רואים את הצלחת שלה */
  function dbz(x, y, o) { o = Object.assign({ fg: true }, o || {}); return [mT(v3(x, y, -15), v3(x, y, 15), 4, o), mDisc(v3(x, y), 10, -16, o), mDisc(v3(x, y), 10, 16, o)]; }
  lv('hinge:stiff', 'דדליפט רגליים ישרות', function (eq) {
    /* הברכיים כמעט ישרות כל הדרך — האגן זז פחות אחורה והגו יורד נמוך יותר */
    var s = tw('hinge', eq, null, function (i) { return i ? { hip: [-34, -121], torso: 84, h1: ['s', -14, 86] } : {}; });
    s.via = stand({ hip: [-17, -124.8], torso: 42, h1: ['s', -10, 87], eb: 'L' }); return s; });
  lv('hinge:one', 'דדליפט רומני ביד אחת', function (eq) {
    var s = tw('hinge', eq, null, function (i) { return { h2: ['h', 2, -20], eb2: 'L' }; }); s.via = Object.assign({}, s.via, { h2: ['h', 2, -20], eb2: 'L' });
    return hold2(s, 21, function (s, J) { return [xi(eq === 'kb' ? 'kb' : 'db', J.wrR)]; }); });
  lv('hinge:plane', 'מטוס ירך', function () {
    /* נשארים בציר על רגל אחת, הזרועות פרושות ככנפיים, והאגן והגו מסתובבים:
       סגור — היד הקרובה למטה והרחוקה למעלה; נפתחים אל הצופה — היד הקרובה עולה
       אל התקרה, הרחוקה יורדת, והרגל נפתחת איתן. באמצע (via) הזרועות פונות אל הצופה */
    var N = { hip: [-22, -121], torso: 74, f1: [-134, -92], f2: [0, 0], fa1: 178, fa2: 90, kb: '-', kb2: '-', ah: 0.24, fs: 0.24, h1: [76, -146], h2: [72, -148], eb: 'D', eb2: 'D' };
    var A = Object.assign({}, N, { ah: 0.62, fs: 0.62, f1: [-130, -80], h1: [52, -78], h2: [50, -214] }), B = Object.assign({}, N, { ah: 1, fs: 1, f1: [-138, -112], h1: [50, -240], h2: [50, -48] });
    var s = seq([A, B], 4200); s.via = N; s.on2 = true; return s; });   /* on2 — עומדים על הרגל הרחוקה (הצל מתחתיה) */
  lv('hinge@smith', '', function () { var s = LVB.hinge('smith'); s.hold = 'plate'; return s; });   /* קודם המוט לא היה בידיים */
  lv('hinge@kb', '', function () { var s = LVB.hinge('kb'); return both1(s, 'kb'); });
  lv('hinge:single@kb', '', function () { return both1(LVB.hinge('kb', 'single'), 'kb'); });
  function both1(s, eq, dy) { return hold2(s, 5, function (s, J) { var m = mMid(J.wrR, J.wrL); return [eq === 'db' ? xi('dbv', [m[0] + 1, m[1] + (dy || 13), 0]) : xi('kb', [m[0], m[1] + 2, 0])]; }); }
  lv('deadlift:hex', 'דדליפט מוט משושה', function () {
    /* עומדים בתוך המסגרת, הידיים בצדדים: אגן נמוך יותר וגו זקוף יותר ממוט רגיל */
    var A = stand({ hip: [-46, -67], torso: 45, h1: ['s', -5, 87], eb: 'L' }), B = stand({ h1: ['s', 2, 86], eb: 'L' });
    var s = seq([A, B], 3000); s.via = stand({ hip: [-38, -103], torso: 37, h1: ['s', -4, 87], eb: 'L' }); s.plateR = 28; s.hold = 'plate'; return s; });
  lv('deadlift:hexup', 'דדליפט מוט משושה, ידיות גבוהות', function () {
    var A = stand({ hip: [-42, -80], torso: 40, h1: ['s', -5, 87], eb: 'L' }), B = stand({ h1: ['s', 2, 86], eb: 'L' });
    var s = seq([A, B], 3000); s.via = stand({ hip: [-32, -108], torso: 31, h1: ['s', -4, 87], eb: 'L' }); s.plateR = 28; s.hold = 'plate'; s.hexUp = 16; return s; });
  lv('deadlift:def', 'דדליפט מדפיסיט', function (eq) {
    var s = seq([stand({ hip: [-52, -86], torso: 64, f1: [0, -14], h1: ['s', -9, 87], eb: 'L' }), stand({ hip: [0, -139.8], f1: [0, -14], h1: ['s', 4, 86], eb: 'L' })], 3000);
    s.via = stand({ hip: [-51, -119], torso: 59, f1: [0, -14], h1: ['s', -6, 87], eb: 'L' }); s.plateR = 28; s.hold = 'plate'; s.props = [{ k: 'box', r: [-22, -14, 50, 14] }]; return s; });
  lv('deadlift:rack', 'דדליפט מהמתקן', function (eq) {
    /* המוט מתחיל על הסיכות, מעט מעל הברך */
    var s = seq([stand({ hip: [-44, -110], torso: 46, h1: ['s', -6, 87], eb: 'L' }), stand({ h1: ['s', 4, 86], eb: 'L' })], 2600);
    s.hold = 'plate'; s.plateR = 28; s.rk = 'squat'; s.pins = 1; return s; });
  /* קטלבל או משקולת אחת נמוכים ממוט עם צלחות: האגן יורד עד שהמשקל מונח על הרצפה */
  lv('deadlift@kb', '', function () { return both1(tw('deadlift', 'kb', null, function (i) { return i ? {} : { hip: [-48, -72], torso: 60, h1: ['s', -8, 85] }; }), 'kb'); });
  function sumo1(eq) { var s = tw('deadlift', eq, 'sumo', function (i) { return i ? {} : { hip: [-38, -66], torso: 52, h1: ['s', -10, 87] }; }); s.via = stand({ hip: [-37, -97], torso: 44, h1: ['s', -6, 87], eb: 'L' }); return both1(s, eq); }
  lv('deadlift:sumo@kb', '', function () { return sumo1('kb'); });
  lv('deadlift:sumo@db', '', function () { return sumo1('db'); });
  /* בתחתית הקטלבל עובר גבוה בין הרגליים, מאחורי הברכיים. קודם הוא היה תלוי מול השוקיים — ובמבט מלפנים צוירו שניים */
  function swingB(eq) { var s = LVB.swing(eq); s.kf[0].p = Object.assign({}, s.kf[0].p, { h1: ['s', -64, 59] }); return s; }
  function kbAt(w, from) { var a = Math.atan2(w[1] - from[1], w[0] - from[0]); return xi('kb', w, { ang: a - Math.PI / 2, dc: [w[0] + 18 * Math.cos(a), w[1] + 18 * Math.sin(a), w[2]] }); }
  function kb2h(s, J) { var m = mMid(J.wrR, J.wrL); return [kbAt([m[0], m[1], 0], J.sc)]; }
  lv('swing', '', function (eq) { return hold2(swingB(eq), 6, kb2h); });
  lv('swing:us', 'סווינג אמריקאי', function (eq) {
    var s = swingB(eq); s = seq([s.kf[0].p, stand({ torso: 0, h1: ['s', 14, -85] })], 1900); s.via = stand({ hip: [-12, -123], torso: 22, h1: ['s', 78, 40] });
    return hold2(s, 6, kb2h); });
  function kbArm(J, h) { return kbAt(J['wr' + h], J['elb' + h]); }
  lv('swing:one', 'סווינג יד אחת', function (eq) {
    var s = swingB(eq); s.kf.forEach(function (k, i) { k.p = Object.assign({}, k.p, { h2: i ? ['s', -26, 78] : ['s', -78, 26] }); }); return hold2(s, 8, function (s, J) { return [kbArm(J, 'R')]; }); });
  lv('swing:alt', 'סווינג יד מחליפה', function (eq) {
    /* בשיא שתי הידיים נפגשות על הידית, והקטלבל עובר ליד השנייה */
    var b = swingB(eq), dn = b.kf[0].p, up = Object.assign({}, b.kf[1].p, { h2: ['s', 83, 8] }), fr = ['s', -78, 26];
    var s = seq([Object.assign({}, dn, { h2: fr }), up, Object.assign({}, dn, { h1: fr, h2: ['s', -64, 59] }), up], 3400);
    return hold2(s, 6, function (s, J) { var t = ((PH % 1) + 1) % 1; return [kbArm(J, t >= 0.25 && t < 0.75 ? 'L' : 'R')]; }); });

  /* --- היפ ת׳רסט וגשר --- */
  function onHip(s, k) { return add2(s, function (s, J) { var h = J.hc; return k === 'kb' ? [xi('kb', [h[0] + 6, h[1] - 38, 0])] : dbz(h[0] + 3, h[1] - 21); }); }
  var HTUP = [{ f2: [80, -95], fa2: 20, kb2: 'U' }, { f2: [100, -128], fa2: 20, kb2: 'U' }];
  lv('hipthrust:one', 'היפ ת׳רסט רגל אחת', function (eq) {
    var s = tw('hipthrust', 'bw', null, function (i) { return HTUP[i]; }); if (eq === 'db' || eq === 'kb') { s.kf.forEach(function (k) { k.p.h1 = ['h', 6, -16]; }); onHip(s, eq); } return s; });
  lv('hipthrust:bst', 'היפ ת׳רסט B-סטאנס', function (eq) { return tw('hipthrust', eq, null, function () { return { f1: [76, 0], f2: [44, -10], fa2: 135, kb2: 'U' }; }); });
  lv('hipthrust:frog', 'פרוג פאמפ', function (eq) {
    /* על הרצפה, כפות הרגליים צמודות והברכיים נפתחות לצדדים — לכן מהצד הירך נראית קצרה */
    var o = { f1: [50, -7], f2: [47, -7], fa1: 62, fa2: 62, tl: 0.62, tl2: 0.62, ss1: 0.8, ss2: 0.8, kb: 'U', kb2: 'U', eb: 'U', h1: eq === 'db' ? ['h', 2, -18] : [8, -3] };
    var s = seq([Object.assign({ hip: [0, -11], torso: -92 }, o), Object.assign({ hip: [2, -47], torso: -117 }, o)], 1900); s.soles = true;
    if (eq === 'db' || eq === 'kb') onHip(s, eq); return s; });
  lv('hipthrust@db', '', function () { return onHip(tw('hipthrust', 'bw', null, function () { return { h1: ['h', 6, -16] }; }), 'db'); });
  lv('hipthrust@kb', '', function () { return onHip(tw('hipthrust', 'bw', null, function () { return { h1: ['h', 8, -26] }; }), 'kb'); });
  lv('hipthrust@band', '', function () {
    return add2(tw('hipthrust', 'bw', null, function () { return {}; }), function (s, J) { return [loopK(J, 'R'), loopK(J, 'L')]; }); });
  lv('hipthrust@cable', '', function () { var s = tw('hipthrust', 'bw', null, function () { return { h1: ['h', 16, 6], eb: 'U' }; }); s.hold = 'cable'; s.cable = [176, -14];
    /* עמדת הכבל מסתירה את הספסל הרגיל — בלעדיו הגב היה באוויר */
    return add2(s, function () { var o = [mPad(v3(-120, -42), v3(-60, -42), 9, -17, 17, { back: true })]; [-113, -67].forEach(function (x) { [-13, 13].forEach(function (z) { o.push(mT(v3(x, -37, z), v3(x, -2, z), 6, { back: true })); }); }); return o; }); });
  lv('hipthrust@ball', '', function () { var s = tw('hipthrust', 'bw', null, function () { return {}; }); s.props = [{ k: 'ball', c: [-80, -25], r: 25 }]; return s; });
  lv('bridge:one', 'גשר על רגל אחת', function (eq) { return tw('bridge', eq, null, function (i) { return { f2: i ? [114, -102] : [90, -74], fa2: 22, kb2: 'U' }; }); });
  lv('bridge:march', 'גשר עם צעידה', function () {
    /* האגן נשאר למעלה, והברכיים עולות לסירוגין */
    var D = { hip: [0, -56], torso: -121, f1: [56, 0], f2: [52, 0], h1: [8, -3], kb: 'U', kb2: 'U', eb: 'U' }, up = [58, -114];
    return seq([D, Object.assign({}, D, { f1: up, fa1: 70, fa2: 90 }), D, Object.assign({}, D, { f2: up, fa1: 90, fa2: 70 })], 4400); });
  lv('bridge:feet', 'גשר עם רגליים על ספסל', function () {
    var o = { f1: [86, -46], h1: [6, -3], kb: 'U', eb: 'U' }, s = seq([Object.assign({ hip: [0, -11], torso: -92 }, o), Object.assign({ hip: [-8, -66], torso: -132 }, o)], 2800);
    s.props = [{ k: 'box', r: [66, -46, 58, 46] }]; return s; });
  function hamB(one) { var o = { f1: [118, -52], fa1: 8, h1: [4, -3], kb: 'U', eb: 'U' }, a = one ? { f2: [92, -96], fa2: 8, kb2: 'U' } : {}, b = one ? { f2: [92, -134], fa2: 8, kb2: 'U' } : {};
    var s = seq([Object.assign({ hip: [6, -11], torso: -92 }, o, a), Object.assign({ hip: [2, -56], torso: -121 }, o, b)], 2800); s.props = [{ k: 'box', r: [100, -46, 56, 46] }]; return s; }
  lv('bridge:ham', 'גשר המסטרינג', function () { return hamB(); });
  lv('bridge:ham1', 'גשר המסטרינג רגל אחת', function () { return hamB(1); });
  lv('bridge:hold', 'תנוחת הגשר', function (eq) { var b = LVB.bridge(eq).kf[1].p, s = seq([b, Object.assign({}, b, { hip: [0, -58] })], 4200); return s; });
  lv('bridge@bar', '', function (eq) { var s = tw('bridge', 'bw', null, function () { return { h1: ['h', 4, -8] }; }); s.hold = 'hipbar'; return s; });
  lv('bridge@db', '', function () { return onHip(tw('bridge', 'bw', null, function () { return { h1: ['h', 2, -18] }; }), 'db'); });
  lv('bridge@water', '', function () {
    /* שוכבים על פני המים, הכפות על הדופן: האגן עולה מהשקיעה עד קו ישר */
    var o = { f1: [96, -84], fa1: 0, kb: 'U', eb: 'D' }, s = seq([Object.assign({ hip: [-26, -58], torso: -70, h1: ['s', 40, 26] }, o), Object.assign({ hip: [-28, -86], torso: -90, h1: ['s', 50, 20] }, o)], 3200);
    s.props = [{ k: 'wall', x: 104 }]; s.water = -92; return s; });

  /* --- שוק וברך --- */
  function calfUp(eq, o, dx) { var h = holdFor(eq, 'side'), bar = eq === 'bar' || eq === 'smith', side = eq === 'db' || eq === 'kb';
    return bar || side ? { h: { h1: h.h, eb: h.eb || 'D' }, hold: h.hold } : { h: { h1: [60, -178], eb: 'D' }, hold: null, wall: 1 }; }
  lv('calf:step', 'עליות עקבים על מדרגה', function (eq) {
    /* קדמת כף הרגל על קצה המדרגה: העקב יורד מתחתיה ואז עולים עד הבהונות */
    var h = calfUp(eq), s = seq([stand(Object.assign({ hip: [0, -133.6], f1: [0, -8], fa1: 65 }, h.h)), stand(Object.assign({ hip: [4, -153.8], f1: [5, -28], fa1: 140 }, h.h))], 2400);
    s.hold = h.hold; s.props = [{ k: 'box', r: [8, -15, 44, 15] }]; if (h.wall) s.props.push({ k: 'wall', x: 70 }); return s; });
  lv('calf:one', 'עליות עקבים רגל אחת', function (eq) {
    var db = eq === 'db' || eq === 'kb', o = { f2: [-30, -40], fa2: 165, kb2: '-', h1: db ? HANG : ['s', 4, 84], h2: [58, -170], eb2: 'D' };
    var s = seq([stand(o), stand(Object.assign({}, o, { hip: [3, -139.8], f1: [4, -14], fa1: 142, f2: [-27, -54] }))], 2200); s.props = [{ k: 'wall', x: 68 }];
    return db ? hold2(s, 21, function (s, J) { return [xi(eq, J.wrR)]; }) : s; });
  lv('calf:bent', 'עליות עקבים בברכיים כפופות', function (eq) {
    var o = { torso: 6, h1: [60, -158], eb: 'D' }, s = seq([stand(Object.assign({ hip: [-22, -108] }, o)), stand(Object.assign({ hip: [-18, -122], f1: [4, -14], fa1: 142 }, o))], 2200); s.props = [{ k: 'wall', x: 70 }]; return s; });
  lv('calf@bw', '', function () { var o = { h1: [60, -170], eb: 'D' }, s = seq([stand(o), stand(Object.assign({ hip: [3, -139.8], f1: [4, -14], fa1: 142 }, o))], 2000); s.props = [{ k: 'wall', x: 70 }]; return s; });
  lv('calf@kb', '', function () { return both1(LVB.calf('kb'), 'kb'); });
  lv('calf:toeseat', 'הרמת אצבעות רגל בישיבה', function () {
    var S = { hip: [0, -62], torso: 0, f1: [56, 0], fa1: 90, h1: ['s', 40, 66], kb: 'U', eb: 'D' }, s = seq([S, Object.assign({}, S, { fa1: 52 })], 2200); s.props = [{ k: 'seat' }]; return s; });
  /* הירך צמודה למושב ורק השוק נעה: via מוליך את כף הרגל בקשת סביב הברך. בקו ישר הברך התרוממה מהמושב באמצע הדרך */
  function arcV(s, f1, f2) { s.via = Object.assign({}, s.kf[0].p, { f1: f1, f2: f2 }); return s; }
  /* שתי הברכיים מתיישרות: הברך הרחוקה נשארה כפופה בשיא */
  lv('legext', '', function (eq) { return eq === 'ball' ? arcV(LVB.legext(eq), [111, -27], [58, 0]) : arcV(tw('legext', eq, null, function (i) { return i ? { f2: [120, -80] } : { f2: [57, -2] }; }), [111, -27], [106, -29]); });
  lv('legcurl', '', function (eq) { return eq === 'machine' || eq === 'db' || eq === 'bw' ? arcV(tw('legcurl', eq, null, function (i) { return { f2: i ? [73, -122] : [128, -60] }; }), [119, -100], [114, -101]) : LVB.legcurl(eq); });
  lv('legcurl:seated', '', function (eq) { return arcV(tw('legcurl', eq, 'seated', function (i) { return { f2: i ? [27, -2] : [120, -62] }; }), [96, -14], [90, -14]); });
  ['machine', 'bw'].forEach(function (e) { lv('legpress@' + e, '', function (eq) { return tw('legpress', eq, null, function (i) { return i ? {} : { f2: [91, -121] }; }); }); });
  lv('legext:one', 'פשיטת ברך רגל אחת', function (eq) { return arcV(tw('legext', eq, null, function () { return { f2: [58, -2], fa2: 90, kb2: 'U' }; }), [111, -27], [58, -2]); });
  lv('legcurl:one', 'כפיפת ברך רגל אחת', function (eq) { var s = tw('legcurl', eq, null, function () { return { f2: [134, -60], fa2: 180, kb2: 'D' }; }); if (eq === 'machine') s.mk = 'legcurl'; return arcV(s, [119, -100], [134, -60]); });
  lv('legcurl:ball1', 'כפיפת ברך על רגל אחת', function (eq) { return tw('legcurl', eq === 'ball' ? 'ball' : 'other', 'ball', function (i) { return { f2: i ? [80, -138] : [98, -106], fa2: 12, kb2: 'U' }; }); });
  lv('legcurl@band', '', function () {
    var s = arcV(tw('legcurl', 'bw', null, function (i) { return { f2: i ? [73, -122] : [128, -60] }; }), [119, -100], [114, -101]); s.hold = null;
    s.xp = function (s, J) { return [mT(v3(184, 0), v3(184, -58), 8, { back: true })].concat(['R', 'L'].map(function (q) { var a = J['ank' + q]; return xb([a[0] + 2, a[1] - 3, a[2]], [184, -36, a[2] * 0.4]); })); }; return s; });
  lv('legpress:one', 'לחיצת רגליים רגל אחת', function (eq) { var s = tw('legpress', eq, null, function () { return { f2: [62, -2], fa2: 90, kb2: 'U' }; }); s.one = true; s.mk = 'legpress'; return s; });
  /* כפות נמוכות על הפלטה: s.low — כמה הכפות נמוכות ממרכז המשטח. הירך פחות סגורה והברך מתכופפת יותר */
  lv('legpress:low', 'לחיצת רגליים עם כפות נמוכות', function (eq) { var s = tw('legpress', eq, null, function (i) { return i ? {} : { f2: [101, -109] }; }); s.low = 17; s.mk = 'legpress'; return s; });

  /* --- עכוז --- */
  /* הכף ממשיכה את השוק על הרצפה (לא נכנסת מתחתיה), ולמעלה הסוליה אל התקרה */
  lv('kickbackleg@bw', '', function () { return tw('kickbackleg', 'bw', null, function () { return { fa1: 270, fa2: 270 }; }); });
  lv('hydrant', '', function (eq) { return Object.assign(tw('hydrant', eq, null, function () { return { fa1: 270, fa2: 270 }; }), { view0: 'back' }); });
  lv('kickbackleg@db', '', function () {
    /* הברך נשארת כפופה כל הדרך — אחרת המשקולת נופלת */
    var s = tw('kickbackleg', 'bw', null, function (i) { return i ? { f1: [-146, -122], kb: '-', fa1: 270, fa2: 270 } : { f1: [-128, -10], kb: '-', fa1: 270, fa2: 270 }; });
    return add2(s, function (s, J) { var k = J.kneeR, a = u2(k, J.hipR), b = u2(k, J.ankR), n = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(n[0], n[1]) || 1; return dbz(k[0] + n[0] / l * 17, k[1] + n[1] / l * 17).map(function (p) { if (p.c) p.c = [p.c[0], p.c[1], 0]; p.z = p.z == null ? p.z : p.z * 0.7 + k[2]; if (p.a) { p.a = v3(p.a[0], p.a[1], k[2] - 11); p.b = v3(p.b[0], p.b[1], k[2] + 11); } return p; }); }); });
  lv('kickbackleg@smith', '', function () {
    /* כף הרגל דוחפת את המוט ישר למעלה */
    var s = tw('kickbackleg', 'bw', null, function (i) { return { f1: i ? [-112, -122] : [-112, -68], fa1: 270, fa2: 270, kb: 'D', kb2: 'D' }; });
    s.hold = 'back'; s.mk = 'smith'; s.bc = function (s, J) { return v3(J.ankR[0] - 6, J.ankR[1] - 7, 0); }; s.grip = false; return s; });
  lv('kickbackleg:stand@db', '', function () {
    var o = { torso: 32, f2: [0, 0], kb2: '-', kb: '-', h1: [72, -118], h2: [72, -118], eb: 'D', eb2: 'D' };
    var s = seq([stand(Object.assign({ hip: [-14, -124.6], f1: [-70, -56], fa1: 175, fa2: 90 }, o)), stand(Object.assign({ hip: [-14, -124.6], f1: [-108, -112], fa1: 185, fa2: 90 }, o))], 2400);
    s.props = [{ k: 'box', r: [60, -112, 44, 112] }];
    return add2(s, function (s, J) { var k = J.kneeR, a = u2(k, J.hipR), b = u2(k, J.ankR), n = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(n[0], n[1]) || 1, x = k[0] + n[0] / l * 17, y = k[1] + n[1] / l * 17;
      return [mT(v3(x, y, k[2] - 11), v3(x, y, k[2] + 11), 4, { fg: true }), mDisc(v3(x, y), 10, k[2] - 11, { fg: true }), mDisc(v3(x, y), 10, k[2] + 11, { fg: true })]; }); });
  lv('sidelying:clam', 'קלאמשל', function (eq) {
    /* שוכבים על הצד מול הצופה, ברכיים כפופות קדימה (הירך מתקצרת). הכפות צמודות והברך העליונה נפתחת */
    var o = { hip: [0, -16], torso: -90, f1: [88, -13], f2: [88, -5], kb: 'U', kb2: 'D', h1: ['h', -20, -14], eb: 'U', h2: ['s', -40, 6], eb2: 'U', fa1: 90, fa2: 90, th2: 0.74, ss2: 0.7 };
    var s = seq([Object.assign({ th: 0.74, ss1: 0.7 }, o), Object.assign({ th: 0.92, ss1: 0.92 }, o)], 2400); s.kf[1].p.f1 = [86, -14];
    return front(s); });
  lv('flegside:swing', 'נדנוד רגל לצדדים', function () {
    var o = { f2: [-14, 0], h1: ['s', 44, 70], h2: ['s', -40, 76] };
    return front(seq([fstand(Object.assign({ hip: [-4, -125], torso: 2, f1: ['h', -42, 108] }, o)), fstand(Object.assign({ hip: [-8, -125], torso: -7, f1: ['h', 111, 76] }, o))], 1500)); });
  /* גומיית לולאה מעל הברכיים: רצועה על כל ירך וקו מתוח ביניהן */
  function loopK(J, q) { var h = J['hip' + q], k = J['knee' + q], d = u2(h, k), c = [k[0] - d[0] * 14, k[1] - d[1] * 14]; return mT(v3(c[0] - d[1] * 9, c[1] + d[0] * 9, k[2]), v3(c[0] + d[1] * 9, c[1] - d[0] * 9, k[2]), 6, { col: '#E0533D', fg: q === 'R', back: q === 'L' }); }
  function bandK(s) { return add2(s, function (s, J) { function m(q) { return mMid(J['knee' + q], J['hip' + q], 0.22); } return [loopK(J, 'R'), loopK(J, 'L'), xb(m('R'), m('L'), { w: 3 })]; }); }
  function lowWalk(ph, wide) { return function (u) { var q = ph(u), a = step1(q, 24, 12, 0.62), b = step1(q + 0.5, 24, 12, 0.62);
    return { hip: [-12, -106], torso: 20, f1: a.f, f2: b.f, fa1: Math.min(112, a.a), fa2: Math.min(112, b.a), kb: '-', kb2: '-', h1: ['s', 26, 34], h2: ['s', 22, 36], eb: 'D', eb2: 'D' }; }; }
  lv('fsidewalk:monster', 'הליכת מפלצת', function (eq) { var s = cyc(16, 2200, lowWalk(function (u) { return u; })); s.wide = 16; return bandK(s); });
  lv('walk@band', '', function () { var s = cyc(24, 5600, lowWalk(function (u) { return (1 - Math.cos(u * Math.PI * 2)) * 0.75; })); s.wide = 8; return bandK(s); });
  lv('fsidewalk:sumo', 'הליכת סומו', function (eq) {
    /* אגן נמוך ועמידה רחבה כל הזמן, צעד לצד וצעד סוגר */
    var h = { h1: ['s', 8, 40], h2: ['s', -8, 40], eb: 'R', eb2: 'L' };
    var s = seq([fstand(Object.assign({ hip: [0, -86], f1: [46, 0], f2: [-46, 0], shy: -6 }, h)), fstand(Object.assign({ hip: [14, -86], f1: [88, 0], f2: [-46, 0], shy: -6 }, h)), fstand(Object.assign({ hip: [44, -86], f1: [88, 0], f2: [0, 0], shy: -6 }, h))], 2700);
    s.hold = eq === 'band' ? 'bandknee' : null; return front(s); });
  lv('fhipmachine:add', 'מקרבים', function (eq) { var s = LVB.fhipmachine(eq); s.kf = [{ t: 0, p: s.kf[1].p }, { t: 0.5, p: s.kf[0].p }]; return s; });
  lv('fhipmachine:lean', 'מרחיקים בהטיה קדימה', function (eq) { return tw('fhipmachine', eq, null, function () { return { shy: -20, h1: ['s', 24, 58], h2: ['s', -24, 58] }; }); });

  /* --- תיקוני תנוחה בתנועות הרגילות --- */
  /* רוורס היפר והרחקות: הרגל נשארת ישרה ונעה בקשת סביב האגן (קודם הברך התכופפה באמצע הדרך) */
  lv('revhyper', '', function (eq) {
    var s = tw('revhyper', eq, null, function (i) { return i ? { f1: ['h', -125, -7], fa1: 180, kb: '-' } : { f1: ['h', -12, 121], fa1: 95, kb: '-' }; });
    if (eq === 'machine') s.xp = function (s, J) { var a = mMid(J.ankR, J.ankL), p = v3(12, -108, 0), d = u2(p, a), n = [d[1], -d[0]], e = [a[0] - d[0] * 6 - n[0] * 11, a[1] - d[1] * 6 - n[1] * 11], B = { back: true };
      return [mDisc(v3(p[0], p[1]), 7, 30, B), mT(v3(p[0], p[1], 30), v3(e[0], e[1], 30), 7, B), mT(v3(p[0], p[1], -30), v3(e[0], e[1], -30), 7, B), mRoll(e, 7, -26, 26, { fg: true })].concat(mPlates(v3(p[0] + (e[0] - p[0]) * 0.62, p[1] + (e[1] - p[1]) * 0.62), 34, 17, B)); }; return s; });
  lv('fsidelie', '', function (eq) { return tw('fsidelie', eq, null, function (i) { return { f1: i ? ['h', 112, -66] : ['h', 124, -3] }; }); });
  lv('flegside', '', function (eq) { return tw('flegside', eq, null, function (i) { return { f1: i ? ['h', 92, 95] : ['h', 20, 121] }; }); });
  /* הרגל הקרובה בועטת, והכבל מחובר לקרסול שלה (קודם הכבל היה על רגל העמידה) */
  function kickS(eq) { return tw('kickbackleg', eq, null, function (i) { return Object.assign({ f2: [-4, 0], fa2: 90, kb2: '-', kb: '-' }, i ? { torso: 26, f1: ['h', -84, 88], fa1: 132 } : { torso: 16, f1: ['h', -4, 121], fa1: 90 }); }); }
  function floorBand(s, x, y) { s.hold = null; return add2(s, function (s, J) { return [xb([J.ankR[0], J.ankR[1] - 3, J.ankR[2]], [x, y, J.ankR[2]]), mDisc(v3(x, y), 5, J.ankR[2], { col: MS.steelD, back: true })]; }); }
  lv('kickbackleg@cable', '', kickS);
  lv('kickbackleg@band', '', function (eq) { return floorBand(kickS(eq), 66, -7); });
  lv('kickbackleg@machine', '', function () {
    var s = kickS('machine'); s.hold = null; s.kf.forEach(function (k) { k.p.h1 = [58, -168]; k.p.eb = 'D'; }); s.grip = true; s.mk = 'kickm'; return s; });
  /* רגל העמידה על כל כף הרגל, לא על קצות האצבעות */
  lv('legcurl:stand', '', function (eq) { var c = eq === 'cable' || eq === 'band', s = tw('legcurl', eq, 'stand', function (i) { return c ? { f1: i ? [-56, -84] : [2, -2], f2: [-6, 0], fa1: i ? 175 : 90, fa2: 90, kb: '-', kb2: '-' } : { fa2: 90 }; });
    /* via — כף הרגל בקשת סביב הברך; בקו ישר הירך זזה קדימה באמצע הדרך */
    s.via = Object.assign({}, s.kf[0].p, { f1: [-47, -29], fa1: 142 }); if (eq !== 'db') return eq === 'band' ? floorBand(s, 80, -8) : s;
    /* המשקולת צמודה לכף הרגל שעובדת בלבד — מלפנים היא נשארה על הרצפה, בין שתי הכפות */
    s.hold = null; return add2(s, function (s, J) { var a = J.ankR, m = mMid(a, J.toeR, 0.35), f = { fg: true }; return [mT(v3(m[0], m[1], a[2] - 12), v3(m[0], m[1], a[2] + 12), 4, f), mDisc(v3(m[0], m[1]), 9, a[2] - 12, f), mDisc(v3(m[0], m[1]), 9, a[2] + 12, f)]; }); });
  lv('goodmorning@db', '', function () { return hold2(tw('goodmorning', 'bw', null, function () { return { h1: ['s', 14, 5], eb: 'D' }; }), 21, function (s, J) { return [xi('db', J.wrR), xi('db', J.wrL)]; }); });
  /* האגן נע בקשת סביב הברך, והברך לא שוקעת לתוך הרצפה באמצע הדרך (via) */
  function kneelV(eq, v) {
    var s = tw('nordic', eq, v, function () { return { fa1: 270 }; }), a = (v ? -18 : 26), r = a * Math.PI / 180;
    s.via = Object.assign({}, s.kf[0].p, { hip: [64 * Math.sin(r), -64 * Math.cos(r)], torso: a }); return s; }
  lv('nordic', '', function (eq) { return kneelV(eq, null); });
  lv('nordic:rev', '', function (eq) { return kneelV(eq, 'rev'); });
  lv('nordic@machine', '', function () {
    /* על המכונה: הברכיים מאחורי הכרית והקרסוליים נעולים, הגוף יורד ישר עד אופקי */
    function k(a) { var r = a * Math.PI / 180; return { hip: [64 * Math.sin(r), -84 - 64 * Math.cos(r)], torso: a, f1: [-61, -90], kb: 'D', kb2: 'D', fa1: 180, h1: ['s', 16, 30], eb: 'D' }; }
    var s = seq([k(2), k(82)], 3400); s.via = k(42); s.mk = 'ghr'; return s; });
  lv('hipthrust@machine', '', function () { var s = tw('hipthrust', 'bw', null, function () { return { h1: ['h', -14, -16], eb: 'U' }; }); s.mk = 'thrust'; s.grip = true; return s; });

  /* --- ריצה --- */
  function slope(s, k, dy, dt) { var a = Math.atan(k) * 180 / Math.PI; s.kf.forEach(function (q) { var p = q.p = Object.assign({}, q.p); ['f1', 'f2'].forEach(function (f) { p[f] = [p[f][0], p[f][1] - dy - k * p[f][0]]; }); p.fa1 -= a; p.fa2 -= a; p.hip = [p.hip[0], p.hip[1] - dy]; p.torso += dt; }); return s; }
  lv('run@bike', '', function () { return slope(toes(LVB.run('bike')), 0, 13, 0); });   /* הכפות על המסוע, לא שקועות בו */
  lv('run@bw', '', function () { var s = LVB.run('bw'); s.props = []; return s; });
  lv('run:hill', 'ספרינט בעלייה', function () {
    var s = toes(LVB.run('bw')); s.props = []; s.dur = 760; slope(s, 0.22, 27, 12);
    s.xp = function () { var o = []; for (var x = -120; x < 120; x += 20) o.push(mBox(x, x + 21, 0, -25 - 0.22 * x + 5, -36, 36, '#2F3138', { back: true })); o.push(mPad(v3(-120, 3.5), v3(120, -49), 7, -36, 36, { col: '#4A4D58', back: true })); return o; }; return s; });
  lv('run:knees', 'היי ניז במקום', function () {
    /* במקום: רגל אחת על הבהונות, הברך השנייה עולה עד גובה האגן */
    var S = [0, -8], K = [50, -80];
    function p(f1, f2, y, a1, a2, w) { return { hip: [-2, y], torso: 2, f1: f1, f2: f2, fa1: a1, fa2: a2, kb: '-', kb2: '-', h1: ['s', 14 - 36 * w, 54], h2: ['s', 14 + 36 * w, 54], eb: '+', eb2: '+' }; }
    var s = seq([p(S, K, -131, 125, 100, 1), p([4, -30], [22, -34], -137, 140, 120, 0), p(K, S, -131, 100, 125, -1), p([22, -34], [4, -30], -137, 120, 140, 0)], 720); s.cyc = true; return s; });
  lv('run:askip', 'דילוג A', function () {
    /* דילוג: ניתור קטן על רגל העמידה בזמן שהברך השנייה למעלה, ואז מחליפים */
    function p(f1, f2, y, a1, a2, w) { return { hip: [0, y], torso: 4, f1: f1, f2: f2, fa1: a1, fa2: a2, kb: '-', kb2: '-', h1: ['s', 12 - 40 * w, 56], h2: ['s', 12 + 40 * w, 56], eb: '+', eb2: '+' }; }
    var a = [[[6, 0], [26, -44], -124, 90, 115, 0.6], [[-2, -30], [54, -90], -150, 150, 100, 1], [[0, 0], [30, -40], -123, 90, 95, 0.4]], q = a.map(function (x) { return p.apply(null, x); });
    a.forEach(function (x) { q.push(p(x[1], x[0], x[2], x[4], x[3], -x[5])); }); var s = seq(q, 1500); s.cyc = true; return s; });
  lv('run:shuttle', 'ריצת שאטל', function () {
    /* רצים אל הקו, בולמים, יורדים ונוגעים בו ביד, מסתובבים ורצים אל הקו השני. המצלמה הולכת עם הרץ, והקו מתקרב אליו */
    var r = LVB.run('bw').kf.map(function (k) { return k.p; }), H = 12, a = ['s', 38, 48], b = ['s', -34, 64];
    var T = { hip: [-14, -62], torso: 71, f1: [36, 0], f2: [-108, 0], fa1: 90, fa2: 130, h1: [68, -4], h2: ['s', -58, 44] };
    var half = [{ hip: [-6, -106], torso: 34, f1: [-52, -9], f2: [20, -42], fa1: 148, fa2: 112, h1: a, h2: b }, r[2], r[3], r[0], r[1], r[2], r[3],
      { hip: [-14, -108], torso: -2, f1: [44, -1], f2: [-40, -10], fa1: 76, fa2: 130, h1: ['s', 24, 56], h2: ['s', 30, 50] }, { hip: [-14, -84], torso: 40, f1: [38, 0], f2: [-88, -2], fa1: 90, fa2: 130, h1: ['s', 40, 66], h2: ['s', -40, 60] }, T, T,
      { hip: [-4, -108], torso: 26, f1: [20, 0], f2: [-34, -3], fa1: 90, fa2: 118, h1: ['s', 20, 68], h2: ['s', -10, 70] }].map(function (p) { return Object.assign({}, p, { kb: '-', kb2: '-', eb: '+', eb2: '+' }); });
    var s = toes(seq(half.concat(half), 6000)); s.cyc = true; s.props = [];
    s.spin = function (t) { t = t % 1; function k(a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); } return Math.cos((k(0.464, 0.5) - k(0.964, 1)) * Math.PI); };
    s.xp = function () { var t = ((PH % 1) + 1) % 1, o = [], B = { back: true }, V = 66 * 2 * H, fr = /front|back/.test(s.view || ''), z = fr ? -40 : -18;
      [0, 1].forEach(function (i) { var q = (t + i * 0.5) % 1, sg = i && !fr ? -1 : 1, x = 70 + V * (q < 0.5 ? Math.max(0, 7 / 24 - q) : q - 0.5); if (x > 190) return; x *= sg;
        o.push(mBox(x - 5, x + 5, 0, 4, -44, 44, '#E0B04A', B), mT(v3(x + sg * 14, 1, z), v3(x + sg * 14, -5, z), 15, { back: true, col: '#C7462F' }), mT(v3(x + sg * 14, -5, z), v3(x + sg * 14, -19, z), 8, { back: true, col: '#E0533D' })); }); return o; }; return s; });
  lv('run@trx', '', function () {
    /* נשענים קדימה אל הרצועות; מלאנג׳ אחורי נוהגים את הברך קדימה */
    var A = { hip: [-8, -88], torso: 34, f1: [0, 0], f2: [-92, 0], fa2: 130, kb: '-', kb2: '-', h1: ['s', 22, 26], eb: 'D' };
    return straps(seq([A, Object.assign({}, A, { hip: [38, -119], torso: 30, f1: [0, -4], fa1: 105, f2: [82, -66], fa2: 100 })], 1700), -120, -340, 1); });
  lv('run@water', '', function () {
    /* מים עמוקים: הגוף זקוף וצף עם חגורה, הרגליים רצות בלי לגעת ברצפה */
    var F = [[20, 96, 95], [-8, 122, 110], [-52, 96, 165], [-34, 66, 165], [22, 58, 120], [42, 70, 95]], s = cyc(6, 1500, function (u) { var i = Math.round(u * 6) % 6, a = F[i], b = F[(i + 3) % 6], w = Math.cos(u * Math.PI * 2 + 0.5);
      return { hip: [0, -152], torso: 6, f1: ['h', a[0], a[1]], f2: ['h', b[0], b[1]], fa1: a[2], fa2: b[2], kb: '-', kb2: '-', h1: ['s', 10 - 42 * w, 52], h2: ['s', 10 + 42 * w, 52], eb: '+', eb2: '+' }; });
    s.water = -222; s.xp = function (s, J) { var h = J.hc; return [mPad(v3(h[0] - 15, h[1] - 26), v3(h[0] + 17, h[1] - 22), 15, -16, 16, { col: '#3E7CB1', fg: true })]; }; return s; });
  function harness(s, J) { var h = J.hc; return mPad(v3(h[0] - 14, h[1] - 14), v3(h[0] + 15, h[1] - 10), 7, -15, 15, { col: '#3A3D46', fg: true }); }
  function sledAt(x, h) { var o = [], b = { back: true }; [-22, 22].forEach(function (z) { o.push(mT(v3(x - 34, -3, z), v3(x + 34, -3, z), 7, b), mT(v3(x - 34, -3, z), v3(x - 40, -10, z), 6, b)); if (h) o.push(mT(v3(x - 26, -5, z), v3(x - 26, -h, z), 6, b)); });
    o.push(mBox(x - 28, x + 28, -14, -8, -20, 20, MS.steelD, b)); [0, 7, 14].forEach(function (k) { o.push(mBox(x - 20, x + 20, -20 - k, -15 - k, -20, 20, k % 2 ? '#2A2B31' : '#35373F', b)); }); o.push(mT(v3(x, -14), v3(x, -46), 5, b)); return o; }
  lv('run:tow', 'ספרינט בהתנגדות', function (eq) {
    var s = tw('run', 'bw', null, function (i, p) { return { torso: 24, hip: [6, p.hip[1] + 2] }; }); s.props = [];
    s.xp = eq === 'band' ? function (s, J) { var h = J.hc; return [harness(s, J), xb([h[0] - 13, h[1] - 11, 8], [-150, -112, 4], { back: true, fg: false }), xb([h[0] - 13, h[1] - 11, -8], [-150, -112, -4], { back: true, fg: false }), mGrip(v3(-150, -112, -12), v3(-150, -112, 12), { back: true })]; }
      : function (s, J) { var h = J.hc; return [harness(s, J), mCab(v3(h[0] - 13, h[1] - 11), v3(-92, -14), { w: 2.5, col: '#E0B04A', back: true })].concat(sledAt(-128, 0)); }; return s; });

  /* --- מזחלת --- */
  function sledCyc(o, dir) { return cyc(12, o.dur, function (u) { function leg(q) { q = ((dir < 0 ? 1 - q : q) % 1 + 1) % 1; var S = o.S, d = 0.55; if (q < d) return { f: [o.c + S - 2 * S * q / d, o.toe], a: o.fa }; var w = (q - d) / (1 - d); return { f: [o.c - S + 2 * S * smooth(w), o.toe - o.up * Math.sin(Math.PI * w)], a: o.fa + 14 * Math.sin(Math.PI * w) }; }
    var a = leg(u), b = leg(u + 0.5); return { hip: o.hip, torso: o.torso, f1: a.f, f2: b.f, fa1: a.a, fa2: b.a, kb: '-', kb2: '-', h1: o.h, eb: o.eb || 'D' }; }); }
  lv('sled', '', function () { var s = sledCyc({ dur: 1500, S: 46, c: -22, toe: -10, fa: 126, up: 34, hip: [0, -100], torso: 52, h: ['s', 56, 14] }, 1); s.grip = true; s.gz = 22;
    s.xp = function (s, J) { return sledAt(J.wrR[0] + 28, 168); }; return s; });
  lv('sled:arms', 'דחיפת מזחלת בזרועות ישרות', function () { var s = sledCyc({ dur: 1500, S: 46, c: -30, toe: -10, fa: 126, up: 34, hip: [0, -99], torso: 58, h: ['s', 84, -20] }, 1); s.grip = true; s.gz = 22;
    s.xp = function (s, J) { return sledAt(J.wrR[0] + 28, 180); }; return s; });
  lv('sled:pull', 'משיכת מזחלת', function () {
    /* הפנים אל המזחלת, הולכים אחורה: גו נשען לאחור, ברכיים כפופות וזרועות ישרות */
    var s = sledCyc({ dur: 1700, S: 22, c: 6, toe: 0, fa: 92, up: 12, hip: [-22, -100], torso: -8, h: ['s', 78, 36] }, -1);
    return hold2(s, 12, function (s, J) { return [J.wrR, J.wrL].map(function (w) { return mCab(w, [104, -16, w[2]], { w: 3, col: '#E0B04A', fg: true }); }).concat(sledAt(142, 0)); }); });

  /* --- הליכה --- */
  function walkP(o) { return function (u) { var a = step1(u, o.S, o.up, 0.6, o.fa), b = step1(u + 0.5, o.S, o.up, 0.6, o.fa), w = Math.cos(u * Math.PI * 2) * (o.arm == null ? 1 : o.arm);
    var h = o.h ? { h1: o.h, h2: o.h2 || o.h, eb: 'D', eb2: 'D' } : o.bent ? { h1: ['s', 14 - 34 * w, 54], h2: ['s', 14 + 34 * w, 54], eb: '+', eb2: '+' } : { h1: ['s', -16 * w, 84], h2: ['s', 16 * w, 84], eb: '+', eb2: '+' };
    return Object.assign({ hip: [o.x || 0, o.y + 2 * Math.cos(u * Math.PI * 4)], torso: o.t == null ? 3 : o.t, f1: [a.f[0], a.f[1] - (o.lift || 0)], f2: [b.f[0], b.f[1] - (o.lift || 0)], fa1: o.fa || a.a, fa2: o.fa || b.a, kb: '-', kb2: '-' }, h); }; }
  lv('walk:toe', 'הליכה על בהונות', function (eq) { var w = eq === 'db' || eq === 'kb', s = cyc(12, 1500, walkP({ S: 22, up: 12, y: -134, lift: 13, fa: 138, h: w ? ['s', 2, 86] : null })); if (w) s.hold = 'hand'; return s; });
  lv('walk:heel', 'הליכה על עקבים', function () { return cyc(12, 1500, walkP({ S: 20, up: 10, y: -124, fa: 52 })); });
  lv('walk:brisk', 'הליכה מהירה', function () { return cyc(12, 1050, walkP({ S: 38, up: 14, y: -119, t: 6, bent: 1 })); });
  lv('walk:tread', 'הליכה בשיפוע', function () { var s = slope(cyc(12, 1400, walkP({ S: 30, up: 13, y: -120, t: 4, bent: 1 })), 0.17, 30, 5); s.mk = 'treadinc'; return s; });
  lv('walk:kb', 'הליכת חקלאי בקטלבלים', function () { return hold2(LVB.walk('kb'), 21, function (s, J) { return [xi('kb', J.wrR), xi('kb', J.wrL)]; }); });
  lv('walk:one', 'הליכת מזוודה', function (eq) { var s = tw('walk', eq, null, function (i) { return { h2: ['s', [14, 0, -14, 0][i], 84] }; }); return hold2(s, 21, function (s, J) { return [xi(eq === 'db' ? 'db' : 'kb', J.wrR)]; }); });
  lv('walk@other', '', function () { var s = cyc(12, 1700, walkP({ S: 27, up: 13, y: -121, t: 1, h: ['s', 32, 40], h2: ['s', 32, 28] })); s.gz = 6; s.xp = function (s, J) { return [xi('bag', [J.sc[0] + 25, J.sc[1] + 30, 0], { bs: true, wd: 14, h: 32 })]; }; return s; });
  lv('walk:ellip', 'אליפטיקל', function () {
    /* הכפות לא עוזבות את הדוושות, הידיים דוחפות ומושכות את המוטות */
    var s = cyc(12, 1500, function (u) { var a = u * Math.PI * 2; function f(q) { return [30 * Math.cos(q), -30 + 10 * Math.sin(q)]; } var w = Math.cos(a);
      return { hip: [-6, -147], torso: 3, f1: f(a), f2: f(a + Math.PI), fa1: 96 - 8 * w, fa2: 96 + 8 * w, kb: '-', kb2: '-', h1: ['s', 52 - 18 * w, 30], h2: ['s', 52 + 18 * w, 30], eb: '+', eb2: '+' }; }); s.mk = 'ellip'; s.grip = true; s.gz = 24; return s; });
  function climbS(o) { return cyc(16, o.dur, function (u) { function leg(q) { q = ((q % 1) + 1) % 1; var d = 0.56; if (q < d) return { f: [32 - 72 * q, -62 + 60 * q], a: 90 + (q > 0.42 ? (q - 0.42) / 0.14 * 28 : 0) }; var w = (q - d) / (1 - d), m = smooth(w), x0 = 32 - 72 * d, y0 = -62 + 60 * d; return { f: [x0 + (32 - x0) * m, y0 + (-62 - y0) * m - 20 * Math.sin(Math.PI * w)], a: 118 - 28 * m }; }
    var a = leg(u), b = leg(u + 0.5), w = Math.cos((u - 0.1) * Math.PI * 2); return Object.assign({ hip: [2, -153 + 2 * Math.cos(u * Math.PI * 4)], torso: 9, f1: a.f, f2: b.f, fa1: a.a, fa2: b.a, kb: '-', kb2: '-' }, o.h || { h1: ['s', 12 - 28 * w, 56], h2: ['s', 12 + 28 * w, 56], eb: '+', eb2: '+' }); }); }
  /* המדרגות נעות עם כף הרגל שעליהן, מדרגה אחת בכל חצי מחזור */
  function treads(x0, x1, solid) { var o = [], q = ((PH * 2) % 1 + 1) % 1; for (var n = -4; n < 6; n++) { var x = 32 - 36 * q + 36 * n - 13, y = -62 + 30 * q - 30 * n, a = Math.max(x, x0), b = Math.min(x + 36, x1); if (b - a < 2 || y > -3) continue;
    o.push(mBox(a, b, y, solid ? 0 : y + 6, -30, 30, solid ? (((n - Math.floor(PH * 2)) % 2) ? '#3D404A' : '#474A55') : '#4A4D58', { back: true })); if (!solid && x >= x0) o.push(mBox(x, x + 3, y, Math.min(0, y + 30), -30, 30, '#2A2C33', { back: true })); } return o; }
  lv('walk:climb', 'עליית מדרגות', function () { var s = climbS({ dur: 1700 }); s.xp = function () { return treads(-66, 112, 1); }; return s; });
  lv('walk:stepper', 'מכונת מדרגות', function () { var s = climbS({ dur: 1900 }); s.mk = 'stepper'; return s; });

  /* --- אופניים, חתירה וחבל --- */
  lv('bike:air', 'אסולט בייק', function () {
    /* הידיים דוחפות ומושכות את הידיות יחד עם הדיווש; הגו זקוף */
    var c = [52, -50], r = 22, s = cyc(8, 1200, function (u) { var a = u * Math.PI * 2, w = Math.sin(a); return { hip: [0, -112], torso: 14, f1: [c[0] + r * Math.sin(a), c[1] - r * Math.cos(a)], f2: [c[0] - r * Math.sin(a), c[1] + r * Math.cos(a)], fa1: 108, fa2: 108, kb: '-', kb2: '-', h1: ['s', 56 - 18 * w, 30], h2: ['s', 56 + 18 * w, 30], eb: '+', eb2: '+' }; });
    s.props = [{ k: 'bike', c: c }]; s.mk = 'airbike'; s.grip = true; s.gz = 24; return s; });
  lv('rower:ski', 'סקי-ארג', function () {
    /* בעמידה: הידיים מתחילות גבוה, הבטן והגב מושכים, והידיות יורדות עד מעבר לירכיים */
    var A = stand({ hip: [2, -125], torso: 6, h1: ['s', 40, -74], eb: '+', eb2: '+' }), B = stand({ hip: [-30, -104], torso: 46, h1: ['s', -36, 74], eb: '+', eb2: '+' });
    var s = seq([A, B], 1900); s.via = stand({ hip: [-10, -118], torso: 24, h1: ['s', 50, 26], eb: '+', eb2: '+' }); s.mk = 'skierg'; s.grip = true; s.gz = 20; return s; });
  /* החבל מסתובב ברצף סביב כפות הידיים ועובר מתחת לרגליים כשהן באוויר */
  function rope3(s, turns, R, top) { s.hold = null; s.grip = true; s.gz = 34; s.room = [-96, 130, top]; s.xp = function (s, J) { var a = (PH * turns - 0.25) * Math.PI * 2, o = [], m = mMid(J.wrR, J.wrL), pr = null; for (var i = 0; i <= 10; i++) { var q = i / 10, k = R * Math.pow(Math.sin(Math.PI * q), 0.55), p = [m[0] + 0.72 * k * Math.cos(a), m[1] + k * Math.sin(a), J.wrR[2] + (J.wrL[2] - J.wrR[2]) * q];
      if (pr) o.push(mCab(pr, p, { w: 2.6, col: '#E0533D', fg: q <= 0.5, back: q > 0.5 })); pr = p; } return o; }; return s; }
  lv('jumprope', '', function (eq) { return rope3(LVB.jumprope(eq), 1, 146, -298); });
  lv('jumprope:double', 'קפיצה כפולה בחבל', function () {
    function p(y, a) { return stand({ hip: [y ? 0 : -8, y ? -125 - y : -119], torso: y ? 0 : 6, f1: [0, -y], fa1: a, h1: ['s', 18, 68] }); }
    var s = seq([p(0, 90), p(22, 140), p(42, 145), p(42, 145), p(22, 140)], 1000); s.cyc = true; return rope3(s, 2, 146, -326); });
  lv('stepup@kb', '', function () { return hold2(LVB.stepup('kb'), 21, function (s, J) { return [xi('kb', J.wrR), xi('kb', J.wrL)]; }); });
  /* ---------- תרגילים שאראל צילם ונוספו לספרייה (30.12.2026) ----------
     עד עכשיו הם קיבלו הדמיה כללית: ידי נשר כהתקפלות, קוברה מתנוחת הילד כקוברה
     בלבד, הרמת כדור מהרצפה כסקוואט בלי כדור */
  lv('squatkneel:down', 'ירידה לברכיים ועלייה', function () {
    var U = stand({ h1: ['s', 30, 60], eb: 'D' });
    var H = { hip: [-10, -76], torso: 6, f1: [50, 0], fa1: 90, f2: [-62, -9], fa2: 200, kb: 'R', kb2: 'R', h1: ['s', 40, 44], eb: 'D' };
    var S = { hip: [-4, -69], torso: 4, f1: [2, -16], fa1: 118, f2: [-62, -5], fa2: 262, kb: 'R', kb2: 'R', h1: ['s', 40, 44], eb: 'D' };
    var K = { hip: [2, -69], torso: 0, f1: [-60, -5], fa1: 262, f2: [-62, -5], fa2: 262, kb: 'R', kb2: 'R', h1: ['s', 30, 60], eb: 'D' };
    return named(seq([U, H, S, K, S, H], 6400), 'e:ירידה|e:ירידה|e:לברכיים|c:רגל קדימה|c:קימה|c:קימה'); });
  lv('squat:reachup', 'סקוואט עמוק עם ידיים למעלה', function () {
    var D = { hip: [-30, -36], torso: 26, f1: [0, 0], fa1: 90, h1: ['s', 74, 24], h2: ['s', 72, 24], kb: 'R', eb: 'D' };
    var T = Object.assign({}, D, { torso: 17, hip: [-28, -37], h1: ['s', 24, -83], h2: ['s', 20, -84], head: -4 });
    var U = stand({ h1: ['s', 14, 84] });
    return seq([U, D, T, T, D], 6400); });
  lv('stephams:pigeon', 'המסטרינג ויונה על ארגז', function () {
    /* ארגז גבוה: רגל ישרה עם העקב עליו, ואז השוק מונחת עליו לרוחב (קצרה מהצד) */
    var P0 = { k: 'box', r: [34, -68, 92, 68] }, o = { f2: [-10, 0], fa2: 90, kb2: 'R', eb: 'D' };
    var A = Object.assign({ hip: [-10, -125], torso: 6, f1: [103, -73], fa1: 14, kb: 'U', h1: ['s', 24, 70] }, o);
    var F = Object.assign({}, A, { hip: [-18, -123], f1: [97, -73], torso: 58, h1: ['s', 54, 62], head: 6 });
    var Q = Object.assign({ hip: [-8, -124], torso: 6, f1: [57, -74], fa1: 60, ss1: 0.3, kb: 'U', h1: ['s', 40, 60] }, o);
    var G = Object.assign({}, Q, { hip: [-14, -121], torso: 56, h1: ['s', 56, 52], head: 4 });
    var s = seq([A, F, F, Q, G, G, Q], 9800); s.props = [P0]; return named(s, 'a:התקפלות|a:החזקה|a:כיפוף הברך|a:התקפלות|a:החזקה|a:עלייה|a:יישור הברך'); });
  lv('rolldown:arms', 'התקפלות וסיבובי ידיים', function () {
    /* eb קבוע בכל התנוחות: בלי זה המרפק החליף צד באמצע המעגל */
    var e = { eb: '+', eb2: '+' }, b = LVB.rolldown('bw').kf.map(function (k) { return px(k.p, e); });
    var c = [90, 180, 270].map(function (a) { a = a * Math.PI / 180; return stand(px(e, { h1: ['s', 86.5 * Math.sin(a), 86.5 * Math.cos(a)], h2: ['s', 85 * Math.sin(a), 85 * Math.cos(a)] })); });
    return seq([b[0], b[1], b[2], b[1], stand(e)].concat(c), 9200); });
  lv('stretchup:eagle', 'ידי נשר', function () {
    var O = stand({ a1: av(8, 2, 86, [0, 1, 0]) }), X = { a1: av(35, -28, -18, [0.5, 1, -0.35]), a2: av(31, -33, -20, [0.4, 1, -0.45]) };
    var E = stand(X), U = stand({ torso: -1, a1: av(37, -36, -17, [0.8, 1, -0.35]), a2: av(33, -41, -19, [0.7, 1, -0.45]) });
    return vseq([O, E, U, U, E], 6200, { hold: null, trk: false, view0: 'front' }); });
  lv('circles:chest', 'פתיחת חזה ופישוט גב', function () {
    var R = av(4, 86, 4, [-1, 0, 0.3]);
    var A = stand({ a1: R }), S = stand({ torso: -3, a1: av(-22, -4, 83, [0, 1, 0.2]), a2: R }), H = stand({ torso: -4, a1: av(-14, -34, 6, [0.1, -0.2, 1]), a2: R });
    var L1 = { a1: av(-20, 58, -10, [-1, 0, 0.7]) }, BK = stand(px(L1, { torso: 2 })), LB = stand(px(L1, { hip: [9, -125], torso: -15, head: -10 }));
    return vseq([A, S, H, BK, LB, LB], 8200, { hold: null, trk: false }); });
  lv('circles:reach', 'הושטה למעלה ופתיחה לצד', function () {
    var R = av(2, 86, 6, [-1, 0, 0.3]), U = av(3, -87.6, 4, [0, 0, 1]), S = av(-3, 2, 87.8, [0, 1, 0]);
    return vseq([stand({ a1: R }), stand({ a1: U, a2: R }), stand({ a1: S, a2: R }), stand({ a1: R }), stand({ a1: R, a2: U }), stand({ a1: R, a2: S })], 7600, { hold: null, trk: false, view0: 'front' }); });
  lv('circles:cross', 'סיבובי ידיים ויד לרוחב החזה', function () {
    var R = av(4, 86, 5, [-1, 0, 0.3]), S = av(2, 2, 87.8, [0, 1, 0]), U = av(4, -87.6, 6, [0, 0, 1]), F = av(86, 6, 4, [0, 1, 0.3]), C = av(44, 4, -62, [0.8, 0.4, 0.4]);
    function q(a, b) { return stand({ a1: a, a2: b }); }
    return vseq([q(R, R), q(S, S), q(U, U), q(F, F), q(C, R), q(F, R), q(R, F), q(R, C), q(R, F)], 10400, { hold: null, trk: false, view0: 'front' }); });
  lv('cobra:child', 'מתנוחת הילד לקוברה', function () {
    /* הברך נעוצה ברצפה והידיים לא זזות: האגן עובר מעל הברך וקדימה עד הרצפה */
    var q = { h1: [104, -2], f1: [-62, -5], fa1: 262, kb: 'D', eb: 'L' };
    function k(a, o) { return px(q, px({ hip: kneelHip(0, a) }, o)); }
    var C = k(71, { torso: 96, bow: -9, head: -6 }), M = k(10, { torso: 84 }), D = k(-42, { torso: 92, head: -6 }), K = k(-86, { torso: 50, head: -10, bow: 4 });
    var N = k(44, { torso: 92, bow: -4, head: -4 }), J = k(-64, { torso: 76, head: -8 });
    return seq([C, N, M, D, J, K, K, J, D, M, N], 8800); });
  lv('cobra:camel', 'תנוחת הגמל', function () {
    /* הברכיים נעוצות והאגן נשאר מעליהן; הגב נפתח לאחור עד שהידיים על העקבים */
    var q = { f1: [-62, -5], fa1: 262, kb: 'D', eb: 'L' };
    var A = px(q, { hip: kneelHip(0, 0), torso: 0, h1: ['s', -10, 84], h2: ['s', -14, 83] });
    var M = px(q, { hip: kneelHip(0, 6), torso: -36, bow: -5, head: -4, h1: ['s', -22, 78], h2: ['s', -26, 77] });
    var B = px(q, { hip: kneelHip(0, -5), torso: -62, bow: -12, head: -14, h1: [-60, -14], h2: [-64, -13] });
    return seq([A, M, B, B, B, M], 7600); });
  lv('rollout:ball', 'גלגול כדור לקוברה', function () { return LVB.rollout('ball'); });
  lv('hipcar:swing', 'הרמות ברך ונדנודי רגל', function () {
    var w = { h1: ['s', 30, 40], eb: 'D', f2: [0, 0], fa2: 90, kb2: 'R' }, U = stand(w);
    return seq([U, stand(px(w, { torso: -2, f1: ['h', 60, 0], kb: 'U', fa1: 95 })), stand(px(w, { f1: [6, -8], kb: 'R' })), stand(px(w, { torso: 8, hip: [2, -125.6], f1: [-62, -26], fa1: 140, kb: 'R' }))], 3800); });
  function ballLift(sh) { return function () {
    var B0 = { hip: [-36, -66], torso: 58, f1: [0, 0], fa1: 90, h1: [36, -16], h2: [33, -14], kb: 'R', eb: '+' };
    var B1 = { hip: [-24, -92], torso: 34, f1: [0, 0], fa1: 90, h1: ['s', 24, 60], h2: ['s', 21, 61], kb: 'R', eb: 'L' };
    var B2 = stand({ h1: ['s', 26, 20], h2: ['s', 23, 21], eb: 'D' }), B3 = stand({ torso: -3, h1: ['s', 21, -1], h2: ['s', 18, 0], eb: 'D' });
    var s = seq(sh ? [B0, B1, B2, B3, B2, B1] : [B0, B1, B2, B1], sh ? 5200 : 4000); s.hold = 'parts'; s.gz = 15; s.parts = function (J) { return [medBall(handsMid(J))]; };
    return named(s, sh ? 'c:הרמה|c:לחזה|c:לכתף|e:לחזה|e:הורדה|e:הורדה' : 'c:הרמה|c:לחזה|e:הורדה|e:הורדה'); }; }
  lv('squat:ballfloor', 'הרמת כדור מהרצפה', ballLift(false)); lv('squat:ballsh', 'כדור מהרצפה לכתף', ballLift(true));
  lv('legext:box', 'פשיטת ברך על ארגז', function () {
    var A = { hip: [0, -58], torso: -4, f1: [60, -3], fa1: 90, kb: 'U', f2: [56, 0], fa2: 90, kb2: 'R', h1: ['h', -20, 6], eb: 'L' }, B = Object.assign({}, A, { f1: [123, -76], fa1: 20 });
    var s = seq([A, B, B], 3200); s.props = [{ k: 'box', r: [-34, -49, 60, 49] }]; return s; });
  ['lunge', 'walk', 'run'].forEach(function (p) { var f = P[p].fn; P[p].fn = function (eq, v) { return toes(f(eq, v)); }; });
  /* האגן למעלה והכתפיים על הרצפה: גם הראש מונח על הרצפה, לא שוקע בה בהמשך קו הגב */
  ['bridge', 'legcurl', 'hipthrust'].forEach(function (p) { var f = P[p].fn; P[p].fn = function (eq, v) { var s = f(eq, v);
    if (p === 'bridge' || v === 'frog' || (p === 'legcurl' && s.kf[1].p.torso < -100)) s.kf.forEach(function (k) { if (k.p.torso < -96) k.p = Object.assign({}, k.p, { head: -93 - k.p.torso }); }); return s; }; });

  /* ---------- סיווג תרגיל לתבנית ---------- */
  /* גבול מילה בעברית: \b של JS לא מכיר אותיות עבריות. בלי זה "שק" (שק
     אגרוף) נתפס בתוך "משקולות" ו"משקל", ו"מתח" בתוך "מתחת" — 94 תרגילי
     משקולות סווגו כאגרוף בגרסה הראשונה. W() עוטף מילים שחייבות לעמוד
     לבד, עם אותיות השימוש ו/ב/ל/מ/ה/ש בתחילתן. */
  function W(s) { return '(?:^|[^א-ת])[ובלמהש]?(?:' + s + ')(?=$|[^א-ת])'; }
  function R(s, f) { return new RegExp(s, f); }
  var RULES = [
    /* כפיפה היא כפיפה גם כשכתוב "מעל הראש" (30.12.2026) */
    [/כפיפ(ת|ות) מרפק(ים)?.*מעל הראש/, 'curl'],
    /* תרגילים שאראל צילם ונוספו לספרייה */
    [/^ירידה לברכיים ועלייה/, 'squatkneel:down'],
    [/^סקוואט עמוק עם ידיים למעלה/, 'squat:reachup'],
    [/^המסטרינג וארבע ראשי על ארגז/, 'stephams'],
    [/^מתיחת המסטרינג ויונה על ארגז/, 'stephams:pigeon'],
    [/^מתיחת המסטרינג בעמידה ברגל קדמית/, 'stretchham'],
    [/^התקפלות ועלייה חוליה/, 'rolldown'],
    [/^התקפלות לרצפה וסיבובי ידיים/, 'rolldown:arms'],
    [/^ידי נשר/, 'stretchup:eagle'],
    [/^פתיחת חזה ופישוט גב/, 'circles:chest'],
    [/^הושטה למעלה ופתיחה לצד/, 'circles:reach'],
    [/^סיבובי ידיים והבאת יד לרוחב/, 'circles:cross'],
    [/^מעבר מתנוחת הילד לקוברה/, 'cobra:child'],
    [/^גלגול כדור לקוברה/, 'rollout:ball'],
    [/^הרמות ברך ונדנודי רגל/, 'hipcar:swing'],
    [/^הרמת כדור כוח מהרצפה/, 'squat:ballfloor'],
    [/^כדור כוח מהרצפה לכתף/, 'squat:ballsh'],
    [/^פשיטת ברך (בישיבה )?על ארגז/, 'legext:box'],
    /* ===== דחיפה, ידיים, כתפיים ואגרוף — 30.12.2026 =====
       תרגילים שונים שצוירו עד עכשיו באותה תנועה בדיוק (רחבה = יהלום = ארצ׳ר,
       פטישים = זוטמן, כל מכה בשק = ג׳אב). כל שורה כאן תופסת רק את השם שלה.
       התנועות עצמן — ב-VX. השמות הישנים (RENAMED בספרייה) שמורים בתוכניות של
       מתאמנים, ולכן גם הם חייבים להיתפס כאן. תרגילים שנבדלים רק בקצב, בעצירה או במשקל
       נשארו בכוונה עם אותה הדמיה */
    [/שכיבו?ת סמיכה ב?אחיזה רחבה/, 'pushup:wide'],
    [/שכיבו?ת סמיכה יהלום/, 'pushup:diamond'],
    [/שכיבו?ת סמיכה ארצ[׳']ר/, 'pushup:archer'],
    [/שכיבו?ת סמיכה שכמתי/, 'pushup:scap'],
    [/שכיבו?ת סמיכה ספיידרמן/, 'pushup:spider'],
    [/שכיבו?ת סמיכה.*מחיאת כף/, 'pushup:clap'],
    [/שכיבו?ת סמיכה פליומטרי/, 'pushup:plyo'],
    [/שכיבו?ת סמיכה מתפרצות מקופסאות/, 'pushup:drop'],
    [/שכיבו?ת סמיכה (על |ב)טבעות/, 'pushup:rings'],
    [/שכיבו?ת סמיכה (עם|על) קטלבלים/, 'pushup:kb'],
    [/שכיבו?ת סמיכה טייגר בנד/, 'pushup:tiger'],
    [/שכיבו?ת סמיכה פייק ברצועות/, 'pushup:piketrx'],
    [/^פייק (ברצועות|על הכדור)/, 'pushup:pikeup'],
    [/אטומיק פושאפ/, 'pushup:atomic'],
    [/לחיצת חזה ברצועות ביד אחת/, 'pushup:trx1'],
    [/זריקת כדור מהחזה בשכיבה/, 'press:throw'],
    [/לחיצת טייט|Tate press/i, 'press:tate'],
    [/לחיצת JM|JM press/i, 'press:jm'],
    [/לחיצת סקוויז/, 'press:squeeze'],
    [/לחיצת רצפה צרה/, 'press:floorn'],
    [/לחיצה צרה ב(משקולות|סמית׳|מוט)|לחיצת חזה ב?אחיזה צרה/, 'press:narrow'],
    [/לחיצת חזה במשקולות ב?אחיזה נייטרלית/, 'press:neutral'],
    [/לחיצת חזה (יד אחת במשקולת|במשקולת יד אחת)/, 'press:one'],
    [/לחיצת חזה בקטלבל על הרצפה/, 'press:floor'],
    [/לחיצת חזה במשקולות בשיפוע נמוך/, 'press:lowinc'],
    [/דחיפה בכבל יד אחת בעמידה/, 'press:stand1'],
    [/פרפר בכבלים? גבוה|פרפר בשיפוע שלילי בכבלים/, 'fly:high'],
    [/פרפר בכבלים? נמוך/, 'fly:low'],
    [/קרוסאובר בכבלים/, 'fly:cross'],
    [/פרפר בכבל יד אחת/, 'fly:one'],
    [/פרפר במכונה בשיפוע/, 'fly:incmach'],
    [/^פרפר (בשיפוע במשקולות|במשקולות בשיפוע|בשיפוע)$/, 'fly:incline'],
    [/מקבילים על קופסאות/, 'benchdip:feet'],
    [/מקבילים לחזה|מקבילים.*שיפוע קדימה/, 'dip:chest'],
    [/מקבילים בעזרת מכונה/, 'dip:assist'],
    [/מקבילים עם משקל/, 'dip:weight'],
    [/לחיצת כתפיים ארנולד|לחיצת ארנולד/, 'ohp:arnold'],
    [/לחיצת כתפיים במשקולות ב?אחיזה נייטרלית/, 'ohp:neutral'],
    [/לחיצת קטלבל הפוכה/, 'ohp:bup'],
    [/^לחיצת כתפיים (במשקולת )?יד אחת$|לחיצת משקולת יד אחת בעמידה/, 'ohp:one'],
    [/לחיצת בראדפורד/, 'ohp:brad'],
    [/לחיצת כתפיים (במוט )?מאחורי הראש/, 'ohp:bneck'],
    [/לחיצת לנדמיין סיבובית/, 'ohp:lmrot'],
    [/גלישת קיר/, 'ohp:slide'],
    [/הרחקות צד מאחורי הגב בכבל/, 'fraise:behind'],
    [/סקאפשן/, 'raise:scap'],
    [/הרחק(ה|ות) (לאחור|אחורי)/, 'reardelt'],
    [/כתף אחורית בכבל יד אחת/, 'reardelt:one'],
    [/הנפת Y ברצועות/, 'reardelt:ytrx'],
    [/הנפת Y/, 'reardelt:y'],
    [/שראגס איזומטרי/, 'shrug:iso'],
    [/הרחקה בגומייה ב-90|סיבוב חיצוני בגומייה בזווית 90/, 'fextrot:up90'],
    [/סיבוב פנימי ב(כבל|גומייה)/, 'fextrot:in'],
    [/כפיפת.*(דראג|Drag curl)/i, 'curl:drag'],
    [/כפיפת מרפקים.*שיטת 21|^21ים/, 'curl:s21'],
    [/כפיפת מרפקים ב?אחיזה רחבה/, 'curl:wide'],
    [/כפיפת מרפקים ב?אחיזה צרה/, 'curl:narrow'],
    [/כפיפת מרפקים ב?אחיזה הפוכה/, 'curl:rev'],
    [/כפיפת מרפקים איזומטרית/, 'curl:iso'],
    [/כפיפת.*פטיש לרוחב הגוף/, 'curl:cross'],
    [/כפיפת.*פטיש בשיפוע/, 'curl:inchammer'],
    [/כפיפת (מרפקים )?זוטמן בשיפוע/, 'curl:inczott'],
    [/כפיפת (מרפקים )?זוטמן|^זוטמן/, 'curl:zott'],
    [/כפיפת מרפקים.*מגבת בדלת/, 'curl:towel'],
    [/כפיפת (מרפקים )?בייסיאן/, 'curl:bayes'],
    [/כפיפת מרפקים בכבל יד אחת/, 'curl:one'],
    [/כפיפת מרפקים במכונה יד אחת|כפיפ(ת מרפקים|ה) בסקוט במשקולת יד אחת/, 'curl:preacher1'],
    [/כפיפת מרפקים במכונה/, 'curl:preacher'],
    [/כפיפת מרפקים באחיזת פטיש במשקולות|^פטישים|^כפיפ(ת|ות) (מרפקים? )?פטיש( ב(משקולות|דמבלים|דאמבלים))?$/, 'curl:hammer'],
    [/פשיטת מרפק יד אחת בכבל/, 'pushdown:one'],
    [/פשיטת מרפק בכבל לרוחב הגוף/, 'pushdown:cross'],
    [/^פשיטת מרפק במכונה$/, 'pushdown:pad'],
    [/פשיטת מרפק יד אחת מעל הראש/, 'ohext:one'],
    [/^עמידת ידיים (על|מול) ה?קיר$/, 'hspu:hold'],
    [/^שק — ג[׳']אב ישר/, 'box:jab'],
    [/^שק — 1-2-3-2/, 'box:c1232'],
    [/^שק — 1-2-3 /, 'box:c123'],
    [/^שק — ג[׳']אב כפול/, 'box:djab'],
    [/^שק — ג[׳']אב בתנועה/, 'box:jabstep'],
    [/^שק — הוקים לגוף/, 'box:hookbody'],
    [/^שק — הוק שמאל/, 'box:hooks'],
    [/^שק — אפרקוט-הוק/, 'box:upperhook'],
    [/^שק — אפרקוט/, 'box:upper'],
    [/^שק — עבודת גוף וראש/, 'box:bodyhead'],
    [/^שק — קומבינציה חופשית/, 'box:free'],
    [/^שק — מרפקים/, 'box:elbows'],
    [/^שק — סלים ומכה נגדית/, 'box:slipc'],
    [/^שק — ברכיים/, 'kick:knee'],
    [/^שק — בעיטה עגולה/, 'kick:round'],
    [/^שק — בעיטה קדמית/, 'kick:front'],
    [/^פאדים — 1-2 והתחמקות/, 'box:slip12'],
    [/^פאדים — הגנות ומכה נגדית/, 'box:counter'],
    [/^פאדים — קומבינציות 4 מכות/, 'box:m4'],
    [/^פאדים — מכות לגוף/, 'box:mbody'],
    [/סלואו ספארינג/, 'box:spar'],
    [/^עבודת צל \(שדו/, 'box:shadow'],
    [/^התחמקויות/, 'box:dodge'],
    [/^עבודת רגליים בסולם/, 'box:ladder'],
    /* דצמבר 2026, משיכה · ליבה · אולימפי: תרגילים שונים שהציגו אותה הדמיה.
       לכל אחד התנועה שלו (מאסל-אפ כמתח, זחילת דוב כפלאנק סטטי, דגל דרקון
       כהרמת רגליים, קלין אנד ג׳רק כסנאץ׳, הפיכת צמיג כקלין...) */
    [/מאסל-?אפ|muscle-?up/i, 'pullup:mu'],
    [/^מתח ארצ[׳']ר/, 'pullup:archer'],
    [/^מתח.*(נייטרלית|ניטרלית)/, 'pullup:neutral'],
    [/^מתח.*(סופינציה|סנטר|צ[׳']ין)/, 'pullup:chin'],
    [/^מתח מתפרץ/, 'pullup:ctb'],
    [/^משיכת פולי עליון.*(ידית V|נייטרלית|ניטרלית)/, 'pulldown:side'],
    [/^משיכת פולי עליון( יד אחת$|.*יד ?- ?יד)/, 'kpulldown:seat'],
    [/חתירה במוט T/, 'row:tbar'],
    [/חתירת פנדליי|pendlay/i, 'row:pendlay'],
    [/חתירת ייטס|yates/i, 'row:yates'],
    [/חתירת מדוז|meadows/i, 'row:meadows'],
    [/חתירת גורילה/, 'row:gorilla'],
    [/^(חתירה ב(משקולת|דמבל) (ב?יד אחת)|חתירת קטלבל יד אחת|חתירת קרוק)/, 'row:onedb'],
    [/^טיפוס חבל מישיבה/, 'ropeclimb:sit'],
    [/^חתירת קטלבל בהטיה/, 'row:onekb'],
    [/^בנט אובר במכונה/, 'row:tbar'],
    [/^דדליפט רומני וחתירה/, 'row:rdlrow'],
    [/^לאנג׳ לאחור עם חתירה/, 'row:lungerow'],
    [/^משיכת מים אחורה/, 'row:water'],
    [/^חתירה בכבל גבוה לפנים/, 'seatedrow:high'],
    [/^חתירה במכונה יד אחת/, 'seatedrow:one'],
    [/^חתירת גב עליון במכונה/, 'seatedrow:upper'],
    [/^חתירה בפולי תחתון אחיזה רחבה/, 'seatedrow:wide'],
    [/^חתירה ברצועות יד אחת/, 'invrow:one'],
    [/^חתירה הפוכה ברגליים מורמות/, 'invrow:feet'],
    [/^(ברכיים לחזה בתלייה|הרמות ברכיים בתלייה|הנפת ברכיים \/ רגליים בתלייה)/, 'hangraise:knees'],
    [/^(ברכיים לחזה|הרמות ברכיים) במקבילים/, 'dipraise:knees'],
    [/^תנוחת ה?גמל/, 'cobra:camel'],
    [/^בהונות למוט/, 'hangraise:ttb'],
    [/^מגבים בתלייה/, 'hangraise:wipers'],
    [/^הרמות רגליים בתלייה אלכסוניות/, 'hangraise:obl'],
    [/^פלאנק עם נגיעות כתף/, 'plank:taps'],
    [/^פלאנק עם הושטת יד/, 'plank:reach'],
    [/^פלאנק עם גרירת/, 'plank:drag'],
    [/^פלאנק לפייק/, 'plank:pike'],
    [/^פלאנק כוכב/, 'fsideplank:star'],
    [/^עץ פלאנק עם משיכה|^פלאנק עם (משיכה|חתירה)/, 'plank:row'],
    [/^זחילת דוב/, 'plank:bear'],
    [/^הליכת דוב אחורה/, 'plank:bearb'],
    [/^הטיית פלאנש/, 'plank:lean'],
    [/פסאודו-?פלאנש/, 'plank:pppu'],
    [/^כפיפות בטן עם משקולת/, 'crunch:wt'],
    [/^כפיפות בטן על ספסל שיפוע שלילי/, 'crunch:decl'],
    [/^סיט-אפ טורקי/, 'crunch:tsu'],
    [/^רול-אפ$/, 'crunch:rollup'],
    [/^הרמת אגן הפוכה/, 'legraise:hiplift'],
    [/^כפיפות בטן הפוכות/, 'legraise:rev'],
    [/סקיסורס|^בעיטות מספריים/, 'legraise:scissor'],
    [/^בעיטות רפרוף/, 'legraise:flutter'],
    [/^דגל דרקון/, 'legraise:dflag'],
    [/^פמוט \(candlestick\)/i, 'legraise:candle'],
    [/^הרמות רגליים על ספסל שיפוע שלילי/, 'legraise:decl'],
    [/^ברכיים לחזה( במים)?\s*$/, 'legraise:water'],
    [/^וודצ׳ופר.*מלמטה למעלה/, 'woodchop:up'],
    [/^סיבוב לנדמיין/, 'woodchop:lmine'],
    [/^הדף גומייה סיבובי/, 'woodchop:rotpress'],
    [/^סיבוב מתפרץ ברצועות/, 'woodchop:trx'],
    [/^פאלוף פרס.*בכריעה/, 'pallof:kneel'],
    [/^דחיפת מים קדימה|^דחיפת מים/, 'pallof:water'],
    [/^דד באג עם משקולת/, 'deadbug:wt'],
    [/^שחייה על הבטן/, 'superman:swim'],
    [/^טיזר$/, 'vup:teaser'],
    [/^העברת כדור בין ידיים לרגליים/, 'vup:pass'],
    [/^(הרמת אגן צידית|פלאנק צידי עם ירידת אגן)/, 'fsideplank:dip'],
    [/^פלאנק צידי עם ברך מורמת/, 'fsideplank:knee'],
    [/דוויל פרס|devil press/i, 'burpee:devil'],
    [/מן-?מייקר|man-?maker/i, 'burpee:mm'],
    [/^ברפי עם קפיצה לקופסה/, 'burpee:box'],
    [/^ברפי מעל המוט/, 'burpee:bar'],
    [/^קימה מהרצפה לעמידה/, 'getup:floor'],
    [/^וול בול/, 'thruster:wall'],
    [/^(סקוואט גובלט|גובלט סקוואט).*עם לחיצה/, 'thruster:goblet'],
    [/^פאוור קלין/, 'clean:power'],
    [/^האנג קלין/, 'clean:hang'],
    [/^ג׳אמפ שראג/, 'clean:jshrug'],
    [/^היי פול/, 'clean:hpull'],
    [/^קלין קטלבל כפול/, 'clean:kb2'],
    [/^קטלבל קלין/, 'clean:kb'],
    [/^קטלבל קומפלקס/, 'clean:complex'],
    [/^קלין שק חול/, 'clean:bag'],
    [/^הפיכת צמיג/, 'clean:tire'],
    [/^קלין במשקולות/, 'clean:db'],
    [/^קלין אנד ג׳רק/, 'snatch:cj'],
    [/^קלין אנד פרס( בקטלבל|$)/, 'snatch:cp'],
    [/^פאוור סנאץ׳/, 'snatch:power'],
    [/^האנג סנאץ׳/, 'snatch:hang'],
    [/^סנאץ׳ (קטלבל|במשקולת יד אחת)/, 'snatch:one'],
    [/^פוש פרס במוט/, 'snatch:pp'],
    [/^פוש ג׳רק/, 'snatch:pj'],
    [/^ספליט ג׳רק/, 'snatch:sj'],
    [/^ג׳רק קטלבל כפול/, 'snatch:kbj'],
    [/^זריקת כדור סיבובית לקיר/, 'throw:rot'],
    [/^זריקת כדור כוח לאחור/, 'throw:back'],
    [/^זריקת כדור כוח מסקוואט/, 'throw:up'],
    [/^מסירת כדור כוח מהחזה/, 'throw:chest'],
    [/^מכות פטיש על צמיג/, 'slam:hammer'],
    [/^הטחת כדור לצד/, 'slam:side'],
    /* דצמבר 2026, אראל: תרגילים שונים של רגליים, קפיצות, עכוז ואירובי קיבלו את
       אותה הדמיה. כל וריאציה שנראית אחרת בביצוע מקבלת תנועה משלה (lv).
       התבניות צרות בכוונה — רק השמות האלה */
    [/כריעה עמוקה עם דחיפה/, 'squat:pry'],
    [/סקוואט (ב|ל)?קופסה/, 'squat:box'],
    [/סקוואט.*עקבים (מוגבהים|מורמים)|סקוואט רוכב/, 'squat:heels'],
    [/סקוואט קדמי (במשקולות|בקטלבלים)/, 'squat:front2'],
    [/^(?!.*(סומו|לחיצה|לאנג׳|צידי)).*(גובלט|סקוואט גביע)/, 'squat:goblet'],
    [/סקוואט זרקר/, 'squat:zercher'],
    [/סקוואט אנדרסון/, 'squat:pins'],
    [/סקוואט עם מוט בטחון/, 'squat:ssb'],
    [/סקוואט ספרדי/, 'squat:spanish'],
    [/סקוואט עם גומיי?ה למתיחת קרסול/, 'squat:ankle'],
    [/סקוואט עם הרמת כדור/, 'squat:ballup'],
    [/סקוואט עם כדור מול הקיר/, 'squat:ballwall'],
    [/הליכת ברווז/, 'squat:duck'],
    [/ה[אק]?ק סקוואט הפוך/, 'fsquat:rev'],
    [/סקוואט קפיצה עם משקולות|קפיצה עם מוט משושה/, 'jumpsquat:load'],
    [/סקוואט קפיצה עם סיבוב/, 'jumpsquat:turn'],
    [/קפיצות מעל משוכות/, 'jumpsquat:hurdle'],
    [/קפיצות בונדינג/, 'jumpsquat:bound'],
    [/קפיצה משולשת/, 'jumpsquat:triple'],
    [/קפיצה ונחיתה על רגל אחת/, 'jumpsquat:land1'],
    [/קפיצות בעמידת קרב/, 'jumpsquat:stance'],
    [/קפיצות רוחק לעמידת גלישה/, 'jumpsquat:surf'],
    [/דפת׳? עומק|depth jump/i, 'boxjump:depth'],
    [/קפיצה לקופסה על רגל אחת/, 'boxjump:one'],
    [/קפיצה לקופסה מכריעה/, 'boxjump:low'],
    [/לאנג׳ הליכה לאחור/, 'lunge:back'],
    [/לאנג׳ הליכה|הליכת לאנג׳|לאנג׳ים בהליכה/, 'lunge:walk'],
    [/לאנג׳ הפוך.*(דפיסיט|מדרגה)/, 'lunge:revdef'],
    [/^(?!.*חתירה).*לאנג׳ (הפוך|אחורה|לאחור)/, 'lunge:rev'],
    [/ספליט סקוואט.*רגל קדמית מוגבהת/, 'lunge:ffe'],
    [/החזקה איזומטרית בלאנג׳/, 'lunge:hold'],
    [/לאנג׳.*גובלט/, 'lunge:goblet'],
    [/לאנג׳ קידה|curtsy/i, 'lunge:curtsy'],
    [/סקוואט קוזאק|עמידת קוזאק/, 'fsidelunge:cossack'],
    [/ספליט צידי/, 'fsidelunge:split'],
    [/בולגרי.*הטיה קדימה/, 'bulgarian:lean'],
    [/סטפ-אפ גבוה|עלייה על ספסל גבוה/, 'stepup:high'],
    [/סטפ-אפ הפוך/, 'stepup:rev'],
    [/ירידה ממדרגה/, 'stepup:down'],
    [/פטרסן/, 'stepup:pet'],
    [/סקוואט רגל אחת לספסל/, 'pistol:box'],
    [/פיסטול (בעזרת|עם) אחיזה/, 'pistol:post'],
    [/סקוואט סקייטר/, 'pistol:skater'],
    [/שרימפ/, 'pistol:shrimp'],
    [/דדליפט רגליים ישרות|stiff leg/i, 'hinge:stiff'],
    [/דדליפט רומני ((במשקולת|בקטלבל) )?(ב)?יד אחת/, 'hinge:one'],
    [/מטוס ירך|hip airplane/i, 'hinge:plane'],
    [/דדליפט מוט משושה.*גבוה/, 'deadlift:hexup'],
    [/דדליפט (ב|עם )?מוט משושה/, 'deadlift:hex'],
    [/דדליפט.*דפיסיט/, 'deadlift:def'],
    [/דדליפט מהמתקן|rack pull/i, 'deadlift:rack'],
    [/סווינג אמריקאי/, 'swing:us'],
    [/סווינג.*יד מחליפה/, 'swing:alt'],
    [/סווינג.*יד אחת/, 'swing:one'],
    [/פרוג פאמפ/, 'hipthrust:frog'],
    [/היפ ת׳רסט.*רגל אחת/, 'hipthrust:one'],
    [/היפ ת׳רסט.*B-סטאנס/, 'hipthrust:bst'],
    [/גשר המסטרינג רגל אחת/, 'bridge:ham1'],
    [/גשר המסטרינג/, 'bridge:ham'],
    [/גשר עכוז רגל אחת/, 'bridge:one'],
    [/גשר עכוז עם צעידה/, 'bridge:march'],
    [/גשר עכוז רגליים על ספסל/, 'bridge:feet'],
    [/תנוחת הגשר/, 'bridge:hold'],
    [/עליות עקבים על מדרגה|ירידה אקסצנטרית על מדרגה|עליות עקבים (במשקולות|בסמית׳)$/, 'calf:step'],
    [/עליות עקבים (ב|על )?רגל אחת/, 'calf:one'],
    [/עליות עקבים בברכיים כפופות/, 'calf:bent'],
    [/הרמת אצבעות רגל בישיבה/, 'calf:toeseat'],
    [/^פשיטת ברך.*(רגל-רגל|רגל אחת)/, 'legext:one'],
    [/כפיפת ברך (רגל אחת על כדור|בסליידר רגל אחת)/, 'legcurl:ball1'],
    [/כפיפת ברך (בשכיבה|שוכב).*רגל אחת/, 'legcurl:one'],
    [/^לחיצת רגליים (ב)?רגל אחת/, 'legpress:one'],
    [/^לחיצת רגליים עם כפות (רגליים )?נמוכות/, 'legpress:low'],
    [/קלאמשל|clamshell/i, 'sidelying:clam'],
    [/נדנוד רגל צידי/, 'flegside:swing'],
    [/הליכת מפלצת|הליכת מונסטר/, 'fsidewalk:monster'],
    [/הליכת סומו/, 'fsidewalk:sumo'],
    [/^הליכה צידית/, 'fsidewalk'],
    [/^מקרבים($| במכונה)/, 'fhipmachine:add'],
    [/מרחיקים (במכונה בהטיה|בישיבה עם גומייה)/, 'fhipmachine:lean'],
    [/ספרינט בעלייה|ספרינטים בעלייה/, 'run:hill'],
    [/ריצת שאטל|shuttle run/i, 'run:shuttle'],
    [/היי ניז/, 'run:knees'],
    [/A-skip/i, 'run:askip'],
    [/ספרינט עם (התנגדות גומייה|מזחלת)/, 'run:tow'],
    [/משיכת מזחלת/, 'sled:pull'],
    [/דחיפת מזחלת בזרועות ישרות/, 'sled:arms'],
    [/^הליכה על (קצות )?ה?בהונות/, 'walk:toe'],
    [/^הליכה על ה?עקבים/, 'walk:heel'],
    [/אליפטיקל/, 'walk:ellip'],
    [/מכונת מדרגות/, 'walk:stepper'],
    [/עליית מדרגות/, 'walk:climb'],
    [/הליכה בשיפוע/, 'walk:tread'],
    [/^(חימום )?הליכה מהירה/, 'walk:brisk'],
    [/הליכת מזוודה/, 'walk:one'],
    [/הליכת (חקלאי|פארמר).*קטלבל/, 'walk:kb'],
    [/אסולט/, 'bike:air'],
    [/סקי-ארג/, 'rower:ski'],
    [/חבל קפיצה.*קפיצה כפולה/, 'jumprope:double'],
    /* 30.12.2026, משפחת הניידות, המתיחות, השחרור והגלישה: תרגילים שונים שקיבלו
       בדיוק אותה הדמיה (לוחם 2, ספליט וחצי ספליט כלאנג׳ נמוך; צפרדע כתנוחת
       הילד; שורש כף יד כחתול-פרה; ברצל כפתיחת ספר...), והסרטונים שאראל צילם.
       כל שורה תופסת רק את השם שלה, ולכן הבלוק לפני כל השאר */
    [/הילו.*קטלבל|קטלבל.*הילו|\bhalo\b/i, 'halo'],
    [/סיבוב שכמ(ה|ות) מבוקר/, 'circles:scap'],
    [/סיבוב כתפיים עם מקל|העברת מקל מעל הראש/, 'dislocate:stick'],
    [/קופסה נשימתית 90/, 'hip9090:breath'],
    [/רגל אחורית ב-?90-90/, 'hip9090:rear'],
    [/90-90 עם סיבוב גוף/, 'hip9090:rot'],
    [/^ברך[- ]?מרפק בעמידה/, 'hipcar:elbow'],
    [/צעידת ירך מעל משוכות/, 'hipcar:hurdle'],
    [/^פיתול עמוד שדרה בשכיבה/, 'openbook:twist'],
    [/ברצל|brettzel/i, 'openbook:brettzel'],
    [/מתיחת צוואר קדימה/, 'neck:fwd'],
    [/סיבוב צוואר/, 'neck:car'],
    [/מתיחת טרפז/, 'neck:trap'],
    [/מתיחת סוליאוס/, 'wallcalf:soleus'],
    [/מתיחת שוק(יים)? בכריעה/, 'wallcalf:squat'],
    [/מתיחת שוק(יים)? על (לבנה|מדרגה|קובייה)/, 'wallcalf:brick'],
    [/השחלת מחט/, 'tkneel:needle'],
    [/מתיחת צפרדע/, 'childpose:frog'],
    [/שורש כף יד על הרצפה/, 'catcow:wrist'],
    [/מתיחת רחב גבי בכריעה/, 'latstretch:kneel'],
    [/מתיחת חזה על ה?קיר/, 'doorchest:wall'],
    [/מתיחת חזה על ה?כדור/, 'doorchest:ball'],
    [/גלגול כדור לחזה/, 'doorchest:roll'],
    [/מתיחת כתף אחורית על ה?קיר/, 'fcrossarm:wall'],
    [/מתיחת יד קדמית על ה?קיר/, 'forearm:wall'],
    [/מתיחת פיריפורמיס בישיבה/, 'figure4:seated'],
    [/מתיחת אגן בישיבה מוצלבת/, 'fbutterfly:cross'],
    [/מתיחת ארבע ראשי עם גומיי?ה/, 'stretchquad:band'],
    [/מתיחת תאומים עם גומיי?ה/, 'seatedham:band'],
    [/החלקת עצב הסיאטיקה/, 'seatedham:floss'],
    [/מתיחת שרשרת אחורית בעמידה/, 'stephams:fold'],
    [/התקפלות בעמידה.*לבנה/, 'stephams:brick'],
    [/פרונציה וסופינציה/, 'wristcar:hammer'],
    [/^לוחם 2/, 'stretchhip:warrior'],
    [/^(מתיחת )?ספליט קדמי/, 'stretchhip:split'],
    [/מתיחת.*חצי ספליט/, 'stretchhip:halfsplit'],
    [/מלאנג['׳’]? להמסטרינג/, 'stretchhip:flow'],
    [/מתיחת רצועת ה-?IT/i, 'itstretch'],
    [/שילוב אצבעות והושטה קדימה ולמעלה/, 'stretchup:reachup'],
    [/שילוב אצבעות והושטה קדימה/, 'stretchup:reach'],
    [/פשיטת חזה על גליל/, 'rollback:ext'],
    [/גלגול גליל לרחב/, 'rollback:lat'],
    [/גלגול גליל ל-?IT/i, 'rollquad:it'],
    [/גלגול גליל למקרבים/, 'rollquad:add'],
    [/ברפי פופ-?אפ/, 'popup:burpee'],
    [/פופ-?אפ.*מחיאת כף/, 'popup:clap'],
    [/פופ-?אפ.*כדור/, 'popup:ball'],
    [/^עמידה על רגל אחת/, 'onelegstand'],
    [/^סקוואט עמוק לכריעה/, 'squatkneel'],
    [/קפיצה מהברכיים לסקוואט/, 'kneeljump'],
    /* סוף הבלוק של הניידות והמתיחות */
    /* דצמבר 2026, בדיקת כל 1060 התרגילים: שמות שקיבלו תנועה של תרגיל אחר
       או תנוחה אחרת (עכביש בעמידה, ברז כיבוי כבעיטה לאחור, כפיפות אופניים
       כסיבוב בישיבה, לחיצת חזה בעמידה כפרפר...). לפני כל השאר */
    [/^שחייה על הבטן/, 'superman'],
    /* "דאמבלים לכשל" — ביום של יד קדמית, אחרי "כפיפת מרפקים לכשל" ו"פטישים לכשל" */
    [/^דאמבלים לכשל$/, 'curl'],
    [/סקוואט מתפרץ/, 'jumpsquat'],
    [/מתיחת מקרבים/, 'fbutterfly:wide'],
    [/ברז כיבוי|fire hydrant/i, 'hydrant'],
    [/הרמת רגל לאחור בשכיבה על ספסל/, 'revhyper'],
    [/פשיטת מרפק.*בכריעה עם הגב לכבל/, 'ohext:kneel'],
    [/פשיטת מרפק במכונה בישיבה/, 'pushdown:seated'],
    [/טרייספס ברצועות|פשיטת מרפק ברצועות/, 'ohext:trx'],
    [/פשיטת מרפק על הקיר/, 'ohext:wall'],
    [/סקוואט פנדולום/, 'fsquat'],
    [/סקוואט במכונת בלט/, 'squat'],
    [/כפיפת עכביש|spider curl/i, 'curl:spider'],
    [/(כפיפה|כפיפת מרפקים) בכבל (מעל הראש|גבוה)|תנוחת פוזה/, 'curl:high'],
    [/כפיפה מרוכזת|כפיפת מרפקים מרוכזת/, 'curl:conc'],
    [/בייספס קרל ברצועות|כפיפת מרפקים ברצועות/, 'curl:trx'],
    [/כפיפות בטן במכונה/, 'crunch:machine'],
    [/כפיפות אופניים/, 'crunch:bike'],
    [/כפיפות אלכסוניות/, 'crunch:obl'],
    [/^מתיחת רגל אחת$/, 'crunch:sls'],
    [/^מתיחת שתי רגליים$/, 'hollow:dls'],
    [/^מאה \(/, 'hollow:hundred'],
    [/^רול-אפ$/, 'crunch:situp'],
    [/גלגול ככדור/, 'tuck:rock'],
    [/ברכיים לחזה בשכיבה/, 'tuck:hug'],
    [/המסור \(פילאטיס\)/, 'fbutterfly:saw'],
    [/העברת כדור בין ידיים לרגליים/, 'vup'],
    [/גלגול כדור מברכיים/, 'rollout'],
    [/סקאפשן/, 'raise:front'],
    [/חתירת כלב ים|seal row/i, 'row:seal'],
    [/חתירת גלישה/, 'row:paddle'],
    [/הרחקות צד (במשקול(?:ת|ות) )?(בשכיבה על הצד|בשיפוע)/, 'fsidearm:raise'],
    [/סיבוב חיצוני (במשקולת )?בשכיבה על הצד/, 'fsidearm:er'],
    [/מתיחת שינה/, 'fsidearm:sleeper'],
    [/בר זרוע/, 'fsidearm:armbar'],
    [/פלאנק קופנהגן/, 'fsideplank:cph'],
    [/פלאנק צידי עם סיבוב/, 'fsideplank:rot'],
    [/פרונט לוור/, 'lever:front'],
    [/בק לוור/, 'lever:back'],
    [/סקין דה קאט/, 'lever:skin'],
    [/דגל אנושי/, 'fflag'],
    [/לחיצת חזה בכבלים בעמידה|דחיפה בכבל יד אחת בעמידה|לחיצת חזה עם גומייה|לחיצת חזה בלנדמיין|לחיצת סבנד/, 'press:stand'],
    [/לחיצת Z/, 'ohp:z'],
    [/סטפ-אפ (במשקולות )?עם לחיצת כתפיים/, 'stepup:press'],
    [/סיסי סקוואט/, 'squat:sissy'],
    [/עליות עקבים בהטיה|דונקי.*עקבים/, 'calf:donkey'],
    [/ג׳אמפינג ג׳ק/, 'fjack'],
    [/קפיצות פוגו|קפיצות בעמידת קרב/, 'jumpsquat:pogo'],
    [/קפיצות קרסול על רגל אחת|קפיצה ונחיתה על רגל אחת/, 'jumpsquat:pogo1'],
    [/קפיצת טאק/, 'jumpsquat:tuck'],
    [/קפיצת פיצול|קפיצות בונדינג|קפיצה משולשת/, 'jumpsquat:split'],
    [/ספרול/, 'burpee:sprawl'],
    [/מתח שכמתי/, 'pullup:scap'],
    [/ג׳פרסון/, 'hinge:jeff'],
    [/פול-ת׳רו/, 'hinge:pt'],
    [/דדליפט (רומני )?(יד\/)?רגל אחת|מטוס ירך/, 'hinge:single'],
    [/כפיפת ברך (ברצועות|עם הכדור|רגל אחת על כדור|בסליידר)|גלישת עקבים/, 'legcurl:ball'],
    [/הרמת ברכיים בישיבה/, 'legraise:seated'],
    [/ברכיים לחזה ברצועות/, 'climber:tuck'],
    [/ישיבה על הכדור עם הרמת רגל/, 'legext'],
    [/צעידת כופפי ירך בשכיבה/, 'legraise:march'],
    [/מתיחת כופפי ירך על קצה ספסל/, 'stretchhip:thomas'],
    [/גוד מורנינג (במוט )?בישיבה/, 'goodmorning:seated'],
    [/מתיחת צד בישיבה/, 'fsidebend:seated'],
    [/מתיחת ארבע ראשי בשכיבה על הצד/, 'stretchquad:side'],
    [/פרונציה וסופינציה/, 'wristcar'],
    /* דצמבר 2026 — שמות מהתוכניות האמיתיות שקיבלו תנועה של תרגיל אחר:
       "פשיטת מרפק בפולי עליון" הוצגה כמשיכת פולי עליון, "הרחקת ירך בשכיבה"
       כהרחקת כתף, "הרחקת כתפיים"/"הרחקות צד בדמבלים" מהצד במקום מלפנים,
       "גלגלת בטן" כפלאנק סטטי, "כפיפת אמות" ככפיפת מרפקים, "חתירה בפולי"
       כחתירה בהטיה. הכללים האלה לפני כל השאר */
    [/קיקבא?ק פשיטת מרפק|קיקבק ליד אחורית|פשיטת מרפק לאחור/, 'kickback'],
    [/^פשיטת מרפק (עם |ב)משקולות?$/, 'ohext'],
    [/^פשיטה (בכבל |בחבל |במשקולת )?מעל הראש/, 'ohext'],
    [/היילו|הילה עם (פלטה|משקולת|קטלבל)/, 'halo'],
    [/פשיטת מרפק(?!.*מעל הראש)(?!.*בשכיבה).*(פולי|כבל|חבל)|פשיטת מרפקים בכבל/, 'pushdown'],
    [/פולאובר.*פולי עליון/, 'straightpull'],
    [/העברת (גומייה|גומיה|מקל) מעל הראש|דיסלוקייט|Dislocates/i, 'dislocate'],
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
    [/מרחיקים בכבל בעמידה|הרחקת רגל בעמידה|בעיטה צידית בעמידה|הרחקת רגל לצד|נדנוד רגל צידי/, 'flegside'],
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
    [/סיבוב חזה בישיבה|סיבוב (חזה|גו)[^,]* עם מקל/, 'trotseat'],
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
    [/ת׳רסטר|וול בול|סקוואט (גובלט במשקולת )?עם לחיצה/, 'thruster'],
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
    [/הק סקוואט|האק סקוואט|סקוואט רגליים צמודות|סקוואט צר/, 'fsquat'],
    [/לחיצת רגליים|סקוואט פנדולום|סקוואט במכונת בלט/, 'legpress'],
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
    /* "מקרבים" בלי תוספת = מכונת מקרבים בחדר כושר */
    [/מקרבים/, 'fhipmachine'],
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
    /* שם שלפני איחוד השמות ("סקוואט גבי") — אותו תרגיל, עם הציוד שלו */
    if (X.current) k = X.current(k);
    /* byName מכיר גם תרגיל שהוסתר מהספרייה ונשאר בתוכניות קיימות */
    if (X.byName) return X.byName(k) || null;
    for (var i = 0; i < X.ALL.length; i++) if (X.ALL[i].n === k) return X.ALL[i];
    return null;
  }
  function eqFromName(n) {
    if (/במוט|מוט|בסמית׳/.test(n)) return /סמית׳/.test(n) ? 'smith' : 'bar';
    if (/קטלבל/.test(n)) return 'kb';
    if (/משקולת|משקולות|דמבל|דאמבל/.test(n)) return 'db';
    if (/בכבל|כבלים|בפולי|פולי|(^|[^א-ת])כבל/.test(n)) return 'cable';
    if (/גומיי?ה/.test(n)) return 'band';
    if (/במכונ|מכונת|מכונה/.test(n)) return 'machine';
    if (/רצועות|TRX/.test(n)) return 'trx';
    if (/כדור/.test(n)) return 'ball';
    if (/במים/.test(n)) return 'water';
    return 'bw';
  }
  var NO_DEMO = /קפיצה לרוחק|קפיצה למרחק|ברוד ג׳?אמפ/;
  function classify(name, m, e) {
    /* שגיאת הקלדה בתוכנית: "מתי עם גומיה" = מתח עם גומייה */
    var n = String(name || '').replace(/^מתי (?=עם|ב)/, 'מתח ');
    var lib = libEntry(n);
    m = m || (lib && lib.m) || '';
    e = e || (lib && lib.e) || eqFromName(n);
    /* קפיצה לרוחק: בלי הדמיה עד שתהיה אחת נכונה (אראל, דצמבר 2026) */
    if (NO_DEMO.test(n)) return null;
    if (e === 'water' && !/שחיי|שחית|חתירות/.test(n) || /שחיינים/.test(n)) { if (/שחיינים/.test(n)) return { p: 'superman', v: 'swimmers', e: 'bw', m: m }; var w = classify(n.replace(/במים/, ''), m, eqFromName(n.replace(/במים/, ''))); return { p: w ? w.p : 'walk', v: w && w.v, e: 'water', m: m }; }
    var p = null;
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(n)) { p = RULES[i][1]; break; }
    if (!p) for (var j = 0; j < SYN.length; j++) if (SYN[j][0].test(n)) { p = SYN[j][1]; break; }
    if (!p) p = BY_MUSCLE[m] || null;
    if (!p) return null;
    /* הליכת חקלאי בלי ציוד בשם — עדיין משקולות בידיים */
    if (p === 'walk' && e === 'bw' && /חקלאי|פארמר/.test(n)) e = 'db';
    /* "דדליפט" / "סקוואט גובלט" / "היפ ת׳רסט" בלי ציוד בשם — עם המשקל
       הרגיל שלהם, כמו בספרייה (מוט / משקולת / מוט) */
    if (p === 'deadlift' && e === 'bw' && !/משקל גוף/.test(n)) e = 'bar';
    if (/^squat/.test(p) && e === 'bw' && /גובלט|גביע/.test(n)) e = 'db';
    if (/^squat:(zercher|pins|ssb)$/.test(p) && e === 'bw') e = 'bar';
    if (p === 'hipthrust' && e === 'bw' && /^היפ (ת׳רסט|תראסט|ת'רסט)$/.test(n)) e = 'bar';
    var v = null;
    if (p.indexOf(':') > -1) { v = p.split(':')[1]; p = p.split(':')[0]; }
    if (p === 'press' && v !== 'lowinc') v = /שיפוע שלילי/.test(n) ? 'decline' : /שיפוע/.test(n) ? 'incline' : v;
    if (p === 'ohp' && !v && (/ישיבה|מכונה|מכונת/.test(n) || e === 'machine')) v = 'seated';
    if (p === 'ohp' && (!v || v === 'seated') && /בכריעה/.test(n)) v = 'kneel';
    if (p === 'press' && v !== 'floorn' && /לחיצת רצפה/.test(n)) v = 'floor';
    if (p === 'calf') v = v === 'toeseat' ? v : /בלחיצת רגליים/.test(n) ? 'legpress' : /קדמת השוק|טיביאליס|אצבעות רגל/.test(n) ? 'toes' : /בישיבה/.test(n) ? 'seated' : v;
    if (p === 'curl' && v !== 'preacher1' && /סקוט|preacher/.test(n)) v = 'preacher';
    /* נכתב ביד בלי ציוד — כמו בספרייה, במכונה */
    if (((p === 'legext' || p === 'legcurl') && !v || p === 'fhipmachine') && e === 'bw' && !/משקל גוף/.test(n)) e = 'machine';
    if (p === 'legcurl') v = /בישיבה/.test(n) ? 'seated' : /בעמידה/.test(n) ? 'stand' : v;
    if (p === 'pushup' && !v) v = /פייק/.test(n) ? 'pike' : /על ברכיים/.test(n) ? 'knees' : v;
    if (p === 'kickbackleg' && /בעמידה/.test(n)) v = 'stand';
    /* בשכיבה על ספסל משופע / בישיבה — עד דצמבר 2026 צוירו בעמידה */
    if ((p === 'row' || p === 'reardelt') && /(בשכיבה|על ספסל|תמיכת חזה).*(שיפוע|משופע)|בשיפוע על ספסל|פרפר הפוך.*בשכיבה/.test(n)) v = 'chest';
    if (p === 'curl' && !/^inc/.test(v || '') && /בשכיבה על ספסל|על ספסל משופע|בשיפוע/.test(n)) v = 'incline';
    if (p === 'row' && /מוט T|T-?BAR|טי.?בר/i.test(n)) e = 'bar';
    if (p === 'row' && e === 'cable' && /יד אחת|ביד אחת/.test(n)) v = 'one';
    if (p === 'fly' && e === 'cable' && /בשכיבה|על ספסל/.test(n)) v = 'lying';
    if (p === 'fraise' && /בישיבה/.test(n)) v = 'seated';
    if (p === 'walk' && /סומו|מפלצת|מונסטר/.test(n) && e === 'band') p = 'fsidewalk';
    if (p === 'pullup' && !v && /גומי/.test(n)) v = 'band';
    /* זווית מצלמה: מתח ומשיכה רחבים מאחור; סנטר / צרה / הפוכה מהצד */
    if ((p === 'pullup' || p === 'pulldown') && (!v || v === 'band') && /סנטר|הפוכה|צרה|צר |ניטרל|מקביל|משולש|שלילי|אקסצנטרי|ליטרל|ארצ׳ר|ארצ'ר/.test(n)) v = 'side';
    if (p === 'ohp' && (!v || v === 'seated') && (e === 'db' || e === 'kb') && !/יד אחת|ביד אחת|כריעה|לנדמיין|ארנולד/.test(n)) v = /בעמידה/.test(n) ? 'dbstand' : 'db';
    if (p === 'squat' && /סומו/.test(n)) { p = 'fsquat'; v = 'sumo'; }
    if (p === 'plank' && !v && /פלאנק/.test(n) && (e !== 'ball' || /אמות/.test(n)) && (/מרפקים|אמות/.test(n) || !/גבוה|ידיים ישרות|נגיעות|כוכב|לפייק|ברצועות|משיכה|חתירה|גרירת/.test(n))) v = 'fore';
    if (p === 'pushup' && e === 'ball' && /רגליים על/.test(n)) v = 'feet';
    if (p === 'pushup' && !v && /שיפוע שלילי|רגליים גבוה|רגליים על ספסל/.test(n)) v = 'decline';
    else if (p === 'pushup' && !v && /בשיפוע|ידיים גבוה|ידיים על ספסל|מול קיר|על קיר/.test(n)) v = 'incline';
    if (p === 'ohp' && /לנדמיין/.test(n)) e = 'lmine';
    if (p === 'swim') v = /גב/.test(n) ? 'back' : /חזה/.test(n) ? 'breast' : /בעיטות/.test(n) ? 'kick' : v;
    if (p === 'deadlift' && /סומו/.test(n)) v = 'sumo';
    if (p === 'press' && v !== 'stand' && (e === 'machine' || /בכבלים בישיבה/.test(n)) && !/שיפוע/.test(n)) {
      var cab = /בכבלים בישיבה/.test(n);
      return { p: 'ohp', v: cab ? 'cabseat' : /יד אחת/.test(n) ? 'seated1' : 'seated', e: cab ? 'cable' : 'machine', alt: 'chestpress', m: 'chest' };
    }
    /* ---- 30.12.2026: התנוחה והציוד שבשם הם אלה שמצוירים ---- */
    var free = e === 'bar' || e === 'db' || e === 'kb' || e === 'smith';
    if (p === 'pushdown' || p === 'skull' || p === 'ohext') {
      var over = /מעל הראש/.test(n), slope = /שיפוע/.test(n), neg = /שיפוע שלילי/.test(n);
      if (p === 'pushdown' && !v) {
        if (slope || /בשכיבה/.test(n)) p = 'skull';
        /* מוט / משקולת בלי כבל: אין "פשיטה כלפי מטה" — בישיבה או בעמידה זה מעל הראש, אחרת בשכיבה */
        else if (free) p = e === 'bar' && !/בישיבה|בעמידה/.test(n) ? 'skull' : 'ohext';
        else { if (e === 'bw' && !/משקל גוף/.test(n)) e = 'cable'; if (e === 'machine') v = 'seated'; else if (/בישיבה/.test(n)) v = 'seatc'; }
      }
      if (p === 'ohext' && !v) {
        if (/בשכיבה/.test(n) && !slope) p = 'skull';
        else if (neg) { p = 'skull'; v = 'decline'; }
        else if (slope) { if (over) v = 'incline'; else { p = 'skull'; v = 'incline'; } }
        else if (/בישיבה/.test(n)) v = 'seated';
      }
      if (p === 'skull' && !v) v = neg ? 'decline' : slope ? 'incline' : null;
    }
    if (p === 'curl') {
      if (!v && /מעל הראש/.test(n) && (e === 'cable' || e === 'band')) v = /בישיבה/.test(n) ? 'highseat' : 'high';
      else if (!v && /בשכיבה/.test(n)) v = 'lying';
      else if (!v && e === 'machine') v = 'preacher';
      else if (!v && /בישיבה/.test(n)) v = /פטיש/.test(n) && (e === 'db' || e === 'bw') ? 'seatham' : 'seated';
      else if (!v && /בייסיאן/.test(n)) v = 'bayes';
      else if (!v && /דראג|drag/i.test(n)) v = 'drag';
      else if (!v && /איזומטרי/.test(n)) v = 'iso';
      else if (!v && /מגבת/.test(n)) v = 'towel';
      else if (!v && /פטיש/.test(n) && e !== 'cable' && e !== 'bar') v = 'hammer';
    }
    return { p: p, v: v, e: e, m: m };
  }

  /* ---------- שרירים עובדים ----------
     העיקרי — קבוצת השריר של התרגיל בספרייה. אם אין (שם שהוקלד ביד, או
     קטגוריה כמו "גוף מלא"), הראשון ברשימה של התבנית. השאר — מסייעים. */
  var MUS_HE = { chest: 'חזה', back: 'גב', shoulders: 'כתפיים', biceps: 'יד קדמית', triceps: 'יד אחורית',
                 quads: 'ארבע ראשי', hams: 'המסטרינג', glutes: 'עכוז', calves: 'תאומים', core: 'בטן וליבה' };
  var PM = {
    squat: ['quads', 'glutes', 'core'], fsquat: ['quads', 'glutes'], dislocate: ['shoulders'], halo: ['shoulders', 'core'], jumpsquat: ['quads', 'glutes', 'calves'], boxjump: ['quads', 'glutes', 'calves'],
    lunge: ['quads', 'glutes'], bulgarian: ['quads', 'glutes'], stepup: ['quads', 'glutes'],
    hinge: ['hams', 'glutes', 'back'], deadlift: ['back', 'glutes', 'hams'], goodmorning: ['hams', 'back'],
    swing: ['glutes', 'hams', 'core'], hipthrust: ['glutes', 'hams'], bridge: ['glutes', 'hams'], calf: ['calves'],
    legext: ['quads'], legcurl: ['hams'], legpress: ['quads', 'glutes'], pushup: ['chest', 'triceps', 'core'],
    plank: ['core', 'shoulders'], climber: ['core', 'quads'], dip: ['triceps', 'chest'], benchdip: ['triceps'],
    press: ['chest', 'triceps', 'shoulders'], fly: ['chest'], pullover: ['back', 'chest'], ohp: ['shoulders', 'triceps'],
    raise: ['shoulders'], reardelt: ['shoulders', 'back'], facepull: ['shoulders', 'back'], shrug: ['back'],
    uprow: ['shoulders', 'back'], row: ['back', 'biceps'], seatedrow: ['back', 'biceps'], invrow: ['back', 'biceps'],
    pulldown: ['back', 'biceps'], pullup: ['back', 'biceps'], hangraise: ['core'], lsitpull: ['back', 'biceps', 'core'], dipraise: ['core'], fpullapart: ['shoulders', 'back'], fsidelunge: ['quads', 'glutes'], fraise: ['shoulders'], flegside: ['glutes'], fskater: ['quads', 'glutes'], fsidebend: ['core'], fsidewalk: ['glutes'], fstepside: ['quads', 'glutes'], fsidelie: ['glutes'], fsideplank: ['core'], doorchest: ['chest', 'shoulders'], fcrossarm: ['shoulders'], ohtri: ['triceps'], forearm: ['forearms'], 'forearm:wall': ['biceps', 'chest'], neck: ['traps'], latstretch: ['back'], openbook: ['back', 'chest'], tkneel: ['back'], seatedham: ['hams'], lyingham: ['hams'], fbutterfly: ['glutes'], wallcalf: ['calves'], figure4: ['glutes'], stephams: ['hams', 'back'], rolldown: ['back', 'hams'], ankle: ['calves'], kneewall: ['calves'], wristcar: ['forearms'], quadhip: ['glutes'], downdog: ['hams', 'calves', 'shoulders'], rollback: ['back'], rollquad: ['quads'], rollglute: ['glutes'], rollcalf: ['calves'], rollfoot: ['calves'], pigeon: ['glutes'], cobra: ['core', 'back'], hang: ['back', 'shoulders'], kpulldown: ['back', 'biceps'], seatedlegpress: ['quads', 'glutes'], scapdip: ['shoulders', 'back', 'triceps'], ropeclimb: ['back', 'biceps', 'core'], pistol: ['quads', 'glutes', 'core'], hip9090: ['glutes'], inchworm: ['hams', 'shoulders', 'core'], legswing: ['hams', 'glutes'], curl: ['biceps'],
    pushdown: ['triceps'], ohext: ['triceps'], skull: ['triceps'], kickback: ['triceps'], crunch: ['core'],
    legraise: ['core'], twist: ['core'], woodchop: ['core', 'shoulders'], pallof: ['core'], deadbug: ['core'],
    birddog: ['core', 'glutes', 'back'], kickbackleg: ['glutes'], sidelying: ['glutes'], superman: ['back', 'glutes'],
    run: ['quads', 'hams', 'calves'], walk: ['quads', 'calves', 'core'], bike: ['quads', 'calves'],
    rower: ['back', 'quads', 'biceps'], jumprope: ['calves'], box: ['shoulders', 'core'], kick: ['glutes', 'core'],
    swim: ['back', 'shoulders'], popup: ['chest', 'triceps', 'quads'], squatkneel: ['quads', 'glutes', 'core'], kneeljump: ['quads', 'glutes', 'core'], onelegstand: ['glutes', 'calves', 'core'], itstretch: ['glutes', 'core'], stretchham: ['hams'], stretchquad: ['quads'],
    stretchhip: ['glutes', 'quads'], 'stretchhip:warrior': ['quads', 'glutes'], 'stretchhip:split': ['hams', 'quads'], 'stretchhip:halfsplit': ['hams', 'calves'], 'stretchhip:flow': ['hams', 'quads'],
    'catcow:wrist': ['forearms'], 'hip9090:breath': ['core'], 'childpose:frog': ['glutes'], 'openbook:brettzel': ['back', 'quads', 'chest'], 'stretchup:reach': ['back', 'shoulders'], 'stretchup:reachup': ['back', 'shoulders'], 'rollquad:it': ['quads', 'glutes'], 'rollquad:add': ['glutes'],
    stretchup: ['chest', 'shoulders'], trotseat: ['core', 'back'], childpose: ['back'], circles: ['shoulders'],
    hipcar: ['glutes'], catcow: ['back', 'core'], roll: [], sled: ['quads', 'glutes'], ropes: ['shoulders', 'core'],
    throw: ['shoulders', 'core', 'quads'], slam: ['core', 'back'], thruster: ['quads', 'shoulders'],
    clean: ['back', 'glutes', 'quads'], snatch: ['shoulders', 'back', 'glutes'], carryover: ['shoulders', 'core'],
    getup: ['core', 'shoulders'], burpee: ['quads', 'chest', 'core'], hold: [],
    hyper: ['back', 'glutes', 'hams'], revhyper: ['glutes', 'hams', 'back'], straightpull: ['back', 'shoulders'],
    hspu: ['shoulders', 'triceps', 'core'], vup: ['core'], hollow: ['core'], nordic: ['hams', 'glutes'],
    fhipmachine: ['glutes'], fextrot: ['shoulders'], fcuban: ['shoulders', 'back'],
    rollout: ['core', 'back', 'shoulders'], wristcurl: ['forearms'],
    hydrant: ['glutes', 'core'], tuck: ['core', 'back'], lever: ['back', 'core', 'shoulders'], fflag: ['core', 'shoulders', 'back'],
    fjack: ['calves', 'shoulders', 'glutes'], fsidearm: ['shoulders']
  };
  /* שמות לתצוגה בלבד. "אמות" לא נכנס ל-MUS_HE — משם נבנים מסנני הספרייה,
     ואין בספרייה קבוצת שריר כזו */
  var MUS_NAME = Object.assign({ forearms: 'אמות', traps: 'טרפז וצוואר' }, MUS_HE);
  function musclesFor(c) {
    if (c.p === 'wristcurl') return ['forearms', 'biceps'];
    var list = (PM[c.p + ':' + c.v] || PM[c.p] || []).slice();
    var pri = MUS_HE[c.m] ? c.m : list[0];
    if (!pri) return [];
    return [pri].concat(list.filter(function (k) { return k !== pri; }));
  }
  function muscles(name) { var c = classify(name); return c ? musclesFor(c) : []; }

  /* ---------- ניתוח תנועתי (מנוע בלבד) ----------
     24.12.2026, אראל: מצב "הניתוח האנטומי" ירד לגמרי מחלון ההדמיה — אין לשונית,
     אין עצמות, אין קשתות זווית ואין טבלת מפרקים. הטבלה כאן נשארת כי ממנה נגזרים
     הקצב (ירידה איטית, עלייה מהירה), התווית שמעל ההדמיה ("עלייה · מאמץ") וזוהר
     השריר בשלב המאמץ. היא לא מוצגת למתאמן.
     לכל תבנית: סוג, שם השלב הקונצנטרי, שם השלב האקסצנטרי, ושורות:
     [מפרק, תנועה בשלב הקונצנטרי, מישור, שרירים מבצעים, 'i' = עבודה איזומטרית לאורך כל התרגיל].
     סוגים: dyn — כוח (קונצנטרי/אקסצנטרי), iso — החזקה, str — מתיחה, cyc — תנועה מחזורית, rel — שחרור.
     בשלב האקסצנטרי התנועה הפוכה ואותם שרירים עובדים בהתארכות. איזה מעבר
     הוא הקונצנטרי נמדד מהתנועה עצמה (anConc), לא נקבע ביד.
     מישור: s — סגיטלי (ציר רוחבי), f — פרונטלי (ציר קדמי-אחורי), t — טרנסברסלי (ציר אורך). */
  var AN = {
    squat: ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג, מקרב גדול'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['קרסול', 'כפיפה פלנטרית', 's', 'סולאוס, תאומים'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, בטן', 'i']]],
    'squat:deep': ['str', '', '', [['ירך', 'כפיפה מלאה', 's', 'עכוז גדול, מקרבים'], ['קרסול', 'כפיפה גבית', 's', 'סולאוס, תאומים'], ['ברך', 'כפיפה מלאה', 's', 'ארבע ראשי']]],
    'squat:wall': ['iso', '', '', [['ברך', 'כפיפה 90°', 's', 'ארבע ראשי'], ['ירך', 'כפיפה 90°', 's', 'עכוז גדול, המסטרינג'], ['עמוד שדרה', 'גב צמוד לקיר', 's', 'בטן, זוקפי גו']]],
    jumpsquat: ['dyn', 'ניתור', 'נחיתה', [['ירך', 'פשיטה', 's', 'עכוז גדול'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס']]],
    boxjump: ['dyn', 'ניתור', 'נחיתה', [['ירך', 'פשיטה', 's', 'עכוז גדול'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס']]],
    lunge: ['dyn', 'עלייה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי (רגל קדמית)'], ['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג (רגל קדמית)'], ['ירך', 'הרחקה מול קירוב', 'f', 'עכוז בינוני (ייצוב האגן)', 'i']]],
    bulgarian: ['dyn', 'עלייה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי (רגל קדמית)'], ['ירך', 'פשיטה', 's', 'עכוז גדול (רגל קדמית)'], ['ירך', 'ייצוב אגן', 'f', 'עכוז בינוני', 'i']]],
    stepup: ['dyn', 'עלייה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['קרסול', 'כפיפה פלנטרית', 's', 'סולאוס']]],
    pistol: ['dyn', 'עלייה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['קרסול', 'כפיפה פלנטרית', 's', 'סולאוס'], ['ירך', 'כפיפה (רגל חופשית)', 's', 'כופפי ירך', 'i']]],
    hinge: ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה', 's', 'המסטרינג, עכוז גדול'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו', 'i'], ['ברך', 'כפיפה קלה קבועה', 's', 'ארבע ראשי', 'i']]],
    deadlift: ['dyn', 'משיכה', 'הורדה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג, מקרב גדול'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, רחב גבי', 'i'], ['אצבעות', 'אחיזה', 's', 'כופפי האצבעות', 'i']]],
    goodmorning: ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה', 's', 'המסטרינג, עכוז גדול'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו', 'i']]],
    swing: ['dyn', 'הנפה', 'חזרה בין הרגליים', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['כתף', 'כפיפה (תנופה)', 's', 'דלתואיד קדמי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, בטן', 'i']]],
    hipthrust: ['dyn', 'דחיפה', 'ירידה', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['ברך', 'כפיפה 90° קבועה', 's', 'ארבע ראשי', 'i']]],
    bridge: ['dyn', 'הרמה', 'ירידה', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן', 'i']]],
    calf: ['dyn', 'עלייה', 'ירידה', [['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס']]],
    'calf:seated': ['dyn', 'עלייה', 'ירידה', [['קרסול', 'כפיפה פלנטרית', 's', 'סולאוס (הברך כפופה — התאומים כמעט לא עובדים)']]],
    'calf:toes': ['dyn', 'הרמת קדמת כף הרגל', 'הורדה', [['קרסול', 'כפיפה גבית', 's', 'טיביאליס קדמי']]],
    legext: ['dyn', 'פשיטה', 'חזרה', [['ברך', 'פשיטה', 's', 'ארבע ראשי']]],
    legcurl: ['dyn', 'כפיפה', 'חזרה', [['ברך', 'כפיפה', 's', 'המסטרינג, תאומים']]],
    nordic: ['dyn', 'חזרה למעלה', 'ירידה', [['ברך', 'כפיפה', 's', 'המסטרינג'], ['ירך', 'מנח ניטרלי', 's', 'עכוז גדול', 'i']]],
    'nordic:rev': ['dyn', 'חזרה', 'הטיה אחורה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'מנח ניטרלי', 's', 'עכוז גדול, בטן', 'i']]],
    legpress: ['dyn', 'דחיפה', 'חזרה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול']]],
    seatedlegpress: ['dyn', 'דחיפה', 'חזרה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול']]],
    pushup: ['dyn', 'דחיפה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי', 't', 'חזה גדול, דלתואיד קדמי'], ['שכמה', 'הקדמה', 't', 'סרטוס קדמי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, רוחבי בטן', 'i']]],
    'pushup:pike': ['dyn', 'דחיפה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי ואמצעי, טרפז עליון']]],
    plank: ['iso', '', '', [['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, רוחבי בטן, אלכסוניים'], ['ירך', 'מנח ניטרלי', 's', 'עכוז גדול, כופפי ירך'], ['כתף', 'כפיפה ~70°', 's', 'דלתואיד קדמי, סרטוס קדמי']]],
    'plank:fore': ['iso', '', '', [['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, רוחבי בטן, אלכסוניים'], ['ירך', 'מנח ניטרלי', 's', 'עכוז גדול, כופפי ירך'], ['כתף', 'כפיפה ~80°', 's', 'דלתואיד קדמי, סרטוס קדמי, חזה גדול'], ['מרפק', 'כפיפה 90°', 's', 'האמה נשענת על הרצפה']]],
    rollout: ['dyn', 'חזרה', 'גלגול קדימה', [['כתף', 'פשיטה', 's', 'רחב גבי, תלת-ראשי (ראש ארוך)'], ['ירך', 'כפיפה', 's', 'כופפי ירך (איליופסואס)'], ['עמוד שדרה', 'מנח ניטרלי — נגד קשת', 's', 'בטן ישרה, רוחבי בטן', 'i']]],
    wristcurl: ['dyn', 'כפיפה', 'פשיטה', [['שורש כף יד', 'כפיפה', 's', 'כופפי שורש כף היד']]],
    'wristcurl:rev': ['dyn', 'פשיטה', 'חזרה', [['שורש כף יד', 'פשיטה', 's', 'פושטי שורש כף היד']]],
    climber: ['cyc', '', '', [['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך, ישר ירכי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, רוחבי בטן'], ['כתף', 'כפיפה קבועה', 's', 'דלתואיד קדמי, סרטוס קדמי']]],
    dip: ['dyn', 'דחיפה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה', 's', 'חזה גדול (תחתון), דלתואיד קדמי'], ['שכמה', 'הורדה', 'f', 'חזה קטן, טרפז תחתון']]],
    scapdip: ['dyn', 'דחיפה', 'ירידה', [['שכמה', 'הורדה', 'f', 'טרפז תחתון, חזה קטן, רחב גבי']]],
    benchdip: ['dyn', 'דחיפה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי, חזה גדול']]],
    press: ['dyn', 'לחיצה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי', 't', 'חזה גדול, דלתואיד קדמי'], ['שכמה', 'נסיגה קבועה', 't', 'מעויינים, טרפז אמצעי', 'i']]],
    'press:incline': ['dyn', 'לחיצה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי וכפיפה', 't', 'חזה גדול — חלק עליון (בריחי), דלתואיד קדמי']]],
    'press:decline': ['dyn', 'לחיצה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי', 't', 'חזה גדול — חלק תחתון, דלתואיד קדמי']]],
    chestpress: ['dyn', 'לחיצה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי', 't', 'חזה גדול, דלתואיד קדמי']]],
    fly: ['dyn', 'סגירה', 'פתיחה', [['כתף', 'קירוב אופקי', 't', 'חזה גדול, דלתואיד קדמי'], ['מרפק', 'כפיפה קלה קבועה', 's', 'דו-ראשי', 'i']]],
    pullover: ['dyn', 'משיכה', 'הורדה מעל הראש', [['כתף', 'פשיטה', 's', 'רחב גבי, חזה גדול (תחתון), תלת-ראשי (ראש ארוך)']]],
    ohp: ['dyn', 'לחיצה', 'ירידה', [['כתף', 'כפיפה', 's', 'דלתואיד קדמי ואמצעי, חזה גדול (עליון)'], ['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['שכמה', 'סיבוב כלפי מעלה', 'f', 'טרפז, סרטוס קדמי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן, עכוז', 'i']]],
    raise: ['dyn', 'הרמה', 'הורדה', [['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי, סופרספינטוס']]],
    'raise:front': ['dyn', 'הנפה', 'הורדה', [['כתף', 'כפיפה', 's', 'דלתואיד קדמי, חזה גדול (עליון)']]],
    reardelt: ['dyn', 'פתיחה', 'חזרה', [['כתף', 'הרחקה אופקית', 't', 'דלתואיד אחורי, אינפרספינטוס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו', 'i']]],
    facepull: ['dyn', 'משיכה', 'חזרה', [['כתף', 'הרחקה אופקית וסיבוב חיצוני', 't', 'דלתואיד אחורי, אינפרספינטוס, טרס קטן'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי']]],
    shrug: ['dyn', 'הרמה', 'הורדה', [['שכמה', 'הרמה', 'f', 'טרפז עליון, מרים השכמה']]],
    uprow: ['dyn', 'משיכה', 'הורדה', [['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'הרמה', 'f', 'טרפז עליון']]],
    row: ['dyn', 'משיכה', 'הורדה', [['כתף', 'פשיטה', 's', 'רחב גבי, טרס גדול, דלתואיד אחורי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי'], ['עמוד שדרה', 'מנח ניטרלי בהטיה', 's', 'זוקפי גו, המסטרינג', 'i']]],
    seatedrow: ['dyn', 'משיכה', 'חזרה', [['כתף', 'פשיטה', 's', 'רחב גבי, טרס גדול, דלתואיד אחורי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי']]],
    invrow: ['dyn', 'משיכה', 'ירידה', [['כתף', 'פשיטה', 's', 'רחב גבי, דלתואיד אחורי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי'], ['עמוד שדרה', 'גוף ישר', 's', 'בטן, עכוז', 'i']]],
    pulldown: ['dyn', 'משיכה', 'חזרה', [['כתף', 'קירוב', 'f', 'רחב גבי, טרס גדול'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'הורדה', 'f', 'טרפז תחתון, מעויינים']]],
    kpulldown: ['dyn', 'משיכה', 'חזרה', [['כתף', 'קירוב', 'f', 'רחב גבי, טרס גדול'], ['מרפק', 'כפיפה', 's', 'דו-ראשי'], ['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים', 'i']]],
    pullup: ['dyn', 'עלייה', 'ירידה', [['כתף', 'קירוב', 'f', 'רחב גבי, טרס גדול'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס, ברכיורדיאליס'], ['שכמה', 'הורדה', 'f', 'טרפז תחתון, מעויינים']]],
    lsitpull: ['dyn', 'עלייה', 'ירידה', [['כתף', 'קירוב', 'f', 'רחב גבי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי'], ['ירך', 'כפיפה 90° קבועה', 's', 'כופפי ירך, בטן ישרה', 'i']]],
    hangraise: ['dyn', 'הרמה', 'הורדה', [['ירך', 'כפיפה', 's', 'כופפי ירך (איליופסואס), ישר ירכי'], ['עמוד שדרה', 'כפיפה (גלגול אגן)', 's', 'בטן ישרה'], ['כתף', 'תלייה פעילה', 's', 'רחב גבי, כופפי האצבעות', 'i']]],
    dipraise: ['dyn', 'הרמה', 'הורדה', [['ירך', 'כפיפה', 's', 'כופפי ירך, ישר ירכי'], ['עמוד שדרה', 'כפיפה (גלגול אגן)', 's', 'בטן ישרה'], ['שכמה', 'הורדה', 'f', 'טרפז תחתון, רחב גבי', 'i']]],
    'cobra:camel': ['str', '', '', [['עמוד שדרה', 'פשיטה', 's', 'בטן ישרה'], ['ירך', 'פשיטה', 's', 'כופפי ירך, ישר ירכי'], ['כתף', 'פשיטה', 'f', 'חזה גדול, דלתואיד קדמי']]],
    'dipraise:hold': ['iso', '', '', [['ירך', 'כפיפה 90°', 's', 'כופפי ירך, ישר ירכי'], ['ברך', 'פשיטה מלאה', 's', 'ארבע ראשי'], ['שכמה', 'הורדה', 'f', 'טרפז תחתון, רחב גבי'], ['מרפק', 'פשיטה נעולה', 's', 'תלת-ראשי']]],
    ropeclimb: ['cyc', '', '', [['כתף', 'פשיטה וקירוב לסירוגין', 's', 'רחב גבי, טרס גדול'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['אצבעות', 'אחיזה', 's', 'כופפי האצבעות']]],
    hip9090: ['cyc', '', '', [['ירך', 'סיבוב פנימי וחיצוני לסירוגין', 't', 'סובבי ירך, עכוז בינוני']]],
    inchworm: ['cyc', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג (מתיחה)'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי, סרטוס קדמי'], ['עמוד שדרה', 'מנח ניטרלי בפלאנק', 's', 'בטן']]],
    legswing: ['cyc', '', '', [['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך, עכוז גדול, המסטרינג']]],
    pigeon: ['str', '', '', [['ירך (קדמית)', 'כפיפה וסיבוב חיצוני', 't', 'עכוז גדול, פיריפורמיס'], ['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך']]],
    cobra: ['str', '', '', [['עמוד שדרה', 'פשיטה', 's', 'בטן ישרה'], ['ירך', 'פשיטה', 's', 'כופפי ירך']]],
    hang: ['iso', '', '', [['כתף', 'כפיפה מלאה', 's', 'רחב גבי (נמתח), שרוול מסובב'], ['אצבעות', 'אחיזה', 's', 'כופפי האצבעות']]],
    doorchest: ['str', '', '', [['כתף', 'הרחקה אופקית', 't', 'חזה גדול, דלתואיד קדמי']]],
    ohtri: ['str', '', '', [['מרפק', 'כפיפה מלאה', 's', 'תלת-ראשי (ראש ארוך)'], ['כתף', 'כפיפה מלאה', 's', 'רחב גבי']]],
    forearm: ['str', '', '', [['שורש כף יד', 'פשיטה', 's', 'כופפי שורש כף היד']]],
    neck: ['str', '', '', [['עמוד שדרה צווארי', 'כפיפה צידית', 'f', 'טרפז עליון, סקלנים']]],
    latstretch: ['str', '', '', [['כתף', 'כפיפה מלאה', 's', 'רחב גבי, טרס גדול'], ['ירך', 'כפיפה', 's', 'המסטרינג']]],
    openbook: ['cyc', '', '', [['עמוד שדרה חזי', 'סיבוב', 't', 'אלכסוניים, זוקפי גו'], ['כתף', 'הרחקה אופקית', 't', 'חזה גדול (נמתח)']]],
    tkneel: ['cyc', '', '', [['עמוד שדרה חזי', 'סיבוב', 't', 'אלכסוניים, מעויינים']]],
    trotseat: ['cyc', '', '', [['עמוד שדרה חזי', 'סיבוב לסירוגין', 't', 'אלכסוניים חיצוניים ופנימיים, זוקפי גו'], ['אגן', 'נעול', 't', 'עכוז, מקרבי ירך', 'i'], ['כתף', 'מחזיקה את המקל', 's', 'טרפז, מעויינים', 'i']]],
    seatedham: ['str', '', '', [['ירך', 'כפיפה (הטיה מהאגן)', 's', 'המסטרינג']]],
    lyingham: ['str', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג, תאומים']]],
    wallcalf: ['str', '', '', [['קרסול', 'כפיפה גבית', 's', 'תאומים, סולאוס']]],
    figure4: ['str', '', '', [['ירך', 'כפיפה וסיבוב חיצוני', 't', 'פיריפורמיס, עכוז גדול']]],
    stephams: ['str', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג'], ['קרסול', 'כפיפה גבית', 's', 'תאומים']]],
    rolldown: ['cyc', '', '', [['עמוד שדרה', 'כפיפה ופשיטה חוליה אחר חוליה', 's', 'זוקפי גו, בטן ישרה'], ['ירך', 'כפיפה', 's', 'המסטרינג']]],
    ankle: ['cyc', '', '', [['קרסול', 'כפיפה גבית ופלנטרית במעגל', 's', 'טיביאליס קדמי, תאומים, פרונאוס']]],
    kneewall: ['cyc', '', '', [['קרסול', 'כפיפה גבית', 's', 'סולאוס, תאומים (נמתחים)'], ['ברך', 'כפיפה', 's', 'ארבע ראשי']]],
    wristcar: ['cyc', '', '', [['שורש כף יד', 'כפיפה, פשיטה וסטייה במעגל', 's', 'כופפי ופושטי שורש כף היד']]],
    quadhip: ['cyc', '', '', [['ירך', 'כפיפה, הרחקה וסיבוב במעגל', 't', 'עכוז בינוני, כופפי ירך, סובבי ירך'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן']]],
    downdog: ['str', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג'], ['קרסול', 'כפיפה גבית', 's', 'תאומים, סולאוס'], ['כתף', 'כפיפה מלאה', 's', 'רחב גבי']]],
    rollback: ['rel', '', '', [['עמוד שדרה חזי', 'פשיטה מעל הגליל', 's', 'זוקפי גו, רחב גבי']]],
    rollquad: ['rel', '', '', [['ירך', 'גלגול לאורך הירך', 's', 'ארבע ראשי']]],
    rollglute: ['rel', '', '', [['ירך', 'גלגול על העכוז', 't', 'עכוז גדול, פיריפורמיס']]],
    rollcalf: ['rel', '', '', [['שוק', 'גלגול לאורך השוק', 's', 'תאומים, סולאוס']]],
    rollfoot: ['rel', '', '', [['כף הרגל', 'גלגול לאורך הקשת', 's', 'פסיה פלנטרית']]],
    roll: ['rel', '', '', [['רקמות רכות', 'גלגול', 's', 'השריר שמעל הגליל']]],
    fsidelunge: ['dyn', 'דחיפה חזרה', 'ירידה לצד', [['ברך', 'פשיטה', 's', 'ארבע ראשי (רגל עובדת)'], ['ירך', 'פשיטה', 's', 'עכוז גדול (רגל עובדת)'], ['ירך (רגל ישרה)', 'הרחקה', 'f', 'מקרבים (נמתחים)']]],
    fraise: ['dyn', 'הרמה', 'הורדה', [['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי, סופרספינטוס'], ['שכמה', 'סיבוב כלפי מעלה', 'f', 'טרפז, סרטוס קדמי']]],
    flegside: ['dyn', 'הרחקה', 'חזרה', [['ירך', 'הרחקה', 'f', 'עכוז בינוני, עכוז קטן, מותח הפסיה'], ['ירך (רגל עמידה)', 'ייצוב אגן', 'f', 'עכוז בינוני', 'i']]],
    fskater: ['dyn', 'דחיפה', 'נחיתה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה והרחקה', 'f', 'עכוז גדול ובינוני']]],
    fsidebend: ['str', '', '', [['עמוד שדרה', 'כפיפה צידית', 'f', 'אלכסוניים, מרבע מותני (נמתחים)']]],
    fsidewalk: ['cyc', '', '', [['ירך', 'הרחקה', 'f', 'עכוז בינוני, עכוז קטן'], ['ברך', 'כפיפה קבועה', 's', 'ארבע ראשי']]],
    fstepside: ['dyn', 'עלייה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול ובינוני']]],
    fsidelie: ['dyn', 'הרמה', 'הורדה', [['ירך', 'הרחקה', 'f', 'עכוז בינוני, עכוז קטן']]],
    fsideplank: ['iso', '', '', [['עמוד שדרה', 'מנח ניטרלי', 'f', 'אלכסוניים, מרבע מותני'], ['ירך', 'הרחקה', 'f', 'עכוז בינוני'], ['כתף', 'ייצוב', 'f', 'דלתואיד, סרטוס קדמי']]],
    fhipmachine: ['dyn', 'קירוב', 'פתיחה', [['ירך', 'קירוב', 'f', 'מקרבים (ארוך, קצר, גדול), מסרק, חטוב']]],
    fhipabd: ['dyn', 'פתיחה', 'חזרה', [['ירך', 'הרחקה', 'f', 'עכוז בינוני, עכוז קטן, מותח הפסיה']]],
    fpullapart: ['dyn', 'פתיחה', 'חזרה', [['כתף', 'הרחקה אופקית', 't', 'דלתואיד אחורי, אינפרספינטוס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי']]],
    fcrossarm: ['str', '', '', [['כתף', 'קירוב אופקי', 't', 'דלתואיד אחורי, אינפרספינטוס']]],
    fbutterfly: ['str', '', '', [['ירך', 'הרחקה וסיבוב חיצוני', 'f', 'מקרבים']]],
    fcuban: ['dyn', 'סיבוב והרמה', 'חזרה', [['כתף', 'סיבוב חיצוני', 't', 'אינפרספינטוס, טרס קטן'], ['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי']]],
    fextrot: ['dyn', 'סיבוב', 'חזרה', [['כתף', 'סיבוב חיצוני', 't', 'אינפרספינטוס, טרס קטן'], ['מרפק', 'כפיפה 90° קבועה', 's', 'דו-ראשי', 'i']]],
    fintrot: ['dyn', 'סיבוב', 'חזרה', [['כתף', 'סיבוב פנימי', 't', 'תת-שכמי, חזה גדול, רחב גבי'], ['מרפק', 'כפיפה 90° קבועה', 's', 'דו-ראשי', 'i']], 'flip'],
    curl: ['dyn', 'הרמה', 'הורדה', [['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס, ברכיורדיאליס'], ['כתף', 'מנח ניטרלי', 's', 'דלתואיד קדמי (מייצב)', 'i']]],
    hammer: ['dyn', 'הרמה', 'הורדה', [['מרפק', 'כפיפה', 's', 'ברכיורדיאליס, ברכיאליס, דו-ראשי'], ['כתף', 'מנח ניטרלי', 's', 'דלתואיד קדמי (מייצב)', 'i']]],
    pushdown: ['dyn', 'פשיטה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'מנח ניטרלי צמוד לגוף', 's', 'רחב גבי (מייצב)', 'i']]],
    ohext: ['dyn', 'פשיטה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי (דגש על הראש הארוך)'], ['כתף', 'כפיפה מלאה קבועה', 's', 'דלתואיד (מייצב)', 'i']]],
    skull: ['dyn', 'פשיטה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה ~90° קבועה', 's', 'רחב גבי, דלתואיד (מייצבים)', 'i']]],
    kickback: ['dyn', 'פשיטה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'פשיטה קבועה', 's', 'דלתואיד אחורי (מייצב)', 'i']]],
    crunch: ['dyn', 'כפיפה', 'חזרה', [['עמוד שדרה', 'כפיפה', 's', 'בטן ישרה, אלכסוניים']]],
    'crunch:situp': ['dyn', 'עלייה', 'ירידה', [['עמוד שדרה', 'כפיפה', 's', 'בטן ישרה, אלכסוניים'], ['ירך', 'כפיפה', 's', 'כופפי ירך (איליופסואס)']]],
    legraise: ['dyn', 'הרמה', 'הורדה', [['ירך', 'כפיפה', 's', 'כופפי ירך, ישר ירכי'], ['עמוד שדרה', 'גב תחתון צמוד', 's', 'בטן ישרה, רוחבי בטן', 'i']]],
    twist: ['cyc', '', '', [['עמוד שדרה', 'סיבוב לסירוגין', 't', 'אלכסוניים חיצוניים ופנימיים'], ['ירך', 'כפיפה קבועה', 's', 'כופפי ירך, בטן ישרה']]],
    woodchop: ['dyn', 'חיתוך באלכסון', 'חזרה', [['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים'], ['כתף', 'קירוב באלכסון', 'f', 'רחב גבי, חזה גדול'], ['ירך', 'סיבוב', 't', 'עכוז', 'i']]],
    pallof: ['dyn', 'דחיפה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן', 'i']]],
    deadbug: ['cyc', '', '', [['ירך', 'פשיטה וכפיפה לסירוגין', 's', 'כופפי ירך'], ['כתף', 'כפיפה ופשיטה לסירוגין', 's', 'דלתואיד קדמי'], ['עמוד שדרה', 'גב תחתון צמוד', 's', 'בטן ישרה, רוחבי בטן']]],
    birddog: ['cyc', '', '', [['ירך', 'פשיטה', 's', 'עכוז גדול'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי, טרפז תחתון'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, רב-מפצלי, בטן']]],
    kickbackleg: ['dyn', 'בעיטה', 'חזרה', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן', 'i']]],
    sidelying: ['dyn', 'פתיחה', 'סגירה', [['ירך', 'סיבוב חיצוני והרחקה', 't', 'עכוז בינוני, סובבים חיצוניים']]],
    superman: ['dyn', 'הרמה', 'הורדה', [['עמוד שדרה', 'פשיטה', 's', 'זוקפי גו'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['כתף', 'כפיפה', 's', 'דלתואיד, טרפז תחתון']]],
    hyper: ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו', 'i']]],
    revhyper: ['dyn', 'הרמה', 'הורדה', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג']]],
    straightpull: ['dyn', 'משיכה', 'חזרה', [['כתף', 'פשיטה', 's', 'רחב גבי, טרס גדול, תלת-ראשי (ראש ארוך)'], ['מרפק', 'פשיטה קבועה', 's', 'תלת-ראשי', 'i']]],
    hspu: ['dyn', 'דחיפה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה', 's', 'דלתואיד, טרפז עליון'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן', 'i']]],
    vup: ['dyn', 'קיפול', 'פתיחה', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'כפיפה', 's', 'בטן ישרה']]],
    'vup:hold': ['iso', '', '', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, זוקפי גו']]],
    hollow: ['iso', '', '', [['עמוד שדרה', 'כפיפה קלה — גב תחתון צמוד', 's', 'בטן ישרה, רוחבי בטן'], ['ירך', 'פשיטה', 's', 'כופפי ירך']]],
    'hollow:rock': ['cyc', '', '', [['עמוד שדרה', 'כפיפה קלה קבועה', 's', 'בטן ישרה, רוחבי בטן'], ['ירך', 'פשיטה', 's', 'כופפי ירך']]],
    run: ['cyc', '', '', [['ירך', 'כפיפה ופשיטה', 's', 'כופפי ירך, עכוז גדול, המסטרינג'], ['ברך', 'כפיפה ופשיטה', 's', 'ארבע ראשי, המסטרינג'], ['קרסול', 'כפיפה פלנטרית בדחיפה', 's', 'תאומים, סולאוס']]],
    walk: ['cyc', '', '', [['ירך', 'כפיפה ופשיטה', 's', 'כופפי ירך, עכוז גדול'], ['ברך', 'כפיפה ופשיטה', 's', 'ארבע ראשי, המסטרינג'], ['קרסול', 'כפיפה פלנטרית בדחיפה', 's', 'תאומים, סולאוס']]],
    bike: ['cyc', '', '', [['ברך', 'פשיטה בדחיפה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה בדחיפה', 's', 'עכוז גדול'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס']]],
    rower: ['cyc', '', '', [['ברך', 'פשיטה בדחיפה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['כתף', 'פשיטה', 's', 'רחב גבי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי']]],
    jumprope: ['cyc', '', '', [['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס'], ['שורש כף יד', 'סיבוב', 't', 'שרירי האמה']]],
    box: ['cyc', '', '', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי, חזה גדול'], ['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים']]],
    kick: ['dyn', 'בעיטה', 'חזרה', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים']]],
    swim: ['cyc', '', '', [['כתף', 'פשיטה וכפיפה', 's', 'רחב גבי, חזה גדול, דלתואיד'], ['ירך', 'בעיטות', 's', 'עכוז, ארבע ראשי']]],
    popup: ['dyn', 'קפיצה לעמידה', 'חזרה', [['מרפק', 'פשיטה מלאה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי', 't', 'חזה גדול'], ['ירך', 'כפיפה מלאה', 's', 'כופפי ירך'], ['ברך', 'כפיפה קלה בנחיתה', 's', 'ארבע ראשי']]],
    stretchham: ['str', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג']]],
    stretchquad: ['str', '', '', [['ברך', 'כפיפה מלאה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'ישר ירכי']]],
    stretchhip: ['str', '', '', [['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך (איליופסואס), ישר ירכי']]],
    'stretchhip:spider': ['str', '', '', [['ירך (קדמית)', 'כפיפה עמוקה', 's', 'עכוז גדול, מקרבים'], ['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך (איליופסואס)']]],
    'stretchhip:wgs': ['str', '', '', [['ירך (קדמית)', 'כפיפה עמוקה', 's', 'עכוז גדול, מקרבים'], ['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך'], ['עמוד שדרה חזי', 'סיבוב', 't', 'חזה גדול, אלכסוניים']]],
    'stretchhip:couch': ['str', '', '', [['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך, ישר ירכי'], ['ברך (אחורית)', 'כפיפה מלאה', 's', 'ארבע ראשי']]],
    stretchup: ['str', '', '', [['כתף', 'כפיפה מלאה', 's', 'רחב גבי, חזה גדול']]],
    childpose: ['str', '', '', [['ירך', 'כפיפה מלאה', 's', 'עכוז גדול'], ['עמוד שדרה', 'כפיפה', 's', 'זוקפי גו'], ['כתף', 'כפיפה מלאה', 's', 'רחב גבי']]],
    circles: ['cyc', '', '', [['כתף', 'כפיפה, הרחקה ופשיטה במעגל', 's', 'דלתואיד, שרוול מסובב']]],
    halo: ['cyc', '', '', [['כתף', 'סיבוב מלא סביב הראש', 's', 'שרוול מסובב, דלתואיד'], ['מרפק', 'כפיפה ופשיטה', 's', 'תלת-ראשי'], ['עמוד שדרה', 'גו יציב', 's', 'בטן', 'i']]],
    dislocate: ['cyc', '', '', [['כתף', 'כפיפה מלאה ומעבר לפשיטה מאחור', 's', 'שרוול מסובב, דלתואיד; חזה ודו-ראשי נמתחים'], ['מרפק', 'פשיטה מלאה', 's', 'תלת-ראשי', 'i']]],
    'ohp:db': ['dyn', 'לחיצה', 'ירידה', [['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי וקדמי, סופרספינטוס'], ['מרפק', 'פשיטה', 'f', 'תלת-ראשי'], ['שכמה', 'סיבוב כלפי מעלה', 'f', 'טרפז, סרטוס קדמי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן, זוקפי גו', 'i']]],
    'fsquat:sumo': ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה וקירוב', 's', 'עכוז גדול, מקרבים (מקרב גדול)'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'סיבוב חיצוני', 't', 'עכוז, מסובבים חיצוניים', 'i'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, בטן', 'i']]],
    fsquat: ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה', 's', 'עכוז גדול, מקרבים'], ['ברך', 'פשיטה', 's', 'ארבע ראשי (בעיקר הפנימי)'], ['קרסול', 'כפיפה פלנטרית', 's', 'סולאוס, תאומים'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, בטן', 'i']]],
    hipcar: ['cyc', '', '', [['ירך', 'כפיפה, הרחקה וסיבוב במעגל', 't', 'עכוז בינוני, כופפי ירך, סובבי ירך']]],
    catcow: ['cyc', '', '', [['עמוד שדרה', 'כפיפה ופשיטה לסירוגין', 's', 'בטן ישרה, זוקפי גו']]],
    sled: ['cyc', '', '', [['ירך', 'פשיטה', 's', 'עכוז גדול'], ['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים']]],
    ropes: ['cyc', '', '', [['כתף', 'כפיפה ופשיטה מהירה', 's', 'דלתואיד, רחב גבי'], ['עמוד שדרה', 'ייצוב', 's', 'בטן']]],
    throw: ['dyn', 'זריקה', 'טעינה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי, חזה גדול']]],
    slam: ['dyn', 'הטחה', 'הרמה', [['כתף', 'פשיטה', 's', 'רחב גבי, טרס גדול'], ['עמוד שדרה', 'כפיפה', 's', 'בטן ישרה'], ['ירך', 'כפיפה', 's', 'כופפי ירך']]],
    thruster: ['dyn', 'דחיפה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי'], ['מרפק', 'פשיטה', 's', 'תלת-ראשי']]],
    clean: ['dyn', 'משיכה', 'הורדה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים'], ['שכמה', 'הרמה', 'f', 'טרפז עליון']]],
    snatch: ['dyn', 'משיכה', 'הורדה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['כתף', 'כפיפה', 's', 'דלתואיד, טרפז']]],
    carryover: ['iso', '', '', [['כתף', 'כפיפה מלאה (נעילה)', 's', 'דלתואיד, טרפז, סרטוס קדמי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן, אלכסוניים']]],
    getup: ['cyc', '', '', [['כתף', 'כפיפה נעולה', 's', 'דלתואיד, שרוול מסובב'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['עמוד שדרה', 'כפיפה וסיבוב', 't', 'בטן, אלכסוניים']]],
    burpee: ['cyc', '', '', [['ירך', 'כפיפה ופשיטה', 's', 'עכוז גדול, כופפי ירך'], ['ברך', 'כפיפה ופשיטה', 's', 'ארבע ראשי'], ['כתף', 'כפיפה', 's', 'חזה גדול, דלתואיד']]],
    hold: ['iso', '', '', [['בית החזה', 'נשימה', 's', 'סרעפת, בין-צלעיים']]],
    'curl:high': ['dyn', 'כפיפה', 'חזרה', [['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['כתף', 'הרחקה 90° קבועה', 'f', 'דלתואיד אמצעי (מייצב)', 'i']]],
    'curl:trx': ['dyn', 'משיכה', 'חזרה', [['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['עמוד שדרה', 'גוף ישר — האגן לא נשבר', 's', 'בטן, עכוז', 'i']]],
    'crunch:bike': ['cyc', '', '', [['עמוד שדרה', 'כפיפה וסיבוב לסירוגין', 't', 'אלכסוניים חיצוניים ופנימיים, בטן ישרה'], ['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך']]],
    'crunch:obl': ['dyn', 'כפיפה וסיבוב', 'חזרה', [['עמוד שדרה', 'כפיפה וסיבוב', 't', 'אלכסוניים חיצוניים ופנימיים, בטן ישרה']]],
    'crunch:sls': ['cyc', '', '', [['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך, ישר ירכי'], ['עמוד שדרה', 'ראש וכתפיים מורמים', 's', 'בטן ישרה, רוחבי בטן', 'i']]],
    'hollow:hundred': ['cyc', '', '', [['כתף', 'פעימות קטנות ומהירות', 's', 'רחב גבי, תלת-ראשי'], ['עמוד שדרה', 'ראש וכתפיים מורמים', 's', 'בטן ישרה, רוחבי בטן', 'i'], ['ירך', 'כפיפה ~45° קבועה', 's', 'כופפי ירך', 'i']]],
    'hollow:dls': ['dyn', 'פתיחה', 'קיפול', [['ירך', 'פשיטה (הרגליים נשלחות)', 's', 'כופפי ירך ובטן (מחזיקים את הרגליים)'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי'], ['עמוד שדרה', 'ראש וכתפיים מורמים', 's', 'בטן ישרה, רוחבי בטן', 'i']]],
    'tuck:hug': ['str', '', '', [['ירך', 'כפיפה מלאה', 's', 'עכוז גדול, זוקפי גו תחתונים']]],
    'tuck:rock': ['cyc', '', '', [['עמוד שדרה', 'כפיפה קבועה — מתגלגלים עליה', 's', 'בטן ישרה'], ['ירך', 'כפיפה מלאה קבועה', 's', 'כופפי ירך', 'i']]],
    'legcurl:ball': ['dyn', 'כפיפה', 'חזרה', [['ברך', 'כפיפה', 's', 'המסטרינג'], ['ירך', 'פשיטה — האגן למעלה', 's', 'עכוז גדול, המסטרינג', 'i']]],
    'legraise:seated': ['dyn', 'קיפול', 'פתיחה', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'כפיפה קלה', 's', 'בטן ישרה']]],
    'legraise:march': ['dyn', 'הרמה', 'הורדה', [['ירך', 'כפיפה', 's', 'כופפי ירך (איליופסואס), ישר ירכי'], ['עמוד שדרה', 'גב תחתון צמוד', 's', 'בטן', 'i']]],
    'climber:tuck': ['dyn', 'קיפול', 'פתיחה', [['ירך', 'כפיפה', 's', 'כופפי ירך, בטן ישרה'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, רוחבי בטן', 'i'], ['כתף', 'כפיפה קבועה', 's', 'דלתואיד קדמי, סרטוס קדמי', 'i']]],
    'press:stand': ['dyn', 'לחיצה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'קירוב אופקי', 't', 'חזה גדול, דלתואיד קדמי'], ['עמוד שדרה', 'יציב — נגד סיבוב והטיה', 't', 'בטן, אלכסוניים', 'i']]],
    'stepup:press': ['dyn', 'עלייה ולחיצה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה', 's', 'עכוז גדול'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי ואמצעי'], ['מרפק', 'פשיטה', 's', 'תלת-ראשי']]],
    'squat:sissy': ['dyn', 'עלייה', 'ירידה', [['ברך', 'פשיטה', 's', 'ארבע ראשי (גם הישר הירכי)'], ['ירך', 'פשוטה — קו ישר מהברך לכתף', 's', 'עכוז, בטן', 'i'], ['קרסול', 'עקבים מורמים', 's', 'תאומים', 'i']]],
    fjack: ['cyc', '', '', [['ירך', 'הרחקה וקירוב', 'f', 'עכוז בינוני, מקרבים'], ['כתף', 'הרחקה וקירוב', 'f', 'דלתואיד אמצעי, רחב גבי'], ['קרסול', 'כפיפה פלנטרית בניתור', 's', 'תאומים, סולאוס']]],
    'jumpsquat:pogo': ['cyc', '', '', [['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס (גיד אכילס כקפיץ)'], ['ברך', 'כמעט ישרה ונוקשה', 's', 'ארבע ראשי', 'i']]],
    'jumpsquat:pogo1': ['cyc', '', '', [['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס'], ['ברך', 'כפיפה קלה — בולמים', 's', 'ארבע ראשי'], ['ירך', 'ייצוב אגן', 'f', 'עכוז בינוני', 'i']]],
    'burpee:sprawl': ['cyc', '', '', [['ירך', 'פשיטה (הרגליים נזרקות אחורה)', 's', 'עכוז גדול, המסטרינג'], ['כתף', 'כפיפה — הידיים לרצפה', 's', 'חזה גדול, דלתואיד קדמי'], ['ירך', 'כפיפה בחזרה לעמידה', 's', 'כופפי ירך, ארבע ראשי']]],
    'pullup:scap': ['dyn', 'הורדת השכמות', 'חזרה לתלייה', [['שכמה', 'הורדה', 'f', 'טרפז תחתון, חזה קטן, רחב גבי'], ['מרפק', 'פשיטה קבועה', 's', 'הזרועות ישרות', 'i']]],
    'hinge:single': ['dyn', 'עלייה', 'ירידה', [['ירך', 'פשיטה', 's', 'המסטרינג, עכוז גדול (רגל עומדת)'], ['ירך', 'ייצוב אגן', 'f', 'עכוז בינוני (רגל עומדת)', 'i'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו', 'i']]],
    'hinge:jeff': ['dyn', 'עלייה', 'ירידה', [['עמוד שדרה', 'כפיפה הדרגתית חוליה-חוליה', 's', 'זוקפי גו (בהתארכות), בטן'], ['ירך', 'כפיפה מלאה בירידה', 's', 'המסטרינג (נמתחים)']]],
    'fbutterfly:wide': ['str', '', '', [['ירך', 'הרחקה מלאה וכפיפה', 'f', 'מקרבים, המסטרינג הפנימי']]],
    'fbutterfly:saw': ['cyc', '', '', [['עמוד שדרה', 'סיבוב וכפיפה', 't', 'אלכסוניים; מתיחה בגב התחתון ובהמסטרינג'], ['ירך', 'הרחקה וכפיפה קבועה', 'f', 'מקרבים, המסטרינג', 'i']]],
    'fsideplank:cph': ['iso', '', '', [['ירך (רגל עליונה)', 'קירוב — דוחפת את הספסל', 'f', 'מקרבים'], ['עמוד שדרה', 'מנח ניטרלי', 'f', 'אלכסוניים, מרבע מותני'], ['כתף', 'ייצוב', 'f', 'דלתואיד, סרטוס קדמי']]],
    'fsideplank:rot': ['dyn', 'סיבוב פנימה', 'פתיחה', [['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים'], ['כתף', 'ייצוב (יד תומכת)', 'f', 'דלתואיד, סרטוס קדמי', 'i'], ['ירך', 'הרחקה — האגן לא נופל', 'f', 'עכוז בינוני', 'i']]],
    /* גב, בטן, ליבה ואולימפי — גרסאות שהתנועה שלהן שונה מהתבנית (דצמבר 2026) */
    'plank:taps': ['cyc', '', '', [['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן'], ['כתף', 'תמיכה ביד אחת לסירוגין', 's', 'סרטוס קדמי, דלתואיד קדמי']]],
    'plank:reach': ['cyc', '', '', [['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן'], ['כתף', 'כפיפה לסירוגין', 's', 'דלתואיד קדמי, טרפז תחתון']]],
    'plank:drag': ['cyc', '', '', [['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן'], ['כתף', 'קירוב — גרירה לצד השני', 't', 'רחב גבי, חזה גדול']]],
    'plank:row': ['cyc', '', '', [['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן'], ['כתף', 'פשיטה לסירוגין', 's', 'רחב גבי, מעויינים'], ['מרפק', 'כפיפה לסירוגין', 's', 'דו-ראשי, ברכיאליס']]],
    'plank:pike': ['dyn', 'הרמת אגן', 'חזרה לפלאנק', [['ירך', 'כפיפה', 's', 'כופפי ירך, בטן ישרה'], ['כתף', 'כפיפה', 's', 'דלתואיד, סרטוס קדמי']]],
    'plank:bear': ['cyc', '', '', [['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך, ארבע ראשי'], ['כתף', 'כפיפה ופשיטה לסירוגין', 's', 'דלתואיד קדמי, סרטוס קדמי'], ['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן']]],
    'plank:bearb': ['cyc', '', '', [['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך, ארבע ראשי'], ['כתף', 'כפיפה ופשיטה לסירוגין', 's', 'דלתואיד קדמי, סרטוס קדמי'], ['עמוד שדרה', 'נגד סיבוב', 't', 'אלכסוניים, רוחבי בטן']]],
    'plank:lean': ['iso', '', '', [['כתף', 'כפיפה — הכתפיים לפני הידיים', 's', 'דלתואיד קדמי, סרטוס קדמי'], ['מרפק', 'נעול', 's', 'תלת-ראשי, דו-ראשי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן, עכוז']]],
    'plank:pppu': ['dyn', 'דחיפה', 'ירידה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['כתף', 'כפיפה', 's', 'דלתואיד קדמי, חזה עליון'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן, עכוז', 'i']]],
    'pullup:mu': ['dyn', 'עלייה', 'ירידה', [['כתף', 'פשיטה', 's', 'רחב גבי, חזה גדול'], ['מרפק', 'כפיפה ואז פשיטה', 's', 'דו-ראשי, תלת-ראשי'], ['שכמה', 'הורדה', 'f', 'טרפז תחתון']]],
    'hangraise:wipers': ['cyc', '', '', [['עמוד שדרה', 'סיבוב לסירוגין', 't', 'אלכסוניים'], ['ירך', 'כפיפה קבועה', 's', 'כופפי ירך'], ['כתף', 'תלייה פעילה', 's', 'רחב גבי, כופפי האצבעות']]],
    'crunch:tsu': ['dyn', 'עלייה', 'ירידה', [['עמוד שדרה', 'כפיפה', 's', 'בטן ישרה, אלכסוניים'], ['ירך', 'כפיפה', 's', 'כופפי ירך (איליופסואס)'], ['כתף', 'ייצוב מעל הראש', 's', 'דלתואיד, שרוול מסובב', 'i']]],
    'crunch:rollup': ['dyn', 'גלגול למעלה', 'גלגול למטה', [['עמוד שדרה', 'כפיפה חוליה-חוליה', 's', 'בטן ישרה, אלכסוניים'], ['ירך', 'כפיפה', 's', 'כופפי ירך']]],
    'legraise:hiplift': ['dyn', 'הרמת אגן', 'ירידה', [['עמוד שדרה', 'כפיפה (גלגול אגן)', 's', 'בטן ישרה תחתונה']]],
    'legraise:rev': ['dyn', 'גלגול אגן', 'חזרה', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'כפיפה (גלגול אגן)', 's', 'בטן ישרה תחתונה']]],
    'legraise:flutter': ['cyc', '', '', [['ירך', 'כפיפה ופשיטה קטנה לסירוגין', 's', 'כופפי ירך'], ['עמוד שדרה', 'גב תחתון צמוד', 's', 'בטן ישרה, רוחבי בטן']]],
    'legraise:scissor': ['cyc', '', '', [['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'כופפי ירך'], ['עמוד שדרה', 'גב תחתון צמוד', 's', 'בטן ישרה, רוחבי בטן']]],
    'legraise:dflag': ['dyn', 'עלייה', 'ירידה בגוף ישר', [['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן ישרה, אלכסוניים'], ['כתף', 'אחיזה בספסל', 's', 'רחב גבי', 'i']], 'flip'],
    'legraise:candle': ['dyn', 'הרמה', 'ירידה', [['עמוד שדרה', 'כפיפה (גלגול)', 's', 'בטן ישרה'], ['ירך', 'פשיטה', 's', 'עכוז גדול']]],
    'woodchop:up': ['dyn', 'הרמה באלכסון', 'חזרה', [['כתף', 'כפיפה', 's', 'דלתואיד'], ['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים'], ['ירך', 'פשיטה', 's', 'עכוז', 'i']]],
    'woodchop:lmine': ['cyc', '', '', [['עמוד שדרה', 'סיבוב לסירוגין', 't', 'אלכסוניים'], ['כתף', 'כפיפה ופשיטה', 's', 'דלתואיד'], ['ירך', 'סיבוב', 't', 'עכוז']]],
    'woodchop:trx': ['cyc', '', '', [['עמוד שדרה', 'סיבוב לסירוגין', 't', 'אלכסוניים'], ['כתף', 'פשיטה', 's', 'רחב גבי, דלתואיד אחורי']]],
    'woodchop:rotpress': ['dyn', 'הדף', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי, חזה גדול'], ['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים'], ['ירך', 'סיבוב', 't', 'עכוז', 'i']]],
    'superman:swimmers': ['cyc', '', '', [['כתף', 'קשת מעל הראש ועד הירכיים', 'f', 'טרפז תחתון, מעויינים, דלתואיד אחורי'], ['עמוד שדרה', 'פשיטה קלה קבועה', 's', 'זוקפי גו']]],
    'superman:swim': ['cyc', '', '', [['ירך', 'פשיטה לסירוגין', 's', 'עכוז גדול'], ['כתף', 'כפיפה לסירוגין', 's', 'דלתואיד, טרפז תחתון'], ['עמוד שדרה', 'פשיטה קבועה', 's', 'זוקפי גו']]],
    'vup:teaser': ['dyn', 'גלגול למעלה', 'גלגול למטה', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'כפיפה חוליה-חוליה', 's', 'בטן ישרה']]],
    'fsideplank:dip': ['dyn', 'הרמת אגן', 'ירידה', [['עמוד שדרה', 'כפיפה צידית', 'f', 'אלכסוניים, מרבע מותני'], ['ירך', 'הרחקה', 'f', 'עכוז בינוני', 'i']]],
    'fsideplank:knee': ['dyn', 'הרמת ברך', 'חזרה', [['ירך (רגל עליונה)', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'מנח ניטרלי', 'f', 'אלכסוניים, מרבע מותני', 'i']]],
    'row:water': ['dyn', 'משיכה', 'חזרה', [['כתף', 'פשיטה', 's', 'רחב גבי, טרס גדול, דלתואיד אחורי'], ['מרפק', 'פשיטה קבועה', 's', 'תלת-ראשי', 'i']]],
    'seatedrow:high': ['dyn', 'משיכה', 'חזרה', [['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['כתף', 'הרחקה אופקית', 't', 'דלתואיד אחורי'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי']]],
    'row:seal': ['dyn', 'משיכה', 'הורדה', [['כתף', 'פשיטה', 's', 'רחב גבי, טרס גדול, דלתואיד אחורי'], ['מרפק', 'כפיפה', 's', 'דו-ראשי, ברכיאליס'], ['שכמה', 'נסיגה', 't', 'מעויינים, טרפז אמצעי']]],
    'row:paddle': ['cyc', '', '', [['כתף', 'פשיטה לסירוגין', 's', 'רחב גבי, טרס גדול, תלת-ראשי (ראש ארוך)'], ['עמוד שדרה', 'פשיטה קלה קבועה', 's', 'זוקפי גו', 'i']]],
    'ohext:trx': ['dyn', 'פשיטה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי (דגש על הראש הארוך)'], ['כתף', 'כפיפה קבועה', 's', 'דלתואיד, רחב גבי (מייצבים)', 'i'], ['עמוד שדרה', 'גוף ישר', 's', 'בטן', 'i']]],
    'ohext:wall': ['dyn', 'פשיטה', 'חזרה', [['מרפק', 'פשיטה', 's', 'תלת-ראשי'], ['עמוד שדרה', 'גוף ישר', 's', 'בטן', 'i']]],
    'stretchhip:thomas': ['str', '', '', [['ירך (רגל תלויה)', 'פשיטה', 's', 'כופפי ירך (איליופסואס), ישר ירכי'], ['ירך (רגל מחובקת)', 'כפיפה מלאה', 's', 'עכוז']]],
    hydrant: ['dyn', 'הרמה לצד', 'הורדה', [['מפרק הירך', 'הרחקה וסיבוב חיצוני', 'f', 'עכוז בינוני, עכוז קטן'], ['עמוד שדרה', 'מנח ניטרלי — הגו לא נוטה', 's', 'בטן, אלכסוניים', 'i']]],
    'lever:front': ['iso', '', '', [['כתף', 'פשיטה — הזרועות ישרות', 's', 'רחב גבי, טרס גדול, דלתואיד אחורי'], ['עמוד שדרה', 'גו אופקי', 's', 'בטן ישרה, רוחבי בטן'], ['ירך', 'כפיפה מלאה קבועה', 's', 'כופפי ירך']]],
    'lever:back': ['iso', '', '', [['כתף', 'פשיטה מלאה — הידיים מאחור', 's', 'חזה גדול, דו-ראשי, דלתואיד קדמי'], ['עמוד שדרה', 'גו אופקי', 's', 'זוקפי גו, בטן'], ['ירך', 'כפיפה מלאה קבועה', 's', 'כופפי ירך']]],
    'lever:skin': ['cyc', '', '', [['כתף', 'כפיפה ופשיטה מלאה', 's', 'רחב גבי, חזה גדול, כמוסת הכתף (נמתחת)'], ['ירך', 'כפיפה מלאה', 's', 'כופפי ירך, בטן ישרה']]],
    fflag: ['iso', '', '', [['עמוד שדרה', 'כפיפה צידית — נגד הכובד', 'f', 'אלכסוניים, מרבע מותני'], ['כתף (עליונה)', 'קירוב — מושכת', 'f', 'רחב גבי'], ['כתף (תחתונה)', 'הרחקה — דוחפת', 'f', 'דלתואיד, סרטוס קדמי']]],
    'swim:breast': ['cyc', '', '', [['כתף', 'קירוב אופקי ומשיכה אל החזה', 't', 'חזה גדול, רחב גבי'], ['ירך', 'הרחקה וקירוב (בעיטת צפרדע)', 'f', 'מקרבים, עכוז'], ['ברך', 'כפיפה ופשיטה', 's', 'המסטרינג, ארבע ראשי']]],
    'swim:kick': ['cyc', '', '', [['ירך', 'כפיפה ופשיטה מהירה', 's', 'כופפי ירך, עכוז גדול'], ['ברך', 'כמעט ישרה', 's', 'ארבע ראשי', 'i']]],
    'stretchquad:side': ['str', '', '', [['ברך (עליונה)', 'כפיפה מלאה', 's', 'ארבע ראשי'], ['ירך (עליונה)', 'פשיטה', 's', 'ישר ירכי, כופפי ירך']]],
    'deadlift:sumo': ['dyn', 'משיכה', 'הורדה', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה וקירוב', 's', 'עכוז גדול, מקרבים (מקרב גדול), המסטרינג'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, רחב גבי', 'i'], ['אצבעות', 'אחיזה', 's', 'כופפי האצבעות', 'i']]],
    'fsidearm:raise': ['dyn', 'הרמה', 'הורדה', [['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי, סופרספינטוס']]],
    'fsidearm:er': ['dyn', 'סיבוב', 'חזרה', [['כתף', 'סיבוב חיצוני', 't', 'אינפרספינטוס, טרס קטן'], ['מרפק', 'כפיפה 90° קבועה', 's', 'דו-ראשי', 'i']]],
    'fsidearm:sleeper': ['str', '', '', [['כתף (תחתונה)', 'סיבוב פנימי', 't', 'סובבים חיצוניים (אינפרספינטוס, טרס קטן), כמוסה אחורית']]],
    'fsidearm:armbar': ['iso', '', '', [['כתף', 'כפיפה ~90° נעולה', 's', 'שרוול מסובב, דלתואיד, סרטוס קדמי'], ['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים']]],
    /* 30.12.2026: גרסאות הניידות, המתיחות, השחרור והגלישה */
    'popup:burpee': ['dyn', 'קפיצה לעמידה', 'ירידה', [['מרפק', 'פשיטה מלאה', 's', 'תלת-ראשי'], ['ירך', 'כפיפה מלאה', 's', 'כופפי ירך'], ['ברך', 'פשיטה מלאה', 's', 'ארבע ראשי']], 'flip'],
    squatkneel: ['cyc', '', '', [['ברך', 'כפיפה מלאה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה בכריעה', 's', 'עכוז גדול'], ['קרסול', 'כפיפה גבית', 's', 'סולאוס, כופפי הבהונות']]],
    kneeljump: ['dyn', 'קפיצה', 'חזרה', [['ירך', 'פשיטה מלאה', 's', 'עכוז גדול'], ['ברך', 'כפיפה מלאה', 's', 'ארבע ראשי (בלימת הנחיתה)'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן', 'i']]],
    onelegstand: ['iso', '', '', [['ירך', 'ייצוב אגן', 'f', 'עכוז בינוני', 'i'], ['קרסול', 'ייצוב', 'f', 'פרונאוס, טיביאליס, סולאוס', 'i']]],
    itstretch: ['str', '', '', [['ירך (אחורית)', 'קירוב', 'f', 'עכוז בינוני, TFL ורצועת ה-IT (נמתחים)'], ['עמוד שדרה', 'כפיפה צידית', 'f', 'אלכסוניים (נמתחים)']]],
    'stretchhip:warrior': ['str', '', '', [['ירך (קדמית)', 'כפיפה והרחקה', 's', 'עכוז גדול, ארבע ראשי'], ['ירך (ישרה)', 'הרחקה', 'f', 'מקרבים (נמתחים)'], ['כתף', 'הרחקה 90°', 'f', 'דלתואיד', 'i']]],
    'stretchhip:split': ['str', '', '', [['ירך (קדמית)', 'כפיפה מלאה', 's', 'המסטרינג (נמתח)'], ['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך, ישר ירכי (נמתחים)']]],
    'stretchhip:halfsplit': ['str', '', '', [['ירך (קדמית)', 'כפיפה', 's', 'המסטרינג (נמתח)'], ['קרסול', 'כפיפה גבית', 's', 'תאומים (נמתחים)']]],
    'stretchhip:flow': ['cyc', '', '', [['ירך (קדמית)', 'כפיפה', 's', 'המסטרינג (נמתח)'], ['ירך (אחורית)', 'פשיטה', 's', 'כופפי ירך (נמתחים)'], ['כתף', 'כפיפה מלאה', 's', 'דלתואיד, רחב גבי']]],
    'stretchup:reach': ['str', '', '', [['שכמה', 'הרחקה מעמוד השדרה', 't', 'מעויינים, טרפז אמצעי (נמתחים)'], ['עמוד שדרה חזי', 'כפיפה', 's', 'זוקפי גו (נמתחים)']]],
    'stretchup:reachup': ['cyc', '', '', [['כתף', 'כפיפה מלאה', 's', 'רחב גבי, חזה גדול (נמתחים)'], ['שכמה', 'הרחקה מעמוד השדרה', 't', 'מעויינים, טרפז אמצעי (נמתחים)']]],
    'circles:scap': ['cyc', '', '', [['שכמה', 'הרמה, קירוב, הורדה והרחקה במעגל', 's', 'טרפז, מעויינים, סרטוס קדמי'], ['מרפק', 'פשיטה מלאה', 's', 'תלת-ראשי', 'i']]],
    'hip9090:breath': ['cyc', '', '', [['עמוד שדרה', 'צלעות יורדות מעל האגן', 's', 'סרעפת, רוחבי בטן'], ['ירך', 'כפיפה 90°', 's', 'המסטרינג', 'i']]],
    'hip9090:rear': ['cyc', '', '', [['ירך (אחורית)', 'סיבוב פנימי', 't', 'עכוז בינוני וקטן, TFL']]],
    'hip9090:rot': ['cyc', '', '', [['ירך (קדמית)', 'סיבוב חיצוני וכפיפה', 't', 'עכוז גדול, פיריפורמיס (נמתחים)'], ['עמוד שדרה חזי', 'סיבוב', 't', 'אלכסוניים']]],
    'hipcar:elbow': ['cyc', '', '', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים']]],
    'hipcar:hurdle': ['cyc', '', '', [['ירך', 'כפיפה והרחקה', 'f', 'כופפי ירך, עכוז בינוני']]],
    'openbook:twist': ['str', '', '', [['עמוד שדרה', 'סיבוב', 't', 'אלכסוניים, זוקפי גו (נמתחים)'], ['ירך', 'כפיפה וקירוב', 't', 'עכוז (נמתח)']]],
    'openbook:brettzel': ['str', '', '', [['עמוד שדרה חזי', 'סיבוב', 't', 'אלכסוניים, חזה גדול (נמתחים)'], ['ירך (תחתונה)', 'פשיטה', 's', 'כופפי ירך, ישר ירכי (נמתחים)']]],
    'neck:fwd': ['str', '', '', [['עמוד שדרה צווארי', 'כפיפה', 's', 'פושטי הצוואר, טרפז עליון (נמתחים)']]],
    'neck:car': ['cyc', '', '', [['עמוד שדרה צווארי', 'מעגל: כפיפה, הטיה ופשיטה', 't', 'סקלנים, SCM, פושטי הצוואר']]],
    'neck:trap': ['str', '', '', [['עמוד שדרה צווארי', 'כפיפה צידית', 'f', 'טרפז עליון (נמתח)'], ['שכמה', 'הורדה', 'f', 'טרפז תחתון']]],
    'wallcalf:soleus': ['str', '', '', [['קרסול', 'כפיפה גבית', 's', 'סולאוס (נמתח)'], ['ברך', 'כפיפה קלה', 's', 'מרפה את התאומים', 'i']]],
    'wallcalf:squat': ['str', '', '', [['קרסול', 'כפיפה גבית', 's', 'סולאוס (נמתח)'], ['ירך', 'כפיפה מלאה', 's', 'עכוז גדול', 'i']]],
    'wallcalf:brick': ['str', '', '', [['קרסול', 'כפיפה גבית', 's', 'תאומים (נמתחים)'], ['ברך', 'פשיטה מלאה', 's', 'ארבע ראשי', 'i']]],
    'tkneel:needle': ['cyc', '', '', [['עמוד שדרה חזי', 'סיבוב', 't', 'מעויינים, זוקפי גו'], ['כתף', 'קירוב אופקי', 't', 'דלתואיד אחורי (נמתח)']]],
    'childpose:frog': ['str', '', '', [['ירך', 'הרחקה וסיבוב חיצוני', 'f', 'מקרבים (נמתחים)']]],
    'catcow:wrist': ['cyc', '', '', [['שורש כף יד', 'פשיטה', 's', 'כופפי שורש כף היד והאצבעות (נמתחים)']]],
    'latstretch:kneel': ['str', '', '', [['כתף', 'כפיפה מלאה', 's', 'רחב גבי, טרס גדול'], ['עמוד שדרה חזי', 'פשיטה', 's', 'זוקפי גו']]],
    'doorchest:roll': ['rel', '', '', [['כתף', 'גלגול על שריר החזה', 't', 'חזה גדול']]],
    'forearm:wall': ['str', '', '', [['כתף', 'פשיטה', 's', 'דו-ראשי, חזה גדול (נמתחים)'], ['מרפק', 'פשיטה מלאה', 's', 'דו-ראשי (נמתח)']]],
    'seatedham:floss': ['cyc', '', '', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['עמוד שדרה צווארי', 'פשיטה כשהברך מתיישרת', 's', 'העצב מחליק בלי להימתח']]],
    'stephams:fold': ['str', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג, עכוז'], ['עמוד שדרה', 'כפיפה', 's', 'זוקפי גו (נמתחים)']]],
    'stephams:brick': ['str', '', '', [['ירך', 'כפיפה', 's', 'המסטרינג'], ['קרסול', 'כפיפה גבית', 's', 'תאומים']]],
    'fbutterfly:cross': ['str', '', '', [['ירך', 'סיבוב חיצוני וכפיפה', 't', 'עכוז גדול, פיריפורמיס (נמתחים)']]],
    'rollback:ext': ['cyc', '', '', [['עמוד שדרה חזי', 'פשיטה מעל הגליל', 's', 'זוקפי גו; חזה גדול ובטן נמתחים']]],
    'rollback:lat': ['rel', '', '', [['כתף', 'גלגול לאורך רחב הגבי', 's', 'רחב גבי, טרס גדול']]],
    'rollquad:it': ['rel', '', '', [['ירך', 'גלגול לאורך צד הירך', 'f', 'רצועת ה-IT, ארבע ראשי חיצוני']]],
    'rollquad:add': ['rel', '', '', [['ירך', 'גלגול לאורך פנים הירך', 'f', 'מקרבים']]],
    pronsup: ['cyc', '', '', [['אמה', 'פרונציה וסופינציה', 't', 'פרונטור, סופינטור, ברכיורדיאליס']]]
  };
  AN['ohp:dbstand'] = AN['ohp:db'];
  /* ניתוח לוריאציות של רגליים, קפיצות ואירובי. האיבר החמישי יכול להיות מערך:
     איזה מעבר הוא המאמץ (1) ואיזה הבלימה (0) — כשיש יותר משתי תנוחות */
  AN['calf:toeseat'] = AN['calf:toes'];
  AN['calf:bent'] = AN['calf:seated'];
  AN['lunge:hold'] = ['iso', '', '', [['ברך', 'כפיפה 90°', 's', 'ארבע ראשי (רגל קדמית)'], ['ירך', 'כפיפה 90°', 's', 'עכוז גדול (רגל קדמית)'], ['ירך', 'ייצוב אגן', 'f', 'עכוז בינוני']]];
  AN['bridge:hold'] = ['iso', '', '', [['ירך', 'פשיטה', 's', 'עכוז גדול, המסטרינג'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן']]];
  AN['bridge:march'] = ['cyc', '', '', [['ירך', 'פשיטה — האגן נשאר למעלה', 's', 'עכוז גדול, המסטרינג (רגל תומכת)'], ['ירך (רגל עולה)', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן, אלכסוניים', 'i']]];
  AN['squat:duck'] = ['cyc', '', '', [['ברך', 'כפיפה עמוקה קבועה', 's', 'ארבע ראשי'], ['ירך', 'כפיפה ופשיטה לסירוגין', 's', 'עכוז גדול, כופפי ירך']]];
  AN['squat:ankle'] = ['cyc', '', '', [['קרסול', 'כפיפה גבית', 's', 'סולאוס ותאומים נמתחים'], ['ירך (רגל אחורית)', 'פשיטה', 's', 'כופפי ירך נמתחים']]];
  AN['hinge:plane'] = ['dyn', 'פתיחת האגן', 'סגירה', [['ירך (רגל עמידה)', 'סיבוב חיצוני והרחקה', 't', 'עכוז בינוני, עכוז קטן, סובבים חיצוניים'], ['ירך (רגל עמידה)', 'כפיפה קבועה', 's', 'עכוז גדול, המסטרינג', 'i'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'זוקפי גו, בטן', 'i']], 'flip'];
  AN.fsidelunge = AN.fsidelunge.slice(0, 4).concat([[0, 1]]);
  AN['fsidelunge:cossack'] = AN.fsidelunge.slice(0, 4).concat([[0, 1, 0, 1]]);
  AN['fsidelunge:split'] = ['str', '', '', [['ירך', 'הרחקה מלאה', 'f', 'מקרבים (נמתחים)'], ['ברך', 'פשיטה', 's', 'המסטרינג פנימי (נמתח)']]];
  AN['flegside:swing'] = ['cyc', '', '', [['ירך', 'הרחקה וקירוב לסירוגין', 'f', 'עכוז בינוני, עכוז קטן, מקרבים'], ['ירך (רגל עמידה)', 'ייצוב אגן', 'f', 'עכוז בינוני', 'i']]];
  AN['walk:toe'] = ['cyc', '', '', [['קרסול', 'כפיפה פלנטרית קבועה', 's', 'תאומים, סולאוס'], ['ירך', 'כפיפה ופשיטה', 's', 'כופפי ירך, עכוז גדול']]];
  AN['walk:heel'] = ['cyc', '', '', [['קרסול', 'כפיפה גבית קבועה', 's', 'טיביאליס קדמי'], ['ירך', 'כפיפה ופשיטה', 's', 'כופפי ירך, עכוז גדול']]];
  AN['walk:climb'] = AN['walk:stepper'] = ['cyc', '', '', [['ברך', 'פשיטה בעלייה', 's', 'ארבע ראשי'], ['ירך', 'פשיטה בעלייה', 's', 'עכוז גדול'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס']]];
  AN['walk:ellip'] = ['cyc', '', '', [['ירך', 'כפיפה ופשיטה', 's', 'עכוז גדול, כופפי ירך'], ['ברך', 'כפיפה ופשיטה', 's', 'ארבע ראשי, המסטרינג'], ['כתף', 'דחיפה ומשיכה', 's', 'חזה גדול, רחב גבי']]];
  AN['bike:air'] = AN.bike.slice(0, 3).concat([AN.bike[3].concat([['כתף', 'דחיפה ומשיכה', 's', 'חזה גדול, רחב גבי, דלתואיד']])]);
  AN['rower:ski'] = ['cyc', '', '', [['כתף', 'פשיטה', 's', 'רחב גבי, תלת-ראשי (ראש ארוך)'], ['עמוד שדרה', 'כפיפה', 's', 'בטן ישרה, אלכסוניים'], ['ירך', 'כפיפה', 's', 'כופפי ירך; בחזרה — עכוז גדול']]];
  AN['sled:pull'] = ['cyc', '', '', [['ברך', 'פשיטה', 's', 'ארבע ראשי'], ['קרסול', 'כפיפה פלנטרית', 's', 'תאומים, סולאוס'], ['כתף', 'אחיזה בידיים ישרות', 's', 'רחב גבי, טרפז', 'i']]];
  AN['squat:pry'] = AN['squat:deep'];
  AN['boxjump:depth'] = AN.boxjump; AN['boxjump:low'] = AN.boxjump.concat([[0, 1, 0, 1, 0, 0, 0, 0, 0]]); AN.boxjump = AN.boxjump.concat([[1, 0, 1, 0, 0, 0, 0, 0]]);
  AN['jumpsquat:surf'] = AN.jumpsquat.concat([[0, 1, 0, 0, 1, 1, 1]]);
  AN['jumpsquat:hurdle'] = AN.jumpsquat.concat([[0, 1, 1, 1, 0, 0]]);
  AN['jumpsquat:triple'] = AN.jumpsquat.concat([[1, 0, 1, 0, 0, 1, 0]]);
  AN['jumpsquat:bound'] = AN.jumpsquat.concat([[0, 1, 1, 0, 0, 1, 1, 0]]);
  /* שרירים לוריאציה שעובדת על קבוצה אחרת מהתנועה הבסיסית */
  PM['rower:ski'] = ['back', 'core', 'triceps']; PM['squat:ankle'] = ['calves', 'quads']; PM['hinge:plane'] = ['glutes', 'hams', 'core'];
  PM['walk:toe'] = PM['walk:heel'] = ['calves']; PM['walk:climb'] = PM['walk:stepper'] = ['quads', 'glutes', 'calves'];
  PM['walk:ellip'] = ['quads', 'glutes', 'back', 'chest']; PM['bike:air'] = ['quads', 'calves', 'back', 'shoulders'];
  PM['run:hill'] = ['glutes', 'quads', 'hams', 'calves']; PM['sled:pull'] = ['quads', 'calves', 'back'];

  /* תרגיל שהשם שלו קובע ניתוח אחר מאותה תנועה מצוירת */
  function anFor(c, name) {
    if (!c) return null;
    var n = String(name || ''), k = c.alt === 'chestpress' ? 'chestpress' : c.p + (c.v ? ':' + c.v : '');
    if (c.p === 'fhipmachine' && /מרחיק/.test(n)) k = 'fhipabd';
    if (c.p === 'fextrot' && /פנימי/.test(n)) k = 'fintrot';
    if (c.p === 'curl' && !c.v && /פטיש|זוטמן/.test(n)) k = 'hammer';
    if (c.p === 'wristcar' && /פרונציה/.test(n)) k = 'pronsup';
    if (c.p === 'stretchhip' && /ספה|כופפי ירך על קצה/.test(n) && !c.v) k = 'stretchhip:couch';
    return AN[k] || AN[c.p] || null;
  }
  var JKEY = [[/^ירך/, 'hip'], [/^ברך/, 'knee'], [/^קרסול/, 'ankle'], [/^מרפק/, 'elbow'], [/^כתף/, 'shoulder'], [/^שורש כף יד/, 'wrist'], [/^עמוד שדרה/, 'trunk']];
  function jkey(j) { for (var i = 0; i < JKEY.length; i++) if (JKEY[i][0].test(j)) return JKEY[i][1]; return null; }
  /* כיוון השינוי בזווית הנמדדת בשלב הקונצנטרי: +1 הזווית גדלה, -1 קטנה */
  function adir(a) {
    if (/^כפיפה גבית/.test(a)) return 1;
    if (/^כפיפה פלנטרית/.test(a)) return -1;
    if (/^כפיפה צידית/.test(a)) return 0;
    if (/^כפיפה(?! \d| קלה| מלאה)/.test(a)) return 1;
    if (/^פשיטה(?! קבועה| נעולה| מלאה)/.test(a)) return -1;
    if (/^הרחקה(?! אופקית)/.test(a)) return 1;
    if (/^קירוב(?! אופקי)/.test(a)) return -1;
    return 0;
  }
  function vdeg(u, v) { return Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) * 180 / Math.PI; }
  function crs(u, v) { return u[0] * v[1] - u[1] * v[0]; }
  /* זוויות מפרקים בשיטת הגוניומטר: 0° = מנח אנטומי (גפה ישרה), כפיפה חיובית */
  function angles(b, front, ls, as) {
    ls = ls || 1; as = as || 1;
    var HP = ls === 2 ? b.hip2 : b.hip, KN = b['knee' + ls], AN_ = b['ank' + ls], TO = b['toe' + ls];
    var SH = as === 2 ? b.sh2 : b.sh, EL = b['elb' + as], WR = b['wr' + as], HD = b['hand' + as];
    var o = {}, hc = front ? b.hc : [(b.hip[0] + b.hip2[0]) / 2, (b.hip[1] + b.hip2[1]) / 2];
    var sc = front ? b.sc : [(b.sh[0] + b.sh2[0]) / 2, (b.sh[1] + b.sh2[1]) / 2];
    var tv = unit([sc[0] - hc[0], sc[1] - hc[1]]), tn = [-tv[1], tv[0]], down = [-tv[0], -tv[1]];
    function flex(a, j, c) { return vdeg(unit([j[0] - a[0], j[1] - a[1]]), unit([c[0] - j[0], c[1] - j[1]])); }
    /* זווית עם סימן: חיובית לכיוון החזה. ליד 180° (יד מעל הראש) הסימן
       לא יציב — מרחיבים את הטווח כך שמעבר קטן מעבר לראש הוא 185° ולא -175° */
    function signed(u1, u2) {
      var a = Math.atan2(crs(u1, u2), u1[0] * u2[0] + u1[1] * u2[1]) * 180 / Math.PI;
      if (crs(u1, tn) < 0) a = -a;
      return a < -150 ? a + 360 : a;
    }
    function flex3(a, j, c) { var x = [j[0] - a[0], j[1] - a[1], j[2] - a[2]], y = [c[0] - j[0], c[1] - j[1], c[2] - j[2]];
      return Math.acos(Math.max(-1, Math.min(1, (x[0] * y[0] + x[1] * y[1] + x[2] * y[2]) / len3(x) / len3(y)))) * 180 / Math.PI; }
    o.knee = flex(HP, KN, AN_);
    o.elbow = !front && EL.length > 2 ? flex3(SH, EL, WR) : flex(SH, EL, WR);
    if (front) {
      o.shoulder = vdeg(down, unit([EL[0] - SH[0], EL[1] - SH[1]]));
      o.hip = vdeg(down, unit([KN[0] - HP[0], KN[1] - HP[1]]));
    } else {
      o.hip = signed(down, unit([KN[0] - HP[0], KN[1] - HP[1]]));
      o.shoulder = signed(down, unit([EL[0] - SH[0], EL[1] - SH[1]]));
      var ks = unit([KN[0] - AN_[0], KN[1] - AN_[1]]), ft = unit([TO[0] - AN_[0], TO[1] - AN_[1]]);
      o.ankle = 90 - vdeg(ks, ft);
      if (HD) {
        var uu = unit([EL[0] - SH[0], EL[1] - SH[1]]), uf = unit([WR[0] - EL[0], WR[1] - EL[1]]), uh = unit([HD[0] - WR[0], HD[1] - WR[1]]);
        var w = vdeg(uf, uh); o.wrist = crs(uf, uh) * crs(uu, uf) >= 0 ? w : -w;
      }
    }
    o.trunk = vdeg([0, -1], tv);
    return o;
  }
  /* איזה מעבר הוא הקונצנטרי — נמדד מהזוויות בתנוחות עצמן, לפי השורה
     הראשונה שאפשר למדוד. אם אין שורה כזו (קירוב אופקי, סיבוב) — לפי
     סדר התנוחות שהוגדר בתבנית. אי-התאמה נרשמת ב-anWarn לבדיקה */
  function anDetect(s, spec) {
    var n = s.res.length, defC0 = !ECC_FIRST[s.p];
    if (spec && spec[4] === 'flip') defC0 = !defC0;
    /* בלי מפרק שאפשר למדוד: המחצית הראשונה של התנועה קונצנטרית */
    s.conc = s.res.map(function (r, i) { return n === 2 ? (i === 0 ? defC0 : !defC0) : (i < n / 2) === defC0; });
    s.anRow = null;
    /* הרגל והיד שזזות יותר — בלאנג׳, בבעיטה לאחור או בחתירה ביד אחת זו
       לא תמיד הקרובה */
    var bs = s.res.map(function (r) { return body(r, s.front); });
    function rng(f) { var lo = 1e9, hi = -1e9; bs.forEach(function (b) { var v = f(b); lo = Math.min(lo, v); hi = Math.max(hi, v); }); return hi - lo; }
    /* רק המפרקים שבטבלה (בלי שורות "אחורית" / "רגל עמידה" ובלי איזומטריות):
       בנדנוד קרסול על קיר הרגל האחורית זזה יותר בירך, אבל הקרסול שנמדד
       הוא של הרגל הקדמית */
    var LEGJ = [], ARMJ = [];
    if (spec) spec[3].forEach(function (row) {
      var k = jkey(row[0]); if (!k || row[4] === 'i' || /\(אחורית\)|\(רגל עמידה\)|\(רגל ישרה\)/.test(row[0])) return;
      if (/^(hip|knee|ankle)$/.test(k) && LEGJ.indexOf(k) < 0) LEGJ.push(k);
      if (/^(elbow|shoulder|wrist)$/.test(k) && ARMJ.indexOf(k) < 0) ARMJ.push(k);
    });
    if (!LEGJ.length) LEGJ = ['knee', 'hip']; if (!ARMJ.length) ARMJ = ['elbow', 'shoulder'];
    function lim(sd, arm) {
      return (arm ? ARMJ : LEGJ).reduce(function (acc, k) {
        return acc + rng(function (b) { var a = arm ? angles(b, s.front, 1, sd) : angles(b, s.front, sd, 1); return a[k] == null ? 0 : a[k]; });
      }, 0);
    }
    s.ls = lim(2) > lim(1) + 8 ? 2 : 1;
    s.as = lim(2, 1) > lim(1, 1) + 8 ? 2 : 1;
    /* conc0 — התבנית אומרת בעצמה איזה מעבר הוא המאמץ (תרגיל לסירוגין, זינוק) */
    if (s.conc0) { s.conc = s.conc0.slice(); return; }
    /* וריאציה עם כמה תנוחות: המעברים רשומים בשורת הניתוח */
    if (spec && spec[4] && typeof spec[4] === 'object') { s.conc = spec[4].map(Boolean); return; }
    if (!spec || spec[0] !== 'dyn') return;
    var vals = bs.map(function (b) { return angles(b, s.front, s.ls, s.as); });
    for (var q = 0; q < spec[3].length; q++) {
      var row = spec[3][q], k = jkey(row[0]), d = adir(row[1]);
      if (row[4] === 'i' || !k || !d || k === 'trunk' || vals[0][k] == null) continue;
      if (s.front && !frontOk(k, row)) continue;
      var ok = false, sg = k === 'wrist' && s.v === 'rev' ? -1 : 1; /* אחיזה עליונה: אותה תנועה היא פשיטה */
      s.conc = s.res.map(function (r, i) {
        var dv = (vals[(i + 1) % n][k] - vals[i][k]) * sg;
        if (Math.abs(dv) > 4) ok = true;
        return dv * d > 0;
      });
      if (!ok) continue;
      s.anRow = q;
      if (n === 2 && s.conc[0] !== !ECC_FIRST[s.p]) s.anWarn = (s.anWarn || []).concat([row[0] + ' ' + row[1]]);
      return;
    }
  }
  var EXPL = { jumpsquat: 1, boxjump: 1, swing: 1, throw: 1, slam: 1, kick: 1, clean: 1, snatch: 1, popup: 1, kneeljump: 1 };

  /* מלפנים או מאחור רואים רק תנועות במישור הפרונטלי (הרחקה, קירוב) ואת
     המרפק. כפיפת ברך וירך פונות אלינו — הזווית על המסך לא אמיתית */
  function frontOk(k, row) {
    if (k === 'elbow') return true;
    if (k === 'hip' || k === 'shoulder') return /^(הרחקה|קירוב)/.test(row[1]);
    return false;
  }

  /* ---------- ציור ---------- */
  /* דצמבר 2026: רקע פחם (#1E1E24) כמו בהדמיות וקטוריות שטוחות, וציוד
     בגווני פלדה ניטרליים — החום הישן נבלע ברקע החדש והתחרה בשריר הכתום */
  var BG = '#1E1E24';
  var C = { body: '#F2E9DD', far: '#8A7B6C', line: '#C9B9A6', eq: '#AEB4BE', eqDark: '#737985', gear: '#4A4E58', pad: '#30333B', floor: '#3A3D46', water: 'rgba(90,150,190,.22)' };
  function build(c, name) {
    var def = P[c.p]; if (!def) return null;
    var s = def.fn(c.e, c.v);
    /* מכונה אמיתית לתרגילי מכונה — והתנוחה שמתאימה לה */
    s.mname = name || ''; var mk = machPose(c, s.mname, s); gearPose(c, s.mname, s);
    if (s.kf.length === 2 && (ECC_FIRST[c.p] || STRENGTH[c.p])) s.dur = Math.max(s.dur, 3400);
    s.res = s.kf.map(function (k) { return resolve(k.p); });
    if (s.via) s.viaRes = resolve(s.via);
    /* anat: מרפק וברך הם צירים — מהצד הם תמיד מתכופפים לאותו כיוון.
       בתבניות שבהן ה-pref של התנוחות סתר את זה (מרפק "הפוך" ברגע
       אחד), המפרק קפץ לצד השני באמצע התנועה. */
    if (def.anat && !s.front) s.res.forEach(function (r) { r.eb = r.eb2 = '+'; r.kb = r.kb2 = '-'; });
    s.e = c.e; s.p = c.p; s.mus = musclesFor(c); s.mach = mk; if (c.alt) s.alt = c.alt;
    s.gear = gearOf(c, s.mname, s);
    /* xp — ציוד שהתבנית בונה בעצמה מהמפרקים (משקולת לפי האחיזה, כבל, קטלבל, שק) */
    if (s.xp) { s.gear = s.gear || {}; s.gear.x = s.xp; }
    if (s.gear && s.gear.bench) { s.mprops = s.mprops || s.props; s.props = (s.props || []).filter(function (q) { return q.k !== 'pbench'; }); }
    /* זווית פתיחה שונה מהזווית שבה התנועה צוירה (ברז כיבוי — מאחור) */
    if (s.view0) s.view = s.view0;
    if (c.e === 'water' && s.water == null) s.water = -104;
    if (c.alt === 'chestpress') { s.via = s.viaRes = null; s.res.forEach(function (r, i) { if (r.a1) return; r.h1 = i === 0 ? add(body(r).sh, [22, 18]) : add(body(r).sh, [84, 8]); r.h2 = [r.h1[0] - 7, r.h1[1]]; r.eb = 'D'; r.eb2 = 'D'; }); }
    /* ניתוח: איזה מעבר קונצנטרי (נמדד), ותזמון כוח — ירידה איטית ועלייה
       מהירה — לכל תרגיל כוח עם שתי תנוחות, לא רק לרשימה הישנה */
    s.v = c.v; s.an = anFor(c, name); anDetect(s, s.an);
    if (s.pn) s.conc = s.pn.map(function (x) { return x[0] === 'c'; });
    s.strong = s.res.length === 2 && !s.tm && !EXPL[c.p] && !!(ECC_FIRST[c.p] || STRENGTH[c.p] || (s.an && s.an[0] === 'dyn'));
    if (s.strong) s.dur = Math.max(s.dur, 3400);
    s.bb = bounds(s);
    if (s.mach || s.gear) s.bb = mExt(s, s.front ? (s.back ? 'back' : 'front') : 'side', s.bb);
    return s;
  }
  /* קצב: בתרגילי כוח הירידה (האקסצנטרית) איטית, העלייה מהירה, ועצירה
     קצרה בכל קצה — כמו שמבצעים באמת. ECC_FIRST — תבניות שבהן התנוחה
     הראשונה היא למעלה והתנועה הראשונה היא ירידה. תנועות מחזוריות
     (ריצה, הליכה, אופניים) רצות ברצף, בלי עצירות. */
  var ECC_FIRST = { seatedlegpress: 1, pistol: 1, squat: 1, fsquat: 1, pullover: 1, lunge: 1, bulgarian: 1, hinge: 1, goodmorning: 1, press: 1, fly: 1, pushup: 1, dip: 1,
                    benchdip: 1, legpress: 1, skull: 1, pullover: 1, nordic: 1, hspu: 1 };
  var STRENGTH = { deadlift: 1, calf: 1, legext: 1, legcurl: 1, pulldown: 1, pullup: 1, row: 1, seatedrow: 1, invrow: 1,
                   curl: 1, pushdown: 1, ohext: 1, kickback: 1, raise: 1, reardelt: 1, facepull: 1, shrug: 1, uprow: 1,
                   hipthrust: 1, bridge: 1, crunch: 1, legraise: 1, stepup: 1, kickbackleg: 1, sidelying: 1, superman: 1,
                   pallof: 1, hangraise: 1, ohp: 1, lsitpull: 1, dipraise: 1, fpullapart: 1, kpulldown: 1, scapdip: 1,
                   hyper: 1, revhyper: 1, straightpull: 1, vup: 1, fextrot: 1, fhipmachine: 1, rollout: 1, wristcurl: 1 };
  function smooth(f) { return f * f * f * (f * (f * 6 - 15) + 10); }
  /* מהירות כמו במדידת תנועה אמיתית (דצמבר 2026). קודם כל תנועה הייתה
     פעמון סימטרי — האטה ארוכה בשני הקצוות, וזה נראה מכני, כמו אנימציה של
     משחק. עכשיו:
     • ירידה (אקסצנטרית) — מבוקרת: האצה קצרה, מהירות קבועה, בלימה רכה.
     • עלייה (קונצנטרית) — דחיפה חזקה מהתחתית שמאטה לקראת הנעילה. */
  function ecc(u) {
    var r = 0.22, v = 1 / (1 - r);
    if (u < r) return 0.5 * v * u * u / r;
    if (u > 1 - r) return 1 - 0.5 * v * (1 - u) * (1 - u) / r;
    return 0.5 * v * r + v * (u - r);
  }
  function conc(u) { var e = 1 - Math.pow(1 - u, 2.4); return smooth(u) * 0.45 + e * 0.55; }
  function phase(s, t) {
    var n = s.res.length;
    if (s.cyc) { var x = (t % 1) * n, i = Math.floor(x); return { i: i, f: x - i }; }
    /* tm / hd — תרגיל של כמה שלבים שקורים במהירות שונה (קלין, סנאץ׳, מאסל-אפ):
       tm — משך המעבר מכל תנוחה לבאה, hd — עצירה בתנוחה. בלי עצירה עוברים
       בתנוחה בתנועה, ולא נעצרים בכל אחת כמו רובוט */
    if (s.tm) {
      var hd = s.hd || [], tot = 0, k; for (k = 0; k < n; k++) tot += s.tm[k] + (hd[k] || 0);
      var z = (t % 1) * tot;
      for (k = 0; k < n; k++) {
        if (hd[k]) { if (z < hd[k]) return { i: k, f: 0, h: true }; z -= hd[k]; }
        if (z < s.tm[k] || k === n - 1) {
          var q = Math.max(0, Math.min(1, z / s.tm[k])), ra = !!hd[k], rb = !!hd[(k + 1) % n];
          return { i: k, f: ra && rb ? smooth(q) : ra ? q * q * (2 - q) : rb ? 1 - (1 - q) * (1 - q) * (1 + q) : q };
        }
        z -= s.tm[k];
      }
    }
    if (n === 2 && (s.strong != null ? s.strong : (ECC_FIRST[s.p] || STRENGTH[s.p]))) {
      /* [עצירה בתנוחה 1, תנועה 1←2, עצירה בתנוחה 2, תנועה 2←1] */
      var cF = s.conc ? s.conc[0] : !ECC_FIRST[s.p];
      var tp = cF ? [0.08, 0.32, 0.16, 0.44] : [0.08, 0.46, 0.1, 0.36];
      var e1 = cF ? conc : ecc, e2 = cF ? ecc : conc;
      var u = t % 1;
      if (u < tp[0]) return { i: 0, f: 0 };
      u -= tp[0]; if (u < tp[1]) return { i: 0, f: e1(u / tp[1]), w: cF ? 'c' : 'e' };
      u -= tp[1]; if (u < tp[2]) return { i: 1, f: 0 };
      u -= tp[2]; return { i: 1, f: e2(Math.min(1, u / tp[3])), w: cF ? 'e' : 'c' };
    }
    var y = (t % 1) * n, j = Math.floor(y), g = y - j;
    var hold = 0.12, m = g < hold ? 0 : (g - hold) / (1 - hold);
    return { i: j, f: smooth(m), h: g < hold };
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
  /* מעבר דרך תנוחת ביניים (via): עקומה ריבועית שעוברת בדיוק בתנוחה
     באמצע. בדדליפט הברכיים נפשטות קודם והמוט עובר את הברך לפני שהאגן
     נפתח; בלחיצת כתפיים הראש זז אחורה והמוט עולה ישר. בלי זה כל המפרקים
     זזו יחד באותו קצב — הסימן הבולט של אנימציה ממוחשבת */
  var VIA_N = ['torso', 'shy', 'head', 'th', 'th2', 'ah', 'fs', 'fa1', 'fa2', 'wf', 'bow'], VIA_P = ['hip', 'f1', 'f2', 'h1', 'h2'];
  function viaMix(A, V, B, f) {
    var k0 = (1 - f) * (1 - f), k1 = 2 * f * (1 - f), k2 = f * f, m = Object.assign({}, A);
    VIA_N.forEach(function (q) { var a = A[q] || 0, b = B[q] || 0, v = V[q] || 0; m[q] = k0 * a + k1 * (2 * v - (a + b) / 2) + k2 * b; });
    VIA_P.forEach(function (q) { m[q] = [0, 1].map(function (i) { var a = A[q][i], b = B[q][i], v = V[q][i]; return k0 * a + k1 * (2 * v - (a + b) / 2) + k2 * b; }); });
    /* יד ביחס לכתף (זרוע תלויה ישרה) — מעקלים את הכיוון והאורך ביחס
       לכתף, כך שהזרוע נשארת ישרה לאורך כל המעבר */
    [1, 2].forEach(function (k) {
      if (!A['hs' + k] || !B['hs' + k] || !V['hs' + k]) return;
      var h = 'h' + k, sa = shoulderOf(A), sb = shoulderOf(B), sv = shoulderOf(V), sm = shoulderOf(m);
      var ra = [A[h][0] - sa[0], A[h][1] - sa[1]], rb = [B[h][0] - sb[0], B[h][1] - sb[1]], rv = [V[h][0] - sv[0], V[h][1] - sv[1]];
      var la = Math.hypot(ra[0], ra[1]), lb = Math.hypot(rb[0], rb[1]), lv = Math.hypot(rv[0], rv[1]);
      var r = [0, 1].map(function (i) { return k0 * ra[i] + k1 * (2 * rv[i] - (ra[i] + rb[i]) / 2) + k2 * rb[i]; });
      var L2 = k0 * la + k1 * (2 * lv - (la + lb) / 2) + k2 * lb, u = unit(r);
      m[h] = [sm[0] + u[0] * L2, sm[1] + u[1] * L2];
    });
    return m;
  }
  function frame(s, t) {
    var ph = phase(s, t), n = s.res.length, j = (ph.i + 1) % n;
    if (!s.ks || s.ks.length !== n) prepSides(s);
    var m = s.viaRes && n === 2 ? viaMix(s.res[ph.i], s.viaRes, s.res[j], ph.f) : mix(s.res[ph.i], s.res[j], ph.f);
    /* נשימה ונדנוד יציבה זעיר — גוף אמיתי אף פעם לא קפוא לגמרי, גם
       בעצירה למעלה. נשימה אחת לחזרה: שאיפה בירידה, נשיפה במאמץ */
    var tt = t % 1, br = 0.5 - 0.5 * Math.cos(Math.PI * 2 * tt);
    m.shy = (m.shy || 0) + ((s.conc ? !s.conc[0] : ECC_FIRST[s.p]) ? br : 1 - br) * 0.9;
    m.hip = [m.hip[0] + 0.45 * Math.sin(Math.PI * 2 * tt + 0.7) + 0.2 * Math.sin(Math.PI * 4 * tt), m.hip[1]];
    var a = s.ks[ph.i], c = s.ks[j], sw = s.kf2[ph.i], md = s.kmid[ph.i];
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
    /* ext — נקודות [x,y,z] שחייבות להיכנס למסגרת (כדור שנזרק, המטרה בקיר) */
    (s.ext || []).forEach(function (q) { var e = mProj(nativeView(s)).P(q); xs.push(e[0]); ys.push(e[1]); });
    var minY = Math.min.apply(null, ys) - L.head - 6, maxY = s.ground === false ? Math.max.apply(null, ys) + 10 : Math.max(4, Math.max.apply(null, ys) + 6);
    return { x0: Math.min.apply(null, xs) - 26, x1: Math.max.apply(null, xs) + 26, y0: minY, y1: maxY };
  }

  /* ---------- אווירה ----------
     אור סטודיו רך מאחורי הדמות ושוליים כהים, צל רך על הרצפה מתחת לנקודות
     התמיכה, ומסלול התנועה (מסלול המוט / היד / האגן) בקו מקווקו עם נקודה
     זוהרת. השריר זוהר חזק יותר בשלב המאמץ. דצמבר 2026, לבקשת אראל:
     "שזה ייראה מגניב ממש" */
  function studio(cv, ctx, W, H, oy, sc) {
    var fx = cv.__fx;
    if (!fx || fx.W !== W || fx.H !== H) {
      var R = Math.max(W, H);
      var g1 = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, R * 0.62);
      g1.addColorStop(0, 'rgba(255,236,214,0.075)'); g1.addColorStop(0.55, 'rgba(255,236,214,0.025)'); g1.addColorStop(1, 'rgba(255,236,214,0)');
      var g2 = ctx.createRadialGradient(W / 2, H / 2, R * 0.38, W / 2, H / 2, R * 0.78);
      g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,0.32)');
      fx = cv.__fx = { W: W, H: H, g1: g1, g2: g2 };
    }
    ctx.fillStyle = fx.g1; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = fx.g2; ctx.fillRect(0, 0, W, H);
  }
  function floorShadow(ctx, b) {
    var xs = [];
    ['ank1', 'ank2', 'toe1', 'toe2', 'knee1', 'knee2', 'wr1', 'wr2', 'hip', 'hip2', 'sh', 'head'].forEach(function (k) { var q = b[k]; if (q && q[1] > -30) xs.push(q[0]); });
    if (!xs.length) return;
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 26;
    ctx.save(); ctx.translate(cx, 2); ctx.scale(rx / 10, 0.6);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 10); g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  /* כמה "מאמץ" ברגע הזה: 1 בקונצנטרי, 0.65 באקסצנטרי, 0.8 בעצירה */
  function effort(s, t) {
    if (!s.conc || !s.an || s.an[0] !== 'dyn') return 0.9;
    var ph = phase(s, t), moving = s.strong ? !!ph.w : !ph.h;
    return !moving ? 0.8 : s.conc[ph.i] ? 1 : 0.65;
  }
  var BARH = { plate: 1, hand: 1, kb: 1, onedb: 1, hdb: 1, fbarshort: 1, fdbv: 1, goblet: 1, smallplate: 1, handle: 1, cable: 1, enddb: 1, fbarlow: 1, latbar: 1, xcable: 1, facerope: 1, trxhands: 1, ball: 1, wheel: 1 };
  function trackOf(s, b) {
    if (s.hold === 'back' || s.hold === 'fbarback' || s.hold === 'bandneck') return b.sh;
    if (s.trk) return b.wr1;
    /* יד אחת ולא האמצע בין הידיים: כשהידיים תלויות, האמצע יושב במפשעה */
    if (s.__tk === 'w' || BARH[s.hold]) return b.wr1;
    return b[s.__tk || 'sh'];
  }
  function trail(ctx, s, t, b) {
    if (!s.__trail) {
      /* הנקודה שזזה הכי הרבה: עם משקל — המוט/הידיים; בלי — האגן, הכתף או הקרסול */
      if (!BARH[s.hold] && !s.trk && s.hold !== 'back' && s.hold !== 'fbarback') {
        /* לא האגן: נקודה זוהרת וקו מקווקו במפשעה נראו כמו איבר (דצמבר 2026) */
        var best = 'sh', bestD = 0;
        ['sh', 'ank1', 'wr1', 'knee1'].forEach(function (k) {
          var lo = [1e9, 1e9], hi = [-1e9, -1e9];
          for (var i = 0; i < 24; i++) { var q = frame(s, i / 24)[k]; lo = [Math.min(lo[0], q[0]), Math.min(lo[1], q[1])]; hi = [Math.max(hi[0], q[0]), Math.max(hi[1], q[1])]; }
          var dd = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]); if (dd > bestD * 1.15) { bestD = dd; best = k; }
        });
        s.__tk = best === 'wr1' ? 'w' : best;
      }
      var pts = [];
      for (var j = 0; j <= 72; j++) pts.push(trackOf(s, frame(s, j / 72)));
      var lo2 = [1e9, 1e9], hi2 = [-1e9, -1e9];
      pts.forEach(function (q) { lo2 = [Math.min(lo2[0], q[0]), Math.min(lo2[1], q[1])]; hi2 = [Math.max(hi2[0], q[0]), Math.max(hi2[1], q[1])]; });
      s.__trail = Math.hypot(hi2[0] - lo2[0], hi2[1] - lo2[1]) > 14 ? pts : [];
    }
    var P_ = s.__trail; if (!P_.length) return;
    ctx.save(); ctx.globalAlpha = 0.38; ctx.strokeStyle = MC; ctx.lineWidth = 1.6; ctx.setLineDash([2.5, 4]);
    ctx.beginPath(); ctx.moveTo(P_[0][0], P_[0][1]); for (var i = 1; i < P_.length; i++) ctx.lineTo(P_[i][0], P_[i][1]); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 0.95; var c = trackOf(s, b);
    ctx.shadowColor = 'rgba(242,140,56,0.9)'; ctx.shadowBlur = 10; ctx.fillStyle = '#FFD2A6';
    ctx.beginPath(); ctx.arc(c[0], c[1], 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  /* ---------- מצלמה: כל תרגיל מכל זווית ----------
     דצמבר 2026, לבקשת אראל: "את כל התרגילים מכל זווית". כל תנוחה מורמת
     לתלת-ממד ומוקרנת מחדש: X קדימה (לאן שהדמות פונה), Y כמו במסך, Z אל
     המצלמה של מבט הצד (= צד ימין של הדמות).
     - תרגיל שצויר מהצד: הרגליים ברוחב האגן, הכתפיים ברוחב הכתפיים, הידיים
       ברוחב האחיזה (מוט רחב, משקולות, ידיים על הרצפה).
     - תרגיל שצויר מלפנים/מאחור: העומק מחושב מהקיצור — ירך שנראית קצרה
       פונה קדימה (סקוואט), זרוע קצרה מושטת קדימה (פייס פול), גו קצר נוטה.
     ציוד שבידיים עובר לזווית החדשה; ספסל, מושב ומוט מתח נבנים מהתנוחה. */
  var VIEWS = ['side', 'front', 'back', 'side2'];
  var VIEW_HE = { side: 'מהצד', front: 'מלפנים', back: 'מאחור', side2: 'מהצד השני' };
  function nativeView(s) { return s.front ? (s.back ? 'back' : 'front') : 'side'; }
  var GRIPZ = { plate: 40, back: 40, hand: 25, kb: 22, onedb: 4, handle: 24, cable: 24, trxhands: 24, bandfoot: 24, band: 24, bandback: 30, smallplate: 18, wheel: 6, ball: 14, goblet: 8 };
  function lift(s, b) {
    var J = {};
    function P(q, x, z) { return [x == null ? q[0] : x, q[1], z]; }
    if (!s.front) {
      var g = s.gz != null ? s.gz : GRIPZ[s.hold], onFloor = b.wr1[1] > -16 && !s.hold;
      var gz = g != null ? g : onFloor ? 28 : SW + 3;
      J.hc = P(b.hip, null, 0); J.sc = P(b.sh, null, 0); J.head = P(b.head, null, 0);
      J.hipR = P(b.hip, null, HW); J.hipL = P(b.hip, null, -HW);
      J.shR = P(b.sh, null, SW); J.shL = P(b.sh, null, -SW);
      /* ירך קרובה שנראית קצרה מהצד — הברך יוצאת הצידה (ברז כיבוי) */
      var kz = Math.hypot(b.knee1[0] - b.hip[0], b.knee1[1] - b.hip[1]), kout = kz < L.thigh - 2 ? Math.sqrt(L.thigh * L.thigh - kz * kz) : 0;
      /* splay — כפות הרגליים רחוקות זו מזו יותר מהברכיים (צפרדע): מלפנים רואים את הברך ואת השוק */
      var wd = s.wide || 0, sp = s.splay || 0;
      /* גם הירך הרחוקה יכולה להיות קצרה: הברך שלה יוצאת לצד שלה (צפרדע), או — sway — לאותו צד כמו הקרובה (פיתול בשכיבה) */
      var kz2 = Math.hypot(b.knee2[0] - b.hip2[0], b.knee2[1] - b.hip2[1]), kout2 = (kz2 < L.thigh - 2 ? Math.sqrt(L.thigh * L.thigh - kz2 * kz2) : 0) * (s.sway ? -1 : 1);
      /* כפות צמודות וברכיים החוצה (פרוג פאמפ) — שתי הברכיים לצדדים, הכפות באמצע */
      if (s.soles) kout2 = kout = Math.max(kout, 1);
      J.kneeR = P(b.knee1, null, HW + 1 + kout + wd * 0.8); J.ankR = P(b.ank1, null, s.soles ? 5 : HW + kout + wd + sp); J.toeR = P(b.toe1, null, HW + 2 + (s.soles ? 0 : kout) + wd * 1.3 + sp);
      J.kneeL = P(b.knee2, null, -HW - 1 - kout2 - wd * 0.8); J.ankL = P(b.ank2, null, s.soles ? -5 : -HW - kout2 - wd - sp); J.toeL = P(b.toe2, null, -HW - 2 - (s.soles ? 0 : kout2) - wd * 1.3 - sp);
      J.elbR = P(b.elb1, null, (SW + gz) / 2 + 5); J.wrR = P(b.wr1, null, gz);
      J.elbL = P(b.elb2, null, -(SW + gz) / 2 - 5); J.wrL = P(b.wr2, null, -gz);
      if (b.sc) {
        /* זרועות תלת-ממד: העומק אמיתי ולא לפי סוג האחיזה */
        J.sc = P(b.sc, null, b.sc[2]); J.a3 = true;
        if (b.sc[2] || b.hip[2]) { J.head[2] += b.sc[2] * 1.06; J.hc[2] += b.hip[2]; ['hipR', 'hipL'].forEach(function (k) { J[k][2] += b.hip[2]; }); ['kneeR', 'kneeL'].forEach(function (k) { J[k][2] += b.hip[2] * 0.6; }); }
        J.yw = Math.abs(b.sh[0] - b.sc[0]) > 0.5;
        [['sh', 'sh', 'sh2'], ['elb', 'elb1', 'elb2'], ['wr', 'wr1', 'wr2']].forEach(function (q) {
          var r = b[q[1]], l = b[q[2]]; J[q[0] + 'R'] = [r[0], r[1], r[2]]; J[q[0] + 'L'] = [l[0] + 4, l[1] + 2, -l[2]]; });
        J.gR = b.gr1 ? [b.gr1[0] - b.wr1[0], b.gr1[1] - b.wr1[1], b.gr1[2] - b.wr1[2]] : null;
        J.gL = b.gr2 ? [b.gr2[0] - b.wr2[0], b.gr2[1] - b.wr2[1], b.wr2[2] - b.gr2[2]] : null;
      }
      if (b.hz) { J.elbR[2] = (SW + b.hz[0]) / 2 + 5; J.wrR[2] = b.hz[0]; J.elbL[2] = (b.hz[1] - SW) / 2 - 5; J.wrL[2] = b.hz[1]; }
      if (b.bow) J.bow = P(b.bow, null, 0);
      return J;
    }
    /* מלפנים: x במסך הוא -Z (ימין המסך = שמאל הדמות); מאחור x = +Z */
    var zs = s.back ? 1 : -1;
    function dep(a, c, Lr) { var p2 = Math.hypot(c[0] - a[0], c[1] - a[1]); return Math.sqrt(Math.max(0, Lr * Lr - p2 * p2)); }
    var scX = dep(b.hc, b.sc, L.torso);
    if (s.lay) scX = -scX; /* גו שנראה קצר כי הוא נשען לאחור ולא קדימה (מגבים בתלייה) */
    J.hc = [0, b.hc[1], zs * b.hc[0]]; J.sc = [scX, b.sc[1], zs * b.sc[0]]; J.head = [scX + 3, b.head[1], zs * b.head[0]];
    [[b.hip, b.knee1, b.ank1, b.toe1, b.sh, b.elb1, b.wr1, 'A'], [b.hip2, b.knee2, b.ank2, b.toe2, b.sh2, b.elb2, b.wr2, 'B']].forEach(function (q) {
      var kx = dep(q[0], q[1], L.thigh), ax = kx - dep(q[1], q[2], L.shin);
      /* ישיבה בשיכול / פרפר: הברכיים והכפות לפני האגן, גם כשהירך נראית באורך מלא */
      if (s.fwd) { kx += s.fwd.k; ax += s.fwd.a; }
      /* s.bk2 — רגל 2 עוברת אל מאחורי הגוף ככל שהירך הקדמית יורדת (לאנג׳ קידה) */
      var bk = s.bk2 && q[7] === 'B' ? s.bk2 * dep(b.hip, b.knee1, L.thigh) / L.thigh : 0; kx -= bk * 0.4; ax -= bk;
      var ex = scX + dep(q[4], q[5], L.uarm), wx = ex + dep(q[5], q[6], L.farm);
      /* צד 1 של הצייר (ימין המסך): מלפנים — שמאל הדמות, מאחור — ימין */
      var side = (q[7] === 'A') === (zs > 0) ? 'R' : 'L';
      J['hip' + side] = [0, q[0][1], zs * q[0][0]]; J['knee' + side] = [kx, q[1][1], zs * q[1][0]];
      ax = Math.max(bk ? -bk : -6, ax); J['ank' + side] = [ax, q[2][1], zs * q[2][0]]; J['toe' + side] = [ax + 15, q[3][1], zs * q[3][0]];
      J['sh' + side] = [scX, q[4][1], zs * q[4][0]]; J['elb' + side] = [ex, q[5][1], zs * q[5][0]]; J['wr' + side] = [wx, q[6][1], zs * q[6][0]];
    });
    return J;
  }
  /* הקרנה לזווית: מחזיר גוף באותו מבנה שהציירים של הצד / של החזית מקבלים */
  function project(J, view) {
    if (view === 'side' || view === 'side2') {
      /* מהצד: הצד הקרוב למצלמה (Z חיובי; בצד השני — שלילי) הוא 1 */
      var n = view === 'side' ? 'R' : 'L', f = view === 'side' ? 'L' : 'R';
      function xy(q) { return [q[0], q[1]]; }
      var dep2 = [-4, -2];
      var sN = J.yw ? J['sh' + n] : J.sc, sF = J.yw ? J['sh' + f] : J.sc, yb = J.yw ? { sc: xy(J.sc) } : {};
      if (J.bow) yb.bow = xy(J.bow);
      return Object.assign(yb, { hip: xy(J.hc), hip2: [J.hc[0] + dep2[0], J.hc[1] + dep2[1]], sh: xy(sN), sh2: [sF[0] + dep2[0], sF[1] + dep2[1]], head: xy(J.head),
        knee1: xy(J['knee' + n]), ank1: xy(J['ank' + n]), toe1: xy(J['toe' + n]), knee2: xy(J['knee' + f]), ank2: xy(J['ank' + f]), toe2: xy(J['toe' + f]),
        elb1: xy(J['elb' + n]), wr1: xy(J['wr' + n]), elb2: xy(J['elb' + f]), wr2: xy(J['wr' + f]) });
    }
    /* מלפנים: ימין המסך = Z שלילי (שמאל הדמות) = צד 1 של הצייר. מאחור הפוך */
    var sg = view === 'front' ? -1 : 1, a = view === 'front' ? 'L' : 'R', c = view === 'front' ? 'R' : 'L';
    function sx(q) { return [sg * q[2], q[1]]; }
    return { hc: sx(J.hc), sc: sx(J.sc), head: sx(J.head),
      hip: sx(J['hip' + a]), sh: sx(J['sh' + a]), knee1: sx(J['knee' + a]), ank1: sx(J['ank' + a]), toe1: sx(J['toe' + a]), elb1: sx(J['elb' + a]), wr1: sx(J['wr' + a]),
      hip2: sx(J['hip' + c]), sh2: sx(J['sh' + c]), knee2: sx(J['knee' + c]), ank2: sx(J['ank' + c]), toe2: sx(J['toe' + c]), elb2: sx(J['elb' + c]), wr2: sx(J['wr' + c]) };
  }
  function vframe(s, t, view) { return project(lift(s, frame(s, t)), view); }
  /* תמיכה שנבנית מהתנוחה: ספסל מתחת לגב, מושב מתחת לאגן, מוט מעל הידיים */
  function supportOf(s) {
    if (s.__sup) return s.__sup;
    var b = frame(s, 0.02), sup = {};
    if (s.front) {
      (s.props || []).forEach(function (p) { if (p.k === 'fseat' || p.k === 'fback') sup.seat = -76; if (p.k === 'fbar') sup.bar = p.y; });
    } else {
      var hy = b.hip[1], flat = Math.abs(b.sh[1] - b.hip[1]) < 30;
      var onProp = (s.props || []).some(function (p) { return /bench|seat|pbench|hyper|preacher|legs|ipad/.test(p.k); });
      if (onProp && flat && hy < -30) sup.bench = hy + 12;
      else if (onProp && hy < -40 && hy > -100) sup.seat = hy + 10;
      if (s.ground === false) sup.bar = Math.min(b.wr1[1], b.wr2[1]);
      (s.props || []).forEach(function (p) { if (p.k === 'hbar' || p.k === 'dipbar') sup.bar = p.y; });
    }
    return (s.__sup = sup);
  }

  /* ---------- מתקנים בכל זווית (דצמבר 2026) ----------
     "שיראו טוב מכל זווית": עד עכשיו מלפנים ומאחור הופיעו רק ספסל, מושב ומוט
     מתח כלליים — קופסה, כדור, קיר, כרית חזה, מכונת היפר ועוד נעלמו, והדמות
     עמדה באוויר. כל מתקן מהציור המקורי הופך כאן לגוף תלת-ממדי עם רוחב
     (קופסה, לוח, רגליים, כדור, מוט) ומוקרן לזווית: לפני הגוף אם הוא מאחוריו,
     אחרי הגוף אם הוא בינו לבין המצלמה */
  function props3d(s) {
    if (s.__p3) return s.__p3;
    var o = [];
    function box(x0, x1, y0, y1, z, col, a) { o.push({ t: 'box', x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z: z, col: col, a: a == null ? 1 : a }); }
    function slab(a, b, w, z, col) { o.push({ t: 'slab', a: a, b: b, w: w, z: z, col: col }); }
    function legs(x, y, z) { o.push({ t: 'legs', x: x, y: y, z: z }); }
    function sph(x, y, r, col) { o.push({ t: 'sph', x: x, y: y, r: r, col: col }); }
    function rodZ(x, y, z, w) { o.push({ t: 'rodz', x: x, y: y, z: z, w: w || 7 }); }
    function rodY(x, y0, y1, w, col) { o.push({ t: 'rody', x: x, y0: y0, y1: y1, w: w, col: col }); }
    function wall(x) { o.push({ t: 'wall', x: x }); }
    (s.props || []).forEach(function (p) {
      var n0 = o.length; one(p);
      /* מתקן שהגוף נשען עליו (ספסל, מושב, כרית) — תמיד מאחורי הגוף, גם
         כשבמציאות הוא היה מסתיר חלק ממנו: רואים את התנועה ולא את הריפוד */
      if (/^(bench|pbench|seat|legs|hyper|preacher|ipad|fseat|fback|tread|rail|board|plate|pad|bike|sled)$/.test(p.k)) for (var i = n0; i < o.length; i++) o[i].sup = true;
    });
    function one(p) {
      var k = p.k, r = p.r;
      if (s.front) {
        /* מתקנים שצוירו מלפנים: x במסך = רוחב (Z), העומק נקבע לפי התנוחה */
        if (k === 'fseat') { box(-28, 26, -76, -67, 38, C.gear); legs(0, -70, 0); }
        else if (k === 'fback') box(-34, -24, -174, -76, 24, C.pad);
        else if (k === 'wall') wall(p.x != null && p.x > 0 ? 160 : -160);
        /* גליל שרואים מלפנים את הקצה שלו (מקרבים): מהצד רואים את האורך */
        else if (k === 'ball' && p.deep) { box(p.deep[0], p.deep[1], p.c[1] - p.r, p.c[1] + p.r, p.r, C.gear); o[o.length - 1].sup = true; }
        return;
      }
      if (k === 'bench') { box(r[0], r[0] + r[2], r[1], r[1] + r[3], 17, C.pad); }
      else if (k === 'legs') { legs(r[0] + 6, r[1], 13); legs(r[0] + r[2] - 6, r[1], 13); }
      else if (k === 'box') box(r[0], r[0] + r[2], r[1], r[1] + r[3], 30, C.gear, 0.92);
      else if (k === 'plate' || k === 'pad') box(r ? r[0] : -30, r ? r[0] + r[2] : 30, r ? r[1] : -150, r ? r[1] + r[3] : -140, 22, C.gear);
      else if (k === 'seat') { var sy = p.low ? -26 : -58; box(-38, 28, sy, sy + 9, 24, C.gear); legs(-30, sy, 0); if (!p.low) slab([-36, -58], [-48, -150], 8, 22, C.gear); }
      else if (k === 'pbench') {
        if (p.v === 'incline') { slab([-50, -150], [10, -48], 10, 17, C.gear); slab([10, -50], [70, -50], 10, 17, C.gear); }
        else if (p.v === 'decline') slab([-80, -40], [80, -64], 10, 17, C.gear);
        else box(-110, 80, -56, -44, 17, C.pad);
        legs(-80, -50, 13); legs(60, -50, 13);
      }
      else if (k === 'hyper') { slab([-30, -50], [10, -94], 13, 22, C.gear); legs(-8, -72, 0); box(-90, -62, -6, 2, 26, C.gear); }
      else if (k === 'preacher') { slab([10, -128], [56, -94], 11, 24, C.pad); legs(44, -100, 0); }
      else if (k === 'ipad') { slab(p.a, p.b, 13, 18, C.pad); legs(p.a[0] + 4, p.a[1], 0); }
      else if (k === 'ball') sph(p.c[0], p.c[1], p.r, C.gear);
      else if (k === 'wall') wall(p.x);
      else if (k === 'dipbar') { rodZ(-30, p.y, 26); o.push({ t: 'dip', x: 40, y: p.y }); }
      else if (k === 'rope') rodY(p.x, -380, -20, 6, C.eq);
      else if (k === 'rails') { o.push({ t: 'rails' }); }
      else if (k === 'sled') slab([-30, -20], [150, -150], 8, 34, C.gear);
      else if (k === 'tread') { box(-90, 100, -3, 7, 34, C.gear); slab([90, 0], [110, -90], 6, 30, C.gear); }
      else if (k === 'rail') { box(-60, 150, -14, -6, 30, C.gear); }
      else if (k === 'bike') { slab([0, -110], p.c, 7, 4, C.gear); slab(p.c, [110, -150], 7, 4, C.gear); box(p.c[0] - 26, p.c[0] + 26, p.c[1] - 26, p.c[1] + 26, 4, C.gear); box(-10, 16, -116, -108, 12, C.gear); }
      else if (k === 'bag') { box(126, 174, -250, -100, 24, C.gear); rodY(150, -300, -250, 4, C.gear); }
      else if (k === 'board') box(-90, 150, 0, 8, 26, C.eq);
    }
    return (s.__p3 = o);
  }
  /* ---------- מכונות (דצמבר 2026) ----------
     אראל: "תסדר גם את כל המכונות — תחקור, תבדוק תמונות, תעצב את המכונה
     לפי זה". עד עכשיו מכונה הייתה כמה קווים: כיסא וקו בפשיטת ברך, שני
     עמודים בסמית׳, ובעליות עקבים בעמידה — מוט על הכתפיים ובלי מכונה בכלל.
     כאן כל מכונה בנויה כמו במציאות (לפי תמונות של המכונות עצמן): מסגרת
     פלדה, ריפוד שחור, ערימת משקולות עם מוטות מנחים, גלגלות וכבל. הכל
     בתלת-ממד (x קדימה, y למטה, z לצד — חיובי הוא הצד הקרוב למצלמה מהצד),
     ולכן אותה מכונה נכונה מכל זווית. החלקים הנעים נגזרים מהגוף בכל פריים:
     הכרית צמודה לרגל, המזחלת לכפות הרגליים, המוט לידיים, והערימה עולה
     לפי כמה שהכבל או הזרוע זזו. */
  var MS = { steel: '#8E949F', steelD: '#5F6470', hl: 'rgba(255,255,255,.32)', pad: '#2B2D35', padL: '#5A5D68', edge: 'rgba(8,8,10,.55)', rim: '#454852', rub: '#2C2E35', plate: '#25262C', plateL: '#45474F',
             rod: '#C8CDD5', cable: '#D9DDE3', pin: '#E0533D', base: '#3A3D46' };
  /* חלקים: tube (צינור), pad (כרית במישור x-y שפרוסה על z0..z1), roll (גליל
     ספוג), disc (צלחת), stack (ערימת משקולות), box, cable, pulley, grip */
  function mT(a, b, w, o) { return Object.assign({ t: 'tube', a: a, b: b, w: w || 7 }, o || {}); }
  function mPad(a, b, th, z0, z1, o) { return Object.assign({ t: 'pad', a: a, b: b, th: th || 9, z0: z0, z1: z1 }, o || {}); }
  function mRoll(c, r, z0, z1, o) { return Object.assign({ t: 'roll', c: c, r: r || 7, z0: z0, z1: z1 }, o || {}); }
  function mDisc(c, r, z, o) { return Object.assign({ t: 'disc', c: c, r: r || 20, z: z || 0 }, o || {}); }
  function mStack(x0, x1, y0, y1, z0, z1, lift, o) { return Object.assign({ t: 'stack', x0: x0, x1: x1, y0: y0, y1: y1, z0: z0, z1: z1, lift: Math.max(0, Math.min(40, lift || 0)) }, o || {}); }
  function mBox(x0, x1, y0, y1, z0, z1, col, o) { return Object.assign({ t: 'box', x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: z0, z1: z1, col: col || MS.rub }, o || {}); }
  function mCab(a, b, o) { return Object.assign({ t: 'cable', a: a, b: b }, o || {}); }
  function mPul(c, r, z, o) { return Object.assign({ t: 'pulley', c: c, r: r || 7, z: z || 0 }, o || {}); }
  function mGrip(a, b, o) { return Object.assign({ t: 'grip', a: a, b: b }, o || {}); }
  function v3(x, y, z) { return [x, y, z || 0]; }
  function mMid(a, b, f) { f = f == null ? 0.5 : f; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * f]; }
  function u2(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; }
  /* עמוד מכונה עם ערימת משקולות: שני עמודים, מכסה, ערימה ומוט הרמה */
  function mTower(x, z, top, lift, o, wide) {
    var hw = wide || 13, out = []; o = Object.assign({ ghost: true }, o || {});
    out.push(mT(v3(x - hw, 0, z), v3(x - hw, top, z), 8, o), mT(v3(x + hw, 0, z), v3(x + hw, top, z), 8, o), mT(v3(x - hw - 2, top, z), v3(x + hw + 2, top, z), 8, o));
    out.push(mStack(x - hw + 5, x + hw - 5, -6, -112, z - 12, z + 12, lift, o));
    return out;
  }
  function mTowerZ(x, z, top, lift, o) {
    /* אותו עמוד כשהוא פרוס לרוחב (מבט מהצד רואים את העובי שלו) */
    var out = []; o = Object.assign({ ghost: true }, o || {});
    out.push(mT(v3(x, 0, z - 13), v3(x, top, z - 13), 8, o), mT(v3(x, 0, z + 13), v3(x, top, z + 13), 8, o), mT(v3(x, top, z - 15), v3(x, top, z + 15), 8, o));
    out.push(mStack(x - 10, x + 10, -6, -112, z - 9, z + 9, lift, o));
    return out;
  }
  function mBase(x0, x1, z, o) { return [mT(v3(x0, -3, z), v3(x1, -3, z), 7, o), mT(v3(x0, -3, -z), v3(x1, -3, -z), 7, o), mT(v3(x0, -3, -z), v3(x0, -3, z), 7, o), mT(v3(x1, -3, -z), v3(x1, -3, z), 7, o)]; }
  function mPlates(c, z, r, o) { return [mDisc(c, r || 20, z, o), mDisc(c, r || 20, -z, o)]; }

  /* כמה התנועה הזיזה נקודה ביחס לתנוחת המנוחה — לערימה */
  function mRange(s, f) {
    var J0 = mState(s).J0, k = f(J0), lo = k, hi = k;
    mState(s).Js.forEach(function (J) { var q = f(J); if (q < lo) lo = q; if (q > hi) hi = q; });
    return [lo, hi];
  }
  function mState(s) {
    if (s.__ms) return s.__ms;
    var Js = []; for (var i = 0; i < 12; i++) Js.push(lift(s, frame(s, i / 12)));
    return (s.__ms = { J0: lift(s, frame(s, 0.02)), Js: Js, cache: {} });
  }
  function mStat(s, key, f) { var c = mState(s).cache; if (!(key in c)) c[key] = f(); return c[key]; }
  function mAvg(s, f) { var Js = mState(s).Js, t = 0; Js.forEach(function (J) { t += f(J); }); return t / Js.length; }
  function dist3(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0)); }

  /* --- המכונות עצמן. J — המפרקים בתלת-ממד ברגע הזה --- */
  var MACH = {};
  /* סמית׳: כלוב של ארבעה עמודים, שני מוטות מנחים, והמוט נוסע עליהם עם
     ווים וצלחות. המוט על הכתפיים או בידיים, לפי התרגיל */
  function smithBar(s, J) {
    var h = s.hold;
    if (s.bc) return s.bc(s, J);
    if (h === 'back' || h === 'fbarback') return v3(J.sc[0] - 5, J.sc[1] + 1, 0);
    if (h === 'hipbar') return v3(J.hc[0], J.hc[1] - 13, 0);
    return v3((J.wrR[0] + J.wrL[0]) / 2, (J.wrR[1] + J.wrL[1]) / 2, 0);
  }
  MACH.smith = function (s, J) {
    var gx = mStat(s, 'gx', function () { return mAvg(s, function (J) { return smithBar(s, J)[0]; }); }), bar = smithBar(s, J), o = [], Z = 64, top = -318;
    var B = { back: true };
    [gx - 54, gx + 54].forEach(function (x) { [-Z - 4, Z + 4].forEach(function (z) { o.push(mT(v3(x, -2, z), v3(x, top, z), 8, B)); }); });
    [-Z - 4, Z + 4].forEach(function (z) { o.push(mT(v3(gx - 58, top, z), v3(gx + 58, top, z), 8, B), mT(v3(gx - 60, -3, z), v3(gx + 60, -3, z), 8, B)); });
    [gx - 54, gx + 54].forEach(function (x) { o.push(mT(v3(x, top, -Z - 6), v3(x, top, Z + 6), 8, B), mT(v3(x, -3, -Z - 6), v3(x, -3, Z + 6), 7, B)); });
    /* מוטות מנחים ועצירות בטיחות */
    var lo = mStat(s, 'lo', function () { return mRange(s, function (J) { return -smithBar(s, J)[1]; })[0]; });
    [-Z, Z].forEach(function (z) { o.push(mT(v3(gx, -6, z), v3(gx, top + 6, z), 3.5, { col: MS.rod, back: true }));
      o.push(mBox(gx - 7, gx + 7, -lo + 30, -lo + 36, z - 5, z + 5, MS.steelD, { back: true })); });
    if (s.hold !== null && s.hold !== undefined || s.p === 'hipthrust') {
      o.push(mT(v3(bar[0], bar[1], -Z - 22), v3(bar[0], bar[1], Z + 22), 4, { col: '#AEB3BC', fg: true }));
      [-Z, Z].forEach(function (z) { var sg = z > 0 ? 1 : -1; o.push(mBox(bar[0] - 6, bar[0] + 6, bar[1] - 9, bar[1] + 7, z - 3, z + 3, MS.steelD, { fg: true }));
        o.push(mDisc(v3(bar[0], bar[1]), 20, z + sg * 12, { fg: true })); });
    }
    return o;
  };
  /* עליות עקבים בעמידה: מדרגה מתחת לכפות, עמוד עם ערימה מול המתאמן,
     וזרוע עם שתי כריות כתף שעולה ויורדת עם הכתפיים */
  MACH.calfstand = function (s, J) {
    var J0 = mState(s).J0, tx = J0.sc[0] + 96, o = [], up = J0.sc[1] - J.sc[1];
    var toe = J0.toeR[0];
    o.push(mBox(-46, tx + 30, -4, 0, -40, 40, MS.base, { back: true }));
    o.push(mBox(toe - 16, toe + 26, -15, -4, -30, 30, MS.rub, { back: true }), mBox(toe - 16, toe + 26, -15, -13, -30, 30, '#3A3C44', { back: true }));
    o = o.concat(mTower(tx + 10, 0, -300, up * 1.1, { back: true }));
    var ay = J.sc[1] - 13;
    o.push(mBox(tx - 10, tx - 1, ay - 22, ay + 10, -16, 16, MS.steelD, { back: true }));
    [-24, 24].forEach(function (z) { o.push(mT(v3(tx - 6, ay, z), v3(J.sc[0] - 8, ay, z), 7, { back: true })); });
    [[6, 30], [-30, -6]].forEach(function (zz) { o.push(mPad(v3(J.sc[0] - 16, J.sc[1] - 8), v3(J.sc[0] + 14, J.sc[1] - 8), 10, zz[0], zz[1], { fg: true })); });
    [-30, 30].forEach(function (z) { o.push(mGrip(v3(J.sc[0] + 20, J.sc[1] - 12, z), v3(J.sc[0] + 20, J.sc[1] + 6, z))); });
    return o;
  };
  /* עליות עקבים בישיבה: מושב נמוך, משטח לכפות, כרית על הירכיים ליד
     הברכיים, וזרוע מנוף עם צלחות שמסתובבת סביב ציר מאחור */
  MACH.calfseat = function (s, J) {
    var J0 = mState(s).J0, o = [], hip = J0.hc, toe = J0.toeR[0];
    o = o.concat(mBase(hip[0] - 54, toe + 40, 26, { back: true }));
    o.push(mPad(v3(hip[0] - 32, hip[1] + 12), v3(hip[0] + 24, hip[1] + 12), 10, -22, 22, { back: true }));
    o.push(mT(v3(hip[0] - 6, hip[1] + 17, 0), v3(hip[0] - 6, -3, 0), 9, { back: true }));
    o.push(mBox(toe - 14, toe + 12, -13, -3, -26, 26, MS.rub, { back: true }), mT(v3(toe - 2, -3, 0), v3(toe - 2, -13, 0), 6, { back: true }));
    /* כרית הברכיים — במרחק קבוע מעל הירך, ליד הברך */
    function padAt(Jx) { var kn = mMid(Jx.kneeR, Jx.kneeL), d = u2(Jx.hc, kn), nrm = [d[1], -d[0]]; if (nrm[1] > 0) nrm = [-nrm[0], -nrm[1]];
      return [kn[0] - d[0] * 12 + nrm[0] * 11, kn[1] - d[1] * 12 + nrm[1] * 11]; }
    var K = padAt(J), K0 = padAt(J0), piv = [hip[0] - 40, -34];
    var ang = Math.atan2(K[1] - piv[1], K[0] - piv[0]) - Math.atan2(K0[1] - piv[1], K0[0] - piv[0]);
    function rot(p) { var dx = p[0] - piv[0], dy = p[1] - piv[1], c = Math.cos(ang), sn = Math.sin(ang); return [piv[0] + dx * c - dy * sn, piv[1] + dx * sn + dy * c]; }
    var beamEnd = rot([toe + 44, -42]), post = rot([K0[0], -42]);
    [-30, 30].forEach(function (z) { o.push(mT(v3(piv[0], piv[1], z), v3(beamEnd[0], beamEnd[1], z), 8, { back: true })); });
    o.push(mT(v3(post[0], post[1], 0), v3(K[0], K[1], 0), 8, { back: true }));
    o.push(mPad(v3(K[0] - 15, K[1]), v3(K[0] + 13, K[1]), 10, -24, 24, { fg: true }));
    o.push(mT(v3(beamEnd[0], beamEnd[1], -40), v3(beamEnd[0], beamEnd[1], 40), 5, { col: MS.rod, back: true }));
    o = o.concat(mPlates(v3(beamEnd[0], beamEnd[1]), 34, 19, { back: true }));
    o.push(mDisc(v3(piv[0], piv[1]), 6, 32, { back: true, col: MS.steelD }));
    return o;
  };
  /* פשיטת ברך: מושב וגב, ידיות ליד האגן, זרוע שהציר שלה בגובה הברך
     וגליל מול השוק, וערימה מאחורי הגב */
  function mSeatBack(J0, o, zz, tilt) {
    var hc = J0.hc, sc = J0.sc, d = u2(hc, sc), n = [-d[1], d[0]];
    if (n[0] > 0) n = [-n[0], -n[1]];
    var b0 = [hc[0] + n[0] * 13 + d[0] * 6, hc[1] + n[1] * 13 + d[1] * 6], b1 = [hc[0] + n[0] * 13 + d[0] * (tilt || 74), hc[1] + n[1] * 13 + d[1] * (tilt || 74)];
    o.push(mPad(v3(b0[0], b0[1]), v3(b1[0], b1[1]), 10, -zz, zz, { back: true }));
    return [b0, b1];
  }
  MACH.legext = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, K0 = J0.kneeR;
    var seatY = hc[1] + 12;
    o = o.concat(mBase(hc[0] - 84, K0[0] + 30, 28, { back: true }));
    o.push(mPad(v3(hc[0] - 30, seatY), v3(K0[0] - 8, seatY), 10, -22, 22, { back: true }));
    var bk = mSeatBack(J0, o, 21);
    o.push(mT(v3(hc[0] - 6, seatY + 5), v3(hc[0] - 6, -3), 9, { back: true }), mT(v3(bk[0][0], bk[0][1]), v3(K0[0] - 4, seatY + 6), 6, { back: true }));
    [-30, 30].forEach(function (z) { o.push(mT(v3(hc[0] - 14, seatY - 6, z), v3(hc[0] + 12, seatY - 6, z), 5, { back: true }), mGrip(v3(hc[0] + 8, seatY - 7, z), v3(hc[0] + 18, seatY - 7, z))); });
    /* הזרוע: ציר בגובה הברך בצד, הגליל מול השוק מעל הקרסול */
    var ak = J.ankR, kn = J.kneeR, sd = u2(kn, ak), fw = [sd[1], -sd[0]];
    if (fw[0] < 0) fw = [-fw[0], -fw[1]];
    var R = [ak[0] - sd[0] * 4 + fw[0] * 10, ak[1] - sd[1] * 4 + fw[1] * 10];
    o.push(mDisc(v3(K0[0], K0[1]), 7, 30, { col: MS.steelD, back: true }));
    o.push(mT(v3(K0[0], K0[1], 30), v3(R[0], R[1], 30), 7, { back: true }), mT(v3(R[0], R[1], 30), v3(R[0], R[1], 20), 6, { back: true }));
    o.push(mRoll(R, 8, -20, 20, { fg: true }));
    var a0 = mStat(s, 'a0', function () { return mRange(s, function (J) { return Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]); }); });
    var ang = Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]);
    o = o.concat(mTower(bk[1][0] - 40, 0, -260, (a0[1] - ang) * 34, { back: true }));
    o.push(mT(v3(bk[1][0] - 26, -250), v3(bk[1][0], bk[1][1] - 6), 6, { back: true }));
    return o;
  };
  /* כפיפת ברך בשכיבה: ספסל עם שיפוע באגן, ידיות מתחת לראש, ציר בגובה
     הברך וגליל מאחורי הקרסול */
  MACH.legcurl = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, sc = J0.sc, K0 = J0.kneeR;
    var by = Math.max(hc[1], sc[1]) + 12;
    o = o.concat(mBase(sc[0] - 50, K0[0] + 40, 26, { back: true }));
    o.push(mPad(v3(sc[0] - 22, sc[1] + 18), v3(hc[0] - 10, hc[1] + 19), 10, -22, 22, { back: true }));
    o.push(mPad(v3(hc[0] - 12, hc[1] + 17), v3(K0[0] - 10, K0[1] + 15), 10, -22, 22, { back: true }));
    [sc[0] - 4, K0[0] - 18].forEach(function (x) { o.push(mT(v3(x, by + 4), v3(x, -3), 8, { back: true })); });
    [-28, 28].forEach(function (z) { o.push(mT(v3(sc[0] - 26, sc[1] + 14, z), v3(sc[0] - 26, sc[1] + 30, z), 5, { back: true }), mGrip(v3(sc[0] - 30, sc[1] + 28, z), v3(sc[0] - 18, sc[1] + 28, z))); });
    var ak = J.ankR, kn = J.kneeR, sd = u2(kn, ak), bw = [-sd[1], sd[0]];
    if (bw[1] > 0 || (Math.abs(bw[1]) < 0.3 && bw[0] < 0)) bw = [-bw[0], -bw[1]];
    var R = [ak[0] - sd[0] * 4 + bw[0] * 10, ak[1] - sd[1] * 4 + bw[1] * 10];
    o.push(mDisc(v3(K0[0], K0[1]), 7, 30, { col: MS.steelD, back: true }));
    o.push(mT(v3(K0[0], K0[1], 30), v3(R[0], R[1], 30), 7, { back: true }), mRoll(R, 8, -20, 20, { fg: true }));
    var a0 = mStat(s, 'a0', function () { return mRange(s, function (J) { return Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]); }); });
    var ang = Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]);
    o = o.concat(mTower(sc[0] - 66, 0, -230, Math.abs(ang - a0[0]) * 30, { back: true }));
    return o;
  };
  /* כפיפת ברך בישיבה: מושב וגב, כרית שננעלת על הירכיים ליד הברך,
     וגליל מאחורי השוק */
  MACH.legcurlseat = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, K0 = J0.kneeR, seatY = hc[1] + 12;
    o = o.concat(mBase(hc[0] - 84, K0[0] + 30, 28, { back: true }));
    o.push(mPad(v3(hc[0] - 30, seatY), v3(K0[0] - 6, seatY), 10, -22, 22, { back: true }));
    var bk = mSeatBack(J0, o, 21);
    o.push(mT(v3(hc[0] - 6, seatY + 5), v3(hc[0] - 6, -3), 9, { back: true }));
    var th = [K0[0] - 26, K0[1] - 13];
    o.push(mPad(v3(th[0] - 14, th[1]), v3(th[0] + 14, th[1]), 9, -22, 22, { fg: true }), mT(v3(th[0], th[1] - 4, 30), v3(K0[0], K0[1], 30), 6, { back: true }));
    [-30, 30].forEach(function (z) { o.push(mGrip(v3(th[0] - 10, th[1] - 12, z), v3(th[0] + 8, th[1] - 12, z))); });
    var ak = J.ankR, kn = J.kneeR, sd = u2(kn, ak), bw = [sd[1], -sd[0]];
    if (bw[0] > 0) bw = [-bw[0], -bw[1]];
    var R = [ak[0] - sd[0] * 4 + bw[0] * 10, ak[1] - sd[1] * 4 + bw[1] * 10];
    o.push(mDisc(v3(K0[0], K0[1]), 7, 30, { col: MS.steelD, back: true }));
    o.push(mT(v3(K0[0], K0[1], 30), v3(R[0], R[1], 30), 7, { back: true }), mRoll(R, 8, -20, 20, { fg: true }));
    var a0 = mStat(s, 'a0', function () { return mRange(s, function (J) { return Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]); }); });
    var ang = Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]);
    o = o.concat(mTower(bk[1][0] - 40, 0, -260, Math.abs(ang - a0[1]) * 30, { back: true }));
    return o;
  };
  /* כפיפת ברך בעמידה: עמוד מול המתאמן עם כרית לחזה ולירך, וגליל מאחורי
     הקרסול של הרגל שעובדת */
  MACH.legcurlstand = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, K0 = J0.kneeR, fx = hc[0] + 30;
    o.push(mBox(hc[0] - 40, fx + 50, -4, 0, -34, 34, MS.base, { back: true }));
    o = o.concat(mTower(fx + 46, 0, -250, Math.abs(Math.atan2(J.ankR[1] - J.kneeR[1], J.ankR[0] - J.kneeR[0]) - Math.atan2(J0.ankR[1] - J0.kneeR[1], J0.ankR[0] - J0.kneeR[0])) * 30, { back: true }));
    o.push(mPad(v3(fx, hc[1] - 6), v3(fx, hc[1] - 40), 10, -18, 18, { back: true }), mPad(v3(K0[0] + 11, K0[1] - 22), v3(K0[0] + 11, K0[1] - 4), 9, 4, 26, { back: true }));
    o.push(mT(v3(fx + 6, hc[1] - 20), v3(fx + 34, hc[1] - 20), 7, { back: true }), mT(v3(K0[0] + 16, K0[1] - 12), v3(fx + 34, K0[1] - 12), 6, { back: true }));
    var ak = J.ankR, kn = J.kneeR, sd = u2(kn, ak), bw = [-sd[1], sd[0]];
    if (bw[0] > 0) bw = [-bw[0], -bw[1]];
    var R = [ak[0] - sd[0] * 4 + bw[0] * 10, ak[1] - sd[1] * 4 + bw[1] * 10];
    o.push(mDisc(v3(K0[0], K0[1]), 7, 30, { col: MS.steelD, back: true }), mT(v3(K0[0], K0[1], 30), v3(R[0], R[1], 30), 7, { back: true }), mRoll(R, 8, 2, 30, { fg: true }));
    [-24, 24].forEach(function (z) { o.push(mGrip(v3(fx + 4, hc[1] - 72, z), v3(fx + 20, hc[1] - 72, z))); });
    return o;
  };
  /* לחיצת רגליים 45°: מושב נמוך וגב משופע, מזחלת על מסילות באלכסון עם
     משטח לכפות וצלחות, ומסגרת על הרצפה */
  MACH.legpress = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, u = [0.7071, -0.7071], v = [0.7071, 0.7071];
    function mf(J) { var f = s.one ? J.ankR : mMid(J.ankR, J.ankL); return s.low ? [f[0] - v[0] * s.low, f[1] - v[1] * s.low] : f; }   /* רגל אחת: המזחלת הולכת עם הרגל שעובדת; כפות נמוכות: המשטח נשאר במקום */
    var F = mf(J), c = [F[0] + u[0] * 7, F[1] + u[1] * 7];
    var F0 = mf(J0), c0 = [F0[0] + u[0] * 7, F0[1] + u[1] * 7];
    /* משטח הכפות מאונך למסילה, מהעקב ועד מעבר לאצבעות */
    var pa = [c[0] + v[0] * 18, c[1] + v[1] * 18], pb = [c[0] - v[0] * 32, c[1] - v[1] * 32];
    var ca = [pa[0] + u[0] * 20, pa[1] + u[1] * 20], cb = [pb[0] + u[0] * 20, pb[1] + u[1] * 20];
    /* המסילות מתחת למזחלת, במקביל לתנועה */
    var lo = mStat(s, 'lo', function () { return mRange(s, function (J) { var f = mf(J); return f[0]; }); });
    var Rp = [c0[0] + u[0] * 26 + v[0] * 22, c0[1] + u[1] * 26 + v[1] * 22];
    var ra = [Rp[0] - u[0] * 70, Rp[1] - u[1] * 70], rb = [Rp[0] + u[0] * 120, Rp[1] + u[1] * 120];
    o = o.concat(mBase(hc[0] - 70, rb[0] + 16, 44, { back: true }));
    [-42, 42].forEach(function (z) {
      o.push(mT(v3(ra[0], ra[1], z), v3(rb[0], rb[1], z), 7, { back: true }), mT(v3(rb[0], rb[1], z), v3(rb[0] + 10, -3, z), 8, { back: true }));
      o.push(mT(v3(ra[0], ra[1], z), v3(ra[0], -3, z), 7, { back: true }), mT(v3(Rp[0] + 20, Rp[1] - 20, z), v3(Rp[0] + 40, -3, z), 7, { back: true }));
    });
    /* המזחלת: משטח, מסגרת מאחוריו וצלחות על הצדדים */
    o.push(mPad(v3(pa[0], pa[1]), v3(pb[0], pb[1]), 6, -36, 36, { col: '#3A3D46', back: true }));
    [-38, 38].forEach(function (z) { o.push(mT(v3(pa[0], pa[1], z), v3(ca[0], ca[1], z), 6, { back: true }), mT(v3(pb[0], pb[1], z), v3(cb[0], cb[1], z), 6, { back: true }), mT(v3(ca[0], ca[1], z), v3(cb[0], cb[1], z), 6, { back: true })); });
    var hn = [c[0] + u[0] * 16 - v[0] * 4, c[1] + u[1] * 16 - v[1] * 4];
    [-1, 1].forEach(function (sg) { o.push(mT(v3(hn[0], hn[1], sg * 38), v3(hn[0], hn[1], sg * 62), 5, { col: MS.rod, back: true }), mDisc(v3(hn[0], hn[1]), 22, sg * 50, { back: true }), mDisc(v3(hn[0], hn[1]), 22, sg * 56, { back: true })); });
    /* מושב וגב */
    var sc = J0.sc, d = u2(hc, sc), nb = [d[1], -d[0]]; if (nb[0] > 0) nb = [-nb[0], -nb[1]];
    o.push(mPad(v3(hc[0] + nb[0] * 12 + d[0] * 2, hc[1] + nb[1] * 12 + d[1] * 2), v3(hc[0] + nb[0] * 12 + d[0] * 84, hc[1] + nb[1] * 12 + d[1] * 84), 10, -22, 22, { back: true }));
    o.push(mPad(v3(hc[0] - 6, hc[1] + 12), v3(hc[0] + 32, hc[1] + 8), 10, -22, 22, { back: true }));
    o.push(mT(v3(hc[0] + 12, hc[1] + 16), v3(hc[0] + 12, -3), 9, { back: true }));
    var bt = [hc[0] + nb[0] * 18 + d[0] * 70, hc[1] + nb[1] * 18 + d[1] * 70]; o.push(mT(v3(bt[0], bt[1]), v3(bt[0], -3), 8, { back: true }));
    [-30, 30].forEach(function (z) { o.push(mGrip(v3(hc[0] + 4, hc[1] - 2, z), v3(hc[0] + 20, hc[1] - 2, z))); });
    return o;
  };
  /* פולי עליון: מושב, גלילים מעל הירכיים, עמוד גבוה מול המתאמן עם
     גלגלת מעל הראש, כבל ומוט רחב עם קצוות כפופים */
  MACH.pulldown = function (s, J) {
    var J0 = mState(s).J0, o = [], kn = mMid(J0.kneeR, J0.kneeL), hc = J0.hc, top = -392;
    var cx = Math.max(kn[0], hc[0] + 30) + 46;
    var wr = mMid(J.wrR, J.wrL), pul = [hc[0] + 10, top + 12];
    o = o.concat(mBase(hc[0] - 40, cx + 30, 30, { back: true }));
    o.push(mPad(v3(hc[0] - 24, hc[1] + 12), v3(hc[0] + 22, hc[1] + 12), 10, -24, 24, { back: true }), mT(v3(hc[0], hc[1] + 17), v3(hc[0], -3), 9, { back: true }), mT(v3(hc[0], -40), v3(cx, -40), 7, { back: true }));
    var ky = Math.min(J0.kneeR[1], J0.kneeL[1]) - 12;
    o.push(mT(v3(cx, ky), v3(kn[0] - 4, ky), 6, { back: true }));
    [[6, 30], [-30, -6]].forEach(function (zz) { o.push(mRoll([kn[0] - 6, ky], 7, zz[0], zz[1], { fg: true })); });
    var len = dist3(v3(pul[0], pul[1]), wr), l0 = mStat(s, 'l0', function () { return mRange(s, function (J) { return dist3(v3(hc[0] + 10, top + 12), mMid(J.wrR, J.wrL)); }); });
    o = o.concat(mTower(cx + 4, 0, top, (len - l0[0]) * 0.5, { back: true }));
    o.push(mT(v3(cx - 6, top), v3(pul[0] - 6, top), 8, { back: true }), mPul(pul, 8, 0, { back: true }));
    return o.concat(attParts((s.gear && s.gear.att) || 'latbar', v3(pul[0], pul[1], 0), J));
  };
  /* חתירה בכבל בישיבה: ספסל ארוך ונמוך, משטח משופע לכפות, עמוד עם
     גלגלת בגובה הידיים, כבל וידית V */
  MACH.cablerow = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, toe = Math.max(J0.toeR[0], J0.toeL[0]), cx = toe + 56;
    var wr = mMid(J.wrR, J.wrL), py = mStat(s, 'py', function () { return mAvg(s, function (J) { return (J.wrR[1] + J.wrL[1]) / 2; }); }) + 4, pul = [cx - 12, Math.min(-18, py)];
    o.push(mPad(v3(hc[0] - 46, hc[1] + 11), v3(toe - 30, hc[1] + 11), 10, -20, 20, { back: true }));
    o.push(mT(v3(hc[0] - 40, hc[1] + 16), v3(hc[0] - 40, -3), 8, { back: true }), mT(v3(toe - 34, hc[1] + 16), v3(toe - 34, -3), 8, { back: true }), mT(v3(hc[0] - 50, -3), v3(cx + 14, -3), 8, { back: true }));
    o.push(mPad(v3(toe - 4, -2), v3(toe + 6, -46), 6, -26, 26, { col: MS.rub, back: true }), mT(v3(toe + 4, -6), v3(toe + 20, -30), 5, { back: true }));
    var len = dist3(v3(pul[0], pul[1]), wr), l0 = mStat(s, 'l0', function () { return mRange(s, function (J) { return dist3(v3(pul[0], pul[1]), mMid(J.wrR, J.wrL)); }); });
    o = o.concat(mTower(cx + 10, 0, -300, (len - l0[0]) * 0.5, { back: true }));
    o.push(mPul(pul, 7, 0, { back: true }));
    return o.concat(attParts((s.gear && s.gear.att) || 'vbar', v3(pul[0], pul[1], 0), J));
  };
  /* עמוד כבלים כללי: עמוד עם ערימה וגלגלת בגובה העיגון, כבל אל הידית */
  function cableAnchor(s, J) {
    var h = s.hold, w = J.wrR;
    if (s.front) {
      /* תבנית שצוירה מלפנים: הכבל יוצא הצידה (לרוחב), לא קדימה */
      var sg = s.back ? -1 : 1, a1 = J[s.back ? 'ankR' : 'ankL'], w1 = J[s.back ? 'wrR' : 'wrL'];
      if (h === 'anklecable') return v3(a1[0], -6, a1[2] + sg * 90);
      if (h === 'cable') return v3(w1[0], -4, w1[2] + sg * 60);
    }
    if (h === 'facerope') return v3(w[0] + 84, J.head[1], 0);
    if (h === 'anklecable') return s.cable ? v3(s.cable[0], s.cable[1], 0) : v3(J.ankR[0] - 90, -6, 0);
    if (h === 'latbar') return v3(w[0], -330, 0);
    return s.cable ? v3(s.cable[0], s.cable[1], 0) : v3(w[0] + 120, w[1], 0);
  }
  MACH.cable = function (s, J, name) {
    var o = [], h = s.hold, J0 = mState(s).J0;
    if (h === 'xcable' || h === 'hcable') {
      /* קרוס אובר: שני עמודים משני הצדדים */
      var lvl = s.lvl === 'mid' ? J0.sc[1] + 10 : /נמוך|מלמטה/.test(name) ? -22 : /אמצעי/.test(name) ? J0.sc[1] + 10 : h === 'hcable' ? J0.sc[1] - 2 : -268;
      var tx = mStat(s, 'tx', function () { return mAvg(s, function (J) { return J.sc[0]; }); }) - (h === 'hcable' ? 0 : 8);
      [[J.wrR, 1], [J.wrL, -1]].forEach(function (q) {
        var z = q[1] * (h === 'hcable' ? 150 : 140), pz = z - q[1] * 12;
        o = o.concat(mTowerZ(tx, z, -330, 18, { back: true }));
        o.push(mBox(tx - 7, tx + 7, lvl - 8, lvl + 8, pz - 4, pz + 4, MS.steelD, { back: true }), mPul(v3(tx, lvl), 6, pz, { back: true }));
        var Jq = Object.create(J); Jq.__one = q[0]; o = o.concat(attParts('dhandle', v3(tx, lvl, pz), Jq));
      });
      o.push(mT(v3(tx, -330, -140), v3(tx, -330, 140), 8, { back: true }));
      return o;
    }
    var A1 = s.front && !s.back ? 'L' : 'R', an = h === 'sidecable' ? null : cableAnchor(s, J), from = h === 'anklecable' ? J['ank' + A1] : s.front && h === 'cable' ? J['wr' + A1] : mMid(J.wrR, J.wrL);
    if (h === 'sidecable') { var sg = s.back ? -1 : 1; an = v3(J.wrR[0], J.wrR[1], J.wrR[2] + sg * 130); }
    var an0 = h === 'sidecable' ? an : cableAnchor(s, J0);
    /* עיגון כמעט מעל הידיים (פשיטת מרפק) — העמוד עומד מול המתאמן ולא בתוכו */
    if (!s.front && h !== 'sidecable' && h !== 'anklecable' && Math.abs(an0[0] - J0.sc[0]) < 34) { an0 = v3(J0.sc[0] + (an0[0] < J0.sc[0] - 2 ? -34 : 34), an0[1], an0[2]); an = an0; }
    var hd = [an0[0] - from[0], an0[2] - from[2]], hl = Math.hypot(hd[0], hd[1]) || 1; hd = [hd[0] / hl, hd[1] / hl];
    var tw = [an0[0] + hd[0] * 16, an0[2] + hd[1] * 16];
    var len = dist3(an0, from), l0 = mStat(s, 'l0', function () { return mRange(s, function (J) { var f = h === 'anklecable' ? J['ank' + A1] : s.front && h === 'cable' ? J['wr' + A1] : mMid(J.wrR, J.wrL); return dist3(an0, f); }); });
    var lift = (len - l0[0]) * 0.5;
    o = o.concat(Math.abs(hd[1]) > 0.8 ? mTowerZ(tw[0], tw[1], -330, lift, { back: true }) : mTower(tw[0] + hd[0] * 4, tw[1], -330, lift, { back: true }));
    o.push(mBox(an0[0] + hd[0] * 4 - 6, an0[0] + hd[0] * 4 + 6, an0[1] - 9, an0[1] + 9, an0[2] + hd[1] * 4 - 5, an0[2] + hd[1] * 4 + 5, MS.steelD, { back: true }));
    o.push(mPul(v3(an0[0], an0[1]), 6, an0[2], { back: true }));
    var att = (s.gear && s.gear.att) || 'dhandle';
    if (h === 'anklecable') return o.concat(ankleStrap(J, A1, an0));
    if (s.front && h === 'cable') { var J1 = Object.create(J); J1.__one = J['wr' + A1]; return o.concat(attParts('dhandle', an0, J1)); }
    /* יד אחת: הידית ביד הקרובה בלבד */
    if (att === 'dhandle' && /יד אחת|יד יד/.test(name)) { var J2 = Object.create(J); J2.__one = J.wrR; return o.concat(attParts('dhandle', an0, J2)); }
    if (att === 'dhandle') { var J3 = Object.create(J); J3.__one = mMid(J.wrR, J.wrL); return o.concat(attParts('dhandle', an0, J3)); }
    return o.concat(attParts(att, an0, J));
  };
  /* בק אקסטנשן 45°: קורה משופעת, שתי כריות לירכיים, משטח לכפות וגליל
     מאחורי העקבים */
  MACH.hyper = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, kn = J0.kneeR, ak = J0.ankR, toe = J0.toeR;
    var td = u2(hc, kn), fn = [td[1], -td[0]]; if (fn[0] < 0) fn = [-fn[0], -fn[1]];
    var p0 = [hc[0] + td[0] * 12 + fn[0] * 12, hc[1] + td[1] * 12 + fn[1] * 12], p1 = [hc[0] + td[0] * 44 + fn[0] * 12, hc[1] + td[1] * 44 + fn[1] * 12];
    [[4, 24], [-24, -4]].forEach(function (zz) { o.push(mPad(v3(p0[0], p0[1]), v3(p1[0], p1[1]), 10, zz[0], zz[1], { back: true })); });
    var fp = [toe[0] + 4, toe[1] + 4], bm0 = [ak[0] - 30, -4];
    o.push(mT(v3(bm0[0], -4), v3(p1[0] + fn[0] * 8, p1[1] + fn[1] * 8), 9, { back: true }), mT(v3(p0[0] + fn[0] * 10 + 10, p0[1] + 12), v3(p0[0] + fn[0] * 10 + 30, -3), 8, { back: true }));
    o = o.concat(mBase(bm0[0] - 10, p0[0] + 44, 26, { back: true }));
    o.push(mPad(v3(ak[0] - 14, toe[1] + 6), v3(toe[0] + 8, toe[1] + 2), 5, -24, 24, { col: MS.rub, back: true }));
    var hb = [ak[0] - 8, ak[1] - 8];
    o.push(mRoll(hb, 6.5, -20, 20, { back: true }), mT(v3(hb[0], hb[1], 22), v3(bm0[0] + 18, -6, 22), 5, { back: true }));
    [-28, 28].forEach(function (z) { o.push(mGrip(v3(p0[0] + 18, p0[1] - 10, z), v3(p0[0] + 22, p0[1] + 6, z))); });
    return o;
  };
  /* מקרבים / מרחיקים: מושב, גב משופע, כריות בצד הברכיים (מבחוץ במרחיקים,
     מבפנים במקרבים) ומשענות לכפות */
  MACH.hipmach = function (s, J, name) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, add = /מקרבים/.test(name), seatY = hc[1] + 12;
    o = o.concat(mBase(hc[0] - 60, hc[0] + 80, 30, { back: true }));
    o.push(mPad(v3(hc[0] - 26, seatY), v3(hc[0] + 30, seatY), 10, -26, 26, { back: true }), mT(v3(hc[0], seatY + 5), v3(hc[0], -3), 10, { back: true }));
    o.push(mPad(v3(hc[0] - 22, seatY - 8), v3(hc[0] - 44, seatY - 100), 10, -24, 24, { back: true }));
    o = o.concat(mTower(hc[0] - 74, 0, -240, Math.abs(J.kneeR[2] - J0.kneeR[2]) * 1.4, { back: true }));
    [J.kneeR, J.kneeL].forEach(function (k, i) {
      var sg = k[2] >= 0 ? 1 : -1, z = add ? k[2] - sg * 11 : k[2] + sg * 11, a = J.ankR && (i ? J.ankL : J.ankR);
      o.push(mPad(v3(k[0] - 26, k[1] - 2), v3(k[0] + 6, k[1] - 2), 24, z - 4, z + 4, { fg: true }));
      o.push(mT(v3(k[0] - 10, k[1] + 8, z), v3(hc[0] + 18, seatY + 10, z * 0.4), 6, { back: true }));
      o.push(mT(v3(a[0] + 2, a[1] - 2, a[2] + sg * 6), v3(a[0] + 2, a[1] - 2, a[2] - sg * 12), 5, { back: true }));
    });
    return o;
  };
  /* מכונת לחיצה בישיבה (חזה / כתפיים): מושב, גב זקוף, עמוד מאחור וזרועות
     מנוף שמסתיימות בידיות שבידיים */
  MACH.pressmach = function (s, J, name) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, sc = J0.sc, seatY = hc[1] + 12, chest = s.alt === 'chestpress' || /חזה/.test(name);
    o = o.concat(mBase(hc[0] - 80, hc[0] + 60, 30, { back: true }));
    o.push(mPad(v3(hc[0] - 26, seatY), v3(hc[0] + 30, seatY), 10, -24, 24, { back: true }), mT(v3(hc[0], seatY + 5), v3(hc[0], -3), 10, { back: true }));
    var bk = mSeatBack(J0, o, 20, 84);
    var px = bk[1][0] - 14, py = chest ? sc[1] - 64 : sc[1] + 4;
    var hl = mStat(s, 'hl', function () { return mRange(s, function (J) { return chest ? J.wrR[0] : -J.wrR[1]; }); });
    o = o.concat(mTower(px - 34, 0, -290, ((chest ? J.wrR[0] : -J.wrR[1]) - hl[0]) * 0.5, { back: true }));
    o.push(mT(v3(px - 30, py, 0), v3(px, py, 0), 8, { back: true }));
    /* ביד אחת הידית השנייה נשארת במקומה */
    var rl = s.restL ? v3(J0.shL[0] + s.restL[0], J0.shL[1] + s.restL[1], J0.shL[2] - s.restL[2]) : J.wrL;
    [J.wrR, rl].forEach(function (w) {
      var z = w[2] + (w[2] >= 0 ? 10 : -10);
      o.push(mDisc(v3(px, py), 6, z, { col: MS.steelD, back: true }), mT(v3(px, py, z), v3(w[0], w[1] - (chest ? 12 : 0), z), 7, { back: true }));
      o.push(chest ? mGrip(v3(w[0], w[1] - 11, w[2]), v3(w[0], w[1] + 9, w[2]), { fg: true }) : mGrip(v3(w[0] - 9, w[1], w[2]), v3(w[0] + 9, w[1], w[2]), { fg: true }));
    });
    return o;
  };
  /* פק-דק: מושב, גב, מסגרת מאחור, זרועות מציר מעל הכתפיים וידיות אנכיות */
  MACH.pecdeck = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, sc = J0.sc, seatY = hc[1] + 12;
    o = o.concat(mBase(hc[0] - 80, hc[0] + 50, 30, { back: true }));
    o.push(mPad(v3(hc[0] - 26, seatY), v3(hc[0] + 28, seatY), 10, -24, 24, { back: true }), mT(v3(hc[0], seatY + 5), v3(hc[0], -3), 10, { back: true }));
    var bk = mSeatBack(J0, o, 18, 84), py = sc[1] - 46;
    o = o.concat(mTower(bk[1][0] - 40, 0, -300, 10, { back: true }));
    o.push(mT(v3(bk[1][0] - 30, py), v3(sc[0] - 4, py), 8, { back: true }));
    [J.wrR, J.wrL].forEach(function (w) {
      o.push(mT(v3(sc[0] - 4, py, 0), v3(w[0], py, w[2]), 6, { back: true }), mT(v3(w[0], py, w[2]), v3(w[0], w[1] - 12, w[2]), 6, { back: true }), mGrip(v3(w[0], w[1] - 12, w[2]), v3(w[0], w[1] + 10, w[2]), { fg: true }));
    });
    return o;
  };
  /* הק סקוואט: מסילות משופעות מאחור, כרית גב וכריות כתף שנוסעות עם הגוף,
     ומשטח משופע לכפות */
  MACH.hack = function (s, J) {
    var J0 = mState(s).J0, o = [], top = -300;
    var bx = mStat(s, 'bx', function () { return mRange(s, function (J) { return J.hc[0]; })[0]; }) - 22;
    o = o.concat(mBase(bx - 50, J0.toeR[0] + 40, 40, { back: true }));
    [-34, 34].forEach(function (z) { o.push(mT(v3(bx + 8, -6, z), v3(bx - 22, top, z), 7, { back: true }), mT(v3(bx - 22, top, z), v3(bx - 60, -3, z), 7, { back: true })); });
    var hc = J.hc, sc = J.sc, d = u2(hc, sc);
    o.push(mPad(v3(hc[0] - 22 + d[0] * 2, hc[1] + d[1] * 2), v3(sc[0] - 20, sc[1] + 10), 10, -20, 20, { back: true }));
    [[8, 30], [-30, -8]].forEach(function (zz) { o.push(mPad(v3(sc[0] - 14, sc[1] - 8), v3(sc[0] + 12, sc[1] - 8), 9, zz[0], zz[1], { fg: true })); });
    [-34, 34].forEach(function (z) { o.push(mGrip(v3(sc[0] + 12, sc[1] - 4, z), v3(sc[0] + 12, sc[1] + 14, z), { fg: true })); });
    var ak = J0.ankR, tz = J0.toeR;
    o.push(mPad(v3(ak[0] - 22, 2 - 14), v3(tz[0] + 20, 2 - 22), 6, -40, 40, { col: MS.rub, back: true }));
    return o;
  };
  /* מתח בסיוע: מסגרת גבוהה עם ידיות, ומשטח מתחת לכפות שמחובר לערימה */
  MACH.assist = function (s, J) {
    var J0 = mState(s).J0, o = [], top = Math.min(J0.wrR[1], J0.wrL[1]) - 16;
    o = o.concat(mBase(-60, 60, 50, { back: true }));
    [-50, 50].forEach(function (z) { o.push(mT(v3(-30, -3, z), v3(-30, top - 20, z), 8, { back: true })); });
    o.push(mT(v3(-30, top - 20, -50), v3(-30, top - 20, 50), 8, { back: true }));
    [J.wrR, J.wrL].forEach(function (w) { var sg = w[2] >= 0 ? 1 : -1; o.push(mT(v3(-30, top, sg * 50), v3(w[0], top, w[2]), 6, { back: true }), mGrip(v3(w[0], top, w[2] - 8 * sg), v3(w[0], top, w[2] + 8 * sg), { fg: true })); });
    var a = mMid(J.ankR, J.ankL), lo = mStat(s, 'lo', function () { return mRange(s, function (J) { return -(J.ankR[1] + J.ankL[1]) / 2; }); });
    o.push(mPad(v3(a[0] - 18, a[1] + 6), v3(a[0] + 18, a[1] + 6), 6, -22, 22, { col: MS.rub, back: true }), mT(v3(a[0] - 18, a[1] + 8), v3(-60, -40), 6, { back: true }));
    o = o.concat(mTower(-74, 0, top - 20, (-(a[1]) - lo[0]) * 0.8, { back: true }));
    return o;
  };
  /* הליכון: משטח עם חגורה, עמודים, ידיות ומסך */
  MACH.tread = function (s, J) {
    var o = [], cx = 110;
    o.push(mBox(-110, cx, -12, -2, -32, 32, '#2A2C33', { back: true }), mBox(-110, cx, -13, -11, -26, 26, '#16171B', { back: true }));
    [-34, 34].forEach(function (z) { o.push(mT(v3(cx - 6, -10, z), v3(cx + 6, -150, z), 8, { back: true }), mT(v3(cx + 4, -112, z), v3(20, -112, z), 6, { back: true })); });
    o.push(mPad(v3(cx - 4, -160), v3(cx + 18, -152), 9, -30, 30, { col: '#2A2C33', back: true }));
    return o;
  };
  /* אופני כושר: שלדה, מושב מתחת לאגן, כידון ליד הידיים וגלגל תנופה */
  MACH.bike = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, pc = (s.mprops || s.props || []).filter(function (p) { return p.k === 'bike'; })[0], c = pc ? pc.c : [hc[0] + 30, -40];
    var wr = mMid(J0.wrR, J0.wrL);
    o.push(mT(v3(hc[0] - 50, -3, -30), v3(hc[0] - 50, -3, 30), 7, { back: true }), mT(v3(wr[0] + 20, -3, -30), v3(wr[0] + 20, -3, 30), 7, { back: true }), mT(v3(hc[0] - 50, -3), v3(wr[0] + 20, -3), 8, { back: true }));
    o.push(mPad(v3(hc[0] - 14, hc[1] + 9), v3(hc[0] + 12, hc[1] + 9), 8, -10, 10, { back: true }), mT(v3(hc[0] - 4, hc[1] + 13), v3(c[0], c[1]), 9, { back: true }));
    o.push(mT(v3(c[0], c[1]), v3(wr[0] + 6, wr[1] + 8), 9, { back: true }), mT(v3(wr[0] + 6, wr[1] + 8), v3(wr[0] + 20, -3), 8, { back: true }));
    o.push(mT(v3(wr[0] - 6, wr[1] + 2, -24), v3(wr[0] - 6, wr[1] + 2, 24), 5, { back: true }));
    o.push(mDisc(v3(wr[0] + 8, -30), 22, 0, { back: true, col: '#2A2C33' }), mDisc(v3(c[0], c[1]), 9, 10, { back: true, col: MS.steelD }));
    return o;
  };
  /* מכונת חתירה: מסילה, מושב נע, משטח לכפות, בית גלגל התנופה וידית */
  MACH.rower = function (s, J) {
    var J0 = mState(s).J0, o = [], toe = Math.max(J0.toeR[0], J0.toeL[0]);
    o.push(mT(v3(-90, -18), v3(toe + 30, -18), 8, { back: true }), mT(v3(-90, -18), v3(-90, -3), 7, { back: true }), mT(v3(toe + 20, -18), v3(toe + 34, -3), 7, { back: true }));
    o.push(mPad(v3(J.hc[0] - 12, -26), v3(J.hc[0] + 12, -26), 7, -14, 14, { back: true }));
    o.push(mPad(v3(toe - 6, -16), v3(toe + 4, -46), 5, -24, 24, { col: MS.rub, back: true }));
    o.push(mDisc(v3(toe + 34, -40), 26, 0, { back: true, col: '#2A2C33' }));
    var wr = mMid(J.wrR, J.wrL); o.push(mCab(v3(toe + 34, -40), v3(wr[0], wr[1]), { col: '#6E727C' }), mT(v3(wr[0], wr[1], -16), v3(wr[0], wr[1], 16), 5, { col: MS.rub, fg: true }));
    return o;
  };

  /* הק סקוואט הפוך: אותן מסילות, אבל לפני המתאמן — החזה על הכרית */
  MACH.hackrev = function (s, J) {
    var J0 = mState(s).J0, o = [], sc = J.sc, hc = J.hc, d = u2(hc, sc), n = [-d[1], d[0]], bx = J0.toeR[0] + 26, top = -290;
    if (n[0] < 0) n = [-n[0], -n[1]];
    o = o.concat(mBase(-70, bx + 74, 40, { back: true }));
    [-36, 36].forEach(function (z) { o.push(mT(v3(bx - 14, -6, z), v3(bx + 24, top, z), 7, { back: true }), mT(v3(bx + 24, top, z), v3(bx + 68, -3, z), 7, { back: true })); });
    var a = [hc[0] + n[0] * 25 + d[0] * 12, hc[1] + n[1] * 25 + d[1] * 12], b = [sc[0] + n[0] * 25 + d[0] * 4, sc[1] + n[1] * 25 + d[1] * 4];
    var my = (a[1] + b[1]) / 2; o.push(mT(v3((a[0] + b[0]) / 2, my), v3(bx - 14 - (my + 6) * 38 / 284, my), 8, { back: true }));
    o.push(mPad(v3(a[0], a[1]), v3(b[0], b[1]), 10, -20, 20, { back: true }));
    [[8, 30], [-30, -8]].forEach(function (zz) { o.push(mPad(v3(sc[0] - 14, sc[1] - 8), v3(sc[0] + 14, sc[1] - 6), 9, zz[0], zz[1], { fg: true })); });
    [-26, 26].forEach(function (z) { o.push(mT(v3(sc[0] + 14, sc[1] - 7, z), v3(b[0] + 6, b[1] - 6, z), 5, { back: true }), mGrip(v3(J.wrR[0], J.wrR[1] - 8, z), v3(J.wrR[0], J.wrR[1] + 8, z), { fg: true })); });
    o.push(mPad(v3(J0.ankR[0] - 24, -20), v3(J0.toeR[0] + 16, -4), 6, -40, 40, { col: MS.rub, back: true }));
    return o;
  };
  /* בעיטה לאחור במכונה: כרית לחזה, ידיות, וזרוע מציר בגובה האגן עד גליל מאחורי הקרסול */
  MACH.kickm = function (s, J) {
    var J0 = mState(s).J0, o = [], B = { back: true }, x = 96, h = J0.hipR, a = J.ankR, k = J.kneeR, d = u2(k, a), e = [a[0] - d[0] * 8 - d[1] * 11, a[1] - d[1] * 8 + d[0] * 11], z = 32;
    o = o.concat(mBase(-52, x + 26, 28, B)); o = o.concat(mTower(x + 6, 0, -240, Math.max(0, (J0.ankR[0] - a[0]) * 0.3), { back: true }));
    o.push(mPad(v3(J0.sc[0] + 22, J0.sc[1] + 14), v3(J0.sc[0] + 14, J0.sc[1] + 52), 9, -18, 18, { col: '#4A4D58', back: true }), mT(v3(J0.sc[0] + 24, J0.sc[1] + 34), v3(x - 6, J0.sc[1] + 34), 7, B));
    [-24, 24].forEach(function (q) { o.push(mT(v3(x - 6, -168, q), v3(58, -168, q), 5, B), mGrip(v3(58, -176, q), v3(58, -158, q), { fg: q > 0, back: q < 0 })); });
    o.push(mT(v3(x - 6, h[1] + 4, z), v3(h[0], h[1] + 4, z), 7, B), mDisc(v3(h[0], h[1] + 4), 8, z, { back: true, col: MS.steelD }), mT(v3(h[0], h[1] + 4, z), v3(e[0], e[1], z), 7, B), mRoll(e, 7, 4, z, { fg: true })); return o; };
  /* GHR: כרית עגולה מתחת לירכיים, משטח לכפות וגלילים שנועלים את הקרסול */
  MACH.ghr = function (s, J) {
    var o = [], B = { back: true }; o = o.concat(mBase(-96, 70, 28, B));
    o.push(mT(v3(-70, -4), v3(-70, -112), 8, B), mT(v3(22, -4), v3(22, -70), 8, B), mT(v3(-70, -52), v3(22, -52), 7, B), mRoll([15, -72], 13, -24, 24, B), mPad(v3(-30, -78), v3(-4, -78), 7, -18, 18, B), mT(v3(-16, -74), v3(-16, -52), 6, B));
    o.push(mPad(v3(-80, -112), v3(-80, -62), 5, -20, 20, { col: MS.rub, back: true }), mRoll([-52, -101], 7, -24, 24, { fg: true }), mRoll([-50, -78], 7, -24, 24, B)); return o; };
  /* היפ ת׳רסט במכונה: כרית גב, משטח לכפות, וזרוע מציר ליד הכתפיים עם כרית על האגן */
  MACH.thrust = function (s, J) {
    var J0 = mState(s).J0, o = [], B = { back: true }, h = J.hc, P0 = [-64, -78], c = [h[0] + 3, h[1] - 18]; o = o.concat(mBase(-122, 104, 38, B));
    o.push(mPad(v3(-120, -42), v3(-58, -42), 9, -24, 24, B), mT(v3(-104, -38), v3(-104, -3), 8, B), mT(v3(-70, -38), v3(-70, -3), 8, B), mPad(v3(48, 7), v3(98, 7), 5, -34, 34, { col: MS.rub, back: true }));
    [-36, 36].forEach(function (z) { o.push(mT(v3(P0[0], -3, z), v3(P0[0], P0[1], z), 8, B), mDisc(v3(P0[0], P0[1]), 7, z, { back: true, col: MS.steelD }), mT(v3(P0[0], P0[1], z), v3(c[0], c[1], z), 7, { back: z < 0, fg: z > 0 })); });
    o.push(mRoll(c, 9, -26, 26, { fg: true })); return o.concat(mPlates(v3((P0[0] + c[0] * 3) / 4, (P0[1] + c[1] * 3) / 4), 44, 17, { back: true })); };
  /* הליכון בשיפוע: המסילה מורמת מלפנים, הידיות והמסך אופקיים */
  MACH.treadinc = function (s, J) {
    var o = [], B = { back: true }, k = 0.17, y = function (x) { return -30 - k * x; };
    o.push(mPad(v3(-108, y(-108) + 5), v3(108, y(108) + 5), 10, -32, 32, { col: '#2A2C33', back: true }), mPad(v3(-108, y(-108) + 1), v3(108, y(108) + 1), 3, -26, 26, { col: '#16171B', back: true }));
    [-34, 34].forEach(function (z) { o.push(mT(v3(-100, y(-100) + 8, z), v3(-100, -2, z), 6, B), mT(v3(-104, -3, z), v3(118, -3, z), 7, B), mT(v3(92, y(92) + 8, z), v3(104, -3, z), 7, B), mT(v3(104, -3, z), v3(114, -196, z), 8, B), mT(v3(112, -158, z), v3(34, -154, z), 6, B)); });
    o.push(mPad(v3(104, -206), v3(126, -198), 9, -30, 30, { col: '#2A2C33', back: true })); return o; };
  /* אליפטיקל: גלגל אחורי, זרוע דוושה לכל רגל, ומוט נע לכל יד על ציר בעמוד הקדמי */
  MACH.ellip = function (s, J) {
    var o = [], B = { back: true }, w = [-96, -44], px = 78, py = -98;
    o = o.concat(mBase(-118, 104, 26, B)); o.push(mDisc(v3(w[0], w[1]), 34, 0, { back: true, col: '#2A2C33' }), mT(v3(w[0], w[1]), v3(w[0], -4), 9, B), mT(v3(92, -4), v3(px, -190), 9, B), mPad(v3(px - 12, -206), v3(px + 10, -190), 9, -20, 20, { col: '#2A2C33', back: true }), mT(v3(px - 2, -160, -16), v3(px - 2, -160, 16), 6, B));
    [['R', 1], ['L', -1]].forEach(function (q) { var a = J['ank' + q[0]], h = J['wr' + q[0]], z = q[1] * 17, f = { back: q[1] < 0, fg: false }; if (q[1] > 0) f.back = true;
      var d = u2([px, py], [h[0], h[1]]), e = [px - d[0] * 62, py - d[1] * 62], cr = [w[0] + (a[0] + 6) * 0.6, w[1] + (a[1] + 30) * 1.6];
      o.push(mT(v3(cr[0], cr[1], z), v3(a[0] + 6, a[1] + 8, z), 7, f), mT(v3(a[0] + 6, a[1] + 8, z), v3(e[0], e[1], z), 6, f), mPad(v3(a[0] - 12, a[1] + 4), v3(a[0] + 28, a[1] + 4), 5, z - 9, z + 9, { col: '#3A3D46', back: true }));
      o.push(mT(v3(e[0], e[1], z + q[1] * 5), v3(px, py, z + q[1] * 5), 6, f), mT(v3(px, py, z + q[1] * 5), v3(h[0], h[1], h[2]), 5, f), mGrip(v3(h[0] - d[0] * 8, h[1] - d[1] * 8, h[2]), v3(h[0] + d[0] * 10, h[1] + d[1] * 10, h[2]), { fg: q[1] > 0, back: q[1] < 0 })); });
    return o; };
  /* מכונת מדרגות: מדרגות נעות, גוף צד, מעקה ומסך */
  MACH.stepper = function (s, J) {
    var o = [], B = { back: true }; o = o.concat(mBase(-74, 112, 36, B)); o = o.concat(treads(-62, 80));
    o.push(mBox(78, 108, -150, -2, -34, 34, '#2A2C33', B), mT(v3(100, -150), v3(106, -232), 8, B), mPad(v3(94, -244), v3(116, -234), 9, -26, 26, { col: '#2A2C33', back: true }));
    [-38, 38].forEach(function (z) { o.push(mT(v3(-58, -2, z), v3(84, -126, z), 7, B), mT(v3(100, -186, z), v3(18, -182, z), 6, B), mT(v3(18, -182, z), v3(10, -62, z), 6, B)); }); return o; };
  /* אסולט: מאוורר גדול מלפנים, וידית נעה לכל יד */
  MACH.airbike = function (s, J) {
    var J0 = mState(s).J0, o = [], B = { back: true }, hc = J0.hc, c = [52, -50], f = [118, -48];
    o = o.concat(mBase(hc[0] - 46, f[0] + 34, 28, B));
    o.push(mPad(v3(hc[0] - 16, hc[1] + 9), v3(hc[0] + 14, hc[1] + 9), 8, -11, 11, B), mT(v3(hc[0] - 4, hc[1] + 13), v3(hc[0] + 8, -4), 9, B), mT(v3(c[0] - 40, c[1] + 26), v3(f[0], f[1]), 9, B), mT(v3(c[0], c[1]), v3(c[0], -4), 8, B));
    o.push(mDisc(v3(f[0], f[1]), 44, 0, { back: true, col: '#23252B' })); for (var i = 0; i < 6; i++) { var a = (PH * 2 + i / 6) * Math.PI * 2; o.push(mT(v3(f[0], f[1]), v3(f[0] + 38 * Math.cos(a), f[1] + 38 * Math.sin(a)), 4, { back: true, col: MS.steelD })); }
    o.push(mT(v3(f[0], f[1] - 40), v3(f[0] - 10, -176), 7, B), mPad(v3(f[0] - 20, -190), v3(f[0], -178), 8, -14, 14, { col: '#2A2C33', back: true }));
    ['R', 'L'].forEach(function (q) { var h = J['wr' + q], z = q === 'R' ? 20 : -20, k = q === 'R' ? { back: true } : B; o.push(mT(v3(84, -66, z), v3(h[0], h[1], h[2]), 6, k), mGrip(v3(h[0] - 2, h[1] + 7, h[2]), v3(h[0] + 2, h[1] - 9, h[2]), { fg: q === 'R', back: q === 'L' }), mT(v3(c[0], c[1], z * 0.4), v3(J['ank' + q][0] + 8, J['ank' + q][1] + 5, z * 0.7), 5, B), mPad(v3(J['ank' + q][0] - 2, J['ank' + q][1] + 5), v3(J['ank' + q][0] + 18, J['ank' + q][1] + 6), 4, z - 6, z + 6, B)); });
    o.push(mDisc(v3(c[0], c[1]), 10, 8, { back: true, col: MS.steelD })); return o; };
  /* סקי-ארג: עמוד גבוה, בית מאוורר למעלה, ושני חבלים אל הידיות */
  MACH.skierg = function (s, J) {
    var o = [], B = { back: true }, x = 104, top = -300; o = o.concat(mBase(-20, x + 30, 30, B));
    o.push(mT(v3(x, -4), v3(x, top, 0), 12, B), mDisc(v3(x - 2, top + 34), 26, 0, { back: true, col: '#2A2C33' }), mT(v3(x, top), v3(x - 34, top - 4), 8, B), mPad(v3(x - 12, -190), v3(x - 6, -166), 8, -12, 12, { col: '#2A2C33', back: true }));
    [['R', 14], ['L', -14]].forEach(function (q) { var h = J['wr' + q[0]], a = v3(x - 34, top + 2, q[1]); o.push(mPul(v3(x - 34, top + 2), 6, q[1], B), mCab(a, h, { w: 2.4, fg: q[1] > 0, back: q[1] < 0 }), mGrip(v3(h[0] - 7, h[1], h[2]), v3(h[0] + 7, h[1], h[2]), { fg: q[1] > 0, back: q[1] < 0 })); }); return o; };
  /* חתירה במכונה: מושב נמוך, משטח לכפות, וזרועות מנוף מציר גבוה מקדימה
     עד הידיות שבידיים */
  MACH.rowmach = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, toe = Math.max(J0.toeR[0], J0.toeL[0]), px = toe + 34, py = J0.sc[1] - 30;
    o = o.concat(mBase(hc[0] - 40, toe + 60, 28, { back: true }));
    o.push(mPad(v3(hc[0] - 24, hc[1] + 11), v3(hc[0] + 26, hc[1] + 11), 10, -22, 22, { back: true }), mT(v3(hc[0], hc[1] + 16), v3(hc[0], -3), 9, { back: true }));
    o.push(mPad(v3(toe - 4, -2), v3(toe + 6, -46), 6, -26, 26, { col: MS.rub, back: true }));
    var hl = mStat(s, 'hl', function () { return mRange(s, function (J) { return -J.wrR[0]; }); });
    o = o.concat(mTower(px + 30, 0, -280, (-J.wrR[0] - hl[0]) * 0.5, { back: true }));
    o.push(mT(v3(px + 18, py), v3(px, py), 8, { back: true }));
    [J.wrR, J.wrL].forEach(function (w) { var z = w[2] + (w[2] >= 0 ? 10 : -10);
      o.push(mDisc(v3(px, py), 6, z, { col: MS.steelD, back: true }), mT(v3(px, py, z), v3(w[0] + 2, w[1] - 10, z), 7, { back: true }), mGrip(v3(w[0], w[1] - 11, w[2]), v3(w[0], w[1] + 9, w[2]), { fg: true })); });
    return o;
  };
  /* כפיפה בסקוט: מושב, כרית משופעת מתחת לזרועות העליונות, ובמכונה — זרוע
     מנוף מהמרפק עד הידית */
  MACH.preacher = function (s, J) {
    var J0 = mState(s).J0, o = [], hc = J0.hc, S0 = J0.shR, E0 = J0.elbR, d = u2(S0, E0), n = [-d[1], d[0]];
    if (n[1] < 0) n = [-n[0], -n[1]];
    var a = [S0[0] + d[0] * 12 + n[0] * 15, S0[1] + d[1] * 12 + n[1] * 15], b = [E0[0] + d[0] * 8 + n[0] * 15, E0[1] + d[1] * 8 + n[1] * 15];
    o.push(mPad(v3(a[0], a[1]), v3(b[0], b[1]), 10, -24, 24, { back: true }));
    var mc = mMid(v3(a[0], a[1]), v3(b[0], b[1]));
    o.push(mT(v3(mc[0] + 6, mc[1] + 8), v3(mc[0] + 10, -3), 9, { back: true }), mT(v3(hc[0] - 30, -3), v3(mc[0] + 30, -3), 8, { back: true }));
    o.push(mPad(v3(hc[0] - 24, hc[1] + 11), v3(hc[0] + 22, hc[1] + 11), 10, -20, 20, { back: true }), mT(v3(hc[0], hc[1] + 16), v3(hc[0], -3), 9, { back: true }));
    if (s.mach === 'preacherm') {
      var w = J.wrR, e0 = J0.elbR;
      /* הזרוע של המכונה מקבילה לאמה ומעט מתחתיה — קודם היא הוסתרה כולה מאחורי האמה */
      var fw = u2(e0, w), fn = [-fw[1], fw[0]], pv = v3(e0[0] + fn[0] * 11, e0[1] + fn[1] * 11), hd = v3(w[0] + fw[0] * 5, w[1] + fw[1] * 5), el = v3(hd[0] + fn[0] * 11, hd[1] + fn[1] * 11);
      [30, -30].forEach(function (z) { var fz = { col: MS.steel, back: z < 0, fg: z > 0 }; o.push(mDisc(v3(pv[0], pv[1]), 7, z, { col: MS.steelD, back: z < 0, fg: z > 0 }), mT(v3(pv[0], pv[1], z), v3(el[0], el[1], z), 6, fz), mT(v3(el[0], el[1], z), v3(hd[0], hd[1], z), 6, fz)); });
      o.push(mGrip(v3(hd[0], hd[1], 30), v3(hd[0], hd[1], -30), { fg: true }));
      var a0 = mStat(s, 'a0', function () { return mRange(s, function (J) { return Math.atan2(J.wrR[1] - J.elbR[1], J.wrR[0] - J.elbR[0]); }); });
      o = o.concat(mTower(mc[0] + 112, 0, -220, Math.abs(Math.atan2(w[1] - e0[1], w[0] - e0[0]) - a0[1]) * 26, { back: true }));
    }
    return o;
  };
  MACH.preacherm = MACH.preacher;
  /* ---------- מוטות, ידיות וחבלים (דצמבר 2026) ----------
     אראל: "תוסיף חבל, ידיות, מוטות, מוט איזי, מוט W, מוט רגיל, מוט דדליפט
     גדול, מוט דדליפט קטן". עד עכשיו כל מוט היה אותו קו קצר עם צלחת, ובכבל
     — קו אל היד. כאן כל ציוד בנוי בתלת-ממד כמו המכונות, ולכן נכון מכל זווית:
     מוט אולימפי (2.2 מ׳, צלחות גומי 45 ס״מ), מוט קצר עם צלחות קבועות, מוט
     EZ גלי, מוט W עם כיפופים עמוקים, מוט משושה, ובכבל — חבל עם קצוות, ידית D,
     מוט ישר, מוט EZ ו-W לכבל, ידית V, מוט רחב עם קצוות כפופים ורצועת קרסול. */
  var GC = { shaft: '#B7BBC3', sleeve: '#D6DAE0', knurl: '#8D919A', rope: '#3B3D46', ropeL: '#565A64', rub: '#24252B' };
  function barOf(c, name, s) {
    var h = s.hold;
    if (!/^(plate|back|fbarback|fbarlow|fbarshort|hipbar|front)$/.test(h || '')) return '';
    if (c.e !== 'bar' && !(c.e === 'db' && false)) return '';
    if (/משושה|טראפ|hex/i.test(name)) return 'hex';
    if (/(^|[^A-Za-z])W([^A-Za-z]|$)|דאבליו/.test(name)) return 'w';
    if (/EZ|איזי/.test(name)) return 'ez';
    if (/מוט קצר|מוט קבוע/.test(name) || h === 'fbarshort') return 'short';
    return 'oly';
  }
  function attOf(c, name, s) {
    var h = s.hold, p = c.p;
    if (h === 'anklecable') return 'ankle';
    if (h === 'xcable' || h === 'hcable' || h === 'sidecable') return 'dhandle';
    if (/חבל/.test(name) || h === 'facerope') return 'rope';
    if (/(^|[^A-Za-z])W([^A-Za-z]|$)/.test(name)) return 'w';
    if (/EZ|איזי/.test(name)) return 'ez';
    if (/ידית V|משולש|(^|[^A-Za-z])V([^A-Za-z]|$)/.test(name)) return 'vbar';
    if (h === 'latbar') return /נייטרלית/.test(name) ? 'vbar' : 'latbar';
    if (/ידית ישרה|מוט ישר|אחיזה הפוכה|במוט|מוט/.test(name)) return 'straight';
    if (/יד אחת|ידית|יד יד/.test(name)) return 'dhandle';
    if (p === 'seatedrow') return /רחבה/.test(name) ? 'latbar' : 'vbar';
    if (p === 'pulldown') return 'vbar';
    if (p === 'pushdown' || p === 'curl' || p === 'straightpull' || p === 'uprow' || p === 'shrug' || p === 'pullover') return /פטיש/.test(name) ? 'rope' : 'straight';
    if (p === 'crunch' || p === 'ohext' || p === 'hinge' || p === 'facepull') return 'rope';
    return 'dhandle';
  }
  /* מוט לאורך ציר z סביב נקודה C: פיר, צווארונים, שרוולים וצלחות */
  function barParts(kind, C, o, r) {
    var out = [], x = C[0], y = C[1], fg = Object.assign({ fg: true }, o || {});
    function seg(z0, z1, w, col, dy0, dy1) { out.push(mT(v3(x, y + (dy0 || 0), z0), v3(x, y + (dy1 || 0), z1), w, Object.assign({ col: col }, fg))); }
    if (kind === 'hex') return out;
    if (kind === 'oly') {
      seg(-66, 66, 3.2, GC.shaft); [-1, 1].forEach(function (sg) { seg(sg * 66, sg * 71, 6.5, GC.sleeve); seg(sg * 71, sg * 106, 4.4, GC.sleeve); });
      var R = r || 21; [-1, 1].forEach(function (sg) { out.push(mDisc(v3(x, y), R, sg * 76, Object.assign({ col: '#202126' }, fg)), mDisc(v3(x, y), R, sg * 82, Object.assign({ col: '#202126' }, fg)), mDisc(v3(x, y), 6, sg * 88, Object.assign({ col: GC.knurl }, fg))); });
    } else if (kind === 'short') {
      seg(-46, 46, 3.4, GC.shaft); [-1, 1].forEach(function (sg) { out.push(mDisc(v3(x, y), 13, sg * 50, Object.assign({ col: '#2A2B31' }, fg)), mDisc(v3(x, y), 11, sg * 55, Object.assign({ col: '#2A2B31' }, fg)), mDisc(v3(x, y), 5, sg * 59, Object.assign({ col: GC.sleeve }, fg))); });
    } else if (kind === 'ez' || kind === 'w') {
      /* האזור באמצע גלי: EZ — שני כיפופים רכים, W — כיפופים עמוקים */
      var d = kind === 'w' ? 6.5 : 3.6, zs = kind === 'w' ? [-38, -30, -20, -12, -5, 5, 12, 20, 30, 38] : [-40, -28, -18, -8, 8, 18, 28, 40];
      var ys = kind === 'w' ? [0, d, -d, d, 0, 0, d, -d, d, 0] : [0, d, -d * 0.6, 0, 0, -d * 0.6, d, 0];
      for (var i = 0; i < zs.length - 1; i++) seg(zs[i], zs[i + 1], 3.2, GC.shaft, ys[i], ys[i + 1]);
      [-1, 1].forEach(function (sg) { seg(sg * 40, sg * 44, 6, GC.sleeve); seg(sg * 44, sg * 64, 4.2, GC.sleeve); out.push(mDisc(v3(x, y), 15, sg * 50, Object.assign({ col: '#202126' }, fg)), mDisc(v3(x, y), 5, sg * 56, Object.assign({ col: GC.knurl }, fg))); });
    }
    return out;
  }
  /* מוט משושה: מסגרת סביב האגן, ידיות בצדדים, שרוולים וצלחות */
  function hexParts(J, R, up) {
    /* up — ידיות גבוהות: המסגרת והצלחות נמוכות מהידיים */
    var w = mMid(J.wrR, J.wrL), x = w[0], y = w[1] + (up || 0), o = [], fg = { fg: true }, hz = Math.max(26, Math.abs(J.wrR[2] - J.wrL[2]) / 2);
    var V = [[x + 28, hz - 12], [x, hz + 6], [x - 28, hz - 12]];
    [-1, 1].forEach(function (sg) {
      o.push(mT(v3(V[0][0], y, sg * V[0][1]), v3(V[1][0], y, sg * V[1][1]), 4, Object.assign({ col: GC.shaft }, fg)), mT(v3(V[1][0], y, sg * V[1][1]), v3(V[2][0], y, sg * V[2][1]), 4, Object.assign({ col: GC.shaft }, fg)));
      if (up) [-9, 9].forEach(function (dx) { o.push(mT(v3(x + dx, y, sg * hz), v3(x + dx, y - up, sg * hz), 3, Object.assign({ col: GC.shaft }, fg))); });
      o.push(mGrip(v3(x - 9, y - (up || 0), sg * hz), v3(x + 9, y - (up || 0), sg * hz), fg), mT(v3(x, y, sg * (hz + 6)), v3(x, y, sg * (hz + 48)), 4.4, Object.assign({ col: GC.sleeve }, fg)));
      o.push(mDisc(v3(x, y), R || 21, sg * (hz + 18), Object.assign({ col: '#202126' }, fg)), mDisc(v3(x, y), R || 21, sg * (hz + 24), Object.assign({ col: '#202126' }, fg)));
    });
    o.push(mT(v3(V[0][0], y, -(hz - 12)), v3(V[0][0], y, hz - 12), 4, Object.assign({ col: GC.shaft }, fg)), mT(v3(V[2][0], y, -(hz - 12)), v3(V[2][0], y, hz - 12), 4, Object.assign({ col: GC.shaft }, fg)));
    return o;
  }
  /* ---------- ציוד לזרועות תלת-ממד ----------
     30.12.2026. כל פונקציה מקבלת את המפרקים (J) ומחזירה חלקים, כמו המכונות. */
  function palm3(J, k) { var w = J['wr' + k], e = J['elb' + k], d = dist3(e, w) || 1; return [w[0] + (w[0] - e[0]) / d * 5, w[1] + (w[1] - e[1]) / d * 5, w[2] + (w[2] - e[2]) / d * 5]; }
  /* ציר האחיזה: מהתנוחה (g1/g2), ובלעדיו — לרוחב הגוף */
  function gripAx(J, k) { var g = J['g' + k]; if (!g) return [0, 0, 1]; var l = len3(g); return [g[0] / l, g[1] / l, g[2] / l]; }
  function dbParts(J, k) { var c = palm3(J, k), g = gripAx(J, k); return { t: 'dbl', fg: true, a: [c[0] - g[0] * 13, c[1] - g[1] * 13, c[2] - g[2] * 13], b: [c[0] + g[0] * 13, c[1] + g[1] * 13, c[2] + g[2] * 13] }; }
  function xDb(which) { return function (s, J) { return (which || 'RL').split('').map(function (k) { return dbParts(J, k); }); }; }
  function xKb(which, up) { return function (s, J) { return (which || 'RL').split('').map(function (k) { return { t: 'kbell', fg: true, c: palm3(J, k), up: !!up }; }); }; }
  /* עמוד כבלים עם גלגלת בנקודה an, והכבל אל היד (R / L) או אל אמצע הידיים (M) */
  function xCable(an, which, att, side) { return function (s, J) {
    function hand(J) { return which === 'M' ? mMid(J.wrR, J.wrL) : J['wr' + which]; }
    var h = hand(J), l0 = mStat(s, 'xl' + which + an[2], function () { return mRange(s, function (J) { return dist3(an, hand(J)); }); }), up = (dist3(an, h) - l0[0]) * 0.5;
    var J0 = mState(s).J0, o = [], sg = side ? (an[2] < 0 ? -1 : 1) : (an[0] < J0.sc[0] ? -1 : 1);
    o = o.concat(side ? mTowerZ(an[0], an[2] + sg * 18, -330, up, { back: true }) : mTower(an[0] + sg * 20, an[2], -330, up, { back: true }));
    o.push(mPul(v3(an[0], an[1]), 6, an[2], { back: true }));
    var J1 = Object.create(J); if (which !== 'M') J1.__one = h;
    return o.concat(attParts(att || (which === 'M' ? 'straight' : 'dhandle'), an, J1)); }; }
  /* גומייה מנקודה קבועה או ממפרק אל כל יד */
  function xBand(from) { return function (s, J) { return ['R', 'L'].map(function (k) { var a = typeof from === 'function' ? from(J, k) : from; return a ? { t: 'cable', fg: true, dash: true, a: a, b: J['wr' + k], w: 3, col: BAND } : null; }).filter(Boolean); }; }
  function barCenter(s, J) {
    var h = s.hold;
    if (s.bc) return s.bc(s, J);
    if (h === 'back') return s.front ? v3(J.sc[0] - 4, J.sc[1] + 4, 0) : v3(J.sc[0] - 5, J.sc[1] + 1, 0);
    if (h === 'fbarback') return v3(J.sc[0] - 4, J.sc[1] + 4, 0);
    if (h === 'front') return v3(J.sc[0] + 7, J.sc[1] + 3, 0);
    if (h === 'hipbar') return v3(J.hc[0], J.hc[1] - 13, 0);
    var w = mMid(J.wrR, J.wrL); return v3(w[0], w[1], 0);
  }
  /* ידית בכבל. a — קצה הכבל, J — הידיים */
  function attParts(kind, a, J, o) {
    var out = [], fg = Object.assign({ fg: true }, o || {}), wr = J.wrR, wl = J.wrL, m = mMid(wr, wl);
    function bar(c, half, wav) {
      if (!wav) { out.push(mT(v3(c[0], c[1], c[2] - half), v3(c[0], c[1], c[2] + half), 3.6, Object.assign({ col: GC.shaft }, fg))); }
      else { var d = wav === 'w' ? 5 : 3, zs = [-half, -half * 0.55, -half * 0.25, half * 0.25, half * 0.55, half], ys = [0, d, -d * 0.5, -d * 0.5, d, 0];
        for (var i = 0; i < zs.length - 1; i++) out.push(mT(v3(c[0], c[1] + ys[i], c[2] + zs[i]), v3(c[0], c[1] + ys[i + 1], c[2] + zs[i + 1]), 3.4, Object.assign({ col: GC.shaft }, fg))); }
      [-1, 1].forEach(function (sg) { out.push(mDisc(v3(c[0], c[1]), 2.6, c[2] + sg * (half + 1), Object.assign({ col: GC.rub }, fg))); });
      out.push(mCab(a, v3(c[0], c[1], c[2]), {}), mDisc(v3(c[0], c[1] - 3), 3, c[2], Object.assign({ col: GC.sleeve }, fg)));
    }
    if (kind === 'rope') {
      /* חבל: מחבר אחד, שני קצוות אל הידיים, ובכל קצה כדור גומי מתחת לכף */
      var dv = [m[0] - a[0], m[1] - a[1], m[2] - a[2]], dl = Math.hypot(dv[0], dv[1], dv[2]) || 1, k = [m[0] - dv[0] / dl * 14, m[1] - dv[1] / dl * 14, m[2] - dv[2] / dl * 14];
      out.push(mCab(a, k, {}), mDisc(v3(k[0], k[1]), 3.4, k[2], Object.assign({ col: GC.sleeve }, fg)));
      [wr, wl].forEach(function (w) { out.push(mCab(k, w, { w: 4.6, col: GC.rope }), mCab(k, w, { w: 1.4, col: GC.ropeL }));
        var e = [w[0] + (w[0] - k[0]) / (dist3(k, w) || 1) * 5, w[1] + (w[1] - k[1]) / (dist3(k, w) || 1) * 5, w[2] + (w[2] - k[2]) / (dist3(k, w) || 1) * 5];
        out.push(mDisc(v3(e[0], e[1]), 3.6, e[2], Object.assign({ col: GC.rub }, fg))); });
    } else if (kind === 'straight') bar(m, Math.max(18, Math.abs(wr[2] - wl[2]) / 2 + 8));
    else if (kind === 'ez' || kind === 'w') bar(m, Math.max(18, Math.abs(wr[2] - wl[2]) / 2 + 8), kind);
    else if (kind === 'latbar') {
      var hz = Math.max(Math.abs(wr[2] - wl[2]) / 2 + 14, 44);
      out.push(mT(v3(m[0], m[1], -hz + 10), v3(m[0], m[1], hz - 10), 4, Object.assign({ col: GC.shaft }, fg)));
      [-1, 1].forEach(function (sg) { out.push(mT(v3(m[0], m[1], sg * (hz - 10)), v3(m[0], m[1] + 11, sg * hz), 4, Object.assign({ col: GC.shaft }, fg)), mGrip(v3(m[0], m[1] + 1, sg * (hz - 28)), v3(m[0], m[1] + 3, sg * (hz - 12)), fg)); });
      out.push(mCab(a, v3(m[0], m[1], 0), {}));
    } else if (kind === 'vbar') {
      /* ידית V / אחיזה ניטרלית צרה: שתי ידיות מקבילות שמתחברות לכבל במשולש */
      var ap = [m[0] + (a[0] - m[0]) * 0.18, m[1] + (a[1] - m[1]) * 0.18 - 2, 0];
      [wr, wl].forEach(function (w) { var z = w[2] >= 0 ? Math.min(w[2], 9) : Math.max(w[2], -9);
        out.push(mGrip(v3(w[0] - 7, w[1], z), v3(w[0] + 7, w[1], z), fg), mT(v3(w[0], w[1] - 2, z), v3(ap[0], ap[1], 0), 3.2, Object.assign({ col: GC.shaft }, fg))); });
      out.push(mCab(a, v3(ap[0], ap[1], 0), {}));
    } else if (kind === 'ankle') {
      return out;
    } else {
      /* ידית D: משולש מתכת עם גומי לאחיזה, ביד אחת או בכל יד */
      var hands = J.__one ? [J.__one] : [wr];
      hands.forEach(function (w) { var top = [w[0] + (a[0] - w[0]) * 0.1, w[1] + (a[1] - w[1]) * 0.1 - 4, w[2]];
        out.push(mGrip(v3(w[0], w[1], w[2] - 7), v3(w[0], w[1], w[2] + 7), fg), mT(v3(w[0], w[1], w[2] - 7), v3(top[0], top[1], w[2]), 2.6, Object.assign({ col: GC.shaft }, fg)), mT(v3(w[0], w[1], w[2] + 7), v3(top[0], top[1], w[2]), 2.6, Object.assign({ col: GC.shaft }, fg)));
        out.push(mCab(a, v3(top[0], top[1], w[2]), {})); });
    }
    return out;
  }
  function ankleStrap(J, side, a) {
    var k = J['ank' + side], fg = { fg: true };
    return [mPad(v3(k[0] - 7, k[1] - 7), v3(k[0] + 7, k[1] - 7), 7, k[2] - 6, k[2] + 6, Object.assign({ col: '#2E3038' }, fg)), mCab(a, v3(k[0], k[1] - 7, k[2]), {})];
  }
  /* כן סקוואט: ארבעה עמודים, ווי J בגובה הכתפיים ומוטות בטיחות */
  function rackParts(s, J, bench) {
    var J0 = mState(s).J0, c0 = barCenter(s, J0), o = [], B = { back: true, ghost: true }, Z = 62;
    var lo = mStat(s, 'rlo', function () { return mRange(s, function (J) { return -barCenter(s, J)[1]; })[0]; });
    var hi = mStat(s, 'rhi', function () { return mRange(s, function (J) { return -barCenter(s, J)[1]; })[1]; });
    var fx = c0[0] + (bench ? 6 : 26), bx = c0[0] - (bench ? 12 : 44), top = bench ? -Math.max(hi + 30, 90) : -260;
    var posts = bench ? [fx] : [fx, bx];
    posts.forEach(function (x) { [-Z - 6, Z + 6].forEach(function (z) { o.push(mT(v3(x, -3, z), v3(x, top, z), 8, B)); }); });
    if (!bench) { [-Z - 6, Z + 6].forEach(function (z) { o.push(mT(v3(bx - 4, -3, z), v3(fx + 4, -3, z), 7, B), mT(v3(bx, top, z), v3(fx, top, z), 7, B), mT(v3(bx, -lo + (s.pins ? 5 : 26), z), v3(fx + 8, -lo + (s.pins ? 5 : 26), z), 5, { back: true, ghost: true, col: MS.steelD })); });
      o.push(mT(v3(bx, top, -Z - 6), v3(bx, top, Z + 6), 7, B), mT(v3(fx, top, -Z - 6), v3(fx, top, Z + 6), 7, B)); }
    var jy = s.p === 'ohp' ? c0[1] + 8 : -hi + 6;
    [-Z - 6, Z + 6].forEach(function (z) { o.push(mBox(fx - 9, fx + 2, jy - 3, jy + 5, z - 4, z + 4, MS.steelD, B), mT(v3(fx - 9, jy + 2, z), v3(fx - 9, jy - 6, z), 3, B)); });
    return o;
  }
  /* ספסל אמיתי: ריפוד, מסגרת ורגליים; בשיפוע — גב שעולה ומושב; ובלחיצה
     במוט — עמודים עם ווים בראש הספסל */
  function benchParts(s, J) {
    var o = [], B = { back: true }, pb = (s.mprops || s.props || []).filter(function (p) { return p.k === 'pbench'; })[0];
    if (!pb) return o;
    if (pb.v === 'incline') {
      o.push(mPad(v3(-52, -146), v3(10, -50), 11, -18, 18, B), mPad(v3(12, -52), v3(64, -52), 11, -18, 18, B));
      o.push(mT(v3(-36, -100), v3(-56, -3), 8, B), mT(v3(40, -55), v3(40, -3), 8, B), mT(v3(-70, -3), v3(70, -3), 7, B), mT(v3(-70, -3, -26), v3(-70, -3, 26), 7, B), mT(v3(70, -3, -26), v3(70, -3, 26), 7, B));
    } else if (pb.v === 'decline') {
      o.push(mPad(v3(-82, -36), v3(82, -66), 11, -18, 18, B), mT(v3(-60, -44), v3(-60, -3), 8, B), mT(v3(60, -60), v3(60, -3), 8, B), mT(v3(-80, -3), v3(90, -3), 7, B));
      o.push(mRoll([78, -88], 6, -18, 18, B), mRoll([92, -76], 6, -18, 18, B), mT(v3(74, -64), v3(88, -90), 5, B));
    } else {
      o.push(mPad(v3(-112, -50), v3(82, -50), 11, -18, 18, B), mT(v3(-84, -45), v3(-84, -3), 8, B), mT(v3(62, -45), v3(62, -3), 8, B));
      [-84, 62].forEach(function (x) { o.push(mT(v3(x, -3, -24), v3(x, -3, 24), 7, B)); });
    }
    return o;
  }
  function gearParts(s, J, t) {
    var g = s.gear; if (!g) return [];
    var o = [];
    if (g.bench) o = o.concat(benchParts(s, J));
    if (g.rack) o = o.concat(rackParts(s, J, g.rack === 'bench'));
    if (g.x) o = o.concat(s.xp(s, J));
    /* ציוד מיוחד לתרגיל אחד (צמיג, פטיש, כדור באוויר, שני קטלבלים): התבנית
       מחזירה חלקים בתלת-ממד לפי המפרקים והזמן, והם מצוירים בכל זווית */
    if (s.parts) o = o.concat(s.parts(J, t == null ? PH : t, s));
    if (g.bar === 'hex') o = o.concat(hexParts(J, s.plateR || 21, s.hexUp));
    else if (g.bar) o = o.concat(barParts(g.bar, barCenter(s, J), null, g.bar === 'oly' ? (s.plateR ? Math.min(28, s.plateR) : 21) : null));
    return o;
  }
  /* איזה ציוד לכל תרגיל */
  function gearOf(c, name, s) {
    var g = {}, bar = barOf(c, name, s);
    if (bar) g.bar = bar;
    var pb = (s.props || []).some(function (p) { return p.k === 'pbench'; });
    if (pb) g.bench = 1;
    if (c.e === 'bar' && bar === 'oly') {
      if (pb && (c.p === 'press' || c.p === 'skull') && s.hold === 'plate' && c.p === 'press') g.rack = 'bench';
      else if (!pb && (s.hold === 'back' || s.hold === 'front') && /^(squat|goodmorning|calf)$/.test(c.p) && !c.v) g.rack = 'squat';
      else if (!pb && c.p === 'ohp' && (!c.v || c.v === 'stand') && s.hold === 'plate') g.rack = 'squat';
      if (s.rk) g.rack = s.rk;
    }
    if (s.xp) g.x = 1;   /* ציוד נוסף של וריאציה */
    if (c.e === 'cable' || s.mach === 'pulldown' || s.mach === 'cablerow') g.att = attOf(c, name, s);
    if (s.parts) g.parts = 1;
    return (g.bar || g.bench || g.rack || g.att || g.parts || g.x) ? g : null;
  }
  /* סקוואט קדמי: המוט על הכתפיים מלפנים, המרפקים גבוה קדימה */
  function gearPose(c, name, s) {
    if (c.p === 'squat' && c.e === 'bar' && /קדמי/.test(name) && s.kf) {
      s.kf.forEach(function (k) { k.p = Object.assign({}, k.p, { h1: ['s', 4, 2], eb: 'U' }); });
      s.hold = 'front';
    }
    /* הרחקות צד בשיפוע — על ספסל משופע, לא על הרצפה */
    if (c.p === 'fsidearm' && c.v === 'raise' && /בשיפוע/.test(name)) { var ir = inclRaise(); s.kf = ir.kf; s.via = ir.via; s.dur = ir.dur; s.xp = ir.xp; }
  }
  /* --- ציור: אותם חלקים לכל זווית, לפי העומק מול הגוף --- */
  function mProj(view) {
    var fr = view === 'front' || view === 'back';
    return {
      fr: fr,
      P: function (q) { return view === 'front' ? [-(q[2] || 0), q[1]] : view === 'back' ? [(q[2] || 0), q[1]] : [q[0], q[1]]; },
      D: function (q) { return view === 'front' ? q[0] : view === 'back' ? -q[0] : view === 'side2' ? -(q[2] || 0) : (q[2] || 0); }
    };
  }
  function mDepth(p, pr) {
    if (p.t === 'item') return pr.D(p.dc || p.c);   /* dc — מרכז המשקל כשהוא רחוק מהידית (קטלבל בסווינג) */
    if (p.t === 'band' || p.t === 'tube' || p.t === 'cable' || p.t === 'grip' || p.t === 'dbl' || p.t === 'glove') return (pr.D(p.a) + pr.D(p.b)) / 2;
    if (p.t === 'kbell' || p.t === 'orb' || p.t === 'ring' || p.t === 'bag' || p.t === 'mitt') return pr.D(p.c);
    if (p.t === 'pad') return pr.fr ? pr.D([(p.a[0] + p.b[0]) / 2, 0, 0]) : pr.D([0, 0, (p.z0 + p.z1) / 2]);
    if (p.t === 'roll') return pr.fr ? pr.D([p.c[0], 0, 0]) : pr.D([0, 0, (p.z0 + p.z1) / 2]);
    if (p.t === 'disc' || p.t === 'pulley') return pr.D([p.c[0], p.c[1], p.z]);
    if (p.t === 'stack' || p.t === 'box') return pr.D([(p.x0 + p.x1) / 2, 0, (p.z0 + p.z1) / 2]);
    if (p.t === 'sph' || p.t === 'bell' || p.t === 'dbell') return pr.D(p.c);
    return 0;
  }
  function mDraw(ctx, s, J, view, pass, name) {
    var f = MACH[s.mach]; if (!f && !s.gear) return;
    var parts = s.__mp && s.__mpJ === J ? s.__mp : (f ? f(s, J, s.mname || '') : []).concat(gearParts(s, J));
    s.__mp = parts; s.__mpJ = J;
    var pr = mProj(view), bodyD = pr.D(J.hc), fr = pr.fr;
    var list = parts.map(function (p) { return { p: p, d: mDepth(p, pr) }; });
    list.sort(function (a, b) { return a.d - b.d; });
    list.forEach(function (it) {
      var p = it.p, front = !p.back && !(p.bs && !fr) && (p.t === 'glove' ? !fr || it.d > bodyD : p.fg ? it.d > bodyD - 6 : it.d > bodyD + (fr ? 14 : 24));
      if ((pass === 'front') !== front) return;
      /* מלפנים / מאחור: עמוד גבוה שעומד בין המצלמה לדמות לא מצויר — הוא היה
         נראה "בתוך" הגוף. רואים את הדמות ואת מה שמאחוריה */
      if (fr && p.back && it.d > bodyD + 30 && (p.ghost || p.t === 'stack' || (p.t === 'tube' && Math.abs(p.a[1] - p.b[1]) > 110))) return;
      if (p.t === 'bag' || p.t === 'mitt') p.see = fr && it.d > bodyD;
      mPart(ctx, p, pr, it.d < bodyD - 20);
    });
  }
  function mPart(ctx, p, pr, far) {
    var P = pr.P, fr = pr.fr;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var steel = far && !p.keep ? MS.steelD : (p.col || MS.steel); /* keep — חלק ששומר על הצבע גם כשהוא בצד הרחוק (שק, צמיג) */
    if (p.t === 'item' || p.t === 'band') { itemDraw(ctx, p, P, fr); ctx.restore(); return; }
    function ln(a, b, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    function rr(x, y, w, h, r, col) { r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); ctx.fillStyle = col; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); }
    if (p.t === 'tube' || p.t === 'grip') {
      var a = P(p.a), b = P(p.b), w = p.t === 'grip' ? 5.5 : p.w, col = p.t === 'grip' ? MS.rub : steel;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.5) { rr(a[0] - w / 2, a[1] - w / 2, w, w, 1.5, col); if (p.t !== 'grip') { ctx.fillStyle = MS.hl; ctx.fillRect(a[0] - w / 2, a[1] - w / 2, w, 1.4); } }
      else {
        if (w >= 4) ln(a, b, MS.edge, w + 2);
        ln(a, b, col, w);
        if (w >= 5 && p.t !== 'grip') { var d = u2(a, b), n = [d[1], -d[0]]; if (n[1] > 0) n = [-n[0], -n[1]];
          ctx.globalAlpha = far ? 0.25 : 0.55; ln([a[0] + n[0] * w * 0.26, a[1] + n[1] * w * 0.26], [b[0] + n[0] * w * 0.26, b[1] + n[1] * w * 0.26], MS.hl, Math.max(1, w * 0.22)); ctx.globalAlpha = 1; }
      }
    } else if (p.t === 'sph') {
      /* כדור (כדור כוח, כדור הטחה) */
      var sc0 = P(p.c); ctx.fillStyle = MS.edge; ctx.beginPath(); ctx.arc(sc0[0], sc0[1], p.r + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.col || C.eq; ctx.beginPath(); ctx.arc(sc0[0], sc0[1], p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(sc0[0] - p.r * 0.25, sc0[1], p.r * 0.92, -1.05, 1.05); ctx.stroke();
      ctx.strokeStyle = MS.hl; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(sc0[0], sc0[1], p.r * 0.72, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    } else if (p.t === 'bell') {
      /* קטלבל: c — כף היד, o — מרכז הכדור ביחס אליה (תלוי / על האמה) */
      var kq = P(p.c), kc = P([p.c[0] + p.o[0], p.c[1] + p.o[1], (p.c[2] || 0) + (p.o[2] || 0)]);
      ctx.translate(kq[0], kq[1]); ctx.rotate(Math.atan2(kc[1] - kq[1], kc[0] - kq[0]) - Math.PI / 2); kbDraw(ctx, [0, 0]);
    } else if (p.t === 'dbell') {
      /* משקולת יד: לאורך הגוף; מלפנים — לרוחב (p.x), עומדת (p.up) או מהקצה (p.end) */
      var dq = P(p.c); if (p.end && fr) { rrect(ctx, dq[0] - 9.8, dq[1] - 9.8, 19.6, 19.6, 5, 'rgba(8,8,10,.55)'); rrect(ctx, dq[0] - 9, dq[1] - 9, 18, 18, 4.6, '#26272D'); rrect(ctx, dq[0] - 4, dq[1] - 4, 8, 8, 2.4, '#4A4C55'); }
      else if (p.rot && !fr) { ctx.translate(dq[0], dq[1]); ctx.rotate(p.rot); dbDraw(ctx, [0, 0], false); }
      else dbDraw(ctx, dq, p.up ? true : p.x ? false : fr);
    } else if (p.t === 'cable') {
      if (p.dash) ctx.setLineDash([6, 5]);
      ln(P(p.a), P(p.b), p.col || MS.cable, p.w || 1.6); ctx.setLineDash([]);
    } else if (p.t === 'dbl') {
      /* משקולת יד לפי ציר הידית: מהצד — ידית ושני ראשים, מהחזית שלה — משושה */
      var ga = P(p.a), gb = P(p.b), gl = Math.hypot(gb[0] - ga[0], gb[1] - ga[1]), gf = Math.min(1, gl / 26), gd = gl < 1 ? [1, 0] : u2(ga, gb), gn = [-gd[1], gd[0]];
      if (pr.D(p.b) < pr.D(p.a)) { var gt = ga; ga = gb; gb = gt; gd = [-gd[0], -gd[1]]; }
      var head = function (c, face) {
        var hw = 9, th = 4.2 * gf + 9 * (1 - gf) * 0.92;
        ctx.beginPath();
        if (face) { for (var i = 0; i < 6; i++) { var an = i / 6 * Math.PI * 2 + Math.atan2(gd[1], gd[0]) + Math.PI / 6, q0 = [Math.cos(an) * 10.4, Math.sin(an) * 10.4], k0 = q0[0] * gd[0] + q0[1] * gd[1], k1 = q0[0] * gn[0] + q0[1] * gn[1]; ctx[i ? 'lineTo' : 'moveTo'](c[0] + gd[0] * k0 * (1 - gf * 0.55) + gn[0] * k1, c[1] + gd[1] * k0 * (1 - gf * 0.55) + gn[1] * k1); } ctx.closePath(); }
        else { [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(function (s2, i) { ctx[i ? 'lineTo' : 'moveTo'](c[0] + gd[0] * th * s2[0] + gn[0] * hw * s2[1], c[1] + gd[1] * th * s2[0] + gn[1] * hw * s2[1]); }); ctx.closePath(); }
        ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,8,10,.55)'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = '#26272D'; ctx.fill(); ctx.strokeStyle = '#41434B'; ctx.lineWidth = 1.1;
        if (face) { ctx.stroke(); ctx.fillStyle = '#4A4C55'; ctx.beginPath(); ctx.arc(c[0], c[1], 3, 0, Math.PI * 2); ctx.fill(); }
        else { [-4.2, 4.2].forEach(function (y) { ln([c[0] - gd[0] * (th - 1) + gn[0] * y, c[1] - gd[1] * (th - 1) + gn[1] * y], [c[0] + gd[0] * (th - 1) + gn[0] * y, c[1] + gd[1] * (th - 1) + gn[1] * y], '#41434B', 1.2); }); }
      };
      head(ga, false); if (gl > 6) ln(ga, gb, '#C3C7CF', 3.4); head(gb, gf < 0.55);
    } else if (p.t === 'kbell') {
      /* קטלבל: תלוי מהיד, או הפוך (up) — הגוף מעל האגרוף */
      var kc = P(p.c); if (p.up) { ctx.translate(kc[0], kc[1]); ctx.scale(1, -1); kbDraw(ctx, [0, 0]); } else kbDraw(ctx, kc);
    } else if (p.t === 'orb') {
      var sq = P(p.c); ctx.fillStyle = MS.rim; ctx.beginPath(); ctx.arc(sq[0], sq[1], p.r + 1.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = p.col || C.gear; ctx.beginPath(); ctx.arc(sq[0], sq[1], p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(sq[0], sq[1], p.r - 3, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    } else if (p.t === 'bag') {
      /* שק אגרוף: גליל עור עם רצועות ושרשרת. כשהוא בין המצלמה לדמות (מלפנים) — שקוף למחצה */
      var bq = P(p.c), bw = p.r, by0 = p.y0, bh = p.y1 - p.y0;
      ctx.globalAlpha = p.see ? 0.2 : 1;
      ln([bq[0], by0 - 60], [bq[0], by0 - 14], MS.steelD, 3); ln([bq[0], by0 - 14], [bq[0] - bw * 0.7, by0], MS.steelD, 2.4); ln([bq[0], by0 - 14], [bq[0] + bw * 0.7, by0], MS.steelD, 2.4);
      rr(bq[0] - bw - 1.2, by0 - 1.2, 2 * bw + 2.4, bh + 2.4, 8, 'rgba(8,8,10,.6)'); rr(bq[0] - bw, by0, 2 * bw, bh, 7, '#6E2A22');
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(bq[0] + bw * 0.42, by0 + 3, bw * 0.55, bh - 6); ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fillRect(bq[0] - bw * 0.72, by0 + 3, bw * 0.3, bh - 6);
      [0.1, 0.9].forEach(function (f) { ctx.fillStyle = '#2A2B31'; ctx.fillRect(bq[0] - bw, by0 + bh * f - 4, 2 * bw, 8); });
      ctx.globalAlpha = 1;
    } else if (p.t === 'mitt') {
      /* פאד של מאמן: מהצד דק, מלפנים / מאחור עגול */
      var mq = P(p.c), rx = fr ? 13 : 5; ctx.globalAlpha = p.see ? 0.45 : 1;
      ctx.fillStyle = 'rgba(8,8,10,.6)'; ctx.beginPath(); ctx.ellipse(mq[0], mq[1], rx + 1.4, 16.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8E3528'; ctx.beginPath(); ctx.ellipse(mq[0], mq[1], rx, 15, 0, 0, Math.PI * 2); ctx.fill();
      if (fr) { ctx.fillStyle = '#E9DFD2'; ctx.beginPath(); ctx.arc(mq[0], mq[1], 4.4, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1;
    } else if (p.t === 'glove') {
      /* כפפת אגרוף: שרוול כהה על שורש היד וכרית עגולה על האגרוף */
      var g0 = P(p.a), g1 = P(p.b), gd = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), gu = gd > 0.6 ? [(g1[0] - g0[0]) / gd, (g1[1] - g0[1]) / gd] : [0, -1], gl = Math.min(1, gd / 5), gc = [g0[0] + gu[0] * 7 * gl, g0[1] + gu[1] * 7 * gl];
      if (gl > 0.3) { ln([g0[0] - gu[0] * 4, g0[1] - gu[1] * 4], [g0[0] + gu[0] * 2, g0[1] + gu[1] * 2], MS.edge, 13); ln([g0[0] - gu[0] * 3.4, g0[1] - gu[1] * 3.4], [g0[0] + gu[0] * 2, g0[1] + gu[1] * 2], '#1F2026', 11); }
      ctx.translate(gc[0], gc[1]); ctx.rotate(Math.atan2(gu[1], gu[0]));
      ctx.fillStyle = 'rgba(8,8,10,.7)'; ctx.beginPath(); ctx.ellipse(0, 0, 8.6 + 1.6 * gl + 1.1, 9.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = far ? '#8E2B22' : '#B5382C'; ctx.beginPath(); ctx.ellipse(0, 0, 8.6 + 1.6 * gl, 8.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(3, 0, 5, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 6.2, -2.5, -1.2); ctx.stroke();
    } else if (p.t === 'ring') {
      /* טבעת התעמלות: מהצד עיגול, מלפנים צרה */
      var rq = P(p.c); ctx.strokeStyle = MS.edge; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(rq[0], rq[1], fr ? 4 : p.r, p.r, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = p.col || '#C9A06A'; ctx.lineWidth = 4; ctx.stroke();
    } else if (p.t === 'pad') {
      var pc = p.col || MS.pad;
      if (fr) { var ys = [p.a[1], p.b[1]], y0 = Math.min(ys[0], ys[1]) - p.th / 2, y1 = Math.max(ys[0], ys[1]) + p.th / 2, x0 = P([0, 0, p.z0])[0], x1 = P([0, 0, p.z1])[0];
        rr(Math.min(x0, x1) - 1, y0 - 1, Math.abs(x1 - x0) + 2, y1 - y0 + 2, 5, MS.rim); rr(Math.min(x0, x1), y0, Math.abs(x1 - x0), y1 - y0, 4, pc); ctx.fillStyle = MS.padL; ctx.fillRect(Math.min(x0, x1) + 2, y0 + 1, Math.abs(x1 - x0) - 4, 1.6); }
      else {
        var A = P(p.a), B = P(p.b), d2 = u2(A, B), n2 = [d2[1], -d2[0]], h2 = p.th / 2;
        ctx.beginPath();
        ctx.moveTo(A[0] + n2[0] * h2, A[1] + n2[1] * h2); ctx.lineTo(B[0] + n2[0] * h2, B[1] + n2[1] * h2); ctx.lineTo(B[0] - n2[0] * h2, B[1] - n2[1] * h2); ctx.lineTo(A[0] - n2[0] * h2, A[1] - n2[1] * h2); ctx.closePath();
        ctx.strokeStyle = MS.rim; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = pc; ctx.strokeStyle = pc; ctx.lineWidth = 3; ctx.fill(); ctx.stroke();
        var up = n2[1] < 0 ? n2 : [-n2[0], -n2[1]];
        ctx.globalAlpha = 0.8; ln([A[0] + up[0] * (h2 - 1), A[1] + up[1] * (h2 - 1)], [B[0] + up[0] * (h2 - 1), B[1] + up[1] * (h2 - 1)], MS.padL, 1.4); ctx.globalAlpha = 1;
      }
    } else if (p.t === 'roll') {
      if (fr) { var rx0 = P([0, 0, p.z0])[0], rx1 = P([0, 0, p.z1])[0]; rr(Math.min(rx0, rx1), p.c[1] - p.r, Math.abs(rx1 - rx0), 2 * p.r, p.r, MS.pad);
        ctx.fillStyle = MS.padL; ctx.fillRect(Math.min(rx0, rx1) + p.r * 0.6, p.c[1] - p.r + 1.5, Math.abs(rx1 - rx0) - p.r * 1.2, 1.4); }
      else { var c = P(p.c); ctx.fillStyle = MS.rim; ctx.beginPath(); ctx.arc(c[0], c[1], p.r + 1.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = MS.pad; ctx.beginPath(); ctx.arc(c[0], c[1], p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = MS.padL; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(c[0], c[1], p.r - 2, Math.PI * 1.1, Math.PI * 1.75); ctx.stroke();
        ctx.fillStyle = steel; ctx.beginPath(); ctx.arc(c[0], c[1], 2.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (p.t === 'disc') {
      var q = P([p.c[0], p.c[1], p.z]), col2 = p.col || MS.plate;
      if (fr) { rr(q[0] - 3.5, q[1] - p.r, 7, 2 * p.r, 2, col2); ctx.fillStyle = MS.plateL; ctx.fillRect(q[0] - 2.5, q[1] - p.r + 2, 1.5, 2 * p.r - 4); }
      else { ctx.fillStyle = col2; ctx.beginPath(); ctx.arc(q[0], q[1], p.r, 0, Math.PI * 2); ctx.fill();
        if (p.r > 9) { ctx.strokeStyle = MS.plateL; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], p.r - 3, 0, Math.PI * 2); ctx.stroke(); }
        ctx.fillStyle = '#B9B9C0'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.min(4.5, p.r * 0.3), 0, Math.PI * 2); ctx.fill(); }
    } else if (p.t === 'pulley') {
      var pq = P([p.c[0], p.c[1], p.z]);
      if (fr) rr(pq[0] - 3, pq[1] - p.r, 6, 2 * p.r, 2, MS.steelD);
      else { ctx.fillStyle = MS.steelD; ctx.beginPath(); ctx.arc(pq[0], pq[1], p.r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = MS.rod; ctx.beginPath(); ctx.arc(pq[0], pq[1], 2, 0, Math.PI * 2); ctx.fill(); }
    } else if (p.t === 'box') {
      var bx0 = fr ? P([0, 0, p.z0])[0] : p.x0, bx1 = fr ? P([0, 0, p.z1])[0] : p.x1;
      rr(Math.min(bx0, bx1), p.y0, Math.abs(bx1 - bx0), p.y1 - p.y0, 2, far && !p.keep ? MS.steelD : p.col);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(Math.min(bx0, bx1), p.y0, Math.abs(bx1 - bx0), Math.min(1.6, p.y1 - p.y0));
    } else if (p.t === 'stack') {
      var sx0 = fr ? P([0, 0, p.z0])[0] : p.x0, sx1 = fr ? P([0, 0, p.z1])[0] : p.x1, L0 = Math.min(sx0, sx1), W = Math.abs(sx1 - sx0);
      ln([L0 + 2, p.y0], [L0 + 2, p.y1 - 12], MS.rod, 2); ln([L0 + W - 2, p.y0], [L0 + W - 2, p.y1 - 12], MS.rod, 2);
      var n = Math.max(4, Math.floor((p.y0 - p.y1) / 7.2)), sel = 5;
      for (var i = 0; i < n; i++) {
        var y = p.y0 - (i + 1) * 7.2 - (i >= n - sel ? p.lift : 0);
        rr(L0, y, W, 6, 1.5, MS.plate); ctx.fillStyle = MS.plateL; ctx.fillRect(L0 + 1, y + 0.6, W - 2, 1);
        if (i === n - sel) { ctx.fillStyle = MS.pin; ctx.fillRect(L0 + W - 4, y + 2, 5, 2.2); }
      }
      var ty = p.y0 - n * 7.2 - p.lift; ln([L0 + W / 2, ty], [L0 + W / 2, ty - 22], MS.rod, 2.4);
    }
    ctx.restore();
  }
  /* ציוד שביד או על הגוף בווריאציות (s.xp): משקולת, משקולת עומדת (גובלט), קטלבל, כדור, שק, וגומייה בין שתי נקודות */
  function itemDraw(ctx, p, P, fr) {
    if (p.t === 'band') { var a = P(p.a), b = P(p.b); ctx.strokeStyle = BAND; ctx.lineWidth = p.w || 3.4; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]); return; }
    var q = P(p.c), r = p.r || 16;
    if (p.k === 'db') dbDraw(ctx, q, fr);
    else if (p.k === 'dbv') dbDraw(ctx, q, true);
    else if (p.k === 'kb') { if (p.ang) { ctx.translate(q[0], q[1]); ctx.rotate(fr ? 0 : p.ang); if (fr && Math.abs(p.ang) > 2) ctx.scale(1, -1); kbDraw(ctx, [0, 0]); } else kbDraw(ctx, q); }
    else if (p.k === 'bag') { rrect(ctx, q[0] - (p.wd || 12), q[1] - (p.h || 24), 2 * (p.wd || 12), 2 * (p.h || 24), 9, 'rgba(8,8,10,.55)'); rrect(ctx, q[0] - (p.wd || 12) + 1.4, q[1] - (p.h || 24) + 1.4, 2 * (p.wd || 12) - 2.8, 2 * (p.h || 24) - 2.8, 8, '#8A7350'); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(q[0] - (p.wd || 12) + 2, q[1] - 2, 2 * (p.wd || 12) - 4, 3); }
    else { ctx.fillStyle = 'rgba(8,8,10,.55)'; ctx.beginPath(); ctx.arc(q[0], q[1], r + 1, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = p.col || C.gear; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(q[0], q[1], r * 0.72, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke(); }
  }
  /* איזו מכונה לכל תרגיל */
  function machOf(c, name, s) {
    var e = c.e, p = c.p, v = c.v || '', h = s.hold;
    if (s.mk != null) return s.mk;   /* וריאציה שקובעת בעצמה את המכונה שלה */
    if (e === 'smith') return 'smith';
    if (p === 'calf' && !v && e === 'machine') return 'calfstand';
    if (p === 'calf' && v === 'seated' && e === 'machine') return 'calfseat';
    if (p === 'legpress' || (p === 'calf' && v === 'legpress')) return 'legpress';
    if (p === 'legext' && e === 'machine') return 'legext';
    if (p === 'legcurl' && e === 'machine') return v === 'seated' ? 'legcurlseat' : v === 'stand' ? 'legcurlstand' : !v ? 'legcurl' : '';
    if (p === 'pulldown' && (e === 'cable' || e === 'machine') && h === 'latbar') return 'pulldown';
    if (p === 'pullup' && e === 'machine') return 'assist';
    if (p === 'seatedrow' && e === 'cable') return 'cablerow';
    if (p === 'seatedrow' && e === 'machine') return 'rowmach';
    if ((p === 'curl' && /^preacher/.test(v)) || (p === 'pushdown' && v === 'pad')) return e === 'machine' ? 'preacherm' : 'preacher';
    if (p === 'hyper') return 'hyper';
    if (p === 'fhipmachine' && e === 'machine') return 'hipmach';
    if (p === 'ohp' && /^seated/.test(v) && e === 'machine') return 'pressmach';
    if (p === 'fly' && e === 'machine') return 'pecdeck';
    if (p === 'fsquat' && e === 'machine' && !v) return 'hack';
    if (s.props && s.props.some(function (q) { return q.k === 'tread'; }) && /הליכון/.test(name)) return 'tread';
    if (s.props && s.props.some(function (q) { return q.k === 'bike'; })) return 'bike';
    if (p === 'rower' && !/סקי/.test(name)) return 'rower';
    if (e === 'cable' && /cable|facerope|xcable|hcable/.test(h || '')) return 'cable';
    return '';
  }
  /* תנוחה שמתאימה למכונה: מדרגה בעליות עקבים, משטח בישיבה, מזחלת ב-45° */
  function machPose(c, name, s) {
    var m = machOf(c, name, s); if (!m) return '';
    var kf = s.kf;
    if (m === 'calfstand' && kf.length === 2) {
      var hh = ['s', 16, 6];
      kf[0].p = Object.assign({}, kf[0].p, { hip: [0, -125.8 - 5], f1: [0, -5], fa1: 66, h1: hh, eb: 'D' });
      kf[1].p = Object.assign({}, kf[1].p, { hip: [0, -125.8 - 28], f1: [0, -28], fa1: 140, h1: hh, eb: 'D' });
    }
    if (m === 'calfseat' && kf.length === 2) {
      kf[0].p = Object.assign({}, kf[0].p, { hip: [0, -74], f1: [56, -5], fa1: 68 });
      kf[1].p = Object.assign({}, kf[1].p, { hip: [0, -74], f1: [56, -27], fa1: 140 });
    }
    if (m === 'legpress' && c.p === 'legpress' && kf.length === 2) {
      var E = s.low ? [103, -108] : [93, -120], F = s.low ? [62, -67] : [58, -85];
      kf[0].p = Object.assign({}, kf[0].p, { f1: E, fa1: -40 });
      kf[1].p = Object.assign({}, kf[1].p, { f1: F, fa1: -40 });
    }
    s.mprops = s.props;
    /* מול מגדל כבל יושבים על ספסל — הספסל נשאר בציור */
    var sitC = c.e === 'cable' && (c.v === 'seated' && (c.p === 'curl' || c.p === 'ohext') || c.v === 'seatc');
    s.props = (s.props || []).filter(function (q) { return sitC && (q.k === 'bench' || q.k === 'legs') ? true : m === 'smith' ? q.k !== 'rails' : !/^(seat|sled|plate|bench|legs|fseat|fback|hyper|pad|tread|bike|rail|fbar|preacher)$/.test(q.k); });
    return m;
  }
  /* החזקות שהמכונה כבר מציירת בעצמה (מוט, כרית, ידית, כבל) */
  var MOWN = { smith: /^(back|fbarback|plate|fbarlow|hipbar)$/, calfstand: /^back$/, calfseat: /kneepad/, legext: /^pad$/, legcurl: /^pad$/, legcurlseat: /^pad$/, legcurlstand: /^pad$/,
               pulldown: /latbar|cable/, cablerow: /cable|handle/, rowmach: /handle/, preacherm: /^(hand|plate|handle)$/, cable: /cable|facerope|xcable|hcable/, pressmach: /handle/, pecdeck: /handle/, assist: /^$/, hipmach: /kneepad/, rower: /.*/ };
  /* כמה מהמכונה להכניס למסגרת: עד 80 יחידות לכל צד ו-50 למעלה, כדי
     שהמכונה תיראה בלי שהדמות תתכווץ */
  function mExt(s, view, bb) {
    var f = MACH[s.mach]; if (!f && !s.gear) return bb;
    var pr = mProj(view), xs = [], ys = [], parts, mg = f || (s.gear.x && !s.near) ? 80 : 34;
    try { parts = (f ? f(s, mState(s).J0, s.mname || '') : []).concat(gearParts(s, mState(s).J0, 0.02)); } catch (e) { return bb; }
    function add(q) { var p = pr.P(q); xs.push(p[0]); ys.push(p[1]); }
    parts.forEach(function (p) {
      if (p.t === 'band' || p.t === 'tube' || p.t === 'cable' || p.t === 'grip' || p.t === 'dbl' || p.t === 'glove') { add(p.a); add(p.b); }
      else if (p.t === 'bag') { add([p.c[0] - p.r, p.y0, p.c[2]]); add([p.c[0] + p.r, p.y1, p.c[2]]); }
      else if (p.t === 'mitt' || p.t === 'kbell' || p.t === 'orb' || p.t === 'ring') { add([p.c[0] - 14, p.c[1] - 14, (p.c[2] || 0) - 14]); add([p.c[0] + 14, p.c[1] + 14, (p.c[2] || 0) + 14]); }
      else if (p.t === 'item') add(p.c);
      else if (p.t === 'pad') { add([p.a[0], p.a[1], p.z0]); add([p.b[0], p.b[1], p.z1]); }
      else if (p.t === 'roll') { add([p.c[0], p.c[1], p.z0]); add([p.c[0], p.c[1], p.z1]); }
      else if (p.t === 'disc' || p.t === 'pulley') { add([p.c[0] - p.r, p.c[1] - p.r, p.z]); add([p.c[0] + p.r, p.c[1] + p.r, p.z]); }
      else if (p.t === 'stack' || p.t === 'box') { add([p.x0, p.y0, p.z0]); add([p.x1, p.y1, p.z1]); }
      else if (p.t === 'sph') { add([p.c[0] - p.r, p.c[1] - p.r, p.c[2] || 0]); add([p.c[0] + p.r, p.c[1] + p.r, p.c[2] || 0]); }
    });
    if (!xs.length) return bb;
    var o = { x0: bb.x0, x1: bb.x1, y0: bb.y0, y1: bb.y1 };
    o.x0 = Math.max(bb.x0 - mg, Math.min(bb.x0, Math.min.apply(null, xs) - 8));
    o.x1 = Math.min(bb.x1 + mg, Math.max(bb.x1, Math.max.apply(null, xs) + 8));
    o.y0 = Math.max(bb.y0 - (f ? 50 : 30), Math.min(bb.y0, Math.min.apply(null, ys) - 8));
    /* s.room — מקום לציוד שזז סביב הגוף (חבל קפיצה): [שמאל, ימין, למעלה] במבט מהצד */
    if (s.room) { o.y0 = Math.min(o.y0, s.room[2]); if (!pr.fr) { o.x0 = Math.min(o.x0, s.room[0]); o.x1 = Math.max(o.x1, s.room[1]); } }
    return o;
  }
  function holdOf(s) { var h = s.hold;
    if (s.gear && s.gear.bar && /^(plate|back|fbarback|fbarlow|fbarshort|hipbar|front)$/.test(h || '')) return null;
    return s.mach && MOWN[s.mach] && h && MOWN[s.mach].test(h) ? null : h; }
  /* זוויות שיש בהן מה לראות: שכיבה על הצד שצוירה מלפנים, מהצד נראית
     מהראש או מהרגליים — פס צר. לתרגילים כאלה רק מלפנים ומאחור */
  function viewsOf(s) {
    if (s.front && s.res.some(function (r) { return Math.abs(r.torso) >= 55; })) return ['front', 'back'];
    return VIEWS;
  }
  function vbounds(s, view) {
    s.__vbb = s.__vbb || {};
    if (s.__vbb[view]) return s.__vbb[view];
    var xs = [], ys = [];
    for (var k = 0; k < 24; k++) { var b = vframe(s, k / 24, view); Object.keys(b).forEach(function (j) { xs.push(b[j][0]); ys.push(b[j][1]); }); }
    var sup = supportOf(s); if (sup.bar != null) ys.push(sup.bar - 10);
    (s.ext || []).forEach(function (q) { var e = mProj(view).P(q); xs.push(e[0]); ys.push(e[1]); });
    var minY = Math.min.apply(null, ys) - L.head - 6, maxY = s.ground === false ? Math.max.apply(null, ys) + 10 : Math.max(4, Math.max.apply(null, ys) + 6);
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, hw = Math.max(70, (Math.max.apply(null, xs) - Math.min.apply(null, xs)) / 2 + 30);
    var vb = { x0: cx - hw, x1: cx + hw, y0: minY, y1: maxY };
    if (s.mach || s.gear) vb = mExt(s, view, vb);
    return (s.__vbb[view] = vb);
  }
  function drawView(cv, s, t, fill, lite) {
    var vw = s.view, fr = vw === 'front' || vw === 'back';
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height, bb = vbounds(s, vw);
    var sc = Math.min(W / (bb.x1 - bb.x0), H / (bb.y1 - bb.y0)) * 0.92;
    if (!fill) sc = Math.min(sc, (H / 330));
    var ox = W / 2 - (bb.x0 + bb.x1) / 2 * sc, oy = H / 2 - (bb.y0 + bb.y1) / 2 * sc;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    studio(cv, ctx, W, H, oy, sc);
    /* מהצד השני: אותה תמונה במראה (הדמות פונה שמאלה) */
    function base(c2) { if (vw === 'side2') c2.setTransform(-sc, 0, 0, sc, W - ox, oy); else c2.setTransform(sc, 0, 0, sc, ox, oy); c2.lineCap = 'round'; c2.lineJoin = 'round'; }
    base(ctx);
    EFF = effort(s, t);
    var nb = frame(s, t), J = lift(s, nb), b = project(J, vw === 'side2' ? 'side' : vw);
    if (vw === 'side2') { /* במראה הצד הקרוב מתחלף */ ['knee', 'ank', 'toe', 'elb', 'wr'].forEach(function (k) { var a = b[k + '1']; b[k + '1'] = b[k + '2']; b[k + '2'] = a; }); }
    function line(a, c2, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke(); }
    function rect(r, col) { ctx.fillStyle = col; ctx.fillRect(r[0], r[1], r[2], r[3]); }
    function circ(p, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill(); }
    function plateV(c) { rect([c[0] - 4, c[1] - 22, 8, 44], '#2A2A2F'); rect([c[0] - 3, c[1] - 21, 2, 42], '#4A4A52'); }
    function plateS(c, r) { r = r || 22; circ(c, r, '#2A2A2F'); ctx.strokeStyle = '#4A4A52'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c[0], c[1], r - 3.5, 0, Math.PI * 2); ctx.stroke(); circ(c, 4.5, '#B9B9C0'); }
    if (s.water != null) { ctx.fillStyle = C.water; ctx.fillRect(bb.x0 - 40, s.water, bb.x1 - bb.x0 + 80, -s.water + 40); }
    if (s.ground !== false) { line([bb.x0 - 30, 4], [bb.x1 + 30, 4], C.floor, 6); floorShadow(ctx, b); }
    var sup = supportOf(s), hc = fr ? b.hc : b.hip;
    /* מוט מתח / מקבילים מעל הידיים */
    if (sup.bar != null) line(fr ? [-86, sup.bar] : [hc[0] - 60, sup.bar], fr ? [86, sup.bar] : [hc[0] + 80, sup.bar], C.gear, 7);
    /* מתקנים: לפי העומק — מה שמאחורי הגוף עכשיו, מה שלפניו אחרי הגוף */
    var P3 = props3d(s), bodyD = depthOf(J.hc);
    function depthOf(q) { return vw === 'front' ? q[0] : vw === 'back' ? -q[0] : vw === 'side' ? q[2] : -q[2]; }
    function scr(x, y, z) { return vw === 'front' ? [-z, y] : vw === 'back' ? [z, y] : [x, y]; }
    function pDepth(p) {
      if (p.t === 'box') return depthOf([(p.x0 + p.x1) / 2, 0, 0]);
      if (p.t === 'slab') return depthOf([(p.a[0] + p.b[0]) / 2, 0, 0]);
      if (p.t === 'wall' || p.t === 'legs' || p.t === 'rodz' || p.t === 'rody' || p.t === 'sph' || p.t === 'dip') return depthOf([p.x, 0, 0]);
      return -1e9;
    }
    function drawProp(p) {
      ctx.globalAlpha = 1;
      if (p.t === 'box') {
        ctx.globalAlpha = p.a;
        if (fr) { rect([-p.z, p.y0, 2 * p.z, p.y1 - p.y0], p.col); ctx.globalAlpha = 1; rect([-p.z, p.y0, 2 * p.z, 2], 'rgba(255,255,255,.06)'); }
        else { rect([p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0], p.col); }
        ctx.globalAlpha = 1;
      } else if (p.t === 'slab') {
        if (fr) { var y0 = Math.min(p.a[1], p.b[1]) - p.w / 2, y1 = Math.max(p.a[1], p.b[1]) + p.w / 2; rect([-p.z, y0, 2 * p.z, y1 - y0], p.col); }
        else line(p.a, p.b, p.col, p.w);
      } else if (p.t === 'legs') {
        if (fr) { if (p.z) { line([-p.z, p.y], [-p.z, 0], C.gear, 6); line([p.z, p.y], [p.z, 0], C.gear, 6); } else line([0, p.y], [0, 0], C.gear, 6); }
        else line([p.x, p.y], [p.x, 0], C.gear, 6);
      } else if (p.t === 'sph') { var c = scr(p.x, p.y, 0); circ(c, p.r, p.col); }
      else if (p.t === 'rodz') { if (fr) line([-p.z, p.y], [p.z, p.y], C.gear, p.w); else circ([p.x, p.y], p.w / 2 + 1, C.gear); }
      else if (p.t === 'rody') { var q = scr(p.x, 0, 0); line([q[0], p.y0], [q[0], p.y1], p.col, p.w); }
      else if (p.t === 'dip') {
        /* מקבילים: שני מוטות לאורך הגוף, משני צדדיו */
        if (fr) { [-26, 26].forEach(function (z) { line([z, p.y], [z, 0], C.gear, 6); circ([z, p.y], 5, C.gear); }); }
        else { line([p.x - 70, p.y], [p.x + 10, p.y], C.gear, 7); line([p.x, p.y], [p.x, 0], C.gear, 6); }
      } else if (p.t === 'rails') {
        /* מסילות הסמית׳ — משני צדי המוט */
        if (fr) { [-58, 58].forEach(function (z) { line([z, -290], [z, 0], C.gear, 5); }); } else { line([b.wr1[0] - 30, -290], [b.wr1[0] - 30, 0], C.gear, 5); line([b.wr1[0] + 30, -290], [b.wr1[0] + 30, 0], C.gear, 5); }
      } else if (p.t === 'wall') {
        /* קיר בין המצלמה לדמות לא מצויר — הוא היה מסתיר אותה */
        if (fr) { ctx.globalAlpha = 0.45; rect([bb.x0 - 40, -330, bb.x1 - bb.x0 + 80, 330], C.gear); ctx.globalAlpha = 1; }
        else line([p.x, -330], [p.x, 0], C.gear, 8);
      }
      ctx.globalAlpha = 1;
    }
    var P3after = [];
    P3.forEach(function (p) {
      var d = pDepth(p);
      if (p.t === 'wall' && fr && d > bodyD) return;
      if (p.t === 'rails' || p.sup || d < bodyD - 4) drawProp(p); else P3after.push(p);
    });
    /* ציוד ביד: הכל לפי סוג האחיזה, בכל זווית */
    var h = holdOf(s), w = b.wr1, w2 = b.wr2, behind = vw === 'back';
    var BAR = h === 'plate' || h === 'fbarlow' || h === 'fbarshort', BACKBAR = h === 'back' || h === 'fbarback';
    var DB = h === 'hand' || h === 'hdb' || h === 'enddb' || h === 'fdbv' || h === 'onedb' || h === 'kb';
    var CAB = h === 'cable' || h === 'xcable' || h === 'latbar' || h === 'facerope' || h === 'handle';
    function bar(pre) {
      if (fr) {
        if (BAR && pre === behind) { line([w[0] + (w[0] > w2[0] ? 26 : -26), w[1]], [w2[0] + (w2[0] > w[0] ? 26 : -26), w2[1]], '#A9A9B0', 4); plateV([w[0] + (w[0] > w2[0] ? 22 : -22), w[1]]); plateV([w2[0] + (w2[0] > w[0] ? 22 : -22), w2[1]]); }
        if (BACKBAR && pre === !behind) { var y = b.sc[1] + 4; line([-80, y], [80, y], '#A9A9B0', 4); plateV([-74, y]); plateV([74, y]); }
      } else if (!pre) {
        if (BAR) plateS(w, s.plateR); if (BACKBAR) plateS([b.sh[0] - 4, b.sh[1] + 2]);
      }
    }
    bar(true);
    if (CAB && !fr && h !== 'handle') {
      var an = h === 'latbar' ? [w[0], -330] : h === 'xcable' ? [w[0] - 6, -270] : h === 'facerope' ? [w[0] + 130, b.head[1]] : s.cable ? [s.cable[0], s.cable[1]] : [w[0] + 120, w[1]];
      line(w, an, C.eq, 2.5); circ(an, 7, C.gear);
    }
    if (CAB && fr && h !== 'handle' && pre_cable()) {}
    function pre_cable() {
      var an = h === 'latbar' ? [0, -330] : h === 'xcable' ? null : s.cable ? [0, s.cable[1]] : [0, (w[1] + w2[1]) / 2];
      if (!an) return false;
      if (vw === 'front') return false;
      line(w, an, C.eq, 2.5); line(w2, an, C.eq, 2.5); circ(an, 7, C.gear); return true;
    }
    /* הגוף */
    handCtx(s, b, false);
    if (s.mach || s.gear) mDraw(ctx, s, J, vw, 'back');
    /* זרוע תלת-ממד שנמצאת בצד השני של הגו (ידיים מול החזה במבט מאחור) מצוירת לפניו */
    if (fr && J.a3) ARMB = (vw === 'back' ? ['R', 'L'] : ['L', 'R']).map(function (k) { var sg = vw === 'back' ? 1 : -1, r = J.sc[0]; return sg * (J['wr' + k][0] - r) > 9 && sg * (J['elb' + k][0] - r) > -4; });
    /* שכיבת סמיכה מלפנים / מאחור: הרגליים רחוקות (או קרובות) בעומק והבהונות על הרצפה.
       בלי ההכהיה הדמות נראתה כאילו היא כורעת עם הידיים למטה */
    if (fr && s.p === 'pushup') { [['ank1', 'toe1'], ['ank2', 'toe2']].forEach(function (q) { var a = b[q[0]], d = b[q[1]][1] - a[1] - 5; if (d > 0) b[q[0]] = [a[0], a[1] + d]; });
      /* כשהגוף מקביל לרצפה הירך פונה אל הצופה — שני הצדדים בגובה אחד, כדי שהמכנסיים לא יתעקמו */
      b.hip2 = [b.hip2[0], b.hip2[1] + 2]; b.knee1 = [b.knee1[0], Math.max(b.knee1[1], b.hip[1] + 6)]; b.knee2 = [b.knee2[0], Math.max(b.knee2[1] + 2, b.hip2[1] + 6)];
      FARL = vw === 'front'; }
    if (fr) bodyFrontDraw(ctx, b, s.mus || [], vw === 'back'); else bodySide(ctx, b, s.mus || []);
    ARMB = null; FARL = false;
    P3after.forEach(drawProp);
    if (s.mach || s.gear) mDraw(ctx, s, J, vw, 'front');
    bar(false);
    if (CAB && fr && vw === 'front' && h !== 'handle') { var an2 = h === 'latbar' ? [0, -330] : s.cable ? [0, s.cable[1]] : [0, (w[1] + w2[1]) / 2 - 10]; line(w, an2, C.eq, 2.5); line(w2, an2, C.eq, 2.5); }
    if (DB) {
      [w, w2].forEach(function (q) {
        if (h === 'kb') { kbDraw(ctx, q); return; }
        dbDraw(ctx, q, fr);
      });
    }
    if (h === 'handle') line([w[0] - 8, w[1]], [w2[0] + 8, w2[1]], '#A9A9B0', 4);
    /* שאר הציוד בכל זווית (דצמבר 2026) — קודם נעלם בזוויות שאינן המקור */
    var mid = [(w[0] + w2[0]) / 2, (w[1] + w2[1]) / 2], am = [(b.ank1[0] + b.ank2[0]) / 2, Math.max(b.ank1[1], b.ank2[1])];
    function dbV(q) { rect([q[0] - 2.5, q[1] - 11, 5, 22], '#A9A9B0'); rect([q[0] - 8, q[1] - 15, 16, 7], '#2A2A2F'); rect([q[0] - 8, q[1] + 8, 16, 7], '#2A2A2F'); }
    if (h === 'ball') circ(fr ? [mid[0], mid[1] - 6] : [w[0] + 4, w[1] - 4], 16, C.eq);
    else if (h === 'goblet') { if (fr) dbV(mid); else { line([w[0] - 10, w[1]], [w[0] + 10, w[1]], '#A9A9B0', 3.2); rect([w[0] - 16, w[1] - 8, 7, 16], '#2A2A2F'); rect([w[0] + 9, w[1] - 8, 7, 16], '#2A2A2F'); } }
    else if (h === 'hand1') { if (fr) dbV(w); else { line([w[0] - 10, w[1]], [w[0] + 10, w[1]], '#A9A9B0', 3.2); rect([w[0] - 16, w[1] - 8, 7, 16], '#2A2A2F'); rect([w[0] + 9, w[1] - 8, 7, 16], '#2A2A2F'); } }
    else if (h === 'hkb') [w, w2].forEach(function (q) { circ([q[0], q[1] + 9], 9, C.eq); });
    else if (h === 'smallplate') { if (fr) { rect([mid[0] - 3, mid[1] - 12, 6, 24], '#2A2A2F'); } else plateS(mid, 11); }
    else if (h === 'wheel') { if (fr) { rect([mid[0] - 4, mid[1] - 10, 8, 22], '#2A2A2F'); line([mid[0] - 14, mid[1]], [mid[0] + 14, mid[1]], '#A9A9B0', 3); } else { circ([w[0], w[1] + 1], 11, '#2A2A2F'); circ([w[0], w[1] + 1], 3.2, C.eq); } }
    else if (h === 'trxhands') { [w, w2].forEach(function (q) { line(q, fr ? [0, -330] : [q[0] + 20, -330], C.eq, 2.5); }); }
    else if (h === 'trxfeet') { [b.ank1, b.ank2].forEach(function (q) { line(q, fr ? [0, -330] : [q[0] + 10, -330], C.eq, 2.5); }); }
    else if (h === 'ballfeet') circ(fr ? [am[0], am[1] + 20] : [b.ank1[0] + 4, b.ank1[1] + 20], 22, C.gear);
    else if (h === 'ballunder') circ(fr ? [mid[0], mid[1] + 24] : [w[0] + 2, w[1] + 24], 24, C.gear);
    else if (h === 'lmine') { line(fr ? mid : w, fr ? [0, -2] : [240, -2], C.eqDark || '#A9A9B0', 4.5); if (fr) plateV(mid); else plateS(w, 14); }
    else if (h === 'stick') { var sv = [w2[0] - w[0], w2[1] - w[1]]; line([w[0] - sv[0] * 0.4, w[1] - sv[1] * 0.4], [w2[0] + sv[0] * 0.4, w2[1] + sv[1] * 0.4], C.eq, 3.5); }
    else if (h === 'kneepad') { if (fr) rect([Math.min(b.knee1[0], b.knee2[0]) - 12, b.knee1[1] - 16, Math.abs(b.knee1[0] - b.knee2[0]) + 24, 8], C.eq); else rect([b.knee1[0] - 16, b.knee1[1] - 16, 30, 8], C.eq); }
    else if (h === 'pad' || h === 'footdb') { if (fr) rect([Math.min(b.ank1[0], b.ank2[0]) - 10, b.ank1[1] - 5, Math.abs(b.ank1[0] - b.ank2[0]) + 20, 10], C.eq); else circ(b.ank1, 9, C.eq); }
    else if (h === 'hipbar') { if (fr) { var hy = b.hc[1] - 13; line([-80, hy], [80, hy], '#A9A9B0', 4); plateV([-74, hy]); plateV([74, hy]); } else plateS([b.hip[0], b.hip[1] - 13], 15); }
    else if (h === 'band') { ctx.setLineDash([6, 5]); var ba = fr ? [0, s.cable ? s.cable[1] : w[1]] : (s.cable || [w[0] + 120, w[1]]); line(w, ba, BAND, 3); if (fr) line(w2, ba, BAND, 3); ctx.setLineDash([]); }
    else if (h === 'bandback') { ctx.setLineDash([6, 5]); line(w, fr ? b.sh : [b.sh[0] - 30, b.sh[1]], BAND, 3); if (fr) line(w2, b.sh2, BAND, 3); ctx.setLineDash([]); }
    else if (h === 'bandknee' || h === 'bandank') { ctx.setLineDash([6, 5]); line(h === 'bandank' ? b.ank1 : mMid(b.knee1, b.ank1), h === 'bandank' ? b.ank2 : mMid(b.knee2, b.ank2), BAND, 3); ctx.setLineDash([]); }
    else if (/band/.test(h || '')) { ctx.setLineDash([6, 5]); line(w, b.ank1, BAND, 3); line(w2, b.ank2, BAND, 3); ctx.setLineDash([]); }
    if (!lite && s.res.length === 2 && !EXPL[s.p] && !s.noTrail) {
      var key = '__trail_' + vw;
      if (!s[key]) {
        var pts = []; for (var j = 0; j <= 72; j++) { var q = vframe(s, j / 72, vw === 'side2' ? 'side' : vw); pts.push(BAR || DB || CAB || BACKBAR || s.trk ? (BACKBAR ? (fr ? q.sc : q.sh) : q.wr1) : (fr ? q.sc : q.sh)); }
        var lo = [1e9, 1e9], hi = [-1e9, -1e9]; pts.forEach(function (p) { lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[1])]; hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[1])]; });
        s[key] = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) > 14 ? pts : [];
      }
      var T = s[key];
      if (T.length) {
        ctx.save(); ctx.globalAlpha = 0.38; ctx.strokeStyle = MC; ctx.lineWidth = 1.6; ctx.setLineDash([2.5, 4]); ctx.beginPath(); ctx.moveTo(T[0][0], T[0][1]);
        for (var i = 1; i < T.length; i++) ctx.lineTo(T[i][0], T[i][1]); ctx.stroke(); ctx.setLineDash([]);
        var cur = BAR || DB || CAB || BACKBAR || s.trk ? (BACKBAR ? (fr ? b.sc : b.sh) : w) : (fr ? b.sc : b.sh);
        ctx.globalAlpha = 0.95; ctx.shadowColor = 'rgba(242,140,56,0.9)'; ctx.shadowBlur = 10; ctx.fillStyle = '#FFD2A6'; ctx.beginPath(); ctx.arc(cur[0], cur[1], 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
  }
  /* הצד השני / מאחור של תרגיל שצויר מלפנים: אותו ציור במראה, עם הספסלים
     והציוד המקוריים. שאר הזוויות — הקרנה מתלת-ממד (drawView) */
  function draw(cv, s, t, fill, lite) {
    var vw = s.view, nat = nativeView(s);
    if (!vw || vw === nat) return drawNative(cv, s, t, fill, lite, false);
    if (nat === 'side' && vw === 'side2') return drawNative(cv, s, t, fill, lite, true);
    if ((nat === 'front' && vw === 'back') || (nat === 'back' && vw === 'front')) {
      var ob = s.back; s.back = vw === 'back';
      try { return drawNative(cv, s, t, fill, lite, true); } finally { s.back = ob; }
    }
    LITE = !!lite; PH = t; CURP = s.p; useFig(s.fig || FIG_DEF);
    return drawView(cv, s, t, fill, lite);
  }
  /* משקולת יד משושה וקטלבל — בכל הזוויות (דצמבר 2026). ראש משושה עם פאות,
     ידית כרום עם חריטה, וקטלבל עם גוף עגול, בסיס שטוח וידית קשת */
  function rrect(ctx, x, y, w, h, r, col) { ctx.fillStyle = col; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); }
  function dbDraw(ctx, q, vert) {
    ctx.save(); ctx.lineCap = 'round';
    var hl = vert ? [[q[0], q[1] - 10], [q[0], q[1] + 10]] : [[q[0] - 10, q[1]], [q[0] + 10, q[1]]];
    ctx.strokeStyle = '#C3C7CF'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(hl[0][0], hl[0][1]); ctx.lineTo(hl[1][0], hl[1][1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.setLineDash([1.2, 1.4]); ctx.beginPath(); ctx.moveTo(hl[0][0], hl[0][1]); ctx.lineTo(hl[1][0], hl[1][1]); ctx.stroke(); ctx.setLineDash([]);
    [-1, 1].forEach(function (sg) {
      var cx = vert ? q[0] : q[0] + sg * 13, cy = vert ? q[1] + sg * 13 : q[1], w = vert ? 18 : 8.5, h = vert ? 8.5 : 18;
      rrect(ctx, cx - w / 2 - 0.8, cy - h / 2 - 0.8, w + 1.6, h + 1.6, 2.4, 'rgba(8,8,10,.55)'); rrect(ctx, cx - w / 2, cy - h / 2, w, h, 2, '#26272D');
      ctx.fillStyle = '#41434B';
      if (vert) { ctx.fillRect(cx - w / 2 + 4.5, cy - h / 2 + 1, 1.3, h - 2); ctx.fillRect(cx + w / 2 - 5.8, cy - h / 2 + 1, 1.3, h - 2); }
      else { ctx.fillRect(cx - w / 2 + 1, cy - h / 2 + 4.5, w - 2, 1.3); ctx.fillRect(cx - w / 2 + 1, cy + h / 2 - 5.8, w - 2, 1.3); }
    });
    ctx.restore();
  }
  function kbDraw(ctx, q) {
    ctx.save(); ctx.lineCap = 'round';
    var c = [q[0], q[1] + 15];
    ctx.strokeStyle = '#2E3036'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(c[0] - 8, c[1] - 6); ctx.bezierCurveTo(c[0] - 9, q[1] - 6, c[0] + 9, q[1] - 6, c[0] + 8, c[1] - 6); ctx.stroke();
    ctx.fillStyle = 'rgba(8,8,10,.55)'; ctx.beginPath(); ctx.arc(c[0], c[1], 12.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2A2B31'; ctx.beginPath(); ctx.arc(c[0], c[1], 11.6, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(c[0] - 8, c[1] + 6, 16, 5.6);
    ctx.strokeStyle = '#4A4C55'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(c[0], c[1], 8.5, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    ctx.restore();
  }
  function drawNative(cv, s, t, fill, lite, mir) {
    LITE = !!lite; PH = t; CURP = s.p; useFig(s.fig || FIG_DEF);
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var bb = s.bb, sc = Math.min(W / (bb.x1 - bb.x0), H / (bb.y1 - bb.y0)) * 0.92;
    if (!fill) sc = Math.min(sc, (H / 330));   // דמות לא מתנפחת בתבניות קטנות (fill — בסרטון, למלא את המסגרת)
    var ox = W / 2 - (bb.x0 + bb.x1) / 2 * sc, oy = H / 2 - (bb.y0 + bb.y1) / 2 * sc;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    studio(cv, ctx, W, H, oy, sc);
    var msc = mir ? -sc : sc, mox = mir ? W - ox : ox;
    ctx.setTransform(msc, 0, 0, sc, mox, oy);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var b = frame(s, t), lw = 9;
    EFF = effort(s, t);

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
    if (s.ground !== false) { line([bb.x0 - 30, 4], [bb.x1 + 30, 4], C.floor, 6); floorShadow(ctx, b); }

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
      else if (p.k === 'fback') { rect([-24, -174, 48, 98], C.pad); line([0, -76], [0, -60], C.gear, 6); }
      else if (p.k === 'fbar') { line([-86, p.y], [86, p.y], C.gear, 7); line([-86, p.y], [-86, p.y - 40], C.gear, 6); line([86, p.y], [86, p.y - 40], C.gear, 6); }
      else if (p.k === 'ipad') { line(p.a, p.b, C.pad, 13); line([p.a[0] + 4, p.a[1]], [p.a[0] + 4, 0], C.gear, 6); line([p.a[0] - 26, 0], [p.a[0] + 30, 0], C.gear, 6); }
      else if (p.k === 'plate') rect(p.r, C.gear);
      else if (p.k === 'pad') { rect([-30, -150, 60, 10], C.gear); }
    });

    /* צל על הרצפה — בלעדיו הדמות נראית מרחפת */
    if (s.ground !== false) {
      var fx = s.on2 ? b.ank2[0] + 6 : (b.ank1[0] + b.ank2[0] + b.toe1[0]) / 3, fy = Math.max(b.ank1[1], b.ank2[1]);
      if (fy > -14) { ctx.globalAlpha = 0.28; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(fx, 4, 42, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    }
    /* גוף עם נפח: כל איבר הוא צורה שמצטרת לכיוון המפרק (ירך עבה וברך
       צרה, זרוע ואמה), והצד הרחוק בגוון כהה ולא שקוף — שקיפות יצרה
       חפיפות מוזרות במקום שהגפיים נחצות. */
    var mJ = s.mach || s.gear ? lift(s, b) : null, mV = s.front ? (s.back ? 'back' : 'front') : 'side';
    handCtx(s, b, mir);
    if (mJ) mDraw(ctx, s, mJ, mV, 'back');
    /* סיבוב באוויר סביב ציר הגוף (סקוואט קפיצה עם סיבוב): מהצד הגוף מצטמצם לרוחב ומתהפך */
    if (s.spin) { var sk = s.spin(t); sk = Math.abs(sk) < 0.3 ? (sk < 0 ? -0.3 : 0.3) : sk; ctx.save(); ctx.scale(sk, 1); }
    if (s.front) drawFront(ctx, b, s, C); else bodySide(ctx, b, s.mus || []);
    if (s.spin) ctx.restore();
    if (mJ) mDraw(ctx, s, mJ, mV, 'front');
    function finish() {
      /* מסלול רק בתנועות של שתי תנוחות (הלוך-חזור) — בקפיצות ובתנועות מורכבות הוא לולאה שמסתירה */
      if (!lite && s.res.length === 2 && !EXPL[s.p]) trail(ctx, s, t, b);
    }
    if (s.front) { frontHolds(ctx, b, s, t, line, rect, circ, plate); return finish(); }

    var h = holdOf(s), w = b.hand1 || b.wr1, w2 = b.hand2 || b.wr2;
    /* המוט במרכז כף היד ולא בשורש כף היד */
    function palm(e, q) { var v = unit([q[0] - e[0], q[1] - e[1]]); return [q[0] + v[0] * 5, q[1] + v[1] * 5]; }
    if (h === 'plate') { w = palm(b.elb1, b.wr1); w2 = palm(b.elb2, b.wr2); line([w[0] - 4, w[1]], [w2[0] + 4, w2[1]], C.eqDark, 4); plate(w, s.plateR); }
    else if (h === 'smallplate') plate(w, 11);
    else if (h === 'stick') {
      /* מקל באורך כפליים מהאחיזה; מהצד הוא מתקצר ככל שהוא פונה אל הצופה */
      var mx = (w[0] + w2[0]) / 2, my = (w[1] + w2[1]) / 2;
      line([mx + (w[0] - mx) * 1.8 - 2, my + (w[1] - my) * 1.8], [mx + (w2[0] - mx) * 1.8 + 2, my + (w2[1] - my) * 1.8], C.eq, 3.5);
    }
    else if (h === 'back') { plate(add(b.sh, dir(s.res[0].torso - 90), 8)); }
    else if (h === 'hand') dbDraw(ctx, w, false);
    else if (h === 'kb') kbDraw(ctx, w);
    else if (h === 'onedb') {
      /* משקולת אחת בשתי הידיים: הכפות מתחת לצלחת העליונה, המשקולת בהמשך האמה */
      var ov = unit([w[0] - b.elb1[0], w[1] - b.elb1[1]]), on = [-ov[1], ov[0]], c0 = [w[0] + ov[0] * 3, w[1] + ov[1] * 3], c1 = [w[0] + ov[0] * 21, w[1] + ov[1] * 21];
      line(c0, c1, '#A9A9B0', 3.2);
      [c0, c1].forEach(function (c) { line([c[0] - on[0] * 8, c[1] - on[1] * 8], [c[0] + on[0] * 8, c[1] + on[1] * 8], '#2A2A2F', 7); });
    }
    else if (h === 'bandpair') {
      /* גומייה בין שתי הידיים — מהצד היא חוצה את הגוף, נראית קצרה */
      var bv = unit([w2[0] - w[0] || -0.8, w2[1] - w[1] || 0.6]);
      ctx.setLineDash([5, 4]); line([w[0] - bv[0] * 8, w[1] - bv[1] * 8], [w2[0] + bv[0] * 8, w2[1] + bv[1] * 8], '#E0533D', 3.4); ctx.setLineDash([]);
    }
    else if (h === 'ball') circ([w[0] + 4, w[1] - 4], 16, C.eq, true);
    else if (h === 'cable' || h === 'anklecable') { var from = h === 'anklecable' ? b.ank2 : w; line(from, s.cable, C.eq, 2.5); circ(s.cable, 7, C.gear, true); }
    else if (h === 'ankleband' || h === 'bandleg' || h === 'bandneck') {
      /* גומייה: מהקרסול אל עמוד / מרגל הכיסא אל הקרסול / מתחת לכפות הרגליים אל העורף */
      ctx.setLineDash([6, 5]);
      if (h === 'ankleband') line(b.ank2, s.cable, BAND, 3.2);
      else if (h === 'bandleg') line(b.ank1, [-24, -10], BAND, 3.2);
      else { line([b.ank1[0] + 6, b.ank1[1]], [b.sh[0] - 4, b.sh[1] - 6], BAND, 3.2); }
      ctx.setLineDash([]);
      if (h === 'ankleband') circ(s.cable, 5, C.gear, true);
    }
    else if (h === 'band' || h === 'bandback') { ctx.setLineDash([6, 5]); line(w, h === 'band' ? (s.cable || [w[0] + 120, w[1]]) : [b.sh[0] - 30, b.sh[1]], C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'bandtoe') { ctx.setLineDash([6, 5]); line(w, [(b.ank1[0] + b.toe1[0] * 2) / 3, (b.ank1[1] + b.toe1[1] * 2) / 3], C.eq, 3); ctx.setLineDash([]); }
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
    else if (h === 'ballunder') { circ([w[0] + 2, w[1] + 24], 24, C.gear, true); }
    else if (h === 'lmine') {
      /* לנדמיין: המוט נשען על ציר ברצפה מאחור, הצלחת בקצה שבידיים */
      /* הציר על הרצפה מול המתאמן; הקצה עם הצלחת בידיים */
      var pv = [240, -2], lv = unit([w[0] - pv[0], w[1] - pv[1]]); line(pv, [w[0] + lv[0] * 16, w[1] + lv[1] * 16], C.eqDark, 4.5); circ(pv, 5, C.gear, true); plate([w[0] + lv[0] * 12, w[1] + lv[1] * 12], 14); }
    else if (h === 'wheel') { circ([w[0], w[1] + 1], 11, '#2A2A2F', true); ctx.strokeStyle = C.eq; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(w[0], w[1] + 1, 9.5, 0, Math.PI * 2); ctx.stroke(); circ([w[0], w[1] + 1], 3.2, C.eq, true); }
    return finish();
  }

  /* ---------- דמות מלפנים ---------- */
  /* פלטה בשתי ידיים מלפנים (היילו). כשהיא עוברת מאחורי הראש היא
     מצוירת לפני הגוף, ולכן הראש מסתיר אותה */
  function haloBack(b) { return (b.wr1[1] + b.wr2[1]) / 2 < b.head[1] - 4; }
  function haloPlate(ctx, b, kb) {
    var x = (b.wr1[0] + b.wr2[0]) / 2, y = (b.wr1[1] + b.wr2[1]) / 2;
    /* קטלבל הפוך: אוחזים בצדי הידית והכדור למעלה */
    if (kb) { ctx.save(); ctx.translate(x, y); ctx.scale(1.15, -1.15); kbDraw(ctx, [0, -4]); ctx.restore(); return; }
    [[18, '#4A4A52'], [16, '#2A2A2F'], [10, '#3A3B42'], [3.4, '#A9A9B0']].forEach(function (q) { ctx.fillStyle = q[1]; ctx.beginPath(); ctx.arc(x, y, q[0], 0, Math.PI * 2); ctx.fill(); });
  }
  function drawFront(ctx, b, s, C) {
    var fr = s.back && (holdOf(s) === 'facerope' || s.hold === 'faceband');
    if (fr) {
      /* מכונת הכבלים מול המתאמן — מאחוריו מבחינתנו. החבל יוצא מהגלגלת
         בגובה הפנים אל שתי הידיים */
      var an = [0, b.head[1] + 4];
      ctx.fillStyle = C.gear; ctx.fillRect(-7, an[1] - 120, 14, -an[1] + 120);
      ctx.fillStyle = C.eqDark || C.gear; ctx.beginPath(); ctx.arc(an[0], an[1], 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.hold === 'faceband' ? '#E0533D' : C.eq; ctx.lineWidth = 2.6; if (s.hold === 'faceband') ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(b.wr1[0], b.wr1[1]); ctx.lineTo(an[0], an[1]); ctx.lineTo(b.wr2[0], b.wr2[1]); ctx.stroke(); ctx.setLineDash([]);
    }
    /* ציוד שנמצא בין הדמות לבין הצד הרחוק — מצויר לפני הגוף */
    var h = holdOf(s), W1 = b.wr1, W2 = b.wr2;
    function fl(a, c, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    function plateV(c) { ctx.fillStyle = '#2A2A2F'; ctx.fillRect(c[0] - 4, c[1] - 22, 8, 44); ctx.fillStyle = '#4A4A52'; ctx.fillRect(c[0] - 3, c[1] - 21, 2, 42); }
    function barAcross(y, half) { fl([-half, y], [half, y], '#A9A9B0', 4); plateV([-half + 6, y]); plateV([half - 6, y]); }
    if (h === 'latbar') { var mid = [(W1[0] + W2[0]) / 2, (W1[1] + W2[1]) / 2]; fl(mid, [0, -340], C.eq, 2.5); ctx.fillStyle = C.gear; ctx.beginPath(); ctx.arc(0, -340, 8, 0, Math.PI * 2); ctx.fill();
      fl([W1[0] + 14, W1[1]], [W2[0] - 14, W2[1]], '#A9A9B0', 4.5); }
    else if (h === 'smallplate' && haloBack(b)) haloPlate(ctx, b, s.kbell);
    else if (h === 'fbarlow') barAcross((W1[1] + W2[1]) / 2, 74);
    else if (h === 'fbarback') barAcross(b.sc[1] + 4, 80);
    else if (h === 'fband') { ctx.setLineDash([6, 5]); var kn = [(b.knee1[0] + b.knee2[0]) / 2, (b.knee1[1] + b.knee2[1]) / 2];
      fl([-10, -300], kn, BAND, 3.4); fl([10, -300], kn, BAND, 3.4); ctx.setLineDash([]); }
    bodyFrontDraw(ctx, b, s.mus || [], !!s.back);
    if (fr) [b.wr1, b.wr2].forEach(function (q) { ctx.fillStyle = '#2A2A2F'; ctx.beginPath(); ctx.arc(q[0], q[1] + 4, 3.4, 0, Math.PI * 2); ctx.fill(); });
  }
  function frontHolds(ctx, b, s, t, line, rect, circ, plate) {
    var h = holdOf(s), w = b.wr1, w2 = b.wr2;
    function db(q) { dbDraw(ctx, q, true); }
    if (h === 'hand') { db(w); db(w2); }
    else if (h === 'hand1') db(w);
    else if (h === 'sidecable' || h === 'sideband') { if (h === 'sideband') ctx.setLineDash([6, 5]);
      line(w, [w[0] - 130, w[1]], C.eq, 2.5); ctx.setLineDash([]); circ([w[0] - 130, w[1]], 7, C.gear, true); }
    else if (h === 'kneepad') { rect([b.knee1[0] + 4, b.knee1[1] - 12, 8, 24], C.eq); rect([b.knee2[0] - 12, b.knee2[1] - 12, 8, 24], C.eq); }
    else if (h === 'smallplate') { if (!haloBack(b)) haloPlate(ctx, b, s.kbell); }
    else if (h === 'hammer') {
      /* פטיש שאוחזים בקצה הידית: הראש רחוק מהיד, ונוטה עם סיבוב האמה */
      var hv = unit([b.hand1[0] - w[0], b.hand1[1] - w[1]]), hn = [-hv[1], hv[0]], ht = [w[0] + hv[0] * 46, w[1] + hv[1] * 46];
      line([w[0] - hv[0] * 7, w[1] - hv[1] * 7], ht, '#B98A55', 4.5);
      line([ht[0] - hn[0] * 10, ht[1] - hn[1] * 10], [ht[0] + hn[0] * 10, ht[1] + hn[1] * 10], '#A9A9B0', 9); }
    else if (h === 'goblet') { circ([(w[0] + w2[0]) / 2, (w[1] + w2[1]) / 2 + 10], 13, C.eq, true); }
    else if (h === 'cable') { line(w, [w[0] - 60, 0], C.eq, 2.5); circ([w[0] - 60, -4], 7, C.gear, true); }
    else if (h === 'band') { ctx.setLineDash([6, 5]); line(w, w2, C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'bandank') { ctx.setLineDash([6, 5]); line(b.ank1, b.ank2, C.eq, 3); ctx.setLineDash([]); }
    else if (h === 'xcable') {
      /* קרוס אובר: עמודי כבלים משני הצדדים, גלגלת גבוהה */
      [[w, 150], [w2, -150]].forEach(function (p) { var top = [p[1], -268]; line([p[1], -290], [p[1], 0], C.gear, 6); line(p[0], top, C.eq, 2.5); circ(top, 7, C.gear, true); circ(p[0], 3.4, '#2A2A2F', true); });
    }
    else if (h === 'hdb') {
      /* משקולת באחיזה עליונה — הידית לרוחב */
      [w, w2].forEach(function (q) { line([q[0] - 11, q[1] - 3], [q[0] + 11, q[1] - 3], '#A9A9B0', 3.2);
        rect([q[0] - 17, q[1] - 11, 6, 16], '#2A2A2F'); rect([q[0] + 11, q[1] - 11, 6, 16], '#2A2A2F'); });
    }
    else if (h === 'hband') { ctx.setLineDash([6, 5]); [w, w2].forEach(function (q) { line(q, [q[0] > 0 ? 176 : -176, -214], '#E0533D', 3.2); }); ctx.setLineDash([]); }
    else if (h === 'hcable') { [[w, 160], [w2, -160]].forEach(function (q) { var an = [q[1], b.sc[1] - 2]; line([q[1], -300], [q[1], 0], C.gear, 6); line(q[0], an, C.eq, 2.5); circ(an, 7, C.gear, true); }); }
    else if (h === 'hkb') { [w, w2].forEach(function (q) { circ([q[0], q[1] + 9], 9, C.eq, true); }); }
    else if (h === 'enddb') { [w, w2].forEach(function (q) { circ([q[0], q[1] + 4], 9, '#2A2A2F', true); circ([q[0], q[1] + 4], 4, '#4A4A52', true); }); }
    else if (h === 'fbarshort') { line([w[0] + 24, w[1] - 2], [w2[0] - 24, w2[1] - 2], '#A9A9B0', 4); }
    else if (h === 'fdbv') { var m = [(w[0] + w2[0]) / 2, (w[1] + w2[1]) / 2 + 6]; rect([m[0] - 2.5, m[1] - 10, 5, 26], '#A9A9B0'); rect([m[0] - 10, m[1] - 14, 20, 8], '#2A2A2F'); rect([m[0] - 10, m[1] + 14, 20, 8], '#2A2A2F'); }
    else if (h === 'bandfeet') { ctx.setLineDash([6, 5]); line(b.ank1, w, BAND, 3); line(b.ank2, w2, BAND, 3); line(b.ank1, b.ank2, BAND, 3); ctx.setLineDash([]); }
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
  var MC = '#F28C38', BAND = '#E0533D', CURP = '', EFF = 1, ARMB = null, FARL = false;
  var SK = {
    skin: '#D9A47E', skinFar: '#9C6B4E', line: '#131317',
    shirt: '#EFE6D8', shirtFar: '#A99C8C', shorts: '#6E4D34', shortsFar: '#4A3324',
    shoe: '#EDEDED', shoeFar: '#8E9096', sole: '#2A2B30', sock: '#C9CCD3', sockFar: '#7D8087', hair: '#2E1E14', hairLine: '#6A4A35',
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
    shoe:  [[0, 5.2, 4.6], [0.09, 6.5, 4.6], [0.22, 6.6, 4.6], [0.34, 5.9, 4.6], [0.52, 4.6, 4.6], [0.74, 3.5, 4.5], [0.9, 2.9, 4.1], [1, 2.1, 3.3]],
    /* מלפנים: "קדימה" = הצד החיצוני של הגפה */
    fthigh: [[0, 10, 8.5], [0.3, 10.2, 8.5], [0.7, 8, 7.2], [1, 6.2, 5.9]],
    fshin:  [[0, 6, 6], [0.25, 7.4, 6.8], [0.6, 5, 4.6], [1, 3.4, 3.4]],
    fuarm:  [[0, 7.4, 6.2], [0.3, 7.2, 6.2], [0.7, 5.6, 5.2], [1, 4.4, 4.4]],
    ftorso: [[-0.18, 17, 17], [0, 19, 19], [0.15, 17, 17], [0.38, 14.5, 14.5], [0.6, 16.5, 16.5], [0.8, 19.5, 19.5],
             [0.93, 21.5, 21.5], [0.99, 21, 21], [1.03, 15, 15], [1.06, 9.6, 9.6], [1.085, 6.8, 6.8], [1.1, 5.4, 5.4]]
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
         /* דצמבר 2026, לבקשת אראל: דמות שרירית יותר — כתף עגולה, דו-ראשי
            ותלת-ראשי בולטים, אמה, ארבע ראשי ותאומים, חזה וגב רחבים ומותן צר */
         kt: Object.assign({}, KT0, {
           uarm: [[0, 8.4, 8.6], [0.1, 10.4, 10.3], [0.2, 10.5, 10.2], [0.34, 9.2, 8.8], [0.54, 9.8, 9.4], [0.77, 7.2, 6.8], [1, 5, 5]],
           farm: [[0, 6, 6], [0.18, 7.2, 6.4], [0.45, 6.1, 5.2], [0.8, 4.2, 3.8], [1, 3.3, 3.3]],
           thigh: [[0, 10.8, 10.8], [0.28, 11.8, 10.6], [0.6, 10.2, 8.8], [0.88, 7.6, 6.6], [1, 6.2, 6]],
           shin:  [[0, 6.2, 6], [0.14, 5.4, 8.4], [0.32, 5, 9.2], [0.56, 4.4, 6.2], [0.85, 3.5, 3.7], [1, 3.3, 3.3]],
           torso: [[-0.19, 2.5, 5.5], [-0.12, 7.5, 13.5], [-0.05, 10, 16.5], [0, 11, 17.5], [0.12, 11.5, 14.5], [0.3, 11.5, 10.5],
                   [0.45, 12, 12.5], [0.62, 15.5, 15.5], [0.76, 19.5, 16.5], [0.9, 16, 15], [1, 11, 11], [1.06, 7, 6]],
           /* 24.12.2026: מלפנים — טרפז שעולה אל הצוואר (1.03–1.1), ודלתא בצד החיצוני
              של הזרוע עם בית שחי צר, כך שהחזה שבין הזרועות רחב יותר */
           ftorso: [[-0.18, 16.5, 16.5], [0, 18, 18], [0.15, 15.5, 15.5], [0.38, 13.8, 13.8], [0.6, 18, 18], [0.8, 23.5, 23.5],
                    [0.93, 26, 26], [0.99, 25, 25], [1.03, 18, 18], [1.06, 11.5, 11.5], [1.085, 7.8, 7.8], [1.1, 5.8, 5.8]],
           fuarm: [[0, 7.4, 4.2], [0.08, 10.2, 5.3], [0.17, 10.9, 5.8], [0.28, 10.2, 6.4], [0.4, 8.8, 6.9], [0.56, 9.2, 7.5], [0.78, 6.6, 6], [1, 4.9, 4.9]],
           fthigh: [[0, 11.2, 9.6], [0.3, 11.8, 9.6], [0.7, 9.2, 8], [1, 6.6, 6.2]],
           fshin:  [[0, 6.4, 6.4], [0.25, 8.4, 7.4], [0.6, 5.4, 4.8], [1, 3.6, 3.6]] }),
         top: [0.12, 1], legs: 'shorts', hair: 'fade', beard: true, tattoo: true, shDrop: 2.6, shDropS: 2.4, shoeK: 1, headK: 0.94,
         neckF: [[0, 7.6, 7.6], [0.4, 6.4, 6.4], [1, 6.2, 6.2]],
         /* גופייה: בית שחי, כתפייה (פנימי/חיצוני), עומק המחשוף מלפנים ומאחור */
         topC: { arm: 0.76, sx0: 10.4, sx1: 16.8, scoop: 0.9, scoopB: 0.955 },
         /* מהצד: מאיפה הבד מתחיל להצטמצם מלפנים ומאחור, וחצי רוחב הכתפייה */
         topS: { af: 0.84, ab: 0.89, f: 4.8, b: 5.2 } },
    f: { sk: Object.assign({}, SK0, { skin: '#B87A56', skinFar: '#86553A', shirt: '#F2F1ED', shirtFar: '#B4B2AC',
                                      shorts: '#3A3D45', shortsFar: '#2A2C32', hair: '#1C1817', hairLine: '#43362F', shoe: '#F3F3F1',
                                      lip: '#8E4A40', ear: '#A86C4B', tie: '#F28C38', rim: 'rgba(214,220,232,.16)' }),
         kt: Object.assign({}, KT0, {
           thigh: [[0, 10.2, 10.4], [0.3, 10.2, 9.4], [0.65, 7.6, 7.1], [0.92, 5.4, 5.2], [1, 5, 5]],
           shin:  [[0, 5, 4.9], [0.15, 4.3, 6], [0.3, 4, 6.4], [0.55, 3.5, 4.6], [0.85, 2.9, 3], [1, 2.8, 2.8]],
           uarm:  [[0, 6.6, 6.8], [0.1, 7.7, 7.6], [0.2, 7.6, 7.5], [0.45, 6.6, 6.2], [0.74, 5, 4.8], [1, 3.9, 3.9]],
           farm:  [[0, 4.4, 4.4], [0.2, 5, 4.6], [0.5, 4, 3.6], [1, 2.6, 2.6]],
           hand:  [[0, 2.6, 2.6], [0.35, 3.8, 3.1], [0.75, 3.4, 2.9], [1, 2.3, 2.2]],
           torso: [[-0.19, 2.5, 6.5], [-0.12, 7.5, 16], [-0.05, 10, 20], [0, 10.8, 20.5], [0.12, 10.2, 15.5], [0.3, 9.2, 8.6],
                   [0.45, 9.8, 9.6], [0.62, 12.5, 11.2], [0.74, 18, 12], [0.84, 16.2, 12], [0.92, 12.5, 11.6], [1, 9.2, 9.2], [1.06, 6, 5]],
           neck:  [[0, 4.8, 5.4], [0.35, 4.1, 4.6], [0.7, 4.1, 4.4], [1, 4.1, 4.4]],
           fthigh: [[0, 11.4, 9.2], [0.3, 10.8, 8.6], [0.7, 7.6, 6.9], [1, 5.6, 5.3]],
           fshin:  [[0, 5.4, 5.4], [0.25, 6.4, 5.9], [0.6, 4.4, 4.1], [1, 3, 3]],
           fuarm:  [[0, 5.8, 3.6], [0.08, 7.4, 4.4], [0.18, 7.7, 4.9], [0.3, 7, 5.3], [0.5, 6.2, 5.3], [0.75, 4.9, 4.5], [1, 3.8, 3.8]],
           ftorso: [[-0.18, 13.5, 13.5], [-0.06, 19, 19], [0.02, 21, 21], [0.15, 17, 17], [0.38, 11.6, 11.6], [0.6, 13.8, 13.8], [0.8, 17.5, 17.5],
                    [0.93, 19.6, 19.6], [0.99, 20.2, 20.2], [1.03, 14, 14], [1.06, 8.8, 8.8], [1.085, 6, 6], [1.1, 4.6, 4.6]] }),
         top: [0.6, 1], legs: 'leggings', hair: 'pony', beard: false, shDrop: 2, shDropS: 1.8, shoeK: 0.93, headK: 0.95,
         neckF: [[0, 5.9, 5.9], [0.4, 5, 5], [1, 4.9, 4.9]],
         topC: { arm: 0.8, sx0: 8.2, sx1: 12.6, scoop: 0.865, scoopB: 0.95 },
         topS: { af: 0.83, ab: 0.87, f: 3.4, b: 3.8 } }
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
  /* P.bow — קשת לאורך האיבר (עמוד שדרה מעוגל): אפס בקצוות, מלא באמצע */
  function at(P, t, w) { if (P.bow) w += P.bow * Math.max(0, 4 * t * (1 - t)); return [P.a[0] + P.v[0] * P.len * t + P.nf[0] * w, P.a[1] + P.v[1] * P.len * t + P.nf[1] * w]; }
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
    g.addColorStop(0.9, 'rgba(40,16,6,' + Math.min(0.42, 0.34 * d / 0.3).toFixed(3) + ')');
    /* אור אחורי דק בדופן הרחוקה — כמו בצילום סטודיו, מפריד את הגוף מהרקע
       ונותן לו עומק (דצמבר 2026) */
    g.addColorStop(0.975, 'rgba(255,214,176,' + (0.2 * d / 0.3).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,214,176,' + (0.08 * d / 0.3).toFixed(3) + ')');
    ctx.save(); ctx.clip(outline(P, o)); ctx.fillStyle = g;
    var m = at(P, 0.5, 0), R = P.len + 40; ctx.fillRect(m[0] - R, m[1] - R, R * 2, R * 2);
    ctx.restore();
  }
  /* הצללה שנכנסת בהדרגה לאורך האיבר (שלוש מדרגות) — לבגד צמוד, שם קצה חד של
     הצללה נראה כמו תפר: באמצע הירך של הטייץ ובברך */
  function shadeRamp(ctx, P, t0, t1, g, k, ramp) {
    if (LITE) return;
    var r = ramp / 3;
    [[t0, t0 + r, k / 3], [t0 + r, t0 + 2 * r, k * 2 / 3], [t0 + 2 * r, t1, k]].forEach(function (q) { shade(ctx, P, { t0: q[0], t1: q[1], g: g, capA: false, capB: false }, q[2]); });
  }
  /* צל רך שהגפה הקרובה מטילה על מה שמאחוריה (הגו, הרגל השנייה) — בלעדיו
     הזרוע נראית מודבקת על הגוף. הצל כלפי מטה, אז הוא נכון גם במראה */
  function castShadow(ctx, paths) {
    if (LITE) return;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.34)'; ctx.shadowBlur = 9; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 4;
    ctx.fillStyle = SK.skinFar || '#000'; paths.forEach(function (p) { ctx.fill(p); }); ctx.restore();
  }
  function bendDir(j, a, c, fb) {
    var m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], v = [j[0] - m[0], j[1] - m[1]];
    return Math.hypot(v[0], v[1]) < 3 ? fb : unit(v);
  }
  function paint(ctx, path, alpha) {
    ctx.globalAlpha = Math.min(1, alpha * EFF); ctx.fillStyle = MC;
    /* השריר העובד זוהר — חזק יותר בשלב המאמץ (קונצנטרי), חלש בחזרה */
    if (!LITE) { ctx.shadowColor = 'rgba(242,140,56,0.95)'; ctx.shadowBlur = 6 + 8 * (EFF - 0.6); }
    ctx.fill(path); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }

  /* ---------- מהצד ---------- */
  function sideLeg(h, k, a, toe, tn) {
    var kc = bendDir(k, h, a, tn);
    var fv = unit([toe[0] - a[0], toe[1] - a[1]]), sk = FIG.shoeK || 1;
    /* החרטום ממשיך מעט אחרי נקודת הבהונות — אבל לא לתוך הרצפה כשעומדים על הבהונות (פלאנק, שכיבות סמיכה) */
    var ext = 3.5 * sk; if (fv[1] > 0.25 && toe[1] + fv[1] * ext > 4.6) ext = Math.max(0.6, (4.6 - toe[1]) / fv[1]);
    return {
      th: part(h, k, KT.thigh, kc), sh: part(k, a, KT.shin, kc),
      shoe: part([a[0] - fv[0] * 7 * sk, a[1] - fv[1] * 7 * sk], [toe[0] + fv[0] * ext, toe[1] + fv[1] * ext], KT.shoe, [k[0] - a[0], k[1] - a[1]])
    };
  }
  /* ---------- כפות ידיים (דצמבר 2026) ----------
     אראל: "תקטין את הידיים קצת ותסדר אותן שייראה מציאותי". קודם כף היד
     הייתה גוש עגול בהמשך האמה, רחב כמעט כמו השוק. עכשיו שלושה מצבים,
     קטנים ודקים יותר, עם אגודל וקווי אצבעות:
     אגרוף — כשאוחזים במשהו (משקולת, מוט, ידית, מתח); כף פתוחה ורפויה —
     כשהיד חופשית (הליכה, ריצה, מתיחות); וכף שטוחה על הרצפה, האצבעות
     קדימה — בשכיבות סמיכה ובפלאנק. */
  var HCTX = { grip: false, fwd: 1 };
  function hsc() { return (KT.hand && KT.hand[1] ? KT.hand[1][1] : 4.4) / 4.4; }
  function hprof(P, k) { return P.map(function (q) { return [q[0], q[1] * k, q[2] * k]; }); }
  var HP = {
    fist:  [[0, 2.3, 2.2], [0.22, 3.2, 2.9], [0.55, 3.45, 3.05], [0.84, 3.15, 2.8], [1, 2.3, 2.1]],
    open:  [[0, 2.2, 2.1], [0.26, 2.9, 2.25], [0.5, 2.75, 2.0], [0.76, 2.15, 1.6], [1, 1.25, 1.05]],
    flat:  [[0, 3.7, 0.9], [0.3, 3.0, 0.9], [0.64, 2.3, 0.8], [0.88, 1.7, 0.7], [1, 1.1, 0.6]],
    thumb: [[0, 1.45, 1.45], [0.6, 1.3, 1.25], [1, 0.95, 0.9]],
    ffist: [[0, 2.5, 2.5], [0.3, 3.4, 3.4], [0.72, 3.4, 3.4], [1, 2.5, 2.5]],
    fopen: [[0, 2.4, 2.4], [0.32, 3.1, 3.1], [0.62, 2.85, 2.85], [0.86, 2.2, 2.2], [1, 1.35, 1.35]]
  };
  /* האם הידיים אוחזות במשהו, ולאן "קדימה" לכף שעל הרצפה */
  function handCtx(s, b, mir) {
    var bar = (s.props || []).concat(s.mprops || []).some(function (p) { return /^(hbar|dipbar|fbar|rope|preacher)$/.test(p.k); });
    HCTX.grip = !!(s.hold || s.grip || s.mach || (s.gear && (s.gear.bar || s.gear.att)) || s.ground === false || bar);
    /* שכיבת סמיכה: כף יד שטוחה על הרצפה גם כשיש ציוד (רצועות או כדור ברגליים), ועל ספסל / כדור (flatH) */
    HCTX.pu = s.p === 'pushup'; HCTX.flat = !!s.flatH;
    var hd = b.head || b.sh, hp = b.hip || b.hc || [0, 0];
    HCTX.fwd = hd && hp && hd[0] < hp[0] - 4 ? -1 : 1;
    HCTX.ab = !!s.armsBack; HCTX.sb = s.shoeBack || 0; HCTX.lf = !!s.legFront;
  }
  function rot2(v, a) { var c = Math.cos(a), sn = Math.sin(a); return [v[0] * c - v[1] * sn, v[0] * sn + v[1] * c]; }
  function handMode(w) { return HCTX.flat || (HCTX.pu && w[1] > -9) ? 'flat' : HCTX.grip ? 'fist' : w[1] > -9 ? 'flat' : 'open'; }
  /* כף יד מהצד: hd — הצורה (לצל ולמתאר), th — אגודל, det — קווים */
  function sideHand(w, v, side, mode) {
    var k = hsc(), o = { mode: mode };
    if (mode === 'flat') {
      var f = [HCTX.fwd, 0], wy = Math.min(w[1], -1.2);
      o.hd = part([w[0] - f[0] * 2, wy], [w[0] + f[0] * 13 * k, wy], hprof(HP.flat, k), [0, -1]);
      return o;
    }
    if (mode === 'fist') {
      o.hd = part([w[0] - v[0] * 1.2, w[1] - v[1] * 1.2], [w[0] + v[0] * 8.8 * k, w[1] + v[1] * 8.8 * k], hprof(HP.fist, k), side);
      return o;
    }
    o.hd = part([w[0] - v[0], w[1] - v[1]], [w[0] + v[0] * 12.5 * k, w[1] + v[1] * 12.5 * k], hprof(HP.open, k), side);
    /* אגודל: יוצא מבסיס כף היד לצד הקדמי, בזווית קטנה */
    var nf = o.hd.nf, tb = [w[0] + v[0] * 2.2 + nf[0] * 1.6, w[1] + v[1] * 2.2 + nf[1] * 1.6];
    var ang = Math.atan2(nf[1], nf[0]) - Math.atan2(v[1], v[0]); while (ang > Math.PI) ang -= 2 * Math.PI; while (ang < -Math.PI) ang += 2 * Math.PI;
    var td = rot2(v, ang > 0 ? 0.42 : -0.42);
    o.th = part(tb, [tb[0] + td[0] * 6.2 * k, tb[1] + td[1] * 6.2 * k], hprof(HP.thumb, k), nf);
    return o;
  }
  /* קווים דקים: אצבעות באגרוף, הפרדה בין האצבעות בכף פתוחה */
  function handDetail(ctx, H) {
    if (LITE || !H || !H.hd) return;
    var P = H.hd;
    ctx.save(); ctx.strokeStyle = SK.line || '#000'; ctx.lineCap = 'round'; ctx.lineWidth = 0.9; ctx.globalAlpha = 0.32;
    function ln(t0, w0, t1, w1) { var a = at(P, t0, w0), c = at(P, t1, w1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    var W = profAt(P.K, 0.6);
    if (H.mode === 'fist') {
      /* קפלי האצבעות ואגודל שעוטף מלמעלה */
      [0.5, 0.66, 0.82].forEach(function (t) { ln(t, -W[1] * 0.85, t + 0.04, -W[1] * 0.1); });
      ctx.globalAlpha = 0.42; ln(0.18, W[0] * 0.75, 0.62, W[0] * 0.2);
    } else if (H.mode === 'open') {
      [0.62, 0.7].forEach(function (t, i) { ln(t, (i ? -0.5 : 0.5) * W[0] * 0.7, 0.98, (i ? -0.4 : 0.4) * W[0] * 0.6); });
    } else if (H.mode === 'flat') {
      [0.5, 0.62].forEach(function (t) { ln(t, 0.2, 0.98, 0.15); });
    }
    ctx.restore();
  }
  function handPath(H) {
    if (!H || !H.hd) return null;
    if (!H.th) return outline(H.hd);
    var p = new Path2D(); p.addPath(outline(H.hd)); p.addPath(outline(H.th)); return p;
  }
  /* המרפק בולט לצד התלת-ראשי; הדו-ראשי, כף היד והאמה — לצד השני */
  function sideArm(s, e, w, tn, hand) {
    var ec = bendDir(e, s, w, [-tn[0], -tn[1]]), fr = [-ec[0], -ec[1]];
    var fa = part(e, w, KT.farm, fr), hv = hand ? unit([hand[0] - w[0], hand[1] - w[1]]) : fa.v;
    var H = sideHand(w, hv, fr, handMode(w));
    /* הזרוע מתחילה מעט מתחת למפרק הכתף: קודם כיפת הכתף עלתה עד קו הלסת והצוואר נעלם */
    var d = Math.hypot(e[0] - s[0], e[1] - s[1]), av = unit([e[0] - s[0], e[1] - s[1]]), dr = Math.min(FIG.shDropS || 0, d * 0.3);
    return { ua: part([s[0] + av[0] * dr, s[1] + av[1] * dr], e, KT.uarm, fr), fa: fa, hd: H.hd, H: H };
  }
  /* קווי הפרדה בין שרירים — דקים ושקופים, זזים עם הגפה ומראים את העבודה */
  function defLine(ctx, P, pts, a) {
    if (LITE) return;
    ctx.save(); ctx.globalAlpha = a || 0.2; ctx.strokeStyle = SK.line || '#000'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath(); var q = at(P, pts[0][0], pts[0][1]); ctx.moveTo(q[0], q[1]);
    if (pts.length === 3) { var c = at(P, pts[1][0], pts[1][1]), e = at(P, pts[2][0], pts[2][1]); ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]); }
    else { var e2 = at(P, pts[1][0], pts[1][1]); ctx.lineTo(e2[0], e2[1]); }
    ctx.stroke(); ctx.restore();
  }
  /* flat: הירך מתחילה ישר במפרק הירך — מהצד, בסקוואט, הקצה המעוגל בלט
     מתחת לישבן כמו "משהו תלוי" (אראל, דצמבר 2026) */
  function drawLeg(ctx, L2, skin, shoe, flat, o) {
    o = o || {};
    /* behind — הברך קרובה אל הצופה והנעל מאחוריה (צפרדע מלפנים), לכן היא מצוירת לפני הרגל */
    if (o.behind && L2.fs) shoeFront(ctx, L2.fs, shoe, true);
    group(ctx, [[outline(L2.th, flat ? { capA: false } : null), skin], [outline(L2.sh), skin]]);
    shade(ctx, L2.th); shade(ctx, L2.sh);
    if (!L2.fs) {
      /* מהצד — ארבע ראשי: קו העדשה החיצונית והטיפה מעל הברך; תאומים: הפיצול */
      defLine(ctx, L2.th, [[0.18, 5], [0.55, 3.5], [0.9, 1.5]]);
      defLine(ctx, L2.th, [[0.62, -1], [0.82, 2.5], [0.93, 4.5]], 0.16);
      defLine(ctx, L2.sh, [[0.12, -4.5], [0.28, -3], [0.5, -1.5]], 0.18);
      if (!LITE) {
        /* פיקת הברך: כיפה מוארת בקדמת הברך וקו קצר מתחתיה */
        var kw = profAt(L2.sh.K, 0)[0], kc2 = at(L2.sh, -0.015, kw - 2.3), ka = Math.atan2(L2.sh.v[1], L2.sh.v[0]);
        ctx.save(); ctx.beginPath(); ctx.ellipse(kc2[0], kc2[1], 3.5, 2.2, ka, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,236,214,0.13)'; ctx.fill(); ctx.restore();
        defLine(ctx, L2.sh, [[0.045, kw - 0.9], [0.075, kw - 2.6], [0.06, kw - 4.3]], 0.13);
      }
    } else if (o.back) {
      /* מאחור — הפיצול של ההמסטרינג, שני ראשי התאומים וגיד אכילס */
      defLine(ctx, L2.th, [[0.24, 0.6], [0.56, 0.1], [0.88, -0.3]], 0.15);
      defLine(ctx, L2.sh, [[0.07, 0.2], [0.26, 0.5], [0.46, 0.1]], 0.17);
      defLine(ctx, L2.sh, [[0.62, 0], [0.94, 0]], 0.11);
    } else {
      /* מלפנים — הקו החיצוני של הארבע ראשי, הטיפה מעל הברך בצד הפנימי, וקו עצם השוק.
         קודם צוירו כאן הקווים של מבט הצד, שנחצו כמו X על כל ירך */
      defLine(ctx, L2.th, [[0.26, 4.2], [0.58, 2.8], [0.86, 1]], 0.16);
      defLine(ctx, L2.th, [[0.64, -3.6], [0.8, -4.4], [0.92, -2.4]], 0.15);
      defLine(ctx, L2.sh, [[0.1, 1.4], [0.5, 0.8], [0.92, 0.3]], 0.12);
    }
    if (o.cap && !LITE) {
      /* פיקת הברך מלפנים: כיפה מוארת ושני קווי צד עדינים */
      var k = L2.sh.a, v = L2.sh.v, c = [k[0] - v[0] * 1.2, k[1] - v[1] * 1.2], ang = Math.atan2(v[1], v[0]);
      ctx.save(); ctx.beginPath(); ctx.ellipse(c[0], c[1], 4.2, 3.3, ang, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,236,214,0.11)'; ctx.fill();
      ctx.strokeStyle = rgba(SK.line, 0.14); ctx.lineWidth = 1; ctx.lineCap = 'round';
      [[0.95, 2.2], [-2.2, -0.95]].forEach(function (r) { ctx.beginPath(); ctx.ellipse(c[0], c[1], 5.2, 4, ang, r[0], r[1]); ctx.stroke(); });
      ctx.restore();
    }
    /* גרב קצרה שמציצה מעל הנעל */
    if (o.behind && L2.fs) return;
    if (!LITE) group(ctx, [[outline(L2.sh, { t0: 0.87, t1: 1, g: 0.3, capA: false, capB: false }), o.far ? SK.sockFar : SK.sock]]);
    if (L2.fs) shoeFront(ctx, L2.fs, shoe, o.back); else shoeSide(ctx, L2.shoe, shoe);
  }
  /* נעל ספורט מהצד: עקב גבוה, צווארון, לשון, כיפת בהונות שעולה מעט מהרצפה,
     סוליית ביניים בהירה וסוליה כהה, שרוכים ותפר בהונות. קודם זו הייתה טיפה
     לבנה עם פס כהה למטה */
  function shoeSide(ctx, P, col) {
    var sp = outline(P, { n: LITE ? 12 : 22 });
    group(ctx, [[sp, col]]);
    ctx.save(); ctx.clip(sp);
    if (!LITE) { ctx.fillStyle = 'rgba(20,22,28,0.16)'; ctx.fill(outline(P, { n: 12, fn: function (t, w) { return [-(w[1] - 3.3), w[1] + 2]; } })); }
    ctx.fillStyle = SK.sole; ctx.fill(outline(P, { n: LITE ? 6 : 12, fn: function (t, w) { return [-(w[1] - 1.5), w[1] + 2]; } }));
    if (!LITE) {
      ctx.strokeStyle = 'rgba(20,22,28,0.3)'; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
      var wt = function (t) { return profAt(P.K, t)[0]; };
      var ln = function (a, c, e) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); if (e) ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]); else ctx.lineTo(c[0], c[1]); ctx.stroke(); };
      /* תפר כיפת הבהונות, פס הצד (מהשרוכים אל הסוליה) ולולאת העקב */
      ln(at(P, 0.8, wt(0.8)), at(P, 0.72, 0.2), at(P, 0.78, -1.2));
      ln(at(P, 0.4, wt(0.4) - 0.4), at(P, 0.5, 0.6), at(P, 0.47, -1.2));
      ln(at(P, 0.055, wt(0.055) - 0.3), at(P, 0.1, 1.6), at(P, 0.06, -1.2));
      /* שרוכים */
      for (var i = 0; i < 3; i++) { var t = 0.47 + i * 0.085; ln(at(P, t, wt(t) - 0.5), at(P, t + 0.035, wt(t + 0.035) - 2.9)); }
    }
    ctx.restore();
  }
  /* נעל מלפנים / מאחור. מלפנים: כיפת בהונות רחבה, לשון ושרוכים; מאחור: עקב
     צר יותר ולולאה. קודם זו הייתה אליפסה קטנה ברוחב הקרסול */
  function shoeFront(ctx, F, col, back) {
    var a = F.a, o = F.o, u = F.u, k = FIG.shoeK || 1, c = back ? 0.3 : 1.1, hw = back ? 5.8 : 7;
    function q(x, y) { return [a[0] + (o[0] * x + u[0] * y) * k, a[1] + (o[1] * x + u[1] * y) * k]; }
    var sh = blob([q(c - hw, -4.7), q(c - hw, -4.7), q(c + hw, -4.7), q(c + hw, -4.7), q(c + hw + 0.5, -1.4), q(c + hw - 1.6, 3),
                   q(4.5, 6), q(-4.3, 6), q(c - hw + 1.9, 3), q(c - hw - 0.3, -1.4)]);
    group(ctx, [[sh, col]]);
    ctx.save(); ctx.clip(sh);
    if (!LITE) { ctx.fillStyle = 'rgba(20,22,28,0.16)'; ctx.fill(poly([q(-14, -1.5), q(14, -1.5), q(14, -9), q(-14, -9)])); }
    ctx.fillStyle = SK.sole; ctx.fill(poly([q(-14, -3.2), q(14, -3.2), q(14, -9), q(-14, -9)]));
    if (!LITE) {
      ctx.strokeStyle = 'rgba(20,22,28,0.3)'; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
      var ln = function (p, m, e) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); if (e) ctx.quadraticCurveTo(m[0], m[1], e[0], e[1]); else ctx.lineTo(m[0], m[1]); ctx.stroke(); };
      if (back) { ln(q(c, 5.4), q(c, 1.2)); ln(q(c - 3.6, 4.6), q(c, 0.4), q(c + 3.6, 4.6)); }
      else {
        ln(q(c - hw + 0.8, -0.6), q(c, 2.4), q(c + hw - 0.8, -0.6));           /* כיפת הבהונות */
        ln(q(c - 2.7, 5.6), q(c - 2.2, 2)); ln(q(c + 2.7, 5.6), q(c + 2.2, 2));   /* לשון */
        [3.1, 4.4].forEach(function (y) { ln(q(c - 2.3, y), q(c + 2.3, y)); });    /* שרוכים */
      }
    }
    ctx.restore();
  }
  function drawArm(ctx, A, skin, shirt, fb) {
    var hp = A.H ? A.H.th ? [[outline(A.H.hd), skin], [outline(A.H.th), skin]] : [[outline(A.H.hd), skin]] : [[outline(A.hd), skin]];
    group(ctx, [[outline(A.ua), skin], [outline(A.fa), skin]].concat(hp));
    shade(ctx, A.ua); shade(ctx, A.fa); handDetail(ctx, A.H);
    /* כתף: קו הדלתואיד; זרוע: בין הדו-ראשי לתלת-ראשי; אמה: ברכיורדיאליס */
    if (fb) {
      /* מלפנים ומאחור שפת הדלתא יורדת מבית השחי החוצה, אל אמצע הזרוע */
      defLine(ctx, A.ua, [[0.05, -3.2], [0.25, 0.6], [0.4, 6.4]], 0.18);
      if (fb === 'b') { defLine(ctx, A.ua, [[0.38, 3], [0.62, 0.4]], 0.12); defLine(ctx, A.ua, [[0.38, -3.2], [0.62, 0.4]], 0.12); }
      else defLine(ctx, A.ua, [[0.46, 0.6], [0.86, -0.2]], 0.14);
    } else {
      defLine(ctx, A.ua, [[0.06, 6.5], [0.22, 2], [0.36, -4]]);
      defLine(ctx, A.ua, [[0.42, 0.5], [0.85, -0.5]], 0.16);
    }
    defLine(ctx, A.fa, [[0.06, 3.5], [0.3, 1.5], [0.6, -1]], 0.16);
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
  /* 24.12.2026 (סבב שני): הראש קטן מעט (FIG.headK) — פרופורציות של מבוגר אתלטי, והצוואר נראה.
     מקטינים סביב מרכז הראש; הצוואר נשאר בגודלו ומצויר מחוץ להקטנה */
  function headScale(ctx, H) {
    var k = FIG.headK || 1; ctx.save();
    if (k !== 1) { ctx.translate(H[0], H[1]); ctx.scale(k, k); ctx.translate(-H[0], -H[1]); }
  }
  function headSide(ctx, H, sh) {
    var hv = unit([H[0] - sh[0], H[1] - sh[1]]), f = [-hv[1], hv[0]], hk = FIG.headK || 1;
    function q(x, y) { return [H[0] + f[0] * x + hv[0] * y, H[1] + f[1] * x + hv[1] * y]; }
    function Q(a) { return a.map(function (p) { return q(p[0], p[1]); }); }
    var neck = part(q(-2.5, -24), q(-1, -6), KT.neck, f);
    var sk = q(-1.5, 1.5), skull = circle(sk, 14.2);
    var tieAt = null;
    headScale(ctx, H);
    if (FIG.hair === 'pony') tieAt = ponytail(ctx, q(-12.4, 9.8), [-f[0], -f[1]], hv, 0.1);
    ctx.restore();
    var face = poly(Q([[-3, 9], [6, 12.5], [12, 8.5], [14.3, 3.2], [13.6, 0.6], [15.2, -1.8], [16.6, -3.1], [16.9, -3.9], [16.2, -4.7],
      [14.6, -5.2], [14.8, -7.4], [13.8, -8.8], [14.3, -10.8], [13.6, -12.6], [11.5, -13.8], [4, -12.6], [-2.5, -6.5], [-5, 2]]));
    /* הצל של הצוואר לפני הראש — אחרת הוא נצבע גם על הלסת */
    var nkP = outline(neck);
    group(ctx, [[nkP, SK.skin]]); shade(ctx, neck, null, 0.15);
    if (!LITE) {
      /* הצל של הלסת על הצוואר */
      var js = q(3.5 * hk, -14.5 * hk); ctx.save(); ctx.clip(nkP); ctx.fillStyle = 'rgba(40,16,6,0.22)';
      ctx.beginPath(); ctx.ellipse(js[0], js[1], 11, 5.4, Math.atan2(f[1], f[0]), 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    headScale(ctx, H);
    group(ctx, [[skull, SK.skin], [face, SK.skin]]);
    if (!LITE) {
      /* נפח לפנים: אור מקדימה וצל רך לכיוון העורף, וצל בתחתית הלסת */
      var ga = q(15, 0), gc = q(-13, 0), gh = ctx.createLinearGradient(ga[0], ga[1], gc[0], gc[1]);
      gh.addColorStop(0, 'rgba(255,238,220,0.12)'); gh.addColorStop(0.3, 'rgba(255,238,220,0)'); gh.addColorStop(1, 'rgba(40,16,6,0.2)');
      ctx.save(); ctx.clip(skull); ctx.fillStyle = gh; ctx.fillRect(sk[0] - 30, sk[1] - 30, 60, 60); ctx.restore();
      var ja = q(0, -8.5), jc = q(0, -14.2), gj = ctx.createLinearGradient(ja[0], ja[1], jc[0], jc[1]);
      gj.addColorStop(0, 'rgba(40,16,6,0)'); gj.addColorStop(1, 'rgba(40,16,6,0.2)');
      ctx.save(); ctx.clip(face); ctx.fillStyle = gj; ctx.fillRect(sk[0] - 30, sk[1] - 30, 60, 60); ctx.restore();
    }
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
    if (LITE) { var eye = q(10.2, 1.2); ctx.fillStyle = SK.line; ctx.beginPath(); ctx.arc(eye[0], eye[1], 1.5, 0, Math.PI * 2); ctx.fill(); }
    else {
      /* עין בפרופיל: לובן, אישון בקדמת העין וקו עפעף — קודם הייתה נקודה שחורה */
      ctx.fillStyle = '#F1EAE0'; ctx.fill(blob(Q([[8.5, 1.05], [10.3, 2.3], [12.5, 1.6], [12.2, 0.35], [10.1, 0.05]])));
      var ir = q(11.35, 1.15); ctx.fillStyle = FIG.eye || '#2E1C12'; ctx.beginPath(); ctx.arc(ir[0], ir[1], 1.22, 0, Math.PI * 2); ctx.fill();
      var l0 = q(8.2, 1.2), l1 = q(10.5, 3.05), l2 = q(12.9, 1.8);
      ctx.strokeStyle = SK.line; ctx.lineWidth = FIG.beard ? 1 : 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(l0[0], l0[1]); ctx.quadraticCurveTo(l1[0], l1[1], l2[0], l2[1]); ctx.stroke();
      seg(ctx, q(14.1, -4.55), q(15.3, -4.75), rgba('#000000', 0.32), 0.9);   /* נחיר */
    }
    ctx.fillStyle = SK.hair;
    ctx.fill(FIG.beard ? blob(Q([[7.2, 3.6], [11, 4.4], [14, 4.3], [13.8, 5.7], [10.6, 6], [7.6, 5.3]]))
                       : blob(Q([[7.8, 4], [11.2, 4.7], [13.8, 4.4], [13.6, 5.3], [10.8, 5.7], [8, 5.1]])));
    if (FIG.beard || LITE) seg(ctx, q(12.6, -7.7), q(14.4, -7.6), SK.lip || '#7A4A3A', FIG.beard ? 1.1 : 1.6);
    else {
      /* שפתיים: עליונה ותחתונה */
      ctx.save(); ctx.clip(face); ctx.fillStyle = SK.lip || '#8E4A40';
      ctx.fill(blob(Q([[12.5, -7.95], [13.7, -7.3], [15.2, -7.45], [15, -8.4], [13.7, -8.8], [12.6, -8.65]])));
      ctx.globalAlpha = 0.82; ctx.fill(blob(Q([[12.6, -8.95], [13.7, -8.9], [14.8, -9.4], [14.6, -10.5], [13, -10.2]]))); ctx.restore();
    }
    if (FIG.hair === 'pony') seg(ctx, q(10.2, 2.5), q(13.3, 3.1), SK.line, 0.9);   /* ריסים */
    ctx.restore();
  }
  function circle(c, r) { var p = new Path2D(); p.arc(c[0], c[1], r, 0, Math.PI * 2); return p; }
  /* סימני תלתלים על גוש השיער — כמו במבט הצד, כדי שהשיער לא ייראה כמו כובע חלק */
  function curlMarks(ctx, pts, ang) {
    if (LITE) return;
    ctx.save(); ctx.strokeStyle = SK.hairLine; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
    pts.forEach(function (p, i) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.5, ang + i * 1.3, ang + i * 1.3 + 3.6); ctx.stroke(); });
    ctx.restore();
  }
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
    var sc0 = b.sc || b.sh, tv = unit([sc0[0] - b.hip[0], sc0[1] - b.hip[1]]), tn = [-tv[1], tv[0]];
    var T = frameOf(b.hip, tv, L.torso, tn, KT.torso);
    if (b.bow) T.bow = (b.bow[0] - (b.hip[0] + b.sh[0]) / 2) * tn[0] + (b.bow[1] - (b.hip[1] + b.sh[1]) / 2) * tn[1];
    var far = sideLeg(b.hip2, b.knee2, b.ank2, b.toe2, tn), near = sideLeg(b.hip, b.knee1, b.ank1, b.toe1, tn);
    var farA = sideArm(b.sh2, b.elb2, b.wr2, tn, b.hand2), nearA = sideArm(b.sh, b.elb1, b.wr1, tn, b.hand1);

    var leg = FIG.legs === 'leggings';
    drawLeg(ctx, far, SK.skinFar, SK.shoeFar, true, { far: true });
    group(ctx, [[outline(far.th, { t0: 0.04, t1: leg ? 1.04 : 0.45, g: leg ? 0.4 : 1, capA: false, capB: leg }), SK.shortsFar]]
      .concat(leg ? [[outline(far.sh, { t0: -0.04, t1: 0.9, g: 0.4, capA: false, capB: false }), SK.shortsFar]] : []));
    drawArm(ctx, farA, SK.skinFar, SK.shirtFar); tattooInner(ctx, farA, true);

    /* מהצד הגו נגמר מעט מתחת למפרק הירך, בלי "זנב" — בסקוואט הזנב העגול בלט
       מתחת לישבן. הירכיים מכסות את מה שמתחת */
    var TB = { t0: -0.11, capA: false };
    group(ctx, [[outline(T, TB), SK.skin]]); shade(ctx, T, TB, 0.2);
    /* גופייה / טופ מהצד: מעל בית השחי הבד מצטמצם לכתפייה שעולה אל הכתף, כך שרואים עור
       בחזה העליון ובגב העליון — קודם הבד כיסה את כל הגו עד קו ישר בגובה הכתף, כמו חולצה בלי שרוולים */
    var sc = FIG.topS, shirt = { t0: FIG.top[0], t1: FIG.top[1], n: LITE ? 16 : 26, fn: function (t, w) {
      var kf = t <= sc.af ? 0 : ease(Math.min(1, (t - sc.af) / (1 - sc.af))), kb = t <= sc.ab ? 0 : ease(Math.min(1, (t - sc.ab) / (1 - sc.ab)));
      return [lerp(w[0] + 0.9, sc.f, kf), lerp(w[1] + 0.9, sc.b, kb)]; } };
    var shirtP = outline(T, shirt);
    group(ctx, [[shirtP, SK.shirt]]); shade(ctx, T, shirt, 0.15);
    if (isDark(SK.shirt)) rim(ctx, shirtP, true);

    castShadow(ctx, [outline(near.th, { capA: false }), outline(near.sh)]);
    drawLeg(ctx, near, SK.skin, SK.shoe, true);
    var shT = { t0: -0.11, t1: leg ? 0.14 : 0.18, g: leg ? 0.6 : 1.1, capA: false, capB: false },
        shL = { t0: -0.06, t1: leg ? 1.04 : 0.45, g: leg ? 0.4 : 1, capA: false, capB: leg }, shS = { t0: -0.04, t1: 0.9, g: 0.4, capA: false, capB: false };
    var thP = outline(near.th, shL), shP = leg ? outline(near.sh, shS) : null;
    group(ctx, [[outline(T, shT), SK.shorts], [thP, SK.shorts]].concat(leg ? [[shP, SK.shorts]] : []));
    if (leg) {
      /* טייץ: קו האור רק על הצללית — קודם הוא צייר קשת על הברך, כמו מגן ברך; וההצללה בלי חפיפה בברך */
      if (!LITE) { rim(ctx, thP); rim(ctx, shP); ctx.fillStyle = SK.shorts; ctx.fill(thP); ctx.fill(shP); }
      shade(ctx, near.th, { t0: shL.t0, t1: 1, g: shL.g, capA: false, capB: false }, 0.2);
      shadeRamp(ctx, near.sh, 0, 0.9, 0.4, 0.2, 0.24);
    } else {
      shade(ctx, near.th, shL, 0.2); rim(ctx, thP);
      seam(ctx, near.th, shL.t1 - 0.035, shL.g, 0.2);
    }
    /* גומי המכנסיים */
    if (!LITE) { ctx.save(); ctx.clip(outline(T, shT)); seam(ctx, T, shT.t1 - 0.04, shT.g + 1, 0.28); ctx.restore(); }

    var A = function (i) { return i === 0 ? 0.88 : 0.48; };
    mus.forEach(function (k, i) {
      if (k === 'quads') paint(ctx, lens(near.th, 1, 0.12, 0.92, 0.55), A(i));
      else if (k === 'hams') paint(ctx, lens(near.th, -1, 0.1, 0.9, 0.55), A(i));
      else if (k === 'glutes') paint(ctx, lens(T, -1, -0.17, 0.24, 0.32), A(i));
      else if (k === 'calves') paint(ctx, lens(near.sh, -1, 0.06, 0.64, 0.6), A(i));
      else if (k === 'chest') paint(ctx, lens(T, 1, 0.58, 0.95, 0.36), A(i));
      else if (k === 'core') paint(ctx, lens(T, 1, 0.04, 0.58, 0.28), A(i));
      else if (k === 'back') paint(ctx, lens(T, -1, 0.3, 0.98, 0.34), A(i));
      else if (k === 'traps') paint(ctx, lens(T, -1, 0.74, 1.06, 0.45), A(i));
    });

    headSide(ctx, b.head, sc0);
    castShadow(ctx, [outline(nearA.ua), outline(nearA.fa), outline(nearA.hd)].concat(nearA.H && nearA.H.th ? [outline(nearA.H.th)] : []));
    drawArm(ctx, nearA, SK.skin, SK.shirt); tattooForearm(ctx, nearA);
    mus.forEach(function (k, i) {
      if (k === 'shoulders') paint(ctx, lens(nearA.ua, 0, -0.02, 0.42, 0.9), A(i));
      else if (k === 'biceps') paint(ctx, lens(nearA.ua, 1, 0.2, 0.92, 0.55), A(i));
      else if (k === 'triceps') paint(ctx, lens(nearA.ua, -1, 0.12, 0.92, 0.55), A(i));
      else if (k === 'forearms') paint(ctx, lens(nearA.fa, 1, 0.06, 0.72, 0.5), A(i));
    });
  }

  /* ---------- מלפנים ---------- */
  /* 24.12.2026, אראל: "תשפר את הדמויות שוב". מלפנים ומאחור הדמות הייתה שתי
     זרועות עבות שיוצאות מגובה הצוואר, גו צר ושטוח ביניהן וכפות רגליים קטנות.
     עכשיו: טרפז שיורד מהצוואר אל הכתף, דלתא עגולה שיושבת נמוך מבסיס הצוואר,
     זרוע צרה יותר בבית השחי (כך שרואים חזה רחב), גופייה עם כתפיות ופתחי שרוול,
     עצמות בריח, קו חזה, נפח (אור במרכז הגו וצל בצדדים), גומי וסיומת במכנסיים,
     פיקת ברך, גרב ונעל ספורט אמיתית. */
  /* גובה שפת הגו (הטרפז) ברוחב x */
  function topEdgeT(K, x) {
    var lo = 0.97, hi = K[K.length - 1][0];
    for (var i = 0; i < 12; i++) { var m = (lo + hi) / 2; if (profAt(K, m)[0] > x) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /* בגד עליון: תפר צד עד בית השחי, פתח שרוול, כתפייה על הטרפז ומחשוף.
     הנקודות במערכת של הגו — x לרוחב, t לאורך (0 אגן, 1 קו הכתפיים) */
  function topPath(T, c) {
    var K = T.K, R = [], N = 7, i, t, e = 0.9 / T.len;
    for (i = 0; i <= N; i++) { t = c.t0 + (c.arm - c.t0) * i / N; R.push([profAt(K, t)[0] + c.g, t]); }
    var ex = R[N][0], t1 = topEdgeT(K, c.sx1) + e, t0 = topEdgeT(K, c.sx0) + e;
    R.unshift(R[0]);
    R.push([c.sx1 + (ex - c.sx1) * 0.32, c.arm + (t1 - c.arm) * 0.4], [c.sx1 + 0.7, c.arm + (t1 - c.arm) * 0.78],
           [c.sx1, t1], [c.sx1, t1], [c.sx0, t0], [c.sx0, t0],
           [c.sx0 - 0.5, c.scoop + (t0 - c.scoop) * 0.55], [c.sx0 * 0.64, c.scoop + (t0 - c.scoop) * 0.12], [0, c.scoop]);
    var pts = R.concat(R.slice(0, R.length - 1).reverse().map(function (q) { return [-q[0], q[1]]; }));
    return blob(pts.map(function (q) { return at(T, q[1], q[0]); }));
  }
  /* נפח לגו מלפנים: אור רך במרכז וצל בשני הצדדים — כמו גליל מואר מלפנים */
  function shadeFront(ctx, T, path, hw, k) {
    if (LITE) return;
    k = k || 1;
    var w = hw || profAt(T.K, 0.85)[0] + 1, a = at(T, 0.5, -w), c = at(T, 0.5, w), g = ctx.createLinearGradient(a[0], a[1], c[0], c[1]);
    var d1 = 'rgba(24,9,4,' + (0.36 * k).toFixed(3) + ')', d2 = 'rgba(24,9,4,' + (0.14 * k).toFixed(3) + ')';
    g.addColorStop(0, d1); g.addColorStop(0.16, d2); g.addColorStop(0.36, 'rgba(255,238,220,0.05)');
    g.addColorStop(0.5, 'rgba(255,238,220,0.09)'); g.addColorStop(0.64, 'rgba(255,238,220,0.05)'); g.addColorStop(0.84, d2); g.addColorStop(1, d1);
    ctx.save(); ctx.clip(path); ctx.fillStyle = g;
    var m = at(T, 0.5, 0), R = T.len + 40; ctx.fillRect(m[0] - R, m[1] - R, R * 2, R * 2);
    ctx.restore();
  }
  /* תפר לרוחב האיבר (גומי המכנסיים, סיומת המכנס, רצועת הטופ) */
  function seam(ctx, P, t, g, al, col) {
    if (LITE) return;
    var w = profAt(P.K, t);
    ctx.save(); ctx.globalAlpha = al || 0.3; seg(ctx, at(P, t, w[0] + g - 0.4), at(P, t, -(w[1] + g - 0.4)), col || '#C9CEDA', 1); ctx.restore();
  }
  /* back: מבט מאחור — אותו שלד מפרקים, בלי פנים, שרירי הגב מודגשים */
  function bodyFrontDraw(ctx, b, mus, back) {
    var tv = unit([b.sc[0] - b.hc[0], b.sc[1] - b.hc[1]]), n = [-tv[1], tv[0]], nn = [-n[0], -n[1]];
    /* גו שנוטה אלינו או מאיתנו נראה קצר יותר (מצלמה מלפנים על תנועה מהצד) */
    var T = frameOf(b.hc, tv, Math.min(L.torso, Math.max(30, Math.hypot(b.sc[0] - b.hc[0], b.sc[1] - b.hc[1]))), n, KT.ftorso);
    function legOf(h, k, a, out) {
      /* הנעל ישרה ביחס לגו (ולא לשוק) — הסוליה נשארת שטוחה גם בעמידה רחבה */
      var u = [-out[1], out[0]]; if (u[0] * (k[0] - a[0]) + u[1] * (k[1] - a[1]) < 0) u = [-u[0], -u[1]];
      return { th: part(h, k, KT.fthigh, out), sh: part(k, a, KT.fshin, out), fs: { a: a, o: out, u: u } };
    }
    function armOf(s, e, w, out, sg) {
      var fa = part(e, w, KT.farm, out), v = fa.v, k = hsc(), md = handMode(w), H = { mode: md };
      if (md === 'fist' || md === 'flat') H.hd = part([w[0] - v[0] * 1.2, w[1] - v[1] * 1.2], [w[0] + v[0] * (md === 'flat' ? 5.5 : 8.6) * k, w[1] + v[1] * (md === 'flat' ? 5.5 : 8.6) * k], hprof(HP.ffist, k), out);
      else {
        H.hd = part([w[0] - v[0], w[1] - v[1]], [w[0] + v[0] * 12 * k, w[1] + v[1] * 12 * k], hprof(HP.fopen, k), out);
        /* אגודל בצד הפנימי של כף היד (לכיוון הגוף) */
        var inn = [-out[0], -out[1]], tb = [w[0] + v[0] * 2 + inn[0] * 2.2, w[1] + v[1] * 2 + inn[1] * 2.2], td = unit([v[0] + inn[0] * 0.55, v[1] + inn[1] * 0.55]);
        H.th = part(tb, [tb[0] + td[0] * 5.6 * k, tb[1] + td[1] * 5.6 * k], hprof(HP.thumb, k), inn);
      }
      /* הדלתא בצד החיצוני של הזרוע, והיא מסתובבת יחד איתה: כשהזרוע תלויה —
         הצידה; כשהיא מורמת לצד — למעלה; מעל הראש — לכיוון הצוואר. הזרוע מתחילה
         מעט מתחת למפרק, כך שהכתף נמוכה מבסיס הצוואר ולא "כותפת" מעליו */
      var d = Math.hypot(e[0] - s[0], e[1] - s[1]), av = unit([e[0] - s[0], e[1] - s[1]]), dr = Math.min(FIG.shDrop || 0, d * 0.3);
      var ua = part([s[0] + av[0] * dr, s[1] + av[1] * dr], e, KT.fuarm, d < 1 ? out : [av[1] * sg, -av[0] * sg]);
      return { ua: ua, fa: fa, hd: H.hd, H: H, ls: ua.nf[0] * out[0] + ua.nf[1] * out[1] >= 0 ? 1 : -1 };
    }
    var LR = legOf(b.hip, b.knee1, b.ank1, n), LL = legOf(b.hip2, b.knee2, b.ank2, nn);
    var AR = armOf(b.sh, b.elb1, b.wr1, n, 1), AL = armOf(b.sh2, b.elb2, b.wr2, nn, -1);
    var leg = FIG.legs === 'leggings', lo = { back: back, cap: !leg && !back };
    var hid = ARMB || [false, false];
    function armsDraw() {
      castShadow(ctx, [AL, AR].reduce(function (a, A2, i) { return hid[1 - i] ? a : a.concat([outline(A2.ua), outline(A2.fa)]); }, []));
      if (!hid[1]) drawArm(ctx, AL, SK.skin, SK.shirt, back ? 'b' : 'f'); if (!hid[0]) drawArm(ctx, AR, SK.skin, SK.shirt, back ? 'b' : 'f');
    }
    /* armsBack — הידיים נשענות על הרצפה מאחורי הגוף: מצוירות לפניו בסדר הציור */
    if (HCTX.ab && !back) armsDraw();

    if (FARL) lo.far = true;
    /* shoeBack — הנעל מאחורי הברך: 1 בשתי הרגליים, 2 רק ברגל השנייה (האחורית ב-90/90) */
    var lb = HCTX.sb && !back ? Object.assign({ behind: true }, lo) : lo, lsk = FARL ? SK.skinFar : SK.skin, lsh = FARL ? SK.shoeFar : SK.shoe;
    drawLeg(ctx, LL, lsk, lsh, false, lb); drawLeg(ctx, LR, lsk, lsh, false, HCTX.sb === 2 ? lo : lb);
    if (hid[1]) drawArm(ctx, AL, SK.skin, SK.shirt, back ? 'b' : 'f'); if (hid[0]) drawArm(ctx, AR, SK.skin, SK.shirt, back ? 'b' : 'f');
    /* הגו בצבע עור: נגמר ישר במפשעה, ולמעלה — הטרפז שעולה אל הצוואר */
    var TB = { t0: -0.15, capA: false, capB: false, n: LITE ? 22 : 34 }, torsoP = outline(T, TB);
    group(ctx, [[torsoP, SK.skin]]);
    if (!back && !LITE) {
      /* עצמות הבריח */
      ctx.save(); ctx.globalAlpha = 0.2; ctx.strokeStyle = SK.line; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      [-1, 1].forEach(function (sd) { var a = at(T, 1.008, 3 * sd), c = at(T, 0.994, 10 * sd), e = at(T, 1.016, 17.5 * sd); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]); ctx.stroke(); });
      ctx.restore();
    }
    var tc = FIG.topC, t0s = FIG.top[0] + 0.02;
    var sp = topPath(T, { t0: t0s, g: 0.9, arm: tc.arm, sx0: tc.sx0, sx1: tc.sx1, scoop: back ? tc.scoopB : tc.scoop });
    group(ctx, [[sp, SK.shirt]]);
    if (isDark(SK.shirt)) rim(ctx, sp, true);
    /* תחתית המכנסיים במפשעה ישרה (capA: false) — עם קצה מעוגל, כשהירכיים
       מתקצרות (סקוואט מלפנים) נוצרה בליטה עגולה בין הרגליים */
    var shT = { t0: -0.15, t1: leg ? 0.15 : 0.2, g: leg ? 0.6 : 1.1, capA: false, capB: false },
        shL = { t0: -0.02, t1: leg ? 1.04 : 0.42, g: leg ? 0.4 : 1, capB: leg }, shS = { t0: -0.04, t1: 0.9, g: 0.4, capA: false, capB: false };
    group(ctx, [[outline(T, shT), FARL ? SK.shortsFar : SK.shorts], [outline(LR.th, shL), FARL ? SK.shortsFar : SK.shorts], [outline(LL.th, shL), FARL ? SK.shortsFar : SK.shorts]]
      .concat(leg ? [[outline(LR.sh, shS), SK.shorts], [outline(LL.sh, shS), SK.shorts]] : []));
    /* legFront — הרגל הראשונה מונחת לפני הגוף (ברצל): מצוירת שוב מעל הגו והמכנסיים */
    if (HCTX.lf && !back) {
      drawLeg(ctx, LR, SK.skin, SK.shoe, false, lo);
      group(ctx, [[outline(LR.th, shL), SK.shorts]].concat(leg ? [[outline(LR.sh, shS), SK.shorts]] : []));
    }
    if (!LITE) {
      /* בלי הצללה על המכנסיים באזור האגן — כל כתם בהיר או כהה שם נראה לא טוב. בטייץ: רק מאמצע הירך ומטה */
      [LR, LL].forEach(function (Lg) {
        if (leg) {
          shadeRamp(ctx, Lg.th, 0.22, 1, 0.4, 0.15, 0.36); shadeRamp(ctx, Lg.sh, 0, 0.9, 0.4, 0.15, 0.24);
        }
        /* התפרים רק כשהאיבר נראה באורכו: כשהירך או הגו פונים אל הצופה ומתקצרים, הקו יורד אל אזור האגן */
        else if (Lg.th.len > L.thigh * 0.72) seam(ctx, Lg.th, shL.t1 - 0.035, shL.g, 0.2);
      });
      if (T.len > L.torso * 0.8) seam(ctx, T, shT.t1 - 0.045, shT.g, 0.3);
    }
    /* בלי קו אמצע במפשעה — יחד עם ההדגשה הכתומה הוא יצר צורה לא רצויה (דצמבר 2026) */
    if (!LITE) shadeFront(ctx, T, outline(T, { t0: shT.t1, capA: false, capB: false, n: 28 }));
    if (back && !LITE) {
      /* עמוד השדרה וקו השכמות דרך החולצה */
      ctx.globalAlpha = 0.3; seg(ctx, at(T, 0.95, 0), at(T, 0.2, 0), SK.line, 1.3);
      [-1, 1].forEach(function (sd) { seg(ctx, at(T, 0.86, 4 * sd), at(T, 0.66, 9 * sd), SK.line, 1.1); });
      ctx.globalAlpha = 1;
    } else if (!LITE) {
      if (FIG.top[0] > 0.3) {
        /* בטן חשופה (טופ ספורט): קו אמצע וקווי אלכסון עדינים — בטן מעוצבת; ורצועת הגומי של הטופ */
        ctx.globalAlpha = 0.35;
        seg(ctx, at(T, 0.24, 0), at(T, 0.56, 0), SK.skinFar, 1.4);
        [-1, 1].forEach(function (sd) { seg(ctx, at(T, 0.2, 6.5 * sd), at(T, 0.4, 8.2 * sd), SK.skinFar, 1.2); });
        ctx.globalAlpha = 1;
        if (T.len > L.torso * 0.8) { var nv = at(T, 0.27, 0); ctx.save(); ctx.globalAlpha = 0.34; ctx.fillStyle = SK.skinFar; ctx.beginPath(); ctx.ellipse(nv[0], nv[1], 1, 1.5, Math.atan2(n[1], n[0]), 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
        seam(ctx, T, t0s + 0.04, 0.9, 0.2, '#000000');
      } else {
        /* קו החזה מתחת לגופייה: קפל אור עדין מתחת לכל שריר חזה, וקו אמצע */
        ctx.save(); ctx.clip(sp); ctx.strokeStyle = isDark(SK.shirt) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.1)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        [-1, 1].forEach(function (sd) { var a = at(T, 0.705, 1.6 * sd), c = at(T, 0.64, 11 * sd), e = at(T, 0.745, 20.5 * sd); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]); ctx.stroke(); });
        var m0 = at(T, 0.725, 0), m1 = at(T, 0.83, 0); ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
        ctx.restore();
      }
    }

    var A = function (i) { return i === 0 ? 0.88 : 0.48; };
    function both(fn) { fn(LR, 1); fn(LL, -1); }
    function ell(c, rx, ry, al) { ctx.globalAlpha = Math.min(1, al * EFF); ctx.fillStyle = MC; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, Math.atan2(n[1], n[0]), 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    if (back) mus.forEach(function (k, i) {
      var al = A(i);
      /* מאחור: רחב גבי, טרפז ומעויינים, עכוז, המסטרינג ותאומים */
      if (k === 'traps' || k === 'back' && CURP === 'shrug') { ell(at(T, 0.94, 0), 13, 6.5, al); ell(at(T, 0.86, 9), 5, 5, al * 0.8); ell(at(T, 0.86, -9), 5, 5, al * 0.8); }
      else if (k === 'back') { paint(ctx, lens(T, 1, 0.34, 0.84, 0.3), al); paint(ctx, lens(T, -1, 0.34, 0.84, 0.3), al);
        ell(at(T, 0.93, 0), 10, 5.5, al); ell(at(T, 0.74, 5), 3.6, 7, al * 0.8); ell(at(T, 0.74, -5), 3.6, 7, al * 0.8); }
      else if (k === 'glutes') { ell(at(T, -0.1, 7.5), 8.5, 9, al); ell(at(T, -0.1, -7.5), 8.5, 9, al); }
      else if (k === 'hams') both(function (Lg) { paint(ctx, lens(Lg.th, 0, 0.15, 0.85, 0.6), al); });
      else if (k === 'calves') both(function (Lg) { paint(ctx, lens(Lg.sh, 0, 0.08, 0.5, 0.7), al); });
      else if (k === 'core') { ell(at(T, 0.3, 4), 2.8, 13, al); ell(at(T, 0.3, -4), 2.8, 13, al); }
    });
    else mus.forEach(function (k, i) {
      var al = A(i);
      if (k === 'quads') both(function (Lg) { paint(ctx, lens(Lg.th, 0, 0.3, 0.9, 0.6), al); });
      else if (k === 'hams') { /* מלפנים לא רואים את ההמסטרינג — ההדגשה בצד הפנימי של הירך נראתה במפשעה */ }
      else if (k === 'calves') both(function (Lg) { paint(ctx, lens(Lg.sh, 1, 0.08, 0.56, 0.35), al); paint(ctx, lens(Lg.sh, -1, 0.08, 0.56, 0.35), al); });
      else if (k === 'glutes') { /* מלפנים לא רואים את העכוז — בלי הדגשה באגן */ }
      else if (k === 'chest') { ell(at(T, 0.8, 9.5), 8.5, 6.2, al); ell(at(T, 0.8, -9.5), 8.5, 6.2, al); }
      /* בטן: שני טורי הישר הבטני בגובה הטבור ומעליו — לא אליפסה אחת צרה מעל המפשעה */
      else if (k === 'core') { ell(at(T, 0.5, 4.2), 3.6, 9, al); ell(at(T, 0.5, -4.2), 3.6, 9, al); }
      else if (k === 'back') { paint(ctx, lens(T, 1, 0.45, 0.92, 0.22), al); paint(ctx, lens(T, -1, 0.45, 0.92, 0.22), al); }
      else if (k === 'traps') { ell(at(T, 1.0, 11.5), 6.5, 3.8, al); ell(at(T, 1.0, -11.5), 6.5, 3.8, al); }
    });

    var neck = part(at(T, 1.0, 0), b.head, FIG.neckF || [[0, 6.5, 6.5], [0.45, 5.6, 5.6], [1, 5.6, 5.6]], n);
    if (back) headBack(ctx, b.head, tv, n, neck); else headFront(ctx, b.head, tv, n, neck);
    if (!HCTX.ab || back) armsDraw();
    /* מאחור יד ימין שלו בצד ימין של המסך */
    if (back) { if (!hid[1]) tattooForearm(ctx, AL); } else if (!HCTX.ab) { if (!hid[0]) tattooForearm(ctx, AR); if (!hid[1]) tattooInner(ctx, AL, false); }
    mus.forEach(function (k, i) {
      var al = A(i);
      [AR, AL].forEach(function (Ar, ai) {
        if (hid[ai] && k !== 'shoulders') return;
        if (k === 'shoulders') paint(ctx, lens(Ar.ua, 0, -0.02, 0.42, 0.9), al);
        else if (k === 'biceps' && !back) paint(ctx, lens(Ar.ua, 0, 0.24, 0.9, 0.5), al);
        else if (k === 'triceps') paint(ctx, lens(Ar.ua, back ? 0 : Ar.ls, 0.15, 0.9, back ? 0.6 : 0.45), al);
      });
    });
  }
  /* צוואר מלפנים / מאחור: בלי קו בבסיס — שם הוא נבלע בטרפז; רק שני קווי הצד */
  function neckFB(ctx, neck, front) {
    var o = { t0: -0.02, capA: false, capB: false };
    var np = outline(neck, o);
    ctx.fillStyle = SK.skin; ctx.fill(np); shadeFront(ctx, neck, np, profAt(neck.K, 0.5)[0] + 0.6);
    if (LITE) return;
    [1, -1].forEach(function (sd) {
      var w0 = profAt(neck.K, 0.3), w1 = profAt(neck.K, 0.85);
      seg(ctx, at(neck, 0.3, sd > 0 ? w0[0] : -w0[1]), at(neck, 0.85, sd > 0 ? w1[0] : -w1[1]), SK.line, SK.lw);
      /* שריר הצוואר: מהלסת אל שקע הצוואר */
      if (front) { ctx.save(); ctx.globalAlpha = 0.13; seg(ctx, at(neck, 0.52, sd * (w0[0] - 1.1)), at(neck, 0.07, sd * 1.7), SK.line, 1); ctx.restore(); }
    });
  }
  /* ראש מאחור: שיער, אוזניים, עורף. אראל — פייד: קצר ובהיר בצדדים ובעורף,
     תלתלים למעלה. המתאמנת — שיער חלק וקוקו שיורד על הגב */
  function headBack(ctx, H, hv, n, neck) {
    function q(x, y) { return [H[0] + n[0] * x + hv[0] * y, H[1] + n[1] * x + hv[1] * y]; }
    function Q(a) { return a.map(function (p) { return q(p[0], p[1]); }); }
    var ang = Math.atan2(n[1], n[0]);
    neckFB(ctx, neck);
    headScale(ctx, H);
    [-1, 1].forEach(function (sd) { var e = q(12.6 * sd, -1); ctx.beginPath(); ctx.ellipse(e[0], e[1], 2.8, 4.4, ang, 0, Math.PI * 2);
      ctx.fillStyle = SK.ear || '#C08B66'; ctx.fill(); ctx.strokeStyle = SK.line; ctx.lineWidth = 1.1; ctx.stroke(); });
    var hd = new Path2D(), pts = [];
    for (var i = 0; i < 28; i++) {
      var a = i / 28 * Math.PI * 2, x = Math.cos(a) * 12.6, y = Math.sin(a) * 15;
      if (y < 0) x *= 1 - 0.22 * Math.pow(-y / 15, 2);
      pts.push(q(x, y + 0.5));
    }
    hd.moveTo(pts[0][0], pts[0][1]); pts.forEach(function (p) { hd.lineTo(p[0], p[1]); }); hd.closePath();
    group(ctx, [[hd, SK.skin]]);
    ctx.save(); ctx.clip(hd);
    if (FIG.hair === 'fade') {
      /* פייד מאחור: שיער מלא למעלה שמתבהר בהדרגה אל העורף, עם קו עורף מעוגל.
         קודם היה כאן מלבן חום אחיד עם קצה ישר — נראה כמו פנים ריקות */
      var g0 = q(0, 3), g1 = q(0, -13), gr = ctx.createLinearGradient(g0[0], g0[1], g1[0], g1[1]);
      gr.addColorStop(0, rgba(SK.hair, 0.98)); gr.addColorStop(0.36, rgba(SK.hair, 0.9)); gr.addColorStop(0.62, rgba(SK.hair, 0.72));
      gr.addColorStop(0.84, rgba(SK.hair, 0.42)); gr.addColorStop(1, rgba(SK.hair, 0.14));
      ctx.fillStyle = gr; ctx.fill(blob(Q([[-20, 30], [20, 30], [20, -6], [11, -9.5], [5, -12.4], [0, -13.2], [-5, -12.4], [-11, -9.5], [-20, -6]])));
      ctx.fillStyle = SK.hair; ctx.fill(poly(Q([[-11.6, 6], [-6, 7.6], [0, 7], [6, 7.6], [11.6, 6], [12, 30], [-12, 30]])));
    } else {
      ctx.fillStyle = SK.hair; ctx.fill(poly(Q([[-20, -16], [20, -16], [20, 30], [-20, 30]])));
      ctx.globalAlpha = 0.25; [-6, -2, 2, 6].forEach(function (x) { seg(ctx, q(x * 0.4, 13), q(x, -10), SK.line, 1); }); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (FIG.hair === 'fade') {
      var cl = [];
      for (var th = 20; th <= 160; th += 14) { var r = th * Math.PI / 180; cl.push([circle(q(Math.cos(r) * 11.8, Math.sin(r) * 13.4 + 3.4), th < 30 || th > 150 ? 3.1 : 3.9), SK.hair]); }
      cl.push([circle(q(-4, 8), 3), SK.hair], [circle(q(4, 8.4), 3), SK.hair], [circle(q(0, 11), 3), SK.hair]);
      cl.forEach(function (c) { rim(ctx, c[0]); });
      group(ctx, cl);
      curlMarks(ctx, Q([[-7, 11.6], [-2.4, 13.6], [2.6, 13.8], [7, 11.8], [-4.4, 8.6], [4.6, 9], [0, 10.4], [0, 6.2]]), ang);
    }
    if (FIG.hair === 'pony') {
      /* הקוקו נאסף גבוה ויורד על העורף והגב */
      var tp = q(0, 9);
      ponytail(ctx, tp, [-hv[0], -hv[1]], hv, 0.12);
      group(ctx, [[circle(tp, 4.4), SK.hair]]); seg(ctx, q(-3, 6.4), q(3, 6.4), SK.tie || SK.hair, 2.4);
    }
    ctx.restore();
  }
  function headFront(ctx, H, hv, n, neck) {
    function q(x, y) { return [H[0] + n[0] * x + hv[0] * y, H[1] + n[1] * x + hv[1] * y]; }
    function Q(a) { return a.map(function (p) { return q(p[0], p[1]); }); }
    var ang = Math.atan2(n[1], n[0]), hk = FIG.headK || 1;
    headScale(ctx, H);
    /* קוקו מאחורי הראש — מציץ ליד הצוואר ומתנדנד לצדדים */
    if (FIG.hair === 'pony') ponytail(ctx, q(0, 11), [-hv[0] * 0.15 + n[0] * 0.25, -hv[1] * 0.15 + n[1] * 0.25], hv, 0.3);
    [-1, 1].forEach(function (sd) { var e = q(12.6 * sd, -1); ctx.beginPath(); ctx.ellipse(e[0], e[1], 2.8, 4.4, ang, 0, Math.PI * 2);
      ctx.fillStyle = SK.ear || '#C08B66'; ctx.fill(); ctx.strokeStyle = SK.line; ctx.lineWidth = 1.1; ctx.stroke();
      if (!LITE) { ctx.strokeStyle = rgba('#000000', 0.22); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(e[0], e[1], 1.3, 2.6, ang, 0.5, 2.7); ctx.stroke(); } });
    ctx.restore();
    var hd = new Path2D(), pts = [];
    for (var i = 0; i < 28; i++) {
      var a = i / 28 * Math.PI * 2, x = Math.cos(a) * 12.6, y = Math.sin(a) * 15;
      if (y < 0) x *= 1 - 0.28 * Math.pow(-y / 15, 2);   /* לסת צרה מהמצח */
      pts.push(q(x, y + 0.5));
    }
    hd.moveTo(pts[0][0], pts[0][1]); pts.forEach(function (p) { hd.lineTo(p[0], p[1]); }); hd.closePath();
    neckFB(ctx, neck, true);
    if (!LITE) {
      /* הצל של הסנטר על הצוואר */
      ctx.save(); ctx.clip(outline(neck, { t0: -0.02, capA: false, capB: false }));
      var cs = q(0, -13.5 * hk); ctx.fillStyle = 'rgba(40,16,6,0.24)'; ctx.beginPath(); ctx.ellipse(cs[0], cs[1], 10, 6.2, ang, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    headScale(ctx, H);
    group(ctx, [[hd, SK.skin]]);
    /* נפח לפנים: אור במרכז וצל רך בצדדים */
    shadeFront(ctx, { a: H, v: hv, len: 1, nf: n, K: null }, hd, 13.6, 0.6);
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
      curlMarks(ctx, Q([[-7.2, 12.4], [-2.6, 14.2], [2.4, 14.6], [7, 12.6], [-4.6, 10.6], [4.6, 10.8], [0, 11.6]]), ang);
    }
    if (FIG.hair !== 'fade' && !LITE) {
      /* קווי שיער משוך לאחור, מהמצח אל הקוקו */
      ctx.save(); ctx.strokeStyle = SK.hairLine; ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.globalAlpha = 0.8;
      [[-9.6, 4.6, -6.4, 11.4, -1.6, 13.2], [9.6, 4.6, 6.4, 11.4, 1.6, 13.2], [-5.2, 8.4, -3.2, 11.6, -0.8, 12.6], [5.2, 8.4, 3.2, 11.6, 0.8, 12.6]].forEach(function (L3) {
        var a0 = q(L3[0], L3[1]), c0 = q(L3[2], L3[3]), e0 = q(L3[4], L3[5]); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(c0[0], c0[1], e0[0], e0[1]); ctx.stroke(); });
      ctx.restore();
    }
    if (FIG.hair === 'pony') { var tp = q(0, 14.2); group(ctx, [[circle(tp, 4.2), SK.hair]]); seg(ctx, q(-2.8, 12.4), q(2.8, 12.4), SK.tie || SK.hair, 2.2); }
    var bw = FIG.beard ? 2 : 1.5;
    if (LITE) {
      [-1, 1].forEach(function (sd) {
        var e = q(4.8 * sd, 0.5); ctx.fillStyle = SK.line; ctx.beginPath(); ctx.arc(e[0], e[1], 1.4, 0, Math.PI * 2); ctx.fill();
        seg(ctx, q(2.5 * sd, 4.35), q(7.5 * sd, 4.15), SK.hair, bw);
      });
      if (FIG.beard) seg(ctx, q(-2.4, -7.6), q(2.4, -7.6), SK.lip || '#7A4A3A', 1.1);
      else seg(ctx, q(-2.8, -8.8), q(2.8, -8.8), SK.lip || '#A8463E', 1.6);
      ctx.restore(); return;
    }
    /* פנים: עיניים עם לובן, אישון ועפעף, גבות מקושתות, אף ושפתיים — קודם היו נקודות וקווים ישרים */
    ctx.lineCap = 'round';
    [-1, 1].forEach(function (sd) {
      var e = q(4.8 * sd, 0.5);
      ctx.beginPath(); ctx.ellipse(e[0], e[1], 2.45, 1.3, ang, 0, Math.PI * 2); ctx.fillStyle = '#F1EAE0'; ctx.fill();
      var ir = q(4.68 * sd, 0.55); ctx.fillStyle = FIG.eye || '#2E1C12'; ctx.beginPath(); ctx.arc(ir[0], ir[1], 1.27, 0, Math.PI * 2); ctx.fill();
      var a = q(2.25 * sd, 0.7), c = q(4.9 * sd, 2.65), z = q(7.45 * sd, 0.9);
      ctx.strokeStyle = SK.line; ctx.lineWidth = FIG.beard ? 1 : 1.25; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], z[0], z[1]); ctx.stroke();
      var b0 = q(2.2 * sd, 3.95), b1 = q(5.3 * sd, 5.4), b2 = q(7.9 * sd, 4);
      ctx.strokeStyle = SK.hair; ctx.lineWidth = bw; ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.quadraticCurveTo(b1[0], b1[1], b2[0], b2[1]); ctx.stroke();
    });
    /* אף: צל עדין לאורך הגשר וקצה האף (אצל הגבר גבוה יותר — מעל השפם) */
    var ny = FIG.beard ? 1.5 : 0;
    seg(ctx, q(1.1, 0.2), q(1.5, -3.2 + ny * 0.6), rgba('#000000', 0.13), 1.1);
    var n0 = q(-1.7, -4.4 + ny), n1 = q(0, -6.2 + ny), n2 = q(1.7, -4.4 + ny);
    ctx.strokeStyle = rgba('#000000', 0.3); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(n0[0], n0[1]); ctx.quadraticCurveTo(n1[0], n1[1], n2[0], n2[1]); ctx.stroke();
    if (FIG.beard) seg(ctx, q(-2.4, -7.6), q(2.4, -7.6), SK.lip || '#7A4A3A', 1.1);
    else {
      ctx.fillStyle = SK.lip || '#A8463E';
      ctx.fill(blob(Q([[-3.1, -8.5], [-1.3, -7.7], [0, -8.05], [1.3, -7.7], [3.1, -8.5], [0, -8.95]])));
      ctx.globalAlpha = 0.82; ctx.fill(blob(Q([[-2.7, -8.9], [0, -9], [2.7, -8.9], [1.5, -10.3], [-1.5, -10.3]]))); ctx.globalAlpha = 1;
      seg(ctx, q(-3, -8.75), q(3, -8.75), rgba('#000000', 0.32), 0.8);
    }
    ctx.restore();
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
    vis.forEach(function (x) {
      /* בעצירה אין מה לצייר מחדש — רק אחרי צעד, גרירה או החלפת זווית */
      if (x.ctl && x.ctl.paused && !x.dirty) { x.ctl.last = now; return; }
      x.dirty = false;
      draw(x.cv, x.s, tOf(x, now), false, x.lite);
      if (x.onCtl) x.onCtl();
    });
  }
  /* הזמן בתוך החזרה. קנבס רגיל — שעון משותף לכולם. בחלון התרגיל יש לו
     שעון משלו (ctl): עצירה, הילוך איטי וצעד בין תנוחות */
  function tOf(x, now) {
    var c = x.ctl; if (!c) return ((now - T0) / x.s.dur) % 1;
    if (!c.paused) c.pos += Math.max(0, Math.min(100, now - c.last)) / x.s.dur * c.speed;
    c.last = now; return c.pos % 1;
  }
  var IO = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(function (ents) {
    ents.forEach(function (en) { LIVE.forEach(function (x) { if (x.cv === en.target) x.vis = en.isIntersecting; }); });
  }) : null;

  function mount(cv, name, opt) {
    opt = opt || {};
    var c = opt.cls || classify(name, opt.m, opt.e); if (!c) return false;
    var s = build(c, name); if (!s) return false;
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
    return item;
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
                trx: 'רצועות', ball: 'כדור', lmine: 'לנדמיין', bw: 'משקל גוף', water: 'מים', bench: 'ספסל', bike: 'מכשיר', other: '', bag: 'שק', mitts: 'פאדים', rope: 'חבל' };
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
    fsquat: 'כפות הרגליים צמודות, הברכיים קדימה מעל הבהונות ולא פנימה, עקבים על הרצפה',
    'stephams:brick': 'כריות כפות הרגליים על הלבנה והעקבים על הרצפה, ברכיים ישרות אבל לא נעולות, מתקפלים מהאגן',
    'wallcalf:brick': 'כרית כף הרגל על הלבנה והעקב על הרצפה, ברך ישרה, מעבירים משקל קדימה עד מתיחה בשוק',
    'stretchhip:flow': 'הברך האחורית וכף הרגל הקדמית לא זזות. בלאנג׳ הידיים למעלה, ואז האגן אחורה, הרגל הקדמית מתיישרת והידיים אל כף הרגל',
    'stretchup:reach': 'האצבעות שלובות, דוחפים את הכפות קדימה והגב העליון מתעגל לאחור. הכתפיים רחוק מהאוזניים',
    'stretchup:reachup': 'האצבעות שלובות: קודם קדימה עד שהגב העליון נפתח, ואז בידיים ישרות עד מעל הראש, בלי קשת בגב',
    'hip9090:rot': 'הרגליים נשארות ב-90-90 והישבן על הרצפה, הגו מסתובב מעל השוק הקדמית וחוזר',
    onelegstand: 'הברך של רגל העמידה רכה, האגן ישר, מבט לנקודה קבועה',
    squatkneel: 'ברך אחרי ברך או שתיהן יחד, בשליטה ובלי ליפול על הברכיים. החזה נשאר גבוה',
    kneeljump: 'טוענים אגן אחורה, מניפים ידיים וקופצים בבת אחת. נחיתה רכה על כף רגל מלאה, הברכיים בקו הבהונות',
    itstretch: 'רגל אחת חוצה מאחורי השנייה, האגן נדחף לצד של הרגל האחורית והזרוע מעל הראש',
    halo: 'מעגל איטי סביב הראש, קרוב לראש. הצלעות למטה והגב לא מתקמר, רק הידיים זזות',
    dislocate: 'אחיזה רחבה וידיים ישרות, מעבירים מעל הראש לאט; אם מתכופף המרפק — להרחיב את האחיזה',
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
    'pullup:mu': 'משיכה מהירה עד החזה, מעבירים את המרפקים מעל המוט ודוחפים עד ידיים ישרות', 'plank:pike': 'האגן עולה גבוה, הברכיים והמרפקים ישרים', 'row:onedb': 'יד וברך על הספסל, הגב ישר, מושכים את המרפק אל המותן',
    'row:onekb': 'יד אחת על הברך הקדמית, גב ישר, מושכים את הקטלבל אל הטבור', 'fsideplank:star': 'על יד אחת וצד כף הרגל, גוף בקו ישר, יד ורגל עליונות פתוחות', 'ropeclimb:sit': 'מתחילים בישיבה ומושכים יד אחר יד, הרגליים ישרות ולא עוזרות',
    'row:pendlay': 'הגב מקביל לרצפה, כל חזרה מתחילה מהרצפה', 'row:yates': 'גו זקוף מעט יותר, משיכה לבטן', 'row:gorilla': 'יד אחת לוחצת על הקטלבל שעל הרצפה, השנייה מושכת, ומתחלפים',
    'clean:hang': 'מתחילים מעל הברך, דחיפה מהירה של האגן ותפיסה במרפקים גבוהים', 'clean:power': 'מהרצפה עד הכתפיים, תפיסה בברכיים רכות', 'clean:jshrug': 'קפיצה מהאגן עם משיכת כתפיים, הזרועות ישרות',
    'clean:tire': 'חזה צמוד לצמיג, הדחיפה מהרגליים והאגן ולא מהגב', 'snatch:pp': 'כפיפה קצרה, דחיפה מהרגליים ואז לחיצה', 'snatch:pj': 'כפיפה אחת לדחיפה וכפיפה שנייה לקבלת המוט', 'snatch:sj': 'דחיפה מהרגליים ונחיתה בפיצול מתחת למוט',
    'superman:swim': 'יד ורגל נגדיות עולות לסירוגין, החזה מורם מעט', 'fsideplank:dip': 'האגן יורד לאט ועולה, הכתף מעל המרפק', 'getup:floor': 'הישענות על המרפק, על היד, כריעה על ברך ועמידה — ובחזרה באותה דרך',
    burpee: 'חזה לרצפה, קפיצה למעלה, קצב שאפשר לשמור', box: 'הידיים חוזרות לשמירה אחרי כל מכה',
    kick: 'רגל העמידה מסתובבת, חוזרים לעמידה מאוזנת', fhipmachine: 'גב צמוד, תנועה מבוקרת לשני הכיוונים', hydrant: 'על ארבע, הברך עולה לצד בלי שהגו זז', fsidelie: 'העקב מוביל, הבהונות לא פונות לתקרה', rollout: 'האגן נשאר בקו, הגב לא מתקמר', wristcurl: 'האמות נשענות, רק שורש כף היד זז'
  };
  function noteOf(name) {
    var e = libNear(name); if (e && e.note) return e.note;
    var c = classify(name); if (!c) return '';
    /* "כפיפת מרפק פטיש" שהוקלד ביד קיבל את ההסבר של כפיפה רגילה */
    if (c.p === 'curl' && !c.v && /פטיש/.test(name)) return 'אחיזה ניטרלית — האגודל למעלה, מרפקים צמודים לגוף';
    return DEF_NOTE[c.p + ':' + c.v] || DEF_NOTE[c.p] || '';
  }
  /* ---------- טעויות נפוצות, להקל ולהקשות ----------
     לכל תנועה: 2-3 טעויות שרואים הכי הרבה, דרך אחת להקל ודרך אחת
     להקשות. מפתח p:v גובר על p. תנועה בלי שורה מקבלת שורה של המשפחה
     שלה (מתיחה, החזקה, אירובי, מוביליטי, כוח) לפי סוג הניתוח שלה */
  var TIPS = {
    squat: ['ברכיים שקורסות פנימה|עקבים שמתרוממים|הגב מתעגל בתחתית', 'סקוואט לספסל או לקופסה, טווח קצר יותר', 'עצירה של 2 שניות בתחתית, או ירידה של 3 שניות'],
    'squat:deep': ['עקבים שמתרוממים|הגב קורס קדימה', 'להחזיק משהו יציב מלפנים, או צלחת מתחת לעקבים', 'להחזיק יותר זמן ולדחוף את הברכיים החוצה עם המרפקים'],
    'squat:wall': ['הגב עוזב את הקיר|הברכיים עוברות את הבהונות', 'לעלות קצת, זווית ברך פתוחה יותר', 'לרדת עד שהירכיים מקבילות לרצפה, או להחזיק משקולת'],
    'squat:sissy': ['האגן נשבר אחורה במקום קו ישר מהברך לכתף|עולים מהר מדי', 'אחיזה במשהו יציב וטווח קצר', 'משקולת על החזה'],
    fsquat: ['עקבים שמתרוממים|ברכיים שקורסות פנימה', 'משקל קל יותר וטווח קצר', 'עצירה של 2 שניות בתחתית'],
    'fsquat:sumo': ['ברכיים שקורסות פנימה|הגב מתעגל', 'בלי משקל, טווח קצר', 'משקולת צמודה לחזה ועצירה בתחתית'],
    deadlift: ['הגב מתעגל|המוט מתרחק מהרגליים|מושכים עם הידיים במקום לדחוף את הרצפה', 'קטלבל או מוט מוגבה, מוט משושה', 'עצירה מתחת לברך, או עמידה על צלחת (דפיסיט)'],
    'deadlift:sumo': ['ברכיים שקורסות פנימה|האגן עולה לפני הכתפיים', 'קטלבל מוגבה על צלחות', 'עצירה של שנייה לפני הרצפה'],
    hinge: ['הגב מתעגל|הברכיים מתכופפות והתנועה הופכת לסקוואט|המשקל מתרחק מהרגליים', 'משקל קל וטווח עד אמצע השוק', 'ירידה של 3 שניות, או רגל אחת'],
    'hinge:single': ['האגן נפתח לצד|הגב מתעגל', 'נגיעה קלה בקיר או אחיזה בספסל', 'משקולת ביד הנגדית לרגל העמידה'],
    'hinge:jeff': ['משקל כבד מדי|תנועה מהירה', 'בלי משקל וטווח קצר', 'משקל קל, חוליה אחרי חוליה'],
    'hinge:pt': ['מושכים עם הידיים|הגב מתעגל', 'משקל קל יותר', 'עצירה של שנייה בעמידה'],
    goodmorning: ['הגב מתעגל|הברכיים מתכופפות הרבה', 'בלי משקל, ידיים על החזה', 'משקל קל וירידה איטית'],
    lunge: ['הברך הקדמית קורסת פנימה|צעד קצר מדי|הגו נופל קדימה', 'לאנג׳ במקום עם אחיזה', 'משקולות בידיים, או לאנג׳ הליכה'],
    bulgarian: ['הברך הקדמית קורסת פנימה|דוחפים מהרגל האחורית', 'בלי משקל וטווח קצר', 'משקולות בידיים וירידה איטית'],
    stepup: ['דוחפים מהרגל שעל הרצפה|הברך קורסת פנימה', 'מדרגה נמוכה יותר', 'ספסל גבוה יותר, משקולות בידיים'],
    fstepside: ['דוחפים מהרגל שעל הרצפה|הברך קורסת פנימה', 'מדרגה נמוכה יותר', 'משקולות בידיים'],
    pistol: ['העקב מתרומם|הברך קורסת פנימה', 'ישיבה לספסל, עם אחיזה', 'משקולת קלה מול החזה'],
    fsidelunge: ['הברך קורסת פנימה|העקב מתרומם', 'טווח קצר, עם אחיזה', 'משקולת מול החזה'],
    legpress: ['נעילת הברכיים למעלה|הגב התחתון מתרומם מהמשענת בתחתית|ברכיים שקורסות פנימה', 'משקל קל וטווח קצר יותר', 'רגל אחת, או עצירה בתחתית'],
    legext: ['זורקים את הרגל למעלה|הישבן מתרומם מהמושב', 'משקל קל יותר', 'רגל אחת, עצירה של 2 שניות למעלה'],
    legcurl: ['האגן מתרומם מהכרית|מקפיצים בירידה', 'משקל קל יותר', 'רגל אחת, ירידה של 3 שניות'],
    'legcurl:ball': ['האגן נופל באמצע|תנועה מהירה', 'שתי רגליים וטווח קצר', 'רגל אחת'],
    nordic: ['האגן נשבר ומתכופף|נופלים מהר בסוף', 'גומייה לעזרה, טווח קצר', 'ירידה איטית יותר, עד הרצפה'],
    calf: ['טווח קצר וקפיצי|הברכיים מתכופפות כדי לדחוף', 'שתי רגליים בלי משקל', 'רגל אחת על מדרגה, עצירה של 2 שניות למעלה ולמטה'],
    'calf:seated': ['טווח קצר|דוחפים עם הידיים על הברכיים', 'בלי משקל', 'עצירה של 2 שניות למעלה'],
    'calf:toes': ['מתנדנדים עם הגוף|טווח קצר', 'בישיבה', 'בעמידה עם הגב לקיר'],
    hipthrust: ['קשת בגב בשיא|דוחפים מהבהונות|הסנטר עולה לתקרה', 'גשר עכוז מהרצפה', 'רגל אחת, או עצירה של 2 שניות בשיא'],
    bridge: ['קשת בגב בשיא|דוחפים מהבהונות', 'טווח קטן יותר', 'רגל אחת, או משקל על האגן'],
    press: ['הישבן מתרומם מהספסל|מרפקים פתוחים ל-90 מעלות|המוט מקפץ מהחזה', 'משקולות קלות או לחיצה במכונה', 'עצירה של שנייה על החזה, ירידה של 3 שניות'],
    'press:incline': ['שיפוע גבוה מדי שהופך את התרגיל לכתפיים|מרפקים פתוחים ל-90 מעלות', 'משקל קל יותר', 'עצירה של שנייה למטה'],
    'press:decline': ['ירידה מהירה לצוואר|מרפקים פתוחים ל-90 מעלות', 'משקל קל יותר', 'עצירה של שנייה למטה'],
    'press:floor': ['המרפקים נוחתים בכוח על הרצפה|השכמות לא צמודות', 'משקולות קלות', 'עצירה של שנייה כשהמרפק על הרצפה'],
    'press:stand': ['קשת בגב|הכתפיים עולות לאוזניים', 'צעד קטן קדימה ומשקל קל', 'יד אחת בכל פעם'],
    pushup: ['האגן נופל או עולה|מרפקים פתוחים לצדדים|הראש נופל קדימה', 'ידיים על ספסל, או על הברכיים', 'רגליים על ספסל, ירידה איטית, או עצירה ליד הרצפה'],
    'pushup:incline': ['האגן נופל|מרפקים פתוחים לצדדים', 'משטח גבוה יותר', 'משטח נמוך יותר, עד הרצפה'],
    'pushup:decline': ['האגן נופל|הראש נופל קדימה', 'ספסל נמוך יותר', 'ספסל גבוה יותר'],
    'pushup:knees': ['האגן מתקפל|מרפקים פתוחים לצדדים', 'ידיים על ספסל', 'שכיבות סמיכה רגילות'],
    'pushup:pike': ['הגב מתעגל|מרפקים פתוחים לצדדים', 'אגן נמוך יותר', 'רגליים על ספסל'],
    'pushup:feet': ['האגן נופל|הכדור בורח לצד', 'הכדור קרוב יותר לברכיים', 'רגל אחת על הכדור'],
    dip: ['ירידה עמוקה עם כאב בכתף|כתפיים עולות לאוזניים', 'גומייה לעזרה, או רק ירידות איטיות', 'משקל בחגורה'],
    benchdip: ['כתפיים עולות|ירידה עמוקה מדי', 'ברכיים כפופות', 'רגליים ישרות על ספסל'],
    hspu: ['קשת בגב|מרפקים פתוחים לצדדים', 'שכיבת סמיכה פייק', 'טווח מלא עד הרצפה'],
    fly: ['המרפקים מתכופפים ומתיישרים|ירידה עמוקה שמושכת בכתף', 'משקל קל וטווח קצר', 'עצירה של שנייה כשהידיים נפגשות'],
    ohp: ['קשת בגב התחתון|המשקל בורח קדימה|הברכיים מקפיצות', 'בישיבה עם משענת, או משקל קל יותר', 'עצירה של שנייה למעלה וירידה איטית'],
    'ohp:seated': ['הגב עוזב את המשענת|נעילה בכוח של המרפקים', 'משקל קל יותר', 'ירידה של 3 שניות'],
    'ohp:kneel': ['קשת בגב|הגו נוטה לצד', 'משקל קל יותר', 'עצירה של שנייה למעלה'],
    'ohp:z': ['נשענים אחורה|הרגליים מתכופפות', 'משקל קל, ישיבה על כרית', 'מוט במקום משקולות'],
    fraise: ['תנופה עם הגו|כתפיים עולות לאוזניים|הרמה מעל גובה הכתף', 'משקל קל, יד אחת עם אחיזה', 'עצירה למעלה וירידה איטית'],
    'raise:front': ['תנופה עם הגו|הרמה מעל גובה הכתף', 'משקל קל יותר', 'עצירה של שנייה למעלה'],
    reardelt: ['תנופה|כתפיים עולות לאוזניים', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    facepull: ['מרפקים נמוכים|משיכה עם הגו', 'משקל קל יותר', 'עצירה בשיא עם סיבוב הידיים לאחור'],
    fpullapart: ['כתפיים עולות|מרפקים מתכופפים', 'גומייה קלה', 'עצירה של 2 שניות בשיא'],
    uprow: ['משיכה מעל גובה הכתף|אחיזה צרה מדי', 'משקל קל יותר', 'עצירה של שנייה למעלה'],
    shrug: ['מגלגלים את הכתפיים|מכופפים מרפקים', 'משקל קל יותר', 'עצירה של 2 שניות למעלה'],
    fextrot: ['המרפק עוזב את הגוף|הסיבוב מגיע מהגו', 'גומייה קלה', 'עצירה של 2 שניות בסוף'],
    row: ['הגב מתעגל|משיכה עם תנופה|כתפיים עולות', 'משקל קל, יד אחת עם תמיכה בספסל', 'עצירה של שנייה בשיא הכיווץ'],
    'row:chest': ['החזה עוזב את הספסל|כתפיים עולות', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    'row:seal': ['החזה עוזב את הספסל|כתפיים עולות', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    seatedrow: ['נדנוד עם הגו|כתפיים עולות', 'משקל קל יותר', 'עצירה של שנייה בבטן'],
    invrow: ['האגן נופל|כתפיים עולות', 'גוף זקוף יותר', 'רגליים מורמות על ספסל'],
    pulldown: ['נשענים הרבה אחורה|משיכה מאחורי הראש|כתפיים עולות', 'משקל קל יותר', 'עצירה בחזה וירידה איטית'],
    kpulldown: ['הגו מסתובב|הכתף עולה', 'משקל קל יותר', 'עצירה של שנייה למטה'],
    straightpull: ['המרפקים מתכופפים|הגו מתנדנד', 'משקל קל יותר', 'עצירה של שנייה ליד הירכיים'],
    pullover: ['המרפקים מתכופפים|קשת בגב', 'משקל קל יותר', 'עצירה של שנייה במתיחה'],
    pullup: ['תנופה עם הרגליים|חצי טווח, הסנטר לא עובר את המוט|כתפיים עולות לאוזניים', 'גומייה או מכונת סיוע, או רק ירידות איטיות', 'עצירה למעלה, ירידה של 3 שניות, או משקל בחגורה'],
    'pullup:band': ['קופצים מלמטה|הגומייה עושה את כל העבודה', 'גומייה עבה יותר', 'גומייה דקה יותר'],
    'pullup:scap': ['מכופפים מרפקים|תנופה', 'תלייה רגילה בלבד', 'עצירה של 2 שניות בכל כיווץ'],
    hang: ['כתפיים עולות לאוזניים|תנופה', 'כפות הרגליים על הרצפה לעזרה', 'יותר זמן, או יד אחת'],
    curl: ['מניפים עם הגב|המרפקים זזים קדימה', 'משקל קל יותר', 'ירידה של 3 שניות, או עצירה של שנייה למעלה'],
    'curl:preacher': ['מקפיצים מלמטה ביישור מלא|הכתפיים עוזבות את הכרית', 'משקל קל ועצירה לפני יישור מלא', 'ירידה איטית של 3-4 שניות'],
    'curl:incline': ['המרפקים נדחפים קדימה|הכתפיים עוזבות את הספסל', 'שיפוע זקוף יותר', 'שיפוע נמוך יותר, יותר מתיחה'],
    'curl:conc': ['מרימים עם הכתף|המרפק זז מהירך', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    'curl:spider': ['הגו מתרומם מהספסל|המרפקים זזים אחורה', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    'curl:trx': ['האגן נופל|המרפקים יורדים בזמן הכפיפה', 'לעמוד זקוף יותר', 'להתקרב לנקודת העיגון, גוף נמוך יותר'],
    pushdown: ['המרפקים זזים קדימה|הגו נשען על הכבל', 'משקל קל יותר', 'יד אחת, עצירה למטה'],
    ohext: ['מרפקים נפתחים לצדדים|קשת בגב', 'בישיבה עם משענת, משקל קל', 'עצירה של שנייה במתיחה'],
    skull: ['מרפקים נפתחים|המשקל נופל לפנים', 'משקל קל יותר', 'ירידה של 3 שניות'],
    kickback: ['הזרוע זזה|תנופה', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    wristcurl: ['האמות מתרוממות|משקל כבד מדי', 'משקל קל יותר', 'עצירה של שנייה למעלה'],
    crunch: ['מושכים בצוואר|עולים עם תנופה', 'ידיים על החזה וטווח קצר', 'משקולת על החזה ועצירה למעלה'],
    'crunch:situp': ['מושכים בצוואר|הרגליים מתרוממות', 'כפות הרגליים תפוסות', 'משקל על החזה'],
    legraise: ['הגב התחתון מתרומם מהרצפה|תנופה', 'ברכיים כפופות', 'רגליים ישרות וירידה איטית'],
    hangraise: ['תנופה|רק הירכיים עולות, האגן לא מתגלגל', 'ברכיים לחזה במקום רגליים ישרות', 'רגליים ישרות עד המוט, ירידה איטית'],
    dipraise: ['תנופה|כתפיים עולות', 'ברכיים כפופות', 'רגליים ישרות'],
    'dipraise:knees': ['תנופה|כתפיים עולות לאוזניים', 'טווח קצר יותר, ברך אחת בכל פעם', 'עצירה של שנייה למעלה, או רגליים ישרות'],
    'cobra:camel': ['האגן בורח לאחור ולא נשאר מעל הברכיים|כל הכיפוף מהגב התחתון', 'ידיים על האגן במקום על העקבים', 'כפות הרגליים שטוחות על הרצפה'],
    vup: ['תנופה|הגב קורס בתחתית', 'ברכיים כפופות', 'רגליים ישרות'],
    rollout: ['הגב נופל ומתקמר|האגן נשאר מאחור', 'מהברכיים וטווח קצר', 'מכפות הרגליים'],
    plank: ['האגן נופל|האגן גבוה מדי|עוצרים את הנשימה', 'על הברכיים', 'הרמת יד או רגל, או החזקה ארוכה יותר'],
    fsideplank: ['האגן נופל|הכתף לא מעל המרפק', 'ברך תחתונה על הרצפה', 'רגל עליונה מורמת'],
    'fsideplank:cph': ['האגן נופל|כאב בברך', 'הברך על הספסל במקום כף הרגל', 'החזקה ארוכה יותר'],
    'fsideplank:rot': ['האגן נופל|תנועה מהירה', 'בלי משקל', 'משקולת קלה ביד'],
    'plank:taps': ['האגן מתנדנד מצד לצד|הכתף קורסת', 'רגליים רחבות יותר', 'רגליים צמודות ונגיעה איטית'],
    'plank:reach': ['האגן מתנדנד מצד לצד|הכתף קורסת', 'רגליים רחבות יותר', 'עצירה של 2 שניות עם היד קדימה'],
    'plank:drag': ['האגן מסתובב עם הגרירה|האגן נופל', 'משקולת קלה ורגליים רחבות', 'משקולת כבדה יותר'],
    'plank:row': ['האגן מסתובב עם המשיכה|האגן נופל', 'משקל קל ורגליים רחבות', 'משקל כבד יותר, רגליים צמודות'],
    'plank:pike': ['הברכיים מתכופפות|הגב מתעגל במקום שהאגן יעלה', 'טווח קצר', 'עצירה של 2 שניות למעלה'],
    'fsideplank:star': ['האגן נופל|הכתף לא מעל כף היד', 'רגל עליונה מונחת על התחתונה', 'החזקה ארוכה יותר'],
    'plank:bear': ['האגן עולה גבוה|הברכיים נוגעות ברצפה', 'צעדים קטנים ולאט', 'צעדים ארוכים, או הליכה אחורה'],
    'plank:bearb': ['האגן עולה גבוה|הברכיים נוגעות ברצפה', 'צעדים קטנים ולאט', 'צעדים ארוכים יותר'],
    'plank:lean': ['המרפקים מתכופפים|האגן נופל', 'הטיה קטנה יותר', 'הטיה גדולה יותר של הכתפיים קדימה'],
    'plank:pppu': ['הכתפיים חוזרות אחורה|מרפקים נפתחים לצדדים', 'הידיים קרובות יותר לכתפיים', 'הידיים קרובות יותר לאגן'],
    'pullup:mu': ['תנופה גדולה מהרגליים|מרפק אחד עובר לפני השני', 'מאסל-אפ עם גומייה, או מתח גבוה ומקבילים בנפרד', 'טבעות, או ירידה איטית'],
    'pullup:archer': ['היד הישרה מתכופפת ומושכת|תנופה', 'מתח אחיזה רחבה', 'מתח ביד אחת בעזרת גומייה'],
    'hangraise:wipers': ['תנופה|הברכיים מתכופפות', 'ברכיים כפופות וטווח קצר', 'רגליים ישרות וטווח מלא'],
    'legraise:dflag': ['האגן נשבר והגב מתקמר|נופלים מהר', 'ברכיים כפופות, או רגל אחת ישרה', 'ירידה איטית יותר, עד סמוך לספסל'],
    'legraise:candle': ['המשקל על הצוואר ולא על הכתפיים|תנופה', 'גלגול בלי להרים את האגן גבוה', 'עמידה ישר מהגלגול'],
    'crunch:rollup': ['עולים עם תנופה|הרגליים מתרוממות', 'ברכיים כפופות', 'לאט יותר, חוליה אחרי חוליה'],
    'crunch:tsu': ['היד עם המשקל נוטה קדימה|תנופה', 'בלי משקל', 'משקל כבד יותר'],
    'superman:swimmers': ['הידיים נוגעות ברצפה|הצוואר עולה למעלה', 'טווח קצר יותר', 'משקולת של חצי קילו בכל יד'],
    'superman:swim': ['הצוואר עולה למעלה|תנועות גדולות שמנדנדות את הגוף', 'רק ידיים או רק רגליים', 'קצב מהיר יותר, תנועה קטנה'],
    'fsideplank:dip': ['האגן מסתובב קדימה|הכתף לא מעל המרפק', 'ברך תחתונה על הרצפה', 'עצירה של 2 שניות למעלה'],
    'fsideplank:knee': ['האגן נופל כשהברך עולה|הכתף לא מעל המרפק', 'ברך תחתונה על הרצפה', 'עצירה של 2 שניות עם הברך למעלה'],
    'row:onekb': ['הגב מתעגל|הגו מסתובב עם המשיכה', 'יד וברך על ספסל', 'עצירה של שנייה ליד הטבור'],
    'row:onedb': ['הגו מסתובב עם המשיכה|הכתף עולה לאוזן', 'משקל קל יותר', 'עצירה של שנייה ליד המותן'],
    'row:rdlrow': ['הגב מתעגל|החתירה מתחילה לפני שהגו עצר', 'משקל קל יותר, או כל תרגיל בנפרד', 'עצירה של שנייה בכל שלב'],
    'row:water': ['נשענים אחורה|רק האמות זזות', 'תנועה איטית יותר', 'מהר יותר, או כפפות מים'],
    'seatedrow:high': ['המרפקים נופלים|נשענים אחורה', 'משקל קל יותר', 'עצירה של שנייה ליד הפנים'],
    'invrow:feet': ['האגן נופל|כתפיים עולות', 'כפות הרגליים על הרצפה', 'עצירה של שנייה למעלה, או משקל על החזה'],
    'invrow:one': ['הגו מסתובב לצד היד המושכת|האגן נופל', 'גוף זקוף יותר', 'גוף אופקי יותר'],
    'clean:kb': ['הקטלבל נופל על האמה|מושכים עם היד במקום עם האגן', 'משקל קל יותר, או קלין מהתלייה', 'קטלבל כבד יותר'],
    'clean:kb2': ['הקטלבלים מכים באמות|הברכיים קורסות פנימה', 'קטלבל אחד', 'קטלבלים כבדים יותר'],
    'clean:jshrug': ['המרפקים מתכופפים|המוט מתרחק מהגוף', 'משיכת כתפיים בלי קפיצה', 'משקל כבד יותר'],
    'clean:tire': ['הגב מתעגל|מרימים מהידיים', 'צמיג קל יותר', 'צמיג כבד יותר'],
    'clean:bag': ['הגב מתעגל|מושכים עם הידיים', 'שק קל יותר, מגובה הברכיים', 'שק כבד יותר'],
    'snatch:one': ['היד רחוקה מהגוף|המשקל נופל על האמה', 'סווינג ביד אחת', 'משקל כבד יותר'],
    'snatch:pp': ['הברכיים קורסות פנימה בכפיפה|לוחצים לפני שהרגליים סיימו', 'משקל קל יותר', 'פוש ג׳רק'],
    'snatch:pj': ['הכפיפה הראשונה עמוקה מדי|המרפקים לא נעולים בתפיסה', 'פוש פרס', 'משקל כבד יותר'],
    'snatch:sj': ['הברך הקדמית קורסת פנימה|הפיצול צר מדי', 'פוש ג׳רק', 'משקל כבד יותר'],
    'snatch:cp': ['קשת בגב בלחיצה|הקטלבל מכה באמה', 'משקל קל יותר', 'קטלבל כבד יותר'],
    'throw:rot': ['הסיבוב רק מהידיים|כפות הרגליים תקועות', 'כדור קל יותר', 'כדור כבד יותר, או צעד לפני הזריקה'],
    'slam:hammer': ['הכוח רק מהידיים|הגב מתעגל', 'פטיש קל יותר', 'פטיש כבד יותר'],
    hollow: ['הגב התחתון מתרומם|הצוואר מכווץ', 'ברכיים כפופות', 'ידיים ישרות מעל הראש'],
    deadbug: ['הגב התחתון מתרומם מהרצפה|תנועה מהירה', 'רק רגליים או רק ידיים', 'משקולת קלה ביד'],
    birddog: ['האגן מסתובב|קשת בגב', 'רק רגל, בלי יד', 'עצירה של 3 שניות בכל צד'],
    pallof: ['הגו מסתובב לכיוון הכבל|כתפיים עולות', 'גומייה קלה', 'עצירה ארוכה יותר עם ידיים ישרות'],
    twist: ['הגב מתעגל|הסיבוב רק מהידיים', 'כפות הרגליים על הרצפה', 'רגליים באוויר ומשקל ביד'],
    woodchop: ['הסיבוב רק מהידיים|הגב מתעגל', 'משקל קל יותר', 'עצירה של שנייה בסוף'],
    superman: ['הצוואר עולה למעלה|תנועה מהירה', 'רק ידיים או רק רגליים', 'עצירה של 3 שניות למעלה'],
    hyper: ['קשת יתר למעלה|תנועה מהירה', 'בלי משקל', 'משקל על החזה ועצירה למעלה'],
    revhyper: ['תנופה|קשת יתר למעלה', 'בלי משקל', 'משקל קל'],
    fhipmachine: ['זורקים את הרגליים|הגב עוזב את המשענת', 'משקל קל יותר', 'עצירה של שנייה בשיא'],
    flegside: ['הגו נוטה לצד|תנופה', 'אחיזה בקיר', 'גומייה חזקה יותר'],
    fsidelie: ['האגן מתגלגל אחורה|הבהונות פונות לתקרה', 'טווח קטן יותר', 'גומייה מעל הברכיים'],
    sidelying: ['האגן מתגלגל אחורה|תנועה מהירה', 'בלי גומייה', 'גומייה מעל הברכיים'],
    hydrant: ['הגו נוטה לצד|תנועה מהירה', 'טווח קטן יותר', 'גומייה מעל הברכיים'],
    kickbackleg: ['קשת בגב|תנופה', 'בלי משקל', 'עצירה של שנייה בשיא'],
    fsidewalk: ['ברכיים קורסות פנימה|צעדים קטנים מדי', 'גומייה קלה', 'גומייה חזקה יותר, ירידה נמוכה יותר'],
    swing: ['סקוואט במקום דחיפת אגן|מרימים עם הידיים|הגב מתעגל', 'קטלבל קל יותר', 'קטלבל כבד יותר, או יד אחת'],
    clean: ['מושכים עם הידיים|המוט מתרחק מהגוף', 'מגובה הברכיים, משקל קל', 'מהרצפה, משקל כבד יותר'],
    snatch: ['מושכים עם הידיים|המוט מתרחק מהגוף', 'מקל או משקל קל', 'משקל כבד יותר'],
    thruster: ['הלחיצה מתחילה לפני שהרגליים סיימו|ברכיים קורסות פנימה', 'משקל קל יותר', 'משקל כבד יותר'],
    jumpsquat: ['נחיתה קשה על העקבים|ברכיים קורסות פנימה בנחיתה', 'סקוואט מהיר בלי קפיצה', 'קפיצה גבוהה יותר, או משקולות קלות'],
    boxjump: ['נחיתה קשה|ברכיים קורסות פנימה', 'קופסה נמוכה יותר', 'קופסה גבוהה יותר'],
    fskater: ['נחיתה קשה|הברך קורסת פנימה', 'צעד לצד במקום קפיצה', 'קפיצה רחוקה יותר'],
    burpee: ['האגן נופל בפלאנק|נחיתה קשה', 'צעדים אחורה בלי קפיצה', 'שכיבת סמיכה וקפיצה גבוהה'],
    popup: ['נחיתה על הברכיים|ידיים לא מתחת לחזה|רגל אחר רגל במקום שתיהן יחד', 'דרך הברכיים, לאט, ואז לעמידה', 'מחיאת כף באוויר'],
    'popup:clap': ['הכפות נפגשות אחרי שהרגליים כבר נחתו|נחיתה בברכיים נעולות', 'פופ-אפ רגיל בלי מחיאה', 'שתי מחיאות, או מחיאה מאחורי הגב'],
    'popup:burpee': ['נוחתים בעמידה רגילה ולא בעמידת גלישה|האגן נופל בפלאנק', 'צעד אחורה במקום קפיצה', 'קפיצה גבוהה יותר בסוף'],
    'popup:ball': ['הכדור בורח כי דוחפים לצד|נחיתה על קצות האצבעות', 'כדור צמוד לקיר, או פופ-אפ מהרצפה', 'לנחות ולהחזיק 3 שניות'],
    kneeljump: ['נחיתה על קצות האצבעות|הברכיים קורסות פנימה|הגב מתעגל בנחיתה', 'כרית מתחת לברכיים, או עלייה רגל אחר רגל', 'להמשיך ישר לקפיצה מהסקוואט'],
    squatkneel: ['נפילה על הברכיים|העקבים והגב קורסים בסקוואט', 'רגל אחר רגל, או יד על משהו יציב', 'לאט, 3 שניות לכל כיוון, או משקל לחזה'],
    onelegstand: ['האגן צונח לצד הרגל שבאוויר|הברך נעולה', 'אצבע אחת על הקיר', 'עיניים עצומות, או עמידה על משטח רך'],
    itstretch: ['הגו נוטה קדימה במקום לצד|האגן לא נדחף', 'יד על הקיר לשיווי משקל', 'להעמיק מעט עם כל נשיפה'],
    'stretchhip:warrior': ['הברך הקדמית עוברת את הקרסול או קורסת פנימה|הגו נוטה קדימה', 'עמידה צרה וגבוהה יותר', 'לרדת עד שהירך הקדמית מקבילה לרצפה'],
    'stretchhip:split': ['האגן מסתובב לצד במקום להישאר ישר|יורדים מהר מדי', 'ידיים על קוביות או על ספסל', 'לרדת עוד סנטימטר בנשיפה, הגו זקוף'],
    'stretchhip:halfsplit': ['הגב מתעגל במקום הטיה מהאגן|נועלים את הברך הקדמית בכוח', 'ידיים על קוביות, ברך קדמית מעט כפופה', 'בהונות אל הפנים וחזה אל השוק'],
    'stretchhip:flow': ['הברך האחורית זזה|הגב מתעגל', 'ידיים על הרצפה או על קוביות', 'עצירה של 3 שניות בכל קצה'],
    'openbook:twist': ['הכתף הנגדית מתרוממת מהרצפה|מושכים את הברך בכוח', 'כרית מתחת לברכיים', 'נשיפה ארוכה והברכיים שוקעות עוד קצת'],
    'openbook:brettzel': ['האגן מתגלגל אחורה עם הגו|מושכים את כף הרגל בכוח', 'גומייה סביב כף הרגל, כרית מתחת לראש', 'נשיפה ארוכה בקצה והכתף שוקעת לרצפה'],
    'hip9090:breath': ['הגב התחתון מתקמר והצלעות מתרוממות|נשימה לחזה בלבד', 'נשיפה קצרה יותר', 'נשיפה של 6-8 שניות עד הסוף'],
    'hip9090:rear': ['הגו נוטה הצידה במקום שהירך תסתובב|הברך מתרוממת מהרצפה', 'להישען על הידיים מאחור', 'עצירה של 3-5 שניות למעלה'],
    'hip9090:rot': ['הישבן מתרומם מהרצפה|הגב מתעגל', 'להישען על היד הקדמית', 'לאט, עם נשיפה בכל סיבוב'],
    'hipcar:elbow': ['הגב מתעגל אל הברך במקום שהברך תעלה|קופצים מרגל לרגל', 'להרים את הברך בלי סיבוב', 'לאט, עם עצירה כשהמרפק נוגע בברך'],
    'hipcar:hurdle': ['הגו נוטה לצד במקום שהברך תעלה|מסובבים את האגן', 'משוכה נמוכה יותר', 'משוכה גבוהה יותר, ולאט'],
    'catcow:wrist': ['המשקל נופל על הידיים בבת אחת|המרפקים מתכופפים', 'פחות משקל קדימה', 'לסובב את האצבעות אל הברכיים'],
    'neck:car': ['מעגל מהיר|הכתפיים זזות עם הראש', 'חצי מעגל קדימה בלבד', 'לאט יותר, עד קצה הטווח הנוח'],
    'seatedham:floss': ['עוצרים ומחזיקים מתיחה — זו החלקה ולא מתיחה|ממשיכים כשיש זרם או נימול', 'ליישר את הברך רק חלקית', 'להוסיף משיכת בהונות אל הפנים בקצה'],
    'wristcar:hammer': ['המרפק מתרחק מהגוף|מסובבים מהכתף', 'לאחוז קרוב לראש הפטיש', 'לאחוז רחוק יותר מהראש'],
    'rollback:ext': ['פושטים מהגב התחתון ולא מהגב העליון|הראש נופל לאחור', 'הידיים תומכות בראש, טווח קטן', 'להזיז את הגליל חוליה בכל פעם ולחזור'],
    slam: ['הגב מתעגל בהרמה|רק הידיים עובדות', 'כדור קל יותר', 'כדור כבד יותר'],
    throw: ['זורקים רק מהידיים|הגב מתעגל', 'כדור קל יותר', 'כדור כבד יותר'],
    getup: ['תנועה מהירה|העיניים לא על המשקולת', 'בלי משקל', 'משקל כבד יותר'],
    carryover: ['קשת בגב|היד לא ישרה', 'משקל קל יותר', 'משקל כבד יותר או מרחק ארוך'],
    sled: ['הגב מתעגל|צעדים קצרים', 'משקל קל יותר', 'משקל כבד יותר'],
    box: ['הידיים יורדות מהפנים|כתפיים מכווצות', 'לאט ובלי שק', 'מהר יותר, סבבים ארוכים'],
    kick: ['רגל העמידה לא מסתובבת|הידיים יורדות', 'לאט ובלי שק', 'מהר יותר'],
    run: ['צעדים ארוכים מדי עם נחיתה על העקב|כתפיים מכווצות', 'הליכה מהירה, או קצב איטי יותר', 'אינטרוולים, או שיפוע'],
    walk: ['הגו קורס קדימה|צעדים קטנים ומהירים מדי', 'קצב איטי יותר', 'שיפוע, התנגדות או קצב מהיר יותר'],
    bike: ['מושב נמוך מדי|הגב קורס', 'התנגדות נמוכה', 'אינטרוולים'],
    rower: ['הידיים מושכות לפני הרגליים|הגב מתעגל', 'קצב איטי', 'אינטרוולים'],
    jumprope: ['קפיצה גבוהה מדי|ידיים רחבות מדי', 'קפיצות במקום בלי חבל', 'קפיצה כפולה'],
    ropes: ['הגב מתעגל|רק הידיים עובדות', 'קצב איטי', 'אינטרוולים'],
    swim: ['ראש גבוה מדי|עוצרים את הנשימה', 'קצב איטי', 'אינטרוולים'],
    climber: ['האגן גבוה|הכתפיים לא מעל הידיים', 'לאט, רגל אחרי רגל', 'מהר יותר'],
    inchworm: ['הברכיים מתכופפות הרבה|האגן נופל בפלאנק', 'ברכיים כפופות', 'שכיבת סמיכה בסוף'],
    cobra: ['כתפיים עולות|כאב בגב', 'על האמות', 'ידיים ישרות'],
    rolldown: ['תנועה מהירה|בלי שליטה', 'טווח קטן', 'לאט, חוליה אחרי חוליה'],
    catcow: ['התנועה רק מהצוואר|תנועה מהירה', 'טווח קטן', 'חוליה אחרי חוליה, לאט'],
    halo: ['הגב מתקמר כשהמשקל מאחור|הראש זז במקום הידיים', 'פלטה קלה יותר ומעגל רחב', 'מעגל איטי של 4 שניות, או בכריעה על ברך'],
    dislocate: ['המרפקים מתכופפים|קשת בגב', 'אחיזה רחבה יותר', 'אחיזה צרה יותר'],
    openbook: ['הברכיים נפרדות|תנועה מהירה', 'כרית מתחת לראש', 'עצירה בקצה עם נשימה'],
    hip9090: ['הגב קורס|מזיזים עם הידיים', 'ידיים מאחור לתמיכה', 'בלי ידיים, גו זקוף'],
    lever: ['האגן נופל|הכתפיים קורסות', 'ברכיים כפופות לחזה', 'רגל אחת ישרה']
  };
  /* אותה שורה לגרסאות שלא צריכות שורה משלהן */
  ['calf:donkey', 'calf:legpress'].forEach(function (k) { TIPS[k] = TIPS.calf; });
  ['legcurl:seated', 'legcurl:stand'].forEach(function (k) { TIPS[k] = TIPS.legcurl; });
  ['ohp:db', 'ohp:dbstand'].forEach(function (k) { TIPS[k] = TIPS.ohp; });
  ['plank:fore'].forEach(function (k) { TIPS[k] = TIPS.plank; });
  ['pullup:side'].forEach(function (k) { TIPS[k] = TIPS.pullup; });
  ['pulldown:side'].forEach(function (k) { TIPS[k] = TIPS.pulldown; });
  ['row:one'].forEach(function (k) { TIPS[k] = TIPS.row; });
  ['kickbackleg:stand'].forEach(function (k) { TIPS[k] = TIPS.kickbackleg; });
  ['fraise:seated'].forEach(function (k) { TIPS[k] = TIPS.fraise; });
  ['reardelt:chest'].forEach(function (k) { TIPS[k] = TIPS['row:chest'].slice(0, 1).concat(TIPS.reardelt.slice(1)); });
  ['pushdown:seated'].forEach(function (k) { TIPS[k] = TIPS.pushdown; });
  ['walk:tread'].forEach(function (k) { TIPS[k] = TIPS.walk; });
  ['jumpsquat:split', 'jumpsquat:tuck', 'jumpsquat:pogo', 'jumpsquat:pogo1'].forEach(function (k) { TIPS[k] = TIPS.jumpsquat; });
  ['clean:power', 'clean:hang', 'clean:db'].forEach(function (k) { TIPS[k] = TIPS.clean; });
  ['snatch:power', 'snatch:hang', 'snatch:cj'].forEach(function (k) { TIPS[k] = TIPS.snatch; });
  ['snatch:kbj'].forEach(function (k) { TIPS[k] = TIPS['snatch:pj']; });
  ['burpee:sprawl'].forEach(function (k) { TIPS[k] = TIPS.burpee; });
  ['swim:back', 'swim:breast', 'swim:kick'].forEach(function (k) { TIPS[k] = TIPS.swim; });
  ['nordic:rev'].forEach(function (k) { TIPS[k] = ['האגן נשבר ומתכופף|נשענים אחורה מהר מדי', 'טווח קצר', 'נשענים רחוק יותר אחורה']; });
  /* על ארגז ובמשקל גוף אין מושב ואין משקל להוריד — הטעויות והדרגות אחרות מהמכונה (31.12.2026) */
  TIPS['legext:box'] = ['נשענים אחורה כדי להרים את הרגל|זורקים את הרגל בתנופה', 'טווח קצר יותר, או אוחזים בצדי הארגז', 'עצירה של 3 שניות למעלה, או משקולת קרסול'];
  /* בדיקת הסרטונים מול הטקסט, 31.12.2026: תרגילי משקל גוף קיבלו "משקל קל יותר",
     טיפוס חבל קיבל שורות של ניידות ("בלי כאב", "טווח קטן"), ולחיצת כתפיים במשקולות
     קיבלה טעות של מוט ("המוט רחוק מהפנים") ושל עמידה ("הברכיים מקפיצות") */
  TIPS.lsitpull = ['הרגליים צונחות באמצע החזרה|מתנדנדים כדי לעלות', 'ברכיים כפופות אל החזה במקום רגליים ישרות', 'עצירה של 2 שניות למעלה, או ירידה של 4 שניות'];
  TIPS.scapdip = ['המרפקים מתכופפים|הכתפיים נשארות ליד האוזניים', 'כפות הרגליים על ארגז או על הרצפה, כדי להוריד עומס', 'עצירה של 2 שניות למעלה'];
  TIPS.ropeclimb = ['מחליקים למטה במקום לרדת יד אחר יד|מושכים רק בידיים בלי לנעול את החבל ברגליים', 'שתיים-שלוש משיכות ויורדים, או רק מישיבה לעמידה', 'בלי עזרה מהרגליים'];
  /* מישיבה עולים בלי רגליים: שם "בלי עזרה מהרגליים" הוא התרגיל עצמו ולא דרגת קושי */
  TIPS['ropeclimb:sit'] = ['הרגליים דוחפות מהרצפה כדי לעזור|מחליקים למטה במקום לרדת יד אחר יד', 'שתיים-שלוש משיכות ויורדים, או רק מישיבה לעמידה', 'עלייה גבוהה יותר, או ירידה של 4 שניות'];
  TIPS['tuck:rock'] = ['מתגלגלים עד הצוואר|הגוף נפתח באמצע הגלגול', 'גלגול קצר, הידיים אוחזות מאחורי הירכיים', 'חוזרים לישיבה בלי שכפות הרגליים נוגעות ברצפה'];
  TIPS['ohext:wall'] = ['המרפקים נפתחים לצדדים|האגן צונח', 'עומדים קרוב יותר לקיר', 'עומדים רחוק יותר מהקיר, או ידיים על משטח נמוך'];
  TIPS['ohp:db'] = ['קשת בגב התחתון|המשקולות בורחות קדימה|נעילה בכוח של המרפקים', 'משקולות קלות יותר, או יד אחת בכל פעם', 'עצירה של שנייה למעלה וירידה של 3 שניות'];
  /* "המוט רחוק מהפנים" רק כשיש מוט (גם בסמית׳). השורה הכללית של לחיצת כתפיים נשארה בלי מוט, וכך
     גם משקולות בעמידה, קטלבל, גומייה וכבל לא מקבלים טעות של מוט. אחיזה נייטרלית מצוירת בישיבה
     עם משקולות, ובקטלבל בישיבה לוחצים ביד אחת — שם "יד אחת בכל פעם" הוא התרגיל עצמו. */
  TIPS['ohp@bar'] = TIPS['ohp@smith'] = ['קשת בגב התחתון|המוט רחוק מהפנים|הברכיים מקפיצות', 'בישיבה עם משענת, משקולות קלות', 'עצירה של שנייה למעלה וירידה איטית'];
  TIPS['ohp:neutral'] = TIPS['ohp:db'];
  TIPS['ohp@band'] = ['קשת בגב התחתון|הידיים בורחות קדימה|הברכיים מקפיצות', 'גומייה דקה יותר', 'גומייה עבה יותר, או ירידה של 3 שניות'];
  /* בלנדמיין המוט עולה קדימה בקשת, ולכן "בורח קדימה" זו לא טעות שם. בגרסה הסיבובית הכוח בא מהרגליים. */
  TIPS['ohp@lmine'] = ['קשת בגב התחתון|הכתף עולה לאוזן|המרפק נפתח הצידה', 'משקל קל יותר, או בכריעה על ברך אחת', 'עצירה של שנייה למעלה וירידה של 3 שניות'];
  TIPS['ohp:lmrot'] = ['הכוח בא רק מהיד, בלי הרגליים והאגן|קשת בגב התחתון|העקב האחורי נשאר על הרצפה', 'משקל קל יותר, בקצב איטי', 'משקל כבד יותר, או יותר מהירות'];
  TIPS['ohp:db@kb'] = ['קשת בגב התחתון|הקטלבל בורח קדימה|נעילה בכוח של המרפק', 'קטלבל קל יותר', 'עצירה של שנייה למעלה וירידה של 3 שניות'];
  /* שורה לפי ציוד (תבנית@ציוד): "יד אחת בכל פעם" אפשר רק במשקולות ולא במוט או בכבל,
     "גב צמוד לקיר" מתאים למוט בעמידה ומקשה (אין תנופה מהגב), ובגומייה אין "משקל קל יותר". השורה חלה גם על
     הגרסאות של התבנית שאין להן שורה משלהן (פטישים, אחיזה הפוכה, בישיבה). */
  TIPS['curl@db'] = ['מניפים עם הגב|המרפקים זזים קדימה', 'משקל קל יותר, יד אחת בכל פעם בישיבה', 'ירידה של 3 שניות, או עצירה של שנייה למעלה'];
  TIPS['curl@kb'] = TIPS['curl@db'];
  TIPS['curl@bar'] = ['מניפים עם הגב|המרפקים זזים קדימה', 'משקל קל יותר', 'גב צמוד לקיר, או ירידה של 3 שניות'];
  TIPS['curl@band'] = ['מניפים עם הגב|המרפקים זזים קדימה', 'גומייה דקה יותר', 'גומייה עבה יותר, או ירידה של 3 שניות'];
  /* שורת המשפחה — לפי סוג הניתוח */
  /* ניתוח, הסבר וטעויות לגרסאות של 30.12.2026. גרסה שלא מופיעה כאן מקבלת את השורה
     של התבנית שלה (שכיבת סמיכה רחבה = שכיבת סמיכה) */
  (function () {
    var EL = ['מרפק', 'פשיטה', 's', 'תלת-ראשי'], HOLD = ['עמוד שדרה', 'גוף ישר — האגן לא נשבר', 's', 'בטן, עכוז', 'i'];
    Object.assign(AN, {
      'pushup:scap': ['dyn', 'דחיפה', 'שקיעה', [['שכמה', 'הקדמה', 't', 'סרטוס קדמי'], ['מרפק', 'ישר וקבוע', 's', 'תלת-ראשי', 'i'], HOLD]],
      'pushup:piketrx': AN['pushup:pike'],
      'pushup:pikeup': ['dyn', 'קיפול', 'חזרה', [['ירך', 'כפיפה', 's', 'כופפי ירך, בטן ישרה'], ['כתף', 'כפיפה קבועה', 's', 'דלתואיד, סרטוס קדמי (מייצבים)', 'i']]],
      'press:lowinc': AN['press:incline'], 'press:stand1': AN['press:stand'],
      'ohp:slide': ['dyn', 'גלישה למעלה', 'ירידה', [['כתף', 'הרחקה', 'f', 'דלתואיד אמצעי, סופרספינטוס'], ['שכמה', 'סיבוב כלפי מעלה', 'f', 'טרפז תחתון, סרטוס קדמי']]],
      'ohp:neutral': AN['ohp:db'],
      'raise:scap': ['dyn', 'הרמה', 'הורדה', [['כתף', 'הרחקה במישור השכמה', 'f', 'סופרספינטוס, דלתואיד אמצעי'], ['שכמה', 'סיבוב כלפי מעלה', 'f', 'טרפז, סרטוס קדמי']]],
      'reardelt:y': ['dyn', 'הנפה', 'הורדה', [['כתף', 'הנפה באלכסון מעל הראש', 'f', 'דלתואיד אחורי ואמצעי'], ['שכמה', 'סיבוב כלפי מעלה והורדה', 'f', 'טרפז תחתון, סרטוס קדמי']]],
      'shrug:iso': ['iso', '', '', [['שכמה', 'הרמה — החזקה', 'f', 'טרפז עליון, מרים השכמה']]],
      'curl:hammer': AN.hammer, 'curl:seatham': AN.hammer, 'curl:inchammer': AN.hammer, 'curl:cross': AN.hammer, 'curl:zott': AN.hammer, 'curl:inczott': AN.hammer, 'curl:rev': AN.hammer,
      'curl:iso': ['iso', '', '', [['מרפק', 'כפיפה 90° קבועה', 's', 'דו-ראשי, ברכיאליס']]],
      'curl:towel': AN['curl:trx'],
      'hspu:hold': ['iso', '', '', [['כתף', 'כפיפה מלאה — החזקה', 's', 'דלתואיד, טרפז עליון'], ['מרפק', 'ישר וקבוע', 's', 'תלת-ראשי'], ['עמוד שדרה', 'מנח ניטרלי', 's', 'בטן', 'i']]],
      'kick:knee': ['dyn', 'ברך', 'חזרה', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['עמוד שדרה', 'כפיפה', 's', 'בטן']]],
      'box:dodge': ['cyc', '', '', [['עמוד שדרה', 'הטיה וסיבוב', 't', 'אלכסוניים'], ['ברך', 'כפיפה', 's', 'ארבע ראשי']]],
      'box:ladder': ['cyc', '', '', [['ירך', 'כפיפה', 's', 'כופפי ירך'], ['קרסול', 'כפיפה כפית', 's', 'תאומים']]]
    });
    AN['reardelt:ytrx'] = AN['reardelt:y'];
    Object.assign(DEF_NOTE, {
      'curl:hammer': 'אחיזה ניטרלית — האגודל למעלה, מרפקים צמודים לגוף', 'curl:preacher': 'הזרוע נשענת על הכרית, רק האמה זזה, בלי ליישר בחבטה',
      'ohp:arnold': 'מתחילים עם כפות הידיים אל הפנים ומסובבים תוך כדי הלחיצה, בלי קשת בגב', 'dip:chest': 'גו נוטה קדימה, מרפקים נפתחים מעט, יורדים עד 90 מעלות במרפק',
      'fly:incline': 'שיפוע מתון, מרפקים כפופים קלות וקבועים', 'reardelt:y': 'ידיים ישרות באלכסון, אגודלים למעלה, השכמות יורדות',
      'hspu:hold': 'גוף בקו אחד, בטן אסופה, דוחפים את הרצפה'
    });
    Object.assign(TIPS, {
      'pushup:diamond': ['המרפקים נפתחים לצדדים|האגן נופל', 'על הברכיים, או ידיים על ספסל', 'ירידה של 3 שניות'],
      'pushup:wide': ['ידיים רחבות מדי שמעמיסות על הכתף|האגן נופל', 'ידיים על ספסל', 'עצירה ליד הרצפה'],
      'pushup:archer': ['היד הישרה מתכופפת|הגוף מסתובב לצד', 'ידיים קרובות יותר, או על הברכיים', 'שכיבת סמיכה ביד אחת עם עזרה'],
      'pushup:scap': ['מכופפים מרפקים|הראש נופל קדימה', 'על הברכיים או מול קיר', 'עצירה של 2 שניות למעלה'],
      'pushup:spider': ['האגן מסתובב לצד|הברך לא מגיעה למרפק', 'בלי שכיבת סמיכה — רק הברך', 'עצירה של שנייה למטה'],
      'pushup:plyo': ['נוחתים על מרפקים נעולים|האגן נופל', 'ידיים על ספסל', 'מחיאת כף באוויר'],
      'pushup:clap': ['נוחתים על מרפקים נעולים|האגן נופל', 'מתפרצת בלי מחיאת כף', 'שתי מחיאות'],
      'press:one': ['הגוף מתגלגל לצד המשקולת|מרפק פתוח ל-90 מעלות', 'משקל קל יותר', 'עצירה של שנייה למטה'],
      'press:narrow': ['אחיזה צרה מדי שמעמיסה על שורש כף היד|מרפקים נפתחים לצדדים', 'משקולות באחיזה נייטרלית', 'ירידה של 3 שניות'],
      'press:tate': ['הזרוע העליונה זזה|משקל כבד מדי', 'משקל קל יותר', 'ירידה של 3 שניות'],
      'dip:chest': ['ירידה עמוקה עם כאב בכתף|כתפיים עולות לאוזניים', 'גומייה לעזרה, או רק ירידות איטיות', 'משקל בחגורה'],
      'ohp:arnold': ['מסובבים מהר מדי בתחתית|קשת בגב התחתון', 'משקל קל, לחיצה רגילה במשקולות', 'ירידה של 3 שניות'],
      'ohp:one': ['הגו נוטה לצד הנגדי|קשת בגב התחתון', 'בישיבה עם משענת', 'עצירה של שנייה למעלה'],
      'ohp:slide': ['הגב התחתון מתנתק מהקיר|הכתפיים עולות לאוזניים', 'טווח קצר יותר, או בשכיבה על הרצפה', 'עצירה של 2 שניות למעלה'],
      'ohp:bneck': ['הראש נדחף קדימה|יורדים נמוך מדי בלי ניידות בכתף', 'לחיצה מלפנים', 'עצירה של שנייה למטה'],
      'raise:scap': ['תנופה עם הגו|הידיים ישר לצד במקום מעט קדימה', 'משקל קל יותר', 'עצירה של שנייה למעלה'],
      'reardelt:y': ['כתפיים עולות לאוזניים|מכופפים מרפקים', 'בלי משקל', 'עצירה של 2 שניות למעלה'],
      'shrug:iso': ['עוצרים את הנשימה|הראש נדחף קדימה', 'החזקה קצרה יותר', 'משקולות בידיים'],
      'fextrot:up90': ['המרפק יורד מגובה הכתף|הגב מתקמר', 'גומייה קלה', 'חזרה של 3 שניות'],
      'curl:zott': ['לא מסובבים עד הסוף למעלה|מניפים עם הגב', 'משקל קל יותר', 'ירידה של 4 שניות'],
      'curl:iso': ['המרפק נפתח לאט בלי לשים לב|נשענים אחורה', 'החזקה קצרה יותר', 'החזקה ארוכה יותר'],
      'curl:drag': ['המוט מתרחק מהגוף|הכתפיים עולות', 'משקל קל יותר', 'עצירה של שנייה למעלה'],
      'curl:bayes': ['המרפק בורח קדימה|הגו מסתובב', 'צעד אחד קרוב יותר לכבל', 'ירידה של 3 שניות'],
      'curl:s21': ['מאבדים טווח בחצי העליון|מניפים עם הגב', 'משקל קל, 5 במקום 7 בכל חלק', 'בלי מנוחה בין החלקים'],
      'curl:towel': ['האגן נשבר|מושכים עם הגב במקום עם הידיים', 'לעמוד זקוף יותר', 'רגליים קרובות יותר לדלת'],
      'hspu:hold': ['קשת בגב|כתפיים שוקעות', 'רגליים על ספסל בפייק', 'החזקה ארוכה יותר'],
      'box:dodge': ['מתכופפים מהגב ולא מהברכיים|מורידים את העיניים', 'לאט, רק סליפים', 'להוסיף מכה אחרי כל התחמקות'],
      'box:ladder': ['צעדים כבדים על כל כף הרגל|מסתכלים למטה', 'לאט, רגל אחת בכל ריבוע', 'שתי רגליים בכל ריבוע, מהר יותר'],
      'box:elbows': ['רחוקים מדי מהשק|היד השנייה יורדת מהפנים', 'לאט ובלי שק', 'מהר יותר'],
      'kick:knee': ['הידיים עוזבות את השק|הגב נשען לאחור יותר מדי', 'לאט, בלי שק', 'ברכיים לסירוגין ברצף'],
      'kick:front': ['בועטים בלי להרים את הברך קודם|הידיים יורדות', 'גובה נמוך יותר', 'שתי בעיטות ברצף באותה רגל']
    });
    /* אחיזה הפוכה, רחבה, צרה, יד אחת ולרוחב הגוף לא מקבלות כאן שורה: הן יורדות לשורת
       הציוד של התבנית (curl@db, curl@bar) ואחריה לשורה הכללית. פטישים עושים במשקולות
       גם כשהשם לא אומר את זה — אבל פטישים בגומייה או בכבל מקבלים את שורת הציוד שלהם. */
    TIPS['curl:hammer@db'] = TIPS['curl:hammer@kb'] = TIPS['curl:hammer@bw'] = TIPS['curl@db'];
    ['inchammer', 'inczott'].forEach(function (v) { TIPS['curl:' + v] = TIPS['curl:incline']; }); TIPS['curl:preacher1'] = TIPS['curl:preacher'];
    TIPS['pushup:piketrx'] = TIPS['pushup:pike']; TIPS['press:floorn'] = TIPS['press:floor']; TIPS['press:lowinc'] = TIPS['press:incline']; TIPS['press:stand1'] = TIPS['press:stand']; TIPS['reardelt:ytrx'] = TIPS['reardelt:y'];
    TIPS['ohp:seated1'] = TIPS['ohp:cabseat'] = TIPS['ohp:seated'];
  })();
  /* טעויות, להקל ולהקשות — לוריאציות של רגליים, קפיצות ואירובי שהביצוע שלהן שונה */
  Object.assign(TIPS, {
    'squat:goblet': ['המשקולת מתרחקת מהחזה|עקבים שמתרוממים|המרפקים נוחתים על הברכיים', 'בלי משקל, או ישיבה לספסל', 'עצירה של 2 שניות בתחתית'],
    'squat:box': ['נופלים על הקופסה|מתנדנדים אחורה כדי לקום', 'קופסה גבוהה יותר', 'קופסה נמוכה יותר, עצירה של שנייה בישיבה'],
    'squat:pry': ['העקבים מתרוממים|דוחפים בכוח עד כאב בברך|הגב קורס קדימה', 'להחזיק משהו יציב מלפנים, או צלחת מתחת לעקבים', 'החזקה של 3 שניות בקצה הפתיחה'],
    'squat:pins': ['מקפיצים מהסיכות|הירך עולה לפני החזה', 'סיכות גבוהות יותר', 'סיכות נמוכות יותר'],
    'squat:front2': ['מרפקים שנופלים|הגב העליון מתעגל', 'גובלט עם משקולת אחת', 'ירידה של 3 שניות'],
    'squat:zercher': ['המוט מתרחק מהגוף|הגב העליון מתעגל', 'משקל קל או מוט עטוף', 'עצירה של 2 שניות בתחתית'],
    'squat:heels': ['הברכיים קורסות פנימה|מתרוממים לבהונות', 'טווח קצר, עם אחיזה', 'ירידה של 3 שניות'],
    'squat:ankle': ['העקב הקדמי מתרומם|הברך קורסת פנימה', 'בלי גומייה', 'גומייה חזקה יותר, החזקה של 3 שניות בקצה'],
    'squat:duck': ['קמים בין הצעדים|הגב מתעגל', 'צעדים קטנים, פחות עומק', 'מרחק ארוך יותר'],
    'squat:spanish': ['הגו נופל קדימה|הברכיים זזות קדימה מעל הבהונות', 'טווח קצר יותר', 'החזקה של 30 שניות בתחתית'],
    'squat:ballwall': ['הגב עוזב את הכדור|הרגליים קרובות מדי לקיר', 'טווח קצר יותר', 'משקולות בידיים'],
    'fsquat:rev': ['הגב מתעגל|החזה עוזב את הכרית', 'משקל קל וטווח קצר', 'עצירה של 2 שניות בתחתית'],
    'lunge:walk': ['הברך הקדמית קורסת פנימה|צעדים קצרים|מאבדים שיווי משקל במעבר', 'לאנג׳ במקום', 'משקולות כבדות יותר, או מרחק ארוך יותר'],
    'lunge:back': ['מסתובבים להסתכל אחורה|צעדים קצרים', 'לאנג׳ הפוך במקום', 'משקולות בידיים'],
    'lunge:rev': ['דוחפים מהרגל האחורית|הגו נופל קדימה', 'צעד קצר יותר, עם אחיזה', 'עמידה על מדרגה (דפיסיט)'],
    'lunge:hold': ['הברך הקדמית קורסת פנימה|עוצרים את הנשימה', 'לעלות קצת, זווית פתוחה יותר', 'החזקה ארוכה יותר, או משקולות'],
    'lunge:curtsy': ['האגן מסתובב עם הרגל|הברך הקדמית קורסת פנימה', 'צעד קצר יותר', 'משקולת מול החזה'],
    'fsidelunge:cossack': ['העקב של הרגל הכפופה מתרומם|הגב מתעגל', 'טווח קצר, אחיזה בספסל', 'משקולת מול החזה'],
    'fsidelunge:split': ['קופצים בקצה הטווח|הגב מתעגל', 'ידיים על ספסל, פתיחה קטנה יותר', 'להחזיק יותר זמן'],
    'pistol:shrimp': ['נופלים על הברך האחורית|הגו נופל קדימה', 'עם אחיזה, או ברך על כרית', 'אחיזה בכף הרגל בשתי ידיים'],
    'pistol:skater': ['הברך קורסת פנימה|נופלים על הברך האחורית', 'טווח קצר, או כרית מתחת לברך', 'משקולת קלה מול החזה'],
    'stepup:down': ['נופלים במקום לרדת בשליטה|הברך קורסת פנימה|האגן צונח לצד', 'מדרגה נמוכה יותר, עם אחיזה', 'ירידה של 4 שניות'],
    'stepup:rev': ['נופלים במקום לרדת בשליטה|הברך קורסת פנימה', 'ספסל נמוך יותר', 'ירידה של 3 שניות'],
    'hinge:plane': ['הברך של רגל העמידה ננעלת|מסובבים את הגב במקום את האגן', 'אחיזה קלה בקיר או במקל', 'החזקה של 3 שניות בכל קצה'],
    'deadlift:hex': ['הגב מתעגל|הירך עולה לפני הכתפיים', 'ידיות גבוהות', 'ירידה של 3 שניות'],
    'deadlift:rack': ['נשענים אחורה למעלה|הגב מתעגל', 'משקל קל יותר', 'סיכות נמוכות יותר'],
    'swing:us': ['קשת בגב כשהקטלבל למעלה|מרימים עם הכתפיים', 'סווינג רוסי, עד גובה החזה', 'קטלבל כבד יותר'],
    'swing:one': ['הגו מסתובב לצד היד|מרימים עם היד', 'סווינג בשתי ידיים', 'קטלבל כבד יותר'],
    'swing:alt': ['מחליפים יד לפני שהקטלבל מרחף|מרימים עם הידיים', 'סווינג ביד אחת בלי החלפה', 'קטלבל כבד יותר'],
    'hipthrust:one': ['האגן נוטה לצד הרגל החופשית|קשת בגב בשיא', 'B-סטאנס', 'משקולת על האגן'],
    'hipthrust:bst': ['מחלקים את העומס שווה בין הרגליים|האגן מסתובב', 'שתי רגליים', 'רגל אחת'],
    'hipthrust:frog': ['הברכיים נסגרות|קשת בגב בשיא', 'בלי משקל, טווח קצר', 'משקולת על האגן, עצירה בשיא'],
    'bridge:one': ['האגן נוטה לצד הרגל החופשית|קשת בגב', 'שתי רגליים', 'עצירה של 2 שניות בשיא'],
    'bridge:march': ['האגן צונח בהחלפה|קשת בגב', 'להרים רק את העקב', 'צעידה איטית יותר, החזקה של 2 שניות'],
    'bridge:ham': ['הברכיים מתכופפות והעבודה עוברת לעכוז|קשת בגב', 'ברכיים כפופות יותר', 'רגל אחת'],
    'calf:toeseat': ['העקבים עוזבים את הרצפה|טווח קצר', 'כף רגל אחת בכל פעם', 'בעמידה עם הגב לקיר'],
    'calf:step': ['טווח קצר וקפיצי|לא יורדים עד המתיחה', 'שתי רגליים בלי משקל', 'רגל אחת, ירידה של 3 שניות'],
    'fhipmachine:add': ['נותנים למשקל לפתוח בכוח|טווח פתיחה גדול מדי', 'משקל קל וטווח קצר', 'עצירה של שנייה בסגירה'],
    'fhipmachine:lean': ['הגב מתעגל|מתנדנדים כדי לפתוח', 'משקל קל יותר', 'עצירה של שנייה בפתיחה'],
    'fsidewalk:monster': ['הברכיים קורסות פנימה|הרגליים מתקרבות זו לזו בין הצעדים', 'גומייה קלה', 'גומייה חזקה יותר, ירידה נמוכה יותר'],
    'flegside:swing': ['הגו מתנדנד עם הרגל|מתחילים גדול מדי', 'אחיזה בקיר וטווח קטן', 'טווח גדול יותר בהדרגה'],
    'jumpsquat:hurdle': ['נחיתה כבדה ועצירה בין קפיצות|ברכיים קורסות פנימה', 'משוכות נמוכות, או עצירה בין קפיצות', 'משוכות גבוהות יותר'],
    'jumpsquat:bound': ['צעדים קצרים ומהירים במקום ריחוף|נחיתה על העקב', 'דילוגים קצרים', 'ריחוף ארוך יותר'],
    'jumpsquat:land1': ['הברך קורסת פנימה|נחיתה קשה וישרה', 'נחיתה על שתי רגליים', 'קפיצה גבוהה יותר, החזקה של 3 שניות'],
    'jumpsquat:triple': ['נחיתה לא יציבה בסוף|מאבדים מהירות בין הקפיצות', 'קפיצות קצרות', 'קפיצות ארוכות יותר'],
    'boxjump:depth': ['קופצים מהקופסה במקום לרדת|מגע ארוך עם הרצפה', 'קופסה נמוכה, רק נחיתה', 'קופסה גבוהה יותר'],
    'boxjump:low': ['עולים מעט לפני הקפיצה|נחיתה נמוכה מדי על הקופסה', 'קופסה נמוכה יותר', 'קופסה גבוהה יותר'],
    'legpress:low': ['העקבים מתרוממים מהמשטח|הברכיים קורסות פנימה', 'משקל קל וטווח קצר יותר', 'ירידה של 3 שניות'],
    'boxjump:one': ['הברך קורסת פנימה|נחיתה קשה', 'קופסה נמוכה, נחיתה על שתי רגליים', 'קופסה גבוהה יותר'],
    'run:hill': ['מתכופפים מהאגן|צעדים ארוכים מדי', 'שיפוע מתון, או הליכה מהירה', 'שיפוע חד יותר'],
    'run:knees': ['נשענים אחורה|הברכיים לא מגיעות לגובה האגן', 'צעידה עם ברכיים גבוהות', 'קצב מהיר יותר'],
    'run:shuttle': ['מסתובבים בעמידה זקופה|בולמים על רגל ישרה|נוגעים בקו עם גב עגול', 'מרחק קצר יותר, בלי נגיעה בקו', 'יותר סיבובים, או מרחק ארוך יותר'],
    'run:askip': ['נשענים אחורה|נחיתה על העקב', 'צעידה עם ברך גבוהה בלי דילוג', 'קצב מהיר יותר'],
    'run:tow': ['מזדקפים מוקדם מדי|צעדים קצרים מדי', 'התנגדות קלה יותר', 'התנגדות כבדה יותר, מרחק קצר'],
    'walk:toe': ['העקבים יורדים|מתנדנדים לצדדים', 'ליד קיר, עם אחיזה', 'משקולות בידיים'],
    'walk:heel': ['הבהונות יורדות|נשענים אחורה', 'ליד קיר, עם אחיזה', 'מרחק ארוך יותר'],
    'walk:tread': ['נתלים על המאחזים|מתכופפים מהאגן', 'שיפוע נמוך יותר', 'שיפוע גבוה יותר, בלי אחיזה'],
    'walk:climb': ['מושכים עם היד במעקה|הברך קורסת פנימה', 'קצב איטי יותר', 'שתי מדרגות בכל צעד'],
    'walk:stepper': ['נשענים על המאחזים|צעדים קטנים מדי', 'מהירות נמוכה יותר', 'בלי אחיזה, או אינטרוולים'],
    'walk:ellip': ['נשענים על המאחזים|קופצים על הבהונות', 'התנגדות נמוכה', 'אינטרוולים, או התנגדות גבוהה יותר'],
    'bike:air': ['עובדים רק עם הרגליים|הגב קורס', 'קצב איטי יותר', 'אינטרוולים קצרים במאמץ מלא'],
    'rower:ski': ['מושכים רק עם הידיים|הברכיים מתכופפות והתנועה הופכת לסקוואט', 'קצב איטי', 'אינטרוולים'],
    'sled:pull': ['נשענים אחורה עם גב עגול|מיישרים את הברכיים', 'משקל קל יותר', 'משקל כבד יותר'],
    'jumprope:double': ['קופצים עם ברכיים לחזה|מסובבים מהכתפיים', 'קפיצה רגילה, ומדי פעם כפולה', 'רצף ארוך יותר']
  });
  Object.assign(DEF_NOTE, {
    'squat:pry': 'נשארים למטה, והמרפקים דוחפים את הברכיים החוצה', 'run:shuttle': 'יורדים נמוך בסיבוב ונוגעים בקו', 'legpress:low': 'העקבים נשארים על המשטח, הברכיים בקו הבהונות',
    'lunge:walk': 'צעד ארוך, הברך האחורית כמעט נוגעת ברצפה, עוברים ישר לצעד הבא', 'lunge:rev': 'צעד אחורה, המשקל נשאר על הרגל הקדמית',
    'calf:toes': 'העקבים על הרצפה, מרימים את קדמת כף הרגל', 'calf:toeseat': 'העקבים על הרצפה, מרימים רק את קדמת כף הרגל',
    'fhipmachine:add': 'סוגרים בשליטה, ולא נותנים למשקל לפתוח בכוח', 'rower:ski': 'הידיים והבטן מושכות יחד, ואז עולים בחזרה',
    'walk:toe': 'עקבים גבוהים לאורך כל ההליכה', 'walk:heel': 'קדמת כף הרגל באוויר לאורך כל ההליכה'
  });
  var TIPS_KIND = {
    str: ['מושכים בכוח עד כאב|עוצרים את הנשימה', 'טווח קטן יותר', 'להעמיק מעט עם כל נשיפה'],
    iso: ['עוצרים את הנשימה|היציבה נשברת לקראת הסוף', 'החזקה קצרה יותר', 'החזקה ארוכה יותר'],
    rel: ['מגלגלים מהר מדי|לוחצים על עצם או מפרק', 'פחות משקל על הגליל', 'יותר משקל, רגל על רגל'],
    mob: ['תנועה מהירה וחלקית|ממשיכים כשיש כאב', 'טווח קטן יותר', 'טווח גדול ואיטי יותר'],
    dyn: ['תנופה במקום שליטה|טווח חלקי', 'משקל קל יותר או טווח קצר', 'ירידה של 3 שניות']
  };
  /* תנועות מתפרצות — נשיפה בפיצוץ; כבדות — נעילת ליבה; אירובי וליבה */
  var EXPLO = { jumpsquat: 1, boxjump: 1, clean: 1, snatch: 1, swing: 1, slam: 1, throw: 1, popup: 1, kneeljump: 1, thruster: 1, fskater: 1, burpee: 1, kick: 1, box: 1 };
  var BRACE = { squat: 1, deadlift: 1, hinge: 1, legpress: 1, press: 1, ohp: 1, hipthrust: 1, goodmorning: 1, fsquat: 1, bulgarian: 1, lunge: 1 };
  var CARDIO = { run: 1, walk: 1, bike: 1, rower: 1, swim: 1, jumprope: 1, ropes: 1, sled: 1, box: 1, burpee: 1, climber: 1, fjack: 1 };
  var CORE = { plank: 1, superman: 1, legraise: 1, hangraise: 1, woodchop: 1, deadbug: 1, birddog: 1, twist: 1, crunch: 1, hollow: 1, getup: 1, tuck: 1, fsidewalk: 1, carryover: 1 };
  /* שמות בתוך תבנית רחבה שצריכים שורה משלהם */
  var TIPS_NAME = [[/חקלאי|נשיאת|מלצר/, ['הגו נוטה לצד או קדימה|כתפיים עולות לאוזניים', 'משקל קל יותר או מרחק קצר', 'משקל כבד יותר, או יד אחת']]];
  /* תנועת כוח שמצוירת כמחזור (יד אחר יד) — לא מקבלת את שורת הנשימה של ניידות */
  var BREATH = { ropeclimb: 'נשיפה בכל משיכה, שאיפה כשמחליפים יד. לא עוצרים את הנשימה באמצע החבל.' };
  /* מתיחות ששתי הרגליים או שתי הידיים עושות יחד — אין בהן "בכל צד" */
  var STR_BOTH = { childpose: 1, 'childpose:frog': 1, cobra: 1, 'cobra:camel': 1, 'cobra:child': 1, doorchest: 1, 'doorchest:ball': 1, downdog: 1, fbutterfly: 1, 'fbutterfly:wide': 1,
    'fsidelunge:split': 1, seatedham: 1,
    'neck:fwd': 1, 'squat:deep': 1, 'squat:pry': 1, 'stephams:fold': 1, 'stephams:brick': 1, 'stretchup:reach': 1, 'tuck:hug': 1, 'wallcalf:squat': 1, 'latstretch:kneel': 1 };
  function tipsOf(c, s, name) {
    var key = c.p + (c.v ? ':' + c.v : ''), k = s && s.an ? s.an[0] : 'dyn', row = TIPS[key + '@' + c.e] || TIPS[key] || TIPS[c.p + '@' + c.e] || TIPS[c.p];
    TIPS_NAME.forEach(function (x) { if (name && x[0].test(name)) row = x[1]; });
    var fam = k === 'cyc' && !CARDIO[c.p] && !CORE[c.p] ? 'mob' : k === 'cyc' ? 'dyn' : k;
    if (!row) row = TIPS_KIND[fam] || TIPS_KIND.dyn;
    /* נשימה וקצב */
    var b, sp = s && s.an;
    if (BREATH[key] || BREATH[c.p]) b = BREATH[key] || BREATH[c.p];
    else if (k === 'iso') b = 'נשימה רגילה ורציפה לאורך כל ההחזקה, בלי לעצור את הנשימה.';
    else if (k === 'str') b = 'נשיפה ארוכה ושחרור, להעמיק מעט עם כל נשיפה. 20-40 שניות' + (STR_BOTH[key] ? '.' : ' בכל צד.');
    else if (k === 'rel') b = 'נשימה איטית. על נקודה רגישה עוצרים 20-30 שניות ונושמים.';
    else if (EXPLO[c.p]) b = 'נשיפה חזקה ברגע הפיצוץ, שאיפה בחזרה. מהיר ומתפרץ, נחיתה רכה ושקטה.';
    else if (k === 'cyc' && CARDIO[c.p]) b = 'נשימה קצבית. בקצב קל אפשר לדבר במשפטים קצרים.';
    else if (k === 'cyc' && CORE[c.p]) b = 'נשיפה בכל תנועה, בלי לעצור את הנשימה. איטי ומבוקר.';
    else if (k === 'cyc') b = 'נשימה איטית ורגועה. תנועה איטית ומבוקרת, בלי כאב.';
    else if (sp && sp[0] === 'dyn') {
      b = BRACE[c.p] ? 'שאיפה עמוקה לבטן ונעילת הליבה לפני ה' + (ECC_FIRST[c.p] && c.v !== 'pins' ? sp[2] : sp[1]) + ', נשיפה בסוף ה' + sp[1] + '.'
                     : 'נשיפה ב' + sp[1] + ', שאיפה ב' + sp[2] + '.';
      b += ' קצב: ' + sp[1] + ' בשליטה, ' + sp[2] + ' לאט, 2-3 שניות.';
    } else b = 'נשיפה במאמץ, שאיפה בחזרה. חזרה איטית ומבוקרת.';
    return { m: row[0].split('|'), e: row[1], h: row[2], b: b };
  }
  function open(name, opt) {
    opt = opt || {};
    var c = classify(name); if (!c) return false;
    close();
    var note = opt.note != null ? opt.note : noteOf(name), s0 = build(c, name), tp = tipsOf(c, s0, name);
    var ov = document.createElement('div');
    ov.id = 'ebAnimModal';
    ov.style.cssText = 'position:fixed;inset:0;z-index:300;background:rgba(8,6,4,.78);display:flex;align-items:center;justify-content:center;padding:14px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" aria-label="' + esc(name) + '" style="width:min(440px,100%);max-height:92vh;overflow:auto;background:' + UI.bg + ';'
      + 'border:1px solid ' + UI.line + ';border-radius:16px;padding:14px 14px 16px;color:' + UI.tx + ';font-family:inherit;direction:rtl">'
      + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">'
      + '<div style="flex:1;min-width:0"><div style="font-weight:800;font-size:17px;line-height:1.3">' + esc(name) + '</div>'
      + '<div style="font-size:12.5px;color:' + UI.mut + '">' + esc(heOf(c)) + (EQ_HE[c.e] ? ' · ' + esc(EQ_HE[c.e]) : '') + '</div></div>'
      + '<button aria-label="סגירה" onclick="EBAnim.close()" style="width:36px;height:36px;border-radius:50%;border:1px solid ' + UI.line + ';'
      + 'background:' + UI.panel + ';color:' + UI.tx + ';font-size:19px;line-height:1;cursor:pointer">×</button></div>'
      + '<div data-stage style="position:relative">'
      + '<canvas data-anim="' + esc(name) + '" aria-label="הדמיה. נגיעה עוצרת וממשיכה" style="width:100%;aspect-ratio:1/1;display:block;border-radius:12px;background:' + BG + ';cursor:pointer"></canvas>'
      + '<div data-phase style="position:absolute;top:10px;right:10px;pointer-events:none;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(14,11,9,.72);border:1px solid rgba(255,255,255,.08)"></div>'
      + '<div data-rep style="position:absolute;top:10px;left:10px;pointer-events:none;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(14,11,9,.72);border:1px solid rgba(255,255,255,.08);font-variant-numeric:tabular-nums"></div>'
      + '<div data-paused style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:6px;pointer-events:none;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(14,11,9,.72);border:1px solid rgba(255,255,255,.08);white-space:nowrap">'
      + ICO.pause(12, UI.tx) + '<span>עצור · נגיעה בדמות להמשך</span></div>'
      + '</div>'
      + ctlHtml(s0)
      + camHtml(viewsOf(s0))
      + musLegend(musclesFor(c))
      + tipsHtml(note, tp)
      + '<div style="font-size:11.5px;color:' + UI.dim + ';margin-top:12px;line-height:1.5">הדמיה כללית של התנועה. את הטכניקה המדויקת שלך, המשקל, הטווח והקצב, קובע המאמן.</div>'
      + '</div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.body.appendChild(ov);
    var cv = ov.querySelector('canvas'); cv.__animOn = 1;
    /* מיד ולא ב-requestAnimationFrame: בלשונית ברקע הוא לא רץ, והחלון
       נשאר ריק. mount מצייר פריים ראשון בעצמו, והלולאה ממשיכה כשנראים. */
    var item = mount(cv, name);
    if (item) { ctlWire(ov, item); camWire(ov, item); MITEM = item; }
    document.addEventListener('keydown', escKey);
    return true;
  }
  /* ---------- שליטה בחלון התרגיל: עצירה, הילוך איטי, צעד בין תנוחות,
     גרירה בתוך החזרה ומונה חזרות (דצמבר 2026) ---------- */
  var UI = { bg: '#211913', panel: '#17110D', line: '#3B2E24', line2: '#54422F', tx: '#F5EEE5', mut: '#BCAB9A', dim: '#948473' };
  var MITEM = null;
  /* הבחירה הישנה "ניתוח" שנשמרה במכשיר — המצב ירד, מנקים */
  try { window.localStorage.removeItem('ebAnimXray'); } catch (e) {}
  var ICO = {
    play: function (z, c) { return '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l11-7z" fill="' + c + '"/></svg>'; },
    pause: function (z, c) { return '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="' + c + '"/><rect x="14" y="5" width="4" height="14" rx="1" fill="' + c + '"/></svg>'; },
    /* כפתורי ניגון ופס הזמן לא מתהפכים בעברית — כמו בכל נגן וידאו */
    next: function (z, c) { return '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6v12l9-6z" fill="' + c + '"/><rect x="16.6" y="6" width="2.4" height="12" rx="1" fill="' + c + '"/></svg>'; },
    prev: function (z, c) { return '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 6v12L8 12z" fill="' + c + '"/><rect x="5" y="6" width="2.4" height="12" rx="1" fill="' + c + '"/></svg>'; }
  };
  /* הרגעים שבהם הדמות עומדת בתנוחה — לצעד בין תנוחות ולסימונים על הפס */
  function restTimes(s) {
    var n = s.res.length, out = [];
    if (!s.cyc && n === 2 && s.strong) {
      var cF = s.conc ? s.conc[0] : !ECC_FIRST[s.p], tp = cF ? [0.08, 0.32, 0.16, 0.44] : [0.08, 0.46, 0.1, 0.36];
      return [tp[0] / 2, tp[0] + tp[1] + tp[2] / 2];
    }
    if (s.tm) {
      var hd = s.hd || [], tot = 0, at = 0, k; for (k = 0; k < n; k++) tot += s.tm[k] + (hd[k] || 0);
      for (k = 0; k < n; k++) { out.push((at + (hd[k] || 0) / 2) / tot); at += s.tm[k] + (hd[k] || 0); }
      return out;
    }
    for (var j = 0; j < n; j++) out.push(s.cyc ? j / n : (j + 0.06) / n);
    return out;
  }
  function kindOf(s) { return s.an ? s.an[0] : s.cyc ? 'cyc' : 'dyn'; }
  /* מה קורה עכשיו, במילה אחת ובצבע של סוג העבודה */
  function phaseInfo(s, t) {
    var k = kindOf(s), sp = s.an;
    if (k === 'iso') return ['החזקה', PHCOL.i];
    if (k === 'str') return ['מתיחה', PHCOL.s];
    if (k === 'rel') return ['שחרור', PHCOL.r];
    if (k === 'cyc' || s.cyc) return ['תנועה רציפה', PHCOL.a];
    var ph = phase(s, t), moving = s.strong ? !!ph.w : !ph.h;
    if (!moving) return ['עצירה', PHCOL.i];
    var nm = s.pn && s.pn[ph.i];
    if (nm) return [nm.slice(2) + (nm[0] === 'c' ? ' · מאמץ' : nm[0] === 'e' ? ' · בשליטה' : ''), PHCOL[nm[0]]];
    var cc = s.conc[ph.i];
    return [(cc ? (sp ? sp[1] : 'מאמץ') : (sp ? sp[2] : 'חזרה')) + (cc ? ' · מאמץ' : ' · בשליטה'), cc ? PHCOL.c : PHCOL.e];
  }
  function mmss(ms) { var sec = Math.floor(ms / 1000); return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); }
  function ctlHtml(s) {
    var hold = s && /^(iso|str|rel)$/.test(kindOf(s)), R = s && !hold ? restTimes(s) : [], bt = 'height:40px;border-radius:10px;border:1px solid ' + UI.line + ';background:' + UI.panel + ';color:' + UI.tx + ';cursor:pointer;display:grid;place-items:center;padding:0;';
    var sb = 'min-width:42px;height:32px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:' + UI.mut + ';cursor:pointer;font:inherit;font-size:13px;font-weight:700;';
    return '<div data-ctl dir="ltr" style="margin-top:8px">'
      + '<div data-scrub role="slider" aria-label="מיקום בתוך החזרה" aria-valuemin="0" aria-valuemax="100" tabindex="0" style="position:relative;height:24px;cursor:pointer;touch-action:none">'
      + '<div style="position:absolute;left:0;right:0;top:10px;height:4px;border-radius:2px;background:' + UI.line + '"></div>'
      + '<div data-fill style="position:absolute;left:0;top:10px;height:4px;border-radius:2px;background:' + MC + ';width:0"></div>'
      + R.map(function (r) { return '<i style="position:absolute;top:7px;left:calc(' + (r * 100).toFixed(1) + '% - 1px);width:2px;height:10px;border-radius:1px;background:' + UI.line2 + '"></i>'; }).join('')
      + '<div data-knob style="position:absolute;top:5px;left:-7px;width:14px;height:14px;border-radius:50%;background:' + UI.tx + ';box-shadow:0 1px 3px rgba(0,0,0,.5)"></div>'
      + '</div>'
      + '<div style="display:flex;gap:6px;align-items:center;margin-top:4px">'
      + (hold ? '' : '<button type="button" data-act="prev" aria-label="לתנוחה הקודמת" style="' + bt + 'width:44px">' + ICO.prev(20, UI.tx) + '</button>')
      + '<button type="button" data-act="play" aria-label="עצירה" style="' + bt + 'width:52px;background:' + MC + ';border-color:' + MC + '">' + ICO.pause(22, '#1E1E24') + '</button>'
      + (hold ? '' : '<button type="button" data-act="next" aria-label="לתנוחה הבאה" style="' + bt + 'width:44px">' + ICO.next(20, UI.tx) + '</button>')
      + '<div role="group" aria-label="מהירות" style="margin-left:auto;display:flex;gap:2px;padding:3px;border-radius:10px;background:' + UI.panel + ';border:1px solid ' + UI.line + '">'
      + [['1', '1×', 'רגילה'], ['0.5', '½×', 'חצי'], ['0.25', '¼×', 'רבע']].map(function (o) { return '<button type="button" data-speed="' + o[0] + '" aria-label="מהירות ' + o[2] + '" style="' + sb + '">' + o[1] + '</button>'; }).join('')
      + '</div></div></div>';
  }
  function ctlWire(ov, item) {
    var s = item.s, R = restTimes(s), k = kindOf(s), reps = k === 'dyn' && !s.cyc;
    item.ctl = { pos: 0, last: performance.now(), speed: 1, paused: false };
    var ph = ov.querySelector('[data-phase]'), rp = ov.querySelector('[data-rep]'), pz = ov.querySelector('[data-paused]');
    var sc = ov.querySelector('[data-scrub]'), fill = sc.querySelector('[data-fill]'), knob = sc.querySelector('[data-knob]');
    var bPlay = ov.querySelector('[data-act="play"]'), last = {};
    function setTxt(el, key, txt, col) { if (last[key] === txt + col) return; last[key] = txt + col; el.textContent = txt; if (col) el.style.color = col; }
    item.onCtl = function () {
      var c = item.ctl, t = c.pos % 1, inf = phaseInfo(s, t);
      setTxt(ph, 'ph', inf[0], inf[1]);
      setTxt(rp, 'rp', reps ? 'חזרה ' + (Math.floor(c.pos) + 1) : (k === 'iso' ? 'החזקה ' : 'זמן ') + mmss(c.pos * s.dur), UI.tx);
      var pc = (t * 100).toFixed(2) + '%';
      fill.style.width = pc; knob.style.left = 'calc(' + pc + ' - 7px)';
      sc.setAttribute('aria-valuenow', Math.round(t * 100));
    };
    function paintPlay() {
      var p = item.ctl.paused;
      bPlay.innerHTML = p ? ICO.play(22, '#1E1E24') : ICO.pause(22, '#1E1E24');
      bPlay.setAttribute('aria-label', p ? 'המשך' : 'עצירה');
      pz.style.display = p ? 'flex' : 'none';
    }
    function paintSpeed() {
      ov.querySelectorAll('[data-speed]').forEach(function (b) {
        var on = +b.getAttribute('data-speed') === item.ctl.speed;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.style.background = on ? 'rgba(242,140,56,.18)' : 'transparent'; b.style.color = on ? MC : UI.mut;
      });
    }
    function redraw() { item.dirty = true; draw(item.cv, s, tOf(item, performance.now()), false, item.lite); item.onCtl(); }
    item.toggle = function () { item.ctl.paused = !item.ctl.paused; item.ctl.last = performance.now(); paintPlay(); if (!RAF) RAF = requestAnimationFrame(tick); };
    item.step = function (dir) {
      var c = item.ctl, base = Math.floor(c.pos), fr = c.pos - base, i;
      c.paused = true;
      if (dir > 0) { for (i = 0; i < R.length && R[i] <= fr + 1e-3; i++); c.pos = i < R.length ? base + R[i] : base + 1 + R[0]; }
      else { for (i = R.length - 1; i >= 0 && R[i] >= fr - 1e-3; i--); c.pos = i >= 0 ? base + R[i] : base > 0 ? base - 1 + R[R.length - 1] : R[0]; }
      paintPlay(); redraw();
    };
    var bPrev = ov.querySelector('[data-act="prev"]'), bNext = ov.querySelector('[data-act="next"]');
    if (bPrev) bPrev.addEventListener('click', function () { item.step(-1); });
    if (bNext) bNext.addEventListener('click', function () { item.step(1); });
    bPlay.addEventListener('click', item.toggle);
    item.cv.addEventListener('click', item.toggle);
    ov.querySelectorAll('[data-speed]').forEach(function (b) {
      b.addEventListener('click', function () { tOf(item, performance.now()); item.ctl.speed = +b.getAttribute('data-speed'); paintSpeed(); });
    });
    /* גרירה על הפס — עוצרת ומזיזה את הדמות לרגע הזה בחזרה */
    function seek(e) {
      var r = sc.getBoundingClientRect(), f = Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width));
      item.ctl.pos = Math.floor(item.ctl.pos) + f; item.ctl.paused = true; paintPlay(); redraw();
    }
    var drag = false;
    sc.addEventListener('pointerdown', function (e) { drag = true; try { sc.setPointerCapture(e.pointerId); } catch (x) {} seek(e); });
    sc.addEventListener('pointermove', function (e) { if (drag) seek(e); });
    sc.addEventListener('pointerup', function () { drag = false; });
    sc.addEventListener('pointercancel', function () { drag = false; });
    sc.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); item.step(e.key === 'ArrowRight' ? 1 : -1); }
    });
    paintPlay(); paintSpeed(); item.onCtl();
  }
  /* ההסבר: איך מבצעים, טעויות נפוצות, נשימה וקצב, להקל ולהקשות */
  function tipsHtml(note, tp) {
    var h4 = 'font-size:12px;font-weight:800;color:' + UI.mut + ';margin:0 0 4px;letter-spacing:.02em';
    var box = 'border:1px solid ' + UI.line + ';border-radius:12px;padding:10px 12px;background:' + UI.panel + ';margin-top:8px';
    var h = '<div style="margin-top:12px">';
    if (note) h += '<div style="' + box + '"><div style="' + h4 + '">איך מבצעים</div><div style="font-size:14px;line-height:1.55;color:' + UI.tx + '">' + esc(note) + '</div></div>';
    if (tp) {
      h += '<div style="' + box + '"><div style="' + h4 + '">טעויות נפוצות</div><ul style="margin:0;padding:0 18px 0 0;font-size:13.5px;line-height:1.55;color:' + UI.tx + '">'
        + tp.m.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>'
        + '<div style="' + box + '"><div style="' + h4 + '">נשימה וקצב</div><div style="font-size:13.5px;line-height:1.55;color:' + UI.tx + '">' + esc(tp.b) + '</div></div>'
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
        + '<div style="' + box + '"><div style="' + h4 + '">להקל</div><div style="font-size:13px;line-height:1.5;color:' + UI.tx + '">' + esc(tp.e) + '</div></div>'
        + '<div style="' + box + '"><div style="' + h4 + '">להקשות</div><div style="font-size:13px;line-height:1.5;color:' + UI.tx + '">' + esc(tp.h) + '</div></div></div>';
    }
    return h + '</div>';
  }
  /* ---------- כפתורי מצלמה בחלון התרגיל: מהצד, מלפנים, מאחור, מהצד השני ---------- */
  function camHtml(vs) {
    var b = 'flex:1;min-height:36px;padding:6px 4px;border-radius:10px;border:1px solid ' + UI.line + ';background:transparent;color:' + UI.tx + ';cursor:pointer;font:inherit;font-size:12.5px;font-weight:600;';
    return '<div data-cam role="group" aria-label="זווית מצלמה" style="display:flex;gap:4px;margin:8px 0 2px">'
      + (vs || VIEWS).map(function (v) { return '<button type="button" data-view="' + v + '" style="' + b + '">' + (v === 'side' ? '🎥 ' : '') + VIEW_HE[v] + '</button>'; }).join('') + '</div>';
  }
  function setView(item, v) {
    item.s.view = v === nativeView(item.s) ? null : v;
    draw(item.cv, item.s, tOf(item, performance.now()), false, item.lite);
  }
  function camWire(ov, item) {
    var g = ov.querySelector('[data-cam]'); if (!g) return;
    function paint() {
      var cur = item.s.view || nativeView(item.s);
      g.querySelectorAll('button').forEach(function (b) { var on = b.getAttribute('data-view') === cur; b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.style.background = on ? 'rgba(242,140,56,.16)' : 'transparent'; b.style.borderColor = on ? MC : UI.line; });
    }
    g.addEventListener('click', function (e) { var b = e.target.closest('button[data-view]'); if (!b) return; setView(item, b.getAttribute('data-view')); paint(); });
    paint();
  }
  /* זווית לקנבס חי מבחוץ (תצוגה מקדימה, דף התרגיל) */
  function view(cv, v) { var it = LIVE.filter(function (x) { return x.cv === cv; })[0]; if (!it) return false; setView(it, v); return true; }
  /* צבע התווית שמעל ההדמיה לפי מה שקורה עכשיו: מאמץ, חזרה בשליטה, החזקה, מתיחה, תנועה רציפה, שחרור */
  var PHCOL = { c: '#F28C38', e: '#7FC4FF', i: '#B9B2A8', s: '#C9A2FF', a: '#9BE38B', r: '#F7D774' };
  function musLegend(mus) {
    if (!mus.length) return '';
    return '<div style="display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin-top:10px;font-size:12.5px">'
      + '<span style="color:' + UI.mut + '">שרירים עובדים:</span>'
      + mus.map(function (k, i) {
          return '<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:10px;height:10px;border-radius:50%;background:' + MC
            + ';opacity:' + (i === 0 ? 1 : 0.5) + ';display:inline-block"></i>' + esc(MUS_NAME[k]) + (i === 0 ? ' <b style="font-weight:600;color:' + UI.mut + '">(עיקרי)</b>' : '') + '</span>';
        }).join('') + '</div>';
  }
  function escKey(e) {
    if (e.key === 'Escape') { if (document.getElementById('ebAnimModal')) close(); else closeLibrary(); return; }
    /* מקלדת בחלון התרגיל: רווח עוצר וממשיך, חיצים — צעד בין תנוחות */
    var it = MITEM; if (!it || !document.getElementById('ebAnimModal') || !it.step) return;
    var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'BUTTON') return;
    if (e.key === ' ') { e.preventDefault(); it.toggle(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); it.step(e.key === 'ArrowRight' ? 1 : -1); }
  }
  function close() {
    var m = document.getElementById('ebAnimModal'); if (m) m.remove(); MITEM = null;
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
      + '<p class="muted">דמות שמבצעת את התנועה, והשרירים שעובדים מסומנים עליה. '
      + 'המתאמן רואה אותה בכפתור "🎬 צפייה בהדמיה" בכרטיס של כל תרגיל בתוכנית שלו. אם העלית סרטון, הוא מופיע לידה בכפתור "▶ צפייה בביצוע".</p></div></div>'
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
    'IMG_0075': ['הרמות רגליים במקבילים'],
    'IMG_1077': ['דדליפט רגליים ישרות (Stiff leg)'],
    'IMG_0094': ['טיפוס חבל'],
    'A97-a': ['L-sit'],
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
                     'IMG_1865-a': 1, 'IMG_1865-b': 1, 'A97-b': 1, 'IMG_5093': 1,
    /* בדיקה חוזרת של כל 54 הסרטונים, 31.12.2026 (שלושה מעברים: צפייה, ספירת אנשים
       אוטומטית בכל פריים, והגדלה של כל חשד). שלושה שעוד היו ב-PUBLISH: */
    'IMG_0253': 'מתאמנים אחרים ברקע, וגם רואים סקוואט בסמית׳ ולא לאנג׳',
    'IMG_0084': 'מישהו הולך ברקע מאחורי הגדר (שניות 3 עד 8)',
    'IMG_0074': 'שחקני כדורגל רחוק ברקע, מאחורי הגדר' };
  /* מחכים לתיקון: רק אראל בתמונה, אבל הצילום או החיתוך לא מראים את התרגיל כמו
     שצריך. לא יוצאים ב"פרסם הכול", והסיבה כתובה על הכרטיס — כדי שיהיה ברור מה
     לחתוך או לצלם מחדש. סרטון מתוקן עולה כ"סרטון כללי" בשם התרגיל (ואז הכרטיס אומר
     שלתרגיל כבר יש סרטון של המאמן), או לטיוטות באותו שם קובץ. דף המתאמן
     מסנן גם אותם, למקרה שפורסמו לפני הבדיקה.
     זו החלטה של איכות ולא של פרטיות, ולכן המאמן יכול לפרסם בכל זאת (clipForce):
     הרשומה שמתפרסמת נושאת ok, והסינון מכבד אותה. לקליפ עם אנשים אחרים אין עקיפה. */
  var CLIP_HOLD = {
    'IMG_0260': 'יותר מחצי סרטון יושבים בלי תנועה. לחתוך ל-7 השניות הראשונות',
    'IMG_0257': 'ההדמיה מכסה את כפות הרגליים, ורואים את הפשיטה רק חלקית',
    '91A01D94-b': 'ההדמיה מכסה את הרגליים בחלק התחתון של התנועה',
    '91A01D94-a': 'רואים סקוואט קפיצה מהיר ולא סקוואט גבי בשליטה',
    'IMG_1511': 'רואים משיכה ביד אחת ולא פתיחה בשתי ידיים, ויש חפיסת סיגריות בקדמת התמונה',
    'IMG_1512': 'רואים משיכה ביד אחת ולא פתיחה בשתי ידיים',
    'IMG_3448-a': 'צילום קרוב מדי: לא רואים את האגן ואת הרגל האחורית',
    'IMG_3449-a': 'צילום קרוב מדי: יוצאים מהתמונה בעמידה ולא רואים רגליים'
  };
  function blocked(v) { return !!(v && v.clip && (CLIP_BLOCK[v.clip] || (CLIP_HOLD[v.clip] && !v.ok))); }
  /* המאמן פרסם בכל זאת קליפ שמחכה לתיקון */
  function forced(c) {
    if (CLIP_BLOCK[c.src] || !CLIP_HOLD[c.src]) return false;
    var m = (window.S && window.S.settings && window.S.settings.exVideos) || {};
    return (PUBLISH[c.src] || []).some(function (n) { var v = m[vkey(n)]; return !!(v && v.ok && v.clip === c.src && v.path === c.path); });
  }
  /* קובץ שהמאמן העלה מחדש בשם של קליפ שחיכה לתיקון (redo) הוא הגרסה המתוקנת: ההערה נכתבה על הקובץ
     הקודם. קליפ עם אנשים אחרים נשאר חסום גם אחרי העלאה מחדש — אין דרך לדעת שהקובץ החדש נקי. */
  function waiting(c) { return !CLIP_BLOCK[c.src] && !!CLIP_HOLD[c.src] && !c.redo && !forced(c); }
  /* לכל שמות התרגיל של הקליפ כבר יש סרטון שהמאמן העלה בעצמו (למשל הגרסה המתוקנת, דרך ההגדרות):
     אין מה לתקן ואין מה לפרסם, "פרסם הכול" לא דורס סרטון של המאמן */
  function covered(c) {
    var names = PUBLISH[c.src] || []; if (CLIP_BLOCK[c.src] || !names.length) return false;
    var m = (window.S && window.S.settings && window.S.settings.exVideos) || {};
    return names.every(function (n) { var v = m[vkey(n)]; return !!(v && v.url && !v.clip); });
  }
  /* מה כתוב על כרטיס של טיוטה שלא יוצאת למתאמנים */
  function clipWhy(c) {
    var b = CLIP_BLOCK[c.src];
    if (b) return '🚫 לא יפורסם: ' + (typeof b === 'string' ? b : 'רואים אנשים אחרים בתמונה');
    if (covered(c)) return '✅ לתרגיל הזה כבר יש סרטון שהעלית בעצמך';
    return waiting(c) ? '✂️ מחכה לתיקון: ' + CLIP_HOLD[c.src] : '';
  }
  /* מה עושים עם כרטיס כזה: הסיבה לבד לא אומרת לאן מעלים את הסרטון המתוקן */
  function clipHow(c) {
    if (CLIP_BLOCK[c.src]) return 'סרטון חדש שרק אתה בו מעלים בהגדרות, בכרטיס "🎥 סרטוני ביצוע"';
    return waiting(c) && !covered(c) ? 'סרטון מתוקן מעלים בהגדרות, בכרטיס "🎥 סרטוני ביצוע" (או כאן, באותו שם קובץ)' : '';
  }
  function nEx(n) { return n === 1 ? 'תרגיל אחד' : n + ' תרגילים'; }
  function nOwn(n) { return n === 1 ? 'סרטון אחד שהעלית בעצמך נשאר' : n + ' סרטונים שהעלית בעצמך נשארו'; }
  /* אחרי סנכרון שהושלם בפתיחה הזו, מה שבמכשיר הוא מה שבשרת. לפני זה מכשיר שלא נפתח הרבה זמן מחזיק עותק
     ישן, ומחיקה ממנו הייתה גוברת בסנכרון על סרטון שהמאמן העלה בינתיים לאותו שם תרגיל במכשיר אחר. */
  var BOOT_AT = Date.now();
  function fresh() {
    var E = window.EBSync;
    try {
      if (!E || !E.enabled() || !E.user()) return true;   /* מקומי בלבד: אין עותק בשרת */
      return E.status().state === 'ok' && Date.parse(localStorage.getItem('ebfit_sync_at') || '') >= BOOT_AT;
    } catch (e) { return false; }
  }
  function clipsPurge() {
    var m = window.S && window.S.settings && window.S.settings.exVideos; if (!m || !fresh()) return 0;
    /* רק קליפ עם אנשים אחרים: רשומה כזו לא חוזרת לעולם, ולכן מותר למחוק אותה גם מעותק שלא הסתנכרן.
       קליפ שמחכה לתיקון נשאר (דף המתאמן מסנן אותו בעצמו): מכשיר עם עותק ישן היה מוחק כך אישור
       "פרסם בכל זאת" שניתן במכשיר אחר, והמחיקה הייתה גוברת בסנכרון. */
    var n = 0; Object.keys(m).forEach(function (k) { var v = m[k]; if (v && v.clip && CLIP_BLOCK[v.clip]) { delete m[k]; n++; } });
    if (n && typeof save === 'function') save();
    return n;
  }
  function vkey(n) { return String(n || '').replace(/\s+/g, ' ').trim(); }
  function exv() { var st = window.S.settings; return (st.exVideos = st.exVideos || {}); }
  function namesFor(c) { return CLIP_BLOCK[c.src] || waiting(c) ? [] : (PUBLISH[c.src] || []); }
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
        if (CLIP_HOLD[c.src]) m[k].ok = 1;   /* מגיעים לכאן רק אחרי "פרסם בכל זאת" או העלאה מחדש של קובץ מתוקן */
      });
    });
    if (typeof save === 'function') save();
    if (typeof toast === 'function') toast((n ? 'פורסם: ' + nEx(n) + ' עם סרטון אצל המתאמנים' : 'אין סרטון מוכן לפרסום') + (kept ? ' · ' + nOwn(kept) : ''));
    var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner();
    return n;
  }
  /* "פרסם בכל זאת" על כרטיס שמחכה לתיקון. קליפ עם אנשים אחרים לא עובר כאן. */
  function clipForce(i) {
    var c = clips()[i]; if (!c || !waiting(c) || covered(c)) return 0;
    var names = PUBLISH[c.src] || []; if (!names.length) return 0;
    if (!confirm('לפרסם למתאמנים את הסרטון "' + (c.exercise || c.name || c.src) + '" כמו שהוא?\n\n' + CLIP_HOLD[c.src])) return 0;
    var m = exv(), n = 0, kept = 0;
    names.forEach(function (name) {
      var k = vkey(name), cur = m[k];
      if (cur && cur.url && !cur.clip && cur.path !== c.path) { kept++; return; }
      m[k] = { url: c.url, path: c.path, size: c.size, at: c.at, clip: c.src, ok: 1 }; n++;
    });
    if (typeof save === 'function') save();
    if (typeof toast === 'function') toast(n ? 'פורסם: ' + nEx(n) + (kept ? ' · ' + nOwn(kept) : '') : 'לתרגיל הזה כבר יש סרטון שהעלית בעצמך');
    var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner();
    return n;
  }
  function clipsUnpublish() {
    var m = exv(), n = 0;
    /* האישור של "פרסם בכל זאת" שמור ברשומה שמתפרסמת, ולכן ההסתרה מבטלת אותו — אומרים את זה מראש */
    var anyOk = Object.keys(m).some(function (k) { return m[k] && m[k].clip && m[k].ok && !clips().some(function (c) { return c.redo && c.path === m[k].path; }); });
    if (!confirm('להסתיר את כל סרטוני הטיוטה מהמתאמנים? הסרטונים עצמם נשארים כאן.'
      + (anyOk ? '\n\nסרטון שאישרת ב"פרסם בכל זאת" יחכה שוב לאישור.' : ''))) return 0;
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
    var list = clips().slice(), n = 0, gone = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i], src = f.name.replace(/\.[^.]+$/, '');
      var v = await EBVideo.upload(f, 'clips'); if (!v) continue;
      var ex = (PUBLISH[src] || [])[0] || src;
      var old = list.filter(function (c) { return c.src === src; });
      list = list.filter(function (c) { return c.src !== src; });
      var item = { url: v.url, path: v.path, size: v.size, at: v.at, exercise: ex, name: ex, src: src };
      /* קובץ אחר באותו שם הוא הגרסה המתוקנת. אותו קובץ בדיוק (אותו גודל) נשאר במצב שהיה בו. */
      var same = old.filter(function (c) { return c.size === v.size; })[0];
      if (CLIP_HOLD[src] && !CLIP_BLOCK[src] && (same ? same.redo : 1)) item.redo = 1;
      list.push(item);
      n++;
      old.forEach(function (c) {
        /* מה שפורסם מהקובץ הקודם מצביע על קובץ שנמחק עכשיו: יורד מהמתאמנים עד ל"פרסם הכול" הבא */
        var m = (window.S && window.S.settings && window.S.settings.exVideos) || {};
        Object.keys(m).forEach(function (k) { if (c.path && m[k] && m[k].path === c.path) { delete m[k]; gone++; } });
        try { if (c.path) EBSync.client().storage.from('videos').remove([c.path]); } catch (e) {}
      });
    }
    if (!n) return;
    if (gone && typeof save === 'function') save();
    try { await clipsSave(list); } catch (e) { alert('הסרטונים עלו אבל הרשימה לא נשמרה — בדקו את החיבור ונסו שוב.'); return; }
    if (typeof toast === 'function') toast((n === 1 ? 'הסרטון נוסף לטיוטות' : n + ' סרטונים נוספו לטיוטות') + (gone ? ' · המתאמנים יראו את החדש אחרי "פרסם הכול"' : ''));
    var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner();
  }
  /* מה שכבר גלוי למתאמנים נספר בנפרד ממה שרק מוכן, ואחד נכתב כאחד */
  function clipsSum(list) {
    var v = 0, r = 0, h = 0, b = 0, u = 0, o = 0;
    list.forEach(function (c) {
      if (CLIP_BLOCK[c.src]) b++; else if (covered(c)) o++; else if (waiting(c)) h++; else if (!namesFor(c).length) u++; else if (publishedCount(c)) v++; else r++;
    });
    var one = function (n, s1, sn) { return n === 1 ? s1 : n + ' ' + sn; }, p = [];
    if (v) p.push(one(v, 'סרטון אחד גלוי למתאמנים', 'גלויים למתאמנים'));
    if (r) p.push(one(r, 'סרטון אחד מוכן לפרסום', 'מוכנים לפרסום'));
    if (h) p.push(one(h, 'סרטון אחד מחכה לתיקון', 'מחכים לתיקון'));
    if (o) p.push(one(o, 'סרטון אחד שכבר יש לו תחליף שלך', 'שכבר יש להם תחליף שלך'));
    if (b) p.push(one(b, 'סרטון אחד לא יפורסם (אנשים אחרים בתמונה)', 'לא יפורסמו (אנשים אחרים בתמונה)'));
    if (u) p.push(one(u, 'סרטון אחד בלי תרגיל משויך', 'בלי תרגיל משויך'));
    return p.join(' · ');
  }
  function clipsInner() {
    var list = clips();
    if (!list.length) return '<div class="card" style="margin-bottom:12px;display:flex;align-items:center;gap:8px"><h3 style="flex:1;font-size:16px;margin:0">🎬 הסרטונים שלי · טיוטה</h3>' + addBtn() + '</div>';
    var mb = list.reduce(function (a, c) { return a + (c.size || 0); }, 0) / 1048576;
    var h = '<div class="card" style="margin-bottom:12px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">'
      + '<h3 style="flex:1;font-size:16px;margin:0">🎬 הסרטונים שלי · טיוטה</h3>'
      + (list.some(function (c) { return publishedCount(c); })
        ? '<span style="font-size:12px;padding:3px 10px;border-radius:20px;border:1px solid var(--ok,#3F7D4E);color:var(--ok,#7FC28E)">✅ מפורסם למתאמנים</span>'
          + '<button onclick="EBAnim.clipsUnpublish()" style="font:inherit;font-size:12px;padding:5px 10px;border-radius:8px;cursor:pointer;background:transparent;border:1px solid var(--line,#47372A);color:var(--mut,#9A8A7C)">הסתרה מהמתאמנים</button>'
        : '<span style="font-size:12px;padding:3px 10px;border-radius:20px;border:1px solid var(--line,#47372A);color:var(--mut,#9A8A7C)">🔒 לא גלוי למתאמנים</span>')
      + '<button onclick="EBAnim.clipsPublish()" style="font:inherit;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:8px;cursor:pointer;background:#E4622F;border:0;color:#fff">📢 פרסם הכול למתאמנים</button>'
      + addBtn() + '<span style="font-size:12px;color:var(--mut,#9A8A7C)">' + list.length + ' סרטונים · ' + mb.toFixed(1) + 'MB</span></div>'
      + '<div data-clipsum style="font-size:12.5px;color:var(--mut,#9A8A7C);margin:-4px 0 10px">' + clipsSum(list) + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">';
    /* קודם מה שמוכן לפרסום, אחריו מה שמחכה לתיקון, אחריו מה שכבר יש לו סרטון של המאמן, ובסוף מה שלא יפורסם.
       המספר שבכפתורים נשאר המקום ברשימה השמורה. */
    var rank = function (c) { return CLIP_BLOCK[c.src] ? 3 : covered(c) ? 2 : waiting(c) ? 1 : 0; };
    list.map(function (c, i) { return i; }).sort(function (a, b) { return rank(list[a]) - rank(list[b]) || a - b; }).forEach(function (i) {
      var c = list[i];
      h += '<div style="background:var(--ink,#1C150F);border:1px solid var(--line,#47372A);border-radius:12px;padding:8px">'
        + '<video src="' + esc(c.url) + '" controls playsinline preload="metadata" style="width:100%;border-radius:8px;background:#000;display:block"></video>'
        + '<div style="display:flex;align-items:center;gap:6px;margin-top:7px"><div style="flex:1;min-width:0">'
        + '<div style="font-weight:700;font-size:13.5px">' + esc(c.exercise || c.name) + '</div>'
        + '<div style="font-size:11.5px;color:var(--mut,#9A8A7C)">' + esc(c.at || '') + (c.src ? ' · ' + esc(c.src) : '')
        + (publishedCount(c) ? ' · <span data-clipseen style="color:var(--ok,#7FC28E)">' + (publishedCount(c) === 1 ? 'גלוי בשם תרגיל אחד' : 'גלוי ב-' + publishedCount(c) + ' שמות תרגיל') + '</span>'
          : (CLIP_BLOCK[c.src] || (PUBLISH[c.src] || []).length ? '' : ' · לא משויך לתרגיל בתוכניות')) + '</div>'
        /* צבעים מערכת הנושא: בערכה הבהירה צבע קבוע בהיר כמעט לא נראה על הרקע */
        + (clipWhy(c) ? '<div data-clipwhy style="font-size:12px;line-height:1.45;margin-top:3px' + (CLIP_BLOCK[c.src] ? ';color:var(--bad,#E58A7A)' : '') + '">' + esc(clipWhy(c)) + '</div>'
          + (clipHow(c) ? '<div data-cliphow style="font-size:11.5px;line-height:1.45;margin-top:2px;color:var(--mut,#9A8A7C)">' + esc(clipHow(c)) + '</div>' : '') : '')
        + (waiting(c) && !covered(c) && (PUBLISH[c.src] || []).length ? '<button data-clipforce onclick="EBAnim.clipForce(' + i + ')" style="font:inherit;font-size:12px;margin-top:5px;padding:4px 10px;border-radius:8px;cursor:pointer;'
          + 'background:transparent;border:1px solid var(--line,#47372A);color:inherit">פרסם בכל זאת</button>' : '') + '</div>'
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
    var redraw = function () { var box = document.querySelector('[data-animclips]'); if (box) box.innerHTML = clipsInner(); };
    try { await clipsSave(list); } catch (e) { redraw(); alert('המחיקה לא נשמרה — בדקו את החיבור ונסו שוב.'); return; }
    /* מציירים מיד: המספר שבכפתורים הוא המקום ברשימה השמורה, והיא כבר התקצרה */
    redraw();
    try { if (c.path) await EBSync.client().storage.from('videos').remove([c.path]); } catch (e) {}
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

  /* בלי הדמיה בכוונה (לא "שם לא מזוהה") — לא מסמנים אותו כחסר בלוח */
  function noDemo(name) { return NO_DEMO.test(String(name || '')); }
  window.EBAnim = { classify: classify, mount: mount, mountAll: mountAll, has: has, noDemo: noDemo, label: label,
                    open: open, close: close, view: libView, search: search, muscle: muscle, more: more,
                    openLibrary: openLibrary, closeLibrary: closeLibrary, muscles: muscles, MUSCLES: MUS_HE, clipDelete: clipDelete, clipsPublish: clipsPublish, clipsUnpublish: clipsUnpublish, clipForce: clipForce, clipsLoad: clipsLoad, clipsSave: clipsSave, clips: clips, blocked: blocked, clipsPurge: clipsPurge, clipsAdd: clipsAdd, libFig: libFig, figure: function (g) { if (FIGS[g]) FIG_DEF = g; return FIG_DEF; },
                    PATTERNS: P, _vframe: function (s, t, v) { return vframe(s, t, v); }, _frame: frame, _build: build, _draw: draw, _tips: function (name) { var c = classify(name); return c ? tipsOf(c, build(c, name), name) : null; }, _rest: restTimes, _near: libNear, note: noteOf,
                    /* מנוע התנועה, לבדיקות: סוג התנועה, איזה מעבר הוא המאמץ, ואיזו רגל/יד נמדדה */
                    analysis: function (name) { var c = classify(name); if (!c) return null; var s = build(c, name); if (!s || !s.an) return null;
                      return { kind: s.an[0], conc: s.conc, rows: s.an[3], ls: s.ls, as: s.as }; },
                    /* עד 31.12.2026 המפתח הזה נקרא view, כמו מסך הספרייה שלמעלה — והשני דרס את
                       הראשון: מסך "ספריית הדמיות" של המאמן הציג את המילה false מאז 12.12.2026 */
                    angle: view, VIEWS: VIEWS, views: function (name) { var c = classify(name); return c ? viewsOf(build(c, name)) : []; }, nativeView: function (name) { var c = classify(name); if (!c) return null; var s = build(c, name); return s ? s.view0 || nativeView(s) : null; } };
})();
