// Timeline view. Uses the state and helpers in ui.js.

const EDGE_PX = 24; // keeps a marker on today clear of the pinned names

const timeline = {
  zoom: DEFAULT_ZOOM,
  start: null,
  centre: null, // date kept in place across re-renders, null until first shown
  selected: null, // what the viewer picked, null while the next date is shown
  shown: null,
  markers: new Map(),
};

const keyOf = (m) => `${m.person}|${m.constant}|${m.label}`;

function plotLeft() {
  return $('timeline').clientWidth < 480 ? 84 : 132;
}

function rememberCentre() {
  const box = $('timeline');
  if (!timeline.start || !box.clientWidth) return;
  const middle = (plotLeft() + box.clientWidth) / 2;
  const x = box.scrollLeft + middle - plotLeft() - EDGE_PX;
  timeline.centre = timeline.start.getTime() + (x / timeline.zoom) * MS_PER_YEAR;
}

function scrollToDate(date, behavior = 'auto') {
  const box = $('timeline');
  const middle = (box.clientWidth - plotLeft()) / 2;
  box.scrollTo({ left: dateToX(date, timeline.start, timeline.zoom) + EDGE_PX - middle, behavior });
}

function changeZoom(step) {
  const next = ZOOM_STEPS[ZOOM_STEPS.indexOf(timeline.zoom) + step];
  if (!next) return;
  rememberCentre();
  timeline.zoom = next;
  renderTimeline(visible);
}

const measure = document.createElement('canvas').getContext('2d');

function labelWidth(text) {
  measure.font = "15px 'Cambria Math', 'Times New Roman', serif";
  return Math.ceil(measure.measureText(text).width) + 6;
}

function createMarker(m, x, top, room) {
  const button = el('button', `marker${m.isPast ? ' past' : ''}`);
  button.type = 'button';
  button.tabIndex = -1;
  button.style.left = `${x - MARKER_PX / 2}px`;
  button.style.top = `${top}px`;
  button.title = m.label;
  button.setAttribute(
    'aria-label',
    `${labelFor(m.person)}, ${m.label}, ${formatDate(m.date)}, ${getRelativeTime(m.date)}`,
  );
  const icon = el('span', 'marker-icon');
  icon.append(createGlyph(m.constant, m.kind === 'multiple'));
  button.append(icon);
  if (labelWidth(m.label) <= room) button.append(el('span', 'marker-label', m.label));
  button.addEventListener('click', () => pickMilestone(m));
  timeline.markers.set(keyOf(m), button);
  return button;
}

function createLane(person, milestones, width) {
  const lane = el('div', 'lane');
  const plot = el('div', 'lane-plot');
  plot.setAttribute('role', 'group');
  plot.setAttribute('aria-label', labelFor(person));
  plot.style.width = `${width}px`;

  const placed = [];
  let top = 6;
  for (const constant of state.constants) {
    const row = milestones.filter((m) => m.constant === constant);
    const xs = row.map((m) => dateToX(m.date, timeline.start, timeline.zoom) + EDGE_PX);
    const offsets = assignOffsets(xs);
    row.forEach((m, i) => {
      const next = offsets.indexOf(offsets[i], i + 1);
      const room = next === -1 ? Infinity : xs[next] - xs[i] - MARKER_PX;
      placed.push({ m, button: createMarker(m, xs[i], top + offsets[i] * MARKER_PX, room) });
    });
    top += (Math.max(0, ...offsets) + 1) * MARKER_PX + 4;
  }
  plot.style.height = `${top + 2}px`;

  // Tab and arrow order follow the dates, not the constants' rows.
  placed.sort((a, b) => a.m.date - b.m.date);
  const buttons = placed.map((p) => p.button);
  const entry = placed.find((p) => keyOf(p.m) === timeline.selected)
    || placed.find((p) => !p.m.isPast)
    || placed[0];
  if (entry) entry.button.tabIndex = 0;
  plot.append(...buttons);
  if (!buttons.length) plot.append(el('span', 'lane-empty', noDatesText()));
  plot.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    const target = {
      ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: buttons.length - 1,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    if (buttons[target]) focusMarker(buttons[target]);
  });

  lane.append(el('div', 'lane-name', labelFor(person)), plot);
  return lane;
}

