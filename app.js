'use strict';
if (window.__PUERTA) throw new Error('cerrado');                 // página tapada por puerta.js: no se ejecuta nada más
/* =====================================================================
   Mi Academia · lógica compartida (portada, test y alta de tests)
   ===================================================================== */

// ---- CONFIGURACIÓN (cambia solo si renombras el repo) ----------------
const CFG = {
  user: 'victoor20', repo: 'web-mondongon', dir: 'tests',
  datos: { repo: 'mondongon-datos', path: 'progreso.json' },   // repositorio PRIVADO donde se sincroniza tu progreso
  fuenteAntigua: 'ChatGPT'                                       // origen que se asume en los tests que no lo indican
};
const FUENTES = ['ChatGPT', 'Claude', 'Gemini', 'Propio', 'Academia', 'INAP'];
// ----------------------------------------------------------------------

const LS = { hist: 'ma2_historial', err: 'ma2_errores', list: 'ma2_lista', dud: 'ma2_dudosas', notas: 'ma2_notas', prefs: 'ma2_prefs', bloc: 'ma2_bloc', curso: 'ma2_curso:', cursoT: 'ma2_cursos_t', bloc2: 'ma2_bloc2', sync: 'ma2_sync', estudio: 'ma2_estudio', libres: 'ma2_libres', tarjetas: 'ma2_tarjetas', itin: 'ma2_itin', apuntes: 'ma2_apuntes', pers: 'ma2_pers', memo: 'ma2_memo' };
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const $ = id => document.getElementById(id);
function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
function jget(store, key, def) {
  try { const v = JSON.parse(store.getItem(key)); return v === null ? def : v; } catch (e) { return def; }
}
function jset(store, key, val) { try { store.setItem(key, JSON.stringify(val)); } catch (e) { /* sin espacio o bloqueado */ } }

