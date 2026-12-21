// Motor de premios de la Loteria de Navidad.
// Puro: sin DOM, sin almacenamiento. Probado en test/premios.test.mjs
//
// Reglas segun el programa oficial de premios publicado por el Estado:
//  - Centenas: se derivan del 1.o, 2.o, 3.o y de los DOS cuartos premios.
//  - Aproximaciones y dos ultimas cifras: solo del 1.o, 2.o y 3.o.
//  - Reintegro: solo por la ultima cifra del 1.o premio.
//  - De centena, terminacion y reintegro quedan exceptuados los numeros
//    agraciados con los premios 1.o, 2.o, 3.o o cuartos. Los quintos y la
//    pedrea SI los cobran.

export const TABLA_2026 = Object.freeze({
  anio: 2026,
  precioDecimo: 20,
  maxNumero: 99999,
  primero: 400000,
  segundo: 125000,
  tercero: 50000,
  cuarto: 20000,
  quinto: 6000,
  aproxPrimero: 2000,
  aproxSegundo: 1250,
  aproxTercero: 960,
  centena: 100,
  terminacion: 100,
  pedrea: 100,
  reintegro: 20,
});

export function sorteoVacio() {
  return {
    primero: '',
    segundo: '',
    tercero: '',
    cuartos: ['', ''],
    quintos: ['', '', '', '', '', '', '', ''],
    pedrea: [],
  };
}

/** Normaliza a 5 cifras. Devuelve null si no es un numero valido del sorteo. */
export function normalizaNumero(valor, maxNumero = TABLA_2026.maxNumero) {
  if (valor === null || valor === undefined) return null;
  const limpio = String(valor).trim();
  if (!/^[0-9]{1,5}$/.test(limpio)) return null;
  const n = Number.parseInt(limpio, 10);
  if (n > maxNumero) return null;
  return String(n).padStart(5, '0');
}

const premio = (concepto, importe) => ({ concepto, importe });

function vecinos(base, maxNumero) {
  const total = maxNumero + 1;
  const n = Number.parseInt(base, 10);
  return [
    String((n - 1 + total) % total).padStart(5, '0'),
    String((n + 1) % total).padStart(5, '0'),
  ];
}

/**
 * Evalua un numero contra el sorteo.
 * @returns {{numero: string|null, premios: {concepto: string, importe: number}[], porDecimo: number}}
 */
export function evaluarNumero(numero, sorteo, tabla = TABLA_2026) {
  const max = tabla.maxNumero ?? TABLA_2026.maxNumero;
  const num = normalizaNumero(numero, max);
  const premios = [];
  if (!num) return { numero: null, premios, porDecimo: 0 };

  const N = (v) => normalizaNumero(v, max);
  const s = sorteo || sorteoVacio();
  const pri = N(s.primero);
  const seg = N(s.segundo);
  const ter = N(s.tercero);
  const cuartos = (s.cuartos || []).map(N).filter(Boolean);
  const quintos = (s.quintos || []).map(N).filter(Boolean);
  const pedrea = (s.pedrea || []).map(N).filter(Boolean);

  // 1. Premios mayores. Un numero solo puede ser uno de ellos.
  //    Los cuartos y anteriores bloquean centena/terminacion/reintegro.
  let bloqueaMenores = false;
  if (num === pri) {
    premios.push(premio('1.º premio (El Gordo)', tabla.primero));
    bloqueaMenores = true;
  } else if (num === seg) {
    premios.push(premio('2.º premio', tabla.segundo));
    bloqueaMenores = true;
  } else if (num === ter) {
    premios.push(premio('3.º premio', tabla.tercero));
    bloqueaMenores = true;
  } else if (cuartos.includes(num)) {
    premios.push(premio('4.º premio', tabla.cuarto));
    bloqueaMenores = true;
  } else if (quintos.includes(num)) {
    // Los quintos no quedan exceptuados: siguen cobrando reintegro y centena.
    premios.push(premio('5.º premio', tabla.quinto));
  }

  // 2. Aproximaciones (anterior y posterior) al 1.o, 2.o y 3.o.
  if (pri && vecinos(pri, max).includes(num)) {
    premios.push(premio('Aproximación al 1.º premio', tabla.aproxPrimero));
  }
  if (seg && vecinos(seg, max).includes(num)) {
    premios.push(premio('Aproximación al 2.º premio', tabla.aproxSegundo));
  }
  if (ter && vecinos(ter, max).includes(num)) {
    premios.push(premio('Aproximación al 3.º premio', tabla.aproxTercero));
  }

  // 3. Pedrea.
  if (pedrea.includes(num)) premios.push(premio('Pedrea', tabla.pedrea));

  // 4. Centena, terminacion y reintegro (salvo premios 1.o a 4.o).
  if (!bloqueaMenores) {
    const mismaCentena = (x) => Boolean(x) && x.slice(0, 3) === num.slice(0, 3);
    if (mismaCentena(pri)) premios.push(premio('Centena del 1.º premio', tabla.centena));
    if (mismaCentena(seg)) premios.push(premio('Centena del 2.º premio', tabla.centena));
    if (mismaCentena(ter)) premios.push(premio('Centena del 3.º premio', tabla.centena));
    cuartos.forEach((c, i) => {
      if (mismaCentena(c)) {
        premios.push(premio(`Centena del ${i + 1}.º cuarto premio`, tabla.centena));
      }
    });

    const mismaTerminacion = (x) => Boolean(x) && x.slice(-2) === num.slice(-2);
    if (mismaTerminacion(pri)) premios.push(premio('Dos últimas cifras del 1.º premio', tabla.terminacion));
    if (mismaTerminacion(seg)) premios.push(premio('Dos últimas cifras del 2.º premio', tabla.terminacion));
    if (mismaTerminacion(ter)) premios.push(premio('Dos últimas cifras del 3.º premio', tabla.terminacion));

    if (pri && pri.slice(-1) === num.slice(-1)) {
      premios.push(premio('Reintegro', tabla.reintegro));
    }
  }

  const porDecimo = premios.reduce((suma, p) => suma + p.importe, 0);
  return { numero: num, premios, porDecimo };
}

/** Redondeo a centimos, evitando el ruido binario de los float. */
export function aCentimos(valor) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/**
 * Evalua una participacion concreta (numero + aportacion en euros)
 * y prorratea cada premio a la parte del usuario.
 */
export function evaluarParticipacion(decimo, sorteo, tabla = TABLA_2026) {
  const base = evaluarNumero(decimo.numero, sorteo, tabla);
  const aportacion = Number(decimo.aportacion) || 0;
  const factor = aportacion / tabla.precioDecimo;
  return {
    ...base,
    id: decimo.id,
    nota: decimo.nota || '',
    aportacion,
    factor,
    premios: base.premios.map((p) => ({ ...p, tuyo: aCentimos(p.importe * factor) })),
    ganado: aCentimos(base.porDecimo * factor),
  };
}

/** Resumen de toda la coleccion: jugado, ganado y balance. */
export function evaluarCartera(decimos, sorteo, tabla = TABLA_2026) {
  const detalle = (decimos || []).map((d) => evaluarParticipacion(d, sorteo, tabla));
  const jugado = aCentimos(detalle.reduce((s, d) => s + d.aportacion, 0));
  const ganado = aCentimos(detalle.reduce((s, d) => s + d.ganado, 0));
  return {
    detalle,
    jugado,
    ganado,
    balance: aCentimos(ganado - jugado),
    premiados: detalle.filter((d) => d.ganado > 0).length,
  };
}
