/* Muñeco anatómico 3D · El camino del hierro (El hierro no miente)
 * Visor three.js del modelo BodyParts3D (© The Database Center for Life Science, CC BY 4.0), reducido y comprimido
 * para el móvil. Misma API y mismos identificadores de zona que el muñeco 2D (vendor/anatomia.js):
 *   <músculo>_<i|d>_<prox|med|dist>, valores 0–10, onCambio(valores).
 * Necesita el muñeco 2D cargado (window.Anatomia) para los nombres, las referencias y los colores de la escala.
 * Uso: const A3 = await import('./vendor/anat3d/anat3d.js'); const ctl = A3.crear(div, { modo, vista, valores, onCambio, musculos, anat, onError });
 */
import * as THREE from './three.module.js';
import { GLTFLoader } from './loaders/GLTFLoader.js';
import { OrbitControls } from './controls/OrbitControls.js';
import { MeshoptDecoder } from './libs/meshopt_decoder.module.js';

export const version = '1.0.0';
// Hombre: BodyParts3D. Mujer: el mismo modelo adaptado a proporciones femeninas medias, con mamas orientativas (ver CREDITOS.txt)
const URL_MODELO = { m: new URL('cuerpo.glb?v=2', import.meta.url).href, f: new URL('cuerpo_f.glb?v=2', import.meta.url).href };
const ZONAS = ['prox', 'med', 'dist'];
const BRAZO_CAT = new Set(['biceps', 'braquial', 'triceps', 'braquiorradial', 'flexores', 'extensores']);
const VISTAS = { frontal: 0, posterior: 180, lateral_izq: 90, lateral_der: -90 };
const VISTA_TXT = { frontal: ['Frente', 'Vista de frente'], posterior: ['Espalda', 'Vista de espalda'], lateral_izq: ['Izq.', 'Lado izquierdo'], lateral_der: ['Dcha.', 'Lado derecho'] };
const CAPAS = [['sup', 'Superficiales', 'Músculos superficiales'], ['prof', 'Profundos', 'Músculos profundos'], ['hueso', 'Huesos', 'Huesos']];
const ANCLAS = ['Sin molestias', 'Apenas perceptible', 'Leve', 'Leve, se nota', 'Moderado', 'Moderado, molesta al entrenar',
  'Moderado-alto, limita algún ejercicio', 'Intenso', 'Intenso, cuesta entrenar', 'Muy intenso', 'Dolor incapacitante'];
const COL = { sup: [0.66, 0.25, 0.23], prof: [0.50, 0.19, 0.19], hueso: [0.87, 0.82, 0.72], gris: [0.40, 0.35, 0.34], grisH: [0.62, 0.60, 0.56], resalte: [0.0, 0.76, 1.0] };

export function soportado() {
  try { const g = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2'); const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return !!g; } catch (e) { return false; }
}

/* ---------- modelo (se descarga una vez y se comparte entre muñecos) ---------- */
const modeloP = {};
const oyentesCarga = { m: new Set(), f: new Set() };
function cargarModelo(progreso, sx) {
  sx = sx === 'f' ? 'f' : 'm';
  if (progreso) oyentesCarga[sx].add(progreso);
  if (modeloP[sx]) return modeloP[sx];
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  modeloP[sx] = new Promise((ok, ko) => L.load(URL_MODELO[sx], g => {
    const mallas = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const ud = o.userData || {};
      o.geometry.computeVertexNormals();
      mallas.push({ nombre: o.name, tipo: ud.tipo, capa: ud.capa, cat: ud.cat || '', lado: ud.lado || '', geo: o.geometry, matriz: o.matrixWorld.clone() });
    });
    const nombres = (g.parser.json.extras && g.parser.json.extras.partes) || [];
    ok({ mallas, nombres });
  }, e => { if (e && e.total) oyentesCarga[sx].forEach(f => { try { f(e.loaded / e.total); } catch (x) { /* nada */ } }); }, e => { delete modeloP[sx]; ko(e); }));
  return modeloP[sx];
}

