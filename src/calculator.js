// Чистая логика расчёта калорий: без DOM, чтобы её можно было тестировать.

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

// Граммы белка и жира на кг веса; углеводы — остаток калорий.
const MACRO_RULES = {
  lose: { proteinPerKg: 2.0, fatPerKg: 0.8 },
  maintain: { proteinPerKg: 1.6, fatPerKg: 1.0 },
  gain: { proteinPerKg: 1.8, fatPerKg: 1.0 },
};

const KCAL_PER_GRAM = { protein: 4, fat: 9, carbs: 4 };

const LIMITS = {
  age: [14, 100],
  weight: [30, 300],
  height: [120, 250],
};

const FIELD_NAMES = { age: 'Возраст', weight: 'Вес', height: 'Рост' };

export function validate({ sex, age, weight, height, activity, goal }) {
  const errors = {};
  if (sex !== 'male' && sex !== 'female') errors.sex = 'Укажите пол';

  for (const [key, value] of Object.entries({ age, weight, height })) {
    const [min, max] = LIMITS[key];
    if (!Number.isFinite(value)) {
      errors[key] = `${FIELD_NAMES[key]}: введите число`;
    } else if (value < min || value > max) {
      errors[key] = `${FIELD_NAMES[key]}: допустимо от ${min} до ${max}`;
    }
  }

  if (!(activity in ACTIVITY_LEVELS)) errors.activity = 'Выберите уровень активности';
  if (!(goal in GOALS)) errors.goal = 'Выберите цель';
  return errors;
}

// Базовый обмен веществ по формуле Миффлина — Сан Жеора.
export function calculateBmr({ sex, age, weight, height }) {
  const base = 10 * weight + 6.25 * height - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function calculateMacros(calories, weight, goal) {
  const rule = MACRO_RULES[goal];
  let protein = Math.round(rule.proteinPerKg * weight);
  let fat = Math.round(rule.fatPerKg * weight);

  // Если белок и жир «съедают» почти все калории (большой вес при дефиците),
  // ограничиваем их долю, чтобы на углеводы осталось не меньше 20 %.
  const maxProteinFatKcal = calories * 0.8;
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

  const heightM = input.height / 100;
  const bmi = input.weight / (heightM * heightM);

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

// Безопасный максимальный темп изменения веса, кг в неделю.
const MAX_WEEKLY_RATE = { lose: 1, gain: 0.5 };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function validateGoalTimeline({ currentWeight, targetWeight, weeklyRate, height }) {
  const errors = {};
  const [minWeight, maxWeight] = LIMITS.weight;
  const labels = { currentWeight: 'Текущий вес', targetWeight: 'Целевой вес' };

  for (const [key, value] of Object.entries({ currentWeight, targetWeight })) {
    if (!Number.isFinite(value)) {
      errors[key] = `${labels[key]}: введите число`;
    } else if (value < minWeight || value > maxWeight) {
      errors[key] = `${labels[key]}: допустимо от ${minWeight} до ${maxWeight}`;
    }
  }

  if (height !== undefined) {
    const [min, max] = LIMITS.height;
    if (!Number.isFinite(height) || height < min || height > max) {
      errors.height = `${FIELD_NAMES.height}: допустимо от ${min} до ${max}`;
    }
  }

  const weightsValid = !errors.currentWeight && !errors.targetWeight;
  const direction = weightsValid ? goalDirection(currentWeight, targetWeight) : null;
  // Если цель уже достигнута, темп ни на что не влияет.
  if (direction === 'reached') return errors;

  if (!Number.isFinite(weeklyRate) || weeklyRate <= 0) {
    errors.weeklyRate = 'Темп: введите положительное число';
  } else if (direction && weeklyRate > MAX_WEEKLY_RATE[direction]) {
    errors.weeklyRate = `Темп: не больше ${MAX_WEEKLY_RATE[direction].toLocaleString('ru-RU')} кг в неделю`;
  }
  return errors;
}

// Разница округляется до 0,1 кг, чтобы убрать артефакты плавающей точки (80.3 − 75.1).
function roundedWeightDiff(currentWeight, targetWeight) {
  return Math.round(Math.abs(targetWeight - currentWeight) * 10) / 10;
}

function goalDirection(currentWeight, targetWeight) {
  if (roundedWeightDiff(currentWeight, targetWeight) === 0) return 'reached';
  return targetWeight < currentWeight ? 'lose' : 'gain';
}

export function calculateGoalTimeline(input) {
  const errors = validateGoalTimeline(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const { currentWeight, targetWeight, weeklyRate, height, startDate } = input;
  const direction = goalDirection(currentWeight, targetWeight);
  const weightDiff = roundedWeightDiff(currentWeight, targetWeight);
  // Деление тоже может дать 3.0000000000000004 (0.9 / 0.3), поэтому сначала
  // отбрасываем погрешность и только потом округляем неполную неделю вверх.
  const weeks = direction === 'reached'
    ? 0
    : Math.ceil(Math.round((weightDiff / weeklyRate) * 1e6) / 1e6);

  const result = { ok: true, direction, weightDiff, weeks, lowTargetBmi: false };

  if (height !== undefined) {
    const heightM = height / 100;
    result.lowTargetBmi = targetWeight / (heightM * heightM) < 18.5;
  }

  if (startDate !== undefined) {
    result.targetDate = new Date(startDate.getTime() + weeks * 7 * MS_PER_DAY);
  }

  return result;
}

export function bmiCategory(bmi) {
  if (bmi < 18.5) return 'Недостаточный вес';
  if (bmi < 25) return 'Норма';
  if (bmi < 30) return 'Избыточный вес';
  return 'Ожирение';
}
