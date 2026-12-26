import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createSimController } from './simulacion.js';
import { createTestController } from './test.js';
import { createProcViewer, loadProcIndex } from './procedimiento-visor.js';

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const driveUrl = (id) => `https://drive.google.com/file/d/${id}/view`;

// ---------- documentos (los mismos enlaces que usa la app Unity) ----------
const PROCS = [
  { id: 'itoc-006', t: 'Búsqueda y rescate', img: 'p-busqueda', u: driveUrl('1GMPrH8IzS1s3V2CGwpQGJqJ_O934Pi_L') },
  { id: 'poc-006', t: 'Incendios estructurales', img: 'p-incendios', u: driveUrl('1Mee6Ca4bRwz6OBxxnFVVrDn_bInO4z8G') },
  { id: 'claves', t: 'Claves radiales', img: 'p-clavesRadiales', u: driveUrl('17PR4tlA6Y7n123XEXXOKkcjbbAfemuiY') },
  { id: 'poc-002', t: 'Mando y control de incidentes', img: 'p-mandoYcontrol', u: driveUrl('1IADF_YT85RepVanIuV5kK02r9mwzFiOn') },
  { id: 'poc-003', t: 'Comunicaciones en emergencia', img: 'p-comunicaciones', u: driveUrl('1MQQiTWL02IEdj8iKnWeusGYeTwgFOjX1') },
  { id: 'poc-004', t: 'Puesto de comando', img: 'p-puestoComando', u: driveUrl('1aCLZUtAdOzbo5-MaszsimeuKg1MKz04M') },
  { id: 'poc-005', t: 'Evaluación de incidentes', img: 'p-evaluacion', u: driveUrl('1mheFU1kWnvGEQA2YJK78ka02HMGq-FdD') },
  { id: 'poc-012', t: 'Oficial de seguridad', img: 'p-oficialSeguridad', u: driveUrl('1NBZsdu7Ne0lI7cblnobpjafi_wuKN3kV') }
];
const PROC = Object.fromEntries(PROCS.map((p) => [p.id, p]));

let procIndex = [];
function renderProcList(items) {
  procIndex = items;
  const tarjeta = (item) => {
    const cover = item.portada
      ? `<img loading="lazy" src="img/${esc(item.portada)}.webp" alt="${esc(item.titulo)}">`
      : `<span class="proc-cover" style="background-image:url(${esc(item.fondo || 'img/fondo-proc.webp')})"><span>${esc(item.titulo)}</span></span>`;
    if (Array.isArray(item.guias) && item.guias.length) {
      return `<button type="button" class="proc-card press" data-proc-group="${esc(item.id)}">${cover}</button>`;
    }
    if (item.guia) {
      return `<button type="button" class="proc-card press" data-proc-open="${esc(item.guia)}">${cover}</button>`;
    }
    return `<a class="proc-card press" href="${esc(item.pdf)}" target="_blank" rel="noopener">${cover}</a>`;
  };
  const interactivo = (item) => Boolean(item.guia || (item.guias && item.guias.length));
  $('listaProc').innerHTML =
    '<div class="grupo">Paso a paso</div>' + items.filter(interactivo).map(tarjeta).join('') +
    '<div class="grupo">Documentos PDF</div>' + items.filter((x) => !interactivo(x)).map(tarjeta).join('');
}
loadProcIndex().then(renderProcList).catch(console.error);

$('listaIfsta').innerHTML = [
  ['tomo1', 'Tomo I', '1EGxmU4fNjXhXNEvmTM5EmS26UpFWoRH6'],
  ['tomo2', 'Tomo II', '1PuVcDNtnriB-Tzm25H7nA2xRtZZjCsKA']
].map(
  ([img, t, id]) => `<a class="press" href="${driveUrl(id)}" target="_blank" rel="noopener"><img src="img/${img}.webp" alt="${t}"></a>`
).join('');

// ---------- almacenamiento seguro (Safari modo privado) ----------
const memStore = new Map();
const storage = {
  get(key) {
    try {
      const v = localStorage.getItem(key);
      return v !== null ? v : (memStore.get(key) ?? null);
    } catch {
      return memStore.get(key) ?? null;
    }
  },
  set(key, val) {
    memStore.set(key, val);
    try {
      localStorage.setItem(key, val);
    } catch {}
  },
  del(key) {
    memStore.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {}
  }
};

// ---------- pantallas ----------
const SCREENS = ['inicio', 'octava', 'carro', 'procedimientos', 'procVisor', 'ifsta'];
const SAVED = 'gearmap-compania';
let memSelection = null;
let current = null;

const procViewer = createProcViewer({
  $,
  esc,
  reduce,
  onBack: () => {
    if (history.length > 1 && location.hash === '#procVisor') history.back();
    else go('procedimientos');
  }
});

function openProcGroup(group) {
  $('pgTit').textContent = group.titulo;
  $('pgList').innerHTML = (group.guias || []).map(
    (g) => `<button type="button" class="pg-opt press" data-proc-open="${esc(g.id)}"><b>${esc(g.titulo)}</b>${g.subtitulo ? `<small>${esc(g.subtitulo)}</small>` : ''}</button>`
  ).join('');
  $('procGrupo').classList.add('on');
}

