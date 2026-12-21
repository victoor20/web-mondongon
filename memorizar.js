'use strict';
/* =====================================================================
   Mi Academia · Memorizar: objetivos por artículos, ejercicios sacados del texto del BOE, tarjetas y repaso espaciado
   - Objetivo («o:<id>» en LS.memo): { n: norma, arts: ['114', '121'…], ti, tema, pac, t }
   - Ejercicio («e:<n>:<art>:<clave>»): solo guarda el progreso { c, s, u, f, x: 1 quitado, h: huecos propios, ln, mn: truco, fl: letras que faltaron }.
     El texto NO se guarda: se genera siempre desde articulos-<n>.json, así que una corrección del texto llega sola.
     Claves: L<apartado>[.n] = lista para reconstruir · H<índice de párrafo> = texto con huecos.
   ===================================================================== */
const plano = s => normaBusca(s).replace(/[^a-z0-9.]+/g, ' ').trim();
const zDe = n => NORMAS.find(z => z.n === n);
const LETRA = '(?<![\\p{L}\\d])', FINL = '(?![\\p{L}\\d])';
const NUM = '(?:un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciséis|dieciocho|veinte|veinticuatro|veinticinco|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|\\d+(?:[.,]\\d+)*)(?:\\s+y\\s+(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?';
const FUERTE = new RegExp(LETRA + '(?:' + [
  NUM + '\\s+(?:horas?|días?|semanas?|mes(?:es)?|años?)(?:\\s+(?:hábiles|naturales))?',
  'mayoría\\s+(?:absoluta|simple|relativa|de\\s+(?:dos|tres|cuatro)\\s+(?:tercios|quintos|cuartos))', '(?:dos|tres|cuatro)\\s+(?:tercios|quintos|cuartos|quintas\\s+partes|terceras\\s+partes)', '(?:una?|la)\\s+(?:tercio|quinto|décimo|tercera\\s+parte|cuarta\\s+parte|quinta\\s+parte|décima\\s+parte)',
  NUM + '\\s*(?:%|por\\s+(?:100|ciento))', NUM + '\\s+(?:euros|pesetas|miembros|diputados|senadores|magistrados|vocales|consejeros)',
  '(?:des)?estimad[oa]s?', '(?:des)?estimatori[oa]', '(?:órgano\\s+)?superior\\s+jerárquico', 'mism[oa]\\s+órgano'].join('|') + ')' + (FINL), 'giu');
const DEBIL = new RegExp(LETRA + '(?:no\\s+)?(?:podrán?|deberán?|cabrá|potestativ(?:o|a|amente)|preceptiv[oa]s?|vinculantes?|expres[oa]|firmes?|Consejo\\s+de\\s+(?:Ministros|Estado)|Tribunal\\s+(?:Constitucional|Supremo|de\\s+Cuentas)|Presidente\\s+del\\s+Gobierno|Cortes\\s+Generales|Defensor\\s+del\\s+Pueblo)' + FINL, 'gu');
const RE_APART = /^(?:(\d{1,2})\.|(Uno|Dos|Tres|Cuatro|Cinco|Seis|Siete|Ocho|Nueve|Diez)\.)\s/, RE_ITEM = /^(?:([a-zñ])\)|(\d{1,2})\.[ªº])\s*/;
const APN = { Uno: '1', Dos: '2', Tres: '3', Cuatro: '4', Cinco: '5', Seis: '6', Siete: '7', Ocho: '8', Nueve: '9', Diez: '10' };

const CIFRA = new RegExp('^' + NUM + '\\s', 'iu');               // si el apartado ya tiene lista, el hueco solo compensa con un plazo o una cifra
const ABC = 'abcdefghijklmnñopqrstuvwxyz';
function huecosAuto(p) {                                            // [[ini, fin, fuerte]] sin solaparse; los flojos (podrá, deberá, firme…) solo acompañan
  const out = [], mete = (re, f) => { let m; re.lastIndex = 0; while ((m = re.exec(p))) { const a = m.index, b = a + m[0].length; if (!out.some(x => a < x[1] && b > x[0])) out.push([a, b, f]); } };
  mete(FUERTE, true); mete(DEBIL, false); return out.sort((a, b) => a[0] - b[0]);
}
function generaEj(n, art, a) {                                      // ejercicios posibles de un artículo; `auto`: activo sin que haya que elegirlo
  const out = [], ps = a.p.map((t, i) => ({ t: t, i: i })).filter(x => x.t.charAt(0) !== '§'), segs = [];
  ps.forEach(x => { const m = RE_APART.exec(x.t); if (m || !segs.length) segs.push({ ap: m ? (m[1] || APN[m[2]]) : '', ps: [] }); segs[segs.length - 1].ps.push(x); });
  segs.forEach(sg => {
    const listas = [], enLista = new Set(); let L = null, lead = '';
    sg.ps.forEach((x, j) => {
      const m = RE_ITEM.exec(x.t);
      if (m && !(j === 0 && RE_APART.test(x.t))) {
        const l = m[1] || m[2], tp = m[1] ? 'l' : 'n';
        if (L && L.tp !== tp) { L.items[L.items.length - 1].t += '\n' + x.t; enLista.add(x.i); return; }   // «1.º» dentro de «a)»: sigue siendo la letra a
        if (!L || l === 'a' || l === '1') { L = { lead: lead, tp: tp, items: [] }; listas.push(L); }
        L.items.push({ l: l, t: x.t.slice(m[0].length) }); enLista.add(x.i);
      } else {
        const sig = sg.ps.slice(j + 1).map(y => RE_ITEM.exec(y.t)).find(Boolean), ls = sig && (sig[1] || sig[2]);
        if (L && L.items.length && sig && (sig[1] ? 'l' : 'n') === L.tp && ls !== 'a' && ls !== '1') { L.items[L.items.length - 1].t += ' ' + x.t; }   // párrafo que sigue dentro de una letra
        else { L = null; lead = x.t; }
      }
    });
    const buenas = listas.filter(l => l.items.length >= 3 && /^[a1]$/.test(l.items[0].l) && l.items.every((i, j) => !j || (l.tp === 'n' ? +i.l - +l.items[j - 1].l : ABC.indexOf(i.l) - ABC.indexOf(l.items[j - 1].l)) <= (l.tp === 'n' ? 1 : i.l === 'o' ? 2 : 1)));   // solo listas seguidas desde la primera
    buenas.forEach((l, k) => out.push({ k: 'L' + sg.ap + (k ? '.' + k : ''), tipo: 'lista', n: n, art: art, ap: sg.ap, lead: l.lead.replace(RE_APART, ''), items: l.items, auto: l.items.length <= 12 }));
    // huecos: párrafos seguidos del mismo apartado en trozos cortos; de una lista solo entran las letras con un dato que ocultar
    let tr = null;
    const cierra = () => { if (tr) { tr.k = 'H' + tr.ps[0].i; tr.ln = tr.ps.reduce((s, x) => s + x.t.length, 0); tr.auto = tr.ps.some(x => huecosAuto(x.t).some(h => h[2] && (!buenas.length || CIFRA.test(x.t.slice(h[0], h[1]))))); out.push(tr); tr = null; } };
    sg.ps.forEach(x => {
      if (enLista.has(x.i) && buenas.length && !huecosAuto(x.t).some(h => h[2])) return;
      if (tr && tr.ps.reduce((s, y) => s + y.t.length, 0) + x.t.length > 650) cierra();
      if (!tr) tr = { tipo: 'huecos', n: n, art: art, ap: sg.ap, ps: [] };
      tr.ps.push(x);
    });
    cierra();
  });
  if (ps.length) out.push({ k: 'B', tipo: 'hoja', n: n, art: art, ap: '', ps: ps, ln: ps.reduce((s, x) => s + x.t.length, 0), auto: false });
  out.forEach(e => { e.key = n + ':' + art + ':' + e.k; });
  return out;
}
function huecosDe(e, st) {                                          // huecos de cada párrafo: los que marcaste tú o los automáticos
  if (st && st.h && st.ln === e.ln) return e.ps.map(x => (st.h[x.i] || []).slice());
  const solo = getPrefs().meSolo, l = e.ps.map(x => huecosAuto(x.t).filter(h => h[2] || !solo)), tot = l.reduce((s, x) => s + x.length, 0);
  return l.map(x => (tot > 8 ? x.filter(h => h[2]) : x).map(h => [h[0], h[1]]));
}

