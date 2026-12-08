const cloth = new Image();
cloth.src = './art/prop-noren.webp';

// The 446 × 221 painting has three flaps below a single bamboo rod.
const seams = [0, 155, 288, 446];
const hemStart = 60;
export function drawNoren(ctx: CanvasRenderingContext2D, opening: number) {
  if (!cloth.complete || !cloth.naturalWidth) return;
  ctx.save();
  ctx.translate(421, 478);
  ctx.scale(158 / 446, 158 / 446);
  ctx.fillStyle = '#976846';
  ctx.strokeStyle = '#694a38';
  ctx.lineWidth = 3;
  for (const x of [13, 424]) {
    ctx.beginPath();
    ctx.roundRect(x, 15, 9, 351, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.drawImage(cloth, 0, 0, 446, hemStart, 0, 0, 446, hemStart);
  for (let panel = 0; panel < 3; panel++) {
    const x = seams[panel], width = seams[panel + 1] - x;
    ctx.save();
    ctx.translate(x, hemStart);
    // Shear the outer hems aside and lift the middle flap over the guest's head.
    ctx.transform(1, 0, (panel - 1) * 0.26 * opening, 1 - (panel === 1 ? 0.80 : 0.22) * opening, 0, 0);
    ctx.drawImage(cloth, x, hemStart, width, 221 - hemStart, 0, 0, width, 221 - hemStart);
    ctx.restore();
  }
  ctx.restore();
}
