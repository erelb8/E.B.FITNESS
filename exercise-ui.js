/* =====================================================================
   E.B FIT — בחירה מספריית התרגילים
   ---------------------------------------------------------------------
   נפתח מתוך יום אימון מסוים, ולכן ההוספה נכנסת בדיוק לאן שצריך בלי
   לבחור יום פעם נוספת. הסטים והחזרות שמגיעים עם התרגיל הם נקודת
   פתיחה — הם נכנסים לטבלה ואפשר לערוך אותם שם כרגיל.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['exUi'] = 'v317';

  var Q = '', MUS = 'all', EQ = 'all', PLACE = 'all', FOR = null, DAY = 0, TARGET = null;

  /* לאן נכנס תרגיל חדש. ברירת המחדל היא הסוף, כי כך זה עבד עד
     היום; הבחירה נשמרת כל עוד הספרייה פתוחה, כדי שמי שבונה חימום
     שלם לא יצטרך לבחור 'בהתחלה' מחדש בכל תרגיל. */
  var POS = 'end';

  /* "⭐ שלי": התרגילים שכבר יושבים בתוכניות של המתאמנים, מהנפוץ לנדיר.
     מתוך 855 תרגילים המאמן עובד בפועל עם כמה עשרות, ואותם הוא מחפש
     רוב הזמן. נספר בפתיחת הספרייה — לא נשמר בשום מקום. */
  var USED = {};
  function countUsed() {
    USED = {};
    var list = (typeof S !== 'undefined' && S && S.trainees) || [];
    list.forEach(function (t) {
      (((t || {}).program || {}).days || []).forEach(function (d) {
        ((d || {}).exercises || []).forEach(function (e) {
          var n = String((e || {}).name || '').trim();
          if (n) USED[n] = (USED[n] || 0) + 1;
        });
      });
    });
  }

  /* הספרייה משמשת שני מקומות: יום בתוכנית השמורה, ויום בטיוטה של
     הבונה שעוד לא הוחלה. TARGET מפריד ביניהם — בלעדיו ההוספה מהבונה
     הייתה נכתבת ישר לתוכנית ועוקפת את "החלפה או הוספה". */
  function currentDay() {
    if (TARGET) return TARGET.day();
    var t = tById(FOR);
    return (((t || {}).program || {}).days || [])[DAY];
  }

  function chip(txt, on, attr) {
    return '<button class="btn sm ' + (on ? '' : 'ghost') + '" ' + attr + '>' + esc(txt) + '</button>';
  }
  /* רשימה נפתחת לסינון. אותו מידע כמו צ׳יפים, בשורה אחת במקום בחמש. */
  function pick2(key, label, opts, cur) {
    return '<select data-' + key + ' aria-label="' + esc(label) + '" '
      + 'style="flex:1;min-width:0;background:var(--ink);border:1px solid var(--line);'
      + 'border-radius:8px;padding:7px 8px;font:inherit;font-size:13px;color:var(--tx)">'
      + opts.map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>'
            + esc(o[1]) + '</option>';
        }).join('') + '</select>';
  }

  function open(traineeId, dayIndex, target) {
    FOR = traineeId; DAY = dayIndex; TARGET = target || null;
    Q = ''; MUS = 'all'; EQ = 'all'; POS = 'end'; LIMIT = 60;
    countUsed();
    /* אם ליום נקבע מקום אימון, הספרייה נפתחת מסוננת אליו — ביום
       במכון אגרוף לא מציעים פרפר במכונה. אפשר לבטל בלחיצה. */
    var d0 = currentDay();
    PLACE = (d0 && d0.place) ? d0.place : 'all';
    paint();
  }

  /* החלון בנוי משני חלקים: ראש קבוע (כותרת ושדה חיפוש) ורשימה שמתעדכנת.
     עד ספטמבר 2026 כל אות בחיפוש בנתה מחדש את כל החלון — כולל שדה החיפוש עצמו
     ו-447 כרטיסים. בטלפון זה היה איטי, ובאייפון המקלדת נסגרה אחרי כל
     אות כי השדה שבו הקלידו הוחלף. עכשיו מתעדכנת רק הרשימה, 60 בכל פעם. */
  var LIMIT = 60, QT = null;
  function paint() {
    var t = tById(FOR); if (!t && !TARGET) return;
    var day = currentDay();
    if (!day) return;
    var h = '<div class="mh"><h3>ספריית התרגילים</h3>'
      + '<button class="iconbtn" onclick="EBExUI.close()">✕</button></div><div class="mb">'
      + '<div class="muted" style="font-size:12.5px;margin-bottom:10px">'
      + 'מוסיף אל <b style="color:var(--tx)">' + esc(day.name || ('יום ' + (DAY + 1))) + '</b>'
      + '</div>'
      + '<div class="search" style="margin-bottom:10px"><span>⌕</span>'
      + '<input id="ex_q" placeholder="חיפוש: שם, שריר או ציוד — למשל חזה משקולות" value="' + esc(Q) + '" '
      + 'oninput="EBExUI.search(this.value)" autocomplete="off"></div>'
      + '<div id="ex_list">' + listHTML() + '</div>'
      + '</div><div class="mf">'
      + '<button class="btn" onclick="EBExUI.close()">'
      + (TARGET ? 'חזרה לטיוטה' : 'סגירה') + '</button></div>';
    openModal(h, true);
    var el = document.getElementById('ex_q');
    if (el && Q) { el.focus(); el.setSelectionRange(Q.length, Q.length); }
  }
  function inp(label, key, id, val, w) {
    return '<label style="display:flex;flex-direction:column;gap:3px">'
      + '<span class="muted" style="font-size:10px">' + label + '</span>'
      + '<input data-' + key + '="' + esc(id) + '" value="' + esc(val) + '" '
      + 'style="width:' + w + 'px;background:var(--ink);border:1px solid var(--line);'
      + 'border-radius:7px;padding:6px;font-size:13px;text-align:center"></label>';
  }
  function tagx(txt) {
    if (!txt) return '';
    return '<span class="pill" style="font-size:11px">' + esc(txt) + '</span>';
  }
  function paintList() {
    var box = document.getElementById('ex_list');
    if (!box) { paint(); return; }
    box.innerHTML = listHTML();
  }
  function listHTML() {
    var day = currentDay();
    if (!day) return '';
    var have = (day.exercises || []).map(function (e) { return String(e.name || '').trim(); });
    var mineOn = MUS === 'mine';
    var items = EBEx.search(Q, mineOn ? 'all' : MUS, EQ, PLACE);
    if (mineOn) {
      items = items.filter(function (x) { return USED[x.n]; });
      /* בלי חיפוש — מהנפוץ לנדיר; עם חיפוש נשאר סדר ההתאמה */
      if (!String(Q).trim()) {
        items = items.map(function (x, i) { return { x: x, i: i }; })
          .sort(function (a, b) { return (USED[b.x.n] - USED[a.x.n]) || (a.i - b.i); })
          .map(function (o) { return o.x; });
      }
    }
    /* הספירות על הצ׳יפים נספרות מתוך מה שאפשרי במקום שנבחר. אחרת
       "מכונה 41" מופיע ביום בבית ומוביל למסך ריק. */
    var pool = PLACE === 'all' ? EBEx.ALL
      : EBEx.ALL.filter(function (x) { return EBEx.fitsPlace(x, PLACE); });
    var byM = {}, byE = {};
    pool.forEach(function (x) { (byM[x.m] = byM[x.m] || []).push(x); (byE[x.e] = byE[x.e] || []).push(x); });

    /* ---------- הסינון ----------
       שלוש שורות צ׳יפים (מקום, שריר, ציוד) תפסו בטלפון מסך שלם, והחלון
       נפתח בלי שרואים בו אפילו תרגיל אחד. עכשיו: שתי רשימות נפתחות
       למקום ולציוד, שורה אחת נגללת לשרירים, והרשימה מתחילה מיד. */
    var h = '<div class="row" style="gap:6px;flex-wrap:nowrap;margin-bottom:8px">'
      + pick2('exp', 'מקום', [['all', 'כל המקומות']].concat(EBEx.PLACES.map(function (p) {
          return [p.k, p.i + ' ' + p.n]; })), PLACE)
      + pick2('exe', 'ציוד', [['all', 'כל הציוד']].concat(Object.keys(EBEx.EQUIP)
          .filter(function (k) { return byE[k]; })
          .map(function (k) { return [k, EBEx.EQUIP[k] + ' (' + byE[k].length + ')']; })), EQ)
      + '</div>';

    h += '<div style="display:flex;gap:5px;overflow-x:auto;margin-bottom:9px;padding-bottom:4px;-webkit-overflow-scrolling:touch">'
      + chip('הכול', MUS === 'all', 'data-exm="all" style="flex:none"');
    var nMine = pool.filter(function (x) { return USED[x.n]; }).length;
    if (nMine) h += chip('⭐ שלי ' + nMine, mineOn, 'data-exm="mine" style="flex:none"');
    Object.keys(EBEx.MUSCLES).forEach(function (k) {
      if (!byM[k]) return;
      h += chip(EBEx.MUSCLES[k] + ' ' + byM[k].length, MUS === k, 'data-exm="' + k + '" style="flex:none"');
    });
    h += '</div>';

    h += '<div class="row" style="gap:6px;align-items:center;margin-bottom:10px">'
      + '<span class="muted" style="font-size:12.5px;flex:1">' + (items.length === 1 ? 'תרגיל אחד' : items.length + ' תרגילים') + '</span>'
      + '<span class="muted" style="font-size:11.5px">הוספה</span>'
      + chip('בסוף', POS === 'end', 'data-expos="end"')
      + chip('בהתחלה', POS === 'start', 'data-expos="start"')
      + '</div>';

    if (!items.length) h += '<div class="empty">לא נמצא תרגיל מתאים.</div>';

    var all = items;
    items = all.slice(0, LIMIT);
    items.forEach(function (x) {
      var added = have.indexOf(x.n) > -1;
      h += '<div class="card" style="margin-bottom:8px;padding:11px 12px" data-exid="' + x.id + '">'
        + '<div class="row" style="align-items:flex-start;gap:9px">'
        + '<div style="flex:1;min-width:0">'
        + '<div style="font-family:Heebo;font-weight:700;font-size:14.5px;line-height:1.3">'
        + esc(x.n) + '</div>'
        + '<div class="row" style="gap:5px;margin-top:6px;flex-wrap:wrap">'
        + tagx(EBEx.MUSCLES[x.m]) + tagx(EBEx.EQUIP[x.e])
        + '<span class="pill" style="color:var(--or)">' + esc(x.s) + '×' + esc(x.r) + '</span>'
        + (USED[x.n] ? '<span class="pill" style="font-size:11px;color:var(--cop)" title="כמה פעמים התרגיל מופיע בתוכניות">⭐ ' + USED[x.n] + '</span>' : '')
        + '</div>'
        + (x.note ? '<div style="font-size:11.5px;color:var(--amber);margin-top:6px;line-height:1.5">'
                    + esc(x.note) + '</div>' : '')
        + '</div>'
        /* לראות את התנועה לפני שמוסיפים — בלי לצאת מהספרייה. ▶ הסרטון של
           המאמן, ו-🎥 העלאה לתרגיל שעוד אין לו */
        + (window.EBVideo && EBVideo.has
            ? (EBVideo.has(x.n)
              ? '<button class="iconbtn" data-exvid="' + x.id + '" title="הסרטון שלי" aria-label="הסרטון שלי" style="flex:none;color:var(--ok);border-color:var(--ok)">▶</button>'
              : '<button class="iconbtn" data-exup="' + x.id + '" title="העלאת סרטון לתרגיל" aria-label="העלאת סרטון לתרגיל" style="flex:none;opacity:.6">🎥</button>') : '')
        + (window.EBAnim && EBAnim.has(x.n)
            ? '<button class="iconbtn" data-exanim="' + x.id + '" title="הדמיה של התרגיל" aria-label="הדמיה של התרגיל" style="flex:none">🎬</button>' : '')
        + '</div>'
        /* השדות מגיעים מלאים בברירת המחדל של התרגיל. מי שרוצה
           להוסיף מהר לוחץ ומתעלם מהם; מי שרוצה לדייק — עורך כאן
           ולא בטבלה אחר כך. */
        + '<div class="row" style="gap:6px;margin-top:10px;align-items:center">'
        + inp('סטים',  'exs', x.id, x.s, 52)
        + inp('חזרות', 'exr', x.id, x.r, 76)
        + inp('משקל',  'exw', x.id, '',  62)
        + '<div style="flex:1"></div>'
        + '<button class="btn sm ' + (added ? 'ghost' : '') + '" data-exadd="' + x.id + '"'
        + (added ? ' disabled' : '') + ' style="flex:none">'
        + (added ? 'כבר ביום' : 'הוספה') + '</button>'
        + '</div></div>';
    });

    if (all.length > LIMIT) {
      h += '<button class="btn ghost" data-exmore style="width:100%;margin-top:4px">הצג עוד '
        + Math.min(60, all.length - LIMIT) + ' (מתוך ' + all.length + ')</button>';
    }
    return h;
  }
  function close() {
    var back = TARGET && TARGET.back;
    TARGET = null;
    if (back) back(); else closeModal();
  }

  function search(v) {
    Q = v; LIMIT = 60;
    clearTimeout(QT);
    QT = setTimeout(paintList, 120);     // לא על כל אות — כשעוצרים רגע
  }
  function setPlace(k) { PLACE = k; LIMIT = 60; paintList(); }
  function setMuscle(k) { MUS = k; LIMIT = 60; paintList(); }
  function setEquip(k) { EQ = k; LIMIT = 60; paintList(); }
  function setPos(k) { POS = (k === 'start' ? 'start' : 'end'); paintList(); }
  function more() { LIMIT += 60; paintList(); }

  function add(exId) {
    var x = EBEx.byId(exId);
    var day = currentDay();
    if (!x || !day) return;
    day.exercises = day.exercises || [];
    if (day.exercises.some(function (e) { return String(e.name || '').trim() === x.n; })) return;

    var g = function (key, dflt) {
      var el = document.querySelector('[data-' + key + '="' + exId + '"]');
      var v = el ? String(el.value).trim() : '';
      return v || dflt;
    };
    var row = {
      name: x.n,
      sets:   g('exs', x.s),
      reps:   g('exr', x.r),
      weight: g('exw', ''),
      rest:   '',
      note:   x.note || ''
    };
    if (POS === 'start') day.exercises.unshift(row); else day.exercises.push(row);
    if (TARGET) TARGET.after();
    else {
      save();
      /* כמו כל עריכה בתוכנית: מעדכן את בסיס העורך. בלי זה הוספה
         מהספרייה נראתה לסנכרון כעריכה שלא נשמרה, ומשיכה הבאה הייתה
         דורסת שינוי שהמתאמן עשה מהדף שלו. */
      if (typeof updateProgramDock === 'function') updateProgramDock(FOR);
      render();
    }

    /* מעדכנים כרטיס אחד ולא מציירים מחדש — ציור מלא מחזיר את הגלילה
       לראש הרשימה, ואחרי התרגיל השלושים זה מרגיז. */
    var card = document.querySelector('[data-exid="' + exId + '"]');
    var btn = card && card.querySelector('[data-exadd]');
    if (btn) { btn.textContent = 'כבר ביום'; btn.classList.add('ghost'); btn.disabled = true; }
    toast(x.n + (POS === 'start' ? ' נוסף בהתחלה' : ' נוסף'));
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-exmore]')) { more(); return; }
    var an = e.target.closest('[data-exanim]');
    if (an) {
      var ax = EBEx.byId(an.dataset.exanim);
      if (ax && window.EBAnim) EBAnim.open(ax.n, { note: ax.note });
      return;
    }
    var vv = e.target.closest('[data-exvid]'), vu = e.target.closest('[data-exup]');
    if (vv || vu) {
      var vx = EBEx.byId(vv ? vv.dataset.exvid : vu.dataset.exup);
      if (vx && vv) EBVideo.play(vx.n);
      /* אחרי ההעלאה הכרטיס מתחלף ל-▶ במקום, והרשימה נשארת איפה שהייתה */
      if (vx && vu) EBVideo.setGeneral(vx.n).then(function () {
        if (EBVideo.has(vx.n) && vu.isConnected) { vu.outerHTML = '<button class="iconbtn" data-exvid="' + vx.id + '" title="הסרטון שלי" aria-label="הסרטון שלי" style="flex:none;color:var(--ok);border-color:var(--ok)">▶</button>'; }
      });
      return;
    }
    var a = e.target.closest('[data-exadd]');
    if (a) { add(a.dataset.exadd); return; }
    var m = e.target.closest('[data-exm]');
    if (m) { setMuscle(m.dataset.exm); return; }
    var pz = e.target.closest('[data-expos]');
    if (pz) { setPos(pz.dataset.expos); return; }
  });

  /* המקום והציוד הם רשימות נפתחות, ולכן change ולא click */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'SELECT') return;
    if (t.hasAttribute('data-exp')) { setPlace(t.value); return; }
    if (t.hasAttribute('data-exe')) { setEquip(t.value); return; }
  });

  /* ══════════ השלמה למספר תרגילים אחיד ══════════
     היום מזוהה לפי מה שכבר בו ולפי שמו, וההשלמה נלקחת מאותן קבוצות
     שריר. יום דחיפה לא יקבל פתאום כפיפת מרפקים.

     רק מוסיפים ולעולם לא מוחקים: יום עם אחד-עשר תרגילים הוא בחירה
     של המאמן, ולא משהו שכלי אוטומטי אמור לקצץ. */

  var NAME_HINTS = [
    [/דחיפ|חזה|כתפ|טרייספס|יד אחורית/, ['chest','shoulders','triceps']],
    [/משיכ|גב|ביספס|יד קדמית/,          ['back','biceps']],
    [/רגל|רגליים|תחתון|סקוואט|דדליפט/,   ['quads','hams','glutes','calves']],
    [/עליון/,                            ['chest','back','shoulders','triceps','biceps']],
    [/בטן|ליבה|core/i,                   ['core']],
    [/אירובי|ריצה|קרדיו/,                ['cardio']],
    [/גמישות|מתיח/,                      ['flex']],
    [/ניידות|מוביל/,                     ['mob']],
    [/גוף מלא|פונקציונ/,                 ['full','core']]
  ];

  /* גם מה שכבר ביום וגם הרמז שבשמו. יום "דחיפה" שיש בו רק לחיצת חזה
     אמור לקבל גם כתפיים ויד אחורית — לא עוד שבעה תרגילי חזה. */
  function dayMuscles(day) {
    var have = {}, order = [];
    (day.exercises || []).forEach(function (e) {
      var x = EBEx.byName(e.name);
      if (x && !have[x.m]) { have[x.m] = 1; order.push(x.m); }
    });

    var nm = String(day.name || '');
    for (var i = 0; i < NAME_HINTS.length; i++) {
      if (NAME_HINTS[i][0].test(nm)) {
        NAME_HINTS[i][1].forEach(function (m) { if (!have[m]) { have[m] = 1; order.push(m); } });
        break;
      }
    }
    if (order.length) return order;
    return ['chest','back','quads','shoulders','core'];   // יום בלי שם ובלי תרגילים
  }

  function fillDay(t, day, n) {
    day.exercises = day.exercises || [];
    var missing = n - day.exercises.length;
    if (missing <= 0) return 0;

    var taken = {};
    day.exercises.forEach(function (e) { taken[String(e.name || '').trim()] = 1; });
    /* גם מה שכבר קיים בימים אחרים נדחה לסוף, כדי שהתוכנית לא תחזור
       על עצמה בכל יום. */
    var elsewhere = {};
    (((t.program || {}).days) || []).forEach(function (d) {
      if (d === day) return;
      (d.exercises || []).forEach(function (e) { elsewhere[String(e.name || '').trim()] = 1; });
    });

    var muscles = dayMuscles(day);
    /* סבב בין השרירים ולא מיצוי אחד אחרי השני: אחרת יום דחיפה מקבל
       תשעה תרגילי חזה רק כי chest ראשון ברשימה. */
    var byM = {}, maxLen = 0;
    muscles.forEach(function (m) {
      byM[m] = EBEx.ALL.filter(function (x) { return x.m === m && !taken[x.n]; });
      if (byM[m].length > maxLen) maxLen = byM[m].length;
    });
    var pool = [];
    for (var r = 0; r < maxLen; r++) {
      muscles.forEach(function (m) { if (byM[m][r]) pool.push(byM[m][r]); });
    }
    /* עדיפות למה שלא מופיע במקום אחר, ואחר כך גיוון בציוד */
    var usedEquip = {};
    day.exercises.forEach(function (e) {
      var x = EBEx.byName(e.name);
      if (x) usedEquip[x.e] = (usedEquip[x.e] || 0) + 1;
    });
    pool.sort(function (a, b) {
      var ea = elsewhere[a.n] ? 1 : 0, eb = elsewhere[b.n] ? 1 : 0;
      if (ea !== eb) return ea - eb;
      return (usedEquip[a.e] || 0) - (usedEquip[b.e] || 0);
    });

    var added = 0;
    for (var i = 0; i < pool.length && added < missing; i++) {
      var x = pool[i];
      if (taken[x.n]) continue;
      taken[x.n] = 1;
      usedEquip[x.e] = (usedEquip[x.e] || 0) + 1;
      day.exercises.push({ name: x.n, sets: x.s, reps: x.r,
                           weight: '', rest: '', note: x.note || '' });
      added++;
    }
    return added;
  }

  function fillTrainee(tid, n) {
    var t = tById(tid); if (!t) return 0;
    n = n || 9;
    var days = ((t.program || {}).days) || [];
    var total = 0;
    days.forEach(function (d) { total += fillDay(t, d, n); });
    if (total) { save(); render(); }
    toast(total ? (total + ' תרגילים נוספו') : 'כל הימים כבר מלאים');
    return total;
  }

  function fillAll(n) {
    n = n || 9;
    var list = (window.S.trainees || []).filter(function (t) { return t.status !== 'archived'; });
    if (!confirm('להשלים כל יום אימון ל-' + n + ' תרגילים אצל ' + list.length + ' מתאמנים?')) return;
    var total = 0, touched = 0;
    list.forEach(function (t) {
      var before = total;
      (((t.program || {}).days) || []).forEach(function (d) { total += fillDay(t, d, n); });
      if (total > before) touched++;
    });
    save(); render();
    toast(total ? (total + ' תרגילים נוספו אצל ' + touched + ' מתאמנים')
                : 'כל התוכניות כבר מלאות');
  }

  /* ══════════ התאמת המרשם למטרה ══════════
     אותו תרגיל נראה אחרת לפי המטרה: סקוואט לכוח הוא 5×3-5 עם שלוש
     דקות מנוחה, ולחיטוב הוא 4×10-12 עם דקה. ההבדל הוא לא קוסמטי —
     הוא מה שקובע איזו הסתגלות הגוף עושה.

     תרגילי בסיס מקבלים יותר סטים ויותר מנוחה מתרגילי בידוד, כי הם
     מגייסים יותר מסה ולכן דורשים התאוששות ארוכה יותר בין הסטים. */

  var COMPOUND = /סקוואט|דדליפט|לחיצת חזה|לחיצת כתפיים|לחיצת רגליים|מתח|חתירה|מקבילים|קלין|סנאץ|ת׳רסטר|היפ ת|לאנג|הק סקוואט|שכיבות סמיכה|מאסל|פיסטול|מכרעים|גובלט|סטפ-אפ|פולי עליון|משיכת פולי|בולגרי/;

  var RX = {
    strength: { n:'כוח',      comp:['5','3-5','180 שנ׳'],   iso:['3','6-8','90 שנ׳'] },
    mass:     { n:'מסה',      comp:['4','8-10','90 שנ׳'],   iso:['3','10-12','60 שנ׳'] },
    cut:      { n:'חיטוב',    comp:['4','10-12','60 שנ׳'],  iso:['3','12-15','45 שנ׳'] },
    endur:    { n:'סבולת',   comp:['3','15-20','45 שנ׳'],  iso:['3','15-20','30 שנ׳'] },
    base:     { n:'כושר כללי', comp:['3','10-12','75 שנ׳'],  iso:['3','12','60 שנ׳'] }
  };

  /* לא כל שורה בתוכנית היא תרגיל משקולות. מה שנמדד בזמן, במרחק, בצעדים או בסבבים — חימום,
     אירובי, מתיחות, פלאנק, נשיאות — וגם ליבה, ניידות, אגרוף, כוח מתפרץ וגלישה, נשאר עם
     המרשם שכתוב בו: "5×3-5" לא אומר עליו כלום.

     עד נובמבר 2026 נשמרו רק שורות שהשם שלהן זהה לשם בספרייה. שורה שהמאמן הקליד בעצמו
     ("חימום", "הליכה יומית", "ליבה — פלאנק צד") קיבלה מרשם של תרגיל בידוד, וכך "10 דק׳",
     "12,000 צעדים" ו-"40 שנ׳" הפכו ל-"3 × 6-8" אצל מתאמנים אמיתיים. לכן שלושה סימנים,
     וכל אחד מהם מספיק כדי להשאיר את השורה כמו שהיא:
       1. מה שכבר כתוב בה הוא זמן, מרחק או מילה ("כשל") ולא טווח חזרות;
       2. התרגיל בספרייה אינו תרגיל משקולות, או שהספרייה מודדת אותו בזמן או במרחק;
       3. השם עצמו אומר חימום, אירובי, מתיחות, ליבה וכדומה.
     בספק משאירים: שורה שנשארה עם המספרים הישנים שלה היא טעות קטנה מ"הליכה 3 × 6-8". */
  var KEEP = { core:1, cardio:1, flex:1, mob:1, box:1, power:1, surf:1 };

  /* זמן, מרחק, צעדים, סבבים. הקיצורים עם גרש עברי, גרש רגיל או בלי גרש אחרי מספר. */
  var TIMED = /שנ[׳'’]|שניות|(^|[\s\d])שנ(?![א-ת])|דק[׳'’]|דקות|דקה|(^|[\s\d])דק(?![א-ת])|שעה|שעות|מטר|מ[׳'’]|ק[״"]מ|(^|[\s\d])קמ(?![א-ת])|צעד|\d\s*עליות|סבב|סיבובים|נשימ|נשיפ/;

  /* \b של JS לא מכיר עברית, ולכן הגבול נבדק ביד: "הליכה" כן, "הליכתי" לא. */
  var SOFT_START = /^(חימום|שחרור|הרפיה|קירור|מתיחה|מתיחת|מתיחות|גמישות|ניידות|מוביליטי|אירובי|קרדיו|ליבה|בטן|מעגל|הליכה|הליכת|ריצה|ריצת|שחייה|רכיבה|אופניים|סיבובי)(?![א-ת])/;
  var SOFT_ANY = /אינטרוול|ספרינט|פלאנק|Z[1-5]|HIIT|טבטה|90-90|russian twist|(כפיפות|תרגיל|תרגילי|גלגלת) בטן|(הנפ|הרמ)(ת|ות) (רגליים|ברכיים)|(רגל|רגליים|ברך|ברכיים) בתלייה/i;

  var LIB_BY = null, LIB_SOFT = null, LIB_N = -1;
  function libIndex() {
    if (LIB_BY && LIB_N === EBEx.ALL.length) return;
    LIB_BY = {}; LIB_SOFT = []; LIB_N = EBEx.ALL.length;
    EBEx.ALL.forEach(function (x) {
      var k = String(x.n || '').trim().toLowerCase();
      LIB_BY[k] = x;
      if (k.length >= 5 && (KEEP[x.m] || TIMED.test(String(x.r || '')))) LIB_SOFT.push(k);
    });
  }
  function isLetter(c) { return !!c && /[א-תA-Za-z0-9]/.test(c); }
  function hasWord(hay, needle) {
    var i = hay.indexOf(needle);
    while (i >= 0) {
      if (!isLetter(hay.charAt(i - 1)) && !isLetter(hay.charAt(i + needle.length))) return true;
      i = hay.indexOf(needle, i + 1);
    }
    return false;
  }

  /* האם מרשם לפי מטרה לא שייך לשורה הזאת */
  function keepsRx(e) {
    libIndex();
    var nm = String((e && e.name) || '').trim(), low = nm.toLowerCase();
    var sets = String(!e || e.sets == null ? '' : e.sets), reps = String(!e || e.reps == null ? '' : e.reps);
    if (TIMED.test(sets + ' ' + reps)) return true;
    if (/[א-תA-Za-z]/.test(reps) && !/\d/.test(reps)) return true;
    var lib = LIB_BY[low];
    if (lib) return !!KEEP[lib.m] || TIMED.test(String(lib.r || ''));
    if (SOFT_START.test(nm) || SOFT_ANY.test(nm)) return true;
    for (var i = 0; i < LIB_SOFT.length; i++) if (hasWord(low, LIB_SOFT[i])) return true;
    return false;
  }

  function goalKey(t) {
    var g = String((t && t.goal) || '') + ' ' + String((t && t.goal2) || '');
    if (/סיבולת|סבולת|מרתון|טריאתלון|ריצה למרחקים/.test(g)) return 'endur';
    if (/כוח|חזק|פאוור|powerlift/i.test(g))            return 'strength';
    /* חיטוב או מסה: קודם מה שהמאמן בחר לחישוב התזונה, ואז אותו זיהוי של היעד
       הקלורי (EBWLog.goalKind). כשכתובות שתי מטרות יחד הזיהוי מחזיר keep
       (התזונה מחושבת באמצע), וכאן נשאר הכלל הוותיק שלמטה: חיטוב קודם. */
    var mg = String((t && t.macroGoal) || '');
    if (mg === 'cut' || mg === 'mass') return mg;
    var gk = window.EBWLog && EBWLog.goalKind ? EBWLog.goalKind(g).kind : 'keep';
    if (gk !== 'keep') return gk;
    if (/חיטוב|ירידה|שומן|הרזי|לרדת|דיאטה|מיצוק/.test(g)) return 'cut';
    if (/מסה|היפרטרופ|בניית שריר|לעלות|עלייה|נפח/.test(g)) return 'mass';
    return 'base';
  }

  function applyGoal(tid, silent) {
    var t = tById(tid); if (!t) return { changed: 0 };
    var key = goalKey(t), rx = RX[key];
    var changed = 0, kept = 0;

    (((t.program || {}).days) || []).forEach(function (d) {
      (d.exercises || []).forEach(function (e) {
        var nm = String(e.name || '').trim();
        if (keepsRx(e)) { kept++; return; }
        /* תרגיל שאינו בספרייה עדיין מקבל מרשם — הוא בדרך כלל תרגיל
           משקולות שהמאמן הקליד בעצמו. */
        var set = COMPOUND.test(nm) ? rx.comp : rx.iso;
        /* "8 לכל צד" נשאר "לכל צד": המרשם מחליף את המספר, לא את מה שהוא סופר. */
        var side = (String(e.reps == null ? '' : e.reps).match(/\s+((לכל|בכל)\s+(צד|רגל|יד|כיוון)|לצד|לרגל|ליד)\s*$/) || [''])[0]
                     .replace(/\s+/g, ' ').replace(/ $/, '');
        var reps = set[1] + side;
        if (e.sets !== set[0] || e.reps !== reps || e.rest !== set[2]) changed++;
        e.sets = set[0]; e.reps = reps; e.rest = set[2];
      });
    });
    if (!silent && changed) { save(); render(); }
    return { changed: changed, kept: kept, goal: rx.n, key: key };
  }

  function applyGoalAll() {
    var list = (window.S.trainees || []).filter(function (t) { return t.status !== 'archived'; });
    if (!list.length) { toast('אין מתאמנים'); return; }
    if (!confirm('להתאים סטים, חזרות ומנוחה למטרה של ' + list.length + ' מתאמנים?\n'
               + 'המספרים הקיימים יוחלפו. השינוי לא הפיך.')) return;

    var rows = list.map(function (t) {
      var r = applyGoal(t.id, true);
      r.name = t.name;
      r.raw  = String(t.goal || '').trim() || '(אין מטרה)';
      return r;
    });
    save(); render();

    var h = '<div class="mh"><h3>התאמה למטרה</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">';
    rows.forEach(function (r) {
      var rx = RX[r.key];
      h += '<div style="padding:10px 0;border-top:1px solid var(--line)">'
        + '<div class="row" style="align-items:baseline;gap:8px">'
        + '<span style="flex:1;font-size:14px;font-weight:500">' + esc(r.name) + '</span>'
        + '<span class="pill" style="color:var(--or)">' + esc(r.goal) + '</span></div>'
        + '<div class="muted" style="font-size:11.5px;margin-top:4px">'
        + esc(r.raw.slice(0, 60)) + '</div>'
        + '<div class="muted" style="font-size:11.5px;margin-top:4px">'
        + 'בסיס ' + rx.comp[0] + '×' + rx.comp[1] + ' · מנוחה ' + rx.comp[2]
        + '  · בידוד ' + rx.iso[0] + '×' + rx.iso[1] + ' · מנוחה ' + rx.iso[2]
        + '</div>'
        + '<div class="muted" style="font-size:11.5px;margin-top:3px">'
        + r.changed + ' תרגילים עודכנו'
        + (r.kept ? ' · ' + r.kept + ' נשארו כמו שהם (חימום, אירובי, ליבה, מתיחות)' : '')
        + '</div></div>';
    });
    h += '</div><div class="mf"><button class="btn ghost" onclick="closeModal()">סגירה</button></div>';
    openModal(h, true);
  }

  window.EBExUI = { open: open, close: close,
                    fillTrainee: fillTrainee, fillAll: fillAll, fillDay: fillDay,
                    applyGoal: applyGoal, applyGoalAll: applyGoalAll, goalKey: goalKey, rxKeeps: keepsRx, RX: RX, isCompound: function (n) { return COMPOUND.test(String(n || '')); }, search: search, setMuscle: setMuscle, setEquip: setEquip, setPlace: setPlace, setPos: setPos, add: add };
})();