/* ---------- datos ---------- */
const ARTS = {}, EJS = {}, ESTR = {};
async function cargaNorma(n) { if (!ARTS[n]) ARTS[n] = await cargaArts(zDe(n)); return ARTS[n]; }
async function cargaEstr(n) { if (!ESTR[n]) { const r = await fetch('estructura-' + n + '.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); ESTR[n] = await r.json(); } return ESTR[n]; }
const ejsArt = (n, art) => { const id = n + ':' + art; return EJS[id] || (EJS[id] = ARTS[n] && ARTS[n][art] ? generaEj(n, art, ARTS[n][art]) : []); };
const stEj = (raw, key) => { const v = raw['e:' + key]; return v && !v.del ? v : {}; };
const ejActivo = (e, st) => (st.x === 1 ? false : st.x === 0 ? true : e.auto || !!st.s);
const ejsObj = o => [].concat.apply([], o.arts.map(a => ejsArt(o.n, a)));
const TEMA_CE = [[56, 65, 'I-2'], [66, 96, 'I-3'], [97, 116, 'I-5'], [117, 127, 'I-4'], [137, 158, 'I-9']];   // la Constitución se reparte entre los temas del bloque I
const temaDeArt = (n, art) => { const e = ESTR[n], a = parseInt(art, 10); if (!e) return ''; if (n === 'ce') { const x = TEMA_CE.find(y => a >= y[0] && a <= y[1]); if (x) return x[2]; } const t = e.titulos.find(x => a >= x.desde && a <= x.hasta); return (t && t.tema) || e.tema || ''; };
const normaTj = k => normaDeTexto(k.et) || normaDeTexto(k.r) || normaDeTexto((k.p || '') + ' ' + (k.r || ''));
const _citas = new Map();
function citasTj(k) {                                               // artículos que cita una tarjeta: ['lpac:121', …]
  const s = (k.p || '') + ' \n ' + (k.r || ''), c = _citas.get((k.et || '') + s); if (c) return c;
  const out = new Set(), def = normaTj(k); let m; RE_CITA.lastIndex = 0;
  while ((m = RE_CITA.exec(s))) {
    const fin = m.index + m[0].length, z = normaCita(s.slice(Math.max(0, m.index - 50), m.index), s.slice(fin, fin + 70)) || def; if (!z) continue;
    let t; RE_NUMART.lastIndex = 0;
    while ((t = RE_NUMART.exec(m[1]))) { const b = /\s+(bis|ter|qu[aá]ter|quinquies|sexies)$/i.exec(t[0]); out.add(z.n + ':' + parseInt(t[0], 10) + (b ? ' ' + b[1].toLowerCase().replace('á', 'a') : '')); }
  }
  const l = Array.from(out); _citas.set((k.et || '') + s, l); return l;
}
const tjsObj = (o, tjs) => { const s = new Set(o.arts.map(a => o.n + ':' + a)); return tjs.filter(k => citasTj(k).some(c => s.has(c))); };
const nivel = k => (!k.s ? 'nueva' : (k.c || 0) >= 3 ? 'recordada' : 'practicada');   // «recordada»: acertada tras esperar 3 días o más
const tocaYa = k => !!k.s && k.s <= hoyISO();
const flojo = k => !!k.s && (k.u === 'n' || k.u === 'd');

function leeArts(txt, disponibles) {                                // «114, 121 a 126, 87 bis» -> { arts, mal }
  const arts = [], mal = [], claves = disponibles, mete = k => { if (arts.indexOf(k) < 0) arts.push(k); };
  String(txt || '').toLowerCase().replace(/art[íi]culos?|arts?\.?/g, ' ').replace(/quáter/g, 'quater').split(/[,;\n]|\s+y\s+/).map(x => x.trim()).filter(Boolean).forEach(x => {
    const r = /^(\d+(?:\s+[a-z]+)?)\s*(?:-|–|\ba\b|\bal\b)\s*(\d+(?:\s+[a-z]+)?)$/.exec(x), u = /^(\d+)(?:\.\d.*)?(\s+(?:bis|ter|quater|quinquies|sexies|septies|octies))?$/.exec(x);
    if (r) {
      const i = claves.indexOf(r[1]), j = claves.indexOf(r[2]);
      if (i < 0 || j < 0 || j < i) mal.push(x); else claves.slice(i, j + 1).forEach(mete);
    } else if (u && claves.indexOf(u[1] + (u[2] || '')) >= 0) mete(u[1] + (u[2] || '')); else mal.push(x);
  });
  arts.sort((a, b) => claves.indexOf(a) - claves.indexOf(b)); return { arts: arts, mal: mal };
}
function resumeArts(o) {                                            // ['121','122','123','125'] -> «121 a 123 y 125»
  const cl = ARTS[o.n] ? Object.keys(ARTS[o.n]) : o.arts, out = []; let i = 0; const a = o.arts;
  while (i < a.length) { let j = i; while (j + 1 < a.length && cl.indexOf(a[j + 1]) === cl.indexOf(a[j]) + 1) j++; if (j - i >= 2) out.push(a[i] + ' a ' + a[j]); else for (let k = i; k <= j; k++) out.push(a[k]); i = j + 1; }
  return (a.length === 1 ? 'Art. ' : 'Arts. ') + (out.length > 1 ? out.slice(0, -1).join(', ') + ' y ' + out[out.length - 1] : out[0] || '');
}

/* ---------- importar tarjetas: CSV o TSV (NotebookLM, Anki en texto, Excel) y JSON ---------- */
function leeCsv(txt, sep) {
  const filas = []; let f = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const h = txt[i];
    if (q) { if (h === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; }
    else if (h === '"' && !c) q = true;
    else if (h === sep) { f.push(c); c = ''; }
    else if (h === '\n') { f.push(c); filas.push(f); f = []; c = ''; }
    else if (h !== '\r') c += h;
  }
  if (c || f.length) { f.push(c); filas.push(f); }
  return filas.filter(x => x.some(y => y.trim()));
}
const sinHtml = s => { if (!/<[a-z/][^>]*>|&[a-z#0-9]+;/i.test(s)) return s; return (new DOMParser().parseFromString(s.replace(/<br\s*\/?>|<\/(?:div|p|li)>/gi, '\n').replace(/<li[^>]*>/gi, '- '), 'text/html').body.textContent || '').replace(/\n{3,}/g, '\n\n'); };
function leeTarjetas(txt, nombre) {                                 // -> { filas: [{ p, r, et }], ign }
  txt = txt.replace(/^\uFEFF/, ''); let ign = 0;
  const limpia = s => sinHtml(String(s === undefined || s === null ? '' : s)).replace(/\r\n?/g, '\n').trim();
  if (/\.json$/i.test(nombre) || /^\s*[[{]/.test(txt)) {
    let d = JSON.parse(txt); if (!Array.isArray(d)) d = d.flashcards || d.tarjetas || d.cards || d.notes || Object.values(d);
    if (!Array.isArray(d)) throw new Error('json');
    const coge = (o, l) => { for (const k of l) if (o && o[k]) return o[k]; return ''; };
    const filas = d.map(o => (Array.isArray(o) ? { p: limpia(o[0]), r: limpia(o[1]), et: limpia(o[2]) } : { p: limpia(coge(o, ['p', 'q', 'pregunta', 'question', 'front', 'anverso', 'f'])), r: limpia(coge(o, ['r', 'a', 'respuesta', 'answer', 'back', 'reverso', 'b'])), et: limpia(coge(o, ['et', 'etiqueta', 'tag'])) }));
    const ok = filas.filter(x => x.p && x.r); return { filas: ok, ign: filas.length - ok.length };
  }
  let sep = '', colEt = -1; const ls = txt.split('\n');
  while (ls.length && /^#[a-z ]+:/i.test(ls[0])) {                  // cabecera de la exportación en texto de Anki
    const m = /^#([a-z ]+):\s*(.*?)\s*$/i.exec(ls.shift()), v = m[2].toLowerCase();
    if (/separator/i.test(m[1])) sep = { tab: '\t', comma: ',', semicolon: ';', pipe: '|' }[v] || v[0]; if (/tags column/i.test(m[1])) colEt = +v - 1;
  }
  txt = ls.join('\n');
  if (!sep) sep = ['\t', ';', ',', '|'].map(s => { const f = leeCsv(txt, s); return { s: s, n: f.filter(x => x.length === 2 || x.length === 3).length / (f.length || 1) }; }).sort((a, b) => b.n - a.n)[0].s;
  let filas = leeCsv(txt, sep);
  if (filas.length && /^(front|question|pregunta|anverso|term|concepto)$/i.test(filas[0][0].trim())) filas = filas.slice(1);
  const out = []; filas.forEach(f => { const p = limpia(f[0]), r = limpia(f[1]); if (p && r) out.push({ p: p, r: r, et: limpia(f[colEt >= 0 ? colEt : 2] || '') }); else ign++; });
  return { filas: out, ign: ign };
}
const NUMV = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, dieciocho: 18, veinte: 20, veinticuatro: 24, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
function plazosDe(s) {                                              // «tres meses» y «3 meses» -> '3 mes'
  const re = new RegExp(LETRA + '(' + NUM + ')\\s+(hora|día|semana|mes|año)(?:es|s)?' + FINL, 'giu'), out = {}; let m;
  while ((m = re.exec(s))) { const v = normaBusca(m[1]).split(/\s+y\s+/).reduce((t, x) => t + (NUMV[x] || +x.replace(/\./g, '') || 0), 0); out[v + ' ' + normaBusca(m[2])] = m[0]; }
  return out;
}
function revisaTj(k) {                                              // avisos comprobables: artículo que no existe o plazo que no está en los artículos citados
  const av = [], cs = citasTj(k); if (!cs.length) return ['No cita ningún artículo reconocible'];
  let txt = '', falta = false;
  cs.forEach(c => { const i = c.indexOf(':'), n = c.slice(0, i), a = c.slice(i + 1); if (!ARTS[n]) { falta = true; return; } if (!ARTS[n][a]) av.push('El art. ' + a + ' no existe en ' + zDe(n).corto); else txt += ' ' + ARTS[n][a].p.join(' '); });
  if (!falta && txt) { const real = plazosDe(txt), pr = plazosDe(k.r); Object.keys(pr).forEach(x => { if (!real[x]) av.push('«' + pr[x] + '» no aparece en los artículos que cita'); }); }
  return av;
}

/* ---------- tarjetas: se giran para ver la respuesta; modo estudio con ✕ / ✓ y repaso espaciado ---------- */
let tjEdit = null, tjEtq = '', est = null;                          // est = sesión de estudio: { ids, i, res: { id: 's' | 'n' } }
const fechaCorta = f => new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const ETQ_BASE = ['Definición', 'Plazo o número', 'Órgano o competencia', 'Lista'];
const ESTADO_TX = { nueva: 'Nueva', aprendiendo: 'Aprendiendo', dominada: 'Dominada' };
const tjTema = k => (k.tema && _temario.byId[k.tema] ? k.tema : 'General');
const tjEstado = k => (!k.s ? 'nueva' : (k.c || 0) >= 4 ? 'dominada' : 'aprendiendo');
const tjEtiquetas = () => { const s = []; getTarjetas().forEach(k => { if (k.et && s.indexOf(k.et) < 0) s.push(k.et); }); return s.sort((a, b) => a.localeCompare(b, 'es')); };
const etqTodas = () => { const t = ETQ_BASE.slice(); tjEtiquetas().forEach(e => { if (!t.some(x => x.toLowerCase() === e.toLowerCase())) t.push(e); }); return t; };
const normEt = v => { v = v.trim(); return etqTodas().find(x => x.toLowerCase() === v.toLowerCase()) || v; };
const filtraTj = lista => {
  const t = $('t-filtro').value, e = $('t-est').value, q = normaBusca($('t-q').value.trim());
  return lista.filter(k => (!t || tjTema(k) === t) && (!tjEtq || (k.et || '') === tjEtq) && (!e || (e === 'dificil' ? esDificil(k) : e === 'fallada' ? (k.f || 0) > 0 : e === 'acertada' ? !!(k.fa || (k.c || 0) > 0) : tjEstado(k) === e)) && (!q || normaBusca(k.p + ' ' + k.r + ' ' + (k.et || '')).indexOf(q) >= 0));
};
const mezcla = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
const SVG = {
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  iz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  de: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};
const tjCifras = (cont, pares) => { cont.replaceChildren(); pares.forEach(([n, v]) => { const c = el('div', 'est-h'); c.append(el('b', '', String(v)), el('span', '', n)); cont.append(c); }); };

/* la tarjeta: delante la pregunta, detrás la respuesta; al tocarla (o con espacio) da la vuelta */
function carta(k, grande) {
  const inv = grande && $('t-inv').checked, c = el('div', 'fc' + (grande ? ' fc-g' : ''));
  c.dataset.b = bloqueOf(k.tema) || 'x'; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-pressed', 'false');
  const cara = (cls, lado, txt, pista) => {
    const f = el('div', 'fc-cara ' + cls), cab = el('div', 'fc-cab');
    cab.append(el('span', 'fc-lado', lado)); if (k.et) cab.append(el('span', 'fc-et', k.et));
    const tx = el('div', 'fc-txt'); tx.append(mdHtml(txt, true, normaTj(k))); f.append(cab, tx); if (pista) f.append(el('span', 'fc-pista', pista)); return f;
  };
  const a = cara('fc-frente', inv ? 'Respuesta' : 'Pregunta', inv ? k.r : k.p, grande ? 'Toca la tarjeta o pulsa espacio para girarla' : 'Toca para girar');
  const b = cara('fc-dorso', inv ? 'Pregunta' : 'Respuesta', inv ? k.p : k.r, ''), int = el('div', 'fc-int');
  b.setAttribute('aria-hidden', 'true'); int.append(a, b); c.append(int);
  const gira = () => { const v = c.classList.toggle('vuelta'); c.setAttribute('aria-pressed', v ? 'true' : 'false'); a.setAttribute('aria-hidden', v ? 'true' : 'false'); b.setAttribute('aria-hidden', v ? 'false' : 'true'); };
  c.addEventListener('click', gira);
  c.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); gira(); } });
  c.gira = gira; return c;
}

const TJ_UI = 'ma2_tjui';                                          // temas abiertos y bloques cerrados; solo en este dispositivo
const tjAb = new Set(), tjCe = new Set();                           // ab: temas abiertos · ce: bloques cerrados
try { const u = JSON.parse(localStorage.getItem(TJ_UI) || '{}'); (u.ab || []).forEach(x => tjAb.add(x)); (u.ce || []).forEach(x => tjCe.add(x)); } catch (e) { /* sin datos guardados */ }
const tjGuardaUi = () => { try { localStorage.setItem(TJ_UI, JSON.stringify({ ab: Array.from(tjAb), ce: Array.from(tjCe) })); } catch (e) { /* sin espacio */ } };
const tjActivo = () => !!($('t-q').value.trim() || tjEtq || $('t-filtro').value || $('t-est').value);   // con filtros activos se abre todo lo que coincide
function etiquetaAbrir() {
  const ds = document.querySelectorAll('#tarjetas details.fc-tm');
  $('t-abrir').textContent = Array.prototype.some.call(ds, d => !d.open) ? 'Abrir todo' : 'Cerrar todo'; $('t-abrir').disabled = !ds.length;
}
function renderTarjetas() {
  const box = $('tarjetas'), todas = getTarjetas();
  box.replaceChildren();
  const sel = $('t-filtro'), prev = sel.value, temas = [];
  todas.forEach(k => { const t = tjTema(k); if (temas.indexOf(t) < 0) temas.push(t); });
  const orden = Object.keys(_temario.byId); temas.sort((a, b) => (orden.indexOf(a) + 1 || 999) - (orden.indexOf(b) + 1 || 999));
  sel.replaceChildren(new Option('Todos los temas', ''));
  temas.forEach(t => sel.append(new Option(t === 'General' ? 'En general' : temaLabel(t), t)));
  sel.value = temas.indexOf(prev) >= 0 ? prev : '';
  const ets = tjEtiquetas(); if (tjEtq && ets.indexOf(tjEtq) < 0) tjEtq = '';
  const fe = $('t-etq'); fe.replaceChildren(new Option('Todas las etiquetas', '')); fe.classList.toggle('hide', !ets.length);
  ets.forEach(e => fe.append(new Option(e + ' (' + todas.filter(k => (k.et || '') === e).length + ')', e)));
  fe.value = tjEtq;
  const vis = filtraTj(todas), pend = vis.filter(tarjetaToca).length, dom = vis.filter(k => tjEstado(k) === 'dominada').length, dif = vis.filter(esDificil).length;
  $('t-repasar').textContent = pend ? 'Estudiar hoy (' + pend + ')' : 'Estudiar hoy';
  $('t-todas').textContent = vis.length ? 'Estudiar todas (' + vis.length + ')' : 'Estudiar todas';
  $('t-repasar').disabled = $('t-todas').disabled = !vis.length;
  $('t-dif').textContent = dif ? 'Difíciles (' + dif + ')' : 'Difíciles'; $('t-dif').disabled = !dif;
  $('t-listacab').classList.toggle('hide', !todas.length); const st = $('t-stats'); st.classList.toggle('hide', !todas.length); tjCifras(st, [['Tarjetas', vis.length], ['Para hoy', pend], ['Dominadas', dom], ['Difíciles', dif]]);
  if (!todas.length) {
    const v = el('div', 'vacio-card'); v.append(el('h2', '', 'Todavía no tienes tarjetas'), el('p', '', 'Crea una con «Nueva tarjeta» o importa un archivo CSV. Cada tarjeta tiene la pregunta delante y la respuesta detrás: pruébate, gírala y marca si la sabías. Las que fallas vuelven antes. Se sincronizan entre tus dispositivos.')); box.append(v); return;
  }
  if (!vis.length) { const v = el('div', 'vacio-card'); v.append(el('h2', '', 'Ninguna tarjeta coincide'), el('p', '', 'Cambia la búsqueda, el tema, la etiqueta o el estado para ver más.')); box.append(v); etiquetaAbrir(); return; }
  const activo = tjActivo(), porB = {}, ordenT = Object.keys(_temario.byId);
  vis.forEach(k => { const t = tjTema(k), bq = bloqueOf(t) || 'x'; porB[bq] = porB[bq] || {}; (porB[bq][t] = porB[bq][t] || []).push(k); });
  const resumen = l => { const h = l.filter(tarjetaToca).length; return l.length + (l.length === 1 ? ' tarjeta' : ' tarjetas') + (h ? ' · ' + h + ' hoy' : ''); };
  const prog = l => { const p = el('span', 'fc-prog'), i = el('i'); i.style.width = Math.round(l.filter(k => tjEstado(k) === 'dominada').length / l.length * 100) + '%'; p.title = 'Dominadas'; p.setAttribute('aria-hidden', 'true'); p.append(i); return p; };
  const botones = (l, txt, sinPrincipal) => {                       // estudiar solo lo de este grupo
    const ac = el('div', 'fc-grp-ac'), h = l.filter(tarjetaToca), b1 = el('button', 'btn small fc-est', (txt === 'este bloque' ? 'Estudiar todo el bloque' : 'Estudiar tema')); b1.title = 'Estudiar ' + txt + ' (' + l.length + ')'; b1.setAttribute('aria-label', b1.title);
    b1.type = 'button'; b1.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); cierraTj(); cierraLote(); empieza(l.map(k => k.id)); }); if (!sinPrincipal) ac.append(b1);
    if (h.length && h.length < l.length) { const b2 = el('button', 'btn small ghost', 'Solo las de hoy (' + h.length + ')'); b2.type = 'button'; b2.addEventListener('click', () => { cierraTj(); cierraLote(); empieza(h.map(k => k.id)); }); ac.append(b2); }
    return sinPrincipal ? { ac, b1 } : ac;
  };
  const grupoTema = (t, l, bq) => {
    const g = el('details', 'nt-g fc-tm'), tt = _temario.byId[t], h = el('summary', 'notas-t nt-sum');
    g.dataset.b = bq; g.dataset.t = t; g.open = activo || tjAb.has(t);
    if (tt) h.append(el('span', 'notas-cod', codigoTema(t)), el('span', 'notas-nom', tt.corto)); else h.append(el('span', 'notas-nom', 'En general'));
    const bt = botones(l, tt ? 'este tema' : 'las tarjetas generales', true);
    h.append(bt.b1, prog(l), el('span', 'notas-n', resumen(l)));
    h.addEventListener('click', () => setTimeout(() => { if (!tjActivo()) { if (g.open) tjAb.add(t); else tjAb.delete(t); tjGuardaUi(); } etiquetaAbrir(); }, 0));
    const gr = el('div', 'fc-grid'); l.forEach(k => gr.append(itemTj(k)));
    g.append(h); if (bt.ac.childNodes.length) g.append(bt.ac); g.append(gr); return g;
  };
  _temario.bloques.filter(bq => porB[bq.id]).forEach(bq => {
    const temas = Object.keys(porB[bq.id]).sort((x, y) => ordenT.indexOf(x) - ordenT.indexOf(y)), todas = [].concat.apply([], temas.map(t => porB[bq.id][t]));
    const B = el('details', 'fc-bq'), s = el('summary', 'fc-bq-sum'), cu = el('div', 'fc-bq-cuerpo');
    B.dataset.b = bq.id; B.dataset.bq = bq.id; B.open = activo || !tjCe.has(bq.id);
    const bb = botones(todas, 'este bloque', true);
    s.append(el('span', 'fc-bq-cod', 'Bloque ' + bq.id), el('span', 'fc-bq-nom', bq.titulo));
    if (bb) { s.classList.add('con-est'); bb.b1.classList.add('fc-bq-est'); s.append(bb.b1); }
    s.append(prog(todas), el('span', 'notas-n', resumen(todas)));
    s.addEventListener('click', () => setTimeout(() => { if (!tjActivo()) { if (B.open) tjCe.delete(bq.id); else tjCe.add(bq.id); tjGuardaUi(); } }, 0));
    if (bb && bb.ac.childNodes.length) cu.append(bb.ac);
    temas.forEach(t => cu.append(grupoTema(t, porB[bq.id][t], bq.id)));
    B.append(s, cu); box.append(B);
  });
  if (porB.x) Object.keys(porB.x).forEach(t => box.append(grupoTema(t, porB.x[t], 'x')));
  etiquetaAbrir();
}
function itemTj(k) {
  const w = el('div', 'fc-item'), m = el('div', 'fc-meta'), e = tjEstado(k);
  m.append(el('span', 'fc-st fc-st-' + e, ESTADO_TX[e]), el('span', '', e === 'nueva' ? 'Sin repasar' : tarjetaToca(k) ? 'Toca hoy' : 'Próximo repaso: ' + fechaCorta(k.s)));
  if (esDificil(k)) m.append(el('span', 'fc-st fc-st-dificil', 'Difícil' + (k.f ? ' · ' + k.f + (k.f === 1 ? ' fallo' : ' fallos') + (k.ff ? ' · último ' + fechaCorta(k.ff) : '') : ''))); else if (k.f) m.append(el('span', 'fc-meta-f', 'Fallos: ' + k.f + (k.ff ? ' · último ' + fechaCorta(k.ff) : '')));
  if (k.fa) m.append(el('span', 'fc-meta-f', 'Aciertos: ' + (k.ac || 1) + ' · último ' + fechaCorta(k.fa)));
  const ac = el('div', 'fc-ac'), bE = el('button', 'mini', 'Editar'), bB = el('button', 'mini err', 'Borrar'), bD = el('button', 'mini', esDificil(k) ? 'Quitar de difíciles' : 'Marcar difícil');
  bD.type = 'button'; bD.addEventListener('click', () => { marcaDificil(k.id, !esDificil(k)); renderTarjetas(); });
  bE.type = 'button'; bB.type = 'button';
  bE.addEventListener('click', () => abreTj(k));
  let tB = 0;
  bB.addEventListener('click', () => {
    if (!tB) { bB.textContent = '¿Seguro? Pulsa otra vez'; tB = setTimeout(() => { tB = 0; bB.textContent = 'Borrar'; }, 3500); return; }
    clearTimeout(tB); delTarjeta(k.id); if (tjEdit === k.id) cierraTj(); renderTarjetas(); quitaEst(k.id);
  });
  ac.append(bE, bD, bB); w.append(carta(k, false), m, ac); return w;
}

/* formulario: tarjeta nueva o editada */
function pintaChipsEt() {
  const dl = $('t-et-dl'); dl.replaceChildren();
  etqTodas().forEach(e => dl.append(new Option(e)));
}
$('t-et').addEventListener('input', pintaChipsEt);
function abreTj(k) {
  cierraImp();
  tjEdit = k ? k.id : null; cierraLote();
  $('t-form-t').textContent = k ? 'Editar tarjeta' : 'Nueva tarjeta';
  $('t-p').value = k ? k.p : ''; $('t-r').value = k ? k.r : ''; $('t-et').value = k ? k.et || '' : ''; pintaChipsEt(); $('t-p')._fmt(); $('t-r')._fmt();
  $('t-tema').value = k && k.tema && _temario.byId[k.tema] ? k.tema : ''; $('t-msg').textContent = '';
  $('t-form').classList.remove('hide'); $('t-form').scrollIntoView({ block: 'nearest' }); $('t-p').focus();
}
function cierraTj() { tjEdit = null; $('t-form').classList.add('hide'); }
function cierraLote() { $('t-form2').classList.add('hide'); }
$('t-nueva').addEventListener('click', () => abreTj(null));
$('t-cancel').addEventListener('click', cierraTj);
$('t-varias').addEventListener('click', () => { cierraTj(); cierraImp(); $('t-msg2').textContent = ''; $('t-form2').classList.remove('hide'); $('t-lote').focus(); });
$('t-cancel2').addEventListener('click', cierraLote);
$('t-filtro').addEventListener('change', renderTarjetas);
$('t-q').addEventListener('input', renderTarjetas); $('t-est').addEventListener('change', renderTarjetas);
$('t-etq').addEventListener('change', () => { tjEtq = $('t-etq').value; renderTarjetas(); });
$('t-abrir').addEventListener('click', () => {                      // abrir o cerrar todos los temas de golpe
  const ds = Array.prototype.slice.call(document.querySelectorAll('#tarjetas details.fc-tm')), abrir = ds.some(d => !d.open), libre = !tjActivo();
  ds.forEach(d => { d.open = abrir; if (libre) { if (abrir) tjAb.add(d.dataset.t); else tjAb.delete(d.dataset.t); } });
  if (abrir) document.querySelectorAll('#tarjetas details.fc-bq').forEach(d => { d.open = true; if (libre) tjCe.delete(d.dataset.bq); });
  if (libre) tjGuardaUi(); etiquetaAbrir();
});
$('t-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!$('t-p').value.trim() || !$('t-r').value.trim()) { $('t-msg').textContent = 'Escribe la pregunta y la respuesta.'; ($('t-p').value.trim() ? $('t-r') : $('t-p')).focus(); return; }
  setTarjeta(tjEdit, { p: $('t-p').value, r: $('t-r').value, tema: $('t-tema').value, et: normEt($('t-et').value) });
  cierraTj(); renderTarjetas(); if (est) pintaEst();
});
$('t-form2').addEventListener('submit', e => {
  e.preventDefault();
  let ok = 0, mal = 0, rep = 0, et = normEt($('t-et2').value).slice(0, 40);
  const tema = $('t-tema2').value, ya = new Set(getTarjetas().map(k => [k.tema, k.p, k.r].join('\u0001')));   // las que ya existen en ese tema no se duplican
  $('t-lote').value.split(/\r?\n/).forEach(l => {
    if (!l.trim()) return;
    if (/^##\s/.test(l)) { et = normEt(l.replace(/^##\s*/, '')).slice(0, 40); return; }   // «## nombre»: etiqueta de las siguientes
    const i = l.indexOf('|'), p = i > 0 ? l.slice(0, i).trim() : '', r = i > 0 ? l.slice(i + 1).trim() : '';
    if (p && r) {
      const k = [tema, p, r].join('\u0001'); if (ya.has(k)) { rep++; return; }
      ya.add(k); setTarjeta(null, { p: p, r: r, tema: tema, et: et }); ok++;
    } else mal++;
  });
  if (!ok) { $('t-msg2').textContent = rep ? 'Esas ' + plural(rep, 'tarjeta ya existe', 'tarjetas ya existen') + ' en ese tema; no he creado ninguna.' : 'No he encontrado ninguna línea con pregunta | respuesta.'; return; }
  $('t-lote').value = ''; cierraLote(); est = null; renderTarjetas();
  $('t-msg2').textContent = '';
  const m = $('t-rep'); m.classList.remove('hide'); m.replaceChildren(el('p', 'fc-msg', 'Se han creado ' + plural(ok, 'tarjeta', 'tarjetas') + (rep ? '. ' + plural(rep, 'repetida', 'repetidas') + ', omitidas' : '') + (mal ? '. ' + plural(mal, 'línea', 'líneas') + ' sin barra vertical, ignoradas.' : '.')));
});

/* modo estudio: una tarjeta grande; se gira, se marca ✕ (no la sabía) o ✓ (la sabía) y se pasa a la siguiente */
function estudiar(todas) {
  const base = filtraTj(getTarjetas()), lista = todas ? base : base.filter(tarjetaToca);
  cierraTj(); cierraLote();
  if (!lista.length) {
    est = null; const m = $('t-rep'); m.classList.remove('hide'); m.replaceChildren(el('p', 'fc-msg', 'No hay tarjetas pendientes hoy. Vuelve mañana o estudia todas a la vez.'));
    const ac = el('div', 'fc-fin-ac'), b = el('button', 'btn small', 'Estudiar todas'), c = el('button', 'btn small ghost', 'Cerrar'); b.type = 'button'; c.type = 'button';
    b.addEventListener('click', () => estudiar(true)); c.addEventListener('click', cierraEst); ac.append(b, c); m.append(ac); return;
  }
  empieza(lista.map(k => k.id));
}
function empieza(ids) { est = { ids: $('t-azar').checked ? mezcla(ids) : ids.slice(), i: 0, res: {} }; pintaEst(); $('t-rep').scrollIntoView({ block: 'nearest' }); }
function cierraEst() { est = null; const m = $('t-rep'); m.classList.add('hide'); m.classList.remove('fin'); m.replaceChildren(); renderTarjetas(); }
function quitaEst(id) {
  if (!est) return; const j = est.ids.indexOf(id); if (j < 0) return;
  est.ids.splice(j, 1); if (j < est.i) est.i--; delete est.res[id]; pintaEst();
}
function marca(v) { const id = est.ids[est.i]; if (est.res[id] !== v) { repasaTarjeta(id, v); est.res[id] = v; } est.i++; pintaEst(); }
function pintaEst() {
  const m = $('t-rep'); m.classList.remove('hide', 'fin'); m.replaceChildren();
  if (!est || !est.ids.length) return cierraEst();
  if (est.i >= est.ids.length) return pintaFin(m);
  const id = est.ids[est.i], k = getTarjetas().find(x => x.id === id);
  if (!k) { est.ids.splice(est.i, 1); delete est.res[id]; return pintaEst(); }
  const n = est.ids.length, cuenta = v => Object.keys(est.res).filter(x => est.res[x] === v).length;
  const top = el('div', 'fc-top'), salir = el('button', 'btn small ghost', 'Salir'), ed = el('button', 'mini', 'Editar'), t = tjTema(k);
  salir.type = 'button'; ed.type = 'button'; salir.addEventListener('click', cierraEst); ed.addEventListener('click', () => abreTj(k));
  top.append(salir, el('span', 'fc-pos', (est.i + 1) + ' / ' + n), el('span', 'fc-tema', t === 'General' ? 'En general' : temaLabel(t)), ed);
  const barra = el('div', 'fc-barra'), bi = el('i'); bi.style.width = Math.round((est.i + 1) / n * 100) + '%'; barra.append(bi);
  const c = carta(k, true);
  let x0 = null;                                                    // deslizar con el dedo: izquierda = siguiente, derecha = anterior
  c.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  c.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70) { if (dx < 0) { est.i++; pintaEst(); } else if (est.i > 0) { est.i--; pintaEst(); } } }, { passive: true });
  const ctl = el('div', 'fc-ctl'), iz = el('button', 'fc-nav'), de = el('button', 'fc-nav'), no = el('button', 'fc-no' + (est.res[id] === 'n' ? ' on' : '')), du = el('button', 'fc-du' + (est.res[id] === 'd' ? ' on' : '')), si = el('button', 'fc-si' + (est.res[id] === 's' ? ' on' : ''));
  [iz, de, no, du, si].forEach(b => { b.type = 'button'; });
  iz.innerHTML = SVG.iz; iz.setAttribute('aria-label', 'Tarjeta anterior'); iz.disabled = est.i === 0; iz.addEventListener('click', () => { est.i--; pintaEst(); });
  de.innerHTML = SVG.de; de.setAttribute('aria-label', 'Tarjeta siguiente'); de.addEventListener('click', () => { est.i++; pintaEst(); });
  no.innerHTML = SVG.x; no.append(el('span', '', 'No la sabía'), el('b', 'fc-n', String(cuenta('n')))); no.addEventListener('click', () => marca('n'));
  du.append(el('span', '', 'Con dudas'), el('b', 'fc-n', String(cuenta('d')))); du.addEventListener('click', () => marca('d'));
  si.innerHTML = SVG.ok; si.append(el('span', '', 'La sabía'), el('b', 'fc-n', String(cuenta('s')))); si.addEventListener('click', () => marca('s'));
  ctl.append(iz, no, du, si, de);
  m.append(top, barra, c, ctl, el('p', 'fc-ayuda', 'Espacio: girar. Flechas: moverte. Las que marques como no sabidas volverán antes.'));
  c.focus({ preventScroll: true });
}
function pintaFin(m) {
  const s = est.ids.filter(id => est.res[id] === 's'), f = est.ids.filter(id => est.res[id] === 'n'), du = est.ids.filter(id => est.res[id] === 'd'), sin = est.ids.length - s.length - f.length - du.length;
  const cif = el('div', 'est-hs fc-stats'); tjCifras(cif, [['Sabías', s.length], ['Con dudas', du.length], ['Falladas', f.length]].concat(sin ? [['Sin marcar', sin]] : []));
  m.classList.add('fin'); m.append(el('h2', 'fc-fin-t', 'Sesión terminada'), cif);
  if (f.length) m.append(el('p', 'fc-msg', 'Las falladas volverán a salir antes en tus repasos.'));
  const ac = el('div', 'fc-fin-ac');
  if (f.length) { const b = el('button', 'btn small', 'Repasar las falladas (' + f.length + ')'); b.type = 'button'; b.addEventListener('click', () => empieza(f)); ac.append(b); }
  const b2 = el('button', 'btn small ghost', 'Estudiar de nuevo'), b3 = el('button', 'btn small ghost', 'Cerrar'); b2.type = 'button'; b3.type = 'button';
  b2.addEventListener('click', () => empieza(est.ids)); b3.addEventListener('click', cierraEst); ac.append(b2, b3); m.append(ac);
  renderTarjetas(); b3.focus({ preventScroll: true });
}
$('t-repasar').addEventListener('click', () => estudiar(false));
$('t-dif').addEventListener('click', () => { const l = filtraTj(getTarjetas()).filter(esDificil); if (!l.length) return; cierraTj(); cierraLote(); empieza(l.map(k => k.id)); });
$('t-todas').addEventListener('click', () => estudiar(true));
$('t-azar').checked = !!getPrefs().tjAzar; $('t-inv').checked = !!getPrefs().tjInv;
$('t-azar').addEventListener('change', () => setPref('tjAzar', $('t-azar').checked));
$('t-inv').addEventListener('change', () => { setPref('tjInv', $('t-inv').checked); if (est) pintaEst(); });
document.addEventListener('keydown', e => {                          // flechas y espacio, solo con el modo estudio abierto
  if (!est || e.ctrlKey || e.metaKey || e.altKey || $('panel-tarjetas').classList.contains('hide') || est.i >= est.ids.length) return;
  if (e.target.closest && e.target.closest('input,textarea,select,form')) return;
  if (e.key === 'ArrowRight') { est.i++; pintaEst(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft' && est.i > 0) { est.i--; pintaEst(); e.preventDefault(); }
  else if (e.key === ' ' && !(e.target.closest && e.target.closest('button,[role=button],summary,a'))) { const c = $('t-rep').querySelector('.fc'); if (c) { c.gira(); e.preventDefault(); } }
});


/* ---------- pestañas ---------- */
const TABS = ['hoy', 'tarjetas'];
let tab = 'hoy';
function irA(t) { location.hash = '#' + t; }
function ruta() {
  const h = decodeURIComponent(location.hash.slice(1)), m = /^(b|t)\/(.+)$/.exec(h), antes = amb; tab = h === 'tarjetas' ? h : 'hoy';
  if (tab === 'hoy') amb = m && (m[2] === 'x' || (m[1] === 'b' ? _temario.bloques.some(b => b.id === m[2]) : !!_temario.byId[m[2]])) ? m[2] : '';
  if (antes !== amb) { cierraObj(); cierraTabla(); window.scrollTo(0, 0); }
  TABS.forEach(x => { const on = x === tab, b = $('tab-' + x); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('panel-' + x).classList.toggle('hide', !on); });
  if (tab === 'tarjetas') renderTarjetas(); else if (!ses) renderHoy();
}
TABS.forEach((t, i) => {
  const b = $('tab-' + t); b.addEventListener('click', () => irA(t));
  b.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const o = TABS[1 - i]; irA(o); $('tab-' + o).focus(); });
});
window.addEventListener('hashchange', ruta);
const boton = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; b.addEventListener('click', fn); return b; };

