import { expect, it } from 'vitest';
import type { Customer } from '../src/simulation';
import { windowMoment } from '../src/window-seat';

const guest: Customer = { id: 1, seat: 0, state: 'waiting', personality: 'Dreamer',
  timer: 20, position: { x: 3, y: 5 }, patience: 600, recipe: 0 };

it('only the waiting window-seat dreamer follows the leaf', () => {
  expect(windowMoment(guest, 0)?.turn).toBe(1);
  expect(windowMoment(undefined, 0)).toBeUndefined();
  expect(windowMoment({ ...guest, seat: 1 }, 0)).toBeUndefined();
  expect(windowMoment({ ...guest, personality: 'Regular' }, 0)).toBeUndefined();
  expect(windowMoment({ ...guest, state: 'eating' }, 0)).toBeUndefined();
});

it('lets the leaf enter and leave the window, with the gaze easing back before it ends', () => {
  const at = (timer: number, fraction = 0) => windowMoment({ ...guest, timer }, fraction);
  expect(at(5, 0.9)).toBeUndefined();
  expect(at(6)?.turn).toBe(0);
  expect(at(13)?.turn).toBeGreaterThan(0);
  expect(at(20, 0.5)!.y).toBeGreaterThan(at(20)!.y);
  expect(at(41)!.turn).toBeLessThan(0.1);
  expect(at(42)).toBeUndefined();
});
