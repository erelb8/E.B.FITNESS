/* =====================================================================
   E.B FIT — צילום ארוחה בדף המתאמן
   ---------------------------------------------------------------------
   המתאמן מצלם את הצלחת, השרת (supabase/functions/meal-photo) מחזיר מה יש
   בה וכמה, והמתאמן מתקן גרמים ומאשר. רק אחרי האישור זה נכנס ל"אכלתי
   היום", כמו כל רישום אחר.

   שלושה כללים:
   · זו הערכה, וכתוב שזו הערכה. שום מספר לא נרשם בלי שהמתאמן אישר.
   · התמונה לא נשמרת — לא בטלפון, לא ב-STATE ולא בשרת. היא יוצאת לשירות
     זיהוי חיצוני, ולכן לפני הפעם הראשונה המתאמן קורא את זה ומאשר.
   · כל עוד השרת לא הופעל (אין מפתח) הכפתור לא מוצג בכלל.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['mealPhoto'] = 'v314';

  var H = null;            // מה שהדף נותן: url, key, token(), shrink, log, toast, repaint, agreed(), agree()
  var READY = null;        // null = עוד לא נבדק
  var LEFT = null;         // כמה צילומים נשארו היום
  var FOR = '';            // למי ולאיזה יום שייך כל מה שכאן
  var M = fresh();
  var SEQ = 0;             // תשובה של צילום שבוטל לא נכנסת למסך

  function fresh() { return { step: 'idle', img: '', items: [], removed: [], note: '', hint: '', err: '', busy: false }; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function init(h) { H = h; }

  async function call(body) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var tm = setTimeout(function () { if (ctl) ctl.abort(); }, body.check ? 15000 : 120000);
    try {
      var r = await fetch(H.url + '/functions/v1/meal-photo', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: H.key },
        body: JSON.stringify(Object.assign({ token: H.token() }, body)), signal: ctl ? ctl.signal : undefined
      });
      var j = null; try { j = await r.json(); } catch (e) {}
      return j && typeof j === 'object' ? j : { error: 'again' };
    } catch (e) { return { error: navigator.onLine === false ? 'offline' : 'again' }; }
    finally { clearTimeout(tm); }
  }
  var asked = false, NEXT = 0;
  function check() {
    if (asked || Date.now() < NEXT || !H || !H.url || !H.token()) return;
    asked = true;
    var me = FOR;
    call({ check: true }).then(function (j) {
      if (me !== FOR) return;
      asked = false;
      /* רשת חלשה או שרת שלא ענה הם לא "לא פעיל": בודקים שוב בפתיחה הבאה,
         לא יותר מפעם בחצי דקה */
      if (typeof j.ready !== 'boolean') {
        NEXT = Date.now() + 30000;
        if (j.error !== 'again' && j.error !== 'offline') READY = false;
        return;
      }
      READY = j.ready;
      if (typeof j.left === 'number') LEFT = j.left;
      paint();
    });
  }
  /* מתאמן אחר באותו טלפון, או יום חדש כשהאפליקציה נשארה פתוחה */
  function mine() {
    var who = H.token(), day = new Date().toDateString(), f = FOR.split('|');
    if (FOR && f[0] === who && f[1] === day) return;
    if (FOR && f[0] !== who) { SEQ++; M = fresh(); }
    FOR = who + '|' + day; READY = null; LEFT = null; asked = false; NEXT = 0;
  }

  /* ---------- חישוב ---------- */
  function part(x) { var g = Math.max(0, +x.grams || 0) / 100; return { k: x.kcal100 * g, p: x.protein100 * g, c: x.carbs100 * g, f: x.fat100 * g }; }
  function total(items) {
    return items.reduce(function (a, x) { var y = part(x); a.k += y.k; a.p += y.p; a.c += y.c; a.f += y.f; return a; }, { k: 0, p: 0, c: 0, f: 0 });
  }
  function title(items) {
    var n = items.map(function (x) { return x.name; }).filter(Boolean).join(', ');
    return n.length > 80 ? n.slice(0, 79).replace(/[,\s]+[^,]*$/, '') + '…' : n;
  }

  /* ---------- מסך ---------- */
  var BTN = 'flex:1;text-align:center;cursor:pointer;margin:0';
  function pick(cam, tx, cls) {
    return '<label class="btn ' + cls + '" style="' + BTN + '">' + tx + '<input type="file" accept="image/*" ' + (cam ? 'capture="environment" ' : '')
      + 'onchange="EBMealPhoto.file(this)" style="display:none"></label>';
  }
  function shell(inner) {
    return '<div data-mp style="margin-top:12px;padding:12px;border:1px solid var(--line2,var(--line));border-radius:12px">' + inner + '</div>';
  }
  function head(tx) { return '<div style="font-family:Heebo;font-weight:700;font-size:14.5px;margin-bottom:6px">' + tx + '</div>'; }
  function small(tx, extra) { return '<div class="mt" style="font-size:12.5px;line-height:1.6;' + (extra || '') + '">' + tx + '</div>'; }

  /* המעטפת קבועה, ורק מה שבתוכה מתחלף. ציור של כל מסך התזונה היה מוחק
     למתאמן את מה שהוא מקליד בטופס שליד. */
  function box() { return H ? '<div data-mp-root>' + inner() + '</div>' : ''; }
  function paint() {
    var r = document.querySelector('[data-mp-root]'); if (r) r.innerHTML = inner();
  }
  function inner() {
    mine();
    if (READY === null) check();
    if (!READY && M.step === 'idle') return '';
    if (M.step === 'ask') return shell(head('📷 לפני הצילום הראשון')
      + small('כדי לזהות את האוכל, התמונה ומה שכתוב לידה נשלחים לשירות בינה מלאכותית חיצוני (Anthropic, ארה"ב). השם והפרטים האישיים לא נשלחים. '
        + 'באפליקציה התמונה לא נשמרת. אצל השירות היא יכולה להישמר לזמן מוגבל, לפי התנאים שלו.<br>כדאי לצלם רק את הצלחת, בלי אנשים.')
      + '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" style="' + BTN + '" onclick="EBMealPhoto.agree()">מאשר/ת</button>'
      + '<button class="btn ghost" style="' + BTN + '" onclick="EBMealPhoto.reset()">לא עכשיו</button></div>');
    if (M.step === 'wait') return shell('<div style="display:flex;gap:12px;align-items:center">'
      + '<img src="' + M.img + '" alt="" style="width:84px;height:84px;object-fit:cover;border-radius:10px;flex:none">'
      + '<div role="status" style="flex:1;min-width:0">' + head('רגע, מזהה מה בצלחת…') + small('להשאיר את הדף פתוח.')
      + '<button class="btn ghost" style="margin-top:8px;padding:6px 14px" onclick="EBMealPhoto.stop()">ביטול</button></div></div>');
    if (M.step === 'err') return shell(head(esc(M.err)) + '<div style="display:flex;gap:8px;margin-top:8px">'
      + (M.img && M.retry ? '<button class="btn" style="' + BTN + '" onclick="EBMealPhoto.send()">לנסות שוב</button>' : LEFT === 0 ? '' : pick(true, '📷 צילום חדש', ''))
      + '<button class="btn ghost" style="' + BTN + '" onclick="EBMealPhoto.reset()">סגירה</button></div>');
    if (M.step === 'edit') return shell(editHtml());
    if (LEFT === 0) return shell(head('📷 צילום ארוחה') + small('נגמרו הצילומים להיום. מחר אפשר שוב, ובינתיים אפשר להוסיף ידנית למטה.'));
    var ok = H.agreed();
    return shell(head('📷 צילום ארוחה') + small('מצלמים את הצלחת והאפליקציה מחשבת קלוריות, חלבון, פחמימות ושומן.', 'margin-bottom:9px')
      + '<div style="display:flex;gap:8px">' + (ok ? pick(true, 'לצלם עכשיו', '') + pick(false, 'מהגלריה', 'ghost')
        : '<button class="btn" style="' + BTN + '" onclick="EBMealPhoto.start()">לצלם ארוחה</button>') + '</div>');
  }

  var INP = 'background:var(--ink);border:1px solid var(--line);border-radius:9px;color:var(--tx);font-family:inherit;min-width:0;box-sizing:border-box';
  function line(x) { var y = part(x); return Math.round(y.k) + ' קק״ל · חלבון ' + Math.round(y.p) + ' · פחמימות ' + Math.round(y.c) + ' · שומן ' + Math.round(y.f); }
  function totalHtml() {
    var t = total(M.items);
    return '<b style="font-family:Heebo;font-size:18px">' + Math.round(t.k) + ' קק״ל</b><br>חלבון ' + Math.round(t.p) + ' · פחמימות ' + Math.round(t.c) + ' · שומן ' + Math.round(t.f);
  }
  function editHtml() {
    return '<div style="display:flex;gap:12px;align-items:center;margin-bottom:8px">'
      + '<img src="' + M.img + '" alt="הארוחה שצולמה" style="width:84px;height:84px;object-fit:cover;border-radius:10px;flex:none">'
      + '<div data-mp-total style="flex:1;min-width:0;font-size:12.5px;line-height:1.6">' + totalHtml() + '</div></div>'
      + (M.err ? '<div role="alert" style="font-size:13px;line-height:1.5;color:var(--or);margin-bottom:6px">' + esc(M.err) + ' הרשימה למטה נשארה כמו שהייתה.</div>' : '')
      + small('זו הערכה לפי תמונה. אם הכמות לא נכונה, מתקנים את הגרמים והכול מתעדכן.', 'margin-bottom:4px')
      + M.items.map(function (x, i) {
        return '<div style="padding:9px 0;border-top:1px solid var(--line)">'
          + '<div style="display:flex;gap:7px;align-items:center">'
          + '<input aria-label="שם" value="' + esc(x.name) + '" maxlength="60" oninput="EBMealPhoto.set(' + i + ',\'name\',this.value)" style="' + INP + ';flex:1;padding:8px 10px;font-size:14px">'
          + '<input aria-label="גרמים: ' + esc(x.name) + '" type="number" inputmode="numeric" min="0" max="3000" value="' + x.grams + '" oninput="EBMealPhoto.set(' + i + ',\'grams\',this.value)" style="' + INP + ';width:66px;flex:none;padding:8px 6px;font-size:14px;text-align:center">'
          + '<span class="mt" style="font-size:12px;flex:none">גרם</span>'
          + '<button aria-label="להוריד ' + esc(x.name) + '" onclick="EBMealPhoto.drop(' + i + ')" style="background:none;border:0;color:var(--dim);font-size:16px;cursor:pointer;padding:4px;flex:none;line-height:1">✕</button></div>'
          + '<div class="mt" style="font-size:12px;margin-top:4px"><span data-mp-line="' + i + '">' + line(x) + '</span>'
          + (x.sure ? '' : ' <span style="color:var(--or)">· לא בטוח, כדאי לבדוק</span>') + '</div></div>';
      }).join('')
      + '<div style="border-top:1px solid var(--line);padding-top:9px">'
      + '<label class="mt" style="display:block;font-size:12.5px;line-height:1.6">' + (M.note ? esc(M.note) + ' ' : '') + 'יש משהו שלא רואים בתמונה?</label>'
      + '<div style="display:flex;gap:7px;margin-top:5px"><input value="' + esc(M.hint) + '" maxlength="200" placeholder="למשל: כף שמן זית" oninput="EBMealPhoto.hint(this.value)" style="' + INP + ';flex:1;padding:8px 10px;font-size:14px">'
      + '<button class="btn ghost" style="flex:none;margin:0;padding:8px 12px" ' + (LEFT === 0 ? 'disabled ' : '') + 'onclick="EBMealPhoto.send()">חישוב מחדש</button></div></div>'
      + '<div style="display:flex;gap:8px;margin-top:11px"><button class="btn" style="' + BTN + '" onclick="EBMealPhoto.save()">אכלתי, להוסיף להיום</button>'
      + '<button class="btn ghost" style="flex:none;margin:0" onclick="EBMealPhoto.reset()">ביטול</button></div>';
  }

  /* ---------- פעולות ---------- */
  function go(step) { M.step = step; paint(); }
  function reset() { SEQ++; M = fresh(); paint(); }
  /* ביטול באמצע חישוב מחדש חוזר לרשימה, ולא זורק אותה */
  function stop() { if (!M.items.length) return reset(); SEQ++; M.busy = false; go('edit'); }
  function start() { go(H.agreed() ? 'idle' : 'ask'); }
  function agree() { H.agree(); go('idle'); }
  /* חישוב מחדש שנכשל לא מוחק את הרשימה שכבר תוקנה */
  function fail(tx, retry) { M.err = tx; M.retry = !!retry; go(M.items.length ? 'edit' : 'err'); }
  async function file(inp) {
    var f = inp.files && inp.files[0]; inp.value = '';
    if (!f || !H.agreed()) return;
    var n = ++SEQ; M = fresh();
    try { M.img = await H.shrink(f); } catch (e) { M.img = ''; }
    if (n !== SEQ) return;
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(M.img)) { M.img = ''; return fail('לא הצלחתי לפתוח את התמונה. אפשר לנסות תמונה אחרת.'); }
    send();
  }
  var ERR = {
    limit: 'נגמרו הצילומים להיום. מחר אפשר שוב, ובינתיים אפשר להוסיף ידנית.',
    offline: 'אין חיבור לאינטרנט. אפשר לנסות שוב כשיהיה.',
    busy: 'השירות עמוס כרגע. אפשר לנסות שוב בעוד דקה.',
    refused: 'לא הצלחתי לנתח את התמונה הזאת. אפשר לצלם שוב, רק את הצלחת.',
    image: 'לא הצלחתי לפתוח את התמונה. אפשר לנסות תמונה אחרת.',
    not_ready: 'צילום הארוחות לא פעיל כרגע. אפשר להוסיף ידנית.',
    token: 'הקישור לא פעיל. כדאי לפנות למאמן.'
  };
  async function send() {
    if (!M.img || M.busy) return;
    var n = ++SEQ, me = M, req = { image: me.img, hint: me.hint };
    if (me.items.length) {
      req.known = me.items.filter(function (x) { return x.name && x.grams > 0; }).map(function (x) { return { name: x.name, grams: x.grams }; });
      req.removed = me.removed;
    }
    me.busy = true; me.err = ''; go('wait');
    var j = await call(req);
    me.busy = false;
    if (n !== SEQ) return;
    if (typeof j.left === 'number') LEFT = j.left;
    if (j.error) {
      if (j.error === 'limit') LEFT = 0;
      return fail(ERR[j.error] || 'משהו השתבש בזיהוי. אפשר לנסות שוב.', !ERR[j.error] || j.error === 'offline' || j.error === 'busy');
    }
    if (!j.food || !(j.items || []).length) return fail('לא זיהיתי אוכל בתמונה. עדיף לצלם מלמעלה ובאור טוב.');
    /* מה שהמתאמן תיקן ביד קובע: מה שהוריד לא חוזר, והגרמים שכתב נשארים,
       גם אם הזיהוי הציע אחרת */
    var next = j.items.filter(function (x) { return me.removed.indexOf(x.name) < 0; });
    if (!next.length) return fail('לא נמצא מה לחשב.');
    next.forEach(function (x) {
      var was = me.items.filter(function (y) { return y.touched && y.name === x.name; })[0];
      if (was) { x.grams = was.grams; x.touched = true; }
    });
    me.items = next; me.note = j.note || '';
    go('edit');
  }
  /* מתעדכנים רק המספרים, כדי שהמקלדת לא תיסגר באמצע הקלדה */
  function set(i, k, v) {
    var x = M.items[i]; if (!x) return;
    if (k === 'grams') { x.grams = Math.max(0, Math.min(3000, Math.round(+v || 0))); x.touched = true; } else x.name = String(v).slice(0, 60);
    var l = document.querySelector('[data-mp-line="' + i + '"]'), t = document.querySelector('[data-mp-total]');
    if (l) l.textContent = line(x); if (t) t.innerHTML = totalHtml();
  }
  function drop(i) {
    var x = M.items.splice(i, 1)[0]; if (x) M.removed.push(x.name);
    if (M.items.length) paint(); else reset();
  }
  function hint(v) { M.hint = String(v).slice(0, 200); }
  function save() {
    var L = M.items.filter(function (x) { return x.grams > 0; }), t = total(L);
    if (!L.length || t.k < 1) { H.toast('צריך לפחות פריט אחד עם כמות'); return; }
    var name = title(L) || 'ארוחה שצולמה';
    H.log({ name: name, k: Math.round(t.k), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), ph: 1 });
    H.toast('נרשם: ' + Math.round(t.k) + ' קק״ל');
    SEQ++; M = fresh();
    H.repaint();                 // כאן כן: הסכום היומי השתנה
  }

  window.EBMealPhoto = { init: init, box: box, start: start, agree: agree, reset: reset, stop: stop, file: file, send: send,
    set: set, drop: drop, hint: hint, save: save, _total: total, _title: title };
})();
