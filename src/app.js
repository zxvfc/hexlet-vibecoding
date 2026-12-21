import { ACTIVITY_LEVELS, GOALS, calculate, calculateGoalTimeline } from './calculator.js';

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
    targetWeight: numberOrNaN(data.get('targetWeight')),
    weeklyRate: Number(data.get('weeklyRate')),
  };
}

// Целевой вес необязателен: без него срок не считаем.
function timelineFor(input) {
  if (Number.isNaN(input.targetWeight)) return null;
  return calculateGoalTimeline({
    currentWeight: input.weight,
    targetWeight: input.targetWeight,
    weeklyRate: input.weeklyRate,
    height: input.height,
    startDate: new Date(),
  });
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

function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function timelineText({ direction, weightDiff, weeks, targetDate }) {
  if (direction === 'reached') return 'Вы уже весите столько, сколько хотели. Цель достигнута!';
  const verb = direction === 'lose' ? 'Сбросить' : 'Набрать';
  const date = targetDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${verb} ${fmt(weightDiff)} кг получится примерно за ${weeks} ${plural(weeks, 'неделю', 'недели', 'недель')} — к ${date}`;
}

function renderTimeline(timeline) {
  const block = result.querySelector('[data-timeline]');
  block.hidden = timeline === null;
  if (timeline === null) return;
  block.querySelector('[data-timeline-text]').textContent = timelineText(timeline);
  block.querySelector('[data-low-bmi]').hidden = !timeline.lowTargetBmi;
}

function render(res, goal, timeline) {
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
  renderTimeline(timeline);
  result.hidden = false;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = readForm();
  const res = calculate(input);
  const timeline = timelineFor(input);
  if (!res.ok || timeline?.ok === false) {
    // Ошибки основного расчёта важнее: текущий вес и рост проверяются там.
    showErrors({ ...timeline?.errors, ...res.errors });
    result.hidden = true;
    return;
  }
  showErrors({});
  render(res, input.goal, timeline);
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

form.addEventListener('reset', () => {
  showErrors({});
  result.hidden = true;
});
