import { expect, test } from '@playwright/test';

test('the middle guest admires the salmon, holds the pose on pause, then turns back', async ({ page }) => {
  await page.addInitScript(() => {
    performance.now = () => 0;
    window.requestAnimationFrame = callback => {
      window.addEventListener('shop-frame', e => callback((e as CustomEvent<number>).detail), { once: true });
      return 1;
    };
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  const result = await page.evaluate(() => {
    const ctx = document.querySelector('canvas')!.getContext('2d')!;
    const fill = ctx.fillText.bind(ctx);
    let labels: string[] = [];
    ctx.fillText = (value, x, y) => {
      labels.push(value);
      fill(value, x, y);
    };
    function frame(ms: number) {
      labels = [];
      window.dispatchEvent(new CustomEvent('shop-frame', { detail: ms }));
      return labels.includes('Salmon nigiri… yum!');
    }
    for (let ms = 0; ms < 9500; ms += 100) frame(ms);
    const before = frame(9500);
    for (let ms = 9600; ms <= 10400; ms += 100) frame(ms);
    const during = labels.includes('Salmon nigiri… yum!');
    document.getElementById('pause')!.click();
    const paused = frame(12400);
    document.getElementById('pause')!.click();
    for (let ms = 12500; ms <= 14500; ms += 100) frame(ms);
    return { before, during, paused, finished: labels };
  });
  expect(result).toMatchObject({ before: false, during: true, paused: true });
  expect(result.finished).toContain('Tuna maki');
  expect(result.finished).not.toContain('Salmon nigiri… yum!');
});
