import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TABLA_2026, sorteoVacio, normalizaNumero,
  evaluarNumero, evaluarParticipacion, evaluarCartera,
} from '../js/premios.js';

const T = TABLA_2026;
const total = (numero, sorteo) => evaluarNumero(numero, sorteo).porDecimo;
const conceptos = (numero, sorteo) => evaluarNumero(numero, sorteo).premios.map((p) => p.concepto);

// Sorteo de referencia para la mayoria de los casos.
const sorteo = {
  ...sorteoVacio(),
  primero: '12345',
  segundo: '54321',
  tercero: '70311',
  cuartos: ['04536', '88010'],
  quintos: ['11111', '22222'],
  pedrea: ['60606', '70707'],
};

test('normaliza numeros a cinco cifras', () => {
  assert.equal(normalizaNumero('5'), '00005');
  assert.equal(normalizaNumero('00000'), '00000');
  assert.equal(normalizaNumero(12345), '12345');
  assert.equal(normalizaNumero('99999'), '99999');
});

test('rechaza numeros invalidos', () => {
  assert.equal(normalizaNumero(''), null);
  assert.equal(normalizaNumero('abc'), null);
  assert.equal(normalizaNumero('123456'), null);
  assert.equal(normalizaNumero('-1'), null);
  assert.equal(normalizaNumero('12 34'), null);
});

test('el numero del Gordo cobra solo el primer premio, sin reintegro ni centena', () => {
  assert.deepEqual(conceptos('12345', sorteo), ['1.º premio (El Gordo)']);
  assert.equal(total('12345', sorteo), 400000);
});

test('segundo, tercero y cuartos premios', () => {
  assert.equal(total('54321', sorteo), T.segundo);
  assert.equal(total('70311', sorteo), T.tercero);
  assert.equal(total('04536', sorteo), T.cuarto);
  assert.equal(total('88010', sorteo), T.cuarto);
});

test('un cuarto premio tampoco cobra reintegro ni centena', () => {
  // 04536 no termina en 5, pero probamos uno que si: cuarto premio 88015.
  const s = { ...sorteo, cuartos: ['88015', '04536'] };
  assert.deepEqual(conceptos('88015', s), ['4.º premio']);
});

test('un quinto premio SI acumula el reintegro del Gordo', () => {
  // 11115 es quinto premio y termina en 5, igual que el Gordo 12345.
  const s = { ...sorteo, quintos: ['11115'] };
  const c = conceptos('11115', s);
  assert.deepEqual(c, ['5.º premio', 'Reintegro']);
  assert.equal(total('11115', s), T.quinto + T.reintegro);
});

test('aproximaciones al Gordo, y acumulan su centena', () => {
  // 12344 y 12346 son vecinos del Gordo 12345 y estan en su misma centena.
  for (const n of ['12344', '12346']) {
    const c = conceptos(n, sorteo);
    assert.ok(c.includes('Aproximación al 1.º premio'), `${n} deberia tener aproximacion`);
    assert.ok(c.includes('Centena del 1.º premio'), `${n} deberia tener centena`);
    assert.equal(total(n, sorteo), T.aproxPrimero + T.centena);
  }
});

test('aproximaciones al segundo y al tercero con sus importes propios', () => {
  assert.ok(conceptos('54322', sorteo).includes('Aproximación al 2.º premio'));
  assert.ok(conceptos('70312', sorteo).includes('Aproximación al 3.º premio'));
  assert.equal(
    evaluarNumero('54322', sorteo).premios.find((p) => p.concepto.includes('2.º premio')).importe,
    T.aproxSegundo,
  );
});

test('las aproximaciones dan la vuelta entre 00000 y 99999', () => {
  const s = { ...sorteoVacio(), primero: '00000' };
  assert.ok(conceptos('99999', s).includes('Aproximación al 1.º premio'));
  assert.ok(conceptos('00001', s).includes('Aproximación al 1.º premio'));

  const s2 = { ...sorteoVacio(), primero: '99999' };
  assert.ok(conceptos('00000', s2).includes('Aproximación al 1.º premio'));
  assert.ok(conceptos('99998', s2).includes('Aproximación al 1.º premio'));
});

test('centena: los 99 restantes de la centena, incluido el 4.o premio', () => {
  assert.ok(conceptos('12300', sorteo).includes('Centena del 1.º premio'));
  assert.ok(conceptos('12399', sorteo).includes('Centena del 1.º premio'));
  assert.ok(conceptos('04500', sorteo).includes('Centena del 1.º cuarto premio'));
  assert.ok(conceptos('88099', sorteo).includes('Centena del 2.º cuarto premio'));
  // Fuera de la centena.
  assert.ok(!conceptos('12400', sorteo).includes('Centena del 1.º premio'));
});

