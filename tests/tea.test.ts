import { expect, it } from 'vitest';
import { Simulation, type Customer, HANDOFF_TICKS } from '../src/simulation';
import { teaMoment } from '../src/tea';

const regular: Customer = { id: 3, seat: 2, position: { x: 11, y: 5 }, state: 'waiting',
  timer: 16, patience: 800, recipe: 2, personality: 'Regular' };

it('waits for the regular to settle and eases each breath in and out', () => {
  const at = (timer: number) => teaMoment({ ...regular, timer }, 0);
  expect(at(4)).toBeUndefined();
  expect(at(6)!.warmth).toBeLessThan(1);
  expect(at(11)!.breath).toBeLessThan(at(16)!.breath);
  expect(at(16)!.breath).toBe(1);
  expect(at(31)!.breath).toBe(0);
  expect(at(48)!.breath).toBe(1);
  expect(teaMoment({ ...regular, personality: 'Foodie' }, 0)).toBeUndefined();
  expect(teaMoment({ ...regular, state: 'leaving' }, 0)).toBeUndefined();
});

it('straightens during the first half of the recipient’s handoff', () => {
  expect(teaMoment(regular, 0, 0.25)!.breath).toBeCloseTo(0.5);
  expect(teaMoment(regular, 0, 0.5)).toBeUndefined();
  expect(teaMoment({ ...regular, state: 'eating' }, 0)).toBeUndefined();
});

it('occurs during ordinary service and freezes between ticks on pause', () => {
  const sim = new Simulation();
  let sawBreath = false, sawHandoff = false;
  for (let i = 0; i < 300; i++) {
    sim.tick();
    const guest = sim.customers.find(c => c.personality === 'Regular');
    if (!guest) continue;
    const handoff = sim.server.task?.target === guest.id && sim.server.phase === 'handoff';
    const progress = handoff ? 1 - sim.server.handoff / HANDOFF_TICKS : 0;
    const sample = () => teaMoment(guest, sim.visualTick - sim.ticks, progress);
    if (sample()?.breath === 1 && !sawBreath) {
      sim.advance(0.04);
      const before = sample();
      sim.paused = true;
      sim.advance(0.5);
      expect(sample()).toEqual(before);
      sim.paused = false;
      sawBreath = true;
    }
    if (handoff && progress === 0.5) {
      expect(sample()).toBeUndefined();
      sawHandoff = true;
    }
  }
  expect(sawBreath && sawHandoff).toBe(true);
});
