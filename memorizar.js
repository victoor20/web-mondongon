'use strict';
/* =====================================================================
   Mi Academia · Memorizar: objetivos por artículos, ejercicios sacados del texto del BOE, tarjetas y repaso espaciado
   - Apartado («o:<id>» en LS.memo): { n: norma o '', arts: ['114', '121'…], ti, tema, pac, ets: etiquetas que recoge, no: formas que no entran, hoja: 1 si entra la hoja en blanco, t }
   - Material propio («p:<id>») y tablas («b:<id>»): ver más abajo
   - Ejercicio («e:<n>:<art>:<clave>»): solo guarda el progreso { c, s, u, f, x: 1 quitado, h: huecos propios, ln, mn: truco, fl: letras que faltaron }.
     El texto NO se guarda: se genera siempre desde articulos-<n>.json, así que una corrección del texto llega sola.
     Claves: L<apartado>[.n] = lista para reconstruir · H<índice de párrafo> = texto con huecos.
   ===================================================================== */
const plano = s => normaBusca(s).replace(/[^a-z0-9.]+/g, ' ').trim();
const zDe = n => NORMAS.find(z => z.n === n);
const sinFmt = s => String(s || '').replace(/\{[ravngp]\|(.+?)\}/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1').replace(/==(.+?)==/g, '$1').replace(/\+\+(.+?)\+\+/g, '$1').replace(/~~(.+?)~~/g, '$1').replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '$1');   // texto sin las marcas de formato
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
  if (e.hs) return e.hs;                                           // material propio: los que marca [[ ]]
  if (st && st.h && st.ln === e.ln) return e.ps.map(x => (st.h[x.i] || []).slice());
  const solo = getPrefs().meSolo, l = e.ps.map(x => huecosAuto(x.t).filter(h => h[2] || !solo)), tot = l.reduce((s, x) => s + x.length, 0);
  return l.map(x => (tot > 8 ? x.filter(h => h[2]) : x).map(h => [h[0], h[1]]));
}

/* ---------- datos ---------- */
const ARTS = {}, EJS = {}, ESTR = {};
async function cargaNorma(n) { if (!ARTS[n]) ARTS[n] = await cargaArts(zDe(n)); return ARTS[n]; }
async function cargaEstr(n) { if (!ESTR[n]) { const r = await fetch('estructura-' + n + '.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); ESTR[n] = await r.json(); } return ESTR[n]; }
const ejsArt = (n, art) => { const id = n + ':' + art; return EJS[id] || (ARTS[n] && ARTS[n][art] ? (EJS[id] = generaEj(n, art, ARTS[n][art])) : []); };   // sin guardar el vacío: la norma puede estar cargándose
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

/* ---------- tarjetas: se giran para ver la respuesta; se estudian en las sesiones ---------- */
let tjEdit = null, tjEtq = '';
const fechaCorta = f => new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const ETQ_BASE = ['Definición', 'Plazo o número', 'Órgano o competencia', 'Lista'];
const ESTADO_TX = { nueva: 'Nueva', aprendiendo: 'Aprendiendo', dominada: 'Dominada' };
const tjTema = k => (k.tema && _temario.byId[k.tema] ? k.tema : 'General');
const tjMas = k => (k.tm || []).filter(t => _temario.byId[t] && t !== k.tema);        // otros temas en los que también sale («También en»)
const tjTemas = k => [tjTema(k)].concat(tjMas(k));
const tambien = k => (tjMas(k).length ? ', también en ' + tjMas(k).map(codigoTema).join(', ') : '');
const tjEstado = k => (!k.s ? 'nueva' : (k.c || 0) >= 4 ? 'dominada' : 'aprendiendo');
const tjEtiquetas = () => { const s = []; getTarjetas().forEach(k => { if (k.et && s.indexOf(k.et) < 0) s.push(k.et); }); return s.sort((a, b) => a.localeCompare(b, 'es')); };
const etqTodas = () => { const t = ETQ_BASE.slice(); tjEtiquetas().forEach(e => { if (!t.some(x => x.toLowerCase() === e.toLowerCase())) t.push(e); }); return t; };
const normEt = v => { v = v.trim(); return etqTodas().find(x => x.toLowerCase() === v.toLowerCase()) || v; };
const filtraTj = lista => {
  const t = $('t-filtro').value, e = $('t-est').value, q = normaBusca($('t-q').value.trim());
  return lista.filter(k => (!t || tjTemas(k).includes(t)) && (!tjEtq || (k.et || '') === tjEtq) && (!e || (e === 'dificil' ? esDificil(k) : e === 'fallada' ? (k.f || 0) > 0 : e === 'acertada' ? !!(k.fa || (k.c || 0) > 0) : tjEstado(k) === e)) && (!q || normaBusca(k.p + ' ' + k.r + ' ' + (k.et || '')).indexOf(q) >= 0));
};
const mezcla = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
const tjCifras = (cont, pares) => { cont.replaceChildren(); pares.forEach(([n, v]) => { const c = el('div', 'est-h'); c.append(el('b', '', String(v)), el('span', '', n)); cont.append(c); }); };

/* la tarjeta: delante la pregunta, detrás la respuesta; al tocarla (o con espacio) da la vuelta */
function carta(k, grande) {
  const inv = grande && $('t-inv').checked, c = el('div', 'fc' + (grande ? ' fc-g' : ''));
  c.dataset.b = bloqueOf(k.tema) || 'x'; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-pressed', 'false');
  const cara = (cls, lado, txt, pista) => {
    const f = el('div', 'fc-cara ' + cls), cab = el('div', 'fc-cab');
    cab.append(el('span', 'fc-lado', lado)); if (k.et) cab.append(el('span', 'fc-et', k.et));
    const tx = el('div', 'fc-txt'); tx.append(mdHtml(txt, true, normaTj(k))); f.append(cab, tx);
    if (grande) { const pie = el('div', 'fc-pie'); if (pista) pie.append(el('span', 'fc-pista', pista)); f.append(pie); } else if (pista) f.append(el('span', 'fc-pista', pista));
    return f;
  };
  const a = cara('fc-frente', inv ? 'Respuesta' : 'Pregunta', inv ? k.r : k.p, grande ? 'Toca la tarjeta o pulsa espacio para girarla' : 'Toca para girar');
  const b = cara('fc-dorso', inv ? 'Pregunta' : 'Respuesta', inv ? k.p : k.r, ''), int = el('div', 'fc-int');
  b.setAttribute('aria-hidden', 'true'); int.append(a, b); c.append(int);
  const gira = () => { const v = c.classList.toggle('vuelta'); c.setAttribute('aria-pressed', v ? 'true' : 'false'); a.setAttribute('aria-hidden', v ? 'true' : 'false'); b.setAttribute('aria-hidden', v ? 'false' : 'true'); };
  c.addEventListener('click', gira);
  c.addEventListener('keydown', e => { if (e.target === c && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); gira(); } });   // los botones de dentro se pulsan sin girar
  c.gira = gira; return c;
}

const TJ_UI = 'ma2_tjui';                                          // temas abiertos y bloques cerrados; solo en este dispositivo
const tjAb = new Set(), tjCe = new Set();                           // ab: temas abiertos · ce: bloques cerrados
try { const u = JSON.parse(localStorage.getItem(TJ_UI) || '{}'); (u.ab || []).forEach(x => tjAb.add(x)); (u.ce || []).forEach(x => tjCe.add(x)); } catch (e) { /* sin datos guardados */ }
const tjGuardaUi = () => { try { localStorage.setItem(TJ_UI, JSON.stringify({ ab: Array.from(tjAb), ce: Array.from(tjCe) })); } catch (e) { /* sin espacio */ } };
const tjActivo = () => !!($('t-q').value.trim() || tjEtq || $('t-filtro').value || $('t-est').value);   // con filtros activos se abre todo lo que coincide
function etiquetaAbrir() {
  const ds = document.querySelectorAll('#t-lista details.fc-tm');
  $('t-abrir').textContent = Array.prototype.some.call(ds, d => !d.open) ? 'Abrir todo' : 'Cerrar todo'; $('t-abrir').disabled = !ds.length;
}
function tjHoy(l) { const q = nuevosQuedan(getTarjetas().map(k => ({ st: k })).concat(Object.entries(vivos(memoRaw())).filter(([k]) => k.startsWith('e:')).map(([, v]) => ({ st: v })))); return l.filter(tocaYa).concat(l.filter(k => !k.s).slice(0, q)); }
function renderTarjetas() {
  const box = $('t-lista'), todas = getTarjetas();
  box.replaceChildren();
  const sel = $('t-filtro'), prev = sel.value, temas = [];
  todas.forEach(k => tjTemas(k).forEach(t => { if (temas.indexOf(t) < 0) temas.push(t); }));
  const orden = Object.keys(_temario.byId); temas.sort((a, b) => (orden.indexOf(a) + 1 || 999) - (orden.indexOf(b) + 1 || 999));
  sel.replaceChildren(new Option('Todos los temas', ''));
  temasPorBloque(sel, temas);
  sel.value = temas.indexOf(prev) >= 0 ? prev : '';
  const ets = tjEtiquetas(); if (tjEtq && ets.indexOf(tjEtq) < 0) tjEtq = '';
  const fe = $('t-etq'); fe.replaceChildren(new Option('Todas las etiquetas', '')); fe.classList.toggle('hide', !ets.length);
  ets.forEach(e => fe.append(new Option(e + ' (' + todas.filter(k => (k.et || '') === e).length + ')', e)));
  fe.value = tjEtq;
  const vis = filtraTj(todas), pend = tjHoy(vis).length, dif = vis.filter(esDificil).length;
  $('t-repasar').textContent = pend ? 'Estudiar hoy (' + pend + ')' : 'Estudiar hoy'; $('t-todas').textContent = vis.length ? 'Estudiar todas (' + vis.length + ')' : 'Estudiar todas';
  $('t-repasar').disabled = $('t-todas').disabled = !vis.length; $('t-dif').textContent = dif ? 'Difíciles (' + dif + ')' : 'Difíciles'; $('t-dif').disabled = !dif;
  const cif = $('t-stats'); cif.classList.toggle('hide', !todas.length); tjCifras(cif, [['Tarjetas', vis.length], ['Para hoy', pend], ['Dominadas', vis.filter(k => tjEstado(k) === 'dominada').length], ['Difíciles', dif]]);
  $('t-estudiar').classList.toggle('hide', !todas.length);
  $('t-listacab').classList.toggle('hide', !todas.length);
  if (!todas.length) {
    const v = el('div', 'vacio-card'); v.append(el('h2', '', 'Todavía no tienes tarjetas'), el('p', '', 'Crea una con «Nueva tarjeta» o importa un archivo CSV. Cada tarjeta tiene la pregunta delante y la respuesta detrás: pruébate, gírala y marca si la sabías. Las que fallas vuelven antes. Se sincronizan entre tus dispositivos.')); box.append(v); return;
  }
  if (!vis.length) { const v = el('div', 'vacio-card'); v.append(el('h2', '', 'Ninguna tarjeta coincide'), el('p', '', 'Cambia la búsqueda, el tema, la etiqueta o el estado para ver más.')); box.append(v); etiquetaAbrir(); return; }
  const activo = tjActivo(), porB = {}, ordenT = Object.keys(_temario.byId);
  vis.forEach(k => tjTemas(k).filter(t => !sel.value || t === sel.value).forEach(t => { const bq = bloqueOf(t) || 'x'; porB[bq] = porB[bq] || {}; (porB[bq][t] = porB[bq][t] || []).push(k); }));
  const resumen = l => { const h = l.filter(tocaYa).length; return l.length + (l.length === 1 ? ' tarjeta' : ' tarjetas') + (h ? ' · ' + h + ' hoy' : ''); };
  const prog = l => { const p = el('span', 'fc-prog'), i = el('i'); i.style.width = Math.round(l.filter(k => tjEstado(k) === 'dominada').length / l.length * 100) + '%'; p.title = 'Dominadas'; p.setAttribute('aria-hidden', 'true'); p.append(i); return p; };
  const grupoTema = (t, l, bq) => {
    const g = el('details', 'nt-g fc-tm'), tt = _temario.byId[t], h = el('summary', 'notas-t nt-sum');
    g.dataset.b = bq; g.dataset.t = t; g.open = activo || tjAb.has(t);
    if (tt) h.append(el('span', 'notas-cod', codigoTema(t)), el('span', 'notas-nom', tt.corto)); else h.append(el('span', 'notas-nom', 'En general'));
    h.append(botonEst(l, 'Estudiar tema'), prog(l), el('span', 'notas-n', resumen(l)));
    h.addEventListener('click', () => setTimeout(() => { if (!tjActivo()) { if (g.open) tjAb.add(t); else tjAb.delete(t); tjGuardaUi(); } etiquetaAbrir(); }, 0));
    const gr = el('div', 'fc-grid'); l.forEach(k => gr.append(itemTj(k)));
    g.append(h, gr); return g;
  };
  _temario.bloques.filter(bq => porB[bq.id]).forEach(bq => {
    const temas = Object.keys(porB[bq.id]).sort((x, y) => ordenT.indexOf(x) - ordenT.indexOf(y)), todas = Array.from(new Set([].concat.apply([], temas.map(t => porB[bq.id][t]))));
    const B = el('details', 'fc-bq'), s = el('summary', 'fc-bq-sum'), cu = el('div', 'fc-bq-cuerpo');
    B.dataset.b = bq.id; B.dataset.bq = bq.id; B.open = activo || !tjCe.has(bq.id);
    s.append(el('span', 'fc-bq-cod', 'Bloque ' + bq.id), el('span', 'fc-bq-nom', bq.titulo));
    s.classList.add('con-est'); const be = botonEst(todas, 'Estudiar bloque'); be.classList.add('fc-bq-est'); s.append(be, prog(todas), el('span', 'notas-n', resumen(todas)));
    s.addEventListener('click', () => setTimeout(() => { if (!tjActivo()) { if (B.open) tjCe.delete(bq.id); else tjCe.add(bq.id); tjGuardaUi(); } }, 0));
    temas.forEach(t => cu.append(grupoTema(t, porB[bq.id][t], bq.id)));
    B.append(s, cu); box.append(B);
  });
  if (porB.x) Object.keys(porB.x).forEach(t => box.append(grupoTema(t, porB.x[t], 'x')));
  etiquetaAbrir();
}
function botonEst(l, txt) { const b = el('button', 'btn small fc-est', txt); b.type = 'button'; b.title = txt + ' (' + l.length + ')'; b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); empieza(l.map(k => k.id)); }); return b; }
function itemTj(k) {
  const w = el('div', 'fc-item'), m = el('div', 'fc-meta'), e = tjEstado(k);
  m.append(el('span', 'fc-st fc-st-' + e, ESTADO_TX[e]), el('span', '', e === 'nueva' ? 'Sin repasar' : tarjetaToca(k) ? 'Toca hoy' : 'Próximo repaso: ' + fechaCorta(k.s)));
  if (esDificil(k)) m.append(el('span', 'fc-st fc-st-dificil', 'Difícil' + (k.f ? ' · ' + k.f + (k.f === 1 ? ' fallo' : ' fallos') + (k.ff ? ' · último ' + fechaCorta(k.ff) : '') : ''))); else if (k.f) m.append(el('span', 'fc-meta-f', 'Fallos: ' + k.f + (k.ff ? ' · último ' + fechaCorta(k.ff) : '')));
  if (k.fa) m.append(el('span', 'fc-meta-f', 'Aciertos: ' + (k.ac || 1) + ' · último ' + fechaCorta(k.fa)));
  if (tjMas(k).length) m.append(el('span', 'fc-st fc-st-nueva', 'En ' + tjTemas(k).map(t => (t === 'General' ? 'General' : codigoTema(t))).join(', ')));
  const ac = el('div', 'fc-ac'), bE = el('button', 'mini', 'Editar'), bB = el('button', 'mini err', 'Borrar'), bD = el('button', 'mini', esDificil(k) ? 'Quitar de difíciles' : 'Marcar difícil');
  bD.type = 'button'; bD.addEventListener('click', () => { marcaDificil(k.id, !esDificil(k)); refresca(); });
  bE.type = 'button'; bB.type = 'button';
  bE.addEventListener('click', () => abreTj(k));
  confirma(bB, '¿Seguro? Pulsa otra vez', () => { tira('tj', k.id); quitaEst(k.id); refresca(); });
  ac.append(bE, bD, bB);
  if (tjFuera(k.id)) { m.append(el('span', 'fc-st fc-st-nueva', 'Quitada de tus repasos')); ac.prepend(boton('mini azul', 'Volver a repasarla', () => { guardaMemo('e:' + k.id, { x: 0 }); refresca(); })); }
  w.append(carta(k), m, ac); return w;
}

/* ---------- rutas y formularios ----------
   #hoy (inicio) · #b/III (bloque) · #t/III-3 (tema) · #a/<id> (apartado) · #tarjetas (todas) · «x» = sin tema.
   Un formulario abierto ocupa la pantalla entera; al cerrarlo se vuelve al mismo punto. */
let ses = null, objEdit = null, sinNorma = new Set(), amb = '', apSel = '', tab = 'hoy', yForm = 0;   // amb: '' todo, 'III' bloque, 'III-3' tema, 'x' sin tema · apSel: apartado abierto
const irA = t => { location.hash = '#' + t; };
const boton = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; b.addEventListener('click', fn); return b; };
const FORMS = ['o-form', 'b-form', 'c-form', 't-form', 't-form2', 'i-form', 'g-form', 'p-form', 'r-form', 'h-form'];
const hayForm = () => FORMS.some(f => !$(f).classList.contains('hide'));
function abreForm(id, foco) { if (!hayForm()) yForm = window.scrollY; FORMS.forEach(f => $(f).classList.toggle('hide', f !== id)); document.body.classList.add('me-form'); window.scrollTo(0, 0); if (foco) $(foco).focus({ preventScroll: true }); }
function cierraForm() { FORMS.forEach(f => $(f).classList.add('hide')); document.body.classList.remove('me-form'); tjEdit = null; objEdit = null; objMas = null; tabEdit = null; tabAp = ''; proDe = null; imp = null; $('i-prev').replaceChildren(); mat = null; matA = null; matPac = null; matRev = false; proEdit = null; $('g-prev').replaceChildren(); }
function sal() { cierraForm(); refresca(); window.scrollTo(0, yForm); }
function refresca() { if (tab === 'tarjetas') renderTarjetas(); else if (!ses) renderHoy(); }
let tAv = 0;
function avisa(t, deshaz) { const a = $('me-aviso'); a.textContent = t; if (deshaz) a.append(boton('btn small', 'Deshacer', deshaz)); a.classList.toggle('flota', !!deshaz); a.classList.remove('hide'); clearTimeout(tAv); tAv = setTimeout(() => a.classList.add('hide'), deshaz ? 10000 : 6000); }
function ruta() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { h = ''; }
  const m = /^(b|t|a)\/(.+)$/.exec(h), antes = amb + '/' + apSel + '/' + tab; tab = h === 'tarjetas' ? h : 'hoy'; amb = ''; apSel = '';
  if (m && m[1] === 'a') apSel = m[2]; else if (m && (m[2] === 'x' || (m[1] === 'b' ? _temario.bloques.some(b => b.id === m[2]) : !!_temario.byId[m[2]]))) amb = m[2];
  if (hayForm()) cierraForm(); if (ses) quitaSes(); if (est) quitaEstudio();
  $('panel-tarjetas').classList.toggle('hide', tab !== 'tarjetas'); $('me-hoy').classList.toggle('hide', tab !== 'hoy'); $('me-cabeza').classList.toggle('hide', !!(amb || apSel)); $('me-tabs').classList.toggle('hide', !!(amb || apSel));
  [['me-tab-hoy', 'hoy'], ['me-tab-tj', 'tarjetas']].forEach(([i, t]) => { if (tab === t) $(i).setAttribute('aria-current', 'page'); else $(i).removeAttribute('aria-current'); });
  refresca(); if (antes !== amb + '/' + apSel + '/' + tab && !(bus && tab === 'hoy' && !amb && !apSel)) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', ruta);
['o', 'b', 'c', 't', 't2', 'i', 'g', 'p', 'r', 'h'].forEach(p => { const b = $({ o: 'o-cancel', b: 'b-cancel', c: 'c-cerrar', t: 't-cancel', t2: 't-cancel2', i: 'i-cancel', g: 'g-cancel', p: 'p-cancel', r: 'r-cancel', h: 'h-cancel' }[p]); b.addEventListener('click', sal); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && hayForm() && $('g-form').classList.contains('hide') && $('p-form').classList.contains('hide') && !document.body.classList.contains('art-abierto')) { e.preventDefault(); sal(); } });

/* ---------- formularios de tarjetas ---------- */
function opcionesAp(sel, tema, v) {                                 // apartados del tema elegido, para guardar ahí la tarjeta
  sel.replaceChildren(new Option('Automático, según lo que cite', '')); getObjetivos().filter(o => (o.tema || '') === (tema || '')).forEach(o => sel.append(new Option(nomObj(o), o.id))); sel.value = v || ''; if (sel.selectedIndex < 0) sel.value = '';
}
function pintaChipsEt() { const dl = $('t-et-dl'); dl.replaceChildren(); etqTodas().forEach(e => dl.append(new Option(e))); }
$('t-et').addEventListener('input', pintaChipsEt);
function pintaTm(marcados) {                                        // casillas de «También en», por bloques
  const w = $('t-tm'), s = new Set(marcados), n = () => { const c = w.querySelectorAll('input:checked').length; $('t-tm-n').textContent = 'También en otros temas' + (c ? ' (' + c + ')' : ''); }; w.replaceChildren();
  _temario.bloques.forEach(b => { w.append(el('p', 'mp-tm-b', 'Bloque ' + b.id)); temasConGeneral(b).forEach(t => { const l = el('label', 'mp-ej mp-tm'), x = el('input'); x.type = 'checkbox'; x.value = t.id; x.checked = s.has(t.id); x.addEventListener('change', n); l.append(x, el('span', '', codigoTema(t.id) + ': ' + t.corto)); w.append(l); }); });
  n(); $('t-tm-c').open = false;
}
function abreTj(k, a) {                                             // a: apartado desde el que se crea
  tjEdit = k ? k.id : null; const id = tjEdit; $('t-form-t').textContent = k ? 'Editar tarjeta' : 'Nueva tarjeta';
  $('t-p').value = k ? k.p : ''; $('t-r').value = k ? k.r : ''; $('t-et').value = k ? k.et || '' : a && a.et ? a.et : ''; pintaChipsEt(); $('t-p')._fmt(); $('t-r')._fmt();
  const te = k ? k.tema : a ? a.tema : amb; $('t-tema').value = te && _temario.byId[te] ? te : ''; opcionesAp($('t-ap'), $('t-tema').value, k ? k.ap : a && a.o ? a.id : ''); $('t-pi').value = k && k.pi ? k.pi.join('\n') : ''; $('t-msg').textContent = ''; pintaTm(k && k.tm ? k.tm : []);
  abreForm('t-form', 't-p'); tjEdit = id;
}
$('t-tema').addEventListener('change', () => opcionesAp($('t-ap'), $('t-tema').value, ''));
$('t-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!$('t-p').value.trim() || !$('t-r').value.trim()) { $('t-msg').textContent = 'Escribe la pregunta y la respuesta.'; ($('t-p').value.trim() ? $('t-r') : $('t-p')).focus(); return; }
  setTarjeta(tjEdit, { p: $('t-p').value, r: $('t-r').value, tema: $('t-tema').value, et: normEt($('t-et').value), ap: $('t-ap').value, pi: limpiaPi($('t-pi').value.split('\n')), tm: Array.from($('t-tm').querySelectorAll('input:checked'), x => x.value) }); sal();
});
function abreLote(a) { $('t-msg2').textContent = ''; const te = a ? a.tema : amb; $('t-tema2').value = _temario.byId[te] ? te : ''; $('t-et2').value = a && a.et ? a.et : ''; opcionesAp($('t-ap2'), $('t-tema2').value, a && a.o ? a.id : ''); abreForm('t-form2', 't-lote'); }
$('t-tema2').addEventListener('change', () => opcionesAp($('t-ap2'), $('t-tema2').value, ''));
$('t-form2').addEventListener('submit', e => {
  e.preventDefault();
  let ok = 0, mal = 0, rep = 0, et = normEt($('t-et2').value).slice(0, 40);
  const tema = $('t-tema2').value, ap = $('t-ap2').value, ya = new Set(getTarjetas().map(k => [k.tema, k.p, k.r].join('\u0001')));   // las que ya existen en ese tema no se duplican
  $('t-lote').value.split(/\r?\n/).forEach(l => {
    if (!l.trim()) return;
    if (/^##\s/.test(l)) { et = normEt(l.replace(/^##\s*/, '')).slice(0, 40); return; }   // «## nombre»: etiqueta de las siguientes
    const i = l.indexOf('|'), p = i > 0 ? l.slice(0, i).trim() : '', r = i > 0 ? l.slice(i + 1).trim() : '';
    if (p && r) { const k = [tema, p, r].join('\u0001'); if (ya.has(k)) { rep++; return; } ya.add(k); setTarjeta(null, { p: p, r: r, tema: tema, et: et, ap: ap }); ok++; } else mal++;
  });
  if (!ok) { $('t-msg2').textContent = rep ? 'Esas ' + plural(rep, 'tarjeta ya existe', 'tarjetas ya existen') + ' en ese tema; no he creado ninguna.' : 'No he encontrado ninguna línea con pregunta | respuesta.'; return; }
  $('t-lote').value = ''; sal(); avisa('Se han creado ' + plural(ok, 'tarjeta', 'tarjetas') + (rep ? '. ' + plural(rep, 'repetida', 'repetidas') + ', omitidas' : '') + (mal ? '. ' + plural(mal, 'línea', 'líneas') + ' sin barra vertical, ignoradas.' : '.'));
});
$('t-nueva').addEventListener('click', () => abreTj(null)); $('t-varias').addEventListener('click', () => abreLote(null));
$('t-filtro').addEventListener('change', renderTarjetas); $('t-q').addEventListener('input', renderTarjetas); $('t-est').addEventListener('change', renderTarjetas);
$('t-etq').addEventListener('change', () => { tjEtq = $('t-etq').value; renderTarjetas(); });
$('t-abrir').addEventListener('click', () => {                      // abrir o cerrar todos los temas de golpe
  const ds = Array.prototype.slice.call(document.querySelectorAll('#t-lista details.fc-tm')), abrir = ds.some(d => !d.open), libre = !tjActivo();
  ds.forEach(d => { d.open = abrir; if (libre) { if (abrir) tjAb.add(d.dataset.t); else tjAb.delete(d.dataset.t); } });
  if (abrir) document.querySelectorAll('#t-lista details.fc-bq').forEach(d => { d.open = true; if (libre) tjCe.delete(d.dataset.bq); });
  if (libre) tjGuardaUi(); etiquetaAbrir();
});

/* ---------- lo que hay para memorizar ---------- */
const TIPOS_ME = [
  ['tj', 'Tarjetas', 'Pregunta y respuesta', '<rect x="3.5" y="7.5" width="13" height="12" rx="2.2"/><path d="M8 4.5h10.3a2.2 2.2 0 0 1 2.2 2.2V15"/><path d="M7 12h6M7 15h3.5"/>'],
  ['huecos', 'Huecos', 'Un texto con los plazos y datos tapados', '<path d="M4 7h16M4 17h5M17 17h3"/><rect x="11" y="14" width="4.5" height="5.5" rx="1.4"/><path d="M4 12h9"/>'],
  ['lista', 'Listas', 'Enumeraciones que reconstruyes de memoria', '<path d="M10 6.5h10M10 12h10M10 17.5h10"/><circle cx="5.3" cy="6.5" r="1.3"/><circle cx="5.3" cy="12" r="1.3"/><circle cx="5.3" cy="17.5" r="1.3"/>'],
  ['tabla', 'Tablas', 'Comparativas con las casillas tapadas', '<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><path d="M3.5 9.7h17M3.5 14.6h17M9.5 4.5v15"/>'],
  ['hoja', 'Hoja en blanco', 'Lo escribes entero y lo comparas con la respuesta', '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14.2 3.8V8.3H18.7"/><path d="M9 13h4"/>']];
const PLU = { tj: ['tarjeta', 'tarjetas'], huecos: ['texto con huecos', 'textos con huecos'], lista: ['lista', 'listas'], tabla: ['tabla', 'tablas'], hoja: ['artículo', 'artículos'] };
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
  const raw = memoRaw(), vv = vivos(raw), serie = TABLAS.map(t => (vv['b:' + t.id] ? { ...t, ...vv['b:' + t.id], id: t.id, mia: true, serie: true } : { ...t, serie: true }));   // una de serie que hayas editado se sustituye por tu versión
  const l = serie.concat(Object.entries(vv).filter(([k]) => k.startsWith('b:') && !TABLAS.some(t => 'b:' + t.id === k)).map(([k, v]) => ({ ...v, id: k.slice(2), mia: true })));
  return l.map(t => { const d = leeTabla(t.x); return d && { ...t, tipo: 'tabla', d: d, n0: t.n, n: d.filas.reduce((s, f) => s + f.slice(1).filter(c => c && c !== '—').length, 0), key: 'tabla:' + t.id + ':T' }; }).filter(Boolean);
}
/* Apartados: los tuyos (LS.memo «o:<id>») y, para lo que no está en ninguno, uno por etiqueta y otro de «Tarjetas sueltas» en cada tema.
   Estos últimos se calculan al vuelo, no se guardan. Cada tarjeta y cada tabla sale en UN solo apartado:
   el que elegiste (`ap`), el de su etiqueta, el de los artículos que cita o, si no hay ninguno, el automático. */
