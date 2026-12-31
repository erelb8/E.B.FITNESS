/* =====================================================================
   BAUER POWER — דוח מצב
   ---------------------------------------------------------------------
   לחיצה אחת בלוח הבקרה פותחת מסך מלא: הבוט מקריא בקול מה קורה אצל
   המתאמנים, ולכל נושא נפתח פאנל עם המספרים והשמות. בסוף נשאר על המסך
   לוח שלם שאפשר ללחוץ בו על כל שורה ולהגיע לתיק.

   ארבע החלטות שקבעו את הבנייה:

   * הדוח מחושב במכשיר, בלי רשת, בלי מודל ובלי מפתח. הוא נשען על אותן
     פונקציות של לוח הבקרה (dashSeries, dashGroups, unpaidThisMonth),
     ולכן המספרים שהוא אומר הם אותם מספרים שרואים בלוח. זה גם מה
     שנותן אותו לכל מאמן שמשתמש במערכת, מהרגע הראשון ובחינם.

   * אין סכומים. ההכנסות ירדו ממסך הפתיחה בדצמבר 2026 ונשארו רק במסך
     התשלומים; דוח שמוקרא בקול בחדר כושר בוודאי לא אומר אותן. נאמר רק
     כמה מתאמנים עוד לא שילמו, בלי שמות בקול, ורק אחרי יום התשלום.

   * הקול הוא תוספת. הדיבור הוא של המכשיר (speechSynthesis), ובמחשב
     בלי קול עברי, או כשהקול כבוי, הדוח רץ באותו קצב עם כתוביות. שום
     שלב לא מחכה לקול שאולי לא יגיע.

   * הפנייה למאמן בלי מין: "כדאי לבדוק", "מחכים לך". המערכת משמשת גם
     מאמנות, ו"שים לב" היה שגוי אצל חצי מהן. המתאמנים כן מקבלים פועל
     לפי המין שבכרטיס, כמו בשאר הלוח.

   הליבה (script) טהורה: מקבלת עובדות ומחזירה סצנות ומשפטים, כדי שאפשר
   יהיה לבדוק את העברית ב-node בלי דפדפן. collect אוסף את העובדות
   מהאפליקציה, והשאר הוא המסך.
   ===================================================================== */
