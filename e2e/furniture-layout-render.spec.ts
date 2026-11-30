import { test, expect } from '@playwright/test';

type SaveFile = { state: Record<string, unknown> };

async function readSave(page: import('@playwright/test').Page): Promise<SaveFile> {
  await page.waitForFunction(() => localStorage.getItem('moy-restoran:primary') !== null);
  return page.evaluate(() => JSON.parse(localStorage.getItem('moy-restoran:primary')!));
}

async function patchSave(
  page: import('@playwright/test').Page,
  patch: (state: Record<string, unknown>) => void,
): Promise<void> {
  const save = await readSave(page);
  patch(save.state);
  await page.evaluate((s) => {
    localStorage.setItem('moy-restoran:primary', JSON.stringify(s));
  }, save);
  await page.reload();
}

const LAYOUT = [
  { id: 'table-a', kind: 'table', position: { x: 3, y: 2 }, rotation: 0 },
  { id: 'chair-a1', kind: 'chair', position: { x: 2, y: 2 }, rotation: 0 },
  { id: 'chair-a2', kind: 'chair', position: { x: 3, y: 3 }, rotation: 0 },
  { id: 'table-b', kind: 'table', position: { x: 6, y: 2 }, rotation: 0 },
  { id: 'chair-b1', kind: 'chair', position: { x: 6, y: 3 }, rotation: 0 },
  { id: 'chair-b2', kind: 'chair', position: { x: 7, y: 2 }, rotation: 0 },
  { id: 'tableDouble-a', kind: 'tableDouble', position: { x: 2, y: 5 }, rotation: 0 },
  { id: 'chair-da1', kind: 'chair', position: { x: 1, y: 5 }, rotation: 0 },
  { id: 'chair-da2', kind: 'chair', position: { x: 2, y: 6 }, rotation: 0 },
  { id: 'chair-da3', kind: 'chair', position: { x: 3, y: 6 }, rotation: 0 },
  { id: 'chair-da4', kind: 'chair', position: { x: 4, y: 5 }, rotation: 0 },
  { id: 'tableDouble-b', kind: 'tableDouble', position: { x: 6, y: 5 }, rotation: 0 },
  { id: 'chair-db1', kind: 'chair', position: { x: 5, y: 5 }, rotation: 0 },
  { id: 'chair-db2', kind: 'chair', position: { x: 6, y: 6 }, rotation: 0 },
  { id: 'chair-db3', kind: 'chair', position: { x: 7, y: 6 }, rotation: 0 },
  { id: 'chair-db4', kind: 'chair', position: { x: 8, y: 5 }, rotation: 0 },
];

async function loadDenseLayout(page: import('@playwright/test').Page): Promise<void> {
  await patchSave(page, (state) => {
    state.level = 5;
    state.width = 10;
    state.height = 10;
    state.coins = 10_000;
    state.furniture = [
      { id: 'door-1', kind: 'door', position: { x: 0, y: 9 }, rotation: 0 },
      { id: 'stove-1', kind: 'stove', position: { x: 1, y: 1 }, rotation: 0 },
      { id: 'counter-layout', kind: 'counter', position: { x: 1, y: 2 }, rotation: 0 },
      ...LAYOUT,
    ];
    state.employees = [
      { id: 'chef-1', role: 'chef', position: { x: 2, y: 2 }, energy: 100, stoveId: 'stove-1' },
      { id: 'waiter-layout', role: 'waiter', position: { x: 2, y: 3 }, energy: 100 },
    ];
  });
  await page.getByRole('button', { name: 'Играть' }).click();
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Играть' }).click();
});

test('рендерит планировку 10×10 с 4 столами, 12 стульями и вместимостью 12', async ({ page }) => {
  await loadDenseLayout(page);
  await expect(page.getByTestId('restaurant-canvas').locator('canvas')).toBeVisible();
  await expect(page.getByTestId('hud-status')).toContainText('Монеты: 10000');

  const state = (await readSave(page)).state as {
    furniture: Array<{ kind: string }>;
  };
  expect(state.furniture.filter((item) => item.kind === 'table' || item.kind === 'tableDouble')).toHaveLength(4);
  expect(state.furniture.filter((item) => item.kind === 'chair')).toHaveLength(12);

  await page.getByRole('button', { name: 'Прогресс', exact: true }).click();
  await expect(page.getByLabel('Прогресс ресторана').getByText(/Места: \d+ занято \/ 12/)).toBeVisible();
  await page.screenshot({ path: 'artifacts/layout-dense-render.png' });
});

test('симуляция принимает гостей и не оставляет застрявших без места и цели', async ({ page }) => {
  await loadDenseLayout(page);
  await page.waitForFunction(() => {
    const save = JSON.parse(localStorage.getItem('moy-restoran:primary') || 'null');
    return save && (save.state.servedTotal > 0 || save.state.customers.length > 0);
  }, undefined, { timeout: 90_000 });

  const state = (await readSave(page)).state as {
    customers: Array<{ state: string; seatId?: string; target?: unknown }>;
  };
  expect(state.customers.length).toBeGreaterThan(0);
  expect(state.customers.every((customer) =>
    !(customer.state === 'seekingSeat' && !customer.seatId && !customer.target),
  )).toBe(true);
});

test('после повторной загрузки сохраняются размер, уровень и плотная планировка', async ({ page }) => {
  await loadDenseLayout(page);
  await page.waitForFunction(() => {
    const save = JSON.parse(localStorage.getItem('moy-restoran:primary') || 'null');
    return save && (save.state.servedTotal > 0 || save.state.customers.length > 0);
  }, undefined, { timeout: 90_000 });

  await page.reload();
  await page.getByRole('button', { name: 'Играть' }).click();
  const state = (await readSave(page)).state as {
    level: number;
    width: number;
    furniture: Array<{ id: string; kind: string }>;
  };
  expect(state.level).toBe(5);
  expect(state.width).toBe(10);
  expect(state.furniture.filter((item) => LAYOUT.some((layoutItem) => layoutItem.id === item.id))).toHaveLength(16);
  expect(state.furniture.filter((item) => item.kind === 'chair')).toHaveLength(12);
  await page.screenshot({ path: 'artifacts/layout-dense-reloaded.png' });
});
