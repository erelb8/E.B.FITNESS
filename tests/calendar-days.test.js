/* ספירת ימים סביב מעבר השעון, וסגירת שנה בינואר.

   גרסה 321 ועד אליה: "יום אחורה" היה חיסור של 24 שעות. בלילה שבו עוברים לשעון קיץ
   (שישי 26.3.2027 בישראל) יש 23 שעות, ולכן בחצות וחצי של שבת החיסור קפץ מעל יום
   שישי: סימון של יום שישי נעלם מהשורה השבועית, וחמישי הופיע פעמיים.
   ובינואר: ההודעה על סגירת השנה נעלמה ב-1 בחודש, והדוח לרואה החשבון נפתח על השנה
   החדשה — ריק, בדיוק בחודש שבו הוא נחוץ.

   הבדיקה רצה בשעון ישראל ובשעון קבוע, בלי דפדפן. */
process.env.TZ = 'Asia/Jerusalem';
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let pass = 0, fail = 0;
const t = (n, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log('FAIL  ' + n + '\n      got=' + JSON.stringify(got) + '\n      want=' + JSON.stringify(want)); };

const Real = Date; let NOW = 0;
global.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const at = s => { NOW = new Real(s).getTime(); };
global.window = {}; global.document = { querySelector: () => null, getElementById: () => null };
global.S = { sessions: [], measures: [], prs: [], daily: [], settings: {} };
['habits.js', 'coach-bot.js', 'reports.js', 'team.js'].forEach(f => eval(R(f)));
const H = window.EBHabits, B = window.EBBot, T = window.EBTeam;
const list = (y, m, d, n) => Array.from({ length: n }, (_, i) => { const x = new Real(y, m - 1, d + i), p = v => String(v).padStart(2, '0'); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()); });

console.log('=== מעבר לשעון קיץ: לילה של 23 שעות ===');
t('שעון הבדיקה הוא שעון ישראל, וביום שישי 26.3.2027 יש 23 שעות', (new Real(2027, 2, 27) - new Real(2027, 2, 26)) / 36e5, 23);
/* עשר דקות אחרי חצות, חצות וחצי, צהריים ורגע לפני חצות — בכל אחד מהימים סביב המעבר, ובמעבר לשעון חורף (31.10.2027) */
const bad = [];
[['2027-03-2', 5, 9], ['2027-04-0', 1, 3]].forEach(([p, a, z]) => { for (let d = a; d <= z; d++) ['00:10', '00:30', '12:00', '23:50'].forEach(h => check(p + d, h)); });
['2027-10-30', '2027-10-31', '2027-11-01', '2027-11-02', '2027-12-31', '2028-01-01', '2028-02-29', '2028-03-01'].forEach(d => ['00:10', '12:00', '23:50'].forEach(h => check(d, h)));
function check(day, h) {
  at(day + 'T' + h + ':00'); const [y, m, d] = day.split('-').map(Number), want = list(y, m, d - 6, 7);
  const w = H.week({ marks: {} }, 'food', 7).map(x => x.date), s = [6, 5, 4, 3, 2, 1, 0].map(n => H.shiftISO(H.todayISO(), n)), b = B.dailyTrack(7).map(x => x.date);
  [['השורה השבועית', w], ['shiftISO', s], ['המעקב היומי', b]].forEach(x => { if (x[1].join() !== want.join()) bad.push(x[0] + ' ' + day + ' ' + h + ': ' + x[1].join(' ')); });
}
t('שבעת הימים האחרונים: כל יום פעם אחת, בכל שעה', bad, []);
at('2027-03-27T00:30:00');
t('סימון של יום שישי 26.3 מופיע בשורה של שבת אחרי חצות', H.week({ marks: { '2027-03-26': { food: true } } }, 'food', 7).filter(x => x.done).map(x => x.date), ['2027-03-26']);
t('…והרצף נספר: שישי וחמישי = יומיים', H.streak({ marks: { '2027-03-26': { food: true }, '2027-03-25': { food: true } } }, 'food'), 2);
global.S.sessions = [{ traineeId: 'a', date: '2027-03-21', status: 'done' }, { traineeId: 'a', date: '2027-03-20', status: 'done' }];
const rep = JSON.stringify(window.EBReports.build({ id: 'a', name: 'דנה' }, 'week'));
t('הדוח השבועי של המאמן מתחיל שבעה ימים אחורה (21.3), ולא יום לפני', [/2027-03-21/.test(rep), /2027-03-20/.test(rep)], [true, false]);

