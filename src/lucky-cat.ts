import { REGULAR_TIP } from './simulation';

// All coordinates are relative to the base of the counter figurine.
export function drawLuckyCat(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#725443';
  const cream = '#fff2d9';
  function oval(cx: number, cy: number, rx: number, ry: number, color: string, outline = false) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) ctx.stroke();
  }
  oval(0, 0, 20, 4, '#aa785b');
  oval(0, -12, 15, 14, cream, true);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(4, -32);
    ctx.quadraticCurveTo(15, -47, 15, -38);
    ctx.lineTo(15, -26);
    ctx.fillStyle = '#ddab79';
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  oval(0, -27, 16, 12, cream, true);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 6, -26, 2.5, Math.PI, 2 * Math.PI);
    ctx.stroke();
    oval(side * 10, -23, 2.5, 1.5, '#eab5a1');
  }
  oval(0, -24, 1.7, 1.2, '#aa715d');
  oval(0, -15, 10, 2, '#c15e4b');
  oval(0, -11, 3.2, 3.5, '#e5b455', true);
  const tipping = age >= 0 && age < 20;
  ctx.save();
  ctx.translate(12, -10);
  ctx.rotate(tipping ? 0.22 + 0.48 * Math.sin(age * Math.PI / 5) * Math.sin(age * Math.PI / 20) : 0.22);
  oval(1, -7, 5, 10, cream, true);
  oval(1, -11, 2.5, 2, '#eab5a1');
  ctx.restore();
  if (tipping) {
    ctx.globalAlpha = Math.min(1, (20 - age) / 5);
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff4da';
    ctx.strokeText(`+${REGULAR_TIP}`, 18, -43 - age / 2);
    ctx.fillStyle = '#946421';
    ctx.fillText(`+${REGULAR_TIP}`, 18, -43 - age / 2);
  }
  ctx.restore();
}