(function () {
  'use strict';

  var W = (typeof window !== 'undefined') ? window : {};
  (W.EB_MOD = W.EB_MOD || {})['brief'] = 'v317';

  var DAY = 86400000;
  var HE_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  var HE_MON = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

  /* ---------- עזרים טהורים ---------- */
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function first(name) { return String(name || '').trim().split(/\s+/)[0] || ''; }
  function fem(x) { return !!x && x.gender === 'נקבה'; }
  function g(x, m, f) { return fem(x) ? f : m; }
  /* ריבוי בעברית: "1 מתאמנים" ו"2 מתאמנים" נשמעים רע במיוחד כשמקריאים אותם */
  function cnt(n, one, two, many) { n = num(n); return n === 1 ? one : n === 2 ? two : n + ' ' + many; }
  function nTrainees(n) { return cnt(n, 'מתאמן אחד', 'שני מתאמנים', 'מתאמנים'); }
  function nWorkouts(n) { return cnt(n, 'אימון אחד', 'שני אימונים', 'אימונים'); }
  /* "דנה, יוסי ורון" · "דנה, יוסי, רון ועוד 2" · עם תחילית: "לדנה, ליוסי ולרון" */
  function joinNames(list, max, pre) {
    max = max || 3; pre = pre || '';
    var a = (list || []).map(function (x) { return first(x.name); }).filter(Boolean);
    var extra = a.length - max;
    if (extra > 0) a = a.slice(0, max);
    a = a.map(function (s) { return pre + s; });
    if (extra > 0) return a.join(', ') + ' ועוד ' + (extra === 1 ? 'אחד' : extra);
    if (a.length <= 1) return a[0] || '';
    return a.slice(0, -1).join(', ') + ' ו' + a[a.length - 1];
  }
  function helloOf(hr) { return hr < 5 ? 'לילה טוב' : hr < 12 ? 'בוקר טוב' : hr < 17 ? 'צהריים טובים' : hr < 21 ? 'ערב טוב' : 'לילה טוב'; }
  function leftTxt(w) { w = num(w); return w <= 1 ? 'השבוע' : w === 2 ? 'בעוד שבועיים' : 'בעוד ' + w + ' שבועות'; }

  /* =====================================================================
     התסריט. מקבל עובדות (ראה collect) ומחזיר סצנות:
     { id, title, tone, say:[משפטים], panel:{type,…}, go:{view,arg} }
     say הוא מה שנאמר וגם מה שמוצג בכתובית — אותו טקסט בדיוק, כדי שמי
     שהשתיק את הקול יקבל את אותו דוח.
     ===================================================================== */
  function script(F) {
    F = F || {};
    var sc = [], n = num(F.n), total = num(F.total), hr = num(F.hour);
    var pains = F.pains || [], hard = F.hard || [], ending = F.ending || [], ended = F.ended || [],
        unpaid = F.unpaid || [], ck = F.checkins || [], noProg = F.noProgram || [],
        top = F.top || [], prs = F.prs || [], bdays = F.birthdays || [];
    /* בלי הדיווחים מהשרת כל המתאמנים נראים "נעלמים" — לא אומרים את זה עד שהם נטענו */
    var risk = F.logsReady === false ? [] : (F.risk || []);
    var payDue = unpaid.length && F.payDue !== false;

    var topics = (pains.length || hard.length ? 1 : 0) + (risk.length ? 1 : 0) + (ending.length || ended.length ? 1 : 0)
               + (payDue ? 1 : 0) + (ck.length || noProg.length ? 1 : 0);

    /* ---------- פתיחה ---------- */
    var intro = [helloOf(hr) + (F.coach ? ', ' + F.coach : '') + '.'];
    if (F.today) {
      var d = new Date(String(F.today).slice(0, 10) + 'T00:00');
      if (!isNaN(d)) intro.push('יום ' + HE_DAYS[d.getDay()] + ', ' + d.getDate() + ' ב' + HE_MON[d.getMonth()] + '.');
    }
    if (!total) {
      intro.push('עוד אין מתאמנים במערכת.');
      sc.push({ id: 'intro', title: 'פתיחה', say: intro, panel: null });
      sc.push({ id: 'end', title: 'מתחילים', tone: '',
        say: ['ברגע שיתווסף המתאמן הראשון, יופיע כאן דוח מצב מלא.'],
        panel: { type: 'end', line: 'הצעד הראשון: להוסיף מתאמן.', cta: { label: 'מתאמן חדש', fn: 'new' } } });
      return { scenes: sc, topics: 0, empty: true };
    }
    intro.push(topics ? 'יש היום ' + cnt(topics, 'נושא אחד', 'שני נושאים', 'נושאים') + ' על הפרק.'
                      : 'הכול מסודר. אין היום שום דבר דחוף.');
    sc.push({ id: 'intro', title: 'פתיחה', say: intro, panel: null });

    /* ---------- השבוע ---------- */
    if (n) {
      var trained = num(F.trained), wo = num(F.workouts), prev = num(F.workoutsPrev), planned = num(F.planned);
      var wk = [];
      if (n === 1) wk.push(trained ? 'המתאמן שלך התאמן השבוע.' : 'המתאמן שלך עוד לא התאמן השבוע.');
      else if (!trained) wk.push('השבוע עוד אף מתאמן לא דיווח על אימון.');
      else wk.push('השבוע התאמנו ' + trained + ' מתוך ' + n + ' מתאמנים.');
      if (wo || prev) {
        var dl = wo - prev, s = (wo === 1 ? 'נרשם ' : 'נרשמו ') + (wo ? nWorkouts(wo) : 'אפס אימונים');
        if (F.workoutsPrev == null) s += '.';
        else if (!dl) s += ', בדיוק כמו בשבוע שעבר.';
        else s += ', ' + cnt(Math.abs(dl), 'אחד', 'שניים', '').trim() + (dl > 0 ? ' יותר' : ' פחות') + ' מהשבוע שעבר.';
        wk.push(s);
      }
      var pct = planned ? Math.round(wo / planned * 100) : null;
      if (pct != null && wo) wk.push(pct > 100 ? 'זה יותר ממה שתוכנן לשבוע.' : 'זה ' + pct + ' אחוז מהאימונים שתוכננו לשבוע.');
      sc.push({ id: 'week', title: 'השבוע', tone: '', say: wk, go: { view: 'dash' },
        panel: { type: 'week', trained: trained, n: n, workouts: wo, delta: F.workoutsPrev == null ? null : wo - prev,
                 weighins: num(F.weighins), planned: planned, pct: pct == null ? null : Math.min(100, pct), weeks: (F.weeks || []).slice(-8) } });
    }

    /* ---------- היום ---------- */
    var ses = F.sessionsToday || [], repT = F.reportedToday || [], repY = F.reportedYesterday || [];
    if (ses.length || repT.length || repY.length) {
      var td = [];
      if (ses.length) {
        td.push('היום ' + (ses.length === 1 ? 'יש ביומן אימון אחד.' : 'יש ביומן ' + nWorkouts(ses.length) + '.'));
        var nowHM = String(F.nowHM || '00:00');
        var next = ses.filter(function (x) { return x.status === 'scheduled' && x.time && String(x.time) >= nowHM; })[0];
        if (next) td.push('הבא בשעה ' + next.time + (next.name ? ', עם ' + first(next.name) : '') + '.');
      }
      if (repT.length) td.push((repT.length === 1 ? first(repT[0].name) + ' כבר ' + g(repT[0], 'דיווח', 'דיווחה') + ' היום על אימון.'
        : nTrainees(repT.length) + ' כבר דיווחו היום על אימון: ' + joinNames(repT) + '.'));
      else if (repY.length) td.push(repY.length === 1 ? first(repY[0].name) + ' ' + g(repY[0], 'דיווח', 'דיווחה') + ' אתמול על אימון.'
        : 'אתמול דיווחו על אימון ' + nTrainees(repY.length) + ': ' + joinNames(repY) + '.');
      sc.push({ id: 'today', title: 'היום', tone: '', say: td, go: { view: ses.length ? 'schedule' : 'dash' },
        panel: { type: 'today', sessions: ses, reported: repT.length ? repT : repY, when: repT.length ? 'today' : 'yesterday' } });
    }

    /* ---------- כאב ועומס ---------- */
    if (pains.length || hard.length) {
      var b = [];
      if (pains.length === 1) {
        var p0 = pains[0];
        b.push(first(p0.name) + ' ' + g(p0, 'דיווח', 'דיווחה') + ' על כאב' + (p0.whenSay ? ' ' + p0.whenSay : '') + '.');
        b.push('כדאי לבדוק ' + g(p0, 'איתו', 'איתה') + ' לפני האימון הבא.');
      } else if (pains.length) {
        b.push(nTrainees(pains.length) + ' דיווחו על כאב: ' + joinNames(pains) + '.');
        b.push('כדאי לבדוק איתם לפני האימון הבא.');
      }
      if (hard.length === 1) {
        b.push(first(hard[0].name) + ' ' + g(hard[0], 'סימן', 'סימנה') + ' "קשה" ' + num(hard[0].n) + ' אימונים ברצף.');
        if (!pains.length) b.push('אולי כדאי להוריד עומס.');
      } else if (hard.length) {
        b.push(nTrainees(hard.length) + ' סימנו "קשה" כמה אימונים ברצף: ' + joinNames(hard) + '.');
        if (!pains.length) b.push('אולי כדאי להוריד עומס.');
      }
      var rowsB = pains.map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: x.note ? '"' + x.note + '"' : 'דיווח על כאב', tag: x.when || '', bad: true }; })
        .concat(hard.map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: '"קשה" ' + num(x.n) + ' אימונים ברצף', tag: 'עומס' }; }));
      sc.push({ id: 'body', title: 'כאב ועומס', tone: pains.length ? 'bad' : 'warn', say: b,
        go: { view: 'trainee', arg: rowsB[0].id }, panel: { type: 'list', rows: rowsB } });
    }

    /* ---------- מתקררים ---------- */
    if (risk.length) {
      var r = [];
      if (risk.length === 1) {
        var r0 = risk[0];
        r.push(r0.days != null ? first(r0.name) + ' בלי פעילות כבר ' + r0.days + ' ימים.'
                               : first(r0.name) + ' עוד לא ' + g(r0, 'דיווח', 'דיווחה') + ' על שום פעילות.');
        r.push('הודעה קצרה היום יכולה להחזיר ' + g(r0, 'אותו', 'אותה') + '.');
      } else {
        r.push(nTrainees(risk.length) + ' בלי פעילות עשרה ימים ומעלה: ' + joinNames(risk) + '.');
        r.push('הודעה קצרה היום יכולה להחזיר אותם.');
      }
      sc.push({ id: 'risk', title: 'מתקררים', tone: 'warn', say: r, go: { view: 'trainee', arg: risk[0].id },
        panel: { type: 'list', rows: risk.map(function (x) {
          return { id: x.id, name: x.name, color: x.color, sub: x.last ? 'פעילות אחרונה ' + x.last : 'עוד לא ' + g(x, 'דיווח', 'דיווחה') + ' על פעילות',
                   tag: x.days != null ? x.days + ' ימים' : '' }; }) } });
    }

    /* ---------- תוכניות שמסתיימות ---------- */
    if (ending.length || ended.length) {
      var pl = [];
      if (ended.length === 1) pl.push('התוכנית של ' + first(ended[0].name) + ' הסתיימה.');
      else if (ended.length) pl.push('אצל ' + nTrainees(ended.length) + ' התוכנית כבר הסתיימה: ' + joinNames(ended) + '.');
      if (ending.length === 1) pl.push('התוכנית של ' + first(ending[0].name) + ' מסתיימת ' + leftTxt(ending[0].left) + '.');
      else if (ending.length) pl.push(nTrainees(ending.length) + ' מסיימים תוכנית בחודש הקרוב: ' + joinNames(ending) + '.');
      var one = ended.length + ending.length === 1 ? (ended[0] || ending[0]) : null;
      pl.push(one ? 'זה הזמן לדבר ' + g(one, 'איתו', 'איתה') + ' על המשך.' : 'זה הזמן לדבר איתם על המשך.');
      var rowsP = ended.map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: x.end ? 'הסתיימה ' + x.end : 'התקופה הסתיימה', tag: 'הסתיימה', bad: true }; })
        .concat(ending.map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: x.end ? 'מסתיימת ' + x.end : '', tag: leftTxt(x.left) }; }));
      sc.push({ id: 'plans', title: 'תוכניות שמסתיימות', tone: 'warn', say: pl, go: { view: 'trainee', arg: rowsP[0].id },
        panel: { type: 'list', rows: rowsP } });
    }

    /* ---------- תשלומים: מספר בלבד, בלי סכומים ובלי שמות בקול ---------- */
    if (payDue) {
      sc.push({ id: 'pay', title: 'תשלומים', tone: 'warn', go: { view: 'money' },
        say: [cnt(unpaid.length, 'מתאמן אחד עוד לא שילם', 'שני מתאמנים עוד לא שילמו', 'מתאמנים עוד לא שילמו') + (F.month ? ' על ' + F.month : ' החודש') + '.'],
        panel: { type: 'chips', rows: unpaid, cta: { label: 'למסך התשלומים', view: 'money' } } });
    }

    /* ---------- עוד על השולחן ---------- */
    if (ck.length || noProg.length) {
      var ds = [];
      if (ck.length) ds.push(cnt(ck.length, 'צ׳ק-אין חודשי אחד דורש', 'שני צ׳ק-אינים חודשיים דורשים', 'צ׳ק-אינים חודשיים דורשים') + ' תשומת לב: ' + joinNames(ck) + '.');
      if (noProg.length) ds.push(noProg.length === 1 ? 'ל' + first(noProg[0].name) + ' עדיין אין תוכנית אימון.'
                                                     : 'אצל ' + nTrainees(noProg.length) + ' עדיין אין תוכנית אימון.');
      var rowsD = ck.map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: x.pain ? g(x, 'כתב שכואב לו', 'כתבה שכואב לה') + ' בצ׳ק-אין' : 'ציון נמוך בצ׳ק-אין החודשי', tag: 'צ׳ק-אין', bad: !!x.pain }; })
        .concat(noProg.map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: 'אין עדיין תוכנית אימון', tag: 'תוכנית' }; }));
      sc.push({ id: 'desk', title: 'עוד על השולחן', tone: '', say: ds, go: { view: 'trainee', arg: rowsD[0].id },
        panel: { type: 'list', rows: rowsD } });
    }

    /* ---------- נקודות אור ---------- */
    var best = top.length && num(top[0].n) >= 2 ? top.filter(function (x) { return num(x.n) === num(top[0].n); }) : [];
    if (best.length || prs.length || bdays.length) {
      var w = [];
      if (best.length === 1) w.push(g(best[0], 'הכי עקבי', 'הכי עקבית') + ' השבוע: ' + first(best[0].name) + ', עם ' + nWorkouts(best[0].n) + '.');
      else if (best.length && best.length <= 3) w.push('הכי עקביים השבוע: ' + joinNames(best) + ', עם ' + nWorkouts(best[0].n) + ' כל אחד.');
      else if (best.length) w.push(nTrainees(best.length) + ' סיימו השבוע ' + nWorkouts(best[0].n) + ' כל אחד.');
      if (prs.length === 1) w.push(first(prs[0].name) + ' ' + g(prs[0], 'קבע', 'קבעה') + ' שיא אישי חדש' + (prs[0].exercise ? ' ב' + prs[0].exercise : '') + '.');
      else if (prs.length) w.push('נרשמו ' + prs.length + ' שיאים אישיים חדשים.');
      if (bdays.length === 1) w.push((w.length ? 'ול' : 'ל') + first(bdays[0].name) + ' יש היום יום הולדת.');
      else if (bdays.length) w.push('היום חוגגים יום הולדת: ' + joinNames(bdays) + '.');
      sc.push({ id: 'wins', title: 'נקודות אור', tone: 'ok', say: w, go: { view: 'progress' },
        panel: { type: 'wins', top: top.filter(function (x) { return num(x.n) >= 1; }).slice(0, 3), prs: prs.slice(0, 3), birthdays: bdays } });
    }

    /* ---------- סיכום: דבר אחד לעשות קודם ---------- */
    var line, cta = null;
    if (pains.length) { line = 'הדבר הראשון להיום: לבדוק מה שלום ' + joinNames(pains, 2) + '.'; cta = { label: 'לתיק של ' + first(pains[0].name), view: 'trainee', arg: pains[0].id }; }
    else if (ended.length) { line = 'הדבר הראשון להיום: לסגור המשך עם ' + joinNames(ended, 2) + '.'; cta = { label: 'לתיק של ' + first(ended[0].name), view: 'trainee', arg: ended[0].id }; }
    else if (risk.length) { line = 'הדבר הראשון להיום: לשלוח הודעה ' + joinNames(risk, 2, 'ל') + '.'; cta = { label: 'לתיק של ' + first(risk[0].name), view: 'trainee', arg: risk[0].id }; }
    else if (ending.length) { line = 'הדבר הראשון להיום: לדבר על המשך עם ' + joinNames(ending, 2) + '.'; cta = { label: 'לתיק של ' + first(ending[0].name), view: 'trainee', arg: ending[0].id }; }
    else if (payDue) { line = 'הדבר הראשון להיום: לשלוח תזכורות תשלום.'; cta = { label: 'למסך התשלומים', view: 'money' }; }
    else if (ck.length) { line = 'הדבר הראשון להיום: לעבור על הצ׳ק-אין של ' + joinNames(ck, 2) + '.'; cta = { label: 'לתיק של ' + first(ck[0].name), view: 'trainee', arg: ck[0].id }; }
    else if (noProg.length) { line = 'הדבר הראשון להיום: לבנות תוכנית ' + joinNames(noProg, 2, 'ל') + '.'; cta = { label: 'לתיק של ' + first(noProg[0].name), view: 'trainee', arg: noProg[0].id }; }
    else line = 'אין היום משהו דחוף. אפשר להתרכז באימונים.';
    var bye = hr < 5 ? 'לילה טוב.' : hr < 12 ? 'שיהיה יום חזק.' : hr < 17 ? 'המשך יום חזק.' : hr < 21 ? 'ערב טוב.' : 'לילה טוב.';
    sc.push({ id: 'end', title: 'סיכום', tone: '', say: [line, 'זה הדוח. ' + bye], panel: { type: 'end', line: line, cta: cta } });

    return { scenes: sc, topics: topics, empty: false };
  }

  /* כל הדוח כטקסט אחד — לבדיקות, ולמי שרוצה להעתיק */
  function text(F) {
    return script(F).scenes.map(function (s) { return s.say.join(' '); }).join('\n');
  }

  /* =====================================================================
     איסוף העובדות מהאפליקציה. כל חלק בתוך try משלו: חישוב אחד שנכשל
     מוריד נושא אחד מהדוח, לא את הדוח כולו.
     ===================================================================== */
  function collect() {
    var st = W.S || {}, set = st.settings || {}, now = new Date();
    var F = { coach: first(set.trainer), business: set.business || '', hour: now.getHours(),
              nowHM: ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2),
              month: HE_MON[now.getMonth()], n: 0, total: 0, logsReady: true };
    if (typeof todayISO !== 'function' || typeof activeTrainees !== 'function') return F;
    var t = todayISO(), act = activeTrainees();
    var live = act.filter(function (x) { return x.status !== 'paused'; });
    var actv = act.filter(function (x) { return x.status === 'active'; });
    var hasDash = typeof DASH !== 'undefined';
    var logs = (hasDash && DASH.logs) || [];
    var byId = {}; act.forEach(function (x) { byId[x.id] = x; });
    var row = function (x, more) {
      var o = { id: x.id, name: x.name || 'בלי שם', gender: x.gender || '', color: (typeof tColor === 'function') ? tColor(x) : '' };
      if (more) for (var k in more) o[k] = more[k];
      return o;
    };
    var gap = function (iso) { return Math.round((new Date(t + 'T00:00') - new Date(String(iso).slice(0, 10) + 'T00:00')) / DAY); };
    F.today = t; F.total = act.length; F.n = live.length;
    try { F.logsReady = !(typeof dashSynced === 'function' && dashSynced()) || (hasDash && DASH.logs !== null); } catch (e) {}

    try {
      var se = dashSeries();
      F.n = se.n; F.trained = se.tr[0]; F.workouts = se.wo[0]; F.workoutsPrev = se.wo[1]; F.weighins = se.wg[0];
      F.weeks = se.wo.slice().reverse();
    } catch (e) {}
    try { F.planned = dashPlanned(actv); } catch (e) {}

    try {
      F.sessionsToday = (st.sessions || []).filter(function (s) { return s.date === t && s.status !== 'cancelled' && byId[s.traineeId]; })
        .sort(function (a, b) { return String(a.time || '').localeCompare(String(b.time || '')); })
        .map(function (s) { return row(byId[s.traineeId], { time: s.time || '', status: s.status || '' }); });
    } catch (e) {}

    try {
      var y = addDays(t, -1), seenT = {}, seenY = {}; F.reportedToday = []; F.reportedYesterday = [];
      var mark = function (id, day) {
        var x = byId[id]; if (!x) return; day = String(day).slice(0, 10);
        if (day === t && !seenT[id]) { seenT[id] = 1; F.reportedToday.push(row(x)); }
        if (day === y && !seenY[id]) { seenY[id] = 1; F.reportedYesterday.push(row(x)); }
      };
      logs.forEach(function (l) { mark(l.trainee_id, l.date); });
      (st.sessions || []).forEach(function (s) { if (s.status === 'done') mark(s.traineeId, s.date); });
    } catch (e) {}

    /* כאב ורצף "קשה": אותה בדיקה של "דורש טיפול" בלוח, 14 ימים אחורה */
    try {
      var since = addDays(t, -14); F.pains = []; F.hard = [];
      act.forEach(function (x) {
        var mine = logs.filter(function (l) { return l.trainee_id === x.id && String(l.date).slice(0, 10) >= since; })
          .sort(function (a, b) { return String(b.created_at || b.date).localeCompare(String(a.created_at || a.date)); });
        var hurt = mine.filter(function (l) { return painIn(l.note); })[0];
        if (hurt) {
          var note = String(hurt.note).trim(), dg = gap(hurt.date);
          F.pains.push(row(x, { note: note.length > 90 ? note.slice(0, 90) + '…' : note,
            when: dashAgo(hurt.created_at, hurt.date), whenSay: dg === 0 ? 'היום' : dg === 1 ? 'אתמול' : dg > 1 && dg < 7 ? 'לפני ' + dg + ' ימים' : '' }));
        }
        var h = 0; for (var i = 0; i < mine.length; i++) { if (mine[i].feel === 'קשה') h++; else break; }
        if (h >= 2) F.hard.push(row(x, { n: h }));
      });
    } catch (e) {}

    try {
      var G = dashGroups();
      F.risk = G.risk.map(function (x) { var la = lastActivity(x); return row(x, { days: la ? gap(la) : null, last: la ? fmtDate(la) : '' }); })
        .sort(function (a, b) { return (b.days == null ? 1e6 : b.days) - (a.days == null ? 1e6 : a.days); });
      F.ending = G.renew.map(function (o) { return row(o.x, { left: o.p.left, end: 'ב-' + fmtDate(o.p.endISO) }); });
      F.ended = G.ended.map(function (o) { return row(o.x, { end: 'ב-' + fmtDate(o.p.endISO) }); });
      F.checkins = G.ck.map(function (x) { var c = ckOf(x, t.slice(0, 7)); return row(x, { pain: !!(c && c.pain) }); });
    } catch (e) {}

    /* תשלומים: אותו כלל של "הצוות שלי" — רק אחרי יום התשלום שהמאמן הגדיר */
    try {
      F.unpaid = unpaidThisMonth().map(function (o) { return row(o.t); });
      F.payDue = Number(t.slice(8, 10)) > num((set.biz || {}).payDay || 10);
    } catch (e) {}

    try {
      F.noProgram = actv.filter(function (x) { return !(((x.program || {}).days) || []).length && !(x.meals || []).length; }).map(function (x) { return row(x); });
    } catch (e) {}

    /* מי התאמן בהכי הרבה ימים שונים ב-7 הימים האחרונים */
    try {
      var from = addDays(t, -6);
      F.top = live.map(function (x) {
        var days = {};
        logs.forEach(function (l) { var dd = String(l.date).slice(0, 10); if (l.trainee_id === x.id && dd >= from && dd <= t) days[dd] = 1; });
        (st.sessions || []).forEach(function (s) { if (s.traineeId === x.id && s.status === 'done' && s.date >= from && s.date <= t) days[s.date] = 1; });
        return row(x, { n: Object.keys(days).length });
      }).filter(function (x) { return x.n; })
        .sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name, 'he'); }).slice(0, 6);
    } catch (e) {}

    try {
      var from7 = addDays(t, -6);
      F.prs = (st.prs || []).filter(function (p) { return byId[p.traineeId] && String(p.date) >= from7 && String(p.date) <= t; })
        .map(function (p) { return row(byId[p.traineeId], { exercise: p.exercise || '', value: p.value || '', unit: p.unit || 'ק״ג', reps: p.reps || '' }); });
    } catch (e) {}

    try {
      F.birthdays = act.filter(function (x) { return isBirthday(x.birth, t) && !birthGuess(x); })
        .map(function (x) { return row(x, { age: bdayAge(x.birth, t) }); });
    } catch (e) {}

    return F;
  }

  /* =====================================================================
     המסך
     ===================================================================== */
  function E(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ini(name) { var p = String(name || '?').trim().split(/\s+/); return (p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : ''); }

  var CSS = ''
    /* הכפתור בלוח הבקרה */
    + '.dh-brief{margin-top:16px}.dh-brief+.dh-acts{margin-top:8px}'
    + '.bf-go{display:flex;align-items:center;gap:10px;width:100%;text-align:right;background:linear-gradient(135deg,rgba(var(--or-rgb),.20),rgba(var(--or-rgb),.06));'
    + 'color:var(--tx);border:1px solid rgba(var(--or-rgb),.5);border-radius:12px;padding:10px 12px;font-family:inherit;cursor:pointer}'
    + '.bf-go:hover{border-color:var(--or)}'
    + '.bf-go .bf-gi{width:34px;height:34px;flex:none;color:var(--or)}.bf-go .bf-gi svg{width:100%;height:100%;display:block}'
    + '.bf-go .bf-gi .s{transform-origin:20px 20px;animation:bfSpin 9s linear infinite}'
    + '.bf-go b{display:block;font-size:14.5px;font-weight:700;line-height:1.2}.bf-go small{display:block;font-size:11.5px;font-weight:400;color:var(--mut);line-height:1.3}'
    + '.bf-go.sm{display:inline-flex;width:auto;padding:6px 12px 6px 9px;gap:7px;border-radius:var(--r-s)}.bf-go.sm .bf-gi{width:22px;height:22px}.bf-go.sm b{font-size:14px}'
    /* המסך המלא. הצבעים קבועים ולא מהערכה: המסך כהה תמיד, גם בערכה הבהירה */
    + '.bf{position:fixed;inset:0;z-index:150;display:flex;flex-direction:column;color:#F7F2EA;background:#100A06;font-family:"Heebo",system-ui,sans-serif;font-size:15px;line-height:1.5;'
    + '--g:#C49A6C;--g2:#E7C89B;--cr:#F7F2EA;--mu:#C3B39C;--dm:#8E7E69;--bd:#E0716A;--ln:rgba(196,154,108,.24);'
    + 'opacity:0;transition:opacity .35s ease;overflow:hidden;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}'
    + '.bf.on{opacity:1}.bf *{box-sizing:border-box}.bf button{font-family:inherit;cursor:pointer}'
    + '.bf-bg{position:absolute;inset:0;pointer-events:none;background:radial-gradient(62% 44% at 50% 26%,rgba(196,154,108,.17),transparent 72%),radial-gradient(80% 50% at 50% 112%,rgba(184,144,31,.10),transparent 70%),'
    + 'linear-gradient(rgba(196,154,108,.04) 1px,transparent 1px) 0 0/100% 46px,linear-gradient(90deg,rgba(196,154,108,.04) 1px,transparent 1px) 0 0/46px 100%}'
    + '.bf-top{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 16px 6px}'
    + '.bf-id{flex:1;min-width:0;line-height:1.25}.bf-id b{display:block;font-size:13.5px;letter-spacing:.06em;font-weight:700;color:var(--g2)}'
    + '.bf-id span{display:block;font-size:11.5px;color:var(--dm);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.bf-ib{width:40px;height:40px;flex:none;border-radius:50%;border:1px solid var(--ln);background:rgba(48,35,26,.55);color:var(--mu);display:grid;place-items:center;padding:0}'
    + '.bf-ib svg{width:18px;height:18px;display:block}.bf-ib.off{color:var(--dm)}'
    + '.bf-hint{position:absolute;top:calc(60px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);max-width:92vw;font-size:12px;color:var(--mu);background:rgba(38,27,20,.96);border:1px solid var(--ln);'
    + 'border-radius:20px;padding:5px 13px;text-align:center;opacity:0;transition:opacity .3s;pointer-events:none;z-index:3}.bf-hint.on{opacity:1}'
    + '.bf-stage{position:relative;flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 16px 14px;display:flex;flex-direction:column;align-items:center;scrollbar-width:none}'
    + '.bf-stage::-webkit-scrollbar{display:none}'
    + '.bf-side{position:sticky;top:0;z-index:2;width:100%;display:flex;flex-direction:column;align-items:center;padding-bottom:14px;background:linear-gradient(180deg,#110B07 0,#110B07 80%,rgba(17,11,7,0))}'
    + '.bf-core{position:relative;flex:none;width:min(60vw,250px);aspect-ratio:1;margin-top:8vh;transition:width .75s cubic-bezier(.2,.8,.2,1),margin .75s cubic-bezier(.2,.8,.2,1)}'
    + '.bf.run .bf-core{width:88px;margin-top:0}'
    + '.bf-core svg{width:100%;height:100%;display:block;overflow:visible;opacity:0;transform:scale(.55) rotate(-40deg);transition:opacity .7s,transform 1.1s cubic-bezier(.2,.8,.2,1)}'
    + '.bf.on .bf-core svg{opacity:1;transform:none}'
    + '.bf-core .r1,.bf-core .r2,.bf-core .r3,.bf-core .r4,.bf-core .disc{transform-origin:100px 100px}'
    + '.bf-core .r1{animation:bfSpin 46s linear infinite}.bf-core .r2{animation:bfSpin 21s linear infinite reverse}'
    + '.bf-core .r3{animation:bfSpin 7.5s linear infinite}.bf-core .r4{animation:bfSpin 13s linear infinite reverse}'
    + '.bf-core .disc{animation:bfBreath 3.6s ease-in-out infinite}.bf.talk .bf-core .disc{animation-duration:1s}'
    + '.bf-core .eq rect{transform-box:fill-box;transform-origin:center;transform:scaleY(.16);transition:transform .25s}'
    + '.bf.talk .bf-core .eq rect{animation:bfEq .6s ease-in-out infinite alternate}'
    + '.bf.paused .bf-core *{animation-play-state:paused!important}'
    + '.bf-hello{margin-top:20px;text-align:center;font-family:"Frank Ruhl Libre",Georgia,serif;font-weight:700;font-size:30px;line-height:1.15;letter-spacing:-.02em;opacity:0;transform:translateY(8px);transition:opacity .5s,transform .5s;max-height:120px}'
    + '.bf-hello small{display:block;font-family:"Heebo",sans-serif;font-weight:400;font-size:13.5px;color:var(--mu);margin-top:7px;letter-spacing:0}'
    + '.bf.hi .bf-hello{opacity:1;transform:none}.bf.run .bf-hello{opacity:0;max-height:0;margin:0;overflow:hidden;transition:opacity .25s,max-height .5s,margin .5s}'
    + '.bf-panels{width:100%;max-width:540px;display:flex;flex-direction:column;gap:12px;margin-top:6px}'
    + '.bf-p{position:relative;border:1px solid var(--ln);border-radius:16px;background:linear-gradient(180deg,rgba(56,41,30,.78),rgba(33,23,16,.78));padding:13px 14px 12px;animation:bfIn .55s cubic-bezier(.2,.8,.2,1) both;transition:opacity .4s,border-color .4s,box-shadow .4s}'
    + '.bf-p.past{opacity:.66}.bf-p.cur{border-color:rgba(231,200,155,.62);box-shadow:0 0 0 1px rgba(231,200,155,.10),0 18px 40px rgba(0,0,0,.45)}'
    + '.bf-p.bad.cur{border-color:rgba(224,113,106,.72)}.bf.done .bf-p{opacity:1}'
    + '.bf-ph{display:flex;align-items:center;gap:8px;margin-bottom:9px;cursor:pointer}.bf-ph i{font-style:normal;font-size:11px;letter-spacing:.1em;color:var(--dm);font-variant-numeric:tabular-nums}'
    + '.bf-ph b{font-size:14px;font-weight:700;color:var(--g2)}.bf-p.bad .bf-ph b{color:var(--bd)}'
    + '.bf-ph:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,var(--ln))}'
    + '.bf-ph em{order:3;font-style:normal;font-size:11.5px;border-radius:20px;padding:1px 9px;border:1px solid var(--ln);color:var(--mu)}'
    + '.bf-nums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}'
    + '.bf-num{border:1px solid rgba(196,154,108,.15);border-radius:12px;padding:10px 4px 8px;text-align:center;background:rgba(16,10,6,.38)}'
    + '.bf-num b{display:block;font-size:28px;font-weight:800;line-height:1.05;font-variant-numeric:tabular-nums;color:var(--cr)}.bf-num b small{font-size:14px;font-weight:500;color:var(--dm)}'
    + '.bf-num>span{display:block;font-size:11.5px;color:var(--mu);margin-top:3px}.bf-num>u{display:block;text-decoration:none;font-size:10.5px;margin-top:1px;color:var(--dm);min-height:16px;white-space:nowrap}'
    + '.bf-num>u.up{color:var(--g2)}.bf-num>u.dn{color:var(--bd)}'
    + '.bf-chart{display:flex;align-items:flex-end;gap:6px;height:70px;margin-top:12px}'
    + '.bf-chart i{flex:1;height:var(--h);min-height:3px;border-radius:4px 4px 2px 2px;background:linear-gradient(180deg,rgba(196,154,108,.78),rgba(196,154,108,.2));transform-origin:bottom;animation:bfGrow .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--k)*55ms + .15s)}'
    + '.bf-chart i.now{background:linear-gradient(180deg,#F3DCB4,#C49A6C)}'
    + '.bf-cl{display:flex;justify-content:space-between;font-size:10.5px;color:var(--dm);margin-top:5px}'
    + '.bf-exec{display:flex;align-items:center;gap:12px;margin-top:12px;padding-top:11px;border-top:1px solid rgba(196,154,108,.12)}'
    + '.bf-ring{width:56px;height:56px;flex:none;position:relative}.bf-ring svg{width:100%;height:100%;transform:rotate(-90deg);display:block}'
    + '.bf-ring circle{fill:none;stroke-width:6}.bf-ring .bg{stroke:rgba(196,154,108,.17)}.bf-ring .fg{stroke:var(--g2);stroke-linecap:round;transition:stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1) .25s}'
    + '.bf-ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:13px;font-weight:800;direction:ltr}'
    + '.bf-exec p{margin:0;font-size:13px;color:var(--mu);line-height:1.45}.bf-exec p b{color:var(--cr);font-weight:700}'
    + '.bf-sub{font-size:11.5px;color:var(--dm);margin:10px 0 2px;letter-spacing:.04em}'
    + '.bf-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(196,154,108,.11);cursor:pointer;animation:bfIn .45s both;animation-delay:calc(var(--k)*70ms + .12s)}'
    + '.bf-row.first{border-top:0;padding-top:2px}'
    + '.bf-av{width:34px;height:34px;flex:none;border-radius:10px;display:grid;place-items:center;font-weight:900;font-size:12.5px;color:#140700;background:var(--g)}'
    + '.bf-rb{flex:1;min-width:0}.bf-rb b{display:block;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.bf-rb span{display:block;font-size:12px;color:var(--mu);line-height:1.4;overflow-wrap:anywhere}'
    + '.bf-tag{flex:none;font-size:11.5px;color:var(--mu);border:1px solid var(--ln);border-radius:20px;padding:2px 9px;white-space:nowrap}.bf-tag.bad{color:var(--bd);border-color:rgba(224,113,106,.42)}'
    + '.bf-time{flex:none;min-width:46px;text-align:center;font-size:14px;font-weight:700;color:var(--g2);font-variant-numeric:tabular-nums;direction:ltr}'
    + '.bf-more{font-size:12px;color:var(--dm);padding-top:8px}'
    + '.bf-chips{display:flex;flex-wrap:wrap;gap:7px}'
    + '.bf-chip{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--ln);border-radius:22px;padding:4px;padding-inline-end:11px;font-size:12.5px;cursor:pointer;animation:bfIn .4s both;animation-delay:calc(var(--k)*50ms + .1s)}'
    + '.bf-chip .bf-av{width:24px;height:24px;border-radius:50%;font-size:10px}'
    + '.bf-lead{display:flex;align-items:center;gap:10px;padding:6px 0;cursor:pointer}.bf-lead .nm{flex:0 0 34%;min-width:0;font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.bf-lead .bar{flex:1;height:6px;border-radius:6px;background:rgba(196,154,108,.15);overflow:hidden}'
    + '.bf-lead .bar i{display:block;height:100%;width:var(--w);border-radius:6px;background:linear-gradient(270deg,#C49A6C,#F3DCB4);animation:bfW .9s cubic-bezier(.2,.8,.2,1) both .25s}'
    + '.bf-lead .n{flex:none;min-width:18px;text-align:center;font-weight:800;font-size:14px;color:var(--g2);font-variant-numeric:tabular-nums}'
    + '.bf-big{font-family:"Frank Ruhl Libre",Georgia,serif;font-size:19px;font-weight:700;line-height:1.35;letter-spacing:-.01em}'
    + '.bf-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}'
    + '.bf-btn{flex:1 1 auto;border:1px solid rgba(231,200,155,.5);background:transparent;color:var(--g2);border-radius:11px;padding:10px 14px;font-weight:700;font-size:14px}'
    + '.bf-btn.main{background:var(--g);color:#1C140E;border-color:var(--g)}'
    + '.bf-bot{position:relative;flex:none;padding:6px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(16,10,6,0),rgba(16,10,6,.94) 22%)}'
    + '.bf-cap{min-height:54px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:17px;line-height:1.4;font-weight:500;color:var(--cr);padding:0 4px;text-wrap:balance}'
    + '.bf-cap span{animation:bfCap .32s ease both}'
    + '.bf-prog{display:flex;gap:4px;margin:8px 0 11px}'
    + '.bf-prog i{position:relative;flex:1;height:3px;border-radius:3px;background:rgba(196,154,108,.2);cursor:pointer}'
    + '.bf-prog i:before{content:"";position:absolute;inset:0;border-radius:3px;background:var(--g2);transform:scaleX(var(--f,0));transform-origin:right center;transition:transform .35s}'
    + '.bf-prog i:after{content:"";position:absolute;inset:-12px 0}'
    + '.bf-ctl{display:flex;align-items:center;justify-content:center;gap:22px}'
    + '.bf-ctl button{width:46px;height:46px;border-radius:50%;border:1px solid var(--ln);background:rgba(48,35,26,.55);color:var(--cr);display:grid;place-items:center;padding:0}'
    + '.bf-ctl button.pl{width:58px;height:58px;background:var(--g);color:#1C140E;border-color:var(--g)}'
    + '.bf-ctl svg{width:20px;height:20px;display:block}.bf-ctl button:disabled{opacity:.3;cursor:default}'
    + '@keyframes bfSpin{to{transform:rotate(360deg)}}'
    + '@keyframes bfBreath{0%,100%{transform:scale(1);opacity:.82}50%{transform:scale(1.07);opacity:1}}'
    + '@keyframes bfEq{from{transform:scaleY(.18)}to{transform:scaleY(1)}}'
    + '@keyframes bfIn{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}'
    + '@keyframes bfGrow{from{transform:scaleY(0)}to{transform:none}}'
    + '@keyframes bfW{from{width:0}}'
    + '@keyframes bfCap{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}'
    /* מחשב וטאבלט לרוחב: הליבה בצד, והפאנלים נפרסים לרשת — לוח שלם על המסך */
    + '@media(min-width:900px){'
    + '.bf-top{padding:16px 28px 6px}.bf-bot{padding:6px 28px 16px}'
    + '.bf-stage{display:grid;grid-template-columns:minmax(250px,30%) 1fr;gap:30px;align-items:start;padding:6px 28px 14px}'
    + '.bf-side{background:none;padding:5vh 0 0;align-self:start}'
    + '.bf-core,.bf.run .bf-core{width:min(24vw,290px);margin-top:0}'
    + '.bf.run .bf-hello{opacity:1;max-height:120px;margin-top:20px;overflow:visible}'
    + '.bf-panels{max-width:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px;align-content:start;align-items:start;margin-top:4px}'
    + '.bf-cap{font-size:21px;min-height:64px}.bf-prog{max-width:760px;margin-inline:auto}'
    + '}'
    + '@media(max-height:620px){.bf-core{margin-top:3vh;width:min(42vw,190px)}.bf-cap{min-height:44px;font-size:16px}}';

  function css() {
    if (typeof document === 'undefined' || document.getElementById('bf-css')) return;
    var s = document.createElement('style'); s.id = 'bf-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  var SVG_ATTR = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"';
  var IC = {
    x: '<svg ' + SVG_ATTR + '><path d="M6 6l12 12M18 6L6 18"/></svg>',
    snd: '<svg ' + SVG_ATTR + '><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>',
    mute: '<svg ' + SVG_ATTR + '><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.6-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
    again: '<svg ' + SVG_ATTR + '><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5v4.2h4.2"/></svg>',
    /* בעברית קדימה הוא שמאלה */
    next: '<svg ' + SVG_ATTR + '><path d="M15 6l-6 6 6 6"/></svg>',
    prev: '<svg ' + SVG_ATTR + '><path d="M9 6l6 6-6 6"/></svg>'
  };

  /* הליבה: טבעות דקות שמסתובבות, ובמרכז עמודות שזזות כשהבוט מדבר */
  function coreSVG() {
    var ticks = '', i;
    for (i = 0; i < 60; i++) {
      var a = i * 6 * Math.PI / 180, r1 = i % 5 ? 86 : 83, r2 = 89;
      ticks += '<line x1="' + (100 + r1 * Math.cos(a)).toFixed(2) + '" y1="' + (100 + r1 * Math.sin(a)).toFixed(2)
             + '" x2="' + (100 + r2 * Math.cos(a)).toFixed(2) + '" y2="' + (100 + r2 * Math.sin(a)).toFixed(2) + '"/>';
    }
    var bars = '', hs = [10, 18, 26, 34, 26, 18, 10];
    for (i = 0; i < hs.length; i++) {
      bars += '<rect x="' + (100 - 21 + i * 6.4).toFixed(1) + '" y="' + (100 - hs[i] / 2) + '" width="3.4" height="' + hs[i]
            + '" rx="1.7" style="animation-duration:' + (0.46 + ((i * 37) % 5) * 0.07).toFixed(2) + 's;animation-delay:-' + (i * 0.11).toFixed(2) + 's"/>';
    }
    return '<svg viewBox="0 0 200 200" aria-hidden="true">'
      + '<defs><radialGradient id="bfG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#E7C89B" stop-opacity=".42"/><stop offset=".62" stop-color="#C49A6C" stop-opacity=".13"/><stop offset="1" stop-color="#C49A6C" stop-opacity="0"/></radialGradient></defs>'
      + '<circle class="disc" cx="100" cy="100" r="62" fill="url(#bfG)"/>'
      + '<g class="r1" stroke="#C49A6C" stroke-width="1" opacity=".55">' + ticks + '</g>'
      + '<circle cx="100" cy="100" r="96" fill="none" stroke="#C49A6C" stroke-opacity=".28" stroke-width="1"/>'
      + '<circle class="r2" cx="100" cy="100" r="76" fill="none" stroke="#E7C89B" stroke-opacity=".7" stroke-width="1.4" stroke-dasharray="96 30 20 30 140 40 30 91.5"/>'
      + '<circle class="r3" cx="100" cy="100" r="66" fill="none" stroke="#E7C89B" stroke-width="4" stroke-linecap="round" stroke-dasharray="58 356.7"/>'
      + '<circle class="r4" cx="100" cy="100" r="66" fill="none" stroke="#C49A6C" stroke-opacity=".55" stroke-width="4" stroke-linecap="round" stroke-dasharray="22 392.7"/>'
      + '<circle cx="100" cy="100" r="46" fill="rgba(16,10,6,.6)" stroke="#C49A6C" stroke-opacity=".5" stroke-width="1"/>'
      + '<g class="eq" fill="#F3DCB4">' + bars + '</g></svg>';
  }
  function miniSVG() {
    return '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="20" cy="20" r="18" stroke-opacity=".35" stroke-width="1.2"/>'
      + '<circle class="s" cx="20" cy="20" r="13" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="26 55.7"/>'
      + '<path d="M15.5 17v6M20 14v12M24.5 17v6" stroke-width="2.4" stroke-linecap="round"/></svg>';
  }

  /* הכפתור. kind: 'hero' (טלפון, שורה מלאה) או 'sm' (כותרת במחשב) */
  function button(kind) {
    css();
    if (kind === 'sm') return '<button class="bf-go sm" onclick="EBBrief.open()" aria-label="דוח מצב קולי"><span class="bf-gi">' + miniSVG() + '</span><b>דוח מצב</b></button>';
    return '<button class="bf-go" onclick="EBBrief.open()"><span class="bf-gi">' + miniSVG() + '</span>'
      + '<span><b>דוח מצב</b><small>הבוט מקריא מה קורה אצל המתאמנים</small></span></button>';
  }

  /* ---------- פאנלים ---------- */
  function avatar(x) { return '<span class="bf-av"' + (x.color ? ' style="background:' + E(x.color) + '"' : '') + '>' + E(ini(x.name)) + '</span>'; }
  function goAttr(view, arg) { return ' onclick="EBBrief.go(\'' + E(view) + '\'' + (arg != null ? ',\'' + E(arg) + '\'' : '') + ')"'; }
  function listRows(rows, max) {
    max = max || 5;
    var h = rows.slice(0, max).map(function (x, k) {
      return '<div class="bf-row' + (k ? '' : ' first') + '" style="--k:' + k + '"' + goAttr('trainee', x.id) + '>' + avatar(x)
        + '<div class="bf-rb"><b>' + E(x.name) + '</b>' + (x.sub ? '<span>' + E(x.sub) + '</span>' : '') + '</div>'
        + (x.tag ? '<span class="bf-tag' + (x.bad ? ' bad' : '') + '">' + E(x.tag) + '</span>' : '') + '</div>';
    }).join('');
    if (rows.length > max) h += '<div class="bf-more">ועוד ' + (rows.length - max) + '</div>';
    return h;
  }
  function panelBody(p) {
    var h = '', k;
    if (p.type === 'week') {
      var dl = p.delta, chip = dl == null ? '' : !dl ? '<u>כמו שבוע שעבר</u>' : '<u class="' + (dl > 0 ? 'up' : 'dn') + '"><bdi dir="ltr">' + (dl > 0 ? '+' : '−') + Math.abs(dl) + '</bdi> משבוע שעבר</u>';
      h += '<div class="bf-nums">'
        + '<div class="bf-num"><b><bdi dir="ltr"><span data-n="' + p.trained + '">0</span><small>/' + p.n + '</small></bdi></b><span>התאמנו השבוע</span><u></u></div>'
        + '<div class="bf-num"><b data-n="' + p.workouts + '">0</b><span>אימונים</span>' + (chip || '<u></u>') + '</div>'
        + '<div class="bf-num"><b data-n="' + p.weighins + '">0</b><span>שקילות</span><u></u></div></div>';
      var wk = p.weeks || [];
      if (wk.length > 1) {
        var mx = Math.max.apply(null, wk.concat([1]));
        h += '<div class="bf-chart">' + wk.map(function (v, i) {
          return '<i' + (i === wk.length - 1 ? ' class="now"' : '') + ' style="--h:' + Math.max(4, Math.round(v / mx * 100)) + '%;--k:' + i + '"></i>';
        }).join('') + '</div><div class="bf-cl"><span>לפני ' + wk.length + ' שבועות</span><span>השבוע</span></div>';
      }
      if (p.pct != null) {
        var c = 2 * Math.PI * 22;
        h += '<div class="bf-exec"><div class="bf-ring"><svg viewBox="0 0 56 56"><circle class="bg" cx="28" cy="28" r="22"/>'
          + '<circle class="fg" cx="28" cy="28" r="22" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + c.toFixed(1) + '" data-off="' + (c * (1 - p.pct / 100)).toFixed(1) + '"/></svg>'
          + '<b>' + p.pct + '%</b></div><p><b>ביצוע התוכנית</b><br>' + p.workouts + ' מתוך ' + p.planned + ' אימונים שתוכננו לשבוע</p></div>';
      }
    } else if (p.type === 'today') {
      var ses = p.sessions || [], ST = { scheduled: 'מתוכנן', done: 'בוצע', cancelled: 'בוטל', noshow: 'לא הגיע' };
      h += ses.slice(0, 5).map(function (x, i) {
        return '<div class="bf-row' + (i ? '' : ' first') + '" style="--k:' + i + '"' + goAttr('trainee', x.id) + '><span class="bf-time">' + E(x.time || '—') + '</span>'
          + '<div class="bf-rb"><b>' + E(x.name) + '</b></div><span class="bf-tag">' + E(ST[x.status] || '') + '</span></div>';
      }).join('');
      if (ses.length > 5) h += '<div class="bf-more">ועוד ' + (ses.length - 5) + ' ביומן</div>';
      var rep = p.reported || [];
      if (rep.length) {
        h += '<div class="bf-sub">' + (p.when === 'today' ? 'דיווחו היום על אימון' : 'דיווחו אתמול על אימון') + '</div><div class="bf-chips">'
          + rep.slice(0, 8).map(function (x, i) { return '<span class="bf-chip" style="--k:' + i + '"' + goAttr('trainee', x.id) + '>' + avatar(x) + E(first(x.name)) + '</span>'; }).join('')
          + (rep.length > 8 ? '<span class="bf-chip" style="--k:8;padding-inline-start:11px">+' + (rep.length - 8) + '</span>' : '') + '</div>';
      }
    } else if (p.type === 'list') {
      h += listRows(p.rows || []);
    } else if (p.type === 'chips') {
      var rs = p.rows || [];
      h += '<div class="bf-chips">' + rs.slice(0, 12).map(function (x, i) { return '<span class="bf-chip" style="--k:' + i + '"' + goAttr('trainee', x.id) + '>' + avatar(x) + E(first(x.name)) + '</span>'; }).join('')
        + (rs.length > 12 ? '<span class="bf-chip" style="--k:12;padding-inline-start:11px">+' + (rs.length - 12) + '</span>' : '') + '</div>';
      if (p.cta) h += '<div class="bf-acts"><button class="bf-btn"' + goAttr(p.cta.view) + '>' + E(p.cta.label) + '</button></div>';
    } else if (p.type === 'wins') {
      var top = p.top || [], mxn = Math.max.apply(null, top.map(function (x) { return num(x.n); }).concat([1]));
      if (top.length) {
        h += '<div class="bf-sub" style="margin-top:0">ימי אימון ב-7 הימים האחרונים</div>' + top.map(function (x) {
          return '<div class="bf-lead"' + goAttr('trainee', x.id) + '><span class="nm">' + E(x.name) + '</span><span class="bar"><i style="--w:' + Math.round(num(x.n) / Math.max(mxn, 1) * 100) + '%"></i></span><span class="n">' + num(x.n) + '</span></div>';
        }).join('');
      }
      var extra = (p.prs || []).map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: 'שיא אישי' + (x.exercise ? ' · ' + x.exercise : '') + (x.value ? ' · ' + x.value + ' ' + (x.unit || '') : ''), tag: 'שיא' }; })
        .concat((p.birthdays || []).map(function (x) { return { id: x.id, name: x.name, color: x.color, sub: 'יום הולדת היום' + (x.age ? ' · ' + x.age : ''), tag: 'מזל טוב' }; }));
      if (extra.length) h += (top.length ? '<div class="bf-sub">ועוד</div>' : '') + listRows(extra, 4);
    } else if (p.type === 'end') {
      h += '<div class="bf-big">' + E(p.line || '') + '</div><div class="bf-acts">';
      if (p.cta) h += p.cta.fn === 'new' ? '<button class="bf-btn main" onclick="EBBrief.newTrainee()">' + E(p.cta.label) + '</button>'
                                         : '<button class="bf-btn main"' + goAttr(p.cta.view, p.cta.arg) + '>' + E(p.cta.label) + '</button>';
      h += '<button class="bf-btn" onclick="EBBrief.replay()">שוב מההתחלה</button><button class="bf-btn" onclick="EBBrief.close()">סגירה</button></div>';
    }
    return h;
  }
  function panelHtml(sc, idx) {
    var p = sc.panel, cnt0 = p.type === 'list' || p.type === 'chips' ? (p.rows || []).length : 0;
    return '<section class="bf-p' + (sc.tone === 'bad' ? ' bad' : '') + '" data-i="' + idx + '" data-id="' + E(sc.id) + '">'
      + '<div class="bf-ph"' + (sc.go ? goAttr(sc.go.view, sc.go.arg) : '') + '><i>' + ('0' + idx).slice(-2) + '</i><b>' + E(sc.title) + '</b>' + (cnt0 ? '<em>' + cnt0 + '</em>' : '') + '</div>'
      + panelBody(p) + '</section>';
  }

  /* ---------- קול ---------- */
  var GAP = 240, SCENE_GAP = 480;
  function synth() { try { return (W.speechSynthesis && W.SpeechSynthesisUtterance) ? W.speechSynthesis : null; } catch (e) { return null; } }
  function pickVoice() {
    var sy = synth(), vs = [];
    try { vs = (sy && sy.getVoices()) || []; } catch (e) {}
    var he = [].filter.call(vs, function (v) { return /^(he|iw)([-_]|$)/i.test(v.lang || ''); });
    if (!he.length) return { known: vs.length, voice: null };
    var score = function (v) { return (/natural|online|neural|enhanced|premium/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0); };
    he.sort(function (a, b) { return score(b) - score(a); });
    return { known: vs.length, voice: he[0] };
  }
  /* מה שנאמר זהה לכתובית, חוץ מסימנים שמנוע הדיבור מקריא רע */
  function sayFix(s) { return String(s).replace(/["״]/g, '').replace(/צ׳ק-אינים/g, "צ'ק אינים").replace(/צ׳ק-אין/g, "צ'ק אין").replace(/׳/g, "'"); }
  function estimate(s) { return Math.max(1500, 450 + String(s).length * 68); }
  function isMuted() { try { return localStorage.getItem('eb_brief_mute') === '1'; } catch (e) { return false; } }
  function setMuted(v) { try { if (v) localStorage.setItem('eb_brief_mute', '1'); else localStorage.removeItem('eb_brief_mute'); } catch (e) {} }

  /* ---------- הנגן ---------- */
  var P = null;   // מצב המסך הפתוח: סצנות, מיקום, טיימרים
  function $(id) { return document.getElementById(id); }
  function root() { return $('bf'); }
  function cls(name, on) { var r = root(); if (r) r.classList.toggle(name, !!on); }
  function clearTimers() { if (!P) return; clearTimeout(P.timer); clearTimeout(P.wd); P.timer = P.wd = 0; }
  function stopSpeech() { var sy = synth(); if (sy) { try { sy.cancel(); } catch (e) {} } cls('talk', false); }

  function hint(txt, ms) {
    var h = $('bfHint'); if (!h) return;
    h.textContent = txt; h.classList.add('on');
    clearTimeout(hint.t); hint.t = setTimeout(function () { h.classList.remove('on'); }, ms || 4200);
  }
  var NO_HE = 'אין במכשיר הזה קול בעברית. הדוח ממשיך בכתוביות.';
  var NO_START = 'הקול לא התחיל. הדוח ממשיך בכתוביות, ואפשר לנסות שוב בכפתור הקול.';
  function noHebrew() { var v = pickVoice(); return !synth() || (v.known > 0 && !v.voice); }
  function goSilent() {
    if (!P || P.silent) return;
    P.silent = true; cls('talk', false); soundIcon();
    hint(noHebrew() ? NO_HE : NO_START, 5200);
  }
  function soundIcon() {
    var b = $('bfSnd'); if (!b || !P) return;
    var off = P.muted || P.silent;
    b.innerHTML = off ? IC.mute : IC.snd; b.classList.toggle('off', off);
    b.setAttribute('aria-label', off ? 'הפעלת קול' : 'השתקה');
  }
  function playIcon() {
    var b = $('bfPlay'); if (!b || !P) return;
    b.innerHTML = P.ended ? IC.again : P.playing ? IC.pause : IC.play;
    b.setAttribute('aria-label', P.ended ? 'שוב מההתחלה' : P.playing ? 'עצירה' : 'המשך');
    var pv = $('bfPrev'), nx = $('bfNext');
    if (pv) pv.disabled = P.i <= 0;
    if (nx) nx.disabled = P.ended || P.i >= P.scenes.length - 1;
    cls('paused', !P.playing && !P.ended);
    cls('done', P.ended);
  }
  function caption(txt) {
    var c = $('bfCap'); if (!c) return;
    c.innerHTML = '<span>' + E(txt) + '</span>';
  }
  function progress() {
    if (!P) return;
    var segs = document.querySelectorAll('#bfProg i');
    for (var k = 0; k < segs.length; k++) {
      var f = k < P.i ? 1 : k > P.i ? 0 : P.ended ? 1 : (P.j + 1) / Math.max(1, P.scenes[k].say.length);
      segs[k].style.setProperty('--f', f);
    }
  }
  /* מספרים שעולים מאפס, וטבעת שמתמלאת — פעם אחת, כשהפאנל נכנס */
  function animate(el) {
    var fast = P && P.instant;
    [].forEach.call(el.querySelectorAll('[data-n]'), function (b) {
      var to = num(b.getAttribute('data-n'));
      if (fast || !to || !W.requestAnimationFrame) { b.textContent = to; return; }
      var t0 = 0, dur = 750;
      var step = function (ts) {
        if (!t0) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur); k = 1 - Math.pow(1 - k, 3);
        b.textContent = Math.round(to * k);
        if (k < 1 && b.isConnected) W.requestAnimationFrame(step); else b.textContent = to;
      };
      W.requestAnimationFrame(step);
    });
    [].forEach.call(el.querySelectorAll('[data-off]'), function (c) {
      setTimeout(function () { c.setAttribute('stroke-dashoffset', c.getAttribute('data-off')); }, fast ? 0 : 60);
    });
  }
  /* הפאנלים של כל הסצנות עד i מוצגים; אלה שאחריה מוסרים (חזרה אחורה) */
  function syncPanels() {
    var box = $('bfPanels'); if (!box || !P) return;
    var have = {}, newest = null;
    /* עותק של הרשימה: מחיקה תוך כדי מעבר על רשימה חיה מדלגת על כל פאנל שני */
    [].slice.call(box.children).forEach(function (el) {
      var k = Number(el.getAttribute('data-i'));
      if (k > P.i) box.removeChild(el); else have[k] = el;
    });
    for (var k = 0; k <= P.i; k++) {
      if (!P.scenes[k].panel || have[k]) continue;
      var tmp = document.createElement('div'); tmp.innerHTML = panelHtml(P.scenes[k], k);
      var el = tmp.firstChild; box.appendChild(el); animate(el); have[k] = el; newest = el;
    }
    for (var q in have) { have[q].classList.toggle('cur', Number(q) === P.i); have[q].classList.toggle('past', Number(q) < P.i); }
    var cur = have[P.i] || newest;
    if (cur) setTimeout(function () {
      var stage = $('bfStage'), side = $('bfSide'); if (!stage || !cur.isConnected) return;
      var wide = W.matchMedia && W.matchMedia('(min-width:900px)').matches;
      var top = cur.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop - (wide ? 8 : (side ? side.offsetHeight : 0) + 4);
      try { stage.scrollTo({ top: Math.max(0, top), behavior: P && P.instant ? 'auto' : 'smooth' }); } catch (e) { stage.scrollTop = Math.max(0, top); }
    }, 60);
  }

  function nextLine() {
    if (!P || !P.playing) return;
    var sc = P.scenes[P.i];
    if (P.j + 1 < sc.say.length) { P.j++; return playLine(); }
    if (P.i + 1 < P.scenes.length) { P.timer = setTimeout(function () { if (P && P.playing) enter(P.i + 1); }, P.instant ? 0 : SCENE_GAP); return; }
    P.ended = true; P.playing = false; cls('talk', false); progress(); playIcon(); releaseWake();
  }
  function enter(i) {
    if (!P) return;
    P.i = i; P.j = 0;
    cls('run', i > 0);
    syncPanels(); playLine();
  }
  function playLine() {
    if (!P) return;
    clearTimers();
    var txt = P.scenes[P.i].say[P.j], my = ++P.token, est = P.instant ? 0 : estimate(txt);
    caption(txt); progress(); playIcon();
    if (!P.playing) return;
    /* כל משפט מסתיים פעם אחת בלבד. ביטול דיבור מפעיל גם onend וגם onerror,
       ובלי הדגל הזה משפט אחד היה מקדם את הדוח פעמיים. */
    var fin = false;
    var finish = function (delay) {
      if (fin || !P || P.token !== my) return;
      fin = true; clearTimeout(P.wd); cls('talk', false);
      P.timer = setTimeout(function () { if (P && P.token === my) nextLine(); }, P.instant ? 0 : delay);
    };
    var sy = synth();
    if (P.muted || P.silent || !sy) return finish(est);
    /* המשפט הראשון מקבל יותר זמן להתחיל: קול שנטען מהרשת מתעורר לאט */
    var u, started = 0, t0 = Date.now(), wait0 = P.spoke ? 2600 : 3600;
    try { u = new W.SpeechSynthesisUtterance(sayFix(txt)); } catch (e) { goSilent(); return finish(est); }
    u.lang = 'he-IL'; u.rate = 1.03; u.pitch = 1;
    if (P.voice) { try { u.voice = P.voice; } catch (e) {} }
    u.onstart = function () {
      if (fin || !P || P.token !== my) return;
      started = Date.now(); cls('talk', true);
      clearTimeout(P.wd);
      /* יש מנועים שלא מודיעים על סיום — לא נתקעים על משפט */
      P.wd = setTimeout(function () { if (!fin && P && P.token === my) { finish(GAP); stopSpeech(); } }, est * 2.4 + 4000);
    };
    u.onend = function () {
      if (fin || !P || P.token !== my) return;
      var spoke = Date.now() - (started || t0);
      /* קול שאינו עברי "מסיים" משפט עברי בשבריר שנייה. פעמיים כאלה — עוברים לכתוביות */
      if (txt.length >= 12 && spoke < est * 0.25) {
        P.fast = (P.fast || 0) + 1;
        if (P.fast >= 2) goSilent();
        return finish(Math.max(GAP, est - spoke));
      }
      P.fast = 0; P.spoke = true;
      finish(GAP);
    };
    u.onerror = function () {
      if (fin || !P || P.token !== my) return;
      goSilent(); finish(est);
    };
    /* הדיבור לא התחיל (אין קול, או שהדפדפן חסם) — ממשיכים בלי לחכות לו */
    P.wd = setTimeout(function () {
      if (fin || !P || P.token !== my || started) return;
      goSilent(); finish(Math.max(GAP, est - wait0)); stopSpeech();
    }, wait0);
    P.utter = u;   // הפניה חיה: בכרום אובייקט שנאסף באמצע לא מודיע על סיום
    try { sy.speak(u); } catch (e) { goSilent(); finish(est); }
  }
  /* קפיצה: עוצרים את מה שנאמר, ונותנים למנוע רגע לפני המשפט הבא */
  function jump(i) {
    if (!P) return;
    i = Math.max(0, Math.min(P.scenes.length - 1, i));
    P.token++; clearTimers(); stopSpeech();
    P.ended = false; P.playing = true; P.i = i; P.j = 0;
    cls('run', i > 0); syncPanels(); caption(P.scenes[i].say[0]); progress(); playIcon();
    P.timer = setTimeout(function () { if (P && P.playing) playLine(); }, P.instant ? 0 : 140);
    keepAwake();
  }
  function finishAll() {
    if (!P) return;
    P.token++; clearTimers(); stopSpeech();
    var last = P.scenes.length - 1;
    P.i = last; P.j = P.scenes[last].say.length - 1; P.ended = true; P.playing = false;
    cls('run', last > 0); syncPanels(); caption(P.scenes[last].say[P.j]); progress(); playIcon(); releaseWake();
  }
  function toggle() {
    if (!P) return;
    if (P.ended) return jump(0);
    if (P.playing) { P.playing = false; P.token++; clearTimers(); stopSpeech(); playIcon(); releaseWake(); }
    else { P.playing = true; playIcon(); keepAwake(); P.timer = setTimeout(function () { if (P && P.playing) playLine(); }, 60); }
  }
  function mute() {
    if (!P) return;
    if (P.silent && !P.muted) {
      /* הקול לא התחיל קודם (למשל הדפדפן חסם דיבור בלי נגיעה). הלחיצה הזאת היא נגיעה — מנסים שוב. */
      if (noHebrew()) { hint(NO_HE); return; }
      P.silent = false; P.fast = 0; soundIcon();
      if (P.playing && !P.ended) { P.token++; clearTimers(); P.timer = setTimeout(function () { if (P && P.playing) playLine(); }, 60); }
      return;
    }
    P.muted = !P.muted; setMuted(P.muted); soundIcon();
    if (P.muted) { stopSpeech(); if (P.playing && !P.ended) { P.token++; clearTimers(); var my = P.token; P.timer = setTimeout(function () { if (P && P.token === my) nextLine(); }, 1200); } }
    else if (P.playing && !P.ended) { P.token++; clearTimers(); P.timer = setTimeout(function () { if (P && P.playing) playLine(); }, 80); }
  }

  /* המסך לא נכבה באמצע הדוח (נתמך בחלק מהדפדפנים; בלי זה פשוט אין) */
  function keepAwake() {
    try { if (P && !P.wake && W.navigator && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (P) P.wake = l; else l.release(); }).catch(function () {}); } catch (e) {}
  }
  function releaseWake() { try { if (P && P.wake) { P.wake.release(); P.wake = null; } } catch (e) {} }

  function onKey(e) {
    if (!P) return;
    var k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === ' ' || k === 'Spacebar') { if (e.target && e.target.tagName === 'BUTTON') return; e.preventDefault(); toggle(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); if (!P.ended && P.i < P.scenes.length - 1) jump(P.i + 1); }
    else if (k === 'ArrowRight') { e.preventDefault(); if (P.i > 0) jump(P.i - 1); }
  }
  function onHide() { if (P && document.visibilityState === 'hidden' && P.playing) toggle(); }

  /* השורה הקטנה מתחת לברכה */
  function subLine(S0) { return S0.empty ? 'דוח מצב' : S0.topics ? cnt(S0.topics, 'נושא אחד', 'שני נושאים', 'נושאים') + ' על הפרק' : 'הכול מסודר'; }

  /* opts.instant — בלי השהיות ובלי קול (בדיקות); opts.facts — עובדות מוכנות במקום collect */
  function open(opts) {
    if (typeof document === 'undefined') return;
    opts = opts || {};
    if (P) close();
    css();
    var F = opts.facts || collect(), S0 = script(F);
    var el = document.createElement('div');
    el.id = 'bf'; el.className = 'bf'; el.setAttribute('dir', 'rtl');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'דוח מצב');
    var now = new Date(), hm = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
    el.innerHTML = '<div class="bf-bg"></div>'
      + '<header class="bf-top"><div class="bf-id"><b>דוח מצב</b><span>' + E(F.business || '') + (F.business ? ' · ' : '') + '<bdi dir="ltr">' + hm + '</bdi></span></div>'
      + '<button class="bf-ib" id="bfSnd" onclick="EBBrief.mute()"></button>'
      + '<button class="bf-ib" id="bfX" onclick="EBBrief.close()" aria-label="סגירה">' + IC.x + '</button></header>'
      + '<div class="bf-hint" id="bfHint"></div>'
      + '<div class="bf-stage" id="bfStage"><div class="bf-side" id="bfSide"><div class="bf-core">' + coreSVG() + '</div>'
      + '<div class="bf-hello">' + E(helloOf(num(F.hour)) + (F.coach ? ', ' + F.coach : '')) + '<small id="bfSub">' + E(subLine(S0)) + '</small></div></div>'
      + '<div class="bf-panels" id="bfPanels"></div></div>'
      + '<footer class="bf-bot"><div class="bf-cap" id="bfCap" aria-live="polite"></div>'
      + '<div class="bf-prog" id="bfProg">' + S0.scenes.map(function (s, k) { return '<i onclick="EBBrief.jump(' + k + ')" title="' + E(s.title) + '"></i>'; }).join('') + '</div>'
      + '<div class="bf-ctl"><button id="bfPrev" onclick="EBBrief.prev()" aria-label="הקודם">' + IC.prev + '</button>'
      + '<button id="bfPlay" class="pl" onclick="EBBrief.toggle()"></button>'
      + '<button id="bfNext" onclick="EBBrief.next()" aria-label="הבא">' + IC.next + '</button></div></footer>';
    document.body.appendChild(el);

    var pv = pickVoice();
    P = { scenes: S0.scenes, facts: F, i: 0, j: 0, token: 0, playing: true, ended: false, instant: !!opts.instant,
          muted: !!opts.instant || isMuted(), silent: false, voice: pv.voice, timer: 0, wd: 0, wake: null,
          overflow: document.body.style.overflow };
    /* רשימת קולות שנטענה ואין בה עברית: לא מנסים בכלל. רשימה ריקה (אנדרואיד, טעינה מאוחרת) — מנסים. */
    if (!synth() || (pv.known && !pv.voice)) P.silent = true;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    var sy = synth();
    if (sy) {
      P.onVoices = function () { if (!P) return; var v = pickVoice(); if (v.voice) P.voice = v.voice; else if (v.known && !P.spoke) goSilent(); };
      try { sy.addEventListener('voiceschanged', P.onVoices); } catch (e) {}
      /* באייפון הדיבור חייב להתחיל מתוך הלחיצה עצמה. משפט ריק ושקט "פותח" אותו,
         והמשפטים האמיתיים מגיעים אחרי אנימציית הפתיחה. */
      if (!P.muted && !P.silent) { try { if (sy.speaking || sy.pending) sy.cancel(); var u0 = new W.SpeechSynthesisUtterance(' '); u0.volume = 0; u0.lang = 'he-IL'; sy.speak(u0); } catch (e) {} }
    }
    soundIcon(); playIcon(); progress();
    caption(F.logsReady === false ? 'אוסף נתונים…' : '');
    if (P.silent && !P.instant && !isMuted()) setTimeout(function () { if (P) hint(NO_HE, 5200); }, 900);
    keepAwake();

    var my = P.token;
    var start = function () {
      if (!P || P.token !== my) return;
      /* הדיווחים מהשרת הגיעו בזמן הפתיחה — בונים את הדוח מחדש עליהם */
      if (!opts.facts && F.logsReady === false) {
        var F2 = collect();
        if (F2.logsReady !== false) { var S2 = script(F2); P.scenes = S2.scenes; P.facts = F2;
          var sub = $('bfSub'); if (sub) sub.textContent = subLine(S2);
          $('bfProg').innerHTML = S2.scenes.map(function (s, k) { return '<i onclick="EBBrief.jump(' + k + ')" title="' + E(s.title) + '"></i>'; }).join(''); }
      }
      enter(0);
    };
    if (P.instant) { el.classList.add('on', 'hi'); start(); return; }
    W.requestAnimationFrame(function () { W.requestAnimationFrame(function () { el.classList.add('on'); }); });
    setTimeout(function () { if (P && P.token === my) el.classList.add('hi'); }, 500);
    /* פתיחה של שנייה וחצי; אם הדיווחים עוד בדרך — מחכים להם עד ארבע שניות */
    if (!opts.facts && F.logsReady === false && typeof dashLoad === 'function') { try { dashLoad(); } catch (e) {} }
    var t0 = Date.now();
    var wait = function () {
      if (!P || P.token !== my) return;
      var ready = F.logsReady !== false || (typeof DASH !== 'undefined' && DASH.logs !== null) || Date.now() - t0 > 4000;
      if (ready && Date.now() - t0 >= 1500) return start();
      P.timer = setTimeout(wait, 150);
    };
    P.timer = setTimeout(wait, 150);
  }

  function close() {
    if (!P) return;
    var p = P; P = null;
    clearTimeout(p.timer); clearTimeout(p.wd); clearTimeout(hint.t);
    var sy = synth();
    if (sy) { try { sy.cancel(); if (p.onVoices) sy.removeEventListener('voiceschanged', p.onVoices); } catch (e) {} }
    try { if (p.wake) p.wake.release(); } catch (e) {}
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onHide);
    document.body.style.overflow = p.overflow || '';
    var el = root();
    if (el) { el.classList.remove('on'); el.removeAttribute('id'); [].forEach.call(el.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); }); el.style.pointerEvents = 'none'; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, p.instant ? 0 : 320); }
  }
  /* לחיצה על שורה: סוגרים את הדוח ועוברים למסך */
  function go(view, arg) {
    close();
    if (typeof W.go === 'function') W.go(view, arg);
  }
  function newTrainee() { close(); if (typeof editTrainee === 'function') editTrainee(); }

  var API = {
    script: script, text: text, collect: collect, joinNames: joinNames, sayFix: sayFix, estimate: estimate,
    button: button, open: open, close: close, go: go, newTrainee: newTrainee,
    toggle: toggle, mute: mute, jump: jump,
    next: function () { if (!P || P.ended) return; if (P.i < P.scenes.length - 1) jump(P.i + 1); else finishAll(); },
    prev: function () { if (P) jump(P.i - 1); },
    replay: function () { if (P) { var s = $('bfStage'); if (s) s.scrollTop = 0; jump(0); } },
    isOpen: function () { return !!P; },
    state: function () { return P ? { i: P.i, j: P.j, n: P.scenes.length, playing: P.playing, ended: P.ended, muted: P.muted, silent: P.silent, ids: P.scenes.map(function (s) { return s.id; }) } : null; }
  };
  W.EBBrief = API;
  /* רשימת הקולות נטענת בדפדפן באיחור; מבקשים אותה כבר עכשיו כדי שתהיה מוכנה בלחיצה */
  try { var sy0 = synth(); if (sy0) sy0.getVoices(); } catch (e) {}
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