function closeProcGroup() {
  $('procGrupo').classList.remove('on');
}

$('pgCerrar').addEventListener('click', closeProcGroup);
$('procGrupo').addEventListener('click', (e) => {
  if (e.target === $('procGrupo')) {
    closeProcGroup();
    return;
  }
  const b = e.target.closest('[data-proc-open]');
  if (!b) return;
  closeProcGroup();
  procViewer.open(b.dataset.procOpen).catch(console.error);
  go('procVisor');
});

$('listaProc').addEventListener('click', (e) => {
  const grpBtn = e.target.closest('[data-proc-group]');
  if (grpBtn) {
    const grp = procIndex.find((item) => item.id === grpBtn.dataset.procGroup);
    if (grp) openProcGroup(grp);
    return;
  }
  const b = e.target.closest('[data-proc-open]');
  if (!b) return;
  procViewer.open(b.dataset.procOpen).catch(console.error);
  go('procVisor');
});

function show(name) {
  if (!SCREENS.includes(name)) name = 'inicio';
  if (name !== 'inicio' && !(storage.get(SAVED) || memSelection)) name = 'inicio';
  for (const s of SCREENS) $(s).classList.toggle('on', s === name);
  const was = current;
  current = name;
  if (name === 'carro') {
    startModel();
    requestAnimationFrame(resize);
  } else if (was === 'carro') {
    leaveCarro();
  }
  if (name === 'procVisor' && was !== 'procVisor') {
    procViewer.ensureOpen('busqueda-primaria').catch(console.error);
  } else if (was === 'procVisor' && name !== 'procVisor') {
    procViewer.stopAnim();
  }
}

function go(name, replace) {
  const h = '#' + name;
  if (replace) history.replaceState(null, '', h);
  else if (location.hash !== h) history.pushState(null, '', h);
  show(name);
}

addEventListener('popstate', () => show(location.hash.slice(1)));

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  if (b.hasAttribute('data-reset')) {
    storage.del(SAVED);
    memSelection = null;
    resetInicio();
  }
  go(b.dataset.go);
});

// inicio: comuna -> compañía -> ingresar
const COMUNAS = { 'Concepción': ['Octava'] };
const sc = $('selComuna');
const sk = $('selCia');
const bi = $('btnIngresar');

function resetInicio() {
  sc.value = '';
  sk.innerHTML = '<option value="">Seleccione compañía...</option>';
  sk.disabled = true;
  bi.disabled = true;
}

sc.onchange = () => {
  const list = COMUNAS[sc.value];
  sk.innerHTML = '<option value="">Seleccione compañía...</option>' + (list || []).map((c) => `<option>${esc(c)}</option>`).join('');
  sk.disabled = !list;
  if (list && list.length === 1) sk.value = list[0];
  bi.disabled = !sk.value;
};

sk.onchange = () => {
  bi.disabled = !sk.value;
};

bi.onclick = () => {
  memSelection = sc.value + '|' + sk.value;
  storage.set(SAVED, memSelection);
  go('octava');
};

$('carroAtras').onclick = () => {
  if ($('buscar').classList.contains('on')) cerrarBuscador();
  else if (state.open && state.mode === 'exp') closeComp();
  else if (state.mode !== 'exp') setMode('exp');
  else if (history.length > 1 && location.hash === '#carro') history.back();
  else go('octava');
};

// ---------- 3D ----------
const visor = $('visor');
// la versión de prueba privada entrega el modelo como texto
const MODELO = import.meta.env.VITE_MODELO || 'carro-q8.glb';
let renderer;
let scene;
let camera;
let controls;
let floor;
const state = { mode: 'exp', open: null, sel: null, cam: null, off: 0, offTo: 0 };
const cortes = [];
let DATA = null;
const comps = {};
const tools = [];
const blockers = [];
const doorOf = new Map();
const toolOf = new Map();
let started = false;
let ready = false;
const TRUCK = {};
let tagEls = [];
const v3 = new THREE.Vector3();
const clock = new THREE.Clock();

// ventana única para menús, preguntas y resultados
function modal(html, alTocar) {
  const box = $('modalBox');
  box.innerHTML = html;
  box.scrollTop = 0;
  box.onclick = alTocar;
  $('modal').classList.add('on');
  $('carro').classList.add('con-modal');
}

function cerrarModal() {
  $('modal').classList.remove('on');
  $('carro').classList.remove('con-modal');
  $('modalBox').innerHTML = '';
}

function pintarBrillo(encendida) {
  for (const x of tools) {
    const on = encendida(x);
    for (const m of x.mats) m.emissive.setHex(on ? (state.mode === 'exp' ? 0x2e2300 : 0x6b5200) : 0x000000);
  }
}

const compNombre = (id) => (id === 'T' ? 'Trasera' : comps[id].nombre);

