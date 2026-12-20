const assert = require('assert');
const {
  CONSTANTS, KINDS, buildMilestones, isPastDate, getRelativeTime,
  parseBirthday, calculateMilestones, buildICS,
  cleanName, isValidBirthday, encodeState, decodeState, personLabel,
  ZOOM_STEPS, MARKER_PX, dateToX, assignOffsets,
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

for (const c of Object.values(CONSTANTS)) {
  assert(c.fullName, `${c.key} has a full name`);
  assert(c.wiki.startsWith('https://en.wikipedia.org/wiki/'), `${c.key} links to Wikipedia`);
  assert(Math.abs(parseFloat(c.approx) - c.value) < 1e-9, `${c.key} shows its real value`);
}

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

// --- link state ---
const state = {
  people: [
    { name: 'A~b & <img src=x onerror=alert(1)>'.slice(0, 24), date: '1990-03-14' },
    { name: 'Zoë 🎂', date: '1992-07-01' },
    { name: '', date: '2000-02-29' },
  ],
  constants: ['pi', 'phi'], kinds: ['multiple', 'cross'], past: true, view: 'list',
};
assert.deepStrictEqual(decodeState('#' + encodeState(state, now), now), state);
assert(!encodeState({ ...state, view: null }, now).includes('view='));
assert.strictEqual(
  encodeState({ people: [{ name: 'Lukas', date: '1990-03-14' }], constants: ['pi', 'e'], kinds: ['multiple', 'power'], past: false, view: null }, now),
  'p=1990-03-14~Lukas&c=pi,e&k=multiple,power&past=0');

const defaults = { people: [], constants: ['pi'], kinds: ['multiple', 'power'], past: false, view: null };
for (const bad of ['', '#', '#%E0%A4%A', '#c=nope&k=&view=grid&past=x&zzz=1', '#p=2021-02-30~A&p=2026-12-21~B&p=1800-01-01~C&p=junk']) {
  assert.deepStrictEqual(decodeState(bad, now), defaults, bad);
}
assert.strictEqual(decodeState('#' + 'p=1990-03-14&'.repeat(9), now).people.length, 6);
assert.deepStrictEqual(decodeState('#c=e,pi,e', now).constants, ['pi', 'e'], 'canonical order, no repeats');
assert.strictEqual(isValidBirthday('2026-12-20', now), true, 'born today');
assert.strictEqual(cleanName(' a\r\nb '), 'a  b');
assert.strictEqual([...cleanName('🎂'.repeat(30))].length, 24);
assert.strictEqual(cleanName('a\ud83c'), 'a\ufffd');
assert.strictEqual(personLabel([{ name: '' }], 0), 'You');
assert.strictEqual(personLabel([{ name: 'A' }, { name: '' }], 1), 'Person 2');

// --- overlap offsets ---
assert.deepStrictEqual(assignOffsets([0, 10, 24, 30, 60], 24), [0, 1, 0, 2, 0]);
assert.deepStrictEqual(assignOffsets([]), []);

const newborn = [{ name: '', date: '2026-12-20' }];
for (const c of Object.keys(CONSTANTS)) {
  const row = calculateMilestones({ people: newborn, constants: [c], kinds: KINDS.map((k) => k.key), past: true }, now);
  for (const zoom of ZOOM_STEPS) {
    const xs = row.map((m) => dateToX(m.date, now, zoom));
    const rows = assignOffsets(xs);
    xs.forEach((x, i) => xs.slice(0, i).forEach((y, j) => {
      assert(rows[i] !== rows[j] || x - y >= MARKER_PX, `${c} overlaps at ${zoom}`);
    }));
  }
}

console.log('all tests passed');
