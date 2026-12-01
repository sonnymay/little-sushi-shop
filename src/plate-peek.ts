import type { Customer } from './simulation';
import { smooth } from './walking';

// Watch a neighboring plate for two seconds after Mochi sets it down.
export function platePeek(guest: Customer, guests: readonly Customer[], fraction: number) {
  if (guest.personality !== 'Foodie' || guest.state !== 'waiting') return;
  const neighbor = guests.find(other => other.state === 'eating' && other.timer < 20 &&
    Math.abs(other.seat - guest.seat) === 1);
  if (!neighbor) return;
  const age = neighbor.timer + fraction;
  const settled = smooth((guest.timer + fraction - 4) / 4);
  const turn = settled * smooth(age / 4) * smooth((20 - age) / 6);
  const direction = Math.sign(neighbor.position.x - guest.position.x);
  return { turn, direction, tilt: direction * turn * 0.18, recipe: neighbor.recipe };
}
