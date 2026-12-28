'use strict';
/* =====================================================================
   Mi Academia · datos y piezas compartidas por Inicio, Temario, Tests y Biblioteca
   ===================================================================== */
let items = [], TS = {}, cnt = {}, errC = {}, dudC = {};
/* Acierto por tema: NETO ((aciertos − errores/3) / total) cuando se conocen los errores (a.neto); si no, bruto. Puede ser negativo. */
const pctEx = a => (a.neto ? (a.r - a.w / 3) / a.t * 100 : a.r / a.t * 100);
const pct = a => Math.round(pctEx(a));
const pctTxt = a => pct(a) + ' %' + (a.neto ? '' : ' bruto');
const flojoLim = a => (a.neto ? 80 : 85);                          // por debajo, el tema es «flojo» (el neto es más duro que el bruto)
const agrega = l => l.reduce((x, a) => ({ r: x.r + a.r, t: x.t + a.t, w: x.w + (a.w || 0), neto: x.neto && !!a.neto }), { r: 0, t: 0, w: 0, neto: true });
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
const normaBusca = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* piezas de los formularios de Notas y Tarjetas */
function opcionesTema(sel) {
  sel.replaceChildren();
  sel.append(new Option('General (sin tema)', ''));
  llenaTemasPlanos(sel);
}
function montaFormato(id, enLinea) {                             // enLinea: listas (un elemento por línea), solo formato de texto
  const ta = $(id), bar = el('div', 'fmt'), prev = el('div', 'fmt-prev');
  bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Formato del texto'); prev.setAttribute('aria-live', 'polite');
  const refresca = () => {                                            // la vista previa está abierta por defecto: se escribe con símbolos y se ve el resultado
    if (prev.classList.contains('hide')) return;
    if (enLinea) { const d = el('div', 'md'); ta.value.split('\n').filter(l => l.trim()).forEach(l => d.append(mdInline(el('p'), l))); prev.replaceChildren(el('p', 'fmt-cap', 'Así se verá. Los símbolos (como ** o *) solo marcan el formato.'), d); return; }
    prev.replaceChildren(el('p', 'fmt-cap', 'Así se verá. Los símbolos del texto (como ** o *) solo marcan el formato.'), ta.value.trim() ? mdHtml(ta.value, true, normaDeTexto(($('n-ti') || {}).value)) : el('p', 'fine', 'Escribe arriba y verás aquí el resultado.'));
  };
  const inserta = (s, e, txt) => {
    ta.focus(); ta.setSelectionRange(s, e); let ok = false;
    try { ok = document.execCommand('insertText', false, txt); } catch (x) { ok = false; }      // así Ctrl+Z deshace el cambio
    if (!ok) { ta.setRangeText(txt, s, e, 'end'); ta.dispatchEvent(new Event('input')); }
  };
  const inline = (a, b) => {
    const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, t = v.slice(s, e);
    if (enLinea && t.includes('\n')) {                              // varias líneas: cada una por separado, sin meter la letra «a)» dentro de la marca
      const u = t.split('\n').map(l => { const m = /^(\s*(?:[-•]\s+)?(?:(?:\p{L}|\d{1,2})[).:]\s+)?)(.*?)(\s*)$/u.exec(l); return m[2] ? m[1] + a + m[2] + b + m[3] : l; }).join('\n');
      inserta(s, e, u); ta.setSelectionRange(s, s + u.length); refresca(); return;
    }
    if (t && v.slice(s - a.length, s) === a && v.slice(e, e + b.length) === b) { inserta(s - a.length, e + b.length, t); ta.setSelectionRange(s - a.length, s - a.length + t.length); }
    else if (t.length >= a.length + b.length && t.startsWith(a) && t.endsWith(b)) { const u = t.slice(a.length, t.length - b.length); inserta(s, e, u); ta.setSelectionRange(s, s + u.length); }
    else { const x = t || 'texto'; inserta(s, e, a + x + b); ta.setSelectionRange(s + a.length, s + a.length + x.length); }
    refresca();
  };
  const lineas = fn => {
    const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, i = v.lastIndexOf('\n', s - 1) + 1; let j = v.indexOf('\n', e); if (j < 0) j = v.length;
    const out = fn(v.slice(i, j).split('\n')).join('\n'); inserta(i, j, out); ta.setSelectionRange(i, i + out.length); refresca();
  };
  const prefija = (pre, re) => lineas(ls => { const todas = ls.filter(l => l.trim()).every(l => l.startsWith(pre)); return ls.map(l => !l.trim() ? l : todas ? l.slice(pre.length) : pre + l.replace(re, '')); });
  const numera = () => lineas(ls => { const num = /^\d+[.)]\s+/, todas = ls.filter(l => l.trim()).every(l => num.test(l)); let k = 0; return ls.map(l => !l.trim() ? l : todas ? l.replace(num, '') : (++k) + '. ' + l.replace(/^\s*([-*•]|\d+[.)])\s+/, '')); });
  const bloque = txt => { const v = ta.value; let j = v.indexOf('\n', ta.selectionEnd); if (j < 0) j = v.length; inserta(j, j, '\n' + txt + '\n'); refresca(); };
  const limpia = () => {
    if (ta.selectionStart === ta.selectionEnd) { lineas(ls => ls.map(quita)); return; }
    const s = ta.selectionStart, e = ta.selectionEnd, u = quita(ta.value.slice(s, e)); inserta(s, e, u); ta.setSelectionRange(s, s + u.length); refresca();
  };
  const quita = t => t.replace(/\{[ravngp]\|(.+?)\}/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/==(.+?)==/g, '$1').replace(/\+\+(.+?)\+\+/g, '$1').replace(/~~(.+?)~~/g, '$1')
    .replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '$1').replace(/^\s{0,3}#{1,3}\s+/gm, '').replace(/^\s*>\s?/gm, '');
  const btn = (txt, ayuda, fn, cls) => {
    const b = el('button', cls || '', txt); b.type = 'button'; b.title = ayuda; b.setAttribute('aria-label', ayuda);
    b.addEventListener('mousedown', ev => ev.preventDefault()); b.addEventListener('click', fn); bar.append(b); return b;
  };
  const sep = () => bar.append(el('span', 'sep'));
  btn('B', 'Negrita (Ctrl+B)', () => inline('**', '**'), 'f-b'); btn('I', 'Cursiva (Ctrl+I)', () => inline('*', '*'), 'f-i');
  btn('U', 'Subrayado (Ctrl+U)', () => inline('++', '++'), 'f-u'); btn('S', 'Tachado', () => inline('~~', '~~'), 'f-s');
  btn('ab', 'Resaltar', () => inline('==', '=='), 'f-hl'); sep();
  [['r', 'rojo'], ['a', 'azul'], ['v', 'verde'], ['n', 'naranja']].forEach(([k, n]) => btn('', 'Texto ' + n, () => inline('{' + k + '|', '}'), 'col col-' + k)); sep();
  btn('A+', 'Texto más grande', () => inline('{g|', '}'), 'f-g'); btn('A−', 'Texto más pequeño', () => inline('{p|', '}'), 'f-p'); sep();
  if (!enLinea) {
  btn('T1', 'Título grande', () => prefija('# ', /^\s{0,3}#{1,3}\s+/)); btn('T2', 'Subtítulo', () => prefija('## ', /^\s{0,3}#{1,3}\s+/)); btn('T3', 'Apartado', () => prefija('### ', /^\s{0,3}#{1,3}\s+/)); sep();
  btn('•', 'Lista con viñetas', () => prefija('- ', /^\s*([-*•]|\d+[.)])\s+/)); btn('1.', 'Lista numerada', numera); btn('❝', 'Cita o destacado', () => prefija('> ', /^\s*>\s?/));
  btn('—', 'Línea separadora', () => bloque('---')); btn('▦', 'Tabla', () => bloque('| Concepto | Detalle |\n|---|---|\n| | |')); sep();
  }
  btn('Limpiar', 'Quitar el formato de lo seleccionado', limpia, 'f-txt');
  const vp = btn('Vista previa', 'Ver cómo queda el texto', () => { const on = prev.classList.toggle('hide') === false; vp.setAttribute('aria-pressed', String(on)); refresca(); }, 'f-txt f-vp'); vp.setAttribute('aria-pressed', 'true');
  ta.before(bar); ta.after(prev); refresca();
  ta.addEventListener('input', refresca); ta._fmt = refresca; ta._bar = bar; ta._prev = prev;
  ta.addEventListener('keydown', ev => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey) return;
    const k = ev.key.toLowerCase(), a = k === 'b' ? '**' : k === 'i' ? '*' : k === 'u' ? '++' : '';
    if (a) { ev.preventDefault(); inline(a, a); }
  });
}
const reciente = id => (TS[id] && TS[id].reciente.t ? TS[id].reciente : null);