/* ---------- Mi plan: todo ordenado por bloque y tema ----------
   Rutas: #hoy (todos los bloques) · #b/III (un bloque) · #t/III-3 (un tema) · «x» = sin tema. */
let ses = null, objEdit = null, sinNorma = new Set(), amb = '';     // amb: '' todo, 'III' bloque, 'III-3' tema, 'x' sin tema
const TIPOS_ME = [['lista', 'Listas', 'Reconstruye las letras de un artículo'], ['huecos', 'Plazos y huecos', 'Completa los datos que faltan'], ['tabla', 'Tablas', 'Rellena comparativas de memoria'], ['hoja', 'Hoja en blanco', 'Escribe un artículo entero y compáralo'], ['tj', 'Tarjetas', 'Pregunta y respuesta']];
const cfgMe = () => { const p = getPrefs(); return { nuevos: p.meNue === undefined ? 15 : p.meNue, orden: p.meOrd || 'urg', no: p.meNo || [], esc: !!p.meEsc, solo: !!p.meSolo }; };
const minutos = () => [15, 30, 60].includes(getPrefs().meMin) ? getPrefs().meMin : 30;
const segs = x => (x.st.s ? 1 : 1.6) * (x.tipo === 'tj' ? 30 : x.tipo === 'lista' ? 20 + 13 * x.e.items.length : x.tipo === 'hoja' ? 60 + x.e.ln / 8 : x.tipo === 'tabla' ? 20 + 8 * x.e.n : 25 + 6 * huecosDe(x.e, x.st).reduce((s, h) => s + h.length, 0));   // segundos aproximados; lo nuevo cuesta más