test('los quintos premios NO generan centena', () => {
  // 11112 comparte centena con el quinto premio 11111.
  assert.deepEqual(conceptos('11112', sorteo), []);
  assert.equal(total('11112', sorteo), 0);
});

test('dos ultimas cifras del 1.o, 2.o y 3.o premio', () => {
  // Termina en 45 como el Gordo, pero en otra centena.
  const c = conceptos('99945', sorteo);
  assert.ok(c.includes('Dos últimas cifras del 1.º premio'));
  // Termina en 21 como el segundo.
  assert.ok(conceptos('99921', sorteo).includes('Dos últimas cifras del 2.º premio'));
  // Termina en 11 como el tercero.
  assert.ok(conceptos('99811', sorteo).includes('Dos últimas cifras del 3.º premio'));
});

test('los cuartos premios no generan terminacion', () => {
  // Termina en 36 como el cuarto premio 04536, en otra centena.
  assert.ok(!conceptos('99936', sorteo).some((c) => c.includes('Dos últimas')));
});

test('reintegro solo por la ultima cifra del Gordo, no del 2.o ni del 3.o', () => {
  // Gordo 12345 -> reintegro al 5. Segundo 54321 -> el 1 NO da reintegro.
  assert.ok(conceptos('99995', sorteo).includes('Reintegro'));
  assert.ok(!conceptos('99991', sorteo).includes('Reintegro'));
});

test('las categorias distintas se acumulan', () => {
  // 12315: centena del Gordo (123) + reintegro (acaba en 5) = 120.
  const c = conceptos('12315', sorteo);
  assert.deepEqual(c, ['Centena del 1.º premio', 'Reintegro']);
  assert.equal(total('12315', sorteo), T.centena + T.reintegro);
});

test('la pedrea acumula reintegro', () => {
  const s = { ...sorteo, pedrea: ['60605'] };
  assert.deepEqual(conceptos('60605', s), ['Pedrea', 'Reintegro']);
  assert.equal(total('60605', s), T.pedrea + T.reintegro);
});

test('un numero sin premio devuelve cero', () => {
  assert.equal(total('99999', sorteo), 0);
  assert.deepEqual(conceptos('99999', sorteo), []);
});

test('sorteo vacio: nadie gana nada', () => {
  assert.equal(total('12345', sorteoVacio()), 0);
});

// --- Prorrateo, que es el motivo de la app ---

test('un decimo entero se lleva el premio integro', () => {
  const r = evaluarParticipacion({ numero: '12345', aportacion: 20 }, sorteo);
  assert.equal(r.ganado, 400000);
});

test('4 euros a pachas se llevan la quinta parte', () => {
  const r = evaluarParticipacion({ numero: '12345', aportacion: 4 }, sorteo);
  assert.equal(r.factor, 0.2);
  assert.equal(r.ganado, 80000);
  assert.equal(r.premios[0].tuyo, 80000);
});

test('prorrateo del reintegro: 4 euros devuelven 4 euros', () => {
  const r = evaluarParticipacion({ numero: '99995', aportacion: 4 }, sorteo);
  assert.equal(r.ganado, 4);
});

test('prorrateo con decimales sin ruido de coma flotante', () => {
  // 3 euros de un decimo con centena (100) -> 15 euros exactos.
  const r = evaluarParticipacion({ numero: '12315', aportacion: 3 }, sorteo);
  assert.equal(r.ganado, 18); // 120 * 3/20 = 18
  // 0,10 euros del Gordo -> 2.000
  assert.equal(evaluarParticipacion({ numero: '12345', aportacion: 0.1 }, sorteo).ganado, 2000);
});

test('la cartera suma jugado, ganado y balance', () => {
  const decimos = [
    { id: 'a', numero: '12345', aportacion: 4 },   // Gordo -> 80.000
    { id: 'b', numero: '99999', aportacion: 20 },  // nada
    { id: 'c', numero: '99995', aportacion: 10 },  // reintegro -> 10
  ];
  const r = evaluarCartera(decimos, sorteo);
  assert.equal(r.jugado, 34);
  assert.equal(r.ganado, 80010);
  assert.equal(r.balance, 79976);
  assert.equal(r.premiados, 2);
});

test('la cartera vacia no rompe nada', () => {
  const r = evaluarCartera([], sorteo);
  assert.deepEqual([r.jugado, r.ganado, r.balance, r.premiados], [0, 0, 0, 0]);
});

test('un numero invalido en la cartera no suma premio pero si lo jugado', () => {
  const r = evaluarCartera([{ id: 'x', numero: 'xxx', aportacion: 5 }], sorteo);
  assert.equal(r.jugado, 5);
  assert.equal(r.ganado, 0);
});
