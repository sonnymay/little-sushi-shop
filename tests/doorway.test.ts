import { expect, it } from 'vitest';
import { Simulation } from '../src/simulation';
import { doorwayNod } from '../src/walking';

it('curves each nod smoothly from neutral to a dip and back', () => {
  const sample = (age: number) => doorwayNod(20, 20 + age);
  expect([sample(-1), sample(0), sample(3), sample(4), sample(9), sample(10)]).toEqual([0, 0, 1, 1, 0, 0]);
  expect(sample(1.5)).toBeCloseTo(0.5);
  expect(sample(6.5)).toBeCloseTo(0.5);
  expect(doorwayNod(undefined, 5)).toBe(0);
});

it('pairs a real arrival with a departing guest, then lets both continue', () => {
  const sim = new Simulation();
  sim.tick();
  expect(sim.customers[0].doorGreeting).toBeUndefined();
  for (let i = 0; i < 1200; i++) {
    sim.tick();
    const outgoing = sim.customers.find(c => c.doorGreeting?.reply === false);
    if (!outgoing) continue;
    const incoming = sim.customers.find(c => c.doorGreeting?.reply);
    expect(outgoing.state).toBe('leaving');
    expect(incoming?.state).toBe('walking');
    expect(incoming!.doorGreeting!.tick).toBe(outgoing.doorGreeting!.tick + 4);
    expect(Math.abs(outgoing.position.x - incoming!.position.x) + Math.abs(outgoing.position.y - incoming!.position.y)).toBeLessThanOrEqual(2);
    sim.advance(0.15);
    const at = () => doorwayNod(outgoing.doorGreeting!.tick, sim.visualTick);
    const before = at();
    sim.paused = true;
    sim.advance(0.5);
    expect(at()).toBe(before);
    sim.paused = false;
    const start = incoming!.doorGreeting!.tick;
    for (let j = 0; j < 50; j++) sim.tick();
    expect(sim.customers).not.toContain(outgoing);
    expect(incoming!.state).toBe('waiting');
    expect(incoming!.doorGreeting!.tick).toBe(start);
    return;
  }
  throw new Error('No doorway greeting during service');
});
