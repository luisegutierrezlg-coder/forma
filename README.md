# FORMA

Programa de fuerza de 12 semanas. Abres la app y te dice exactamente qué hacer hoy:
qué ejercicio, cuánto peso, cuántas repeticiones. Nada que decidir.

Funciona en el teléfono, sin cuenta, sin internet una vez instalada, y sin costo.
Tus datos no salen de tu dispositivo.

---

## Índice

1. [Qué necesitas](#1-qué-necesitas)
2. [Cómo abrir la app en tu computadora](#2-cómo-abrir-la-app-en-tu-computadora)
3. [Cómo subirla a internet gratis (GitHub)](#3-cómo-subirla-a-internet-gratis-github)
4. [Cómo activar GitHub Pages](#4-cómo-activar-github-pages)
5. [Cuál es tu dirección pública](#5-cuál-es-tu-dirección-pública)
6. [Cómo instalarla en un iPhone](#6-cómo-instalarla-en-un-iphone)
7. [Unidades: libras para las cargas, kilos para tu cuerpo](#7-unidades-libras-para-las-cargas-kilos-para-tu-cuerpo)
8. [Configurar tu equipo en libras](#8-configurar-tu-equipo-en-libras)
9. [Dónde se guardan tus datos](#9-dónde-se-guardan-tus-datos)
10. [Cómo hacer y restaurar una copia de seguridad](#10-cómo-hacer-y-restaurar-una-copia-de-seguridad)
11. [Si vienes de la versión anterior en kilos](#11-si-vienes-de-la-versión-anterior-en-kilos)
12. [Cómo actualizar la app más adelante](#12-cómo-actualizar-la-app-más-adelante)
13. [Qué hace la app por dentro](#13-qué-hace-la-app-por-dentro)
14. [Para quien sepa programar](#14-para-quien-sepa-programar)
15. [Limitaciones conocidas](#15-limitaciones-conocidas)

---

## 1. Qué necesitas

Para **usar** la app: un teléfono o una computadora con un navegador moderno. Nada más.

Para **publicarla** en internet: una cuenta gratuita de GitHub. No necesitas saber
programar, pero sí seguir unos pasos con cuidado.

**No necesitas**: pagar nada, instalar programas, crear una cuenta en la app,
ni tener internet mientras entrenas.

---

## 2. Cómo abrir la app en tu computadora

Esta app **no se abre haciendo doble clic en `index.html`**. Los navegadores
bloquean por seguridad las apps abiertas así. Necesita servirse desde una
dirección web, aunque sea local. Suena complicado; son dos líneas.

### En Mac

1. Abre la aplicación **Terminal** (búscala con `Cmd + Espacio` y escribe "Terminal").
2. Escribe `cd ` (con espacio al final), arrastra la carpeta `forma` a la ventana
   de Terminal, y presiona Enter.
3. Escribe esto y presiona Enter:

   ```
   python3 -m http.server 5173
   ```

4. Abre tu navegador y ve a: **http://localhost:5173**

Para cerrar el servidor cuando termines: vuelve a Terminal y presiona `Control + C`.

### En Windows

1. Abre la carpeta `forma` en el Explorador de archivos.
2. Haz clic en la barra de dirección, escribe `cmd` y presiona Enter.
3. Escribe esto y presiona Enter:

   ```
   python -m http.server 5173
   ```

4. Abre tu navegador y ve a: **http://localhost:5173**

> Si dice que `python` no existe, instálalo desde python.org marcando la casilla
> "Add Python to PATH" durante la instalación.

Así puedes probar todo antes de publicar nada.

---

## 3. Cómo subirla a internet gratis (GitHub)

GitHub es un sitio donde se guardan archivos de proyectos, y regala alojamiento
web. Vas a subir la carpeta y GitHub te dará una dirección pública.

### Paso 1: crea tu cuenta

Ve a **github.com** y regístrate. Es gratis.

### Paso 2: crea un repositorio

Un "repositorio" es solo una carpeta de proyecto en GitHub.

1. Arriba a la derecha, clic en **+** → **New repository**.
2. En **Repository name**, escribe: `forma`
3. Elige **Public**.

   > Público significa que cualquiera con la dirección puede *ver la app*. Tus
   > entrenamientos NO se suben: viven solo en tu teléfono. Ver la [sección 9](#9-dónde-se-guardan-tus-datos).

4. **No marques** ninguna casilla de "Add a README" o "Add .gitignore".
5. Clic en **Create repository**.

### Paso 3: sube los archivos

En la página que aparece, busca el enlace **uploading an existing file**.

1. Haz clic ahí.
2. Abre la carpeta `forma` en tu computadora.
3. Selecciona **todo lo que hay dentro** (`Cmd + A` en Mac, `Ctrl + A` en Windows)
   y arrástralo a la ventana del navegador.

   > **Importante:** arrastra el *contenido* de la carpeta, no la carpeta.
   > El archivo `index.html` tiene que quedar en la raíz del repositorio.
   > Si acabas viendo `forma/forma/index.html`, está mal.

4. Espera a que suban todos los archivos (verás la lista crecer).
5. Abajo, clic en el botón verde **Commit changes**.

---

## 4. Cómo activar GitHub Pages

1. En tu repositorio, clic en **Settings** (arriba, con el icono de engranaje).
2. En el menú de la izquierda, clic en **Pages**.
3. En **Source**, elige **Deploy from a branch**.
4. En **Branch**, elige **main** y la carpeta **/ (root)**.
5. Clic en **Save**.

Espera entre uno y tres minutos. Recarga la página de Settings → Pages y
aparecerá un recuadro con tu dirección.

---

## 5. Cuál es tu dirección pública

Tu dirección será:

```
https://TU-USUARIO.github.io/forma/
```

Reemplaza `TU-USUARIO` por tu nombre de usuario de GitHub. Por ejemplo, si tu
usuario es `mariana`, la dirección es `https://mariana.github.io/forma/`.

Ábrela en el navegador. Deberías ver la pantalla de bienvenida de FORMA.

**Si ves una página en blanco o un error 404:**

- Espera tres minutos más. La primera publicación tarda.
- Revisa que `index.html` esté en la raíz del repositorio, no dentro de otra carpeta.
- Revisa que la dirección termine con `/forma/` incluyendo la barra final.

---

## 6. Cómo instalarla en un iPhone

Instalada se ve y se comporta como una app normal: icono propio, pantalla
completa, sin barra del navegador.

1. Abre **Safari** en el iPhone.

   > Tiene que ser Safari. Chrome en iPhone no permite instalar apps así.

2. Ve a tu dirección: `https://TU-USUARIO.github.io/forma/`
3. Toca el botón **Compartir** (el cuadrado con la flecha hacia arriba, abajo al centro).
4. Desliza hacia abajo y toca **Añadir a pantalla de inicio**.
5. Toca **Añadir** arriba a la derecha.

Listo. El icono de FORMA aparece en tu pantalla de inicio. **Ábrela siempre desde
ese icono**, no desde Safari: así entrenas a pantalla completa y sin conexión.

> **En Android:** abre la dirección en Chrome, toca los tres puntos y elige
> "Instalar aplicación" o "Añadir a pantalla de inicio".

---

## 7. Unidades: libras para las cargas, kilos para tu cuerpo

FORMA usa dos sistemas a propósito, porque miden cosas distintas.

**Todo lo que levantas va en libras (lb):**

- mancuernas
- barra
- discos
- polea con peso
- cargas que la app te recomienda
- cargas de calibración
- historial de ejercicios
- gráficas de progreso
- calculadora de discos

Es la unidad que está grabada en el equipo del gimnasio. Si la mancuerna dice
25, la app dice 25.

**Tu cuerpo va en kilos y centímetros:**

- peso corporal: **kg**
- altura: **cm**
- cintura, cadera, muslo: **cm**

Esto no es un descuido: es deliberado. Tu peso corporal no lo lees en el rack,
lo lees en una báscula, y esas están en kilos. Convertirlo a libras solo te
obligaría a hacer cuentas mentales para algo que ya sabes de memoria.

> **En resumen:** si es algo que cargas, son libras. Si es algo que eres, son
> kilos y centímetros.

---

## 8. Configurar tu equipo en libras

La app nunca te pedirá un peso que no exista en tu gimnasio. Para eso necesita
saber exactamente qué tienes. Lo declaras en el onboarding y lo puedes cambiar
cuando quieras en **Ajustes → Equipo**.

### Mancuernas

Marca **exactamente** las que hay en tu rack. La app ofrece las habituales
(2.5, 5, 7.5, 10, 12, 15, 17.5, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75,
80 lb), pero no da nada por supuesto: si tu gimnasio salta de 20 a 25, marcas
esas dos y nada entre medias.

Esto importa porque la progresión sigue tu rack real. Si tienes 10, 15, 20 y 25:

- estás en 20 lb → el siguiente paso es **25 lb**
- nunca te propondrá 22 lb, aunque matemáticamente sea "el siguiente"

### Barra

Elige entre **45 lb**, **35 lb**, **25 lb**, **15 lb**, **Otro** (escribes el
peso) o **No sé todavía**.

La app no asume que tu barra pesa 45 lb. Muchos gimnasios tienen barras de
mujer de 35 lb o barras cortas de 15 y 25. Si eliges "No sé todavía", la app
simplemente no te propondrá ejercicios con barra hasta que lo configures.

### Discos

Marca los que tengas de verdad. Las opciones habituales son 1.25, 2.5, 5, 10,
25, 35 y 45 lb.

Los discos pequeños cambian mucho lo que puedes hacer: sin discos de 2.5 lb, el
salto mínimo en la barra es de 10 lb (5 por lado), que para una principiante es
un salto grande.

### Polea

Puedes elegir **Libras** (si la máquina marca peso) o **Niveles** (si marca
1, 2, 3…). Un nivel no es un peso, así que la app lo muestra como "Nivel 4" sin
inventarle una unidad.

### Cómo funciona la calculadora de discos

Cuando un ejercicio usa barra, la app no te dice solo el total: te dice qué
poner en cada lado, porque es lo que necesitas saber de pie frente al rack.

Ejemplo con barra de 45 lb:

| La app te pide | Cada lado |
|----------------|-----------|
| 70 lb total    | 10 + 2.5 lb |
| 95 lb total    | 25 lb |

La cuenta es: **(total − barra) ÷ 2 = peso por lado**. Para 95 lb con barra de
45: (95 − 45) ÷ 2 = 25 lb por lado.

**Si un peso no se puede armar con tus discos**, la app te lo dice y te propone
el más cercano **hacia abajo**. Redondea hacia abajo a propósito: para una
principiante, pasarse de peso es peor que quedarse corta. Si quitas discos en
Ajustes y un peso guardado deja de ser armable, verás un aviso explicándolo en
vez de una contradicción entre el número grande y los discos listados.

---

## 9. Dónde se guardan tus datos

**Todo se guarda dentro del navegador de tu teléfono, y solo ahí.**

- No hay servidor. No hay cuenta. No hay nube.
- Nadie más puede ver tus entrenamientos, ni siquiera quien publicó la app.
- No hay analítica, ni rastreo, ni publicidad.

Lo que se guarda: tu equipo disponible, en qué semana vas, cada serie que
registras, tus cargas (en libras), y las medidas o fotos que decidas añadir
(que son opcionales). Tu peso corporal se guarda en kg y tus medidas en cm.

Las fotos de progreso se guardan **por separado** del resto y puedes verlas y
borrarlas una por una desde la pestaña **Progreso**.

**Esto tiene una consecuencia importante que debes entender:**

Como los datos viven solo en ese navegador, se pierden si:

- borras los datos del sitio o el historial de Safari,
- desinstalas la app de la pantalla de inicio,
- cambias de teléfono,
- iOS libera espacio automáticamente tras varias semanas sin abrir la app.

Por eso existe la copia de seguridad. **Hazla.**

---

## 10. Cómo hacer y restaurar una copia de seguridad

### Guardar una copia

1. En la app, ve a la pestaña **Ajustes**.
2. Toca **EXPORTAR BACKUP**.
3. Se descarga un archivo llamado algo como `forma-backup-2026-03-15.json`.
4. Guárdalo donde no se pierda: envíatelo por correo, súbelo a tu Drive o iCloud.

**Recomendación: hazlo al terminar cada semana.** Toma diez segundos.

### Restaurar una copia

1. Ve a **Ajustes** → **IMPORTAR BACKUP**.
2. Elige tu archivo `.json`.
3. La app revisa que el archivo sea válido *antes* de tocar nada. Si está dañado
   o es de otra aplicación, lo rechaza y no borra lo que ya tenías.

Así puedes pasar tu progreso a un teléfono nuevo: exporta en el viejo, importa en el nuevo.

> **Las fotos de progreso no se incluyen en el backup**, porque harían el archivo
> enorme y el backup se comparte por correo o por la nube. Todo lo demás sí,
> incluidas tus medidas numéricas.
>
> Si tus fotos te importan, guárdalas aparte desde el carrete del teléfono.
> Si restauras un backup en otro dispositivo, las medidas vuelven pero las
> fotos no.

---

## 11. Si vienes de la versión anterior en kilos

Solo te concierne si usaste una versión anterior de FORMA, cuando las cargas se
mostraban en kilogramos.

La app detecta esos datos al abrirse y ejecuta una **migración de esquema
(versión 1 → versión 2)**. Verás un aviso en la pantalla de inicio.

### Lo importante: no se convierten tus pesos

**La app no multiplica tus pesos anteriores por 2.2.** Y esta decisión es
deliberada, no una limitación.

El motivo es que esos números son ambiguos. Si en la versión antigua registraste
"15", nadie puede saber si mirabas una mancuerna de 15 kg o una de 15 lb, porque
la app decía kg mientras el gimnasio decía lb. Convertir ese 15 a 33 lb
inventaría un peso que quizá nunca levantaste, y el motor seguiría progresando
desde ese dato falso durante semanas.

Prescribirte un peso equivocado es peor que pedirte una calibración nueva.

### Qué se conserva

- tu peso corporal (en kg) y tu altura
- todas tus medidas corporales (en cm)
- tus fotos de progreso
- tu avance del programa: semana actual y entrenamientos completados
- tu historial de sesiones completo
- lo que no depende de la unidad: banco, máquinas de cardio, niveles de polea

### Qué tienes que volver a hacer

**1. Declarar tu equipo en libras.** Las listas de mancuernas, barra y discos se
vacían, porque un rack "de 10 kg" no es un rack de 10 lb y adivinar sería peor
que preguntar. El aviso incluye un botón directo a Ajustes.

**2. Recalibrar las cargas.** Las calibraciones quedan invalidadas, así que en
tu próxima sesión cada ejercicio hará otra vez su serie de prueba. Lo que **no**
se pierde es cuántas veces has entrenado cada ejercicio ni cuándo: esos datos no
son ambiguos.

### Qué pasa con tu historial viejo

Tus sesiones anteriores **se conservan**, pero quedan etiquetadas internamente
como registradas en kilos.

Eso significa que son un **diario de lo que hiciste**, no material para calcular
tu progresión nueva. La app no dibuja una línea que mezcle 12 kg con 25 lb como
si fueran la misma escala, porque esa gráfica no significaría nada. Tu progresión
en libras empieza limpia desde la nueva calibración.

En la pestaña **Progreso** verás esas sesiones en la lista, marcadas con la
etiqueta **"histórico en kg"**. Pero **no aparecen en las gráficas ni en el
"Inicio → Actual"**, y no cuentan para calcular tus mejores mejoras. Las
gráficas y cualquier comparación de carga usan únicamente sesiones registradas
en libras.

Esto no es una limitación técnica: una línea que subiera de 12 a 25 sin decir
que la primera cifra son kilos y la segunda libras mostraría una mejora enorme
que nunca ocurrió.

Lo que sí se conserva del todo es tu avance del programa: las semanas y los
entrenamientos completados se cuentan por sesiones hechas, no por cargas, así
que el cambio de unidad no te quita nada de eso.

Lo mismo aplica a los backups: si importas un archivo de la versión en kilos,
pasa por esta misma migración. No se reinterpretan los números como si ya
estuvieran en libras.

---

## 12. Cómo actualizar la app más adelante

Si cambias algún archivo del proyecto:

1. Ve a tu repositorio en GitHub.
2. Clic en **Add file** → **Upload files**.
3. Arrastra los archivos nuevos (reemplazan a los viejos con el mismo nombre).
4. Clic en **Commit changes**.
5. Espera uno o dos minutos.

En el teléfono, cierra la app por completo (deslízala fuera del selector de apps)
y vuelve a abrirla. **Tus datos de entrenamiento no se borran al actualizar.**

> Si la app parece no actualizarse, es porque guarda una copia local para
> funcionar sin internet. Ciérrala del todo y ábrela dos veces.

---

## 13. Qué hace la app por dentro

No hace falta que entiendas esto para usarla, pero explica por qué te propone lo
que te propone.

**Progresión doble.** Primero subes repeticiones dentro de un rango; solo cuando
completas el rango entero con buena técnica, sube el peso. Nunca las dos cosas a la vez.

**Solo pesos que existen.** La app conoce tus mancuernas y tus discos reales,
en libras. Nunca te pedirá 22 lb si tu rack salta de 20 a 25. Con barra, te dice
qué discos poner de cada lado.

**Calibración.** La primera vez que haces un ejercicio, hace una serie de prueba
para encontrar tu peso. No es una prueba de fuerza máxima: son máximo tres intentos.

**La técnica manda.** Si reportas que perdiste la técnica, no sube el peso aunque
hayas completado las repeticiones.

**El dolor detiene.** Si reportas dolor, ese ejercicio se detiene y te ofrece
alternativas del mismo patrón de movimiento. Lo que ya registraste se conserva.

**Faltar no te castiga.** Si dejas de entrenar, el programa no se reinicia ni
borra tu historial. Al volver ajusta la carga según cuánto tiempo pasó.

**Detecta cansancio acumulado.** Si dos sesiones seguidas muestran señales claras
de fatiga, sugiere una semana más ligera. Nunca lo decide por una sola sesión mala.

**Versión de 30 minutos.** Si tienes prisa, recorta ejercicios accesorios pero
nunca los principales, y nunca baja de dos series.

**El programa son 36 sesiones y ahí termina.** Cuando completas las 12 semanas
(A + B + C doce veces), la app deja de ofrecerte entrenamientos y te muestra el
resumen. No inventa una semana 13 ni arranca un segundo programa sola: si quieres
volver a empezar, lo reinicias tú desde Ajustes y tu historial se conserva. La
sesión opcional sigue disponible mientras decides.

**Una semana se completa haciendo A + B + C**, tarde 7 días o 12. La app mide tu
avance del programa (entrenamientos hechos sobre 36 y semanas completadas), no tu
puntualidad en el calendario. No existe una métrica que te penalice por tardar,
ni "entrenamientos perdidos" calculados por fechas.

**Del hip thrust con mancuerna a la barra.** Si tienes banco, barra y discos, la
app puede proponerte **una sola vez** pasar el hip thrust a la barra, y sólo
cuando hay un motivo práctico: ya estás en la mancuerna más pesada que tienes y
la progresión pide más, o ya dominas el movimiento y salieron las semanas de
aprendizaje. Es una propuesta con dos botones: *Probar con barra* o *Seguir con
mancuerna*. Nunca cambia sola, no se propone durante las semanas de aprendizaje,
no se propone si tu última sesión tuvo mala técnica o dolor, y si dices no, no
se te vuelve a preguntar. Si aceptas, la barra se calibra desde cero y tu
historial con mancuerna se conserva completo.

---

## 14. Para quien sepa programar

### Cómo está construido

**JavaScript con módulos ES nativos. Sin dependencias, sin compilación, sin framework.**

No hay React, ni Vite, ni npm install, ni paso de build. La carpeta del proyecto
*es* la aplicación desplegada: se sube tal cual y funciona.

> **Nota sobre la especificación original.** El documento de partida pedía
> React + TypeScript + Vite. El entorno donde se construyó esto no tenía acceso al
> registro de npm, así que no era posible instalar ni ejecutar ese stack. Se aplicó
> la cláusula de la propia especificación sobre implementar la alternativa fiable de
> costo cero más cercana y documentarla. Los tipos se declaran con JSDoc, que da
> verificación en el editor sin cadena de compilación; las pruebas usan el runner
> integrado de Node. Este README describe la implementación real, no la planeada.

### Comandos

```bash
npm test      # ejecuta las 164 pruebas (no requiere instalar nada)
npm start     # sirve la app en http://localhost:5173
npm run build # no hace nada: no hay compilación, la carpeta ya es la app
```

`npm test` funciona sin `npm install` porque no hay dependencias: usa
`node --test`, integrado en Node 18 o superior.

### Estructura

```
forma/
├── index.html              Punto de entrada
├── manifest.webmanifest    Metadatos de instalación (PWA)
├── sw.js                   Service worker: caché para uso sin conexión
├── css/app.css             Sistema de diseño completo
├── icons/                  Iconos de la app
├── assets/                 Vacía: aquí van vídeos propios si los grabas
├── src/
│   ├── app.js              Controlador: estado, navegación, persistencia
│   ├── types.js            Tipos del dominio (JSDoc)
│   ├── config/
│   │   ├── program.js      Programa, ejercicios y prescripciones
│   │   └── copy.js         TODO el texto en español, en un solo lugar
│   ├── engine/             Lógica de entrenamiento: pura y sin DOM
│   │   ├── loads.js            Pesos disponibles, discos, formato
│   │   ├── progression.js      Progresión doble
│   │   ├── calibration.js      Serie de prueba inicial
│   │   ├── fatigue.js          Detección de fatiga acumulada
│   │   ├── substitutions.js    Alternativas por patrón de movimiento
│   │   ├── quickWorkout.js     Versión de 30 minutos
│   │   ├── missedWorkouts.js   Regreso tras una pausa
│   │   ├── barbellTransition.js Propuesta de pasar el hip thrust a la barra
│   │   ├── program.js          Secuencia A→B→C y fases
│   │   ├── session.js          Sesión activa y temporizador
│   │   └── planner.js          Compone el plan del día
│   ├── data/
│   │   ├── db.js               IndexedDB, con respaldo en memoria
│   │   ├── migrations.js       Migración de esquema (kg → lb), pura
│   │   └── repositories.js     Única API de datos que usa la interfaz
│   └── ui/                 Pantallas
└── tests/                  164 pruebas
```

### Unidades en el modelo interno

El sistema de resistencia opera en **libras** de punta a punta. Los campos son
`dumbbellWeightsLb`, `barbellWeightLb`, `availablePlateWeightsLb`, y las cargas
son `{type:'single_dumbbell', lb}`, `{type:'double_dumbbell', lbPerHand}`,
`{type:'barbell', totalLb}`, `{type:'cable_lb', lb}`. El formateador es `fmtLb`.

Los únicos campos en kilos son de **peso corporal**: `startingWeightKg` en el
perfil y `weightKg` en las mediciones. La altura y las medidas van en cm
(`heightCm`, `waistCm`, `hipsCm`, `thighCm`).

`SCHEMA_VERSION` es 2. La versión 1 guardaba cargas en kg; `src/data/migrations.js`
las detecta e invalida sin convertirlas. Ese módulo es el único sitio del código
que menciona los nombres antiguos, y lo hace por necesidad: es quien lee los
datos viejos. Dos pruebas de auditoría estática lo verifican y fallan si un `kg`
se cuela en cualquier otro lado.

### Principio de diseño

**`src/engine/` no toca el DOM en ninguna línea.** Toda la lógica de
entrenamiento es de funciones puras, probables sin navegador. Una prueba lo
verifica automáticamente. Si algún día quieres portar la interfaz a React
Native o a otro framework, el motor se lleva intacto.

### Reemplazar los esquemas por vídeos propios

Cada ejercicio muestra un esquema SVG dibujado localmente. Para sustituirlo por
un vídeo tuyo:

1. Pon el archivo en `assets/`, por ejemplo `assets/hip-thrust.mp4`.
2. En `src/config/program.js`, añade a ese ejercicio:
   `demoAsset: 'assets/hip-thrust.mp4'`
3. Añade la ruta a la lista `SHELL` de `sw.js` para que funcione sin conexión.

El motor no cambia. No hay CDN ni contenido con derechos de terceros.

### Pruebas

```
tests/engine.test.js        31   Reglas de entrenamiento
tests/pounds.test.js        36   Cargas en libras, migración y no mezclar escalas
tests/regressions.test.js   26   Los cuatro hallazgos de la auditoría
tests/app.test.js           18   Controlador real manejado como con el dedo
tests/render.test.js        13   Cada pantalla se dibuja sin errores
tests/integrity.test.js     13   Sin placeholders, sin dependencias externas
tests/scenarios.test.js     12   Las reglas del motor llegan a la pantalla
tests/responsive.test.js    10   Reglas de layout para tamaños de iPhone
tests/flow.test.js           5   Programa completo de principio a fin
                           ───
                           164
```

---

## 15. Limitaciones conocidas

Esto es lo que **no** se ha podido verificar. Léelo antes de confiar en la app
para algo importante.

### No se ha probado en un iPhone ni en Safari

El proyecto se construyó en un entorno sin navegador. Todas las pruebas corren en
Node. **Nadie ha abierto FORMA en un iPhone real todavía.** Las correcciones de
diseño para pantallas pequeñas son análisis del CSS contra medidas conocidas
(iPhone SE de 320px como caso más estrecho), no medición real. Esta es la
limitación más importante de la lista.

### El guardado de datos no se ha ejercido en un navegador real

La app guarda en IndexedDB. En Node no existe IndexedDB, así que las pruebas
ejercitaron el **respaldo en memoria**, no el camino real. La lógica de
guardado, migración y lectura está escrita y probada contra ese respaldo, pero
el comportamiento contra IndexedDB de verdad está sin observar.

Esto importa especialmente en iOS: Safari puede borrar los datos de sitios web
tras varias semanas sin uso. **Haz copias de seguridad.**

### El funcionamiento sin conexión no se ha validado en ejecución

El service worker está escrito y su lista de archivos verificada contra los que
existen realmente. Pero nunca se ha registrado en un navegador. Que la app
funcione sin internet tras la primera carga es lo esperado, no lo comprobado.

### Los dibujos de ejercicios son esquemas, no demostraciones

Los 30 ejercicios tienen un esquema SVG que indica posición y recorrido, agrupado
por patrón de movimiento (14 esquemas distintos). **No son anatómicamente exactos
ni sustituyen ver a alguien ejecutar el movimiento.** Están etiquetados como
esquemas dentro de la app. Cada ejercicio incluye además tres claves de técnica
y una explicación de "cómo lo hago" en texto.

Si nunca has hecho estos movimientos, considera una o dos sesiones con alguien
que sepa antes de cargar peso.

### La migración de kilos a libras no se ha ejercido con datos reales

La migración de esquema 1 → 2 está probada con datos de prueba construidos a
mano, no con una base de datos que haya vivido semanas en un teléfono. En
particular, la ruta que va desde IndexedDB real (versión 1 en el dispositivo)
hasta el aviso en pantalla está sin observar, porque en el entorno de desarrollo
no hay IndexedDB.

Si vienes de la versión en kilos: **exporta un backup antes de actualizar**. Así
tienes una copia por si la migración se comporta de forma inesperada.

### Otras notas

- Las cargas de entrenamiento van en libras; el peso corporal en kg y las
  medidas en cm. No hay opción de cambiar de unidad: la app no incluye
  conversor.
- El respaldo en memoria se activa si el navegador bloquea IndexedDB, por ejemplo
  en navegación privada. La app avisa en Ajustes cuando eso pasa, pero **los datos
  se pierden al cerrar**.
- Las fotos de progreso no se incluyen en el backup. Se guardan en su propio
  almacén local y puedes borrarlas individualmente desde Progreso.
- La app está en español de México, sin opción de cambiar idioma.
- Diseñada para una sola persona por dispositivo. No hay perfiles múltiples.

---

## Aviso

FORMA no es un dispositivo médico ni sustituye consejo profesional. Si tienes una
lesión, una condición médica o dolor persistente, consulta a un profesional de la
salud antes de seguir este programa. Si algo duele durante un ejercicio, detente:
la app tiene un botón para eso y te ofrecerá una alternativa.
