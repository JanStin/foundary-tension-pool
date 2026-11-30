export type PoolMode = "check" | "accumulate";
export interface PoolState {
  active: boolean;
  count: number;
  maximum: number;
  mode: PoolMode;
}

function positive(value: number): void {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error("Ожидается положительное целое число.");
}

function validate(state: PoolState): void {
  positive(state.maximum);
  if (state.mode !== "check" && state.mode !== "accumulate") throw new Error("Неизвестный режим.");
  if (!Number.isSafeInteger(state.count) || state.count < 0 || state.count > state.maximum) {
    throw new Error("Некорректный размер пула.");
  }
  if (!state.active) throw new Error("Пул не активен.");
}

export function startPool(mode: PoolMode, maximum = 6): PoolState {
  const state = { active: true, count: 0, maximum, mode };
  validate(state);
  return state;
}

/** План не бросает кубики и не изменяет исходное состояние. */
export function planAddition(state: PoolState, amount: number) {
  validate(state);
  positive(amount);
  const added = Math.min(amount, state.maximum - state.count);
  const count = state.count + added;
  return {
    state: { ...state, count },
    added,
    dice: state.mode === "check" || count === state.maximum ? count : 0
  };
}

export function resolveRoll(state: PoolState, results: readonly number[]) {
  validate(state);
  if (state.count === 0 || results.length !== state.count
    || results.some(value => !Number.isInteger(value) || value < 1 || value > 6)) {
    throw new Error("Результаты должны содержать по одному d6 на каждый кубик пула.");
  }
  if (state.mode === "accumulate" && state.count !== state.maximum) {
    throw new Error("Пул накопления ещё не заполнен.");
  }
  const complication = results.includes(1);
  return {
    complication,
    state: { ...state, count: complication || state.mode === "accumulate" ? 0 : state.count }
  };
}

export function resetPool(state: PoolState): PoolState {
  validate(state);
  return { ...state, count: 0 };
}

export function finishPool(state: PoolState): PoolState {
  return { ...resetPool(state), active: false };
}