function fmtTime(s) {
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return (h ? String(h).padStart(2, '0') + ':' : '') + String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}
function fmtDur(s) {                                                  // 17 min 10 s
  s = Math.max(0, Math.round(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h} h ${m} min ${r} s` : m ? `${m} min ${r} s` : `${r} s`;
}
/* Fórmulas de evaluación: UN solo sitio. Se calcula con la fracción exacta 1/3 y sin redondear; se redondea solo al mostrar (fmtN). */
const PENAL = 1 / 3;                                                  // −1/3 de punto por error (bases de la convocatoria)
function calcMetricas(r) {                                            // r = { right, wrong, blank?, total, elapsed? }
  const A = Math.max(0, +r.right || 0), E = Math.max(0, +r.wrong || 0), T = Math.max(0, +r.total || 0);
  const B = r.blank != null ? Math.max(0, +r.blank || 0) : Math.max(0, T - A - E), C = A + E;
  const neta = A - E * PENAL, seg = Math.max(0, +r.elapsed || 0), pc = (n, d) => (d > 0 ? n / d * 100 : null);
  return { T, A, E, B, C, neta, nota: T > 0 ? neta / T * 10 : null, pctNeto: pc(neta, T), pctBruto: pc(A, T), precision: pc(A, C),
    pctErr: pc(E, T), pctBlanco: pc(B, T), pctContest: pc(C, T), seg, tMedio: T > 0 && seg > 0 ? seg / T : null };
}
function fmtN(n, max = 2, min = 0) {                                  // número con coma decimal; null / NaN / Infinity → «–»
  if (n === null || n === undefined || !isFinite(n)) return '–';
  if (Math.abs(n) < 0.5 * Math.pow(10, -max)) n = 0;                  // evita «-0»
  return n.toLocaleString('es-ES', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: false }).replace('-', '−');
}
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fmtDay(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? { d: String(+m[3]), m: MES3[+m[2] - 1] } : null;
}
function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}
function hash(str) {
  let h = 5381;
  for (const c of str) h = ((h << 5) + h + c.codePointAt(0)) >>> 0;
  return h.toString(36);
}
// identifica una pregunta por test + texto (sobrevive a reordenar el JSON)
const qkey = (testId, text) => testId + '#' + hash(text);

function randInt(max) {
  if (window.crypto && crypto.getRandomValues) {
    const a = new Uint32Array(1), lim = Math.floor(4294967296 / max) * max;
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % max;
  }
  return Math.floor(Math.random() * max);
}
function shuffle(items) {
  const v = [...items];
  for (let i = v.length - 1; i > 0; i--) { const j = randInt(i + 1); [v[i], v[j]] = [v[j], v[i]]; }
  return v;
}

/* ---------- validación del formato de test ---------- */
function validateTest(d, temaIds) {
  const errors = [], warnings = [];
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { errors: ['El contenido debe ser un objeto JSON { ... }.'], warnings };
  const known = temaIds && temaIds.size ? temaIds : null;
  if (!d.titulo || typeof d.titulo !== 'string') errors.push('Falta "titulo".');
  if (!d.tema) warnings.push('Falta "tema" (código del temario, p. ej. I-1).');
  else if (known && !known.has(d.tema)) warnings.push(`"tema" «${d.tema}» no es un código del temario (p. ej. I-1, III-3, VI-5).`);
  if (d.fuente !== undefined && typeof d.fuente !== 'string') errors.push('"fuente" debe ser un texto (p. ej. "ChatGPT").');
  if (!d.fecha) warnings.push('Falta "fecha" (AAAA-MM-DD).');
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) errors.push('"fecha" debe tener formato AAAA-MM-DD.');
  if (!Array.isArray(d.preguntas) || !d.preguntas.length) {
    errors.push('"preguntas" debe ser una lista con al menos 1 pregunta.');
    return { errors, warnings };
  }
  d.preguntas.forEach((p, i) => {
    const n = i + 1;
    if (!p || typeof p.q !== 'string' || !p.q.trim()) { errors.push(`Pregunta ${n}: falta "q" (el enunciado).`); return; }
    if (!Array.isArray(p.opciones) || p.opciones.length < 2 || p.opciones.some(o => typeof o !== 'string' || !o.trim())) {
      errors.push(`Pregunta ${n}: "opciones" debe tener al menos 2 textos no vacíos.`); return;
    }
    if (p.opciones.length !== 4) warnings.push(`Pregunta ${n}: tiene ${p.opciones.length} opciones (lo habitual son 4).`);
    if (p.tema && known && !known.has(p.tema)) warnings.push(`Pregunta ${n}: "tema" «${p.tema}» no es un código del temario.`);
    if (!Number.isInteger(p.correcta) || p.correcta < 0 || p.correcta >= p.opciones.length)
      errors.push(`Pregunta ${n}: "correcta" debe ser un número entre 0 y ${p.opciones.length - 1} (0 = primera opción).`);
    if (p.opciones.some(o => /^\s*[A-Da-d][\)\.]\s/.test(o)))
      warnings.push(`Pregunta ${n}: alguna opción empieza por "A)", "B)"… Quita las letras, la web las pone sola.`);
    if (new Set(p.opciones.map(o => o.trim().toLowerCase())).size !== p.opciones.length)
      warnings.push(`Pregunta ${n}: hay opciones repetidas.`);
  });
  return { errors, warnings };
}

/* ---------- artículos citados en la referencia de una pregunta (para ordenar por Título, Capítulo y Sección) ---------- */
/* Normas con vista «Estructura». Clave de acierto por artículo en el historial (`ar`): CE = número, LOTC = L+n, Ley 39/2015 = P+n, Ley 40/2015 = S+n. */
/* REGISTRO ÚNICO de normas con vista «Estructura» (estructura.html). Para añadir otra norma: su estructura-XX.json, una entrada aquí
   (con `re`: cómo la nombra una referencia; se reconoce solo si la ref la nombra) y listo: botones, selector, claves de acierto y prompt salen de esta tabla.
   Las cuatro primeras tienen reglas propias en refInfo (norma por defecto según el tema); `pref` es la letra de su clave en el historial (`ar`) y no se repite nunca. */
const NORMAS = [
  { id: 'CE', n: 'ce', pref: '', corto: 'Constitución', btn: 'Estructura CE', bloque: 'I', boe: 'BOE-A-1978-31229', suf: '' },
  { id: 'LOTC', n: 'lotc', pref: 'L', corto: 'LOTC', btn: 'Estructura LOTC', bloque: 'I', boe: 'BOE-A-1979-23709', suf: ' LOTC' },
  { id: 'LPAC', n: 'lpac', pref: 'P', corto: 'Ley 39/2015', btn: 'Estructura Ley 39/2015', bloque: 'III', boe: 'BOE-A-2015-10565', suf: ' — Ley 39/2015' },
  { id: 'LRJSP', n: 'lrjsp', pref: 'S', corto: 'Ley 40/2015', btn: 'Estructura Ley 40/2015', bloque: 'III', boe: 'BOE-A-2015-10566', suf: ' — Ley 40/2015' },
  { id: 'LJCA', n: 'ljca', pref: 'J', corto: 'LJCA (Ley 29/1998)', btn: 'Estructura LJCA (Ley 29/1998)', bloque: 'III', boe: 'BOE-A-1998-16718', suf: ' — Ley 29/1998', re: /\b29\s*\/\s*1998\b|\bLJCA\b/ },
  { id: 'TREBEP', n: 'trebep', pref: 'T', corto: 'TREBEP', btn: 'Estructura TREBEP', bloque: 'IV', boe: 'BOE-A-2015-11719', suf: ' — TREBEP',
    re: /\bTREBEP\b|\bEBEP\b|Estatuto B[áa]sico del Empleado P[úu]blico|(?:RDLeg|Real Decreto Legislativo|\bRDL)\s*5\s*\/\s*2015/i },
  { id: 'RD364', n: 'rd364', pref: 'R', corto: 'RD 364/1995', btn: 'Estructura RD 364/1995', bloque: 'IV', boe: 'BOE-A-1995-8729', suf: ' — RD 364/1995', re: /\b364\s*\/\s*1995\b/ },
  { id: 'RD365', n: 'rd365', pref: 'A', corto: 'RD 365/1995', btn: 'Estructura RD 365/1995', bloque: 'IV', boe: 'BOE-A-1995-8730', suf: ' — RD 365/1995', re: /\b365\s*\/\s*1995\b/ },
  { id: 'L53', n: 'incomp', pref: 'I', corto: 'Ley 53/1984', btn: 'Estructura Ley 53/1984', bloque: 'IV', boe: 'BOE-A-1985-151', suf: ' — Ley 53/1984', re: /\b53\s*\/\s*1984\b|Ley de Incompatibilidades/i },
  { id: 'RD33', n: 'rd33', pref: 'D', corto: 'RD 33/1986', btn: 'Estructura RD 33/1986', bloque: 'IV', boe: 'BOE-A-1986-1216', suf: ' — RD 33/1986', re: /\b33\s*\/\s*1986\b/ },
  { id: 'RD462', n: 'rd462', pref: 'N', corto: 'RD 462/2002', btn: 'Estructura RD 462/2002', bloque: 'IV', boe: 'BOE-A-2002-10337', suf: ' — RD 462/2002', re: /\b462\s*\/\s*2002\b/ },
  { id: 'MUFACE', n: 'muface', pref: 'M', corto: 'MUFACE (RDLeg 4/2000)', btn: 'Estructura MUFACE (RDLeg 4/2000)', bloque: 'IV', boe: 'BOE-A-2000-12140', suf: ' — RDLeg 4/2000', re: /\b4\s*\/\s*2000\b/ },
  { id: 'CLPAS', n: 'clasespasivas', pref: 'C', corto: 'Clases Pasivas (RDLeg 670/1987)', btn: 'Estructura Clases Pasivas (RDLeg 670/1987)', bloque: 'IV', boe: 'BOE-A-1987-12636', suf: ' — RDLeg 670/1987', re: /\b670\s*\/\s*1987\b|Clases Pasivas/i }
];
const NORMA_PREF = Object.fromEntries(NORMAS.map(z => [z.id, z.pref])), PREF_NORMA = Object.fromEntries(NORMAS.filter(z => z.pref).map(z => [z.pref, z.id]));
const NOMBRE_NORMA = Object.fromEntries(NORMAS.map(z => [z.id, z.corto]));
const claveArt = r => NORMA_PREF[r.norma] + r.n;
const RE_LPAC = /\b39\s*\/\s*2015\b|\bLPAC(?:AP)?\b|\bley\s*39\b/i, RE_LRJSP = /\b40\s*\/\s*2015\b|\bLRJSP\b|\bley\s*40\b/i;
const RE_LOTC = /LOTC|Ley Org[áa]nica\s*2\/1979/i, RE_CE = /\bCE\b|[Cc]onstituci[oó]n/;
const RE_OTRA = /\b\d{1,3}\s*\/\s*\d{4}\b|TREBEP|\bRDL?\b|\bRDLeg\b|Real Decreto|\bLO\s*\d|\bLGP\b|\bLCSP\b|\bLBRL\b|\bLOPJ\b|\bTUE\b|\bTFUE\b|C[óo]digo\s+(?:Civil|Penal)/;
function numsArt(s) {                                              // «47.1 y 48.1» -> [47, 48]; «9.3, 11.3, 12.2 y 13.2» -> [9, 11, 12, 13]
  const limpio = s.replace(/\b\d{1,3}\s*\/\s*\d{4}\b/g, ' ').replace(/\bleyes?\s+(?:org[áa]nica\s+)?\d+\b/ig, ' '), out = new Set(), re = /(?<![\d.])(?<!\d\s?[–-])(\d{1,3})(?!\d)/g;
  let m; while ((m = re.exec(limpio))) out.add(+m[1]);
  return [...out];
}
function refInfo(q) {                                              // [{ n: artículo, norma: id de NORMAS ('CE', 'LOTC', 'LPAC', 'LRJSP', 'TREBEP'…) }]
  const ref = String(q.ref || ''), tit = String(q.testTitulo || ''), tema = String(q.tema || ''), out = [];
  const lotcTest = RE_LOTC.test(tit) || (/LOTC/i.test(ref) && !/\bCE\b/.test(ref));
  const conBloque = /^[IVX]+-\d+$/.test(tema), enLeyes = /^III-[0-3]$/.test(tema);
  const defecto = enLeyes ? (/Ley 40\b|40\/2015|LRJSP|R[ée]gimen Jur[ií]dico del Sector/i.test(tit) ? ['LRJSP'] : ['LPAC'])    // sin norma en la ref: Ley 39 salvo que el test hable de la 40
    : (!conBloque || /^I-[0-59]$/.test(tema)) ? [lotcTest ? 'LOTC' : 'CE'] : [];                                                     // bloques II, IV, V, VI y otros temas del I: sin norma explícita no es CE
  let ultima = null;
  ref.split(/\s*;\s*|\s+y\s+(?=art[íi]culos?\b|art\.)|(?<=(?:\b\d{2}\s*\/\s*\d{4}|\b(?:LPAC|LRJSP|LOTC|CE|TREBEP)\b)[^;]*)\s+y\s+(?=\d[\d.a-z]*\s+(?:de\s+la\s+|del\s+)?(?:ley|LPAC|LRJSP|CE|LOTC|TREBEP)\b)/i).forEach(p => {
    if (/disposici|\bD[AFT]\b/i.test(p)) return;
    let ls = [];
    NORMAS.forEach(z => { if (z.re && z.re.test(p)) ls.push(z.id); });   // normas añadidas al registro: solo cuentan si la ref las nombra
    if (RE_LPAC.test(p)) ls.push('LPAC');
    if (RE_LRJSP.test(p)) ls.push('LRJSP');
    if (RE_LOTC.test(p)) ls.push('LOTC'); else if (RE_CE.test(p)) ls.push('CE');
    if (ls.length) ultima = ls;
    else if (RE_OTRA.test(p)) return;                              // otra norma sin estructura (RD 1777/1994…): no cuenta en ninguna estructura (y no hereda la anterior: «art. 95.2.n TREBEP y art. 3 RD 1777/1994»)
    else if (ultima) ls = ultima;                                  // «Artículo 5 y 6 de la Ley 40/2015»: el trozo sin norma hereda la anterior
    else ls = defecto;
    numsArt(p).forEach(n => ls.forEach(norma => out.push({ n: n, norma: (norma === 'LOTC' && n > 102 && n <= 169) ? 'CE' : norma })));   // la LOTC tiene 102 artículos: «Artículo 163 y art. 35 LOTC» es el 163 de la CE
  });
  return out;
}
const parteArt = spec => { const m = /^([A-Za-z]+)\.(\d+)-(\d+)$/.exec(spec || ''); return m ? { norma: m[1].toUpperCase(), d: +m[2], h: +m[3] } : null; };
const enRango = (q, spec) => { const p = parteArt(spec); return !p || refInfo(q).some(r => r.norma === p.norma && r.n >= p.d && r.n <= p.h); };
function etiquetasTest(titulo) {                                  // «Ampliación 01 - Constitución…» -> ['Constitución', 'Ampliación']
  const t = String(titulo || ''), out = [];
  if (/LOTC|Ley Org[áa]nica\s*2\/1979/i.test(t)) out.push('LOTC'); else if (/Constituci[oó]n/i.test(t)) out.push('Constitución');
  if (/^Ampliaci[oó]n/i.test(t)) out.push('Ampliación');
  return out;
}
function nombreAmbito(spec) {
  const p = parteArt(spec); if (!p) return '';
  return (NOMBRE_NORMA[p.norma] || p.norma) + ': ' + (p.d === p.h ? 'artículo ' + p.d : 'artículos ' + p.d + ' a ' + p.h);
}

function normalizeTest(id, d) {
  return d.preguntas.map(p => ({
    key: qkey(id, p.q), testId: id, testTitulo: d.titulo, tema: p.tema || d.tema || 'General',
    ref: p.ref || '', q: p.q, opciones: p.opciones, correcta: p.correcta, explicacion: p.explicacion || '', fijo: p.fijo === true
  }));
}

/* ---------- temario oficial (temario.json) ---------- */
let _temario = { bloques: [], byId: {} }, _temarioLoaded = false;
const BLOQUE_RE = /^(I|II|III|IV|V|VI)-\d+$/;
const bloqueOf = temaId => (BLOQUE_RE.test(temaId || '') ? temaId.split('-')[0] : null);
async function loadTemario() {
  if (_temarioLoaded) return _temario;
  try {
    const r = await fetch('temario.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    _temario = { bloques: d.bloques || [], byId: {} };
    _temario.bloques.forEach(b => {                                // «IV-0» = General del bloque IV: para tests y documentos de todo el bloque (simulacros del bloque…); no sale en las listas de temas
      _temario.byId[b.id + '-0'] = { id: b.id + '-0', corto: 'Globales del bloque', titulo: 'Tests globales del bloque ' + b.id, general: true };
      b.temas.forEach(t => { _temario.byId[t.id] = t; });
    });
    aplicaNombres();
  } catch (e) { _temario = { bloques: [], byId: {} }; }
  _temarioLoaded = true;
  return _temario;
}
// «SIM» = simulacro de programa completo: no es un tema del temario, pero se admite como tema de un test
const TEMA_SIM = 'SIM';
const temaIdSet = () => new Set([...Object.keys(_temario.byId), TEMA_SIM]);
// Código visible: «I-1» (así se guarda) se muestra como «BI-T1» = Bloque I, Tema 1
const codigoTema = id => String(id || '').replace(/^([IVX]+)-0$/, 'B$1').replace(/^([IVX]+)-(\d+)$/, 'B$1-T$2');
function temaLabel(id) {
  if (id === TEMA_SIM) return 'Simulacro (programa completo)';
  const t = _temario.byId[id];
  return t ? `${codigoTema(id)}: ${t.corto}` : (id || 'General');
}
const bloqueInfo = id => _temario.bloques.find(b => b.id === id) || null;
/* desplegable de destino con el bloque como opción elegible (valor «IV-0») y sus temas debajo, sangrados */
function llenaTemasPlanos(sel) {
  _temario.bloques.forEach(b => {
    const g = document.createElement('optgroup'); g.label = `Bloque ${b.id}: ${b.titulo}`;          // el grupo sale en negrita y sus opciones, sangradas
    g.append(new Option(`Bloque ${b.id} entero (tests globales)`, b.id + '-0'));
    b.temas.forEach(t => g.append(new Option(`${codigoTema(t.id)}: ${t.corto}`, t.id)));
    sel.append(g);
  });
}
/* filtro por tema: solo los temas que se pasan, agrupados por bloque */
function temasPorBloque(sel, ids) {
  const bloque = id => (/-0$/.test(id) ? id.split('-')[0] : bloqueOf(id));
  _temario.bloques.forEach(b => {
    const l = ids.filter(t => bloque(t) === b.id); if (!l.length) return;
    const g = document.createElement('optgroup'); g.label = `Bloque ${b.id}: ${b.titulo}`;
    l.forEach(t => g.append(new Option(/-0$/.test(t) ? `Bloque ${b.id} entero` : temaLabel(t), t))); sel.append(g);
  });
  ids.filter(t => !bloque(t) || !bloqueInfo(bloque(t))).forEach(t => sel.append(new Option(t === 'General' ? 'En general' : temaLabel(t), t)));
}
const temasConGeneral = b => [_temario.byId[b.id + '-0'], ...b.temas].filter(Boolean);   // «General del bloque» + sus temas (para los desplegables de destino)

/* ---------- listado de tests (API de GitHub) y carga ---------- */
async function listFiles() {
  const cached = jget(sessionStorage, LS.list, null);
  if (cached && Date.now() - cached.t < 120000) return cached.files;
  try {
    const r = await fetch(`https://api.github.com/repos/${CFG.user}/${CFG.repo}/contents/${CFG.dir}`);
    if (!r.ok) throw new Error('API ' + r.status);
    const files = (await r.json()).filter(f => f.type === 'file').map(f => f.name);
    jset(sessionStorage, LS.list, { t: Date.now(), files });
    jset(localStorage, LS.list, files);
    return files;
  } catch (e) {
    const last = jget(localStorage, LS.list, null);   // límite de la API o sin red: usa la última lista conocida
    if (last) return last;
    throw e;
  }
}
const baseName = n => n.replace(/\.(json|html)$/i, '');
function dateFromName(base) {
  const m = /^(\d{4}-\d{2}-\d{2})[_-]/.exec(base);
  return m ? m[1] : '';
}
function prettyFromName(base) {
  const t = base.replace(/^\d{4}-\d{2}-\d{2}[_-]/, '').replace(/^test[_-]/i, '').replace(/[_-]+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Devuelve { items, invalid }. items: {id, kind:'json'|'html', titulo, tema, fecha, n, url}
async function loadCatalog() {
  await loadTemario();
  const files = await listFiles();
  const jsons = files.filter(n => /\.json$/i.test(n));
  const jsonBases = new Set(jsons.map(baseName));
  const legacy = files.filter(n => /\.html$/i.test(n) && !jsonBases.has(baseName(n)));
  const invalid = [];
  const loaded = await Promise.all(jsons.map(async n => {
    const id = baseName(n);
    try {
      const r = await fetch(`${CFG.dir}/${encodeURIComponent(n)}`, { cache: 'no-cache' });
      if (!r.ok) return null;                       // subido pero aún no publicado por Pages
      const d = await r.json();
      const v = validateTest(d);
      if (v.errors.length) { invalid.push(n); return null; }
      const temas = {};                                   // tema -> nº de preguntas (admite temas por pregunta)
      d.preguntas.forEach(p => { const t = p.tema || d.tema || 'General'; temas[t] = (temas[t] || 0) + 1; });
      const tema = d.tema || Object.keys(temas).sort((a, b) => temas[b] - temas[a])[0];
      return { id, kind: 'json', titulo: d.titulo, tema, temas, fuente: (d.fuente || '').trim() || CFG.fuenteAntigua, fecha: d.fecha || dateFromName(id), n: d.preguntas.length, url: `test.html?t=${encodeURIComponent(id)}` };
    } catch (e) { invalid.push(n); return null; }
  }));
  const old = legacy.map(n => ({ id: baseName(n), kind: 'html', titulo: prettyFromName(baseName(n)), tema: 'Sin clasificar', temas: {}, fuente: 'Sin origen', fecha: dateFromName(baseName(n)), n: null, url: `${CFG.dir}/${encodeURIComponent(n)}` }));
  await privRefrescar();
  Object.values(privMeta()).forEach(m => { if (m && m.invalido && getToken()) invalid.push(m.invalido); });
  const items = [...loaded.filter(Boolean), ...old, ...privItems()]
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || b.id.localeCompare(a.id));
  return { items, invalid };
}

async function loadRawTest(id) {
  if (getToken() && privMeta()[id]) { const d = await privLeer(id); if (d) return d; }
  const r = await fetch(`${CFG.dir}/${encodeURIComponent(id)}.json`, { cache: 'no-cache' });
  if (!r.ok) {
    if (getToken()) { const d = await privLeer(id); if (d) return d; }
    throw new Error(`No se encuentra el test "${id}".`);
  }
  return r.json();
}
async function loadTestData(id) {
  const d = await loadRawTest(id);
  const v = validateTest(d);
  if (v.errors.length) throw new Error(`El test "${id}" tiene errores: ${v.errors[0]}`);
  return { data: d, preguntas: normalizeTest(id, d) };
}

/* ---------- GitHub: token y acceso a archivos ---------- */
const GH_KEY = 'ma2_gh_token';
const getToken = () => { try { return localStorage.getItem(GH_KEY) || ''; } catch (e) { return ''; } };
const ghHeaders = () => ({ 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + getToken(), 'X-GitHub-Api-Version': '2022-11-28' });
const ghFileUrl = (repo, path) => `https://api.github.com/repos/${CFG.user}/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
function b64utf8(s) { let bin = ''; new TextEncoder().encode(s).forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin); }
function fromB64utf8(b) { const bin = atob(b.replace(/\s/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
function ghError(status) {
  if (status === 401) return 'GitHub rechaza el token. Puede haber caducado o estar mal copiado. Créalo de nuevo y guárdalo en «Añadir test».';
  if (status === 403) return 'El token no tiene permiso de escritura. Revisa que tenga «Contents: Read and write» y que incluya el repositorio.';
  if (status === 404) return 'No encuentro el repositorio o el token no tiene acceso a él.';
  if (status === 409 || status === 422) return 'GitHub no ha aceptado el cambio por un conflicto. Inténtalo de nuevo en unos segundos.';
  return `GitHub ha devuelto un error (${status}).`;
}

/* ---------- tests de la academia: repositorio PRIVADO (tests-academia/) ----------
   No están en la web pública. Con el token de este dispositivo se listan, se bajan y se guardan en este
   dispositivo (Cache Storage 'ma-priv') para poder usarlos sin conexión. Sin token no aparecen. */
const PRIV = { dir: 'tests-academia', cache: 'ma-priv', meta: 'ma2_privcat', t: 'ma2_privcat_t', espera: 120000 };
const esAcademia = f => /^(academia|inap)$/.test(String(f || '').trim().toLowerCase());   // orígenes que se guardan en el repositorio privado
const privMeta = () => jget(localStorage, PRIV.meta, {});               // id -> { sha, item } (solo metadatos; el test va en la caché)
const privKey = id => new Request(location.origin + '/__priv/' + id);
const privItems = () => (getToken() ? Object.values(privMeta()).filter(m => m && m.item).map(m => m.item) : []);
function privItem(id, d) {
  const temas = {};
  d.preguntas.forEach(p => { const t = p.tema || d.tema || 'General'; temas[t] = (temas[t] || 0) + 1; });
  const tema = d.tema || Object.keys(temas).sort((a, b) => temas[b] - temas[a])[0];
  return { id, kind: 'json', priv: true, titulo: d.titulo, tema, temas, fuente: (d.fuente || '').trim() || 'Academia', fecha: d.fecha || dateFromName(id), n: d.preguntas.length, url: `test.html?t=${encodeURIComponent(id)}` };
}
async function privRefrescar(forzar) {                                 // sincroniza la lista y las copias con el repositorio privado
  if (!getToken() || !window.caches || navigator.onLine === false) return;
  if (!forzar && Date.now() - (+localStorage.getItem(PRIV.t) || 0) < PRIV.espera) return;
  try {
    const r = await fetch(ghFileUrl(CFG.datos.repo, PRIV.dir), { headers: ghHeaders(), cache: 'no-store' });
    if (!r.ok && r.status !== 404) return;
    const lista = r.ok ? (await r.json()).filter(f => f.type === 'file' && /\.json$/i.test(f.name)) : [];
    const meta = privMeta(), nuevo = {}, cache = await caches.open(PRIV.cache);
    for (const f of lista) {
      const id = baseName(f.name), ant = meta[id];
      if (ant && ant.sha === f.sha && await cache.match(privKey(id))) { nuevo[id] = ant; continue; }
      const g = await fetch(ghFileUrl(CFG.datos.repo, PRIV.dir + '/' + f.name), { headers: { ...ghHeaders(), 'Accept': 'application/vnd.github.raw' }, cache: 'no-store' });
      if (!g.ok) { if (ant) nuevo[id] = ant; continue; }
      const txt = await g.text(); let d; try { d = JSON.parse(txt); } catch (e) { continue; }
      if (validateTest(d).errors.length) { nuevo[id] = { sha: f.sha, invalido: f.name }; continue; }
      await cache.put(privKey(id), new Response(txt, { headers: { 'Content-Type': 'application/json' } }));
      nuevo[id] = { sha: f.sha, item: privItem(id, d) };
    }
    for (const id of Object.keys(meta)) if (!nuevo[id]) { try { await cache.delete(privKey(id)); } catch (e) { /* nada */ } }
    jset(localStorage, PRIV.meta, nuevo); localStorage.setItem(PRIV.t, String(Date.now()));
  } catch (e) { /* sin red o sin acceso: se queda lo que hay en el dispositivo */ }
}
async function privLeer(id) {
  const leer = async () => { try { const r = await (await caches.open(PRIV.cache)).match(privKey(id)); return r ? await r.json() : null; } catch (e) { return null; } };
  return (await leer()) || (await privRefrescar(true), await leer());
}

/* ---------- aspecto: claro, oscuro o el del sistema ---------- */
const META_TEMA = { claro: '#F2F4F8', oscuro: '#0E131E' };
function applyTema(t) {
  if (typeof document === 'undefined') return;
  const r = document.documentElement;
  if (t === 'claro' || t === 'oscuro') r.dataset.tema = t; else delete r.dataset.tema;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => {
    if (!m.dataset.orig) m.dataset.orig = m.content;
    m.content = META_TEMA[t] || m.dataset.orig;
  });
}
const ICONOS_TEMA = {
  sistema: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  oscuro: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'
};
function mountThemeControl(box) {
  if (!box) return;
  const actual = getPrefs().tema || 'sistema';
  box.className = 'ctl'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Aspecto de la web');
  box.replaceChildren();
  [['sistema', 'Como el sistema'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].forEach(([v, txt]) => {
    const b = el('button'); b.type = 'button'; b.title = txt; b.setAttribute('aria-label', txt); b.setAttribute('aria-pressed', String(v === actual));
    b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS_TEMA[v]}</svg>`);   // iconos fijos, no vienen de datos
    b.addEventListener('click', () => { setPref('tema', v); applyTema(v); [...box.children].forEach(c => c.setAttribute('aria-pressed', String(c === b))); });
    box.append(b);
  });
}

