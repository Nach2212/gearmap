import { shuffle, vibrar, leerJSON } from './util.js';

const MEJOR = 'gearmap-q8-test-mejor';
const FALLAS = 'gearmap-q8-fallas';
const RONDAS = 10;
const SEGUNDOS = 60;

const JUEGOS = [
  { id: 'ubica', titulo: 'Ubícala', texto: 'Abre el compartimento y toca la herramienta.' },
  { id: 'reloj', titulo: 'Contrarreloj', texto: '60 segundos. ¿En qué puerta está?' },
  { id: 'nombre', titulo: '¿Cómo se llama?', texto: 'Mírala en el carro y elige su nombre.' }
];

export function createTestController(ctx) {
  const { $, esc, storage, getTools, compNombre, openComp, closeComp, mostrar, limpiar, modal, cerrarModal, layout, onExit, verEnCarro } = ctx;
  let T = null;

  const nombres = () => [...new Set(getTools().filter((t) => !t.pendiente).map((t) => t.nombre))];
  const lugares = (nombre) => [...new Set(getTools().filter((t) => t.nombre === nombre).map((t) => t.comp))];
  const fallas = () => leerJSON(storage, FALLAS, {});

  function anotar(nombre, bien) {
    const f = fallas();
    const n = Math.max(0, Math.min(5, (f[nombre] || 0) + (bien ? -1 : 1)));
    if (n) f[nombre] = n;
    else delete f[nombre];
    storage.set(FALLAS, JSON.stringify(f));
  }

  // las que más se fallan entran primero y el resto se completa al azar
  function elegir(cuantas) {
    const f = fallas();
    const todas = shuffle(nombres());
    const flojas = todas.filter((n) => f[n]).sort((a, b) => f[b] - f[a]).slice(0, 4);
    return shuffle([...flojas, ...todas.filter((n) => !flojas.includes(n))].slice(0, cuantas));
  }

  function openPicker() {
    parar();
    $('test').classList.remove('on');
    $('opciones').classList.remove('on');
    const mejor = leerJSON(storage, MEJOR, {});
    const flojas = nombres().filter((n) => fallas()[n]).length;
    modal(
      '<h3>Test</h3>' +
      '<div class="lista-op">' +
      JUEGOS.map((j) => {
        const m = mejor[j.id];
        return `<button type="button" class="mopt press" data-juego="${j.id}"><b>${esc(j.titulo)}</b><small>${esc(j.texto)}</small>` +
          (m ? `<span>Mejor: ${j.id === 'reloj' ? `${m.ok} en un minuto` : `${m.ok}/${m.n}`}</span>` : '') + '</button>';
      }).join('') +
      '</div>' +
      (flojas ? `<p class="m-nota">Las que has fallado (${flojas}) salen más seguido.</p>` : '') +
      '<button type="button" class="cerrar press" data-salir>Volver al carro</button>',
      (e) => {
        const b = e.target.closest('[data-juego]');
        if (b) empezar(b.dataset.juego);
        else if (e.target.closest('[data-salir]')) onExit();
      }
    );
  }

  function empezar(juego) {
    parar();
    cerrarModal();
    closeComp();
    T = {
      juego,
      q: juego === 'reloj' ? shuffle(nombres()) : elegir(RONDAS),
      i: 0,
      ok: 0,
      racha: 0,
      mejorRacha: 0,
      log: [],
      t0: 0,
      bloqueado: false,
      fin: performance.now() + SEGUNDOS * 1000,
      timer: null,
      espera: null
    };
    $('test').classList.add('on');
    if (juego === 'reloj') {
      T.timer = setInterval(() => {
        const queda = Math.max(0, (T.fin - performance.now()) / 1000);
        $('tProg').textContent = `${Math.ceil(queda)} s`;
        $('tBar').style.width = `${(queda / SEGUNDOS) * 100}%`;
        if (queda <= 0) terminar();
      }, 100);
    }
    pregunta();
  }

  function pregunta() {
    const nombre = T.q[T.i];
    T.bloqueado = false;
    T.t0 = performance.now();
    if (T.juego !== 'reloj') {
      $('tProg').textContent = `${T.i + 1} de ${T.q.length}`;
      $('tBar').style.width = `${(T.i / T.q.length) * 100}%`;
    }
    $('tOk').textContent = T.racha >= 2 ? `Racha de ${T.racha}` : `${T.ok} ${T.ok === 1 ? 'buena' : 'buenas'}`;
    $('tFb').className = 'fb';
    $('tFb').textContent = '';
    if (T.juego === 'nombre') {
      $('tQ').textContent = '¿Cómo se llama la que salió?';
      $('tH').textContent = '';
      const t = shuffle(getTools().filter((x) => x.nombre === nombre))[0];
      const vecinas = shuffle([...new Set(getTools().filter((x) => x.comp === t.comp && x.nombre !== nombre).map((x) => x.nombre))]);
      const otras = shuffle(nombres().filter((n) => n !== nombre && !vecinas.includes(n)));
      $('opciones').innerHTML = shuffle([nombre, ...[...vecinas, ...otras].slice(0, 3)])
        .map((n) => `<button type="button" class="press" data-n="${esc(n)}">${esc(n)}</button>`)
        .join('');
      $('opciones').classList.add('on');
      mostrar(t);
    } else {
      $('tQ').textContent = T.juego === 'reloj' ? '¿En qué puerta está?' : 'Encuéntrala en el carro';
      $('tH').textContent = nombre;
    }
    layout();
  }

  function responder(bien, dicho) {
    const nombre = T.q[T.i];
    T.bloqueado = true;
    T.log.push({ nombre, bien, s: (performance.now() - T.t0) / 1000 });
    anotar(nombre, bien);
    if (bien) {
      T.ok++;
      T.racha++;
      T.mejorRacha = Math.max(T.mejorRacha, T.racha);
    } else T.racha = 0;
    vibrar(bien ? 40 : [60, 40, 60]);
    $('tFb').className = 'fb ' + (bien ? 'ok' : 'no');
    const donde = lugares(nombre).map(compNombre).join(', ');
    if (T.juego === 'nombre') $('tFb').textContent = bien ? '¡Correcto!' : `Es ${nombre}`;
    else if (bien) $('tFb').textContent = T.juego === 'reloj' ? '¡Correcto!' : `¡Correcto! ${T.log.at(-1).s.toFixed(1)} s`;
    else $('tFb').textContent = `${dicho ? dicho + '. ' : ''}Está en ${donde}`;
    $('tOk').textContent = T.racha >= 2 ? `Racha de ${T.racha}` : `${T.ok} ${T.ok === 1 ? 'buena' : 'buenas'}`;
    layout();
  }

  function seguir(ms) {
    const yo = T;
    T.espera = setTimeout(() => {
      if (T !== yo) return;
      limpiar();
      T.i++;
      if (T.juego === 'reloj') {
        if (T.i >= T.q.length) T.q.push(...shuffle(nombres()));
        pregunta();
        return;
      }
      if (T.i >= T.q.length) return terminar();
      if (T.juego === 'ubica') closeComp();
      pregunta();
    }, ms);
  }

  function onTool(t) {
    if (!T || T.bloqueado || T.juego !== 'ubica') return;
    const bien = t.nombre === T.q[T.i];
    responder(bien, `Esa es ${t.nombre}`);
    if (bien) {
      mostrar(t);
      seguir(1500);
    } else {
      // al fallar se muestra dónde estaba, para aprenderla
      const buena = getTools().find((x) => x.nombre === T.q[T.i]);
      const yo = T;
      T.espera = setTimeout(() => {
        if (T !== yo) return;
        mostrar(buena);
        seguir(2600);
      }, 700);
    }
  }

  // devuelve true si el test se queda con el toque
  function onDoor(id) {
    if (!T) return true;
    if (T.bloqueado || T.juego === 'nombre') return true;
    if (T.juego === 'ubica') return false;
    const bien = lugares(T.q[T.i]).includes(id);
    responder(bien);
    seguir(bien ? 450 : 1500);
    return true;
  }

  $('opciones').onclick = (e) => {
    const b = e.target.closest('[data-n]');
    if (!b || !T || T.bloqueado) return;
    const bien = b.dataset.n === T.q[T.i];
    for (const x of $('opciones').children) {
      if (x.dataset.n === T.q[T.i]) x.classList.add('ok');
      else if (x === b) x.classList.add('no');
    }
    responder(bien);
    seguir(bien ? 1100 : 2200);
  };

  function parar() {
    if (T) {
      clearInterval(T.timer);
      clearTimeout(T.espera);
    }
    T = null;
  }

  function terminar() {
    const fin = T;
    parar();
    limpiar();
    closeComp();
    $('test').classList.remove('on');
    $('opciones').classList.remove('on');
    const n = fin.log.length;
    const mejor = leerJSON(storage, MEJOR, {});
    const antes = mejor[fin.juego];
    const record = !antes || fin.ok > antes.ok;
    if (record) {
      mejor[fin.juego] = { ok: fin.ok, n };
      storage.set(MEJOR, JSON.stringify(mejor));
    }
    const malas = [...new Set(fin.log.filter((x) => !x.bien).map((x) => x.nombre))];
    const linea = [];
    if (antes) linea.push(record ? '¡Nuevo récord!' : `Tu mejor: ${antes.ok}`);
    if (fin.mejorRacha >= 3) linea.push(`racha de ${fin.mejorRacha}`);
    modal(
      `<div class="big">${fin.ok}${fin.juego === 'reloj' ? '' : `<small>/${n}</small>`}</div>` +
      `<div class="s">${fin.juego === 'reloj' ? 'en un minuto' : fin.ok === n ? '¡Todas buenas!' : 'correctas'}</div>` +
      (linea.length ? `<div class="m">${linea.join(' · ')}</div>` : '') +
      (malas.length
        ? '<div class="repaso">Toca una para verla en el carro</div><ul>' +
          malas.map((x) => `<li><button type="button" class="press" data-ver="${esc(x)}"><b>${esc(x)}</b><span>${esc(lugares(x).map(compNombre).join(', '))}</span></button></li>`).join('') +
          '</ul>'
        : '') +
      '<div class="acc"><button class="press" data-otro>Otro test</button><button class="pri press" data-repetir>Repetir</button></div>' +
      '<button type="button" class="cerrar press" data-salir>Volver al carro</button>',
      (e) => {
        const ver = e.target.closest('[data-ver]');
        if (ver) verEnCarro(getTools().find((t) => t.nombre === ver.dataset.ver));
        else if (e.target.closest('[data-otro]')) openPicker();
        else if (e.target.closest('[data-repetir]')) empezar(fin.juego);
        else if (e.target.closest('[data-salir]')) onExit();
      }
    );
  }

  function cleanup() {
    parar();
    $('test').classList.remove('on');
    $('opciones').classList.remove('on');
  }

  return { openPicker, cleanup, onTool, onDoor };
}