const comun = {
  $,
  esc,
  storage,
  getTools: () => tools,
  compNombre,
  openComp: (id) => openComp(id),
  closeComp: () => state.open && closeComp(),
  modal,
  cerrarModal,
  layout: () => layout(),
  onExit: () => setMode('exp')
};

const testCtrl = createTestController({
  ...comun,
  mostrar: (t) => {
    if (state.open !== t.comp) openComp(t.comp);
    select(t);
    layout();
    enfocar(t);
  },
  limpiar: () => select(null),
  verEnCarro: (t) => {
    setMode('exp');
    abrirHerramienta(t);
  }
});

const simCtrl = createSimController({
  ...comun,
  marcar: (nombres) => {
    marcadas = new Set(nombres);
    pintarBrillo((x) => marcadas.has(x.nombre));
    updateTags();
  },
  mapa: (id, paso) => procViewer.mapa(id, paso),
  abrirGuia: (id) => {
    procViewer.open(id).catch(console.error);
    go('procVisor');
  }
});
let marcadas = new Set();
const modo = () => (state.mode === 'test' ? testCtrl : state.mode === 'sim' ? simCtrl : null);

function resize() {
  if (!renderer) return;
  const w = visor.clientWidth || 1;
  const h = visor.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  layout(true);
  if (ready && !state.cam) {
    if (state.sel && $('info').classList.contains('on')) enfocar(state.sel, true);
    else if (state.open) {
      const v = camFor(state.open);
      fly(v.pos, v.tgt, true);
    } else overview(true);
  }
}

// deja el modelo centrado en el espacio que no tapan los paneles
function layout(now) {
  if (!camera) return;
  const base = visor.getBoundingClientRect();
  let arriba = 0;
  let abajo = 0;
  for (const id of ['barra', 'lugar', 'test', 'simHud']) {
    if (id === 'lugar' && $('info').classList.contains('on')) continue;
    const b = $(id).getBoundingClientRect();
    if (b.height) arriba = Math.max(arriba, b.bottom - base.top);
  }
  for (const id of ['comps', 'bandeja', 'opciones', 'info']) {
    const el = $(id);
    if (id === 'info' && !el.classList.contains('on')) continue;
    if (el.offsetHeight) abajo = Math.max(abajo, base.height - (id === 'info' ? base.height - el.offsetHeight : el.getBoundingClientRect().top - base.top));
  }
  const h = base.height || 1;
  state.libre = Math.max(0.3, (h - arriba - abajo) / h);
  state.arriba = arriba;
  state.abajo = abajo;
  state.offTo = (abajo - arriba) / 2;
  if (now || reduce) state.off = state.offTo;
  aplicarCentro();
}

function aplicarCentro() {
  const w = visor.clientWidth || 1;
  const h = visor.clientHeight || 1;
  camera.setViewOffset(w, h, 0, state.off, w, h);
}

function showGlError(lost) {
  ready = false;
  if (renderer) renderer.setAnimationLoop(null);
  $('load').style.display = '';
  $('load').innerHTML =
    '<img src="img/logo.webp" alt="">' +
    `<div class="err"><b>${lost ? 'El 3D se detuvo' : 'Este teléfono no puede mostrar el 3D'}</b>` +
    `${lost
      ? 'El navegador liberó la memoria gráfica. Recarga para volver a ver el carro.'
      : 'El carro en 3D necesita un navegador con WebGL 2. Procedimientos y Manual IFSTA siguen disponibles.'}</div>` +
    `<button class="press" id="glBack">${lost ? 'Recargar' : 'Volver al inicio'}</button>`;
  $('glBack').onclick = () => (lost ? location.reload() : go('octava'));
}

function startModel() {
  if (started) {
    if (ready) renderer.setAnimationLoop(tick);
    return;
  }
  started = true;
  try {
    const testCanvas = document.createElement('canvas');
    if (!window.WebGL2RenderingContext || !testCanvas.getContext('webgl2')) {
      throw new Error('sin WebGL2');
    }
    renderer = new THREE.WebGLRenderer({
      antialias: devicePixelRatio < 2.5,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch {
    showGlError(false);
    return;
  }

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showGlError(true);
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  visor.prepend(renderer.domElement);

  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.9;
  controls.maxDistance = 40;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.enablePan = false;
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = 0.5;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
  });

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(6, 12, 8);
  scene.add(sun);

  {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,.5)');
    gr.addColorStop(0.6, 'rgba(0,0,0,.18)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    floor = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.visible = false;
    scene.add(floor);
  }

  new ResizeObserver(resize).observe(visor);
  bindPicking();

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  Promise.all([
    fetch('carro-q8.json').then((r) => r.json()),
    (async () => {
      const r = await fetch(MODELO);
      if (!r.ok) throw new Error('modelo ' + r.status);
      if (MODELO.endsWith('.txt')) {
        const b64 = atob((await r.text()).trim());
        return loader.parseAsync(Uint8Array.from(b64, (c) => c.charCodeAt(0)).buffer, '');
      }
      if (!r.body || !r.body.getReader) {
        return loader.parseAsync(await r.arrayBuffer(), '');
      }
      const total = +r.headers.get('content-length') || 4078404;
      const rd = r.body.getReader();
      const parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        const p = Math.min(99, Math.round((got / total) * 100));
        $('lbar').style.width = p + '%';
        $('lpct').textContent = p + '%';
      }
      const buf = new Uint8Array(got);
      let off = 0;
      for (const chunk of parts) {
        buf.set(chunk, off);
        off += chunk.length;
      }
      return loader.parseAsync(buf.buffer, '');
    })()
  ])
    .then(([data, gltf]) => build(data, gltf))
    .catch((e) => {
      $('load').innerHTML =
        '<img src="img/logo.webp" alt="">' +
        '<div class="err"><b>No se pudo cargar el carro</b>Revisa la conexión e intenta de nuevo.</div>' +
        '<button class="press" id="glRetry">Reintentar</button>';
      $('glRetry').onclick = () => location.reload();
      console.error(e);
    });
}