const nomObj = o => o.ti || (o.n ? zDe(o.n).corto + ', ' + resumeArts(o).replace('A', 'a') : 'Apartado');
const subObj = o => [o.n ? zDe(o.n).corto : '', o.n && o.arts.length ? resumeArts(o).replace('A', 'a') : '', o.pac || ''].filter(Boolean).join(', ');
const etPropia = e => !!e && !ETQ_BASE.some(x => x.toLowerCase() === e.toLowerCase());   // «Plazo o número», «Lista»… dicen el tipo de tarjeta, no de qué trata
function arbol() {
  const raw = memoRaw(), T = t => (_temario.byId[t] ? t : 'x'), aps = getObjetivos().map(o => ({ id: o.id, o: o, ti: nomObj(o), sub: subObj(o), tema: T(o.tema), l: [] })).reverse(), por = new Map(aps.map(a => [a.id, a])), porArt = {};
  const sus = sustituidos(raw);
  aps.forEach(a => {
    a.arts = new Set(a.o.arts.map(x => a.o.n + ':' + x)); a.arts.forEach(x => (porArt[x] = porArt[x] || []).push(a));
    const no = a.o.no || [], vis = new Set();
    if (a.o.n) ejsObj(a.o).forEach(e => { if (vis.has(e.key) || sus.has(e.key)) return; vis.add(e.key); const st = stEj(raw, e.key), hoja = e.tipo === 'hoja', act = hoja ? st.x !== 1 : ejActivo(e, st); a.l.push({ tipo: e.tipo, key: e.key, e: e, st: st, tema: a.tema, act: act, on: act && !no.includes(e.tipo) && (!hoja || !!a.o.hoja) }); });
  });
  const mejor = (cs, tema, min) => { const n = new Map(); cs.forEach(c => (porArt[c] || []).forEach(a => { if (tema === 'x' || a.tema === tema) n.set(a, (n.get(a) || 0) + 1); })); let m = null; n.forEach((v, a) => { if (!m || v > n.get(m)) m = a; }); return m && n.get(m) >= (min || 1) ? m : null; };
  const auto = (id, ti, tema, et) => { let a = por.get(id); if (!a) { a = { id: id, o: null, ti: ti, sub: '', tema: tema, et: et || '', l: [] }; por.set(id, a); aps.push(a); } return a; };
  const mete = (a, k) => a.l.push({ tipo: 'tj', key: k.id, st: k, tema: a.tema, act: !tjFuera(k.id), on: !tjFuera(k.id) && !(a.o && (a.o.no || []).includes('tj')), suelta: !a.o });
  const grupos = {}, libres = [];
  getTarjetas().forEach(k => { const a = k.ap && por.get(k.ap); if (a) mete(a, k); else if (etPropia(k.et)) (grupos[T(k.tema) + '|' + k.et] = grupos[T(k.tema) + '|' + k.et] || []).push(k); else libres.push(k); });
  Object.keys(grupos).sort((a, b) => a.localeCompare(b, 'es')).forEach(g => {
    const i = g.indexOf('|'), tema = g.slice(0, i), et = g.slice(i + 1), l = grupos[g], pr = aps.find(a => a.o && a.tema === tema && (a.o.ets || []).includes(et)), des = l.map(k => mejor(citasTj(k), tema)), n = new Map(); let m = null;
    des.forEach(a => { if (a) { n.set(a, (n.get(a) || 0) + 1); if (!m || n.get(a) > n.get(m)) m = a; } });
    const todo = pr || (m && n.get(m) >= l.length / 2 ? m : null);   // si al menos la mitad de una etiqueta cita un apartado, va entera ahí
    l.forEach((k, j) => mete(todo || des[j] || auto('et|' + g, et, tema, et), k));
  });
  libres.forEach(k => { const t = T(k.tema); mete(mejor(citasTj(k), t) || auto('s|' + t, 'Tarjetas sueltas', t), k); });
  getTarjetas().forEach(k => tjMas(k).forEach(t => { const a = mejor(citasTj(k), t) || auto('s|' + t, 'Tarjetas sueltas', t); if (!a.l.some(x => x.key === k.id)) mete(a, k); }));   // «También en»: la misma tarjeta y el mismo progreso
  getTablas().forEach(t => {
    const st = stEj(raw, t.key), tema = T(t.tema), a = (t.ap && por.get(t.ap)) || mejor((t.arts || []).map(x => t.n0 + ':' + x), tema, (t.arts || []).length / 2) || (t.mia || st.s ? auto('s|' + tema, 'Tarjetas sueltas', tema) : null); if (!a) return;
    a.l.push({ tipo: 'tabla', key: t.key, e: t, st: st, tema: a.tema, act: st.x !== 1, on: st.x !== 1 && !(a.o && (a.o.no || []).includes('tabla')) });
  });
  getPropios(raw).forEach(e => {
    const st = stEj(raw, e.key), tema = T(e.tema), a = (e.apId && por.get(e.apId)) || auto('s|' + tema, 'Tarjetas sueltas', tema);
    a.l.push({ tipo: e.tipo, key: e.key, e: e, st: st, tema: a.tema, act: st.x !== 1, on: st.x !== 1 && !(a.o && (a.o.no || []).includes(e.tipo)) });
  });
  aps.forEach(a => { if (!a.o && /^s\|/.test(a.id) && a.l.some(x => x.tipo !== 'tj')) a.ti = 'Material suelto'; });
  return aps;
}
const enSesion = aps => { const v = new Set(), out = []; aps.forEach(a => a.l.forEach(x => { if (x.on && !v.has(x.key)) { v.add(x.key); out.push(x); } })); return out; };
const todoLoMio = () => enSesion(arbol());
const enAmb = (t, a) => !a || t === a || (/^[IVX]+$/.test(a) && bloqueOf(t) === a);
const URG = { n: 0, d: 1 };
const nuevosHoy = l => l.filter(x => x.st.i === hoyISO()).length;
function armaSesion(lista, min, tope) {                             // primero lo fallado y lo dudoso; un tercio del tiempo queda para lo nuevo · tope: máximo de nuevos
  const c = cfgMe(), l0 = lista.filter(x => !c.no.includes(x.tipo));
  const rep = (alAzar() ? mezcla(l0) : l0).filter(x => tocaYa(x.st)).sort((a, b) => (URG[a.st.u] === undefined ? 2 : URG[a.st.u]) - (URG[b.st.u] === undefined ? 2 : URG[b.st.u]) || (a.st.s < b.st.s ? -1 : a.st.s > b.st.s ? 1 : 0));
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
const testsPend = (raw, a) => Object.values(raw).filter(e => e && !e.del && enAmb(e.tema || 'x', a)).length;
const hrefA = a => (!a ? '#hoy' : (/^[IVX]+$/.test(a) ? '#b/' : '#t/') + a);
const hrefAp = id => '#a/' + encodeURIComponent(id);
const veA = a => { location.hash = hrefA(a); };
const icono = d => { const s = el('span', 'mp-ic'); s.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'); return s; };   // dibujos fijos, no vienen de datos
const mins = l => Math.max(1, Math.round(l.reduce((s, x) => s + segs(x), 0) / 60));
const nuevosQuedan = todo => { const n = cfgMe().nuevos; return n < 0 ? undefined : Math.max(0, n - nuevosHoy(todo)); };
const alAzar = () => getPrefs().meAzar !== false;                    // Configurar > Al practicar: orden aleatorio (por defecto) o siempre el mismo
const armaLibre = l0 => { const l = alAzar() ? mezcla(l0) : l0, p = l.filter(x => tocaYa(x.st) || !x.st.s), b = p.length ? p : l, lim = minutos() * 60, out = []; let t = 0; for (const x of b) { t += segs(x); if (t > lim && out.length) break; out.push(x); } return out; };

/* ---------- pantallas ---------- */
const ULT = 'ma2_meult';                                            // último apartado abierto en este dispositivo
function renderHoy() {
  const box = $('me-hoy'), aps = arbol(); let a = null;
  if (apSel) { a = aps.find(x => x.id === apSel); if (!a) { apSel = ''; amb = ''; history.replaceState(null, '', '#hoy'); } else amb = a.tema; }
  box.replaceChildren(); $('me-cabeza').classList.toggle('hide', !!amb); $('me-tabs').classList.toggle('hide', !!amb);
  if (a) vistaAp(box, a); else if (amb) vistaBloque(box, aps); else vistaInicio(box, aps);
}
function migas(...l) { const n = el('nav', 'mp-migas'); n.setAttribute('aria-label', 'Estás en'); [['Memorizar', '#hoy']].concat(l).forEach(([t, h]) => { const x = el('a', '', t); x.href = h; n.append(x); }); return n; }
const codB = t => (t === 'x' ? 'Sin tema' : 'Bloque ' + bloqueOf(t));

function vistaInicio(box, aps) {
  const todo = enSesion(aps), s1 = armaSesion(todo, minutos(), nuevosQuedan(todo)), nue = s1.filter(x => !x.st.s).length, rep = s1.length - nue, h = el('section', 'mp-hoy'), iz = el('div', 'mp-hoy-a');
  if (!todo.length) iz.append(el('h2', 'mp-hoy-t', 'Empieza por un bloque'), el('p', 'mp-hoy-d', 'Entra en un tema, crea un apartado (por ejemplo, «Silencio administrativo») y practícalo con tarjetas, huecos, listas y tablas. Lo que toque repasar cada día saldrá aquí.'));
  else if (!s1.length) iz.append(el('h2', 'mp-hoy-t', 'Hoy ya está todo'), el('p', 'mp-hoy-d', 'No te queda ningún repaso. Si quieres seguir, entra en cualquier apartado y practica.'));
  else iz.append(el('p', 'mp-hoy-r', 'Hoy te toca'), el('h2', 'mp-hoy-t', plural(s1.length, 'ejercicio', 'ejercicios')), el('p', 'mp-hoy-d', [rep ? plural(rep, 'repaso', 'repasos') : '', nue ? plural(nue, 'nuevo', 'nuevos') : ''].filter(Boolean).join(' y ') + ', unos ' + plural(mins(s1), 'minuto', 'minutos')), boton('btn mp-ya', 'Empezar', () => empiezaSes(s1, 'Sesión de hoy')));
  h.append(iz); if (todo.some(x => x.st.s)) h.append(semana(todo)); box.append(h);
  let u = ''; try { u = localStorage.getItem(ULT) || ''; } catch (e) { /* sin almacenamiento */ } const ua = aps.find(a => a.id === u);
  if (ua) { const f = el('a', 'mp-sigue'); f.href = hrefAp(ua.id); f.dataset.b = bloqueOf(ua.tema) || 'x'; f.append(el('span', '', 'Lo último que abriste'), el('b', '', ua.ti), el('span', 'mp-cod', ua.tema === 'x' ? '' : codigoTema(ua.tema))); box.append(f); }
  if (busAmb !== '') { bus = ''; fil = ''; busAmb = ''; }
  const g = el('div', 'mp-bloques'), rs = el('div', 'hide'), cb = el('div', 'mp-bcab'), pinta = () => { g.classList.toggle('hide', !!bus); rs.classList.toggle('hide', !bus); rs.replaceChildren(); if (bus) rs.append(resultados(aps, bus, true)); };
  cb.append(el('h2', 'mp-h2', 'Bloques')); if (aps.length) cb.append(cajaBusca('Buscar en todo Memorizar', pinta)); box.append(cb);
  const dice = l => { const p = l.filter(a => a.o).length, t = l.filter(a => !a.o).reduce((s, a) => s + a.l.length, 0); return [p ? plural(p, 'apartado', 'apartados') : '', t ? plural(t, 'tarjeta suelta', 'tarjetas sueltas') : ''].filter(Boolean).join(' y '); };
  const pon = (id, num, tit, l, n) => {
    const c = cuenta(l), b = el('a', 'mp-bl'), tx = el('div', 'mp-bl-t'), d = el('p', 'mp-bl-d'); b.href = id === 'x' ? '#t/x' : '#b/' + id; b.dataset.b = id; tx.append(el('h3', '', tit));
    if (l.length) { d.append(el('span', '', n)); if (c.hoy) d.append(el('b', '', c.hoy + ' hoy')); tx.append(barra(c), d); } else { d.append(el('span', '', 'Sin material todavía')); tx.append(d); }
    b.append(el('span', 'mp-rn', num), tx); g.append(b);
  };
  _temario.bloques.forEach(b => { const x = aps.filter(a => bloqueOf(a.tema) === b.id); pon(b.id, b.id, b.titulo, enSesion(x), dice(x)); });
  const x = aps.filter(a => a.tema === 'x'); if (x.length) pon('x', '?', 'Sin tema', enSesion(x), dice(x));
  box.append(g, rs); if (bus) { pinta(); cb.scrollIntoView({ block: 'start' }); }
}
function semana(l) {                                                // repasos de los próximos 7 días, cada tramo con el color de su bloque
  const d = el('div', 'mp-sem'), g = el('div', 'mp-sem-g'), hoy = new Date(), dias = []; g.setAttribute('role', 'img');
  for (let i = 0; i < 7; i++) { const f = new Date(hoy); f.setDate(f.getDate() + i); const k = hoyISO(f), x = l.filter(y => y.st.s && (i ? y.st.s === k : y.st.s <= k)), b = {}; x.forEach(y => { const q = bloqueOf(y.tema) || 'x'; b[q] = (b[q] || 0) + 1; }); dias.push([i ? f.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '') : 'hoy', x.length, b]); }
  const mx = Math.max(1, ...dias.map(x => x[1])); g.setAttribute('aria-label', 'Repasos previstos: ' + dias.map(x => x[0] + ' ' + x[1]).join(', '));
  dias.forEach(([t, n, b]) => { const c = el('div', 'mp-dia'), col = el('span', 'mp-col'), p = el('span', 'mp-pila'); p.style.height = (n ? Math.max(6, n / mx * 100) : 0) + '%'; Object.keys(b).sort().reverse().forEach(q => { const i = el('i'); i.dataset.b = q; i.style.flexGrow = b[q]; p.append(i); }); col.append(p); c.append(el('b', '', n ? String(n) : ''), col, el('span', '', t)); g.append(c); });
  d.append(el('h3', '', 'Repasos de la semana'), g); return d;
}
function vistaBloque(box, aps) {                                    // un bloque entero, o solo uno de sus temas
  const esT = !/^[IVX]+$/.test(amb), bq = esT ? _temario.bloques.find(b => b.id === bloqueOf(amb)) : _temario.bloques.find(b => b.id === amb), mios = aps.filter(a => enAmb(a.tema, amb)), l = enSesion(mios), cab = el('header', 'mp-cab');
  cab.dataset.b = bq ? bq.id : 'x'; box.append(esT && bq ? migas(['Bloque ' + bq.id, '#b/' + bq.id]) : migas()); cab.append(el('span', 'mp-rn', bq ? bq.id : '?')); const tx = el('div', 'mp-cab-t'); tx.append(el('p', 'mp-cod', bq ? 'Bloque ' + bq.id : ''), el('h1', '', bq ? bq.titulo : 'Sin tema')); cab.append(tx); box.append(cab);
  if (busAmb !== amb) { bus = ''; fil = ''; busAmb = amb; }
  const f = el('div', 'mp-fil');
  if (bq) { const s = el('select'); s.setAttribute('aria-label', 'Tema del bloque ' + bq.id); s.append(new Option('Todos los temas', bq.id)); temasConGeneral(bq).forEach(t => { const n = aps.filter(a => a.tema === t.id && a.o).length; s.append(new Option(codigoTema(t.id) + ': ' + t.corto + (n ? ' (' + n + ')' : ''), t.id)); }); s.value = amb; s.addEventListener('change', () => veA(s.value)); f.append(s); }
  const s1 = armaSesion(l, minutos(), nuevosQuedan(enSesion(aps))), ls = s1.length ? s1 : armaLibre(l); if (l.length) f.append(boton('btn', 'Practicar ' + (!bq ? 'todo' : esT ? 'el tema' : 'el bloque') + ' (' + ls.length + ')', () => empiezaSes(ls, !bq ? 'Sin tema' : esT ? temaLabel(amb) : 'Bloque ' + bq.id))); if (esT && bq) f.append(boton(l.length ? 'btn ghost' : 'btn', 'Preparar con ChatGPT', () => abreMat(null, amb))); box.append(f);
  const cu = el('div'), re = el('div'), con = bq && !esT ? temasConGeneral(bq).filter(t => mios.some(a => a.tema === t.id)) : [];
  const pinta = () => {
    re.classList.toggle('hide', !!(bus || fil)); cu.replaceChildren(); if (bus) { cu.append(resultados(mios, bus, false)); return; }
    if (esT) { cu.append(grupos(mios, amb)); return; }
    let hay = false; con.forEach(t => { const x = mios.filter(a => a.tema === t.id); if (!x.some(pasaFil)) return; hay = true; const h = el('h2', 'mp-h2'), a = el('a', ''); a.href = '#t/' + t.id; a.append(el('span', 'mp-cod', codigoTema(t.id)), document.createTextNode(' ' + t.corto)); h.dataset.b = bq.id; h.append(a); cu.append(h, grupos(x, t.id)); }); if (!hay && fil) cu.append(el('p', 'mp-vacio', 'Nada coincide con lo que has elegido en «Mostrar».'));
  };
  if (esT && bq) box.append(el('h2', 'mp-h2', _temario.byId[amb].corto)); if (mios.length) box.append(herramientas(mios, pinta)); box.append(cu, re); pinta();
  if (esT) {
    if (!bq) return; const ac = el('div', 'mp-ac'); ac.append(boton('btn small ghost', 'Nuevo apartado', () => abreObj(null, { tema: amb }))); if (mios.some(a => a.o)) ac.append(boton('btn small ghost', 'Ordenar por PAC', () => abrePacs(amb))); re.append(ac);
    const mas = el('div', 'mp-mas'), ne = testsPend(getErr(), amb); if (ne) { const e = el('a', 'mp-fila'); e.href = 'test.html?t=errores&tema=' + encodeURIComponent(amb); e.append(el('b', '', 'Repasar tus fallos de tests de este tema'), el('span', 'fine', plural(ne, 'pregunta', 'preguntas'))); mas.append(e); } const sg = el('div'); mas.append(sg, comoSeHace()); re.append(mas); sugiere(sg, amb);
    return;
  }
  const sin = bq.temas.filter(t => !con.includes(t));
  if (sin.length) { const d = el('details', 'mp-sin'), s = el('summary', '', con.length ? 'Temas sin material (' + sin.length + ')' : 'Elige un tema para empezar'); d.open = !con.length; d.append(s); sin.forEach(t => { const a = el('a', 'mp-fila'); a.dataset.b = bq.id; a.href = '#t/' + t.id; a.append(el('span', 'mp-cod', codigoTema(t.id)), el('b', '', t.corto)); d.append(a); }); const mas = el('div', 'mp-mas'); mas.append(d); re.append(mas); }
}

/* ---------- ordenar, buscar y cambiar de vista ----------
   En un tema, los apartados van por PAC y, dentro, por ley y artículo. Las tarjetas que no están en ningún apartado van juntas en un solo renglón al final.
   Vista (meVis): '' fichas, 'l' lista, 'e' esquema. Búsqueda y filtro solo duran mientras sigues en el mismo sitio. */
let bus = '', fil = '', busAmb = '';
const PLEG = 'ma2_mepleg', pleg = new Set();                         // PAC cerrados y renglones de tarjetas abiertos; solo en este dispositivo
try { JSON.parse(localStorage.getItem(PLEG) || '[]').forEach(x => pleg.add(x)); } catch (e) { /* sin datos */ }
const guardaPleg = (k, v) => { if (v) pleg.add(k); else pleg.delete(k); try { localStorage.setItem(PLEG, JSON.stringify(Array.from(pleg))); } catch (e) { /* sin espacio */ } };
const normPac = s => { s = String(s || '').trim(); const m = /^(?:pac\s*)?0*(\d+)$/i.exec(s); return m ? 'PAC ' + m[1] : s; };
const pacDe = a => normPac(a.o && a.o.pac);
const subSin = a => (a.o ? subObj({ ...a.o, pac: '' }) : '');
const ordPac = (a, b) => (!a) - (!b) || a.localeCompare(b, 'es', { numeric: true });
const ordAp = (a, b) => { const p = x => (x.o && x.o.n ? [NORMAS.findIndex(z => z.n === x.o.n), parseInt(x.o.arts[0], 10) || 0] : [99, 0]), x = p(a), y = p(b); return x[0] - y[0] || x[1] - y[1] || a.ti.localeCompare(b.ti, 'es'); };
const pacsDe = l => Array.from(new Set(l.filter(a => a.o).map(pacDe))).sort(ordPac);
const pasaFil = a => { if (!fil) return true; if (fil.startsWith('p:')) return !!a.o && pacDe(a) === fil.slice(2); const c = cuenta(a.l.filter(x => x.on)); return fil === 'hoy' ? c.hoy > 0 : fil === 'flo' ? c.flo > 0 : c.nueva > 0; };
function cuentas(a, clase) { const n1 = {}, t = el('div', clase); a.l.forEach(x => { if (x.act && (x.tipo !== 'hoja' || x.e.propio)) n1[x.tipo] = (n1[x.tipo] || 0) + 1; }); TIPOS_ME.forEach(([k, no,, d]) => { if (!n1[k]) return; const s = el('span'); s.title = no; s.append(icono(d), document.createTextNode(String(n1[k]))); s.setAttribute('aria-label', plural(n1[k], ...PLU[k])); s.setAttribute('role', 'img'); t.append(s); }); return t; }
function ficha(a) {
  const c = cuenta(a.l.filter(x => x.on)), n = el('a', 'mp-ap'), h = el('div', 'mp-ap-h'), s = subSin(a); n.href = hrefAp(a.id); n.dataset.b = bloqueOf(a.tema) || 'x';
  h.append(el('h3', '', a.ti)); if (c.hoy) h.append(el('b', 'mp-n', c.hoy + ' hoy')); n.append(h); if (s) n.append(el('p', 'mp-ap-s', s)); n.append(cuentas(a, 'mp-ap-f'), barra(c)); return n;
}
function linea(a) {
  const c = cuenta(a.l.filter(x => x.on)), n = el('a', 'mp-li'), t = el('span', 'mp-li-t'), s = subSin(a); n.href = hrefAp(a.id); n.dataset.b = bloqueOf(a.tema) || 'x';
  t.append(el('b', '', a.ti)); if (s) t.append(el('span', '', s)); n.append(t, cuentas(a, 'mp-ap-f'), el('b', 'mp-n', c.hoy ? c.hoy + ' hoy' : ''), barra(c)); return n;
}
function esquema(a) {                                               // el apartado y, debajo, sus artículos y lo que has metido tú
  const w = el('div', 'mp-es'), t = el('a', 'mp-es-t', a.ti), u = el('ul'); t.href = hrefAp(a.id); w.dataset.b = bloqueOf(a.tema) || 'x'; w.append(t);
  if (a.o && a.o.n && a.o.arts.length) { const n = ARTS[a.o.n]; if (a.o.arts.length <= 20 && n && a.o.arts.some(x => n[x] && n[x].t)) a.o.arts.forEach(x => u.append(el('li', '', 'Art. ' + x + (n[x] && n[x].t ? '. ' + n[x].t : '')))); else u.append(el('li', '', subSin(a))); }
  const pr = a.l.filter(x => x.tipo !== 'tj' && (x.e.propio || x.tipo === 'tabla')), tj = a.l.filter(x => x.tipo === 'tj').length;
  pr.slice(0, 15).forEach(x => { const l = el('li'); l.append(icono(TIPOS_ME.find(q => q[0] === x.tipo)[3]), document.createTextNode(x.e.ti)); u.append(l); }); if (pr.length > 15) u.append(el('li', '', 'y ' + (pr.length - 15) + ' más')); if (tj) { const l = el('li'); l.append(icono(TIPOS_ME[0][3]), document.createTextNode(plural(tj, 'tarjeta', 'tarjetas'))); u.append(l); }
  if (u.children.length) w.append(u); return w;
}
function pintaAps(l) { const v = getPrefs().meVis || '', g = el('div', v === 'l' ? 'mp-lista' : v === 'e' ? 'mp-esq' : 'mp-aps'); l.forEach(a => g.append((v === 'l' ? linea : v === 'e' ? esquema : ficha)(a))); return g; }
const tituloPac = (tema, p) => { const v = p && memoRaw()['g:' + tema + '|' + p]; return v && !v.del ? v.ti || '' : ''; };   // título propio de un PAC: «g:<tema>|<PAC>»
function tuerca(nom, fn) { const b = boton('mp-tu', '', e => { e.preventDefault(); e.stopPropagation(); fn(); }); b.title = nom; b.setAttribute('aria-label', nom); b.append(icono('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>')); return b; }
function ajustaPac(g, tema, p) {                                    // se abre debajo del nombre del PAC, sin salir de la pantalla
  const ya = g.querySelector('.mp-aj'); if (ya) { ya.remove(); return; } g.open = true;
  const f = el('form', 'mp-aj'), campo = (t, v, ph, n) => { const l = el('label', 'bf-f', t + ' '), i = el('input'); i.type = 'text'; i.maxLength = n; i.value = v; i.placeholder = ph; l.append(i); f.append(l); return i; };
  const iti = campo('Título', tituloPac(tema, p), 'Recursos y revisión de oficio', 60), inu = campo('PAC', p.replace(/^PAC (\d+)$/, '$1'), '5', 30), ac = el('div', 'tj-fila'), ok = el('button', 'btn small', 'Guardar'); ok.type = 'submit';
  ac.append(ok, boton('btn small ghost', 'Cancelar', () => f.remove()), boton('btn small ghost', 'Mover apartados a otro PAC', () => abrePacs(tema))); f.append(ac);
  f.addEventListener('submit', e => {
    e.preventDefault(); const n = normPac(inu.value), ti = iti.value.trim(), me = memoRaw(), t = nowT(), k = x => 'g:' + tema + '|' + x;
    if (n !== p) { getObjetivos().filter(o => (o.tema || '') === tema && normPac(o.pac) === p).forEach(o => { me['o:' + o.id] = { ...me['o:' + o.id], pac: n, t: t }; }); if (me[k(p)]) me[k(p)] = { del: true, t: t }; if (fil === 'p:' + p) fil = ''; }
    if (n) { const v = me[k(n)]; if (ti) me[k(n)] = { ti: ti, t: t }; else if (n === p && v && !v.del) me[k(n)] = { del: true, t: t }; }
    jset(localStorage, LS.memo, me); scheduleSync(); renderHoy();
  });
  g.querySelector('summary').after(f); iti.focus();
}
function practicaGr(l, nom) { const x = armaLibre(enSesion(l)), b = boton('mini', 'Practicar', e => { e.preventDefault(); e.stopPropagation(); empiezaSes(x, nom); }); b.disabled = !x.length; b.setAttribute('aria-label', 'Practicar ' + nom); return b; }
function conRevision(l, tema, p, ti) {                              // los apartados de un PAC y, debajo, revisarlos todos de una vez
  const w = el('div'); w.append(pintaAps(l)); if (!p || tema === 'x') return w;
  const b = boton('btn small ghost mp-rev', 'Revisar todo el ' + (/^PAC /.test(p) ? p : 'grupo «' + p + '»') + ' con ChatGPT', () => abreMat(null, tema, true, { p: p, ti: ti, l: arbol().filter(a => a.o && a.tema === tema && pacDe(a) === p).sort(ordAp) }));
  if (l.some(a => propiosDe(a).length)) w.append(b); return w;
}
function grupos(aps, tema) {                                        // los apartados de un tema: por PAC y, al final, el renglón de las tarjetas
  const w = el('div', 'mp-grs'), l = aps.filter(pasaFil), pr = l.filter(a => a.o).sort(ordAp), tj = l.filter(a => !a.o).sort((a, b) => /^s\|/.test(a.id) - /^s\|/.test(b.id) || a.ti.localeCompare(b.ti, 'es', { numeric: true })), pacs = pacsDe(pr), b = bloqueOf(tema) || 'x';
  const pliega = (cls, k, abre, tit, nom, sub, gr, cont, aj) => {
    const d = el('details', 'mp-gr ' + cls), s = el('summary'), c = cuenta(enSesion(gr)), t = el('span', 'mp-gr-t'); d.dataset.b = b; d.open = abre;
    const q = el('span', 'mp-gr-n'); if (cls === 'pac') t.append(el('b', 'mp-gr-p', tit)); if (nom) q.append(el('b', '', nom)); q.append(el('span', '', sub)); t.append(q); s.append(t); if (c.hoy) s.append(el('b', 'mp-n', c.hoy + ' hoy')); if (aj) s.append(aj); s.append(practicaGr(gr, tit)); d.append(s, cont); s.addEventListener('click', () => setTimeout(() => guardaPleg(k, cls === 'tj' ? d.open : !d.open), 0)); return d;
  };
  if (pacs.length === 1 && !pacs[0]) w.append(pintaAps(pr));
  else pacs.forEach(p => { const x = pr.filter(a => pacDe(a) === p), k = tema + '|' + p; const ti = tituloPac(tema, p), g = pliega('pac', k, !!fil || !pleg.has(k), p || 'Sin PAC', ti, plural(x.length, 'apartado', 'apartados'), x, conRevision(x, tema, p, ti), p !== undefined && tema !== 'x' ? tuerca(p ? 'Ajustes de ' + p : 'Poner PAC a estos apartados', () => (p ? ajustaPac(g, tema, p) : abrePacs(tema))) : null); w.append(g); });
  if (tj.length) { const k = tema + '|tj', n = tj.reduce((s, a) => s + a.l.length, 0), otro = tj.some(a => a.l.some(x => x.tipo !== 'tj')); w.append(pliega('tj', k, pleg.has(k), 'Tarjetas sueltas', otro ? 'Tarjetas y material suelto' : 'Tarjetas sueltas', n + (otro ? ' ejercicios' : n === 1 ? ' tarjeta' : ' tarjetas') + (tj.length > 1 ? ' en ' + tj.length + ' grupos' : ''), tj, (() => { const g = el('div', 'mp-lista'); tj.forEach(a => g.append(linea(a))); return g; })())); }
  if (!l.length) w.append(el('p', 'mp-vacio', fil ? 'Nada coincide con lo que has elegido en «Mostrar».' : 'Todavía no hay nada en este tema.')); return w;
}

/* buscar: apartados, tu material, tus tarjetas y el texto de los artículos de tus apartados */
function encuentra(aps, q) {
  const ps = plano(q).split(' ').filter(Boolean), T = s => plano(s), va = s => { const t = T(s); return ps.every(p => t.includes(p)); }, na = /^(?:art(?:[íi]culo|\.)?\s*)?(\d+(?:\s*(?:bis|ter))?)$/i.exec(q.trim()), art = na ? na[1].toLowerCase().replace(/\s+/g, ' ') : '';
  const r = { aps: [], mat: [], tj: [], ley: [] }, vis = new Set(), esArt = s => new RegExp('(?:^|[^0-9])' + art.replace(' ', '\\s+') + '(?![0-9])').test(s); if (!ps.length) return r;
  aps.forEach(a => {
    if (art ? !!a.o && a.o.arts.includes(art) : va(a.ti + ' ' + (a.o ? subObj(a.o) : ''))) r.aps.push(a);
    a.l.forEach(x => { if (vis.has(x.key)) return; const e = x.e, tx = x.tipo === 'tj' ? x.st.p + ' ' + x.st.r + ' ' + (x.st.et || '') : e.propio || x.tipo === 'tabla' ? e.ti + ' ' + e.x.replace(/\[\[|\]\]/g, '') + ' ' + (e.mn || '') : ''; if (!tx) return; vis.add(x.key); if (art ? esArt(tx) : va(tx)) (x.tipo === 'tj' ? r.tj : r.mat).push({ a: a, x: x }); });
    if (a.o && a.o.n && ARTS[a.o.n]) a.o.arts.forEach(n => { const k = a.o.n + ':' + n, y = ARTS[a.o.n][n]; if (vis.has(k) || !y) return; vis.add(k); if (art ? n === art : va('art ' + n + ' ' + y.t + ' ' + y.p.join(' '))) r.ley.push({ a: a, n: a.o.n, art: n, y: y }); });
  }); return r;
}
function resultados(aps, q, todo) {
  const w = el('div', 'mp-res'), r = encuentra(aps, q), n = r.aps.length + r.mat.length + r.tj.length + r.ley.length, ps = plano(q).split(' ').filter(Boolean);
  w.append(el('p', 'mp-mres', n ? plural(n, 'resultado', 'resultados') + '.' : 'Nada con «' + q + '»' + (todo ? '.' : ' aquí.'))); if (!todo) w.append(boton('mini', 'Buscar en todo Memorizar', () => { bus = q; fil = ''; busAmb = ''; location.hash = '#hoy'; }));
  const sitio = a => [a.tema === 'x' ? 'Sin tema' : codigoTema(a.tema), pacDe(a), a.ti].filter(Boolean).join(', ');
  const sec = (t, l, f) => { if (!l.length) return; w.append(el('h3', 'mp-res-h', t + ' (' + l.length + ')')); const c = el('div'), mas = boton('btn small ghost', '', () => pon()); let i = 0; const pon = () => { l.slice(i, i + 15).forEach(x => c.append(f(x))); i += 15; mas.textContent = 'Ver más (' + (l.length - i) + ')'; mas.classList.toggle('hide', i >= l.length); }; w.append(c, mas); pon(); };
  const fila = (tit, a, cuerpo, ac) => { const d = el('details', 'mp-re'), s = el('summary'); d.dataset.b = bloqueOf(a.tema) || 'x'; s.append(el('b', '', tit), el('span', '', sitio(a))); d.append(s); d.addEventListener('toggle', () => { if (!d.open || d.children.length > 1) return; const c = el('div', 'mp-re-c'), f = el('div', 'tj-fila'), i = el('a', 'mini', 'Ir al apartado'); i.href = hrefAp(a.id); cuerpo(c); f.append(...ac, i); c.append(f); d.append(c); }); return d; };
  const ver = x => c => { if (x.tipo === 'tj') c.append(mdHtml(x.st.r, true, normaTj(x.st))); else if (x.tipo === 'tabla') { const t = el('div', 'mp-mtab'); t.append(vistaTabla(x.e.x)); c.append(t); } else x.e.x.replace(/\[\[|\]\]/g, '').split('\n').forEach(p => c.append(x.tipo === 'lista' ? mdInline(el('p', 'md'), p) : el('p', '', p))); };
  sec('Apartados', r.aps, a => { const f = linea(a); if (!todo || a.tema !== 'x') f.querySelector('.mp-li-t').append(el('span', '', [a.tema === 'x' ? '' : codigoTema(a.tema), pacDe(a)].filter(Boolean).join(', '))); return f; });
  sec('Tus ejercicios', r.mat, o => fila(o.x.e.ti, o.a, ver(o.x), [boton('mini', 'Practicar', () => empiezaSes([o.x], o.x.e.ti))]));
  sec('Artículos', r.ley, o => { const b = boton('mini', 'Ver entero', () => abreArticulo(zDe(o.n), o.art, b, null)); return fila('Art. ' + o.art + ', ' + zDe(o.n).corto + (o.y.t ? '. ' + o.y.t : ''), o.a, c => { const p = o.y.p.filter(s => { const t = plano(s); return ps.every(x => t.includes(x)); }); (p.length ? p : o.y.p).slice(0, 3).forEach(s => c.append(el('p', '', s.replace(/^§\s*/, '')))); }, [b]); });
  sec('Tarjetas', r.tj, o => fila(o.x.st.p, o.a, ver(o.x), [boton('mini', 'Editar', () => abreTj(o.x.st)), boton('mini', 'Practicar', () => empiezaSes([o.x], 'Tarjeta'))])); return w;
}
function cajaBusca(txt, pinta) { const i = el('input', 'mp-bus'); i.type = 'search'; i.placeholder = txt; i.autocomplete = 'off'; i.setAttribute('aria-label', txt); i.value = bus; let t = 0; i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { bus = i.value.trim(); pinta(); }, 180); }); return i; }
const elige = (nom, ops, v, fn) => { const l = el('label', 'mp-sel', nom + ' '), s = el('select'); ops.forEach(([t, x]) => s.append(new Option(t, x))); s.value = v; if (s.selectedIndex < 0) s.value = ''; s.addEventListener('change', () => fn(s.value)); l.append(s); return l; };
function herramientas(aps, pinta) {                                 // una sola fila: buscar, qué mostrar y cómo verlo
  const f = el('div', 'mp-her'), esT = !/^[IVX]+$/.test(amb), pacs = esT ? pacsDe(aps).filter(Boolean) : [];
  f.append(cajaBusca(esT ? 'Buscar en este tema' : 'Buscar en este bloque', pinta), elige('Mostrar', [['Todo', ''], ['Con repasos hoy', 'hoy'], ['Lo que me cuesta', 'flo'], ['Sin empezar', 'nue']].concat(pacs.map(p => { const t = tituloPac(amb, p); return ['Solo ' + p + (t ? ': ' + t : ''), 'p:' + p]; })), fil, v => { fil = v; pinta(); }), elige('Vista', [['Fichas', ''], ['Lista', 'l'], ['Esquema', 'e']], getPrefs().meVis || '', v => { setPref('meVis', v); pinta(); })); return f;
}

