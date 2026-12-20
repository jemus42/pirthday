# Design: several people, several constants, one timeline

Date: 2026-12-20

Items marked **(call)** were proposed by Claude and not explicitly decided by Lukas.

## Intent

The site answers "when are my pirthdays?" for one person and one constant, as a long vertical list.
It should also answer "whose is next, and how do ours line up?" for a small group, across several constants, in a form that is more interesting to look at.
Milestones that take many operations to reach feel contrived, so the viewer decides how far to go.

Assumed use **(call)**: someone adds a few friends, sees whose pirthday is next, and sends the group a link.

## Goals

- Hide past dates with a toggle.
- Show any combination of constants at once.
- Add φ and Feigenbaum's δ.
- Show several named people at once.
- Show a horizontal timeline with one lane per person, and keep the vertical list as an alternative view.
- Switch kinds of operation on and off.
- Export everything currently selected to `.ics`.

## Non-goals

- Live calendar subscription. It needs a server to generate the feed, and the site is static.
- Accounts, server storage, reminders (VALARM).
- τ as a constant, because it only repeats every second multiple of π.

## Anti-goals

- A timeline so crowded that single milestones can't be picked out.
- A worse experience for one person than today's site.
- Dependencies or a build step.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. One lane per person (picked)** | Easy to compare, and colour is free to encode the constant. Costs height and scrolls sideways on phones. |
| B. One shared line, coloured by person | Compact, but markers collide with several people and constants become hard to tell apart. Lukas judged it too crowded for little benefit. |
| C. Vertical list with name labels | Simple and good on phones, but not the visual he wanted. **Kept as the alternative view.** |

The axis is calendar date, not age: everyone reaches 10π at the same age, so an age axis would show identical lanes.

## Milestones

### Constants

| Key | Symbol | Value | Name | Shape |
|---|---|---|---|---|
| `pi` | π | 3.14159… | Pirthday | circle |
| `e` | e | 2.71828… | Eirthday | square |
| `phi` | φ | 1.61803… | Phirthday | triangle |
| `delta` | δ | 4.66920… | Deltirthday | diamond |

Each constant also has its own colour, readable on the dark background and distinguishable with common colour-vision deficiencies.
Colour and shape always mean the constant, never the person.

### Kinds

Every milestone has a `kind`, which replaces `isSpecial`.

| Kind | Milestones | Default |
|---|---|---|
| `multiple` | n·v | on |
| `power` | vⁿ for n ≥ 2 | on |
| `root` | √v | off |
| `exponential` | v^v, 2^v, 3^v, 4^v | off |
| `factorial` | n·v! for n = 1…14 | off |
| `cross` | π^e, e^π | off |

- Everything is capped at `MAX_YEARS` (101).
  This drops nothing that π and e show today. Powers now run up to the cap, which adds π⁴ ≈ 97.4 and e⁴ ≈ 54.6. **(call)**
- Power labels use superscripts (`φ⁷`).
- `cross` applies when π or e is selected.
  With both selected, each term appears once per person: π^e belongs to π and e^π to e.
  With only one selected, both terms belong to that one, as today.
- The defaults are strict so that several people and constants stay readable. **(call)**

### Past, today, future

A milestone is past only if its date is before the start of today, local time.
Today's milestone counts as upcoming and reads "Today!" all day.
Both `isPast` and `getRelativeTime` currently compare against the present moment and get this wrong.

"Show past dates" is a toggle, off by default. **(call)**

## Page

### Inputs

- **People:** one row each with an optional name, a date and a remove button, plus "Add person".
  The page starts with one empty row. The limit is 6 people and 24 characters per name. **(call)**
  Unnamed people show as "You" when alone, otherwise "Person 2" and so on by row position.
- **Constants:** four independent toggle buttons, π on by default.
  Below them, each selected constant shows its approximate value and a Wikipedia link. The buttons carry the same value as a tooltip.
- **Operations:** six independent toggle buttons, labelled in plain words with an example, e.g. "Factorials (π!)".
- The last active constant and the last active operation can't be switched off.
- Results update on every change, so the Calculate button goes away. **(call)**
  Rows without a valid date are left out. With no valid rows, results stay hidden.

With one constant selected the page takes its branding, as now.
With several, the heading stays "Pirthday Calculator" and the tagline lists the selected symbols. **(call)**

