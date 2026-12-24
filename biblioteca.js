'use strict';
/* =====================================================================
   Mi Academia · Biblioteca de material (PDF y otros archivos)
   Los archivos viven en el repositorio PRIVADO (biblioteca/…) y la lista en biblioteca.json.
   ===================================================================== */
const BIB = { indice: 'biblioteca.json', dir: 'biblioteca/', limite: 60 * 1024 * 1024, clave: 'ma2_bib', cache: 'ma-bib' };
const TIPOS = ['Temario', 'Esquema', 'Anexo', 'Test PDF', 'Audio', 'Ley', 'Apuntes', 'Resumen', 'Ejercicios', 'Examen', 'Otro'];
const ixTipo = t => { const i = TIPOS.indexOf(t); return i < 0 ? 98 : i; };   // los tipos propios van después de los de siempre
const ORIGENES = ['Academia', 'BOE', 'INAP', 'Propio'];
const origenDe = d => (d && d.origen) || 'Propio';           // el material anterior a esta función es tuyo
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', txt: 'text/plain', mp3: 'audio/mpeg', m4a: 'audio/mp4', csv: 'text/csv', md: 'text/markdown', xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12', xls: 'application/vnd.ms-excel', ods: 'application/vnd.oasis.opendocument.spreadsheet', odp: 'application/vnd.oasis.opendocument.presentation',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword', odt: 'application/vnd.oasis.opendocument.text',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

const EXT_DOC = ['xlsx', 'xlsm', 'xls', 'csv', 'ods', 'docx', 'pptx', 'odt', 'odp', 'txt', 'md'];     // los muestra el visor con librerías propias
const EXT_AUDIO = ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'aac', 'opus', 'flac'], EXT_IMG = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp'];
const bibMime = ext => MIME[ext] || (EXT_AUDIO.includes(ext) ? 'audio/' + (ext === 'mp3' ? 'mpeg' : ext) : EXT_IMG.includes(ext) ? 'image/' + (ext === 'jpg' ? 'jpeg' : ext) : '');
const bibModo = d => !d ? '' : d.ext === 'pdf' ? 'pdf' : EXT_AUDIO.includes(d.ext) ? 'audio' : EXT_IMG.includes(d.ext) ? 'img' : EXT_DOC.includes(d.ext) ? 'doc' : 'otro';   // todo se abre en el visor propio; 'otro' = sin vista previa, solo descargar

let bibDocs = jget(localStorage, BIB.clave, {});
const bibLista = () => Object.values(bibDocs).filter(d => d && !d.del);
const bibCuenta = tema => bibLista().filter(d => d.tema === tema).length;
const extDe = n => { const m = /\.([A-Za-z0-9]{1,5})$/.exec(n || ''); return m ? m[1].toLowerCase() : 'bin'; };
const tamTexto = b => b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const bibRuta = d => `${BIB.dir}${d.id}.${d.ext}`;
/* Clasificación automática por el nombre: «B1-T01-01 Esquemas …pdf» = bloque I, tema 1, origen Academia */
function clasificaNombre(nombre) {
  const base = String(nombre || '').replace(/\.[^.]+$/, '').trim(), ext = extDe(nombre), r = {};
  const m = /^B(\d)\s*-\s*T(\d{1,2})(?!\d)/i.exec(base);
  if (m && ROMANOS[+m[1]]) { r.tema = ROMANOS[+m[1]] + '-' + (+m[2]); r.origen = 'Academia'; }
  else if (/academia/i.test(base)) r.origen = 'Academia';
  else if (/\bboe\b/i.test(base)) r.origen = 'BOE';
  else if (/\binap\b/i.test(base)) r.origen = 'INAP';
  if (ext === 'mp3' || ext === 'm4a') r.tipo = 'Audio';
  else if (/\btest/i.test(base)) r.tipo = 'Test PDF';
  else if (/esquema/i.test(base)) r.tipo = 'Esquema';
  else if (/anexo/i.test(base)) r.tipo = 'Anexo';
  else if (/examen|cuestionario|plantilla/i.test(base)) r.tipo = 'Examen';
  else if (/ejercicio|supuesto pr/i.test(base)) r.tipo = 'Ejercicios';
  else if (/resumen/i.test(base)) r.tipo = 'Resumen';
  else if (r.origen === 'Academia' || /temario/i.test(base)) r.tipo = 'Temario';
  return r;
}