/* poner el PAC de todos los apartados de un tema de una vez */
let pacTema = '';
function abrePacs(tema) {
  const w = $('r-l'), l = arbol().filter(a => a.o && a.tema === tema).sort((a, b) => ordPac(pacDe(a), pacDe(b)) || ordAp(a, b)); w.replaceChildren(); $('r-sub').textContent = temaLabel(tema) + '. Escribe solo el número; los que compartan PAC irán juntos.';
  l.forEach(a => { const f = el('label', 'mp-op'), t = el('span'), i = el('input'); t.append(el('b', '', a.ti), el('span', '', subSin(a))); i.type = 'text'; i.maxLength = 30; i.value = pacDe(a).replace(/^PAC (\d+)$/, '$1'); i.placeholder = 'PAC'; i.dataset.id = a.id; i.setAttribute('aria-label', 'PAC de ' + a.ti); f.append(t, i); w.append(f); });
  abreForm('r-form', null); pacTema = tema;
}
$('r-form').addEventListener('submit', e => { e.preventDefault(); $('r-l').querySelectorAll('input').forEach(i => { const v = normPac(i.value), o = getObjetivos().find(x => x.id === i.dataset.id); if (o && (o.pac || '') !== v) guardaMemo('o:' + o.id, { pac: v }); }); sal(); });

/* un apartado: todas las formas de estudiar lo mismo, en un solo sitio */
const abiertos = new Set();
function vistaAp(box, a) {
  try { localStorage.setItem(ULT, a.id); } catch (e) { /* sin espacio */ }
  const l = a.l.filter(x => x.on), c = cuenta(l), cab = el('header', 'mp-cab ap'), tx = el('div', 'mp-cab-t'), b = bloqueOf(a.tema); cab.dataset.b = b || 'x';
  box.append(b ? migas(['Bloque ' + b, '#b/' + b], [codigoTema(a.tema), '#t/' + a.tema]) : migas(['Sin tema', '#t/x']));
  tx.append(el('h1', '', a.ti)); if (a.sub) tx.append(el('p', 'mp-ap-s', a.sub)); cab.append(tx);
  const ls = armaLibre(l); if (ls.length) cab.append(boton('btn mp-ya', 'Practicar todo mezclado', () => empiezaSes(mezcla(ls), a.ti))); box.append(cab);
  if (a.o && a.o.n && sinNorma.has(a.o.n)) box.append(el('p', 'bib-msg', 'No he podido cargar el texto de esta norma. Conéctate y recarga la página.'));
  if (l.length) { const p = el('div', 'mp-prog'); p.append(barra(c), el('p', 'fine', [c.recordada + ' de ' + c.n + ' recordados', c.practicada ? c.practicada + ' en marcha' : '', c.hoy ? c.hoy + ' para hoy' : ''].filter(Boolean).join(', ') + '.')); box.append(p); }
  const w = el('div', 'mp-modos'); w.dataset.b = b || 'x'; let hay = 0;
  TIPOS_ME.forEach(([k, t, d, ic]) => {
    const todos = a.l.filter(x => x.tipo === k), x = todos.filter(y => y.act); if (!todos.length) return; hay++;
    const f = el('section', 'mp-modo'), r = el('div', 'mp-modo-r'), tt = el('div', 'mp-modo-t'), ck = a.id + '|' + k, det = el('div', 'mp-det hide'), hoy = x.filter(y => tocaYa(y.st)).length;
    tt.append(el('h2', '', t), el('p', 'fine', d)); r.append(icono(ic), tt, el('span', 'mp-cu', String(x.length) + (hoy ? ' (' + hoy + ' hoy)' : '')));
    const ver = boton('btn small ghost', '', () => { if (abiertos.has(ck)) abiertos.delete(ck); else abiertos.add(ck); pinta(); }), pinta = () => { const on = abiertos.has(ck); ver.textContent = on ? 'Ocultar' : 'Ver'; ver.setAttribute('aria-expanded', String(on)); ver.setAttribute('aria-label', (on ? 'Ocultar ' : 'Ver ') + t.toLowerCase()); det.classList.toggle('hide', !on); det.replaceChildren(); if (on) detalle(det, a, k, todos); };
    const ac = el('div', 'mp-modo-b'), pr = boton('btn small', 'Practicar', () => empiezaSes(armaLibre(x), a.ti + ': ' + t.toLowerCase())); pr.disabled = !x.length; pr.setAttribute('aria-label', 'Practicar ' + t.toLowerCase()); ac.append(ver, pr); r.append(ac); r.addEventListener('click', e => { if (!e.target.closest('button')) ver.click(); }); f.append(r, det); w.append(f); pinta();
  });
  box.append(w); if (!hay) w.append(el('p', 'mp-vacio', 'Este apartado está vacío. Pulsa «Preparar con ChatGPT», añade tú el material o edítalo para indicar sus artículos: la web saca de ellos los huecos y las listas.'));
  const cot = panelCoteja(a); if (cot) box.append(cot);
  const pie = el('div', 'mp-ac'), menu = (t, ops) => { const d = el('details', 'mp-menu'), q = el('div'); d.append(el('summary', 'btn small ghost', t)); ops.forEach(o => q.append(o)); d.append(q); return d; };
  pie.append(boton('btn small', 'Preparar con ChatGPT', () => abreMat(a)));
  if (a.l.length) pie.append(boton('btn small ghost', 'Revisar con ChatGPT', () => abreMat(a, '', true)));
  pie.append(menu('Añadir material', [boton('', 'Importar tarjetas de un archivo', () => abreImp(a)), boton('', 'Pegar varias tarjetas', () => abreLote(a)), boton('', 'Escribir una tarjeta', () => abreTj(null, a)), boton('', 'Escribir huecos, una lista o una hoja', () => abrePropio(null, a)), boton('', 'Pegar una tabla', () => abreTabla(null, a))]));
  if (a.o) {
    const ops = [el('p', 'fine', 'Qué entra al practicar todo mezclado y en la sesión de cada día')];
    TIPOS_ME.forEach(([k, t]) => { if (!a.l.some(x => x.tipo === k)) return; const q = el('label'), x = el('input'); x.type = 'checkbox'; x.checked = !(a.o.no || []).includes(k) && (k !== 'hoja' || !!a.o.hoja || a.l.some(y => y.tipo === 'hoja' && y.on)); x.addEventListener('change', () => { const no = new Set(a.o.no || []); if (x.checked) no.delete(k); else no.add(k); a.o.no = Array.from(no); const p = { no: a.o.no }; if (k === 'hoja') p.hoja = a.o.hoja = x.checked ? 1 : 0; guardaMemo('o:' + a.id, p); cfgAb = true; renderHoy(); cfgAb = false; }); q.append(x, document.createTextNode(t)); ops.push(q); });
    ops.push(boton('', 'Cambiar nombre, tema o artículos', () => abreObj(a.o)));
    const bB = boton('ko', 'Quitar este apartado', () => {}); confirma(bB, '¿Seguro? Tus tarjetas no se borran', () => { const t = a.tema; tira('o', a.id); veA(t); }); ops.push(bB);
    const m = menu('Configurar apartado', ops); m.open = cfgAb; pie.append(m);
  } else if (a.et) pie.append(boton('btn small ghost', 'Cambiar nombre o añadir artículos', () => abreObj(null, { ti: a.ti, tema: a.tema === 'x' ? '' : a.tema, ets: [a.et] })));
  const mas = el('div', 'mp-mas'); mas.append(comoSeHace()); box.append(pie, mas);
}
let cfgAb = false;                                                  // al marcar una casilla se repinta la pantalla: el menú sigue abierto
document.addEventListener('click', e => { document.querySelectorAll('.mp-menu[open]').forEach(d => { if (!d.contains(e.target) && e.target.isConnected) d.open = false; }); });
const corta = s => (s.length > 85 ? s.slice(0, 85).replace(/\s+\S*$/, '') + '…' : s);
const NIV = { nueva: ['Sin empezar', 'nueva'], practicada: ['Practicado', 'aprendiendo'], recordada: ['Recordado', 'dominada'] };
function detalle(det, a, k, l) {
  if (k === 'tj') { const g = el('div', 'fc-grid'); let n = 0; const mas = boton('btn small ghost', '', () => pon()), pon = () => { l.slice(n, n + 12).forEach(x => g.append(itemTj(x.st))); n += 12; mas.textContent = 'Ver más (' + (l.length - n) + ')'; mas.classList.toggle('hide', n >= l.length); }; det.append(g, mas); pon(); return; }
  if (k === 'tabla') { l.forEach(x => { const f = el('div', 'me-fila'), nv = NIV[nivel(x.st)]; const q = el('label', 'mp-ej'), i = el('input'); i.type = 'checkbox'; i.checked = x.act; i.addEventListener('change', () => { guardaMemo('e:' + x.key, { x: i.checked ? 0 : 1 }); renderHoy(); }); q.append(i, el('b', '', x.e.ti)); f.append(q, el('span', 'fc-st fc-st-' + nv[1], nv[0]), boton('mini', 'Practicar', () => empiezaSes([x], x.e.ti))); f.append(boton('mini', 'Editar', () => abreTabla(x.e))); det.append(f); }); return; }
  const pr = l.filter(x => x.e.propio); l = l.filter(x => !x.e.propio);
  pr.forEach(x => { const f = el('div', 'me-fila'), q = el('label', 'mp-ej'), i = el('input'), nv = NIV[nivel(x.st)], tx = el('span', '', x.e.ti); i.type = 'checkbox'; i.checked = x.act; i.addEventListener('change', () => { guardaMemo('e:' + x.key, { x: i.checked ? 0 : 1 }); renderHoy(); }); tx.append(el('span', 'mp-tuyo', ' (tuyo)')); q.append(i, tx); f.append(q); if (x.st.s) f.append(el('span', 'fc-st fc-st-' + nv[1], nv[0])); f.append(boton('mini', 'Editar', () => abrePropio(x.e)), boton('mini', 'Practicar', () => empiezaSes([x], x.e.ti))); det.append(f); });
  if (l.length) det.append(el('p', 'fine', k === 'huecos' ? 'Lo marcado entra al practicar. Con «Elegir huecos» decides tú qué palabras se tapan.' : 'Lo marcado entra al practicar.'));
  l.forEach(x => {
    const e = x.e, st = x.st, f = el('div', 'me-fila'), q = el('label', 'mp-ej'), i = el('input'), nv = NIV[nivel(st)], t = ARTS[e.n][e.art].t; i.type = 'checkbox'; i.checked = x.act;
    i.addEventListener('change', () => { guardaMemo('e:' + e.key, { x: i.checked ? 0 : 1 }); if (i.checked && k === 'huecos' && !huecosDe(e, stEj(memoRaw(), e.key)).some(h => h.length)) { abreAjuste(e, ok => { if (!ok) guardaMemo('e:' + e.key, { x: 1 }); renderHoy(); }); return; } renderHoy(); });
    q.append(i, el('span', '', 'Art. ' + e.art + (e.ap ? '.' + e.ap : '') + (k === 'lista' ? ', ' + e.items.length + ' elementos' : '') + (k === 'huecos' ? ': «' + corta(e.ps[0].t.replace(RE_APART, '')) + '»' : t ? '. ' + t : ''))); f.append(q);
    if (x.act && st.s) f.append(el('span', 'fc-st fc-st-' + nv[1], nv[0])); if (st.fl) f.append(el('span', 'fine', 'Te faltó: ' + st.fl.split('').join(', ')));
    if (k === 'huecos') f.append(boton('mini', 'Elegir huecos', () => abreAjuste(e, () => renderHoy()))); f.append(boton('mini', 'Editar', () => editaLey(x, a))); if (k !== 'huecos' || huecosDe(e, st).some(h => h.length)) f.append(boton('mini', 'Practicar', () => empiezaSes([x], 'Artículo ' + e.art))); det.append(f);
  });
}
/* partes de las leyes de este tema, para crear un apartado con un toque */
const NORMAS_TEMA = {}; NORMAS.filter(z => ART_TXT.has(z.n)).forEach(z => { (NORMAS_TEMA[z.bloque] = NORMAS_TEMA[z.bloque] || []).push(z.n); });
let sugAb = false; const leyAb = new Set();
async function sugiere(box, tema) {
  const ns = NORMAS_TEMA[bloqueOf(tema)] || [], extra = tema === 'I-8' ? ['lrjsp'] : [], out = [];
  for (const n of ns.concat(extra)) { try { const e = await cargaEstr(n); await cargaNorma(n); const ts = e.titulos.filter(t => temaDeArt(n, t.desde) === tema); if (ts.length) out.push([n, ts]); } catch (e) { /* sin conexión */ } }
  if (!box.isConnected || amb !== tema || apSel || !out.length) return;
  const mis = {}; getObjetivos().forEach(o => o.arts.forEach(a => { mis[o.n + ':' + a] = 1; }));
  const D = el('details', 'mp-sin'); D.open = sugAb; D.addEventListener('toggle', () => { sugAb = D.open; }); D.append(el('summary', '', 'Crear un apartado desde una ley'), el('p', 'fine', 'La web saca de cada parte las listas y los plazos. Elige solo lo que tengas que saberte.')); box.append(D);
  out.forEach(([n, ts]) => {
    const L = el('details', 'mp-lb'), parte = s => { const m = /^((?:T[íi]tulo|Cap[íi]tulo|Secci[óo]n)\s+\S+?)\.\s+(.+)$/.exec(s); return m ? [m[1], m[2]] : ['', s]; }; L.open = out.length === 1 || leyAb.has(tema + n); L.addEventListener('toggle', () => { if (L.open) leyAb.add(tema + n); else leyAb.delete(tema + n); }); L.append(el('summary', 'mp-ley', zDe(n).corto)); D.append(L);
    ts.forEach(t => {
      const G = el('div', 'mp-lg'), con = t.grupos && t.grupos.length; if (con) { const h = el('h4', 'mp-lt'), p = parte(t.titulo); if (p[0]) h.append(el('span', '', p[0])); h.append(document.createTextNode(p[1])); L.append(h); G.classList.add('sub'); } L.append(G);
      (t.grupos && t.grupos.length ? t.grupos : [t]).forEach(g => {
        const arts = leeArts(g.desde === g.hasta ? String(g.desde) : g.desde + ' a ' + g.hasta, Object.keys(ARTS[n])).arts, ya = arts.length && arts.every(a => mis[n + ':' + a]), f = el('div', 'me-fila');
        const p = parte(g.titulo), nb = el('b', '', p[1]); if (p[0]) nb.prepend(el('span', '', p[0])); f.append(nb, el('span', 'fine', arts.length === 1 ? 'Art. ' + arts[0] : 'Arts. ' + g.desde + ' a ' + g.hasta));
        if (ya) f.append(el('span', 'fc-st fc-st-dominada', 'Añadido')); else f.append(boton('mini', 'Elegir', () => abreObj(null, { n: n, arts: arts, tema: tema, ti: g.titulo.replace(/^(?:T[íi]tulo|Cap[íi]tulo|Secci[óo]n)\s+\S+?\.\s+/, '') }))); G.append(f);
      });
    });
  });
}

