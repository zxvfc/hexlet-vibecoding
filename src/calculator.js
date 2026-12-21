export const ACTIVITY_LEVELS = {
  sedentary: { factor: 1.2, label: 'Минимальная (сидячая работа, без спорта)' },
  light: { factor: 1.375, label: 'Лёгкая (тренировки 1–3 раза в неделю)' },
  moderate: { factor: 1.55, label: 'Средняя (тренировки 3–5 раз в неделю)' },
  high: { factor: 1.725, label: 'Высокая (тренировки 6–7 раз в неделю)' },
  extreme: { factor: 1.9, label: 'Очень высокая (физическая работа + спорт)' },
};

export const GOALS = {
  lose: { modifier: -0.2, label: 'Похудение' },
  maintain: { modifier: 0, label: 'Поддержание веса' },
  gain: { modifier: 0.15, label: 'Набор массы' },
};

const MACRO_RULES = {
  lose: { proteinPerKg: 2.0, fatPerKg: 0.8 },
  maintain: { proteinPerKg: 1.6, fatPerKg: 1.0 },
  gain: { proteinPerKg: 1.8, fatPerKg: 1.0 },
};

const KCAL_PER_GRAM = { protein: 4, fat: 9, carbs: 4 };

const MIN_CARBS_KCAL_SHARE = 0.2;

const LIMITS = {
  age: [14, 100],
  weight: [30, 300],
  height: [120, 250],
};

const UNDERWEIGHT_BMI = 18.5;

const FIELD_NAMES = { age: 'Возраст', weight: 'Вес', height: 'Рост' };

function rangeError(value, [min, max], label) {
  if (!Number.isFinite(value)) return `${label}: введите число`;
  if (value < min || value > max) return `${label}: допустимо от ${min} до ${max}`;
  return null;
}

export function validate({ sex, age, weight, height, activity, goal }) {
  const errors = {};
  if (sex !== 'male' && sex !== 'female') errors.sex = 'Укажите пол';

  for (const [key, value] of Object.entries({ age, weight, height })) {
    const error = rangeError(value, LIMITS[key], FIELD_NAMES[key]);
    if (error) errors[key] = error;
  }

  if (!(activity in ACTIVITY_LEVELS)) errors.activity = 'Выберите уровень активности';
  if (!(goal in GOALS)) errors.goal = 'Выберите цель';
  return errors;
}

