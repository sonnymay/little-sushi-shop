import { expect, it } from 'vitest';
import { Simulation, WAVE_TICKS } from '../src/simulation';

it('greets the first admitted guest once, even when admission is delayed', () => {
  const shop = new Simulation();
  for (const seat of shop.seats) seat.dirty = true;
  shop.tick();
  expect(shop.waveUntil).toBe(0);
  shop.seats[0].dirty = false;
  shop.tick();
  const firstWaveEnd = shop.ticks + WAVE_TICKS;
  expect(shop.waveKind).toBe('welcome');
  expect(shop.waveUntil).toBe(firstWaveEnd);
  for (const seat of shop.seats) seat.dirty = false;
  while (shop.ticks < 75) {
    shop.tick();
    if (shop.waveKind === 'welcome') expect(shop.waveUntil).toBeLessThanOrEqual(firstWaveEnd);
  }
  expect(shop.customers.some(c => c.id === 2)).toBe(true);
});

it('freezes the welcome on pause and starts it again in a fresh shop', () => {
  for (const shop of [new Simulation(), new Simulation()]) {
    shop.advance(0.5);
    expect(shop.waveUntil).toBe(1 + WAVE_TICKS);
    expect(shop.visualTick).toBeLessThan(shop.waveUntil);
    shop.paused = true;
    const time = shop.visualTick;
    shop.advance(0.5);
    expect(shop.visualTick).toBe(time);
    shop.paused = false;
    for (let i = 0; i < WAVE_TICKS; i++) shop.tick();
    expect(shop.visualTick).toBeGreaterThan(shop.waveUntil);
    expect(shop.customers[0].state).toBe('walking');
  }
});
