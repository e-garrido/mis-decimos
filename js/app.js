import { TABLA_2026, normalizaNumero, evaluarCartera } from './premios.js';
import { cargar, guardar, sanear, nuevoId, aJson } from './almacen.js';
import { euros, el } from './formato.js';
import { construirBillete, construirTira } from './billete.js';
import { confirmar } from './modal.js';

const $ = (sel) => document.querySelector(sel);

// Sube con cada despliegue: sirve para saber de un vistazo qué versión corre.
const VERSION_APP = 8;

// Lista compartida: quien entre sin papeletas propias se encuentra las de casa
// ya cargadas, sin tener que importar nada.
const LISTA_COMPARTIDA = 'decimos-iniciales.json';

let estado = cargar();
let editando = null;
let primerPintado = false;

/* ---------- Definición de las dos tablas de la vista Sorteo ---------- */

const FILAS_SORTEO = [
  { clave: 'primero', etiqueta: '1.º premio (El Gordo)', dotacion: 'primero', gordo: true },
  { clave: 'segundo', etiqueta: '2.º premio', dotacion: 'segundo' },
  { clave: 'tercero', etiqueta: '3.º premio', dotacion: 'tercero' },
  { clave: 'cuartos', etiqueta: '4.º premios', cantidad: 2, dotacion: 'cuarto' },
  { clave: 'quintos', etiqueta: '5.º premios', cantidad: 8, dotacion: 'quinto' },
];

const FILAS_TABLA = [
  ['primero', '1.º premio (El Gordo)'],
  ['segundo', '2.º premio'],
  ['tercero', '3.º premio'],
  ['cuarto', '4.º premios'],
  ['quinto', '5.º premios'],
  ['aproxPrimero', 'Aproximación al 1.º'],
  ['aproxSegundo', 'Aproximación al 2.º'],
  ['aproxTercero', 'Aproximación al 3.º'],
  ['centena', 'Centena'],
  ['terminacion', 'Dos últimas cifras'],
  ['pedrea', 'Pedrea'],
  ['reintegro', 'Reintegro'],
];

/** Compara dos papeletas por su número, de menor a mayor. */
const porNumero = (x, y) => {
  const nx = normalizaNumero(x.numero, estado.tabla.maxNumero) || String(x.numero || '');
  const ny = normalizaNumero(y.numero, estado.tabla.maxNumero) || String(y.numero || '');
  return nx.localeCompare(ny, 'es', { numeric: true });
};

const opcionesBillete = () => ({
  precioDecimo: estado.tabla.precioDecimo,
  anio: estado.tabla.anio,
});

/* ---------- Lista compartida ---------- */

