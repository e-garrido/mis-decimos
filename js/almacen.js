// Persistencia en el propio dispositivo. Sin servidor ni cuentas.

import { TABLA_2026, sorteoVacio } from './premios.js';

const CLAVE = 'gordo.v1';

const estadoInicial = () => ({
  decimos: [],
  sorteo: sorteoVacio(),
  tabla: { ...TABLA_2026 },
  selloCompartida: '',
});

function leerBruto() {
  try {
    const crudo = localStorage.getItem(CLAVE);
    return crudo ? JSON.parse(crudo) : null;
  } catch {
    return null;
  }
}

/** Acepta datos de cualquier procedencia (copia de seguridad incluida) y los sanea. */
export function sanear(datos) {
  const base = estadoInicial();
  if (!datos || typeof datos !== 'object') return base;

  const decimos = Array.isArray(datos.decimos) ? datos.decimos : [];
  base.decimos = decimos
    .filter((d) => d && typeof d === 'object')
    .map((d) => ({
      id: typeof d.id === 'string' && d.id ? d.id : nuevoId(),
      numero: String(d.numero ?? '').replace(/\D/g, '').slice(0, 5),
      aportacion: Math.min(Math.max(Number(d.aportacion) || 0, 0), 20),
      nota: String(d.nota ?? '').slice(0, 80),
    }))
    .filter((d) => d.numero && d.aportacion > 0);

  const s = datos.sorteo && typeof datos.sorteo === 'object' ? datos.sorteo : {};
  const cifra = (v) => String(v ?? '').replace(/\D/g, '').slice(0, 5);
  base.sorteo = {
    primero: cifra(s.primero),
    segundo: cifra(s.segundo),
    tercero: cifra(s.tercero),
    cuartos: alargar(s.cuartos, 2).map(cifra),
    quintos: alargar(s.quintos, 8).map(cifra),
    pedrea: (Array.isArray(s.pedrea) ? s.pedrea : []).map(cifra).filter(Boolean),
  };

  const t = datos.tabla && typeof datos.tabla === 'object' ? datos.tabla : {};
  base.tabla = { ...TABLA_2026 };
  for (const clave of Object.keys(TABLA_2026)) {
    const valor = Number(t[clave]);
    if (Number.isFinite(valor) && valor >= 0) base.tabla[clave] = valor;
  }
  base.selloCompartida = typeof datos.selloCompartida === 'string' ? datos.selloCompartida : '';

  // Estos dos no son dotaciones y no deben quedar a cero nunca.
  if (!base.tabla.precioDecimo) base.tabla.precioDecimo = TABLA_2026.precioDecimo;
  if (!base.tabla.maxNumero) base.tabla.maxNumero = TABLA_2026.maxNumero;

  return base;
}

function alargar(lista, n) {
  const salida = Array.isArray(lista) ? lista.slice(0, n) : [];
  while (salida.length < n) salida.push('');
  return salida;
}

export function nuevoId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function cargar() {
  return sanear(leerBruto());
}

export function guardar(estado) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

export function aJson(estado) {
  return JSON.stringify({ app: 'el-gordo', version: 1, guardado: new Date().toISOString(), ...estado }, null, 2);
}