console.log('=== ינואר: השנה שנסגרה ===');
const st = (type, pays, ceiling) => ({ settings: { business: 'BAUER POWER', biz: { type: type, ceiling: ceiling || 120000, payDay: 10 } }, trainees: [{ id: 'a', name: 'דנה', status: 'active' }], sessions: [], measures: [],
  payments: pays.map((p, i) => ({ id: 'p' + i, traineeId: 'a', date: p[0], amount: p[1], method: 'ביט' })) });
const env = d => ({ today: d, logs: [], backupDays: 1, sync: { state: 'ok' }, hasKey: false });
const PAY = [['2026-11-05', 400], ['2026-12-05', 600], ['2027-01-03', 500]], find = (s, d, id) => T.analyze(s, env(d)).all.filter(x => x.id === id)[0];
t('הדוח בינואר נפתח על השנה שנסגרה', [T.reportYear(st('patur', PAY), '2027-01-04'), /^דוח הכנסות 2026/.test(T.report(st('patur', PAY), env('2027-01-04'))), /סה״כ 2026: ₪1,000 \(2 תשלומים\)/.test(T.report(st('patur', PAY), env('2027-01-04')))], ['2026', true, true]);
t('…ואפשר לבקש את השנה החדשה', /סה״כ 2027: ₪500/.test(T.report(st('patur', PAY), env('2027-01-04'), '2027')), true);
t('בפברואר הוא נפתח על השנה הנוכחית; ובינואר בלי תשלומים בשנה שעברה — גם', [T.reportYear(st('patur', PAY), '2027-02-01'), T.reportYear(st('patur', [['2027-01-03', 500]]), '2027-01-04')], ['2027', '2027']);
const c = find(st('patur', PAY), '2027-01-20', 'fin_yearclose_2026');
t('ממצא "סגירת שנת 2026": הסכום, הדוח של 2026, ו-31 בינואר', c && [c.title, c.sev, /₪1,000/.test(c.text), /31 בינואר/.test(c.text), c.act.k, c.act.y], ['סגירת שנת 2026', 'wait', true, true, 'report', '2026']);
t('…לעוסק מורשה בלי המועד של עוסק פטור; כשלא הוגדר סוג העוסק — "אם אתה עוסק פטור"', [/31 בינואר/.test((find(st('murshe', PAY), '2027-01-20', 'fin_yearclose_2026') || {}).text), /אם אתה עוסק פטור: .*31 בינואר/.test((find(st('', PAY), '2027-01-20', 'fin_yearclose_2026') || {}).text)], [false, true]);
const BIG = [['2026-06-05', 122000]], OVER = [['2026-06-05', 123000]];
t('…מעל התקרה של 2026: אדום, וכתוב כמה', (x => [x.sev, /מעל תקרת עוסק פטור של 2026 \(₪122,833\)/.test(x.text)])(find(st('patur', OVER), '2027-01-20', 'fin_yearclose_2026')), ['pain', true]);
t('…התקרה של שנה שנסגרה לא תלויה במה שמוגדר עכשיו: עדכון ל-2027 לא מעלים את האדום, ותקרה ישנה לא מדליקה אותו', [find(st('patur', OVER, 130000), '2027-01-20', 'fin_yearclose_2026').sev, find(st('patur', BIG, 120000), '2027-01-20', 'fin_yearclose_2026').sev], ['pain', 'wait']);
t('…לא בדצמבר, לא בפברואר, ולא כשלא נרשם כלום בשנה שעברה', ['2026-12-31', '2027-02-01'].map(d => !!T.analyze(st('patur', PAY), env(d)).all.some(x => /^fin_yearclose/.test(x.id))).concat(!!find(st('patur', [['2027-01-03', 500]]), '2027-01-20', 'fin_yearclose_2026')), [false, false, false]);
t('סגירת החודש בינואר פותחת את הדוח של 2026; בפברואר של 2027', [find(st('patur', PAY), '2027-01-03', 'fin_close').act.y, find(st('patur', PAY), '2027-02-03', 'fin_close').act.y], ['2026', '2027']);
t('"כמה הכנסתי השנה?" בינואר מזכיר גם את השנה שנסגרה; ביוני לא', [/נרשמו ב-2027 תשלומים של ₪500\. בשנה שנסגרה, 2026, נרשמו ₪1,000\./.test(T.ask('finance', 'ytd', st('patur', PAY), env('2027-01-04'))), /2026/.test(T.ask('finance', 'ytd', st('patur', PAY), env('2027-06-04')))], [true, false]);

console.log(fail ? '\n### נכשלו: ' + fail : '\nהכל עבר  |  עברו: ' + pass);
process.exit(fail ? 1 : 0);
