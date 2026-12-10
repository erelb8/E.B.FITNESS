/* =====================================================================
   BAUER POWER — חיפוש בספריות (תרגילים וארוחות)
   ---------------------------------------------------------------------
   עד דצמבר 2026 החיפוש היה indexOf על השם: "ביספס", "ישבן", "סקווט",
   "מתח רחב" ו"לחיצת חזה משקולות" החזירו אפס תוצאות, למרות שהתרגילים
   קיימים. כאן:

   1. כל מילה נבדקת בנפרד — "חזה משקולות" מוצא "לחיצת חזה במשקולות".
   2. כתיב: בלי גרש, מקף ואותיות סופיות; ואם אין התאמה מדויקת — לפי
      שלד המילה (בלי א/ו/י/ה, ת=ט, כ=ק), כך ש"סקווט" מוצא "סקוואט".
   3. כינויים: מה שהספרייה מוסיפה לכל פריט (שריר, ציוד, שם נפוץ אחר).
   4. דירוג: התאמה בשם לפני כינוי, כינוי לפני הערה, מדויק לפני שלד.

   בלי חיפוש (q ריק) הרשימה חוזרת כמו שהיא, באותו סדר.
   המודול עומד בפני עצמו — נטען גם בדף המתאמן ואינו נשען על גלובלים.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['find'] = 'v300';

  var FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  var SOUND = { 'ת': 'ט', 'כ': 'ק' };

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[֑-ׇ]/g, '')
      .replace(/[׳'`"״’‘]/g, '')
      .replace(/[\-־–—_\/.,;:()+×*]/g, ' ')
      .replace(/[ךםןףץ]/g, function (c) { return FINAL[c]; })
      .replace(/\s+/g, ' ').trim();
  }
  /* שלד של מילה אחת (אחרי norm) */
  function skel(w) {
    return w.replace(/[אויה]/g, '').replace(/[תכ]/g, function (c) { return SOUND[c]; });
  }
  function words(s) { return s ? s.split(' ') : []; }

  /* אותיות שימוש בראש מילה: "במשקולות", "לספסל", "הפוך" */
  var PREFIX = /^[בלמכש]/;

  /* שלד של מילת חיפוש מול שלדי המילים של הפריט.
     שתי אותיות — רק שוויון מלא ("צד" = "צידי", אבל "גב" אינו "גובלט").
     שלוש ומעלה — תחילת מילה. מחזיר 2 כשזו המילה הראשונה בשם, 1 אחרת. */
  function skelHit(ts, list) {
    if (ts.length < 2) return 0;
    for (var i = 0; i < list.length; i++) {
      var w = list[i].s;
      for (var k = 0; k < 2; k++) {
        if (k === 1) { if (!list[i].p || w.length < 3) break; w = w.slice(1); }   // בלי אות השימוש
        if (!w) continue;
        if (ts.length === 2 ? w === ts : w.indexOf(ts) === 0) return i === 0 ? 2 : 1;
      }
    }
    return 0;
  }

  function entry(d) {
    var name = norm(d.name), alias = norm(d.alias), note = norm(d.note);
    var nw = words(name), aw = words(alias);
    return { name: name, nw: nw, alias: alias, aw: aw, note: note,
             ns: nw.map(skelWord), as: aw.map(skelWord) };
  }
  /* שלד מילה + סימון אם היא פותחת באות שימוש ("במשקולות") — רק אז
     skelHit מנסה גם בלי האות הראשונה */
  function skelWord(w) { return { s: skel(w), p: PREFIX.test(w) }; }

  /* מילה שלמה > תחילת מילה > אמצע מילה. מילת חיפוש של אות-שתיים
     ("יד", "גב") לא נתפסת באמצע מילה — אחרת "גב" מוצא "גובה". */
  function wordHit(list, t) {
    var best = 0;
    for (var k = 0; k < list.length; k++) {
      var w = list[k];
      if (w === t || (PREFIX.test(w) && w.length > 2 && w.slice(1) === t)) return 3;
      if (w.indexOf(t) === 0) best = Math.max(best, 2);
      else if (t.length >= 3 && w.indexOf(t) > 0) best = Math.max(best, 1);
    }
    return best;
  }
  var STOP = { 'עמ': 1, 'על': 1, 'של': 1, 'את': 1, 'או': 1 };
  var NAME_PTS = [0, 9, 12, 16], ALIAS_PTS = [0, 0, 7, 13];

  /* התאמה מדויקת של מילת חיפוש אחת: בשם, בכינוי או בהערה.
     רבים שלא נמצאו כמו שהם ("מרפקים" מול "מרפק") נבדקים גם בלי הסיומת,
     ורק כתחילת מילה. */
  function exact(e, t) {
    var s = NAME_PTS[wordHit(e.nw, t)];
    if (s && e.name.indexOf(t) === 0) s += 2;
    if (!s) s = ALIAS_PTS[wordHit(e.aw, t)];
    if (!s && t.length >= 5 && /(ימ|ות)$/.test(t)) {
      /* זוגי: "ברכיים" מול "ברך", "כתפיים" מול "כתף" */
      var stem = (/יימ$/.test(t) && t.length >= 6) ? t.slice(0, -3) : t.slice(0, -2);
      if (wordHit(e.nw, stem) >= 2) s = 10;
      else if (wordHit(e.aw, stem) >= 2) s = 6;
    }
    /* אות שימוש בחיפוש עצמו: "במכונה" מול הכינוי "מכונה", "במוט" מול "מוט" —
       רק מילה שלמה */
    if (!s && t.length >= 4 && PREFIX.test(t)) {
      var bare = t.slice(1);
      if (wordHit(e.nw, bare) === 3) s = 11;
      else if (wordHit(e.aw, bare) === 3) s = 6;
    }
    if (!s && t.length >= 3 && e.note.indexOf(t) > -1) s = 2;
    return s;
  }
  /* שני שלבים: קודם רק התאמות מדויקות. אם אין אף אחת — מותר ליפול
     לשלד המילה. כך "סקוט" מחזיר רק את ספסל הסקוט, "סקווט" (שאינו
     קיים בכתיב הזה) מוצא "סקוואט", ו"משקולות" לא מביא כל "משקל". */
  function scoreOf(e, q, toks, fuzzy) {
    var total = 0;
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], s = exact(e, t);
      if (!s && fuzzy) {
        var ts = skel(t), h = skelHit(ts, e.ns);
        if (h) s = 6 + h * 2;
        else if (skelHit(ts, e.as)) s = 5;
      }
      if (!s) return 0;
      total += s;
    }
    if (toks.length > 1) {
      if (e.name.indexOf(q) === 0) total += 8;
      else if (e.name.indexOf(q) > -1) total += 5;
      else if (e.alias.indexOf(q) > -1) total += 6;
    }
    return total;
  }

  /* describe(item) → { name, alias, note }. המפתח נבנה פעם אחת לכל
     פריט, בפעם הראשונה שמחפשים — גם לפריטים שנוספו לרשימה אחר כך. */
  function make(describe) {
    var idx = (typeof Map === 'function') ? new Map() : null;
    function entryOf(x) {
      if (!idx) return entry(describe(x));
      var e = idx.get(x);
      if (!e) { e = entry(describe(x)); idx.set(x, e); }
      return e;
    }
    function pass(list, ents, q, toks, fuzzy) {
      var hits = [];
      for (var i = 0; i < list.length; i++) {
        var sc = scoreOf(ents[i], q, toks, fuzzy);
        if (sc) hits.push({ x: list[i], s: sc, i: i });
      }
      return hits;
    }
    return function (list, query) {
      var q = norm(query);
      if (!q) return list;
      var toks = words(q), ents = list.map(entryOf);
      /* מילות קישור לא מסננות: "לחיצת חזה עם מוט" = "לחיצת חזה מוט" */
      var real = toks.filter(function (t) { return !STOP[t]; });
      if (real.length) toks = real;
      var hits = pass(list, ents, q, toks, false);
      if (!hits.length) hits = pass(list, ents, q, toks, true);
      hits.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
      return hits.map(function (h) { return h.x; });
    };
  }

  /* בדיקה פשוטה לרשימות קצרות (מוצרים בודדים): כל מילות החיפוש
     נמצאות בטקסט, בלי תלות בגרש, במקף או באות סופית */
  function has(text, query) {
    var t = norm(text), toks = words(norm(query));
    for (var i = 0; i < toks.length; i++) if (t.indexOf(toks[i]) < 0) return false;
    return true;
  }

  window.EBFind = { make: make, has: has, norm: norm, skel: skel };
})();