/* tablas: dos de serie (contrastadas con la Ley 39/2015) y las que añadas tú. «—» = casilla que no se pregunta */
const TABLAS = [
  { id: 'recursos', ti: 'Los tres recursos administrativos', tema: 'III-3', n: 'lpac', arts: ['121', '122', '123', '124', '125', '126'], x: `| Recurso | Contra qué actos | Quién resuelve | Plazo, acto expreso | Plazo, acto no expreso | Resolver y notificar | Silencio |
|---|---|---|---|---|---|---|
| Alzada | Los que no ponen fin a la vía administrativa | El superior jerárquico | 1 mes | En cualquier momento | 3 meses | Desestimado, salvo doble silencio (art. 24.1) |
| Reposición (potestativo) | Los que ponen fin a la vía administrativa | El mismo órgano que lo dictó | 1 mes | En cualquier momento | 1 mes | Desestimado |
| Extraordinario de revisión | Los firmes en vía administrativa | El órgano que lo dictó | 4 años en la causa a); 3 meses en las demás | — | 3 meses | Desestimado |` },
  { id: 'revision', ti: 'Revisión de oficio, lesividad, revocación y errores', tema: 'III-3', n: 'lpac', arts: ['106', '107', '109'], x: `| Vía | Qué actos | Plazo para actuar | Requisito | Si no se resuelve |
|---|---|---|---|---|
| Revisión de oficio (art. 106) | Nulos del art. 47.1 que pusieron fin a la vía o no se recurrieron en plazo | En cualquier momento | Dictamen favorable del Consejo de Estado u órgano consultivo autonómico | 6 meses: caduca si se inició de oficio; desestimada si fue a solicitud |
| Declaración de lesividad (art. 107) | Favorables y anulables | 4 años desde que se dictó el acto | Audiencia previa a los interesados | 6 meses: caduca |
| Revocación (art. 109.1) | De gravamen o desfavorables | Mientras no pase el plazo de prescripción | No ser dispensa ilegal ni contraria a la igualdad, al interés público o al ordenamiento | — |
| Rectificación (art. 109.2) | Los que tienen errores materiales, de hecho o aritméticos | En cualquier momento | — | — |` }];
function leeTabla(x) {                                              // -> { cab, filas } o null
  const l = String(x || '').split(/\r?\n/).filter(y => y.trim()).map(celdasFila).filter(f => !f.every(c => /^:?-{2,}:?$/.test(c)));
  return l.length > 1 && l[0].length > 1 ? { cab: l[0], filas: l.slice(1) } : null;
}
function getTablas() {
  const raw = memoRaw(), l = TABLAS.concat(Object.entries(vivos(raw)).filter(([k]) => k.startsWith('b:')).map(([k, v]) => ({ ...v, id: k.slice(2), mia: true })));
  return l.map(t => { const d = leeTabla(t.x); return d && { ...t, tipo: 'tabla', d: d, n0: t.n, n: d.filas.reduce((s, f) => s + f.slice(1).filter(c => c && c !== '—').length, 0), key: 'tabla:' + t.id + ':T' }; }).filter(Boolean);
}

/* todos los elementos con su tema */
function reune(objs) {                                              // ejercicios activos y tarjetas de unos objetivos, en orden y sin repetir
  const raw = memoRaw(), tjs = getTarjetas(), vis = new Set(), out = [];
  objs.forEach(o => {
    ejsObj(o).forEach(e => { const st = stEj(raw, e.key); if (vis.has(e.key) || !ejActivo(e, st)) return; vis.add(e.key); out.push({ tipo: e.tipo, key: e.key, e: e, st: st, tema: o.tema || '' }); });
    tjsObj(o, tjs).forEach(k => { if (!vis.has(k.id)) { vis.add(k.id); out.push({ tipo: 'tj', key: k.id, st: k, tema: k.tema || o.tema || '' }); } });
  });
  return out;
}
function todoLoMio() {                                              // lo de tus artículos, las tablas y, detrás, el resto de tarjetas
  const objs = getObjetivos(), l = reune(objs.slice().reverse()), ya = new Set(l.map(x => x.key)), raw = memoRaw(), arts = new Set();
  objs.forEach(o => o.arts.forEach(a => arts.add(o.n + ':' + a)));
  getTablas().forEach(t => { const st = stEj(raw, t.key); if (st.x !== 1 && (t.mia || st.s || (t.arts || []).some(a => arts.has(t.n0 + ':' + a)))) l.push({ tipo: 'tabla', key: t.key, e: t, st: st, tema: t.tema || '' }); });
  getTarjetas().forEach(k => { if (!ya.has(k.id)) l.push({ tipo: 'tj', key: k.id, st: k, suelta: true, tema: k.tema || '' }); });
  l.forEach(x => { if (!_temario.byId[x.tema]) x.tema = 'x'; }); return l;
}
const enAmb = (t, a) => !a || t === a || (/^[IVX]+$/.test(a) && bloqueOf(t) === a);
const URG = { n: 0, d: 1 };
const nuevosHoy = l => l.filter(x => x.st.i === hoyISO()).length;
function armaSesion(lista, min, tope) {                             // primero lo fallado y lo dudoso; un tercio del tiempo queda para lo nuevo · tope: máximo de nuevos
  const c = cfgMe(), l0 = lista.filter(x => !c.no.includes(x.tipo));
  const rep = l0.filter(x => tocaYa(x.st)).sort((a, b) => (URG[a.st.u] === undefined ? 2 : URG[a.st.u]) - (URG[b.st.u] === undefined ? 2 : URG[b.st.u]) || (a.st.s < b.st.s ? -1 : a.st.s > b.st.s ? 1 : 0));
  let nue = l0.filter(x => !x.st.s && !x.suelta).concat(l0.filter(x => !x.st.s && x.suelta)); if (tope !== undefined) nue = nue.slice(0, Math.max(0, tope));
  const lim = min * 60, out = []; let t = 0;
  const coge = (l, h) => { while (l.length && (t + segs(l[0]) <= h || !out.length)) { t += segs(l[0]); out.push(l.shift()); } };
  coge(rep, nue.length ? lim * 2 / 3 : lim); coge(nue, lim); coge(rep, lim);
  if (c.orden === 'mez') return mezcla(out);
  if (c.orden === 'tem') { const o = Object.keys(_temario.byId), p = new Map(lista.map((x, i) => [x.key, i])); out.sort((a, b) => o.indexOf(a.tema) - o.indexOf(b.tema) || p.get(a.key) - p.get(b.key)); }
  return out;
}
const cuenta = l => { const c = { nueva: 0, practicada: 0, recordada: 0, hoy: 0, flo: 0, n: l.length }; l.forEach(x => { c[nivel(x.st)]++; if (tocaYa(x.st)) c.hoy++; if (flojo(x.st)) c.flo++; }); return c; };
function barra(c) {
  const b = el('div', 'me-bar'), pc = v => (c.n ? v / c.n * 100 : 0) + '%'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', c.recordada + ' recordados, ' + c.practicada + ' practicados y ' + c.nueva + ' sin empezar');
  [['r', c.recordada], ['p', c.practicada]].forEach(([k, v]) => { const i = el('i', 'me-b-' + k); i.style.width = pc(v); b.append(i); }); return b;
}
function leyenda(c) { const p = el('p', 'me-ley'); [['r', c.recordada, 'recordados'], ['p', c.practicada, 'practicados'], ['n', c.nueva, 'sin empezar']].forEach(([k, v, x]) => { const s = el('span', 'me-l-' + k); s.append(el('b', '', String(v)), document.createTextNode(' ' + x)); p.append(s); }); return p; }
const nomAmb = a => (!a ? 'todo' : a === 'x' ? 'Sin tema' : /^[IVX]+$/.test(a) ? 'Bloque ' + a : temaLabel(a));
const testsPend = (raw, a) => Object.values(raw).filter(e => e && !e.del && enAmb(e.tema || 'x', a)).length;
const veA = a => { location.hash = !a ? '#hoy' : (/^[IVX]+$/.test(a) ? '#b/' : '#t/') + a; };

