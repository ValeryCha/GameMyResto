# TECH-1 — интеграционные тесты мебели (по gap)

**Ветка:** `tech-1-furniture-tests`
**Файлы:** `tests/commands.test.ts` (unit) + `e2e/furniture-purchase.spec.ts` (новый, e2e UI)

## Только пробелы (не дублировать)

Текущее покрытие после `git grep`:
- place: plant ✅, stove ✅, chair через setup
- move: chair ✅, stove ✅, door ✅ (moveDoor)
- remove: chair ✅
- rotate: tableDouble ✅
- e2e через магазин: **0 по мебели**

## Unit — добавить в `tests/commands.test.ts` (6 кейсов)

### place
1. `placeFurniture('table')` — успех: списывает `CATALOG.table.price`, добавляет в `state.furniture`
2. `placeFurniture('counter')` — успех: списывает `CATALOG.counter.price`, добавляет
3. `placeFurniture('table')` без монет — `{ok: false, reason: 'Недостаточно монет'}`

### move
4. `moveFurniture` для `counter` — успех + обновление позиции
5. `moveFurniture` для `plant` — успех + обновление позиции

### rotate / remove
6. `rotateFurniture` для `chair` — 90°, `validCells` ok
7. `rotateFurniture` для `counter` — 90°, `validCells` ok
8. `removeFurniture` для `table` — успех + возврат `Math.floor(CATALOG.table.price * 0.5)`

**Цель:** 7 кейсов (place×3, move×2, rotate×2, remove×1 — можно объединить).

## E2E — новый `e2e/furniture-purchase.spec.ts` (1-2 кейса)

**Цель:** покрыть UI-путь покупки мебели через магазин (0 сейчас).

### Кейс 1: купить `table` через магазин → разместить → проверить state
1. `page.goto` → «Играть» → «Магазин»
2. `shop.locator('[data-shop-category="furniture"]')` или аналогичная категория
3. Найти `[data-shop-item="table"]` (или `[data-furniture-kind="table"]`) — **уточнить селектор** по факту
4. Клик «Купить» → проверить `state.coins` уменьшилось на `CATALOG.table.price`
5. Разместить через клик по canvas (или `editorMode` → drag)
6. Проверить `state.furniture.some(f => f.kind === 'table')`

### Кейс 2 (опционально): `counter` — аналогично

**⚠️ Если селектор `[data-shop-item="table"]` отсутствует** — искать по факту:
- `git grep -n "data-shop-item\|data-furniture-kind\|furnitureCategory" -- src/ui/shopPanel.ts`
- Возможно, мебель покупается через отдельную категорию, не `data-shop-item`

Если UI-путь мебели отсутствует в магазине (покупается только через editorMode) — **e2e заменить на editorMode**: размещение мебели через редактор → проверка в state.

## Запреты (Kimi — только код)

- ❌ Не дублировать существующие тесты (plant place, chair move/remove, tableDouble rotate, stove place/move, moveDoor)
- ❌ Не трогать `src/*` — только `tests/commands.test.ts` + новый `e2e/furniture-purchase.spec.ts`
- ❌ Не менять существующие `expect(...)` в `commands.test.ts` — только добавлять новые `it(...)`
- ❌ Не трогать `chef-stove-binding`, `chefRouting`, `chefStation`, `order-lifecycle`, `editorMode`, `order-diagnostics` — контракт
- ❌ Если `[data-shop-item]` для мебели не находится — **СТОП**, пришли `git grep` вывод, не выдумывай селектор

## Phase 2 → СТОП

1. Прочитай `tests/commands.test.ts` (последние 20 строк — формат describe/it)
2. Прочитай `src/content/coreContent.ts` — точные `CATALOG.table.price`, `CATALOG.counter.price`
3. Для e2e — выполни `git grep -n "data-shop-item\|furnitureKind" -- src/ui/shopPanel.ts` (через пользователя), найди селектор
4. Добавь 7 unit + 1-2 e2e по плану
5. Запусти (через пользователя): `npx vitest run tests/commands.test.ts` + `npx playwright test e2e/furniture-purchase.spec.ts`
6. СТОП, пришли diff + вывод тестов

## Критерии готовности

- [ ] 7 unit-кейсов (place table/counter/no-coins, move counter/plant, rotate chair/counter, remove table)
- [ ] 1-2 e2e-кейса (через UI магазин ИЛИ editorMode — по факту селектора)
- [ ] `npx vitest run tests/commands.test.ts` — все зелёные
- [ ] `npx playwright test e2e/furniture-purchase.spec.ts` — все зелёные
- [ ] `git diff --stat` — только `tests/commands.test.ts` + новый `e2e/furniture-purchase.spec.ts`
- [ ] Никаких дублей с существующими тестами