function leaveCarro() {
  if (!ready) return;
  cerrarBuscador();
  if (state.mode !== 'exp') setMode('exp');
  if (state.open) closeComp();
  closeInfo();
  renderer.setAnimationLoop(null);
}

function build(data, gltf) {
  DATA = data;
  const root = gltf.scene;
  scene.add(root);
  root.updateMatrixWorld(true);

  // los nombres salen del archivo: three los repite mal cuando varias piezas comparten malla
  const json = gltf.parser.json;
  const byPath = new Map();
  const nombres = new Map();
  (function walk(o, hijos, path) {
    const desde = o.children.length - hijos.length;
    hijos.forEach((n, i) => {
      const ch = o.children[desde + i];
      const def = json.nodes[n];
      const p = path ? path + '/' + def.name : def.name;
      nombres.set(ch, def.name);
      if (!byPath.has(p)) byPath.set(p, ch);
      walk(ch, def.children || [], p);
    });
  })(root, json.scenes[json.scene || 0].nodes, '');
  const nameOf = (o) => nombres.get(o) || o.name;
  const node = (p) => byPath.get(p) || null;
  const carro = node('CarroRotate') || root;

  const hide = [
    'CarroRotate/Estructura',
    'CarroRotate/carro/CarroQ8',
    'CarroRotate/carro/Izquierda1',
    'CarroRotate/carro/Izquierda2',
    'CarroRotate/carro/Izquierda3',
    'CarroRotate/carro/Izquierda4',
    'CarroRotate/carro/Derecha2',
    'CarroRotate/carro/Derecha3',
    'CarroRotate/carro/Derecha4',
    'CarroRotate/carro/PuertaFaltante',
    'CarroRotate/carro/PuertaTrasera'
  ];
  for (const p of hide) {
    const n = node(p);
    if (n) n.visible = false;
  }

  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = true;
      if (o.material && o.material.isMeshBasicMaterial === false && o.material.envMapIntensity !== undefined) {
        o.material.envMapIntensity = 0.9;
      }
    }
  });

  const all = new THREE.Box3();
  root.traverseVisible((o) => {
    if (o.isMesh) all.expandByObject(o);
  });
  TRUCK.box = all;
  TRUCK.ctr = all.getCenter(new THREE.Vector3());
  TRUCK.size = all.getSize(new THREE.Vector3());
  floor.scale.set(TRUCK.size.x * 1.25, TRUCK.size.z * 2.2, 1);
  floor.position.set(TRUCK.ctr.x, all.min.y + 0.003, TRUCK.ctr.z);
  floor.visible = true;

  for (const t of data.herramientas) {
    const grupos = (t.rutas || [t.ruta]).map(node).filter(Boolean);
    for (const r of [...(t.rutas || [t.ruta]), t.saca, t.ancla]) if (r && !node(r)) console.warn('falta en el modelo:', r);
    if (!grupos.length) continue;
    const mats = [];
    const tt = { ...t, grupos, mats, box: new THREE.Box3() };
    for (const g of grupos) {
      g.traverse((o) => {
        if (!o.isMesh) return;
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        [].concat(o.material).forEach((m) => m.emissive && mats.push(m));
        toolOf.set(o, tt);
        tt.box.expandByObject(o);
      });
    }
    const n = node(t.saca) || grupos[0];
    const caja = new THREE.Box3().setFromObject(n);
    tt.saca = { n, caja, base: n.position.clone(), paso: new THREE.Vector3(), ve: new THREE.Vector3(), k: 0, kTo: 0 };
    tools.push(tt);
  }

  const M = carro.matrixWorld;
  for (const c of data.compartimentos) {
    if (c.tipo === 'cabina') {
      comps[c.id] = armarCabina(c, node(c.armazon), nameOf);
      continue;
    }
    const door = node(c.puerta);
    if (!door) continue;
    const b = new THREE.Box3().setFromObject(door);
    const ctr = b.getCenter(new THREE.Vector3());
    const camN = node(c.cam);
    const camPos = camN ? new THREE.Vector3().setFromMatrixPosition(camN.matrixWorld) : null;
    const at = new THREE.Vector3().fromArray(c.mira).applyMatrix4(M);
    let dir = camPos ? camPos.clone().sub(at) : null;
    if (!dir || dir.lengthSq() < 1e-4) {
      dir = new THREE.Vector3(c.lado === 'atras' ? -1 : 0, 0, c.lado === 'piloto' ? -1 : 1);
    }
    dir.y = 0;
    dir.normalize();
    const pivot = new THREE.Group();
    pivot.position.set(ctr.x, b.max.y, ctr.z);
    root.add(pivot);
    pivot.attach(door);
    pivot.updateMatrixWorld(true);
    door.traverse((o) => {
      if (o.isMesh) doorOf.set(o, c.id);
    });
    const inner = b.clone();
    for (const t of tools) {
      if (t.comp === c.id) inner.union(t.box);
    }
    comps[c.id] = { ...c, pivot, box: b, inner, ctr, dir, k: 1, kTo: 1 };
  }

  root.updateMatrixWorld(true);
  for (const t of tools) {
    // cuánto avanza la herramienta para quedar afuera del compartimento, en coordenadas de su padre
    const c = comps[t.comp];
    const sc = t.saca;
    if (c.tipo === 'cabina') sc.ve.set(0.25, 0.75, 0.35);
    else {
      const ancho = sc.caja.getSize(new THREE.Vector3());
      const fondo = Math.abs(c.dir.x) > Math.abs(c.dir.z) ? ancho.x : ancho.z;
      const borde = c.ctr.clone().addScaledVector(c.dir, 0.25 + fondo / 2);
      const largo = borde.sub(sc.caja.getCenter(new THREE.Vector3())).dot(c.dir);
      sc.ve.copy(c.dir).multiplyScalar(largo);
      sc.ve.y += 0.12;
    }
    const m = new THREE.Matrix3().setFromMatrix4(sc.n.parent.matrixWorld).invert();
    sc.paso.copy(sc.ve).applyMatrix3(m);
  }
  root.traverseVisible((o) => {
    if (o.isMesh) blockers.push(o);
  });

  for (const t of tools) {
    const bb = t.ancla ? new THREE.Box3().setFromObject(node(t.ancla)) : t.box;
    t.anchor = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.05, (bb.min.z + bb.max.z) / 2);
  }

  controls.maxDistance = Math.max(20, TRUCK.size.length() * 3);
  for (const c of Object.values(comps)) if (c.aplicar) c.aplicar(1);
  buildChips();
  buildTags();
  ui();
  resize();
  overview(true);
  $('load').style.display = 'none';
  ready = true;
  if (current === 'carro') renderer.setAnimationLoop(tick);
}