function renderHoy() {
  const box = $('me-hoy'), todo = todoLoMio(), l = todo.filter(x => enAmb(x.tema, amb)); box.replaceChildren();
  const esBl = /^[IVX]+$/.test(amb), bl = esBl ? _temario.bloques.find(b => b.id === amb) : null;
  box.append(ruedaFiltro(todo));
  if (amb) {
    const h = el('div', 'me-tit'); h.dataset.b = amb === 'x' ? 'x' : esBl ? amb : bloqueOf(amb);
    h.append(el('span', 'me-tit-c', amb === 'x' ? '' : esBl ? 'Bloque ' + amb : codigoTema(amb)), el('h2', '', amb === 'x' ? 'Sin tema' : esBl ? bl.titulo : _temario.byId[amb].corto)); box.append(h);
  }
  box.append(panelSes(todo, l)); 
  if (amb) box.append(modos(l));
  if (!amb) vistaTodo(box, todo); else if (esBl) vistaBl(box, bl, l); else vistaTema(box, l);
}
function ruedaFiltro(todo) {                                        // bloque y tema: todo lo de debajo se ciñe a lo elegido
  const w = el('div', 'me-fil'), ch = el('div', 'chips'), bq = !amb || amb === 'x' ? amb : amb.split('-')[0], hoy = {}; todo.forEach(x => { if (tocaYa(x.st)) { const b = bloqueOf(x.tema) || 'x'; hoy[b] = (hoy[b] || 0) + 1; } });
  const c = (v, t, n) => { const b = boton('chip' + (bq === v ? ' on' : ''), t, () => veA(v)); if (v && v !== 'x') b.dataset.b = v; b.setAttribute('aria-pressed', String(bq === v)); if (n) { b.append(el('span', 'n', String(n))); b.title = plural(n, 'repaso hoy', 'repasos hoy'); } ch.append(b); };
  c('', 'Todo', 0); _temario.bloques.forEach(b => c(b.id, 'Bloque ' + b.id, hoy[b.id])); if (todo.some(x => x.tema === 'x')) c('x', 'Sin tema', hoy.x); w.append(ch);
  const b = _temario.bloques.find(y => y.id === bq);
  if (b) { const s = el('select'); s.setAttribute('aria-label', 'Tema del bloque ' + b.id); s.append(new Option('Todo el bloque ' + b.id, b.id)); temasConGeneral(b).forEach(t => s.append(new Option(codigoTema(t.id) + ': ' + t.corto, t.id))); s.value = amb; s.addEventListener('change', () => veA(s.value)); w.append(s); }
  return w;
}
function panelSes(todo, l) {
  const cf = cfgMe(), c = cuenta(l), quedan = cf.nuevos < 0 ? undefined : Math.max(0, cf.nuevos - nuevosHoy(todo)), s1 = armaSesion(l, minutos(), quedan), nNue = s1.filter(x => !x.st.s).length;
  const p = el('section', 'me-ses0'), a = el('div', 'me-ses-a'), cab = el('div', 'tj-cab'), min = el('div', 'chips me-min');
  cab.append(el('h2', 'tj-t', amb ? 'Sesión de ' + (amb === 'x' ? 'lo que no tiene tema' : /-/.test(amb) ? 'este tema' : 'este bloque') : 'Sesión de hoy'));
  [15, 30, 60].forEach(m => { const b = boton('chip' + (m === minutos() ? ' on' : ''), m + ' min', () => { setPref('meMin', m); renderHoy(); }); b.setAttribute('aria-pressed', String(m === minutos())); min.append(b); });
  const cfg = boton('mini me-cfg', '', () => { $('c-form').classList.contains('hide') ? abreCfg() : cierraCfg(); }); cfg.insertAdjacentHTML('beforeend', svg('ajustes')); cfg.append(el('span', '', 'Configurar')); cfg.setAttribute('aria-expanded', String(!$('c-form').classList.contains('hide'))); min.append(cfg); cab.append(min); a.append(cab);
  const g = el('div', 'me-num'), num = (n, t, cls) => { const d = el('div', cls); d.append(el('b', '', String(n)), el('span', '', t)); g.append(d); };
  num(c.hoy, 'para repasar hoy', c.hoy ? 'on' : ''); num(c.flo, 'por reforzar', c.flo ? 'ko' : ''); num(c.recordada, 'recordados', ''); num(c.nueva, 'sin empezar', ''); a.append(g);
  const ac = el('div', 'tj-fila');
  if (s1.length) ac.append(boton('btn', 'Empezar (' + s1.length + ')', () => empiezaSes(s1, amb ? nomAmb(amb) : 'Sesión de hoy')));
  const flo = l.filter(x => flojo(x.st)); if (flo.length) ac.append(boton('btn ghost', 'Reforzar (' + flo.length + ')', () => empiezaSes(mezcla(flo), 'Refuerzo')));
  if (/-/.test(amb)) ac.append(boton('btn ghost', 'Añadir artículos', () => abreObj(null, { tema: amb }))); else if (!amb) ac.append(boton('btn ghost', 'Añadir artículos', () => abreObj(null)));
  a.append(ac, el('p', 'fine me-nota1', s1.length ? (s1.length - nNue ? plural(s1.length - nNue, 'repaso', 'repasos') : 'Sin repasos') + ' y ' + plural(nNue, 'nuevo', 'nuevos') + '.' + (cf.nuevos >= 0 ? ' Hoy llevas ' + nuevosHoy(todo) + ' de ' + cf.nuevos + ' nuevos.' : '') : !l.length ? 'Aquí todavía no hay nada. Añade artículos o tarjetas.' : quedan === 0 && c.nueva ? 'Hoy ya has empezado ' + cf.nuevos + ' nuevos. Puedes subir el límite en «Configurar».' : 'Hoy no toca nada más aquí.'));
  p.append(a);
  const d = el('div', 'me-dias'), hoy = new Date(), cu = []; for (let i = 0; i < 7; i++) { const f = new Date(hoy); f.setDate(f.getDate() + i); const k = hoyISO(f); cu.push([i ? f.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '') : 'hoy', l.filter(x => x.st.s && (i ? x.st.s === k : x.st.s <= k)).length]); }
  const mx = Math.max(1, ...cu.map(x => x[1])), gd = el('div', 'me-dg7'); cu.forEach(([t, n]) => { const x = el('div'), b = el('i'); b.style.height = Math.round(n / mx * 100) + '%'; const m = el('span', 'me-col'); m.append(b); x.append(el('b', '', n ? String(n) : ''), m, el('span', '', t)); gd.append(x); });
  d.append(el('h3', '', 'Repasos de los próximos días'), gd); p.append(d); return p;
}
function modos(l) {                                                 // practicar solo un tipo de ejercicio de este bloque o tema, sin límite de nuevos
  const w = el('div', 'me-modos'), objs = getObjetivos().filter(o => enAmb(o.tema || 'x', amb)), raw = memoRaw(), hojas = [], ya = new Set();
  objs.forEach(o => ejsObj(o).forEach(e => { if (e.tipo === 'hoja' && !ya.has(e.key)) { ya.add(e.key); hojas.push({ tipo: 'hoja', key: e.key, e: e, st: stEj(raw, e.key), tema: o.tema }); } }));
  const tab = getTablas().filter(t => enAmb(t.tema || 'x', amb)).map(t => ({ tipo: 'tabla', key: t.key, e: t, st: stEj(raw, t.key), tema: t.tema }));
  TIPOS_ME.forEach(([k, t, d]) => {
    const x = k === 'hoja' ? hojas : k === 'tabla' ? tab : l.filter(y => y.tipo === k), b = boton('me-modo', '', () => { const s = armaLibre(x); empiezaSes(s, t); }); b.disabled = !x.length;
    b.append(el('b', '', t), el('span', 'me-modo-n', String(x.length)), el('span', 'fine', x.length ? d : k === 'tj' ? 'Aún no tienes' : k === 'tabla' ? 'Añade una más abajo' : 'Añade artículos para tenerlo')); w.append(b);
  });
  const ne = testsPend(getErr(), amb), a = el('a', 'me-modo' + (ne ? '' : ' off')); a.append(el('b', '', 'Fallos de tests'), el('span', 'me-modo-n', String(ne)), el('span', 'fine', ne ? 'Repite las preguntas falladas' : 'Nada pendiente'));
  if (ne && amb !== 'x') a.href = 'test.html?t=errores&' + (/-/.test(amb) ? 'tema=' : 'bloque=') + encodeURIComponent(amb); w.append(a); return w;
}
function armaLibre(l) { const p = l.filter(x => tocaYa(x.st) || !x.st.s), b = p.length ? p : mezcla(l), lim = minutos() * 60, out = []; let t = 0; for (const x of b) { t += segs(x); if (t > lim && out.length) break; out.push(x); } return out; }
function filaTema(t, l) {                                           // un tema dentro de la lista de un bloque
  const c = cuenta(l), f = el('a', 'me-tema'), tx = el('div', 'me-tema-t'), objs = getObjetivos().filter(o => (o.tema || 'x') === t); f.href = '#t/' + t; f.dataset.b = bloqueOf(t) || 'x';
  tx.append(el('span', 'me-cod', t === 'x' ? '—' : codigoTema(t)), el('h3', '', t === 'x' ? 'Sin tema' : _temario.byId[t].corto));
  const q = objs.map(o => o.ti || zDe(o.n).corto + ', ' + resumeArts(o).replace('A', 'a')), nt = l.filter(x => x.tipo === 'tj').length;
  tx.append(el('p', 'fine', q.concat(nt ? [plural(nt, 'tarjeta', 'tarjetas')] : []).join('. ') || 'Todavía sin nada que memorizar')); f.append(tx);
  if (l.length) { const d = el('div', 'me-tema-d'); d.append(el('span', c.hoy ? 'me-hoyn' : 'fine', c.hoy ? c.hoy + ' hoy' : 'Al día'), barra(c)); f.append(d); } else f.append(el('span', 'fine', 'Empezar')); return f;
}
const titSec = (t, ...b) => { const c = el('div', 'tj-listacab'); c.append(el('h2', 'tj-t', t)); if (b.length) { const d = el('div', 'tj-fila'); d.append(...b); c.append(d); } return c; };
function vistaTodo(box, todo) {
  const objs = getObjetivos(), act = {}; todo.forEach(x => { (act[x.tema] = act[x.tema] || []).push(x); });
  const orden = Object.keys(_temario.byId), m = Object.keys(act).filter(t => objs.some(o => (o.tema || 'x') === t) || act[t].some(x => x.st.s)).sort((a, b) => cuenta(act[b]).hoy - cuenta(act[a]).hoy || orden.indexOf(a) - orden.indexOf(b));
  if (m.length) { box.append(titSec('En marcha')); const w = el('div', 'me-temas'); m.slice(0, 6).forEach(t => w.append(filaTema(t, act[t]))); box.append(w); }
  box.append(titSec('Por bloques')); const g = el('div', 'bib-grid');
  _temario.bloques.forEach(b => {
    const l = todo.filter(x => bloqueOf(x.tema) === b.id), c = cuenta(l), a = el('a', 'bib-bloque me-bl'); a.href = '#b/' + b.id; a.dataset.b = b.id;
    a.append(el('span', 'rn', b.id), el('h3', '', b.titulo), barra(c), el('p', 'fine', l.length ? c.recordada + ' de ' + l.length + ' recordados' + (c.hoy ? '. Hoy tocan ' + c.hoy + '.' : '.') : 'Sin nada que memorizar todavía.'), el('span', 'bib-flecha')); g.append(a);
  });
  box.append(g);
}
function vistaBl(box, b, l) { box.append(titSec('Temas del bloque')); const w = el('div', 'me-temas'); temasConGeneral(b).forEach(t => { const x = l.filter(y => y.tema === t.id); if (/-0$/.test(t.id) && !x.length) return; w.append(filaTema(t.id, x)); }); box.append(w); }
function vistaTema(box, l) {
  const objs = getObjetivos().filter(o => (_temario.byId[o.tema] ? o.tema : 'x') === amb), tj = l.filter(x => x.tipo === 'tj');
  if (objs.length) { box.append(titSec('Artículos que tienes que saberte', boton('btn small', 'Añadir artículos', () => abreObj(null, { tema: amb })))); objs.slice().reverse().forEach(o => box.append(tarjetaObj(o))); }
  const tb = getTablas().filter(t => (_temario.byId[t.tema] ? t.tema : 'x') === amb); box.append(titSec('Tablas comparativas', boton('btn small ghost', 'Nueva tabla', () => abreTabla(null))));
  if (!tb.length) box.append(el('p', 'fine', 'Para plazos, órganos o conceptos que confundes. Pega una tabla de Excel, Word o ChatGPT y la web tapa las casillas.'));
  tb.forEach(t => { const st = stEj(memoRaw(), t.key), f = el('div', 'me-fila'), nv = NIV[nivel(st)]; f.append(el('b', '', t.ti), el('span', 'fc-st fc-st-' + nv[1], nv[0]), boton('btn small', 'Practicar', () => empiezaSes([{ tipo: 'tabla', key: t.key, e: t }], t.ti))); if (t.mia) f.append(boton('mini', 'Editar', () => abreTabla(t))); box.append(f); });
  const verT = boton('btn small ghost', 'Ver y editar', () => { irA('tarjetas'); setTimeout(() => { $('t-filtro').value = amb === 'x' ? 'General' : amb; renderTarjetas(); }, 60); });
  box.append(titSec('Tarjetas', ...(tj.length ? [verT] : []), boton('btn small ghost', 'Importar', () => { irA('tarjetas'); setTimeout(() => { abreImp(); if (amb !== 'x') $('i-tema').value = amb; }, 60); })));
  if (!tj.length) box.append(el('p', 'fine', 'No hay tarjetas de este tema. Importa las de NotebookLM o crea las tuyas.'));
  const g = {}; tj.forEach(x => { const e = x.st.et || 'Sin etiqueta'; (g[e] = g[e] || []).push(x); });
  Object.keys(g).sort((a, b) => a.localeCompare(b, 'es')).forEach(e => { const c = cuenta(g[e]), f = el('div', 'me-fila'); f.append(el('b', '', e), el('span', 'fine', plural(c.n, 'tarjeta', 'tarjetas') + (c.hoy ? ', ' + c.hoy + ' hoy' : '')), barra(c), boton('btn small', 'Practicar', () => empiezaSes(armaLibre(g[e]), e))); box.append(f); });
  const sg = el('div'); box.append(sg); if (amb !== 'x') sugiere(sg, amb, !objs.length);
}
/* partes de las leyes de este tema que aún no has añadido, sacadas de su estructura */
const NORMAS_TEMA = {}; NORMAS.filter(z => ART_TXT.has(z.n)).forEach(z => { (NORMAS_TEMA[z.bloque] = NORMAS_TEMA[z.bloque] || []).push(z.n); });
const sugAb = new Set();
async function sugiere(box, tema, vacio) {
  const ns = NORMAS_TEMA[bloqueOf(tema)] || [], extra = tema === 'I-8' ? ['lrjsp'] : [], out = [];
  for (const n of ns.concat(extra)) { try { const e = await cargaEstr(n); await cargaNorma(n); const ts = e.titulos.filter(t => temaDeArt(n, t.desde) === tema); if (ts.length) out.push([n, ts]); } catch (e) { /* sin conexión */ } }
  if (!box.isConnected || amb !== tema || !out.length) return;
  const mis = {}; getObjetivos().forEach(o => o.arts.forEach(a => { mis[o.n + ':' + a] = 1; }));
  box.append(titSec('Leyes de este tema')); box.append(el('p', 'fine me-sg', 'Añade solo lo que tengas que saberte. La web saca de cada parte las listas y los plazos.'));
  out.forEach(([n, ts]) => {
    const d = el('details', 'me-ley1'), s = el('summary', '', zDe(n).corto); d.open = sugAb.has(n) || (vacio && out[0][0] === n); d.addEventListener('toggle', () => { if (d.open) sugAb.add(n); else sugAb.delete(n); }); d.append(s);
    ts.forEach(t => {
      if (t.grupos && t.grupos.length) d.append(el('p', 'me-ley-t', t.titulo));
      (t.grupos && t.grupos.length ? t.grupos : [t]).forEach(g => {
        const arts = leeArts(g.desde === g.hasta ? String(g.desde) : g.desde + ' a ' + g.hasta, Object.keys(ARTS[n])).arts, es = ejsObj({ n: n, arts: arts }).filter(e => e.auto), li = es.filter(e => e.tipo === 'lista').length, ya = arts.length && arts.every(a => mis[n + ':' + a]), f = el('div', 'me-fila');
        f.append(el('b', '', g.titulo), el('span', 'fine', (arts.length === 1 ? 'Art. ' + arts[0] : 'Arts. ' + g.desde + ' a ' + g.hasta) + '. ' + (es.length ? [li ? plural(li, 'lista', 'listas') : '', es.length - li ? plural(es.length - li, 'texto con plazos', 'textos con plazos') : ''].filter(Boolean).join(' y ') : 'Sin listas ni plazos')));
        if (ya) f.append(el('span', 'fc-st fc-st-dominada', 'Añadido')); else f.append(boton('mini', 'Elegir artículos', () => abreObj(null, { n: n, arts: arts, tema: tema })), boton('mini azul', 'Añadir', () => { setObjetivo(null, { n: n, arts: arts, ti: g.titulo.replace(/^(?:T[íi]tulo|Cap[íi]tulo)\s+\S+?\.\s+/, ''), pac: '', tema: tema }); renderHoy(); }));
        d.append(f);
      });
    });
    box.append(d);
  });
}
const abiertos = new Set();
function tarjetaObj(o) {
  const c = el('article', 'me-obj'), l = reune([o]), cu = cuenta(l), z = zDe(o.n), t = el('div', 'me-ot'), nEj = l.filter(x => x.tipo !== 'tj').length, nTj = l.length - nEj;
  c.dataset.b = bloqueOf(o.tema) || z.bloque; t.append(el('h3', '', o.ti || resumeArts(o)), el('p', 'fine', [z.corto, o.ti ? resumeArts(o).replace('A', 'a') : '', o.pac || ''].filter(Boolean).join(', '))); c.append(t);
  if (sinNorma.has(o.n)) { c.append(el('p', 'fine', 'No he podido cargar el texto de esta norma. Conéctate y recarga la página.')); return c; }
  c.append(barra(cu), leyenda(cu)); const ac = el('div', 'tj-fila');
  if (l.length) ac.append(boton('btn small', 'Practicar', () => empiezaSes(armaLibre(l), o.ti || resumeArts(o))));
  const det = el('div', 'me-det hide'), bd = boton('btn small ghost', '', () => { if (abiertos.has(o.id)) abiertos.delete(o.id); else abiertos.add(o.id); ver(); });
  const ver = () => { const on = abiertos.has(o.id); bd.textContent = on ? 'Ocultar ejercicios' : 'Ver ejercicios (' + nEj + ')'; bd.setAttribute('aria-expanded', String(on)); det.classList.toggle('hide', !on); if (on) pintaDet(det, o); };
  ac.append(bd, boton('mini', 'Editar', () => abreObj(o)));
  let tB = 0; const bB = boton('mini err', 'Quitar', () => { if (!tB) { bB.textContent = '¿Seguro? Pulsa otra vez'; tB = setTimeout(() => { tB = 0; bB.textContent = 'Quitar'; }, 3500); return; } clearTimeout(tB); delObjetivo(o.id); renderHoy(); });
  ac.append(bB); c.append(ac); if (nTj) c.append(el('p', 'fine me-tj', 'Incluye ' + plural(nTj, 'tarjeta tuya que cita', 'tarjetas tuyas que citan') + ' estos artículos.')); c.append(det); ver(); return c;
}
const nombreEj = e => (e.tipo === 'hoja' ? 'Hoja en blanco: el artículo entero' : e.tipo === 'lista' ? 'Lista de ' + e.items.length : 'Texto con huecos') + (e.ap ? ', apartado ' + e.ap : '');
const NIV = { nueva: ['Sin empezar', 'nueva'], practicada: ['Practicado', 'aprendiendo'], recordada: ['Recordado', 'dominada'] };
function pintaDet(det, o) {
  det.replaceChildren(el('p', 'fine', 'Lo marcado entra en tus sesiones. Lo demás está disponible: márcalo si te interesa.'));
  const raw = memoRaw();
  o.arts.forEach(a => {
    const es = ejsArt(o.n, a); if (!es.length) return; const g = el('div', 'me-dg'), h = el('h4', '');
    h.append(document.createTextNode('Artículo ' + a + (ARTS[o.n][a].t ? '. ' + ARTS[o.n][a].t : ''))); g.append(h);
    es.forEach(e => {
      const st = stEj(raw, e.key), f = el('div', 'me-df'), l = el('label'), x = el('input'), nv = NIV[nivel(st)]; x.type = 'checkbox'; x.checked = ejActivo(e, st);
      x.addEventListener('change', () => { guardaMemo('e:' + e.key, { x: x.checked ? 0 : 1 }); if (x.checked && e.tipo === 'huecos' && !huecosDe(e, stEj(memoRaw(), e.key)).some(q => q.length)) { abreAjuste(e, ok => { if (!ok) guardaMemo('e:' + e.key, { x: 1 }); renderHoy(); }); return; } renderHoy(); });
      l.append(x, el('span', '', nombreEj(e))); f.append(l);
      if (x.checked) f.append(el('span', 'fc-st fc-st-' + nv[1], nv[0]));
      if (st.fl) f.append(el('span', 'fine', 'Te faltó: ' + st.fl.split('').join(', ')));
      if (e.tipo !== 'huecos' || huecosDe(e, st).some(q => q.length)) f.append(boton('mini', 'Practicar', () => empiezaSes([{ tipo: e.tipo, key: e.key, e: e }], 'Artículo ' + a)));
      if (e.tipo === 'huecos') f.append(boton('mini', 'Elegir huecos', () => abreAjuste(e, () => renderHoy())));
      g.append(f);
    });
    det.append(g);
  });
}

