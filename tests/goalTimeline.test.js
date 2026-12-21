import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateGoalTimeline } from '../src/calculator.js';

test('похудение: срок = разница в весе / темп', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.5 });
  assert.equal(res.ok, true);
  assert.equal(res.direction, 'lose');
  assert.equal(res.weightDiff, 10);
  assert.equal(res.weeks, 20);
});

test('набор веса: срок = разница в весе / темп', () => {
  const res = calculateGoalTimeline({ currentWeight: 60, targetWeight: 65, weeklyRate: 0.25 });
  assert.equal(res.ok, true);
  assert.equal(res.direction, 'gain');
  assert.equal(res.weightDiff, 5);
  assert.equal(res.weeks, 20);
});

test('цель достигнута: текущий вес равен целевому', () => {
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 70, weeklyRate: 0.5 });
  assert.equal(res.ok, true);
  assert.equal(res.direction, 'reached');
  assert.equal(res.weightDiff, 0);
  assert.equal(res.weeks, 0);
});

test('неполная неделя округляется вверх', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 77, weeklyRate: 0.7 });
  assert.equal(res.weeks, 5);
});

test('некорректная цель', () => {
  for (const targetWeight of [NaN, undefined, 10, 400]) {
    const res = calculateGoalTimeline({ currentWeight: 80, targetWeight, weeklyRate: 0.5 });
    assert.equal(res.ok, false, `targetWeight = ${targetWeight}`);
    assert.deepEqual(Object.keys(res.errors), ['targetWeight']);
  }
});

test('некорректный темп', () => {
  for (const weeklyRate of [NaN, undefined, 0, -0.5]) {
    const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate });
    assert.equal(res.ok, false, `weeklyRate = ${weeklyRate}`);
    assert.deepEqual(Object.keys(res.errors), ['weeklyRate']);
  }
});

test('темп выше безопасного (больше 1 кг в неделю) — ошибка', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 1.5 });
  assert.equal(res.ok, false);
  assert.deepEqual(Object.keys(res.errors), ['weeklyRate']);
  assert.equal(calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 1 }).ok, true);
});

test('некорректный текущий вес', () => {
  const res = calculateGoalTimeline({ currentWeight: NaN, targetWeight: 70, weeklyRate: 0.5 });
  assert.equal(res.ok, false);
  assert.deepEqual(Object.keys(res.errors), ['currentWeight']);
});

test('при достигнутой цели темп не проверяется', () => {
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 70, weeklyRate: 0 });
  assert.equal(res.ok, true);
  assert.equal(res.weeks, 0);
});

test('при наборе веса темп выше 0.5 кг в неделю — ошибка', () => {
  const res = calculateGoalTimeline({ currentWeight: 60, targetWeight: 65, weeklyRate: 0.75 });
  assert.equal(res.ok, false);
  assert.deepEqual(Object.keys(res.errors), ['weeklyRate']);
  assert.equal(calculateGoalTimeline({ currentWeight: 60, targetWeight: 65, weeklyRate: 0.5 }).ok, true);
});

test('при похудении темп 0.75 кг в неделю допустим', () => {
  assert.equal(calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.75 }).ok, true);
});

test('целевой вес с ИМТ ниже 18.5 даёт предупреждение', () => {
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 55, weeklyRate: 0.5, height: 180 });
  assert.equal(res.ok, true);
  assert.equal(res.lowTargetBmi, true);
});

test('целевой вес с нормальным ИМТ без предупреждения', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.5, height: 180 });
  assert.equal(res.lowTargetBmi, false);
});

test('без роста ИМТ цели не проверяется', () => {
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 55, weeklyRate: 0.5 });
  assert.equal(res.ok, true);
  assert.equal(res.lowTargetBmi, false);
});

test('некорректный рост', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.5, height: 50 });
  assert.equal(res.ok, false);
  assert.deepEqual(Object.keys(res.errors), ['height']);
});

const localDay = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

test('дата достижения цели считается от переданной даты', () => {
  const startDate = new Date(2027, 0, 1);
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.5, startDate });
  assert.equal(res.weeks, 20);
  assert.deepEqual(localDay(res.targetDate), [2027, 5, 21]);
  assert.deepEqual(localDay(startDate), [2027, 1, 1], 'исходная дата не меняется');
});