/* Botón de refresco: sincroniza, renueva la copia sin conexión (si ya la guardaste) y recarga. No se pone en pantalla de test. */
let _refrescando = false;
async function refrescarTodo(btn) {
  if (_refrescando) return; _refrescando = true;
  btn.classList.add('gira'); btn.disabled = true;
  try {
    if (navigator.onLine !== false) {
      if (getToken()) await conTiempo(syncNow(), 5000);
      if (offInfo().t) { const { items } = await loadCatalog(); await guardarOffline(items); }
    }
  } catch (e) { /* si algo falla, igualmente se recarga */ }
  location.reload();
}

/* ---------- progreso guardado en este navegador ----------
   Cada dato lleva una marca de tiempo (t) para poder fusionarlo con otros dispositivos.
   Lo borrado queda como «tumba» ({del:true,t}) para que el borrado también se sincronice. */
const nowT = () => Date.now();
const getHist = () => jget(localStorage, LS.hist, []);
const DET_PRESUPUESTO = 1200000;                                   // bytes máximos de detalle pregunta a pregunta en el historial (unos 1.300 simulacros de 100 preguntas)
function addHist(entry) {
  const h = getHist(); h.unshift(entry);
  const g = h.slice(0, 1000); let uso = 0;
  g.forEach(e => { if (!e.det) return; uso += JSON.stringify(e.det).length; if (uso > DET_PRESUPUESTO) delete e.det; });   // si se pasa, se pierde el detalle de los más antiguos; el resumen se conserva
  jset(localStorage, LS.hist, g);
}
function detPack(id, exam) {                                       // detalle compacto de un intento: «clave|respuesta+acierto» (la clave sin el id del test si todas lo llevan)
  const pref = id + '#', dp = exam.every(q => q.key.startsWith(pref));
  return { dp: dp, det: exam.map(q => (dp ? q.key.slice(pref.length) : q.key) + '|' + (q.selected === null ? '-' : q.selected) + (q.selected === q.correcta ? 1 : 0)) };
}
function histDet(x) {                                              // [[clave, respuesta (−1 = blanco), acierto]] de un intento, o null si solo tiene resumen
  if (!x || !Array.isArray(x.det)) return null;
  return x.det.map(d => { if (Array.isArray(d)) return d; const i = d.lastIndexOf('|'), k = d.slice(0, i), t = d.slice(i + 1); return [x.dp ? x.id + '#' + k : k, t[0] === '-' ? -1 : +t[0], +t[1]]; });
}
const vivos = raw => { const o = {}; Object.entries(raw || {}).forEach(([k, v]) => { if (v && !v.del) o[k] = v; }); return o; };
const getErr = () => vivos(jget(localStorage, LS.err, {}));      // errores: preguntas falladas
const getDud = () => vivos(jget(localStorage, LS.dud, {}));      // dudas: preguntas con estrella (y en blanco, con b:1)
const getDudasSolo = () => Object.fromEntries(Object.entries(getDud()).filter(([, v]) => !v.b));
const getBlancos = () => Object.fromEntries(Object.entries(getDud()).filter(([, v]) => v.b));
function bankSet(store, key, entry) {                              // p = primera vez, rs = veces resuelta; nota = la de la última vez
  const raw = jget(localStorage, store, {}), ant = raw[key] || {};
  const e = { ...entry, p: ant.p || nowT(), rs: ant.rs || 0, t: nowT(), ac: 0, due: diaMas(1) };   // al fallar o dudar se empieza de cero
  if (e.nota == null && ant.nota) e.nota = ant.nota;
  if (e.nota == null) delete e.nota;
  raw[key] = e; jset(localStorage, store, raw); scheduleSync();
}
function bankDel(store, key) {
  const raw = jget(localStorage, store, {});
  if (raw[key] && !raw[key].del) { raw[key] = { ...raw[key], del: true, res: nowT(), rs: (raw[key].rs || 0) + 1, t: nowT() }; jset(localStorage, store, raw); scheduleSync(); }   // resuelta: sale de pendientes pero se conserva en el historial
}
/* ---------- afianzar errores y dudas: salen tras 3 aciertos seguros y separados en días ---------- */
const AFIANZA = { veces: 3, espera: [2, 5] };                      // días hasta el 2.º y el 3.er acierto que cuentan
function diaMas(n) { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const tocaHoy = e => !(e && e.due && e.due > diaMas(0));
function bankAcierto(store, key) {                                 // null si esa pregunta no está pendiente
  const raw = jget(localStorage, store, {}), e = raw[key];
  if (!e || e.del) return null;
  if (!tocaHoy(e)) return { estado: 'pronto', ac: e.ac || 0, due: e.due };
  const ac = (e.ac || 0) + 1, fuera = ac >= AFIANZA.veces, due = fuera ? '' : diaMas(AFIANZA.espera[ac - 1]);
  raw[key] = { ...e, ac, due, t: nowT() }; jset(localStorage, store, raw);
  if (fuera) bankDel(store, key); else scheduleSync();
  return { estado: fuera ? 'fuera' : 'sube', ac, due };
}
function bankReinicia(store, key) {                                // en blanco o acertada con duda: vuelve a empezar
  const raw = jget(localStorage, store, {}), e = raw[key];
  if (!e || e.del) return;
  raw[key] = { ...e, ac: 0, due: diaMas(1), t: nowT() }; jset(localStorage, store, raw); scheduleSync();
}
function notasRaw() {                                              // admite el formato antiguo (texto suelto)
  const raw = jget(localStorage, LS.notas, {}), o = {};
  Object.entries(raw).forEach(([k, v]) => { o[k] = typeof v === 'string' ? { x: v, t: 0 } : v; });
  return o;
}
const getNotas = () => { const o = {}; Object.entries(notasRaw()).forEach(([k, v]) => { if (v && v.x && v.x.trim()) o[k] = v.x; }); return o; };
function setNota(key, text) { const raw = notasRaw(); raw[key] = { x: text || '', t: nowT() }; jset(localStorage, LS.notas, raw); scheduleSync(); }
const getPrefs = () => jget(localStorage, LS.prefs, {});             // preferencias de ESTE dispositivo (no se sincronizan)
function setPref(k, v) { const p = getPrefs(); p[k] = v; jset(localStorage, LS.prefs, p); }

/* fecha del examen: valor por defecto aquí; cada dispositivo puede cambiarlo en Ajustes (preferencias de ese dispositivo) */
const EXAMEN = { fecha: '2027-05-22', estimada: true };            // OEP 2026 sin convocatoria: la anterior salió el 22-12-2025 y el examen fue el 23-5-2026
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_L = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function examenCfg() { const p = getPrefs(); return p.examenF !== undefined ? { fecha: p.examenF, estimada: p.examenE !== false } : EXAMEN; }
function fraseExamen() {                                           // null si no hay fecha válida
  const c = examenCfg(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c.fecha || ''); if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3], f = new Date(y, mo - 1, d), hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  if (f.getMonth() !== mo - 1) return null;
  const dias = Math.round((f - hoy) / 864e5), mes = MESES_L[mo - 1] + ' de ' + y, nota = c.estimada ? 'Es una estimación hasta que salga la convocatoria.' : '';
  if (dias < 0) return { texto: c.estimada ? 'La fecha estimada del examen ya ha pasado.' : 'El examen fue el ' + d + ' de ' + mes + '.', nota: c.estimada ? 'Actualízala en Ajustes.' : '' };
  const cab = c.estimada ? 'Examen estimado: ' + mes : 'Examen: ' + DIAS_L[f.getDay()] + ' ' + d + ' de ' + mes;
  const falta = dias === 0 ? 'es hoy' : dias === 1 ? 'es mañana' : dias < 14 ? 'faltan ' + dias + ' días' : dias <= 60 ? 'faltan ' + Math.round(dias / 7) + ' semanas' : 'faltan unos ' + Math.round(dias / 30.44) + ' meses';
  return { texto: cab + ', ' + falta + '.', nota };
}
function blocRaw() {
  const v = jget(localStorage, LS.bloc2, null);
  if (v) return v;
  let old = ''; try { old = localStorage.getItem(LS.bloc) || ''; } catch (e) { /* nada */ }
  return { x: old, t: 0 };
}
const getBloc = () => blocRaw().x;
function setBloc(t) { jset(localStorage, LS.bloc2, { x: t, t: nowT() }); scheduleSync(); }

/* ---------- tiempo de estudio (se suma entre dispositivos) ----------
   Un dato por día y dispositivo (clave «AAAA-MM-DD|id»): cada dispositivo solo toca el suyo, así nunca se pisan. */
const hoyISO = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function devId() {
  let d = '';
  try { d = localStorage.getItem('ma2_dev') || ''; if (!d) { d = Math.random().toString(36).slice(2, 8); localStorage.setItem('ma2_dev', d); } } catch (e) { d = d || 'x'; }
  return d;
}
function estudioRaw() {
  let raw = jget(localStorage, LS.estudio, null);
  if (raw) return raw;
  raw = {};                                                        // primera vez: pasa aquí el registro antiguo de este dispositivo
  const old = jget(localStorage, 'ma2_temp_log', {}), d = devId();
  Object.keys(old).forEach(f => { if (old[f] > 0) raw[f + '|' + d] = { s: old[f], t: nowT() }; });
  jset(localStorage, LS.estudio, raw);
  return raw;
}
function estudioAdd(seg, dia) {
  if (!(seg > 0)) return;
  const raw = estudioRaw(), k = (dia || hoyISO()) + '|' + devId(), e = raw[k] || { s: 0 };
  raw[k] = { s: (e.s || 0) + Math.round(seg), t: nowT() };
  jset(localStorage, LS.estudio, raw); scheduleSync();
}
function estudioDia(dia) {                                         // total de ese día, sumando todos los dispositivos
  let t = 0;
  Object.entries(estudioRaw()).forEach(([k, v]) => { if (k.split('|')[0] === dia) t += (v && v.s) || 0; });
  return Math.max(0, t);
}
function estudioCorrige(dia, objetivoSeg) {                        // deja el total de ese día en «objetivoSeg» (también si es menos que antes); solo toca la entrada de este dispositivo
  const raw = estudioRaw(), k = dia + '|' + devId(), e = raw[k] || { s: 0 };
  raw[k] = { s: (e.s || 0) + Math.round(objetivoSeg) - estudioDia(dia), t: nowT() };
  jset(localStorage, LS.estudio, raw); scheduleSync();
}
function estudioSemana() {                                         // semana actual, de lunes a domingo, sumando todos los dispositivos
  const dias = {};
  Object.entries(estudioRaw()).forEach(([k, v]) => { const f = k.split('|')[0]; dias[f] = (dias[f] || 0) + ((v && v.s) || 0); });
  const h = new Date(), lun = new Date(h.getFullYear(), h.getMonth(), h.getDate() - ((h.getDay() + 6) % 7)), out = [];
  for (let i = 0; i < 7; i++) { const f = hoyISO(new Date(lun.getFullYear(), lun.getMonth(), lun.getDate() + i)); out.push({ f: f, s: dias[f] || 0 }); }
  return { dias: out, total: out.reduce((a, x) => a + x.s, 0), hoy: dias[hoyISO()] || 0 };
}
/* ---------- objetivo de estudio y racha ----------
   La configuración vive en el mismo mapa que el tiempo de estudio (clave «cfg|objetivo»), así se sincroniza sola. Guarda la lista de metas con su fecha de inicio:
   cada día se mide con la meta que había entonces, y cambiarla no reescribe el pasado. La racha cuenta días que llegan al mínimo; los días de descanso, los días libres
   y el margen semanal no la rompen. */
const OBJ_K = 'cfg|objetivo', OBJ_DEF = { on: true, min: 180, obj: 240, desc: [0], mar: 1 };   // min y obj en minutos; desc: días de descanso (0 = domingo)
const objEntrada = () => estudioRaw()[OBJ_K] || {};
function objCfgs() { const e = objEntrada(); return (Array.isArray(e.c) ? e.c : []).slice().sort((a, b) => a.d < b.d ? -1 : 1); }
function objCfgDe(f) { let c = null; objCfgs().forEach(x => { if (x.d <= f) c = x; }); return c; }
function objLibres() { const e = objEntrada(); return Array.isArray(e.libres) ? e.libres : []; }
function objGuardaEntrada(c, libres) { const raw = estudioRaw(); raw[OBJ_K] = { c: c.slice(-60), libres: libres.slice(-400), t: nowT() }; jset(localStorage, LS.estudio, raw); scheduleSync(); }
function objGuarda(cfg, desde) {                                   // la meta nueva vale desde hoy; «desde» (opcional) es el primer día que cuenta para la racha
  const hoy = hoyISO(), nueva = { on: !!cfg.on, min: cfg.min, obj: cfg.obj, desc: cfg.desc, mar: cfg.mar };
  let lista = objCfgs(); desde = desde && desde <= hoy ? desde : '';
  if (!lista.length) lista = [{ d: desde || hoy, ...nueva }];
  else if (desde) { const ant = objCfgDe(desde) || lista[0]; lista = lista.filter(x => x.d > desde); lista.unshift({ ...ant, d: desde }); }
  const vig = lista.filter(x => x.d <= hoy).pop();
  const igual = vig && vig.on === nueva.on && vig.min === nueva.min && vig.obj === nueva.obj && vig.mar === nueva.mar && JSON.stringify(vig.desc) === JSON.stringify(nueva.desc);
  if (!igual) { lista = lista.filter(x => x.d !== hoy); lista.push({ d: hoy, ...nueva }); }
  objGuardaEntrada(lista.sort((a, b) => a.d < b.d ? -1 : 1), objLibres());
}
function objSetLibre(f, si) { const l = objLibres().filter(x => x !== f); if (si) l.push(f); objGuardaEntrada(objCfgs(), l); }
const lunesISO = d => hoyISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
function objEstado() {                                             // null mientras no se haya fijado ningún objetivo
  const lista = objCfgs(); if (!lista.length) return null;
  const hoy = hoyISO(), libres = new Set(objLibres()), usados = {}, fin = new Date(hoy + 'T12:00:00'); let racha = 0, mejor = 0;
  for (let d = new Date(lista[0].d + 'T12:00:00'); d <= fin; d.setDate(d.getDate() + 1)) {
    const f = hoyISO(d), c = objCfgDe(f), s = estudioDia(f);
    if (!c || !c.on) continue;                                     // objetivo desactivado ese día: ni suma ni rompe
    if (s >= c.min * 60) { racha++; if (racha > mejor) mejor = racha; }
    else if (c.desc.indexOf(d.getDay()) >= 0 || libres.has(f) || f === hoy) { /* descanso, día libre o día en curso: no se cuenta */ }
    else { const w = lunesISO(d); if ((usados[w] || 0) < c.mar) usados[w] = (usados[w] || 0) + 1; else racha = 0; }
  }
  const c = objCfgDe(hoy), h = new Date(), sem = estudioSemana();
  return { cfg: c, on: !!(c && c.on), desde: lista[0].d, racha: racha, mejor: mejor, hoy: estudioDia(hoy), descanso: !!c && (c.desc.indexOf(h.getDay()) >= 0 || libres.has(hoy)),
    margen: c ? Math.max(0, c.mar - (usados[lunesISO(h)] || 0)) : 0, semana: sem.total, metaSemana: c ? (7 - c.desc.length) * c.min * 60 : 0 };
}