/* ---------- configurar ---------- */
function abreCfg() {
  const c = cfgMe(), p = getPrefs(); cierraObj(); cierraTabla(); $('c-nue').value = String(c.nuevos); $('c-rit').value = p.meRit || 'normal'; $('c-ord').value = c.orden; $('c-esc').value = c.esc ? '1' : '0'; $('c-solo').checked = !c.solo;
  const w = $('c-tip'); w.replaceChildren(); TIPOS_ME.forEach(([k, t]) => { const l = el('label', 'fc-op'), x = el('input'); x.type = 'checkbox'; x.checked = !c.no.includes(k); x.addEventListener('change', () => { const no = new Set(cfgMe().no); if (x.checked) no.delete(k); else no.add(k); setPref('meNo', Array.from(no)); renderHoy(); }); l.append(x, document.createTextNode(t)); w.append(l); });
  const s = $('c-que'); s.replaceChildren(new Option('Elige qué', '')); _temario.bloques.forEach(b => { s.append(new Option('Todo el bloque ' + b.id, b.id)); temasConGeneral(b).forEach(t => s.append(new Option('\u2003' + codigoTema(t.id) + ': ' + t.corto, t.id))); }); s.value = amb && amb !== 'x' ? amb : ''; $('c-rei').textContent = 'Reiniciar'; $('c-msg').textContent = '';
  $('c-form').classList.remove('hide'); $('c-form').scrollIntoView({ block: 'start' }); renderHoy(); $('c-nue').focus();
}
function cierraCfg() { $('c-form').classList.add('hide'); if (!ses) renderHoy(); }
[['c-nue', 'meNue', v => +v], ['c-rit', 'meRit', v => v], ['c-ord', 'meOrd', v => v], ['c-esc', 'meEsc', v => v === '1']].forEach(([i, k, f]) => $(i).addEventListener('change', () => { setPref(k, f($(i).value)); renderHoy(); }));
$('c-solo').addEventListener('change', () => { setPref('meSolo', !$('c-solo').checked); renderHoy(); });
$('c-cerrar').addEventListener('click', cierraCfg); $('c-form').addEventListener('submit', e => e.preventDefault()); $('c-copia').addEventListener('click', () => exportProgress());
let tRei = 0; $('c-que').addEventListener('change', () => { clearTimeout(tRei); tRei = 0; $('c-rei').textContent = 'Reiniciar'; });
$('c-rei').addEventListener('click', () => {                        // borra solo el progreso; artículos, tarjetas y huecos propios se quedan
  const a = $('c-que').value, l = a ? todoLoMio().filter(x => enAmb(x.tema, a) && x.st.s) : []; if (!l.length) { $('c-msg').textContent = a ? 'Ahí no hay progreso que reiniciar.' : 'Elige un bloque o un tema.'; return; }
  if (!tRei) { $('c-rei').textContent = '¿Seguro? Se pierde el progreso de ' + l.length; tRei = setTimeout(() => { tRei = 0; $('c-rei').textContent = 'Reiniciar'; }, 5000); return; }
  clearTimeout(tRei); tRei = 0; $('c-rei').textContent = 'Reiniciar'; const tj = tarjetasRaw(), me = memoRaw(), t = nowT();
  l.forEach(x => { const r = x.tipo === 'tj' ? tj : me, k = x.tipo === 'tj' ? x.key : 'e:' + x.key; if (r[k]) r[k] = { ...r[k], c: 0, s: '', u: '', i: '', d: 0, fl: '', t: t }; }); jset(localStorage, LS.tarjetas, tj); jset(localStorage, LS.memo, me); scheduleSync(); $('c-msg').textContent = 'Reiniciado: ' + plural(l.length, 'elemento', 'elementos') + '.'; renderHoy();
});

/* ---------- tablas propias ---------- */
let tabEdit = null;
function abreTabla(t) { cierraObj(); tabEdit = t ? t.id : null; $('b-form-t').textContent = t ? 'Editar tabla' : 'Nueva tabla'; $('b-ti').value = t ? t.ti : ''; $('b-x').value = t ? t.x : ''; $('b-tema').value = t ? t.tema || '' : amb && amb !== 'x' && /-/.test(amb) ? amb : ''; $('b-msg').textContent = ''; $('b-del').classList.toggle('hide', !t); $('b-form').classList.remove('hide'); $('b-form').scrollIntoView({ block: 'start' }); $('b-ti').focus(); prevTabla(); }
function cierraTabla() { tabEdit = null; $('b-form').classList.add('hide'); }
function prevTabla() { const d = leeTabla($('b-x').value); $('b-prev').replaceChildren(); if (d) $('b-prev').append(mdHtml('| ' + [d.cab, d.cab.map(() => '---')].concat(d.filas).map(f => f.map(c => c.replace(/\|/g, '/')).join(' | ')).join(' |\n| ') + ' |', true)); }
$('b-x').addEventListener('input', prevTabla); $('b-cancel').addEventListener('click', cierraTabla);
$('b-del').addEventListener('click', () => { const raw = memoRaw(); raw['b:' + tabEdit] = { del: true, t: nowT() }; raw['e:tabla:' + tabEdit + ':T'] = { del: true, t: nowT() }; jset(localStorage, LS.memo, raw); scheduleSync(); cierraTabla(); renderHoy(); });
$('b-form').addEventListener('submit', e => {
  e.preventDefault(); const ti = $('b-ti').value.trim(); if (!ti || !leeTabla($('b-x').value)) { $('b-msg').textContent = ti ? 'Necesito una fila de títulos y al menos otra fila, con dos columnas o más.' : 'Ponle un nombre a la tabla.'; return; }
  guardaMemo('b:' + (tabEdit || nowT().toString(36)), { ti: ti, x: $('b-x').value.trim(), tema: $('b-tema').value }); cierraTabla(); renderHoy();
});

/* ---------- añadir o editar un objetivo ---------- */
let objTemaTocado = false;
async function abreObj(o, pre) {
  $('c-form').classList.add('hide'); cierraTabla(); objEdit = o ? o.id : null; const d = o || pre || {}; objTemaTocado = !!d.tema;
  $('o-form-t').textContent = o ? 'Editar artículos' : 'Añadir artículos';
  $('o-n').value = d.n || (d.tema && (NORMAS_TEMA[bloqueOf(d.tema)] || [])[0]) || getPrefs().meN || 'lpac'; $('o-arts').value = d.arts ? resumeArts(d).replace(/^Arts?\. /, '') : ''; $('o-ti').value = d.ti || ''; $('o-pac').value = d.pac || ''; $('o-tema').value = d.tema && _temario.byId[d.tema] ? d.tema : ''; $('o-msg').textContent = '';
  $('o-form').classList.remove('hide'); $('o-form').scrollIntoView({ block: 'start' }); await normaObj(); $('o-arts').focus();
}
function cierraObj() { objEdit = null; $('o-form').classList.add('hide'); }
async function normaObj() {                                         // carga la norma elegida y rellena el desplegable de títulos y capítulos
  const n = $('o-n').value, s = $('o-cap'); $('o-msg').textContent = '';
  try { await cargaNorma(n); await cargaEstr(n); } catch (e) { $('o-msg').textContent = 'No he podido cargar esta norma. Comprueba la conexión.'; return; }
  if ($('o-n').value !== n) return;
  s.replaceChildren(new Option('O elige un título o capítulo', ''));
  const op = (x, niv) => s.append(new Option('\u2003'.repeat(niv) + x.titulo + ' (' + (x.desde === x.hasta ? x.desde : x.desde + ' a ' + x.hasta) + ')', x.desde === x.hasta ? x.desde : x.desde + ' a ' + x.hasta));
  ESTR[n].titulos.forEach(t => { op(t, 0); (t.grupos || []).forEach(g => { op(g, 1); (g.tramos || []).forEach(q => op(q, 2)); }); });
  previoObj();
}
function previoObj() {
  const n = $('o-n').value, p = $('o-prev'); if (!ARTS[n]) return null;
  const l = leeArts($('o-arts').value, Object.keys(ARTS[n])); p.textContent = '';
  if (l.arts.length) {
    const es = ejsObj({ n: n, arts: l.arts }).filter(e => e.auto), li = es.filter(e => e.tipo === 'lista').length, tj = tjsObj({ n: n, arts: l.arts }, getTarjetas()).length;
    p.textContent = plural(l.arts.length, 'artículo', 'artículos') + ': ' + plural(li, 'lista', 'listas') + ', ' + plural(es.length - li, 'texto con huecos', 'textos con huecos') + ' y ' + plural(tj, 'tarjeta tuya', 'tarjetas tuyas') + '.' + (l.arts.length > 30 ? ' Son muchos para un solo objetivo: mejor por capítulos.' : '');
    if (!objTemaTocado) { const t = temaDeArt(n, l.arts[0]); $('o-tema').value = _temario.byId[t] ? t : ''; }
  }
  return l;
}
$('o-n').addEventListener('change', () => { $('o-arts').value = ''; normaObj(); });
$('o-cap').addEventListener('change', () => { if ($('o-cap').value) { $('o-arts').value = $('o-cap').value; previoObj(); } });
$('o-arts').addEventListener('input', () => { $('o-msg').textContent = ''; $('o-cap').value = ''; previoObj(); }); $('o-tema').addEventListener('change', () => { objTemaTocado = true; });
$('o-cancel').addEventListener('click', cierraObj);
$('o-form').addEventListener('submit', e => {
  e.preventDefault(); const l = previoObj(); if (!l) return;
  if (l.mal.length || !l.arts.length) { $('o-msg').textContent = l.mal.length ? 'No encuentro en esta norma: ' + l.mal.join(', ') + '.' : 'Escribe al menos un artículo, por ejemplo: 114, 121 a 126.'; $('o-arts').focus(); return; }
  setPref('meN', $('o-n').value); setObjetivo(objEdit, { n: $('o-n').value, arts: l.arts, ti: $('o-ti').value.trim(), pac: $('o-pac').value.trim(), tema: $('o-tema').value }); const te = $('o-tema').value; cierraObj(); if (te && te !== amb) veA(te); else { renderHoy(); window.scrollTo(0, 0); }
});

