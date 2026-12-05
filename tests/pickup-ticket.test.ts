import { expect, it } from 'vitest';
import { pickupTicket } from '../src/pickup-ticket';
import { Simulation } from '../src/simulation';

function firstOrder() {
  const sim = new Simulation();
  for (let i = 0; i < 100; i++) {
    sim.tick();
    if (sim.chef) return { sim, order: sim.orders[0] };
  }
  throw new Error('Hana never started the first order');
}

it('posts a ticket at prep, stamps it when the food is ready and clears it at pickup', () => {
  const { sim, order } = firstOrder();
  const ticket = () => pickupTicket(order, sim.visualTick);
  expect(ticket()).toEqual({ ready: false, flutter: 0 });
  const prepTicks = sim.chef!.remaining;
  for (let i = 0; i < prepTicks; i++) sim.tick();
  expect(ticket()).toEqual({ ready: true, flutter: 1 });
  expect(sim.events).toContain('Hana stamps the pickup ticket. Table 1, Salmon nigiri!');
  sim.advance(0.05);
  const betweenTicks = ticket();
  expect(betweenTicks!.flutter).toBeLessThan(1);
  sim.paused = true;
  sim.advance(0.5);
  expect(ticket()).toEqual(betweenTicks);
  sim.paused = false;
  for (let i = 0; i < 100 && order.status === 'ready'; i++) sim.tick();
  expect(order.status).toBe('delivering');
  expect(ticket()).toBeUndefined();
});

it('removes a cancelled ticket and uses the actual fallback table on the next order', () => {
  const { sim, order } = firstOrder();
  const guest = sim.customers.find(c => c.id === order.customer)!;
  guest.patience = 0;
  sim.tick();
  expect(pickupTicket(sim.orders.find(o => o.customer === guest.id), sim.visualTick)).toBeUndefined();

  const other = new Simulation();
  other.seats[0].dirty = true;
  for (let i = 0; i < 150; i++) {
    other.tick();
    if (other.events.some(e => e.includes('stamps the pickup ticket'))) break;
  }
  expect(other.events).toContain('Hana stamps the pickup ticket. Table 2, Salmon nigiri!');
});

it('keeps a waiting or requeued ready ticket stamped after its flutter settles', () => {
  expect(pickupTicket({ customer: 4, recipe: 0, status: 'ready', readyTick: 20 }, 400))
    .toEqual({ ready: true, flutter: 0 });
});
