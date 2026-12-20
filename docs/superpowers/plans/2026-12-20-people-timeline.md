# People Timeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show pirthdays for several people and constants on a horizontal timeline or in a list, with operation and past-date filters, a shareable link and a combined `.ics` export.

**Architecture:** `core.js` holds every pure function (milestones, dates, link state, `.ics`, overlap offsets) and is tested from Node. `ui.js` holds one `state` object, and every change goes through a single `update()` that rewrites the link and re-renders. Both are classic scripts sharing global scope.

**Tech Stack:** Vanilla HTML/CSS/JS, plain `node` with `assert`.

**Spec:** `docs/superpowers/specs/2026-12-20-people-timeline-design.md`

## Global Constraints

- No dependencies and no build step. `index.html` must work when opened from disk, so no ES modules.
- `core.js` never touches the DOM.
- Names are rendered with `textContent` (or `setAttribute`), never through `innerHTML`.
- `MAX_YEARS = 101`, `MAX_PEOPLE = 6`, `MAX_NAME = 24`.
- Colour and shape mean the constant, never the person.
- Nothing is written to `localStorage`.
- Nothing depends on hover.
- Comments say why, usually in one line.
- Commit messages are short and carry no Claude `Co-Authored-By` trailer.

## Review Focus

1. Someone aged 101 or more has no upcoming milestones: show an explanation instead of a blank timeline, and disable export. (Task 5)
2. A link whose name contains line breaks must not add lines to the `.ics` file. (Tasks 2, 3)
3. A half-typed date must not move focus or wipe what was typed. (Task 5)
4. The clipboard can be unavailable or refused: "Copy link" must say so rather than appear to work. (Task 5)
5. A birthday today is valid, while one in the future or an impossible one like 30 February is not. (Task 3)

## Files

| File | Responsibility |
|---|---|
| `core.js` | Renamed from `script.js`, pure functions only |
| `ui.js` | New: state, inputs, list, timeline, buttons |
| `index.html`, `style.css` | Markup and styles |
| `test.js` | Tests for `core.js` |

---

### Task 1: Constants, kinds and dates

**Files:**
- Rename: `script.js` → `core.js` (`git mv`)
- Create: `ui.js`
- Modify: `index.html`, `test.js`

**Interfaces:**
- Produces:
  - `CONSTANTS`: keyed `pi`, `e`, `phi`, `delta` in that order, each `{ key, symbol, value, name, term, approx, shape }`. `CROSS` and `extras` go away.
  - `KINDS`: array of `{ key, label, example }` in the order `multiple`, `power`, `root`, `exponential`, `factorial`, `cross`
  - `DEFAULT_CONSTANTS = ['pi']`, `DEFAULT_KINDS = ['multiple', 'power']`
  - `buildMilestones(constantKeys, kinds)` → `[{ multiplier, label, kind, constant }]`, sorted by `multiplier`, where `constant` is a key
  - `isPastDate(date, now)` → boolean
  - `getRelativeTime(date, now = new Date())` → string

- [ ] **Step 1: Write the failing tests** (replace the `buildMilestones` tests)

```js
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
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL, `core.js` not found.

- [ ] **Step 3: Rename the file and implement the interfaces.** Use the names, symbols and shapes from the spec's constants table, with φ = `(1 + Math.sqrt(5)) / 2` and δ = `4.66920160910299`. `isPastDate` and `getRelativeTime` both compare against local midnight of `now`.

- [ ] **Step 4: Move all DOM code to `ui.js` unchanged in behaviour.** It still shows one person and one constant, now with the default kinds and the existing π/e buttons. Use `kind !== 'multiple'` where `isSpecial` was. Load `core.js` then `ui.js` in `index.html`.

- [ ] **Step 5: Run `node test.js`.** Expected: PASS. Open `index.html`, enter a birthday and switch π/e: cards render with no console errors.

- [ ] **Step 6: Commit** as `refactor: split core from ui and give milestones a kind`.

---

### Task 2: Calendar export for several people

**Files:** Modify `core.js`, `ui.js`, `test.js`

**Interfaces:**
- Consumes: Task 1
- Produces:
  - Person: `{ name: string, date: 'YYYY-MM-DD' }`, with `name` empty when unnamed
  - `parseBirthday(dateString)` → `Date` at local midnight
  - `calculateMilestones({ people, constants, kinds, past }, now = new Date())` → milestones from Task 1 plus `{ person, date, isPast, yearsValue }`. `person` is the index into `people`. People with an empty `date` are skipped, past ones are dropped unless `past` is true, and the result is sorted by date, then person.
  - `buildICS(milestones, people, now = new Date())` → string, skipping past milestones

- [ ] **Step 1: Write the failing tests.** Keep the existing framing, all-day date and escaping assertions, moved to the new signature, and add:

```js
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
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL, `calculateMilestones` is not a function.

