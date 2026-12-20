const $ = (id) => document.getElementById(id);
const startedNarrow = window.matchMedia('(max-width: 480px)').matches;

let state;
let visible = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const SHAPES = {
  circle: 'M8 2a6 6 0 1 0 0 12a6 6 0 1 0 0-12Z',
  square: 'M2.5 2.5H13.5V13.5H2.5Z',
  triangle: 'M8 1.5L14.5 13.5H1.5Z',
  diamond: 'M8 1L15 8L8 15L1 8Z',
};

function createGlyph(constantKey, filled) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', `glyph ${filled ? 'filled' : 'outlined'}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.color = `var(--c-${constantKey})`;
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', SHAPES[CONSTANTS[constantKey].shape]);
  svg.append(path);
  return svg;
}

function currentView() {
  return state.view || (startedNarrow ? 'list' : 'timeline');
}

function shownPeople() {
  return state.people.flatMap((p, i) => (isValidBirthday(p.date, new Date()) ? [i] : []));
}

function labelFor(person) {
  return shownPeople().length === 1 && !state.people[person].name
    ? 'You'
    : personLabel(state.people, person);
}

// --- inputs ---

function isoDate(date) {
  return icsDate(date).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
}

function createPersonRow(person) {
  const row = el('div', 'person-row');

  const name = el('input');
  name.type = 'text';
  name.value = person.name;
  name.maxLength = MAX_NAME;
  name.placeholder = 'Name (optional)';
  name.autocomplete = 'off';
  name.addEventListener('input', () => {
    person.name = cleanName(name.value);
    update();
  });

  const today = new Date();
  const date = el('input');
  date.type = 'date';
  date.value = person.date;
  date.min = isoDate(new Date(today.getFullYear() - 150, today.getMonth(), today.getDate()));
  date.max = isoDate(today);

  const error = el('p', 'date-error', `Enter a full date between ${date.min} and today.`);
  error.hidden = true;
  const showError = (show) => {
    error.hidden = !show;
    date.setAttribute('aria-invalid', String(show));
    // Screen readers read a description even when it is hidden.
    if (show) date.setAttribute('aria-describedby', error.id);
    else date.removeAttribute('aria-describedby');
  };
  date.addEventListener('input', () => {
    person.date = date.value;
    if (isValidBirthday(date.value, new Date())) showError(false);
    update();
  });
  // Waiting for blur avoids complaining about a date that is still being typed.
  date.addEventListener('blur', () => {
    showError(date.validity.badInput
      || (date.value !== '' && !isValidBirthday(date.value, new Date())));
  });

  const remove = el('button', 'remove-btn', '×');
  remove.type = 'button';
  remove.addEventListener('click', () => {
    state.people.splice(state.people.indexOf(person), 1);
    row.remove();
    if (!state.people.length) addPerson();
    timeline.selected = null; // keyed by row position, which just changed
    numberRows();
    update();
    $('people').querySelector('input').focus();
  });

  row.append(name, date, remove, error);
  return row;
}

// Rows are added and removed one at a time, since rebuilding would wipe a
// half-typed date that the input doesn't expose yet.
function addPerson() {
  const person = { name: '', date: '' };
  state.people.push(person);
  $('people').append(createPersonRow(person));
}

function numberRows() {
  [...$('people').children].forEach((row, i) => {
    const [name, date] = row.querySelectorAll('input');
    const error = row.querySelector('.date-error');
    name.setAttribute('aria-label', `Name of person ${i + 1}`);
    date.setAttribute('aria-label', `Birthday of person ${i + 1}`);
    error.id = `date-error-${i + 1}`;
    if (!error.hidden) date.setAttribute('aria-describedby', error.id);
    row.querySelector('.remove-btn').setAttribute('aria-label', `Remove person ${i + 1}`);
  });
  $('add-person').disabled = state.people.length >= MAX_PEOPLE;
}

function buildToggles(container, options, stateKey) {
  for (const option of options) {
    const button = el('button', 'toggle');
    button.type = 'button';
    button.dataset.key = option.key;
    if (option.title) button.title = option.title;
    button.append(...option.content);
    button.addEventListener('click', () => {
      const active = state[stateKey];
      const next = options
        .map((o) => o.key)
        .filter((k) => (k === option.key ? !active.includes(k) : active.includes(k)));
      if (!next.length) return;
      state[stateKey] = next;
      update();
    });
    container.append(button);
  }
}