/* ---------- material propio: huecos, listas y hojas que escribes tú o que prepara ChatGPT ----------
   Se guarda en LS.memo como «p:<id>»: { k: 'huecos' | 'lista' | 'hoja', ti, x: texto, mn: mnemotecnia, pi: pistas, tema, ap, cr }; el progreso, en «e:propio:<id>:T».
   En el texto, lo que va entre [[ ]] se tapa. En una lista hay un elemento por línea, con su letra delante si la tiene («- G: Miembros del Gobierno»). */
const RE_HUECO = /\[\[\s*([^\[\]]+?)\s*\]\]/g;
function leeHuecos(x) {                                             // texto con [[ ]] -> párrafos sin marcas y posición de cada hueco
  const ps = [], hs = [];
  String(x || '').split(/\n+/).map(s => s.trim()).filter(Boolean).forEach(s => { let t = '', pos = 0, m; const h = []; RE_HUECO.lastIndex = 0; while ((m = RE_HUECO.exec(s))) { t += s.slice(pos, m.index); h.push([t.length, t.length + m[1].length]); t += m[1]; pos = m.index + m[0].length; } t += s.slice(pos); ps.push({ t: t, i: ps.length }); hs.push(h); });
  return { ps: ps, hs: hs, n: hs.reduce((s, h) => s + h.length, 0) };
}
function leeItems(x) {                                              // «- G: texto», «a) texto», «1. texto» o «- texto»
  return String(x || '').split('\n').map(s => s.trim()).filter(Boolean).map((s, i) => {   // la letra o el número pueden ir con formato: «**a)** texto»
    const t = s.replace(/^[-*•–]\s+/, ''), pre = /^(?:\*\*|==|\+\+|~~|\{[ravngp]\||\*(?!\s))*/.exec(t)[0];
    const m = /^(\p{L}|\d{1,2})((?:\*|=|\+|~|\})*)\s*(?:[:)]|\.(?=\s|\*|=|\+|~|\}))((?:\*|=|\+|~|\})*)\s*(\S.*)$/u.exec(t.slice(pre.length));
    return { l: m ? m[1] : String(i + 1), t: m ? (pre ? (m[2] || m[3] ? m[4] : pre + m[4]) : m[3] + m[4]) : t, letra: !!m && !/\d/.test(m[1]) };
  });
}
function ejPropio(id, v) {
  const e = { propio: true, id: id, tipo: v.k, ti: v.ti || '', x: v.x || '', mn: v.mn || '', pi: v.pi || [], tema: v.tema || '', apId: v.ap || '', n: '', art: '', ap: '', auto: true, key: 'propio:' + id + ':T' };
  if (v.k === 'lista') { e.items = leeItems(v.x); e.lead = v.ti; } else { const h = leeHuecos(v.x); e.ps = h.ps; e.hs = h.hs; e.ln = h.ps.reduce((s, p) => s + p.t.length, 0); }
  return e;
}
const getPropios = raw => Object.entries(vivos(raw)).filter(([k, v]) => k.startsWith('p:') && ['huecos', 'lista', 'hoja'].includes(v.k)).sort((a, b) => (a[1].cr || 0) - (b[1].cr || 0)).map(([k, v]) => ejPropio(k.slice(2), v));
const artT = e => (e.n && ARTS[e.n] && ARTS[e.n][e.art] ? ARTS[e.n][e.art].t : '');
const bqDe = x => (x.e.n ? zDe(x.e.n).bloque : bloqueOf(x.e.tema) || 'x');

/* pistas: hasta tres por ejercicio, de menos a más ayuda. La mnemotecnia de una lista es siempre la primera */
const MAXPI = 3;
const limpiaPi = l => l.map(s => s.trim()).filter(Boolean).slice(0, MAXPI).map(s => s.slice(0, 300));
const pistasPropias = (x, st) => (x.tipo === 'tj' ? st.pi : x.e.propio || x.e.mia ? x.e.pi : st.pi || (st.mn ? [st.mn] : [])) || [];
function guardaPistas(x, l) {
  if (x.tipo === 'tj') { const raw = tarjetasRaw(); if (raw[x.key]) { raw[x.key] = { ...raw[x.key], pi: l, t: nowT() }; jset(localStorage, LS.tarjetas, raw); scheduleSync(); } }
  else if (x.e.propio) { guardaMemo('p:' + x.e.id, { pi: l }); x.e.pi = l; } else if (x.e.mia) { guardaMemo('b:' + x.e.id, { pi: l }); x.e.pi = l; } else guardaMemo('e:' + x.key, { pi: l, mn: '' });
}
const ICO_LEY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 5 7.200 4.700 4 5v13c3.200-.3 6 0 8 1.500 2-1.500 4.800-1.800 8-1.500V5c-3.200-.3-6 0-8 1.500zM12 6.500v13"/></svg>';
const ICO_BOMBILLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 21h4M8.6 14.2a6 6 0 1 1 6.8 0c-.6.5-.9 1-.9 1.8h-5c0-.8-.3-1.3-.9-1.8z"/></svg>';
function cajaPistas(x) {                                            // bombilla (la coloca quien llama, abajo a la derecha) y un panel que enseña las pistas de una en una; después de responder, añadirlas o cambiarlas
  const w = el('div', 'mp-pis'); x.pis = 0;
  const l = () => (x.e && x.e.mn ? ['Mnemotecnia: ' + x.e.mn] : []).concat(pistasPropias(x, estadoDe(x) || {}));
  const ls = l(); if (ls.length) {
    const p = el('div', 'mp-pi hide'), cab = el('p', 'mp-pi-n'), tx = el('p', 'mp-pi-t'), ac = el('div', 'mp-pi-ac'); let i = 0;
    const pinta = () => { x.pis = Math.max(x.pis, i + 1); cab.textContent = 'Pista ' + (i + 1) + ' de ' + ls.length; tx.textContent = ls[i]; ant.classList.toggle('hide', !i); sig.classList.toggle('hide', i >= ls.length - 1); };
    const ant = boton('mini', '‹ Anterior', () => { i--; pinta(); }), sig = boton('mini azul', 'Siguiente pista ›', () => { i++; pinta(); });
    tx.setAttribute('aria-live', 'polite'); ac.append(ant, sig); p.append(cab, tx, ac); w.append(p);
    const b = boton('mp-bombilla', '', ev => { ev.stopPropagation(); const abre = p.classList.contains('hide'); p.classList.toggle('hide', !abre); b.classList.toggle('on', abre); b.setAttribute('aria-expanded', String(abre)); if (abre) { pinta(); p.scrollIntoView({ block: 'nearest' }); } });
    b.innerHTML = ICO_BOMBILLA; b.title = 'Pista'; b.setAttribute('aria-label', ls.length > 1 ? 'Pista (hay ' + ls.length + ')' : 'Pista'); b.setAttribute('aria-expanded', 'false'); w.bombilla = b;
  }
  w.fin = () => {
    if (w.bombilla) { const cj = w.bombilla.closest('.con-bombilla'); if (cj) cj.classList.remove('con-bombilla'); w.bombilla.remove(); } const pa = w.querySelector('.mp-pi'); if (pa) pa.classList.add('hide'); if (w.querySelector('.mp-pi-e')) return;
    const b = boton('mini mp-pi-e', pistasPropias(x, estadoDe(x) || {}).length ? 'Cambiar pistas' : 'Añadir una pista', () => {
      const f = el('form', 'me-corr'), t = el('textarea'), a = el('div', 'tj-fila'), g = el('button', 'btn small', 'Guardar'); g.type = 'submit'; t.rows = 3; t.value = pistasPropias(x, estadoDe(x) || {}).join('\n'); t.placeholder = 'Una por línea, hasta ' + MAXPI + '. La primera, la que menos ayude.'; t.setAttribute('aria-label', 'Pistas, una por línea');
      a.append(g, boton('btn small ghost', 'Cancelar', () => { f.replaceWith(b); })); f.append(t, a); f.addEventListener('submit', e => { e.preventDefault(); const n = limpiaPi(t.value.split('\n')); guardaPistas(x, n); b.textContent = n.length ? 'Cambiar pistas' : 'Añadir una pista'; f.replaceWith(b); }); b.replaceWith(f); t.focus();
    }); w.append(b);
  };
  return w;
}

