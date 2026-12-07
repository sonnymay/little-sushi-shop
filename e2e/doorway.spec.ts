import { expect, test } from '@playwright/test';

test('a departing guest greets first and the newcomer answers on the game clock', async ({ page }) => {
  await page.addInitScript(() => {
    performance.now = () => 0;
    window.requestAnimationFrame = callback => {
      window.addEventListener('shop-frame', e => callback((e as CustomEvent<number>).detail), { once: true });
      return 1;
    };
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  const frames = await page.evaluate(() => {
    const ctx = document.querySelector('canvas')!.getContext('2d')!;
    const draw = ctx.fillText.bind(ctx);
    let labels: string[] = [];
    ctx.fillText = (value, x, y) => { labels.push(value); draw(value, x, y); };
    const samples: string[][] = [];
    for (let ms = 0; ms <= 40600; ms += 100) {
      labels = [];
      window.dispatchEvent(new CustomEvent('shop-frame', { detail: ms }));
      if ([38800, 39300, 40600].includes(ms)) samples.push(labels);
    }
    return samples;
  });
  expect(frames[0]).toContain('Hello!');
  expect(frames[0]).not.toContain('Hi there!');
  expect(frames[1]).toContain('Hi there!');
  expect(frames[2]).not.toContain('Hi there!');
});
