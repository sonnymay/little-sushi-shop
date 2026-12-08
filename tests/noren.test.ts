import { expect, it } from 'vitest';
import { NOREN_COST, Simulation } from '../src/simulation';
import { entrance } from '../src/navigation';

it('charges once and leaves an unaffordable curtain in the shop', () => {
  const sim = new Simulation();
  sim.coins = NOREN_COST - 1;
  expect(sim.buyNoren()).toBe(false);
  expect(sim.coins).toBe(NOREN_COST - 1);
  sim.coins++;
  expect(sim.buyNoren()).toBe(true);
  expect(sim.coins).toBe(0);
  sim.coins = NOREN_COST;
  expect(sim.buyNoren()).toBe(false);
  expect(sim.coins).toBe(NOREN_COST);
});

it('parts for admissions, settles, and remains still on pause', () => {
  const sim = new Simulation();
  sim.buyNoren();
  sim.tick();
  expect(sim.curtainOpening).toBeGreaterThan(0);
  sim.advance(0.15);
  sim.paused = true;
  const before = [sim.visualTick, sim.curtainOpening, sim.previousCurtainOpening];
  sim.advance(0.5);
  expect([sim.visualTick, sim.curtainOpening, sim.previousCurtainOpening]).toEqual(before);
  sim.paused = false;
  for (let i = 0; i < 50; i++) sim.tick();
  expect(sim.curtainOpening).toBe(0);
});

it('responds to departures while the admission queue is empty', () => {
  const sim = new Simulation();
  sim.tick();
  sim.buyNoren();
  const guest = sim.customers[0];
  guest.state = 'leaving';
  guest.position = { x: entrance.x, y: entrance.y - 1 };
  const before = sim.curtainOpening;
  sim.tick();
  expect(sim.arrivals).toHaveLength(0);
  expect(sim.curtainOpening).toBeGreaterThan(before);
});