async function bibLeer() {
  const r = await fetch(ghFileUrl(CFG.datos.repo, BIB.indice), { headers: ghHeaders(), cache: 'no-store' });
  if (r.status === 404) return { docs: {}, sha: null };
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json(); let docs = {};
  try { docs = JSON.parse(fromB64utf8(j.content)).docs || {}; } catch (e) { docs = {}; }
  return { docs, sha: j.sha };
}
async function bibEscribir(mutar, msg) {                         // lee, cambia y guarda la lista; reintenta si otro dispositivo escribe a la vez
  for (let i = 0; i < 3; i++) {
    const { docs, sha } = await bibLeer(); mutar(docs);
    const body = { message: msg, content: b64utf8(JSON.stringify({ v: 1, docs })) }; if (sha) body.sha = sha;
    const p = await fetch(ghFileUrl(CFG.datos.repo, BIB.indice), { method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (p.ok) { bibDocs = docs; jset(localStorage, BIB.clave, docs); return; }
    if (p.status !== 409 && p.status !== 422) throw new Error(String(p.status));
  }
  throw new Error('409');
}
async function bibRefrescar() {
  if (!getToken()) return 'sin-token';
  try { const { docs } = await bibLeer(); bibDocs = docs; jset(localStorage, BIB.clave, docs); return 'ok'; }
  catch (e) { return e.message === '401' ? 'token' : 'error'; }
}

/* copias guardadas en el dispositivo (para leer sin conexión) */
const copiaReq = id => new Request(location.origin + '/__bib/' + id);
async function bibCopia(id) { try { const c = await caches.open(BIB.cache), r = await c.match(copiaReq(id)); return r ? await r.blob() : null; } catch (e) { return null; } }
async function bibGuardaCopia(id, blob) { try { const c = await caches.open(BIB.cache); await c.put(copiaReq(id), new Response(blob, { headers: { 'Content-Type': blob.type || 'application/octet-stream' } })); return true; } catch (e) { return false; } }
async function bibQuitaCopia(id) { try { const c = await caches.open(BIB.cache); await c.delete(copiaReq(id)); } catch (e) { /* nada */ } }
async function bibCopiasIds() { try { const c = await caches.open(BIB.cache); return new Set((await c.keys()).map(r => r.url.split('/__bib/')[1])); } catch (e) { return new Set(); } }

/* guardado automático: cada dispositivo se baja solo los archivos de Biblioteca que le falten (los más recientes primero) hasta el tope */
const BIB_TOPE = 500 * 1048576, BIB_AUTO = 'ma2_bibauto', BIB_DATOS = 'ma2_bibdatos';
const bibAutoEstado = () => jget(localStorage, BIB_AUTO, {});
const conDatosMoviles = () => { try { const c = navigator.connection; return !!c && !!(c.saveData || c.type === 'cellular'); } catch (e) { return false; } };
let _bibAuto = null;
function bibAuto(forzar) {
  if (_bibAuto) return _bibAuto;
  _bibAuto = (async () => {
    if (!getToken() || navigator.onLine === false) return null;
    const e0 = bibAutoEstado(); let refrescado = false;
    if (forzar || Date.now() - (e0.tl || 0) > 15 * 60000) { if (await bibRefrescar() !== 'ok') return null; refrescado = true; }
    const ids = await bibCopiasIds();
    if (refrescado) for (const id of Array.from(ids)) if (!bibDocs[id] || bibDocs[id].del) { await bibQuitaCopia(id); ids.delete(id); }   // archivos que ya no existen
    const docs = bibLista().slice().sort((a, b) => (b.t || 0) - (a.t || 0));
    let usado = docs.filter(d => ids.has(d.id)).reduce((s, d) => s + (d.bytes || 0), 0), fallo = '';
    const movil = conDatosMoviles() && localStorage.getItem(BIB_DATOS) !== '1';
    if (!movil) for (const d of docs) {
      if (ids.has(d.id) || usado + (d.bytes || 0) > BIB_TOPE) continue;
      try { await bibDescargar(d); usado += d.bytes || 0; ids.add(d.id); }
      catch (e) { if (e.message === '401' || navigator.onLine === false) { fallo = e.message === '401' ? 'token' : 'red'; break; } }
    }
    const est = { tl: refrescado ? Date.now() : (e0.tl || 0), t: Date.now(), n: docs.filter(d => ids.has(d.id)).length, total: docs.length, usado, falta: docs.filter(d => !ids.has(d.id)).length, movil, fallo };
    jset(localStorage, BIB_AUTO, est); return est;
  })().catch(() => null).finally(() => { _bibAuto = null; });
  return _bibAuto;
}

async function bibDescargar(d) {
  const r = await fetch(ghFileUrl(CFG.datos.repo, bibRuta(d)), { headers: { ...ghHeaders(), 'Accept': 'application/vnd.github.raw' } });
  if (!r.ok) throw new Error(String(r.status));
  const buf = await r.arrayBuffer(), blob = new Blob([buf], { type: MIME[d.ext] || 'application/octet-stream' });
  await bibGuardaCopia(d.id, blob);
  return blob;
}
function leerB64(file) {
  return new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = () => ko(fr.error); fr.readAsDataURL(file); });
}
async function bibSubir(file, meta) {
  const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ext = extDe(file.name);
  const d = { id, ext, titulo: meta.titulo, tema: meta.tema, tipo: meta.tipo, origen: meta.origen || 'Propio', archivo: file.name, bytes: file.size, t: nowT() };
  const content = await leerB64(file);
  const p = await fetch(ghFileUrl(CFG.datos.repo, bibRuta(d)), { method: 'PUT', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Añadir documento', content }) });
  if (!p.ok) throw new Error(String(p.status));
  await bibEscribir(docs => { docs[id] = d; }, 'Añadir documento a la lista');
  await bibGuardaCopia(id, new Blob([file], { type: MIME[ext] || file.type || 'application/octet-stream' }));
  return d;
}
async function bibBorrar(d) {
  await bibEscribir(docs => { delete docs[d.id]; }, 'Quitar documento de la lista');
  try {
    const u = ghFileUrl(CFG.datos.repo, bibRuta(d)), g = await fetch(u, { headers: ghHeaders(), cache: 'no-store' });
    if (g.ok) { const j = await g.json(); await fetch(u, { method: 'DELETE', headers: { ...ghHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Borrar documento', sha: j.sha }) }); }
  } catch (e) { /* la lista ya está limpia; el archivo suelto no molesta */ }
  await bibQuitaCopia(d.id);
}
async function bibAbrir(d, aviso) {
  const w = window.open('', '_blank');
  if (w) { try { w.document.write('<meta charset="utf-8"><title>Abriendo…</title><p style="font:18px system-ui;padding:2rem">Abriendo…</p>'); } catch (e) { /* nada */ } }
  let blob = await bibCopia(d.id);
  if (!blob) {
    if (!navigator.onLine) { if (w) w.close(); aviso('Sin conexión y sin copia guardada. Ábrelo una vez con internet o pulsa «Guardar sin conexión».'); return; }
    try { blob = await bibDescargar(d); } catch (e) { if (w) w.close(); aviso(e.message === '401' ? ghError(401) : 'No he podido descargar el archivo. Inténtalo de nuevo.'); return; }
  }
  const url = URL.createObjectURL(blob);
  if (w && !w.closed) w.location.href = url; else location.href = url;
}

/* bytes de un documento: primero la copia del dispositivo; si no hay, se descarga (y se guarda) con conexión */
async function bibBlob(d) {
  const b = await bibCopia(d.id); if (b) return b;
  if (!navigator.onLine) throw new Error('offline');
  return bibDescargar(d);
}
const bibNombre = d => ((d.titulo || 'documento').replace(/[\/:*?"<>|]+/g, ' ').trim() || 'documento') + '.' + d.ext;
function bibGuardarComo(blob, nombre) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = nombre; a.style.display = 'none'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const bibErrTexto = e => e.message === 'offline' ? 'Sin conexión y sin copia guardada. Ábrelo una vez con internet o pulsa «Guardar sin conexión».'
  : e.message === '401' ? ghError(401) : 'No he podido descargar el archivo. Inténtalo de nuevo.';

/* ---------- buscar dentro de los documentos ----------
   Cada dispositivo lee UNA vez el texto de los documentos que tiene guardados y lo deja en su propia base (IndexedDB «ma-texto»): { id, p: [texto de cada página], e: 1 si no se pudo leer }.
   Ese texto no sale del dispositivo. Un PDF escaneado no tiene texto: solo se encuentra por su título. */
const TXT = { bd: null, ids: null, mem: new Map(), estado: { hechos: 0, total: 0, activo: false, sinCopia: 0 } };
const TXT_EXT = ['pdf', 'docx', 'pptx', 'odt', 'odp', 'xlsx', 'xlsm', 'ods', 'txt', 'md', 'csv'], tieneTexto = d => TXT_EXT.includes(d.ext);
const txtBd = () => TXT.bd || (TXT.bd = new Promise((ok, ko) => { const r = indexedDB.open('ma-texto', 1); r.onupgradeneeded = () => r.result.createObjectStore('d', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }));
const txtOp = async (modo, fn) => { const bd = await txtBd(); return new Promise((ok, ko) => { const t = bd.transaction('d', modo), q = fn(t.objectStore('d')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); };
const txtScript = {}, txtCarga = src => txtScript[src] || (txtScript[src] = new Promise((ok, ko) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => { delete txtScript[src]; ko(new Error('script')); }; document.head.append(e); }));
const txtLimpia = s => String(s).normalize('NFKC').replace(/\s+/g, ' ').trim();
const txtNorma = s => { let o = ''; for (let i = 0; i < s.length; i++) { const c = s[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); o += c.length === 1 ? c : c[0] || ' '; } return o; };   // misma longitud que el original, para poder señalar el trozo
async function txtExtrae(d, blob) {
  if (['txt', 'md', 'csv'].includes(d.ext)) return [txtLimpia(await blob.text())];
  const buf = await blob.arrayBuffer();
  if (d.ext !== 'pdf') {
    await txtCarga('vendor/docs/jszip.min.js'); const z = await JSZip.loadAsync(buf), num = s => +(/(\d+)\.xml$/.exec(s) || [0, 0])[1];
    const fs = Object.keys(z.files).filter(f => /^(?:word\/document|ppt\/slides\/slide\d+|xl\/sharedStrings|content)\.xml$/.test(f)).sort((a, b) => num(a) - num(b)), out = [];
    for (const f of fs) { const x = (await z.file(f).async('string')).replace(/<\/(?:w:p|a:p|text:p|text:h|si|w:tc)>|<(?:w:br|w:tab|text:s|text:tab)\b[^>]*>/g, ' ').replace(/<[^>]+>/g, ''); out.push(txtLimpia(x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&'))); }
    return out;
  }
  await txtCarga('vendor/pdfjs3/pdf.min.js'); const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs3/pdf.worker.min.js', location.href).href;
  const tarea = lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }), pdf = await tarea.promise, out = [];
  try { for (let i = 1; i <= pdf.numPages; i++) { const p = await pdf.getPage(i), c = await p.getTextContent(); out.push(txtLimpia(c.items.filter(x => typeof x.str === 'string').map(x => x.str + (x.hasEOL ? ' ' : '')).join(''))); p.cleanup(); } } finally { try { await tarea.destroy(); } catch (e) { /* nada */ } }
  return out;
}
let _txt = null;
function txtIndexa(avisa) {                                         // lee lo que falte, de uno en uno; si se corta, sigue la próxima vez
  if (_txt) return _txt; const E = TXT.estado;
  _txt = (async () => {
    TXT.ids = new Set(await txtOp('readonly', s => s.getAllKeys())); const cop = await bibCopiasIds(), docs = bibLista().filter(tieneTexto), vivos = new Set(docs.map(d => d.id));
    if (docs.length) for (const id of TXT.ids) if (!vivos.has(id)) { await txtOp('readwrite', s => s.delete(id)); TXT.ids.delete(id); TXT.mem.delete(id); }
    const falta = docs.filter(d => !TXT.ids.has(d.id) && cop.has(d.id)); Object.assign(E, { total: docs.length, hechos: docs.filter(d => TXT.ids.has(d.id)).length, sinCopia: docs.filter(d => !TXT.ids.has(d.id) && !cop.has(d.id)).length, activo: !!falta.length }); avisa();
    for (const d of falta) {
      let r = null; try { const b = await bibCopia(d.id); if (!b) { E.sinCopia++; continue; } r = { id: d.id, p: await txtExtrae(d, b) }; }
      catch (e) { if (e && e.message === 'script') break; r = { id: d.id, p: [], e: 1 }; }
      await txtOp('readwrite', s => s.put(r)); TXT.ids.add(d.id); if (TXT.cargado) TXT.mem.set(d.id, txtPrepara(r)); E.hechos++; avisa(); await new Promise(z => setTimeout(z, 0));
    }
  })().catch(() => null).finally(() => { E.activo = false; _txt = null; avisa(); });
  return _txt;
}
const txtPrepara = r => ({ id: r.id, e: r.e, p: r.p, n: r.p.map(txtNorma), c: [] });
async function txtMemoria() { if (!TXT.cargado) { (await txtOp('readonly', s => s.getAll())).forEach(r => TXT.mem.set(r.id, txtPrepara(r))); TXT.cargado = true; } return TXT.mem; }

const VACIAS = new Set('a al con de del el en la las lo los o para por que se sin su un una y e art arts articulo articulos ley leyes rd lo real decreto organica legislativo'.split(' '));
const RE_ART_Q = /\b(?:art[íi]culos?|arts?\.?)\s*(\d{1,3})((?:\.\d{1,2})*)(?:\s+(bis|ter|qu[aá]ter|quinquies|sexies))?(?!\d)/i;
function leeBusqueda(q) {                                           // «art. 106 Ley 39/2015» -> { art, ley, ps: palabras }
  const o = { art: '', ley: null, ps: [], frase: '' }; let s = String(q || '').trim(); const solo = /^(\d{1,3})(?:\.\d{1,2})*(?:\s+(bis|ter|qu[aá]ter|quinquies|sexies))?$/i.exec(s), m = solo ? null : RE_ART_Q.exec(s);
  if (solo) { o.art = solo[1] + (solo[2] ? ' ' + txtNorma(solo[2]) : ''); s = ''; } else if (m) { o.art = m[1] + (m[3] ? ' ' + txtNorma(m[3]) : ''); s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); }
  if (o.art) { o.ley = normaDeTexto(s); if (o.ley) boeNormas().filter(x => x.z === o.ley).forEach(x => { s = s.replace(x.any, ' '); }); }
  const juntos = []; const t0 = txtNorma(txtLimpia(s)), t = t0.replace(/\b(pac|tema|bloque|titulo|capitulo)\s+(\d{1,2}|[ivx]+)\b/g, x => { juntos.push(x.replace(/\s+/g, ' ')); return ' '; }).split(/[\s,;:«»"()]+/).filter(Boolean); o.ps = o.art ? t.filter(x => !VACIAS.has(x)) : t.filter(x => t.length === 1 || !VACIAS.has(x)); if (!o.ps.length && !o.art) o.ps = t; o.ps = o.ps.concat(juntos); o.frase = o.art || juntos.length ? '' : t.join(' ');
  return o;
}
const RE_CITAN = /\b(?:articulos?|arts?\.?)\s*((?:\d{1,3}(?!\d)(?:\.(?:\d{1,2}|[a-z]\b))*(?:\s+(?:bis|ter|quater|quinquies|sexies)\b)?(?:\s*[,\-–]\s*|\s+(?:y|e|a|al)\s+)?)+)/g;
function citasPag(M, i) {                                           // artículos que nombra una página: [{ n, a, b, cab }]; entiende «97 a 105»
  if (M.c[i]) return M.c[i]; const out = [], t = M.n[i]; let m; RE_CITAN.lastIndex = 0;
  while ((m = RE_CITAN.exec(t))) {
    const a = m.index, b = a + m[0].trimEnd().length, ns = [], re = /(\d{1,3})((?:\.(?:\d{1,2}|[a-z]\b))*)(?:\s+(bis|ter|quater|quinquies|sexies)\b)?(\s*[-–]\s*|\s+al?\s+)?/g; let x, desde = 0;
    while ((x = re.exec(m[1]))) { const k = +x[1]; if (desde && k > desde && k - desde < 150) for (let j = desde + 1; j < k; j++) ns.push(String(j)); ns.push(x[1].replace(/^0+(?=\d)/, '') + (x[3] ? ' ' + x[3] : '')); desde = x[4] ? k : 0; }
    const cab = ns.length === 1 && /^A/.test(M.p[i][a]) && /^\s*[.:\-–]+\s*(?:[«"]\s*)?[A-ZÁÉÍÓÚÑ1]/.test(M.p[i].slice(b)) && !/\.\d+$/.test(t.slice(a, b)); ns.forEach(n => out.push({ n: n, a: a, b: b, cab: cab, r: ns.length > 1 }));
  }
  return (M.c[i] = out);
}
const posPal = (t, w) => { let k = t.indexOf(w); while (k >= 0 && ((k > 0 && /[a-z0-9ñ]/.test(t[k - 1])) || (/ (?:\d+|[ivx]+)$/.test(w) && /[a-z0-9]/.test(t[k + w.length] || '')))) k = t.indexOf(w, k + 1); return k; };   // al principio de palabra; «pac 5» no es «pac 50»
const metaDoc = d => txtNorma(txtLimpia([d.titulo, d.tipo, origenDe(d), d.tema ? codigoTema(d.tema) + ' ' + temaLabel(d.tema) : 'general'].join(' ')));
const casaTitulo = (d, Q) => { const t = metaDoc(d); if (Q.art && !new RegExp('(?:^|[^0-9.])' + Q.art + '(?![0-9])').test(t.replace(/\b(?:pac|tema|t|b)\s*-?\s*\d+/g, ' '))) return false; return Q.ps.every(p => posPal(t, p) >= 0) && (!!Q.ps.length || !!Q.art) && (!Q.ley || boeNormas().some(x => x.z === Q.ley && x.any.test(d.titulo))); };
async function txtBusca(docs, Q) {                                  // -> [{ d, v: puntos, h: [{ pag, a, b, v }] }], lo más útil primero
  const mem = await txtMemoria(), out = []; if (Q.ps.join('').length < 2 && !Q.art) return out; const ley = Q.ley && boeNormas().find(x => x.z === Q.ley);
  docs.forEach(d => {
    const M = mem.get(d.id); if (!M || !M.p.length) return; const meta = metaDoc(d) + ' ' + M.n[0].slice(0, 300), h = []; if (ley && !ley.any.test(d.titulo) && !M.p.some(p => ley.any.test(p))) return;
    for (let i = 0; i < M.n.length; i++) {
      const t = M.n[i]; let v = 0, a = -1, b = -1, dentro = 0, no = false;
      if (Q.art) {
        let mj = null; citasPag(M, i).forEach(c => { if (c.n !== Q.art) return; let w = c.cab ? (/(?:\.\s?){6}/.test(M.p[i].slice(c.b, c.b + 220)) ? 12 : 30) : c.r ? 6 : 8; const z = normaCita(M.p[i].slice(Math.max(0, c.a - 50), c.a), M.p[i].slice(c.b, c.b + 70)); if (Q.ley && z) { if (z !== Q.ley) return; w += 10; } if (!mj || w > mj.w) mj = { w: w, c: c }; });
        if (!mj) continue; v = mj.w; a = mj.c.a; b = mj.c.b; dentro++;
      }
      for (const w of Q.ps) { const k = posPal(t, w); if (k >= 0) { dentro++; v += 1; if (a < 0) { a = k; b = k + w.length; } } else if (posPal(meta, w) < 0) { no = true; break; } }
      if (no || !dentro) continue;
      if (Q.ps.length > 1 && Q.frase) { const k = t.indexOf(Q.frase); if (k >= 0) { v += 10; a = k; b = k + Q.frase.length; } }
      h.push({ pag: i + 1, a: a, b: b, v: v });
    }
    if (h.length) { const mx = Math.max(...h.map(x => x.v)); out.push({ d: d, v: mx + Math.min(4, h.length / 5), h: h, p: M.p }); }
  });
  return out.sort((x, y) => y.v - x.v || x.d.titulo.localeCompare(y.d.titulo, 'es', { numeric: true }));
}
