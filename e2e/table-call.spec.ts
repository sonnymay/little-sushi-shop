import { expect, test } from '@playwright/test';

test('Mochi calls the table before its number appears on the guest’s tag', async ({ page }) => {
  await page.addInitScript(() => {
    performance.now = () => 0;
    window.requestAnimationFrame = callback => {
      window.addEventListener('shop-frame', e => callback((e as CustomEvent<number>).detail), { once: true });
      return 1;
    };
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  const moments = await page.evaluate(() => {
    const ctx = document.querySelector('canvas')!.getContext('2d')!;
    const draw = ctx.fillText.bind(ctx);
    let labels: string[] = [];
    ctx.fillText = (value, x, y) => { labels.push(value); draw(value, x, y); };
    let ms = 0;
    function frame() {
      labels = [];
      window.dispatchEvent(new CustomEvent('shop-frame', { detail: ms }));
      ms += 100;
      return { call: labels.includes('Table 1, this way!'), tag: labels.includes('1') };
    }
    while (ms < 19900) frame();
    const wiping = frame();
    const call = frame();
    while (ms < 20700) frame();
    const raised = frame();
    const pause = document.getElementById('pause')!;
    pause.click();
    ms += 3000;
    const frozen = frame();
    pause.click();
    document.getElementById('speed')!.click();
    for (let i = 0; i < 5; i++) frame();
    return { wiping, call, raised, frozen, finished: frame() };
  });
  expect(moments).toEqual({
    wiping: { call: false, tag: false },
    call: { call: true, tag: false },
    raised: { call: true, tag: true },
    frozen: { call: true, tag: true },
    finished: { call: false, tag: false },
  });
});
