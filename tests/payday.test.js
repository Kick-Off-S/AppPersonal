import './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { state, withDefaults } from '../js/store.js';
import { paydayOf, isBusinessDay, holidays } from '../js/payday.js';
import { carryIn } from '../js/views/finance.js';
import { cardDebt, cardBill, debtParts } from '../js/cards.js';

test('día de sueldo: último día hábil, primer día hábil y día fijo que cae en fin de semana', () => {
  assert.equal(paydayOf('2026-12', { kind: 'lastBiz' }), '2026-12-30'); // el 31 no abren los bancos
  assert.equal(paydayOf('2026-05', { kind: 'lastBiz' }), '2026-05-29'); // 30 y 31 son fin de semana
  assert.equal(paydayOf('2026-02', { kind: 'last' }), '2026-02-28');
  assert.equal(paydayOf('2026-11', { kind: 'firstBiz' }), '2026-11-02'); // 1 de noviembre es feriado y domingo
  assert.equal(paydayOf('2026-12', { kind: 'day', day: 5 }), '2026-12-04'); // sábado → viernes
  assert.equal(paydayOf('2026-12', {}), '');
  assert.ok(holidays(2026).has('2026-04-03')); // Viernes Santo
  assert.equal(isBusinessDay('2026-12-07'), true);
});

test('saldo del mes anterior: pasa lo que sobró, con saldo inicial y también en negativo', () => {
  Object.assign(state, withDefaults({}));
  state.finance.variable = false;
  state.finance.income = { '2026-10': 1000000 };
  state.finance.expenses = [
    { id: 'a', amount: 700000, cat: 'Comida', date: '2026-10-10' },
    { id: 'b', amount: 1500000, cat: 'Casa', date: '2026-11-10' },
  ];
  assert.equal(carryIn('2026-10'), 0);
  assert.equal(carryIn('2026-11'), 300000);
  assert.equal(carryIn('2026-12'), -200000); // en noviembre gastó más de lo que tenía
  state.finance.carry = { on: true, from: '2026-11', start: 50000 };
  assert.equal(carryIn('2026-12'), -450000);
  state.finance.carry = { on: false };
  assert.equal(carryIn('2026-12'), 0);
});

test('tarjeta de crédito: lo facturado, la deuda total y los pagos son cifras distintas', () => {
  Object.assign(state, withDefaults({}));
  const c = { id: 'T', name: 'Visa', kind: 'credit', limit: 1000000, payDay: 5, closeDay: 25, payments: [] };
  state.finance.cards = [c];
  state.finance.expenses = [
    { id: '1', amount: 100000, cat: 'Comida', date: '2026-11-10', cardId: 'T' }, // facturado al 25-11
    { id: '2', amount: 50000, cat: 'Comida', date: '2026-11-28', cardId: 'T' }, // va al próximo estado
    { id: '3', amount: 30000, cat: 'Casa', date: '2026-12-10', cardId: 'T' }, // cuota futura
  ];
  let b = cardBill(c, '2026-12-01');
  assert.equal(b.close, '2026-11-25');
  assert.equal(b.due, '2026-12-05');
  assert.equal(b.amount, 100000);
  assert.equal(b.next, 50000);
  assert.equal(cardDebt(c, '2026-12-01'), 180000); // sin ajuste: facturado + compras después del cierre
  const parts = debtParts(c, '2026-12-01');
  assert.equal(parts.rows.reduce((a, r) => a + r.amount, 0), parts.total); // el desglose suma la deuda
  assert.equal(parts.rows.at(-1).amount, 30000); // la cuota de diciembre va aparte, como cargo futuro
  // el banco dice que debe 400.000 (había deuda antigua) y facturó 120.000
  c.base = { date: '2026-12-01', amount: 400000 };
  c.bill = { close: '2026-11-25', amount: 120000 };
  assert.equal(cardDebt(c, '2026-12-01'), 430000); // + la cuota del 10-12
  c.payments.push({ id: 'p', date: '2026-12-03', amount: 120000 });
  b = cardBill(c, '2026-12-03');
  assert.equal(b.left, 0);
  assert.equal(cardDebt(c, '2026-12-03'), 310000);
  const p2 = debtParts(c, '2026-12-03');
  assert.equal(p2.rows.reduce((a, r) => a + r.amount, 0), 310000);
  // el store guarda y limpia los campos nuevos
  const n = withDefaults({ finance: { cards: [{ ...c, closeDay: 40, payments: [{ id: 'x', date: 'mal', amount: 1 }, { id: 'y', date: '2026-12-03', amount: -5 }] }] } }).finance.cards[0];
  assert.equal(n.closeDay, 31);
  assert.deepEqual(n.payments, [{ id: 'y', date: '2026-12-03', amount: 0 }]);
  assert.deepEqual(n.base, { date: '2026-12-01', amount: 400000 });
});
