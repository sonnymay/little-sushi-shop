import type { Order } from './simulation';
import { clamp } from './walking';

// A retry restores the already-stamped slip. Only finishing a dish starts the flutter.
export function pickupTicket(order: Order | undefined, visualTick: number) {
  if (order?.status !== 'preparing' && order?.status !== 'ready') return;
  const ready = order.status === 'ready';
  const phase = order.readyTick === undefined ? 1 : clamp((visualTick - order.readyTick) / 8);
  const flutter = ready && phase < 1 ? (1 - phase) ** 2 * Math.cos(phase * 3 * Math.PI) : 0;
  return { ready, flutter };
}

export function drawPickupRail(ctx: CanvasRenderingContext2D, tickets: ReturnType<typeof pickupTicket>[]) {
  ctx.save();
  ctx.translate(520, 150);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#865f46';
  ctx.fillStyle = '#bc936e';
  ctx.beginPath();
  ctx.roundRect(0, 0, 166, 8, 4);
  ctx.fill();
  ctx.stroke();

  tickets.forEach((ticket, seat) => {
    ctx.save();
    ctx.translate(29 + 54 * seat, 5);
    if (ticket) {
      ctx.save();
      ctx.rotate(-0.035 + 0.12 * ticket.flutter);
      const bottom = ticket.ready ? 49 - 6 * ticket.flutter : 32;
      // Curl the lower edge toward the viewer when the stamp hits.
      ctx.beginPath();
      ctx.moveTo(-25, 1);
      ctx.quadraticCurveTo(-28, bottom / 2, -24, bottom);
      ctx.quadraticCurveTo(0, bottom + 4, 25, bottom - 1);
      ctx.quadraticCurveTo(22, bottom / 2, 25, 1);
      ctx.closePath();
      ctx.fillStyle = '#fff3d6';
      ctx.fill();
      ctx.strokeStyle = '#a68564';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-23, bottom - 3);
      ctx.quadraticCurveTo(0, bottom + 1, 24, bottom - 4);
      ctx.strokeStyle = '#d5b58c';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = 'bold 14px system-ui';
      ctx.fillStyle = '#564438';
      ctx.fillText(`Table ${seat + 1}`, 0, 20);
      if (ticket.ready) {
        ctx.translate(0, 32);
        ctx.rotate(-0.07);
        ctx.strokeStyle = ctx.fillStyle = '#a23730';
        ctx.beginPath();
        ctx.roundRect(-22, -9, 44, 17, 3);
        ctx.stroke();
        ctx.font = 'bold 12px system-ui';
        ctx.fillText('READY', 0, 4);
      }
      ctx.restore();
    }
    // The brass clip stays on the rail when Mochi takes the ticket.
    ctx.beginPath();
    ctx.roundRect(-7, -5, 14, 10, 3);
    ctx.fillStyle = '#dbb67d';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}