// la cabina no tiene cortina: se corta el techo y el costado para mirar adentro
function armarCabina(c, armazon, nameOf) {
  const box = new THREE.Box3();
  const techo = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const costado = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const copias = new Map();
  const cortar = (m) => {
    if (!copias.has(m)) {
      const k = m.clone();
      k.clippingPlanes = [techo, costado];
      k.side = THREE.DoubleSide;
      copias.set(m, k);
    }
    return copias.get(m);
  };
  for (const parte of armazon.children) {
    if (c.dentro.includes(nameOf(parte))) continue;
    parte.traverse((o) => {
      if (!o.isMesh) return;
      const b = new THREE.Box3().setFromObject(o);
      if ((b.min.x + b.max.x) / 2 < c.corte.desdeX) return;
      o.material = Array.isArray(o.material) ? o.material.map(cortar) : cortar(o.material);
      doorOf.set(o, c.id);
      box.union(b);
    });
  }
  const inner = new THREE.Box3();
  for (const t of tools) if (t.comp === c.id) inner.union(t.box);
  const ctr = box.getCenter(new THREE.Vector3());
  ctr.y = box.max.y;
  cortes.push(techo, costado);
  return {
    ...c,
    box,
    inner,
    ctr,
    dir: new THREE.Vector3(0.45, 0, 0.9).normalize(),
    alto: 1.05,
    k: 1,
    kTo: 1,
    aplicar(k) {
      const a = Math.min(1, (1 - k) / 0.9);
      techo.constant = THREE.MathUtils.lerp(box.max.y + 0.05, c.corte.y, a);
      costado.constant = THREE.MathUtils.lerp(box.max.z + 0.05, c.corte.z, a);
    }
  };
}

// ---------- camera ----------
function fitDist(halfW, halfH) {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(halfH / (t * (state.libre || 1)), halfW / (t * camera.aspect));
}

function camFor(id) {
  const c = comps[id];
  if (c.tipo === 'cabina') {
    const dir = c.dir.clone();
    dir.y = c.alto;
    dir.normalize();
    const { ctr, dist } = cabe(c.inner, dir);
    return { pos: ctr.clone().addScaledVector(dir, dist * 1.12), tgt: ctr };
  }
  const s = c.inner.getSize(new THREE.Vector3());
  const ctr = c.inner.getCenter(new THREE.Vector3());
  const across = Math.abs(c.dir.x) > Math.abs(c.dir.z) ? s.z : s.x;
  const dist = Math.max(2.4, fitDist(across / 2 + 0.35, s.y / 2 + 0.3) + 0.3);
  const tgt = ctr.clone();
  tgt.y -= 0.05;
  const pos = tgt.clone().addScaledVector(c.dir, dist);
  pos.y += dist * 0.18;
  return { pos, tgt };
}

