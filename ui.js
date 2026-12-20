function renderPirthdays(pirthdays) {
  const container = document.getElementById('pirthday-list');
  container.innerHTML = '';

  for (const p of pirthdays) {
    const card = document.createElement('div');
    card.className = `pirthday-card ${p.isPast ? 'past' : 'future'} ${p.kind !== 'multiple' ? 'special' : ''}`;

    card.innerHTML = `
      <div class="pirthday-info">
        <div class="pirthday-label">
          <span class="pi-value">${p.label}</span> years old
        </div>
        <div class="pirthday-date">${formatDate(p.date)}</div>
        <div class="pirthday-years">≈ ${p.yearsValue} years</div>
      </div>
      <div class="pirthday-status ${p.isPast ? 'past' : 'future'}">
        ${getRelativeTime(p.date)}
      </div>
    `;

    container.appendChild(card);
  }

  document.getElementById('results').classList.remove('hidden');
}

let activeConstant = CONSTANTS.pi;
let birthday = null;

function applyBranding(c) {
  document.title = `${c.name} Calculator`;
  document.querySelector('h1').textContent = `${c.name} Calculator`;
  document.querySelector('.tagline').textContent =
    `Celebrate your birthday in multiples of ${c.symbol}`;
  document.querySelector('.results h2').textContent = `Your ${c.name}s`;
  document.getElementById('constant-approx').textContent = `${c.symbol} ≈ ${c.approx}`;
}

function milestonesFor(past) {
  return calculateMilestones({
    people: [{ name: '', date: birthday }], constants: [activeConstant.key], kinds: DEFAULT_KINDS, past,
  });
}

function recompute() {
  if (!birthday) return;
  renderPirthdays(milestonesFor(true));
}

function setConstant(key) {
  activeConstant = CONSTANTS[key];
  document.querySelectorAll('.constant-option').forEach((b) => {
    const on = b.dataset.constant === key;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  applyBranding(activeConstant);
  recompute();
}

function init() {
  const birthdayInput = document.getElementById('birthday');
  const calculateBtn = document.getElementById('calculate');

  birthdayInput.max = new Date().toISOString().split('T')[0];
  const minDate = new Date();
  minDate.setFullYear(minDate.getFullYear() - 150);
  birthdayInput.min = minDate.toISOString().split('T')[0];

  document.querySelectorAll('.constant-option').forEach((b) => {
    b.addEventListener('click', () => setConstant(b.dataset.constant));
  });

  calculateBtn.addEventListener('click', () => {
    if (!birthdayInput.value) {
      birthdayInput.focus();
      return;
    }
    birthday = birthdayInput.value;
    recompute();
  });

  birthdayInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') calculateBtn.click();
  });

  document.getElementById('download-ics').addEventListener('click', () => {
    if (!birthday) return;
    const ics = buildICS(milestonesFor(false), [{ name: '', date: birthday }]);
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeConstant.term}s.ics`;
    a.click();
    URL.revokeObjectURL(url);
  });

  applyBranding(activeConstant);
}

document.addEventListener('DOMContentLoaded', init);
