// Gamma function (for factorials) using Lanczos approximation
function gamma(z) {
  if (z < 0.5) {
    return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  }
  z -= 1;
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  let x = c[0];
  for (let i = 1; i < g + 2; i++) {
    x += c[i] / (z + i);
  }
  const t = z + g + 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}

const MAX_YEARS = 101; // keeps π's original 32-term reach (32π ≈ 100.5 years)

const CONSTANTS = {
  pi: {
    key: 'pi', symbol: 'π', value: Math.PI, name: 'Pirthday', term: 'pirthday',
    approx: '3.14159265359…', shape: 'circle',
    fullName: 'Pi', wiki: 'https://en.wikipedia.org/wiki/Pi',
  },
  e: {
    key: 'e', symbol: 'e', value: Math.E, name: 'Eirthday', term: 'eirthday',
    approx: '2.71828182846…', shape: 'square',
    fullName: "Euler's number", wiki: 'https://en.wikipedia.org/wiki/E_(mathematical_constant)',
  },
  phi: {
    key: 'phi', symbol: 'φ', value: (1 + Math.sqrt(5)) / 2, name: 'Phirthday', term: 'phirthday',
    approx: '1.61803398875…', shape: 'triangle',
    fullName: 'Golden ratio', wiki: 'https://en.wikipedia.org/wiki/Golden_ratio',
  },
  delta: {
    key: 'delta', symbol: 'δ', value: 4.66920160910299, name: 'Deltirthday', term: 'deltirthday',
    approx: '4.66920160910…', shape: 'diamond',
    fullName: 'Feigenbaum constant', wiki: 'https://en.wikipedia.org/wiki/Feigenbaum_constants',
  },
};

const KINDS = [
  { key: 'multiple', label: 'Multiples', example: '2π' },
  { key: 'power', label: 'Powers', example: 'π²' },
  { key: 'root', label: 'Roots', example: '√π' },
  { key: 'exponential', label: 'Exponentials', example: '2^π' },
  { key: 'factorial', label: 'Factorials', example: 'π!' },
  { key: 'cross', label: 'π meets e', example: 'π^e' },
];

const DEFAULT_CONSTANTS = ['pi'];
const DEFAULT_KINDS = ['multiple', 'power'];

function superscript(n) {
  return String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
}

const GENERATORS = {
  *multiple(v, s) {
    for (let n = 1; n * v <= MAX_YEARS; n++) yield [n * v, `${n}${s}`];
  },
  *power(v, s) {
    for (let n = 2; v ** n <= MAX_YEARS; n++) yield [v ** n, `${s}${superscript(n)}`];
  },
  *root(v, s) {
    yield [Math.sqrt(v), `√${s}`];
  },
  *exponential(v, s) {
    yield [v ** v, `${s}^${s}`];
    for (const base of [2, 3, 4]) yield [base ** v, `${base}^${s}`];
  },
  *factorial(v, s) {
    const fact = gamma(v + 1);
    for (let n = 1; n <= 14; n++) yield [n * fact, `${n === 1 ? '' : n}${s}!`];
  },
};

function crossMilestones(constantKeys) {
  const owners = constantKeys.filter((k) => k === 'pi' || k === 'e');
  if (!owners.length) return [];
  // With both selected, each term goes to its base so it appears only once.
  const owner = (base) => (owners.includes(base) ? base : owners[0]);
  return [
    { multiplier: Math.PI ** Math.E, label: 'π^e', kind: 'cross', constant: owner('pi') },
    { multiplier: Math.E ** Math.PI, label: 'e^π', kind: 'cross', constant: owner('e') },
  ];
}

function buildMilestones(constantKeys, kinds) {
  const milestones = kinds.includes('cross') ? crossMilestones(constantKeys) : [];
  for (const constant of constantKeys) {
    const { value, symbol } = CONSTANTS[constant];
    for (const kind of kinds) {
      if (!GENERATORS[kind]) continue;
      for (const [multiplier, label] of GENERATORS[kind](value, symbol)) {
        if (multiplier <= MAX_YEARS) milestones.push({ multiplier, label, kind, constant });
      }
    }
  }
  return milestones.sort((a, b) => a.multiplier - b.multiplier);
}

function addYearsToDate(date, years) {
  const result = new Date(date);
  const wholeYears = Math.floor(years);
  const fractionalYear = years - wholeYears;

  result.setFullYear(result.getFullYear() + wholeYears);

  // Add fractional year as days (accounting for leap years)
  const yearStart = new Date(result.getFullYear(), 0, 1);
  const yearEnd = new Date(result.getFullYear() + 1, 0, 1);
  const daysInYear = (yearEnd - yearStart) / (1000 * 60 * 60 * 24);
  const additionalDays = Math.round(fractionalYear * daysInYear);

  result.setDate(result.getDate() + additionalDays);

  return result;
}

function formatDate(date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isPastDate(date, now) {
  return date < startOfDay(now);
}

function getRelativeTime(date, now = new Date()) {
  const diffMs = date - startOfDay(now);
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    if (absDays < 30) return `${absDays} day${absDays === 1 ? '' : 's'} ago`;
    if (absDays < 365) {
      const months = Math.round(absDays / 30);
      return `${months} month${months === 1 ? '' : 's'} ago`;
    }
    const years = Math.round(absDays / 365);
    return `${years} year${years === 1 ? '' : 's'} ago`;
  } else if (diffDays === 0) {
    return 'Today!';
  } else {
    if (diffDays < 30) return `in ${diffDays} day${diffDays === 1 ? '' : 's'}`;
    if (diffDays < 365) {
      const months = Math.round(diffDays / 30);
      return `in ${months} month${months === 1 ? '' : 's'}`;
    }
    const years = Math.round(diffDays / 365);
    return `in ${years} year${years === 1 ? '' : 's'}`;
  }
}

