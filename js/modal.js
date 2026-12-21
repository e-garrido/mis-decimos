// Diálogos propios, en vez de los del navegador.
// Usa <dialog> nativo: trae el foco atrapado, Esc y el fondo inerte de serie.

let dialogo;

function nodos() {
  if (!dialogo) {
    dialogo = document.getElementById('modal');
  }
  return {
    dialogo,
    titulo: document.getElementById('modal-titulo'),
    texto: document.getElementById('modal-texto'),
    aceptar: document.getElementById('modal-aceptar'),
    cancelar: document.getElementById('modal-cancelar'),
  };
}

/**
 * Pregunta y espera. Resuelve a true solo si se acepta.
 * @param {{titulo: string, texto?: string, aceptar?: string, cancelar?: string, peligro?: boolean}} opciones
 * @returns {Promise<boolean>}
 */
export function confirmar(opciones) {
  const { titulo, texto = '', aceptar = 'Aceptar', cancelar = 'Cancelar', peligro = false } = opciones;
  const n = nodos();

  // Sin <dialog> (navegador muy viejo) se cae al diálogo del sistema.
  if (!n.dialogo || typeof n.dialogo.showModal !== 'function') {
    return Promise.resolve(window.confirm(`${titulo}\n\n${texto}`.trim()));
  }

  n.titulo.textContent = titulo;
  n.texto.textContent = texto;
  n.texto.hidden = !texto;
  n.aceptar.textContent = aceptar;
  n.cancelar.hidden = cancelar === null;
  if (cancelar !== null) n.cancelar.textContent = cancelar;
  n.dialogo.toggleAttribute('data-peligro', peligro);
  n.dialogo.returnValue = '';

  return new Promise((resolve) => {
    const alCerrar = () => {
      n.dialogo.removeEventListener('close', alCerrar);
      resolve(n.dialogo.returnValue === 'si');
    };
    n.dialogo.addEventListener('close', alCerrar);
    n.dialogo.showModal();
    // En lo destructivo el foco empieza en Cancelar: un Intro de más no borra nada.
    (peligro && cancelar !== null ? n.cancelar : n.aceptar).focus();
  });
}

/** Un aviso de una sola salida. */
export function avisar(titulo, texto = '') {
  return confirmar({ titulo, texto, aceptar: 'Entendido', cancelar: null })
    .then(() => undefined);
}
