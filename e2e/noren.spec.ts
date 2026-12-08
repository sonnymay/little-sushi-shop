import { expect, test } from '@playwright/test';

test('the curtain can be bought, opens for a guest, and survives reloading', async ({ page }) => {
  await page.addInitScript(() => {
    performance.now = () => 0;
    window.requestAnimationFrame = callback => {
      window.addEventListener('shop-frame', e => callback((e as CustomEvent<number>).detail), { once: true });
      return 1;
    };
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Hang noren · 35 coins' }).dispatchEvent('click');
  const heights = await page.evaluate(() => {
    const ctx = document.querySelector('canvas')!.getContext('2d')!;
    const original = ctx.drawImage.bind(ctx);
    const samples: number[] = [];
    ctx.drawImage = (...args: Parameters<typeof ctx.drawImage>) => {
      const [image, sx, sy] = args;
      if (image instanceof HTMLImageElement && image.src.endsWith('prop-noren.webp') && sx === 155 && sy === 60)
        samples.push(ctx.getTransform().d);
      original(...args);
    };
    for (let ms = 0; ms <= 5000; ms += 100)
      window.dispatchEvent(new CustomEvent('shop-frame', { detail: ms }));
    return samples;
  });
  expect(heights.length).toBeGreaterThan(40);
  expect(Math.min(...heights)).toBeLessThan(heights[0] / 2);
  expect(heights.at(-1)).toBeCloseTo(heights[0]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('shop-frame', { detail: 0 })));
  await expect(page.getByRole('button', { name: 'Hung at the entrance' })).toBeDisabled();
  await expect(page.locator('#coins')).toHaveText('65 coins');
});
