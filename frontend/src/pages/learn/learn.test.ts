import { afterEach, expect, test, vi } from "vitest";

import { CELL_PARTS, QUIZ } from "./cell";
import { countRight, LESSON, loadAnswers, saveAnswers } from "./lesson";
import { angleTo, fromTheMiddle, MOST_TURN, picturesAt, spotAt } from "./turning";

function storage(saved: string | null = null) {
  const kept = { saved };
  vi.stubGlobal("localStorage", {
    getItem: () => kept.saved,
    setItem: (_key: string, value: string) => (kept.saved = value),
  });
}

afterEach(() => vi.unstubAllGlobals());

test("answers are kept for the next visit", () => {
  storage();
  expect(loadAnswers()).toEqual([null, null, null, null]);
  saveAnswers([0, 2, null, 1]);
  expect(loadAnswers()).toEqual([0, 2, null, 1]);
  expect(countRight(loadAnswers())).toBe(2);
});

test("strange saved answers do no harm", () => {
  storage('[7, "x", 1]');
  expect(loadAnswers()).toEqual([null, null, 1, null]);
  storage("{broken");
  expect(loadAnswers()).toEqual([null, null, null, null]);
  vi.stubGlobal("localStorage", undefined);
  expect(loadAnswers()).toEqual([null, null, null, null]);
  expect(() => saveAnswers([0])).not.toThrow();
});

test("every question has its right answer", () => {
  expect(LESSON.every(({ answers, right }) => right in answers)).toBe(true);
  expect(QUIZ.every(({ right }) => CELL_PARTS.some(({ id }) => id === right))).toBe(true);
});

test("the pictures around an angle", () => {
  expect(picturesAt(-MOST_TURN, 21)).toEqual({ first: 0, second: 1, mix: 0 });
  expect(picturesAt(0, 21)).toEqual({ first: 10, second: 11, mix: 0 });
  expect(picturesAt(1.75, 21).mix).toBeCloseTo(0.5);
  expect(picturesAt(99, 21)).toEqual({ first: 20, second: 20, mix: 0 });
  expect(fromTheMiddle(5)).toEqual([2, 1, 3, 0, 4]);
});

test("a dot moves with its part", () => {
  expect(spotAt([0, 0, 0], 20)).toEqual({ left: 0.5, top: 0.5 });
  // Something in front moves left while the cell turns.
  expect(spotAt([0, 0, 1], 20).left).toBeLessThan(0.5);
  expect(spotAt([0.5, 0, 0.3], angleTo([0.5, 0, 0.3])).left).toBeLessThan(spotAt([0.5, 0, 0.3], 0).left);
});
