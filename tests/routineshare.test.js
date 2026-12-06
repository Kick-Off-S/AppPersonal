import './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeRoutines, decodeRoutines, routineLink } from '../js/routineshare.js';
import { enc } from '../js/loanshare.js';

const torso = {
  sid: 'abc123',
  name: 'Torso A',
  days: [0, 3],
  mins: 60,
  intensity: 'alta',
  items: [
    { name: 'Press banca', sets: 4, reps: '8-10', kg: 70, mins: 0, rest: 120, note: 'RIR 1' },
    { name: 'Remo con mancuerna', sets: 3, reps: '12', kg: 22.5, mins: 0, rest: 0, note: '' },
  ],
};

test('rutina compartida: ida y vuelta por enlace o mensaje de WhatsApp', () => {
  const link = routineLink('https://kick-off-s.github.io/AppPersonal/', encodeRoutines([torso], 'Coach Ana'));
  const p = decodeRoutines(`Hola Pedro, te comparto la rutina: ${link}`);
  assert.equal(p.from, 'Coach Ana');
  assert.equal(p.routines.length, 1);
  const r = p.routines[0];
  assert.deepEqual([r.sid, r.name, r.days, r.mins, r.intensity], ['abc123', 'Torso A', [0, 3], 60, 'alta']);
  assert.deepEqual(r.items[0], { name: 'Press banca', sets: 4, reps: '8-10', kg: 70, mins: 0, rest: 120, note: 'RIR 1' });
  assert.equal(r.items[1].kg, 22.5);
  assert.ok(link.length < 1000);
});

test('rutina compartida: datos malos o maliciosos se limpian o rechazan', () => {
  assert.equal(decodeRoutines('hola'), null);
  assert.equal(decodeRoutines('#rutina=xxxx'), null);
  assert.equal(decodeRoutines('#rutina=' + enc(JSON.stringify({ k: 'gp-loan', v: 1 }))), null);
  const evil = { k: 'gp-rut', v: 1, p: '<img src=x onerror=alert(1)>', r: [{ s: '../x', n: '<b>Pierna</b>', d: [9, 2, 'x', 2], m: 9999, i: 'extrema', x: [['Sentadilla"><script>', 999, '10', 9999, -5, 99999, 'ok'], ['', 3]] }] };
  const p = decodeRoutines('#rutina=' + enc(JSON.stringify(evil)));
  assert.ok(!/[<>"]/.test(p.from + p.routines[0].name + p.routines[0].items[0].name));
  const r = p.routines[0];
  assert.equal(r.sid, '');
  assert.deepEqual(r.days, [2]);
  assert.equal(r.mins, 300);
  assert.equal(r.intensity, 'moderada');
  assert.equal(r.items.length, 1); // el ejercicio sin nombre se descarta
  assert.deepEqual([r.items[0].sets, r.items[0].kg, r.items[0].mins, r.items[0].rest], [20, 500, 0, 900]);
});
