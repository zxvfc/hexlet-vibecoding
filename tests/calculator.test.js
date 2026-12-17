import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate, calculateBmr, calculateMacros, validate } from '../src/calculator.js';

const base = { sex: 'male', age: 30, weight: 80, height: 180, activity: 'moderate', goal: 'maintain' };

test('BMR по формуле Миффлина — Сан Жеора', () => {
  assert.equal(calculateBmr(base), 1780);
  assert.equal(calculateBmr({ ...base, sex: 'female' }), 1614);
});

test('норма на поддержание = BMR × коэффициент активности', () => {
  const res = calculate(base);
  assert.equal(res.ok, true);
  assert.equal(res.tdee, 2759);
  assert.equal(res.calories, 2759);
  assert.equal(res.bmi, 24.7);
  assert.equal(res.bmiCategory, 'Норма');
});

test('цель меняет калорийность', () => {
  assert.equal(calculate({ ...base, goal: 'lose' }).calories, Math.round(2759 * 0.8));
  assert.equal(calculate({ ...base, goal: 'gain' }).calories, Math.round(2759 * 1.15));
});

test('калорийность не опускается ниже безопасного минимума', () => {
  const res = calculate({ sex: 'female', age: 80, weight: 40, height: 140, activity: 'sedentary', goal: 'lose' });
  assert.equal(res.calories, 1200);
  assert.equal(res.limitedByMinimum, true);
});

test('БЖУ сходятся с калорийностью', () => {
  const { protein, fat, carbs } = calculateMacros(2759, 80, 'maintain');
  assert.equal(protein, 128);
  assert.equal(fat, 80);
  assert.ok(Math.abs(protein * 4 + fat * 9 + carbs * 4 - 2759) <= 4);
});

test('при большом весе и дефиците на углеводы остаётся не меньше 20 %', () => {
  const { carbs } = calculateMacros(1500, 200, 'lose');
  assert.ok(carbs * 4 >= 1500 * 0.2 - 4);
});

test('валидация ловит пустые и неправильные значения', () => {
  const errors = validate({ ...base, age: NaN, weight: 10, height: 400, activity: 'x', goal: '', sex: null });
  assert.deepEqual(Object.keys(errors).sort(), ['activity', 'age', 'goal', 'height', 'sex', 'weight']);
  assert.equal(calculate({ ...base, age: NaN }).ok, false);
  assert.deepEqual(validate(base), {});
});
