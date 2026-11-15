import './setup.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readImportFile, parseRoutines, parseDiet, csvToTabs, daysIn } from '../js/importer.js';

const fixture = (name) => {
  const b = readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
  return { name, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), text: async () => b.toString('utf8') };
};
const short = (it) => `${it.name} ${it.sets}x${it.reps}${it.kg ? ` ${it.kg}kg` : ''}${it.mins ? ` ${it.mins}min` : ''}${it.rest ? ` r${it.rest}` : ''}${it.note ? ` [${it.note}]` : ''}`;

test('días: nombres, abreviaturas, rangos y "todos los días"', () => {
  assert.deepEqual(daysIn('Lunes y Jueves: Torso'), [0, 3]);
  assert.deepEqual(daysIn('lun/mié/vie'), [0, 2, 4]);
  assert.deepEqual(daysIn('Lunes a viernes'), [0, 1, 2, 3, 4]);
  assert.deepEqual(daysIn('Fin de semana'), [5, 6]);
  assert.deepEqual(daysIn('Todos los días'), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(daysIn('Press banca'), []);
});

test('rutinas desde Excel: una fila por ejercicio, con día, series, reps, peso, descanso y notas', async () => {
  const { routines } = parseRoutines(await readImportFile(fixture('rutina.xlsx')));
  assert.deepEqual(routines.map((r) => [r.name, r.days]), [['Pierna', [0]], ['Torso', [2]], ['Full body', [4]]]);
  assert.equal(short(routines[0].items[0]), 'Sentadilla 4x8-10 80kg r120 [RIR 2]');
  assert.equal(short(routines[1].items[1]), 'Remo con barra 4x10 60kg [espalda recta]');
  assert.equal(routines[2].items[0].rest, 180);
});

test('rutinas desde Word: títulos con días y ejercicios en lista', async () => {
  const { routines } = parseRoutines(await readImportFile(fixture('rutina.docx')));
  assert.deepEqual(routines.map((r) => [r.name, r.days]), [['Tren superior', [0, 3]], ['Tren inferior', [1, 4]]]);
  assert.deepEqual(routines[0].items.map(short), ['Press banca 4x8 70kg r120', 'Jalón al pecho 4x10 55kg', 'Press militar 3x12', 'Curl bíceps 3x12-15 12kg [RIR 1]']);
  assert.equal(short(routines[1].items[2]), 'Trote 0x 20min');
});

test('rutinas pegadas desde notas o WhatsApp', () => {
  const { routines } = parseRoutines(`Día 1 Pecho y tríceps
• Press banca plano 4x10
• Fondos 3 al fallo
Día 2 Espalda y bíceps
Dominadas 4 x máx
Remo con mancuerna 3x12 22,5 kg
Curl martillo 3x12 descanso 60s`);
  assert.deepEqual(routines.map((r) => r.name), ['Día 1 Pecho y tríceps', 'Día 2 Espalda y bíceps']);
  assert.equal(short(routines[0].items[1]), 'Fondos 3x [al fallo]');
  assert.equal(short(routines[1].items[1]), 'Remo con mancuerna 3x12 22.5kg');
  assert.equal(routines[1].items[2].rest, 60);
});

test('dieta desde Excel: una fila por alimento, suma calorías y macros por comida', async () => {
  const { plan, allDays } = parseDiet(await readImportFile(fixture('dieta.xlsx')));
  assert.equal(allDays, true);
  const d = plan[0];
  assert.deepEqual(d.map((m) => [m.name, m.time, m.kcal]), [['Desayuno', '08:00', 320], ['Almuerzo', '13:30', 450], ['Once', '18:00', 280], ['Cena', '21:00', 300]]);
  assert.equal(d[0].p, 13);
  assert.equal(d[0].desc, '40 g Avena\n200 ml Leche descremada\n1 unidad Plátano');
  assert.equal(plan[6].length, 4, 'sin días: toda la semana');
});

test('dieta desde Word: días, horas, calorías y alimentos en lista', async () => {
  const { plan, allDays, skipped } = parseDiet(await readImportFile(fixture('dieta.docx')));
  assert.equal(allDays, false);
  assert.deepEqual(plan[0].map((m) => [m.name, m.time, m.kcal]), [['Desayuno', '08:00', 350], ['Colación', '', 120], ['Almuerzo', '13:30', 600], ['Cena', '', 0]]);
  assert.equal(plan[0][0].desc, '2 huevos revueltos, 1 pan integral, café sin azúcar');
  assert.equal(plan[0][1].p, 15);
  assert.equal(plan[0][2].desc, '150 g de pollo a la plancha\n1 taza de arroz integral\nEnsalada libre');
  assert.deepEqual(plan[5].map((m) => m.name), ['Desayuno', 'Almuerzo']);
  assert.deepEqual(skipped, ['Plan de alimentación – Juan']);
});

test('dieta como listado simple (sin días ni nombres, solo horas)', () => {
  const { plan } = parseDiet('08:00 avena con leche\n13:00 pollo con arroz 550 kcal\n20:30 ensalada de atún');
  assert.deepEqual(plan[2].map((m) => [m.name, m.time, m.kcal, m.desc]), [['Desayuno', '08:00', 0, 'avena con leche'], ['Almuerzo', '13:00', 550, 'pollo con arroz'], ['Cena', '20:30', 0, 'ensalada de atún']]);
});

test('CSV de Excel en español (con ;) y comillas', () => {
  assert.equal(csvToTabs('Ejercicio;Series;Reps\n"Press banca; inclinado";4;10\n'), 'Ejercicio\tSeries\tReps\nPress banca; inclinado\t4\t10');
});

test('formatos antiguos se rechazan con un aviso claro', async () => {
  await assert.rejects(readImportFile({ name: 'rutina.xls' }), /antiguo/);
});