function focusMarker(button) {
  for (const other of button.parentElement.children) other.tabIndex = -1;
  button.tabIndex = 0;
  button.focus({ preventScroll: true });
  button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function createAxis(end, width) {
  const axis = el('div', 'axis');
  const plot = el('div', 'axis-plot');
  plot.style.width = `${width}px`;
  const step = [1, 2, 5, 10].find((s) => s * timeline.zoom >= 60);
  const first = Math.ceil(timeline.start.getFullYear() / step) * step;
  for (let year = first; year <= end.getFullYear() + 1; year += step) {
    const x = dateToX(new Date(year, 0, 1), timeline.start, timeline.zoom) + EDGE_PX;
    if (x < 0 || x > width) continue;
    const tick = el('span', 'tick', String(year));
    tick.style.left = `${x}px`;
    plot.append(tick);
  }
  axis.append(el('div', 'lane-name'), plot);
  return axis;
}

function pickMilestone(m) {
  timeline.selected = keyOf(m);
  showMilestone(m);
}

function showMilestone(m) {
  timeline.markers.get(timeline.shown)?.removeAttribute('aria-current');
  timeline.shown = keyOf(m);
  const button = timeline.markers.get(timeline.shown);
  button.setAttribute('aria-current', 'true');
  for (const other of button.parentElement.children) other.tabIndex = -1;
  button.tabIndex = 0;

  const title = el('p', 'detail-title');
  title.append(
    el('span', 'person-name', labelFor(m.person)),
    createGlyph(m.constant, m.kind === 'multiple'),
    el('span', 'pi-value', m.label),
    ` ${CONSTANTS[m.constant].name}`,
  );
  $('detail').replaceChildren(
    title,
    el('p', 'detail-text', `${formatDate(m.date)} · ≈ ${m.yearsValue} years · ${getRelativeTime(m.date)}`),
  );
}

function renderNextUp(upcoming) {
  $('next-up-section').hidden = !upcoming.length;
  $('next-up').replaceChildren(...upcoming.slice(0, 5).map((m) => {
    const button = el('button', 'next-up-item');
    button.type = 'button';
    const what = el('span', 'next-up-what');
    what.append(
      el('span', 'person-name', labelFor(m.person)),
      createGlyph(m.constant, m.kind === 'multiple'),
      el('span', 'pi-value', m.label),
    );
    button.append(what, el('span', 'next-up-when', `${formatDate(m.date)} · ${getRelativeTime(m.date)}`));
    button.addEventListener('click', () => {
      pickMilestone(m);
      scrollToDate(m.date);
      timeline.markers.get(keyOf(m)).focus({ preventScroll: true });
      $('timeline').scrollIntoView({ block: 'nearest' });
    });
    const item = el('li');
    item.append(button);
    return item;
  }));
}

function renderTimeline(milestones) {
  timeline.markers.clear();
  if (!milestones.length) {
    timeline.start = null;
    timeline.centre = null;
    return;
  }

  const today = startOfDay(new Date());
  const people = shownPeople();
  timeline.start = state.past
    ? new Date(Math.min(...people.map((i) => parseBirthday(state.people[i].date))))
    : today;
  const end = new Date(Math.max(today, milestones[milestones.length - 1].date));
  const width = dateToX(end, timeline.start, timeline.zoom) + EDGE_PX + 80;

  const box = $('timeline');
  box.style.setProperty('--names', `${plotLeft()}px`);
  const todayLine = el('div', 'today-line');
  todayLine.style.left = `${plotLeft() + EDGE_PX + dateToX(today, timeline.start, timeline.zoom)}px`;
  const canvas = el('div', 'timeline-canvas');
  canvas.append(
    createAxis(end, width),
    ...people.map((i) => createLane(i, milestones.filter((m) => m.person === i), width)),
    todayLine,
  );
  box.replaceChildren(canvas);

  if (timeline.centre === null) {
    box.scrollLeft = Math.max(0, dateToX(today, timeline.start, timeline.zoom) - EDGE_PX);
  } else {
    scrollToDate(new Date(timeline.centre));
  }

  const level = ZOOM_STEPS.indexOf(timeline.zoom);
  $('zoom-out').disabled = level === 0;
  $('zoom-in').disabled = level === ZOOM_STEPS.length - 1;

  const upcoming = milestones.filter((m) => !m.isPast);
  renderNextUp(upcoming);
  showMilestone(
    milestones.find((m) => keyOf(m) === timeline.selected) || upcoming[0] || milestones[0],
  );
}