function syncToggles() {
  for (const [id, active] of [['constants', state.constants], ['kinds', state.kinds]]) {
    for (const button of $(id).children) {
      const on = active.includes(button.dataset.key);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-disabled', String(on && active.length === 1));
    }
  }
  $('past').setAttribute('aria-pressed', String(state.past));
  for (const button of document.querySelectorAll('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === currentView()));
  }
}

function joinWords(words) {
  const last = words[words.length - 1];
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${last}` : last;
}

function applyBranding() {
  const active = state.constants.map((k) => CONSTANTS[k]);
  const { name } = active.length === 1 ? active[0] : CONSTANTS.pi;
  document.title = `${name} Calculator`;
  document.querySelector('h1').textContent = `${name} Calculator`;
  document.querySelector('.tagline').textContent =
    `Celebrate your birthday in multiples of ${joinWords(active.map((c) => c.symbol))}`;
  $('results-title').textContent = `Your ${name}s`;
  $('constant-info').replaceChildren(...active.map((c) => {
    const link = el('a', '', c.fullName);
    link.href = c.wiki;
    link.title = `${c.fullName} on Wikipedia`;
    const item = el('li');
    item.append(el('span', 'constant-value', `${c.symbol} ≈ ${c.approx}`), link);
    return item;
  }));
}

// --- results ---

function noDatesText() {
  return state.past ? 'No dates with these operations' : 'No upcoming dates';
}

function renderList(milestones) {
  const named = shownPeople().length > 1;
  const cards = milestones.map((m) => {
    const when = m.isPast ? 'past' : 'future';
    const card = el('div', `pirthday-card ${when}`);

    const label = el('div', 'pirthday-label');
    if (named) label.append(el('span', 'person-name', labelFor(m.person)));
    label.append(
      createGlyph(m.constant, m.kind === 'multiple'),
      el('span', 'pi-value', m.label),
      ' years old',
    );

    const info = el('div', 'pirthday-info');
    info.append(
      label,
      el('div', 'pirthday-date', formatDate(m.date)),
      el('div', 'pirthday-years', `≈ ${m.yearsValue} years`),
    );
    card.append(info, el('div', `pirthday-status ${when}`, getRelativeTime(m.date)));
    return card;
  });
  const missing = shownPeople().filter((i) => !milestones.some((m) => m.person === i));
  if (cards.length && missing.length) {
    const names = joinWords(missing.map(labelFor));
    cards.unshift(el('p', 'note', `${noDatesText()} for ${names}.`));
  }
  $('pirthday-list').replaceChildren(...cards);
}

function render() {
  rememberCentre();
  syncToggles();
  applyBranding();

  const shown = shownPeople();
  // Blank dates are skipped but keep their place, so person indexes match the rows.
  const people = state.people.map((p, i) => ({ ...p, date: shown.includes(i) ? p.date : '' }));
  visible = calculateMilestones({ ...state, people });

  const timeline = currentView() === 'timeline';
  $('results').hidden = !shown.length;
  $('empty').hidden = visible.length > 0;
  $('empty').textContent = buildMilestones(state.constants, state.kinds).length
    ? 'No upcoming dates within 101 years. Turn on “Show past dates” to see earlier ones.'
    : 'These operations give no dates for the selected constants.';
  $('timeline-view').hidden = !timeline || !visible.length;
  $('pirthday-list').hidden = timeline;
  $('download-ics').disabled = !visible.some((m) => !m.isPast);
  (timeline ? renderTimeline : renderList)(visible);
}

function update() {
  history.replaceState(null, '', `#${encodeState(state)}`);
  $('copy-status').textContent = '';
  render();
}

function downloadICS() {
  const url = URL.createObjectURL(
    new Blob([buildICS(visible, state.people)], { type: 'text/calendar;charset=utf-8' }),
  );
  const a = el('a');
  a.href = url;
  const { term } = CONSTANTS[state.constants.length === 1 ? state.constants[0] : 'pi'];
  a.download = `${term}s.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

async function copyLink() {
  let message = 'Link copied';
  try {
    await navigator.clipboard.writeText(location.href);
  } catch {
    message = "Couldn't copy. Copy the address from your browser's address bar instead.";
  }
  $('copy-status').textContent = message;
}

function load() {
  state = decodeState(location.hash);
  $('people').replaceChildren(...state.people.map(createPersonRow));
  if (!state.people.length) addPerson();
  numberRows();
  timeline.selected = null;
  render();
}

function init() {
  buildToggles(
    $('constants'),
    Object.values(CONSTANTS).map((c) => ({
      key: c.key,
      title: `${c.fullName} ≈ ${c.approx}`,
      content: [createGlyph(c.key, true), c.symbol],
    })),
    'constants',
  );
  buildToggles(
    $('kinds'),
    KINDS.map((k) => ({ key: k.key, content: [`${k.label} (${k.example})`] })),
    'kinds',
  );

  $('add-person').addEventListener('click', () => {
    addPerson();
    numberRows();
    update();
    $('people').lastElementChild.querySelector('input').focus();
  });
  $('past').addEventListener('click', () => {
    state.past = !state.past;
    update();
  });
  for (const button of document.querySelectorAll('[data-view]')) {
    button.addEventListener('click', () => {
      state.view = button.dataset.view;
      update();
    });
  }
  $('zoom-out').addEventListener('click', () => changeZoom(-1));
  $('zoom-in').addEventListener('click', () => changeZoom(1));
  $('download-ics').addEventListener('click', downloadICS);
  $('copy-link').addEventListener('click', copyLink);
  window.addEventListener('hashchange', load);
  load();
}

document.addEventListener('DOMContentLoaded', init);
