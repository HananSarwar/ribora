import type { Place } from "./cell";

/** The pictures show the cell from this far left to this far right, in degrees. */
export const MOST_TURN = 35;

// The pictures have a little room around the cell.
const PICTURE_EDGE = 1.08;

export function limitTurn(angle: number): number {
  return Math.max(-MOST_TURN, Math.min(MOST_TURN, angle));
}

/** The two pictures around an angle, and how much of the second one shows. */
export function picturesAt(angle: number, count: number): { first: number; second: number; mix: number } {
  const place = ((limitTurn(angle) / MOST_TURN + 1) / 2) * (count - 1);
  const first = Math.min(count - 1, Math.floor(place));
  return { first, second: Math.min(count - 1, first + 1), mix: place - first };
}

/** Where a part of the turned cell lies in the picture, as shares of its width and height. */
export function spotAt([x, y, z]: Place, angle: number): { left: number; top: number } {
  const radians = (angle * Math.PI) / 180;
  const turnedX = Math.cos(radians) * x - Math.sin(radians) * z;
  return {
    left: (turnedX / PICTURE_EDGE + 1) / 2,
    top: (1 - y / PICTURE_EDGE) / 2,
  };
}

/** The angle that brings a part closer to the middle. */
export function angleTo([x]: Place): number {
  return Math.max(-30, Math.min(30, x * 38));
}

/** Loading order: the front view first, then the ones next to it. */
export function fromTheMiddle(count: number): number[] {
  const middle = (count - 1) / 2;
  return Array.from({ length: count }, (_, i) => i).toSorted(
    (a, b) => Math.abs(a - middle) - Math.abs(b - middle),
  );
}
