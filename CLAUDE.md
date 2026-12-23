# Mi Academia (web-mondongon)

Web estática (sin build, sin framework, sin `package.json`) para practicar tests tipo test
de la oposición de Administrativo del Estado (C1), centrada en la Constitución Española.
Repo remoto: https://github.com/victoor20/web-mondongon (rama `main`). Publicada en
GitHub Pages con dominio propio `mondongon.com` (ver `CNAME`).

## Estructura

(El mapa completo de carpetas y archivos está en `README.md`; esta lista resume solo lo esencial.)

- `index.html` — portada: mapa del temario, "para hoy", listado/filtro de tests, sincronización.
- `test.html` — motor de test: resuelve preguntas, calcula aciertos, guarda historial.
- `nuevo.html` — formulario para crear un test nuevo (JSON) y publicarlo en `tests/`.
- `editar.html` — edición de un test existente.
- `app.js` — toda la lógica compartida: carga de `temario.json`, listado de tests vía la API
  de GitHub, progreso/errores/dudas en `localStorage`, y sincronización opcional con un
  repositorio privado.
- `style.css` — estilos (tema claro/oscuro vía `data-tema` en `<html>`).
- `temario.json` — temario oficial (bloques y temas) usado para mapear cada test a sus temas.
- `tests/*.json` — cada test es un fichero JSON independiente en esta carpeta.
- `fonts/`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest` —
  activos estáticos y PWA (la web es instalable).
- `CNAME` — dominio personalizado para GitHub Pages (`mondongon.com`).

## Cómo funciona

- **Configuración del repo**: al principio de `app.js` está `CFG` con `user`, `repo` y `dir`
  (`tests`). Si el repositorio se renombra o se mueve de cuenta, hay que actualizar eso.
- **Listado de tests**: `app.js` pide `GET https://api.github.com/repos/{user}/{repo}/contents/{dir}`
  para listar los JSON de `tests/` (no hay índice local); cachea la última lista conocida en
  `localStorage` para cuando no hay red o se agota el límite de la API.
- **Progreso del usuario** (historial, errores, dudas, notas, bloque activo) se guarda en
  `localStorage` del navegador (claves `ma2_*`).
- **Sincronización entre dispositivos** (opcional): usa un *personal access token* de GitHub
  (fine-grained, permiso "Contents: Read and write") guardado en `localStorage`
  (`ma2_gh_token`), que se usa para leer/escribir `progreso.json` en un repositorio
  **privado** distinto llamado `mondongon-datos` (ver `CFG.datos`). El token se configura
  desde "Añadir test" → "Publicación directa". Nada de esto pasa por un backend propio: todo
  son llamadas directas a la API de GitHub desde el navegador.
- **Tests de la academia (privados)**: un test con origen `Academia` NO se publica en `tests/` (público): `nuevo.html` lo
  guarda en `tests-academia/` del repo privado `mondongon-datos`. `app.js` (bloque `PRIV`) los lista con el token, guarda su
  metadato en `ma2_privcat` y una copia del JSON en Cache Storage `ma-priv` (uso sin conexión); sin token no aparecen.
  `loadRawTest` busca primero ahí. `editar.html` edita/elimina en el repo que corresponda y no deja guardar como `Academia`
  un test público. El Test mixto admite `&fuente=Academia` (lo añade Tests al filtrar por origen).