// distancia para que una caja entera quepa en lo que dejan libre los paneles
function cabe(caja, dir) {
  const ctr = caja.getCenter(new THREE.Vector3());
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const der = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
  const arr = dir.clone().cross(der);
  let dist = 0;
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(
      i & 1 ? caja.max.x : caja.min.x,
      i & 2 ? caja.max.y : caja.min.y,
      i & 4 ? caja.max.z : caja.min.z
    ).sub(ctr);
    const cerca = p.dot(dir);
    dist = Math.max(
      dist,
      cerca + Math.abs(p.dot(der)) / (t * camera.aspect),
      cerca + Math.abs(p.dot(arr)) / (t * (state.libre || 1))
    );
  }
  return { ctr, dist };
}

// la herramienta sale del compartimento y la cámara se acerca a mirarla
function enfocar(t, now) {
  const c = comps[t.comp];
  const dir = c.dir.clone();
  dir.y = c.tipo === 'cabina' ? 0.75 : 0.42;
  dir.normalize();
  const caja = t.saca.caja.clone().translate(t.saca.ve);
  const { ctr, dist } = cabe(caja, dir);
  fly(ctr.clone().addScaledVector(dir, Math.max(1.1, dist * 1.18)), ctr, now);
}

function overview(now) {
  const alto = camera.aspect < 1;
  const dir = new THREE.Vector3(alto ? 0.85 : 0.6, alto ? 0.55 : 0.4, 0.7).normalize();
  const { ctr, dist } = cabe(TRUCK.box, dir);
  fly(ctr.clone().addScaledVector(dir, dist * 0.94), ctr, now);
}

function fly(pos, tgt, now) {
  if (now || reduce) {
    camera.position.copy(pos);
    controls.target.copy(tgt);
    state.cam = null;
    controls.update();
    return;
  }
  state.cam = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt, t: 0 };
}

// ---------- abrir / cerrar compartimentos ----------
function openComp(id) {
  if (state.open && state.open !== id) comps[state.open].kTo = 1;
  state.open = id;
  comps[id].kTo = 0.06;
  controls.autoRotate = false;
  closeInfo();
  if (state.mode !== 'sim') select(null);
  ui();
  const v = camFor(id);
  fly(v.pos, v.tgt);
}

function closeComp() {
  if (state.open) comps[state.open].kTo = 1;
  state.open = null;
  if (state.mode !== 'sim') select(null);
  closeInfo();
  ui();
  overview();
}

function abrirHerramienta(t) {
  if (state.open !== t.comp) openComp(t.comp);
  select(t);
  info(t);
}

// ---------- ficha ----------
function select(t) {
  state.sel = t;
  for (const x of tools) x.saca.kTo = x === t ? 1 : 0;
  pintarBrillo((x) => x === t);
  updateTags();
}

function isLocalVideo(url) {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) || !/^https?:\/\//i.test(url);
}

function info(t) {
  const c = comps[t.comp];
  const p = PROC[t.proc];
  const lado = lugarDe(c);
  const otras = tools.filter((x) => x.nombre === t.nombre && x.comp !== t.comp);
  const localVid = isLocalVideo(t.video);
  $('info').innerHTML =
    `<div class="k">${esc(lado)}</div><h3>${esc(t.nombre)}</h3>` +
    (t.usos ? `<div class="usos">${esc(t.usos)}</div>` : '') +
    (t.descripcion ? `<p>${esc(t.descripcion)}</p>` : '<p class="pend">Ficha por validar con la compañía.</p>') +
    (localVid ? `<video class="ficha-vid" controls playsinline preload="metadata" src="${esc(t.video)}"></video>` : '') +
    (otras.length
      ? `<div class="tambien"><span>También en</span>${otras.map((x) => `<button type="button" class="press" data-t="${esc(x.id)}">${esc(compNombre(x.comp))}</button>`).join('')}</div>`
      : '') +
    '<div class="acc">' +
    (t.video && !localVid ? `<a class="video press" href="${esc(t.video)}" target="_blank" rel="noopener">Ver video</a>` : '') +
    (p ? `<a class="doc press" href="${esc(p.u)}" target="_blank" rel="noopener">${esc(p.t)}</a>` : '') +
    '<button class="cerrar press" id="iClose" aria-label="Cerrar ficha">Cerrar</button></div>';
  $('info').scrollTop = 0;
  $('info').classList.add('on');
  $('carro').classList.add('con-ficha');
  $('iClose').onclick = () => {
    closeInfo();
    select(null);
    const v = camFor(t.comp);
    fly(v.pos, v.tgt);
  };
  for (const b of $('info').querySelectorAll('[data-t]')) {
    b.onclick = () => abrirHerramienta(tools.find((x) => x.id === b.dataset.t));
  }
  layout();
  enfocar(t);
}

