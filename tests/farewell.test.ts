import { expect, it } from 'vitest';
import { GOODBYE_BOW_TICKS, STAND_TICKS, Simulation } from '../src/simulation';

it('keeps the regular at their paid table through the bow, then releases it for cleaning', () => {
  const sim = new Simulation();
  for (let i = 0; i < 500 && !sim.customers.some(c => c.farewellBow); i++) sim.tick();
  const regular = sim.customers.find(c => c.farewellBow)!;
  expect(regular.personality).toBe('Regular');
  expect(regular.state).toBe('leaving');
  const table = sim.seats[regular.seat], earned = sim.earned;
  for (let i = 1; i < STAND_TICKS + GOODBYE_BOW_TICKS; i++) {
    sim.tick();
    expect(regular.position).toEqual(table.position);
    expect(table.owner).toBe(regular.id);
    expect(table.dirty).toBe(false);
    expect(sim.earned).toBe(earned);
  }
  expect(sim.events.filter(e => e.includes('bows to Hana'))).toHaveLength(1);
  for (let i = 0; i < 30 && table.owner === regular.id; i++) sim.tick();
  expect(regular.farewellBow).toBe(false);
  expect(table.owner).not.toBe(regular.id);
  expect(table.dirty).toBe(true);
});

it('skips the goodbye when a regular leaves without eating', () => {
  const sim = new Simulation();
  for (let i = 0; i < 400; i++) {
    sim.tick();
    const regular = sim.customers.find(c => c.personality === 'Regular' && c.state === 'waiting');
    if (!regular) continue;
    regular.patience = 0;
    sim.tick();
    expect(regular.state).toBe('leaving');
    expect(regular.farewellBow).toBeFalsy();
    return;
  }
  throw new Error('The regular never reached the table');
});