- [ ] **Step 3: Implement.** A named UID is `<epoch>-<multiplier, 4 decimals>-<encodeURIComponent(name)>@pirthday`. A named description reads `Alex's 12π pirthday: ≈37.6991 years old.` Name and term come from each milestone's own constant. `icsEscape` turns `\r\n`, `\r` and `\n` into `\n` escapes. `foldLine` counts UTF-8 bytes with `TextEncoder` and iterates by code point. Replace `calculatePirthdays` and update its callers in `ui.js`.

- [ ] **Step 4: Run `node test.js`.** Expected: PASS. The page's download still works.

- [ ] **Step 5: Commit** as `feat: export milestones for several people`.

---

### Task 3: Link state

**Files:** Modify `core.js`, `test.js`

**Interfaces:**
- Produces:
  - State: `{ people, constants, kinds, past: boolean, view: 'timeline' | 'list' | null }`
  - `cleanName(string)` → string: replaces control characters with spaces and lone surrogates with `�`, trims, and keeps 24 code points
  - `isValidBirthday(dateString, now)` → boolean: a real calendar date, not after today, at most 150 years ago
  - `encodeState(state, now = new Date())` → string without `#`
  - `decodeState(hash, now = new Date())` → State, accepting a leading `#`
  - `personLabel(people, index)` → the name, else `You` when `people` has one entry, else `Person <index + 1>`

- [ ] **Step 1: Write the failing tests**

```js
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
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL, `encodeState` is not a function.

- [ ] **Step 3: Implement with `URLSearchParams`.** After encoding, turn `%2C` back into `,` and `%7E` back into `~`, which decode the same and keep links readable. Split each `p` at its first `~`. People without a valid date are not written.

- [ ] **Step 4: Run `node test.js`.** Expected: PASS.

- [ ] **Step 5: Commit** as `feat: encode people and filters in the link`.

---

### Task 4: Overlap offsets

**Files:** Modify `core.js`, `test.js`

**Interfaces:**
- Produces:
  - `ZOOM_STEPS = [20, 40, 80, 160, 320]` (px per year), `DEFAULT_ZOOM = 80`
  - `MARKER_PX = 24`: the marker button's width and height. The glyph inside may be smaller.
  - `dateToX(date, start, pxPerYear)` → number, with a year of 365.25 days
  - `assignOffsets(xs, size = MARKER_PX)` → `number[]`: for ascending `xs`, the lowest sub-row, from 0, where each marker fits

- [ ] **Step 1: Write the failing tests**

```js
assert.deepStrictEqual(assignOffsets([0, 10, 24, 30, 60], 24), [0, 1, 0, 1, 0]);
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
```

- [ ] **Step 2: Run `node test.js`.** Expected: FAIL, `assignOffsets` is not a function.

- [ ] **Step 3: Implement, then run `node test.js`.** Expected: PASS.

- [ ] **Step 4: Commit** as `feat: offset markers that would overlap`.

---

### Task 5: Inputs, list view and link

**Files:** Modify `index.html`, `ui.js`, `style.css`

**Interfaces:**
- Consumes: Tasks 1 to 4
- Produces, for Task 6:
  - `state`, the current State. Its `people` may include rows whose date is empty or invalid.
  - `update()`: writes the link with `history.replaceState`, then calls `render()`
  - `render()`: computes `visible` with `calculateMilestones` and calls `renderList(visible)` or `renderTimeline(visible)`. Rows with an invalid date are passed with `date: ''`, so indexes still match `state.people`.
  - `currentView()` → `state.view`, else `list` when the page loaded at 480px or narrower, else `timeline`
  - `createGlyph(constantKey, filled)` → SVG element in the constant's shape and colour
  - CSS variables `--c-pi`, `--c-e`, `--c-phi`, `--c-delta`

- [ ] **Step 1: Replace the input section.** People rows with name, date and remove, an "Add person" button (disabled at 6), constant and operation toggles with `aria-pressed`, and the "Show past dates" toggle. Build the toggles from `CONSTANTS` and `KINDS`. Remove the Calculate button. The last active constant and operation stay on when clicked. Removing the last remaining row clears it.

- [ ] **Step 2: Wire `state`, `update()` and `render()`.** Load from `location.hash`, and again on `hashchange`. Rebuild the people rows only on add, remove and `hashchange`, never while typing. A row with an invalid date keeps its text and is left out of the results.

- [ ] **Step 3: Choose the four constant colours.** Use the `dataviz` skill and its palette validator against `--color-surface` (`#1a1a2e`).