function lugarDe(c) {
  if (c.tipo === 'cabina') return 'Cabina';
  return c.lado === 'atras' ? 'Compartimento trasero' : `Compartimento ${c.nombre} · lado ${c.lado}`;
}

function closeInfo() {
  if (!$('info').classList.contains('on')) return;
  $('info').classList.remove('on');
  $('carro').classList.remove('con-ficha');
  layout();
}

// ---------- buscador ----------
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function pintarBuscador() {
  const q = plano($('bTxt').value.trim());
  const nombres = [...new Set(tools.map((t) => t.nombre))].sort((a, b) => a.localeCompare(b, 'es'));
  const filas = nombres
    .map((n) => ({ n, en: tools.filter((t) => t.nombre === n) }))
    .filter(({ n, en }) => !q || plano(n + ' ' + en.map((t) => `${t.usos} ${compNombre(t.comp)}`).join(' ')).includes(q));
  $('bLista').innerHTML = filas.length
    ? filas
        .map(({ n, en }) => `<li><b>${esc(n)}</b><span>${en.map((t) => `<button type="button" class="press" data-t="${esc(t.id)}" aria-label="${esc(n)} en ${esc(compNombre(t.comp))}">${esc(compNombre(t.comp))}</button>`).join('')}</span></li>`)
        .join('')
    : '<li class="nada">No está en el carro con ese nombre.</li>';
}

function cerrarBuscador() {
  $('bTxt').blur();
  $('buscar').classList.remove('on');
}

$('btnBuscar').onclick = () => {
  if (!ready) return;
  $('bTxt').value = '';
  pintarBuscador();
  $('bLista').scrollTop = 0;
  $('buscar').classList.add('on');
};
$('bCerrar').onclick = cerrarBuscador;
$('bTxt').oninput = pintarBuscador;
$('bLista').onclick = (e) => {
  const li = e.target.closest('li');
  const b = e.target.closest('[data-t]') || (li && li.querySelector('[data-t]'));
  if (!b) return;
  cerrarBuscador();
  abrirHerramienta(tools.find((t) => t.id === b.dataset.t));
};

// ---------- etiquetas sobre el modelo ----------
function buildTags() {
  const box = $('tags');
  const doors = Object.values(comps).map((c) => ({
    kind: 'door',
    id: c.id,
    label: c.nombre,
    dir: c.tipo === 'cabina' ? null : c.dir,
    p: c.ctr.clone().addScaledVector(c.dir, c.tipo === 'cabina' ? 0 : 0.12)
  }));
  const tl = tools.map((t) => ({ kind: 'tool', t, p: t.anchor }));
  tagEls = [...doors, ...tl].map((d) => {
    const el = document.createElement('button');
    el.className = 'tag ' + d.kind;
    el.innerHTML = `${esc(d.kind === 'door' ? d.label : d.t.etiqueta || d.t.nombre)}${d.kind === 'door' ? '' : '<i></i>'}`;
    el.onclick = (e) => {
      e.stopPropagation();
      if (d.kind === 'door') {
        tocarPuerta(d.id);
      } else {
        pickTool(d.t);
      }
    };
    box.append(el);
    return { ...d, el };
  });
}

function updateTags() {
  for (const d of tagEls) {
    const isSel =
      d.kind === 'tool' &&
      ((state.sel && state.sel.id === d.t.id) || (state.mode === 'sim' && marcadas.has(d.t.nombre)));
    d.el.classList.toggle('sel', Boolean(isSel));
  }
}

function placeTags() {
  const w = visor.clientWidth;
  const h = visor.clientHeight;
  const vistas = [];
  for (const d of tagEls) {
    let show;
    if (d.kind === 'door') {
      show = !state.open && !state.cam;
      // solo las puertas del lado que se está mirando
      if (show && d.dir) show = v3.copy(camera.position).sub(d.p).dot(d.dir) > 0;
    } else {
      show = !state.sel && state.open === d.t.comp && !state.cam && comps[d.t.comp].k < 0.2;
    }
    if (show) {
      v3.copy(d.p).project(camera);
      show = v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.02;
    }
    if (d.visible !== show) {
      d.el.style.display = show ? '' : 'none';
      d.visible = show;
    }
    if (!show) continue;
    if (!d.w) {
      d.w = d.el.offsetWidth;
      d.h = d.el.offsetHeight;
    }
    const x = Math.min(w - d.w / 2 - 6, Math.max(d.w / 2 + 6, ((v3.x + 1) / 2) * w));
    const y = ((1 - v3.y) / 2) * h - (d.kind === 'door' ? d.h / 2 : d.h);
    vistas.push({ d, x, y, y0: y });
  }
  // de abajo hacia arriba: la que choca con otra sube hasta quedar libre
  vistas.sort((a, b) => b.y - a.y);
  const puestas = [];
  for (const v of vistas) {
    for (let i = 0; i < puestas.length; i++) {
      const p = puestas[i];
      if (Math.abs(p.x - v.x) < (p.d.w + v.d.w) / 2 + 4 && v.y < p.y + p.d.h + 4 && v.y + v.d.h + 4 > p.y) {
        v.y = p.y - v.d.h - 4;
        i = -1;
      }
    }
    puestas.push(v);
    if (v.d.kind === 'tool') v.d.el.lastChild.style.height = `${Math.round(v.y0 - v.y + 9)}px`;
    v.d.el.style.transform = `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px) translateX(-50%)`;
  }
}

