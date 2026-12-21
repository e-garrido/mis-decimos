# Diseño — PWA para gestionar décimos de la Lotería de Navidad

Fecha: 2026-12-21 · Sorteo objetivo: 22 de diciembre de 2026

## Intención y porqué

Llevar la cuenta de los décimos propios de la Lotería de Navidad, tanto los
enteros (20 €) como las participaciones ("a pachas", p. ej. 4 € de un décimo),
y el día del sorteo saber cuánto toca **sin hacer reglas de tres a mano**.
El prorrateo es justo donde la gente se equivoca: todos los premios de Navidad
se publican *por décimo*, así que la parte de cada uno es
`premio_por_décimo × aportación / 20`.

## Objetivos

- Registrar números con la aportación propia en euros y una nota de con quién va.
- Calcular, el día 22, el premio de cada décimo y la parte que corresponde al usuario.
- Aplicar bien las categorías menores (reintegro, centena, terminaciones), que son
  las que más se cuelan al calcular a ojo.
- Funcionar sin conexión y sin servidor, instalada en el móvil.

## No objetivos

- Cuentas de usuario, nube o sincronización entre dispositivos.
- Gestionar el dinero de los demás participantes de una peña (solo la parte propia,
  con una nota de texto libre para acordarse).
- Descargar automáticamente los números premiados (ver Aproximaciones).
- Cálculo de la retención de Hacienda.

## Anti-objetivos

- Que dé una cifra de premio **incorrecta**. Más vale no calcular una categoría que
  calcularla mal: por eso el resultado se muestra siempre desglosado por concepto.
- Que se pierdan los décimos registrados al actualizar la app o quedarse sin cobertura.

## Restricciones

- El sorteo es el 22/12/2026 por la mañana: tiene que estar usable ya.
- Sin backend: los datos viven en el navegador (localStorage).
- Los importes oficiales de 2026 ya no se publican en el BOE, así que la tabla de
  premios es **editable** en la app, con los valores de 2026 por defecto.

## Aproximaciones consideradas

1. **Descargar los números premiados de una API** (oficial o de terceros).
   Descartada como mecanismo principal: la web de Loterías rechaza las peticiones
   automatizadas (403 comprobado) y sin servidor propio hay problema de CORS; además
   el día 22 esos servicios se saturan. Dependencia frágil justo el único día que
   importa.
2. **Introducción manual de los números premiados.** Elegida. Funciona siempre,
   incluso sin cobertura, y el usuario va metiendo los premios según se cantan.
3. **App con backend y cuentas compartidas por peña.** Descartada: mucho más trabajo,
   y el usuario pidió llevar *su* parte, no administrar la peña.

Decisión: la 2.

## Cómo se construye (decisiones propias, no consultadas)

- HTML + CSS + JavaScript sin frameworks ni compilación, para que la app siga
  funcionando dentro de años y se pueda abrir desde un archivo o desde GitHub Pages.
- Módulos ES nativos. El motor de premios (`js/premios.js`) es **puro** y sin
  dependencias del DOM, para poder probarlo con el runner de tests de Node.
- Persistencia en `localStorage`; service worker con precaché para uso sin conexión.

## Reglas de premios (fuente: BOE, programa oficial del sorteo de Navidad)

Verificadas sobre el texto del BOE, no de memoria:

- **Centenas:** se derivan del 1.º, 2.º, 3.º y de los **dos cuartos** premios
  (los 99 números restantes de cada centena). Los quintos no generan centena.
- **Aproximaciones y terminaciones (dos últimas cifras):** solo del 1.º, 2.º y 3.º.
- **Reintegro:** solo por la última cifra del **1.º premio**.
- **Exclusión:** de centena, terminación y reintegro quedan exceptuados los números
  agraciados con los premios 1.º, 2.º, 3.º o cuartos. Los **quintos y la pedrea sí**
  cobran reintegro, centena y terminación si les corresponde.
- **Acumulación:** las categorías distintas se suman en un mismo décimo (p. ej.
  centena 100 € + reintegro 20 € = 120 €). Centena y terminación del *mismo* premio
  son mutuamente excluyentes por construcción: coincidir en las 3 primeras y en las
  2 últimas cifras significa ser el propio número premiado.
- **Vecinos para aproximaciones:** con los números 00000–99999, el anterior de 00000
  es el 99999 y el siguiente de 99999 es el 00000.

### Tabla de 2026 por décimo (editable en la app)

| Categoría | € por décimo |
|---|---|
| 1.º premio (El Gordo) | 400.000 |
| 2.º premio | 125.000 |
| 3.º premio | 50.000 |
| 4.º premios (2) | 20.000 |
| 5.º premios (8) | 6.000 |
| Aproximación al 1.º | 2.000 |
| Aproximación al 2.º | 1.250 |
| Aproximación al 3.º | 960 |
| Centena | 100 |
| Dos últimas cifras | 100 |
| Pedrea | 100 |
| Reintegro | 20 |

## Lo que se ve

- **Mis décimos:** lista de números con la aportación y la nota, y el total jugado.
  Alta rápida con botón de "entero (20 €)".
- **Sorteo:** campos para los premios según se van cantando (1.º a 5.º, y pedrea en
  bloque), más la tabla de importes editable.
- **Resultado:** total ganado, total jugado y balance, con el desglose por décimo y
  por concepto, y la parte propia ya prorrateada.

## Aspecto (revisión del 21/12/2026)

La primera versión era correcta pero sosa. La dirección definitiva parte del objeto
real, no de una paleta abstracta:

- **Fondo:** granate de telón de teatro, que es donde se canta el sorteo, con
  viñeta hacia los bordes. Oro para lo premiado y para la acción principal.
- **Papel:** crema de décimo, con el guilloché resuelto como moiré de dos tramas
  radiales desfasadas en CSS, orla dorada doble y cajetines impresos.
- **Dos objetos distintos, no uno con una etiqueta.** Un décimo entero y una
  participación no se parecen en la vida real, así que tampoco aquí: con 20 € se
  dibuja el billete de Lotería Nacional; con menos, la papeleta de participación,
  con banda granate y el nombre de quien la reparte en cabecera. El tipo se decide
  solo, por la aportación.
- **La papeleta grande, donde aporta: al añadir y al editar.** Con veinte
  papeletas, una lista de billetes ornamentados es un scroll interminable en el
  móvil, así que la lista usa **tiras** de unos 60 px: mismo papel y misma trama,
  con un lomo de color que distingue de un vistazo el décimo (verde) de la
  participación (granate). El formulario de alta se pliega solo en cuanto hay algo
  en la lista.
- **Vista previa viva** sobre el formulario: la papeleta se imprime según escribes,
  con las cifras que faltan en gris, y cambia de décimo a participación en cuanto
  pones tu parte.
- No se reproducen escudo del Estado, serie, fracción ni código de barras: la app
  evoca el décimo, no lo falsifica, y el pie recuerda que el único documento válido
  para cobrar es la lista oficial.

## Lo que queda a criterio de quien lo implemente

- Formato exacto de importación/exportación de la copia de seguridad (se elige JSON).