/* tabla: se ven los títulos y la primera columna; el resto se descubre de una en una */
function sesTabla(c, pie, x) {
  const t = x.e, cab = el('div', 'me-cab'), w = el('div', 'me-tabw'), tb = el('table', 'me-tab'), bs = []; c.dataset.b = bloqueOf(t.tema) || 'x'; cab.append(el('span', '', t.n0 ? zDe(t.n0).corto : 'Tabla tuya'), el('span', 'me-tipo', 'Tabla')); c.append(cab, el('div', 'me-q', t.ti));
  const tr = el('tr'); t.d.cab.forEach(h => tr.append(el('th', '', h))); const th = el('thead'); th.append(tr); tb.append(th); const bo = el('tbody'); let hecho = false;
  const fin = () => { if (hecho || bs.some(b => !b.classList.contains('on'))) return; hecho = true; pie.replaceChildren(notas(x)); };
  t.d.filas.forEach(f => { const r = el('tr'); t.d.cab.forEach((h, i) => { const v = f[i] || '', d = el(i ? 'td' : 'th'); d.dataset.h = h; if (!i || !v || v === '—') d.append(document.createTextNode(v)); else { const b = boton('me-h', '?', () => { b.textContent = v; b.classList.add('on'); b.removeAttribute('aria-label'); fin(); }); b.setAttribute('aria-label', f[0] + ', ' + h + ': descubrir'); bs.push(b); d.append(b); } r.append(d); }); bo.append(r); });
  tb.append(bo); w.append(tb); c.append(w); pie.append(boton('btn me-ver', 'Descubrir todo', () => bs.forEach(b => { if (!b.classList.contains('on')) b.click(); })));
}
/* hoja en blanco: escribes el artículo entero y se compara con el BOE, señalando los datos clave que has puesto y los que no */
function sesHoja(c, pie, x) {
  const e = x.e, z = zDe(e.n), ta = el('textarea', 'me-ta'), t = ARTS[e.n][e.art].t; c.dataset.b = z.bloque; c.append(cabEj(x, 'Hoja en blanco'), el('div', 'me-q', 'Artículo ' + e.art + (t ? '. ' + t : ''))); ta.rows = 10; ta.placeholder = 'Escribe todo lo que recuerdes, con tus palabras. No hace falta que sea literal.'; ta.setAttribute('aria-label', 'Escribe el artículo de memoria'); c.append(ta);
  const er = el('p', 'bib-msg'); er.setAttribute('role', 'alert'); c.append(er); ta.addEventListener('input', () => { er.textContent = ''; });
  const ver = nada => {
    const suyo = ta.value.trim(); if (!suyo && !nada) { er.textContent = 'Escribe algo o pulsa «No me acuerdo».'; ta.focus(); return; } ta.remove(); er.remove(); pie.replaceChildren();
    const pl = plazosDe(suyo), nb = normaBusca(suyo), v = el('div', 'me-comp'), a = el('div', 'me-mia'), b = el('div', 'me-ofi'); let n = 0, ok = 0; a.append(el('b', '', 'Lo que has escrito'), el('p', '', suyo || 'Nada')); b.append(el('b', '', 'Texto del BOE'));
    e.ps.forEach(p => { const q = el('p', 'me-txt'); let pos = 0; huecosAuto(p.t).forEach(h => { const s = p.t.slice(h[0], h[1]), pz = Object.keys(plazosDe(s))[0], si = pz ? !!pl[pz] : nb.includes(normaBusca(s).slice(0, Math.max(5, s.length - 2))); n++; if (si) ok++; q.append(document.createTextNode(p.t.slice(pos, h[0])), el('mark', si ? 'me-m-si' : 'me-m-no', s)); pos = h[1]; }); q.append(document.createTextNode(p.t.slice(pos))); b.append(q); });
    c.append(el('p', 'me-cu', n ? 'Datos clave: ' + ok + ' de ' + n + '.' : 'Compara los dos textos.'), v); v.append(a, b); if (n) v.before(el('p', 'fine', 'En verde, los que has puesto. En rojo, los que faltan o has escrito de otra forma.')); pie.append(notas(x, n ? (ok === n ? 's' : ok >= n * .6 ? 'd' : 'n') : ''));
  };
  pie.append(boton('btn me-ver', 'Comparar con el BOE', () => ver(false)), boton('btn ghost', 'No me acuerdo', () => ver(true)));
}
/* huecos escribiendo: vale la cifra o la palabra («3 meses» o «tres meses») */
function igualHueco(a, b) { const p = Object.keys(plazosDe(a))[0], q = Object.keys(plazosDe(b))[0]; return q ? p === q && /natural/i.test(a) === /natural/i.test(b) : plano(a) === plano(b); }
/* ---------- la sesión ---------- */
function empiezaSes(lista, nom) { if (!lista.length) return; cierraObj(); cierraTabla(); $('c-form').classList.add('hide'); ses = { cola: lista.map(x => ({ tipo: x.tipo, key: x.key, e: x.e })), i: 0, res: {}, vez: {}, nom: nom }; $('me-hoy').classList.add('hide'); $('me-ses').classList.remove('hide'); document.body.classList.add('me-en'); pintaSes(); }
function cierraSes() { ses = null; $('me-ses').classList.add('hide'); $('me-ses').replaceChildren(); $('me-hoy').classList.remove('hide'); document.body.classList.remove('me-en'); renderHoy(); window.scrollTo(0, 0); }
const estadoDe = x => (x.tipo === 'tj' ? getTarjetas().find(k => k.id === x.key) : stEj(memoRaw(), x.key));
const cuando = s => { const d = Math.round((new Date(s + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'mañana' : 'en ' + d + ' días'; };
const NOTAS = [['n', 'No lo sé', 'me-no'], ['d', 'Con dudas', 'me-du'], ['s', 'Lo sé', 'me-si']];
function notas(x, sug) {                                            // las tres respuestas, con cuándo volverá según cada una
  const st = estadoDe(x) || {}, w = el('div', 'me-notas'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', '¿Lo sabías?');
  NOTAS.forEach(([v, t, c], i) => { const b = boton('me-nota ' + c + (sug === v ? ' sug' : ''), '', () => puntua(v)); b.dataset.v = v; b.append(el('b', '', t), el('span', '', v === 'n' ? 'al final de la sesión' : cuando(pasaCaja(st, v).s))); b.title = 'Tecla ' + (i + 1); w.append(b); });
  return w;
}
function puntua(v) {
  const x = ses.cola[ses.i]; if (x.tipo === 'tj') repasaTarjeta(x.key, v); else guardaMemo('e:' + x.key, pasaCaja(stEj(memoRaw(), x.key), v));
  if (!ses.res[x.key]) ses.res[x.key] = v;                          // el resumen cuenta la primera respuesta, no la que das tras repetirlo
  if (v === 'n') { ses.vez[x.key] = (ses.vez[x.key] || 0) + 1; if (ses.vez[x.key] <= 3) ses.cola.push(x); }
  ses.i++; pintaSes();
}
function pintaSes() {
  const m = $('me-ses'); m.replaceChildren(); if (!ses) return; if (ses.i >= ses.cola.length) return finSes(m);
  const x = ses.cola[ses.i], st = estadoDe(x); if (x) document.body.classList.toggle('me-ancho', x.tipo === 'tabla' || x.tipo === 'hoja'); if (!st) { ses.cola.splice(ses.i, 1); return pintaSes(); }
  const top = el('div', 'fc-top'), barra = el('div', 'fc-barra'), bi = el('i'); bi.style.width = Math.round(ses.i / ses.cola.length * 100) + '%'; barra.append(bi);
  top.append(boton('btn small ghost', 'Salir', cierraSes), el('span', 'fc-pos', (ses.i + 1) + ' / ' + ses.cola.length), el('span', 'fc-tema', ses.nom), boton('mini', 'Saltar', () => { ses.i++; pintaSes(); }));
  const c = el('section', 'me-ej'), pie = el('div', 'me-pie'); c.tabIndex = -1; m.append(top, barra, c, pie);
  ({ tj: sesTj, lista: sesLista, huecos: sesHuecos, tabla: sesTabla, hoja: sesHoja })[x.tipo](c, pie, x, st); c.focus({ preventScroll: true }); window.scrollTo(0, 0);
}
function cabEj(x, txt) {                                            // norma y artículo, con acceso al texto completo
  const h = el('div', 'me-cab'), z = zDe(x.e.n); h.append(el('span', '', z.corto + ', art. ' + x.e.art + (x.e.ap ? '.' + x.e.ap : ''))); h.append(el('span', 'me-tipo', txt)); return h;
}
const verArt = x => { const b = boton('mini', 'Ver el artículo', () => abreArticulo(zDe(x.e.n), x.e.art, b, x.e.ap ? { ap: x.e.ap, letra: '' } : null)); return b; };
function sesTj(c, pie, x, k) {
  const cab = el('div', 'me-cab'), def = normaTj(k); c.dataset.b = bloqueOf(k.tema) || 'x';
  cab.append(el('span', '', k.tema && _temario.byId[k.tema] ? temaLabel(k.tema) : 'General'), el('span', 'me-tipo', k.et || 'Tarjeta'));
  const q = el('div', 'me-q'); q.append(mdHtml(k.p, true, def)); const ta = el('textarea', 'me-ta'); ta.rows = 3; ta.placeholder = 'Dila en voz alta o escríbela aquí'; ta.setAttribute('aria-label', 'Tu respuesta (opcional)');
  c.append(cab, q, ta);
  const ver = boton('btn me-ver', 'Ver la respuesta', () => {
    const suyo = ta.value.trim(); ta.remove(); ver.remove(); if (suyo) { const s = el('div', 'me-mia'); s.append(el('b', '', 'Tu respuesta'), el('p', '', suyo)); c.append(s); }
    const r = el('div', 'me-r'); r.append(mdHtml(k.r, true, def)); c.append(r);
    const ed = el('div', 'tj-fila me-extra'); ed.append(boton('mini', 'Corregir esta tarjeta', () => corrige(k))); c.append(ed); pie.append(notas(x));
  });
  pie.append(ver);
}
function corrige(k) {                                               // corrección rápida sin salir de la sesión
  const c = $('me-ses').querySelector('.me-ej'), f = el('form', 'me-corr'), p = el('textarea'), r = el('textarea'); p.value = k.p; r.value = k.r; p.rows = 2; r.rows = 4; p.setAttribute('aria-label', 'Pregunta'); r.setAttribute('aria-label', 'Respuesta');
  const ac = el('div', 'tj-fila'), g = el('button', 'btn small', 'Guardar'); g.type = 'submit'; ac.append(g, boton('btn small ghost', 'Cancelar', () => f.remove())); f.append(p, r, ac);
  f.addEventListener('submit', e => { e.preventDefault(); if (!p.value.trim() || !r.value.trim()) return; setTarjeta(k.id, { p: p.value, r: r.value, tema: k.tema, et: k.et }); const n = getTarjetas().find(y => y.id === k.id); f.remove(); c.querySelector('.me-q').replaceChildren(mdHtml(n.p, true, normaTj(n))); c.querySelector('.me-r').replaceChildren(mdHtml(n.r, true, normaTj(n))); });
  const viejo = c.querySelector('.me-corr'); if (viejo) viejo.remove(); c.append(f); p.focus();
}
/* qué elementos de la lista has puesto: por palabras propias de cada uno. Solo es una propuesta; decides tú. */
function casa(items, txt) {
  const raiz = w => w.slice(0, 6), pal = s => Array.from(new Set(plano(s).split(' ').map(w => w.replace(/^\.+|\.+$/g, '')).filter(w => w.length > 4 || /^\d/.test(w)).map(raiz))), its = items.map(i => pal(i.t)), df = {}, ok = items.map(() => false);
  its.forEach(l => l.forEach(w => { df[w] = (df[w] || 0) + 1; }));
  txt.split(/\n|;/).map(pal).forEach(l => {
    let mejor = -1, mp = 0; its.forEach((it, i) => { if (ok[i]) return; const p = l.filter(w => it.includes(w)).reduce((s, w) => s + 1 / df[w], 0); if (p > mp) { mp = p; mejor = i; } });
    if (mejor >= 0 && mp >= 0.99) ok[mejor] = true;
  });
  return ok;
}
function sesLista(c, pie, x, st) {
  const e = x.e, n = e.items.length, z = zDe(e.n), ta = el('textarea', 'me-ta'), tr = el('div'); c.dataset.b = z.bloque; c.append(cabEj(x, 'Lista de ' + n));
  const t = ARTS[e.n][e.art].t; if (t) c.append(el('p', 'me-art', t)); c.append(el('div', 'me-q', e.lead || 'Enumera los ' + n + ' elementos')); 
  ta.rows = Math.min(10, n + 1); ta.placeholder = 'Uno por línea, con tus palabras. Son ' + n + '.'; ta.setAttribute('aria-label', 'Escribe la lista de memoria, uno por línea'); c.append(ta, tr);
  const er = el('p', 'bib-msg'); er.setAttribute('role', 'alert'); c.append(er); ta.addEventListener('input', () => { er.textContent = ''; });
  if (st.mn) { const b = boton('mini', 'Ver mi truco', () => { b.replaceWith(el('p', 'me-truco', st.mn)); }); tr.append(b); }
  const ver = nada => {
    if (!nada && !ta.value.trim()) { er.textContent = 'Escribe al menos uno o pulsa «No me sale ninguno».'; ta.focus(); return; }
    const suyo = ta.value.trim(), ok = casa(e.items, suyo); ta.remove(); tr.remove(); er.remove(); pie.replaceChildren();
    if (suyo) { const s = el('div', 'me-mia'); s.append(el('b', '', 'Lo que has escrito'), el('p', '', suyo)); c.append(s); }
    const cu = el('p', 'me-cu'); cu.setAttribute('aria-live', 'polite'); c.append(cu); const np = el('div'), ul = el('div', 'me-items'); c.append(ul);
    const pinta = () => { const k = ok.filter(Boolean).length; cu.textContent = k === n ? 'Completa: ' + n + ' de ' + n + '.' : k + ' de ' + n + '. Te ' + (n - k === 1 ? 'falta 1.' : 'faltan ' + (n - k) + '.'); x.fl = e.items.filter((_, i) => !ok[i]).map(i => i.l); np.replaceChildren(notas(x, k === n ? 's' : k >= n * .6 ? 'd' : 'n')); };
    e.items.forEach((it, i) => { const l = el('label', 'me-it' + (ok[i] ? ' si' : '')), q = el('input'); q.type = 'checkbox'; q.checked = ok[i]; q.addEventListener('change', () => { ok[i] = q.checked; l.classList.toggle('si', q.checked); guardaFl(); pinta(); }); l.append(q, el('span', '', it.l + (/\d/.test(it.l) ? '. ' : ') ') + it.t)); ul.append(l); });
    const guardaFl = () => guardaMemo('e:' + x.key, { fl: e.items.filter((_, i) => !ok[i]).map(i => i.l).filter(l => l.length === 1).join('') });
    const mn = el('label', 'me-mn'), inp = el('input'); inp.type = 'text'; inp.maxLength = 200; inp.value = st.mn || ''; inp.placeholder = 'Una frase, unas iniciales…'; mn.append(el('span', '', 'Truco para recordarla'), inp); inp.addEventListener('change', () => guardaMemo('e:' + x.key, { mn: inp.value.trim() }));
    const ex = el('div', 'tj-fila me-extra'); ex.append(verArt(x)); c.append(el('p', 'fine', 'He marcado los que me parece que has puesto. Compara la redacción y corrige las marcas.'), mn, ex); pie.append(np); guardaFl(); pinta(); cu.scrollIntoView({ block: 'nearest' });
  };
  pie.append(boton('btn me-ver', 'Comprobar', () => ver(false)), boton('btn ghost', 'No me sale ninguno', () => ver(true)));
}
function sesHuecos(c, pie, x, st) {
  const e = x.e, hs = huecosDe(e, st), z = zDe(e.n), bs = []; c.dataset.b = z.bloque; c.append(cabEj(x, 'Texto con huecos')); const t = ARTS[e.n][e.art].t; if (t) c.append(el('p', 'me-art', t));
  const esc = cfgMe().esc; let hecho = false; const fin = () => { if (hecho || bs.some(b => !b.classList.contains('on'))) return; hecho = true; pie.replaceChildren(notas(x)); };
  e.ps.forEach((p, i) => {
    const q = el('p', 'me-txt'); let pos = 0;
    hs[i].forEach(([a, b]) => { q.append(document.createTextNode(p.t.slice(pos, a))); const s = p.t.slice(a, b); if (esc) { const h = el('input', 'me-hi'); h.type = 'text'; h.autocomplete = 'off'; h.size = Math.max(6, Math.min(26, s.length)); h.setAttribute('aria-label', 'Hueco ' + (bs.length + 1)); h._s = s; h.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); const i = bs.indexOf(h); if (bs[i + 1]) bs[i + 1].focus(); else pie.querySelector('.me-ver').click(); } }); bs.push(h); q.append(h); pos = b; return; } const h = boton('me-h', '?', () => { h.textContent = s; h.classList.add('on'); h.removeAttribute('aria-label'); fin(); }); h.setAttribute('aria-label', 'Hueco ' + (bs.length + 1) + ': descubrir'); bs.push(h); q.append(h); pos = b; });
    q.append(document.createTextNode(p.t.slice(pos))); c.append(q);
  });
  const ex = el('div', 'tj-fila me-extra'); ex.append(verArt(x), boton('mini', 'Elegir huecos', () => abreAjuste(e, () => pintaSes()))); c.append(ex);
  if (!bs.length) { pie.append(el('p', 'fine', 'Este texto no tiene huecos. Pulsa «Elegir huecos» para marcarlos.')); return; }
  if (esc) {
    pie.append(boton('btn me-ver', 'Comprobar', () => { let ok = 0; bs.forEach(h => { const v = h.value.trim(), si = !!v && igualHueco(v, h._s), r = el('span', 'me-h on' + (si ? '' : ' mal'), h._s); if (si) ok++; else if (v) r.title = 'Has escrito: ' + v; h.replaceWith(r); if (!si && v) r.before(el('del', 'me-mal', v), document.createTextNode(' ')); }); pie.replaceChildren(notas(x, ok === bs.length ? 's' : ok >= bs.length * .6 ? 'd' : 'n')); })); setTimeout(() => { if (bs[0].isConnected) bs[0].focus({ preventScroll: true }); }, 0); return;
  }
  pie.append(boton('btn me-ver', 'Descubrir ' + (bs.length === 1 ? 'el hueco' : 'los ' + bs.length + ' huecos'), () => bs.forEach(b => { if (!b.classList.contains('on')) b.click(); })));
}
function finSes(m) {
  const v = Object.values(ses.res), n = k => v.filter(x => x === k).length, mal = Object.keys(ses.res).filter(k => ses.res[k] !== 's'), nom = ses.nom, cola = ses.cola, w = el('div', 'fc-estudio fin'), cif = el('div', 'est-hs fc-stats');
  tjCifras(cif, [['Lo sabías', n('s')], ['Con dudas', n('d')], ['No lo sabías', n('n')]]); w.append(el('h2', 'fc-fin-t', 'Sesión terminada'), cif, el('p', 'fc-msg', v.length ? (mal.length ? 'Lo que ha fallado volverá antes. No hace falta que apuntes nada.' : 'Todo sabido a la primera. Volverá más espaciado.') : 'No has contestado nada en esta sesión.'));
  const ac = el('div', 'fc-fin-ac'); if (mal.length) ac.append(boton('btn small', 'Repetir lo fallado y lo dudoso (' + mal.length + ')', () => empiezaSes(mal.map(k => cola.find(x => x.key === k)), nom)));
  const f = boton('btn small ghost', 'Terminar', cierraSes); ac.append(f); w.append(ac); m.append(w); f.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {                          // en la sesión: Intro o espacio descubre; 1, 2 y 3 responden
  if (!ses || tab !== 'hoy' || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('art-abierto')) return;
  if (e.target.closest && e.target.closest('input,textarea,select,form')) return;
  const p = $('me-ses'), i = ['1', '2', '3'].indexOf(e.key);
  if (i >= 0) { const b = p.querySelectorAll('.me-nota')[i]; if (b) { e.preventDefault(); b.click(); } }
  else if ((e.key === ' ' || e.key === 'Enter') && !(e.target.closest && e.target.closest('button,a,summary'))) { const b = p.querySelector('.me-ver'); if (b) { e.preventDefault(); b.click(); } }
});