- **Itinerario completo (tanda 53)**: el panel vuelve a mostrar siempre los 57 pasos en orden (casilla, nº, título, código de la academia y chip del tema con el color de su bloque, `.itin-tm[data-b]`), en una lista con scroll interno que arranca en el siguiente paso; «Ir al siguiente paso» y «Poner fechas» (opcional) son los únicos controles. Sustituye a la vista de solo 3 pasos de la tanda 51.
- **Bloque elegible y «En blanco» (tanda 58)**: los desplegables de destino de tema (nuevo.html, editar.html, Subir material) ya no usan `optgroup`: `llenaTemasPlanos(sel)` (app.js) pone cada bloque como opción elegible (valor `<bloque>-0`, pseudo-tema «Todo el bloque», `.opt-bq` en negrita) y sus temas debajo sangrados (`.opt-tm`). Las preguntas en blanco se guardan en `LS.dud` con `b: 1` y repasos.html las muestra como tipo `blanco` (chip y etiqueta «En blanco»), aparte de las dudas con estrella; «Repasar dudas» las incluye a las dos.
- **Blancos y orden fijo (tanda 57)**: en `finishExam` (test.html) una pregunta en blanco se guarda en Dudas (`LS.dud`) igual que una con estrella (salvo en el repaso de Errores); no resta ni entra en Errores. Las preguntas cuyas opciones se refieren a otras («a) y c)», «todas las anteriores», «solo b»…, detectado con `refOpcion`) o con `"fijo": true` en el JSON mantienen el orden original de opciones (`ordenFijo`, `mezclaOpc`); el resto se sigue mezclando. Detección aproximada: un falso positivo solo deja la pregunta sin mezclar.
- **General del bloque (tanda 56)**: cada bloque tiene un pseudo-tema `<bloque>-0` (p. ej. `IV-0`, etiqueta «BIV: General del bloque», `codigoTema` lo muestra como `BIV`) que se crea en `loadTemario` dentro de `_temario.byId` (pero NO en `b.temas`, así que no sale en las listas de temas del Temario) para guardar tests y documentos de todo el bloque (simulacros del bloque, etc.). `bloqueOf('IV-0')` = `IV`, por lo que los filtros por bloque funcionan sin cambios. Los desplegables de destino (nuevo.html, editar.html, Subir material de Biblioteca, desplegable de tema de tests.html) usan `temasConGeneral(b)` y la vista de bloque de Biblioteca muestra «General del bloque» como primer tema. Si se recorre `byId` para contar temas reales, filtrar `.general`.
- **Apuntes por tema en Material (tanda 55, sustituye al uso de las notas de la 54)**: cada tema de la vista de bloque tiene, tras sus documentos y grupos, un apartado plegable «Mis apuntes (N)» (`.bib-ej.g-ap`) para las anotaciones propias de clase. Almacén PROPIO e independiente de las notas de la pestaña Notas (`libres`): `ma2_apuntes` (`LS.apuntes`, `apuntesRaw/getApuntes/setApunte/delApunte` en app.js; `{ti, x, tema, t}`, borrado lógico `{del, t}`), sincronizado con la clave `apuntes` en `snapshot/mergeSnap/applySnap`, exportar e importar. Se crea y edita en línea dentro del tema (`abreApunte`, mismo editor con barra de formato `montaFormato('ap-x')`); chip «Apuntes (N)» (`.tej.g-ap`, color `--md-n`) solo si hay. La búsqueda de Material mira título, tipo, origen y tema (tanda 54).
- **Recursos generales (tanda 53)**: en Biblioteca > Material, el acceso a los documentos sin tema ya no es una tarjeta de bloque, sino el botón «Recursos generales» (`.bib-gen`, con contador) al final de la fila de Origen, siempre visible (`renderOrigenMat`); abre `#material/general`. Con «Clasificar por el nombre del archivo» marcado, un nombre que coincida con un tema lo manda a ese tema; para que vaya a General hay que desmarcarlo.
- **General siempre visible (tanda 52, sustituida por el botón de la 53)**: la tarjeta «General y recursos» de Biblioteca > Material sale siempre (antes solo con documentos), para subir lo que no es de un tema (análisis de exámenes, etc.). Ojo: con «Clasificar por el nombre del archivo» marcado, un nombre que coincida con un tema lo manda a ese tema; para que vaya a General hay que desmarcarlo.
- **Itinerario simplificado (tanda 51)**: por defecto el panel muestra solo la barra de progreso y los 3 próximos pasos; «Ver los 57 pasos» despliega la lista y «Poner fechas» (opcional) enseña los selectores de fecha y «Repartir fechas». Estado de la vista en `itinVer`/`itinPlan` (no se guarda).
- **Itinerario de la academia (tanda 50)**: en Temario, panel plegable `details#itin` con los 57 pasos del orden de estudio de la academia (`ITIN` en temario.html: [código de la academia, título, id de tema de la web]); cada paso lleva «hecho» y fecha prevista, guardados en `ma2_itin` (`itinRaw`/`setItin`, claves `p01`..`p57`, se sincronizan como `itin`). «Repartir fechas» pone una fecha a cada paso sin hacer, uno cada N días. Para cambiar el orden o añadir pasos, editar `ITIN` (si se inserta uno en medio, las claves `pNN` se desplazan: añadir siempre al final o renumerar).
- **Grupos aparte en Biblioteca (tanda 49)**: en cada tema, `GRUPOS` (biblioteca.html) define los tipos que no se apilan con el temario: Ejercicios (`ej`, botón del color del bloque) y Test PDF (`tp`, botón «Tests (N)» azul). Cada uno tiene su botón en la cabecera del tema, su `details.bib-ej` plegable (estado en `abierto['<clave>-<tema>']`) y su botón de subir. Para agrupar otro tipo, añadir una entrada a `GRUPOS`.
- **Botones de estudiar (tanda 47)**: en Tarjetas, el botón del bloque es sólido y dice «Estudiar todo el bloque» (`.fc-bq-est`); el de cada tema es pequeño, de fondo suave y dice «Estudiar tema» (`.fc-tm .fc-est`). Sustituye a lo descrito en las tandas 43 y 44. Excel en el visor: flechas, Inicio/Fin, Re Pág/Av Pág y Ctrl+Inicio/Fin mueven la celda seleccionada (tabindex itinerante: solo una celda con `tabindex=0`); «Ver fórmulas» (`.vt-bf`) va en verde con «ƒx».
- **Difíciles, guardado automático y fórmulas (tanda 46)**: Tarjetas guardan `f` (fallos) y `d` (1 = en Difíciles): cada «no la sabía» suma un fallo y la mete en Difíciles; sale solo con «Quitar de difíciles» (`marcaDificil`). Botón «Difíciles (N)» y filtro de estado «Difíciles». Sin conexión automático: `autoOffline()` (app.js, 4 s tras cargar cualquier página menos test.html y al volver la red) guarda tests y temario cada 6 h y llama a `bibAuto()` (biblioteca.js, que app.js carga bajo demanda con `cargaBibJs`): refresca la lista cada 15 min, baja los archivos que falten (recientes primero, tope `BIB_TOPE` 300 MB; con datos móviles solo si `ma2_bibdatos`=1) y quita copias de archivos borrados; el estado queda en `ma2_bibauto` y Ajustes lo muestra (`renderBib`). El visor de Excel muestra letras de columna y números de fila, barra de fórmula al tocar una celda y botón «Ver fórmulas».
- **Documentos en el visor y seguridad de datos (tanda 45)**: `visor.html` muestra también xlsx/xls/xlsm/csv/ods (SheetJS, hojas con pestañas, máx. 3000 filas × 60 columnas), docx (mammoth, HTML limpiado con `limpiaHtml`), pptx y odp (texto de las diapositivas), odt y txt/md, todo con librerías locales en `vendor/docs/` (precacheadas en `sw.js`, VERSION v18). `bibModo` devuelve 'doc' para esos y 'otro' para el resto (mensaje + Descargar; .doc/.ppt antiguos no tienen vista). `syncNow` ya lee `progreso.json` en bruto si pasa de 1 MB y no sobrescribe nunca lo que no ha podido leer. El detalle del historial es compacto (`detPack`/`histDet`: «clave|respuesta+acierto») con tope de bytes `DET_PRESUPUESTO` (los intentos más antiguos pierden el detalle, no el resumen).
- **Historial de intentos (tanda 44)**: cada intento guarda en `ma2_historial` el campo `det` = `[[clave, tu respuesta (−1 = blanco), acierto 0/1]]` (solo los 150 intentos más recientes conservan `det`; `addHist` lo recorta). `test.html` muestra en el inicio el desplegable «Historial de intentos» (`pintaHistorial`): cada intento se abre y enseña sus preguntas con tu respuesta y la correcta, y «Evolución por pregunta» (tabla ✓/✗/– de los últimos 8 intentos). Los intentos anteriores solo tienen resumen. En Biblioteca el encabezado de bloque va con fondo de color y los temas con borde claro; el botón dice «Estudiar bloque» / «Estudiar tema».
- **Biblioteca más clara (tanda 43)**: en Notas los temas cuelgan de su bloque (`details.fc-bq.nt-bq`, plegados; estado en `notasBq`; el filtro abre/oculta bloques). En Tarjetas el botón «Estudiar» (`.fc-est`, compacto, con `title` completo) va en la fila de cada tema y de cada bloque (también con un solo tema).
- **Visor de audio e imágenes (tanda 42)**: `visor.html` abre también audio (`EXT_AUDIO`) e imágenes (`EXT_IMG`) con `bibModo(d)` (en `biblioteca.js`): reproductor propio (play/pausa, ±15 s, barra de posición, velocidad 0,75–2×, recuerda por dónde ibas y la velocidad, Media Session) y visor de imágenes (zoom, ancho/entera/100 %, girar, doble clic). Usa la copia guardada en el dispositivo (`bibCopia`), así que funciona sin conexión tras abrirlo una vez. En Biblioteca el botón dice «Escuchar»/«Ver»/«Abrir». `document.body.dataset.modo` ('audio'|'img') oculta los controles de PDF.
- **Capturas a JSON (tanda 41)**: `nuevo.html` trae el desplegable «Pasar capturas de la academia a JSON» con una petición lista (`#promptcap`) para que Claude/ChatGPT convierta capturas de la revisión de la plataforma en un .json (correcta = opción en verde, tema desde la etiqueta BnTm).
- **Lector de PDF (tanda 40)**: las líneas que se repiten en ≥60 % de las páginas se descartan como cabecera/pie, salvo las que empiezan por marcador de opción o de pregunta (`a)`, `1.`); antes se perdía «d) Todas son verdaderas.».
- **Subida de tests de la academia sin depender de nadie (tanda 39)**: «Subir archivo» acepta también PDF (mismo flujo que «Subir PDF de la academia»). Si el PDF tiene texto pero no se lee la tabla de respuestas, `parsePdfAcademia(paginas, nombre, claves)` devuelve `faltanClaves` y `nuevo.html` muestra un cuadro para pegar las respuestas (`parseClaves`: «1C 2B…», «1-C», una por línea o solo letras «CBDA…») y reintenta sin volver a leer el PDF. Si el PDF es una imagen, el aviso trae un botón con la petición (`PROMPT_PDF`) para pasarlo a JSON con Claude/ChatGPT y pegarlo.
- **Simulacros (tanda 38)**: `TEMA_SIM = 'SIM'` («Simulacro (programa completo)») es un tema válido de test que no está en el temario (`temaIdSet`, `temaLabel`, select de `nuevo.html`/`editar.html`). Tests muestra un chip «Simulacros» y la fila marca «SIM». Las preguntas pueden llevar su `tema` propio (I-1…) para que errores y estadísticas vayan a su tema. Un PDF cuyo nombre contenga «simulacro» propone ese tema.
- **Test de la academia en PDF**: «Añadir test» → «Subir PDF de la academia» lee el PDF en el navegador con pdf.js
  (`pdfLineas` en `nuevo.html`) y `parsePdfAcademia` (`app.js`) saca preguntas (`N.` / `N.-`), opciones `a)–d)` (también en dos
  columnas) y la tabla de soluciones (cabecera SOLUCIÓN/SOLUCIONES/RESPUESTAS/CLAVE, o sin cabecera si el final son líneas «N letra»; con o sin punto: «1 C» / «1. C»; letra + referencia). Un PDF sin texto (escaneado) da un aviso claro y se pasa a JSON. Tema, título y origen salen del nombre del archivo (`B1-T01-01. Test 1. …`).
  Si el formato de la academia cambia, se ajusta ese parser; el resultado se revisa siempre antes de publicar.