/* ---------- logros ----------
   Se calculan siempre con tus datos (no hay nada que «reclamar» y nunca se pierden). Cada uno es una escalera de metas; solo se guarda hasta qué escalón has visto,
   en el mismo mapa que el tiempo de estudio (clave «cfg|logros»), para avisar en Inicio de los nuevos. */
const LOGROS_K = 'cfg|logros', logPl = (n, s, p) => n + ' ' + (n === 1 ? s : p);
function logrosCalcula() {
  const dias = {}; let seg = 0;
  Object.entries(estudioRaw()).forEach(([k, v]) => { if (/^\d{4}-\d\d-\d\d\|/.test(k)) { const f = k.split('|')[0], s = (v && v.s) || 0; dias[f] = (dias[f] || 0) + s; seg += s; } });
  let cumplidos = 0; Object.keys(dias).forEach(f => { if (dias[f] >= (objCfgDe(f) || OBJ_DEF).min * 60) cumplidos++; });
  const hist = getHist(), temas = {}; let aciertos = 0;
  hist.forEach(h => { aciertos += +h.right || 0; Object.entries(h.byTema || {}).forEach(([t, x]) => { const a = temas[t] = temas[t] || { r: 0, t: 0 }; a.r += (x && x.r) || 0; a.t += (x && x.t) || 0; }); });
  const dominados = Object.values(temas).filter(a => a.t >= 20 && a.r / a.t >= .8).length;
  const superados = Object.values(jget(localStorage, LS.err, {})).filter(e => e && e.del && e.res).length;
  const afianzadas = getTarjetas().filter(k => (k.c || 0) >= 3).length, ob = objEstado();
  const dd = n => logPl(n, 'día', 'días');
  const L = [
    { id: 'racha', t: 'Constancia', d: 'Tu mejor racha de días seguidos alcanzando el mínimo diario.', pasos: [3, 7, 14, 30, 60, 100, 365], nom: ['Chispa', 'Llama', 'Fogata', 'Antorcha', 'Brasero', 'Faro', 'Llama eterna'], v: ob ? ob.mejor : 0, f: dd },
    { id: 'horas', t: 'Horas de estudio', d: 'Tiempo de estudio efectivo acumulado, medido con el temporizador.', pasos: [10, 25, 50, 100, 250, 500, 1000], nom: ['Gnomon', 'Clepsidra', 'Reloj de arena', 'Reloj de bolsillo', 'Cronómetro', 'Reloj de torre', 'Astrolabio'], v: seg / 3600, f: n => Math.floor(n) + ' h' },
    { id: 'dias', t: 'Días cumplidos', d: 'Días en los que has llegado al mínimo, seguidos o no.', pasos: [7, 20, 50, 100, 150, 200, 250], nom: ['Hoja', 'Ramita', 'Corona', 'Laurel', 'Corona cívica', 'Corona de oro', 'Triunfo'], v: cumplidos, f: dd },
    { id: 'tests', t: 'Tests', d: 'Tests terminados que cuentan en tus estadísticas.', pasos: [5, 25, 50, 100, 250, 500, 1000], nom: ['Cuartilla', 'Cuaderno', 'Dossier', 'Expediente', 'Archivo', 'Legajo', 'Biblioteca'], v: hist.length, f: n => logPl(n, 'test', 'tests') },
    { id: 'aciertos', t: 'Aciertos', d: 'Preguntas acertadas en tus tests.', pasos: [100, 500, 1000, 2500, 5000, 10000, 20000], nom: ['Primer blanco', 'Tirador', 'Certero', 'Puntería fina', 'Pulso firme', 'Ojo de halcón', 'Diana perfecta'], v: aciertos, f: n => logPl(n, 'acierto', 'aciertos') },
    { id: 'temas', t: 'Temas dominados', d: 'Temas con al menos 20 preguntas contestadas y un 80 % de aciertos.', pasos: [1, 3, 5, 10, 15, 25, 40], nom: ['Estrella', 'Trío', 'Cuadrilátero', 'Osa Menor', 'Cisne', 'Orión', 'Vía Láctea'], v: dominados, f: n => logPl(n, 'tema', 'temas') },
    { id: 'errores', t: 'Errores superados', d: 'Errores que has resuelto y ya no están pendientes.', pasos: [10, 25, 50, 100, 250, 500, 1000], nom: ['Rodela', 'Adarga', 'Escudo', 'Broquel', 'Égida', 'Coraza', 'Muralla'], v: superados, f: n => logPl(n, 'error', 'errores') },
    { id: 'tarjetas', t: 'Tarjetas afianzadas', d: 'Tarjetas que ya recuerdas con una semana o más entre repasos.', pasos: [5, 20, 50, 100, 250, 500, 1000], nom: ['Carta', 'Pareja', 'Mano', 'Abanico', 'Baraja', 'Mazo', 'Arcano mayor'], v: afianzadas, f: n => logPl(n, 'tarjeta', 'tarjetas') }
  ];
  L.forEach(x => { x.nivel = x.pasos.filter(p => x.v >= p).length; x.sig = x.pasos[x.nivel] || 0; x.cerca = x.sig ? x.v / x.sig : -1; });
  return L;
}
function logrosVistos() { const e = estudioRaw()[LOGROS_K]; return e && e.v && typeof e.v === 'object' ? e.v : null; }
function logrosMarca(L) {                                          // «visto» solo sube: nunca se vuelve a avisar de un escalón ya enseñado
  const raw = estudioRaw(), ant = logrosVistos() || {}, v = {};
  L.forEach(x => { v[x.id] = Math.max(x.nivel, ant[x.id] || 0); });
  if (JSON.stringify(v) === JSON.stringify(ant)) return;
  raw[LOGROS_K] = { v: v, t: nowT() }; jset(localStorage, LS.estudio, raw); scheduleSync();
}

/* ---------- notas libres (apuntes propios, sincronizados) ---------- */
const libresRaw = () => jget(localStorage, LS.libres, {});
const getLibres = () => Object.entries(vivos(libresRaw())).map(([id, v]) => ({ ...v, id: id })).sort((a, b) => (b.t || 0) - (a.t || 0));
function setLibre(id, d) {
  const raw = libresRaw(); id = id || ('n' + nowT().toString(36) + Math.random().toString(36).slice(2, 5));
  raw[id] = { ti: (d.ti || '').trim(), x: d.x || '', tema: d.tema || '', et: (d.et || '').trim(), t: nowT() };
  jset(localStorage, LS.libres, raw); scheduleSync(); return id;
}
function delLibre(id) {
  const raw = libresRaw();
  if (raw[id] && !raw[id].del) { raw[id] = { del: true, t: nowT() }; jset(localStorage, LS.libres, raw); scheduleSync(); }
}

/* ---------- tarjetas de repaso (pregunta y respuesta, sincronizadas; repaso espaciado por cajas) ---------- */
const tarjetasRaw = () => jget(localStorage, LS.tarjetas, {});
/* itinerario de estudio de la academia: por cada paso, {d: hecho 0/1, f: fecha prevista AAAA-MM-DD, t}; se sincroniza como el resto */
const itinRaw = () => jget(localStorage, LS.itin, {});
/* apuntes de clase: anotaciones propias dentro de cada tema (Biblioteca > Material), aparte de las notas de la pestaña Notas; {ti, x, tema, t}; se sincronizan como el resto */
const apuntesRaw = () => jget(localStorage, LS.apuntes, {});
const getApuntes = () => Object.entries(vivos(apuntesRaw())).map(([id, v]) => ({ ...v, id: id })).sort((a, b) => (a.t || 0) - (b.t || 0));
function setApunte(id, d) {
  const raw = apuntesRaw(); id = id || ('a' + nowT().toString(36) + Math.random().toString(36).slice(2, 5));
  raw[id] = { ti: (d.ti || '').trim(), x: d.x || '', tema: d.tema || '', t: nowT() };
  jset(localStorage, LS.apuntes, raw); scheduleSync(); return id;
}
function delApunte(id) {
  const raw = apuntesRaw();
  if (raw[id] && !raw[id].del) { raw[id] = { del: true, t: nowT() }; jset(localStorage, LS.apuntes, raw); scheduleSync(); }
}
function setItin(k, parche) { const raw = itinRaw(), ant = raw[k] || {}; raw[k] = { d: ant.d || 0, f: ant.f || '', ...parche, t: nowT() }; jset(localStorage, LS.itin, raw); scheduleSync(); }
const tjFuera = id => { const v = memoRaw()['e:' + id]; return !!v && !v.del && v.x === 1; };   // tarjeta quitada con «No me interesa»
const getTarjetas = () => Object.entries(vivos(tarjetasRaw())).map(([id, v]) => ({ ...v, id: id })).sort((a, b) => (a.t || 0) - (b.t || 0));
const CAJAS = [0, 1, 3, 7, 14, 30];                                  // días hasta el siguiente repaso según la caja (0 = vuelve hoy)
const tarjetaToca = k => !k.s || k.s <= hoyISO();
function setTarjeta(id, d) {
  const raw = tarjetasRaw(), ant = id && raw[id] && !raw[id].del ? raw[id] : {};
  id = id || ('k' + nowT().toString(36) + Math.random().toString(36).slice(2, 5));
  raw[id] = { p: (d.p || '').trim(), r: (d.r || '').trim(), tema: d.tema || '', et: (d.et || '').trim(), ...((d.ap === undefined ? ant.ap : d.ap) ? { ap: d.ap === undefined ? ant.ap : d.ap } : {}), ...((d.pi || ant.pi || []).length ? { pi: d.pi || ant.pi } : {}), ...((d.tm || ant.tm || []).some(x => x !== (d.tema || '')) ? { tm: (d.tm || ant.tm).filter(x => x !== (d.tema || '')) } : {}), c: ant.c || 0, s: ant.s || '', f: ant.f || 0, d: ant.d || 0, ...(ant.ff ? { ff: ant.ff } : {}), ...(ant.fa ? { fa: ant.fa, ac: ant.ac || 1 } : {}), ...(ant.u ? { u: ant.u } : {}), ...(ant.i ? { i: ant.i } : {}), t: nowT() };
  jset(localStorage, LS.tarjetas, raw); scheduleSync(); return id;
}
function delTarjeta(id) {
  const raw = tarjetasRaw();
  if (raw[id] && !raw[id].del) { raw[id] = { del: true, t: nowT() }; jset(localStorage, LS.tarjetas, raw); scheduleSync(); }
}
/* una respuesta mueve el repaso: 's' lo sé (sube de caja, solo si ya tocaba: acertarla varias veces el mismo día no la da por aprendida),
   'd' con dudas (se queda en su caja), 'n' no lo sé (vuelve al principio y hoy mismo) */
const RITMOS = { intensivo: [0, 1, 2, 4, 7, 15], normal: CAJAS, relajado: [0, 1, 4, 10, 21, 45] };   // Memorizar > Configurar > Ritmo de repaso
function pasaCaja(k, v) {
  const r = pasaCaja0(k, v); return k.s ? r : { ...r, i: hoyISO() };          // i: día en que se empezó (límite de nuevos al día)
}
function pasaCaja0(k, v) {
  const CAJAS = RITMOS[getPrefs().meRit] || RITMOS.normal, c0 = Math.min(k.c || 0, CAJAS.length - 1), toca = !k.s || k.s <= hoyISO(), en = d => { const f = new Date(); f.setDate(f.getDate() + d); return hoyISO(f); };
  if (v === 'n') return { c: 0, s: hoyISO(), u: 'n', f: (k.f || 0) + 1, ff: hoyISO() };
  if (v === 'd') { const s = en(Math.max(1, CAJAS[c0])); return { c: c0, s: toca || s < k.s ? s : k.s, u: 'd' }; }
  const c = toca ? Math.min(c0 + 1, CAJAS.length - 1) : c0; return { c: c, s: toca ? en(CAJAS[c]) : k.s, u: 's', ac: (k.ac || 0) + 1, fa: hoyISO() };
}
function repasaTarjeta(id, v) {
  const raw = tarjetasRaw(), k = raw[id]; if (!k || k.del) return;
  raw[id] = { ...k, ...pasaCaja(k, v), ...(v === 'n' ? { d: 1 } : {}), t: nowT() }; jset(localStorage, LS.tarjetas, raw); scheduleSync();   // cada «no la sabía» suma un fallo y la deja en Difíciles hasta que tú la quites
}
/* Memorizar: objetivos «o:<id>» y progreso de los ejercicios «e:<norma>:<artículo>:<clave>» (ver memorizar.js); se sincroniza como el resto */
const memoRaw = () => jget(localStorage, LS.memo, {});
function guardaMemo(k, parche) { const raw = memoRaw(), a = raw[k] && !raw[k].del ? raw[k] : {}; raw[k] = { ...a, ...parche, t: nowT() }; jset(localStorage, LS.memo, raw); scheduleSync(); }
const getObjetivos = () => Object.entries(vivos(memoRaw())).filter(([k]) => k.startsWith('o:')).map(([k, v]) => ({ ...v, id: k.slice(2) })).filter(o => Array.isArray(o.arts) && (!o.n || NORMAS.some(z => z.n === o.n))).sort((a, b) => (a.cr || 0) - (b.cr || 0));
function setObjetivo(id, d) { id = id || nowT().toString(36) + Math.random().toString(36).slice(2, 5); const a = memoRaw()['o:' + id]; guardaMemo('o:' + id, { ...d, cr: (a && a.cr) || nowT() }); return id; }
function delObjetivo(id) { const raw = memoRaw(); raw['o:' + id] = { del: true, t: nowT() }; jset(localStorage, LS.memo, raw); scheduleSync(); }   // el progreso de los ejercicios se conserva por si vuelves a añadirlos
const sustituidos = raw => new Set(Object.entries(vivos(raw)).filter(([k, v]) => k.startsWith('p:') && v.de).map(([, v]) => v.de));   // ejercicios de la ley que ya tienen tu versión
function memoPend() {                                               // ejercicios que tocan hoy de los artículos que sigues memorizando
  const arts = new Set(), raw = memoRaw(), sus = sustituidos(raw), T = { L: 'lista', H: 'huecos', B: 'hoja' }, h = hoyISO(); getObjetivos().forEach(o => o.arts.forEach(a => Object.keys(T).forEach(t => { if (!(o.no || []).includes(T[t]) && (t !== 'B' || o.hoja)) arts.add(o.n + ':' + a + ':' + t); })));
  return Object.entries(vivos(memoRaw())).filter(([k, v]) => k.startsWith('e:') && v.s && v.s <= h && v.x !== 1 && !sus.has(k.slice(2)) && (k.startsWith('e:tabla:') || (k.startsWith('e:propio:') ? raw['p:' + k.slice(9, -2)] && !raw['p:' + k.slice(9, -2)].del : false) || arts.has(k.slice(2, k.lastIndexOf(':') + 2)))).length;
}

