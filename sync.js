/* =====================================================================
   E.B FIT — שכבת סנכרון
   ---------------------------------------------------------------------
   עקרון: המכשיר קודם. האפליקציה ממשיכה לעבוד מלא בלי רשת —
   כל הכתיבות נשמרות ב-localStorage כרגיל, והסנכרון רץ ברקע כשיש חיבור.

   איך מזוהה מה השתנה:
   שומרים תצלום (snapshot) של המצב אחרי כל סנכרון מוצלח. בסנכרון הבא
   משווים את המצב הנוכחי לתצלום — ההפרש הוא בדיוק מה שהשתנה במכשיר.
   דוחפים אותו, ואז מושכים את האמת מהשרת.

   התנגשות בין שני מכשירים: הכתיבה האחרונה מנצחת.
   ===================================================================== */
(function () {
  'use strict';

  // חותמת גרסה — index.html משווה אליה כדי לזהות קובץ ישן במטמון
  (window.EB_MOD = window.EB_MOD || {})['sync'] = 'v315';

  const CFG      = window.EBFIT_CONFIG || { URL: '', ANON: '' };
  const SNAP_KEY = 'ebfit_sync_v1';
  const ARRAYS   = ['trainees', 'sessions', 'measures', 'payments', 'daily'];
  /* daily יושב באותה טבלה כמו measures ומסומן ב-kind, כדי לא לחייב
     טבלה חדשה בשרת. במשיכה מפרידים בחזרה לפי הסימון. */
  const TABLE    = { trainees:'trainees', sessions:'sessions', measures:'measures',
                     payments:'payments', daily:'measures' };

  let sb = null;                 // לקוח Supabase
  let user = null;               // המאמן המחובר
  let adminState = 'unknown';    // unknown / allowed / denied
  let adminToken = '';
  let timer = null;              // דיבאונס
  let pending = false;           // יש שינוי שעוד לא נשלח
  let running = false;
  let lastError = null;
  let failCount = 0;             // נכשלות ברצף — ממתינים לפני ניסיון נוסף
  let resolveAuthReady;
  const authReady = new Promise(resolve => { resolveAuthReady = resolve; });

  const DEBUG = true;
  function log() {
    if (DEBUG && window.console) console.log.apply(console, ['[EBSync]'].concat([].slice.call(arguments)));
  }
  function logError() {
    if (!DEBUG || !window.console) return;
    const args = [].slice.call(arguments).map(value => {
      if (!value || typeof value !== 'object') return value;
      return { code: value.code, message: value.message, details: value.details, hint: value.hint };
    });
    console.error.apply(console, ['[EBSync]'].concat(args));
  }

  const enabled = () => !!(CFG.URL && CFG.ANON);

  /* ---------- מי המאמן, גם כשאין רשת ----------
     הזהות נשמרת במכשיר לצד הטוקן. בלעדיה, פתיחה של האפליקציה בלי
     חיבור הציגה מסך התחברות: בדיקת ההרשאה נכשלה ברשת, user נשאר ריק,
     ו-render החליט שאין מאמן מחובר. המאמן ראה "נתקע" ולא הצליח להגיע
     לתוכניות — למרות שכל הנתונים יושבים אצלו במכשיר.

     כישלון רשת אינו דחיית הרשאה. כשיש טוקן שמור והבדיקה נפלה ברשת,
     ממשיכים עם הזהות השמורה במצב "לא אומת", האפליקציה עובדת מקומית,
     והבדיקה חוזרת ברגע שיש חיבור. דחייה אמיתית מהשרת (בלי שורה) עדיין
     מוחקת את הטוקן ומחזירה למסך ההתחברות. */
  const USER_KEY = 'ebfit_admin_user';
  function cacheUser(u) {
    try { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); } catch (e) {}
  }
  function cachedUser() {
    try { const raw = localStorage.getItem(USER_KEY); const u = raw ? JSON.parse(raw) : null;
          return (u && u.id) ? u : null; } catch (e) { return null; }
  }

  async function checkAdmin() {
    if (!sb || !adminToken) { adminState = 'denied'; return false; }
    const { data, error } = await sb.rpc('admin_session');
    if (error) {
      adminState = 'unknown';
      logError('admin check failed', error);
      throw error;
    }
    user = data && data[0] ? { id: data[0].admin_id, email: data[0].email } : null;
    adminState = user ? 'allowed' : 'denied';
    if (!user) { adminToken = ''; cacheUser(null); }
    else cacheUser(user);
    log('database admin check', { allowed: adminState === 'allowed', userId: user && user.id });
    return adminState === 'allowed';
  }

  /* ---------- המרה בין מבנה האפליקציה למבנה השרת ---------- */
  // מתאמן: name/goal/program משותפים עם המתאמן, כל השאר ב-private.
  /* mealsSelf, health ו-weighins נקראים מהשרת ולעולם לא נדחפים אליו —
     המתאמן כותב אותם דרך RPC משלו, ודחיפה מכאן הייתה מוחקת
     את ההצהרה ואת השקילות שהוא הזין. */
  /* termsAccepted נקרא מ-session_state ושייך לאותה משפחה: נקרא מהשרת
     ולעולם לא נדחף אליו. בלי שהוא ברשימה הזאת הוא נפל ל-private,
     כלומר נכתב חזרה כעותק שני של אישור שהמתאמן נתן — מקור אמת כפול
     לרשומה משפטית. */
  const SHARED = ['id', 'name', 'goal', 'program', 'status', 'files', 'meals', 'mealsSelf',
                  'mealsCustom', 'habitsLog', 'foodLog', 'exercisesSelf', 'health', 'weighins', 'termsAccepted',
                  'checkins', 'setupState'];

  /* גרסת האפליקציה בכל שורה שנדחפת. בשרת (min-client-version.sql)
     שמירה בלי גרסה עדכנית נדחית — כך מכשיר שנשכח פתוח עם גרסה ישנה
     לא יכול יותר לכתוב עותק ישן מעל נתונים חדשים. 1.10.2026 מכשיר כזה
     מחק שוב ושוב תאריכי לידה והחזיר תוכנית לגרסה ישנה, אחרי שכל
     התיקונים כבר עלו — הם פשוט לא רצו בו. */
  const APPVER = () => String(window.EB_APP_VER || '');
  function traineeToRow(t) {
    const priv = {};
    for (const k in t) {
      if (SHARED.includes(k)) continue;
      if (k.charAt(0) === '_') continue;   // שדות שרת (_token, _username...) — לא נשמרים ב-private
      priv[k] = t[k];
    }
    priv.appVer = APPVER();
    return {
      id: t.id,
      trainer_id: user.id,
      name: t.name || '',
      goal: t.goal || null,
      /* fig — איזו דמות דף המתאמן מצייר בהדמיות (גבר/אישה). בתוך התוכנית
         ולא בעמודה משלה: trainee_program כבר מחזיר אותה, בלי SQL חדש */
      program: Object.assign({}, t.program || { days: [] }, { fig: t.gender === 'נקבה' ? 'f' : 'm' }),
      files: t.files || [],
      meals: t.meals || [],
      status: t.status || 'active',
      private: priv
      /* deleted לא נשלח, ובכוונה. הוא היה נשלח כ-false בכל דחיפה,
         ולכן מכשיר עם עותק ישן החזיר לחיים כל מה שנמחק במכשיר אחר:
         המחיקות לא התפשטו — הן בוטלו. זה מה שהחזיר את הכפילויות
         שוב ושוב אחרי שנמחקו.

         בעמודה יש default false, ולכן רשומה חדשה נוצרת פעילה כרגיל,
         ורשומה שנמחקה נשארת מחוקה עד שמישהו יחזיר אותה במפורש. */
    };
  }
  /* "התקבל אישור רופא" הוא סימון של המאמן (private.healthCert). הוא מוצג דרך
     health.certFile, ולכן מוחזר לשם בכל משיכה — ההצהרה עצמה לא משתנה בשרת. */
  function healthWithCert(r) {
    const c = (r.private || {}).healthCert, h = r.health || null;
    if (!c || !c.at) return h;
    return Object.assign({}, (h && typeof h === 'object') ? h : {}, { certFile: 'confirmed', certAt: c.at });
  }
  function traineeFromRow(r) {
    return Object.assign({}, r.private || {}, {
      id: r.id,
      name: r.name,
      goal: r.goal,
      program: r.program || { days: [] },
      files: r.files || [],
      meals: r.meals || [],
      mealsSelf: r.meals_self || [],
      exercisesSelf: r.exercises_self || [],
      health: healthWithCert(r),
      /* אישור התקנון יושב ב-session_state, אותו בלוב שהמתאמן כותב
         דרך trainee_save_state. הוא נקרא לכאן ולעולם לא נדחף חזרה:
         traineeToRow אינו כולל את העמודה, ולכן שמירה של המאמן
         משאירה אותה — כמו health ו-weighins. */
      termsAccepted: (r.session_state || {}).terms || null,
      // ארוחות שהמתאמן בנה בעצמו בדף שלו — לקריאה בלבד, כמו termsAccepted
      mealsCustom: (r.session_state || {}).myMeals || [],
      // סימוני "אכלתי" וההרגלים שהמתאמן סימן בדף שלו — לקריאה בלבד
      habitsLog: (r.session_state || {}).habits || null,
      foodLog: (r.session_state || {}).foodLog || null,   // "אכלתי משהו שלא בתפריט"
      checkins: (r.session_state || {}).checkins || [],   // צ׳ק-אין חודשי — לקריאה בלבד
      /* צעדים ראשונים בדף המתאמן: כניסה אחרונה, מסך הבית, תזכורות, אימון ראשון.
         לקריאה בלבד, כמו termsAccepted */
      setupState: (r.session_state || {}).setup || null,
      weighins: r.weighins || [],
      status: r.status,
      _token: r.access_token,
      _tokenActive: r.access_active,
      _username: r.username || ''
    });
  }

  function childToRow(o) {
    const data = {};
    for (const k in o) {
      if (k === 'id' || k === 'traineeId' || k === 'date') continue;
      data[k] = o[k];
    }
    data.appVer = APPVER();
    return {
      id: o.id,
      trainer_id: user.id,
      trainee_id: o.traineeId,
      // תאריך מקומי, לא UTC — ראה ההערה ב-index.html ליד isoOf
      date: o.date || (function(){ const d=new Date();
        return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })(),
      data: data
      // ראה ההערה ב-traineeToRow: deleted אינו נשלח מאותה סיבה
    };
  }
  function childFromRow(r) {
    return Object.assign({}, r.data || {}, {
      id: r.id, traineeId: r.trainee_id, date: r.date
    });
  }

  function dailyToRow(o) {
    const r = childToRow(o);
    r.data.kind = 'daily';
    return r;
  }
  const MAP = {
    trainees: { to: traineeToRow, from: traineeFromRow },
    sessions: { to: childToRow,   from: childFromRow },
    measures: { to: childToRow,   from: childFromRow },
    payments: { to: childToRow,   from: childFromRow },
    daily:    { to: dailyToRow,   from: childFromRow }
  };

  /* ---------- תצלום המצב האחרון שסונכרן ---------- */
  function readSnap() {
    try { return JSON.parse(localStorage.getItem(SNAP_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function writeSnap(snap) {
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(snap)); } catch (e) {}
  }

  /* ---------- מונה גרסה לכל שורה ----------
     "הכתיבה האחרונה מנצחת" מומש לפי סדר הדחיפה ולא לפי גרסה, ולכן
     מכשיר שמחזיק עותק ישן ניצח נתונים טריים יותר. ב-15.9.2026 זה
     קרה שלוש פעמים באותו יום: המין של אחד-עשר מתאמנים נמחק והוחזר
     שוב ושוב, ובכל פעם חזר בדיוק אותו מצב ישן. באותו יום כך גם
     התאפסה תוכנית שלמה, שעות אחרי שהוחזרה.

     מונה ולא שעון, ובכוונה: שעוני שני מכשירים אינם מסונכרנים, והפרש
     של דקות היה הופך את ההגנה להימור. מונה עולה רק כשמישהו כותב,
     והשוואה בין שני מונים אינה תלויה בשום שעון.

     הכלל: דוחפים רק אם השרת לא התקדם מאז המשיכה שלנו. אם התקדם —
     המכשיר הזה מפגר לגבי השורה הזאת, והמשיכה שמיד אחרי תביא את
     הגרסה החדשה.

     ההבדל מהניסיון שנכשל ב-v133: שם הושווה updated_at של השרת, והוא
     משתנה בכל כתיבה — כולל כתיבה שלנו וכולל תיקון ידני במסד. לכן
     גם שמירה חיה של המאמן נראתה כמו התנגשות ודולגה, והתוכנית שהרגע
     נשמרה נמחקה. כאן הבסיס להשוואה הוא המונה שראינו במשיכה האחרונה,
     ולכן שמירה על מכשיר מעודכן תמיד עוברת.

     rev יושב בתוך private/data שכבר מסונכרנים — בלי מיגרציה בשרת.
     שורה בלי מונה נחשבת 0, ולכן ההגנה תופסת מיד גם על הנתונים
     הקיימים, בלי צעד המרה. */
  const REVCOL = { trainees:'private', sessions:'data', measures:'data',
                   payments:'data', daily:'data' };

  /* JSON עם מפתחות ממוינים — כדי ששני עותקים של אותה תוכנית ייראו זהים
     גם כשהשרת (jsonb) החזיר את המפתחות בסדר אחר */
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined)
        .map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }

  function revOf(o) {
    const n = Number(o && o.rev);
    return (isFinite(n) && n > 0) ? n : 0;
  }
  // המונה שראינו במשיכה האחרונה, מתוך התצלום
  function baseRev(prevJson) {
    if (!prevJson) return 0;
    try { return revOf(JSON.parse(prevJson)); } catch (e) { return 0; }
  }
  /* טהורה בכוונה, כמו partitionGone: זו ההחלטה שקובעת אם עריכה
     נכתבת או נזרקת, והיא חייבת להיבדק בלי שרת. */
  /* הבסיס נבדק פעמיים: בתצלום, וגם במונה שהשורה עצמה נושאת. התצלום
     יושב ב-localStorage ומשותף לכל החלונות של אותו מכשיר, אבל S חי
     בזיכרון של כל חלון בנפרד. חלון שעמד ברקע עם עותק ישן קרא תצלום
     טרי שחלון אחר כתב, ונראה כאילו הוא מעודכן — וכך באוקטובר 2026
     אותו תשלום ואותן שתי תוכניות חזרו לגרסה ישנה שלוש פעמים, גם אחרי
     שהשרת חסם גרסאות ישנות של האפליקציה. המונה שבשורה שייך לחלון. */
  function splitByRev(rows, prev, srv) {
    const send = [], stale = [];
    (rows || []).forEach(o => {
      const s = srv ? srv[o.id] : undefined;
      if (s === undefined || s === null) { send.push(o); return; }  // חדשה, או אין מידע
      if (s > baseRev(prev && prev[o.id]) || s > revOf(o)) stale.push(o.id);
      else send.push(o);
    });
    return { send: send, stale: stale };
  }

  /* ---------- מצבות מחיקה ----------
     רשימת מזהים שהמאמן מחק במפורש, לפי טבלה. נכתבת ברגע המחיקה
     ונקראת בדחיפה, והיא ההבדל היחיד בין מחיקה לבין רשימה שהתכווצה.

     יושבת ב-localStorage ולא ב-S: היא מצב סנכרון ולא נתון של
     המאמן, ואין שום סיבה שתסתנכרן למכשיר אחר. מכשיר שמחק — הוא
     זה שידחוף את המחיקה.

     נשמרת עד שהמחיקה הצליחה בשרת, כדי שמחיקה שנעשתה אופליין לא
     תלך לאיבוד ותהפוך בסנכרון הבא ל"רשימה שהתכווצה". */
  const TOMB_KEY = 'ebfit_sync_tombs';
  function readTombs() {
    try { return JSON.parse(localStorage.getItem(TOMB_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function writeTombs(t) {
    try { localStorage.setItem(TOMB_KEY, JSON.stringify(t)); } catch (e) {}
  }
  /* נקראת מ-index.html ברגע שהמאמן מאשר מחיקה */
  function tomb(table, ids) {
    if (!table || !ids) return;
    const list = Array.isArray(ids) ? ids : [ids];
    if (!list.length) return;
    const t = readTombs();
    t[table] = t[table] || {};
    list.forEach(id => { if (id) t[table][id] = Date.now(); });
    writeTombs(t);
    log('tomb', { table: table, ids: list });
  }
  /* מי מהנעדרים נמחק בכוונה ומי סתם נעדר. טהורה בכוונה — זו
     ההחלטה שמוחקת נתונים, והיא חייבת להיות ניתנת לבדיקה בלי שרת. */
  function partitionGone(gone, tombs, table) {
    const mark = (tombs && tombs[table]) || {};
    const wanted = [], unknown = [];
    (gone || []).forEach(id => { (mark[id] ? wanted : unknown).push(id); });
    return { wanted: wanted, unknown: unknown };
  }
  function clearTombs(table, ids) {
    const t = readTombs();
    if (!t[table]) return;
    ids.forEach(id => { delete t[table][id]; });
    if (!Object.keys(t[table]).length) delete t[table];
    writeTombs(t);
  }
  /* חתימת שורה בלי המונה — הדחיפה מעלה את rev על האובייקט החי, וזה
     לא שינוי של המאמן */
  let RUN_START_SIG = null, RUN_START_PREFS = null, KEPT = null;
  /* ההגדרות כפי שהגיעו מהשרת במשיכה האחרונה — הבסיס לדחיפה הבאה */
  let PULLED_PREFS = null;
  /* התצלום של מה שהשרת החזיר, לפני שהאפליקציה חישבה ממנו יעדים מחדש,
     ומעקב אחרי שורות שיוצאות שונות אחרי כל סבב (ראה run) */
  let PULLED_SNAP = null, PULLED_JSON = null;
  /* מפסק (ראה run): לכל מתאמן — מה המכשיר הזה כתב לאחרונה בשדות המחושבים,
     וכמה פעמים בשעה מכשיר אחר כתב שם משהו אחר */
  const DERIVED = {};                       // מזהה → { n, at }
  const SENT = {};                          // מזהה → canon של השדות המחושבים שנכתבו
  /* ערכים שחושבו מיד אחרי המשיכה האחרונה בחלון הזה — רק הם נשלחים. ערכים
     שנשארו ב-S מהפעלה קודמת, או מחלון שעמד ברקע, עלולים להיות ישנים. */
  let FRESH = {};
  /* ניסיון שלא הצליח: אותו ערך לא נשלח שוב מיד (לולאה), אלא בסנכרון הרגיל
     ובהמתנה שגדלה; הסרה של יעד יומי — אף פעם, עד שהערך משתנה */
  const TRIED = {};                         // מזהה → { v, n, until }
  let DERIVED_OFF = false;                  // השרת דחה גרסה — עד הטעינה הבאה
  /* שורות המתאמנים כפי שהחלון הזה משך אותן בפעם האחרונה. התצלום משותף לכל
     החלונות במכשיר (localStorage), ולכן הוא לא אומר על מה מבוססת השורה של
     החלון הזה — זה כן. */
  let BASE_JSON = {};
  const DERIVED_MAX = 3, DERIVED_WINDOW = 3600000;
  const pickDerived = prog => { const o = {}; DFIELDS.forEach(k => { if (prog && prog[k] !== undefined) o[k] = prog[k]; }); return canon(o); };
  /* השדות שהאפליקציה של המאמן מחשבת בעצמה בתוך התוכנית (refreshTargets) */
  const DFIELDS = ['targets', 'wplan', 'fig'];
  function stripDerived(x) {
    const c = JSON.parse(JSON.stringify(x || {}));
    delete c.rev; delete c.appVer; delete c._base;     // _base אינו תוכן — שורה ששונה רק בו לא נשלחת כשורה שלמה
    if (c.program && typeof c.program === 'object') DFIELDS.forEach(k => { delete c.program[k]; });
    return canon(c);
  }
  /* השורה שונה מהתצלום רק במה שמחושב (ובמונה) — ולא בשום דבר שמישהו הקליד */
  function derivedOnly(prevJson, o) {
    try { return stripDerived(JSON.parse(prevJson)) === stripDerived(o); } catch (e) { return false; }
  }
  /* שולחים ערכים מחושבים רק כשכל מה שמחשב אותם נטען, ובגרסה של האפליקציה.
     מודול שלא עלה, או קובץ ישן מהמטמון, מחשבים אחרת — ואסור שזה יגיע למתאמן. */
  function derivedReady() {
    const v = APPVER(), m = window.EB_MOD || {};
    return !DERIVED_OFF && !!v && !!(window.EBMetrics && window.EBTargets && window.EBWPlan && window.EBCardio && window.EBAnalyze && window.EBWLog && EBWLog.weekSessions)
      && ['metrics', 'targets', 'weight-plan', 'cardio', 'analysis', 'wlog'].every(k => m[k] === v);
  }
  function markTried(id, v, kind) {
    const prev = TRIED[id] && TRIED[id].v === v ? TRIED[id].n : 0, n = prev + 1;
    TRIED[id] = { v: v, n: n, until: kind === 'never' ? Infinity : kind === 'race' ? 0 : Date.now() + Math.min(n, 5) * 60000 };
  }
  /* מה שהדחיפה כותבת בשורת מתאמן, בלי המונה, הגרסה והערכים המחושבים */
  function rowCore(r0) {
    const r = JSON.parse(JSON.stringify(r0 || {}));
    delete r.trainer_id;
    if (r.private) { delete r.private.rev; delete r.private.appVer; }
    if (r.program) DFIELDS.forEach(k => { delete r.program[k]; });
    return canon(r);
  }
  function pushCore(x) {
    try { return rowCore(traineeToRow(JSON.parse(JSON.stringify(x || {})))); }
    catch (e) { return '#' + Math.random(); }
  }
  /* חתימה קצרה (53 ביט) — נשמרת בכל שורת מתאמן במכשיר */
  function hash53(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  const progCore = pr => { const c = Object.assign({}, pr || { days: [] }); DFIELDS.forEach(k => { delete c[k]; }); return canon(c); };
  function derivedHeld(id) {
    const d = DERIVED[id];
    return !!(d && Date.now() - d.at <= DERIVED_WINDOW && d.n >= DERIVED_MAX);
  }
  function rowSig(o) {
    if (!o || typeof o !== 'object') return '';
    const c = Object.assign({}, o); delete c.rev; delete c._base;
    return canon(c);
  }
  /* חתימה ועותק של כל שורה בתחילת הסנכרון. העותק נחוץ כדי לדעת אילו
     שדות נערכו — רק הם גוברים על השרת, ולא השורה כולה: מכשיר עם
     עותק ישן ששינה שדה אחד לא יחזיר איתו שדות ישנים אחרים. */
  function sigOf(state) {
    const out = {};
    ARRAYS.forEach(k => {
      out[k] = {};
      (state[k] || []).forEach(o => {
        if (o && o.id) out[k][o.id] = { sig: rowSig(o), obj: JSON.parse(JSON.stringify(o)) };
      });
    });
    return out;
  }
  /* גרסת השרת + רק השדות שנערכו מקומית מאז תחילת הסנכרון */
  function mergeEdited(srv, start, local) {
    if (!srv || !start) return local;
    const out = Object.assign({}, srv);
    Object.keys(Object.assign({}, start, local)).forEach(key => {
      if (key === 'rev') return;
      if (canon(local[key]) === canon(start[key])) return;
      if (local[key] === undefined) delete out[key]; else out[key] = local[key];
    });
    return out;
  }

  /* ---------- הגדרות: רק מה שנערך כאן ----------
     ההגדרות נשמרות בשרת כגוש אחד. עד v252 הדחיפה שלחה את כל הגוש בכל
     שינוי — ומכשיר או חלון שנשאר פתוח עם עותק ישן דרס בכל שמירה את מה
     שמכשיר אחר הוסיף בינתיים. 3.10.2026 כך נעלמו פעמיים סרטונים מהטיוטה.
     עכשיו נשלחים רק המפתחות שהשתנו במכשיר הזה מאז הסנכרון האחרון (base),
     על גבי מה שיש בשרת כרגע. בלי base (סנכרון ראשון במכשיר) השרת גובר,
     ומהמכשיר נכנס רק מה שאין בשרת בכלל. */
  /* רשימת הסרטונים מתאחדת תרגיל-תרגיל ולא כגוש: סרטון שעלה כאן לא מוחק
     סרטון שעלה באותו זמן ממכשיר אחר */
  function mergeKeys(server, base, local) {
    const b = base || {}, l = local || {}, o = Object.assign({}, server || {});
    Object.keys(Object.assign({}, b, l)).forEach(k => {
      if (canon(l[k]) === canon(b[k])) return;
      if (l[k] === undefined) delete o[k]; else o[k] = l[k];
    });
    return o;
  }
  function mergePrefs(server, base, local) {
    const out = {};
    ['settings', 'features'].forEach(part => {
      const srv = (server && server[part]) || {}, loc = (local && local[part]) || {};
      if (!base) { out[part] = Object.assign({}, loc, srv); return; }
      const b = base[part] || {}, o = Object.assign({}, srv);
      Object.keys(Object.assign({}, b, loc)).forEach(k => {
        if (k === 'apiKey') return;
        if (canon(loc[k]) === canon(b[k])) return;          // לא נערך כאן
        if (loc[k] === undefined) delete o[k];
        else o[k] = k === 'exVideos' ? mergeKeys(srv[k], b[k], loc[k]) : loc[k];
      });
      delete o.apiKey;
      out[part] = o;
    });
    return out;
  }

  function snapshotOf(state) {
    const out = {};
    ARRAYS.forEach(k => {
      out[k] = {};
      (state[k] || []).forEach(o => { out[k][o.id] = JSON.stringify(o); });
    });
    out._prefs = JSON.stringify({ settings: state.settings, features: state.features });
    return out;
  }

  /* ---------- אתחול ---------- */
  function init() {
    log('init', { enabled: enabled(), hasUrl: !!CFG.URL, hasKey: !!CFG.ANON, hasClient: !!sb });
    if (!enabled()) { log('disabled: URL or ANON is missing'); return false; }
    if (sb) return true;
    if (typeof supabase === 'undefined') {
      lastError = 'ספריית Supabase לא נטענה';
      logError(lastError);
      return false;
    }
    try { adminToken = localStorage.getItem('ebfit_admin_token') || ''; } catch (e) {}
    const headers = adminToken ? { 'x-admin-token': adminToken } : {};
    sb = supabase.createClient(CFG.URL, CFG.ANON, { global: { headers: headers } });
    checkAdmin().then(() => {
      resolveAuthReady(user);
      paint();
      if (typeof window.render === 'function') window.render();
      if (user) schedule(800);
    }).catch(e => {
      lastError = (e && e.message) || String(e);
      logError('database session check failed', e);
      /* אין רשת אבל יש טוקן וזהות שמורה — ממשיכים לעבוד מהמכשיר */
      const known = adminToken ? cachedUser() : null;
      if (known) { user = known; adminState = 'offline';
                   log('offline start — working from device', { userId: known.id }); }
      resolveAuthReady(user);
      paint();
      if (typeof window.render === 'function') window.render();
    });
    window.addEventListener('online', () => {
      /* חזרה לרשת: קודם מאמתים את ההרשאה שלא נבדקה, ורק אז מסנכרנים */
      if (adminState !== 'allowed' && adminToken) {
        checkAdmin().then(() => { paint(); if (typeof window.render === 'function') window.render(); schedule(500); })
                    .catch(() => paint());
        return;
      }
      schedule(500);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) schedule(1500);
    });
    /* חלון זה פוחז מוקד בלי שינוי נראות — למשל שני חלונות זה לצד זה.
       בלי זה לוח הניהול היה נשאר ישן כל עוד לא מקליקים עליו. */
    window.addEventListener('focus', () => schedule(800));

    /* משיכה יזומה בזמן שהמאמן מסתכל, לא כל הזמן: מתאמנים כותבים
       לשרת דרך RPC משלהם — שקילות, ארוחות, הצהרות, דיווחי ביצוע
       וגם עריכת תוכנית. כשהחלון מוסתר אין טעם למשוך, ואחרי כישלון
       schedule() ממילא ממתין. */
    setInterval(() => {
      if (document.hidden || !user || running) return;
      schedule(0);
    }, 120000);
    return true;
  }

  /* ---------- אימות ---------- */
  async function signIn(email, pass) {
    log('signIn started', { email: email ? String(email).trim().toLowerCase() : '', passwordLength: String(pass || '').length });
    if (!init()) throw new Error(lastError || 'הסנכרון לא מוגדר');
    const { data, error } = await sb.rpc('admin_login', { p_email: email, p_password: pass });
    if (error) { logError('database admin login failed', error); throw error; }
    if (!data || !data[0] || !data[0].token) throw new Error('פרטי מנהל שגויים');
    adminToken = data[0].token;
    try { localStorage.setItem('ebfit_admin_token', adminToken); } catch (e) {}
    sb = supabase.createClient(CFG.URL, CFG.ANON, { global: { headers: { 'x-admin-token': adminToken } } });
    user = { id: data[0].admin_id, email: data[0].email };
    cacheUser(user);
    adminState = 'allowed';
    log('database admin login accepted');
    await checkAdmin();
  }
  async function traineeLogin(identifier, pass) {
    log('trainee login started', { identifier: identifier ? String(identifier).trim().toLowerCase() : '' });
    if (!init()) throw new Error(lastError || 'הסנכרון לא מוגדר');
    const { data, error } = await sb.rpc('trainee_login', {
      p_username: identifier,
      p_password: pass
    });
    if (error) { logError('trainee login failed', error); throw error; }
    if (!data || !data.length || !data[0].token) throw new Error('פרטי הכניסה אינם נכונים');
    log('trainee login accepted');
    return data[0];
  }
  async function signUp(email, pass) {
    log('signUp started', { email: email ? String(email).trim().toLowerCase() : '' });
    if (!init()) throw new Error(lastError || 'הסנכרון לא מוגדר');
    const { data, error } = await sb.auth.signUp({ email, password: pass });
    if (error) { logError('signUp failed', error); throw error; }
    if (data && data.session && data.user) user = data.user;
    log('signUp accepted by Supabase');
    if (data && data.session) await checkAdmin();
    return data;
  }
  async function signOut() {
    log('signOut started');
    if (!sb) return;
    try { await sb.rpc('admin_logout'); } catch (e) {}
    try { localStorage.removeItem('ebfit_admin_token'); } catch (e) {}
    adminToken = ''; user = null; adminState = 'denied'; cacheUser(null);
    try { localStorage.removeItem(SNAP_KEY); } catch (e) {}
    log('signOut completed');
  }

  /* ---------- הסנכרון עצמו ---------- */
  function schedule(ms) {
    if (!enabled() || !user) return;
    /* אחרי כישלון לא מנסים שוב מיד — ממתינים לפי מספר הכישלונות,
       אחרת טיימר ה-45s יורה לחלל האוויר כל פעם מחדש. */
    if (failCount > 0) {
      const backoff = Math.min(failCount, 5) * 30000;   // ‎30s,60s,...2.5m
      if (ms == null || ms < backoff) ms = backoff;
    }
    clearTimeout(timer);
    timer = setTimeout(() => { run().catch(() => {}); }, ms == null ? 2000 : ms);
    pending = true;
  }
  /* יציאה מהאפליקציה: שולחים עכשיו ולא בעוד שנייה. בטלפון דף ברקע
     נעצר, והשינוי האחרון היה נשאר במכשיר עד הפתיחה הבאה. */
  function flush() {
    if (!pending || !enabled() || !user) return;
    // סנכרון כבר רץ — הטיימר שמחכה אחריו ישלח; לא מבטלים אותו
    if (running) return;
    clearTimeout(timer);
    run().catch(() => {});
  }

  async function run() {
    if (!sb || !user || running || !navigator.onLine) {
      log('run skipped', { hasClient: !!sb, signedIn: !!user, running: running, online: navigator.onLine });
      return;
    }
    log('sync started', { userId: user.id });
    running = true; pending = false; lastError = null; paint();
    try {
      if (!(await checkAdmin())) {
        lastError = 'אין הרשאת מנהל לחשבון הזה';
        if (typeof window.render === 'function') window.render();
        return;
      }
      const snap = readSnap();
      RUN_START_SIG = sigOf(window.S); KEPT = null; PULLED_SNAP = null; PULLED_JSON = null;
      try { RUN_START_PREFS = JSON.parse(JSON.stringify(window.S.settings || {})); } catch (e) { RUN_START_PREFS = null; }
      const skipped = await push(snap);
      await pull();
      /* ---------- מה שהאפליקציה חישבה ממה שנמשך ----------
         המשיכה נגמרת בשמירה, והשמירה מחשבת מחדש את היעדים היומיים, את
         יעד המשקל השבועי ואת הדמות (refreshTargets ב-index.html) — ממה
         שהגיע עכשיו: שקילה של מתאמן, מדידה ממכשיר אחר, גרסה חדשה של
         האפליקציה. עד נובמבר 2026 התצלום צולם אחרי החישוב, ולכן המספרים
         החדשים נרשמו כ"כבר בשרת" ולא נשלחו לעולם: 28.11.2026 יעד המשקל
         השבועי היה במכשיר אצל 20 מתאמנים ובשרת אצל אף אחד, ויעד קלורי
         שהשתנה אחרי שקילה לא הגיע למתאמן עד שהמאמן ערך אותו ביד.
         עכשיו התצלום הוא מה שהשרת החזיר, ושורה שיצאה אחרת נשלחת מיד. */
      const pulled = PULLED_SNAP || snapshotOf(window.S);
      PULLED_SNAP = null;
      const after = snapshotOf(window.S), pt = pulled.trainees || {}, nt = after.trainees || {};
      const derived = Object.keys(nt).filter(id => pt[id] !== undefined && pt[id] !== nt[id]);
      /* מפסק: שני מכשירים בגרסאות שמחשבות אחרת כותבים זה מעל זה. הסימן: מה
         שהגיע מהשרת בשדות המחושבים שונה ממה שהמכשיר הזה כתב שם בעצמו — מישהו
         אחר כתב אחריו. שקילה של מתאמן לא נספרת (היא לא נוגעת בשדות האלה).
         אחרי DERIVED_MAX פעמים בשעה המכשיר הזה מפסיק לכתוב את המתאמן הזה עד
         שתעבור השעה. */
      const nowMs = Date.now(), held = [];
      const live = {}; (window.S.trainees || []).forEach(o => { if (o && o.id) live[o.id] = o; });
      FRESH = {};
      derived.forEach(id => { if (live[id]) FRESH[id] = pickDerived(live[id].program); });
      derived.forEach(id => {
        let srvProg = null; try { srvProg = (JSON.parse((PULLED_JSON && PULLED_JSON[id]) || pt[id]) || {}).program; } catch (e) {}
        if (SENT[id] !== undefined && pickDerived(srvProg) !== SENT[id]) {
          let d = DERIVED[id];
          if (!d || nowMs - d.at > DERIVED_WINDOW) d = DERIVED[id] = { n: 0, at: nowMs };
          d.n++;
        }
        if (derivedHeld(id)) held.push(id);
      });
      /* שורה מוחזקת נשארת "שונה" מהתצלום: pushDerived מדלג עליה, אבל עריכה
         אמיתית בה (לא רק ערכים מחושבים) עדיין נשלחת כרגיל */
      if (held.length) logError('recomputed rows keep changing — holding them for now', { rows: held.length });
      writeSnap(pulled);
      /* סנכרון נוסף מיד רק בשביל ערך שעוד לא נוסה. ערך שנוסה ולא נכתב מחכה
         לסנכרון הרגיל — אחרת שגיאה קבועה הייתה מסנכרנת בלי הפסקה */
      const toSend = derived.filter(id => held.indexOf(id) < 0 && !(TRIED[id] && TRIED[id].v === FRESH[id]));
      if (toSend.length && derivedReady()) {
        log('recomputed rows to send', { rows: toSend.length });
        pending = true;
        setTimeout(() => schedule(300), 0);
      }
      /* בתצלום נרשמות ההגדרות של השרת ולא של המכשיר. מפתח שנוצר במכשיר
         בזמן שהסנכרון רץ (אחרי הדחיפה) לא הגיע לשרת — אם התצלום ירשום
         אותו כ"מסונכרן", הוא לא יישלח לעולם. 3.10.2026 כך מפתח רשימת
         הטיוטות נשאר רק במכשיר אחד. */
      if (PULLED_PREFS) {
        const sn = readSnap();
        sn._prefs = JSON.stringify(PULLED_PREFS);
        writeSnap(sn);
        const mine = Object.assign({}, window.S.settings); delete mine.apiKey;
        const theirs = Object.assign({}, PULLED_PREFS.settings || {}); delete theirs.apiKey;
        if (canon(mine) !== canon(theirs) || canon(window.S.features || {}) !== canon(PULLED_PREFS.features || {})) {
          pending = true; setTimeout(() => schedule(300), 0);
        }
      }
      /* שורות שנערכו בזמן הסנכרון: בתצלום נרשמת גרסת השרת (או כלום, אם
         נוצרו עכשיו), כדי שהדחיפה הבאה תזהה אותן כשינוי ותשלח */
      const kept = KEPT || {};
      const keptN = Object.keys(kept).reduce((a, k) => a + Object.keys(kept[k]).length, 0);
      if (keptN) {
        const sn = readSnap();
        Object.keys(kept).forEach(k => {
          sn[k] = sn[k] || {};
          Object.keys(kept[k]).forEach(id => {
            if (kept[k][id] == null) delete sn[k][id]; else sn[k][id] = kept[k][id];
          });
        });
        writeSnap(sn);
        log('kept local edits made during sync', { rows: keptN });
        pending = true;
        setTimeout(() => schedule(300), 0);
      }
      RUN_START_SIG = null; KEPT = null;
      localStorage.setItem('ebfit_sync_at', new Date().toISOString());
      failCount = 0;
      log('sync completed');
      /* מחיקה חשודה שדולגה: הסנכרון הצליח, ולכן זו הודעה ולא שגיאה.
         היא מוצגת פעם אחת, אחרי שהמשיכה כבר סגרה את הפער. */
      if (skipped && typeof window.toast === 'function') {
        if (skipped.deletes && skipped.deletes.length) {
          window.toast('הסנכרון הושלם. דילגתי על מחיקה של ' + skipped.deletes.join(', ')
            + ' — היא נראתה כמו רשימה שהתכווצה ולא כמו מחיקה שלך. שום דבר לא נמחק.');
        }
        /* מכשיר אחר כתב אחרי שהמכשיר הזה משך. מדווחים במפורש, כי
           המאמן עלול לראות עכשיו ערך אחר ממה שהקליד לפני רגע —
           ועדיף שיבין למה, מאשר שיחשוב שהשמירה נעלמה. */
        if (skipped.stale && skipped.stale.length) {
          window.toast('הסנכרון הושלם. ' + skipped.stale.join(', ')
            + ' עודכנו במכשיר אחר אחרי שהמכשיר הזה משך אותם, ולכן לא שלחתי אותם. '
            + 'מה שמוצג עכשיו הוא הגרסה העדכנית.');
        }
      }
    } catch (e) {
      lastError = (e && e.message) || String(e);
      failCount++;
      logError('sync failed', e);
    } finally {
      running = false; paint();
    }
  }

  // דוחף רק את מה שהשתנה מאז התצלום האחרון
  /* עמודות שהשרת לא מכיר. מיגרציה שלא הורצה הפילה עד עכשיו את כל
     הדחיפה — עמודה אחת חסרה ביטלה גם שמירת תוכניות, קבצים והגדרות.
     עכשיו העמודה נושרת מהבקשה והשאר ממשיך, והחוסר מדווח למעלה. */
  const MISSING = {};
  const NEVER_STRIP = ['id', 'trainer_id'];

  function missingColumn(err) {
    const m = String((err && (err.message || err.details)) || '');
    let a = m.match(/[Cc]ould not find the '([^']+)' column/);
    if (a) return a[1];
    a = m.match(/column "([^"]+)" of relation/i);        // column "meals" of relation "trainees"
    if (a) return a[1];
    a = m.match(/column\s+[\w.]*?(\w+)\s+does not exist/i);
    if (a) return a[1];
    return null;
  }

  async function upsertRows(table, rows) {
    log('upsert', { table: table, rows: rows.length });
    const strip = MISSING[table] || [];
    const payload = strip.length
      ? rows.map(r => { const c = Object.assign({}, r); strip.forEach(k => delete c[k]); return c; })
      : rows;
    /* שורת מתאמן יכולה לשאת תוכנית, קבצים ותפריט שלמים. שפיכה של 14
       כאלה בבת אחת חצתה את מגבלת הזמן של השרת (57014). שולחים שורה
       שורה כשמדובר בטבלת trainees — השאר קטנות וממשיכות בנתחים. */
    if (table === 'trainees') {
      for (const r of payload) {
        const { error } = await sb.from(table).upsert([r], { onConflict: 'id' });
        if (error) { await handleUpsertError(table, [r], error); }
        SENT[r.id] = pickDerived(r.program);
        { const live = (window.S.trainees || []).find(x => x && x.id === r.id); if (live) live._base = hash53(rowCore(r)); }
      }
      return;
    }
    const { error } = await sb.from(table).upsert(payload, { onConflict: 'id' });
    if (!error) return;
    await handleUpsertError(table, payload, error);
  }

  /* ---------- כתיבה צרה של ערכים מחושבים ----------
     לכל שורה: קריאה טרייה של התוכנית, החלפה של targets / wplan / fig בלבד,
     מונה +1, וכתיבה בתנאי ש-updated_at לא זז מאז הקריאה (טריגר touch_trainees
     מזיז אותו בכל כתיבה, גם של המתאמן). מישהו כתב בינתיים — לא כותבים;
     המשיכה הבאה תביא את מה שכתב, והחישוב יחזור עליו. כישלון כאן לא עוצר
     את הסנכרון: הערכים המחושבים יכולים לחכות, השאר לא. */
  async function pushDerived(rows) {
    if (!derivedReady()) { log('recomputed rows waiting — modules not ready', { rows: rows.length }); return; }
    for (const o of rows) {
      const v = pickDerived(o.program);
      if (FRESH[o.id] !== v) continue;                  // לא חושב מהמשיכה האחרונה בחלון הזה
      if (derivedHeld(o.id)) continue;
      const tr = TRIED[o.id];
      if (tr && tr.v === v && Date.now() < tr.until) continue;
      try {
        const { data, error } = await sb.from('trainees').select('program,private,updated_at')
          .eq('trainer_id', user.id).eq('id', o.id).eq('deleted', false).maybeSingle();
        if (error) { logError('recomputed row: read failed', { error: error }); markTried(o.id, v, 'error'); continue; }
        if (!data) { markTried(o.id, v, 'never'); continue; }
        /* מישהו (חלון או מכשיר אחר) כתב ערכים מחושבים מאז שהחלון הזה משך — לא
           כותבים מעליהם ערך שחושב מנתונים ישנים יותר; המשיכה הבאה תחשב מחדש */
        let basePr = null; try { basePr = BASE_JSON[o.id] ? JSON.parse(BASE_JSON[o.id]).program : null; } catch (e) {}
        if (!basePr || pickDerived(data.program) !== pickDerived(basePr)) { markTried(o.id, v, 'race'); continue; }
        const prog = Object.assign({}, data.program || {}), mine = o.program || {};
        /* יעד יומי שנעלם בחישוב (חישוב שנכשל, נתון חסר) לא נמחק אצל המתאמן;
           היעד השבועי והדמות עדיין נשלחים */
        DFIELDS.forEach(k => { if (mine[k] !== undefined) prog[k] = mine[k]; else if (k !== 'targets') delete prog[k]; });
        if (canon(prog) === canon(data.program || {})) { SENT[o.id] = pickDerived(prog); markTried(o.id, v, 'never'); continue; }   // אין מה לשלוח
        const rev = revOf(data.private) + 1;
        const priv = Object.assign({}, data.private || {}, { rev: rev, appVer: APPVER() });
        const res = await sb.from('trainees').update({ program: prog, private: priv })
          .eq('trainer_id', user.id).eq('id', o.id).eq('updated_at', data.updated_at).select('id');
        if (res.error) {
          logError('recomputed row: write failed', { error: res.error });
          /* השרת דוחה את הגרסה הזאת — לא מנסים יותר עד שהאפליקציה תיטען מחדש */
          if (/גרסה ישנה|app_ver|version/i.test(String(res.error.message || ''))) DERIVED_OFF = true;
          markTried(o.id, v, 'error'); continue;
        }
        if (res.data && res.data.length === 1) {
          o.rev = rev; SENT[o.id] = pickDerived(prog); log('recomputed row sent', { id: o.id });
          try { const bj = JSON.parse(BASE_JSON[o.id]); bj.program = Object.assign({}, bj.program || {});
                DFIELDS.forEach(k => { if (prog[k] === undefined) delete bj.program[k]; else bj.program[k] = prog[k]; });
                BASE_JSON[o.id] = JSON.stringify(bj); } catch (e) {}
          /* יעד יומי שנשאר בשרת בכוונה — אותו ערך לא נשלח שוב */
          if (canon(prog) !== canon(Object.assign({}, data.program || {}, o.program || {}))) markTried(o.id, v, 'never'); else delete TRIED[o.id];
        }
        else { markTried(o.id, v, 'race'); log('recomputed row: changed on the server meanwhile — next sync', { id: o.id }); }
      } catch (e) { logError('recomputed row failed', e); markTried(o.id, v, 'error'); }
    }
  }

  async function handleUpsertError(table, rows, error) {
    logError('upsert failed', { table: table, error: error });
    /* 403 אינו באג באפליקציה אלא דחייה של מדיניות RLS. ההודעה
       הגנרית שלחה לחפש בקונסול; זו אומרת מה קרה ומה עושים. */
    if (String(error && (error.code || error.status)) === '403'
        || /permission denied|row-level security|violates row-level/i.test(String(error && error.message))) {
      throw new Error('השרת דחה את השמירה (403) — בעיית הרשאות במסד הנתונים, '
        + 'לא באפליקציה. הנתונים נשארו במכשיר. יש להריץ את '
        + 'supabase/fix-rls-403.sql ב-SQL Editor של סופאבייס.');
    }
    const col = missingColumn(error);
    if (col && NEVER_STRIP.indexOf(col) === -1 && (MISSING[table] || []).indexOf(col) === -1) {
      (MISSING[table] = MISSING[table] || []).push(col);
      const stripped = rows.map(r => { const c = Object.assign({}, r); delete c[col]; return c; });
      const retry = await sb.from(table).upsert(stripped, { onConflict: 'id' });
      if (retry.error) throw retry.error;
      return;
    }
    throw error;
  }

  async function push(snap) {
    /* מה שדולג, כדי לדווח אחרי שהסנכרון הצליח ולא במקומו */
    const skippedDeletes = [];
    const skippedStale   = [];

    for (const key of ARRAYS) {
      const list = window.S[key] || [];
      const prev = snap[key] || {};
      const seen = new Set();
      let changed = [];

      list.forEach(o => {
        if (!o || !o.id) return;
        seen.add(o.id);
        if (prev[o.id] !== JSON.stringify(o)) changed.push(o);
      });

      /* שורת מתאמן שהשתנה בה רק מה שהאפליקציה חישבה — לא נשלחת כשורה שלמה.
         היא נכתבת בשלושת השדות שלה בלבד, על גבי מה שיש בשרת באותו רגע
         (pushDerived). שליחה של כל התוכנית הייתה דורסת עריכה שהמתאמן עשה
         בדף שלו בשניות שבין המשיכה לשליחה: הפונקציות של המתאמן לא מעלות
         את המונה, ולכן שום בדיקה אחרת לא הייתה תופסת את זה. */
      if (key === 'trainees' && changed.length) {
        const dOnly = changed.filter(o => prev[o.id] !== undefined && derivedOnly(prev[o.id], o));
        if (dOnly.length) {
          const ids = new Set(dOnly.map(o => o.id));
          changed = changed.filter(o => !ids.has(o.id));
          await pushDerived(dOnly);
        }
      }

      if (changed.length) {
        /* מונה הגרסה של השורות האלה בשרת ברגע זה. נשלף רק לשורות
           שעומדות להידחף, ולכן זו שאילתה של שורה או שתיים. */
        const col = REVCOL[key];
        let srv = null;
        try {
          const { data } = await sb.from(TABLE[key])
            .select('id,' + col).eq('trainer_id', user.id)
            .in('id', changed.map(o => o.id));
          srv = {};
          (data || []).forEach(r => { srv[r.id] = revOf(r[col]); });
        } catch (e) { srv = null; }   // בלי מידע ממשיכים כרגיל

        const part = splitByRev(changed, prev, srv);
        /* שורת מתאמן "ישנה" רק כי מכשיר או חלון אחר כתב בה ערכים מחושבים (יעדים
           אחרי שקילה) — זו לא עריכה של מישהו, ואין סיבה לזרוק בגללה את העריכה
           כאן. בודקים שהשרת שונה מהגרסה שהשורה הזאת מבוססת עליה (_base) רק
           בערכים המחושבים; אז שולחים את העריכה על גבי הערכים שבשרת. כל הבדל
           אחר — גם תרגיל שהמתאמן הוסיף ושהחלון הזה לא ראה — והשורה נשארת ישנה. */
        if (key === 'trainees' && part.stale.length && srv) {
          try {
            const cand = part.stale.filter(id => list.some(x => x && x.id === id && x._base));
            if (cand.length) {
              const { data } = await sb.from('trainees').select('*').eq('trainer_id', user.id).in('id', cand);
              (data || []).forEach(row => {
                const o = list.find(x => x && x.id === row.id); if (!o || row.deleted) return;
                if (hash53(pushCore(traineeFromRow(row))) !== o._base) return;
                o.program = Object.assign({}, o.program || {});
                DFIELDS.forEach(k => { const v = (row.program || {})[k]; if (v === undefined) delete o.program[k]; else o.program[k] = v; });
                srv[row.id] = revOf(row.private);          // המונה מהקריאה הטרייה, לא מהקודמת
                part.stale = part.stale.filter(id => id !== row.id);
                part.send.push(o);
                log('stale row rebased on recomputed values', { id: row.id });
              });
            }
          } catch (e) { logError('stale rebase check failed', e); }
        }
        if (part.stale.length) {
          logError('push skipped — device is behind', { table: key, ids: part.stale });
          skippedStale.push(part.stale.length + ' ב"' + key + '"');
        }

        /* המונה מועלה רק על מה שבאמת נשלח, ורק אחרי שהוכח שאיננו
           מפגרים. הוא נכתב על האובייקט החי כדי שגם התצלום הבא
           יישא אותו — אחרת הדחיפה הבאה הייתה חוזרת לבסיס ישן. */
        part.send.forEach(o => {
          const base = (srv && srv[o.id] != null) ? srv[o.id] : baseRev(prev[o.id]);
          o.rev = base + 1;
        });
        const rows = part.send.map(MAP[key].to);

        // נתחים קטנים — המגבלה הקודמת של 200 שורות יצרה פקודת upsert
        // אחת ענקית שהשרת הרג (57014). trainees מטופלת שורה-שורה ב-upsertRows.
        const CHUNK = 25;
        for (let i = 0; i < rows.length; i += CHUNK) {
          await upsertRows(TABLE[key], rows.slice(i, i + CHUNK));
        }
      }

      /* ---------- מחיקה מוסקת, ולכן מוגבלת ----------
         מה שהיה בתצלום ואיננו עכשיו נחשב כנמחק במכשיר. זו הסקה ולא
         כוונה מפורשת: איש לא לחץ "מחק", והמסקנה נשענת על כך שהרשימה
         המקומית מהימנה.

         והיא לא תמיד. pull דורס את S בתשובת השרת, ולכן משיכה אחת
         חסרה — הרשאות שנשברו, רשת שנקטעה, טעינה חלקית — מכווצת את
         הרשימה, והדחיפה הבאה הופכת את החוסר הזמני למחיקה קבועה.

         ב-15.9.2026 זה מחק ארבעה מתאמנים בפקודה אחת, באותה מיליונית
         שנייה, ובהם אחד שהוחזר ידנית שעה קודם.

         מחיקה אמיתית היא פעולה נקודתית — אחד, לפעמים שניים. מחיקה
         של שלושה ומעלה בבת אחת היא כמעט תמיד התכווצות של הרשימה.

         הגרסה הראשונה של ההגנה זרקה שגיאה ועצרה את כל הסנכרון. זה
         מנע את האובדן אבל השאיר את המאמן תקוע בלי דרך קדימה: שום
         שינוי לא נדחף, ושום דבר לא נמשך, והמצב לא היה יכול להיפתר
         מעצמו כי הפער נשאר בדיוק כפי שהיה.

         עכשיו מדלגים על המחיקות בלבד וממשיכים. זה גם מה שסוגר את
         הפער: pull יחזיר למכשיר את מה שחסר בו, התצלום הבא יתאים
         לרשימה, ובסנכרון שאחריו כבר לא יהיה gone. ההודעה נשמרת
         כדי שהמאמן ידע — אבל היא מדווחת, לא חוסמת. */
      /* ---------- מצבה: מחיקה מפורשת גוברת על הסקה ----------
         ב-15.9.2026 נמחקה מתאמנת שלמה יום אחרי שנוספה, בלי שאיש
         לחץ עליה "מחק". היא הייתה היחידה שנעדרה מהרשימה, ולכן
         gone.length היה 1 — מתחת לתקרה, ולכן המחיקה בוצעה בשקט.

         התקרה לבדה לא יכולה להציל: מחיקה אמיתית של מתאמן אחד
         ורשימה שאיבדה מתאמן אחד הן אותו מספר בדיוק, ואין במידע
         שלפנינו שום דבר שמבדיל ביניהן.

         מה שמבדיל ביניהן הוא כוונה, ואותה צריך לרשום בזמן אמת.
         delTrainee ושאר המוחקים כותבים את המזהה ל-EBSync.tomb,
         וכאן מוחקים רק מה שנרשם שם. מה שנעלם בלי מצבה הוא רשימה
         שהתכווצה — ועליו מדלגים ומדווחים, ו-pull יחזיר אותו. */
      const gone = Object.keys(prev).filter(id => !seen.has(id));
      /* מצבה שלא נעלמה מהתצלום: מחיקה שנעשתה בזמן שסנכרון רץ. המשיכה
         של אותו סנכרון החזירה את השורה, התצלום נכתב איתה, ולכן היא לא
         נראית כ"נעלמה" — והמחיקה בוטלה בשקט. עד v197 כך נשארו תשלומים
         שנמחקו. מצבה היא כוונה מפורשת, ולכן נשלחת בכל מקרה. */
      const tombMark = readTombs()[key] || {};
      const pendingTomb = Object.keys(tombMark).filter(id => !seen.has(id) && gone.indexOf(id) < 0);
      if (gone.length || pendingTomb.length) {
        const part = partitionGone(gone, readTombs(), key);
        const wanted = part.wanted.concat(pendingTomb), unknown = part.unknown;

        if (wanted.length) {
          const { error } = await sb.from(TABLE[key])
            .update({ deleted: true }).in('id', wanted).eq('trainer_id', user.id);
          if (error) throw error;
          clearTombs(key, wanted);           // הושלם — אין צורך לשמור
        }
        if (unknown.length) {
          logError('inferred delete skipped — no tombstone',
                   { table: key, count: unknown.length, ids: unknown });
          skippedDeletes.push(unknown.length + ' ב"' + key + '"');
        }
      }
    }

    // הגדרות ופיצ'רים.
    // מפתח ה-API של Anthropic נשאר במכשיר בלבד ולא נשלח לשרת — הוא סוד
    // שמאפשר לחייב את חשבון המאמן, ואין שום סיבה שיישב בבסיס הנתונים.
    const safeSettings = Object.assign({}, window.S.settings);
    delete safeSettings.apiKey;
    const prefs = JSON.stringify({ settings: safeSettings, features: window.S.features });
    if (snap._prefs !== prefs) {
      const cur = await sb.from('trainer_prefs').select('data').eq('trainer_id', user.id).maybeSingle();
      if (cur.error) throw cur.error;
      let base = null;
      try { base = snap._prefs ? JSON.parse(snap._prefs) : null; } catch (e) { base = null; }
      const merged = mergePrefs(cur.data && cur.data.data, base, JSON.parse(prefs));
      if (canon(merged) !== canon((cur.data && cur.data.data) || {})) {
        const { error } = await sb.from('trainer_prefs')
          .upsert({ trainer_id: user.id, data: merged }, { onConflict: 'trainer_id' });
        if (error) throw error;
      }
    }
    return { deletes: skippedDeletes, stale: skippedStale };
  }

  // מושך את האמת מהשרת ומחליף את המערכים המקומיים
  async function pull() {
    log('pull started');
    // כל טבלה נשלפת פעם אחת, ואז מפוצלת למערכים המקומיים
    const fetched = {};
    for (const tbl of ['trainees','sessions','measures','payments']) {
      log('select', { table: tbl, userId: user.id });
      const { data, error } = await sb.from(tbl)
        .select('*').eq('trainer_id', user.id).eq('deleted', false);
      if (error) { logError('select failed', { table: tbl, error: error }); throw error; }
      log('select completed', { table: tbl, rows: (data || []).length });
      fetched[tbl] = data || [];
    }

    /* המאמן באמצע עריכת תוכנית שלא נשמרה? המשיכה דורסת את
       S.trainees, ובלעדיה העריכה תיעלם. שומרים את ה-program הערוך
       ומשחזרים אותו אחרי ההחלפה, ואז ה-dock נשאר נכון. */
    let unsavedProg = null;
    if (window.PROGRAM_BASE_ID && window.S && window.S.trainees) {
      const open = window.S.trainees.find(x => x.id === window.PROGRAM_BASE_ID);
      const local = open && open.program;
      const base  = window.PROGRAM_BASE;
      if (local && base && JSON.stringify(local) !== JSON.stringify(base)) {
        unsavedProg = { id: window.PROGRAM_BASE_ID, program: local };
      }
    }

    /* ---------- הגנה מפני מחיקה בשקט ----------
       המשיכה מחליפה את המערך המקומי. כשהשרת מחזיר אפס שורות בגלל
       מדיניות הרשאה — לא בגלל שנמחקו מתאמנים — השורה הזאת מוחקת
       את כל העבודה מהאפליקציה בלי שאלה ובלי הודעה.

       מאמן שהיו לו מתאמנים ופתאום אין לו אף אחד הוא תקלה, לא מצב
       תקין. במקרה כזה משאירים את המקומי כמו שהוא ומדווחים.

       ומדלגים ולא זורקים, מאותה סיבה שבמחיקה המוסקת: שגיאה עוצרת
       את כל הסנכרון ומשאירה את המאמן תקוע בלי דרך לצאת מהמצב.
       דילוג משאיר את הנתונים במקום, ומאפשר לכל השאר להמשיך. */
    if (!fetched.trainees.length && (window.S.trainees || []).length) {
      logError('empty pull skipped', { local: window.S.trainees.length });
      if (typeof window.toast === 'function') {
        window.toast('השרת החזיר רשימת מתאמנים ריקה ובמכשיר יש '
          + window.S.trainees.length + '. לא נגעתי בהם. '
          + 'הרץ "בדיקת חיבור" בהגדרות כדי לראות למה.');
      }
      return;
    }

    /* טביעה לפני ההחלפה — כדי לדעת אם משהו באמת הגיע מהשרת */
    const fpOf = () => { try { return JSON.stringify([window.S.trainees, window.S.sessions, window.S.payments,
                                                      window.S.measures, window.S.daily, window.S.settings]); } catch (e) { return ''; } };
    const before = fpOf();
    /* המצב המקומי רגע לפני ההחלפה — כדי לזהות מה נערך בזמן הסנכרון */
    const localNow = {};
    ARRAYS.forEach(k => { localNow[k] = window.S[k] || []; });
    window.S.trainees = fetched.trainees.map(traineeFromRow);
    /* השורות כפי שהשרת שלח אותן — לפני שעריכה לא-שמורה מוחזרת לאחת מהן
       למטה. מכאן נלקח "מה יש בשרת" לתצלום; עד נובמבר 2026 נרשמה בו
       העריכה שהוחזרה, כאילו כבר נשלחה, והיא לא נשלחה ואבדה במשיכה הבאה. */
    /* _base: חתימה של הגרסה בשרת שעליה השורה הזאת במכשיר מבוססת. נשמרת עם
       השורה (גם אחרי סגירה וגם בגיבוי), לא נשלחת לשרת (שדה עם _), ומתעדכנת
       במשיכה ובכל דחיפה מוצלחת. בעזרתה "השרת השתנה רק בערכים מחושבים" נבדק
       מול מה שהשורה הזאת באמת מבוססת עליו — לא מול התצלום המשותף לחלונות. */
    window.S.trainees.forEach(o => { if (o && o.id) o._base = hash53(pushCore(o)); });
    PULLED_JSON = {};
    window.S.trainees.forEach(o => { if (o && o.id) PULLED_JSON[o.id] = JSON.stringify(o); });
    BASE_JSON = PULLED_JSON;

    /* העריכה המקומית גוברת רק אם השרת לא השתנה מאז הבסיס. אם השתנה —
       מישהו אחר כתב (מכשיר אחר, או המתאמן), והגרסה המקומית היא עותק
       ישן ולא עריכה. עד v193 היא גברה תמיד: 30.9.2026 מכשיר אחד החזיק
       עותק ישן של שתי תוכניות, שמר אותו מעל מה שהגיע מהשרת, והדחיפה
       הבאה כתבה אותו לשרת — תוכנית שלמה נמחקה ואחרת חזרה לגרסה ישנה.
       ההשוואה מסדרת מפתחות: jsonb בשרת לא שומר על סדר המפתחות. */
    if (unsavedProg) {
      const t = window.S.trainees.find(x => x.id === unsavedProg.id);
      const same = t && progCore(t.program) === progCore(window.PROGRAM_BASE);
      /* השרת כבר מחזיק בדיוק את העריכה הזאת (היא נשלחה בדחיפה של הסנכרון
         הזה, לפני שהשמירה האוטומטית הספיקה לעדכן את הבסיס) — אין כאן מכשיר
         אחר ואין מה להחזיר. ההשוואה בלי הערכים המחושבים, שיחושבו מחדש למטה. */
      if (t && same) t.program = unsavedProg.program;   // השרת לא זז — מחזירים את העריכה הלא-שמורה
      else if (t && progCore(t.program) === progCore(unsavedProg.program)) unsavedProg = null;
      else if (t) {
        logError('unsaved program dropped — server changed', { id: unsavedProg.id });
        if (typeof window.toast === 'function') {
          window.toast('התוכנית של ' + (t.name || 'המתאמן') + ' עודכנה במכשיר אחר, '
            + 'ולכן מוצגת הגרסה מהשרת. אם שינית אותה כאן ברגע האחרון — כדאי לבדוק.');
        }
        unsavedProg = null;   // הבסיס יתעדכן לגרסת השרת למטה
      }
    }

    window.S.sessions = fetched.sessions.map(childFromRow);
    window.S.payments = fetched.payments.map(childFromRow);
    const isDaily = r => ((r.data || {}).kind === 'daily');
    window.S.measures = fetched.measures.filter(r => !isDaily(r)).map(childFromRow);
    window.S.daily    = fetched.measures.filter(isDaily).map(r => {
      const o = childFromRow(r); delete o.kind; return o;
    });
    /* מה שנמחק כאן ועוד לא נמחק בשרת לא חוזר למכשיר במשיכה */
    {
      const tb = readTombs();
      ['trainees', 'sessions', 'payments', 'measures', 'daily'].forEach(k => {
        const m = tb[k];
        if (m && Object.keys(m).length) window.S[k] = (window.S[k] || []).filter(x => !(x && m[x.id]));
      });
    }
    /* ---------- עריכה שנעשתה בזמן הסנכרון ----------
       הסנכרון דוחף ואז מושך, והמשיכה מחליפה את המקומי בגרסת השרת.
       מה שנערך במכשיר בין הדחיפה למשיכה — שנייה או שתיים, אבל עם
       שמירה אוטומטית בכל הקשה זה קורה כל הזמן — נמחק בשקט. עד v199 כך
       חזרו מטרות ששונו, תאריכי לידה ושינויים בתוכנית. עכשיו שורה שהשתנתה
       מאז תחילת הסנכרון נשארת כמו במכשיר, ונדחפת בסנכרון הבא. */
    KEPT = {};
    if (RUN_START_SIG) ARRAYS.forEach(k => {
      const start = RUN_START_SIG[k] || {};
      (localNow[k] || []).forEach(o => {
        if (!o || !o.id) return;
        const st = start[o.id];
        if (st && st.sig === rowSig(o)) return;            // לא נערך בזמן הסנכרון
        const tb = readTombs()[k];
        if (tb && tb[o.id]) return;                        // נמחק — לא מחזירים
        const arr = window.S[k] || (window.S[k] = []);
        const i = arr.findIndex(x => x && x.id === o.id);
        /* השרת מחזיק גרסה חדשה יותר מזו שבמכשיר — מישהו אחר כתב. אז זה
           עותק ישן ולא עריכה, והשרת גובר. עד v201 העריכה גברה גם כאן:
           1.10.2026 טלפון שהתעדכן אחרי שעות עם עותק ישן, וחישוב היעדים
           בעלייה "ערך" את השורות שלו תוך כדי הסנכרון הראשון — והוא החזיר
           תשלום ותוכניות לגרסה ישנה. */
        if (i > -1 && revOf(arr[i]) > revOf(o)) {
          /* השרת חדש יותר רק בערכים מחושבים (מכשיר אחר כתב יעדים) — העריכה
             שנעשתה כאן בזמן הסנכרון היא עדיין עריכה, ונשמרת */
          let onlyDerived = false;
          try { onlyDerived = k === 'trainees' && !!st && PULLED_JSON && PULLED_JSON[o.id] !== undefined
                  && pushCore(JSON.parse(PULLED_JSON[o.id])) === pushCore(st.obj); } catch (e) {}
          if (!onlyDerived) return;
        }
        (KEPT[k] = KEPT[k] || {})[o.id] = i < 0 ? null
          : (k === 'trainees' && PULLED_JSON[o.id] !== undefined) ? PULLED_JSON[o.id] : JSON.stringify(arr[i]);
        const merged = mergeEdited(i > -1 ? arr[i] : null, st && st.obj, o);
        if (i > -1) arr[i] = merged; else arr.push(merged);
      });
    });
    /* מה שהשרת החזיר — הבסיס של הדחיפה הבאה (ראה run). כאן ולא אחרי
       השמירה: השמירה מחשבת יעדים מחדש, ועריכה שנעשית בזמן שמחכים
       להגדרות מהשרת צריכה להיראות כשינוי שעוד לא נשלח. */
    PULLED_SNAP = snapshotOf(window.S);
    if (unsavedProg && PULLED_JSON[unsavedProg.id] !== undefined) PULLED_SNAP.trainees[unsavedProg.id] = PULLED_JSON[unsavedProg.id];
    const { data: p } = await sb.from('trainer_prefs')
      .select('data').eq('trainer_id', user.id).maybeSingle();
    PULLED_PREFS = p && p.data ? p.data : null;
    if (p && p.data) {
      if (p.data.settings) {
        // המפתח המקומי מנצח תמיד — הוא לא מסונכרן, ולכן אסור שמשיכה
        // מהשרת תדרוס אותו בערך ריק.
        const mine = window.S.settings, localKey = mine.apiKey, was = RUN_START_PREFS;
        const next = Object.assign({}, mine, p.data.settings);
        /* הגדרה שנערכה בזמן הסנכרון (אחרי הדחיפה) נשארת כמו במכשיר, ונשלחת
           בסנכרון הבא. עד דצמבר 2026 המשיכה החזירה את הגרסה מהשרת: סרטון
           שעלה באותן שניות נעלם, והרשימה הצביעה על קובץ שכבר נמחק. */
        if (was) Object.keys(mine).forEach(k => {
          if (k === 'apiKey' || canon(mine[k]) === canon(was[k])) return;
          next[k] = k === 'exVideos' ? mergeKeys(p.data.settings[k], was[k], mine[k]) : mine[k];
        });
        window.S.settings = next;
        window.S.settings.apiKey = localKey || '';
      }
      if (p.data.features) window.S.features = Object.assign({}, window.S.features, p.data.features);
    }
    /* המתאמן שינה את התוכנית שלו בשרת, והמשיכה החליפה את
       S.trainees[].program. בלי לעדכן גם את תצלום ה-PROGRAM_BASE
       ה-dock היה מראה "יש שינויים שטרם נשמרו" על שינוי שבכלל הגיע
       מהמתאמן ולא מהמאמן. מסנכרנים את התצלום — אבל רק אם אין למאמן
       עריכה מקומית שלא נשמרה (אז ה-dock ממשיך לשקף אותה). */
    /* אחרי השמירה ולא לפניה: השמירה מחשבת יעדים לתוך התוכנית, ובסיס
       שנלקח לפניה נראה בסנכרון הבא כמו עריכה שלא נשמרה */
    if (typeof window.rawSave === 'function') window.rawSave();
    if (window.PROGRAM_BASE_ID && !unsavedProg) {
      const cur = (window.S.trainees || []).find(x => x.id === window.PROGRAM_BASE_ID);
      if (cur) window.PROGRAM_BASE = JSON.parse(JSON.stringify(cur.program || { days: [] }));
    }
    /* מציירים מחדש רק אם משהו השתנה, ולא באמצע הקלדה. עד ספטמבר 2026 כל
       סנכרון צייר את כל המסך מחדש — גם בלי שום שינוי — והחליף את השדה
       שהמאמן הקליד בו. בבניית תוכנית תא נשמר רק ביציאה ממנו, ולכן מה
       שהוקלד נעלם. */
    if (fpOf() !== before) {
      if (typeof window.renderFromSync === 'function') window.renderFromSync();
      else if (typeof window.render === 'function') window.render();
    }
    log('pull completed', {
      trainees: fetched.trainees.length,
      sessions: fetched.sessions.length,
      measures: fetched.measures.length,
      payments: fetched.payments.length
    });
  }

  /* ---------- קישור אישי למתאמן ---------- */
  function traineeLink(t) {
    if (!t || !t._token) return null;
    const base = location.href.replace(/[^/]*$/, '');
    return base + 't.html#' + t._token;
  }

  // מבטל או מחזיר גישה של מתאמן לקישור שלו
  async function setAccess(traineeId, active) {
    if (!sb || !user) throw new Error('לא מחובר');
    const { error } = await sb.from('trainees')
      .update({ access_active: !!active }).eq('id', traineeId).eq('trainer_id', user.id);
    if (error) throw error;
    const t = (window.S.trainees || []).find(x => x.id === traineeId);
    if (t) t._tokenActive = !!active;
  }

  // קביעת שם משתמש וסיסמה למתאמן. הסיסמה נשלחת פעם אחת בלבד
  // ומוצפנת בשרת; היא לא נשמרת אצלנו בשום מקום.
  async function setLogin(traineeId, username, password) {
    if (!sb || !user) throw new Error('לא מחובר');

    /* שתי טרנספורמציות שהיו כאן הוסרו, ושתיהן היו הרסניות:

       הסרת ספרות משם המשתמש. הכוונה הייתה שהשמות שנוצרים יהיו בלי
       ספרות, אבל זה הוחל גם על *שמירה של שם קיים* — ולכן מאמן שפתח
       את הטופס של מתאמן בשם dan2 ורק שינה לו סיסמה, שינה בלי לדעת
       גם את שם המשתמש ל-dan. המתאמן נחסם מיד. הסרת הספרות שייכת
       ליצירת שם חדש בלבד, וזה מקומה ב-slugName.

       הורדת הסיסמה לאותיות קטנות. היא נשמרה מגובבת בצורה שונה ממה
       שהמאמן הקליד ומסר למתאמן. הכניסה מנסה ממילא את שתי הצורות,
       ולכן אין שום סיבה לשנות כאן את מה שהוקלד.

       מה שנשאר: לואר וטרים על שם המשתמש בלבד — בדיוק מה שהשרת
       עושה ממילא, ולכן זה לא משנה דבר. */
    const u = username == null ? null : String(username).trim().toLowerCase();

    const { error } = await sb.rpc('set_trainee_login', {
      p_trainee_id: traineeId,
      p_username: u || null,
      p_password: password ? String(password) : null
    });
    if (error) throw error;
    const t = (window.S.trainees || []).find(x => x.id === traineeId);
    if (t) t._username = u || '';
  }

  /* ---------- תגובת המאמן על דיווח (נובמבר 2026) ----------
     העמודות coach_note* מגיעות מ-supabase/coach-feedback.sql. עד שהוא רץ
     בשרת, שאילתה שמבקשת אותן נכשלת (42703). אז חוזרים לעמודות הישנות —
     לוח הבקרה לא נשאר ריק, וכפתור התגובה פשוט לא מוצג. בודקים שוב כל
     חמש דקות, כדי שלשונית פתוחה תגלה שהשרת עודכן. */
  let FB = { ok: null, at: 0 };
  const LOG_COLS = 'id,trainee_id,date,day_name,entries,feel,note,created_at';
  const FB_COLS = ',coach_note,coach_note_at,coach_seen_at';
  function fbMissing(er) { return /42703|coach_note/.test(String((er && er.code) || '') + ' ' + String((er && er.message) || '')); }
  async function replyLog(logId, note) {
    if (!sb || !user) throw new Error('אין חיבור לשרת');
    const { data, error } = await sb.rpc('coach_log_reply', { p_log_id: logId, p_note: String(note || '') });
    if (error) {
      if (error.code === 'PGRST202' || /Could not find the function/i.test(String(error.message || ''))) { FB = { ok: false, at: Date.now() }; throw new Error('התגובות עוד לא הופעלו בשרת'); }
      throw new Error(/not your trainee|not authenticated/.test(String(error.message || '')) ? 'אין הרשאה — התחבר מחדש' : (error.message || 'שגיאה'));
    }
    return data;
  }

  // מה המתאמן דיווח שביצע
  async function logsFor(traineeId, limit) {
    if (!sb || !user) return [];
    const { data, error } = await sb.from('workout_logs')
      .select('*').eq('trainee_id', traineeId)
      .order('created_at', { ascending: false }).limit(limit || 20);
    if (error) return [];
    if (data && data.length) FB = { ok: 'coach_note' in data[0], at: Date.now() };
    return data || [];
  }

  /* מה כל המתאמנים דיווחו בימים האחרונים — שאילתה אחת ללוח הבקרה,
     במקום שאילתה לכל מתאמן. ה-RLS מחזיר רק את המתאמנים של המאמן. */
  async function recentLogs(days) {
    if (!sb || !user) return null;
    const d = new Date(); d.setDate(d.getDate() - (days || 14));
    const since = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
                + '-' + String(d.getDate()).padStart(2, '0');
    const q = cols => sb.from('workout_logs').select(cols)
      .gte('date', since).order('created_at', { ascending: false }).limit(2000);
    if (FB.ok !== false || Date.now() - FB.at > 300000) {
      const r = await q(LOG_COLS + FB_COLS);
      if (!r.error) { FB = { ok: true, at: Date.now() }; return r.data || []; }
      if (!fbMissing(r.error)) return null;        // תקלה אחרת — לא קשורה לעמודות
      FB = { ok: false, at: Date.now() };
    }
    const { data, error } = await q(LOG_COLS);
    if (error) return null;
    return data || [];
  }

  /* ---------- חיווי מצב ---------- */

  /* =====================================================================
     בדיקת חיבור
     ---------------------------------------------------------------------
     "שגיאת סנכרון" לא אומרת כלום, ולכן כל תקלה הפכה לסבב שאלות מול
     הקונסולה. כאן כל שכבה נבדקת בנפרד ומדווחת בעברית, בסדר שבו
     הן תלויות זו בזו: הגדרות, זהות, קריאה, כתיבה.

     ההבחנה שחוזרת ומבלבלת, ולכן היא מפורשת כאן: דחיית RLS על שורה
     מחזירה 401, והיעדר GRANT מחזיר 403. שתיהן נראות "אין הרשאה"
     אבל הפתרון שלהן שונה לגמרי.

     בדיקת הכתיבה נעשית על trainer_prefs ולא על trainees: זו אותה
     הרשאה בדיוק, אבל כתיבה חוזרת של מה שכבר שם — ולכן אינה יכולה
     לפגוע בנתוני מתאמן גם אם משהו משתבש באמצע.
     ===================================================================== */
  async function diagnose() {
    const out = [];
    const add = (ok, title, text, fix) => out.push({ ok: ok, title: title, text: text, fix: fix || '' });

    // 1. הגדרות
    if (!enabled()) {
      add(false, 'הגדרות חיבור', 'אין כתובת שרת או מפתח ב-config.js.',
          'האפליקציה עובדת מקומית בלבד. אין מה לסנכרן.');
      return out;
    }
    add(true, 'הגדרות חיבור', 'כתובת השרת והמפתח קיימים.');

    // 2. רשת
    if (!navigator.onLine) {
      add(false, 'רשת', 'הדפדפן מדווח שאין חיבור לאינטרנט.', 'להתחבר לרשת ולנסות שוב.');
      return out;
    }
    add(true, 'רשת', 'יש חיבור.');

    // 3. זהות
    let token = '';
    try { token = localStorage.getItem('ebfit_admin_token') || ''; } catch (e) {}
    if (!token) {
      add(false, 'זהות', 'אין טוקן מנהל במכשיר — לא התחברת, או שההתחברות נמחקה.',
          'להתחבר מחדש באפליקציה.');
      return out;
    }
    try {
      const r = await sb.rpc('admin_session');
      if (r.error) throw r.error;
      const row = r.data && r.data[0];
      if (!row) {
        add(false, 'זהות', 'הטוקן במכשיר אינו מוכר לשרת — כנראה פג תוקף.',
            'יציאה והתחברות מחדש באפליקציה. זה מייצר טוקן חדש.');
        return out;
      }
      add(true, 'זהות', 'השרת מזהה אותך' + (row.email ? ' כ-' + row.email : '') + '.');
    } catch (e) {
      add(false, 'זהות', 'בדיקת הזהות נכשלה: ' + ((e && e.message) || e),
          'יציאה והתחברות מחדש. אם חוזר — בעיה בשרת.');
      return out;
    }

    // 4. קריאה
    let serverCount = null;
    try {
      const r = await sb.from('trainees').select('id', { count: 'exact', head: true })
                        .eq('trainer_id', user.id).eq('deleted', false);
      if (r.error) throw r.error;
      serverCount = r.count == null ? 0 : r.count;
      const local = ((window.S && window.S.trainees) || []).length;
      if (!serverCount && local) {
        add(false, 'קריאה מהשרת', 'השרת מחזיר אפס מתאמנים, ובמכשיר יש ' + local + '.',
            'ההרשאות או המדיניות בשרת. להריץ את supabase/fix-rls-403.sql. '
            + 'הנתונים במכשיר בטוחים — המשיכה נעצרת ואינה מוחקת אותם.');
      } else {
        add(true, 'קריאה מהשרת', serverCount + ' מתאמנים בשרת, ' + local + ' במכשיר.');
      }
    } catch (e) {
      add(false, 'קריאה מהשרת', 'נכשלה: ' + ((e && e.message) || e),
          'להריץ את supabase/fix-rls-403.sql.');
    }

    // 5. כתיבה
    try {
      /* בלי מפתח Claude — הוא נשאר רק במכשיר, כמו בכל שאר הסנכרון */
      const probeSet = (window.S && window.S.settings) ? Object.assign({}, window.S.settings) : null;
      if (probeSet) delete probeSet.apiKey;
      const probe = { trainer_id: user.id, data: probeSet ? { settings: probeSet } : {} };
      const r = await sb.from('trainer_prefs').upsert(probe, { onConflict: 'trainer_id' });
      if (r.error) throw r.error;
      add(true, 'כתיבה לשרת', 'הצליחה. הסנכרון אמור לעבוד.');
    } catch (e) {
      const msg  = String((e && e.message) || e);
      const code = String((e && (e.code || e.status)) || '');
      const rls  = /row-level security|violates row-level/i.test(msg);
      add(false, 'כתיבה לשרת',
          'נדחתה' + (code ? ' (' + code + ')' : '') + ': ' + msg,
          rls
            ? 'המדיניות דוחה את השורה — trainer_id אינו תואם למי שהשרת מזהה. '
              + 'להריץ את supabase/fix-rls-403.sql.'
            : 'חסרה הרשאת טבלה, לרוב לתפקיד authenticated. '
              + 'להריץ את supabase/fix-rls-403.sql — הוא מעניק לשני התפקידים.');
    }
    return out;
  }

  function status() {
    if (!enabled())      return { state: 'off',     text: 'מקומי בלבד' };
    if (!user)           return { state: 'out',     text: 'לא מחובר' };
    if (adminState === 'denied') return { state: 'error', text: 'אין הרשאת מנהל' };
    if (adminState === 'offline') return { state: 'offline', text: 'עובד מהמכשיר — נסנכרן כשתחזור הרשת' };
    if (!navigator.onLine) return { state: 'offline', text: 'אין רשת — נסנכרן אחר כך' };
    if (adminState !== 'allowed') return { state: 'sync', text: 'בודק הרשאות' };
    if (running)         return { state: 'sync',    text: 'מסנכרן…' };
    if (lastError)       return { state: 'error',   text: 'שגיאת סנכרון' };
    const at = localStorage.getItem('ebfit_sync_at');
    return { state: 'ok', text: at ? 'מסונכרן ' + new Date(at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : 'מסונכרן' };
  }

  function paint() {
    const el = document.getElementById('syncPill');
    const logout = document.getElementById('adminLogout');
    if (logout) logout.style.display = (adminState === 'allowed' || adminState === 'offline') ? '' : 'none';
    if (!el) return;
    const s = status();
    el.className = 'syncpill s-' + s.state;
    el.textContent = s.text;
    el.title = lastError || '';
  }

  window.EBSync = {
    init, enabled, schedule, run, status, paint, diagnose, authReady: () => authReady,
    /* שחזור מגיבוי שרת: ההמרה משורות המסד למבנה האפליקציה יושבת
       כאן ממילא, ובלעדיה הייבוא היה צריך לשכפל אותה ולהתיישן. */
    fromRows: (table, rows) => (rows || []).map(
      table === 'trainees' ? traineeFromRow : childFromRow),
    checkAdmin,
    /* מצבת מחיקה. חייבת להיקרא לפני שהשורה מוסרת מ-S, אחרת
       הדחיפה תראה היעלמות בלי כוונה ותדלג עליה. */
    tomb, partitionGone, splitByRev, canon, mergeEdited, mergePrefs,
    adminState: () => adminState, lastError: () => lastError,
    signIn, signUp, signOut,
    traineeLogin,
    user: () => user,
    client: () => sb,
    missing: () => MISSING,
    traineeLink, setAccess, logsFor, recentLogs, setLogin, flush,
    replyLog, feedbackOn: () => FB.ok === true
  };
})();
