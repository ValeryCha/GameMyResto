# TECH-1b v2 — placeFurniture вместо placePurchasedFurniture

**Ветка:** `tech-1b-fix-v2`
**Заменяет:** `TECH-1b-fix-double-charge.md` (fix A — убран refill, сломал pacing)

## Проблема (исходная)

`RestaurantWorld.ts:685` (canvas click) → `placePurchasedFurniture` (inventory.ts, **не списывает**).
`onPlace` (main.ts:180) → `purchaseFurnitureBatch` (**списывает** 100).
`RestaurantWorld.ts:691` (refill) → `purchaseFurnitureBatch` (**списывает ещё 100**).

Итого: 1 клик магазина + 1 canvas = **−200** за стол ценой 100.

Fix A (убрать refill) — **сломал** UX pacing (5 e2e: ai, staff-stability×3, staff-placement-pacing). Placement mode закрывался после 1-го.

## Решение B — правильное

Canvas → `placeFurniture` (commands.ts, **списывает**). `onPlace` — **не покупает**, только открывает режим. Pacing сохраняется: клик магазина → N canvas → N списаний.

## Изменения (3 файла)

### 1. `src/main.ts` — `onPlace` (строка ~179)

Убрать `purchaseFurnitureBatch`. Не покупать при клике в магазине.

```typescript
onPlace: (kind: FurnitureKind, quantity: number) => {
  closePanels();
  world?.setPlacementMode(kind);
  hud.setPlacement(`${CATALOG[kind].name} · кликните на клетку для размещения`);
},
```

Если `purchaseFurnitureBatch` больше нигде в `main.ts` не используется — убрать из импорта (строка 8).

### 2. `src/render3d/RestaurantWorld.ts` — canvas click (строка ~685)

```typescript
// было:
const result = this.doorMoveMode ? moveDoor(this.state, point) : placePurchasedFurniture(this.state, this.placementKind!, point);

// стало:
const result = this.doorMoveMode ? moveDoor(this.state, point) : placeFurniture(this.state, this.placementKind!, point);
```

Импорт (строка 4): `placePurchasedFurniture` → убрать. `placeFurniture` — добавить из `'../simulation/commands'`.

Блок refill (строки ~688-696) — **не трогать** (он нужен для pre-buy: если инвентарь остался, продолжаем режим). Но `purchaseFurnitureBatch` там вызывать **не надо** (мы больше не покупаем через батч) — заменить логику:

```typescript
// было: refill через purchaseFurnitureBatch
// стало: просто продолжаем режим (pre-buy через магазин больше не происходит,
// инвентарь всегда 0 после placeFurniture — режим закрывается)
if (!this.doorMoveMode && this.placementKind) {
  this.cancelPlacement();
  this.callbacks.onPlacementEnd();
}
```

**Альтернатива для UX:** если пользователь хочет ставить серию — оставить `placePurchasedFurniture` и добавить `purchaseFurnitureBatch` в onPlace один раз (без refill). Тогда 1 клик магазина = 1 покупка, N кликов canvas = N размещений из инвентаря. Это **исходный UX** без двойного списания. Решает fix: refill → удалить, onPlace → purchaseFurnitureBatch (уже есть).

**Стоп — решение:** это **проще и правильнее**. Fix B = оставить `onPlace → purchaseFurnitureBatch` (уже списывает 1 раз), но **убрать refill** (не покупать ещё при каждом размещении). Pacing сохраняется (пока inv > 0 — режим открыт), двойного списания нет.

Тогда изменения:
- **`main.ts`** — **не трогать** (уже `purchaseFurnitureBatch` + `setPlacementMode`)
- **`RestaurantWorld.ts`** — убрать блок refill (~688-696), заменить на `if inv === 0 → close placement`
- **`e2e/shop.spec.ts`, `e2e/furniture-purchase.spec.ts`** — уже 900/700/625 (восстановлены)
- **`e2e/staff-placement-pacing.spec.ts`** — 775 → 850, текст «кликните на клетку» → «следующий покупается автоматически» (если refill убран, но pre-buy остаётся — текст остаётся прежним? уточнить)

## Verify (Phase 4, через пользователя)

```cmd
npx vitest run tests/commands.test.ts --reporter=verbose
:: → 17/17

npx playwright test e2e/shop.spec.ts e2e/furniture-purchase.spec.ts e2e/staff-placement-pacing.spec.ts e2e/ai.spec.ts e2e/staff-stability.spec.ts --reporter=list
:: → 8/8

npx playwright test --reporter=list
:: → 55/55
```

## Do NOT touch

- `src/simulation/commands.ts` (placeFurniture)
- `src/simulation/inventory.ts` (purchaseFurnitureBatch)
- `src/simulation/kitchen.ts`
- `src/content/*`
- `tests/chefStation`, `chefRouting`, `chef-stove-binding`, `order-lifecycle`, `editorMode`, `order-diagnostics`