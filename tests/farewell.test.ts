import { expect, it } from 'vitest';
import { CHAIR_TUCK_TICKS, GOODBYE_BOW_TICKS, STAND_TICKS, Simulation } from '../src/simulation';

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

it('tucks the chair before bowing and leaves it tucked through cleanup until the next diner sits', () => {
  const sim = new Simulation();
  for (let i = 0; i < 500 && !sim.customers.some(c => c.farewellBow); i++) sim.tick();
  const regular = sim.customers.find(c => c.farewellBow)!;
  const seat = sim.seats[regular.seat];
  expect(seat.chairSlide).toBeUndefined();
  for (let i = 0; i < STAND_TICKS; i++) sim.tick();
  const start = sim.ticks;
  expect(seat.chairSlide).toEqual({ start, tucked: true });
  sim.paused = true;
  sim.advance(0.5);
  expect(sim.visualTick).toBe(start);
  sim.paused = false;
  for (let i = 0; i < CHAIR_TUCK_TICKS; i++) {
    expect(sim.events.some(event => event.includes('bows to Hana'))).toBe(false);
    expect(seat.owner).toBe(regular.id);
    sim.tick();
  }
  expect(sim.events[0]).toContain('bows to Hana');
  let sawDirty = false;
  for (let i = 0; i < 900; i++) {
    sim.tick();
    sawDirty ||= seat.dirty;
    if (seat.chairSlide?.tucked === false) {
      expect(sawDirty).toBe(true);
      expect(sim.customers.find(c => c.id === seat.owner)).toMatchObject({ state: 'waiting', timer: 0 });
      return;
    }
    expect(seat.chairSlide?.start).toBe(start);
  }
  throw new Error('The next guest never pulled out the tucked chair');
});