- **Alta/edición de tests**: `nuevo.html`/`editar.html` generan el JSON del test y, con el
  mismo token, lo suben directamente a `tests/` en este repo mediante la API de GitHub (commit
  directo a `main`).

## Probarla en local

No hay servidor de desarrollo ni build. Basta con servir la carpeta como estática, por ejemplo:

```
cd C:\Proyectos\mondongon-web
npx serve .
```

(o cualquier otro servidor estático; abrir `index.html` con `file://` directamente puede fallar
por los `fetch` a `temario.json` y a la API de GitHub, que necesitan `http://`).

La sincronización y la subida de tests necesitan un token de GitHub real; sin token, la app
funciona igual pero el progreso solo se guarda en ese navegador y no se puede publicar un test
nuevo directamente (se puede exportar/importar el JSON manualmente).

## Publicarla

Es GitHub Pages servido directamente desde la rama `main` de este repo (dominio `mondongon.com`
vía `CNAME`). Publicar es simplemente hacer commit y push a `main`:

```
git add -A
git commit -m "..."
git push origin main
```

No hay paso de build ni de deploy aparte: lo que hay en `main` es lo que se sirve.

## Modo sin conexión (sw.js)

- `sw.js` sirve el **núcleo** (lo que está en `PRECACHE`) así: las **páginas** se piden a la red con
  un límite de 1,2 s y, si tarda más o no hay conexión, se usa la copia guardada; los **estilos,
  guiones, fuentes e iconos** salen directamente de la copia, sin tocar la red, que es lo que hace
  que cambiar de apartado sea casi instantáneo.
- Las copias de estilos y guiones se guardan **con su `?v=…`**: por eso basta con subir ese número en
  los HTML para que llegue la versión nueva, y nunca se mezcla una página nueva con estilos viejos.
- Todo lo que NO está en `PRECACHE` (los tests de `tests/`, por ejemplo) sigue siendo **network-first**
  con copia de respaldo y timeout de 3 s, para que un test recién subido se vea enseguida.
- La lista `PRECACHE` dentro de `sw.js` fija qué archivos se guardan de entrada en la instalación
  (núcleo: HTML, `app.js`, `style.css`, `temario.json`, manifest, iconos, fuentes).
- **Si cambia la lista `PRECACHE`** (se añade/quita/renombra un archivo en ella), hay que subir
  el número de `VERSION` en `sw.js`. El nombre de la caché de núcleo incluye `VERSION`
  (`ma-nucleo-<VERSION>`), y es lo que hace que el navegador borre la caché antigua y descargue
  la nueva lista en el siguiente `activate`. Conviene subir `VERSION` también en cualquier publicación que toque
  el núcleo, para que no se acumulen copias de versiones antiguas.

## Notas

- Los ficheros `tests/*.json` y `temario.json` que no indican "fuente" asumen
  `fuenteAntigua: 'ChatGPT'` (ver `CFG` en `app.js`); las fuentes válidas están en `FUENTES`.
- Esta carpeta es una copia de trabajo 1:1 del repo remoto (clonada, no hay archivos locales
  fuera de git). Versiones anteriores de estos mismos ficheros, que no coincidían con el
  remoto, se archivaron en `C:\Proyectos\mondongon-web-archivo` por si hace falta recuperar
  algo de ellas.

## Biblioteca y visor de PDF

- `biblioteca.html` + `biblioteca.js`: pestañas Material / Tarjetas / Notas, navegación por hash
  (`#material` = cuadrícula de bloques de colores, `#material/I` = temas del bloque I con sus documentos,
  `#material/general` = documentos sin tema). El enlace antiguo `biblioteca.html?tema=I-2#material`
  redirige a `#material/I` con ese tema abierto.
- Cada documento lleva `origen` (`Academia` o `Propio`; sin campo = `Propio`) y `tipo` (Temario, Esquema,
  Anexo, Test PDF, Audio, Ley, Apuntes, Resumen, Otro). Al subir, «Clasificar por el nombre» (`clasificaNombre`
  en `biblioteca.js`) lee `B1-T01-01 …` = bloque I, tema 1, origen Academia, y el tipo por palabras del
  nombre (esquema, anexo, test, mp3/m4a = audio); lo que no reconoce usa los valores del formulario.
  Hay filtro de origen en Material y etiqueta de origen en cada documento; en Tests, la etiqueta `.org-academia`
  (verde) y el botón «Quitar filtros». Tarjetas y Notas son siempre propias y no llevan origen.
- **Puerta de entrada** (`puerta.js`, primer script de cada HTML + `404.html`): si el dispositivo no tiene
  `localStorage.ma2_ok = '1'`, la página se sustituye por un «404 Not Found» (`window.stop()` + reemplazo del DOM; `app.js` lanza
  un error si `window.__PUERTA`, por si acaso). Se desbloquea tocando tres veces seguidas el «0»; Ajustes → «Ocultar la web»
  vuelve a cerrarla; el selector «Volver a taparla» (clave `ma2_puerta`: `sesion` por defecto = al cerrar la app, `15` = tras 15 min fuera, `nunca`) decide cuándo se pide de nuevo el triple toque. Es despiste, no seguridad (el código y los tests públicos siguen en el repo público). Los HTML nuevos
  deben llevar `<script src="puerta.js?v=…"></script>` justo después de `<meta charset>`, y `puerta.js` va en PRECACHE.
