# El Gordo — mis décimos

**→ https://e-garrido.github.io/mis-decimos/**

PWA para llevar la cuenta de los décimos de la Lotería de Navidad, enteros y a
pachas, y saber el día 22 cuánto toca sin hacer reglas de tres.

Todo ocurre en tu dispositivo: no hay servidor, ni cuentas, ni nube. Los décimos
se guardan en el navegador y la app funciona sin conexión una vez instalada.

## Cómo usarla

1. **Décimos** — apunta el número y lo que has puesto. Si vas a pachas, pon solo
   tu parte: 4 € de un décimo de 20 €, por ejemplo.

   Según lo que pongas, la papeleta se dibuja como lo que es en la calle: con
   20 € sale el **décimo** de Lotería Nacional, y con menos sale la **papeleta de
   participación**, con el nombre de quien la reparte arriba. Mientras escribes,
   la ves montarse encima del formulario.

   En la lista van en tiras compactas, para que quepan veinte en el móvil sin
   scroll infinito: el lomo verde es un décimo entero y el granate una
   participación. En el resultado, toca una tira para ver su desglose.
2. **Sorteo** — el día 22, ve escribiendo los números según los canten. No hace
   falta tenerlos todos; el resultado se recalcula solo. La pedrea se pega en
   bloque, con comas, espacios o saltos de línea, da igual.
3. **Resultado** — lo que has ganado, ya prorrateado, con el desglose por
   concepto de cada décimo.

Guarda una copia de vez en cuando desde el pie de la app: si borras los datos del
navegador, los décimos se van con ellos.

## Instalarla en el móvil

Ábrela en el navegador y usa "Añadir a pantalla de inicio". A partir de ahí
arranca como una app y funciona sin cobertura.

## Publicarla

Ya está publicada en GitHub Pages desde la rama `main`: cada `git push` a `main`
la actualiza en un par de minutos.

Son archivos estáticos, así que vale cualquier hosting. El service worker necesita
HTTPS (o `localhost`), así que desde `file://` la app funciona pero no se instala
ni guarda copia sin conexión.

Para probarla en local:

```sh
python3 -m http.server 8777
# http://127.0.0.1:8777/
```

## Las reglas de premios

El cálculo sigue el programa oficial de premios del sorteo de Navidad:

- **Centenas** del 1.º, 2.º, 3.º y de los **dos cuartos** premios. Los quintos no
  generan centena.
- **Aproximaciones** (número anterior y posterior) y **dos últimas cifras**, solo
  del 1.º, 2.º y 3.º.
- **Reintegro** solo por la última cifra del **1.º premio**, no del 2.º ni del 3.º.
- Los números premiados con 1.º, 2.º, 3.º o cuartos **no** cobran además centena,
  terminación ni reintegro. Los quintos y la pedrea **sí**.
- Las categorías distintas se acumulan: centena 100 € + reintegro 20 € = 120 €.
- Tu parte es siempre `premio por décimo × tu aportación / 20`.

Los importes vienen con los valores de 2026 y se pueden cambiar desde
**Sorteo → Importes de los premios**, por si en otro año son distintos.

El cálculo es orientativo. El único documento válido para cobrar es la lista
oficial de premios de Loterías y Apuestas del Estado.

## Desarrollo

```sh
node --test 'test/*.test.mjs'
```

`js/premios.js` es el motor de cálculo: puro, sin DOM y sin dependencias, con 25
pruebas que cubren el prorrateo y cada categoría de premio. Si tocas las reglas,
toca primero las pruebas.

| Archivo | Qué hace |
|---|---|
| `js/premios.js` | Reglas y cálculo de premios |
| `js/almacen.js` | Guardado en el dispositivo y saneado de datos |
| `js/billete.js` | Dibuja el décimo y la participación |
| `js/formato.js` | Formato de euros y creación de nodos |
| `js/app.js` | Interfaz |
| `sw.js` | Service worker, para que funcione sin conexión |
| `docs/superpowers/specs/` | El diseño y por qué está hecho así |