/* ---------- estilos ---------- */
function inyectarCSS() {
  if (document.getElementById('a3-css')) return;
  const s = document.createElement('style'); s.id = 'a3-css';
  s.textContent = [
    '.a3-raiz{position:relative;font-family:Roboto,system-ui,-apple-system,"Segoe UI",sans-serif;color:#e1e3e1;-webkit-tap-highlight-color:transparent;line-height:1.35;font-size:15px}',
    '.a3-raiz *,.a3-raiz *::before,.a3-raiz *::after{box-sizing:border-box}.a3-raiz [hidden]{display:none!important}.a3-raiz button{font-family:inherit}',
    '.a3-barra{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0 0 8px;flex-wrap:wrap}',
    '.a3-seg{display:inline-flex;background:#313331;border:1px solid #474a47;border-radius:999px;padding:2px}',
    '.a3-seg button{appearance:none;-webkit-appearance:none;border:0;background:transparent;color:#aab0ac;font-weight:600;font-size:13.5px;padding:0 12px;min-height:40px;border-radius:999px;cursor:pointer}',
    '.a3-seg button[aria-pressed="true"]{background:linear-gradient(180deg,#00c2ff,#0090d8);color:#03161f}',
    '.a3-capas{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 8px}',
    '.a3-chip{appearance:none;-webkit-appearance:none;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid #474a47;background:#2b2c2b;color:#aab0ac;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px}',
    '.a3-chip::before{content:"";width:10px;height:10px;border-radius:50%;border:2px solid currentColor;flex:none}',
    '.a3-chip[aria-pressed="true"]{color:#e7eef2;border-color:#6d7470;background:#3a3c3a}.a3-chip[aria-pressed="true"]::before{background:currentColor}',
    '.a3-chip.a3-todo{border-style:dashed}.a3-chip.a3-todo::before{display:none}',
    '.a3-escena{position:relative;width:100%;height:min(60vh,620px);height:min(60dvh,620px);min-height:min(340px,50vh);min-height:min(340px,50dvh);overflow:hidden;border-radius:20px;background:radial-gradient(110% 60% at 50% 32%,#353735 0%,#2b2c2b 55%,#262726 100%);border:1px solid #343634;-webkit-user-select:none;user-select:none}',
    '.a3-escena canvas{display:block;width:100%;height:100%;touch-action:none;outline:none}',
    '.a3-escena canvas:focus-visible{box-shadow:inset 0 0 0 2px #00c2ff}',
    '.a3-carga{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#aab0ac;font-size:14px;text-align:center;padding:20px}',
    '.a3-barrita{width:min(220px,70%);height:6px;border-radius:3px;background:#3a3c3a;overflow:hidden}.a3-barrita i{display:block;height:100%;width:0;background:#00c2ff;transition:width .2s}',
    '.a3-pista{position:absolute;left:10px;top:10px;right:64px;font-size:12px;color:#9ba19d;pointer-events:none;text-shadow:0 1px 2px #000}',
    '.a3-aviso{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);max-width:calc(100% - 80px);background:rgba(20,21,20,.92);border:1px solid #474a47;border-radius:12px;padding:8px 12px;font-size:13px;color:#e1e3e1;pointer-events:none;opacity:0;transition:opacity .2s;z-index:5}',
    '.a3-aviso.a3-visible{opacity:1}',
    '.a3-zoom{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:6px;z-index:3}',
    '.a3-zoom button{appearance:none;width:44px;height:44px;border-radius:12px;border:1px solid #474a47;background:rgba(49,51,49,.92);color:#e1e3e1;font-size:20px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center}',
    '.a3-raiz button:focus-visible{outline:2px solid #00c2ff;outline-offset:2px}',
    '.a3-panel{margin-top:10px}.a3-panel h4{margin:0 0 6px;font-size:14px;color:#aab0ac;font-weight:600}',
    '.a3-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}',
    '.a3-item{appearance:none;width:100%;display:flex;align-items:center;gap:10px;text-align:left;min-height:44px;padding:6px 10px;border-radius:12px;border:1px solid #474a47;background:#2b2c2b;color:#e1e3e1;cursor:pointer;font-size:14px}',
    '.a3-item small{display:block;color:#9ba19d;font-size:12px}',
    '.a3-punto{width:12px;height:12px;border-radius:50%;flex:none}',
    '.a3-insignia{margin-left:auto;min-width:30px;padding:2px 8px;border-radius:999px;color:#0b0c0b;font-weight:800;text-align:center}',
    '.a3-vacio{color:#9ba19d;font-size:13px;margin:0}',
    '.a3-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #474a47;background:#3a3c3a;color:#e1e3e1;font-size:14px;font-weight:500;cursor:pointer}',
    '.a3-btn-pri{background:linear-gradient(180deg,#00c2ff,#0090d8);border-color:transparent;color:#03161f;font-weight:700}',
    '.a3-btn-peligro{background:transparent;border-color:rgba(206,2,30,.7);color:#ff7a8a}.a3-btn[disabled]{opacity:.4;cursor:default}',
    '.a3-btn-txt{background:transparent;border-color:transparent;color:#7fd8ff;padding:0 6px;min-height:40px;text-decoration:underline;text-underline-offset:3px}',
    '.a3-velo{position:absolute;inset:0;z-index:30;background:rgba(8,9,8,.55);opacity:0;transition:opacity .22s}.a3-velo.a3-visible{opacity:1}',
    '.a3-velo:not(.a3-visible),.a3-hoja:not(.a3-visible){pointer-events:none}',
    '.a3-hoja{position:absolute;left:0;right:0;bottom:0;z-index:31;background:#313331;border:1px solid #474a47;border-bottom:0;border-radius:22px 22px 0 0;padding:10px 16px 16px;box-shadow:0 -16px 44px rgba(0,0,0,.55);transform:translateY(110%);transition:transform .28s cubic-bezier(.2,.8,.2,1);max-height:94%;overflow:auto;overscroll-behavior:contain}',
    '.a3-hoja.a3-visible{transform:none}',
    '.a3-hoja h3{font-family:"Germania One",Georgia,serif;font-weight:400;letter-spacing:.02em;color:#fff;margin:0;font-size:24px;line-height:1.1}',
    '.a3-sub{margin:4px 0 12px;color:#aab0ac;font-size:14px}',
    '.a3-escala{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));gap:6px}',
    '.a3-estrecho .a3-escala{grid-template-columns:repeat(6,minmax(0,1fr))}',
    '.a3-num{appearance:none;height:48px;border-radius:12px;border:2px solid transparent;font-weight:800;font-size:19px;color:#f4f6f4;cursor:pointer}',
    '.a3-num[aria-checked="true"]{color:#0b0c0b;box-shadow:0 0 0 3px #313331,0 0 0 5px #e1e3e1}',
    '.a3-anclas{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#9ba19d;margin:8px 2px 0}',
    '.a3-lectura{display:flex;align-items:center;gap:12px;margin:12px 0 4px;min-height:50px;padding:8px 12px;border-radius:14px;background:#2b2c2b;border:1px solid #474a47}',
    '.a3-lectura b{font-family:"Germania One",Georgia,serif;font-weight:400;font-size:34px;line-height:1;min-width:40px;text-align:center}',
    '.a3-acciones{display:flex;gap:10px;margin-top:12px}.a3-acciones .a3-btn{flex:1 1 0;min-height:50px;font-size:15px}',
    '.a3-form{display:flex;flex-direction:column;gap:10px}.a3-form label{font-size:13px;color:#aab0ac;display:flex;flex-direction:column;gap:4px}',
    '.a3-form select{min-height:44px;border-radius:12px;border:1px solid #474a47;background:#2b2c2b;color:#e1e3e1;padding:0 10px;font-size:15px}',
    '.a3-rad{display:flex;gap:6px;flex-wrap:wrap}.a3-rad .a3-chip::before{display:none}.a3-rad .a3-chip[aria-checked="true"]{color:#03161f;border-color:transparent;background:linear-gradient(180deg,#00c2ff,#0090d8)}',
    '.a3-creditos{margin:8px 0 0;font-size:11px;color:#7d837f}.a3-creditos a{color:#9fb3bd}',
    '@media (orientation:landscape) and (max-height:520px){.a3-escena{height:72dvh;min-height:0}}',
    '@media (prefers-reduced-motion:reduce){.a3-hoja,.a3-velo,.a3-aviso{transition:none}}'
  ].join('\n');
  document.head.appendChild(s);
}

function el(tag, at, hijos) {
  const e = document.createElement(tag);
  if (at) for (const k in at) {
    const v = at[k]; if (v == null || v === false) continue;
    if (k === 'clase') e.className = v; else if (k === 'texto') e.textContent = v; else e.setAttribute(k, v === true ? '' : v);
  }
  (hijos || []).forEach(h => { if (h) e.appendChild(h); });
  return e;
}
const rgb = s => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(s || ''); return m ? [m[1] / 255, m[2] / 255, m[3] / 255].map(v => Math.pow(v, 2.2)) : [0.5, 0.5, 0.5]; };
const lin = c => c.map(v => Math.pow(v, 2.2));
const mezcla = (a, b, f) => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * f);
const fmtNum = v => String(Math.round(v * 10) / 10).replace('.', ',');
function ladoTxt(l, g) {
  if (l !== 'd' && l !== 'i') return '';
  const f = g === 'f' || g === 'fp', p = g === 'mp' || g === 'fp';
  return (l === 'd' ? (f ? 'derecha' : 'derecho') : (f ? 'izquierda' : 'izquierdo')) + (p ? 's' : '');
}

