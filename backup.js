/* =====================================================================
   E.B FIT — גיבוי מלא מהשרת
   ---------------------------------------------------------------------
   הכפתור הקיים "ייצוא גיבוי" מייצא את מצב הדפדפן בלבד. שלושה דברים
   נשארו מחוצה לו והם בדיוק אלה שאי אפשר לשחזר:

     workout_logs   — מה המתאמן דיווח שביצע. נשלף בקריאה נפרדת ולא
                      יושב ב-S בכלל.
     health         — הצהרות הבריאות החתומות. ההגנה המשפטית היחידה
                      אם מתאמן ייפצע ויטען שלא הוזהר.
     weighins       — השקילות שהמתאמן הזין בעצמו.

   הגיבוי כאן נמשך מהשרת ולא מהמכשיר, ולכן הוא כולל גם מה שנכתב
   ממכשירים אחרים ומה שהמתאמנים כתבו בעצמם.

   הוא רץ בתוך האפליקציה, בהרשאות של המאמן המחובר. אין כאן סיסמה,
   אין מפתח נוסף, ואין קובץ הגדרות שצריך לשמור במקום בטוח.

   התוכנית החינמית של Supabase אינה כוללת גיבויים כלל. עד שיש
   כאן קובץ על הדיסק — אין שום עותק של הנתונים.
   ===================================================================== */
