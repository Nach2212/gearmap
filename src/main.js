import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createMissionController } from './mision.js';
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
  $('listaProc').innerHTML = items.map((item) => {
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
  }).join('');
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
  if (state.open) closeComp();
  else if (history.length > 1 && location.hash === '#carro') history.back();
  else go('octava');
};

// ---------- 3D ----------
const visor = $('visor');
let renderer;
let scene;
let camera;
let controls;
let floor;
const state = { mode: 'exp', open: null, sel: null, cam: null, test: null };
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
let selectedNames = new Set();
const v3 = new THREE.Vector3();
const clock = new THREE.Clock();

const missionCtrl = createMissionController({
  $,
  esc,
  storage,
  getComps: () => comps,
  getTools: () => tools,
  closeComp: () => closeComp(),
  setSelectedNames: (names) => {
    selectedNames = new Set(names);
    for (const x of tools) {
      const on = selectedNames.has(x.nombre);
      for (const m of x.mats) m.emissive.setHex(on ? 0x6b5200 : 0x000000);
    }
    updateTags();
  },
  onExit: () => setMode('exp')
});

function resize() {
  if (!renderer) return;
  const w = visor.clientWidth || 1;
  const h = visor.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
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
  visor.prepend(renderer.domElement);

  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.6;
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
      const r = await fetch('carro-q8.glb');
      if (!r.ok) throw new Error('modelo ' + r.status);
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

  const json = gltf.parser.json;
  const assoc = gltf.parser.associations;
  const nameOf = (o) => {
    const a = assoc.get(o);
    return a && a.nodes !== undefined ? json.nodes[a.nodes].name : o.name;
  };
  const byPath = new Map();
  (function walk(o, path) {
    for (const ch of o.children) {
      const p = path ? path + '/' + nameOf(ch) : nameOf(ch);
      if (!byPath.has(p)) byPath.set(p, ch);
      walk(ch, p);
    }
  })(root, '');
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
    const g = node(t.ruta);
    if (!g) continue;
    const mats = [];
    g.traverse((o) => {
      if (o.isMesh) {
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        [].concat(o.material).forEach((m) => m.emissive && mats.push(m));
        toolOf.set(o, null);
      }
    });
    const tt = { ...t, g, mats };
    g.traverse((o) => {
      if (o.isMesh) toolOf.set(o, tt);
    });
    tools.push(tt);
  }

  const M = carro.matrixWorld;
  for (const c of data.compartimentos) {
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
      if (t.comp === c.id) inner.expandByObject(t.g);
    }
    comps[c.id] = { ...c, pivot, box: b, inner, ctr, dir, k: 1, kTo: 1 };
  }

  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (o.isMesh) blockers.push(o);
  });

  for (const t of tools) {
    const bb = new THREE.Box3();
    t.g.traverseVisible((o) => {
      if (o.isMesh) bb.expandByObject(o);
    });
    t.anchor = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.05, (bb.min.z + bb.max.z) / 2);
  }

  controls.maxDistance = Math.max(20, TRUCK.size.length() * 3);
  buildChips();
  buildTags();
  resize();
  overview(true);
  ui();
  $('load').style.display = 'none';
  ready = true;
  if (current === 'carro') renderer.setAnimationLoop(tick);
}

// ---------- camera ----------
function fitDist(halfW, halfH) {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(halfH / t, halfW / (t * camera.aspect));
}

