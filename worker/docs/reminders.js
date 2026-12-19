// Overdue invoice reminders (Anthony, 19 December 2026).
//
// One gentle email per invoice, sent once the payment terms have passed: on the first working day
// after the due date, at 9:30am UK time, to the same people the invoice went to, with the PDF
// attached again. Nothing goes before the due date, and there is only ever one reminder.
//
// - Working days are Monday to Friday, less bank holidays in England and Wales.
// - Nothing is sent from 24 December to 1 January. A reminder due then goes on the first working
//   day of January, when accounts teams are back.
// - Mark paid stops it. So does "Don't send a reminder" in the invoice's ··· menu in admin.
// - Sent once: the invoice records state.reminderSentAt, and the document is read fresh from Drive
//   just before sending.
//
// The cron (worker/index.js `scheduled`) calls remindersCron every minute; it only does anything
// in the 9:30 minute, UK time.

import { listDocs, getDoc, putDoc, sendEmail } from './bridge.js';
import { reminderEmail } from './emails.js';
import { invoiceTotals } from './invoice.js';

const TZ = 'Europe/London';
const BASE = 'https://docs.anthonyis.uk';
const SEND_AT = '09:30';

const iso = (d) => d.toISOString().slice(0, 10);
const utc = (y, m, day) => new Date(Date.UTC(y, m - 1, day, 12));
const plus = (d, n) => new Date(d.getTime() + n * 86400000);

// Easter Sunday (anonymous Gregorian algorithm).
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, month, day);
}
const firstMonday = (y, m) => { let d = utc(y, m, 1); while (d.getUTCDay() !== 1) d = plus(d, 1); return d; };
const lastMonday = (y, m) => { let d = plus(utc(y, m + 1, 1), -1); while (d.getUTCDay() !== 1) d = plus(d, -1); return d; };

// Bank holidays in England and Wales for a year, as YYYY-MM-DD. A one-off extra holiday the
// government adds isn't known here; at worst a reminder goes out on that day.
export function bankHolidays(y) {
  const days = new Set();
  const weekend = (d) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
  // New Year's Day, moved to Monday if it falls at a weekend.
  let ny = utc(y, 1, 1);
  while (weekend(ny)) ny = plus(ny, 1);
  days.add(iso(ny));
  const e = easter(y);
  days.add(iso(plus(e, -2)));
  days.add(iso(plus(e, 1)));
  days.add(iso(firstMonday(y, 5)));
  days.add(iso(lastMonday(y, 5)));
  days.add(iso(lastMonday(y, 8)));
  // Christmas and Boxing Day, each moved to the next free weekday if needed.
  for (const day of [25, 26]) {
    let d = utc(y, 12, day);
    while (weekend(d) || days.has(iso(d))) d = plus(d, 1);
    days.add(iso(d));
  }
  return days;
}

const christmasBreak = (s) => s.slice(5) >= '12-24' || s.slice(5) === '01-01';

export function isWorkingDay(s) {
  const d = new Date(`${s}T12:00:00Z`);
  if (d.getUTCDay() === 0 || d.getUTCDay() === 6) return false;
  if (christmasBreak(s)) return false;
  return !bankHolidays(d.getUTCFullYear()).has(s);
}

// The day an invoice's reminder goes: the first working day after its due date.
export function reminderDate(due) {
  let d = plus(new Date(`${due}T12:00:00Z`), 1);
  while (!isWorkingDay(iso(d))) d = plus(d, 1);
  return iso(d);
}

// Whether this invoice should get its reminder on `day` (YYYY-MM-DD, UK).
export function needsReminder(doc, day) {
  const s = doc?.state || {};
  if (doc?.type !== 'invoice' || !doc.due || !s.sentAt) return false;
  if (s.status === 'paid' || s.withdrawnAt || s.reminderSentAt || s.noReminder) return false;
  if (!doc.client?.contact?.email) return false;
  return day >= reminderDate(doc.due) && isWorkingDay(day);
}

function ukNow(at) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(at).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

// The same addresses the invoice went to: the contact, plus client.invoiceCc.
function recipients(doc) {
  const to = doc.client.contact.email;
  const cc = [...new Set((doc.client?.invoiceCc || []).map((e) => String(e).trim().toLowerCase()).filter((e) => e && e !== to.toLowerCase()))];
  return { to: [to], ...(cc.length ? { cc } : {}) };
}

export async function sendReminder(env, doc, { base = BASE } = {}) {
  await sendEmail(env, {
    ...recipients(doc),
    ...reminderEmail({ base, doc, total: invoiceTotals(doc).total }),
    ...(doc.state?.fileId ? { attachments: [{ fileId: doc.state.fileId }] } : {}),
  });
  doc.state = { ...(doc.state || {}), reminderSentAt: new Date().toISOString() };
  await putDoc(env, doc);
}

export async function remindersCron(env, at = new Date()) {
  if (env.DOCS_REMINDERS === 'off') return;
  const { day, time } = ukNow(at);
  if (time !== SEND_AT || !isWorkingDay(day)) return;
  const docs = await listDocs(env);
  for (const summary of docs.filter((d) => needsReminder(d, day))) {
    try {
      const doc = await getDoc(env, summary.token, { fresh: true });
      if (!needsReminder(doc, day)) continue;
      await sendReminder(env, doc);
      console.log('[docs] reminder sent', doc.number);
    } catch (e) {
      console.error('[docs] reminder failed', summary.number, e.message);
    }
  }
}