/* escribir o corregir a mano un ejercicio propio */
const tituloLey = s => (s.length > 130 ? s.slice(0, 130).replace(/\s+\S*$/, '') + '…' : s);
let proEdit = null, proAp = '', proDe = null;                       // proDe: ejercicio sacado de la ley del que estás haciendo tu versión
function editaLey(x, a) {                                          // copia editable de un ejercicio de la ley; al guardar, el original deja de salir
  const e = x.e, st = x.st, cita = '(art. ' + e.art + (e.ap ? '.' + e.ap : '') + ' ' + zDe(e.n).corto + ')', nom = e.tipo === 'lista' && e.lead ? e.lead : artT(e) || 'Artículo ' + e.art; let tx;
  if (e.tipo === 'lista') tx = e.items.map(i => i.l + (/\d/.test(i.l) ? '. ' : ') ') + i.t.replace(/\n/g, ' ')).join('\n');
  else { const hs = e.tipo === 'huecos' ? huecosDe(e, st) : []; tx = e.ps.map((p, i) => (hs[i] || []).slice().reverse().reduce((s, [A, B]) => s.slice(0, A) + '[[' + s.slice(A, B) + ']]' + s.slice(B), p.t)).join('\n'); }
  abrePropio(null, a); $('p-form-t').textContent = 'Editar ejercicio'; $('p-k').value = e.tipo; $('p-ti').value = tituloLey(nom) + ' ' + cita; $('p-x').value = tx; $('p-pi').value = pistasPropias(x, st).join('\n'); pintaPro(); proDe = { key: e.key };
  $('p-ay').textContent += ' Al guardar, tu versión sustituye a la que sale de la ley.';
}
const AYP = { huecos: 'Escribe el texto y pon entre [[ ]] lo que quieras tapar. También puedes seleccionarlo y pulsar «Tapar lo seleccionado».', lista: 'Un elemento por línea. Si usas mnemotecnia, pon delante la letra: «G: Miembros y órganos del Gobierno».', hoja: 'El texto con el que compararás lo que escribas de memoria. Si pones algo entre [[ ]], la web comprobará si lo has incluido.' };
function pintaPro() { const k = $('p-k').value; $('p-ay').textContent = AYP[k]; $('p-mn-c').classList.toggle('hide', k !== 'lista'); $('p-tapa').classList.toggle('hide', k === 'lista'); const t = $('p-x'); [t._bar, t._prev].forEach(n => n && n.classList.toggle('no-fmt', k !== 'lista')); if (t._fmt) t._fmt(); }
montaFormato('p-x', true);
function abrePropio(e, a) {
  proDe = null;
  $('p-form-t').textContent = e ? 'Editar ejercicio' : 'Nuevo ejercicio'; $('p-k').value = e ? e.tipo : 'huecos'; $('p-ti').value = e ? e.ti : ''; $('p-x').value = e ? e.x : ''; $('p-mn').value = e ? e.mn : ''; $('p-pi').value = e ? e.pi.join('\n') : ''; $('p-msg').textContent = ''; $('p-del').classList.toggle('hide', !e); repPd(); $('p-del').textContent = e && (memoRaw()['p:' + e.id] || {}).de ? 'Volver a la original' : 'Borrar'; pintaPro();
  abreForm('p-form', 'p-ti'); proEdit = e || null; proAp = e ? e.apId : a && a.o ? a.id : ''; $('p-form').dataset.tema = e ? e.tema : a && a.tema !== 'x' ? a.tema : '';
}
$('p-k').addEventListener('change', pintaPro);
$('p-tapa').addEventListener('click', () => { const t = $('p-x'), a = t.selectionStart, b = t.selectionEnd, s = t.value.slice(a, b), q = s.trim(); if (!q) { $('p-msg').textContent = 'Selecciona antes en el texto lo que quieras tapar.'; t.focus(); return; } $('p-msg').textContent = ''; const i = a + s.indexOf(q); t.setRangeText('[[' + q.replace(/\[\[|\]\]/g, '') + ']]', i, i + q.length, 'end'); t.focus(); });
$('p-form').addEventListener('submit', ev => {
  ev.preventDefault(); const it = { tipo: $('p-k').value, ti: $('p-ti').value.trim(), x: $('p-x').value.trim(), mn: $('p-k').value === 'lista' ? $('p-mn').value.trim() : '', pi: limpiaPi($('p-pi').value.split('\n')) }, er = fallaMat(it); if (er) { $('p-msg').textContent = er; return; }
  const id = proEdit ? proEdit.id : nuevoId(), o = proDe ? stEj(memoRaw(), proDe.key) : null;
  guardaMemo('p:' + id, { k: it.tipo, ti: it.ti, x: it.x, mn: it.mn, pi: it.pi, tema: $('p-form').dataset.tema, ap: proAp, ...(proEdit ? {} : { cr: nowT() }), ...(proDe ? { de: proDe.key, dx: o.x === undefined ? null : o.x } : {}) });
  if (proDe) { const pr = {}; PROG.forEach(q => { if (o[q] !== undefined) pr[q] = o[q]; }); if (Object.keys(pr).length) guardaMemo('e:propio:' + id + ':T', pr); guardaMemo('e:' + proDe.key, { x: 1 }); }   // tu versión hereda el progreso
  sal();
});
const nuevoId = () => nowT().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- leer lo que devuelve ChatGPT ---------- */
const TMAT = { TARJETA: 'tj', TARJETAS: 'tj', HUECO: 'huecos', HUECOS: 'huecos', LISTA: 'lista', TABLA: 'tabla', HOJA: 'hoja', 'HOJA EN BLANCO': 'hoja' }, NMAT = { tj: 'TARJETA', huecos: 'HUECOS', lista: 'LISTA', tabla: 'TABLA', hoja: 'HOJA' };
const RE_MAT = new RegExp('^(?:\\[\\s*(' + Object.keys(TMAT).sort((a, b) => b.length - a.length).join('|') + ')\\s*\\]\\s*:?\\s*(.*)|(' + Object.keys(TMAT).sort((a, b) => b.length - a.length).join('|') + ')\\s*(?::\\s*(.*))?)$');
function leeMaterial(txt) {                                         // -> [{ ap: nombre o '', tema, ley, arts, it: [{ tipo, ti, x, mn, pi, p, r, ln }] }]
  let ls = String(txt || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n').map((s, i) => ({ s: s, n: i + 1 }));
  const vallas = ls.filter(l => /^\s*(?:```|~~~)/.test(l.s)); if (vallas.length > 1) { let d = false; const den = ls.filter(l => { if (/^\s*(?:```|~~~)/.test(l.s)) { d = !d; return false; } return d; }); if (den.some(l => RE_MAT.test(l.s.trim()))) ls = den; }   // si viene en un bloque de código, lo de fuera es conversación
  const out = []; let g = null, it = null, campo = ''; const grupo = o => { g = { ap: '', tema: '', ley: '', arts: '', pac: '', it: [], ...o }; out.push(g); it = null; };
  ls.forEach(l => {
    if (/^\s*(?:```|~~~)/.test(l.s) || /^\s*(?:---+|===+|\*\*\*+)\s*$/.test(l.s)) return;
    const s = l.s.trim(), h = s.replace(/^[#>\s]+/, '').replace(/\*\*|__/g, '').trim(); let m;
    if ((m = /^\[?\s*APARTADO\s*\]?\s*:\s*(.+)$/.exec(h))) { grupo({ ap: m[1].trim().slice(0, 80) }); return; }
    if (g && !it && (m = /^(TEMA|LEY|NORMA|ART[ÍI]CULOS?|PAC)\s*:\s*(.*)$/i.exec(h))) { const k = m[1].toUpperCase(); g[k === 'TEMA' ? 'tema' : k === 'PAC' ? 'pac' : /^ART/.test(k) ? 'arts' : 'ley'] = m[2].trim(); return; }
    if ((m = RE_MAT.exec(h))) { if (!g) grupo({}); it = { tipo: TMAT[m[1] || m[3]], ti: (m[2] || m[4] || '').trim(), x: '', mn: '', pi: [], p: '', r: '', ln: l.n }; campo = ''; g.it.push(it); if (it.tipo === 'tj' && it.ti.includes('|')) { const i = it.ti.indexOf('|'); it.p = it.ti.slice(0, i).trim(); it.r = it.ti.slice(i + 1).trim(); it.ti = ''; } return; }
    if (!it) return;
    if ((m = /^(?:[-*•]\s*)?PISTA\s*\d*\s*:\s*(.+)$/i.exec(h))) { it.pi.push(m[1].trim()); campo = 'pi'; return; }
    if ((m = /^MNEMOT[EÉ]CNIA\s*:\s*(.+)$/i.exec(h))) { it.mn = m[1].trim(); return; }
    if (it.tipo === 'tj') {
      if ((m = /^(P|PREGUNTA)\s*:\s*(.*)$/i.exec(h))) { it.p = m[2]; campo = 'p'; } else if ((m = /^(R|RESPUESTA)\s*:\s*(.*)$/i.exec(h))) { it.r = m[2]; campo = 'r'; }
      else if (s && (campo === 'p' || campo === 'r')) it[campo] += '\n' + s; return;
    }
    if (campo === 'pi') { if (!s) return; campo = ''; } if (s) it.x += (it.x ? '\n' : '') + (it.tipo === 'tabla' ? s : s.replace(/\*\*/g, '').replace(/^#+\s+/, ''));
  });
  out.forEach(q => q.it.forEach(i => { i.pi = limpiaPi(i.pi); if (i.tipo === 'tj' && !i.p && i.ti) i.p = i.ti; i.ti = i.ti.slice(0, 160); })); return out.filter(q => q.it.length || q.ap);
}
function fallaMat(i) {                                              // qué impide guardarlo, o ''
  if (i.tipo === 'tj') return !i.p ? 'Falta la pregunta (P:).' : !i.r ? 'Falta la respuesta (R:).' : '';
  if (!i.ti) return 'Falta el título.'; if (!i.x) return 'Falta el contenido.';
  if (i.tipo === 'huecos') return leeHuecos(i.x).n ? '' : 'No hay nada tapado: falta poner algo entre [[ ]].';
  if (i.tipo === 'lista') return leeItems(i.x).length > 1 ? '' : 'Una lista necesita al menos dos elementos, uno por línea.';
  if (i.tipo === 'tabla') return leeTabla(i.x) ? '' : 'La tabla necesita una fila de títulos y otra de datos, con columnas separadas por |.'; return '';
}
function avisosMat(i, ley, arts) {                                  // comprobaciones contra el texto de la ley, si está cargada
  const av = [], z = ley && zDe(ley), k = { p: i.tipo === 'tj' ? i.p : i.ti, r: i.tipo === 'tj' ? i.r : i.x.replace(/\[\[|\]\]/g, ''), et: z ? z.corto : '' }, citas = citasTj(k), cs = Array.from(new Set(citas.concat(arts.map(a => ley + ':' + a)))); let t = '', falta = false;
  cs.forEach(c => { const j = c.indexOf(':'), n = c.slice(0, j), a = c.slice(j + 1); if (!ARTS[n]) { falta = true; return; } if (!ARTS[n][a]) av.push('El art. ' + a + ' no existe en ' + zDe(n).corto); else t += ' ' + ARTS[n][a].p.join(' '); });
  if (t && !falta) { const real = plazosDe(t), pr = plazosDe(k.r); Object.keys(pr).forEach(x => { if (!real[x]) av.push('«' + pr[x] + '» no aparece en los artículos que cita: compruébalo'); }); }
  if (i.tipo === 'lista' && i.mn) { const L = s => normaBusca(s).replace(/[^a-z]/g, ''), a = L(i.mn), b = leeItems(i.x).filter(q => q.letra).map(q => L(q.l)).join(''); if (/^\S+$/.test(i.mn.trim()) && b && a !== b) av.push('La mnemotecnia ' + i.mn + ' no coincide con las letras de la lista'); } return av;
}
function textoMat(i) {                                              // el ejercicio en el mismo formato que se pega
  const c = '[' + NMAT[i.tipo] + ']' + (i.tipo !== 'tj' && i.ti ? ' ' + i.ti : ''), pi = i.pi.map(p => 'PISTA: ' + p); return [c].concat(i.tipo === 'tj' ? ['P: ' + i.p, 'R: ' + i.r] : [], i.mn ? ['MNEMOTECNIA: ' + i.mn] : [], i.tipo === 'tj' ? [] : [i.x], pi).join('\n');
}

/* ---------- preparar con ChatGPT: copiar el prompt y pegar el resultado ---------- */
let mat = null, matA = null, matPac = null, matTema = '', tMat = 0, nMat = 0;
const FORMATO = {
  tj: ['TARJETA, para definiciones, órganos y conceptos que se responden en una o dos frases:', '[TARJETA]\nP: ¿Quién resuelve el recurso de alzada?\nR: El órgano superior jerárquico del que dictó el acto (art. 121.1 Ley 39/2015).\nPISTA: No es el mismo órgano.'],
  huecos: ['HUECOS, para plazos, mayorías, órganos, sentido del silencio y excepciones. Copia el fragmento literal de la ley, de 600 caracteres como máximo, y pon entre [[ ]] solo el dato que se pregunta en el examen, de 1 a 5 por texto:', '[HUECOS] Plazo del recurso de reposición (art. 124 Ley 39/2015)\nEl plazo para la interposición del recurso de reposición será de [[un mes]], si el acto fuera expreso.\nPISTA: Es el mismo que el del recurso de alzada.'],
  lista: ['LISTA, para enumeraciones de 3 a 10 elementos. Añade MNEMOTECNIA solo si las iniciales forman una palabra fácil de recordar; en ese caso, cada elemento empieza por su letra y dos puntos, en el mismo orden:', '[LISTA] ¿Qué actos ponen fin a la vía administrativa en el ámbito estatal? (art. 114.2 Ley 39/2015)\nMNEMOTECNIA: GERO\n- G: Miembros y órganos del Gobierno\n- E: Ministros y Secretarios de Estado, en el ejercicio de sus competencias\n- R: Órganos con rango de Director general o superior, en materia de personal\n- O: Máximos órganos de dirección de los organismos públicos\nPISTA: Son cuatro y van de más a menos nivel.'],
  tabla: ['TABLA, solo si hay que comparar varias figuras que se confunden. La primera columna queda siempre a la vista; pon — en la casilla que no se pregunte:', '[TABLA] Alzada y reposición (arts. 121, 122, 123 y 124 Ley 39/2015)\n| Recurso | Quién resuelve | Plazo para resolver |\n| Alzada | Superior jerárquico | 3 meses |\n| Reposición | El mismo órgano | 1 mes |\nPISTA: Uno sube de órgano y el otro no.'],
  hoja: ['HOJA, para desarrollar de memoria un esquema completo. El texto es la respuesta correcta, y entre [[ ]] van los datos que no pueden faltar. Una como máximo:', '[HOJA] Desarrolla el silencio en procedimientos iniciados de oficio (art. 25 Ley 39/2015)\nSi pueden derivarse derechos o situaciones favorables: [[desestimación]] por silencio.\nSi son sancionadores o de intervención: [[caducidad]] y archivo.\nPISTA: Distingue entre lo que favorece y lo que perjudica.'] };
const ANTI = '- Antes de responder, comprueba cada ejercicio con el TEXTO DE BASE: el dato, el caso al que se aplica y su excepción. En los huecos, copia el texto palabra por palabra, sin cambiar ni recortar. Si algo no está literalmente en el texto, no lo incluyas.';
let matRev = false;
const zPrompt = () => (matPac ? null : matA ? (matA.o && matA.o.n ? zDe(matA.o.n) : null) : zDe($('g-z').value) || null);
function artsPrompt(z) { if (!z || !ARTS[z.n]) return { arts: [], mal: [] }; return matA ? { arts: matA.o.arts, mal: [] } : leeArts($('g-za').value, Object.keys(ARTS[z.n])); }
const textoLey = (z, arts) => [z.corto].concat(...arts.map(x => { const q = ARTS[z.n][x]; return q ? ['', 'Artículo ' + x + (q.t ? '. ' + q.t : ''), ...q.p.map(p => p.replace(/^§\s*/, ''))] : []; }));
const leyesPac = () => { const r = {}; matPac.l.forEach(a => { if (a.o.n) r[a.o.n] = (r[a.o.n] || []).concat(a.o.arts.filter(x => !(r[a.o.n] || []).includes(x))); }); return Object.entries(r).map(([n, arts]) => [zDe(n), arts.sort((x, y) => x.localeCompare(y, 'es', { numeric: true }))]); };   // cada artículo una sola vez
const deLaLey = a => a.l.filter(x => x.act && x.e && !x.e.propio && !x.e.mia && (x.tipo === 'huecos' || x.tipo === 'lista')).map(x => (x.tipo === 'lista' ? 'lista' : 'huecos') + ' del art. ' + x.e.art + (x.e.ap ? '.' + x.e.ap : ''));
function miMaterial(a) {                                            // lo tuyo de un apartado, en el formato de pegar, con lo que más fallas
  return propiosDe(a).slice(0, 80).map(q => textoMat(q.i) + (q.st && q.st.f ? '\n(Lo he fallado ' + plural(q.st.f, 'vez', 'veces') + ')' : ''));
}
function promptMat() {
  const a = matA, f = TIPOS_ME.map(t => t[0]).filter(k => $('g-f-' + k).checked), L = [], n = $('g-n').value, ind = $('g-ind').value.trim(), base = $('g-base').value.trim(), z = zPrompt(), al = artsPrompt(z), pac = $('g-zp').value.trim();
  const tem = a ? (a.tema !== 'x' ? a.tema : '') : matTema, P = matPac, nomP = P ? P.p + (P.ti ? ', ' + P.ti : '') : '', temTx = tem ? _temario.byId[tem].corto : '';
  L.push('Soy opositor al Cuerpo General Administrativo de la Administración del Estado (C1, tipo test). ' + (matRev ? 'Revisa mi material de estudio de «' + (P ? nomP : a.ti) + '»' + (P ? ', que tiene ' + plural(P.l.length, 'apartado', 'apartados') : '') : a ? 'Prepárame material para memorizar «' + a.ti + '»' : 'Prepárame material para memorizar') + (a && a.sub ? ' (' + a.sub + ')' : '') + (temTx ? ', del tema «' + temTx + '»' : '') + '. Lo voy a pegar en mi web de estudio, así que respeta el formato al pie de la letra.', '', 'REGLAS', '- Usa solo el TEXTO DE BASE del final. No inventes ni completes de memoria. Si algo no está, no lo pongas.', '- Copia los plazos, órganos y números exactamente como aparecen.', ANTI, '- Elige tú la forma que mejor funcione para cada contenido y no repitas el mismo dato en dos ejercicios.', '- Como máximo ' + n + (matRev ? ' ejercicios nuevos o corregidos.' : ' ejercicios en total. Primero lo que más se pregunta en los test.'), '- Cita el artículo con su ley entre paréntesis en la respuesta o en el título: (art. 24.1 Ley 39/2015).', '- Añade a cada ejercicio de 1 a 3 líneas PISTA, de menos a más ayuda. Una pista orienta, pero nunca contiene la respuesta ni la da a entender del todo.');
  if (ind) L.push('', 'LO QUE NECESITO EN CONCRETO', ind);
  if (P) L.push('', 'APARTADOS', 'Pon delante de los ejercicios nuevos o corregidos de cada apartado estas dos líneas, con el nombre exacto que te doy:', 'APARTADO: nombre del apartado', ...(tem ? ['TEMA: ' + tem] : []), '', 'Los apartados son:', ...P.l.map(x => '- ' + nomObj(x.o)));
  else if (!a) {
    const ya = getObjetivos().filter(o => (o.tema || '') === tem).map(o => '- ' + nomObj(o));
    L.push('', 'APARTADOS', 'Divide el material en apartados que se estudien cada uno de una sentada (de 1 a 5). Cada apartado empieza con estas líneas y debajo van sus ejercicios:', 'APARTADO: nombre corto', ...(tem ? ['TEMA: ' + tem] : []), 'LEY: ' + (z ? z.corto : 'la ley del texto'), 'ARTÍCULOS: los artículos de ese apartado, por ejemplo 121 a 124', ...(pac ? ['PAC: ' + pac] : []));
    if (ya.length) L.push('', 'Ya tengo estos apartados en el tema; si algo encaja en uno, usa su mismo nombre:', ...ya);
  }
  L.push('', 'FORMAS Y FORMATO', 'Cada ejercicio empieza por su nombre entre corchetes y termina donde empieza el siguiente. Estas son las que puedes usar, con un ejemplo de cada una (los ejemplos son solo para el formato, no los copies):'); f.forEach(k => L.push('', FORMATO[k][0], FORMATO[k][1]));
  if (P) { L.push('', 'MI MATERIAL'); P.l.forEach(x => { const m = miMaterial(x), d = deLaLey(x), s = subSin(x); L.push('', '=== ' + nomObj(x.o) + (s ? ' (' + s + ')' : '') + ' ==='); if (d.length) L.push('Mi web ya me pregunta esto con el texto de la ley, no lo propongas como falta: ' + d.join(', ') + '.'); L.push(...(m.length ? m.map(q => '\n' + q) : ['(sin ejercicios míos)'])); }); }
  else if (matRev) L.push('', 'MI MATERIAL', ...miMaterial(a).map(s => '\n' + s));
  else if (a) { const ya = a.l.map(x => (x.tipo === 'tj' ? x.st.p : x.e.propio || x.e.mia ? x.e.ti : '')).filter(Boolean).slice(0, 60); if (ya.length) L.push('', 'YA TENGO ESTO, NO LO REPITAS', ...ya.map(s => '- ' + s.replace(/\s+/g, ' ').slice(0, 140))); }
  if (matRev) L.push('', 'RESPUESTA', 'Primero, en texto normal y breve: 1) ERRÓNEO O DUDOSO: cada ejercicio que no coincida con el texto de base, citando el artículo y por qué. 2) SOBRA: lo repetido o poco preguntado. 3) FALTA: lo importante que no tengo. ' + (P ? 'Hazlo apartado por apartado, sin saltarte ninguno, y avisa si algo está repetido en dos apartados. ' : '') + 'Si un apartado está bien, dilo.', 'Después, solo los ejercicios nuevos o corregidos, todos dentro de un único bloque de código.', '', 'TEXTO DE BASE');
  else L.push('', 'RESPUESTA', 'Devuelve únicamente ' + (a ? 'los ejercicios' : 'los apartados con sus ejercicios') + ', todos dentro de un solo bloque de código, sin saludo, explicaciones ni comentarios.', '', 'TEXTO DE BASE');
  const conLey = z && al.arts.length;
  if (P) leyesPac().forEach(([y, arts], i) => { if (ARTS[y.n]) L.push(...(i ? [''] : []), ...textoLey(y, arts)); });
  if (conLey) L.push(...textoLey(z, al.arts));
  if (base) L.push('', base); if (!base && !conLey && !(P && leyesPac().length)) L.push('[PEGA AQUÍ TU TEMARIO O TUS APUNTES]'); return L.join('\n');
}
function pintaPrompt() {
  const z = zPrompt(), al = artsPrompt(z), t = promptMat(); $('g-pr').value = t;
  $('g-lar').textContent = al.mal.length ? 'No encuentro en ' + z.corto + ': ' + al.mal.join(', ') + '.' : t.length > 45000 ? 'El texto de la ley es muy largo y ChatGPT puede dejarse cosas. ' + (matPac ? 'Si ves que se salta algo, revisa ese apartado por separado.' : 'Elige menos artículos.') : matPac ? '' : !(z && al.arts.length) && !$('g-base').value.trim() ? (z ? 'Escribe los artículos, o pega tu texto.' : 'Sin ley elegida: pega tu texto para que ChatGPT no trabaje de memoria.') : '';
}
async function cargaZ() { const n = zPrompt(), ns = matPac ? leyesPac().map(x => x[0]) : n ? [n] : []; for (const y of ns) { try { await cargaNorma(y.n); } catch (e) { $('g-lar').textContent = 'No he podido cargar esta ley. Comprueba la conexión.'; return; } } pintaPrompt(); }
function abreMat(a, tema, rev, pac) {                               // a: apartado; sin él, para un tema entero · rev: revisar lo que ya hay · pac: { p, ti, l } para revisar un PAC entero
  matA = a || null; matPac = pac || null; matRev = !!rev; matTema = a ? (a.tema === 'x' ? '' : a.tema) : tema || ''; mat = null; $('g-x').value = ''; $('g-prev').replaceChildren(); $('g-msg').textContent = ''; $('g-ok').classList.add('hide');
  $('g-t').textContent = rev ? 'Revisar con ChatGPT' : 'Preparar con ChatGPT'; $('g-sub').textContent = rev ? 'Para «' + (pac ? pac.p + (pac.ti ? ', ' + pac.ti : '') : a.ti) + '»' + (pac ? ', con ' + (pac.l.length === 1 ? 'su apartado' : 'sus ' + pac.l.length + ' apartados') : '') + '. Te dirá qué falta, qué sobra y qué está mal. Lo erróneo o lo que sobre, bórralo tú (va a la papelera); aquí solo se añade.' : a ? 'Para «' + a.ti + '».' : 'Para un tema entero: ChatGPT lo divide en apartados con su nombre, ley y artículos.';
  $('g-ley').classList.toggle('hide', !!a || !!pac); $('g-dos').textContent = '2. Pega lo que te responda';
  $('g-ind').value = ''; $('g-base').value = ''; $('g-zp').value = ''; $('g-za').value = ''; $('g-z').value = a ? '' : (NORMAS_TEMA[bloqueOf(matTema)] || [''])[0]; $('g-base-c').open = !!(a && !(a.o && a.o.n)); $('g-cop').textContent = 'Copiar prompt'; $('g-ver').open = false;
  const A = matA, T = matTema, R = matRev, P = matPac; abreForm('g-form', 'g-cop'); matA = A; matTema = T; matRev = R; matPac = P; cargaZ();
}
TIPOS_ME.forEach(([k, t]) => { const l = el('label', 'fc-op'), x = el('input'); x.type = 'checkbox'; x.id = 'g-f-' + k; x.checked = true; x.addEventListener('change', () => { if (!TIPOS_ME.some(q => $('g-f-' + q[0]).checked)) x.checked = true; pintaPrompt(); }); l.append(x, document.createTextNode(t)); $('g-f').append(l); });
['g-ind', 'g-base', 'g-n', 'g-za', 'g-zp'].forEach(i => $(i).addEventListener('input', () => { $('g-cop').textContent = 'Copiar prompt'; pintaPrompt(); }));
$('g-z').addEventListener('change', async () => { $('g-za').value = ''; $('g-cop').textContent = 'Copiar prompt'; await cargaZ(); });
$('g-cop').addEventListener('click', async () => { pintaPrompt(); try { await navigator.clipboard.writeText($('g-pr').value); $('g-cop').textContent = 'Copiado. Pégalo en ChatGPT'; } catch (e) { $('g-ver').open = true; $('g-pr').focus(); $('g-pr').select(); $('g-cop').textContent = 'Cópialo de aquí abajo'; } });
const temaDeTx = s => { const m = /^B?\s*([IVX]+)\s*-?\s*T?\s*(\d+)$/i.exec(String(s || '').trim()), t = m ? m[1].toUpperCase() + '-' + m[2] : ''; return _temario.byId[t] ? t : ''; };
function destinoMat(g) {                                            // apartado que ya existe con ese nombre (o uno que lo contiene)
  const n = plano(g.ap), os = getObjetivos().filter(o => (o.tema || '') === g.te), f = os.find(o => plano(nomObj(o)) === n) || os.find(o => { const q = plano(nomObj(o)); return Math.min(q.length, n.length) > 9 && (q.startsWith(n) || n.startsWith(q)); }); return f ? f.id : 'n';
}
async function miraMat() {
  const v = ++nMat, tx = $('g-x').value; $('g-msg').textContent = ''; if (!tx.trim()) { mat = null; $('g-prev').replaceChildren(); $('g-ok').classList.add('hide'); return; }
  let gs = leeMaterial(tx); const tot = gs.reduce((s, g) => s + g.it.length, 0);
  if (!tot) { mat = null; $('g-prev').replaceChildren(); $('g-ok').classList.add('hide'); $('g-msg').textContent = 'No encuentro ningún ejercicio. Cada uno tiene que empezar con [TARJETA], [HUECOS], [LISTA], [TABLA] u [HOJA].'; return; }
  if (matA) gs = [{ ap: '', tema: '', ley: '', arts: '', pac: '', it: [].concat(...gs.map(g => g.it)) }];
  gs = gs.filter(g => g.it.length); const ns = new Set();
  gs.forEach(g => { const z = matA ? (matA.o && matA.o.n ? zDe(matA.o.n) : null) : normaDeTexto(g.ley) || normaDeTexto(g.arts); g.n = z ? z.n : ''; g.te = matA ? matTema : temaDeTx(g.tema) || matTema; if (g.n) ns.add(g.n); g.it.forEach(i => citasTj({ p: i.p || i.ti, r: i.r || i.x, et: z ? z.corto : '' }).forEach(c => ns.add(c.split(':')[0]))); });
  for (const n of ns) { try { await cargaNorma(n); } catch (e) { /* sin conexión: esa norma no se comprueba */ } } if (v !== nMat || !$('g-x').value.trim()) return;
  gs.forEach(g => { const r = matA ? { arts: matA.o ? matA.o.arts : [], mal: [] } : g.n && ARTS[g.n] && g.arts ? leeArts(g.arts, Object.keys(ARTS[g.n])) : { arts: [], mal: [] }; g.al = r.arts; g.mal = r.mal; g.des = matA ? '' : g.ap ? destinoMat(g) : ''; if (matPac) { const a = matPac.l.find(x => x.id === g.des); if (a && a.o.n && ARTS[a.o.n]) { g.n = a.o.n; g.al = a.o.arts; } else if (g.des === 'n' && !g.pac) g.pac = matPac.p; } });
  mat = gs; const ya = new Set(getTarjetas().map(k => plano(k.p)).concat(getPropios(memoRaw()).map(e => e.tipo + plano(e.ti + e.x)), getTablas().map(t => 'tabla' + plano(t.ti + t.x)))); gs.forEach(g => g.it.forEach(i => { revisaMat(g, i, ya); i.on = !i.er && !i.dup && i.ver !== 'duda'; })); pintaMat();
}
const huellaMat = i => (i.tipo === 'tj' ? plano(i.p) : i.tipo + plano(i.ti + i.x));
function revisaMat(g, i, ya) { i.er = fallaMat(i); const h = huellaMat(i); if (ya) { i.dup = ya.has(h); ya.add(h); } const c = i.er ? { e: 'sin', av: [], fr: [] } : coteja(i, g.n, g.al); i.ver = c.e; i.av = c.av; i.fr = c.fr; }
$('g-x').addEventListener('input', () => { clearTimeout(tMat); tMat = setTimeout(miraMat, 250); });
function pintaMat() {
  const w = $('g-prev'), tot = [].concat(...mat.map(g => g.it)), er = tot.filter(i => i.er).length, n = k => tot.filter(i => !i.er && i.ver === k).length; w.replaceChildren(el('p', 'mp-mres', plural(tot.length, 'ejercicio', 'ejercicios') + ': ' + [n('ok') ? n('ok') + ' con texto literal de la ley' : '', n('sin') ? n('sin') + ' sin comprobar' : '', n('duda') ? n('duda') + ' para revisar (sin marcar)' : '', er ? er + ' con errores' : ''].filter(Boolean).join(', ') + '.'), el('p', 'fine', 'Compara con la ley los que no sean literales. La web no sabe si la pregunta corresponde al texto.'));
  mat.forEach(g => {
    if (!matA) { const c = el('div', 'mp-mg'), q = el('label', 'bf-f', 'Se guarda en '), s = el('select'); if (g.ap) s.append(new Option('Apartado nuevo: ' + g.ap, 'n')); getObjetivos().filter(o => (o.tema || '') === g.te).forEach(o => s.append(new Option(nomObj(o), o.id))); s.append(new Option('Sin apartado', '')); s.value = g.des; s.addEventListener('change', () => { g.des = s.value; }); q.append(s); c.append(el('h3', '', g.ap || 'Sin apartado'), el('p', 'fine', g.te ? temaLabel(g.te) : 'Sin tema'), q); if (g.mal.length) c.append(el('p', 'bib-msg', 'No encuentro estos artículos y no se añadirán: ' + g.mal.join(', ') + '.')); w.append(c); }
    const l = el('div', 'mp-ml'); w.append(l); g.it.forEach(i => l.append(filaMat(g, i)));
  });
  $('g-ok').classList.remove('hide'); cuentaMat();
}
function cuentaMat() { const n = [].concat(...mat.map(g => g.it)).filter(i => i.on).length; $('g-ok').textContent = 'Guardar ' + plural(n, 'ejercicio', 'ejercicios'); $('g-ok').disabled = !n; }
function filaMat(g, i) {
  const f = el('div', 'me-if' + (i.on ? '' : ' no')), x = el('input'), t = el('div', 'me-ix'), nom = TIPOS_ME.find(q => q[0] === i.tipo); x.type = 'checkbox'; x.checked = i.on; x.disabled = !!i.er; x.setAttribute('aria-label', 'Guardar: ' + (i.p || i.ti)); x.addEventListener('change', () => { i.on = x.checked; f.classList.toggle('no', !i.on); cuentaMat(); });
  if (i.ed) { const a = el('textarea'); a.value = textoMat(i); a.rows = Math.min(14, a.value.split('\n').length + 3); a.setAttribute('aria-label', 'Texto del ejercicio'); t.append(a, boton('mini azul', 'Listo', () => { const n = leeMaterial(a.value)[0], q = n && n.it[0]; if (!q) return; Object.assign(i, q, { ln: i.ln, ed: false, dup: false }); revisaMat(g, i); i.on = !i.er && i.ver !== 'duda'; pintaMat(); })); f.append(x, t); return f; }
  const c = el('p', 'mp-mt'), ic = icono(nom[3]); c.append(ic, el('b', '', { tj: 'Tarjeta', huecos: 'Huecos', lista: 'Lista', tabla: 'Tabla', hoja: 'Hoja en blanco' }[i.tipo])); t.append(c);
  if (i.tipo === 'tj') t.append(el('p', 'me-ip', i.p || '(sin pregunta)'), el('p', 'me-ir', i.r)); else {
    t.append(el('p', 'me-ip', i.ti || '(sin título)'));
    if (i.tipo === 'tabla' && !i.er) { const q = el('div', 'mp-mtab'); q.append(vistaTabla(i.x)); t.append(q); } else if (i.tipo === 'lista') { const it = leeItems(i.x), u = el('ul', 'mp-mli'); it.forEach(q => u.append(mdInline(el('li', 'md', q.l + (q.letra ? ': ' : '. ')), q.t))); t.append(u); } else { const h = leeHuecos(i.x); h.ps.forEach((p, j) => { const q = el('p', 'me-ir'); let pos = 0; h.hs[j].forEach(([a, b]) => { q.append(document.createTextNode(p.t.slice(pos, a)), el('mark', 'mp-mh', p.t.slice(a, b))); pos = b; }); q.append(document.createTextNode(p.t.slice(pos))); t.append(q); }); }
  }
  if (i.mn) t.append(el('p', 'fine', 'Mnemotecnia: ' + i.mn)); if (i.pi.length) t.append(el('p', 'fine', (i.pi.length === 1 ? 'Pista: ' : 'Pistas: ') + i.pi.join(' / ')));
  const m = el('div', 'me-im'); if (!i.er) m.append(el('span', 'fc-st ' + EST_V[i.ver][1], EST_V[i.ver][0])); if (i.er) m.append(el('span', 'fc-st fc-st-dificil', 'Línea ' + i.ln + ': ' + i.er)); if (i.dup) m.append(el('span', 'fc-st fc-st-nueva', 'Ya lo tienes')); i.av.forEach(a => m.append(el('span', 'fc-st fc-st-aprendiendo', a)));
  m.append(boton('mini', 'Corregir', () => { i.ed = true; f.replaceWith(filaMat(g, i)); })); t.append(m); if (i.fr && i.fr.length) t.append(cajaLey(i.fr, i.ver === 'duda')); f.append(x, t); return f;
}
$('g-form').addEventListener('submit', e => {
  e.preventDefault(); if (!mat) { $('g-msg').textContent = 'Pega antes el resultado de ChatGPT.'; return; } if (mat.some(g => g.it.some(i => i.ed))) { $('g-msg').textContent = 'Tienes un ejercicio a medio corregir: pulsa «Listo».'; return; }
  let n = 0, ult = '', nap = new Set(); const t0 = nowT();
  mat.forEach(g => {
    const l = g.it.filter(i => i.on); if (!l.length) return; let ap = g.des;
    if (matA) ap = matA.o ? matA.id : matA.et ? setObjetivo(null, { n: '', arts: [], ti: matA.ti, pac: '', tema: matTema, ets: [matA.et] }) : '';
    else if (ap === 'n') ap = setObjetivo(null, { n: g.al.length ? g.n : '', arts: g.al, ti: g.ap, pac: g.pac, tema: g.te });
    if (ap) { ult = ap; nap.add(ap); }
    l.forEach(i => { n++; if (i.tipo === 'tj') setTarjeta(null, { p: i.p, r: i.r, tema: g.te, et: '', ap: ap, pi: i.pi }); else if (i.tipo === 'tabla') guardaMemo('b:' + nuevoId(), { ti: i.ti, x: i.x, tema: g.te, ap: ap, pi: i.pi }); else guardaMemo('p:' + nuevoId(), { k: i.tipo, ti: i.ti, x: i.x, mn: i.mn, pi: i.pi, tema: g.te, ap: ap, cr: t0 + n }); });
  });
  const solo = nap.size === 1 && ult; sal(); avisa('Se han guardado ' + plural(n, 'ejercicio', 'ejercicios') + (nap.size > 1 ? ' en ' + nap.size + ' apartados.' : '.')); if (solo && location.hash !== hrefAp(ult)) location.hash = hrefAp(ult);
});

/* ---------- papelera: lo borrado se guarda 30 días en LS.memo («x:<tipo>:<id>») y se puede recuperar con su progreso ---------- */
const PAPN = { tj: 'Tarjeta', p: 'Ejercicio tuyo', b: 'Tabla', o: 'Apartado' };
const clavesDe = (tipo, id) => (tipo === 'b' && TABLAS.some(t => t.id === id) ? ['b:' + id] : tipo === 'p' ? ['p:' + id, 'e:propio:' + id + ':T'] : tipo === 'b' ? ['b:' + id, 'e:tabla:' + id + ':T'] : ['o:' + id]);
function tira(tipo, id) {                                           // borra y deja una copia en la papelera
  const tj = tipo === 'tj', raw = tj ? tarjetasRaw() : memoRaw(), ks = tj ? [id] : clavesDe(tipo, id), v = raw[ks[0]]; if (!v || v.del) return;
  const me = memoRaw(), t = nowT(), nom = tj ? v.p : tipo === 'o' ? nomObj(v) : v.ti;
  me['x:' + tipo + ':' + id] = { tipo: tipo, id: id, nom: String(nom || '').slice(0, 140), d: v, pr: tj || !raw[ks[1]] || raw[ks[1]].del ? null : raw[ks[1]], f: hoyISO(), t: t };
  jset(localStorage, LS.memo, me);
  if (tj) delTarjeta(id); else if (tipo === 'o') delObjetivo(id); else { const r = memoRaw(); ks.forEach(k => { r[k] = { del: true, t: t }; }); jset(localStorage, LS.memo, r); scheduleSync(); }
  if (tipo === 'p' && v.de && !sustituidos(memoRaw()).has(v.de)) guardaMemo('e:' + v.de, { x: v.dx === 0 ? 0 : null });   // si borras tu versión, vuelve la de la ley
  const orig = tipo === 'b' && TABLAS.some(t => t.id === id);
  avisa(orig ? 'Has vuelto a la tabla original. Tu versión está en la papelera.' : PAPN[tipo] + (tipo === 'o' ? ' quitado' : tipo === 'p' ? ' borrado' : ' borrada') + '. Está en la papelera.', () => { recupera(tipo, id); refresca(); });
}
function recupera(tipo, id) {
  const me = memoRaw(), x = me['x:' + tipo + ':' + id]; if (!x || x.del) return;
  const t = nowT();
  if (tipo === 'tj') { const raw = tarjetasRaw(); raw[id] = { ...x.d, t: t }; jset(localStorage, LS.tarjetas, raw); } else { const ks = clavesDe(tipo, id); me[ks[0]] = { ...x.d, t: t }; if (x.pr) me[ks[1]] = { ...x.pr, t: t }; }
  me['x:' + tipo + ':' + id] = { del: true, t: t }; jset(localStorage, LS.memo, me); if (tipo === 'p' && x.d.de) guardaMemo('e:' + x.d.de, { x: 1 }); scheduleSync(); $('me-aviso').classList.add('hide');
}
function papelera() {                                               // de paso, limpia lo de hace más de 30 días
  const me = memoRaw(), l = new Date(); l.setDate(l.getDate() - 30); const lim = hoyISO(l), out = []; let toca = false;
  Object.keys(me).filter(k => k.startsWith('x:') && !me[k].del).forEach(k => { if (me[k].f < lim) { me[k] = { del: true, t: nowT() }; toca = true; } else out.push(me[k]); });
  if (toca) { jset(localStorage, LS.memo, me); scheduleSync(); }
  return out.sort((a, b) => b.t - a.t);
}
function pintaPapelera() {
  const w = $('c-pap'), l = papelera(); w.replaceChildren(); $('c-pap-n').textContent = 'Papelera' + (l.length ? ' (' + l.length + ')' : '');
  if (!l.length) { w.append(el('p', 'fine', 'Vacía. Lo que borres se guarda aquí 30 días.')); return; }
  w.append(el('p', 'fine', 'Se guarda 30 días. Al recuperarlo vuelve con su progreso.'));
  l.forEach(x => { const f = el('div', 'me-fila'); f.append(el('b', '', x.nom || '(sin título)'), el('span', 'fine', PAPN[x.tipo] + ', borrado el ' + fechaCorta(x.f)), boton('mini', 'Recuperar', () => { recupera(x.tipo, x.id); pintaPapelera(); renderHoy(); })); w.append(f); });
}
/* borrar pide dos toques separados: un doble clic no basta */
function confirma(b, pregunta, fn) {
  let orig = '', t0 = 0, tm = 0;
  const repon = () => { clearTimeout(tm); if (t0) b.textContent = orig; t0 = 0; };
  b.addEventListener('click', () => { if (!t0) { t0 = Date.now(); orig = b.textContent; b.textContent = pregunta; tm = setTimeout(repon, 4000); } else if (Date.now() - t0 > 600) { repon(); fn(); } });
  return repon;
}

/* ---------- comprobar el material con el texto de la ley ----------
   «ok»: el texto es literal de los artículos citados · «duda»: algo no cuadra · «sin»: la web no puede saberlo (hay que compararlo a mano). */
const lit = s => normaBusca(String(s)).replace(/[^a-z0-9]+/g, ' ').trim();
const citasDe = (i, ley, arts) => { const z = ley && zDe(ley); return Array.from(new Set(citasTj({ p: i.tipo === 'tj' ? i.p : i.ti, r: (i.tipo === 'tj' ? i.r : i.x).replace(/\[\[|\]\]/g, ''), et: z ? z.corto : '' }).concat((arts || []).map(a => ley + ':' + a)))); };
function parrafos(cs) { const out = []; cs.forEach(c => { const j = c.indexOf(':'), n = c.slice(0, j), a = c.slice(j + 1); if (ARTS[n] && ARTS[n][a]) ARTS[n][a].p.forEach(p => out.push({ n: n, a: a, t: p.replace(/^§\s*/, '') })); }); return out; }
function literal(frase, T) {                                        // -> '' si no está; 'no' si en la ley va negado; 'si'
  const tr = String(frase).replace(/^\s*(?:[-*•]\s*|[a-zñ]\)\s*)/, '').split(/\(?\s*(?:…|\.\.\.)\s*\)?/).map(lit).filter(Boolean); if (!tr.length) return '';
  let neg = false;
  for (const s of tr) { const q = ' ' + s + ' '; let p = T.indexOf(q), libre = false; if (p < 0) return ''; while (p >= 0) { if (T.slice(Math.max(0, p - 3), p) !== ' no') { libre = true; break; } p = T.indexOf(q, p + 1); } if (!libre) neg = true; }
  return neg ? 'no' : 'si';
}
function fragmentos(i, ps) {                                        // el párrafo (o los dos) de la ley que más se parece
  const w = Array.from(new Set(lit(i.tipo === 'tj' ? i.p + ' ' + i.r : i.ti + ' ' + i.x).split(' ').filter(x => x.length > 3)));
  const l = ps.map(p => { const t = ' ' + lit(p.t) + ' '; return { p: p, v: w.reduce((s, x) => s + (t.includes(' ' + x + ' ') ? 1 : 0), 0) / Math.sqrt(12 + t.split(' ').length) }; }).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  return l.slice(0, l[1] && l[1].v > l[0].v * .7 ? 2 : 1).map(x => x.p);
}
function coteja(i, ley, arts) {                                     // -> { e, av, fr }
  const cs = citasDe(i, ley, arts), ps = parrafos(cs), av = avisosMat(i, ley, arts || []);
  if (!ps.length) return { e: av.length ? 'duda' : 'sin', av: av.concat(av.length ? [] : ['No cita ningún artículo que pueda comprobar']), fr: [] };
  const T = ' ' + lit(ps.map(p => p.t).join(' ')) + ' ', fr = fragmentos(i, ps);
  let partes = i.tipo === 'huecos' || i.tipo === 'hoja' ? leeHuecos(i.x).ps.map(p => p.t) : i.tipo === 'lista' ? leeItems(i.x).map(x => sinFmt(x.t)) : null, ok = false;
  if (partes) {
    const r = partes.map(p => literal(p, T)); ok = r.every(x => x === 'si') && lit(partes.join(' ')).split(' ').length >= 4;
    if (r.includes('no')) av.push('En la ley esa frase va precedida de «no»'); else if (i.tipo === 'huecos' && r.includes('')) av.push('El texto no es literal de la ley: compáralo');
  }
  return { e: av.length ? 'duda' : ok ? 'ok' : 'sin', av: av, fr: fr };
}
const EST_V = { ok: ['Texto literal de la ley', 'fc-st-dominada'], tuyo: ['Comprobado por ti', 'fc-st-dominada'], sin: ['Sin comprobar', 'fc-st-nueva'], duda: ['Revisar', 'fc-st-dificil'] };
function cajaLey(fr, abierto) {                                     // lo que dice la ley, al lado del ejercicio
  const d = el('details', 'mp-leyf'); d.open = !!abierto; d.append(el('summary', '', 'Ver lo que dice la ley'));
  fr.forEach(p => { const b = boton('mini', 'Art. ' + p.a + ', ' + zDe(p.n).corto + ': ver entero', () => abreArticulo(zDe(p.n), p.a, b, null)); d.append(el('p', '', p.t), b); });
  return d;
}
const huella = i => lit(i.tipo === 'tj' ? i.p + ' ' + i.r : i.ti + ' ' + i.x);
function propiosDe(a) {                                             // lo que has metido tú en un apartado, con su forma de editarlo y marcarlo
  return a.l.filter(x => x.tipo === 'tj' || x.e.propio || x.e.mia).map(x => {
    if (x.tipo === 'tj') { const k = x.st; return { i: { tipo: 'tj', p: k.p, r: k.r, ti: '', x: '', mn: '', pi: k.pi || [] }, vf: k.vf, st: k, ed: () => abreTj(k), ok: h => { const raw = tarjetasRaw(); if (raw[k.id]) { raw[k.id] = { ...raw[k.id], vf: h, t: nowT() }; jset(localStorage, LS.tarjetas, raw); scheduleSync(); } } }; }
    const e = x.e, pref = e.propio ? 'p:' : 'b:'; return { i: { tipo: x.tipo, ti: e.ti, x: e.x, mn: e.mn || '', pi: e.pi || [], p: '', r: '' }, vf: (memoRaw()[pref + e.id] || {}).vf, st: x.st, ed: () => (e.propio ? abrePropio(e) : abreTabla(e)), ok: h => guardaMemo(pref + e.id, { vf: h }) };
  });
}
const nomIt = i => (i.tipo === 'tj' ? i.p : i.ti);
let cotejoAb = false;
function panelCoteja(a) {
  const l = propiosDe(a); if (!l.length) return null;
  const d = el('details', 'mp-sin mp-cot'), w = el('div'), o = a.o || {};
  const pinta = async () => {
    w.replaceChildren(el('p', 'fine', 'Comprobando…'));
    const ns = new Set(); l.forEach(q => citasDe(q.i, o.n || '', o.arts || []).forEach(c => ns.add(c.split(':')[0])));
    for (const n of ns) { try { await cargaNorma(n); } catch (e) { /* sin conexión */ } }
    const r = l.map(q => { const c = coteja(q.i, o.n || '', o.arts || []); if (q.vf && q.vf === huella(q.i)) c.e = 'tuyo'; return { q: q, c: c }; }), ord = { duda: 0, sin: 1, ok: 2, tuyo: 2 }; r.sort((x, y) => ord[x.c.e] - ord[y.c.e]);
    const n = k => r.filter(x => x.c.e === k).length;
    w.replaceChildren(el('p', 'mp-mres', [n('duda') ? n('duda') + ' para revisar' : '', n('sin') ? n('sin') + ' sin comprobar' : '', n('ok') + n('tuyo') ? (n('ok') + n('tuyo')) + ' comprobados' : ''].filter(Boolean).join(', ') + '.'), el('p', 'fine', 'La web solo da por bueno el texto copiado literalmente de la ley. No sabe si la pregunta o el título corresponden a ese texto: eso míralo tú. Los huecos y listas que saca ella de la ley ya son literales.'));
    const caja = el('div', 'mp-ml'); w.append(caja);
    r.forEach(({ q, c }) => {
      const f = el('div', 'me-if'), t = el('div', 'me-ix'), m = el('div', 'me-im'), v = EST_V[c.e]; t.append(el('p', 'me-ip', nomIt(q.i))); if (q.i.tipo === 'tj') t.append(el('p', 'me-ir', q.i.r));
      m.append(el('span', 'fc-st ' + v[1], v[0])); if (c.e !== 'tuyo') c.av.forEach(x => m.append(el('span', 'fc-st fc-st-aprendiendo', x)));
      m.append(boton('mini', 'Editar', q.ed)); if (c.e === 'sin' || c.e === 'duda') m.append(boton('mini', 'Ya lo he comprobado', () => { const h = huella(q.i); q.ok(h); q.vf = h; pinta(); }));
      t.append(m); if (c.fr.length) t.append(cajaLey(c.fr)); f.append(t); caja.append(f);
    });
  };
  d.append(el('summary', '', 'Comprobar con la ley (' + l.length + ')'), w); d.addEventListener('toggle', () => { cotejoAb = d.open; if (d.open) pinta(); });
  d.open = cotejoAb; return d;
}

/* ---------- cómo se hace ---------- */
function comoSeHace() {
  const d = el('details', 'mp-sin mp-como'), o = el('ol'); d.append(el('summary', '', 'Cómo se hace'), o);
  [['Preparar', 'En el tema, pulsa «Preparar con ChatGPT», elige la ley y los artículos y copia el prompt.'], ['ChatGPT', 'Pégalo y copia todo lo que te responda.'], ['Pegar y revisar', 'Pégalo en «Pega lo que te responda». Mira lo marcado como «Revisar» o «Sin comprobar» y compáralo con la ley.'], ['Guardar y practicar', 'Guarda, entra en el apartado y pulsa «Practicar».'], ['A los pocos días', '«Revisar con ChatGPT», en el apartado o debajo de un PAC entero: te dice qué falta, qué sobra y qué está mal.']].forEach(([t, x]) => { const li = el('li'); li.append(el('b', '', t + '. '), document.createTextNode(x)); o.append(li); });
  return d;
}

/* ---------- el progreso de una respuesta se puede deshacer: al cambiarla, cuenta la última ---------- */
const PROG = ['c', 's', 'u', 'f', 'ff', 'fa', 'ac', 'i', 'd'];
const progDe = (tipo, key) => ({ ...((tipo === 'tj' ? tarjetasRaw()[key] : memoRaw()['e:' + key]) || {}) });
function vuelveProg(tipo, key, ant) {
  const tj = tipo === 'tj', raw = tj ? tarjetasRaw() : memoRaw(), k = tj ? key : 'e:' + key; if (!raw[k] || raw[k].del) return;
  const n = { ...raw[k], t: nowT() }; PROG.forEach(p => { if (ant && ant[p] !== undefined) n[p] = ant[p]; else delete n[p]; }); raw[k] = n; jset(localStorage, tj ? LS.tarjetas : LS.memo, raw); scheduleSync();
}

/* ---------- estudiar tarjetas: una grande que se gira; se puede ir atrás y adelante ---------- */
let est = null;                                                     // { ids, i, res: { id: 'n' | 'd' | 's' }, ant: progreso anterior }
const SVG = {
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  iz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  de: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' };
/* modo estudio: una tarjeta grande; se gira, se marca ✕ (no la sabía) o ✓ (la sabía) y se pasa a la siguiente */
function estudiar(todas) {
  const base = filtraTj(getTarjetas()).filter(k => !tjFuera(k.id)), lista = todas ? base : tjHoy(base);
  if (!lista.length) {
    est = null; const m = $('t-rep'); m.classList.remove('hide'); $('panel-tarjetas').classList.add('en-estudio'); m.replaceChildren(el('p', 'fc-msg', 'No hay tarjetas pendientes hoy. Vuelve mañana o estudia todas a la vez.'));
    const ac = el('div', 'fc-fin-ac'), b = el('button', 'btn small', 'Estudiar todas'), c = el('button', 'btn small ghost', 'Cerrar'); b.type = 'button'; c.type = 'button';
    b.addEventListener('click', () => estudiar(true)); c.addEventListener('click', cierraEst); ac.append(b, c); m.append(ac); return;
  }
  empieza(lista.map(k => k.id));
}
function empieza(ids) { est = { ids: $('t-azar').checked ? mezcla(ids) : ids.slice(), i: 0, res: {}, ant: {} }; pintaEst(); window.scrollTo(0, 0); }
function quitaEstudio() { est = null; const m = $('t-rep'); m.classList.add('hide'); m.classList.remove('fin'); m.replaceChildren(); $('panel-tarjetas').classList.remove('en-estudio'); }
function cierraEst() { quitaEstudio(); renderTarjetas(); }
function quitaEst(id) {
  if (!est) return; const j = est.ids.indexOf(id); if (j < 0) return;
  est.ids.splice(j, 1); if (j < est.i) est.i--; delete est.res[id]; pintaEst();
}
function marca(v) { const id = est.ids[est.i]; if (est.res[id] !== v) { if (est.res[id]) vuelveProg('tj', id, est.ant[id]); else est.ant[id] = progDe('tj', id); repasaTarjeta(id, v); est.res[id] = v; } est.i++; pintaEst(); }
function pintaEst() {
  const m = $('t-rep'); m.classList.remove('hide', 'fin'); m.replaceChildren(); $('panel-tarjetas').classList.add('en-estudio');
  if (!est || !est.ids.length) return cierraEst();
  if (est.i >= est.ids.length) return pintaFin(m);
  const id = est.ids[est.i], k = getTarjetas().find(x => x.id === id);
  if (!k) { est.ids.splice(est.i, 1); delete est.res[id]; return pintaEst(); }
  const n = est.ids.length, cuenta = v => Object.keys(est.res).filter(x => est.res[x] === v).length;
  const top = el('div', 'fc-top'), salir = el('button', 'btn small ghost', 'Salir'), ed = el('button', 'mini', 'Editar'), t = tjTema(k);
  salir.type = 'button'; ed.type = 'button'; salir.addEventListener('click', cierraEst); ed.addEventListener('click', () => abreTj(k));
  top.append(salir, el('span', 'fc-pos', (est.i + 1) + ' / ' + n), el('span', 'fc-tema', (t === 'General' ? 'En general' : temaLabel(t)) + tambien(k)), ed);
  const barra = el('div', 'fc-barra'), bi = el('i'); bi.style.width = Math.round((est.i + 1) / n * 100) + '%'; barra.append(bi);
  const c = carta(k, true), fr = fragmentos({ tipo: 'tj', p: k.p, r: k.r }, parrafos(citasTj(k))); let ley = null;
  if (fr.length) {                                                  // «Ver la ley»: botón en el reverso; el texto sale debajo solo con la tarjeta girada
    ley = el('div', 'fc-ley hide'); ley.append(el('p', 'fc-ley-t', 'Lo que dice la ley'), ...Array.from(cajaLey(fr).children).slice(1));
    const b = boton('fc-verley', '', ev => { ev.stopPropagation(); const abre = ley.classList.contains('hide'); ley.classList.toggle('hide', !abre); b.classList.toggle('on', abre); b.setAttribute('aria-expanded', String(abre)); if (abre) ley.scrollIntoView({ block: 'nearest' }); });
    b.innerHTML = ICO_LEY; b.append(el('span', '', 'Ver la ley')); b.setAttribute('aria-expanded', 'false'); c.querySelector('.fc-dorso .fc-pie').append(b);
  }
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
  const pis = $('t-inv').checked ? null : cajaPistas({ tipo: 'tj', key: id }); if (pis) pis.classList.add('fc-pis');
  if (pis && pis.bombilla) c.querySelector('.fc-frente .fc-pie').append(pis.bombilla);   // dentro de la cara de delante: gira con la tarjeta
  m.append(top, barra, c, ...(pis && pis.childElementCount ? [pis] : []), ...(ley ? [ley] : []), ctl, el('p', 'fc-ayuda', 'Espacio: girar. Flechas: moverte. Las que marques como no sabidas volverán antes.'));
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
  b3.focus({ preventScroll: true });
}
$('t-repasar').addEventListener('click', () => estudiar(false));
$('t-dif').addEventListener('click', () => { const l = filtraTj(getTarjetas()).filter(k => esDificil(k) && !tjFuera(k.id)); if (!l.length) return; cierraTj(); cierraLote(); empieza(l.map(k => k.id)); });
$('t-todas').addEventListener('click', () => estudiar(true));
$('t-azar').checked = !!getPrefs().tjAzar; $('t-inv').checked = !!getPrefs().tjInv;
$('t-azar').addEventListener('change', () => setPref('tjAzar', $('t-azar').checked));
$('t-inv').addEventListener('change', () => { setPref('tjInv', $('t-inv').checked); if (est) pintaEst(); });
document.addEventListener('keydown', e => {                          // flechas y espacio, solo con el modo estudio abierto
  if (!est || e.ctrlKey || e.metaKey || e.altKey || tab !== 'tarjetas' || hayForm() || document.body.classList.contains('art-abierto') || est.i >= est.ids.length) return;
  if (e.target.closest && e.target.closest('input,textarea,select,form')) return;
  if (e.key === 'ArrowRight') { est.i++; pintaEst(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft' && est.i > 0) { est.i--; pintaEst(); e.preventDefault(); }
  else if (e.key === ' ' && !(e.target.closest && e.target.closest('button,[role=button],summary,a'))) { const c = $('t-rep').querySelector('.fc'); if (c) { c.gira(); e.preventDefault(); } }
});

/* ---------- configurar ---------- */
function abreCfg() {
  const c = cfgMe(), p = getPrefs(); $('c-min').value = String(minutos()); $('c-nue').value = String(c.nuevos); $('c-rit').value = p.meRit || 'normal'; $('c-ord').value = c.orden; $('c-esc').value = c.esc ? '1' : '0'; $('c-aza').value = alAzar() ? '1' : '0'; $('c-solo').checked = !c.solo;
  const w = $('c-tip'); w.replaceChildren(); TIPOS_ME.forEach(([k, t]) => { const l = el('label', 'fc-op'), x = el('input'); x.type = 'checkbox'; x.checked = !c.no.includes(k); x.addEventListener('change', () => { const no = new Set(cfgMe().no); if (x.checked) no.delete(k); else no.add(k); setPref('meNo', Array.from(no)); }); l.append(x, document.createTextNode(t)); w.append(l); });
  const s = $('c-que'); s.replaceChildren(new Option('Elige qué', '')); _temario.bloques.forEach(b => { s.append(new Option('Todo el bloque ' + b.id, b.id)); temasConGeneral(b).forEach(t => s.append(new Option('\u2003' + codigoTema(t.id) + ': ' + t.corto, t.id))); }); $('c-rei').textContent = 'Reiniciar'; $('c-msg').textContent = ''; pintaPapelera();
  abreForm('c-form', 'c-min');
}
$('me-cfg').addEventListener('click', abreCfg);
const repPd = confirma($('p-del'), '¿Seguro? Pulsa otra vez', () => { tira('p', proEdit.id); sal(); }), repBd = confirma($('b-del'), '¿Seguro? Pulsa otra vez', () => { tira('b', tabEdit); sal(); });
[['c-min', 'meMin', v => +v], ['c-nue', 'meNue', v => +v], ['c-rit', 'meRit', v => v], ['c-ord', 'meOrd', v => v], ['c-esc', 'meEsc', v => v === '1'], ['c-aza', 'meAzar', v => v === '1']].forEach(([i, k, f]) => $(i).addEventListener('change', () => setPref(k, f($(i).value))));
$('c-solo').addEventListener('change', () => setPref('meSolo', !$('c-solo').checked));
$('c-form').addEventListener('submit', e => e.preventDefault()); $('c-copia').addEventListener('click', () => exportProgress());
let tRei = 0; $('c-que').addEventListener('change', () => { clearTimeout(tRei); tRei = 0; $('c-rei').textContent = 'Reiniciar'; });
$('c-rei').addEventListener('click', () => {                        // borra solo el progreso; artículos, tarjetas y huecos propios se quedan
  const a = $('c-que').value, l = a ? enSesion(arbol().filter(p => enAmb(p.tema, a))).filter(x => x.st.s) : []; if (!l.length) { $('c-msg').textContent = a ? 'Ahí no hay progreso que reiniciar.' : 'Elige un bloque o un tema.'; return; }
  if (!tRei) { $('c-rei').textContent = '¿Seguro? Se pierde el progreso de ' + l.length; tRei = setTimeout(() => { tRei = 0; $('c-rei').textContent = 'Reiniciar'; }, 5000); return; }
  clearTimeout(tRei); tRei = 0; $('c-rei').textContent = 'Reiniciar'; const tj = tarjetasRaw(), me = memoRaw(), t = nowT();
  l.forEach(x => { const r = x.tipo === 'tj' ? tj : me, k = x.tipo === 'tj' ? x.key : 'e:' + x.key; if (r[k]) r[k] = { ...r[k], c: 0, s: '', u: '', i: '', d: 0, fl: '', t: t }; }); jset(localStorage, LS.tarjetas, tj); jset(localStorage, LS.memo, me); scheduleSync(); $('c-msg').textContent = 'Reiniciado: ' + plural(l.length, 'elemento', 'elementos') + '.'; renderHoy();
});

/* ---------- tablas propias ---------- */
let tabEdit = null, tabAp = '';
function abreTabla(t, a) { $('b-form-t').textContent = t ? 'Editar tabla' : 'Nueva tabla'; $('b-ti').value = t ? t.ti : ''; $('b-x').value = t ? t.x : ''; $('b-pi').value = t ? (t.pi || stEj(memoRaw(), t.key).pi || []).join('\n') : ''; const te = t ? t.tema : a ? a.tema : amb; $('b-tema').value = _temario.byId[te] ? te : ''; $('b-msg').textContent = ''; $('b-del').classList.toggle('hide', !t || (t.serie && !t.mia)); repBd(); $('b-del').textContent = t && t.serie ? 'Volver a la original' : 'Borrar tabla'; abreForm('b-form', 'b-ti'); tabEdit = t ? t.id : null; tabAp = t ? t.ap || '' : a && a.o ? a.id : ''; prevTabla(); }
const vistaTabla = x => { const d = leeTabla(x); return mdHtml('| ' + [d.cab, d.cab.map(() => '---')].concat(d.filas).map(f => f.map(c => c.replace(/\|/g, '/')).join(' | ')).join(' |\n| ') + ' |', true); };
function prevTabla() { $('b-prev').replaceChildren(); if (leeTabla($('b-x').value)) $('b-prev').append(vistaTabla($('b-x').value)); }
$('b-x').addEventListener('input', prevTabla);
$('b-tema').addEventListener('change', () => { tabAp = ''; });
$('b-form').addEventListener('submit', e => {
  e.preventDefault(); const ti = $('b-ti').value.trim(); if (!ti || !leeTabla($('b-x').value)) { $('b-msg').textContent = ti ? 'Necesito una fila de títulos y al menos otra fila, con dos columnas o más.' : 'Ponle un nombre a la tabla.'; return; }
  guardaMemo('b:' + (tabEdit || nowT().toString(36)), { ti: ti, x: $('b-x').value.trim(), tema: $('b-tema').value, ap: tabAp, pi: limpiaPi($('b-pi').value.split('\n')) }); sal();
});

/* ---------- crear o editar un apartado ---------- */
let objTemaTocado = false, objMas = null;                           // objMas: datos que no están en el formulario (etiquetas que recoge)
async function abreObj(o, pre) {
  const d = o || pre || {}; objTemaTocado = !!d.tema; $('o-form-t').textContent = o ? 'Editar apartado' : 'Nuevo apartado';
  $('o-n').value = d.n !== undefined ? d.n : d.ets ? '' : d.tema ? (NORMAS_TEMA[bloqueOf(d.tema)] || [''])[0] : getPrefs().meN || 'lpac'; $('o-arts').value = d.n && d.arts ? resumeArts(d).replace(/^Arts?\. /, '') : ''; $('o-ti').value = d.ti || ''; $('o-pac').value = d.pac || ''; $('o-tema').value = d.tema && _temario.byId[d.tema] ? d.tema : ''; $('o-msg').textContent = '';
  abreForm('o-form', 'o-ti'); objEdit = o ? o.id : null; objMas = d.ets ? { ets: d.ets } : null; await normaObj();
}
async function normaObj() {                                         // carga la norma elegida y rellena el desplegable de títulos y capítulos
  const n = $('o-n').value, s = $('o-cap'); $('o-msg').textContent = ''; $('o-ley').classList.toggle('hide', !n); $('o-prev').textContent = ''; if (!n) return;
  try { await cargaNorma(n); await cargaEstr(n); } catch (e) { $('o-msg').textContent = 'No he podido cargar esta norma. Comprueba la conexión.'; return; }
  if ($('o-n').value !== n) return;
  s.replaceChildren(new Option('O elige un título o capítulo', ''));
  const op = (x, niv) => s.append(new Option('\u2003'.repeat(niv) + x.titulo + ' (' + (x.desde === x.hasta ? x.desde : x.desde + ' a ' + x.hasta) + ')', x.desde === x.hasta ? x.desde : x.desde + ' a ' + x.hasta));
  ESTR[n].titulos.forEach(t => { op(t, 0); (t.grupos || []).forEach(g => { op(g, 1); (g.tramos || []).forEach(q => op(q, 2)); }); });
  previoObj();
}
function previoObj() {
  const n = $('o-n').value, p = $('o-prev'); if (!n) return { arts: [], mal: [] }; if (!ARTS[n]) return null;
  const l = leeArts($('o-arts').value, Object.keys(ARTS[n])); p.textContent = '';
  if (l.arts.length) {
    const es = ejsObj({ n: n, arts: l.arts }).filter(e => e.auto), li = es.filter(e => e.tipo === 'lista').length, tj = tjsObj({ n: n, arts: l.arts }, getTarjetas()).length;
    p.textContent = 'De ahí salen ' + plural(li, 'lista', 'listas') + ' y ' + plural(es.length - li, 'texto con huecos', 'textos con huecos') + (tj ? ', y ' + plural(tj, 'tarjeta tuya cita', 'tarjetas tuyas citan') + ' estos artículos' : '') + '.' + (l.arts.length > 30 ? ' Son muchos artículos para un apartado: mejor por capítulos.' : '');
    if (!objTemaTocado) { const t = temaDeArt(n, l.arts[0]); $('o-tema').value = _temario.byId[t] ? t : ''; }
  }
  return l;
}
$('o-n').addEventListener('change', () => { $('o-arts').value = ''; normaObj(); });
$('o-cap').addEventListener('change', () => { if ($('o-cap').value) { $('o-arts').value = $('o-cap').value; previoObj(); } });
$('o-arts').addEventListener('input', () => { $('o-msg').textContent = ''; $('o-cap').value = ''; previoObj(); }); $('o-tema').addEventListener('change', () => { objTemaTocado = true; });
$('o-form').addEventListener('submit', e => {
  e.preventDefault(); const l = previoObj(), n = $('o-n').value, ti = $('o-ti').value.trim(); if (!l) return;
  if (n && (l.mal.length || !l.arts.length)) { $('o-msg').textContent = l.mal.length ? 'No encuentro en esta norma: ' + l.mal.join(', ') + '.' : 'Escribe al menos un artículo, por ejemplo: 114, 121 a 126. Si no va de una ley, elige «Ninguna» en Norma.'; $('o-arts').focus(); return; }
  if (!n && !ti) { $('o-msg').textContent = 'Ponle un nombre al apartado.'; $('o-ti').focus(); return; }
  if (n) setPref('meN', n); const id = setObjetivo(objEdit, { n: n, arts: l.arts, ti: ti, pac: normPac($('o-pac').value), tema: $('o-tema').value, ...(objMas || {}) }), h = hrefAp(id); cierraForm(); if (location.hash === h) { renderHoy(); window.scrollTo(0, 0); } else location.hash = h;
});

/* tabla: se ven los títulos y la primera columna; el resto se descubre de una en una */
function sesTabla(c, pie, x) {
  const t = x.e, cab = el('div', 'me-cab'), w = el('div', 'me-tabw'), tb = el('table', 'me-tab'), bs = []; c.dataset.b = bloqueOf(t.tema) || 'x'; cab.append(el('span', '', t.n0 ? zDe(t.n0).corto : 'Tabla tuya'), el('span', 'me-tipo', 'Tabla')); c.append(cab, el('div', 'me-q', t.ti));
  const tr = el('tr'); t.d.cab.forEach(h => tr.append(el('th', '', h))); const th = el('thead'); th.append(tr); tb.append(th); const bo = el('tbody'); let hecho = false;
  const fin = () => { if (hecho || bs.some(b => !b.classList.contains('on'))) return; hecho = true; pie.replaceChildren(notas(x)); };
  t.d.filas.forEach(f => { const r = el('tr'); t.d.cab.forEach((h, i) => { const v = f[i] || '', d = el(i ? 'td' : 'th'); d.dataset.h = h; if (!i || !v || v === '—') d.append(document.createTextNode(v)); else { const b = boton('me-h', '?', () => { const on = b.classList.toggle('on'); b.textContent = on ? v : '?'; b.setAttribute('aria-label', f[0] + ', ' + h + (on ? ': ' + v + '. Volver a tapar' : ': descubrir')); fin(); }); b.setAttribute('aria-label', f[0] + ', ' + h + ': descubrir'); bs.push(b); d.append(b); } r.append(d); }); bo.append(r); });
  tb.append(bo); w.append(tb); const ext = el('div', 'tj-fila me-extra'); ext.append(boton('mini', 'Editar tabla', () => editaSes(x))); c.append(w, ext); pie.append(boton('btn me-ver', 'Descubrir todo', () => bs.forEach(b => { if (!b.classList.contains('on')) b.click(); })));
}
/* hoja en blanco: escribes el artículo entero y se compara con el BOE, señalando los datos clave que has puesto y los que no */
function sesHoja(c, pie, x) {
  const e = x.e, ta = el('textarea', 'me-ta'), t = artT(e), q0 = el('div', 'me-q', e.propio ? '' : 'Artículo ' + e.art + (t ? '. ' + t : '')); if (e.propio) q0.append(mdHtml(e.ti, true)); c.dataset.b = bqDe(x); c.append(cabEj(x, 'Hoja en blanco'), q0); const exh = el('div', 'tj-fila me-extra'); extras(exh, x); ta.rows = 10; ta.placeholder = 'Escribe todo lo que recuerdes, con tus palabras. No hace falta que sea literal.'; ta.setAttribute('aria-label', 'Escribe el artículo de memoria'); c.append(ta);
  const er = el('p', 'bib-msg'); er.setAttribute('role', 'alert'); c.append(er); ta.addEventListener('input', () => { er.textContent = ''; });
  const ver = nada => {
    const suyo = ta.value.trim(); if (!suyo && !nada) { er.textContent = 'Escribe algo o pulsa «No me acuerdo».'; ta.focus(); return; } ta.remove(); er.remove(); pie.replaceChildren();
    const pl = plazosDe(suyo), nb = normaBusca(suyo), v = el('div', 'me-comp'), a = el('div', 'me-mia'), b = el('div', 'me-ofi'); let n = 0, ok = 0; a.append(el('b', '', 'Lo que has escrito'), el('p', '', suyo || 'Nada')); b.append(el('b', '', e.propio ? 'Respuesta correcta' : 'Texto del BOE'));
    const suyos = e.hs && e.hs.some(h => h.length); e.ps.forEach((p, ip) => { const q = el('p', 'me-txt'); let pos = 0; (suyos ? e.hs[ip] : huecosAuto(p.t)).forEach(h => { const s = p.t.slice(h[0], h[1]), pz = Object.keys(plazosDe(s))[0], si = pz ? !!pl[pz] : nb.includes(normaBusca(s).slice(0, Math.max(5, s.length - 2))); n++; if (si) ok++; q.append(document.createTextNode(p.t.slice(pos, h[0])), el('mark', si ? 'me-m-si' : 'me-m-no', s)); pos = h[1]; }); q.append(document.createTextNode(p.t.slice(pos))); b.append(q); });
    c.append(el('p', 'me-cu', n ? 'Datos clave: ' + ok + ' de ' + n + '.' : 'Compara los dos textos.'), v, exh); v.append(a, b); if (n) v.before(el('p', 'fine', 'En verde, los que has puesto. En rojo, los que faltan o has escrito de otra forma.')); pie.append(notas(x, n ? (ok === n ? 's' : ok >= n * .6 ? 'd' : 'n') : ''));
  };
  c.append(exh);
  pie.append(boton('btn me-ver', e.propio ? 'Comparar' : 'Comparar con el BOE', () => ver(false)), boton('btn ghost', 'No me acuerdo', () => ver(true)));
}
const porPalabra = (t, l) => [].concat(...l.map(([a, b]) => Array.from(t.slice(a, b).matchAll(/\S+/g), m => [a + m.index, a + m.index + m[0].length])));   // al practicar, un hueco por palabra
const NUMP = { un: '1', uno: '1', una: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9', diez: '10', once: '11', doce: '12', quince: '15', veinte: '20', treinta: '30' };
/* huecos escribiendo: vale la cifra o la palabra («3 meses» o «tres meses») */
function igualHueco(a, b) { const p = Object.keys(plazosDe(a))[0], q = Object.keys(plazosDe(b))[0]; return q ? p === q && /natural/i.test(a) === /natural/i.test(b) : (NUMP[plano(a)] || plano(a)) === (NUMP[plano(b)] || plano(b)); }
/* ---------- la sesión ---------- */
function empiezaSes(lista, nom) { if (!lista.length) return; cierraForm(); $('me-aviso').classList.add('hide'); ses = { cola: lista.map(x => ({ tipo: x.tipo, key: x.key, e: x.e })), i: 0, res: {}, vez: {}, nom: nom, h: [] }; $('me-hoy').classList.add('hide'); $('me-ses').classList.remove('hide'); document.body.classList.add('me-en'); pintaSes(); }
function quitaSes() { ses = null; $('me-ses').classList.add('hide'); $('me-ses').replaceChildren(); $('me-hoy').classList.remove('hide'); document.body.classList.remove('me-en', 'me-ancho'); }
function cierraSes() { quitaSes(); renderHoy(); window.scrollTo(0, 0); }
const estadoDe = x => (x.tipo === 'tj' ? getTarjetas().find(k => k.id === x.key) : stEj(memoRaw(), x.key));
const cuando = s => { const d = Math.round((new Date(s + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'mañana' : 'en ' + d + ' días'; };
const NOTAS = [['n', 'No lo sé', 'me-no'], ['d', 'Con dudas', 'me-du'], ['s', 'Lo sé', 'me-si']];
function activaLey() {                                             // ya respondido: la norma y el artículo del encabezado pasan a ser enlace
  const s = $('me-ses').querySelector('span.me-ley'); if (!s) return;
  const z = zDe(s.dataset.n), art = s.dataset.art, ap = s.dataset.ap, a = el('a', 'me-ley', s.textContent);
  a.href = urlBoe(z, art.replace(/\s+/g, '')); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = 'Abrir el artículo ' + art;
  a.addEventListener('click', ev => { if (ART_TXT.has(z.n)) { ev.preventDefault(); abreArticulo(z, art, a, ap ? { ap: ap, letra: '' } : null); } });
  s.replaceWith(a);
}
function notas(x, sug) {
  activaLey();
  if (x.pis && sug !== 'n') sug = 'd'; const ya = ses.h[ses.i]; const cp = $('me-ses').querySelector('.mp-pis'); if (cp) cp.fin();   // con pista no cuenta como sabido del todo
                                             // las tres respuestas, con cuándo volverá según cada una
  const st = ya ? ya.ant : estadoDe(x) || {}, w = el('div', 'me-notas'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', '¿Lo sabías?');
  NOTAS.forEach(([v, t, c], i) => { const b = boton('me-nota ' + c + (sug === v ? ' sug' : '') + (ya && ya.v === v ? ' antes' : ''), '', () => puntua(v)); b.dataset.v = v; b.append(el('b', '', t), el('span', '', v === 'n' ? 'al final de la sesión' : cuando(pasaCaja(st, v).s))); b.title = 'Tecla ' + (i + 1); w.append(b); });
  return w;
}
function puntua(v) {
  const i = ses.i, x = ses.cola[i], ya = ses.h[i];
  if (ya) { vuelveProg(x.tipo, x.key, ya.ant); const j = ya.re ? ses.cola.indexOf(ya.re) : -1; if (j > i && !ses.h[j]) { ses.cola.splice(j, 1); ses.h.splice(j, 1); } }   // cambia la respuesta: se deshace la anterior
  const h = { v: v, ant: ya ? ya.ant : progDe(x.tipo, x.key), re: null };
  if (x.tipo === 'tj') repasaTarjeta(x.key, v); else guardaMemo('e:' + x.key, pasaCaja(stEj(memoRaw(), x.key), v));
  if (!ses.res[x.key] || ses.cola.findIndex(q => q.key === x.key) === i) ses.res[x.key] = v;   // el resumen cuenta la primera vez que sale, no las repeticiones
  if (v === 'n' && ses.cola.filter(q => q.key === x.key).length <= 3) { h.re = { ...x }; ses.cola.push(h.re); }
  ses.h[i] = h;
  ses.i++; pintaSes();
}
function quitaEj(x) {                                               // «No me interesa»: fuera de los repasos, sin borrar nada
  const S = ses, k = x.key, antes = stEj(memoRaw(), k).x, i0 = S.i, res = S.res[k], quitados = [];
  guardaMemo('e:' + k, { x: 1 });
  for (let j = S.cola.length - 1; j >= 0; j--) if (S.cola[j].key === k) { quitados.unshift({ j: j, q: S.cola[j], h: S.h[j] }); S.cola.splice(j, 1); S.h.splice(j, 1); }
  S.i -= quitados.filter(q => q.j < i0).length; delete S.res[k]; pintaSes();
  let hecho = false;
  avisa('Quitado de tus repasos.', () => {
    if (hecho) return; hecho = true; guardaMemo('e:' + k, { x: antes === undefined ? null : antes }); $('me-aviso').classList.add('hide');
    if (ses !== S) { if (!ses) refresca(); return; }
    quitados.forEach(q => { S.cola.splice(q.j, 0, q.q); S.h.splice(q.j, 0, q.h); }); if (res) S.res[k] = res; S.i = i0; pintaSes();
  });
}
function pintaSes() {
  const m = $('me-ses'); m.replaceChildren(); if (!ses) return; if (ses.i >= ses.cola.length) return finSes(m);
  const x = ses.cola[ses.i], st = estadoDe(x); if (x) document.body.classList.toggle('me-ancho', x.tipo === 'tabla' || x.tipo === 'hoja'); if (!st) { ses.cola.splice(ses.i, 1); ses.h.splice(ses.i, 1); return pintaSes(); }
  const top = el('div', 'fc-top'), barra = el('div', 'fc-barra'), bi = el('i'); bi.style.width = Math.round(ses.i / ses.cola.length * 100) + '%'; barra.append(bi);
  const ant = boton('mini', '‹ Anterior', () => { ses.i--; pintaSes(); }), ya = ses.h[ses.i]; ant.disabled = !ses.i;
  top.append(boton('btn small ghost', 'Salir', cierraSes), el('span', 'fc-pos', (ses.i + 1) + ' / ' + ses.cola.length), el('span', 'fc-tema', ses.nom), ant, boton('mini', ya ? 'Siguiente ›' : 'Saltar ›', () => { ses.i++; pintaSes(); }));
  const c = el('section', 'me-ej'), pie = el('div', 'me-pie'); c.tabIndex = -1; m.append(top, barra); if (ya) m.append(el('p', 'mp-ya-r', 'Ya contestaste «' + NOTAS.find(n => n[0] === ya.v)[1] + '». Si contestas otra vez, cuenta la nueva.')); const pis = cajaPistas(x); m.append(c, pis, pie);
  ({ tj: sesTj, lista: sesLista, huecos: sesHuecos, tabla: sesTabla, hoja: sesHoja })[x.tipo](c, pie, x, st); if (pis.bombilla && !ses.h[ses.i]) { c.classList.add('con-bombilla'); c.append(pis.bombilla); } if (ses.h[ses.i]) activaLey(); const bf = boton('btn ghost me-quita', 'No me interesa', () => {}); confirma(bf, '¿Quitarlo de tus repasos? Pulsa otra vez', () => quitaEj(x)); const alFinal = () => { if (pie.lastChild !== bf) pie.append(bf); }; alFinal(); new MutationObserver(alFinal).observe(pie, { childList: true }); c.focus({ preventScroll: true }); window.scrollTo(0, 0);
}
function cabEj(x, txt) {                                            // norma y artículo, con acceso al texto completo
  if (x.e.propio) { const h = el('div', 'me-cab'); h.append(el('span', '', x.e.tema && _temario.byId[x.e.tema] ? temaLabel(x.e.tema) : 'Material tuyo'), el('span', 'me-tipo', txt)); return h; }
  const h = el('div', 'me-cab'), z = zDe(x.e.n); const a = el('span', 'me-ley', z.corto + ', art. ' + x.e.art + (x.e.ap ? '.' + x.e.ap : '')); a.dataset.n = z.n; a.dataset.art = x.e.art; a.dataset.ap = x.e.ap || '';
  h.append(a, el('span', 'me-tipo', txt)); return h;
}
const verArt = x => { const b = boton('mini', 'Ver el artículo', () => abreArticulo(zDe(x.e.n), x.e.art, b, x.e.ap ? { ap: x.e.ap, letra: '' } : null)); return b; };
/* botones de cada ejercicio: ver la ley, elegir los huecos y editar el texto, todo sin salir de la práctica */
function extras(ex, x) {
  if (!x.e.propio) ex.append(verArt(x));
  if (x.tipo === 'huecos') ex.append(boton('mini', 'Elegir huecos', () => abreAjuste(x.e, ok => { if (ok && x.e.propio) releeEj(x); pintaSes(); })));
  ex.append(boton('mini', 'Editar texto', () => editaSes(x)));
}
function releeEj(x, key) {                                         // vuelve a leer lo guardado y lo pone en todas las veces que ese ejercicio está en la sesión
  const k = key || x.key, e = k.startsWith('tabla:') ? getTablas().find(t => t.key === k) : getPropios(memoRaw()).find(p => p.key === k), vieja = x.key;
  if (!e) return;
  ses.cola.forEach(q => { if (q.key === vieja) { q.e = e; q.key = k; } });
  if (k !== vieja && vieja in ses.res) { ses.res[k] = ses.res[vieja]; delete ses.res[vieja]; }
}
function textoCon(e, hs) { return e.ps.map((p, i) => (hs[i] || []).slice().reverse().reduce((s, [A, B]) => s.slice(0, A) + '[[' + s.slice(A, B) + ']]' + s.slice(B), p.t)).join('\n'); }
function editaSes(x) {
  const c = $('me-ses').querySelector('.me-ej'), e = x.e, tabla = x.tipo === 'tabla', st = estadoDe(x) || {}, ley = !tabla && !e.propio;
  const f = el('form', 'me-corr me-edita'), campo = (txt, n) => { const l = el('label', 'bf-f', txt); l.append(n); f.append(l); return n; };
  const ti = campo(x.tipo === 'lista' && !tabla ? 'Título o pregunta' : 'Título', el('input')); ti.type = 'text'; ti.maxLength = 160;
  const lista = !tabla && x.tipo === 'lista';
  const tx = lista ? el('textarea') : campo(tabla ? 'Tabla: columnas separadas por |' : 'Texto. Lo que va entre [[ ]] se tapa', el('textarea')); tx.rows = 8;
  if (lista) { const d = el('div', 'bf-f'), l = el('label', '', 'Un elemento por línea'); tx.id = 'me-lx'; l.htmlFor = tx.id; d.append(l, tx); f.append(d); }
  if (ley) {
    const nom = e.tipo === 'lista' && e.lead ? e.lead : artT(e) || 'Artículo ' + e.art;
    ti.value = tituloLey(nom) + ' (art. ' + e.art + (e.ap ? '.' + e.ap : '') + ' ' + zDe(e.n).corto + ')';
    tx.value = e.tipo === 'lista' ? e.items.map(i => i.l + (/\d/.test(i.l) ? '. ' : ') ') + i.t.replace(/\n/g, ' ')).join('\n') : textoCon(e, e.tipo === 'huecos' ? huecosDe(e, st) : []);
  } else { ti.value = e.ti; tx.value = e.x; }
  if (!tabla && x.tipo !== 'lista') f.append(boton('btn small ghost', 'Tapar lo seleccionado', () => { const a = tx.selectionStart, q = tx.value.slice(a, tx.selectionEnd).trim(); if (!q) { msg.textContent = 'Selecciona antes en el texto lo que quieras tapar.'; tx.focus(); return; } msg.textContent = ''; const i = tx.value.indexOf(q, a); tx.setRangeText('[[' + q.replace(/\[\[|\]\]/g, '') + ']]', i, i + q.length, 'end'); tx.focus(); }));
  const pi = campo('Pistas: una por línea, hasta tres', el('textarea')); pi.rows = 3; pi.value = (tabla ? e.pi || st.pi || [] : pistasPropias(x, st)).join('\n');
  const msg = el('p', 'bib-msg'); msg.setAttribute('role', 'alert'); const ac = el('div', 'tj-fila'), g = el('button', 'btn small', 'Guardar'); g.type = 'submit';
  ac.append(g, boton('btn small ghost', 'Cancelar', () => pintaSes())); f.append(msg, ac);
  if (ley) f.append(el('p', 'fine', 'Tu versión sustituye a la que sale de la ley. Si la borras, vuelve la original.'));
  f.addEventListener('submit', ev => {
    ev.preventDefault(); const t = ti.value.trim(), v = tx.value.trim(), p = limpiaPi(pi.value.split('\n'));
    if (tabla) {
      if (!t || !leeTabla(v)) { msg.textContent = t ? 'Necesito una fila de títulos y al menos otra fila, con dos columnas o más.' : 'Ponle un nombre a la tabla.'; return; }
      guardaMemo('b:' + e.id, { ti: t, x: v, tema: e.tema || '', ap: e.ap || '', pi: p }); releeEj(x); return pintaSes();
    }
    const it = { tipo: x.tipo, ti: t, x: v, mn: e.mn || '', pi: p }, er = fallaMat(it); if (er) { msg.textContent = er; return; }
    if (!ley) { guardaMemo('p:' + e.id, { ti: t, x: v, pi: p }); releeEj(x); return pintaSes(); }
    const id = nuevoId(), o = stEj(memoRaw(), x.key), a = getObjetivos().find(y => y.n === e.n && y.arts.includes(e.art)), pr = {};
    guardaMemo('p:' + id, { k: x.tipo, ti: t, x: v, mn: e.mn || '', pi: p, tema: a ? a.tema || '' : temaDeArt(e.n, e.art), ap: a ? a.id : '', cr: nowT(), de: x.key, dx: o.x === undefined ? null : o.x });
    PROG.forEach(q => { if (o[q] !== undefined) pr[q] = o[q]; }); if (Object.keys(pr).length) guardaMemo('e:propio:' + id + ':T', pr);
    guardaMemo('e:' + x.key, { x: 1 }); releeEj(x, 'propio:' + id + ':T'); pintaSes();
  });
  [...c.children].forEach(n => n.classList.add('hide')); $('me-ses').querySelector('.me-pie').classList.add('hide'); $('me-ses').querySelector('.mp-pis').classList.add('hide');
  c.append(f); if (lista) montaFormato('me-lx', true); tx.focus({ preventScroll: true }); c.scrollIntoView({ block: 'start' });
}
function sesTj(c, pie, x, k) {
  const cab = el('div', 'me-cab'), def = normaTj(k); c.dataset.b = bloqueOf(k.tema) || 'x';
  cab.append(el('span', '', (k.tema && _temario.byId[k.tema] ? temaLabel(k.tema) : 'General') + tambien(k)), el('span', 'me-tipo', k.et || 'Tarjeta'));
  const q = el('div', 'me-q'); q.append(mdHtml(k.p, true, def)); const ta = el('textarea', 'me-ta'); ta.rows = 3; ta.placeholder = 'Dila en voz alta o escríbela aquí'; ta.setAttribute('aria-label', 'Tu respuesta (opcional)');
  c.append(cab, q, ta);
  const ver = boton('btn me-ver', 'Ver la respuesta', () => {
    const suyo = ta.value.trim(); ta.remove(); ver.remove(); if (suyo) { const s = el('div', 'me-mia'); s.append(el('b', '', 'Tu respuesta'), el('p', '', suyo)); c.append(s); }
    const r = el('div', 'me-r'); r.append(mdHtml(k.r, true, def)); c.append(r); const fr = fragmentos({ tipo: 'tj', p: k.p, r: k.r }, parrafos(citasTj(k))); if (fr.length) c.append(cajaLey(fr));
    const ed = el('div', 'tj-fila me-extra'); ed.append(boton('mini', 'Corregir esta tarjeta', () => corrige(k))); c.append(ed); pie.append(notas(x));
  });
  pie.append(ver);
}
function corrige(k) {                                               // corrección rápida sin salir de la sesión
  const c = $('me-ses').querySelector('.me-ej'), f = el('form', 'me-corr'), p = el('textarea'), r = el('textarea'); p.value = k.p; r.value = k.r; p.rows = 2; r.rows = 4; p.setAttribute('aria-label', 'Pregunta'); r.setAttribute('aria-label', 'Respuesta');
  const ac = el('div', 'tj-fila'), g = el('button', 'btn small', 'Guardar'); g.type = 'submit'; ac.append(g, boton('btn small ghost', 'Cancelar', () => f.remove())); f.append(p, r, ac);
  f.addEventListener('submit', e => { e.preventDefault(); if (!p.value.trim() || !r.value.trim()) return; setTarjeta(k.id, { p: p.value, r: r.value, tema: k.tema, et: k.et }); const n = getTarjetas().find(y => y.id === k.id); f.remove(); c.querySelector('.me-q').replaceChildren(mdHtml(n.p, true, normaTj(n))); c.querySelector('.me-r').replaceChildren(mdHtml(n.r, true, normaTj(n))); });
  const viejo = c.querySelector('.me-corr'); if (viejo) viejo.remove(); c.append(f); p.id = 'me-cp'; r.id = 'me-cr'; montaFormato('me-cp'); montaFormato('me-cr'); f.querySelectorAll('.f-vp').forEach(b => b.click()); p.focus();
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
  const e = x.e, n = e.items.length, ta = el('textarea', 'me-ta'); c.dataset.b = bqDe(x); c.append(cabEj(x, 'Lista de ' + n));
  const t = artT(e), q0 = el('div', 'me-q', e.propio ? '' : e.lead || 'Enumera los ' + n + ' elementos'); if (e.propio) q0.append(mdHtml(e.ti, true)); if (t) c.append(el('p', 'me-art', t)); c.append(q0);
  ta.rows = Math.min(10, n + 1); ta.placeholder = 'Uno por línea, con tus palabras. Son ' + n + '.'; ta.setAttribute('aria-label', 'Escribe la lista de memoria, uno por línea'); c.append(ta);
  const er = el('p', 'bib-msg'); er.setAttribute('role', 'alert'); c.append(er); ta.addEventListener('input', () => { er.textContent = ''; });
  const ver = nada => {
    if (!nada && !ta.value.trim()) { er.textContent = 'Escribe al menos uno o pulsa «No me sale ninguno».'; ta.focus(); return; }
    const suyo = ta.value.trim(), ok = casa(e.items, suyo); ta.remove(); er.remove(); pie.replaceChildren();
    if (suyo) { const s = el('div', 'me-mia'); s.append(el('b', '', 'Lo que has escrito'), el('p', '', suyo)); c.append(s); }
    const cu = el('p', 'me-cu'); cu.setAttribute('aria-live', 'polite'); c.append(cu); if (e.mn) c.append(el('p', 'me-mne', e.mn)); const np = el('div'), ul = el('div', 'me-items'); c.append(ul);
    const pinta = () => { const k = ok.filter(Boolean).length; cu.textContent = k === n ? 'Completa: ' + n + ' de ' + n + '.' : k + ' de ' + n + '. Te ' + (n - k === 1 ? 'falta 1.' : 'faltan ' + (n - k) + '.'); x.fl = e.items.filter((_, i) => !ok[i]).map(i => i.l); np.replaceChildren(notas(x, k === n ? 's' : k >= n * .6 ? 'd' : 'n')); };
    e.items.forEach((it, i) => { const l = el('label', 'me-it' + (ok[i] ? ' si' : '')), q = el('input'); q.type = 'checkbox'; q.checked = ok[i]; q.addEventListener('change', () => { ok[i] = q.checked; l.classList.toggle('si', q.checked); guardaFl(); pinta(); }); const tx = el('span', 'md', it.l + (/\d/.test(it.l) ? '. ' : ') ')); mdInline(tx, it.t); l.append(q, tx); ul.append(l); });
    const guardaFl = () => guardaMemo('e:' + x.key, { fl: e.items.filter((_, i) => !ok[i]).map(i => i.l).filter(l => l.length === 1).join('') });
    const ex = el('div', 'tj-fila me-extra'); extras(ex, x); c.append(el('p', 'fine', 'He marcado los que me parece que has puesto. Compara la redacción y corrige las marcas.'), ex); pie.append(np); guardaFl(); pinta(); cu.scrollIntoView({ block: 'nearest' });
  };
  pie.append(boton('btn me-ver', 'Comprobar', () => ver(false)), boton('btn ghost', 'No me sale ninguno', () => ver(true)));
}
function sesHuecos(c, pie, x, st) {
  const e = x.e, hs = huecosDe(e, st), bs = []; c.dataset.b = bqDe(x); c.append(cabEj(x, 'Texto con huecos')); const t = artT(e); if (t) c.append(el('p', 'me-art', t)); if (e.propio) { const q0 = el('div', 'me-q'); q0.append(mdHtml(e.ti, true)); c.append(q0); }
  const esc = cfgMe().esc; let hecho = false; const fin = () => { if (hecho || bs.some(b => !b.classList.contains('on'))) return; hecho = true; pie.replaceChildren(notas(x)); };
  e.ps.forEach((p, i) => {
    const q = el('p', 'me-txt'); let pos = 0;
    porPalabra(p.t, hs[i]).forEach(([a, b]) => { q.append(document.createTextNode(p.t.slice(pos, a))); const s = p.t.slice(a, b); if (esc) { const h = el('input', 'me-hi'); h.type = 'text'; h.autocomplete = 'off'; h.size = Math.max(6, Math.min(26, s.length)); h.setAttribute('aria-label', 'Hueco ' + (bs.length + 1)); h._s = s; h.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); const i = bs.indexOf(h); if (bs[i + 1]) bs[i + 1].focus(); else pie.querySelector('.me-ver').click(); } }); bs.push(h); q.append(h); pos = b; return; } const num = bs.length + 1, h = boton('me-h', '?', () => { const on = h.classList.toggle('on'); h.textContent = on ? s : '?'; h.setAttribute('aria-label', 'Hueco ' + num + (on ? ': ' + s + '. Volver a tapar' : ': descubrir')); fin(); }); h.setAttribute('aria-label', 'Hueco ' + num + ': descubrir'); bs.push(h); q.append(h); pos = b; });
    q.append(document.createTextNode(p.t.slice(pos))); c.append(q);
  });
  if (!esc) c.append(el('p', 'fine', 'Toca un hueco descubierto para volver a taparlo.'));
  const ex = el('div', 'tj-fila me-extra'); extras(ex, x); c.append(ex);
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
  if (cola.length) ac.append(boton('btn small ghost', '‹ Volver a la última', () => { ses.i = cola.length - 1; pintaSes(); }));
  const f = boton('btn small ghost', 'Terminar', cierraSes); ac.append(f); w.append(ac); m.append(w); f.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {                          // en la sesión: Intro o espacio descubre; 1, 2 y 3 responden
  if (!ses || tab !== 'hoy' || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('art-abierto')) return;
  if (e.target.closest && e.target.closest('input,textarea,select,form')) return;
  const p = $('me-ses'), i = ['1', '2', '3'].indexOf(e.key);
  if (p.querySelector('.me-edita')) return;
  if (e.key === 'ArrowLeft' && ses.i > 0) { e.preventDefault(); ses.i--; pintaSes(); }
  else if (e.key === 'ArrowRight' && ses.i < ses.cola.length) { e.preventDefault(); ses.i++; pintaSes(); }
  else if (i >= 0) { const b = p.querySelectorAll('.me-nota')[i]; if (b) { e.preventDefault(); b.click(); } }
  else if ((e.key === ' ' || e.key === 'Enter') && !(e.target.closest && e.target.closest('button,a,summary'))) { const b = p.querySelector('.me-ver'); if (b) { e.preventDefault(); b.click(); } }
});

/* ---------- elegir a mano las palabras que se ocultan ---------- */
function abreAjuste(e, fin) {
  const ov = el('div', 'art-ov'), box = el('div', 'art-box'), cab = el('div', 'art-cab'), tit = el('div', 'art-tit'), cu = el('div', 'art-cuerpo md'), pie = el('div', 'art-pie'), ret = document.activeElement, st = stEj(memoRaw(), e.key), hs = huecosDe(e, st), ps = [];
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Elegir huecos'); box.tabIndex = -1;
  tit.append(el('span', 'art-norma', e.propio ? 'Tu texto' : zDe(e.n).corto + ', art. ' + e.art), el('h2', 'art-h', 'Toca las palabras que quieres ocultar'));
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
    if (!n) { av.textContent = 'Marca al menos una palabra.'; return; }
    if (e.propio) { guardaMemo('p:' + e.id, { x: textoCon(e, e.ps.map(p => h[p.i] || [])) }); cierra(true); return; }
    guardaMemo('e:' + e.key, { h: h, ln: e.ln, x: 0 }); cierra(true);
  };
  const x = boton('art-x', '×', () => cierra(false)); x.setAttribute('aria-label', 'Cerrar sin guardar'); cab.append(tit, x);
  if (!e.propio) pie.append(boton('mini', 'Volver a los automáticos', () => { const r = { ...stEj(memoRaw(), e.key) }; guardaMemo('e:' + e.key, { h: null, ln: 0, x: e.auto ? 0 : 1 }); cierra(!!e.auto || !!r.x); }));
  pie.append(av, boton('mini azul', 'Guardar', guarda));
  box.append(cab, cu, pie); ov.append(box); ov.addEventListener('click', ev => { if (ev.target === ov) cierra(false); }); document.body.append(ov); document.body.classList.add('art-abierto'); document.addEventListener('keydown', tecla, true); box.focus();
}

/* ---------- importar un archivo de tarjetas, con vista previa ---------- */
let imp = null, impAv = false, impA = null, impN = '', impIgn = 0;  // imp = [{ p, r, et, on, dup, av, ed }] · impA: apartado desde el que se importa · impN: norma más citada
function abreImp(a) { impA = a && a.id ? a : null; impN = ''; $('i-file').value = ''; $('i-msg').textContent = ''; $('i-prev').replaceChildren(); $('i-ok').classList.add('hide'); $('i-mas').classList.add('hide'); $('i-ti').value = ''; $('i-arts').value = ''; imp = null; abreForm('i-form', 'i-file'); }
const tituloDe = f => { const s = f.replace(/\.[a-z]+$/i, '').replace(/[_-]+/g, ' ').replace(/\b(?:pac\s*\d+|flashcards?|tarjetas|corregido|notebooklm|\(\d+\)|\d+)(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
function destinosImp() {                                            // dónde se guardan: un apartado que ya existe o uno nuevo
  const s = $('i-ap'), te = $('i-tema').value, os = getObjetivos().filter(o => (o.tema || '') === te); s.replaceChildren(new Option('Un apartado nuevo', 'n')); os.forEach(o => s.append(new Option(nomObj(o), o.id)));
  if (impA && !impA.o && impA.et && (impA.tema === 'x' ? '' : impA.tema) === te) s.append(new Option(impA.ti, 'et')); s.append(new Option('Sin apartado', ''));
  if (impA && (impA.tema === 'x' ? '' : impA.tema) === te) s.value = impA.o ? impA.id : impA.et ? 'et' : 'n';
  else { const n = o => { const v = new Set(o.arts.map(a => o.n + ':' + a)); return imp.filter(k => citasTj(k).some(c => v.has(c))).length; }, m = os.map(o => [n(o), o.id]).sort((a, b) => b[0] - a[0])[0]; s.value = m && m[0] >= imp.length / 2 ? m[1] : 'n'; }
  notaImp();
}
function notaImp() { const n = $('i-ap').value === 'n'; $('i-nuevo').classList.toggle('hide', !n); $('i-nota').textContent = n && impN ? 'Los artículos son de ' + zDe(impN).corto + ', los que más citan tus tarjetas. De ellos salen también los huecos y las listas.' : ''; }
$('i-tema').addEventListener('change', destinosImp); $('i-ap').addEventListener('change', notaImp);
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
    impN = orden.find(n => ARTS[n]) || ''; $('i-tema').value = impA && impA.tema !== 'x' ? impA.tema : '';
    if (impN) { const cu = {}, cl = Object.keys(ARTS[impN]), min = Math.max(2, Math.ceil(imp.length / 10)); imp.forEach(k => citasTj(k).forEach(c => { if (c.startsWith(impN + ':')) cu[c.slice(impN.length + 1)] = (cu[c.slice(impN.length + 1)] || 0) + 1; })); const arts = Object.keys(cu).filter(a => cl.includes(a) && cu[a] >= min).sort((a, b) => cl.indexOf(a) - cl.indexOf(b)); $('i-arts').value = arts.length ? resumeArts({ n: impN, arts: arts }).replace(/^Arts?\. /, '') : ''; }
    $('i-ti').value = tituloDe(f.name); if (orden.length && !$('i-tema').value) { try { await cargaEstr(orden[0]); const cu = {}; imp.forEach(k => citasTj(k).filter(c => c.startsWith(orden[0] + ':')).forEach(c => { const x = temaDeArt(orden[0], c.split(':')[1]); cu[x] = (cu[x] || 0) + 1; })); const te = Object.keys(cu).sort((a, c) => cu[c] - cu[a])[0]; if (_temario.byId[te]) $('i-tema').value = te; } catch (e) { /* se elige a mano */ } }
    miraImp(); imp.forEach(k => { k.on = !k.dup; }); impAv = false; $('i-mas').classList.remove('hide'); destinosImp(); pintaImp(r.ign);
  } catch (e) { imp = null; $('i-prev').replaceChildren(); $('i-ok').classList.add('hide'); $('i-mas').classList.add('hide'); $('i-msg').textContent = e.message === 'apkg' ? 'Es un mazo comprimido de Anki. En Anki, exporta con «Notas en texto sin formato (.txt)» y súbelo aquí.' : 'No he encontrado tarjetas en ese archivo. Sirven CSV, TSV, TXT y JSON con pregunta y respuesta.'; }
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
$('t-imp').addEventListener('click', () => abreImp(null));
$('i-form').addEventListener('submit', e => {
  e.preventDefault(); if (!imp) { $('i-msg').textContent = 'Elige primero un archivo.'; return; } if (imp.some(k => k.ed)) { $('i-msg').textContent = 'Tienes una tarjeta a medio editar: pulsa «Listo».'; return; }
  const l = imp.filter(k => k.on), tema = $('i-tema').value; let ap = $('i-ap').value, et = ''; if (!l.length) return;
  if (ap === 'n') {
    const ti = $('i-ti').value.trim(), tx = $('i-arts').value.trim(), r = impN && tx ? leeArts(tx, Object.keys(ARTS[impN])) : { arts: [], mal: [] };
    if (!ti) { $('i-msg').textContent = 'Ponle un nombre al apartado.'; $('i-ti').focus(); return; } if (r.mal.length) { $('i-msg').textContent = 'No encuentro en ' + zDe(impN).corto + ': ' + r.mal.join(', ') + '.'; $('i-arts').focus(); return; }
    ap = setObjetivo(null, { n: r.arts.length ? impN : '', arts: r.arts, ti: ti, pac: '', tema: tema });
  } else if (ap === 'et') { ap = ''; et = impA.et; }
  l.forEach(k => setTarjeta(null, { p: k.p, r: k.r, tema: tema, et: et || normEt(k.et || ''), ap: ap })); sal();
  avisa(l.length === 1 ? 'Se ha guardado 1 tarjeta.' : 'Se han guardado ' + l.length + ' tarjetas.'); if (ap) location.hash = hrefAp(ap);
});
$('t-exp').addEventListener('click', () => {                        // las que se ven con los filtros puestos; se puede abrir en Excel o importar en Anki
  const l = filtraTj(getTarjetas()), q = s => '"' + String(s || '').replace(/"/g, '""') + '"'; if (!l.length) return;
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + l.map(k => [k.p, k.r, k.et].map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'tarjetas-' + hoyISO() + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

/* pistas en bloque: se descargan las tarjetas sin pista con su código, y el fichero que vuelve se reparte por código. Nunca pisa una pista que ya exista */
let pisNue = [];
const sinPista = () => getTarjetas().filter(k => !(k.pi || []).length && (!$('h-tema').value || tjTemas(k).includes($('h-tema').value)));
function cuentaPis() { const t = getTarjetas(), n = t.filter(k => !(k.pi || []).length).length, q = sinPista().length; $('h-sub').textContent = plural(n, 'tarjeta sin pista', 'tarjetas sin pista') + ' de ' + t.length + '.'; $('h-desc').disabled = !q; $('h-desc').textContent = q ? 'Descargar .txt (' + Math.min(q, +$('h-n').value) + ')' : 'No queda ninguna'; }
$('t-pis').addEventListener('click', () => {
  const s = $('h-tema'), temas = new Set(); getTarjetas().forEach(k => tjTemas(k).forEach(t => temas.add(t))); s.replaceChildren(new Option('Todos los temas', '')); temasPorBloque(s, Object.keys(_temario.byId).filter(t => temas.has(t)));
  $('h-file').value = ''; $('h-x').value = ''; miraPis(); cuentaPis(); abreForm('h-form', 'h-tema');
});
$('h-tema').addEventListener('change', cuentaPis); $('h-n').addEventListener('change', cuentaPis);
$('h-desc').addEventListener('click', () => {
  const l = sinPista().slice(0, +$('h-n').value); if (!l.length) return;
  const txt = ['# Mi Academia: ' + l.length + ' tarjetas sin pista.', '# Para cada tarjeta devuelve su código entre corchetes y de 1 a 3 líneas «PISTA: …», de menos a más ayuda, sin decir la respuesta.', ''].concat(...l.map(k => ['[' + k.id + ']', 'TEMA: ' + tjTemas(k).map(t => (t === 'General' ? 'General' : codigoTema(t))).join(', ') + (k.et ? ' · ' + k.et : ''), 'P: ' + k.p, 'R: ' + k.r, ''])).join('\n');
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + txt], { type: 'text/plain;charset=utf-8' })); a.download = 'pistas-pendientes-' + hoyISO() + '.txt'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
function miraPis() {
  const tx = $('h-x').value, por = new Map(); let id = '';
  tx.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(s => { const h = s.replace(/\*\*|__|`/g, '').replace(/^[#>\s]+/, '').trim(); let m; if ((m = /^\[\s*([\w-]+)\s*\]$/.exec(h))) id = m[1]; else if (id && (m = /^(?:[-*•]\s*)?PISTA\s*\d*\s*:\s*(.+)$/i.exec(h))) { if (!por.has(id)) por.set(id, []); por.get(id).push(m[1].trim()); } });
  const tj = new Map(getTarjetas().map(k => [k.id, k])); let ya = 0, no = 0; pisNue = [];
  por.forEach((l, i) => { const k = tj.get(i); if (!k) no++; else if ((k.pi || []).length) ya++; else pisNue.push({ id: i, p: k.p, pi: limpiaPi(l), on: true }); });
  const w = $('h-prev'); w.replaceChildren(); $('h-msg').textContent = tx.trim() && !por.size ? 'No encuentro ninguna pista. Cada tarjeta lleva su código entre corchetes y debajo las líneas «PISTA: …».' : '';
  if (por.size) w.append(el('p', 'mp-mres', [plural(pisNue.length, 'tarjeta con pistas nuevas', 'tarjetas con pistas nuevas'), ya ? ya + ' ya tenían (no se tocan)' : '', no ? plural(no, 'código que no existe', 'códigos que no existen') : ''].filter(Boolean).join(', ') + '.'));
  const c = el('div', 'mp-ml'); pisNue.forEach(q => { const f = el('label', 'me-if'), x = el('input'), t = el('div', 'me-ix'); x.type = 'checkbox'; x.checked = true; x.addEventListener('change', () => { q.on = x.checked; f.classList.toggle('no', !q.on); botonPis(); }); t.append(el('p', 'me-ip', q.p)); q.pi.forEach(p => t.append(el('p', 'me-ir', p))); f.append(x, t); c.append(f); }); if (pisNue.length) w.append(c); botonPis();
}
function botonPis() { const n = pisNue.filter(q => q.on).length, b = $('h-ok'); b.classList.toggle('hide', !n); b.textContent = 'Añadir pistas a ' + plural(n, 'tarjeta', 'tarjetas'); }
$('h-x').addEventListener('input', miraPis);
$('h-file').addEventListener('change', async () => { const f = $('h-file').files[0]; if (!f) return; $('h-x').value = await f.text(); miraPis(); });
$('h-form').addEventListener('submit', e => {
  e.preventDefault(); const raw = tarjetasRaw(), t = nowT(); let n = 0;
  pisNue.filter(q => q.on).forEach(q => { const k = raw[q.id]; if (k && !k.del && !(k.pi || []).length) { raw[q.id] = { ...k, pi: q.pi, t: t }; n++; } });
  if (!n) return; jset(localStorage, LS.tarjetas, raw); scheduleSync(); sal(); avisa('Pistas añadidas a ' + plural(n, 'tarjeta', 'tarjetas') + '.');
});

async function init() {
  await loadTemario(); NORMAS.filter(z => ART_TXT.has(z.n)).forEach(z => $('g-z').append(new Option(z.corto, z.n))); papelera(); ['t-tema', 't-tema2', 'i-tema', 'o-tema', 'b-tema'].forEach(i => opcionesTema($(i))); ['t-p', 't-r'].forEach(montaFormato);
  NORMAS.filter(z => ART_TXT.has(z.n)).forEach(z => $('o-n').append(new Option(z.corto, z.n)));
  const carga = async () => { for (const n of new Set(getObjetivos().map(o => o.n).filter(Boolean))) { try { await cargaNorma(n); sinNorma.delete(n); } catch (e) { sinNorma.add(n); } } };
  await carga(); ruta();
  if (getToken()) { const r = await syncNow(); if (r.cambioLocal) { await carga(); if (!ses && !hayForm()) refresca(); } }
}
init();
