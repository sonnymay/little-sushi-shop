import { expect, it } from 'vitest';
import { LUCKY_CAT_COST, REGULAR_TIP, Simulation } from '../src/simulation';
import { load, save, type StorageLike } from '../src/save';

it('charges once and refuses a purchase the shop cannot afford', () => {
  const shop = new Simulation();
  shop.coins = LUCKY_CAT_COST - 1;
  expect(shop.buyLuckyCat()).toBe(false);
  expect(shop.luckyCatOwned).toBe(false);
  shop.coins++;
  expect(shop.buyLuckyCat()).toBe(true);
  shop.coins = 100;
  expect(shop.buyLuckyCat()).toBe(false);
  expect(shop.coins).toBe(100);
});

it('adds exactly one tip per paying regular without changing service timing', () => {
  const plain = new Simulation(), lucky = new Simulation();
  lucky.buyLuckyCat();
  let tips = 0;
  for (let i = 0; i < 1200; i++) {
    const regulars = plain.customers.filter(c => c.personality === 'Regular' && c.state === 'eating');
    plain.tick(); lucky.tick();
    if (regulars.some(c => c.state === 'leaving')) {
      tips++;
      expect(lucky.lastTipTick).toBe(lucky.ticks);
    }
    expect(lucky.served).toBe(plain.served);
    expect(lucky.earned).toBe(plain.earned + tips * REGULAR_TIP);
    expect(lucky.coins).toBe(plain.coins - LUCKY_CAT_COST + tips * REGULAR_TIP);
  }
  expect(tips).toBeGreaterThan(1);
});

it('restores the figurine and keeps progress from older saves', () => {
  let raw: string | null = null;
  const storage: StorageLike = { getItem: () => raw, setItem: (_, s) => { raw = s; }, removeItem: () => { raw = null; } };
  const olderShop = { coins: 119, chefsKnifeOwned: true, totalGuestsServed: 7 };
  save(olderShop, storage);
  expect(load(storage)).toMatchObject(olderShop);
  expect(load(storage).luckyCatOwned).toBeFalsy();
  save({ ...olderShop, luckyCatOwned: true }, storage);
  expect(load(storage)).toMatchObject({ ...olderShop, luckyCatOwned: true });
});
