import { expect, test } from '@playwright/test';

const readState = (page: import('@playwright/test').Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem('moy-restoran:primary')!).state,
);

test('покупка стола через магазин размещает его и списывает цену каталога', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Играть' }).click();
  await page.getByRole('button', { name: 'Магазин', exact: true }).click();
  const shop = page.getByRole('complementary', { name: 'Магазин ресторана' });
  await shop.locator('[data-shop-category="hall"]').click();
  await shop.locator('[data-shop-item="table"]').click();
  await page.getByTestId('restaurant-canvas').locator('canvas').click({ position: { x: 685, y: 354 } });

  await expect.poll(async () => (await readState(page)).coins).toBe(900);
  const state = await readState(page);
  expect(state.coins).toBe(1_000 - 100);
  expect(state.furniture.some((item: { kind: string }) => item.kind === 'table')).toBe(true);
});

test('покупка стойки через магазин размещает её и списывает цену каталога', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Играть' }).click();
  await page.getByRole('button', { name: 'Магазин', exact: true }).click();
  const shop = page.getByRole('complementary', { name: 'Магазин ресторана' });
  await shop.locator('[data-shop-item="counter"]').click();
  await page.getByTestId('restaurant-canvas').locator('canvas').click({ position: { x: 685, y: 354 } });

  await expect.poll(async () => (await readState(page)).coins).toBe(700);
  const state = await readState(page);
  expect(state.coins).toBe(1_000 - 300);
  expect(state.furniture.some((item: { kind: string }) => item.kind === 'counter')).toBe(true);
});
