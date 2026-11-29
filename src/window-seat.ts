import type { Customer } from './simulation';
import { clamp, smooth } from './walking';

// The waiting timer starts when the guest sits. Keep a short beat for settling
// into the chair before the leaf enters from above the paper window.
export function windowMoment(guest: Customer | undefined, fraction: number) {
  if (guest?.personality !== 'Dreamer' || guest.seat !== 0 || guest.state !== 'waiting') return;
  const t = (guest.timer + fraction - 6) / 36;
  if (t < 0 || t >= 1) return;

  const turn = smooth((t - 0.08) / 0.14) * smooth((1 - t) / 0.2);
  return {
    x: 169 + 35 * Math.sin(t * Math.PI * 2.5 - 0.6),
    y: 74 + 133 * t,
    angle: 0.65 * Math.cos(t * Math.PI * 2.5),
    turn,
    tilt: turn * (0.14 - 0.22 * clamp(t)),
  };
}