export function calculateBmr({ sex, age, weight, height }) {
  const base = 10 * weight + 6.25 * height - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function calculateMacros(calories, weight, goal) {
  const rule = MACRO_RULES[goal];
  let protein = Math.round(rule.proteinPerKg * weight);
  let fat = Math.round(rule.fatPerKg * weight);

  const maxProteinFatKcal = calories * (1 - MIN_CARBS_KCAL_SHARE);
  const proteinFatKcal = protein * KCAL_PER_GRAM.protein + fat * KCAL_PER_GRAM.fat;
  if (proteinFatKcal > maxProteinFatKcal) {
    const scale = maxProteinFatKcal / proteinFatKcal;
    protein = Math.round(protein * scale);
    fat = Math.round(fat * scale);
  }

  const remaining = calories - protein * KCAL_PER_GRAM.protein - fat * KCAL_PER_GRAM.fat;
  const carbs = Math.max(0, Math.round(remaining / KCAL_PER_GRAM.carbs));
  return { protein, fat, carbs };
}

export function calculate(input) {
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const bmr = calculateBmr(input);
  const tdee = bmr * ACTIVITY_LEVELS[input.activity].factor;
  const minCalories = input.sex === 'male' ? 1500 : 1200;
  const rawTarget = tdee * (1 + GOALS[input.goal].modifier);
  const calories = Math.round(Math.max(minCalories, rawTarget));

  const bmi = bmiOf(input.weight, input.height);

  return {
    ok: true,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calories,
    limitedByMinimum: rawTarget < minCalories,
    macros: calculateMacros(calories, input.weight, input.goal),
    bmi: Math.round(bmi * 10) / 10,
    bmiCategory: bmiCategory(bmi),
  };
}

const SAFE_MAX_WEEKLY_RATE_KG = { lose: 1, gain: 0.5 };

const WEIGHT_FRACTION_DIGITS = 1;
const WEEKS_FRACTION_DIGITS = 6;
const DAYS_PER_WEEK = 7;

const GOAL_FOR_DIRECTION = { lose: 'lose', gain: 'gain', reached: 'maintain' };

const GOAL_MISMATCH_MESSAGES = {
  lose: 'Целевой вес: при цели «Похудеть» он должен быть меньше текущего',
  gain: 'Целевой вес: при цели «Набрать» он должен быть больше текущего',
  maintain: 'Целевой вес: при цели «Поддерживать» он должен совпадать с текущим',
};

const TIMELINE_FIELD_NAMES = { currentWeight: 'Текущий вес', targetWeight: 'Целевой вес' };

function validateGoalTimeline({ currentWeight, targetWeight, weeklyRate, height, goal }) {
  const errors = {};

  for (const [key, value] of Object.entries({ currentWeight, targetWeight })) {
    const error = rangeError(value, LIMITS.weight, TIMELINE_FIELD_NAMES[key]);
    if (error) errors[key] = error;
  }

  if (height !== undefined) {
    const error = rangeError(height, LIMITS.height, FIELD_NAMES.height);
    if (error) errors.height = error;
  }

  const weightsValid = !errors.currentWeight && !errors.targetWeight;
  const direction = weightsValid ? goalDirection(currentWeight, targetWeight) : null;

  if (direction && goal !== undefined && GOAL_FOR_DIRECTION[direction] !== goal) {
    errors.targetWeight = GOAL_MISMATCH_MESSAGES[goal];
  }

  const rateIrrelevant = direction === 'reached';
  if (rateIrrelevant) return errors;

  if (!Number.isFinite(weeklyRate) || weeklyRate <= 0) {
    errors.weeklyRate = 'Темп: введите положительное число';
  } else if (direction && weeklyRate > SAFE_MAX_WEEKLY_RATE_KG[direction]) {
    errors.weeklyRate = `Темп: не больше ${SAFE_MAX_WEEKLY_RATE_KG[direction].toLocaleString('ru-RU')} кг в неделю`;
  }
  return errors;
}

function withoutFloatNoise(value, fractionDigits) {
  const scale = 10 ** fractionDigits;
  return Math.round(value * scale) / scale;
}

function weightDiffKg(currentWeight, targetWeight) {
  return withoutFloatNoise(Math.abs(targetWeight - currentWeight), WEIGHT_FRACTION_DIGITS);
}

function goalDirection(currentWeight, targetWeight) {
  if (weightDiffKg(currentWeight, targetWeight) === 0) return 'reached';
  return targetWeight < currentWeight ? 'lose' : 'gain';
}

function weeksToGoal(weightDiff, weeklyRate) {
  return Math.ceil(withoutFloatNoise(weightDiff / weeklyRate, WEEKS_FRACTION_DIGITS));
}

function addWeeks(date, weeks) {
  const result = new Date(date);
  result.setDate(result.getDate() + weeks * DAYS_PER_WEEK);
  return result;
}

export function calculateGoalTimeline(input) {
  const errors = validateGoalTimeline(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const { currentWeight, targetWeight, weeklyRate, height, startDate } = input;
  const direction = goalDirection(currentWeight, targetWeight);
  const weightDiff = weightDiffKg(currentWeight, targetWeight);
  const weeks = direction === 'reached' ? 0 : weeksToGoal(weightDiff, weeklyRate);

  const result = { ok: true, direction, weightDiff, weeks, lowTargetBmi: false };

  if (height !== undefined) {
    result.lowTargetBmi = bmiOf(targetWeight, height) < UNDERWEIGHT_BMI;
  }

  if (startDate !== undefined) {
    result.targetDate = addWeeks(startDate, weeks);
  }

  return result;
}

function bmiOf(weight, height) {
  const heightM = height / 100;
  return weight / (heightM * heightM);
}

export function bmiCategory(bmi) {
  if (bmi < UNDERWEIGHT_BMI) return 'Недостаточный вес';
  if (bmi < 25) return 'Норма';
  if (bmi < 30) return 'Избыточный вес';
  return 'Ожирение';
}