/* Origen de las preguntas en Temario y Estructura (ChatGPT, Academia…): se recuerda en este dispositivo.
   Solo actúa donde la página pone usaFuente = true; Inicio y Tests siguen viendo todo. */
let usaFuente = false;
const slugFuente = f => String(f || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
const fuentesItems = () => [...new Set(items.filter(i => i.kind === 'json').map(i => i.fuente))].sort((a, b) => a.localeCompare(b, 'es'));
function fuenteSel() { const f = usaFuente ? getPrefs().fuenteVista : ''; return f && f !== 'Todos' && fuentesItems().includes(f) ? f : 'Todos'; }
const qFuente = () => fuenteSel() === 'Todos' ? '' : '&fuente=' + encodeURIComponent(fuenteSel());
const itemsSel = () => items.filter(i => i.kind === 'json' && (fuenteSel() === 'Todos' || i.fuente === fuenteSel()));
function enFuente(testId, titulo) {                                // ¿un intento, error o duda es del origen elegido?
  const f = fuenteSel(); if (f === 'Todos') return true;
  const it = items.find(i => i.id === testId);
  if (it) return it.fuente === f;
  return /Origen: /.test(titulo || '') && String(titulo).split('Origen: ').pop().trim() === f;      // mixtos de un solo origen
}
const histOk = e => enFuente(e.id, e.titulo);
function chipsFuente(box, alCambiar) {
  box.replaceChildren(); const fs = fuentesItems(); if (fs.length < 2) return;
  const sel = fuenteSel(); box.append(el('span', 'rot', 'Origen de las preguntas'));
  ['Todos', ...fs].forEach(f => {
    const c = el('button', 'chip' + (sel === f ? ' on' : '') + (f === 'Todos' ? '' : ' o-' + slugFuente(f)), f); c.type = 'button';
    c.setAttribute('aria-pressed', String(sel === f));
    c.addEventListener('click', () => { setPref('fuenteVista', f); alCambiar(); });
    box.append(c);
  });
}
function computeData() {
  TS = temaStats(histOk); cnt = {}; errC = {}; dudC = {};
  itemsSel().forEach(i => Object.entries(i.temas).forEach(([t, n]) => {
    cnt[t] = cnt[t] || { tests: 0, preguntas: 0 }; cnt[t].tests++; cnt[t].preguntas += n;
  }));
  Object.values(getErr()).forEach(e => { if (e.tema && enFuente(e.testId)) errC[e.tema] = (errC[e.tema] || 0) + 1; });
  Object.values(getDud()).forEach(e => { if (e.tema && enFuente(e.testId)) dudC[e.tema] = (dudC[e.tema] || 0) + 1; });
}
async function cargarCatalogo() {
  try { const r = await loadCatalog(); items = r.items; computeData(); return { ok: true, invalid: r.invalid }; }
  catch (e) { return { ok: false, invalid: [] }; }
}
function resumenTema(t) {
  const c = cnt[t.id], a = TS[t.id];
  let s = c ? `${plural(c.tests, 'test', 'tests')} y ${plural(c.preguntas, 'pregunta', 'preguntas')}` : 'sin tests todavía';
  if (a && a.reciente.t) s += `; acierto ${pctTxt(a.reciente)} en los últimos intentos, ${plural(a.intentos, 'intento', 'intentos')}, última vez ${haceTexto(a.ultima)}`;
  return s;
}
const urlMixto = id => `test.html?t=mixto&tema=${encodeURIComponent(id)}&n=20${qFuente()}`;
const totalPreguntas = () => items.filter(i => i.kind === 'json').reduce((s, i) => s + (i.n || 0), 0);
async function todasLasPreguntas() {
  const { items: its } = await loadCatalog(); if (!items.length) items = its;
  const sel = fuenteSel();
  const res = await Promise.allSettled(its.filter(i => i.kind === 'json' && (sel === 'Todos' || i.fuente === sel)).map(i => loadTestData(i.id)));
  return res.filter(r => r.status === 'fulfilled').flatMap(r => r.value.preguntas);
}
/* documentos de la Biblioteca por tema (lista guardada en este dispositivo) */
const matCuenta = tema => Object.values(jget(localStorage, 'ma2_bib', {})).filter(d => d && !d.del && d.tema === tema && d.tipo !== 'Ejercicios').length;
const ejCuenta = tema => Object.values(jget(localStorage, 'ma2_bib', {})).filter(d => d && !d.del && d.tema === tema && d.tipo === 'Ejercicios').length;