/* ---------- muñeco ---------- */
export function crear(contenedor, opciones) {
  if (!contenedor || !contenedor.appendChild) throw new Error('Anat3D.crear: contenedor no válido');
  const o = opciones || {};
  const A = o.anat || window.Anatomia;
  if (!A) throw new Error('Anat3D: falta el muñeco 2D (window.Anatomia)');
  inyectarCSS();
  const modo = ['marcar', 'calor', 'ver'].includes(o.modo) ? o.modo : 'marcar';
  const CAT = {}; A.musculos.forEach(m => { CAT[m.id] = m; });
  const VALIDA = new Set(A.zonas);
  const muscSel = Array.isArray(o.musculos) && o.musculos.length ? new Set(o.musculos.filter(m => CAT[m])) : null;
  const onCambio = typeof o.onCambio === 'function' ? o.onCambio : null;
  const onError = typeof o.onError === 'function' ? o.onError : null;
  let valores = limpiar(o.valores);
  let sexo = o.sexo === 'f' ? 'f' : 'm';
  const onSexo = typeof o.onSexo === 'function' ? o.onSexo : null;
  let vista = VISTAS[o.vista] != null ? o.vista : 'frontal';
  const capas = { sup: true, prof: true, hueso: true, mama: true };
  const ocultas = new Set();
  let zonaAbierta = null, vivo = true, listo = false;
  const oyentes = [], temporizadores = [];
  const on = (t, ev, fn, op) => { t.addEventListener(ev, fn, op); oyentes.push([t, ev, fn, op]); };
  const tarde = (fn, ms) => { const id = setTimeout(fn, ms); temporizadores.push(id); return id; };

  function limpiar(v) {
    const r = {};
    if (v && typeof v === 'object') for (const k of Object.keys(v)) {
      if (!VALIDA.has(k)) continue;
      const n = Number(v[k]); if (v[k] === null || v[k] === '' || !isFinite(n)) continue;
      r[k] = Math.max(0, Math.min(10, n));
    }
    return r;
  }
  const copia = () => Object.assign({}, valores);
  function emitir() { if (onCambio) { try { onCambio(copia()); } catch (e) { console.error(e); } } }

  /* ---- DOM ---- */
  const raiz = el('div', { clase: 'a3-raiz a3-modo-' + modo });
  const seg = el('div', { clase: 'a3-seg', role: 'group', 'aria-label': 'Vista del cuerpo' });
  const botVista = {};
  Object.keys(VISTAS).forEach(v => {
    const b = el('button', { type: 'button', 'aria-pressed': String(v === vista), 'aria-label': VISTA_TXT[v][1], title: VISTA_TXT[v][1], texto: VISTA_TXT[v][0] });
    on(b, 'click', () => setVista(v, true)); botVista[v] = b; seg.appendChild(b);
  });
  const segSx = el('div', { clase: 'a3-seg', role: 'group', 'aria-label': 'Cuerpo de hombre o de mujer' });
  const botSx = {};
  [['m', 'Hombre'], ['f', 'Mujer']].forEach(([k, t]) => {
    const b = el('button', { type: 'button', 'aria-pressed': String(k === sexo), texto: t, title: 'Cuerpo de ' + t.toLowerCase() });
    on(b, 'click', () => { if (k !== sexo) { setSexo(k); if (onSexo) { try { onSexo(k); } catch (e) { console.error(e); } } } });
    botSx[k] = b; segSx.appendChild(b);
  });
  const barra = el('div', { clase: 'a3-barra' }, [seg, segSx]);
  const capasEl = el('div', { clase: 'a3-capas', role: 'group', 'aria-label': 'Capas visibles' });
  const botCapa = {};
  CAPAS.forEach(([k, t, l]) => {
    const b = el('button', { type: 'button', clase: 'a3-chip', 'aria-pressed': 'true', title: 'Mostrar u ocultar: ' + l.toLowerCase(), texto: t });
    on(b, 'click', () => { capas[k] = !capas[k]; b.setAttribute('aria-pressed', String(capas[k])); aplicarVisibles(); aviso(capas[k] ? l + ': visibles' : l + ': ocultos'); });
    botCapa[k] = b; capasEl.appendChild(b);
  });
  // «Quitar brazos»: deja ver el costado y la cadera de lado (como «Quitar brazo» en el 2D)
  let sinBrazos = false;
  const bBrazos = el('button', { type: 'button', clase: 'a3-chip a3-brazos', 'aria-pressed': 'false', title: 'Quitar los brazos para ver el costado y la cadera', texto: 'Quitar brazos' });
  on(bBrazos, 'click', () => ponBrazos(!sinBrazos, true));
  capasEl.appendChild(bBrazos);
  const bMamas = el('button', { type: 'button', clase: 'a3-chip a3-mamas', 'aria-pressed': 'true', title: 'Mostrar u ocultar las mamas (translúcidas; se toca el pectoral de debajo)', texto: 'Mamas', hidden: sexo !== 'f' });
  on(bMamas, 'click', () => { capas.mama = !capas.mama; bMamas.setAttribute('aria-pressed', String(capas.mama)); aplicarVisibles(); });
  capasEl.appendChild(bMamas);
  const bTodo = el('button', { type: 'button', clase: 'a3-chip a3-todo', texto: 'Mostrar todo', hidden: true });
  on(bTodo, 'click', () => { ocultas.clear(); sinBrazos = false; bBrazos.setAttribute('aria-pressed', 'false'); capas.mama = true; bMamas.setAttribute('aria-pressed', 'true'); CAPAS.forEach(([k]) => { capas[k] = true; botCapa[k].setAttribute('aria-pressed', 'true'); }); aplicarOcultas(); aplicarVisibles(); });
  capasEl.appendChild(bTodo);
  const escena = el('div', { clase: 'a3-escena' });
  const canvas = el('canvas', { tabindex: '0', role: 'img', 'aria-label': 'Muñeco anatómico en 3D. Arrastra para girarlo y pellizca para acercarlo. Debajo tienes la lista de zonas' + (modo === 'marcar' ? ' y el botón para elegir una zona de una lista.' : '.') });
  const barrita = el('i');
  const carga = el('div', { clase: 'a3-carga', role: 'status' }, [el('span', { texto: 'Cargando el muñeco 3D…' }), el('div', { clase: 'a3-barrita' }, [barrita])]);
  const pista = el('div', { clase: 'a3-pista', 'aria-hidden': 'true', texto: modo === 'marcar' ? 'Arrastra para girar · pellizca para acercar · toca un músculo' : 'Arrastra para girar · pellizca para acercar' });
  const avisoEl = el('div', { clase: 'a3-aviso', role: 'status', 'aria-live': 'polite' });
  const bMas = el('button', { type: 'button', 'aria-label': 'Acercar', title: 'Acercar', texto: '+' });
  const bMenos = el('button', { type: 'button', 'aria-label': 'Alejar', title: 'Alejar', texto: '−' });
  const bCentro = el('button', { type: 'button', 'aria-label': 'Volver a ver el cuerpo entero', title: 'Cuerpo entero', texto: '⤢' });
  const zoomEl = el('div', { clase: 'a3-zoom' }, [bMas, bMenos, bCentro]);
  const velo = el('div', { clase: 'a3-velo', hidden: true });
  const hoja = el('div', { clase: 'a3-hoja', role: 'dialog', 'aria-modal': 'true', hidden: true });
  escena.append(canvas, carga, pista, avisoEl, zoomEl, velo, hoja);
  const panel = el('div', { clase: 'a3-panel' });
  const creditos = el('p', { clase: 'a3-creditos' });
  function pintarCreditos() {
    creditos.textContent = '';
    creditos.append('Modelo 3D: ', el('a', { href: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/', target: '_blank', rel: 'noopener noreferrer', texto: 'BodyParts3D' }),
      ', © The Database Center for Life Science, con licencia ', el('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.es', target: '_blank', rel: 'noopener noreferrer', texto: 'CC BY 4.0' }),
      '. El modelo original se puede reutilizar según esa licencia; aquí está simplificado y dividido en zonas (estos cambios no se ofrecen con esa licencia).' + (sexo === 'f' ? ' El cuerpo de mujer es una adaptación del modelo (de hombre) a proporciones femeninas medias, con mamas orientativas; los músculos, sus nombres y sus zonas son los mismos.' : ''));
  }
  pintarCreditos();
  raiz.append(barra, capasEl, escena, panel, creditos);
  contenedor.appendChild(raiz);

  let avisoT = 0;
  function aviso(t) { avisoEl.textContent = t; avisoEl.classList.add('a3-visible'); clearTimeout(avisoT); avisoT = tarde(() => avisoEl.classList.remove('a3-visible'), 2200); }

  /* ---- three ---- */
  const mallas = []; let nombres = []; let centro = new THREE.Vector3(0, 0.93, 0), distBase = 3.6;
  let raf = 0, quietos = 0, anim = null, ro = null, controls = null, pickRT = null;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { tarde(() => fallo(e, 'soporte'), 0); return api(); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 20);
  scene.add(camera);
  scene.add(new THREE.HemisphereLight(0xfff4ec, 0x3a3030, 1.25));
  const luz = new THREE.DirectionalLight(0xffffff, 2.1); luz.position.set(0.6, 0.9, 1); camera.add(luz); camera.add(luz.target); luz.target.position.set(0, 0, -1);
  const luz2 = new THREE.DirectionalLight(0xbfd8ff, 0.5); luz2.position.set(-1, -0.3, -0.6); camera.add(luz2); camera.add(luz2.target);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.12; controls.rotateSpeed = 0.8; controls.zoomSpeed = 1.1;
  controls.minDistance = 0.22; controls.screenSpacePanning = true;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  pickRT = new THREE.WebGLRenderTarget(1, 1);
  const pix = new Uint8Array(4);

  function pedir() { if (!raf && vivo) raf = requestAnimationFrame(tick); }
  function tick(t) {
    raf = 0; if (!vivo) return;
    let mueve = false;
    if (anim) { mueve = true; const f = Math.min(1, (t - anim.t0) / anim.ms); const e = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; anim.paso(e); if (f >= 1) anim = null; }
    if (controls.update()) mueve = true;
    renderer.render(scene, camera);
    if (mueve) quietos = 0; else quietos++;
    if (mueve || quietos < 3) pedir();
  }
  on(controls, 'change', pedir); on(controls, 'start', () => { anim = null; pedir(); });

  function medir() {
    const w = escena.clientWidth, h = escena.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    raiz.classList.toggle('a3-estrecho', w < 430);
    if (listo) { const d = distanciaEntera(); controls.maxDistance = d * 1.7; distBase = d; }
    pedir();
  }
  ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
  if (ro) ro.observe(escena); else on(window, 'resize', medir);
  function distanciaEntera() {
    const alto = 1.70, ancho = 0.9, f = THREE.MathUtils.degToRad(camera.fov / 2);
    return Math.max((alto / 2) / Math.tan(f), (ancho / 2) / (Math.tan(f) * camera.aspect)) * 1.03;
  }
  function ponCamara(az, d, objetivo, animar) {
    const r = THREE.MathUtils.degToRad(az);
    const fin = new THREE.Vector3(objetivo.x + Math.sin(r) * d, objetivo.y, objetivo.z + Math.cos(r) * d);
    if (!animar || matchMedia('(prefers-reduced-motion: reduce)').matches) { camera.position.copy(fin); controls.target.copy(objetivo); controls.update(); pedir(); return; }
    const p0 = camera.position.clone().sub(controls.target), t0 = controls.target.clone();
    const s0 = new THREE.Spherical().setFromVector3(p0), s1 = new THREE.Spherical().setFromVector3(fin.clone().sub(objetivo));
    let dth = s1.theta - s0.theta; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
    anim = { t0: performance.now(), ms: 520, paso: e => {
      const s = new THREE.Spherical(s0.radius + (s1.radius - s0.radius) * e, s0.phi + (s1.phi - s0.phi) * e, s0.theta + dth * e);
      controls.target.lerpVectors(t0, objetivo, e); camera.position.setFromSpherical(s).add(controls.target);
    } };
    pedir();
  }
  function setVista(v, animar) {
    if (VISTAS[v] == null) return;
    vista = v; Object.keys(botVista).forEach(k => botVista[k].setAttribute('aria-pressed', String(k === v)));
    if (listo) ponCamara(VISTAS[v], distBase, centro, animar);
  }
  function zoom(f) {
    const off = camera.position.clone().sub(controls.target);
    const d = THREE.MathUtils.clamp(off.length() * f, controls.minDistance, controls.maxDistance);
    const fin = controls.target.clone().add(off.setLength(d)), ini = camera.position.clone();
    anim = { t0: performance.now(), ms: 260, paso: e => camera.position.lerpVectors(ini, fin, e) }; pedir();
  }
  // rueda del ratón: sin Ctrl desplaza la página (como el resto de la app); con Ctrl (o el pellizco del trackpad) acerca
  let avisoRueda = false;
  on(escena, 'wheel', e => { if (e.ctrlKey || e.metaKey) return; e.stopPropagation(); if (!avisoRueda && !hoja.contains(e.target)) { avisoRueda = true; aviso('Para acercar: Ctrl + rueda, o los botones + y −'); } }, { capture: true, passive: true });
  on(bMas, 'click', () => zoom(0.7)); on(bMenos, 'click', () => zoom(1 / 0.7)); on(bCentro, 'click', () => setVista(vista, true));
  on(canvas, 'keydown', e => {
    const k = e.key, s = THREE.MathUtils.degToRad(15);
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); const off = camera.position.clone().sub(controls.target); off.applyAxisAngle(new THREE.Vector3(0, 1, 0), k === 'ArrowLeft' ? -s : s); camera.position.copy(controls.target).add(off); pedir(); }
    else if (k === '+' || k === '=') { e.preventDefault(); zoom(0.8); } else if (k === '-') { e.preventDefault(); zoom(1.25); }
  });

  /* ---- montaje del modelo ---- */
  const progreso = f => { barrita.style.width = Math.round(f * 100) + '%'; };
  let turnoSx = 0;
  function cargarSexo() {
    const t = ++turnoSx, sx = sexo;
    cargarModelo(progreso, sx).then(M => {
      oyentesCarga[sx].delete(progreso);
      if (!vivo || t !== turnoSx) return;
      try { montar(M); } catch (e) { fallo(e, 'soporte'); }
    }, e => { oyentesCarga[sx].delete(progreso); if (t === turnoSx) fallo(e, 'red'); });
  }
  function desmontar() {
    mallas.forEach(m => { scene.remove(m); m.geometry.dispose(); m.userData.mat.dispose(); m.userData.pick.dispose(); });   // dispose: libera sus búferes en la GPU (los atributos compartidos se vuelven a subir si se usan)
    mallas.length = 0;
  }
  function setSexo(s2) {
    s2 = s2 === 'f' ? 'f' : 'm'; if (s2 === sexo) return;
    oyentesCarga[sexo].delete(progreso);   // la descarga anterior ya no mueve la barra
    sexo = s2; Object.keys(botSx).forEach(k => botSx[k].setAttribute('aria-pressed', String(k === sexo)));
    bMamas.hidden = sexo !== 'f'; pintarCreditos();
    if (!renderer) return;
    cerrarHoja(true); zonaAbierta = null;   // las piezas se numeran igual en los dos cuerpos: lo oculto sigue oculto
    if (listo) { listo = false; desmontar(); barrita.style.width = '0'; escena.appendChild(carga); }
    cargarSexo();
  }
  cargarSexo();
  function montar(M) {
    desmontar();
    nombres = M.nombres;
    M.mallas.forEach((m, k) => {
      const g = new THREE.BufferGeometry();
      ['position', 'normal', '_info'].forEach(n => { if (m.geo.attributes[n]) g.setAttribute(n, m.geo.attributes[n]); });
      const idx = m.geo.index.array;
      g.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
      const nv = g.attributes.position.count;
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      g.boundingSphere = m.geo.boundingSphere || (m.geo.computeBoundingSphere(), m.geo.boundingSphere);
      g.boundingBox = m.geo.boundingBox;
      const esMama = m.tipo === 'mama';
      if (esMama) {   // translúcida, más transparente hacia los bordes (se funde con el pecho)
        const nm = new THREE.Matrix3().getNormalMatrix(m.matriz), n = new THREE.Vector3(), nrm = g.attributes.normal, al = new Float32Array(nv * 4);
        for (let v = 0; v < nv; v++) { n.fromBufferAttribute(nrm, v).applyMatrix3(nm).normalize(); const t = THREE.MathUtils.smoothstep(n.z, 0.15, 0.85); al[v * 4 + 3] = 0.10 + 0.50 * t; }
        g.setAttribute('color', new THREE.BufferAttribute(al, 4));
      }
      const mat = esMama ? new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0 })
        : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: m.tipo === 'hueso' ? 0.75 : 0.6, metalness: 0 });
      const malla = new THREE.Mesh(g, mat);
      malla.matrixAutoUpdate = false; malla.matrix.copy(m.matriz); malla.matrixWorldNeedsUpdate = true;
      const pick = new THREE.ShaderMaterial({ uniforms: { uMalla: { value: k + 1 } },
        vertexShader: 'attribute vec2 _info; varying vec2 vI; void main(){ vI=_info; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'precision highp float; varying vec2 vI; uniform float uMalla; void main(){ float p=floor(vI.x+0.5); float z=floor(vI.y+0.5); gl_FragColor=vec4(uMalla/255.0, mod(p,256.0)/255.0, (floor(p/256.0)+z*16.0)/255.0, 1.0); }',
        side: THREE.FrontSide });
      malla.userData = { k, tipo: m.tipo, capa: m.capa, cat: m.cat, lado: m.lado, idx, pick, mat };
      if (esMama) malla.renderOrder = 2;
      mallas.push(malla); scene.add(malla);
    });
    centro = new THREE.Vector3(0, 0.93, 0);
    listo = true; carga.remove();
    medir();
    ponCamara(VISTAS[vista], distBase, centro, false);
    pintar(); aplicarVisibles(); pintarPanel();
    if (sinBrazos || ocultas.size) aplicarOcultas();
  }

  // tipo: 'soporte' (este dispositivo no puede), 'red' (no se pudo descargar), 'contexto' (el sistema quitó el 3D, p. ej. en segundo plano)
  function fallo(e, tipo) {
    if (!vivo) return;
    console.error('Anat3D', e);
    if (carga.isConnected) { carga.innerHTML = ''; carga.append(el('span', { texto: tipo === 'red' ? 'No se ha podido descargar el muñeco 3D.' : 'No se ha podido mostrar el muñeco 3D.' })); }
    if (onError) { try { onError(e, tipo || 'soporte'); } catch (x) { console.error(x); } }
  }
  on(canvas, 'webglcontextlost', ev => { ev.preventDefault(); fallo(new Error('contexto WebGL perdido'), 'contexto'); });

  /* ---- color ---- */
  function pintar(soloCat) {
    if (!listo) return;
    mallas.forEach(m => {
      const u = m.userData, col = m.geometry.attributes.color, info = m.geometry.attributes._info, a = col.array, n = col.count;
      if (u.tipo === 'mama') { const c = lin([0.86, 0.66, 0.58]); for (let v = 0; v < n; v++) { a[v * 4] = c[0]; a[v * 4 + 1] = c[1]; a[v * 4 + 2] = c[2]; } col.needsUpdate = true; return; }
      let base = u.tipo === 'hueso' ? lin(COL.hueso) : lin(u.capa === 'prof' ? COL.prof : COL.sup);
      if (soloCat && !u.cat) return;
      const apagado = (modo === 'calor' && u.tipo !== 'hueso') || (muscSel && u.tipo !== 'hueso' && !(u.cat && muscSel.has(u.cat)));
      if (apagado) base = lin(u.tipo === 'hueso' ? COL.grisH : COL.gris);
      const rodApagada = u.cat === 'rodilla' && (modo === 'calor' || (muscSel && !muscSel.has('rodilla')));
      if (u.cat === 'rodilla') base = lin(rodApagada ? COL.grisH : COL.hueso);
      const zc = [null, null, null], zr = [false, false, false];
      if (u.cat) ZONAS.forEach((z, i) => { const id = u.cat + '_' + u.lado + '_' + z; if (valores[id] != null && (modo !== 'calor' || valores[id] > 0)) zc[i] = rgb(A.colorValor(valores[id])); zr[i] = id === zonaAbierta; });
      for (let v = 0; v < n; v++) {
        const z = u.cat ? Math.min(2, Math.round(info.getY(v))) : 0;
        let c = zc[z] || base;
        if (zr[z]) c = mezcla(c, lin(COL.resalte), 0.55);
        a[v * 3] = c[0]; a[v * 3 + 1] = c[1]; a[v * 3 + 2] = c[2];
      }
      col.needsUpdate = true;
    });
    pedir();
  }
  function aplicarVisibles() {
    mallas.forEach(m => { m.visible = !!capas[m.userData.capa] || (m.userData.cat === 'rodilla' && capas.hueso); });   // capa 'mama': solo existe en el cuerpo de mujer
    bTodo.hidden = !ocultas.size && !sinBrazos && CAPAS.every(([k]) => capas[k]) && (capas.mama || sexo !== 'f');
    pedir();
  }
  function aplicarOcultas() {
    mallas.forEach(m => {
      const u = m.userData, info = m.geometry.attributes._info, src = u.idx;
      if (!ocultas.size && !sinBrazos) { m.geometry.setIndex(new THREE.BufferAttribute(src.slice(), 1)); return; }
      const out = new (src.constructor)(src.length); let j = 0;
      for (let t = 0; t < src.length; t += 3) {
        const p = Math.round(info.getX(src[t]));
        if (ocultas.has(p) || (sinBrazos && nombres[p] && nombres[p][5])) continue;
        out[j++] = src[t]; out[j++] = src[t + 1]; out[j++] = src[t + 2];
      }
      m.geometry.setIndex(new THREE.BufferAttribute(out.slice(0, j), 1));
    });
    bTodo.hidden = !ocultas.size && !sinBrazos && CAPAS.every(([k]) => capas[k]) && (capas.mama || sexo !== 'f');
    pedir();
  }
  function ponBrazos(b, avisar) {
    sinBrazos = !!b; bBrazos.setAttribute('aria-pressed', String(sinBrazos)); aplicarOcultas();
    if (avisar) aviso(sinBrazos ? 'Brazos quitados: gira a un lado para ver el costado y la cadera.' : 'Brazos puestos.');
  }

  /* ---- toque: identificación por color (GPU), exacta y rápida ---- */
  function identificar(x, y) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w, h, x, y, 1, 1);
    const vis = mallas.map(m => m.visible);
    mallas.forEach(m => { m.material = m.userData.pick; if (m.userData.tipo === 'mama') m.visible = false; });   // los toques pasan al pectoral
    const fondo = scene.background; scene.background = null;
    renderer.setRenderTarget(pickRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(pickRT, 0, 0, 1, 1, pix);
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0); scene.background = fondo;
    mallas.forEach((m, i) => { m.material = m.userData.mat; m.visible = vis[i]; });
    camera.clearViewOffset();
    if (!pix[0]) return null;
    const m = mallas[pix[0] - 1]; if (!m) return null;
    const parte = pix[1] + (pix[2] & 15) * 256, z = Math.min(2, pix[2] >> 4);
    return { malla: m, parte, zona: z };
  }
  let ini = null; const dedos = new Set();
  on(canvas, 'pointerdown', e => {
    pend = null;
    if (e.isPrimary) dedos.clear();
    dedos.add(e.pointerId);
    ini = dedos.size > 1 || (e.pointerType === 'mouse' && e.button !== 0) ? null : { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  });
  on(canvas, 'pointercancel', e => { dedos.delete(e.pointerId); ini = null; });
  // El toque se valida en pointerup y se abre en el «click» del propio canvas: así el clic de compatibilidad que manda el
  // móvil tras un toque no cae sobre el velo recién abierto (lo cerraría al instante).
  let pend = null;
  on(canvas, 'pointerup', e => {
    dedos.delete(e.pointerId);
    if (!ini || !listo || e.pointerId !== ini.id) return;
    const d = Math.hypot(e.clientX - ini.x, e.clientY - ini.y), dt = performance.now() - ini.t; ini = null;
    if (d > 8 || dt > 900) return;   // un toque, no un arrastre ni una pulsación larga
    pend = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  on(canvas, 'click', () => {
    const p = pend; pend = null;
    if (!p || !listo || performance.now() - p.t > 1200) return;
    const r = canvas.getBoundingClientRect();
    const hit = identificar(p.x - r.left, p.y - r.top);
    pedir();
    if (hit) tocar(hit);
  });
  function tocar(hit) {
    const u = hit.malla.userData;
    if (u.cat) {
      const id = u.cat + '_' + u.lado + '_' + ZONAS[hit.zona];
      if (modo === 'marcar') {
        if (muscSel && !muscSel.has(u.cat)) { aviso('Aquí solo se marcan los músculos del entreno (los de color). Si te molesta otro, apúntalo en las molestias del día o en tu cajetilla.'); return; }
        abrirEscala(id);
      } else abrirInfoZona(id);
      return;
    }
    abrirInfoParte(hit.parte, u);
  }

  /* ---- hojas ---- */
  let focoPrevio = null, reajuste = null, abiertaEn = 0;
  function abrirHoja(etiqueta, construir) {
    cerrarHoja(true);
    focoPrevio = focoPrevio || document.activeElement;
    hoja.innerHTML = ''; hoja.setAttribute('aria-label', etiqueta);
    construir(hoja);
    hoja.hidden = false; velo.hidden = false; void hoja.getBoundingClientRect();
    hoja.classList.add('a3-visible'); velo.classList.add('a3-visible');
    abiertaEn = performance.now();
  }
  function cerrarHoja(rapido) {
    if (hoja.hidden) return;
    hoja.classList.remove('a3-visible'); velo.classList.remove('a3-visible');
    if (rapido) { hoja.hidden = true; velo.hidden = true; } else tarde(() => { if (!hoja.classList.contains('a3-visible')) { hoja.hidden = true; velo.hidden = true; } }, 300);
  }
  function terminar() {
    cerrarHoja(false);
    if (zonaAbierta) { zonaAbierta = null; pintar(true); }
    const f = focoPrevio; focoPrevio = null;
    if (f && f.focus && document.contains(f)) { try { f.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
  }
  on(velo, 'click', () => { if (performance.now() - abiertaEn > 350) terminar(); });   // red de seguridad ante clics fantasma
  on(hoja, 'keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); terminar(); return; }
    if (e.key === 'Tab') {
      const f = [...hoja.querySelectorAll('button,select,a[href],[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent !== null && x.tabIndex >= 0);
      if (!f.length) return; const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
  const partesZona = id => { const m = /^(.+)_(i|d)_(prox|med|dist)$/.exec(id); return m ? { m: m[1], lado: m[2], zona: m[3], cat: CAT[m[1]] } : null; };
  const subZona = id => A.nombreZona(id).split(' · ').slice(1).join(' · ').replace(/^./, c => c.toUpperCase());
  function botonOcultar(partesIds, nombre) {
    const b = el('button', { type: 'button', clase: 'a3-btn a3-btn-txt', texto: 'Ocultar ' + nombre + ' para ver lo de debajo' });
    on(b, 'click', () => { partesIds.forEach(p => ocultas.add(p)); aplicarOcultas(); terminar(); aviso('Oculto. «Mostrar todo» lo vuelve a poner.'); });
    return b;
  }
  function partesDeGrupo(cat, lado) {
    const r = []; mallas.forEach(m => { if (m.userData.cat === cat && m.userData.lado === lado) { const info = m.geometry.attributes._info; const s = new Set(); for (let v = 0; v < info.count; v++) s.add(Math.round(info.getX(v))); s.forEach(p => r.push(p)); } });
    return r;
  }
  function asegurarVisible(p) {
    if (sinBrazos && BRAZO_CAT.has(p.m)) ponBrazos(false, false);
    let vuelve = false; partesDeGrupo(p.m, p.lado).forEach(x => { if (ocultas.delete(x)) vuelve = true; }); if (vuelve) aplicarOcultas();
  }
  function abrirEscala(id) {
    const p = partesZona(id); if (!p || !p.cat) return;
    asegurarVisible(p);
    zonaAbierta = id; pintar(true);
    const tid = 'a3t' + Math.random().toString(36).slice(2, 8);
    abrirHoja(A.nombreZona(id), h => {
      h.setAttribute('aria-labelledby', tid); h.removeAttribute('aria-label');
      h.append(el('h3', { id: tid, texto: p.cat.nombre }), el('p', { clase: 'a3-sub', texto: subZona(id) }));
      const grupo = el('div', { clase: 'a3-escala', role: 'radiogroup', 'aria-label': 'Intensidad de la molestia, de 0 a 10' });
      const num = el('b'), txt = el('span'), lect = el('div', { clase: 'a3-lectura', 'aria-live': 'polite' }, [num, txt]);
      const bQuitar = el('button', { type: 'button', clase: 'a3-btn a3-btn-peligro', texto: 'Quitar' });
      const bHecho = el('button', { type: 'button', clase: 'a3-btn a3-btn-pri', texto: 'Hecho' });
      const bots = [];
      function refrescar() {
        const v = valores[id];
        bots.forEach((b, n) => {
          const sel = v != null && Math.round(v) === n, c = A.colorValor(n);
          b.setAttribute('aria-checked', String(sel)); b.setAttribute('tabindex', sel || (v == null && n === 0) ? '0' : '-1');
          b.style.background = sel ? c : c.replace('rgb(', 'rgba(').replace(')', ',.2)'); b.style.borderColor = c.replace('rgb(', 'rgba(').replace(')', ',.65)');
        });
        if (v != null) { num.textContent = fmtNum(v); num.style.color = A.colorValor(v); txt.textContent = ANCLAS[Math.round(v)]; }
        else { num.textContent = '–'; num.style.color = '#9ba19d'; txt.textContent = 'Elige un valor: 0 = sin molestias, 10 = dolor incapacitante'; }
        bQuitar.disabled = v == null;
      }
      for (let n = 0; n <= 10; n++) {
        const b = el('button', { type: 'button', clase: 'a3-num', role: 'radio', 'aria-label': n + ': ' + ANCLAS[n], texto: String(n) });
        on(b, 'click', () => { valores[id] = n; refrescar(); pintar(true); pintarPanel(); emitir(); });
        on(b, 'keydown', e => { const d = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowDown') ? -1 : 0; if (!d) return; e.preventDefault(); const k = Math.max(0, Math.min(10, n + d)); bots[k].focus(); bots[k].click(); });
        bots.push(b); grupo.appendChild(b);
      }
      h.append(grupo, el('div', { clase: 'a3-anclas', 'aria-hidden': 'true' }, [el('span', { texto: '0 · Sin molestias' }), el('span', { texto: '5 · Moderado' }), el('span', { texto: '10 · Incapacitante' })]), lect);
      on(bQuitar, 'click', () => { delete valores[id]; pintar(true); pintarPanel(); emitir(); terminar(); });
      on(bHecho, 'click', terminar);
      h.append(el('div', { clase: 'a3-acciones' }, [bQuitar, bHecho]), botonOcultar(partesDeGrupo(p.m, p.lado), 'este músculo'));
      refrescar();
      tarde(() => bHecho.focus({ preventScroll: true }), 30);
    });
  }
  function abrirInfoZona(id) {
    const p = partesZona(id); if (!p || !p.cat) return;
    zonaAbierta = id; pintar(true);
    const v = valores[id];
    abrirHoja(A.nombreZona(id), h => {
      h.append(el('h3', { texto: p.cat.nombre }), el('p', { clase: 'a3-sub', texto: subZona(id) }));
      const lect = el('div', { clase: 'a3-lectura' }, [el('b', { texto: v != null ? fmtNum(v) : '–' }), el('span', { texto: v != null && v > 0 ? (modo === 'calor' ? 'Media en el periodo, de 0 a 10' : 'Valor, de 0 a 10') : 'Sin molestias registradas en esta zona' })]);
      if (v != null) lect.firstChild.style.color = A.colorValor(v);
      const bOk = el('button', { type: 'button', clase: 'a3-btn a3-btn-pri', texto: 'Cerrar' }); on(bOk, 'click', terminar);
      h.append(lect, el('div', { clase: 'a3-acciones' }, [bOk]), botonOcultar(partesDeGrupo(p.m, p.lado), 'este músculo'));
      tarde(() => bOk.focus({ preventScroll: true }), 30);
    });
  }
  function abrirInfoParte(parte, u) {
    const n = nombres[parte] || ['', '', '', '', 'm'];
    const nombre = n[0] || (u.tipo === 'hueso' ? 'Hueso' : 'Músculo');
    const lado = ladoTxt(n[1], n[4]);
    abrirHoja(nombre, h => {
      h.append(el('h3', { texto: nombre }), el('p', { clase: 'a3-sub', texto: [lado ? lado.replace(/^./, c => c.toUpperCase()) : '', u.tipo === 'hueso' ? 'Hueso' : (u.capa === 'prof' ? 'Músculo profundo' : 'Músculo superficial')].filter(Boolean).join(' · ') }));
      if (modo === 'marcar') h.append(el('p', { clase: 'a3-sub', texto: (u.tipo === 'hueso' ? 'Los huesos no se marcan.' : 'Este músculo no tiene zonas para marcar.') + ' Toca el músculo de al lado que te molesta o búscalo en «Elegir de una lista».' }));
      const bOk = el('button', { type: 'button', clase: 'a3-btn a3-btn-pri', texto: 'Cerrar' }); on(bOk, 'click', terminar);
      h.append(el('div', { clase: 'a3-acciones' }, [bOk]), botonOcultar([parte], u.tipo === 'hueso' ? 'este hueso' : 'este músculo'));
      tarde(() => bOk.focus({ preventScroll: true }), 30);
    });
  }
  function abrirLista() {
    const lista = A.musculos.filter(m => !muscSel || muscSel.has(m.id));
    abrirHoja('Elegir una zona de una lista', h => {
      h.append(el('h3', { texto: 'Elegir de una lista' }), el('p', { clase: 'a3-sub', texto: 'Músculo, lado y zona.' }));
      const sel = el('select', { 'aria-label': 'Músculo' });
      let grupo = null, og = null;
      lista.forEach(m => { if (m.grupo !== grupo) { grupo = m.grupo; og = el('optgroup', { label: grupo }); sel.appendChild(og); } og.appendChild(el('option', { value: m.id, texto: m.nombre })); });
      let lado = 'd', zona = 'med';
      const donde = el('p', { clase: 'a3-sub', 'aria-live': 'polite' });
      const verDonde = () => { donde.textContent = 'Zona: ' + subZona(sel.value + '_' + lado + '_' + zona); };
      const rad = (opc, get, set, et) => {
        const g = el('div', { clase: 'a3-rad', role: 'radiogroup', 'aria-label': et }), bs = [];
        const elegir = b => { bs.forEach(x => { const s = x === b; x.setAttribute('aria-checked', String(s)); x.tabIndex = s ? 0 : -1; }); };
        opc.forEach(([v, t], i) => {
          const b = el('button', { type: 'button', clase: 'a3-chip', role: 'radio', 'aria-checked': String(get() === v), texto: t });
          b.tabIndex = get() === v ? 0 : -1;
          on(b, 'click', () => { set(v); elegir(b); verDonde(); });
          on(b, 'keydown', e => { const d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0; if (!d) return; e.preventDefault(); const k = (i + d + bs.length) % bs.length; bs[k].focus(); bs[k].click(); });
          bs.push(b); g.appendChild(b);
        });
        return g;
      };
      on(sel, 'change', () => verDonde());
      const f = el('div', { clase: 'a3-form' }, [el('label', null, [el('span', { texto: 'Músculo' }), sel]),
        el('div', null, [el('span', { clase: 'a3-sub', texto: 'Lado' }), rad([['d', 'Derecho'], ['i', 'Izquierdo']], () => lado, v => { lado = v; }, 'Lado')]),
        el('div', null, [el('span', { clase: 'a3-sub', texto: 'Zona' }), rad([['prox', 'Proximal'], ['med', 'Central'], ['dist', 'Distal']], () => zona, v => { zona = v; }, 'Zona')]), donde]);
      verDonde();
      const bIr = el('button', { type: 'button', clase: 'a3-btn a3-btn-pri', texto: 'Marcar esta zona' }), bNo = el('button', { type: 'button', clase: 'a3-btn', texto: 'Cancelar' });
      on(bIr, 'click', () => { const id = sel.value + '_' + lado + '_' + zona; cerrarHoja(true); abrirEscala(id); });
      on(bNo, 'click', terminar);
      h.append(f, el('div', { clase: 'a3-acciones' }, [bNo, bIr]));
      tarde(() => sel.focus({ preventScroll: true }), 30);
    });
  }

  /* ---- panel (lista accesible de lo marcado) ---- */
  let verTodas = false;
  function pintarPanel() {
    panel.innerHTML = '';
    if (modo === 'ver') return;
    const ids = Object.keys(valores).filter(id => modo !== 'calor' || valores[id] > 0).sort((a, b) => valores[b] - valores[a]);
    panel.appendChild(el('h4', { texto: modo === 'calor' ? 'Zonas con molestias' : 'Zonas marcadas' }));
    if (!ids.length) panel.appendChild(el('p', { clase: 'a3-vacio', texto: modo === 'calor' ? 'Sin molestias en el periodo.' : 'Aún no has marcado ninguna zona.' }));
    const lim = modo === 'calor' && !verTodas ? 12 : Infinity;
    const ul = el('ul', { clase: 'a3-lista' });
    ids.slice(0, lim).forEach(id => {
      const p = partesZona(id), v = valores[id];
      const b = el('button', { type: 'button', clase: 'a3-item' }, [el('span', { clase: 'a3-punto', style: 'background:' + A.colorValor(v), 'aria-hidden': 'true' }),
        el('span', null, [el('b', { texto: p.cat.nombre }), el('small', { texto: subZona(id) })]), el('span', { clase: 'a3-insignia', style: 'background:' + A.colorValor(v), texto: fmtNum(v) })]);
      b.setAttribute('aria-label', A.nombreZona(id) + ': ' + fmtNum(v) + ' de 10' + (modo === 'marcar' ? '. Cambiar' : ''));
      on(b, 'click', () => { irAZona(id); modo === 'marcar' ? abrirEscala(id) : abrirInfoZona(id); });
      ul.appendChild(el('li', null, [b]));
    });
    panel.appendChild(ul);
    if (ids.length > lim) { const b = el('button', { type: 'button', clase: 'a3-btn a3-btn-txt', texto: 'Ver todas (' + ids.length + ')' }); on(b, 'click', () => { verTodas = true; pintarPanel(); }); panel.appendChild(b); }
    if (modo === 'marcar') { const b = el('button', { type: 'button', clase: 'a3-btn', texto: 'Elegir de una lista' }); b.style.marginTop = '8px'; on(b, 'click', abrirLista); panel.appendChild(b); }
  }
  function irAZona(id) {
    const p = partesZona(id); if (!p) return;
    const m = mallas.find(x => x.userData.cat === p.m && x.userData.lado === p.lado); if (!m) return;
    // la capa del músculo, visible
    if (!capas[m.userData.capa]) { capas[m.userData.capa] = true; botCapa[m.userData.capa] && botCapa[m.userData.capa].setAttribute('aria-pressed', 'true'); aplicarVisibles(); }
    if (m.userData.capa === 'prof' && capas.sup) { capas.sup = false; botCapa.sup.setAttribute('aria-pressed', 'false'); aplicarVisibles(); aviso('Músculo profundo: se han ocultado los superficiales.'); }
    asegurarVisible(p);
    const cat = CAT[p.m], v = cat && cat.vista;
    const az = v === 'posterior' ? 180 : v && v.indexOf('lateral') === 0 ? (p.lado === 'i' ? 90 : -90) : 0;
    ponCamara(az, distBase, centro, true);
  }

  function api() {
    return {
      es3d: true,
      setValores(v) { valores = limpiar(v); pintar(); pintarPanel(); },
      getValores: copia,
      setVista(v) { setVista(v, true); },
      getVista() { return vista; },
      setSinBrazo(b) { if (listo) ponBrazos(b, false); },
      setSexo(s2) { setSexo(s2); },
      getSexo() { return sexo; },
      getSinBrazo() { return sinBrazos; },
      destruir
    };
  }
  function destruir() {
    if (!vivo) return; vivo = false;
    if (raf) cancelAnimationFrame(raf);
    oyentes.forEach(([t, ev, fn, op]) => t.removeEventListener(ev, fn, op));
    temporizadores.forEach(clearTimeout);
    if (ro) ro.disconnect();
    try { if (controls) controls.dispose(); } catch (e) { /* nada */ }
    desmontar();
    try { if (pickRT) pickRT.dispose(); if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } } catch (e) { /* nada */ }
    if (raiz.parentNode) raiz.parentNode.removeChild(raiz);
  }
  return api();
}