### Timeline view

```
          2027        2028        2029        2030
Lukas  ────●───────────■──●──────────▲─────●────
Alex   ──■──────●───────────●───▲───────────■───
       ^ today
```

- All lanes share one horizontally scrolling date axis with year ticks. Names stay pinned on the left.
- The axis runs from today to the last visible milestone. With past dates on, it starts at the earliest birthday and opens scrolled to today.
- A vertical line marks today.
- Within a lane, each selected constant has its own thin row, so different constants never cover each other. **(call)**
- Markers that would overlap within a row are offset vertically, so each stays visible and selectable at its exact date. **(call)**
  For example, 31π and π⁴ are about a week apart, or 1.6px at the starting zoom.
  Offsets are recomputed on zoom, and a row grows only as tall as it needs.
- Multiples are filled markers and all other kinds are outlined. **(call)**
- A marker shows its label (`10π`) when there is room before the next marker in its row.
- Zoom in and out buttons change the pixels per year, starting around 80, and keep the visible centre in place. **(call)**
- Selecting a marker shows name, label, exact date, years and relative time in a panel below the timeline. Nothing depends on hover.
- Markers are buttons with a full text label. Each lane is one Tab stop, and the arrow keys move between its markers in date order.
- Below the timeline, "Next up" lists the next 5 upcoming milestones across everyone.

### List view

Today's cards in date order across everyone, each with the person's name (when there are several people) and the constant's colour and shape.

A "Timeline / List" switch sits above the results.
Screens up to 480px wide start with the list and wider ones with the timeline, unless the link names a view. Resizing never changes the view. **(call)**

## Shareable state

State lives in the URL fragment, which browsers don't send to the server:

```
#p=1990-03-14~Lukas&p=1992-07-01~Alex&c=pi,e&k=multiple,power&past=0&view=timeline
```

- Encoded with `URLSearchParams`. The date comes first, so a name may contain `~`.
- Updated with `history.replaceState` on each change, and read on load and on `hashchange`.
- Unknown keys, invalid dates and people beyond the limit are ignored. An empty or invalid constant or operation list falls back to the defaults.
- `view` is written only after the viewer has used the switch, so a shared link doesn't force the timeline onto a phone.
- "Copy link" copies the address, with a note that anyone with the link can see the names and birthdays.
- Nothing goes into `localStorage`. Bookmarking the link saves a group. **(call)**

Names now arrive from links other people made, so they must be rendered with `textContent`, never through `innerHTML`.

## Calendar export

The button exports upcoming milestones for all people, constants and operations currently selected.

- With a name, the summary reads `Alex: 10π Pirthday · ≈31.4159 years`. Without one, it stays as it is today.
- UIDs stay unchanged for unnamed people, so re-importing doesn't duplicate earlier exports. Named people get the URI-encoded name added, which separates friends who share a birthday.
- `foldLine` currently counts characters. It must fold at 75 octets without splitting a character, since names make long non-ASCII lines likely.
- The file is named after the constant when only one is selected (`eirthdays.ics`), otherwise `pirthdays.ics`.

## Code

Classic scripts, because ES modules don't load when `index.html` is opened from disk.

- `core.js`: constants, milestones, dates, overlap offsets, state encoding and decoding, `.ics`. No DOM access, and requirable from Node.
- `ui.js`: inputs, list, link and export buttons.
- `timeline.js`: the timeline view.
- `script.js` goes away and `test.js` requires `core.js`.

## Testing

`node test.js` covers:

- counts, kinds, the cap and sort order for each constant
- cross terms with π, e, both and neither
- overlap offsets: no two markers in a row overlap at any zoom step, with everything switched on
- a milestone dated today being upcoming and reading "Today!" late in the day
- state surviving a round trip, including names with `~`, `&`, emoji and HTML, plus malformed fragments
- `.ics` names, UIDs for two people with the same birthday, and octet folding

Checked by hand in a browser: a half-typed date while adding or removing people, a rejected date, someone with no upcoming dates in a group, 1 and 6 people, all constants and operations on, phone width, keyboard only, and a link with HTML in a name.

## Left to the builder

Exact colours, spacing, marker sizes, zoom steps, animation and wording of small labels.
