import { expect, it } from "vitest";
import { planAddition, resolveRoll, startPool, finishPool } from "../src/core/pool";

it("ограничивает N и бросает один полный пул", () => {
  const plan = planAddition(startPool("accumulate"), 100);
  expect(plan.dice).toBe(6);
  expect(plan.added).toBe(6);
  expect(resolveRoll(plan.state, [2, 2, 2, 2, 2, 2]).state.count).toBe(0);
});

it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("отклоняет недопустимый максимум %s", maximum => {
  expect(() => startPool("check", maximum)).toThrow();
});

it("поддерживает максимум 1 и безопасное сложение больших N", () => {
  const state = startPool("accumulate", 1);
  expect(planAddition(state, Number.MAX_SAFE_INTEGER)).toMatchObject({ dice: 1, added: 1 });
  const large = { ...startPool("check", Number.MAX_SAFE_INTEGER), count: Number.MAX_SAFE_INTEGER - 1 };
  expect(planAddition(large, Number.MAX_SAFE_INTEGER).state.count).toBe(Number.MAX_SAFE_INTEGER);
});

it("отклоняет неполные результаты, пустой пул и преждевременный бросок накопления", () => {
  expect(() => resolveRoll(startPool("check"), [])).toThrow();
  const state = planAddition(startPool("check"), 2).state;
  for (const results of [[1], [1, 2, 3], [0, 2], [1.5, 2], [NaN, 2]]) {
    expect(() => resolveRoll(state, results)).toThrow();
  }
  expect(() => resolveRoll(planAddition(startPool("accumulate"), 2).state, [2, 2])).toThrow();
});
it("накопление до максимума не требует броска", () => {
  expect(planAddition(startPool("accumulate"), 5).dice).toBe(0);
});
it("проверка сохраняет пул без единиц и сбрасывает при единице", () => {
  const state = planAddition(startPool("check"), 2).state;
  expect(resolveRoll(state, [2, 6]).state.count).toBe(2);
  expect(resolveRoll(state, [1, 6]).state.count).toBe(0);
  expect(state.count).toBe(2);
});
it("полный пул повторно проверяется", () => {
  const state = planAddition(startPool("check"), 6).state;
  expect(planAddition(state, 1)).toMatchObject({ added: 0, dice: 6 });
});
it("отклоняет неверные данные и действия завершённого пула", () => {
  for (const n of [0, -1, 1.5, NaN, Infinity]) {
    expect(() => planAddition(startPool("check"), n)).toThrow();
  }
  expect(() => planAddition(finishPool(startPool("check")), 1)).toThrow();
  expect(() => resolveRoll(planAddition(startPool("check"), 1).state, [7])).toThrow();
});
