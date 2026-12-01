import { expect, it } from 'vitest';
import { platePeek } from '../src/plate-peek';
import { Simulation, type Customer } from '../src/simulation';

const foodie: Customer = { id: 2, seat: 1, personality: 'Foodie', state: 'waiting',
  position: { x: 7, y: 5 }, timer: 14, patience: 600, recipe: 1 };
const diner: Customer = { ...foodie, id: 1, seat: 0, position: { x: 3, y: 5 }, state: 'eating', recipe: 0 };

it('looks toward the actual plate and eases back into the seat', () => {
  const peek = (timer: number, fraction = 0) => platePeek(foodie, [{ ...diner, timer }], fraction);
  expect(peek(0)?.turn).toBe(0);
  expect(peek(1, 0.5)!.turn).toBeGreaterThan(peek(1)!.turn);
  expect(peek(8)).toMatchObject({ direction: -1, turn: 1, recipe: 0 });
  expect(peek(19)!.turn).toBeLessThan(0.1);
  expect(peek(20)).toBeUndefined();
  expect(platePeek(foodie, [{ ...diner, seat: 2, position: { x: 11, y: 5 } }], 0)?.direction).toBe(1);
});

it('requires a seated waiting foodie and a freshly served adjacent diner', () => {
  expect(platePeek({ ...foodie, timer: 2 }, [diner], 0)?.turn).toBe(0);
  for (const state of ['walking', 'eating', 'leaving'] as const)
    expect(platePeek({ ...foodie, state }, [diner], 0)).toBeUndefined();
  expect(platePeek({ ...foodie, personality: 'Regular' }, [diner], 0)).toBeUndefined();
  expect(platePeek({ ...foodie, seat: 2 }, [diner], 0)).toBeUndefined();
  expect(platePeek(foodie, [{ ...diner, state: 'waiting' }], 0)).toBeUndefined();
});

it('happens naturally during the first service', () => {
  const sim = new Simulation();
  for (let tick = 0; tick < 150; tick++) {
    sim.tick();
    const observer = sim.customers.find(c => platePeek(c, sim.customers, 0)?.turn === 1);
    if (observer) {
      expect(observer.seat).toBe(1);
      expect(platePeek(observer, sim.customers, 0)?.recipe).toBe(0);
      return;
    }
  }
  throw new Error('No foodie noticed the first plate');
});