- **Biblioteca (tandas 22-23)**: dentro de cada tema (y de General) hay un filtro por **Tipo** y un selector de orden (`filtTema`, `ORDENES`, `listaDocs`): recientes, antiguos, A→Z, Z→A, por tipo y más grandes.
- **Ejercicios enlazados, avisos y Tarjetas/Notas reorganizadas (tanda 37)**: el chip «Ejercicios (N)» de la cabecera de cada tema en Biblioteca es un botón que abre el tema y sus ejercicios; Temario muestra «Ejercicios (N)» (`ejCuenta` en vistas.js, `matCuenta` ya no los cuenta) y enlaza con `?tema=ID&ej=1`. `msg()` de Biblioteca se cierra solo (5 s; 10 s los errores; no los que acaban en «…») y tiene ✕. Tarjetas y Notas siguen el mismo esquema: cabecera con «¿Cómo funcionan?», panel «Estudiar» / «Tus tarjetas» (buscar y filtrar) y la lista con su propia cabecera «Por bloque y tema» (`#t-listacab`) donde vive «Abrir todo».
- **Tipo propio, ejercicios, mixto a medida (tanda 36)**: en Biblioteca el selector «Tipo» admite «Otro tipo (escribirlo)…» (`tipoForm()`, `rellenaTipos()`, `tiposConocidos()`; los propios van tras `TIPOS` por `ixTipo`). El tipo `Ejercicios` no se mezcla con el temario: cada tema muestra un desplegable «Ejercicios prácticos (N)» y un chip en su cabecera. «Estudiar este bloque» (Tarjetas) va en la cabecera del bloque junto al nombre (`.fc-bq-est`). En Tests, al elegir un bloque aparece un desplegable de temas (`#chips-tema`); el Test mixto (`mixtoCard()`, estado `mx`) se personaliza con bloque, temas, «solo tests sin hacer» y número libre, y `test.html` entiende `temas=a,b`, `solo=nuevos` y cualquier `n`. En Inicio, cada barra de «Tu estudio» muestra su tiempo al pasar el ratón o tocar (`.est-tip`, solo `pointerType==='mouse'` para el hover).
- **Logros como sala de piezas (tanda 35)**: `logros.js` dibuja ocho esculturas SVG (llama, reloj, laurel, pila de hojas, diana, constelación, escudo, abanico de cartas) que cambian de forma y de material (bronce, plata, oro, platino, zafiro, amatista, prisma) según el escalón; hay 7 escalones por logro, con nombre (`nom`) y metas muy altas al final (definidos en `logrosCalcula()` de app.js). Las animaciones son CSS (`.emb .a-*`, desactivadas con reduced-motion); las vitrinas son oscuras en cualquier tema. Pulsar una medalla muestra cómo será esa pieza. Precacheado: `sw.js` v17.
- **Racha desde una fecha, Inicio en tres recuadros y Logros (tanda 34)**: `objGuarda(cfg, desde)` permite fijar el primer día que cuenta para la racha (Ajustes > Objetivo de estudio); Inicio reparte `Sesión de hoy` (izquierda) con `Tu estudio` y `Tu racha` apilados a la derecha (`#estudio`, `#racha`; `renderRacha()` también muestra el próximo logro o los nuevos). `logrosCalcula()` (app.js) define las escaleras de logros a partir de los datos existentes; solo se guarda el escalón visto en `cfg|logros` (mapa de estudio). `logros.html` es la página (precacheada: `sw.js` v16). En el visor, `alterna()` mide el ancho final con `html.sin-anim`, redimensiona con `aplicaZoom(null, true, w)` (las páginas pintadas se estiran con transición y se repintan al terminar, nunca pasan por blanco) y mantiene la posición con rAF.
- **Objetivo y racha, menú del visor (tanda 33)**: `app.js` guarda la meta en el mapa de estudio (clave `cfg|objetivo`, se sincroniza sola) como lista de metas con fecha de inicio; `objEstado()` calcula la racha recorriendo los días desde la primera meta (mínimo cumplido suma; descanso, día libre y margen semanal no rompen). Inicio la muestra en «Tu estudio» (`pintaObjetivo`) y se configura en Ajustes > «Objetivo de estudio». En el visor el menú se oculta con el icono junto a la marca (`.rail-toggle`) y se muestra con el icono de la barra (`#v-rail`), con transición suave (`transform` del `.rail` y `margin-left` del `.main`).
- **Visor, Ajustes e Inicio (tanda 32)**: el visor ya no está limitado por el contenedor (`body[data-visor]` sin `max-width`) y «Ancho» ocupa todo el ancho disponible (`zAncho`; el 100 % sigue siendo `VIS.ancho` 900 px), y en pantallas ≥861 px un botón «Ocultar menú» (`html.sin-rail`, pref `visorRail` por dispositivo) esconde el lateral; Ajustes > «Ver historial y corregir» muestra día, semana (lunes a domingo, `pintaSel`) y total del mes, y mantiene la corrección del día; en Inicio el tercer paso de «Sesión de hoy» se guarda en la pref `ses3` y mientras no llega el catálogo (`catListo`) se muestra ese o un hueco (`.p-cargando`) para que no salte.
- **Historial, pendientes para practicar (tanda 31)**: en `repasos.html` las preguntas pendientes salen con las opciones sin marcar (`.rp-pick`): se puede elegir una, pedir «Pista» (1.ª la referencia, 2.ª descarta dos opciones) o «Ver solución»; solución, referencia y nota (`ocultos`) aparecen al responder. Acertar aquí NO resuelve la pregunta (eso solo ocurre en el test de repaso). Las resueltas se ven como siempre.
- **Editor de formato (tanda 30)**: la vista previa (`.fmt-prev`) está abierta por defecto en Notas y Tarjetas; `mdHtml` respeta varias líneas en blanco seguidas (`.md-sp`); el hover de `.fmt button` ya no pisa el color de los botones de color ni del resaltado.
- **Biblioteca (tanda 29)**: Tarjetas se organiza en dos paneles (`.tj-panel`: «Estudiar» y «Tus tarjetas») con las cifras arriba; en Notas, cada tema (`.nt-g`) guarda sus notas en `.nt-cuerpo`, sangrado y con la línea del color del bloque.
- **Errores y dudas (tanda 28)**: `repasos.html` (en PRECACHE, sw v15) es el historial. Al resolverse, `bankDel` conserva la entrada con `del:true, res:<fecha>` (más `p` primera vez, `rs` veces resuelta, `nota` del intento); `getErr/getDud` siguen filtrando `del`, y `mergeMap` no limpia las resueltas. Las notas escritas en un test van con el error/duda, ya NO a `ma2_notas` ni a Biblioteca > Notas. Inicio: `selectorN` (5/10/25/Todos, pref `ultN`/`refN`) en Últimos resultados y Qué reforzar.
- **Descarga en limpio (tanda 26)**: `descarga.js` (en PRECACHE, sw v14) genera PDF (iframe + imprimir), Word (.docx con zip sin compresión) y Markdown desde `pool` mezclando al azar preguntas y opciones en CADA descarga (la correcta se recoloca), sin notas ni respuestas, con soluciones en tabla vertical; se muestra en la bienvenida del test salvo en el mixto. Inicio: filas de «Sesión de hoy» con color (`p-err`, `p-tj`) y filtro por tipo + «Ver más» en «Últimos resultados».
- **Test (tanda 25)**: cada pregunta lleva `stars` (hasta 3, índices originales) y `nota` (del intento; al terminar pasa a `setNota`). La corrección muestra todas las opciones. Los fallos siempre van a errores; la casilla «contar» solo decide historial y estadísticas. Panel fijo `#side` en pantallas ≥1340 px (el botón «Preguntas» sigue en las estrechas). Cancelar vuelve a `DEST_CANCEL` (de dónde vienes) y terminar a `DEST_FIN` (Tests, salvo que vengas de otra página que no sea Inicio).
- **Formato de texto (tanda 24)**: Notas y Tarjetas guardan texto plano con marcas (`**negrita**`, `*cursiva*`, `++subrayado++`, `~~tachado~~`, `==resaltado==`, `{r|rojo}` `{a|}` `{v|}` `{n|}`, `{g|grande}` `{p|pequeño}`, `#`/`##`/`###` títulos, `-` y `1.` listas, `>` cita, `---` línea, tablas con `|`). `mdHtml()` (app.js) lo pinta sin innerHTML; `montaFormato()` (biblioteca.html) pone la barra de formato sobre los textarea `n-x`, `t-p`, `t-r`. Tarjetas usa el acento naranja (`--tj`) y Notas el cian (`--no`) con aspecto de baraja y de cuaderno.
- **Visor (tanda 23)**: cada página lleva encima una capa de texto de pdf.js (`.textLayer`, transparente) para seleccionar y copiar, y un buscador propio («Buscar» o Ctrl+F) que indexa el texto de todas las páginas y resalta los resultados con `<mark>`. Si el PDF es una imagen escaneada, avisa de que no tiene texto. Notas: la etiqueta es texto libre con chips de las ya usadas (`etqNotas`). Los botones de cancelar usan `.btn.cancelar` (rojo suave). «Actualizar» está en el menú lateral junto a Ajustes (`.nav-act`, llama a `refrescarTodo`).
- Temario y Estructura tienen un selector «Origen de las preguntas» (Todos, Academia, ChatGPT…; pref
  `fuenteVista`, solo en ese dispositivo). Se activa con `usaFuente = true` en la página (vistas.js:
  `fuenteSel`, `qFuente`, `itemsSel`, `enFuente`, `histOk`, `chipsFuente`); filtra tests, preguntas, aciertos,
  errores y dudas, y los enlaces a test.html/tests.html llevan `&fuente=`. Inicio y Tests no lo usan.