const esDificil = k => !!k.d;
function marcaDificil(id, v) {                                      // meter o sacar una tarjeta de Difíciles a mano (no borra el contador de fallos)
  const raw = tarjetasRaw(), k = raw[id]; if (!k || k.del) return;
  raw[id] = { ...k, d: v ? 1 : 0, t: nowT() }; jset(localStorage, LS.tarjetas, raw); scheduleSync();
}
function statsFor(id) {                                              // resultados de un test concreto
  const h = getHist().filter(x => x.id === id);
  if (!h.length) return null;
  const ult = h.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const net = x => (calcMetricas(x).pctNeto || 0) / 100;              // % neto (descuenta 1/3 por error); puede ser negativo
  return { intentos: h.length, ultimo: ult, ultimoPct: Math.round(net(ult) * 100), mejor: Math.max(...h.map(net)) };
}
// Por tema: acierto RECIENTE (últimos 3 intentos, refleja lo que sabes ahora) y datos de uso
function temaStats(ok) {                                          // ok: filtro opcional de intentos (por origen)
  const h = getHist().filter(ok || (() => true)).sort((a, b) => a.date.localeCompare(b.date)), por = {}, out = {};
  h.forEach(e => Object.entries(e.byTema || {}).forEach(([t, v]) => {
    // errores del tema: los intentos nuevos los guardan (v.w); en los antiguos solo se sabe si el test era de un único tema (errores = los del intento)
    const w = v.w !== undefined ? v.w : (Object.keys(e.byTema).length === 1 && e.wrong !== undefined ? e.wrong : undefined);
    (por[t] = por[t] || []).push({ date: e.date, r: v.r, t: v.t, w });
  }));
  const suma = l => { const neto = l.every(x => x.w !== undefined), o = { r: l.reduce((a, x) => a + x.r, 0), t: l.reduce((a, x) => a + x.t, 0) }; if (neto) { o.w = l.reduce((a, x) => a + x.w, 0); o.neto = true; } return o; };   // neto solo si TODOS los intentos del grupo tienen sus errores
  Object.entries(por).forEach(([t, arr]) => {
    const rec = arr.slice(-3);
    out[t] = { intentos: arr.length, ultima: arr[arr.length - 1].date,
      reciente: suma(rec), total: suma(arr) };
  });
  return out;
}
function haceTexto(iso) {
  if (!iso) return '';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return 'hoy';
  if (d === 1) return 'ayer';
  if (d < 14) return `hace ${d} días`;
  if (d < 60) return `hace ${Math.round(d / 7)} semanas`;
  return `hace ${Math.round(d / 30)} meses`;
}

/* ---------- sincronización entre dispositivos ----------
   Guarda tu progreso, errores, dudas y notas en un repositorio PRIVADO (CFG.datos) usando tu token.
   Fusiona sin perder nada: gana siempre el cambio más reciente de cada elemento. */
/* personalización: nombres propios de bloques y temas («n:<id>» = {x}) y orden/visibilidad de secciones por bloque («s:<bloque>» = {o, h}); se sincroniza como el resto */
const persRaw = () => jget(localStorage, LS.pers, {});
function nombrePers(id, P) { const v = (P || persRaw())['n:' + id]; return v && !v.del && v.x ? v.x : ''; }
function persSet(k, v) { const raw = persRaw(); raw[k] = v ? { ...v, t: nowT() } : { del: true, t: nowT() }; jset(localStorage, LS.pers, raw); scheduleSync(); }
function aplicaNombres() {                                         // pone los nombres propios en el temario cargado (el oficial queda en _tit / _cor); lo usa toda la web
  const P = persRaw();
  _temario.bloques.forEach(b => {
    if (b._tit === undefined) b._tit = b.titulo;
    b.titulo = nombrePers(b.id, P) || b._tit;
    b.temas.forEach(t => { if (t._cor === undefined) t._cor = t.corto; t.corto = nombrePers(t.id, P) || t._cor; });
  });
}
const SYNC_VER = 2;
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
/* tests sin terminar: se sincronizan como el resto (clave = parte «?t=…» de la dirección) */
const cursoKeys = () => Object.keys(localStorage).filter(k => k.startsWith(LS.curso));
function cursosRaw() {
  const o = { ...jget(localStorage, LS.cursoT, {}) };
  cursoKeys().forEach(k => {
    const s = jget(localStorage, k, null); if (!s || !Array.isArray(s.exam)) return;
    const t = s.t || s.savedAt || 0, q = k.slice(LS.curso.length);
    if (!o[q] || (o[q].t || 0) < t) o[q] = { ...s, t };
  });
  return o;
}
function cursoSet(key, state) { jset(localStorage, key, { ...state, t: nowT() }); }
function cursoDel(key) {
  try { localStorage.removeItem(key); } catch (e) { /* nada */ }
  const m = jget(localStorage, LS.cursoT, {}); m[key.slice(LS.curso.length)] = { del: true, t: nowT() }; jset(localStorage, LS.cursoT, m);
  scheduleSync();
}
let _thr = null;
function scheduleSyncSoon(ms) { if (!getToken() || _thr) return; _thr = setTimeout(() => { _thr = null; syncNow(); }, ms || 30000); }
function snapshot() { return { v: SYNC_VER, hist: getHist(), err: jget(localStorage, LS.err, {}), dud: jget(localStorage, LS.dud, {}), notas: notasRaw(), bloc: blocRaw(), cursos: cursosRaw(), estudio: estudioRaw(), libres: libresRaw(), tarjetas: tarjetasRaw(), itin: itinRaw(), apuntes: apuntesRaw(), pers: persRaw(), memo: memoRaw() }; }
function mergeMap(a, b) {
  const out = {}, limite = Date.now() - 90 * 864e5;
  new Set([...Object.keys(a || {}), ...Object.keys(b || {})]).forEach(k => {
    const x = a && a[k], y = b && b[k];
    const w = x && y ? ((y.t || 0) > (x.t || 0) ? y : x) : (x || y);
    if (w.del && !w.res && (w.t || 0) < limite) return;        // las tumbas de más de 90 días se limpian (las resueltas con datos se conservan: son el historial)
    out[k] = w;
  });
  return out;
}
function mergeSnap(a, b) {
  b = b || {};
  const vistos = new Set(), hist = [];
  [...(a.hist || []), ...(b.hist || [])].forEach(e => { const k = e.date + '|' + e.id; if (!vistos.has(k)) { vistos.add(k); hist.push(e); } });
  hist.sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const ba = a.bloc || { x: '', t: 0 }, bb = b.bloc || { x: '', t: 0 };
  return { v: SYNC_VER, hist: hist.slice(0, 1000), err: mergeMap(a.err, b.err), dud: mergeMap(a.dud, b.dud), notas: mergeMap(a.notas, b.notas), cursos: mergeMap(a.cursos, b.cursos), estudio: mergeMap(a.estudio, b.estudio), libres: mergeMap(a.libres, b.libres), tarjetas: mergeMap(a.tarjetas, b.tarjetas), itin: mergeMap(a.itin, b.itin), apuntes: mergeMap(a.apuntes, b.apuntes), pers: mergeMap(a.pers, b.pers), memo: mergeMap(a.memo, b.memo), bloc: (bb.t || 0) > (ba.t || 0) ? bb : ba };
}
function applySnap(s) {
  jset(localStorage, LS.hist, s.hist); jset(localStorage, LS.err, s.err); jset(localStorage, LS.dud, s.dud);
  jset(localStorage, LS.notas, s.notas); jset(localStorage, LS.bloc2, s.bloc);
  jset(localStorage, LS.estudio, s.estudio || {}); jset(localStorage, LS.libres, s.libres || {}); jset(localStorage, LS.tarjetas, s.tarjetas || {}); jset(localStorage, LS.itin, s.itin || {}); jset(localStorage, LS.apuntes, s.apuntes || {}); jset(localStorage, LS.pers, s.pers || {}); jset(localStorage, LS.memo, s.memo || {}); if (_temarioLoaded) aplicaNombres();
  const tumbas = {};
  Object.entries(s.cursos || {}).forEach(([q, v]) => {
    const k = LS.curso + q;
    if (v.del) { tumbas[q] = v; try { localStorage.removeItem(k); } catch (e) { /* nada */ } }
    else jset(localStorage, k, v);
  });
  jset(localStorage, LS.cursoT, tumbas);
}
// estado: off (sin token) | ok | sin-repo (falta el repositorio de datos o el token no llega a él) | token | permiso | error
const syncInfo = { estado: 'off', t: jget(localStorage, LS.sync, {}).t || 0 };
let _syncing = null, _syncTimer = null;
function setSync(estado) { syncInfo.estado = estado; if (estado === 'ok') { syncInfo.t = nowT(); jset(localStorage, LS.sync, { t: syncInfo.t }); } return { ok: estado === 'ok', estado }; }
function syncNow() {
  if (_syncing) return _syncing;
  _syncing = (async () => {
    if (!getToken()) return setSync('off');
    const url = ghFileUrl(CFG.datos.repo, CFG.datos.path);
    try {
      for (let i = 0; i < 3; i++) {
        const g = await fetch(url, { headers: ghHeaders(), cache: 'no-store' });
        let remote = null, sha;
        if (g.status === 200) {
          const j = await g.json(); sha = j.sha; let txt = '';
          try { if (j.content && j.encoding !== 'none') txt = fromB64utf8(j.content); } catch (e) { txt = ''; }
          if (!txt && j.size > 0) {                                  // GitHub no da en base64 los archivos de más de 1 MB: se pide en bruto
            const r2 = await fetch(url, { headers: { ...ghHeaders(), 'Accept': 'application/vnd.github.raw' }, cache: 'no-store' });
            if (r2.ok) txt = await r2.text();
          }
          try { remote = JSON.parse(txt); } catch (e) { remote = null; }
          if (remote === null && j.size > 0) return setSync('error');   // nunca se sobrescribe lo que no se ha podido leer
        }
        else if (g.status === 404) {                               // ¿no existe el archivo o no existe/no se ve el repositorio?
          const rr = await fetch(`https://api.github.com/repos/${CFG.user}/${CFG.datos.repo}`, { headers: ghHeaders() });
          if (rr.status === 401) return setSync('token');
          if (rr.status !== 200) return setSync('sin-repo');
        } else if (g.status === 401) return setSync('token');
        else if (g.status === 403) return setSync('permiso');
        else return setSync('error');
        const local = snapshot(), merged = mergeSnap(local, remote);
        const cambioLocal = canon(merged) !== canon(local);
        if (cambioLocal) applySnap(merged);
        if (remote && canon(merged) === canon(remote)) { const r = setSync('ok'); r.cambioLocal = cambioLocal; return r; }
        const body = { message: 'Sincronizar progreso', content: b64utf8(JSON.stringify(merged)) };
        if (sha) body.sha = sha;
        const p = await fetch(url, { method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (p.ok) { const r = setSync('ok'); r.cambioLocal = cambioLocal; return r; }
        if (p.status === 409 || p.status === 422) continue;        // otro dispositivo escribió a la vez: se reintenta
        return setSync(p.status === 403 ? 'permiso' : p.status === 404 ? 'sin-repo' : 'error');
      }
      return setSync('error');
    } catch (e) { return setSync('error'); }
  })().finally(() => { _syncing = null; });
  return _syncing;
}
function scheduleSync() {                                          // tras editar notas, errores o dudas: sube los cambios en unos segundos
  if (!getToken()) return;
  clearTimeout(_syncTimer); _syncTimer = setTimeout(() => { syncNow(); }, 8000);
}
const conTiempo = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r({ ok: false, estado: 'tiempo' }), ms))]);

// Tras editar un test: conserva en ESTE dispositivo las notas, errores y dudas de las preguntas que siguen existiendo.
// oldQs: [{key}] del test antes de editar. newQs: [{orig (índice en oldQs o -1), key, tema}] después.
function migrarTrasEditar(oldQs, newQs) {
  const mapa = new Map(); newQs.forEach(n => { if (n.orig >= 0) mapa.set(oldQs[n.orig].key, n); });
  [LS.err, LS.dud].forEach(store => {
    const raw = jget(localStorage, store, {});
    oldQs.forEach(o => {
      const e = raw[o.key]; if (!e || e.del) return;
      const n = mapa.get(o.key);
      if (!n) { raw[o.key] = { del: true, t: nowT() }; return; }
      if (n.key !== o.key) { raw[n.key] = { ...e, tema: n.tema, t: nowT() }; raw[o.key] = { del: true, t: nowT() }; }
      else if (e.tema !== n.tema) raw[o.key] = { ...e, tema: n.tema, t: nowT() };
    });
    jset(localStorage, store, raw);
  });
  const notas = notasRaw();
  oldQs.forEach(o => {
    const e = notas[o.key]; if (!e || !e.x) return;
    const n = mapa.get(o.key);
    if (n && n.key === o.key) return;
    notas[o.key] = { x: '', t: nowT() };
    if (n) notas[n.key] = { x: e.x, t: nowT() };
  });
  jset(localStorage, LS.notas, notas);
  scheduleSync();
}

