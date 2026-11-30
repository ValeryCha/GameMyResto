import { describe, expect, it } from 'vitest';
import { createGame } from '../src/simulation/createGame';
import { moveFurniture, placeFurniture, removeFurniture, rotateFurniture } from '../src/simulation/commands';
import { furnitureCells } from '../src/simulation/grid';
import { CATALOG } from '../src/content/coreContent';

 describe('placeFurniture', () => {
  it('charges exactly once and adds a plant', () => {
    const state = createGame();
    expect(placeFurniture(state, 'plant', { x: 3, y: 2 })).toEqual({ ok: true });
    expect(state.coins).toBe(950);
    expect(state.furniture.filter((item) => item.kind === 'plant')).toHaveLength(1);
  });

  it('rejects occupied cells without charging', () => {
    const state = createGame();
    expect(placeFurniture(state, 'plant', { x: 1, y: 1 })).toEqual({ ok: false, reason: 'Клетка занята' });
    expect(state.coins).toBe(1_000);
  });

  it('rejects unaffordable purchases without changing state', () => {
    const state = createGame();
    state.coins = 49;
    expect(placeFurniture(state, 'plant', { x: 3, y: 2 })).toEqual({ ok: false, reason: 'Недостаточно монет' });
    expect(state.furniture).toHaveLength(createGame().furniture.length);
  });
});

describe('редактирование мебели', () => {
  it('перемещает на свободную клетку и запрещает занятую', () => {
    const state = createGame();
    expect(moveFurniture(state, 'chair-1', { x: 4, y: 6 }).ok).toBe(true);
    expect(state.furniture.find((item) => item.id === 'chair-1')?.position).toEqual({ x: 4, y: 6 });
    expect(moveFurniture(state, 'chair-1', { x: 1, y: 1 })).toEqual({ ok: false, reason: 'Клетка занята' });
    expect(state.coins).toBe(1000);
  });

  it('вращает двойной стол и учитывает вертикальные клетки', () => {
    const state = createGame();
    state.furniture.push({ id: 'double', kind: 'tableDouble', position: { x: 3, y: 2 }, rotation: 0 });
    expect(rotateFurniture(state, 'double').ok).toBe(true);
    const table = state.furniture.find((item) => item.id === 'double')!;
    expect(table.rotation).toBe(90);
    expect(furnitureCells(table)).toEqual([{ x: 3, y: 2 }, { x: 3, y: 3 }]);
  });

  it('не поворачивает двойной стол за границу', () => {
    const state = createGame();
    state.furniture.push({ id: 'double', kind: 'tableDouble', position: { x: 7, y: 7 }, rotation: 270 });
    expect(rotateFurniture(state, 'double').ok).toBe(false);
    expect(state.furniture.find((item) => item.id === 'double')?.rotation).toBe(270);
  });

  it('возвращает половину цены с округлением вниз', () => {
    const state = createGame();
    expect(removeFurniture(state, 'chair-1').ok).toBe(true);
    expect(state.coins).toBe(1037);
    expect(state.furniture.some((item) => item.id === 'chair-1')).toBe(false);
  });

  it('защищает мебель активного заказа', () => {
    const state = createGame();
    state.orders.push({ id: 'order', customerId: 'guest', state: 'cooking', progress: 1, dishId: 'soup' });
    state.customers.push({ id: 'guest', position: { x: 5, y: 5 }, state: 'waitingFood', patience: 300, seatId: 'chair-1', orderId: 'order' });
    expect(removeFurniture(state, 'stove-1').ok).toBe(false);
    expect(removeFurniture(state, 'chair-1').ok).toBe(false);
  });

  it('снимает бронь идущего гостя при удалении стула', () => {
    const state = createGame();
    state.customers.push({ id: 'walking', position: { x: 3, y: 5 }, state: 'seekingSeat', patience: 300, seatId: 'chair-1', target: { x: 5, y: 5 } });
    expect(removeFurniture(state, 'chair-1').ok).toBe(true);
    expect(state.customers[0].state).toBe('seekingSeat');
    expect(state.customers[0].seatId).toBeUndefined();
    expect(state.customers[0].target).toBeUndefined();
  });

  it('бесплатно вращает дверь, но не перемещает и не удаляет её', () => {
    const state = createGame();
    const door = state.furniture.find((item) => item.kind === 'door')!;
    expect(rotateFurniture(state, door.id)).toEqual({ ok: true });
    expect(door.rotation).toBe(90);
    expect(state.coins).toBe(1000);
    expect(moveFurniture(state, door.id, { x: 0, y: 6 }).ok).toBe(false);
    expect(removeFurniture(state, door.id).ok).toBe(false);
  });
});