- [ ] **Step 4: Render the list.** Today's cards, with the constant's glyph, and `personLabel` when more than one person has a valid date. Build all text with `textContent`.

- [ ] **Step 5: Add the results controls.** A "Timeline / List" switch that sets `state.view`, the export button, and "Copy link" with the note "Anyone with the link can see the names and birthdays in it." Until Task 6, `renderTimeline` calls `renderList`. Export uses `visible`, and is named `<term>s.ics` for one constant and `pirthdays.ics` for several.
  - Copy succeeds: "Link copied".
  - Clipboard missing or rejected: "Couldn't copy. Copy the address from your browser's address bar instead."
  - No upcoming milestones: export is disabled.
  - Nothing to show at all: "No upcoming dates within 101 years. Turn on “Show past dates” to see earlier ones."

- [ ] **Step 6: Update the branding.** One constant: as today. Several: heading "Pirthday Calculator", results heading "Your Pirthdays", and the tagline and footer list the selected symbols.

- [ ] **Step 7: Check in a browser** at 1280px and 375px, with no console errors:
  - Typing a date key by key keeps focus and text, and results appear once it is valid.
  - Reloading the page restores people, filters and view.
  - `#p=1990-03-14~<img src=x onerror=alert(1)>` shows the name as text and runs nothing.
  - `#p=1900-01-01` shows the "No upcoming dates" message with export disabled.
  - With `navigator.clipboard.writeText` made to reject, "Copy link" shows the failure text.
  - The downloaded file contains everyone's upcoming dates.

- [ ] **Step 8: Run `node test.js`.** Expected: PASS. Commit as `feat: several people, constants and filters with a shareable link`.

---

### Task 6: Timeline view

**Files:** Modify `index.html`, `ui.js`, `style.css`

**Interfaces:**
- Consumes: `state`, `visible`, `createGlyph`, `personLabel`, `dateToX`, `assignOffsets`, `ZOOM_STEPS`, `DEFAULT_ZOOM`, `MARKER_PX`
- Produces: `renderTimeline(milestones)`

- [ ] **Step 1: Render the axis and lanes.** One lane per person with a valid date, with its name pinned left by `position: sticky`. The range runs from today, or the earliest birthday with past dates on, to the last visible milestone. Add year ticks, thinned out when zoomed out, and a vertical line at today. Let the results area grow wider than the 640px column on wide screens.

- [ ] **Step 2: Render the markers.** One row per selected constant in each lane, with sub-rows from `assignOffsets`, so a row grows only as needed. Multiples use a filled glyph and other kinds an outlined one. Show the label only when it fits before the next marker in the same row. Each marker is a `<button>` with an `aria-label` such as "Alex, 10π, Thursday, August 12, 2021, in 3 years".

- [ ] **Step 3: Add the detail panel and "Next up".** Selecting a marker fills the panel with name, label, date, years and relative time. The panel is an `aria-live="polite"` region and starts with the next upcoming milestone. "Next up" lists the next 5 across everyone, and selecting one scrolls to and selects its marker.

- [ ] **Step 4: Add the keyboard behaviour.** One Tab stop per lane with a roving `tabindex`. Left and Right move in date order across the lane's constants, Home and End jump to the ends, and the focused marker scrolls into view clear of the pinned names.

- [ ] **Step 5: Add zoom.** Buttons step through `ZOOM_STEPS`, are disabled at the ends and keep the date at the visible centre in place. With past dates on, the timeline opens scrolled to today. Filter changes keep the scroll position.

- [ ] **Step 6: Check in a browser** at 1280px and 375px, taking screenshots:
  - one person with defaults, and 6 people with all constants and operations
  - every zoom step, confirming 31π and π⁴ can both be selected
  - past dates on and off
  - keyboard only, with a visible focus ring
  - only the timeline scrolls sideways, never the page

- [ ] **Step 7: Run `node test.js`.** Expected: PASS. Commit as `feat: horizontal timeline with one lane per person`.