/* ---------- elegir a mano las palabras que se ocultan ---------- */
function abreAjuste(e, fin) {
  const ov = el('div', 'art-ov'), box = el('div', 'art-box'), cab = el('div', 'art-cab'), tit = el('div', 'art-tit'), cu = el('div', 'art-cuerpo md'), pie = el('div', 'art-pie'), ret = document.activeElement, st = stEj(memoRaw(), e.key), hs = huecosDe(e, st), ps = [];
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Elegir huecos'); box.tabIndex = -1;
  tit.append(el('span', 'art-norma', zDe(e.n).corto + ', art. ' + e.art), el('h2', 'art-h', 'Toca las palabras que quieres ocultar'));
  const cierra = ok => { document.removeEventListener('keydown', tecla, true); ov.remove(); document.body.classList.remove('art-abierto'); if (ret && ret.isConnected) ret.focus(); fin(ok); };
  const tecla = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cierra(false); } else if (ev.key === 'Tab') { const f = box.querySelectorAll('button'), a = f[0], u = f[f.length - 1]; if (!box.contains(document.activeElement) || (!ev.shiftKey && document.activeElement === u)) { ev.preventDefault(); a.focus(); } else if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); u.focus(); } } };
  e.ps.forEach((p, i) => {
    const q = el('p', 'me-txt'), ws = [], re = /[\p{L}\d][\p{L}\d.,/%-]*[\p{L}\d%]|[\p{L}\d]/gu; let m, pos = 0;
    while ((m = re.exec(p.t))) { const w = { a: m.index, b: m.index + m[0].length }; w.on = hs[i].some(h => w.a < h[1] && w.b > h[0]); q.append(document.createTextNode(p.t.slice(pos, w.a))); w.el = boton('me-w' + (w.on ? ' on' : ''), m[0], () => { w.on = !w.on; w.el.classList.toggle('on', w.on); w.el.setAttribute('aria-pressed', String(w.on)); av.textContent = ''; }); w.el.setAttribute('aria-pressed', String(w.on)); q.append(w.el); ws.push(w); pos = w.b; }
    q.append(document.createTextNode(p.t.slice(pos))); cu.append(q); ps.push({ i: p.i, ws: ws });
  });
  const av = el('span', 'me-av'); av.setAttribute('role', 'alert');
  const guarda = () => {
    const h = {}; let n = 0; ps.forEach(p => { const l = []; p.ws.forEach((w, j) => { if (!w.on) return; if (j && p.ws[j - 1].on && l.length) l[l.length - 1][1] = w.b; else l.push([w.a, w.b]); }); if (l.length) { h[p.i] = l; n += l.length; } });
    if (!n) { av.textContent = 'Marca al menos una palabra.'; return; } guardaMemo('e:' + e.key, { h: h, ln: e.ln, x: 0 }); cierra(true);
  };
  const x = boton('art-x', '×', () => cierra(false)); x.setAttribute('aria-label', 'Cerrar sin guardar'); cab.append(tit, x);
  pie.append(boton('mini', 'Volver a los automáticos', () => { const r = { ...stEj(memoRaw(), e.key) }; guardaMemo('e:' + e.key, { h: null, ln: 0, x: e.auto ? 0 : 1 }); cierra(!!e.auto || !!r.x); }), av, boton('mini azul', 'Guardar', guarda));
  box.append(cab, cu, pie); ov.append(box); ov.addEventListener('click', ev => { if (ev.target === ov) cierra(false); }); document.body.append(ov); document.body.classList.add('art-abierto'); document.addEventListener('keydown', tecla, true); box.focus();
}

/* ---------- importar un archivo de tarjetas, con vista previa ---------- */
let imp = null, impAv = false;                                      // imp = [{ p, r, et, on, dup, av, ed }]
function abreImp() { cierraTj(); cierraLote(); imp = null; $('i-file').value = ''; $('i-msg').textContent = ''; $('i-tema').value = ''; $('i-et').value = ''; $('i-prev').replaceChildren(); $('i-ok').classList.add('hide'); $('i-form').classList.remove('hide'); $('i-form').scrollIntoView({ block: 'nearest' }); $('i-file').focus(); }
function cierraImp() { imp = null; $('i-form').classList.add('hide'); $('i-prev').replaceChildren(); }
const preg = s => plano(s);
function miraImp() {                                                // repetidas y avisos
  const ya = new Map(getTarjetas().map(k => [preg(k.p), k])), aqui = new Set();
  imp.forEach(k => { const c = preg(k.p), v = ya.get(c); k.dup = v ? (preg(v.r) === preg(k.r) ? 'Ya la tienes' : 'Ya tienes esa pregunta con otra respuesta') : aqui.has(c) ? 'Repetida en el archivo' : ''; aqui.add(c); k.av = revisaTj(k); });
}
$('i-file').addEventListener('change', async () => {
  const f = $('i-file').files[0]; if (!f) return; $('i-msg').textContent = ''; $('i-prev').replaceChildren(el('p', 'fine', 'Leyendo el archivo…'));
  try {
    const b = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); }
    if (/^PK|SQLite/.test(t)) throw new Error('apkg');
    const r = leeTarjetas(t, f.name); if (!r.filas.length) throw new Error('vacio');
    imp = r.filas.map(x => ({ ...x, et: (x.et || '').slice(0, 40) })); const ns = {};
    imp.forEach(k => citasTj(k).forEach(c => { const n = c.split(':')[0]; ns[n] = (ns[n] || 0) + 1; }));
    const orden = Object.keys(ns).sort((a, c) => ns[c] - ns[a]); for (const n of orden) { try { await cargaNorma(n); } catch (e) { /* sin conexión: esa norma no se comprueba */ } }
    if (orden.length && !$('i-tema').value) { try { await cargaEstr(orden[0]); const cu = {}; imp.forEach(k => citasTj(k).filter(c => c.startsWith(orden[0] + ':')).forEach(c => { const x = temaDeArt(orden[0], c.split(':')[1]); cu[x] = (cu[x] || 0) + 1; })); const te = Object.keys(cu).sort((a, c) => cu[c] - cu[a])[0]; if (_temario.byId[te]) $('i-tema').value = te; } catch (e) { /* se elige a mano */ } }
    miraImp(); imp.forEach(k => { k.on = !k.dup; }); impAv = false; pintaImp(r.ign);
  } catch (e) { imp = null; $('i-prev').replaceChildren(); $('i-ok').classList.add('hide'); $('i-msg').textContent = e.message === 'apkg' ? 'Es un mazo comprimido de Anki. En Anki, exporta con «Notas en texto sin formato (.txt)» y súbelo aquí.' : 'No he encontrado tarjetas en ese archivo. Sirven CSV, TSV, TXT y JSON con pregunta y respuesta.'; }
});
function pintaImp(ign) {
  const w = $('i-prev'); w.replaceChildren(); const dup = imp.filter(k => k.dup).length, av = imp.filter(k => k.av.length).length;
  const cab = el('div', 'me-ic'); cab.append(el('p', '', plural(imp.length, 'tarjeta leída', 'tarjetas leídas') + (dup ? ', ' + plural(dup, 'repetida', 'repetidas') : '') + (ign ? ', ' + plural(ign, 'línea ignorada', 'líneas ignoradas') : '') + '. ' + (av ? plural(av, 'tiene un aviso', 'tienen avisos') + ' que conviene mirar.' : 'Ningún aviso.')));
  if (av && av < imp.length) { const b = boton('mini', impAv ? 'Ver todas' : 'Ver solo las que tienen avisos (' + av + ')', () => { impAv = !impAv; pintaImp(ign); }); cab.append(b); }
  w.append(cab); const l = el('div', 'me-il'); w.append(l);
  imp.forEach(k => {
    if (impAv && !k.av.length) return; const f = el('div', 'me-if' + (k.on ? '' : ' no')), x = el('input'), t = el('div', 'me-ix'); x.type = 'checkbox'; x.checked = k.on; x.setAttribute('aria-label', 'Importar: ' + k.p.slice(0, 80)); x.addEventListener('change', () => { k.on = x.checked; f.classList.toggle('no', !k.on); cuentaImp(); });
    if (k.ed) {
      const p = el('textarea'), r = el('textarea'); p.value = k.p; r.value = k.r; p.rows = 2; r.rows = 4; p.setAttribute('aria-label', 'Pregunta'); r.setAttribute('aria-label', 'Respuesta');
      t.append(p, r, boton('mini azul', 'Listo', () => { if (!p.value.trim() || !r.value.trim()) return; k.p = p.value.trim(); k.r = r.value.trim(); k.ed = false; miraImp(); if (!k.dup) k.on = true; const y = l.scrollTop; pintaImp(ign); $('i-prev').querySelector('.me-il').scrollTop = y; }));
    } else {
      t.append(el('p', 'me-ip', k.p), el('p', 'me-ir', k.r)); const m = el('div', 'me-im'); if (k.dup) m.append(el('span', 'fc-st fc-st-nueva', k.dup)); k.av.forEach(a => m.append(el('span', 'fc-st fc-st-aprendiendo', a)));
      m.append(boton('mini', 'Editar', () => { k.ed = true; const y = l.scrollTop; pintaImp(ign); $('i-prev').querySelector('.me-il').scrollTop = y; })); t.append(m);
    }
    f.append(x, t); l.append(f);
  });
  $('i-ok').classList.remove('hide'); cuentaImp();
}
function cuentaImp() { const n = imp.filter(k => k.on).length; $('i-ok').textContent = 'Guardar ' + plural(n, 'tarjeta', 'tarjetas'); $('i-ok').disabled = !n; }
$('t-imp').addEventListener('click', abreImp); $('i-cancel').addEventListener('click', cierraImp);
$('i-form').addEventListener('submit', e => {
  e.preventDefault(); if (!imp) { $('i-msg').textContent = 'Elige primero un archivo.'; return; } if (imp.some(k => k.ed)) { $('i-msg').textContent = 'Tienes una tarjeta a medio editar: pulsa «Listo».'; return; }
  const l = imp.filter(k => k.on), tema = $('i-tema').value, et = normEt($('i-et').value).slice(0, 40); if (!l.length) return;
  l.forEach(k => setTarjeta(null, { p: k.p, r: k.r, tema: tema, et: et || k.et }));
  const cu = {}; l.forEach(k => citasTj(k).forEach(c => { cu[c] = (cu[c] || 0) + 1; })); const ns = {}; Object.keys(cu).forEach(c => { const i = c.indexOf(':'), n = c.slice(0, i), a = c.slice(i + 1); if (ARTS[n] && ARTS[n][a] && cu[c] >= Math.min(2, l.length)) (ns[n] = ns[n] || []).push(a); });
  const n = Object.keys(ns).sort((a, b) => ns[b].length - ns[a].length)[0]; cierraImp(); est = null; renderTarjetas();
  const m = $('t-rep'); m.classList.remove('hide'); m.replaceChildren(el('p', 'fc-msg', (l.length === 1 ? 'Se ha guardado 1 tarjeta.' : 'Se han guardado ' + l.length + ' tarjetas.') + (n ? ' ¿Quieres memorizar también los artículos que citan?' : ''))); const ac = el('div', 'fc-fin-ac');
  if (n) { const cl = Object.keys(ARTS[n]), arts = ns[n].sort((a, b) => cl.indexOf(a) - cl.indexOf(b)); ac.append(boton('btn small', 'Añadir esos artículos', () => { m.classList.add('hide'); m.replaceChildren(); irA('hoy'); setTimeout(() => abreObj(null, { n: n, arts: arts, tema: tema }), 60); })); }
  ac.append(boton('btn small ghost', 'Cerrar', () => { m.classList.add('hide'); m.replaceChildren(); })); m.append(ac); m.scrollIntoView({ block: 'nearest' });
});
$('t-exp').addEventListener('click', () => {                        // las que se ven con los filtros puestos; se puede abrir en Excel o importar en Anki
  const l = filtraTj(getTarjetas()), q = s => '"' + String(s || '').replace(/"/g, '""') + '"'; if (!l.length) return;
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + l.map(k => [k.p, k.r, k.et].map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'tarjetas-' + hoyISO() + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

async function init() {
  await loadTemario(); ['t-tema', 't-tema2', 'i-tema', 'o-tema', 'b-tema'].forEach(i => opcionesTema($(i))); ['t-p', 't-r'].forEach(montaFormato);
  NORMAS.filter(z => ART_TXT.has(z.n)).forEach(z => $('o-n').append(new Option(z.corto, z.n)));
  const carga = async () => { for (const n of new Set(getObjetivos().map(o => o.n))) { try { await cargaNorma(n); sinNorma.delete(n); } catch (e) { sinNorma.add(n); } } };
  await carga(); ruta();
  if (getToken()) { const r = await syncNow(); if (r.cambioLocal) { await carga(); if (!ses && !est && $('o-form').classList.contains('hide') && $('i-form').classList.contains('hide') && $('t-form').classList.contains('hide') && $('t-form2').classList.contains('hide')) ruta(); } }
}
init();
