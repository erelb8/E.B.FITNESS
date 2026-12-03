/* =====================================================================
   E.B FIT — מעקב יומי
   ---------------------------------------------------------------------
   יעדים מחושבים לכל מתאמן, וטבלת הזנה יומית: קלוריות, חלבון, פחמימות,
   שומן, מים, משקל, תוספים, ואימון — עם סימון "הכל הוזן".

   החישוב:
     BMR לפי Mifflin-St Jeor, מוכפל במקדם פעילות לפי ימי האימון,
     ומותאם למטרה. חלבון ושומן לפי משקל גוף, פחמימות מהיתרה.
     אלה נוסחאות מקובלות לאוכלוסייה בריאה — נקודת פתיחה, לא מרשם.

   מה שלא מחושב כאן, בכוונה: ויטמינים ומינרלים. מינון מיקרו-נוטריינטים
   הוא החלטה רפואית שתלויה בבדיקות דם ובתרופות. במקום מספר מומצא,
   המאמן מגדיר רשימת תוספים והמתאמן מסמן מה לקח.

   האחסון: מערך S.daily נפרד, שמסונכרן אל טבלת measures בשרת עם סימון
   kind='daily' ומופרד חזרה במשיכה. כך אין טבלה חדשה ואין מיגרציה,
   והרשומות היומיות לא מזהמות את טבלת המדידות ואת גרפי ההתקדמות.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['tracking'] = 'v296';

  /* ---------- חישוב היעדים ---------- */
  var ACT = [
    /* אותה טבלה כמו ב-metrics.js. החישוב כאן הוא רק גיבוי למתאמן שעוד אין לו
       יעד בתוכנית; עד דצמבר 2026 הטבלה כאן הייתה אחרת (6 אימונים = 1.9). */
    { d:0, f:1.2,   t:'יושבני, בלי אימונים' },
    { d:1, f:1.375, t:'1–3 אימונים בשבוע' },
    { d:3, f:1.55,  t:'3–5 אימונים בשבוע' },
    { d:6, f:1.725, t:'6–7 אימונים בשבוע' },
    { d:8, f:1.9,   t:'אימון פעמיים ביום' }
  ];
  function actFor(days) {
    var pick = ACT[0];
    ACT.forEach(function (a) { if (days >= a.d) pick = a; });
    return pick;
  }
  function goalKind(t) {
    if (window.EBWLog && EBWLog.goalKind) return EBWLog.goalKind(t.goal).kind;
    var s = String(t.goal || '');
    if (/מסה|מסת שריר|היפרטרופ|לעלות/.test(s)) return 'mass';
    if (/חיטוב|ירידה|לרזות|שומן|להחטיב/.test(s)) return 'cut';
    return 'keep';
  }
  var GOAL_TXT = { cut:'חיטוב וירידה', mass:'עלייה במסה', keep:'שמירה' };

  function latestWeight(t) {
    var ms = (window.S.measures || [])
      .filter(function (m) { return m.traineeId === t.id && m.weight; })
      .sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    return ms.length ? Number(ms[0].weight) : null;
  }
  function ageOf(t) {
    if (!t.birth) return null;
    var d = new Date(t.birth), n = new Date();
    var a = n.getFullYear() - d.getFullYear();
    if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--;
    return (a > 5 && a < 100) ? a : null;
  }

  var TKEYS = ['kcal','protein','carbs','fat','water'];
  function targets(t) {
    var w = latestWeight(t), h = Number(t.height) || null, a = ageOf(t);
    var missing = [];
    if (!w) missing.push('משקל');
    if (!h) missing.push('גובה');
    if (!a) missing.push('תאריך לידה');

    // ידני גובר על מחושב
    var man = t.targets || {};
    /* מה שהמתאמן רואה בדף שלו: program.targets — החישוב של metrics.js
       ועליו הדריסות של המאמן (targetsOverride). טווח ("2100-2300") מוצג
       כאן באמצע שלו. */
    var pub = (t.program || {}).targets || {};
    var ovr = (t.program || {}).targetsOverride || {};
    var pubNum = function (k) {
      var v = window.EBTargets && EBTargets.midVal ? EBTargets.midVal(pub[k]) : Number(pub[k]);
      return isFinite(v) && v > 0 ? Number(v) : null;
    };
    if (missing.length && !man.kcal && !pubNum('kcal')) return { missing: missing };

    var g = goalKind(t);
    var wk = window.EBWLog && EBWLog.weekSessions
      ? EBWLog.weekSessions(t.program, ((t.intake || {}).answers || {}).daysPerWeek) : null;
    var days = wk ? (wk.n || 3) : (Number(((t.intake || {}).answers || {}).daysPerWeek) ||
               (((t.program || {}).days || []).length) || 3);
    var act = actFor(days);

    var out = { goal: g, goalTxt: GOAL_TXT[g], act: act, weight: w, height: h, age: a, missing: [] };

    if (w && h && a) {
      // Mifflin-St Jeor. בלי מין ידוע משתמשים בממוצע בין שתי הנוסחאות,
      // שהפער ביניהן הוא 166 קק"ל — ומצוין בממשק שזו הערכה.
      var male   = 10*w + 6.25*h - 5*a + 5;
      var female = 10*w + 6.25*h - 5*a - 161;
      out.assumedSex = !t.gender;
      var bmr = t.gender === 'זכר' ? male : t.gender === 'נקבה' ? female : (male + female) / 2;
      out.bmr  = Math.round(bmr);
      out.tdee = Math.round(bmr * act.f);
      out.kcal = Math.round(out.tdee * (g === 'cut' ? 0.80 : g === 'mass' ? 1.12 : 1));
      out.protein = Math.round(w * (g === 'cut' ? 2.2 : g === 'mass' ? 1.9 : 1.6));
      /* שומן לפי משקל גוף, אבל לא פחות מ-25% מהקלוריות. בתפריט עתיר
         קלוריות החישוב לפי משקל בלבד מוריד את השומן מתחת ל-20%, וזה
         כבר לא מומלץ — משפיע על הורמונים ועל ספיגת ויטמינים מסיסי שומן. */
      out.fat     = Math.round(Math.max(w * 0.9, out.kcal * 0.25 / 9));
      out.carbs   = Math.max(0, Math.round((out.kcal - out.protein*4 - out.fat*9) / 4));
      out.water   = Math.max(2.5, Math.round(w * 35 / 100) / 10);
    }
    /* עד דצמבר 2026 הלשונית חישבה לבד, בטבלת פעילות ובמקדם חלבון משלה
       (6 אימונים = 1.9, מול 1.725 בדף המתאמן), והמאמן ראה כאן מספר אחד
       בזמן שהמתאמן ראה אחר. מעכשיו המספר שנשלח למתאמן הוא גם מה שמוצג. */
    TKEYS.forEach(function (k) {
      var v = pubNum(k);
      if (v === null) return;
      out[k] = v; out.shared = true;
      if (ovr[k] !== undefined && ovr[k] !== '' && ovr[k] !== null) out.manual = true;
    });
    if (out.shared && window.EBMetrics) {
      try {
        var mm = EBMetrics.compute(t);
        if (mm && mm.kcal) { out.bmr = mm.bmr; out.tdee = mm.tdee; out.act = mm.act || out.act; out.goal = mm.goal || out.goal; out.goalTxt = mm.goalTxt || out.goalTxt; }
      } catch (e) {}
    }
    /* יעדים ידניים מהגרסה הישנה של החלון (t.targets) נשמרו רק אצל המאמן
       ולא הגיעו למתאמן. הם עדיין גוברים כאן, ומסומנים localOnly כדי שהמאמן
       יראה שהמתאמן רואה מספר אחר. שמירה בחלון מעבירה אותם לדריסות. */
    TKEYS.forEach(function (k) {
      if (man[k] === undefined || man[k] === '') return;
      if (out.shared && Number(man[k]) !== out[k]) { out.localOnly = true; out.pubKcal = pubNum('kcal'); }
      out[k] = Number(man[k]); out.manual = true;
    });
    return out;
  }

  /* ---------- רשומות יומיות ---------- */
  function dayRow(traineeId, date) {
    return (window.S.daily || []).find(function (m) {
      return m.traineeId === traineeId && m.date === date;
    });
  }
  function ensureRow(traineeId, date) {
    var r = dayRow(traineeId, date);
    if (r) return r;
    r = { id: uid(), traineeId: traineeId, date: date,
          kcal:'', protein:'', carbs:'', fat:'', water:'', weight:'',
          supps: [], workout: false, complete: false, note: '' };
    (window.S.daily = window.S.daily || []).push(r);
    return r;
  }
  function lastDays(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(addDays(todayISO(), -i));
    return out;
  }

  /* ---------- הלשונית ---------- */
  function tab(t) {
    var T = targets(t);
    var today = todayISO();
    var row = dayRow(t.id, today);
    var suppList = (t.supplements || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);

    var h = '';

    /* --- יעדים --- */
    h += '<div class="card"><div class="row" style="margin-bottom:10px">'
      + '<h3 style="flex:1;font-size:15px">היעדים היומיים</h3>'
      + '<button class="btn sm ghost" onclick="EBTrack.editTargets(\'' + t.id + '\')">עריכה ידנית</button></div>';

    if (T.missing && T.missing.length) {
      h += '<p class="muted" style="font-size:13px;margin:0">כדי לחשב יעדים חסר: <b style="color:var(--or)">'
        + esc(T.missing.join(', ')) + '</b>. אפשר להשלים בעריכת המתאמן או במדידות, '
        + 'או להזין יעדים ידנית.</p></div>';
    } else {
      h += '<div class="grid g4">'
        + stat('קלוריות', T.kcal, 'ליום')
        + stat('חלבון', T.protein + ' ג׳', T.weight ? Math.round(T.protein / T.weight * 10) / 10 + ' ג׳ לק״ג' : '')
        + stat('פחמימות', T.carbs + ' ג׳', '')
        + stat('שומן', T.fat + ' ג׳', '')
        + '</div>'
        + '<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">'
        + pill('מים ' + T.water + ' ליטר')
        + (T.manual ? pill('יעדים ידניים', 1)
                    : pill('BMR ' + T.bmr) + pill(T.act.t) + pill(T.goalTxt))
        + '</div>';
      if (T.localOnly) {
        h += '<div style="font-size:12.5px;margin-top:10px;line-height:1.6;color:var(--cop)">'
          + 'היעדים הידניים האלה שמורים רק אצלך. בדף של המתאמן מופיע ' + (T.pubKcal ? T.pubKcal + ' קק״ל' : 'החישוב האוטומטי')
          + '. כדי שיראה את אותם מספרים: "עריכה ידנית" ושמירה.</div>';
      } else if (T.shared) {
        h += '<div class="muted" style="font-size:12px;margin-top:10px">אלה המספרים שהמתאמן רואה בדף שלו.</div>';
      }
      if (!T.manual && !T.shared) {
        h += '<div class="muted" style="font-size:12px;margin-top:10px">'
          + 'חושב לפי Mifflin-St Jeor ממשקל ' + T.weight + ' ק״ג, גובה ' + T.height + ' ס״מ וגיל ' + T.age + '. '
          + (T.assumedSex ? 'המין לא מוגדר, אז זו הערכה ממוצעת — הפרש של כ-166 קק״ל בין גבר לאישה. ' : '')
          + 'נקודת פתיחה שמתכווננת לפי התוצאות בפועל, לא מרשם.</div>';
      }
      h += '</div>';
    }

    /* --- הזנה להיום --- */
    h += '<div class="card" style="margin-top:14px" data-auto="trackday:' + t.id + '">'
      + '<div class="row" style="margin-bottom:10px"><h3 style="flex:1;font-size:15px">היום · ' + fmtFull(today) + '</h3>'
      + (row && row.complete ? '<span class="pill ok">הוזן במלואו</span>' : '') + '</div>'
      + '<div class="grid g4">'
      + fld2('קלוריות', 'dk', row && row.kcal, T.kcal)
      + fld2('חלבון (ג׳)', 'dp', row && row.protein, T.protein)
      + fld2('פחמימות (ג׳)', 'dc', row && row.carbs, T.carbs)
      + fld2('שומן (ג׳)', 'df', row && row.fat, T.fat)
      + '</div><div class="grid g3" style="margin-top:10px">'
      + fld2('מים (ליטר)', 'dw', row && row.water, T.water)
      + fld2('משקל (ק״ג)', 'dwt', row && row.weight, '')
      + '<div><label class="f">אימון</label>'
      + '<select class="f" id="tr_dworkout"><option value="">לא בוצע</option>'
      + '<option value="1"' + (row && row.workout ? ' selected' : '') + '>בוצע</option></select></div>'
      + '</div>';

    if (suppList.length) {
      h += '<div class="sep"></div><label class="f">תוספים</label><div class="row" style="margin-top:6px;flex-wrap:wrap">'
        + suppList.map(function (s, i) {
            var on = row && (row.supps || []).indexOf(s) > -1;
            return '<label style="font-size:13.5px;display:flex;align-items:center;gap:6px">'
              + '<input type="checkbox" class="tr_supp" data-s="' + esc(s) + '"' + (on ? ' checked' : '') + '>' + esc(s) + '</label>';
          }).join('') + '</div>';
    } else {
      h += '<div class="sep"></div><div class="muted" style="font-size:12.5px">'
        + 'לא הוגדרו תוספים ל' + esc(t.name) + '. '
        + '<button class="btn sm ghost" onclick="EBTrack.editSupps(\'' + t.id + '\')">הגדרת רשימה</button></div>';
    }

    h += '<div class="row" style="margin-top:12px">'
      + '<span class="muted" style="font-size:12px">נשמר אוטומטית</span>'
      + '<label style="font-size:13.5px;display:flex;align-items:center;gap:7px;margin-inline-start:8px">'
      + '<input type="checkbox" id="tr_complete"' + (row && row.complete ? ' checked' : '') + '> הכול הוזן להיום</label>'
      + '<div style="flex:1"></div>'
      + (suppList.length ? '<button class="btn sm ghost" onclick="EBTrack.editSupps(\'' + t.id + '\')">עריכת תוספים</button>' : '')
      + '</div></div>';

    /* --- שבעת הימים האחרונים --- */
    var days = lastDays(7), rows = days.map(function (d) { return dayRow(t.id, d); });
    var filled = rows.filter(Boolean);
    h += '<div class="card" style="margin-top:14px"><h3 style="font-size:15px;margin-bottom:10px">שבעת הימים האחרונים</h3>';

    if (!filled.length) {
      h += '<div class="muted" style="font-size:13px">עוד לא הוזנו נתונים.</div>';
    } else {
      h += '<div style="overflow-x:auto"><table><thead><tr>'
        + '<th>תאריך</th><th>קק״ל</th><th>חלבון</th><th>פחמ׳</th><th>שומן</th><th>מים</th><th>משקל</th><th>אימון</th><th>הוזן</th>'
        + '</tr></thead><tbody>';
      days.forEach(function (d, i) {
        var r = rows[i];
        h += '<tr>'
          + '<td>' + fmtDate(d) + '</td>'
          + cell(r && r.kcal, T.kcal) + cell(r && r.protein, T.protein)
          + cell(r && r.carbs, T.carbs) + cell(r && r.fat, T.fat)
          + cell(r && r.water, T.water) + '<td>' + (r && r.weight ? esc(r.weight) : '—') + '</td>'
          + '<td>' + (r && r.workout ? '✓' : '—') + '</td>'
          + '<td>' + (r && r.complete ? '<span style="color:var(--ok)">✓</span>' : '—') + '</td>'
          + '</tr>';
      });
      h += '</tbody></table></div>';

      var avg = function (k) {
        var v = filled.map(function (r) { return Number(r[k]); }).filter(function (n) { return n > 0; });
        return v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : null;
      };
      var ak = avg('kcal'), ap = avg('protein');
      h += '<div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">'
        + pill('ימים שהוזנו ' + filled.length + '/7')
        + pill('אימונים ' + filled.filter(function (r) { return r.workout; }).length)
        + (ak ? pill('ממוצע קק״ל ' + ak + (T.kcal ? ' (יעד ' + T.kcal + ')' : '')) : '')
        + (ap ? pill('ממוצע חלבון ' + ap + ' ג׳' + (T.protein ? ' (יעד ' + T.protein + ')' : '')) : '')
        + '</div>';
    }
    h += '</div>';
    return h;
  }

  function fld2(label, id, val, ph) {
    return '<div><label class="f">' + label + '</label>'
      + '<input class="f" id="tr_' + id + '" type="number" step="any" value="' + esc(val == null ? '' : val)
      + '" placeholder="' + esc(ph || '') + '"></div>';
  }
  function cell(v, target) {
    if (!v) return '<td class="muted">—</td>';
    var n = Number(v), col = '';
    if (target) {
      var d = Math.abs(n - target) / target;
      col = d <= 0.10 ? 'color:var(--ok)' : d >= 0.25 ? 'color:var(--warn)' : '';
    }
    return '<td style="' + col + '">' + esc(v) + '</td>';
  }
  function pill(txt, warn) {
    return '<span style="font-size:12px;padding:4px 10px;border-radius:20px;background:'
      + (warn ? 'rgba(184,144,31,.12)' : 'var(--or-soft)') + ';color:'
      + (warn ? 'var(--warn)' : 'var(--or)') + '">' + esc(txt) + '</span>';
  }

  /* ---------- פעולות ---------- */
  /* נשמר אוטומטית מתוך השדות (data-auto), ולכן בלי render ובלי הודעה —
     אחרת השדה שמקלידים בו היה נבנה מחדש באמצע ההקלדה. */
  function saveDay(id) {
    var t = tById(id); if (!t) return;
    if (!document.getElementById('tr_dk')) return;
    var r = ensureRow(id, todayISO());
    var g = function (x) { var e = document.getElementById('tr_' + x); return e ? e.value.trim() : ''; };

    r.kcal = g('dk'); r.protein = g('dp'); r.carbs = g('dc'); r.fat = g('df');
    r.water = g('dw'); r.weight = g('dwt');
    r.workout = document.getElementById('tr_dworkout') ? document.getElementById('tr_dworkout').value === '1' : false;
    r.supps = [].slice.call(document.querySelectorAll('.tr_supp:checked')).map(function (c) { return c.dataset.s; });
    var c = document.getElementById('tr_complete');
    r.complete = c ? c.checked : false;

    save();
  }
  (window.AUTO_INLINE = window.AUTO_INLINE || {}).trackday = saveDay;

  function editSupps(id) {
    var t = tById(id); if (!t) return;
    openModal('<div class="mh"><h3>תוספים ל' + esc(t.name) + '</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">'
      + '<p class="muted" style="font-size:13px;margin:0 0 10px">רשימה מופרדת בפסיקים. היא תופיע כתיבות סימון בהזנה היומית.</p>'
      + '<input class="f" id="sp_list" value="' + esc(t.supplements || '') + '" '
      + 'placeholder="אבקת חלבון, קריאטין, ויטמין D, אומגה 3, מגנזיום">'
      + '<div class="muted" style="font-size:12px;margin-top:10px">'
      + 'המערכת לא קובעת מינונים — מינון ויטמינים ומינרלים תלוי בבדיקות דם ובתרופות, '
      + 'וזו החלטה של רופא או דיאטן.</div>'
      + '</div><div class="mf"><button class="btn" onclick="closeModal()">סגירה</button>'
      + '<span class="muted" style="font-size:12px;align-self:center">נשמר אוטומטית</span></div>');
    autoModal(function () { saveSupps(id, true); });
  }
  function saveSupps(id, silent) {
    var t = tById(id); if (!t) return;
    t.supplements = gv('sp_list');
    save();
    if (silent) return;
    closeModal(); render(); toast('רשימת התוספים נשמרה');
  }

  function editTargets(id) {
    var t = tById(id); if (!t) return;
    var T = targets(t), m = {};
    var ov0 = (t.program || {}).targetsOverride || {};
    TKEYS.forEach(function (k) {
      var v = (t.targets || {})[k];
      if (v === undefined || v === '') v = isFinite(Number(ov0[k])) && ov0[k] !== null && ov0[k] !== '' ? ov0[k] : '';
      if (v !== '' && v !== undefined) m[k] = v;
    });
    openModal('<div class="mh"><h3>יעדים ידניים</h3><button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">'
      + '<p class="muted" style="font-size:13px;margin:0 0 12px">שדה שתמלא גובר על החישוב, וזה גם מה שהמתאמן יראה בדף שלו. שדה ריק ימשיך להיות מחושב אוטומטית.</p>'
      + '<div class="grid g2">'
      + fld('קלוריות', 'mt_kcal', 'number', m.kcal) + fld('חלבון (ג׳)', 'mt_protein', 'number', m.protein)
      + fld('פחמימות (ג׳)', 'mt_carbs', 'number', m.carbs) + fld('שומן (ג׳)', 'mt_fat', 'number', m.fat)
      + fld('מים (ליטר)', 'mt_water', 'number', m.water)
      + '</div>'
      + (T.missing && T.missing.length ? '' :
         '<div class="muted" style="font-size:12px;margin-top:10px">המחושב כרגע: '
         + T.kcal + ' קק״ל · ' + T.protein + ' ג׳ חלבון · ' + T.carbs + ' ג׳ פחמימות · ' + T.fat + ' ג׳ שומן</div>')
      + '</div><div class="mf"><button class="btn" onclick="closeModal()">סגירה</button>'
      + '<button class="btn ghost" onclick="EBTrack.clearTargets(\'' + id + '\')">חזרה לחישוב</button></div>');
    autoModal(function () { saveTargets(id, true); });
  }
  function saveTargets(id, silent) {
    var t = tById(id); if (!t) return;
    /* נשמר בדריסות של התוכנית (program.targetsOverride), אותו מקום שבו שומר
       כרטיס היעדים בלשונית התוכנית, כדי שהמתאמן יראה את אותם מספרים.
       דריסה שהיא טווח נשארת כמו שהיא כשהשדה כאן ריק. */
    var p = t.program || (t.program = { days: [] });
    var ov = Object.assign({}, p.targetsOverride || {});
    TKEYS.forEach(function (k) {
      var v = Number(gv('mt_' + k));
      if (isFinite(v) && v > 0) ov[k] = v;
      else if (ov[k] === null || ov[k] === '' || isFinite(Number(ov[k]))) delete ov[k];
    });
    if (Object.keys(ov).length) p.targetsOverride = ov; else delete p.targetsOverride;
    delete t.targets;
    save();
    if (silent) return;
    closeModal(); render(); toast('היעדים נשמרו');
  }
  function clearTargets(id) {
    var t = tById(id); if (!t) return;
    /* בלי זה שמירה ממתינה הייתה כותבת את היעדים הידניים מחדש בסגירה. */
    if (typeof cancelAuto === 'function') cancelAuto();
    delete t.targets;
    var po = (t.program || {}).targetsOverride;
    if (po) { TKEYS.forEach(function (k) { delete po[k]; }); if (!Object.keys(po).length) delete t.program.targetsOverride; }
    save(); closeModal(); render(); toast('חזרה לחישוב אוטומטי');
  }

  window.EBTrack = { tab: tab, targets: targets, saveDay: saveDay,
                     editSupps: editSupps, saveSupps: saveSupps,
                     editTargets: editTargets, saveTargets: saveTargets, clearTargets: clearTargets };
})();
