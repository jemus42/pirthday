const assert = require('assert');
const {
  CONSTANTS, KINDS, buildMilestones, isPastDate, getRelativeTime,
  parseBirthday, calculateMilestones, buildICS,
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

// --- calendar export ---
const unnamed = [{ name: '', date: '1990-03-14' }];
const sample = [
  { label: 'π²', kind: 'power', constant: 'pi', person: 0, yearsValue: '9.8696', multiplier: 9.8696, date: new Date(1999, 11, 1), isPast: true },
  { label: 'a,b;c', kind: 'multiple', constant: 'pi', person: 0, yearsValue: '31.4159', multiplier: 31.4159, date: new Date(2099, 7, 20), isPast: false },
];
const framed = buildICS(sample, unnamed);
assert(framed.startsWith('BEGIN:VCALENDAR\r\n'), 'starts with VCALENDAR');
assert(framed.trimEnd().endsWith('END:VCALENDAR'), 'ends with VCALENDAR');
assert.strictEqual((framed.match(/BEGIN:VEVENT/g) || []).length, 1, 'future-only: one VEVENT');
assert(framed.includes('DTSTART;VALUE=DATE:20990820'), 'all-day DTSTART on local date');
assert(framed.includes('DTEND;VALUE=DATE:20990821'), 'all-day DTEND is next day');
assert(framed.includes('a\\,b\\;c'), 'escapes comma and semicolon in text values');

const now = new Date(2026, 11, 20);
const people = [{ name: '', date: '1990-03-14' }, { name: 'Alex', date: '1990-03-14' }];
const ms = calculateMilestones({ people, constants: ['pi'], kinds: ['multiple'], past: false }, now);
assert(ms.every((m) => !m.isPast));
assert.deepStrictEqual([...new Set(ms.map((m) => m.person))].sort(), [0, 1]);

const unfold = (s) => s.replace(/\r\n /g, '');
const ics = buildICS(ms, people, now);
const uids = unfold(ics).match(/^UID:.*$/gm);
assert.strictEqual(new Set(uids).size, uids.length, 'shared birthday, distinct UIDs');
assert(uids.includes(`UID:${parseBirthday('1990-03-14').getTime()}-37.6991@pirthday`), 'unnamed UID unchanged');
assert(unfold(ics).includes('SUMMARY:12π Pirthday · ≈37.6991 years'));
assert(unfold(ics).includes('SUMMARY:Alex: 12π Pirthday · ≈37.6991 years'));

const long = [{ name: '🎂'.repeat(24), date: '1990-03-14' }];
const longIcs = buildICS(calculateMilestones({ people: long, constants: ['pi'], kinds: ['multiple'], past: false }, now), long, now);
assert(longIcs.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'folded at 75 octets');
assert(unfold(longIcs).includes('🎂'.repeat(24)), 'characters survive folding');

const hostile = [{ name: 'A\r\nBEGIN:VALARM', date: '1990-03-14' }];
const hostileIcs = buildICS(calculateMilestones({ people: hostile, constants: ['pi'], kinds: ['multiple'], past: false }, now), hostile, now);
assert(!/^BEGIN:VALARM/m.test(hostileIcs), 'a name cannot add lines');

console.log('all tests passed');
