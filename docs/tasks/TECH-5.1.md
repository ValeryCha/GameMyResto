# TECH-5.1 — e2e плотной планировки (render + save/load + simulation)

**Ветка:** `tech-5.1-layout-e2e`
**Файлы:** `e2e/furniture-layout-render.spec.ts` (новый)

## Что покрывает (и чего НЕТ в unit)

**Unit** `furniture-layout-passability.test.ts` (3/3) — чистый API: place/remove, `countUsableSeats`, 600 тиков. **E2E не дублирует.**

**E2E** — интеграция: `patchSave` → `reload` → **render** 10×10 + 16 мебели → **simulation в браузере** (30-60 тиков) → **save/load** сохранён.

## Схема (как в unit `LAYOUT`)

```typescript
const LAYOUT: Array<{ id: string; kind: FurnitureKind; position: { x: number; y: number }; rotation: 0 }> = [
  // 2 table + 2 chair, 2 tableDouble + 8 chair = 4 стола, 12 стульев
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
```

Плюс: `level: 5`, `width: 10`, `height: 10`, `door` на `(0, 9)`, `counter` на `(1, 2)`, `waiter` в `employees`, `stove` на `(1, 1)`, `coins: 10000`.

## E2E-кейсы (3)

### 1. `render` 10×10 + 16 мебели + capacity 12

- `patchSave`: level 5, 10×10, `furniture: [door, stove, counter, ...LAYOUT]`, `employees: [chef, waiter]`, `coins: 10000`
- `page.reload` → «Играть»
- `canvas` visible
- `page.evaluate` → `state.furniture.filter(kind='table'||'tableDouble').length === 4` и `chair === 12`
- HUD: `Монеты: 10000`, capacity в HUD (или открыть «Прогресс» → «Места: N занято / 12»)
- Скриншот `artifacts/layout-dense-render.png`

### 2. `simulation`: 30-60 тиков → `servedTotal > 0`, нет застрявших

- Из кейса 1 (после patchSave + reload)
- `page.waitForFunction`: `state.servedTotal > 0 || state.customers.length > 0`, `timeout: 90_000` (90 сек = ~60 тиков)
- `page.evaluate` → `state.customers.every(c => !(c.state === 'seekingSeat' && !c.seatId && !c.target))` === true
- **Не требовать** `servedTotal > 0` (может 1 гость за 60 тиков — нормально). Достаточно: `customers.length > 0` и нет stuck.

### 3. `save/load`: reload → state сохранён

- После кейса 2 → `page.reload` → «Играть»
- `page.evaluate` → 16 мебели, 12 chair, `state.level === 5`, `state.width === 10`
- Скриншот после reload

## Helper — скопировать из `quest-lifecycle.spec.ts`

```typescript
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
```

## Запреты (Kimi — только код)

- ❌ Не трогать `src/*` — только новый `e2e/furniture-layout-render.spec.ts`
- ❌ Не дублировать unit `furniture-layout-passability.test.ts` (3/3 уже есть, чистый API)
- ❌ Не менять `quest-lifecycle.spec.ts` (helper — копировать, не выносить)
- ❌ Не трогать `tests/*` (никаких unit)
- ❌ Не увеличивать timeout на `waitForFunction` больше 90_000 без согласования
- ❌ Не требовать `servedTotal > 0` жёстко (60 тиков = 1-2 гостя, race)

## После Phase 2 → СТОП

1. `git diff --stat` (только новый файл)
2. Полный `git diff` файла
3. `npx playwright test e2e/furniture-layout-render.spec.ts --reporter=list` (3/3?)
4. `npx playwright test e2e/shop.spec.ts e2e/furniture-purchase.spec.ts e2e/ai.spec.ts --reporter=list` (не сломали ли)
5. Чек-лист