describe('интеграционные операции с мебелью', () => {
  it('покупает стол по цене каталога и добавляет его в ресторан', () => {
    const state = createGame();
    expect(placeFurniture(state, 'table', { x: 3, y: 2 })).toEqual({ ok: true });
    expect(state.coins).toBe(1_000 - CATALOG.table.price);
    expect(state.furniture.some((item) => item.kind === 'table')).toBe(true);
  });

  it('покупает стойку по цене каталога и добавляет её в ресторан', () => {
    const state = createGame();
    expect(placeFurniture(state, 'counter', { x: 3, y: 2 })).toEqual({ ok: true });
    expect(state.coins).toBe(1_000 - CATALOG.counter.price);
    expect(state.furniture.some((item) => item.kind === 'counter')).toBe(true);
  });

  it('не размещает стол без достаточного количества монет', () => {
    const state = createGame();
    state.coins = CATALOG.table.price - 1;
    expect(placeFurniture(state, 'table', { x: 3, y: 2 })).toEqual({ ok: false, reason: 'Недостаточно монет' });
    expect(state.furniture).toHaveLength(createGame().furniture.length);
  });

  it('перемещает стойку и обновляет её позицию', () => {
    const state = createGame();
    placeFurniture(state, 'counter', { x: 3, y: 2 });
    const counter = state.furniture.find((item) => item.kind === 'counter')!;
    expect(moveFurniture(state, counter.id, { x: 4, y: 2 })).toEqual({ ok: true });
    expect(counter.position).toEqual({ x: 4, y: 2 });
  });

  it('перемещает растение и обновляет его позицию', () => {
    const state = createGame();
    placeFurniture(state, 'plant', { x: 3, y: 2 });
    const plant = state.furniture.find((item) => item.kind === 'plant')!;
    expect(moveFurniture(state, plant.id, { x: 4, y: 2 })).toEqual({ ok: true });
    expect(plant.position).toEqual({ x: 4, y: 2 });
  });

  it('поворачивает стул и стойку на 90 градусов с допустимыми клетками', () => {
    const state = createGame();
    placeFurniture(state, 'counter', { x: 3, y: 2 });
    const counter = state.furniture.find((item) => item.kind === 'counter')!;
    expect(rotateFurniture(state, 'chair-1')).toEqual({ ok: true });
    expect(rotateFurniture(state, counter.id)).toEqual({ ok: true });
    expect(state.furniture.find((item) => item.id === 'chair-1')?.rotation).toBe(90);
    expect(counter.rotation).toBe(90);
    expect(furnitureCells(state.furniture.find((item) => item.id === 'chair-1')!).length).toBeGreaterThan(0);
    expect(furnitureCells(counter).length).toBeGreaterThan(0);
  });

  it('удаляет стол и возвращает половину его цены', () => {
    const state = createGame();
    placeFurniture(state, 'table', { x: 3, y: 2 });
    const table = state.furniture.find((item) => item.kind === 'table')!;
    expect(removeFurniture(state, table.id)).toEqual({ ok: true });
    expect(state.coins).toBe(1_000 - CATALOG.table.price + Math.floor(CATALOG.table.price * 0.5));
    expect(state.furniture.some((item) => item.id === table.id)).toBe(false);
  });
});
