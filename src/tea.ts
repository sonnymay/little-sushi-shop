import type { Customer } from './simulation';
import { smooth } from './walking';

// The first half of the handoff is the guest's cue to straighten for the plate.
export function teaMoment(guest: Customer, fraction: number, handoffProgress = 0) {
  if (guest.personality !== 'Regular' || guest.state !== 'waiting') return;
  const age = guest.timer + fraction - 4;
  const warmth = smooth(age / 6) * (1 - smooth(handoffProgress * 2));
  if (!warmth) return;
  const beat = age % 32;
  const breath = warmth * smooth((beat - 4) / 6) * (1 - smooth((beat - 14) / 10));
  return { age, warmth, breath };
}

export type TeaMoment = NonNullable<ReturnType<typeof teaMoment>>;

// Origin is the rim of the bowl painted in the potter's hands.
export function drawSteam(ctx: CanvasRenderingContext2D, tea: TeaMoment) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const phase = (tea.age / 16 + i / 2) % 1;
    const drift = -tea.breath * 25;
    const sway = Math.sin(phase * Math.PI * 2) * 3;
    const x = -3 + i * 5 + phase * drift;
    const y = -phase * 17;
    ctx.globalAlpha = tea.warmth * Math.sin(phase * Math.PI);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + sway, y - 5, x - 7 + drift / 2, y - 8, x - 3 + drift / 2, y - 16);
    ctx.strokeStyle = '#af967e';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.strokeStyle = '#fff6da';
    ctx.lineWidth = 2.1;
    ctx.stroke();
  }
  ctx.restore();
}