function camFor(id) {
  const c = comps[id];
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

function overview(now) {
  const s = TRUCK.size;
  const ctr = TRUCK.ctr.clone();
  ctr.y = TRUCK.box.min.y + s.y * 0.42;
  const dir = new THREE.Vector3(0.62, 0.42, 0.66).normalize();
  const dist = fitDist(s.length() * 0.44, s.y * 0.8);
  fly(ctr.clone().addScaledVector(dir, dist), ctr, now);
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
function openComp(id, keepInfo) {
  if (state.open && state.open !== id) comps[state.open].kTo = 1;
  state.open = id;
  comps[id].kTo = 0.06;
  controls.autoRotate = false;
  const v = camFor(id);
  fly(v.pos, v.tgt);
  if (!keepInfo) {
    closeInfo();
    select(null);
  }
  ui();
}

function closeComp() {
  if (state.open) comps[state.open].kTo = 1;
  state.open = null;
  select(null);
  closeInfo();
  overview();
  ui();
}

// ---------- ficha ----------
function select(t) {
  for (const x of tools) {
    for (const m of x.mats) m.emissive.setHex(0x000000);
  }
  state.sel = t;
  if (t) {
    for (const x of tools) {
      if (x.id === t.id) {
        for (const m of x.mats) m.emissive.setHex(0x6b5200);
      }
    }
  }
  updateTags();
}

function isLocalVideo(url) {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) || !/^https?:\/\//i.test(url);
}

function info(t) {
  const c = comps[t.comp];
  const p = PROC[t.proc];
  const lado = c.lado === 'atras' ? 'Compartimento trasero' : `Compartimento ${c.nombre} · lado ${c.lado}`;
  const localVid = isLocalVideo(t.video);
  $('info').innerHTML =
    `<div class="k">${esc(lado)}</div><h3>${esc(t.nombre)}</h3>` +
    (t.usos ? `<div class="usos">${esc(t.usos)}</div>` : '') +
    (t.descripcion ? `<p>${esc(t.descripcion)}</p>` : '<p class="pend">Ficha por validar con la compañía.</p>') +
    (localVid ? `<video class="ficha-vid" controls playsinline preload="metadata" src="${esc(t.video)}"></video>` : '') +
    '<div class="acc">' +
    (t.video && !localVid ? `<a class="video press" href="${esc(t.video)}" target="_blank" rel="noopener">Ver video</a>` : '') +
    (p ? `<a class="doc press" href="${esc(p.u)}" target="_blank" rel="noopener">${esc(p.t)}</a>` : '') +
    '<button class="cerrar press" id="iClose" aria-label="Cerrar ficha">Cerrar</button></div>';
  $('info').classList.add('on');
  $('iClose').onclick = () => {
    closeInfo();
    select(null);
  };
}

function closeInfo() {
  $('info').classList.remove('on');
}

// ---------- etiquetas sobre el modelo ----------
function buildTags() {
  const box = $('tags');
  const doors = Object.values(comps).map((c) => ({
    kind: 'door',
    id: c.id,
    label: c.nombre,
    p: c.ctr.clone().addScaledVector(c.dir, 0.12)
  }));
  const tl = tools.map((t) => ({ kind: 'tool', t, p: t.anchor }));
  tagEls = [...doors, ...tl].map((d) => {
    const el = document.createElement('button');
    el.className = 'tag' + (d.kind === 'door' ? ' door' : '');
    el.textContent = d.kind === 'door' ? d.label : d.t.nombre;
    el.onclick = (e) => {
      e.stopPropagation();
      if (d.kind === 'door') {
        if (state.open !== d.id) openComp(d.id);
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
      ((state.sel && state.sel.id === d.t.id) || (state.mode === 'mission' && selectedNames.has(d.t.nombre)));
    d.el.classList.toggle('sel', Boolean(isSel));
  }
}

function placeTags() {
  const w = visor.clientWidth;
  const h = visor.clientHeight;
  for (const d of tagEls) {
    let show;
    if (d.kind === 'door') {
      show = !state.open && !state.cam;
    } else {
      show = (state.mode === 'exp' || state.mode === 'mission') && state.open === d.t.comp && !state.cam && comps[d.t.comp].k < 0.2;
    }
    if (show) {
      v3.copy(d.p).project(camera);
      show = v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.02;
    }
    d.el.style.display = show ? '' : 'none';
    if (show) {
      d.el.style.transform = `translate(${((v3.x + 1) / 2) * w}px,${((1 - v3.y) / 2) * h}px) translate(-50%,${d.kind === 'door' ? '-50%' : '-100%'})`;
    }
  }
}

// ---------- barra de compartimentos ----------
function buildChips() {
  $('comps').innerHTML = Object.values(comps)
    .map((c) => `<button class="press" data-c="${esc(c.id)}">${esc(c.nombre)}</button>`)
    .join('');
  $('comps').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const id = b.dataset.c;
    state.open === id ? closeComp() : openComp(id);
  };
}

function ui() {
  for (const b of $('comps').children) b.classList.toggle('on', b.dataset.c === state.open);
  const c = state.open && comps[state.open];
  const n = c ? tools.filter((t) => t.comp === c.id).length : 0;
  $('lugar').style.display = state.mode === 'exp' ? '' : 'none';
  $('lugar').innerHTML = c
    ? esc(c.nombre === 'Trasera' ? 'Compartimento trasero' : 'Compartimento ' + c.nombre) +
      `<small>${n === 1 ? '1 herramienta' : n + ' herramientas'}</small>`
    : 'Carro Q8<small>Unidad portaescalas</small>';
  $('hint').style.opacity = state.open || state.mode !== 'exp' ? 0 : 1;
  $('btnMision').setAttribute('aria-pressed', state.mode === 'mission');
  $('btnMision').textContent = state.mode === 'mission' ? 'Salir de misión' : 'Modo Misión';
  $('btnTest').setAttribute('aria-pressed', state.mode === 'test');
  $('btnTest').textContent = state.mode === 'test' ? 'Salir del test' : 'Modo Test';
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
    const hit = ray.intersectObjects(blockers, false)[0];
    if (!hit) return;
    const t = toolOf.get(hit.object);
    const d = doorOf.get(hit.object);
    if (t) pickTool(t);
    else if (d && comps[d].k > 0.5) openComp(d);
  });
}

function pickTool(t) {
  if (state.open !== t.comp) {
    openComp(t.comp);
    return;
  }
  if (state.mode === 'test') {
    answer(t);
    return;
  }
  if (state.mode === 'mission') {
    missionCtrl.toggleTool(t);
    return;
  }
  select(t);
  info(t);
}

// ---------- modo test & modo misión ----------
function setMode(m) {
  state.mode = m;
  closeInfo();
  select(null);
  missionCtrl.cleanup();
  $('resultado').style.display = 'none';
  $('test').style.display = m === 'test' ? 'block' : 'none';
  if (state.open) closeComp();
  if (m === 'test') startTest();
  else state.test = null;
  if (m === 'mission') missionCtrl.openPicker();
  ui();
}

$('btnTest').onclick = () => {
  if (ready) setMode(state.mode === 'test' ? 'exp' : 'test');
};

$('btnMision').onclick = () => {
  if (ready) setMode(state.mode === 'mission' ? 'exp' : 'mission');
};

function startTest() {
  const pool = [...new Map(tools.filter((t) => !t.pendiente).map((t) => [t.nombre, t])).values()];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  state.test = { q: pool.slice(0, 10), i: 0, ok: 0, log: [], t0: performance.now(), busy: false };
  showQ();
}

function showQ() {
  const T = state.test;
  const t = T.q[T.i];
  $('tProg').textContent = `${T.i + 1}/${T.q.length}`;
  $('tOk').textContent = T.ok + (T.ok === 1 ? ' correcta' : ' correctas');
  $('tH').textContent = t.nombre;
  $('tBar').style.width = `${(T.i / T.q.length) * 100}%`;
  $('tFb').className = 'fb';
  $('tFb').textContent = 'Abre el compartimento y toca la herramienta.';
  T.t0 = performance.now();
  T.busy = false;
}

function answer(t) {
  const T = state.test;
  if (!T || T.busy) return;
  const q = T.q[T.i];
  const good = t.nombre === q.nombre;
  const s = (performance.now() - T.t0) / 1000;
  T.busy = true;
  T.log.push({ q, good, s });
  if (good) T.ok++;
  select(t);
  try {
    navigator.vibrate && navigator.vibrate(good ? 40 : [60, 40, 60]);
  } catch {}
  $('tFb').className = 'fb ' + (good ? 'ok' : 'no');
  $('tFb').textContent = good
    ? `¡Correcto! ${s.toFixed(1)} s`
    : `No. ${q.nombre} está en ${comps[q.comp].nombre === 'Trasera' ? 'el compartimento trasero' : comps[q.comp].nombre}`;
  setTimeout(() => {
    select(null);
    if (state.mode !== 'test') return;
    T.i++;
    if (state.open) closeComp();
    if (T.i >= T.q.length) finish();
    else showQ();
  }, 1500);
}

function finish() {
  const T = state.test;
  const avg = T.log.reduce((a, x) => a + x.s, 0) / T.log.length;
  $('tBar').style.width = '100%';
  let best = null;
  try {
    best = JSON.parse(storage.get('gearmap-q8-mejor') || 'null');
  } catch {}
  const rec = { ok: T.ok, n: T.q.length, avg };
  if (!best || rec.ok > best.ok || (rec.ok === best.ok && rec.avg < best.avg)) {
    storage.set('gearmap-q8-mejor', JSON.stringify(rec));
  }
  const miss = T.log.filter((x) => !x.good);
  $('rBox').innerHTML =
    `<div class="big">${T.ok}<small>/${T.q.length}</small></div><div class="s">correctas</div>` +
    `<div class="m">Promedio: ${avg.toFixed(1)} s por herramienta${best ? ` · Mejor anterior: ${best.ok}/${best.n}` : ''}</div>` +
    (miss.length
      ? `<ul>${miss.map((x) => `<li><b>${esc(x.q.nombre)}</b> · ${esc(comps[x.q.comp].nombre)}</li>`).join('')}</ul>`
      : '') +
    '<div class="acc"><button id="rExp" class="press">Salir</button><button class="pri press" id="rAgain">Repetir</button></div>';
  $('resultado').style.display = 'grid';
  $('rAgain').onclick = () => {
    $('resultado').style.display = 'none';
    startTest();
  };
  $('rExp').onclick = () => setMode('exp');
}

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
      c.pivot.scale.y = c.k;
    }
  }
  controls.update();
  renderer.render(scene, camera);
  placeTags();
}

// ---------- inicio ----------
show(location.hash.slice(1) || (storage.get(SAVED) ? 'octava' : 'inicio'));
if (!location.hash) history.replaceState(null, '', '#' + current);