function exportProgress() {
  const data = { version: 4, historial: getHist(), errores: jget(localStorage, LS.err, {}), dudosas: jget(localStorage, LS.dud, {}), notas: notasRaw(), bloc: blocRaw(), estudio: estudioRaw(), libres: libresRaw(), tarjetas: tarjetasRaw(), itin: itinRaw(), apuntes: apuntesRaw(), pers: persRaw(), memo: memoRaw() };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = el('a'); a.href = URL.createObjectURL(blob);
  a.download = `mi-academia-progreso-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importProgress(file, done) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const d = JSON.parse(fr.result);
      if (!Array.isArray(d.historial) || typeof d.errores !== 'object') throw new Error('formato');
      jset(localStorage, LS.hist, d.historial);
      jset(localStorage, LS.err, d.errores);
      if (d.dudosas && typeof d.dudosas === 'object') jset(localStorage, LS.dud, d.dudosas);
      if (d.notas && typeof d.notas === 'object') jset(localStorage, LS.notas, d.notas);
      if (d.estudio && typeof d.estudio === 'object') jset(localStorage, LS.estudio, mergeMap(estudioRaw(), d.estudio));
      if (d.libres && typeof d.libres === 'object') jset(localStorage, LS.libres, mergeMap(libresRaw(), d.libres));
      if (d.tarjetas && typeof d.tarjetas === 'object') jset(localStorage, LS.tarjetas, mergeMap(tarjetasRaw(), d.tarjetas));
      if (d.itin && typeof d.itin === 'object') jset(localStorage, LS.itin, mergeMap(itinRaw(), d.itin));
      if (d.apuntes && typeof d.apuntes === 'object') jset(localStorage, LS.apuntes, mergeMap(apuntesRaw(), d.apuntes));
      if (d.pers && typeof d.pers === 'object') jset(localStorage, LS.pers, mergeMap(persRaw(), d.pers));
      if (d.memo && typeof d.memo === 'object') jset(localStorage, LS.memo, mergeMap(memoRaw(), d.memo));
      if (typeof d.bloc === 'string') jset(localStorage, LS.bloc2, { x: d.bloc, t: nowT() });
      else if (d.bloc && typeof d.bloc === 'object') jset(localStorage, LS.bloc2, d.bloc);
      done(true);
    } catch (e) { done(false); }
  };
  fr.readAsText(file);
}

/* ---------- importar el documento Markdown que genera ChatGPT ----------
   Entiende: «# TEST NN — TÍTULO», «**Bloque I:**», «**Tema N:**», «**Fecha:**»,
   preguntas «**N. texto**» + «A) … D)», tabla «| N | LETRA | art |» y
   explicaciones «**N. Respuesta X — Artículo Y.** texto». */
const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
function parseFechaES(s) {
  s = (s || '').trim().toLowerCase();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return s;
  m = /^(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de(?:l)?\s+(\d{4})$/.exec(s);
  if (m && MESES[m[2]]) return `${m[3]}-${String(MESES[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const MINI = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'a', 'al', 'o', 'u']);
function niceTitle(raw) {
  // «TEST 04 — CONSTITUCIÓN ESPAÑOLA (ARTÍCULOS 1–30)» -> «Test 04 · Constitución Española (artículos 1–30)»
  const m = /^TEST\s*(\d+)\s*[—–-]\s*(.+)$/i.exec(raw.trim());
  const num = m ? m[1] : '', rest = m ? m[2] : raw.trim();
  let t = rest;
  if (rest === rest.toLocaleUpperCase('es')) {            // todo en mayúsculas: pasar a formato título
    let inParen = false, first = true;
    t = rest.toLocaleLowerCase('es').split(' ').map(w => {
      if (w.startsWith('(')) inParen = true;
      let out = w;
      if (!inParen && (first || !MINI.has(w))) out = w.charAt(0).toLocaleUpperCase('es') + w.slice(1);
      if (w.endsWith(')')) inParen = false;
      first = false;
      return out;
    }).join(' ');
  }
  return num ? `Test ${num}: ${t}` : t;
}

function parseMarkdownTest(md) {
  // Acepta el Markdown original (# y **) y también el texto copiado desde el chat, que pierde esas marcas.
  const errors = [], warnings = [];
  const lines = md.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  const HEAD = /^(PREGUNTAS|SOLUCIONARIO(?: Y EXPLICACIONES)?|EXPLICACI[ÓO]N(?:ES)?(?: DE CADA RESPUESTA)?|RESULTADO|REGISTRO DE ERRORES|REFERENCIA NORMATIVA)\s*:?$/i;
  const ART = /^(Art[íi]culos?\s+\d+(?:\.\d+)*(?:\.[a-z])?(?:\s*[–-]\s*\d+)?(?:\s*(?:y|e|,)\s*\d+(?:\.\d+)*(?:\.[a-z])?)*)\.?\s*(.*)$/i;
  let titulo = '', fecha = '', bloque = '', tn = '', declared = null;
  const qs = [], sol = {}, exp = {};
  let section = 'meta', cur = null, lastExp = null, m;

  for (const rawLine of lines) {
    const raw = rawLine.trim();
    const plain = raw.replace(/\*\*/g, '').replace(/^#{1,6}\s*/, '').trim();
    if (!plain) continue;

    if ((m = HEAD.exec(plain))) {                                   // cambio de sección
      const name = m[1].toUpperCase();
      if (name.startsWith('PREGUNTAS')) section = 'q';
      else if (/^(SOLUCIONARIO|EXPLICACI)/.test(name)) section = 'sol';
      else section = 'skip';
      cur = null; lastExp = null; continue;
    }
    if (!titulo && /^TEST\s*\d+\s*[—–-]/i.test(plain)) { titulo = plain; continue; }
    if (/^#/.test(raw)) {                                           // otro encabezado Markdown
      if (!titulo) titulo = plain; else section = 'skip';
      cur = null; lastExp = null; continue;
    }

    if (section === 'meta') {
      if ((m = /^(Bloque\s+[IVX]+|Tema\s+\d+|Fecha|Preguntas)\s*:\s*(.*)$/i.exec(plain))) {
        const k = m[1].trim(), v = m[2].trim();
        let mm;
        if ((mm = /^bloque\s+([IVX]+)$/i.exec(k))) bloque = mm[1].toUpperCase();
        else if ((mm = /^tema\s+(\d+)$/i.exec(k))) tn = mm[1];
        else if (/^fecha$/i.test(k)) fecha = parseFechaES(v);
        else if (/^preguntas$/i.test(k)) declared = parseInt(v, 10) || null;
      }
    } else if (section === 'q') {
      if ((m = /^([A-F])[).]\s+(.+)$/.exec(plain)) && cur) { cur.letters.push(m[1]); cur.opciones.push(m[2].trim()); }
      else if ((m = /^(\d+)[.)]\s+(.+)$/.exec(plain)) && !(cur && cur.opciones.length < 2)) { cur = { n: +m[1], q: m[2].trim(), opciones: [], letters: [] }; qs.push(cur); }
      else if (cur) {                                               // línea de continuación
        if (cur.opciones.length) cur.opciones[cur.opciones.length - 1] += ' ' + plain;
        else cur.q += ' ' + plain;
      }
    } else if (section === 'sol') {
      if ((m = /^\|?\s*(\d{1,3})\s*[|\t ]+\s*([A-F])\s*(?:[|\t ]+\s*(.*?))?\s*\|?$/.exec(plain)) && !/^\d+[.)]/.test(plain)) {
        sol[+m[1]] = { l: m[2], art: (m[3] || '').trim() };         // fila de la tabla (con | o con tabuladores)
      } else if ((m = /^\*\*(\d+)[.)]\s+Respuesta\s+([A-F])\s*[—–-]\s*(.+?)\.?\*\*\s*(.*)$/.exec(raw))) {
        exp[+m[1]] = { l: m[2], ref: m[3].trim(), text: m[4].trim() }; lastExp = exp[+m[1]];
      } else if ((m = /^(\d+)[.)]\s+Respuesta\s+([A-F])\s*[—–-]\s*(.*)$/.exec(plain))) {
        const a = ART.exec(m[3]);                                   // sin ** hay que separar «Artículo X.» del texto
        exp[+m[1]] = a ? { l: m[2], ref: a[1].trim(), text: a[2].trim() } : { l: m[2], ref: '', text: m[3].trim() };
        lastExp = exp[+m[1]];
      } else if (lastExp && !/^[|]/.test(plain)) lastExp.text += ' ' + plain;
    }
  }

  if (!titulo) errors.push('No encuentro el título (una línea «TEST 04 — …»).');
  if (!qs.length) errors.push('No encuentro preguntas. Cada una debe empezar por «1. Texto» y sus opciones por «A) …».');
  if (declared && qs.length && declared !== qs.length) warnings.push(`El documento dice ${declared} preguntas pero he encontrado ${qs.length}.`);
  if (!fecha) warnings.push('No he podido leer la fecha; ponla abajo.');
  if (!(bloque && tn)) warnings.push('No he encontrado «Bloque» y «Tema»; elige el tema abajo.');
  if (new Set(qs.map(q => q.n)).size !== qs.length) warnings.push('Hay números de pregunta repetidos.');

  const preguntas = qs.map(q => {
    const s = sol[q.n], e = exp[q.n], letter = s ? s.l : (e ? e.l : null);
    let idx = -1;
    if (!letter) errors.push(`Pregunta ${q.n}: no encuentro su respuesta en el solucionario.`);
    else {
      idx = q.letters.indexOf(letter);
      if (idx < 0) errors.push(`Pregunta ${q.n}: la respuesta ${letter} no corresponde a ninguna de sus opciones.`);
    }
    if (s && e && s.l !== e.l) warnings.push(`Pregunta ${q.n}: la tabla dice ${s.l} y la explicación ${e.l}. Se usa la tabla; revísala.`);
    if (q.opciones.length !== 4) warnings.push(`Pregunta ${q.n}: tiene ${q.opciones.length} opciones.`);
    const out = { ref: undefined, q: q.q, opciones: q.opciones, correcta: idx, explicacion: undefined };
    const ref = e && e.ref ? e.ref : (s && s.art ? 'Artículo ' + s.art : '');
    if (ref) out.ref = ref;
    if (e && e.text) out.explicacion = e.text; else if (Object.keys(exp).length) warnings.push(`Pregunta ${q.n}: sin explicación.`);
    Object.keys(out).forEach(k => out[k] === undefined && delete out[k]);
    return { ref: out.ref, q: out.q, opciones: out.opciones, correcta: out.correcta, explicacion: out.explicacion };
  }).map(o => { Object.keys(o).forEach(k => o[k] === undefined && delete o[k]); return o; });

  return { data: { titulo: titulo ? niceTitle(titulo) : '', tema: bloque && tn ? `${bloque}-${tn}` : '', fecha, preguntas }, errors, warnings };
}

/* ---------- test de la academia en PDF (texto + tabla de soluciones) ---------- */
const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
// paginas: lista de páginas; cada página, lista de líneas (las columnas separadas por 3 espacios o más)
// Respuestas pegadas a mano: «1C 2B 3A…», «1-C», una por línea, o solo las letras seguidas «CBDA…»
function parseClaves(txt, n) {
  const t = String(txt || '').trim(), r = {};
  if (!t) return r;
  if (!/\d/.test(t)) { const ls = t.toLowerCase().replace(/[^a-d]/g, ''); for (let i = 0; i < ls.length && i < n; i++) r[i + 1] = ls[i]; return r; }
  const re = /(\d{1,3})\s*[.\-–)=:]*\s*([a-dA-D])(?![a-zA-Z])/g; let m; while ((m = re.exec(t))) r[+m[1]] = m[2].toLowerCase();
  return r;
}
function parsePdfAcademia(paginas, nombre, claves) {
  const errors = [], warnings = [];
  const base = String(nombre || '').replace(/\.pdf$/i, '').trim();
  const mm = /^B(\d)\s*-\s*T(\d{1,2})(?:\s*-\s*(\d+))?[.\s]*(.*)$/i.exec(base);
  const tema = mm && ROMANOS[+mm[1]] ? ROMANOS[+mm[1]] + '-' + (+mm[2]) : (/simulacro/i.test(base) ? TEMA_SIM : '');
  const resto = (mm ? mm[4] : base).replace(/_+/g, ' ').replace(/\s*\(x\d+\)/i, '').replace(/^(Test\s*\d+)\.\s+/i, '$1: ').replace(/\s+/g, ' ').trim();
  const titulo = mm ? `Academia B${mm[1]}-T${('0' + mm[2]).slice(-2)}${mm[3] ? '-' + mm[3] : ''}. ${resto}` : `Academia. ${resto}`;
  // se quitan cabeceras y pies que se repiten en las páginas
  const norm = s => s.replace(/\s+/g, ' ').trim(), veces = {};
  paginas.forEach(p => new Set(p.map(norm)).forEach(l => { veces[l] = (veces[l] || 0) + 1; }));
  const minRep = Math.max(2, Math.ceil(paginas.length * 0.6));
  const marca = n => /^([a-dA-D]\)|\d{1,3}\s*[.\-–)])/.test(n);          // una opción «d) Todas son verdaderas.» se repite en muchas páginas y no es una cabecera
  const lineas = [].concat.apply([], paginas.map(p => p.filter(l => { const n = norm(l); return n && !(veces[n] >= minRep && paginas.length > 1 && !marca(n)) && !/www\.|P[áa]gina\s*\|/i.test(n); })));
  if (!lineas.some(l => /[A-Za-zÁÉÍÓÚáéíóúñ]{3}/.test(l))) return { data: null, errors: ['Este PDF no tiene texto que se pueda leer (es una imagen o un escaneo). Pásalo a JSON con ChatGPT/Claude y súbelo con «Subir archivo».'], warnings };
  // cabecera de la tabla: SOLUCIÓN/SOLUCIONES, RESPUESTAS, CLAVE, PLANTILLA… (la última que haya)
  let iSol = -1; lineas.forEach((l, i) => { if (/^\s*(SOLUCI[ÓO]N(ES)?|RESPUESTAS?(\s+CORRECTAS)?|CLAVES?|PLANTILLA)\b/i.test(l.trim()) && l.trim().length < 60) iSol = i; });
  if (iSol < 0) {                                                        // sin cabecera: el último tramo de líneas «N letra»
    const par = l => /^(?:\s*\d{1,3}\s*[.\-–)]*\s*[a-dA-D]\b[\s.]*){1,8}$/.test(l.trim());
    let k = lineas.length; while (k > 0 && (par(lineas[k - 1]) || !lineas[k - 1].trim())) k--;
    if (lineas.length - k >= 5) iSol = k - 1;
  }
  const sinTabla = iSol < 0; if (sinTabla) iSol = lineas.length;          // sin tabla se leen igualmente las preguntas y se piden las respuestas
  const preg = []; let cur = null, tgt = -1, sig = 1;                    // tgt: -1 = enunciado, 0..3 = opción
  const anade = txt => { txt = txt.replace(/\s+/g, ' ').trim(); if (!txt) return; if (tgt < 0) cur.q = (cur.q + ' ' + txt).trim(); else cur.opciones[tgt] = (cur.opciones[tgt] + ' ' + txt).trim(); };
  for (const raw of lineas.slice(0, iSol)) {
    let ln = raw.trim(); if (!ln) continue;
    const qm = /^(\d{1,3})\s*[.\-–)]+\s*(.*)$/.exec(ln);
    if (qm && +qm[1] === sig) { cur = { n: sig, q: '', opciones: [] }; preg.push(cur); tgt = -1; sig++; ln = qm[2]; }
    else if (!cur) continue;                                             // cabecera antes de la primera pregunta
    while (ln) {                                                         // marcadores a) b) c) d) en orden
      const l = 'abcd'[cur.opciones.length], m = l ? new RegExp('(^|\\s{2,})' + l + '\\)\\s*', 'i').exec(ln) : null;
      if (!m) { anade(ln); break; }
      anade(ln.slice(0, m.index)); cur.opciones.push(''); tgt = cur.opciones.length - 1; ln = ln.slice(m.index + m[0].length);
    }
  }
  const sol = {}, txt = lineas.slice(iSol + 1).join('\n'), re = /(?:^|\s)(\d{1,3})(?:\s*[.\-–)]+\s*|\s+)([a-dA-D])(?=\s|[.,;]|$)/g, hits = [];
  let h; while ((h = re.exec(txt))) hits.push({ n: +h[1], l: h[2].toLowerCase(), ini: h.index + h[0].length, pos: h.index });
  hits.forEach((x, i) => {
    let ref = txt.slice(x.ini, i + 1 < hits.length ? hits[i + 1].pos : txt.length).replace(/\s+/g, ' ').trim();
    ref = ref.replace(/^Constituci[oó]n\s*/i, '').replace(/Art[ií]culo\s+0*(\d+)/gi, 'Artículo $1').replace(/^Art[ií]culo 0$/i, '').trim();
    if (!(x.n in sol)) sol[x.n] = { l: x.l, ref };
  });
  if (claves) { const c = parseClaves(claves, preg.length); Object.keys(c).forEach(k => { sol[k] = { l: c[k], ref: (sol[k] && sol[k].ref) || '' }; }); }
  const preguntas = [], faltan = [];
  preg.forEach(p => {
    const s = sol[p.n];
    if (!s) { faltan.push(p.n); return; }
    if (p.opciones.length !== 4) warnings.push(`Pregunta ${p.n}: se han leído ${p.opciones.length} opciones.`);
    const idx = 'abcd'.indexOf(s.l);
    if (idx >= p.opciones.length) { errors.push(`Pregunta ${p.n}: la solución es ${s.l.toUpperCase()} pero no hay esa opción.`); return; }
    const o = { q: p.q, opciones: p.opciones.map(x => x.replace(/\s+/g, ' ').trim()), correcta: idx };
    if (s.ref) o.ref = s.ref;
    preguntas.push(o);
  });
  if (!preg.length) errors.push('No he encontrado preguntas en el PDF.');
  else if (faltan.length) errors.push(faltan.length === preg.length ? (sinTabla ? 'No encuentro la tabla de respuestas en el PDF.' : 'No he podido leer ninguna respuesta de la tabla.') : `Faltan las respuestas de: ${faltan.slice(0, 25).join(', ')}${faltan.length > 25 ? '…' : ''}.`);
  else if (!claves && Object.keys(sol).length !== preg.length) warnings.push(`El PDF tiene ${preg.length} preguntas y ${Object.keys(sol).length} soluciones. Revisa el resultado.`);
  return { data: { titulo, tema, fecha: new Date().toISOString().slice(0, 10), fuente: 'Academia', preguntas }, errors, warnings, pregs: preg.length, faltanClaves: !!(preg.length && faltan.length) };
}

