import { shuffle, vibrar, reloj, leerJSON } from './util.js';

const MEJOR = 'gearmap-q8-simulaciones';

export function createSimController(ctx) {
  const { $, esc, storage, getTools, compNombre, closeComp, marcar, modal, cerrarModal, layout, onExit, abrirGuia, mapa } = ctx;
  let catalogo = null;
  let S = null; // { sim, puestos, activo, t0, timer, seg, dec, buenasDec }

  async function cargar() {
    if (catalogo) return catalogo;
    const r = await fetch('simulaciones.json');
    if (!r.ok) throw new Error('simulaciones ' + r.status);
    catalogo = (await r.json()).simulaciones || [];
    return catalogo;
  }

  const fuente = (m) =>
    m.fuente
      ? `Basada en ${m.fuente} · por validar`
      : 'Ejemplo · por validar';

  const punto = (e) => `<i class="rol" style="background:${esc(e.color)}">${esc(e.num)}</i>`;

  async function openPicker() {
    parar();
    let sims;
    try {
      sims = await cargar();
    } catch (e) {
      console.error(e);
      modal('<h3>Simulación</h3><p class="m-nota">No se pudieron cargar. Revisa la conexión.</p><button type="button" class="cerrar press" data-salir>Volver al carro</button>', (ev) => ev.target.closest('[data-salir]') && onExit());
      return;
    }
    const mejor = leerJSON(storage, MEJOR, {});
    modal(
      '<h3>Simulación</h3><div class="lista-op">' +
      sims.map((m) => {
        const b = mejor[m.id];
        return `<button type="button" class="mopt press" data-id="${esc(m.id)}"><b>${esc(m.titulo)}</b><small>${esc(m.resumen)}</small>${b ? `<span>Mejor: ${b.ok}/${b.n} en ${reloj(b.s)}</span>` : ''}</button>`;
      }).join('') +
      '</div><button type="button" class="cerrar press" data-salir>Volver al carro</button>',
      (e) => {
        const b = e.target.closest('[data-id]');
        if (b) despacho(sims.find((m) => m.id === b.dataset.id));
        else if (e.target.closest('[data-salir]')) onExit();
      }
    );
  }

  function despacho(sim) {
    parar();
    closeComp();
    modal(
      '<div class="despacho">Despacho</div>' +
      `<h3>${esc(sim.titulo)}</h3><p class="caso">${esc(sim.despacho)}</p>` +
      `<p class="m-nota">${esc(fuente(sim))}</p>` +
      '<div class="acc"><button class="press" data-otra>Otra</button><button class="pri press" data-ir>Armar el equipo</button></div>',
      (e) => {
        if (e.target.closest('[data-ir]')) armar(sim);
        else if (e.target.closest('[data-otra]')) openPicker();
      }
    );
  }

  // ---------- 1: sacar el material del carro ----------
  function armar(sim) {
    cerrarModal();
    S = {
      sim,
      puestos: sim.equipo.map((e) => ({ ...e, tomo: null })),
      activo: 0,
      t0: performance.now(),
      seg: 0,
      dec: 0,
      buenasDec: [],
      timer: setInterval(() => {
        $('sTime').textContent = reloj((performance.now() - S.t0) / 1000);
      }, 500)
    };
    S.activo = S.puestos.findIndex((p) => p.vale);
    $('sTime').textContent = '0:00';
    $('simHud').classList.add('on');
    $('bandeja').classList.add('on');
    pintar();
  }

  function pintar() {
    const p = S.puestos[S.activo];
    $('sRol').innerHTML = punto(p) + `<span>${esc(p.quien)}</span>`;
    $('sPide').textContent = p.pide;
    const listo = S.puestos.every((x) => !x.vale || x.tomo);
    $('sLista').innerHTML = S.puestos
      .map((x, i) =>
        x.vale
          ? `<button type="button" class="puesto press${i === S.activo && !listo ? ' on' : ''}${x.tomo ? ' lleno' : ''}" data-i="${i}">${punto(x)}<span>${esc(x.tomo || '¿?')}</span></button>`
          : `<span class="puesto lleno fijo">${punto(x)}<span>${esc(x.lleva)}</span></span>`
      )
      .join('');
    $('btnSimListo').hidden = !listo;
    marcar(S.puestos.map((x) => x.tomo).filter(Boolean));
    const on = $('sLista').querySelector('.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    layout();
  }

  $('sLista').onclick = (e) => {
    const b = e.target.closest('[data-i]');
    if (!b || !S) return;
    S.activo = +b.dataset.i;
    S.puestos[S.activo].tomo = null;
    pintar();
  };

  function onTool(t) {
    if (!S || !S.timer) return;
    S.puestos[S.activo].tomo = t.nombre;
    vibrar(25);
    const falta = S.puestos.findIndex((p) => p.vale && !p.tomo);
    if (falta >= 0) S.activo = falta;
    pintar();
  }

  $('btnSimListo').onclick = () => S && S.puestos.every((p) => !p.vale || p.tomo) && revisar();

  const bien = (p) => p.vale.includes(p.tomo);

  function dondeEsta(nombre) {
    return [...new Set(getTools().filter((t) => t.nombre === nombre).map((t) => compNombre(t.comp)))].join(', ');
  }

  function revisar() {
    S.seg = (performance.now() - S.t0) / 1000;
    clearInterval(S.timer);
    S.timer = null;
    $('simHud').classList.remove('on');
    $('bandeja').classList.remove('on');
    marcar([]);
    closeComp();
    const todas = S.puestos.filter((p) => p.vale);
    const ok = todas.filter(bien).length;
    modal(
      `<h3>${ok === todas.length ? 'Equipo completo' : 'Revisión del equipo'}</h3>` +
      '<ul class="revision">' +
      S.puestos.map((p) => {
        if (!p.vale) return `<li class="ok">${punto(p)}<div><b>${esc(p.lleva)}</b><small>${esc(p.porque)}</small></div></li>`;
        const b = bien(p);
        const iba = p.vale[0];
        return `<li class="${b ? 'ok' : 'no'}">${punto(p)}<div><b>${esc(p.tomo)}</b>` +
          (b ? '' : `<em>Iba ${esc(iba)} · ${esc(dondeEsta(iba))}</em>`) +
          `<small>${esc(p.porque)}</small></div></li>`;
      }).join('') +
      '</ul>' +
      '<div class="acc"><button class="pri press" data-seguir>Entrar</button></div>',
      (e) => e.target.closest('[data-seguir]') && decidir()
    );
  }

  // ---------- 2: decisiones ----------
  function decidir() {
    const { sim, dec } = S;
    if (dec >= sim.decisiones.length) return resultado();
    const d = sim.decisiones[dec];
    const yo = S;
    modal(
      `<div class="paso">Decisión ${dec + 1} de ${sim.decisiones.length}</div>` +
      '<div class="mapa" id="sMapa"></div>' +
      `<h4>${esc(d.pregunta)}</h4>` +
      '<div class="lista-op alternativas">' +
      shuffle(d.opciones).map((o) => `<button type="button" class="mopt press" data-o="${esc(o)}">${esc(o)}</button>`).join('') +
      '</div><div id="sPorque" hidden></div>',
      (e) => {
        if (e.target.closest('[data-seguir]')) {
          S.dec++;
          decidir();
          return;
        }
        const b = e.target.closest('[data-o]');
        if (!b || S.buenasDec[dec] !== undefined) return;
        const ok = b.dataset.o === d.opciones[0];
        S.buenasDec[dec] = ok;
        vibrar(ok ? 40 : [60, 40, 60]);
        for (const x of e.currentTarget.querySelectorAll('[data-o]')) {
          x.classList.add(x.dataset.o === d.opciones[0] ? 'ok' : x === b ? 'no' : 'gris');
        }
        const pq = $('sPorque');
        pq.hidden = false;
        pq.innerHTML = `<p class="${ok ? 'ok' : 'no'}"><b>${ok ? 'Bien.' : 'No.'}</b> ${esc(d.porque)}</p>` +
          `<div class="acc"><button class="pri press" data-seguir>${dec + 1 < sim.decisiones.length ? 'Seguir' : 'Ver resultado'}</button></div>`;
        pq.scrollIntoView({ block: 'end' });
      }
    );
    mapa(sim.guia, d.paso)
      .then((svg) => {
        if (S === yo && S.dec === dec && $('sMapa')) $('sMapa').innerHTML = svg;
      })
      .catch(console.error);
  }

  // ---------- 3: resultado ----------
  function resultado() {
    const { sim } = S;
    const puestos = S.puestos.filter((p) => p.vale);
    const okEq = puestos.filter(bien).length;
    const okDec = S.buenasDec.filter(Boolean).length;
    const ok = okEq + okDec;
    const n = puestos.length + sim.decisiones.length;
    const mejor = leerJSON(storage, MEJOR, {});
    const antes = mejor[sim.id];
    if (!antes || ok > antes.ok || (ok === antes.ok && S.seg < antes.s)) {
      mejor[sim.id] = { ok, n, s: S.seg };
      storage.set(MEJOR, JSON.stringify(mejor));
    }
    modal(
      `<div class="big">${ok}<small>/${n}</small></div><div class="s">${esc(sim.titulo)}</div>` +
      '<div class="resumen">' +
      `<div><b>${okEq}/${puestos.length}</b><span>Equipo</span></div>` +
      `<div><b>${okDec}/${sim.decisiones.length}</b><span>Decisiones</span></div>` +
      `<div><b>${reloj(S.seg)}</b><span>En armarse</span></div></div>` +
      (antes ? `<div class="m">Tu mejor: ${antes.ok}/${antes.n} en ${reloj(antes.s)}</div>` : '') +
      `<button type="button" class="guia press" data-guia>Ver la guía paso a paso</button>` +
      `<p class="m-nota">${esc(fuente(sim))}${sim.nota ? `. ${esc(sim.nota)}` : ''}</p>` +
      '<div class="acc"><button class="press" data-otra>Otra</button><button class="pri press" data-repetir>Repetir</button></div>' +
      '<button type="button" class="cerrar press" data-salir>Volver al carro</button>',
      (e) => {
        if (e.target.closest('[data-guia]')) abrirGuia(sim.guia);
        else if (e.target.closest('[data-otra]')) openPicker();
        else if (e.target.closest('[data-repetir]')) despacho(sim);
        else if (e.target.closest('[data-salir]')) onExit();
      }
    );
  }

  function parar() {
    if (S) clearInterval(S.timer);
    S = null;
    $('simHud').classList.remove('on');
    $('bandeja').classList.remove('on');
    marcar([]);
  }

  return { openPicker, cleanup: parar, onTool, onDoor: () => false };
}