test('при достигнутой цели дата достижения равна стартовой', () => {
  const startDate = new Date(2027, 0, 1);
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 70, weeklyRate: 0.5, startDate });
  assert.deepEqual(localDay(res.targetDate), [2027, 1, 1]);
});

test('переход на зимнее время не сдвигает дату достижения на день', (t) => {
  const originalTimeZone = process.env.TZ;
  process.env.TZ = 'Europe/Berlin';
  t.after(() => {
    if (originalTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimeZone;
  });
  const halfPastMidnightBeforeFallBack = new Date(2027, 9, 1, 0, 30);
  const res = calculateGoalTimeline({
    currentWeight: 80, targetWeight: 75, weeklyRate: 1, startDate: halfPastMidnightBeforeFallBack,
  });
  assert.equal(res.weeks, 5);
  assert.deepEqual(localDay(res.targetDate), [2027, 11, 5]);
});

test('без стартовой даты дата достижения не возвращается', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.5 });
  assert.equal(res.ok, true);
  assert.equal(res.weeks, 20);
  assert.equal(res.targetDate, undefined);
});

test('дробный вес: разница округляется до 0.1 кг без артефактов', () => {
  const res = calculateGoalTimeline({ currentWeight: 80.3, targetWeight: 75.1, weeklyRate: 0.5 });
  assert.equal(res.weightDiff, 5.2);
  assert.equal(res.weeks, 11);
});

test('дробный вес: погрешность в 80.3 − 75.1 и в делении на 0.4 не добавляет лишнюю неделю', () => {
  assert.equal(calculateGoalTimeline({ currentWeight: 80.3, targetWeight: 75.1, weeklyRate: 0.4 }).weeks, 13);
});

test('дробный вес: погрешность в 70.7 − 70 не добавляет лишнюю неделю', () => {
  assert.equal(calculateGoalTimeline({ currentWeight: 70.7, targetWeight: 70, weeklyRate: 0.7 }).weeks, 1);
});

test('дробный вес: погрешность в 60.1 − 60 не добавляет лишнюю неделю', () => {
  assert.equal(calculateGoalTimeline({ currentWeight: 60, targetWeight: 60.1, weeklyRate: 0.1 }).weeks, 1);
});

test('пустой рост: просим ввести число, как в основной валидации', () => {
  const res = calculateGoalTimeline({ currentWeight: 80, targetWeight: 70, weeklyRate: 0.5, height: NaN });
  assert.equal(res.ok, false);
  assert.equal(res.errors.height, 'Рост: введите число');
});

test('цель «Похудеть» с целевым весом больше текущего — ошибка', () => {
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 75, weeklyRate: 0.5, goal: 'lose' });
  assert.equal(res.ok, false);
  assert.deepEqual(Object.keys(res.errors), ['targetWeight']);
});

test('цель «Набрать» с целевым весом меньше текущего — ошибка', () => {
  const res = calculateGoalTimeline({ currentWeight: 70, targetWeight: 65, weeklyRate: 0.5, goal: 'gain' });
  assert.equal(res.ok, false);
  assert.deepEqual(Object.keys(res.errors), ['targetWeight']);
});

test('цель «Поддерживать» с целевым весом, отличным от текущего, — ошибка', () => {
  for (const targetWeight of [65, 75]) {
    const res = calculateGoalTimeline({ currentWeight: 70, targetWeight, weeklyRate: 0.5, goal: 'maintain' });
    assert.equal(res.ok, false, `targetWeight = ${targetWeight}`);
    assert.deepEqual(Object.keys(res.errors), ['targetWeight']);
  }
});

test('цель совпадает с направлением изменения веса', () => {
  const cases = [
    { goal: 'lose', currentWeight: 80, targetWeight: 70 },
    { goal: 'gain', currentWeight: 60, targetWeight: 65 },
    { goal: 'maintain', currentWeight: 70, targetWeight: 70 },
  ];
  for (const { goal, currentWeight, targetWeight } of cases) {
    const res = calculateGoalTimeline({ currentWeight, targetWeight, weeklyRate: 0.5, goal });
    assert.equal(res.ok, true, `goal = ${goal}`);
  }
});