(function () {
  'use strict';

  (window.EB_MOD = window.EB_MOD || {})['backup'] = 'v296';

  var LAST_KEY = 'ebfit_backup_at';
  var TABLES = ['trainees', 'sessions', 'measures', 'payments'];

  function lastAt() {
    try { return localStorage.getItem(LAST_KEY) || null; } catch (e) { return null; }
  }
  function daysSince() {
    var a = lastAt();
    if (!a) return null;
    return Math.floor((Date.now() - new Date(a).getTime()) / 86400000);
  }

  function stamp() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
         + '_' + p(d.getHours()) + p(d.getMinutes());
  }

  function save(obj, name) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ---------- הגיבוי ----------
     האיסוף הופרד מההורדה כדי שהגיבוי האוטומטי יוכל להשתמש באותו
     קוד בדיוק. שני מסלולים שאוספים כל אחד את שלו היו נפרדים ביום
     הראשון ומתפצלים בשקט אחרי החודש הראשון — והגיבוי האוטומטי הוא
     בדיוק זה שאיש לא פותח כדי לבדוק. */
  async function collect(onStep) {
    var sb = EBSync.client && EBSync.client();
    var user = EBSync.user && EBSync.user();

    var out = {
      נוצר: new Date().toISOString(),
      גרסה: (typeof EB_VERSION !== 'undefined' ? EB_VERSION : ''),
      מאמן: user.email || '',
      הערה: 'גיבוי מלא של BAUER POWER מהשרת. כולל הצהרות בריאות, שקילות '
           + 'ודיווחי מתאמנים שאינם נמצאים בייצוא המקומי.',
      טבלאות: {}
    };
    var counts = [];

      /* כל טבלה נמשכת בעמודים. בלי זה Supabase מחזיר 1000 שורות
         ראשונות בלבד ושותק — גיבוי חלקי שנראה שלם.

         שגיאה כאן עולה למעלה בכוונה: מי שקרא הוא זה שיודע אם להציג
         אותה למאמן (גיבוי ידני) או לבלוע אותה (אוטומטי). */
      for (var i = 0; i < TABLES.length; i++) {
        var t = TABLES[i], rows = [], from = 0, page = 1000;
        for (;;) {
          var r = await sb.from(t).select('*').range(from, from + page - 1);
          if (r.error) throw new Error(t + ': ' + r.error.message);
          rows = rows.concat(r.data || []);
          if (!r.data || r.data.length < page) break;
          from += page;
        }
        out.טבלאות[t] = rows;
        counts.push(t + ' ' + rows.length);
        if (onStep) onStep(t);
      }

      /* דיווחי המתאמנים — הטבלה שלא נמצאת ב-S ולכן חסרה בייצוא המקומי.

         עד 17.11.2026 שגיאה כאן נבלעה, והגיבוי ירד בלי דיווחים ובלי מילה:
         בדיקת ההרשאה בשרת (bcrypt) רצה פעם לכל שורה, 122 דיווחים חרגו
         ממגבלת 3 השניות, והשרת החזיר 500. התיקון בשרת ב-fix-rls-speed.sql;
         כאן — קודם עמוד גדול, ואם נכשל עמודים קטנים (כל אחד נכנס במגבלה),
         ומה שעדיין חסר נרשם ב-out.חסר ומוצג למאמן. */
      async function logPages(size) {
        var all = [], from = 0;
        for (;;) {
          var r = await sb.from('workout_logs').select('*')
            .order('created_at', { ascending: true }).order('id', { ascending: true })
            .range(from, from + size - 1);
          if (r.error) throw new Error(r.error.message || 'שגיאה');
          all = all.concat(r.data || []);
          if (!r.data || r.data.length < size) return all;
          from += size;
          if (onStep) onStep('דיווחים ' + all.length);
        }
      }
      out.חסר = [];
      try {
        var logs;
        try { logs = await logPages(1000); }
        catch (e1) { logs = await logPages(15); }
        out.טבלאות.workout_logs = logs;
        counts.push('דיווחים ' + logs.length);
      } catch (e) {
        out.חסר.push('דיווחי המתאמנים (' + ((e && e.message) || 'שגיאה') + ')');
      }

      /* העדפות המאמן. כשל כאן נרשם כחסר, כמו בדיווחים: גיבוי שנראה שלם
         בלי ההעדפות (פרטי העסק וההגדרות) הוא לא שלם. */
      try {
        var pf = await sb.from('trainer_prefs').select('*');
        if (pf.error) throw new Error(pf.error.message || 'שגיאה');
        out.טבלאות.trainer_prefs = pf.data || [];
      } catch (e) {
        out.חסר.push('העדפות המאמן (' + ((e && e.message) || 'שגיאה') + ')');
      }

      /* רשימת הקבצים — לא התוכן. הקבצים עצמם נשמרים בנפרד, כי
         הטמעתם בבסיס 64 הייתה מנפחת את הקובץ פי עשרה. */
      var files = [];
      (out.טבלאות.trainees || []).forEach(function (tr) {
        (tr.files || []).forEach(function (f) {
          files.push({ מתאמן: tr.name, שם: f.name || '', כתובת: f.url || '' });
        });
      });
      out.קבצים = files;

      /* המצב המקומי, כרשת ביטחון שנייה */
      out.מצב_מקומי = (typeof S !== 'undefined') ? S : null;

      out._counts = counts;
      return out;
  }

  /* ---------- גיבוי ידני: אוסף ומוריד ---------- */
  async function run() {
    if (!window.EBSync || !EBSync.enabled()) {
      toast('הסנכרון לא מוגדר — אין מה לגבות מהשרת'); return;
    }
    if (!(EBSync.client && EBSync.client()) || !(EBSync.user && EBSync.user())) {
      toast('צריך להתחבר לסנכרון קודם'); return;
    }
    var btn = document.getElementById('bk_run');
    if (btn) { btn.disabled = true; btn.textContent = 'מגבה…'; }
    try {
      var out = await collect(function (t) { if (btn) btn.textContent = 'מגבה… ' + t; });
      delete out._counts;
      var missing = out.חסר || [];
      if (!missing.length) delete out.חסר;
      var name = 'ebfit-גיבוי-' + stamp() + '.json';
      save(out, name);
      /* גיבוי חלקי יורד לקובץ, אבל לא נרשם כ"גיבוי אחרון": הכרטיס ממשיך להזכיר */
      if (!missing.length) { try { localStorage.setItem(LAST_KEY, new Date().toISOString()); } catch (e) {} }
      if (typeof render === 'function') render();
      /* חלון ולא toast: הודעה של שתי שניות פוספסה, ובעיני המאמן הגיבוי
         "לא עשה כלום" — בזמן שהקובץ ירד שלוש פעמים לתיקיית ההורדות. */
      done(name, out, missing);
    } catch (e) {
      failed((e && e.message) || 'שגיאה');
    } finally {
      btn = document.getElementById('bk_run');
      if (btn) { btn.disabled = false; btn.textContent = 'גיבוי מלא עכשיו'; }
    }
  }

  function E(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function box(title, body) {
    if (typeof openModal !== 'function') { toast(title); return; }
    openModal('<div class="mh"><h3>' + E(title) + '</h3><button class="iconbtn" onclick="closeModal()" aria-label="סגירה">✕</button></div>'
      + '<div class="mb">' + body
      + '<div class="row" style="margin-top:16px"><button class="btn" onclick="closeModal()">סגירה</button></div></div>');
  }
  function done(name, out, missing) {
    var T = out.טבלאות || {}, n = function (k) { return (T[k] || []).length; };
    var rows = [['מתאמנים', n('trainees')], ['תשלומים', n('payments')], ['מדידות', n('measures')],
                ['דיווחי אימון', T.workout_logs ? n('workout_logs') : '—'], ['אימונים ביומן', n('sessions')]];
    box(missing.length ? 'הגיבוי ירד — חסר בו חלק' : 'הגיבוי ירד ✓',
      '<p style="margin:0 0 10px;line-height:1.6">הקובץ נשמר בתיקיית <b>ההורדות</b> במחשב:</p>'
      + '<div style="direction:ltr;text-align:left;font-family:monospace;font-size:12.5px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;margin-bottom:12px;word-break:break-all">' + E(name).replace('גיבוי', '<bdi>גיבוי</bdi>') + '</div>'
      + rows.map(function (r) {
          return '<div class="line-item" style="padding:5px 0"><span style="flex:1">' + r[0] + '</span><b>' + r[1] + '</b></div>';
        }).join('')
      + (missing.length
          ? '<div style="margin-top:12px;padding:10px 12px;border-radius:10px;border:1px solid #C0392B66;background:#C0392B14;line-height:1.6">'
            + '<b style="color:var(--bad)">לא נכנס לגיבוי:</b> ' + missing.map(E).join(' · ')
            + '<br><span class="muted" style="font-size:12px">השאר שמור בקובץ. כדאי לנסות שוב בעוד דקה.</span></div>'
          : '')
      + '<p class="muted" style="font-size:12px;margin:12px 0 0;line-height:1.6">כדאי להעתיק את הקובץ גם לכונן חיצוני או לענן.</p>');
  }
  function failed(msg) {
    box('הגיבוי לא ירד',
      '<p style="margin:0 0 8px;line-height:1.6">השרת לא החזיר את הנתונים, ולכן לא נשמר קובץ.</p>'
      + '<div class="muted" style="font-size:12.5px;direction:ltr;text-align:left">' + E(msg) + '</div>'
      + '<p class="muted" style="font-size:12px;margin:12px 0 0">כדאי לבדוק חיבור לאינטרנט ולנסות שוב.</p>');
  }

  /* =====================================================================
     גיבוי אוטומטי יומי
     ---------------------------------------------------------------------
     הגיבוי הידני עבד, אבל הוא תלוי בזיכרון של המאמן — ודווקא בימים
     העמוסים, שבהם משתנה הכי הרבה, איש לא לוחץ עליו. ב-15.9.2026
     גיבוי מלפני שעות הציל מתאמנת שנמחקה, ובאותו יום תוכנית שלמה
     אבדה כי לא היה שום עותק שלה בשום מקום.

     האוטומטי לא מוריד קובץ: הורדה יומית הייתה מציפה את תיקיית
     ההורדות, והדפדפן חוסם הורדה שלא יזם אותה אדם. במקום זה הוא
     נשמר במכשיר, ושומר את שבעת האחרונים.

     ב-IndexedDB ולא ב-localStorage: גיבוי אחד שוקל כ-370KB, ושבעה
     כאלה חורגים מהמכסה של localStorage וגם היו מסכנים את S עצמו —
     כלומר גיבוי שמסכן את מה שהוא בא להגן עליו.

     הוא אינו תחליף לגיבוי הידני. עותק שיושב באותו דפדפן נעלם יחד
     עם הדפדפן — ניקוי נתוני אתר, מחשב שנגנב, דיסק שמת. הוא מכסה
     את המקרה השכיח, שהוא טעות אנוש, ולא את המקרה שבו המכשיר עצמו
     איננו. לכן הכרטיס ממשיך לדרוש גיבוי ידני לדיסק ולענן. */
  var DB_NAME = 'ebfit_backups', STORE = 'snaps', KEEP = 7;
  var AUTO_KEY = 'ebfit_autobackup_on';     // תאריך היום שבו כבר רץ

  function openDB() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('אין IndexedDB'));
      var rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = function () {
        var db = rq.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'at' });
      };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error || new Error('IndexedDB נכשל')); };
    });
  }
  function tx(db, mode) { return db.transaction(STORE, mode).objectStore(STORE); }
  function asPromise(rq) {
    return new Promise(function (res, rej) {
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
    });
  }

  async function listSnaps() {
    try {
      var db = await openDB();
      var all = await asPromise(tx(db, 'readonly').getAll());
      db.close();
      return (all || []).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    } catch (e) { return []; }
  }
  async function getSnap(at) {
    try {
      var db = await openDB();
      var one = await asPromise(tx(db, 'readonly').get(at));
      db.close();
      return one || null;
    } catch (e) { return null; }
  }
  async function putSnap(rec) {
    var db = await openDB();
    await asPromise(tx(db, 'readwrite').put(rec));
    /* גיזום מיד אחרי הכתיבה, ולא בהזדמנות אחרת: מכסת האחסון נבדקת
       בכתיבה הבאה, ואם לא גוזמים כאן הכתיבה הבאה היא שתיכשל. */
    var all = await asPromise(tx(db, 'readonly').getAll());
    var keys = (all || []).map(function (r) { return r.at; })
                          .sort(function (a, b) { return String(b).localeCompare(String(a)); });
    var st = tx(db, 'readwrite');
    keys.slice(KEEP).forEach(function (k) { st.delete(k); });
    db.close();
  }
  async function dropSnap(at) {
    try {
      var db = await openDB();
      await asPromise(tx(db, 'readwrite').delete(at));
      db.close();
    } catch (e) {}
  }

  function ranToday() {
    try { return localStorage.getItem(AUTO_KEY) === new Date().toDateString(); }
    catch (e) { return false; }
  }

  /* רץ פעם ביום, בשקט. כישלון אינו מוצג למאמן — הוא לא ביקש את
     הריצה הזאת, והכרטיס בהגדרות כבר אומר מתי הגיבוי האחרון ירד. */
  async function auto() {
    programsSoon();   // לא תלוי בשרת, ולא פעם ביום — רק מה שהשתנה
    try {
      /* שני יעדים, וכל אחד פעם ביום בנפרד: עותק בדפדפן ועותק בתיקייה.
         תיקייה שהגישה אליה חסרה היום לא מונעת את העותק בדפדפן, ולהפך. */
      var needSnap = !ranToday();
      var dir = await folderReady();
      var needFolder = !!dir && !folderToday();
      if (!needSnap && !needFolder) return;
      if (!window.EBSync || !EBSync.enabled()) return;
      if (!(EBSync.client && EBSync.client()) || !(EBSync.user && EBSync.user())) return;
      if (!navigator.onLine) return;

      var out = await collect();
      var counts = out._counts || []; delete out._counts;

      /* גיבוי ריק אינו גיבוי. שמירתו הייתה דוחקת עותק תקין מהתור
         של שבעת האחרונים — כלומר הורסת בדיוק את מה שבאנו לשמור. */
      if (!((out.טבלאות || {}).trainees || []).length) return;

      if (needFolder) {
        try { await writeFolder(dir, out); }
        catch (e) { if (window.console) console.warn('[EBBackup] כתיבה לתיקייה נכשלה', e); }
      }
      if (!needSnap) { refreshAuto(); return; }

      await putSnap({
        at: new Date().toISOString(),
        מתאמנים: (out.טבלאות.trainees || []).length,
        פירוט: counts.join(' · '),
        גודל: JSON.stringify(out).length,
        data: out
      });
      try { localStorage.setItem(AUTO_KEY, new Date().toDateString()); } catch (e) {}
      /* refreshAuto ולא render בלבד: בלי לקרוא מחדש את הרשימה, הכרטיס
         בהגדרות המשיך להציג את העותקים של אתמול. */
      refreshAuto();
    } catch (e) {
      if (window.console) console.warn('[EBBackup] גיבוי אוטומטי נכשל', e);
    }
  }

  /* =====================================================================
     גיבוי יומי לתיקייה במחשב
     ---------------------------------------------------------------------
     העותקים בדפדפן נעלמים יחד עם הדפדפן, והגיבוי הידני תלוי בזיכרון.
     כאן המאמן בוחר פעם אחת תיקייה — רצוי בתוך OneDrive — והאפליקציה
     כותבת אליה בעצמה גיבוי מלא פעם ביום. כך יש עותק על הדיסק וגם
     בענן, בלי לזכור כלום.

     File System Access API: קיים בכרום ובאדג' במחשב בלבד. בטלפון
     ובספארי הכרטיס פשוט אומר שזה לא זמין.

     ההרשאה: הדפדפן זוכר את התיקייה, אבל אחרי סגירה מלאה עשוי לבקש
     אישור מחדש, ואישור דורש לחיצה של אדם. לכן הגיבוי האוטומטי אינו
     מבקש — רק בודק. כשחסר אישור, הכרטיס מציג כפתור אחד שמאשר וכותב
     מיד. בכרום אפשר לבחור "לאפשר בכל ביקור", ואז זה לא חוזר.

     רק קבצים בשם ebfit-backup-YYYY-MM-DD.json נגזמים, ורק מעבר ל-60
     האחרונים. שום קובץ אחר בתיקייה לא נוגעים בו. */
  var DIR_DB = 'ebfit_backup_dir', DIR_KEY = 'folder', FOLDER_KEEP = 60;
  var FOLDER_ON = 'ebfit_folder_on';       // תאריך היום שבו כבר נכתב
  var FOLDER_AT = 'ebfit_folder_at';       // מתי ואיך נכתב לאחרונה
  var FOLDER_RX = /^ebfit-backup-\d{4}-\d{2}-\d{2}\.json$/;
  var FOLDER_STATE = { supported: typeof window.showDirectoryPicker === 'function', name: '', perm: '' };

  function openDirDB() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('אין IndexedDB'));
      var rq = indexedDB.open(DIR_DB, 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
    });
  }
  async function getDir() {
    try {
      var db = await openDirDB();
      var h = await asPromise(db.transaction('kv', 'readonly').objectStore('kv').get(DIR_KEY));
      db.close();
      return h || null;
    } catch (e) { return null; }
  }
  async function setDir(h) {
    var db = await openDirDB();
    await asPromise(db.transaction('kv', 'readwrite').objectStore('kv').put(h, DIR_KEY));
    db.close();
  }
  async function clearDir() {
    try {
      var db = await openDirDB();
      await asPromise(db.transaction('kv', 'readwrite').objectStore('kv').delete(DIR_KEY));
      db.close();
    } catch (e) {}
  }
  function folderToday() {
    try { return localStorage.getItem(FOLDER_ON) === new Date().toDateString(); }
    catch (e) { return false; }
  }
  function folderAt() {
    try { return localStorage.getItem(FOLDER_AT) || ''; } catch (e) { return ''; }
  }
  // מחזיר את התיקייה רק אם כבר יש הרשאת כתיבה. לא מבקש.
  async function folderReady() {
    if (!FOLDER_STATE.supported) return null;
    var h = await getDir();
    if (!h) { FOLDER_STATE.name = ''; FOLDER_STATE.perm = ''; return null; }
    FOLDER_STATE.name = h.name;
    try { FOLDER_STATE.perm = await h.queryPermission({ mode: 'readwrite' }); }
    catch (e) { FOLDER_STATE.perm = 'denied'; }
    return FOLDER_STATE.perm === 'granted' ? h : null;
  }
  function dayName() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return 'ebfit-backup-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '.json';
  }
  async function writeFolder(dir, out) {
    var name = dayName();
    var fh = await dir.getFileHandle(name, { create: true });
    var w = await fh.createWritable();
    await w.write(JSON.stringify(out, null, 2));
    await w.close();

    // גיזום: רק קבצי הגיבוי שלנו, רק מעבר ל-60 האחרונים
    try {
      var names = [];
      for await (var entry of dir.values()) {
        if (entry.kind === 'file' && FOLDER_RX.test(entry.name)) names.push(entry.name);
      }
      names.sort().reverse().slice(FOLDER_KEEP).forEach(function (n) {
        dir.removeEntry(n).catch(function () {});
      });
    } catch (e) {}

    var now = new Date();
    try {
      localStorage.setItem(FOLDER_ON, now.toDateString());
      localStorage.setItem(FOLDER_AT, now.toISOString());
      // קובץ על הדיסק הוא גיבוי לכל דבר — הכרטיס לא יתריע לשווא
      localStorage.setItem(LAST_KEY, now.toISOString());
    } catch (e) {}
    return name;
  }

  /* =====================================================================
     קובץ לכל תוכנית, שמתעדכן לבד
     ---------------------------------------------------------------------
     הגיבוי היומי הוא קובץ אחד גדול של כל המערכת, ופעם ביום. המאמן
     רוצה לפתוח תיקייה ולראות את התוכנית של כל מתאמן, כמו שהיא עכשיו.

     לכן באותה תיקייה, בתת-תיקייה "תוכניות", יש קובץ HTML אחד לכל
     מתאמן — אותו קובץ של "ייצוא תוכנית", שנפתח בכל דפדפן. הוא נכתב
     מחדש בכל שמירה שבה התוכנית שלו השתנתה, וגם כשמשיכה מהשרת מביאה
     שינוי שהמתאמן עשה בדף שלו. שתי הדרכים עוברות דרך rawSave.

     בתוך הקובץ יושבת גם התוכנית המלאה כ-JSON, ו"ייבוא תוכנית" בתיק
     המתאמן קורא אותה כמו שהיא. כלומר הקובץ הוא גם גיבוי שמשחזר
     בדיוק, ולא רק תצוגה.

     רק קובץ שהתוכן שלו השתנה נכתב — אחרת OneDrive היה מעלה שלושים
     קבצים בכל הקשה. מתאמן שנמחק מהאפליקציה: הקובץ שלו נשאר. */
  var PROG_DIR = 'תוכניות';
  var PROG_MAP = 'ebfit_prog_files';     // מזהה מתאמן ← {f: שם קובץ, h: טביעה}
  var progTimer = null, progBusy = false, progAgain = false;

  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + '.' + s.length;
  }
  function progMap() {
    try { return JSON.parse(localStorage.getItem(PROG_MAP) || '{}') || {}; } catch (e) { return {}; }
  }
  function fileSlug(name) {
    // תווים שאסורים בשם קובץ בווינדוס, ותווי בקרה
    return String(name || 'מתאמן').replace(/[\\\/:*?"<>|]+/g, ' ')
      .split('').filter(function (c) { return c.charCodeAt(0) > 31; }).join('')
      .replace(/\s+/g, ' ').trim().slice(0, 60) || 'מתאמן';
  }
  function hasPlan(t) {
    return !!((((t.program || {}).days) || []).length || (t.meals || []).length);
  }
  function progHTML(t) {
    var html = window.EBExport.build(t);
    var data = JSON.stringify({
      ebfit: 'program', v: 1, id: t.id, name: t.name || '',
      נשמר: new Date().toISOString(), program: t.program || { days: [] }, meals: t.meals || []
    }).replace(/</g, '\\u003c');
    var tag = '<script type="application/json" id="ebfit-program">' + data + '<\/script>';
    var at = html.lastIndexOf('</body>');
    return at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at);
  }

  async function syncPrograms() {
    if (progBusy) { progAgain = true; return 0; }
    if (typeof S === 'undefined' || !window.EBExport || !EBExport.build) return 0;
    var dir = await folderReady();
    if (!dir) return 0;
    progBusy = true;
    var wrote = 0;
    try {
      var sub = await dir.getDirectoryHandle(PROG_DIR, { create: true });
      var map = progMap(), used = {};
      var list = (S.trainees || []).filter(hasPlan);

      list.forEach(function (t) {
        var base = fileSlug(t.name), f = base + '.html', n = 2;
        while (used[f]) f = base + ' (' + (n++) + ').html';
        used[f] = t.id;
        t.__pf = f;
      });

      for (var i = 0; i < list.length; i++) {
        var t = list[i], f = t.__pf; delete t.__pf;
        var h = hash(f + '|' + JSON.stringify([t.name, t.goal, t.program, t.meals]));
        var old = map[t.id];
        if (old && old.h === h && old.f === f) continue;
        try {
          var fh = await sub.getFileHandle(f, { create: true });
          var w = await fh.createWritable();
          await w.write(progHTML(t));
          await w.close();
          /* שם שהשתנה: הקובץ הישן היה שלנו, ומוחקים אותו — אלא אם
             מתאמן אחר כבר יושב על השם הזה. */
          if (old && old.f && old.f !== f && !used[old.f]) {
            try { await sub.removeEntry(old.f); } catch (e) {}
          }
          map[t.id] = { f: f, h: h };
          wrote++;
        } catch (e) {
          if (window.console) console.warn('[EBBackup] כתיבת תוכנית נכשלה', t.name, e);
        }
      }
      try { localStorage.setItem(PROG_MAP, JSON.stringify(map)); } catch (e) {}
    } catch (e) {
      if (window.console) console.warn('[EBBackup] תיקיית התוכניות לא זמינה', e);
    } finally {
      progBusy = false;
    }
    if (progAgain) { progAgain = false; programsSoon(); }
    return wrote;
  }
  // נקרא מכל שמירה. ממתין רגע כדי שרצף הקשות ייכתב פעם אחת.
  function programsSoon() {
    clearTimeout(progTimer);
    progTimer = setTimeout(function () { syncPrograms(); }, 2500);
  }

  // כותב עכשיו, מתוך לחיצה. משמש גם לבחירה וגם לאישור מחדש.
  async function writeNow(dir) {
    // התוכניות לא תלויות בשרת — הן נכתבות מהמכשיר גם לפני התחברות
    try { localStorage.removeItem(PROG_MAP); } catch (e) {}
    var np = await syncPrograms();
    if (np) toast(np + ' תוכניות נשמרו בתיקייה');
    if (!window.EBSync || !EBSync.enabled() || !(EBSync.user && EBSync.user())) {
      toast('התיקייה נשמרה. הגיבוי הראשון ייכתב אחרי התחברות'); refreshAuto(); return;
    }
    try {
      toast('כותב גיבוי לתיקייה…');
      var out = await collect();
      delete out._counts;
      if (!((out.טבלאות || {}).trainees || []).length) { toast('השרת החזיר רשימה ריקה — לא נכתב גיבוי'); return; }
      var name = await writeFolder(dir, out);
      toast('הגיבוי נכתב: ' + name);
    } catch (e) {
      toast('הכתיבה לתיקייה נכשלה: ' + ((e && e.message) || 'שגיאה'));
    }
    refreshAuto();
  }

  async function pickFolder() {
    if (!FOLDER_STATE.supported) { toast('זמין רק בכרום או באדג׳ במחשב'); return; }
    var h;
    try { h = await window.showDirectoryPicker({ id: 'ebfit-backup', mode: 'readwrite', startIn: 'documents' }); }
    catch (e) { return; }   // המאמן ביטל את הבחירה
    await setDir(h);
    try { localStorage.removeItem(FOLDER_ON); } catch (e) {}
    FOLDER_STATE.name = h.name; FOLDER_STATE.perm = 'granted';
    await writeNow(h);
  }
  async function allowFolder() {
    var h = await getDir();
    if (!h) { pickFolder(); return; }
    var p;
    try { p = await h.requestPermission({ mode: 'readwrite' }); } catch (e) { p = 'denied'; }
    FOLDER_STATE.perm = p;
    if (p !== 'granted') { toast('לא ניתנה גישה לתיקייה'); refreshAuto(); return; }
    await writeNow(h);
  }
  async function forgetFolder() {
    if (!confirm('להפסיק לגבות לתיקייה? הקבצים שכבר נכתבו נשארים בה.')) return;
    await clearDir();
    FOLDER_STATE.name = ''; FOLDER_STATE.perm = '';
    refreshAuto();
  }

  function folderHTML() {
    var box = '<div class="sep" style="margin:12px 0"></div>'
      + '<div style="font-family:Heebo;font-weight:700;font-size:13.5px;margin-bottom:6px">גיבוי יומי לתיקייה במחשב</div>';
    if (!FOLDER_STATE.supported) {
      return box + '<div class="muted" style="font-size:12px;line-height:1.6">'
        + 'זמין בכרום או באדג׳ במחשב. בטלפון ובספארי הדפדפן לא מאפשר לאפליקציה לכתוב לתיקייה.</div>';
    }
    if (!FOLDER_STATE.name) {
      return box + '<div class="muted" style="font-size:12px;line-height:1.6;margin-bottom:8px">'
        + 'בוחרים פעם אחת תיקייה, רצוי בתוך OneDrive, והאפליקציה כותבת אליה גיבוי מלא פעם ביום — '
        + 'עותק על הדיסק וגם בענן, בלי לזכור כלום. בנוסף, כל תוכנית נשמרת שם כקובץ נפרד '
        + 'בתיקייה "תוכניות" ומתעדכנת לבד בכל שינוי. הגיבוי כולל הצהרות בריאות, ולכן לבחור תיקייה פרטית.</div>'
        + '<button class="btn sm" onclick="EBBackup.pickFolder()">בחירת תיקייה</button>';
    }
    var at = folderAt(), when = '';
    if (at) {
      var d = new Date(at), p = function (n) { return String(n).padStart(2, '0'); };
      when = p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    var ok = FOLDER_STATE.perm === 'granted';
    return box + '<div style="font-size:13px;line-height:1.6;margin-bottom:8px">'
      + 'תיקייה: <b>' + esc(FOLDER_STATE.name) + '</b>'
      + (when ? '<span class="muted"> · נכתב לאחרונה ' + esc(when) + '</span>' : '<span class="muted"> · עוד לא נכתב</span>')
      + '</div>'
      + '<div class="muted" style="font-size:12px;line-height:1.6;margin-bottom:8px">'
      + 'כל תוכנית נשמרת בתת-התיקייה <b>תוכניות</b> כקובץ לכל מתאמן, ומתעדכנת לבד בכל שינוי — '
      + 'שלך באפליקציה או של המתאמן בדף שלו. לשחזור: "ייבוא תוכנית" בתיק המתאמן ובחירת הקובץ.</div>'
      + (ok ? '' : '<div style="font-size:12.5px;color:var(--warn);margin-bottom:8px;line-height:1.6">'
          + 'הדפדפן צריך אישור מחדש לכתוב לתיקייה. בלי אישור הגיבוי היומי לא נכתב אליה. '
          + 'בחלון האישור אפשר לבחור "לאפשר בכל ביקור" כדי שזה לא יחזור.</div>')
      + '<div class="row" style="gap:8px;flex-wrap:wrap">'
      + (ok ? '<button class="btn sm ghost" onclick="EBBackup.allowFolder()">גיבוי לתיקייה עכשיו</button>'
            : '<button class="btn sm" onclick="EBBackup.allowFolder()">אישור וגיבוי עכשיו</button>')
      + '<button class="btn sm ghost" onclick="EBBackup.pickFolder()">החלפת תיקייה</button>'
      + '<button class="btn sm ghost" onclick="EBBackup.forgetFolder()">הפסקה</button>'
      + '</div>';
  }

  // הורדת עותק אוטומטי כקובץ, כדי שיישמר מחוץ לדפדפן
  async function download(at) {
    var rec = await getSnap(at);
    if (!rec || !rec.data) { toast('העותק לא נמצא'); return; }
    save(rec.data, 'ebfit-גיבוי-' + String(at).slice(0, 16).replace(/[:T]/g, '-') + '.json');
    try { localStorage.setItem(LAST_KEY, new Date().toISOString()); } catch (e) {}
    toast('העותק ירד');
    if (typeof render === 'function') render();
  }

  /* שחזור מעותק אוטומטי — עובר דרך אותו מייבא של הגיבוי הידני,
     כולל אזהרותיו. אין כאן מסלול שחזור שני. */
  async function restore(at) {
    var rec = await getSnap(at);
    if (!rec || !rec.data) { toast('העותק לא נמצא'); return; }
    if (typeof window.applyBackup !== 'function') { toast('המייבא לא זמין'); return; }
    window.applyBackup(rec.data);
  }

  // נקרא מ-index.html אחרי שהמסך עלה
  var AUTO_HTML = '';
  async function refreshAuto() {
    var list = await listSnaps();
    await folderReady();
    AUTO_HTML = folderHTML() + autoHTML(list);
    /* הכרטיס הזה מופיע רק בהגדרות. עד ספטמבר 2026 רץ כאן ציור של כל המסך פעם
       בשעה ובכל חזרה לאפליקציה — גם באמצע בניית תוכנית, ומחק את מה
       שהוקלד בתא. */
    if (window.VIEW === 'settings') {
      if (typeof window.renderFromSync === 'function') window.renderFromSync();
      else if (typeof render === 'function') render();
    }
  }
  function autoHTML(list) {
    if (!list.length) {
      return '<div class="muted" style="font-size:12px;margin-top:10px;line-height:1.6">'
        + 'גיבוי אוטומטי יומי פעיל. העותק הראשון ייווצר בפעם הבאה שהאפליקציה '
        + 'תיפתח עם חיבור לשרת.</div>';
    }
    var kb = function (n) { return Math.round(n / 1024) + ' KB'; };
    return '<div class="sep" style="margin:12px 0"></div>'
      + '<div style="font-family:Heebo;font-weight:700;font-size:13.5px;margin-bottom:6px">'
      + 'עותקים אוטומטיים במכשיר (' + list.length + ' מתוך ' + KEEP + ')</div>'
      + list.map(function (r) {
          var d = new Date(r.at);
          var p = function (n) { return String(n).padStart(2, '0'); };
          var when = p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes());
          return '<div class="line-item" style="align-items:center;gap:8px;padding:6px 0">'
            + '<span style="flex:1;font-size:13px">' + esc(when)
            + '<span class="muted" style="font-size:11.5px"> · ' + r.מתאמנים + ' מתאמנים · '
            + kb(r.גודל || 0) + '</span></span>'
            + '<button class="btn sm ghost" onclick="EBBackup.download(\'' + esc(r.at) + '\')">הורדה</button>'
            + '<button class="btn sm ghost" onclick="EBBackup.restore(\'' + esc(r.at) + '\')">שחזור</button>'
            + '</div>';
        }).join('')
      + '<div class="muted" style="font-size:11.5px;margin-top:8px;line-height:1.6">'
      + 'העותקים האלה יושבים בדפדפן הזה בלבד. ניקוי נתוני אתר או מחשב שאבד '
      + 'מוחק אותם יחד איתו — ולכן הם אינם מחליפים גיבוי לדיסק ולענן.</div>';
  }

  /* ---------- הכרטיס בהגדרות ---------- */
  function card() {
    var d = daysSince(), a = lastAt();
    var warn = (d === null || d > 7);
    var c = warn ? 'var(--bad)' : 'var(--ok)', cb = warn ? '217,96,90' : '176,138,90';

    return '<div class="card" style="border-color:rgba(' + cb + ',.3);background:rgba(' + cb + ',.06)">'
      + '<div class="row" style="margin-bottom:6px">'
      + '<h3 style="flex:1;font-size:15px">גיבוי</h3>'
      + '<span style="font-weight:800;font-size:12.5px;color:' + c + '">'
      + (a ? (d === 0 ? 'היום' : 'לפני ' + d + ' ימים') : 'מעולם לא') + '</span></div>'
      + '<div class="muted" style="font-size:13px;line-height:1.6;margin-bottom:12px">'
      + (warn
          ? '<b style="color:' + c + '">התוכנית החינמית של Supabase אינה מגבה כלום.</b> '
            + 'עד שיורד קובץ למחשב — אין שום עותק של הנתונים.'
          : 'הגיבוי האחרון ירד ' + esc(fmtFull(String(a).slice(0, 10))) + '.')
      + '</div>'
      + '<button class="btn" id="bk_run" onclick="EBBackup.run()">גיבוי מלא עכשיו</button>'
      + '<div class="muted" style="font-size:11.5px;margin-top:10px;line-height:1.6">'
      + 'נמשך מהשרת ולא מהמכשיר, ולכן כולל גם הצהרות בריאות, שקילות שהמתאמנים '
      + 'הזינו ודיווחי ביצוע — שלושתם אינם נמצאים בייצוא המקומי. '
      + 'לשמור בשני מקומות: כונן חיצוני וענן.</div>'
      + AUTO_HTML
      + '</div>';
  }

  window.EBBackup = { run: run, card: card, lastAt: lastAt, daysSince: daysSince,
                      auto: auto, refreshAuto: refreshAuto, list: listSnaps,
                      download: download, restore: restore,
                      pickFolder: pickFolder, allowFolder: allowFolder, forgetFolder: forgetFolder,
                      programsSoon: programsSoon, syncPrograms: syncPrograms };
})();
