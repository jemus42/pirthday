const assert = require('assert');
const {
  CONSTANTS, KINDS, buildMilestones, isPastDate, getRelativeTime, buildICS,
} = require('./core.js');

// --- milestones and dates ---
const count = (c, k) => buildMilestones([c], [k]).length;
const expected = {
  pi: { multiple: 32, power: 3, root: 1, exponential: 4, factorial: 14, cross: 2 },
  e: { multiple: 37, power: 3, root: 1, exponential: 4, factorial: 14, cross: 2 },
  phi: { multiple: 62, power: 8, root: 1, exponential: 4, factorial: 14, cross: 0 },
  delta: { multiple: 21, power: 1, root: 1, exponential: 1, factorial: 1, cross: 0 },
};
for (const [c, kinds] of Object.entries(expected)) {
  for (const [k, n] of Object.entries(kinds)) assert.strictEqual(count(c, k), n, `${c} ${k}`);
}

const everything = buildMilestones(Object.keys(CONSTANTS), KINDS.map((k) => k.key));
assert(everything.every((m) => m.multiplier <= 101), 'capped');
assert(everything.every((m, i) => i === 0 || m.multiplier >= everything[i - 1].multiplier), 'sorted');

const phi7 = buildMilestones(['phi'], ['power']).find((m) => m.label === 'φ⁷');
assert(Math.abs(phi7.multiplier - 29.0344) < 1e-3);

const cross = (keys) => buildMilestones(keys, ['cross']).map((m) => `${m.label}:${m.constant}`).sort();
assert.deepStrictEqual(cross(['pi']), ['e^π:pi', 'π^e:pi']);
assert.deepStrictEqual(cross(['e']), ['e^π:e', 'π^e:e']);
assert.deepStrictEqual(cross(['pi', 'e']), ['e^π:e', 'π^e:pi']);
assert.deepStrictEqual(cross(['phi', 'delta']), []);

const lateToday = new Date(2026, 11, 20, 23, 30);
assert.strictEqual(isPastDate(new Date(2026, 11, 20), lateToday), false);
assert.strictEqual(isPastDate(new Date(2026, 11, 19), lateToday), true);
assert.strictEqual(getRelativeTime(new Date(2026, 11, 20), lateToday), 'Today!');
assert.strictEqual(getRelativeTime(new Date(2026, 11, 21), lateToday), 'in 1 day');
assert.strictEqual(getRelativeTime(new Date(2026, 11, 19), lateToday), '1 day ago');

// --- buildICS(pirthdays, c, birthday) ---
const bday = new Date('1990-03-14T00:00:00');
const sample = [
  { label: 'π²', yearsValue: '9.8696', multiplier: 9.8696, date: new Date('1999-12-01T00:00:00'), isPast: true },
  { label: '10π', yearsValue: '31.4159', multiplier: 31.4159, date: new Date('2099-08-20T00:00:00'), isPast: false },
];
const ics = buildICS(sample, CONSTANTS.pi, bday);
assert(ics.startsWith('BEGIN:VCALENDAR\r\n'), 'starts with VCALENDAR');
assert(ics.trimEnd().endsWith('END:VCALENDAR'), 'ends with VCALENDAR');
assert(ics.includes('\r\n'), 'uses CRLF');
assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 1, 'future-only: one VEVENT');
assert(ics.includes('DTSTART;VALUE=DATE:20990820'), 'all-day DTSTART on local date');
assert(ics.includes('DTEND;VALUE=DATE:20990821'), 'all-day DTEND is next day');

// escaping
const esc = [{ label: 'a,b;c', yearsValue: '1.0', multiplier: 1, date: new Date('2099-01-02T00:00:00'), isPast: false }];
const ics2 = buildICS(esc, CONSTANTS.pi, bday);
assert(ics2.includes('a\\,b\\;c'), 'escapes comma and semicolon in text values');

console.log('all tests passed');