function parseBirthday(dateString) {
  return new Date(`${dateString}T00:00:00`);
}

function calculateMilestones({ people, constants, kinds, past }, now = new Date()) {
  const milestones = buildMilestones(constants, kinds);
  const result = [];
  people.forEach(({ date: birthday }, person) => {
    if (!birthday) return;
    const born = parseBirthday(birthday);
    for (const m of milestones) {
      const date = addYearsToDate(born, m.multiplier);
      const isPast = isPastDate(date, now);
      if (isPast && !past) continue;
      result.push({ ...m, person, date, isPast, yearsValue: m.multiplier.toFixed(4) });
    }
  });
  return result.sort((x, y) => x.date - y.date || x.person - y.person);
}

function icsEscape(text) {
  return String(text)
    .replace(/[\\;,]/g, (m) => '\\' + m)
    .replace(/\r\n|\r|\n/g, '\\n');
}

function icsDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function icsStamp(d) {
  // 2026-07-06T12:00:00.000Z -> 20260706T120000Z
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

// RFC 5545 limits lines to 75 octets, not characters.
function foldLine(line) {
  const encoder = new TextEncoder();
  let out = '';
  let used = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (used + size > 75) {
      out += '\r\n ';
      used = 1;
    }
    out += char;
    used += size;
  }
  return out;
}

function buildICS(milestones, people, now = new Date()) {
  const stamp = icsStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//pirthday//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const m of milestones.filter((x) => !x.isPast)) {
    const { name, date: birthday } = people[m.person];
    const c = CONSTANTS[m.constant];
    const end = new Date(m.date.getFullYear(), m.date.getMonth(), m.date.getDate() + 1);
    // Unnamed UIDs keep their original form so re-importing replaces earlier exports.
    const uid = [parseBirthday(birthday).getTime(), m.multiplier.toFixed(4)];
    if (name) uid.push(encodeURIComponent(name));
    const age = `≈${m.yearsValue} years`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid.join('-')}@pirthday`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${icsDate(m.date)}`);
    lines.push(`DTEND;VALUE=DATE:${icsDate(end)}`);
    lines.push(`SUMMARY:${icsEscape(`${name ? `${name}: ` : ''}${m.label} ${c.name} · ${age}`)}`);
    lines.push(`DESCRIPTION:${icsEscape(`${name ? `${name}'s` : 'Your'} ${m.label} ${c.term}: ${age} old.`)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

const MAX_PEOPLE = 6;
const MAX_NAME = 24;

function cleanName(name) {
  // The u flag makes \p{Cs} match only lone surrogates, which can't be URI-encoded.
  const clean = name.replace(/\p{Cc}/gu, ' ').replace(/\p{Cs}/gu, '\ufffd').trim();
  return [...clean].slice(0, MAX_NAME).join('').trim();
}

function isValidBirthday(dateString, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return false;
  const [year, month, day] = dateString.split('-').map(Number);
  const date = parseBirthday(dateString);
  // Dates like 30 February roll over instead of failing to parse.
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return false;
  const earliest = new Date(now.getFullYear() - 150, now.getMonth(), now.getDate());
  return year > 0 && date >= earliest && date <= now;
}

function personLabel(people, index) {
  return people[index].name || (people.length === 1 ? 'You' : `Person ${index + 1}`);
}

function encodeState({ people, constants, kinds, past, view }, now = new Date()) {
  const params = new URLSearchParams();
  for (const { name, date } of people) {
    if (isValidBirthday(date, now)) params.append('p', `${date}~${cleanName(name)}`);
  }
  params.set('c', constants.join(','));
  params.set('k', kinds.join(','));
  params.set('past', past ? '1' : '0');
  if (view) params.set('view', view);
  return params.toString().replace(/%2C/g, ',').replace(/%7E/g, '~');
}

function decodeState(hash, now = new Date()) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const pick = (key, known, fallback) => {
    const asked = (params.get(key) || '').split(',');
    const found = known.filter((k) => asked.includes(k));
    return found.length ? found : [...fallback];
  };
  const view = params.get('view');
  return {
    people: params.getAll('p')
      .map((p) => {
        const [date, ...name] = p.split('~');
        return { name: cleanName(name.join('~')), date };
      })
      .filter((p) => isValidBirthday(p.date, now))
      .slice(0, MAX_PEOPLE),
    constants: pick('c', Object.keys(CONSTANTS), DEFAULT_CONSTANTS),
    kinds: pick('k', KINDS.map((k) => k.key), DEFAULT_KINDS),
    past: params.get('past') === '1',
    view: ['timeline', 'list'].includes(view) ? view : null,
  };
}

const ZOOM_STEPS = [20, 40, 80, 160, 320]; // px per year
const DEFAULT_ZOOM = 80;
const MARKER_PX = 24; // smallest comfortable tap target
const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

function dateToX(date, start, pxPerYear) {
  return ((date - start) / MS_PER_YEAR) * pxPerYear;
}

function assignOffsets(xs, size = MARKER_PX) {
  const lastInRow = [];
  return xs.map((x) => {
    let row = lastInRow.findIndex((last) => x - last >= size);
    if (row === -1) row = lastInRow.length;
    lastInRow[row] = x;
    return row;
  });
}

if (typeof module !== 'undefined') {
  module.exports = {
    CONSTANTS, KINDS, DEFAULT_CONSTANTS, DEFAULT_KINDS,
    buildMilestones, isPastDate, getRelativeTime,
    parseBirthday, calculateMilestones, buildICS,
    cleanName, isValidBirthday, personLabel, encodeState, decodeState,
    ZOOM_STEPS, DEFAULT_ZOOM, MARKER_PX, dateToX, assignOffsets,
  };
}