- Los archivos de material **no están en este repo**: viven en el repositorio privado `mondongon-datos`
  (carpeta `biblioteca/` y la lista `biblioteca.json`). La lista se copia en `localStorage` (`ma2_bib`) y
  cada archivo guardado «sin conexión» va a la caché `ma-bib` del navegador, por eso la Biblioteca y el
  visor funcionan sin red con lo ya guardado.
- `visor.html` abre los PDF con **pdf.js 3.11.174 (build legacy, scripts clásicos)**, vendorizado en
  `vendor/pdfjs3/` (`pdf.min.js`, `pdf.worker.min.js`, `LICENSE`). Se eligió esta versión porque pdf.js 6.5
  no dibuja páginas en el Chrome 101 de la Galaxy Tab A (2016). Versión fija: no se actualiza sola; para
  cambiarla, `npm pack pdfjs-dist@X` fuera del repo y copiar los mismos archivos desde
  `package/legacy/build/`, probando siempre en la tablet antes de subir de versión.
  Recuerda la última página y el zoom por documento en `ma2_visor`. El porcentaje de la barra es un
  campo escribible (50–300 %) y los botones «Ancho» y «Página» fijan el ajuste; el 100 % equivale a
  «Ancho», porque la escala base es el ancho disponible (`fit = disp / base.width`). El ancho se mide
  antes de que aparezca la barra de desplazamiento vertical, por eso `visor.html` reserva su hueco con
  `html{scrollbar-gutter:stable}` (sin eso, en escritorio la hoja salía 15 px más ancha al abrir).
- Temporizador de estudio: `temporizador.js` (cargado en Inicio, Temario, Tests, Biblioteca, visor y Ajustes;
  no en `test.html`) crea un botón flotante con panel. Estado en localStorage por dispositivo (`ma2_temp`,
  `ma2_temp_cfg`, `ma2_temp_log`; no se sincroniza). Usa la hora de fin, no cuenta segundos. Alarma generada
  con Web Audio. Estilos al final de `style.css` (`.tmp*`). Se puede arrastrar (posición y estado oculto en
  `ma2_temp_ui`, por dispositivo), ocultar con la flecha y la alarma se repite en bucle hasta pararla
  (ajuste `bucle`, 9 sonidos en `SONIDOS`). El botón «Terminar» (visible solo con la cuenta en marcha o
  en pausa, en rojo) corta la sesión y suma lo estudiado a `ma2_temp_log`; «Reiniciar» también lo suma.
  El modo Descanso NO suma al estudio: por eso se distingue con color, con la palabra «Descanso» en el botón
  flotante y con un aviso en el panel; elegir o iniciar un descanso de más de 20 min pregunta si es estudio, y
  «Terminar» en un descanso de 10 min o más ofrece contarlo como estudio. En Ajustes del panel se puede añadir
  tiempo estudiado a mano (minutos y día) con `sumaLog(seg, dia)`.
  **El tiempo de estudio SÍ se sincroniza**: vive en `app.js` (`LS.estudio`, `estudioAdd`, `estudioSemana`),
  un dato por día y dispositivo (clave `AAAA-MM-DD|idDispositivo`, `ma2_dev`), fusionado con `mergeMap`; así
  nunca se pisan y el panel muestra Hoy y Esta semana (lunes a domingo) sumando todos los dispositivos. La
  primera vez se migra el antiguo `ma2_temp_log`, que ya no se usa. Llega al resto cuando ese dispositivo sincroniza.
- **Notas libres** (Biblioteca → Notas): apuntes propios con título, texto, tema y etiqueta, en `LS.libres`
  (`getLibres`, `setLibre`, `delLibre`), sincronizados con `mergeMap` y con tumbas al borrar. `SYNC_VER = 2`.
- **Tarjetas** (Biblioteca → Tarjetas): pregunta y respuesta con tema y etiqueta, en `LS.tarjetas`
  (`getTarjetas`, `setTarjeta`, `delTarjeta`, `repasaTarjeta`), sincronizadas con `mergeMap` y tumbas. Repaso espaciado por cajas
  (`CAJAS` = días hasta el siguiente repaso; fallar vuelve a la caja 0). «Pegar varias» admite `pregunta | respuesta` por línea.
  Todo el código está en `biblioteca.html` (bloque «tarjetas»). `carta(k, grande)` crea la tarjeta que se gira (CSS `.fc*`: 3D con
  `perspective`, `backface-visibility`, sin `:has` ni `color-mix` por el Chrome 101 de la tablet). Las tarjetas se agrupan en Bloque (abierto por defecto) > Tema (cerrado por defecto); lo abierto se recuerda en `ma2_tjui` (solo en el
  dispositivo, no se sincroniza). Con búsqueda o filtros activos se abre todo lo que coincide. Hay buscador, filtros por tema, etiqueta y
  estado, y «Estudiar este tema / bloque». Cada pestaña (Notas, Tarjetas) abre con una tarjeta `.ib` que explica para qué sirve.
  En la cuadrícula cada tarjeta se gira al
  tocarla; «Estudiar hoy / Estudiar todas» abre el modo estudio (`est`, `pintaEst`): tarjeta grande, ✕ «No la sabía» / ✓ «La sabía»
  (llaman a `repasaTarjeta`), flechas y deslizar para moverse, espacio para girar, pantalla final con «Repasar las falladas».
  Opciones guardadas en `ma2_prefs` (`tjAzar`, `tjInv`). Estado de cada tarjeta: Nueva (sin `s`), Aprendiendo, Dominada (caja 4 o más).
  Las etiquetas son texto libre; se sugieren las ya usadas más cuatro base (`ETQ_BASE`) y sirven de filtro.
- **Ajustes → Tiempo de estudio**: resumen plegado (hoy, semana, media de 7 días y gráfico); «Corregir un día» abre un calendario propio
  (mes y año siempre visibles, `pintaCal`) y llama a `estudioCorrige`. No se usa `<input type=date>` porque el selector del navegador no
  indica en qué mes se está al desplazarse.
- **Estructura de la norma** (`estructura.html?n=ce`; los botones están en la cabecera de cada bloque del Temario: CE y LOTC en el I, Ley 39/2015 y Ley 40/2015 en el III): Título → Capítulo → Sección con
  sus preguntas, sacadas de la `ref` de cada pregunta (`refInfo` en `app.js`; la norma es LOTC si la ref o el título del test
  lo dicen, si no CE). Los tramos están en `estructura-ce.json` (para otra norma: otro `estructura-xx.json` y una línea en
  `NORMA_URL`). «Hacer test» abre `test.html?t=mixto&art=CE.15-29` (filtro `art=NORMA.desde-hasta`, también con `t=errores`).
  «Pedir más preguntas» copia un prompt para ChatGPT con el tramo, las preguntas que ya existen y los artículos sin cubrir.
  El acierto por tramo sale de `ar` (acierto por artículo) que desde ahora guarda cada intento en el historial. En las
  `ref` de los tests nuevos, los artículos van con cifras («Artículo 22.4»), y los de la LOTC con «LOTC» en la ref y en el título.
- **Al cambiar algo**: sube `VERSION` en `sw.js` si cambia la lista `PRECACHE`, y sube el parámetro
  `?v=` de los recursos (`style.css?v=…`, `app.js?v=…`…) en **todas** las páginas HTML para forzar la recarga.

## Trabajo entre dos equipos

Este proyecto se usa desde dos equipos distintos; el hook `SessionStart` de `.claude/settings.json`
hace `git pull --ff-only` al empezar. Reglas:

1. **Al empezar**, comprobar con `git status` que no hay cambios sin subir de una sesión anterior y
   avisar al usuario si los hay.
2. **Si `git pull` falla o hay conflicto**, no resolverlo por su cuenta: pararse y explicar al
   usuario qué pasa.
3. **Al terminar un cambio pedido por el usuario**, hacer `git status` y `git diff --stat`, mostrar
   el resumen, y después commit y push.
