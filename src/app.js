import { ACTIVITY_LEVELS, GOALS, calculate } from './calculator.js';

const form = document.querySelector('#calc-form');
const result = document.querySelector('#result');
const activitySelect = form.elements.activity;

for (const [value, { label }] of Object.entries(ACTIVITY_LEVELS)) {
  activitySelect.add(new Option(label, value, false, value === 'light'));
}

const numberOrNaN = (value) => (value.trim() === '' ? NaN : Number(value.replace(',', '.')));

function readForm() {
  const data = new FormData(form);
  return {
    sex: data.get('sex'),
    age: numberOrNaN(data.get('age')),
    weight: numberOrNaN(data.get('weight')),
    height: numberOrNaN(data.get('height')),
    activity: data.get('activity'),
    goal: data.get('goal'),
  };
}

function showErrors(errors) {
  for (const el of form.querySelectorAll('[data-error-for]')) {
    const message = errors[el.dataset.errorFor] ?? '';
    el.textContent = message;
    const input = form.elements[el.dataset.errorFor];
    if (input && 'setAttribute' in input) {
      input.toggleAttribute('aria-invalid', message !== '');
    }
  }
}

const fmt = (n) => n.toLocaleString('ru-RU');

function render(res, goal) {
  const { protein, fat, carbs } = res.macros;
  const total = protein * 4 + fat * 9 + carbs * 4 || 1;
  const pct = (kcal) => Math.round((kcal / total) * 100);

  result.querySelector('[data-calories]').textContent = fmt(res.calories);
  result.querySelector('[data-goal]').textContent = GOALS[goal].label;
  result.querySelector('[data-bmr]').textContent = `${fmt(res.bmr)} ккал`;
  result.querySelector('[data-tdee]').textContent = `${fmt(res.tdee)} ккал`;
  result.querySelector('[data-bmi]').textContent = `${res.bmi.toLocaleString('ru-RU')} — ${res.bmiCategory}`;
  result.querySelector('[data-protein]').textContent = `${protein} г`;
  result.querySelector('[data-fat]').textContent = `${fat} г`;
  result.querySelector('[data-carbs]').textContent = `${carbs} г`;

  const bar = result.querySelector('.macro-bar');
  bar.style.setProperty('--p', `${pct(protein * 4)}%`);
  bar.style.setProperty('--f', `${pct(fat * 9)}%`);
  bar.style.setProperty('--c', `${pct(carbs * 4)}%`);

  result.querySelector('[data-note]').hidden = !res.limitedByMinimum;
  result.hidden = false;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = readForm();
  const res = calculate(input);
  if (!res.ok) {
    showErrors(res.errors);
    result.hidden = true;
    return;
  }
  showErrors({});
  render(res, input.goal);
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

form.addEventListener('reset', () => {
  showErrors({});
  result.hidden = true;
});
