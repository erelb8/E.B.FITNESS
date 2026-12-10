/* =====================================================================
   E.B FIT — דפדוף בספריית הארוחות
   ---------------------------------------------------------------------
   מסך אחד שמשמש לשני דברים: המאמן מוסיף ממנו ארוחה לתפריט של מתאמן,
   וכל מתאמן יכול לעיין בכולן בקישור שלו.

   כל ארוחה נפתחת לטבלה מלאה — שורה לכל מרכיב עם משקל, קלוריות
   ומאקרו, וסיכום למטה. הטבלה סגורה כברירת מחדל: 42 טבלאות פתוחות
   בבת אחת הופכות את המסך לבלתי-קריא בטלפון.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['libraryUi'] = 'v301';

  var Q = '', TYPE = 'all', OPEN = {}, TAB = 'meals';
  /* סינון לפי קלוריות, עתיר חלבון ומיון — 849 ארוחות אי אפשר לגלול.
     LIMIT: מציירים 40 כרטיסים בכל פעם, לא את כולם. */
  var KC = '', HP = false, SORT = '', LIMIT = 40, FOR = null, QT = null;

  var r1 = function (x) { return Math.round(x * 10) / 10; };

  /* ---------- טבלת הפירוק ---------- */
  function table(m) {
    var c = EBLib.calc(m.items), t = c.total;
    var h = '<table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-top:10px">'
      + '<thead><tr>'
      + th('רכיב','right') + th('גרם') + th('קק״ל') + th('חלבון') + th('פחמ׳') + th('שומן')
      + '</tr></thead><tbody>';
    c.rows.forEach(function (r) {
      h += '<tr>'
        + td(esc(r.name),'right') + td(r.g) + td(Math.round(r.k))
        + td(r1(r.p)) + td(r1(r.c)) + td(r1(r.f))
        + '</tr>';
    });
    h += '<tr style="border-top:2px solid var(--or)">'
      + td('<b>סה״כ</b>','right') + td('<b>'+t.g+'</b>') + td('<b>'+Math.round(t.k)+'</b>')
      + td('<b>'+r1(t.p)+'</b>') + td('<b>'+r1(t.c)+'</b>') + td('<b>'+r1(t.f)+'</b>')
      + '</tr></tbody></table>';
    return h;
  }
  function th(x, align) {
    return '<th style="text-align:' + (align||'left') + ';padding:5px 4px;border-bottom:1px solid var(--line);'
      + 'font-size:11px;color:var(--mut);font-weight:500;white-space:nowrap">' + x + '</th>';
  }
  function td(x, align) {
    return '<td style="text-align:' + (align||'left') + ';padding:5px 4px;border-bottom:1px solid var(--line);'
      + 'white-space:nowrap;font-variant-numeric:tabular-nums">' + x + '</td>';
  }

  /* ---------- כרטיס ארוחה ---------- */
  function card(m, action) {
    var t = EBLib.totals(m);
    var open = !!OPEN[m.id];
    return '<div class="card" style="margin-bottom:10px" data-mid="' + esc(m.id) + '">'
      + '<div class="row" style="align-items:flex-start">'
      + '<div style="flex:1;min-width:0">'
      + '<div style="font-family:Heebo;font-weight:700;font-size:15px;line-height:1.3">' + esc(m.name) + '</div>'
      + '<div class="muted" style="font-size:12px;margin-top:3px">' + esc(EBLib.TYPES[m.type] || '') + '</div>'
      + '</div>'
      + '<div style="text-align:center;flex:none;padding-inline-start:10px">'
      + '<div style="font-family:Heebo;font-weight:900;font-size:20px;color:var(--or);line-height:1">' + Math.round(t.k) + '</div>'
      + '<div class="muted" style="font-size:10.5px">קק״ל</div></div>'
      + '</div>'
      + '<div class="row" style="gap:6px;margin-top:9px;flex-wrap:wrap">'
      + pill('חלבון ' + r1(t.p)) + pill('פחמימות ' + r1(t.c)) + pill('שומן ' + r1(t.f))
      + '</div>'
      + (EBLib.kosherOf(m) !== 'ok'
          ? '<div style="font-size:11.5px;color:var(--bad);margin-top:8px;font-weight:600">⚠ '
            + esc(EBLib.kosherLabel(EBLib.kosherOf(m))) + '</div>' : '')
      + (m.note ? '<div style="font-size:12px;color:var(--amber);margin-top:8px;line-height:1.5">' + esc(m.note) + '</div>' : '')
      + '<div class="row" style="margin-top:10px">'
      + '<button class="btn sm ghost" data-mbtn onclick="EBLibUI.toggle(\'' + m.id + '\')">'
      + (open ? 'סגירת הפירוט' : 'פירוט מלא') + '</button>'
      + (action || '') + '</div>'
      + (open ? '<div data-mtbl>' + table(m) + '</div>' : '')
      + '</div>';
  }
  function pill(txt) {
    return '<span style="font-size:11.5px;padding:3px 9px;border-radius:20px;background:var(--panel-2,#30231A);'
      + 'border:1px solid var(--line);color:var(--mut);white-space:nowrap">' + esc(txt) + '</span>';
  }

  /* ---------- מסננים ---------- */
  /* ארוחה ששייכת לחלק (תאילנדי, פירות — meal-extra.js, אצל המאמן
     בלבד) חיה רק בלשונית של החלק שלה, ולא נספרת ברגילות. */
  function inSection(m) { return !!m.section; }
  function filters() {
    var counts = {};
    EBLib.MEALS.forEach(function (m) { if (!inSection(m)) (counts[m.type] = counts[m.type] || []).push(m); });
    var btn = function (k, label, n) {
      return '<button class="btn sm ' + (TYPE === k ? '' : 'ghost') + '" '
        + 'onclick="EBLibUI.setType(\'' + k + '\')">' + esc(label)
        + (n ? ' <span style="opacity:.6">' + n + '</span>' : '') + '</button>';
    };
    var h = '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">'
      + btn('all', 'הכול', EBLib.MEALS.filter(function (m) {
          return !inSection(m) && EBLib.kosherOf(m) === 'ok'; }).length);
    ['breakfast','pre','post','lunch','snack','dinner'].forEach(function (k) {
      if (counts[k]) h += btn(k, EBLib.TYPES[k], counts[k].length);
    });
    var nk = EBLib.MEALS.filter(function (m) { return !inSection(m) && EBLib.kosherOf(m) !== 'ok'; }).length;
    if (nk) h += btn('nonkosher', 'לא כשר', nk);
    /* דיאטות בשורה נפרדת עם כותרת — הן לא עוד סוג ארוחה אלא דרך
       אכילה שלמה, והמאמן מחפש אותן כקבוצה */
    var DIET = EBLib.DIET_SECTIONS || [], dh = '';
    Object.keys(EBLib.SECTIONS || {}).forEach(function (k) {
      var n = EBLib.MEALS.filter(function (m) { return m.section === k; }).length;
      if (!n) return;
      if (DIET.indexOf(k) > -1) dh += btn('sec:' + k, EBLib.SECTIONS[k], n);
      else h += btn('sec:' + k, EBLib.SECTIONS[k], n);
    });
    h += '</div>';
    if (dh) h += '<div style="font-family:Heebo;font-weight:700;font-size:13px;color:var(--cop);margin:-2px 0 7px">דיאטות</div>'
      + '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px;padding:10px;border:1px solid var(--line);border-radius:12px">' + dh + '</div>';
    return h;
  }

  /* אוכל לא כשר לא מופיע ברשימה הרגילה — רק בקטגוריה שלו. מי שלא
     מחפש אותו לא צריך לדלג עליו, ומי שכן — יודע בדיוק לאן ללכת.
     הכללים עצמם ב-EBLib.find, משותפים עם דף המתאמן. */
  function list() {
    var sec = TYPE.indexOf('sec:') === 0 ? TYPE.slice(4) : '';
    return EBLib.find(Q, { section: sec, nonkosher: TYPE === 'nonkosher', type: TYPE,
                           kcal: KC, hp: HP, sort: SORT });
  }

  function sel(key, label, opts, cur) {
    return '<select data-' + key + ' aria-label="' + esc(label) + '" '
      + 'style="flex:1 1 128px;min-width:0;background:var(--ink);border:1px solid ' + (cur ? 'var(--or)' : 'var(--line)') + ';'
      + 'border-radius:8px;padding:7px 8px;font:inherit;font-size:13px;color:var(--tx)">'
      + opts.map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
        }).join('') + '</select>';
  }
  function refine() {
    return '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px;align-items:center">'
      + sel('libkc', 'קלוריות', [['', 'כל הקלוריות']].concat(EBLib.KCAL_LABELS), KC)
      + sel('libsort', 'מיון', EBLib.SORTS, SORT)
      + '<button class="btn sm ' + (HP ? '' : 'ghost') + '" data-libhp style="flex:none">💪 עתיר חלבון</button>'
      + '</div>';
  }

  /* ---------- מוצרים בודדים ----------
     לפעמים לא מחפשים ארוחה שלמה אלא רק כמה חלבון יש בקוטג׳. הטבלה
     היא אותו מסד שממנו מחושבות כל הארוחות, ולכן היא תמיד מסונכרנת
     איתן — אין כאן רשימה שנייה שיכולה להתיישן. */
  function products() {
    var q = Q.trim();
    var only = (TYPE === 'nonkosher');
    var names = Object.keys(EBLib.DB).filter(function (n) {
      var bad = EBLib.NONKOSHER.indexOf(n) > -1;
      if (only ? !bad : bad) return false;
      return !q || (window.EBFind ? EBFind.has(n, q) : n.indexOf(q) > -1);
    }).sort(function (a, b) { return a.localeCompare(b, 'he'); });

    var h = '<div class="muted" style="font-size:12.5px;margin-bottom:8px">'
      + names.length + ' מוצרים · הערכים ל-100 גרם</div>';

    if (!names.length) return h + '<div class="empty">לא נמצא מוצר מתאים.</div>';

    h += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px">'
      + '<thead><tr>'
      + th('מוצר','right') + th('קק״ל') + th('חלבון') + th('פחמ׳') + th('שומן')
      + '</tr></thead><tbody>';
    names.forEach(function (n) {
      var v = EBLib.DB[n];
      var bad = EBLib.NONKOSHER.indexOf(n) > -1;
      h += '<tr>'
        + td((bad ? '<span style="color:var(--bad)">⚠ </span>' : '') + esc(n), 'right')
        + td('<b>' + v[0] + '</b>') + td(r1(v[1])) + td(r1(v[2])) + td(r1(v[3]))
        + '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  /* ---------- המסך אצל המאמן ----------
     ראש קבוע (כותרת, חיפוש, לשוניות) ורשימה שמתעדכנת. עד דצמבר 2026 כל
     אות בחיפוש בנתה את כל החלון מחדש, כולל שדה החיפוש — באייפון המקלדת
     נסגרה אחרי כל אות, ו-700 כרטיסים צוירו בכל הקשה. */
  function browse(traineeId) {
    Q = ''; TYPE = 'all'; OPEN = {}; TAB = 'meals'; KC = ''; HP = false; SORT = ''; LIMIT = 40;
    paint(traineeId);
  }
  function paint(traineeId) {
    FOR = traineeId || null;
    var h = '<div class="mh"><h3>ספריית הארוחות</h3>'
      + '<button class="iconbtn" onclick="closeModal()">✕</button></div><div class="mb">'
      + '<div class="search" style="margin-bottom:10px"><span>⌕</span>'
      + '<input id="lib_q" placeholder="' + (TAB === 'prod' ? 'חיפוש מוצר' : 'חיפוש: ארוחה או מרכיבים, למשל עוף אורז') + '" value="' + esc(Q) + '" '
      + 'oninput="EBLibUI.search(this.value)" autocomplete="off"></div>'
      + '<div class="row" style="gap:6px;margin-bottom:12px">'
      + '<button class="btn sm ' + (TAB === 'meals' ? '' : 'ghost') + '" data-libtab="meals">'
      + 'ארוחות <span style="opacity:.6">' + EBLib.MEALS.length + '</span></button>'
      + '<button class="btn sm ' + (TAB === 'prod' ? '' : 'ghost') + '" data-libtab="prod">'
      + 'מוצרים בודדים <span style="opacity:.6">' + Object.keys(EBLib.DB).length + '</span></button>'
      + '</div>'
      + '<div id="lib_list">' + listHTML() + '</div>'
      + '</div><div class="mf"><button class="btn ghost" onclick="closeModal()">סגירה</button></div>';
    openModal(h, true);
    var el = document.getElementById('lib_q');
    if (el && Q) { el.focus(); el.setSelectionRange(Q.length, Q.length); }
  }
  function paintList() {
    var box = document.getElementById('lib_list');
    if (!box) { paint(FOR); return; }
    box.innerHTML = listHTML();
  }
  function listHTML() {
    if (TAB === 'prod') {
      var nkp = EBLib.NONKOSHER.filter(function (n) { return EBLib.DB[n]; }).length;
      return '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">'
        + '<button class="btn sm ' + (TYPE === 'nonkosher' ? 'ghost' : '') + '" '
        + 'onclick="EBLibUI.setType(\'all\')">כשר</button>'
        + '<button class="btn sm ' + (TYPE === 'nonkosher' ? '' : 'ghost') + '" '
        + 'onclick="EBLibUI.setType(\'nonkosher\')">לא כשר <span style="opacity:.6">'
        + nkp + '</span></button></div>' + products();
    }
    var t = FOR ? tById(FOR) : null;
    var all = list(), items = all.slice(0, LIMIT);
    var mine = t ? (t.meals || []).map(function (x) { return x.libId; }).filter(Boolean) : [];

    var h = filters() + refine()
      + '<div class="muted" style="font-size:12.5px;margin-bottom:10px">'
      + (all.length === 1 ? 'ארוחה אחת' : all.length + ' ארוחות')
      + ((KC || HP || SORT) ? ' · <button data-libclear style="background:none;border:0;padding:0;font:inherit;color:var(--or);cursor:pointer;text-decoration:underline">ניקוי הסינון</button>' : '')
      + '</div>';

    if (!all.length) h += '<div class="empty">לא נמצאה ארוחה מתאימה.</div>';

    items.forEach(function (m) {
      var added = mine.indexOf(m.id) > -1;
      var act = t
        ? '<div style="flex:1"></div><button class="btn sm ' + (added ? 'ghost' : '') + '" '
          + 'onclick="EBLibUI.add(\'' + t.id + '\',\'' + m.id + '\')"' + (added ? ' disabled' : '') + '>'
          + (added ? 'כבר בתפריט' : 'הוספה לתפריט') + '</button>'
        : '';
      h += card(m, act);
    });
    if (all.length > LIMIT) {
      h += '<button class="btn ghost" data-libmore style="width:100%;margin-top:4px">הצג עוד '
        + Math.min(40, all.length - LIMIT) + ' (מתוך ' + all.length + ')</button>';
    }
    return h;
  }

  function search(v) {
    Q = v; LIMIT = 40;
    clearTimeout(QT);
    QT = setTimeout(paintList, 120);     // לא על כל אות — כשעוצרים רגע
  }
  /* הלשונית משנה גם את הרמז בשדה החיפוש, ולכן ציור מלא */
  function setTab(k) { TAB = k; LIMIT = 40; paint(FOR); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-libtab]');
    if (t) { setTab(t.dataset.libtab); return; }
    if (e.target.closest('[data-libmore]')) { LIMIT += 40; paintList(); return; }
    if (e.target.closest('[data-libhp]')) { HP = !HP; LIMIT = 40; paintList(); return; }
    if (e.target.closest('[data-libclear]')) { KC = ''; HP = false; SORT = ''; LIMIT = 40; paintList(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'SELECT') return;
    if (t.hasAttribute('data-libkc')) { KC = t.value; LIMIT = 40; paintList(); return; }
    if (t.hasAttribute('data-libsort')) { SORT = t.value; LIMIT = 40; paintList(); }
  });
  function setType(k)     { TYPE = k; LIMIT = 40; paintList(); }
  /* פתיחת פירוט משנה כרטיס אחד. ציור מחדש של כל הרשימה החזיר את
     הגלילה לראש המסך — אחרי ארוחה עשרים זה אומר לגלול הכול שוב.
     הטבלה נכנסת ויוצאת במקום, והגלילה לא זזה. */
  function toggle(id) {
    OPEN[id] = !OPEN[id];
    var el = document.querySelector('[data-mid="' + id + '"]');
    var m  = EBLib.byId(id);
    if (!el || !m) { paintList(); return; }   // נפילה לאחור אם המבנה השתנה
    var btn = el.querySelector('[data-mbtn]');
    var tbl = el.querySelector('[data-mtbl]');
    if (OPEN[id]) {
      if (!tbl) el.insertAdjacentHTML('beforeend', '<div data-mtbl>' + table(m) + '</div>');
      if (btn) btn.textContent = 'סגירת הפירוט';
    } else {
      if (tbl) tbl.remove();
      if (btn) btn.textContent = 'פירוט מלא';
    }
  }

  /* ---------- הוספה לתפריט המתאמן ---------- */
  function add(traineeId, libId) {
    var t = tById(traineeId), m = EBLib.byId(libId);
    if (!t || !m) return;
    var c = EBLib.calc(m.items).total;
    t.meals = t.meals || [];
    if (t.meals.some(function (x) { return x.libId === libId; })) { toast('כבר בתפריט'); return; }

    t.meals.push({
      id: Math.random().toString(36).slice(2,10),
      libId: libId, name: m.name, type: m.type, desc: m.note || '',
      items: m.items,                       // נשמר כדי שהמתאמן יראה פירוק מלא
      kcal: String(Math.round(c.k)), protein: String(Math.round(c.p)),
      carbs: String(Math.round(c.c)), fat: String(Math.round(c.f))
    });
    save(); render();
    /* מעדכנים את הכפתור של הכרטיס הזה בלבד — ציור מלא מחזיר את הגלילה לראש */
    var cardEl = document.querySelector('[data-mid="' + libId + '"]');
    var b = cardEl && cardEl.querySelector('button[onclick*="EBLibUI.add"]');
    if (b) { b.textContent = 'כבר בתפריט'; b.classList.add('ghost'); b.disabled = true; }
    else paintList();
    toast(m.name + ' נוספה');
  }

  window.EBLibUI = { browse:browse, setTab:setTab, products:products, search:search, setType:setType, toggle:toggle,
                     add:add, card:card, table:table, list:list, filters:filters };
})();