4. **Solo se suben archivos de la web**, nunca material de la academia ni tokens.
5. **Si va a tocar `sw.js` o la lista `PRECACHE`**, recordar al usuario que hay que subir `VERSION`.
6. **No arrancar servidores ni procesos en segundo plano** (`npx serve`, `python -m http.server`…) salvo que el
   usuario lo pida; si hace falta uno de prueba, cerrarlo al terminar. El usuario no usa servidores locales.
- **Tarjeta «En blanco» y tests de bloque (tanda 59)**: Dudas (solo con estrella, `getDudasSolo`) y En blanco (`b:1`, `getBlancos`) son tarjetas separadas en Tests e Inicio; `test.html?t=dudosas&tipo=duda|blanco` repasa cada una (sin `tipo` mezcla las dos). En tests.html, `itemTemas` de un test cuyo tema es `<bloque>-0` devuelve solo ese tema: no sale en los temas sueltos, ni en otros bloques, ni lleva «+N».
- **Cada test en su tema (tanda 60)**: en tests.html `itemTemas(it)` devuelve solo `[it.tema]` si el tema existe en el temario (también `<bloque>-0`); las preguntas de otros temas ya no hacen que el test salga en esos filtros ni lleve «+N». Las tarjetas de Practicar (`.hoy-lado .accion`) no fijan altura mínima para que se ajusten a la del Test mixto.
- **Tests globales y PDF (tanda 61)**: el pseudo-tema `<bloque>-0` se llama «Globales del bloque» (opción «Bloque X: … (tests globales)» en los desplegables); el primer elemento del desplegable de tema en tests.html es «Todos los tests del bloque». En las descargas (descarga.js: PDF, Word y Markdown) el enunciado va en negrita y las opciones, con su letra, en normal.
- **Desplegables (tanda 62)**: en `llenaTemasPlanos` los temas llevan un espacio largo (U+2003) delante, porque el `padding` de `<option>` no se pinta en el desplegable nativo y así se ve el bloque como encabezado y sus temas sangrados. Los desplegables y listas de tema de tests.html usan «BIV-T1: título (n)», sin « · ».
- **Pegar varias tarjetas (tanda 63)**: en Biblioteca > Tarjetas, una línea `## nombre` cambia la etiqueta de las tarjetas siguientes (máx. 40 caracteres); las que ya existen con el mismo tema, pregunta y respuesta se omiten. El tema es el del selector. Sirve para cargar lotes grandes de una vez (p. ej. 114 tarjetas de BVI-T2).
- **Tarjetas e Inicio (tanda 64)**: en Biblioteca > Tarjetas las etiquetas se filtran con un desplegable (`#t-etq`, con recuento) y en el formulario se eligen con un `<datalist>`; el filtro de estado añade «Falladas alguna vez» (`f > 0`, no se borra al quitar de Difíciles) y cada tarjeta guarda la fecha de su último fallo (`ff`). Las tarjetas que se saben no se descartan: suben de caja (CAJAS) y vuelven espaciadas. En Inicio, `.inicio-top` pone la sesión a todo el ancho y Tu estudio y Tu racha debajo, lado a lado, para que no queden huecos.
- **Puntuación (tanda 65)**: las fórmulas viven SOLO en `calcMetricas()` de `app.js` (`PENAL = 1/3`, sin redondeos; `fmtN`/`fmtDur` formatean al mostrar; precisión = `null` si no hay contestadas). La pantalla de resultados (`pintaResultado` en `test.html`) manda con la nota neta sobre 10, barra verde/roja/gris (sin dudas) y un «Más detalle» con el resto. El historial guarda ahora `dudas` y `neta` exacta (sin redondear); los intentos antiguos no tienen `dudas` y se recalculan desde right/wrong/blank/total. Punto de vuelta atrás: tag `antes-puntuacion` (commit 331f904).
- **Porcentajes netos (tanda 66)**: `statsFor` y `temaStats` (app.js) usan `calcMetricas`: el % de un test es NETO. Por tema, `byTema[t]` guarda ahora `w` (errores); en intentos antiguos solo se deduce si el test era de un único tema (errores = los del intento). `temaStats` marca `neto: true` solo si TODOS los intentos del grupo tienen errores; si no, cae a bruto y la interfaz lo etiqueta «bruto» (`pctTxt` en vistas.js; umbral de «flojo» 80 neto / 85 bruto, `flojoLim`). Tarjetas: `fa` (fecha del último acierto) y `ac` (aciertos) + filtro «Acertadas alguna vez».
- **Comparar intentos (tanda 67)**: en el historial de `test.html`, `pintaComparativa(h)` muestra una tabla con los últimos 6 intentos del test (nota neta, precisión, errores, blancos, dudas y tiempo, todo desde `calcMetricas`) y la columna «Último vs anterior» (verde si mejora, rojo si empeora; el tiempo es neutro). Los datos que un intento antiguo no guardó (dudas) salen «–», nunca inventados.
- **Estructura en neto (tanda 68)**: `ar[artículo]` guarda ahora `[aciertos, total, errores]` (los intentos antiguos solo `[aciertos, total]`). `acierto()` de `estructura.html` usa `pctEx` (vistas.js): neto si los últimos 3 intentos con datos del tramo guardan errores; si no, bruto y se rotula «(bruto)».
- **Biblioteca: Secciones y recursos (tanda 69)**: el tope de copia sin conexión de Biblioteca es 500 MB (`BIB_TOPE` en biblioteca.js; el texto de Ajustes está escrito a mano). En la vista de bloque cada tema muestra nombre, nº de documentos y un único botón «Secciones» (`menuSecciones`) con los accesos a Ejercicios, Tests y Apuntes; se cierra con clic fuera o Escape. «Recursos generales» (`.bib-gen`) es un botón con icono y subtítulo, a la derecha de Origen.
- **Personalizar bloques (tanda 70)**: `LS.pers` (`ma2_pers`, sincronizado y en la copia de seguridad) guarda `n:<id>` = nombre propio de un bloque o tema y `s:<bloque>` = orden (`o`) y secciones ocultas (`h`) de Ejercicios, Tests y Apuntes. `aplicaNombres()` (app.js, tras cargar `temario.json` y tras sincronizar) pone los nombres en `_temario` (el oficial queda en `b._tit` / `t._cor`), así que toda la web los usa. Panel en Biblioteca > bloque > «Personalizar» (`panelPers`); un campo vacío o igual al oficial borra el cambio. El botón «Secciones» de cada tema toma el color del bloque (`--bc` / `--bt`).
- **Botón de personalizar (tanda 71)**: en la cabecera del bloque es un botón redondo con icono de ajustes (`.bib-pers-b`), con el color del bloque; el texto va en `title` y `aria-label`.
- **Origen BOE y tipo Examen (tanda 72)**: `ORIGENES` en biblioteca.js es Academia, BOE y Propio (el último es el valor por defecto del formulario); BOE tiene color granate (`.org-boe`, `.o-boe`) y se detecta si el nombre del archivo contiene «BOE». El tipo `Examen` (antes de «Otro») se detecta con «examen», «cuestionario» o «plantilla» en el nombre.
- **Origen libre (tanda 73)**: el desplegable Origen del formulario de Biblioteca ofrece Propio, BOE, Academia, los orígenes que ya uses y «Otro origen (escribirlo)…» (`rellenaOrigenes`, `origenForm`, `origenesConocidos`; mismo patrón que Tipo). Los chips de filtro muestran los orígenes que tienen documentos, incluidos los escritos a mano.
- **sw.js VERSION v19 (tanda 74)**: se subió para forzar que los dispositivos tiraran la copia antigua del núcleo cuando no veían las tandas 72 y 73.
- **Tanda 75 (exámenes INAP)**: origen «INAP» (azul, `.org-inap`/`.o-inap`, autodetección `\binap\b` en `clasificaNombre`); `esAcademia()` ahora incluye INAP, así que sus tests van al repo privado `tests-academia/` (no se reproducen en abierto); `nuevo.html` tiene «Subir varios tests de golpe (.json)» (secuencial, no sobrescribe los existentes); en tests de supuesto, `q` = caso + «\n\n» + pregunta: `test.html` pinta el caso en un recuadro `.qcaso` con scroll y solo la pregunta como título (en la revisión solo la pregunta); «Sin tema» pasa a «En general» en Tarjetas y Notas (la clave interna sigue siendo `General`).
- **Tanda 76**: «Subir archivo» de `nuevo.html` acepta varios (si son >1 va por `window.procesaLote`); «Recursos generales» más compacto (sin subtítulo); en la vista General, los documentos de origen INAP salen en la carpeta plegable «Exámenes INAP» con una subcarpeta por año (el año se saca del título); mensajes de error de la subida múltiple con `--ko`.
- **Tanda 77**: las subcarpetas por año de «Exámenes INAP» van sangradas, con marco propio y flecha de plegado (`.bib-carp.sub`).
- **Tanda 78**: estructura de la Ley 39/2015 (`estructura-lpac.json`, norma `LPAC`) y de la Ley 40/2015 (`estructura-lrjsp.json`, norma `LRJSP`), con los botones de las cuatro normas en la cabecera de su bloque (`ESTRUCTURAS` en `temario.html`; volver desde la estructura va a `temario.html#bloque-X`). Cada JSON lleva `bloque` y, si un título pertenece a otro tema, `tema` en ese título (se usa en el prompt de «Pedir más preguntas»). `refInfo` (`app.js`) ahora lee todos los artículos de la ref («9.3, 11.3 y 13.2»), reconoce «Ley 39/2015», «Ley 40/2015», LPAC y LRJSP, y una ref sin norma ya no cuenta como CE fuera de los temas I-1 a I-5 y I-9: en III-0 a III-3 cuenta como Ley 39/2015 (Ley 40/2015 si el título del test lo dice); en el resto de bloques no cuenta. Claves de `ar` en el historial: número (CE), `L`+n (LOTC), `P`+n (Ley 39), `S`+n (Ley 40). Las preguntas nuevas deben terminar la ref con «— Ley 39/2015» o «— Ley 40/2015».
- **Tanda 90**: el resaltado de `.art-sel` pasa de amarillo fluorescente a una barra fina a la izquierda (`inset box-shadow` de 3px, ámbar) con un fondo ámbar al 10 % de opacidad, que vale en tema claro y oscuro; no cambia el color del texto. Solo CSS.
- **Tanda 89**: (1) `estructura.html` ya no enseña «Constitución Española» mientras carga otra norma: el `h1` toma el `corto` de `NORMAS` según `?n=` desde el primer momento. (2) El visor de artículos **resalta en amarillo** el apartado o la letra citados: `detalleArt('7.1.k')` -> `{ ap: '1', letra: 'k' }` y `marcaDetalle` marca el párrafo `k)` dentro del apartado `1.` (o el apartado entero si solo se cita el número, o la letra suelta si el artículo no tiene apartados numerados) y lo centra con `scrollIntoView`. Solo en el artículo citado, no al navegar con Anterior/Siguiente. Si no encuentra el apartado o la letra, no resalta nada.
- **Tanda 94**: Memorizar se reordena en una sola ruta, **Bloque > Tema > Apartado**, sin pestañas. Rutas: `#hoy` (inicio), `#b/III`, `#t/III-3`, `#a/<id>` (apartado) y `#tarjetas` (buscar y editar todas). Un **apartado** es un objetivo `o:<id>` de `LS.memo`; ahora puede no tener norma (`n: ''`, `arts: []`) y guarda `ets` (etiquetas que recoge), `no` (formas que no entran al practicar) y `hoja`. `arbol()` reparte todo sin duplicados: cada tarjeta o tabla va al apartado elegido (`ap`), al de su etiqueta, al de los artículos que cita o a uno automático que no se guarda (`et|<tema>|<etiqueta>` o `s|<tema>`). `vistaInicio`, `vistaBloque` y `vistaAp` pintan las pantallas; un formulario abierto ocupa la pantalla (`abreForm`, `sal`). Importar crea el apartado en el mismo paso. Se quita el modo estudio aparte de las tarjetas: se practican en las sesiones. `sw.js` **v25**.
- **Tanda 93**: Memorizar pasa a organizarse por bloque y tema. Pestaña «Mi plan» con rutas `#hoy`, `#b/III` y `#t/III-3` (variable `amb`); Temario enlaza cada tema con `memorizar.html#t/<id>`. Vista general (sesión, repasos de los próximos 7 días, temas en marcha y bloques), vista de bloque y vista de tema (artículos, leyes del tema con «Añadir» por capítulos sacados de `estructura-<n>.json`, tablas, tarjetas por etiqueta). `temaDeArt` reparte la CE entre temas con `TEMA_CE`. Tipos nuevos: **tabla** (`TABLAS` de serie y propias en `LS.memo` como `b:<id>`; progreso `e:tabla:<id>:T`) y **hoja** en blanco (clave `B`, no activa por defecto; compara con el BOE por datos clave). **Configurar** (`cfgMe`, prefs de este dispositivo): `meNue` nuevos al día (15; -1 sin límite; cuenta con el campo `i`, día en que se empezó), `meRit` ritmo (`RITMOS` en app.js), `meOrd`, `meNo` tipos excluidos, `meEsc` escribir en los huecos, `meSolo` sin huecos débiles, y reiniciar el progreso de un bloque o tema. `sw.js` **v24**.
- **Tanda 92**: apartado nuevo **Memorizar** (`memorizar.html` + `memorizar.js`), quinto del menú, con dos pestañas. **Hoy**: objetivos por artículos (norma + artículos, nombre, PAC y tema), sesión de 15, 30 o 60 minutos (`armaSesion`: primero lo fallado y dudoso, un tercio del tiempo para lo nuevo) y refuerzo. **Tarjetas**: lo que estaba en Biblioteca (mismo `LS.tarjetas`; `biblioteca.html#tarjetas` redirige). Los ejercicios se generan del texto de `articulos-<n>.json` (`generaEj`): listas de 3 o más letras u ordinales y textos con huecos (`FUERTE`: plazos, mayorías, silencio; `DEBIL`: podrá, deberá, firme…); no se guarda el texto, solo el progreso, en `LS.memo` (`o:<id>` objetivos, `e:<norma>:<art>:<clave>` ejercicios), sincronizado con `mergeMap` y en la copia de Ajustes. **OJO**: la clave `H<n>` es el índice del párrafo: si se cambia el orden de los párrafos de un artículo, se pierde su progreso. Tres respuestas (`pasaCaja`: n, d, s): solo sube de caja si ya tocaba, así que acertar dos veces el mismo día no cuenta. Importación con vista previa (`leeTarjetas`: CSV, TSV, TXT de Anki y JSON; `revisaTj` avisa si un artículo no existe o un plazo no está en los artículos citados). `montaFormato`, `normaBusca` y `opcionesTema` pasan de `biblioteca.html` a `vistas.js`. `sw.js` **v23**. Comprobar también `node --check memorizar.js`.
- **Tanda 91**: **Ley 29/1998 (LJCA)** con estructura y visor de artículos: `n` ljca, pref `J`, bloque III, tema III-3, BOE-A-1998-16718 (texto consolidado, última modificación 3 de enero de 2025). `articulos-ljca.json` (149 artículos: 1–139 más 87 bis, 87 ter, 102 bis, 122 bis/ter/quater y 127 bis/ter/quater/quinquies; solo articulado, sin disposiciones; los arts. 95 a 101 están suprimidos y figuran como «(Suprimido)»). `estructura-ljca.json`: 6 títulos con capítulos y, en el Título IV, las secciones; los bis comparten número con su artículo base, así que los capítulos III–V del Título V y las secciones 6.ª y 7.ª del cap. III del Título IV comparten el mismo número (127 y 102). **Campo nuevo `suprimidos`** (lista de números) en la estructura: `datos()` de `estructura.html` no los cuenta como artículos ni los pide como «sin pregunta»; el total de la cabecera sale de `tot.total`. Registrada en `NORMAS`, `ART_TXT` y `PRECACHE` de `sw.js` (**VERSION v22**). Se reconoce en las referencias por «Ley 29/1998», «29/1998» o «LJCA».
- **Tanda 88**: dos normas nuevas con estructura y visor de artículos: **RD 365/1995** (Reglamento de Situaciones Administrativas; `n` rd365, pref `A`, tema IV-4, 23 artículos, BOE-A-1995-8730) y **RD 33/1986** (Reglamento de Régimen Disciplinario; `n` rd33, pref `D`, tema IV-6, 51 artículos, BOE-A-1986-1216). Se añadieron a `NORMAS`, `ART_TXT` y al `PRECACHE` de `sw.js` (**VERSION v21**). El texto del RD 365/1995 sale del PDF consolidado del BOE; el del RD 33/1986 del **escaneo del BOE de 1986** (sin títulos de artículo, porque el original no los tiene): se corrigieron a mano las erratas evidentes de la capa de texto («Ja Ley», «hormas», «jomada», «intruido», «Ministo»…, «suceptibles»→«susceptibles»). Solo se incluye el articulado (no disposiciones adicionales, transitorias ni derogatoria). Desde ahora una referencia que cite «33/1986» o «365/1995» cuenta en la estructura de esa norma (antes se ignoraba).
- **Tanda 87**: (1) en Repasos, los botones «Repasar errores/dudas/en blanco» respetan el filtro de bloque/tema de esa página (añaden `&bloque=` o `&tema=` y cuentan solo lo de ese ámbito; sin filtro, todo lo pendiente). (2) `sw.js` **VERSION v20**: `articulos-<n>.json` y `estructura-<n>.json` de las 10 normas entran en `PRECACHE` (≈1,3 MB), así que el visor de artículos y las estructuras funcionan sin conexión desde la primera instalación; al añadir una norma nueva, añadir su `n` a esa lista y subir `VERSION`. (3) Texto de ayuda del desplegable «Qué repasar» con concordancia («1 pregunta pendiente»).
- **Tanda 86**: en el repaso de errores, dudas y preguntas en blanco (`test.html?t=errores|dudosas`, `ES_BANCO`) la pantalla de inicio lleva un desplegable «Qué repasar» (`pintaAmbito`/`aplicaAmbito`): todas las pendientes, todo un bloque o un tema (con el número de preguntas de cada uno; solo si hay más de un tema). Se calcula con el `tema` de cada pregunta del banco (`poolAll`), así que las preguntas nuevas se ordenan solas y no hay migración; el modo Estudio/Examen se elige como siempre en la misma pantalla. Los parámetros `bloque`/`tema` de la URL siguen acotando el conjunto de partida.
- **Tanda 85**: `ART_TXT` pasa a incluir también CE, LOTC, Ley 39/2015, Ley 40/2015 y TREBEP (sus `articulos-<n>.json`, extraídos de los PDF consolidados del BOE; las notas editoriales del BOE —«Téngase en cuenta…»— van como párrafos que empiezan por «§» y el visor las pinta aparte). Las normas con artículos en palabras (LOTC) y los bis/ter/quater de la LOTC y LRJSP usan la clave «75 bis», «108 ter»… Las citas aceptan «·», «—» y «-» entre el artículo y la norma («Art. 3 · Ley 39/2015»). Al extraer el texto, los encabezados TÍTULO/CAPÍTULO/Sección solo se reconocen en mayúsculas/forma oficial: una línea de texto que empieza por «capítulo II del título III…» se tragaba el resto de la página.
- **Tanda 84**: las citas de artículos de las normas con texto propio (`ART_TXT` en app.js: RD 364/1995, Ley 53/1984, RD 462/2002, RDLeg 4/2000 y RDLeg 670/1987) abren un visor dentro de la web (`abreArticulo`, ventana con el texto de `articulos-<n>.json`, anterior/siguiente, «Ver en el BOE»); las de las demás normas siguen yendo al BOE. Para añadir otra norma: su `articulos-<n>.json` ({norma, arts:{"41":{t,p:[…]}}}, extraído del PDF consolidado del BOE) y su `n` en `ART_TXT`. Además, en las notas una cita sin norma («Art. 27.4 →») usa la norma de su título (`normaDeNota`/`normaDeTexto`, solo si el título nombra una única norma; en las notas de una pregunta, la única de su referencia; en las tarjetas, la de su etiqueta); no se aplica si el texto que sigue cita otra norma (`RE_OTRA`).
- **Tanda 83**: las citas de artículos en notas y tarjetas (`mdInline` → `textoConRefs`, app.js) son enlaces al BOE en pestaña nueva: «art. 14 CE», «artículos 5 y 6 de la Ley 40/2015», «Ley 39/2015, art. 21». Solo se enlaza si la cita nombra una norma de `NORMAS` (alias de CE/LOTC/LPAC/LRJSP en `BOE_ALIAS`; las demás usan su `re`); «art. 14» sin norma no. URL `https://www.boe.es/buscar/act.php?id=<boe>#a<n>` (bis/ter → `#a108bis`; no verificado que el BOE use ese ancla para los bis). El enlace detiene la propagación del clic para no girar la tarjeta.
- **Tanda 82**: estructuras del RD 364/1995 (`rd364`, clave `R`), Ley 53/1984 (`incomp`, `I`), RD 462/2002 (`rd462`, `N`), RDLeg 4/2000 MUFACE (`muface`, `M`) y RDLeg 670/1987 Clases Pasivas (`clasespasivas`, `C`), todas en el bloque IV y en `NORMAS`. Las que no tienen títulos (Ley 53, RD 462, MUFACE) usan cada capítulo como «título» y sus secciones como «grupos»; el RDLeg 670/1987 tiene cuatro niveles (título, subtítulo, capítulo, sección), así que sus subtítulos van como títulos «Título I, Subtítulo I/II». Los artículos bis/ter… cuentan con el número del artículo base (RD 364: 66 bis y 66 ter dentro del 66; RDLeg 670: 37 bis dentro del 37). Las tarjetas de la raíz quitan también el prefijo «Capítulo X.» del nombre.
- **Tanda 81**: TREBEP (`estructura-trebep.json`, norma `TREBEP`, clave de acierto `T`+n, botón en el bloque IV). Las normas con vista «Estructura» están ahora en UNA tabla, `NORMAS` (app.js): de ahí salen `NORMA_PREF`, `PREF_NORMA`, `NOMBRE_NORMA`, los botones del Temario, el selector, las URL del BOE y el sufijo de las refs nuevas. Para añadir otra norma: su `estructura-XX.json` (con `bloque`, `tema`, y `tema` por título si procede) + una entrada en `NORMAS` con `re` (cómo la nombra una ref; solo cuenta si la ref la nombra, nunca por defecto) y una `pref` nueva de una letra. Las refs de las preguntas nuevas deben terminar con la norma, p. ej. «Artículo 14 — TREBEP».
- **Tanda 80**: `RE_OTRA` (app.js) reconoce también «Código Civil/Penal»: una ref a ellos no cuenta como Ley 39/2015 en los temas III-0 a III-3.
- **Tanda 79**: en `refInfo`, un número de artículo mayor que 102 (último de la LOTC) y hasta 169 en una ref LOTC sin norma propia se cuenta como CE («Artículo 163 y art. 35 LOTC» = CE 163 + LOTC 35).