async function traerListaCompartida() {
  const res = await fetch(`${LISTA_COMPARTIDA}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('no disponible');
  const crudo = await res.json();
  const limpio = sanear({
    decimos: Array.isArray(crudo) ? crudo : crudo.decimos,
    sorteo: crudo.sorteo,
  });
  return { decimos: limpio.decimos, sorteo: limpio.sorteo, sello: String(crudo.actualizado || '') };
}

/**
 * Sincroniza con la lista compartida en cada arranque.
 *
 * Se guía por la marca de tiempo del archivo: mientras no cambie no se toca
 * nada, y en cuanto cambia se traen los números del sorteo. Antes solo se
 * cargaba cuando el sorteo local estaba vacío, y eso dejaba anclado al que ya
 * tuviera una versión antigua: el 22 por la tarde los resultados cambian
 * varias veces y nadie los recibía.
 *
 * Las papeletas no se pisan nunca: solo se traen si no hay ninguna.
 */
async function sincronizarListaCompartida() {
  let compartida;
  try {
    compartida = await traerListaCompartida();
  } catch {
    return; // sin lista o sin conexión: se apunta a mano
  }

  const nuevaVersion = compartida.sello && compartida.sello !== estado.selloCompartida;
  const avisos = [];

  if (!estado.decimos.length && compartida.decimos.length) {
    estado.decimos = compartida.decimos;
    avisos.push(`${compartida.decimos.length} papeletas`);
  }
  if (algunPremioEn(compartida.sorteo)
      && (nuevaVersion || !hayAlgunPremioCantado())) {
    estado.sorteo = compartida.sorteo;
    const n = estado.sorteo.pedrea.length;
    avisos.push(n ? `los resultados del sorteo, con ${n} números de pedrea` : 'los resultados del sorteo');
  }

  estado.selloCompartida = compartida.sello;
  if (!avisos.length) { persistir(); return; }

  persistir();
  pintarSorteo();
  pintarPedrea();
  pintarTodo();
  mensaje('aviso-copia', `Actualizado desde la lista compartida: ${avisos.join(' y ')}.`);
}

async function recargarListaCompartida() {
  let compartida;
  try {
    compartida = await traerListaCompartida();
  } catch {
    mensaje('aviso-copia', 'No se ha podido traer la lista compartida.', true);
    return;
  }
  if (!compartida.decimos.length && !algunPremioEn(compartida.sorteo)) {
    mensaje('aviso-copia', 'La lista compartida está vacía.', true);
    return;
  }
  if (estado.decimos.length || hayAlgunPremioCantado()) {
    const vale = await confirmar({
      titulo: '¿Traer la lista compartida?',
      texto: `Trae ${compartida.decimos.length} papeletas y los números del sorteo, `
        + 'y sustituirá lo que tengas ahora.',
      aceptar: 'Traerla',
      peligro: true,
    });
    if (!vale) return;
  }
  if (compartida.decimos.length) estado.decimos = compartida.decimos;
  if (algunPremioEn(compartida.sorteo)) estado.sorteo = compartida.sorteo;
  estado.selloCompartida = compartida.sello;
  persistir();
  pintarSorteo();
  pintarPedrea();
  pintarTodo();
  mensaje('aviso-copia', 'Lista compartida al día.');
}

/* ---------- Guardado ---------- */

function persistir() {
  if (!guardar(estado)) {
    mensaje('aviso-copia', 'No se han podido guardar los cambios en este navegador.', true);
  }
}

function mensaje(id, texto, esError = false) {
  const nodo = document.getElementById(id);
  if (!nodo) return;
  nodo.textContent = texto;
  nodo.toggleAttribute('data-error', Boolean(esError));
}

/* ---------- Vista previa del formulario ---------- */

function pintarVistaPrevia() {
  const numero = $('#campo-numero').value.replace(/\D/g, '');
  const aportacion = Number($('#campo-aportacion').value) || 0;
  const nota = $('#campo-nota').value.trim();

  const billete = construirBillete(
    { numero, aportacion, nota },
    { ...opcionesBillete(), vistaPrevia: true, etiqueta: 'div' },
  );
  $('#vista-previa').replaceChildren(billete);
}

/* ---------- Vista: mis décimos ---------- */

function pintarDecimos() {
  const lista = $('#lista-decimos');
  lista.replaceChildren();

  const jugado = estado.decimos.reduce((s, d) => s + d.aportacion, 0);
  $('#total-jugado').textContent = euros(jugado);
  $('#glosa-cartera').textContent = estado.decimos.length
    ? `jugados en ${estado.decimos.length} ${estado.decimos.length === 1 ? 'papeleta' : 'papeletas'}`
    : 'sin décimos todavía';
  $('#contador-decimos').textContent = estado.decimos.length || '';
  $('#vacio-decimos').hidden = estado.decimos.length > 0;
  // Con la lista ya empezada, el formulario estorba: se pliega y la lista manda.
  if (!primerPintado && estado.decimos.length) $('#caja-formulario').open = false;
  primerPintado = true;

  // De menor a mayor: con veinte papeletas encima de la mesa, buscar un número
  // en orden de llegada es imposible.
  for (const d of [...estado.decimos].sort(porNumero)) {
    const editar = el('button', { type: 'button', texto: 'Editar' });
    editar.addEventListener('click', () => empezarEdicion(d.id));
    const borrar = el('button', { type: 'button', texto: 'Borrar', 'data-peligro': '' });
    borrar.addEventListener('click', () => borrarDecimo(d));

    const tira = construirTira(
      { ...d, numero: normalizaNumero(d.numero, estado.tabla.maxNumero) || d.numero },
      { precioDecimo: estado.tabla.precioDecimo, acciones: [editar, borrar] },
    );
    lista.append(el('li', {}, [tira]));
  }
}

async function borrarDecimo(d) {
  const num = normalizaNumero(d.numero, estado.tabla.maxNumero) || d.numero;
  const entero = d.aportacion >= estado.tabla.precioDecimo;
  const vale = await confirmar({
    titulo: `¿Borrar el ${num}?`,
    texto: `Se va ${entero ? 'el décimo entero' : `tu participación`} de ${euros(d.aportacion)}`
      + `${d.nota ? ` (${d.nota})` : ''}. Esto no se puede deshacer.`,
    aceptar: 'Borrar',
    peligro: true,
  });
  if (!vale) return;
  estado.decimos = estado.decimos.filter((x) => x.id !== d.id);
  if (editando === d.id) cancelarEdicion();
  persistir();
  pintarTodo();
}

function empezarEdicion(id) {
  const d = estado.decimos.find((x) => x.id === id);
  if (!d) return;
  editando = id;
  $('#campo-numero').value = d.numero;
  $('#campo-aportacion').value = d.aportacion;
  $('#campo-nota').value = d.nota;
  $('#titulo-formulario').textContent = 'Editar la papeleta';
  $('#caja-formulario').open = true;
  $('#boton-guardar').textContent = 'Guardar cambios';
  $('#boton-cancelar').hidden = false;
  marcarRapido(d.aportacion);
  pintarVistaPrevia();
  irA('vista-decimos');
  $('#campo-numero').focus();
}

function cancelarEdicion() {
  editando = null;
  $('#formulario-decimo').reset();
  $('#titulo-formulario').textContent = 'Añadir una papeleta';
  $('#boton-guardar').textContent = 'Guardar';
  $('#boton-cancelar').hidden = true;
  marcarRapido(null);
  mensaje('aviso-formulario', '');
  pintarVistaPrevia();
}

function marcarRapido(cantidad) {
  for (const b of $('#rapidos-aportacion').children) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.euros) === Number(cantidad)));
  }
}

/* ---------- Vista: sorteo ---------- */

function nuevaEntrada(def, i, caja) {
  const entrada = el('input', {
    id: `sorteo-${def.clave}-${i}`,
    type: 'text',
    inputmode: 'numeric',
    maxlength: '5',
    autocomplete: 'off',
    placeholder: '00000',
    clase: 'numero-grande',
  });
  entrada.value = def.cantidad ? (estado.sorteo[def.clave][i] || '') : estado.sorteo[def.clave];
  entrada.addEventListener('input', () => {
    const limpio = entrada.value.replace(/\D/g, '').slice(0, 5);
    if (entrada.value !== limpio) entrada.value = limpio;
    if (def.cantidad) estado.sorteo[def.clave][i] = limpio;
    else estado.sorteo[def.clave] = limpio;
    persistir();
    pintarResultado();
    // Al llenar el último hueco aparece el siguiente, sin repintar ni perder el foco.
    if (limpio && def.cantidad
        && entrada === caja.lastElementChild
        && caja.children.length < def.cantidad) {
      nuevaEntrada(def, caja.children.length, caja);
    }
  });
  caja.append(entrada);
  return entrada;
}

function pintarSorteo() {
  const cont = $('#premios-sorteo');
  cont.replaceChildren();

  for (const def of FILAS_SORTEO) {
    const fila = el('div', { clase: 'premio-fila' });
    if (def.gordo) fila.setAttribute('data-gordo', '');
    const cantidad = def.cantidad || 1;
    fila.append(el('label', { for: `sorteo-${def.clave}-0`, texto: def.etiqueta }));

    const caja = el('div', { clase: 'varios' });
    // Solo se enseñan los huecos rellenos más uno: ocho cajas vacías de quintos
    // convierten la pantalla en un pasillo.
    const rellenos = def.cantidad ? estado.sorteo[def.clave].filter(Boolean).length : 0;
    const visibles = def.cantidad ? Math.min(cantidad, rellenos + 1) : 1;
    for (let i = 0; i < visibles; i += 1) nuevaEntrada(def, i, caja);
    fila.append(caja);

    fila.append(el('span', {
      clase: 'dotacion',
      texto: `${euros(estado.tabla[def.dotacion])} por décimo`,
    }));
    cont.append(fila);
  }
}

function pintarTablaImportes() {
  const cont = $('#tabla-importes');
  cont.replaceChildren();
  for (const [clave, etiqueta] of FILAS_TABLA) {
    const id = `importe-${clave}`;
    const entrada = el('input', { id, type: 'number', min: '0', step: '1', inputmode: 'numeric' });
    entrada.value = estado.tabla[clave];
    entrada.addEventListener('change', () => {
      const v = Number(entrada.value);
      estado.tabla[clave] = Number.isFinite(v) && v >= 0 ? v : TABLA_2026[clave];
      entrada.value = estado.tabla[clave];
      persistir();
      pintarSorteo();
      pintarResultado();
    });
    cont.append(el('div', {}, [el('label', { for: id, texto: etiqueta }), entrada]));
  }
}

function pintarPedrea() {
  $('#campo-pedrea').value = estado.sorteo.pedrea.join(' ');
  actualizarContadorPedrea();
}

function actualizarContadorPedrea() {
  const n = estado.sorteo.pedrea.length;
  mensaje('aviso-pedrea', n ? `${n} ${n === 1 ? 'número' : 'números'} en la pedrea.` : '');
}

/* ---------- Vista: resultado ---------- */

function algunPremioEn(s) {
  if (!s) return false;
  return Boolean(
    s.primero || s.segundo || s.tercero
    || (s.cuartos || []).some(Boolean) || (s.quintos || []).some(Boolean)
    || (s.pedrea || []).length,
  );
}

const hayAlgunPremioCantado = () => algunPremioEn(estado.sorteo);

function pintarResultado() {
  const { detalle, jugado, ganado, balance, premiados } = evaluarCartera(
    estado.decimos, estado.sorteo, estado.tabla,
  );

  $('#marcador').toggleAttribute('data-hay-premio', ganado > 0);
  $('#total-ganado').textContent = euros(ganado);

  const balanceNodo = $('#balance-texto');
  balanceNodo.replaceChildren();
  if (estado.decimos.length) {
    balanceNodo.append(document.createTextNode(`Has jugado ${euros(jugado)}. `));
    if (!hayAlgunPremioCantado()) {
      balanceNodo.append(document.createTextNode('Aún no has apuntado ningún número premiado.'));
    } else if (balance > 0) {
      balanceNodo.append(el('b', { texto: `Ganas ${euros(balance)} limpios.` }));
    } else if (balance === 0) {
      balanceNodo.append(el('b', { texto: 'Recuperas justo lo jugado.' }));
    } else {
      balanceNodo.append(el('b', { texto: `Te faltan ${euros(-balance)} para recuperarlo.` }));
    }
  }

  $('#titulo-resultado').textContent = premiados
    ? `Premiadas: ${premiados} de ${detalle.length}`
    : 'Una por una';

  const lista = $('#lista-resultado');
  lista.replaceChildren();
  $('#vacio-resultado').hidden = detalle.length > 0;

  // Primero lo más premiado; a igualdad de premio, por número. Sin ese desempate
  // la lista quedaba en orden de llegada mientras no hubiera nada cantado.
  const ordenado = [...detalle].sort((x, y) => (y.ganado - x.ganado) || porNumero(x, y));

  for (const d of ordenado) {
    const tira = construirTira(
      { numero: d.numero || '', aportacion: d.aportacion, nota: d.nota },
      { precioDecimo: estado.tabla.precioDecimo, resultado: d },
    );
    tira.setAttribute('data-estado', d.ganado > 0 ? 'premiado' : 'sin-premio');

    if (!d.premios.length) {
      lista.append(el('li', {}, [tira]));
      continue;
    }

    // Con premio, el desglose se despliega al tocar: en una lista de veinte,
    // veinte desgloses abiertos no hay quien los lea.
    const desglose = el('ul', { clase: 'desglose' });
    for (const p of d.premios) {
      desglose.append(el('li', {}, [
        el('span', { texto: `${p.concepto}, ${euros(p.importe)} al décimo` }),
        el('span', { clase: 'importe', texto: euros(p.tuyo) }),
      ]));
    }
    if (d.premios.length > 1) {
      desglose.append(el('li', { clase: 'total' }, [
        el('span', { texto: 'Total para ti' }),
        el('span', { clase: 'importe', texto: euros(d.ganado) }),
      ]));
    }

    const caja = el('details', { clase: 'caja-tira' }, [
      el('summary', {}, [tira]),
      el('div', { clase: 'tira-ampliada' }, [desglose]),
    ]);
    lista.append(el('li', {}, [caja]));
  }
}

/* ---------- Navegación ---------- */

const VISTAS = ['vista-decimos', 'vista-sorteo', 'vista-resultado'];

function mostrar(idVista) {
  const destino = VISTAS.includes(idVista) ? idVista : VISTAS[0];
  for (const v of document.querySelectorAll('.vista')) {
    v.toggleAttribute('data-activa', v.id === destino);
  }
  for (const b of document.querySelectorAll('.barra button')) {
    if (b.dataset.vista === destino) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}

/** Cambia de vista dejando rastro en el historial: el botón atrás vuelve. */
function irA(idVista) {
  const trozo = idVista.replace('vista-', '');
  if (location.hash.slice(1) !== trozo) location.hash = trozo;
  else mostrar(idVista);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

const desdeHash = () => mostrar(`vista-${location.hash.slice(1) || 'decimos'}`);

/* ---------- Arranque ---------- */

function pintarTodo() {
  pintarDecimos();
  pintarResultado();
  pintarVistaPrevia();
}

function conectar() {
  $('#subtitulo').textContent = `Sorteo extraordinario del 22 de diciembre de ${estado.tabla.anio}`;
  $('#version-app').textContent = `Versión ${VERSION_APP}`;

  $('#formulario-decimo').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const numero = normalizaNumero($('#campo-numero').value, estado.tabla.maxNumero);
    if (!numero) {
      mensaje('aviso-formulario', `Escribe un número de 5 cifras, del 00000 al ${estado.tabla.maxNumero}.`, true);
      $('#campo-numero').focus();
      return;
    }
    const aportacion = Number($('#campo-aportacion').value);
    if (!Number.isFinite(aportacion) || aportacion <= 0 || aportacion > estado.tabla.precioDecimo) {
      mensaje('aviso-formulario', `Pon lo que has puesto, entre 0,01 € y ${estado.tabla.precioDecimo} €.`, true);
      $('#campo-aportacion').focus();
      return;
    }
    const nota = $('#campo-nota').value.trim().slice(0, 80);

    if (editando) {
      const d = estado.decimos.find((x) => x.id === editando);
      if (d) Object.assign(d, { numero, aportacion, nota });
      cancelarEdicion();
      mensaje('aviso-formulario', `Guardado el ${numero}.`);
    } else {
      estado.decimos.push({ id: nuevoId(), numero, aportacion, nota });
      $('#formulario-decimo').reset();
      marcarRapido(null);
      mensaje('aviso-formulario', `Apuntado el ${numero} con ${euros(aportacion)}.`);
      $('#campo-numero').focus();
    }
    persistir();
    pintarTodo();
  });

  $('#boton-cancelar').addEventListener('click', cancelarEdicion);

  for (const id of ['#campo-numero', '#campo-aportacion', '#campo-nota']) {
    $(id).addEventListener('input', (ev) => {
      if (id === '#campo-numero') {
        const limpio = ev.target.value.replace(/\D/g, '').slice(0, 5);
        if (ev.target.value !== limpio) ev.target.value = limpio;
      }
      if (id === '#campo-aportacion') marcarRapido(ev.target.value);
      pintarVistaPrevia();
    });
  }

  $('#rapidos-aportacion').addEventListener('click', (ev) => {
    const boton = ev.target.closest('button[data-euros]');
    if (!boton) return;
    $('#campo-aportacion').value = boton.dataset.euros;
    marcarRapido(boton.dataset.euros);
    pintarVistaPrevia();
  });

  $('#campo-pedrea').addEventListener('input', (ev) => {
    const numeros = (ev.target.value.match(/\d{1,5}/g) || [])
      .map((n) => normalizaNumero(n, estado.tabla.maxNumero))
      .filter(Boolean);
    estado.sorteo.pedrea = [...new Set(numeros)];
    persistir();
    actualizarContadorPedrea();
    pintarResultado();
  });

  $('#boton-limpiar-sorteo').addEventListener('click', async () => {
    const vale = await confirmar({
      titulo: '¿Borrar los números del sorteo?',
      texto: 'Se van todos los premios que has apuntado, la pedrea incluida. '
        + 'Tus papeletas no se tocan.',
      aceptar: 'Borrar los números',
      peligro: true,
    });
    if (!vale) return;
    estado.sorteo = sanear({}).sorteo;
    persistir();
    pintarSorteo();
    pintarPedrea();
    pintarResultado();
  });

  $('#boton-restaurar-tabla').addEventListener('click', () => {
    estado.tabla = { ...TABLA_2026 };
    persistir();
    pintarTablaImportes();
    pintarSorteo();
    pintarTodo();
  });

  for (const b of document.querySelectorAll('.barra button')) {
    b.addEventListener('click', () => irA(b.dataset.vista));
  }

  window.addEventListener('hashchange', desdeHash);
  desdeHash();

  $('#boton-exportar').addEventListener('click', () => {
    const blob = new Blob([aJson(estado)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), {
      href: url,
      download: `mis-decimos-${new Date().toISOString().slice(0, 10)}.json`,
    });
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    mensaje('aviso-copia', 'Copia descargada.');
  });

  $('#boton-importar').addEventListener('click', () => $('#campo-fichero').click());
  $('#boton-compartida').addEventListener('click', recargarListaCompartida);

  $('#campo-fichero').addEventListener('change', async (ev) => {
    const fichero = ev.target.files?.[0];
    ev.target.value = '';
    if (!fichero) return;
    try {
      const datos = sanear(JSON.parse(await fichero.text()));
      const vale = await confirmar({
        titulo: '¿Restaurar esta copia?',
        texto: `Trae ${datos.decimos.length} papeletas y sustituirá las `
          + `${estado.decimos.length} que tienes ahora, junto con los números del sorteo.`,
        aceptar: 'Restaurar',
        peligro: true,
      });
      if (!vale) return;
      estado = datos;
      persistir();
      pintarSorteo();
      pintarTablaImportes();
      pintarPedrea();
      pintarTodo();
      mensaje('aviso-copia', `Restauradas ${datos.decimos.length} papeletas.`);
    } catch {
      mensaje('aviso-copia', 'Ese archivo no es una copia válida.', true);
    }
  });
}

pintarSorteo();
pintarTablaImportes();
pintarPedrea();
pintarTodo();
conectar();
sincronizarListaCompartida();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* sin conexión o file:// */ });
  });
}