// ---------- barra de compartimentos ----------
function buildChips() {
  $('comps').innerHTML = Object.values(comps)
    .map((c) => `<button type="button" class="press" data-c="${esc(c.id)}" style="grid-area:${esc(c.id)}">${esc(c.nombre)}</button>`)
    .join('');
  $('comps').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    tocarPuerta(b.dataset.c);
  };
}

function tocarPuerta(id) {
  if (!ready || $('modal').classList.contains('on')) return;
  const m = modo();
  if (m && m.onDoor(id)) return;
  state.open === id ? closeComp() : openComp(id);
}

function ui() {
  for (const b of $('comps').children) b.classList.toggle('on', b.dataset.c === state.open);
  const c = state.open && comps[state.open];
  const n = c ? tools.filter((t) => t.comp === c.id).length : 0;
  const libre = state.mode === 'exp';
  $('lugar').style.display = libre ? '' : 'none';
  $('lugar').innerHTML = c
    ? `${esc(lugarDe(c))}<small>${n === 1 ? '1 herramienta' : n + ' herramientas'}</small>`
    : 'Carro Q8<small>Unidad portaescalas</small>';
  $('hint').classList.toggle('on', libre && !c);
  // en el test las etiquetas quedan sin nombre: solo marcan dónde tocar
  const ciegas = state.mode === 'test';
  if ($('tags').classList.toggle('ciegas', ciegas) !== state.ciegas) {
    state.ciegas = ciegas;
    for (const d of tagEls) d.w = 0;
  }
  $('btnBuscar').hidden = !libre;
  $('btnSim').hidden = !libre;
  $('btnTest').hidden = !libre;
  $('btnSalir').hidden = libre;
  layout();
}

// ---------- toques sobre el modelo ----------
function bindPicking() {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || !ready) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray
      .intersectObjects(blockers, false)
      .find((x) => !cortado(x));
    if (!hit) return;
    const t = toolOf.get(hit.object);
    const d = doorOf.get(hit.object);
    if (t) pickTool(t);
    else if (d && comps[d].k > 0.5) tocarPuerta(d);
  });
}

// un toque sobre la parte recortada de la cabina no cuenta
function cortado(hit) {
  const m = [].concat(hit.object.material)[0];
  return Boolean(m.clippingPlanes && m.clippingPlanes.some((p) => p.distanceToPoint(hit.point) < 0));
}

function pickTool(t) {
  if ($('modal').classList.contains('on')) return;
  if (state.open !== t.comp) {
    tocarPuerta(t.comp);
    return;
  }
  const m = modo();
  if (m) {
    m.onTool(t);
    return;
  }
  select(t);
  info(t);
}

// ---------- test y simulación ----------
function setMode(m) {
  state.mode = m;
  testCtrl.cleanup();
  simCtrl.cleanup();
  cerrarModal();
  closeInfo();
  select(null);
  if (state.open) closeComp();
  else ui();
  const c = modo();
  if (c) c.openPicker();
}

$('btnTest').onclick = () => ready && setMode('test');
$('btnSim').onclick = () => ready && setMode('sim');
$('btnSalir').onclick = () => setMode('exp');

// ---------- loop ----------
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.cam) {
    const c = state.cam;
    c.t = Math.min(1, c.t + dt / 0.85);
    const e = c.t < 0.5 ? 4 * c.t ** 3 : 1 - (-2 * c.t + 2) ** 3 / 2;
    camera.position.lerpVectors(c.p0, c.p1, e);
    controls.target.lerpVectors(c.t0, c.t1, e);
    if (c.t >= 1) state.cam = null;
  }
  for (const c of Object.values(comps)) {
    if (Math.abs(c.k - c.kTo) > 0.001) {
      c.k += (c.kTo - c.k) * Math.min(1, dt * (reduce ? 60 : 7));
      if (c.aplicar) c.aplicar(c.k);
      else c.pivot.scale.y = c.k;
    }
  }
  for (const t of tools) {
    const x = t.saca;
    if (Math.abs(x.k - x.kTo) < 0.001) continue;
    x.k += (x.kTo - x.k) * Math.min(1, dt * (reduce ? 60 : 6));
    if (Math.abs(x.k - x.kTo) < 0.002) x.k = x.kTo;
    x.n.position.copy(x.base).addScaledVector(x.paso, x.k);
  }
  if (Math.abs(state.off - state.offTo) > 0.3) {
    state.off += (state.offTo - state.off) * Math.min(1, dt * 9);
    aplicarCentro();
  }
  controls.update();
  renderer.render(scene, camera);
  placeTags();
}

// ---------- inicio ----------
show(location.hash.slice(1) || (storage.get(SAVED) ? 'octava' : 'inicio'));
if (!location.hash) history.replaceState(null, '', '#' + current);
