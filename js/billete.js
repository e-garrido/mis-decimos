// Dibuja un décimo o una participación con el aspecto del papel de verdad.
//
// Un décimo entero y una participación son dos objetos distintos en la calle:
// el décimo es el billete oficial de 20 €, y la participación es la papeleta
// que reparte el bar o la peña, con su nombre arriba. La app los dibuja así.

import { euros, el } from './formato.js';

const ROSETA = '\u2726';

function cajetin(rotulo, valor, destacado = false) {
  const caja = el('div', { clase: 'cajetin' }, [
    el('span', { clase: 'rotulo', texto: rotulo }),
    el('span', { clase: 'valor', texto: valor }),
  ]);
  if (destacado) caja.setAttribute('data-destacado', '');
  return caja;
}

const reglaOro = () => el('div', { clase: 'regla-oro' }, [el('span', { texto: ROSETA })]);

/** Lo tecleado se imprime en tinta; lo que falta queda a la espera. */
function numeroImpreso(numero) {
  const cifras = String(numero || '').replace(/\D/g, '').slice(0, 5);
  const nodo = el('div', { clase: 'billete-numero' });
  if (cifras.length === 5) {
    nodo.textContent = cifras;
  } else {
    if (cifras) nodo.append(el('span', { texto: cifras }));
    nodo.append(el('span', { clase: 'pendiente', texto: '0'.repeat(5 - cifras.length) }));
  }
  return nodo;
}

/**
 * @param {object} datos       { numero, aportacion, nota }
 * @param {object} opciones    { precioDecimo, anio, resultado, vistaPrevia, etiqueta }
 * @returns {HTMLLIElement|HTMLDivElement}
 */
export function construirBillete(datos, opciones = {}) {
  const {
    precioDecimo = 20,
    anio = 2026,
    resultado = null,
    vistaPrevia = false,
    etiqueta = 'li',
  } = opciones;

  const aportacion = Number(datos.aportacion) || 0;
  // En la vista previa, mientras no digas cuánto pones, enseñamos el décimo:
  // es el objeto canónico, y al escribir tu parte se convierte en participación.
  const entero = aportacion >= precioDecimo || (vistaPrevia && aportacion === 0);
  const nota = (datos.nota || '').trim();
  const numero = datos.numero || '';

  const billete = el(etiqueta, { clase: 'billete' });
  billete.setAttribute('data-tipo', entero ? 'decimo' : 'participacion');

  if (entero) {
    billete.append(
      el('div', { clase: 'billete-cabecera' }, [
        el('div', { clase: 'billete-sello', texto: 'Lotería Nacional' }),
        el('div', { clase: 'billete-sorteo', texto: 'Sorteo extraordinario de Navidad' }),
      ]),
      reglaOro(),
      numeroImpreso(numero),
      el('div', { clase: 'billete-cajetines' }, [
        cajetin('Décimo', euros(precioDecimo)),
        cajetin('Sorteo', `22 dic ${anio}`),
      ]),
    );
  } else {
    billete.append(el('div', { clase: 'banda-participacion', texto: 'Participación' }));
    if (nota) {
      billete.append(el('div', { clase: 'quien', texto: nota }));
    } else if (vistaPrevia) {
      billete.append(el('div', { clase: 'quien', texto: '¿Con quién va?', style: 'opacity:.4' }));
    }
    billete.append(
      el('div', { clase: 'juega', texto: 'juega el número' }),
      numeroImpreso(numero),
      reglaOro(),
      el('div', { clase: 'billete-cajetines' }, [
        cajetin('Participas con', aportacion ? euros(aportacion) : '—', true),
        cajetin('De un décimo de', euros(precioDecimo)),
      ]),
    );
  }

  if (resultado) billete.append(premioCantado(resultado, entero));

  return billete;
}

function premioCantado(resultado, entero) {
  const bloque = el('div', { clase: 'premio-cantado' });
  if (resultado.ganado > 0) {
    bloque.append(
      el('span', { clase: 'rotulo', texto: entero ? 'Te ha tocado' : 'Te corresponden' }),
      el('div', { clase: 'importe', texto: euros(resultado.ganado) }),
    );
  } else {
    bloque.append(el('div', { clase: 'importe', texto: 'Sin premio' }));
  }
  return bloque;
}

/** El talón de abajo: ya no es el billete, es la app. */
export function construirTalon(hijos) {
  return el('div', { clase: 'billete-talon' }, hijos.filter(Boolean));
}

/* ====================================================================
   La tira: la misma papeleta, pero para una lista larga
   ==================================================================== */

/** En una tira no cabe "Dos últimas cifras del 3.º premio". */
function resumenConcepto(concepto) {
  if (!concepto) return 'sin premio';
  if (concepto.startsWith('1.º premio')) return 'El Gordo';
  if (concepto.startsWith('Dos últimas cifras')) return 'Terminación';
  if (concepto.startsWith('Centena')) return 'Centena';
  if (concepto.startsWith('Aproximación')) return 'Aproximación';
  return concepto;
}

/**
 * Versión compacta, pensada para ver veinte de golpe en el móvil.
 * Conserva el papel y el lomo de color que distingue décimo de participación.
 *
 * @param {object} datos    { numero, aportacion, nota }
 * @param {object} opciones { precioDecimo, resultado, acciones }
 */
export function construirTira(datos, opciones = {}) {
  const { precioDecimo = 20, resultado = null, acciones = null } = opciones;

  const aportacion = Number(datos.aportacion) || 0;
  const entero = aportacion >= precioDecimo;
  const nota = (datos.nota || '').trim();

  const tira = el('div', { clase: 'tira' });
  tira.setAttribute('data-tipo', entero ? 'decimo' : 'participacion');

  const derecha = resultado
    ? el('span', { clase: 'tira-premio', texto: euros(resultado.ganado) })
    : el('span', { clase: 'tira-importe', texto: euros(aportacion) });

  tira.append(
    el('span', { clase: 'tira-numero', texto: datos.numero || '—' }),
    derecha,
  );

  const porDefecto = entero ? 'décimo entero' : `participación de ${euros(precioDecimo)}`;
  tira.append(el('span', { clase: 'tira-quien', texto: nota || porDefecto }));

  if (acciones) {
    tira.append(el('span', { clase: 'tira-acciones' }, acciones));
  } else if (resultado) {
    // A la derecha solo cabe lo corto; el concepto entero está en el desglose.
    const cuantos = resultado.premios.length;
    const cola = cuantos > 1
      ? `${cuantos} premios`
      : resumenConcepto(resultado.premios[0]?.concepto);
    tira.append(el('span', {
      clase: 'tira-detalle',
      texto: `${euros(aportacion)} · ${cola}`.replace(' · ', ' en '),
    }));
  }

  return tira;
}