/* ---------- uso sin conexión ---------- */
const OFF = { cache: 'ma-dinamico', clave: 'ma2_offline', maxEdad: 6 * 3600 * 1000 };
function registrarSW() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).catch(() => null);
}
const offInfo = () => jget(localStorage, OFF.clave, {});
// Guarda en este dispositivo todos los tests (y deja guardada la lista) para poder usar la web sin conexión.
async function guardarOffline(items, onProgreso) {
  const reg = await registrarSW();
  if (!reg || !window.caches) throw new Error('sin-soporte');
  const cache = await caches.open(OFF.cache);
  try { await listFiles(); } catch (e) { /* sin lista nueva: se conserva la anterior */ }
  const rutas = ['temario.json', ...items.filter(i => i.kind === 'json').map(i => `${CFG.dir}/${encodeURIComponent(i.id)}.json`)];
  let hechos = 0, tests = 0;
  for (const ruta of rutas) {
    try {
      const u = new URL(ruta, location.href), r = await fetch(u.href, { cache: 'no-cache' });
      if (r.ok) { await cache.put(new Request(u.origin + u.pathname), r); if (ruta !== 'temario.json') tests++; }
    } catch (e) { /* ese archivo no se pudo bajar */ }
    if (onProgreso) onProgreso(++hechos, rutas.length);
  }
  const meta = { t: Date.now(), n: tests };
  jset(localStorage, OFF.clave, meta);
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* nada */ }
  return meta;
}

/* guardado automático para usar sin conexión: al abrir la web con internet, este dispositivo se guarda solo los tests y los archivos de Biblioteca */
const cargaBibJs = () => window.bibAuto ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'biblioteca.js'; s.onload = ok; s.onerror = () => ko(new Error('biblioteca.js')); document.head.append(s); });
let _autoOff = false;
async function autoOffline(forzar) {
  if (_autoOff || navigator.onLine === false) return; _autoOff = true;
  try {
    const off = offInfo();
    if (forzar || !off.t || Date.now() - off.t > OFF.maxEdad) { const { items } = await loadCatalog(); await guardarOffline(items); }
    if (getToken()) { await cargaBibJs(); await bibAuto(forzar); }
  } catch (e) { /* sin red o sin permiso: se reintenta en la próxima visita */ }
  finally { _autoOff = false; try { window.dispatchEvent(new Event('ma-bib')); } catch (e) { /* nada */ } }
}

// Aviso cuando no hay conexión, y sincronización al volver
let _pideInstalar = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); _pideInstalar = e; document.dispatchEvent(new Event('ma-puede-instalar')); });
function montarAvisoRed() {
  const wrap = document.querySelector('.wrap');
  if (!wrap) return;
  const av = el('p', 'sin-red hide', 'Sin conexión. Puedes practicar con los tests que tengas guardados; tu progreso se sincronizará al volver.');
  av.setAttribute('role', 'status'); wrap.prepend(av);
  const pinta = () => av.classList.toggle('hide', navigator.onLine !== false);
  window.addEventListener('offline', pinta);
  window.addEventListener('online', () => { pinta(); if (getToken()) syncNow(); });
  pinta();
}

/* ---------- estructura común: menú lateral (escritorio) y barra inferior (móvil) ---------- */
const ICO = {
  inicio: '<path d="M4 11.2 12 4l8 7.2V19a1.5 1.5 0 0 1-1.5 1.5H15V15H9v5.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
  temario: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><path d="M4.6 6.5h.01M4.6 12h.01M4.6 17.5h.01"/>',
  tests: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="m8.4 12.2 2.5 2.5 4.7-5.2"/>',
  biblioteca: '<path d="M4 5.8A1.8 1.8 0 0 1 5.8 4H11v16H5.8A1.8 1.8 0 0 1 4 18.2z"/><path d="M20 5.8A1.8 1.8 0 0 0 18.2 4H13v16h5.2a1.8 1.8 0 0 0 1.8-1.8z"/>',
  memorizar: '<rect x="4" y="8" width="12.5" height="12" rx="2.2"/><path d="M8 8V6.2A2.2 2.2 0 0 1 10.2 4h7.6A2.2 2.2 0 0 1 20 6.2v7.6a2.2 2.2 0 0 1-2.2 2.2h-1.3"/><path d="m7.6 14.2 1.9 1.9 3.5-3.9"/>',
  ajustes: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  refrescar: '<path d="M19.5 9.5A8 8 0 0 0 5 8.2"/><path d="M4.6 3.8v4.6h4.6"/><path d="M4.5 14.5A8 8 0 0 0 19 15.8"/><path d="M19.4 20.2v-4.6h-4.6"/>'
};
const NAV = [['inicio', 'Inicio', 'index.html'], ['temario', 'Temario', 'temario.html'], ['memorizar', 'Memorizar', 'memorizar.html'], ['tests', 'Tests', 'tests.html'], ['biblioteca', 'Biblioteca', 'biblioteca.html']];
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;   // iconos fijos, no vienen de datos
function crearRefresco() {
  const b = el('button', 'refresco'); b.type = 'button'; b.title = 'Actualizar'; b.setAttribute('aria-label', 'Actualizar la web, los tests y el progreso');
  b.insertAdjacentHTML('beforeend', svg('refrescar'));
  b.addEventListener('click', () => refrescarTodo(b));
  return b;
}
/* menú lateral: se pliega dejando logo e iconos, y su borde se arrastra para ensancharlo o estrecharlo. Es de cada dispositivo, no se sincroniza. */
const RAIL = { clave: 'ma2_rail', min: 190, max: 360, corte: 160 };
const ICO_RAIL = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4.5" width="18" height="15" rx="3.2"/><path d="M9.5 4.5v15"/></svg>';
function montarPlegado(rail) {
  const raiz = document.documentElement; let est = {};
  try { est = JSON.parse(localStorage.getItem(RAIL.clave)) || {}; } catch (e) { est = {}; }
  const b = el('button', 'rail-toggle'); b.type = 'button'; b.insertAdjacentHTML('beforeend', ICO_RAIL); rail.querySelector('.brand').after(b);
  const asa = el('div', 'rail-asa'); asa.tabIndex = 0; asa.setAttribute('role', 'separator'); asa.setAttribute('aria-orientation', 'vertical'); asa.setAttribute('aria-label', 'Ancho del menú'); asa.title = 'Arrastra para cambiar el ancho'; rail.append(asa);
  const pinta = () => {
    raiz.classList.toggle('rail-mini', !!est.m);
    if (!est.m && est.w) raiz.style.setProperty('--rail', Math.min(RAIL.max, Math.max(RAIL.min, est.w)) + 'px'); else raiz.style.removeProperty('--rail');
    const t = est.m ? 'Desplegar menú' : 'Plegar menú'; b.title = t; b.setAttribute('aria-label', t);
    rail.querySelectorAll('.nav-i').forEach(n => { if (!n.dataset.t) n.dataset.t = n.title; n.title = est.m ? n.querySelector('span').textContent : n.dataset.t; });
  };
  const guarda = () => { try { localStorage.setItem(RAIL.clave, JSON.stringify(est)); } catch (e) { /* sin espacio */ } };
  const ancho = x => { est = x < RAIL.corte ? { m: true } : { m: false, w: Math.round(Math.min(RAIL.max, Math.max(RAIL.min, x))) }; pinta(); };
  b.addEventListener('click', () => {                               // plegar o desplegar devuelve el ancho por defecto
    const cambia = () => { est = { m: !est.m }; pinta(); };
    const deshaz = () => { const antes = est; return () => { est = antes; pinta(); }; };
    if (window.alPlegarMenu) window.alPlegarMenu(cambia, deshaz()); else cambia();
    guarda();
  });
  asa.addEventListener('pointerdown', e => {
    e.preventDefault(); asa.setPointerCapture(e.pointerId); raiz.classList.add('rail-arrastra');
    const mueve = ev => ancho(ev.clientX);
    const fin = () => { raiz.classList.remove('rail-arrastra'); asa.removeEventListener('pointermove', mueve); asa.removeEventListener('pointerup', fin); asa.removeEventListener('pointercancel', fin); guarda(); dispatchEvent(new Event('resize')); };
    asa.addEventListener('pointermove', mueve); asa.addEventListener('pointerup', fin); asa.addEventListener('pointercancel', fin);
  });
  asa.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); ancho(rail.offsetWidth + (e.key === 'ArrowLeft' ? -16 : 16) + (est.m && e.key === 'ArrowRight' ? 100 : 0)); guarda(); });
  pinta(); requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.add('rail-lista')));
}
function montarShell() {
  const wrap = document.querySelector('.wrap');
  if (!wrap || document.querySelector('.rail')) return;
  const pag = document.body.dataset.pagina || '', enfoque = document.body.hasAttribute('data-enfoque');
  const marca = '<img src="apple-touch-icon.png" alt="" width="32" height="32"><span>Mi Academia</span>';
  const enlace = (id, txt, href, cls) => {
    const a = el('a', cls); a.href = href; a.insertAdjacentHTML('beforeend', svg(id)); a.append(el('span', '', txt));
    if (id === pag) a.setAttribute('aria-current', 'page'); return a;
  };
  // escritorio: menú lateral
  const rail = el('aside', 'rail'), brand = el('a', 'brand'); brand.href = 'index.html'; brand.insertAdjacentHTML('beforeend', marca);
  const nav = el('nav', 'nav'); nav.setAttribute('aria-label', 'Secciones');
  NAV.forEach(([id, txt, href]) => nav.append(enlace(id, txt, href, 'nav-i')));
  const pie = el('div', 'rail-pie');
  if (!enfoque) {
    const act = el('button', 'nav-i nav-act'); act.type = 'button'; act.title = 'Sincroniza, actualiza los tests y recarga la página';
    act.insertAdjacentHTML('beforeend', svg('refrescar')); act.append(el('span', '', 'Actualizar'));
    act.addEventListener('click', () => refrescarTodo(act)); pie.append(act);
  }
  pie.append(enlace('ajustes', 'Ajustes', 'ajustes.html', 'nav-i'));
  rail.append(brand, nav, pie);
  // móvil: barra superior y barra de pestañas
  const main = el('div', 'main'), top = el('header', 'topbar'), tb = el('a', 'brand'); tb.href = 'index.html'; tb.insertAdjacentHTML('beforeend', marca);
  const acc = el('div', 'topbar-acc'); if (!enfoque) acc.append(crearRefresco());
  const aj = el('a', 'refresco'); aj.href = 'ajustes.html'; aj.title = 'Ajustes'; aj.setAttribute('aria-label', 'Ajustes'); aj.insertAdjacentHTML('beforeend', svg('ajustes'));
  if (pag === 'ajustes') aj.setAttribute('aria-current', 'page');
  acc.append(aj); top.append(tb, acc);
  const tab = el('nav', 'tabbar'); tab.setAttribute('aria-label', 'Secciones');
  NAV.forEach(([id, txt, href]) => tab.append(enlace(id, txt, href, 'tab-i')));
  wrap.before(main); main.append(top, wrap); document.body.prepend(rail); document.body.append(tab);
  montarPlegado(rail);
  document.querySelectorAll('[data-tema-ctl]').forEach(mountThemeControl);
}
// aviso arriba de cada página cuando este dispositivo no tiene el token (o GitHub lo rechaza)
function pintaAvisoToken() {
  const wrap = document.querySelector('.wrap'); if (!wrap) return;
  let a = document.getElementById('aviso-token');
  if (!a) { a = el('p', 'sin-red hide', ''); a.id = 'aviso-token'; a.setAttribute('role', 'status'); wrap.prepend(a); }
  const tiene = !!getToken(), e = syncInfo.estado;
  a.replaceChildren();
  const txt = !tiene ? 'Este dispositivo no tiene el token de GitHub: tu progreso no se sincroniza y no podrás publicar tests. '
    : (e === 'token' ? 'GitHub rechaza el token de este dispositivo (puede haber caducado): no se sincroniza ni se pueden publicar tests. ' : '');
  if (txt) { const l = el('a', '', !tiene ? 'Configurarlo' : 'Guardar uno nuevo'); l.href = 'nuevo.html#token'; a.append(txt, l); }
  a.classList.toggle('hide', !txt);
}
/* ---------- texto con formato (Notas y Tarjetas) ----------
   **negrita**  *cursiva*  ++subrayado++  ~~tachado~~  ==resaltado==  {r|rojo} {a|azul} {v|verde} {n|naranja}  {g|grande} {p|pequeño}
   # título  ## subtítulo  ### apartado  - lista  1. lista  > cita  --- línea  | tabla |   Todo se pinta con nodos de texto: nada se interpreta como HTML. */
const esFilaTabla = l => /^\s*\|.+\|\s*$/.test(l) || (l.indexOf('\t') > 0 && l.split('\t').filter(c => c.trim()).length >= 2);
const celdasFila = l => l.indexOf('\t') > 0 && l.trim().charAt(0) !== '|' ? l.split('\t').map(c => c.trim()) : l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
/* ---------- citas de artículos en notas y tarjetas ----------
   «art. 14 CE», «artículos 5 y 6 de la Ley 40/2015», «Ley 39/2015, art. 21»… se pintan como enlace al artículo en el BOE (pestaña nueva).
   Solo si la cita nombra una norma del registro NORMAS; un «art. 14» sin norma no se enlaza. Cada número lleva su enlace («14 a 29» enlaza el 14 y el 29). */
const BOE_ALIAS = { CE: /[Cc]onstituci[oó]n(?:\s+[Ee]spa[ñn]ola)?|\bCE\b/, LOTC: /\bLOTC\b|Ley\s+Org[áa]nica\s+2\s*\/\s*1979/i, LPAC: /\b39\s*\/\s*2015\b|\bLPAC(?:AP)?\b/, LRJSP: /\b40\s*\/\s*2015\b|\bLRJSP\b/ };
let boeNs = null;
const boeNormas = () => boeNs || (boeNs = NORMAS.map(z => ({ z: z, re: BOE_ALIAS[z.id] || z.re })).filter(x => x.re).map(x => ({
  z: x.z, any: new RegExp(x.re.source, x.re.flags.replace('g', '')), ini: new RegExp('^(?:' + x.re.source + ')', x.re.flags.replace('g', '')), fin: new RegExp('(?:' + x.re.source + ')[\\s,(:·•—–\\-]*$', x.re.flags.replace('g', '')) })));
