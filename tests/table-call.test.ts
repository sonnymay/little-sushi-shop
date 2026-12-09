import { expect, it } from 'vitest';
import { Simulation, TABLE_CALL_TICKS } from '../src/simulation';

it('calls the next guest to the seat Mochi just polished, then lets the call expire', () => {
  const shop = new Simulation();
  while (shop.ticks < 198) shop.tick();
  const first = shop.arrivals[0].id;
  expect(shop.seats[0].dirty).toBe(true);
  shop.tick();
  expect(shop.seats[0].dirty).toBe(false);
  expect(shop.tableCall).toBeNull();
  shop.tick();
  expect(shop.tableCall).toEqual({ guest: first, seat: 0, tick: shop.ticks });
  expect(shop.seats[0].owner).toBe(first);
  expect(shop.customers.find(c => c.id === first)?.state).toBe('walking');
  expect(shop.events[0]).toContain('Table 1, this way!');

  for (let i = 1; i < TABLE_CALL_TICKS; i++) shop.tick();
  shop.paused = true;
  shop.advance(0.5);
  expect(shop.tableCall?.guest).toBe(first);
  shop.paused = false;
  shop.tick();
  expect(shop.tableCall).toBeNull();
});

it('admits a walk-in silently even if Mochi polished the table on the previous tick', () => {
  const shop = new Simulation();
  shop.seats[0].cleanedAt = 0;
  shop.tick();
  expect(shop.seats[0].owner).toBe(1);
  expect(shop.tableCall).toBeNull();
});

it('keeps the first guest’s seat preference when a different table has just been cleaned', () => {
  const shop = new Simulation();
  shop.ticks = 10;
  shop.seats[0].cleanedAt = shop.ticks;
  shop.arrivals.push({ id: 2, joinedAt: 3 }, { id: 3, joinedAt: 4 });
  shop.tick();
  expect(shop.seats[1].owner).toBe(2);
  expect(shop.arrivals.map(guest => guest.id)).toEqual([3]);
  expect(shop.tableCall).toBeNull();
});