function normaCita(pre, post) {                                     // norma que sigue a la cita («art. 14 CE», «art. 5 de la Ley 40/2015») o, si no, la que la precede («Ley 39/2015, art. 21»)
  const t = post.replace(/^[\s,(·•—–:\-]*(?:(?:de|del)\s+)?(?:(?:la|el|los)\s+)?/i, ''), t2 = t.replace(/^(?:Ley(?:\s+Org[áa]nica)?|Real\s+Decreto(?:\s+Legislativo)?|RD(?:Leg)?|LO)\s+/i, '');
  const ns = boeNormas();
  for (const x of ns) if (x.ini.test(t) || x.ini.test(t2)) return x.z;
  for (const x of ns) if (x.fin.test(pre)) return x.z;
  return null;
}
function normaDeTexto(t) {                                         // norma de un título o etiqueta («Ley 39/2015 — Plazos…» -> LPAC); solo si nombra una única
  const s = String(t || ''), hit = boeNormas().filter(x => x.any.test(s)).map(x => x.z);
  return hit.length === 1 ? hit[0] : null;
}
function normaDeNota(titulo, q) {                                   // norma por defecto de una nota: la de su título o, si es de una pregunta, la única que cita su referencia
  const z = normaDeTexto(titulo); if (z || !q) return z;
  const ns = [...new Set(refInfo(q).map(r => r.norma))]; return ns.length === 1 ? (NORMAS.find(x => x.id === ns[0]) || null) : null;
}
let normaDefMd = null;                                              // norma por defecto mientras se pinta una nota: «Art. 27.4 →» sin norma enlaza a la del título
const RE_CITA = /\b(?:art[íi]culos?|arts?\.?)\s+((?:\d{1,3}(?:\.(?:\d{1,2}|[a-z]\b))*(?:\s+(?:bis|ter|qu[aá]ter|quinquies|sexies))?(?:\s*[,\-–]\s*|\s+(?:y|e|a|al)\s+)?)+)/gi;
const RE_NUMART = /\d{1,3}(?:\.(?:\d{1,2}|[a-z]\b))*(?:\s+(?:bis|ter|qu[aá]ter|quinquies|sexies))?/g;
function textoConRefs(p, s) {
  if (!/art/i.test(s)) { p.append(document.createTextNode(s)); return; }
  let pos = 0, m; RE_CITA.lastIndex = 0;
  while ((m = RE_CITA.exec(s))) {
    const lista = m[1].replace(/(?:\s*[,\-–]\s*|\s+(?:y|e|a|al)\s+)$/i, ''), ini = m.index + m[0].length - m[1].length, fin = ini + lista.length;
    let z = normaCita(s.slice(Math.max(0, m.index - 50), m.index), s.slice(fin, fin + 70));
    if (!z && normaDefMd && (!RE_OTRA.test(s.slice(fin, fin + 40)) || normaDeTexto(s.slice(fin, fin + 40)) === normaDefMd)) z = normaDefMd;           // sin norma en la cita: la del título, salvo que cite otra («art. 5 de la Ley 19/2013»)
    if (!z) continue;
    let q = 0, t; RE_NUMART.lastIndex = 0;
    p.append(document.createTextNode(s.slice(pos, ini)));
    while ((t = RE_NUMART.exec(lista))) {
      if (t.index > q) p.append(document.createTextNode(lista.slice(q, t.index)));
      const num = /^\d+/.exec(t[0])[0], bis = (/\s+(bis|ter|qu[aá]ter|quinquies|sexies)$/i.exec(t[0]) || [])[1] || '';
      const clave = num + (bis ? ' ' + bis.toLowerCase().replace('á', 'a') : ''), propio = ART_TXT.has(z.n);
      const det = detalleArt(t[0]), a = el('a', 'md-art', t[0]); a.href = urlBoe(z, clave.replace(/\s+/g, ''));
      a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = 'Abrir el artículo ' + clave + ' (' + z.corto + ')' + (propio ? '' : ' en el BOE');
      a.addEventListener('click', e => { e.stopPropagation(); if (propio) { e.preventDefault(); abreArticulo(z, clave, a, det); } });   // con texto propio se abre aquí mismo; si no, en el BOE
      a.addEventListener('keydown', e => e.stopPropagation());   // en una tarjeta, el enlace no la gira
      p.append(a); q = t.index + t[0].length;
    }
    if (q < lista.length) p.append(document.createTextNode(lista.slice(q)));
    pos = fin;
  }
  if (pos < s.length) p.append(document.createTextNode(s.slice(pos)));
}
/* ---------- visor de artículos dentro de la web ----------
   Normas con texto propio: articulos-<n>.json = { norma, arts: { "41": { t: título, p: [párrafos] }, "37 bis": … } } (texto del BOE, extraído de su PDF consolidado).
   Para añadir otra: su articulos-<n>.json y su `n` en ART_TXT. Las citas de las demás normas siguen yendo al BOE. */
const ART_TXT = new Set(['ce', 'lotc', 'lpac', 'lrjsp', 'trebep', 'rd364', 'incomp', 'rd462', 'muface', 'clasespasivas', 'rd365', 'rd33', 'ljca']);
const artCache = {};
function detalleArt(txt) {                                        // «7.1.k» -> { ap: '1', letra: 'k' }; «16.2» -> { ap: '2' }; «14» -> null
  const resto = txt.replace(/^\d+(?:\s+(?:bis|ter|qu[aá]ter|quinquies|sexies))?/i, ''), partes = resto.split(/[.\s)]+/).filter(Boolean);
  const ap = partes.find(x => /^\d{1,2}$/.test(x)), letra = partes.find(x => /^[a-z]$/i.test(x));
  return ap || letra ? { ap: ap || '', letra: (letra || '').toLowerCase() } : null;
}
function marcaDetalle(cuerpo, ps, det) {                           // resalta en el visor el apartado o la letra citados y lo trae a la vista
  const num = /^\d{1,2}\.\s/; let ini = 0, fin = ps.length, i0 = -1, sel = [];
  if (det.ap) { i0 = ps.findIndex(t => t.startsWith(det.ap + '. ')); if (i0 >= 0) { ini = i0; const j = ps.findIndex((t, k) => k > i0 && num.test(t)); fin = j < 0 ? ps.length : j; } }
  if (det.letra) { const k = ps.findIndex((t, n) => n >= ini && n < fin && t.toLowerCase().startsWith(det.letra + ') ')); if (k >= 0) sel = [k]; }
  if (!sel.length && i0 >= 0) for (let k = i0; k < fin; k++) sel.push(k);
  const hijos = [...cuerpo.children]; sel.forEach(k => { if (hijos[k]) hijos[k].classList.add('art-sel'); });
  if (sel.length && hijos[sel[0]]) hijos[sel[0]].scrollIntoView({ block: 'center' });
}
const cargaArts = z => artCache[z.n] || (artCache[z.n] = fetch('articulos-' + z.n + '.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => d.arts).catch(e => { delete artCache[z.n]; throw e; }));
const urlBoe = (z, ancla) => 'https://www.boe.es/buscar/act.php?id=' + z.boe + (ancla ? '#a' + ancla : '');
let artVisor = null;
function cierraArticulo() {
  if (!artVisor) return; const v = artVisor; artVisor = null;
  document.removeEventListener('keydown', v.onkey, true); v.ov.remove(); document.body.classList.remove('art-abierto'); if (v.ret && v.ret.focus) v.ret.focus();
}
function abreArticulo(z, clave, ret, det) {
  cierraArticulo();
  const ov = el('div', 'art-ov'), box = el('div', 'art-box'), cab = el('div', 'art-cab'), tit = el('div', 'art-tit'), cx = el('button', 'art-x', '×'), cuerpo = el('div', 'art-cuerpo md'), pie = el('div', 'art-pie');
  const ant = el('button', 'mini', '‹ Anterior'), sig = el('button', 'mini', 'Siguiente ›'), boe = el('a', 'mini azul', 'Ver en el BOE ↗');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', z.corto); box.tabIndex = -1;
  cx.type = 'button'; cx.setAttribute('aria-label', 'Cerrar'); ant.type = 'button'; sig.type = 'button'; boe.target = '_blank'; boe.rel = 'noopener noreferrer';
  cab.append(tit, cx); pie.append(ant, sig, boe); box.append(cab, cuerpo, pie); ov.append(box); document.body.append(ov); document.body.classList.add('art-abierto');
  let datos = null, keys = [], cur = clave, error = false;
  const pinta = () => {
    const a = datos && datos[cur];
    tit.replaceChildren(el('span', 'art-norma', z.corto), el('h2', 'art-h', 'Artículo ' + cur + (a && a.t ? '. ' + a.t : '')));
    cuerpo.replaceChildren();
    if (error) cuerpo.append(el('p', '', 'No he podido cargar el texto (¿sin conexión?). Puedes abrir el artículo en el BOE.'));
    else if (!datos) cuerpo.append(el('p', 'fine', 'Cargando…'));
    else if (!a) cuerpo.append(el('p', '', 'No encuentro el artículo ' + cur + ' en esta norma. Puedes buscarlo en el BOE.'));
    else a.p.forEach(t => { const nota = t.charAt(0) === '§'; cuerpo.append(el('p', nota ? 'art-nota' : /\s{3,}/.test(t) ? 'art-tab' : '', nota ? t.slice(1) : t)); });   // «§…»: nota editorial del BOE (sentencias, remisiones)
    const i = keys.indexOf(cur); ant.disabled = i <= 0; sig.disabled = i < 0 || i >= keys.length - 1;
    boe.href = urlBoe(z, cur.replace(/\s+/g, '')); cuerpo.scrollTop = 0;
    if (det && a && cur === clave) marcaDetalle(cuerpo, a.p, det);        // solo en el artículo citado, no al pasar al anterior o al siguiente
  };
  const ve = d => { const i = keys.indexOf(cur) + d; if (i >= 0 && i < keys.length) { cur = keys[i]; pinta(); } };
  ant.addEventListener('click', () => ve(-1)); sig.addEventListener('click', () => ve(1)); cx.addEventListener('click', cierraArticulo);
  ov.addEventListener('click', e => { if (e.target === ov) cierraArticulo(); });
  const onkey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cierraArticulo(); }
    else if (e.key === 'ArrowLeft' && !ant.disabled) { e.preventDefault(); ve(-1); }
    else if (e.key === 'ArrowRight' && !sig.disabled) { e.preventDefault(); ve(1); }
    else if (e.key === 'Tab') {                                      // el foco no sale del visor
      const f = [...box.querySelectorAll('button:not(:disabled),a[href]')], p = f[0], u = f[f.length - 1];
      if (!f.length) { e.preventDefault(); return; }
      if (!box.contains(document.activeElement)) { e.preventDefault(); p.focus(); }
      else if (e.shiftKey && document.activeElement === p) { e.preventDefault(); u.focus(); }
      else if (!e.shiftKey && document.activeElement === u) { e.preventDefault(); p.focus(); }
    }
  };
  document.addEventListener('keydown', onkey, true); artVisor = { ov: ov, onkey: onkey, ret: ret };
  pinta(); box.focus();
  cargaArts(z).then(d => { if (artVisor && artVisor.ov !== ov) return; datos = d; keys = Object.keys(d); pinta(); }, () => { if (artVisor && artVisor.ov !== ov) return; error = true; pinta(); });
}
const MD_INL = [[/\*\*(.+?)\*\*/, 'strong'], [/==(.+?)==/, 'mark'], [/\+\+(.+?)\+\+/, 'u'], [/~~(.+?)~~/, 'del'], [/\*([^*\s](?:[^*]*[^*\s])?)\*/, 'em'], [/\{([ravngp])\|(.+?)\}/, 'c']];
function mdInline(p, s) {
  while (s) {
    let best = null;
    for (const [re, tag] of MD_INL) { const m = re.exec(s); if (m && (!best || m.index < best.m.index)) best = { m: m, tag: tag }; }
    if (!best) { textoConRefs(p, s); return p; }
    const m = best.m, tag = best.tag;
    if (m.index) textoConRefs(p, s.slice(0, m.index));
    const n = tag === 'c' ? el('span', 'md-' + m[1]) : tag === 'mark' ? el('mark', 'md-hl') : el(tag);
    mdInline(n, tag === 'c' ? m[2] : m[1]); p.append(n); s = s.slice(m.index + m[0].length);
  }
  return p;
}
function mdHtml(txt, suelto, normaDef) {                            // suelto: sin el fondo de las notas (tarjetas y vista previa) · normaDef: norma por defecto de las citas sin norma (la del título de la nota)
  normaDefMd = normaDef || null;
  const box = el('div', suelto ? 'md' : 'nota-x md'); let par = [], tab = [], lis = null, cit = [];
  const cierraPar = () => { if (par.length) { box.append(mdInline(el('p'), par.join('\n'))); par = []; } };
  const cierraLis = () => { if (lis) { box.append(lis); lis = null; } };
  const cierraCit = () => { if (cit.length) { box.append(mdInline(el('blockquote'), cit.join('\n'))); cit = []; } };
  const cierraTab = () => {
    if (!tab.length) return;
    const raya = r => r.every(c => /^:?-{3,}:?$/.test(c));
    let filas = tab.map(celdasFila), cab = null;
    if (filas.length > 1 && raya(filas[1])) { cab = filas[0]; filas = filas.slice(2); } else filas = filas.filter(r => !raya(r));
    const w = el('div', 'tabla'), t = el('table');
    if (cab) { const tr = el('tr'), th = el('thead'); cab.forEach(c => tr.append(mdInline(el('th'), c))); th.append(tr); t.append(th); }
    const tb = el('tbody'); filas.forEach(r => { const tr = el('tr'); r.forEach(c => tr.append(mdInline(el('td'), c))); tb.append(tr); }); t.append(tb);
    w.append(t); box.append(w); tab = [];
  };
  let vacias = 0;                                                   // varias líneas en blanco seguidas dejan más aire, como las escribió
  String(txt || '').replace(/\r\n?/g, '\n').split('\n').forEach(l => {
    let m;
    if (!l.trim()) vacias++;
    else { if (vacias > 1 && box.firstChild) for (let i = 1; i < Math.min(vacias, 6); i++) box.append(el('div', 'md-sp')); vacias = 0; }
    if (esFilaTabla(l)) { cierraPar(); cierraLis(); cierraCit(); tab.push(l); return; }
    cierraTab();
    if (!l.trim()) { cierraPar(); cierraLis(); cierraCit(); }
    else if ((m = /^\s{0,3}(#{1,3})\s+(.+)$/.exec(l))) { cierraPar(); cierraLis(); cierraCit(); box.append(mdInline(el('p', 'md-h md-h' + m[1].length), m[2])); }
    else if (/^\s*(-{3,}|_{3,}|\*{3,})\s*$/.test(l)) { cierraPar(); cierraLis(); cierraCit(); box.append(el('hr')); }
    else if ((m = /^\s*[-*•]\s+(.+)$/.exec(l))) { cierraPar(); cierraCit(); if (lis && lis.tagName !== 'UL') cierraLis(); if (!lis) lis = el('ul'); lis.append(mdInline(el('li'), m[1])); }
    else if ((m = /^\s*\d+[.)]\s+(.+)$/.exec(l))) { cierraPar(); cierraCit(); if (lis && lis.tagName !== 'OL') cierraLis(); if (!lis) lis = el('ol'); lis.append(mdInline(el('li'), m[1])); }
    else if ((m = /^\s*>\s?(.*)$/.exec(l))) { cierraPar(); cierraLis(); cit.push(m[1]); }
    else { cierraLis(); cierraCit(); par.push(l); }
  });
  cierraPar(); cierraLis(); cierraCit(); cierraTab(); normaDefMd = null; return box;
}
registrarSW();
montarShell();
montarAvisoRed();
if (!/\/test\.html$/.test(location.pathname)) setTimeout(() => { autoOffline(); }, 4000);          // en un test en curso no se toca la red
if (!/\/test\.html$/.test(location.pathname)) window.addEventListener('online', () => setTimeout(() => { autoOffline(); }, 1500));
pintaAvisoToken();

applyTema(getPrefs().tema);
const TAM_TEXTO = { normal: '', grande: '112.5%', mayor: '125%' };
function applyTam(v) { document.documentElement.style.fontSize = TAM_TEXTO[v] || ''; }
applyTam(getPrefs().texto);

// «← Atrás»: vuelve a la página anterior de esta web; si se abrió directamente, va al inicio
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-atras]'); if (!b) return;
  let mismo = false; try { mismo = document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) { /* nada */ }
  if (mismo && history.length > 1) { e.preventDefault(); history.back(); }
});
