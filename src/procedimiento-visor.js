import { renderSimbolosDefs, renderElemento, resolveSymbolId } from './simbolos.js';

let indexCache = null;
const procCache = new Map();

export async function loadProcIndex() {
  if (indexCache) return indexCache;
  const r = await fetch('procedimientos/index.json');
  if (!r.ok) throw new Error('procedimientos index ' + r.status);
  const data = await r.json();
  indexCache = data.procedimientos || [];
  return indexCache;
}

async function loadProcById(id) {
  if (procCache.has(id)) return procCache.get(id);
  const r = await fetch(`procedimientos/${encodeURIComponent(id)}.json`);
  if (!r.ok) throw new Error(`procedimiento ${id} ${r.status}`);
  const data = await r.json();
  procCache.set(id, data);
  return data;
}

function findPdfForProc(index, procId) {
  for (const item of index) {
    if (item.guia === procId) return item.pdf || null;
    if (Array.isArray(item.guias) && item.guias.some((g) => g.id === procId)) {
      return item.pdf || null;
    }
  }
  return null;
}

export function createProcViewer({ $, esc, reduce, onBack }) {
  let active = null; // { proc, stepIdx, hand: 'der' | 'izq', animId, pdfUrl, actorSel }
  let openSeq = 0;
  let isLoading = false;

  function ptsToStr(pts) {
    return pts.map((p) => `${p[0]},${p[1]}`).join(' ');
  }

  function polyLength(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    return total;
  }

  function samplePolyline(pts, t) {
    if (!pts || pts.length === 0) return [0, 0];
    if (pts.length === 1 || t <= 0) return pts[0];
    if (t >= 1) return pts[pts.length - 1];
    let total = 0;
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(len);
      total += len;
    }
    if (total === 0) return pts[0];
    let target = total * t;
    for (let i = 0; i < segs.length; i++) {
      if (target <= segs[i] || i === segs.length - 1) {
        const u = segs[i] > 0 ? target / segs[i] : 1;
        return [
          pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u,
          pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u
        ];
      }
      target -= segs[i];
    }
    return pts[pts.length - 1];
  }

  function partialPolyline(pts, t) {
    if (!pts || pts.length === 0) return [];
    if (pts.length === 1 || t <= 0) return [pts[0]];
    if (t >= 1) return pts;
    const pos = samplePolyline(pts, t);
    const out = [pts[0]];
    let total = 0;
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(l);
      total += l;
    }
    if (total === 0) return [pts[0]];
    let target = total * t;
    for (let i = 0; i < segs.length; i++) {
      if (target >= segs[i]) {
        out.push(pts[i + 1]);
        target -= segs[i];
      } else {
        out.push(pos);
        break;
      }
    }
    return out;
  }

  function hasLeftVariant(proc) {
    return (proc.pasos || []).some((p) => Boolean(p.rutasIzq || p.rutaIzq));
  }

  function routeForActor(step, actorId, hand, fallbackPt) {
    const map = hand === 'izq' && step.rutasIzq ? step.rutasIzq : step.rutas;
    if (map && Array.isArray(map[actorId]) && map[actorId].length) {
      return map[actorId];
    }
    if (actorId === 'b1' && (step.rutaIzq || step.ruta)) {
      const r = hand === 'izq' && step.rutaIzq ? step.rutaIzq : step.ruta;
      if (Array.isArray(r) && r.length) return r;
    }
    return fallbackPt ? [fallbackPt] : [];
  }

  function getActors(proc) {
    if (Array.isArray(proc.actores) && proc.actores.length) return proc.actores;
    return [{ id: 'b1', numero: '1', nombre: 'Bombero 1', color: '#b30d0a' }];
  }

  function stepCambios(step) {
    if (Array.isArray(step?.cambios)) {
      return [...step.cambios].sort((a, b) => (a.en ?? 0.75) - (b.en ?? 0.75));
    }
    return step?.cambio ? [step.cambio] : [];
  }

  function resolveElementStates(plano, pasos, stepIdx, uptoProgress = 1) {
    const states = {};
    const defs = plano.elementos || {};
    for (const [id, def] of Object.entries(defs)) {
      states[id] = def.inicial ?? 'activo';
    }
    for (let i = 0; i <= stepIdx; i++) {
      const overrides = pasos[i]?.elementos;
      if (overrides) {
        for (const [id, st] of Object.entries(overrides)) states[id] = st;
      }
      for (const c of stepCambios(pasos[i])) {
        if (i < stepIdx || (c.en ?? 0.75) <= uptoProgress) {
          for (const [id, st] of Object.entries(c.elementos || {})) states[id] = st;
        }
      }
    }
    return states;
  }

  function renderElementosMap(plano, states) {
    return Object.entries(plano.elementos || {})
      .map(([id, def]) => renderElemento(id, def, states[id]))
      .join('');
  }

  function renderFondo(fondo) {
    if (!Array.isArray(fondo)) return '';
    return fondo.map((item) => {
      if (Array.isArray(item)) {
        const [x, y, w, h] = item;
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(255,255,255,0.03)"/>`;
      }
      const x = item.x ?? 0;
      const y = item.y ?? 0;
      const w = item.w ?? item.width ?? 0;
      const h = item.h ?? item.height ?? 0;
      const fill = item.fill || 'rgba(255,255,255,0.03)';
      const rx = item.rx ? ` rx="${item.rx}"` : '';
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx} fill="${esc(fill)}"/>`;
    }).join('');
  }

  function renderResaltar(plano, resaltar) {
    if (!resaltar) return '';
    const ids = Array.isArray(resaltar) ? resaltar : [resaltar];
    const zonas = plano.zonas || {};
    const elems = plano.elementos || {};
    return ids.map((id) => {
      const z = zonas[id];
      if (z) {
        if (z.points) {
          return `<polygon points="${esc(z.points)}" fill="rgba(245,195,59,0.12)" stroke="#f5c33b" stroke-width="2" stroke-dasharray="5 3"/>`;
        }
        if (z.r != null) {
          return `<circle cx="${z.cx ?? z.x}" cy="${z.cy ?? z.y}" r="${z.r}" fill="rgba(245,195,59,0.12)" stroke="#f5c33b" stroke-width="2" stroke-dasharray="5 3"/>`;
        }
        return `<rect x="${z.x}" y="${z.y}" width="${z.w ?? z.width}" height="${z.h ?? z.height}" rx="${z.rx ?? 3}" fill="rgba(245,195,59,0.12)" stroke="#f5c33b" stroke-width="2" stroke-dasharray="5 3"/>`;
      }
      const el = elems[id];
      if (el && el.x != null && el.y != null) {
        const r = el.radio ?? 20;
        return `<circle cx="${el.x}" cy="${el.y}" r="${r}" fill="rgba(245,195,59,0.14)" stroke="#f5c33b" stroke-width="2" stroke-dasharray="5 3"/>`;
      }
      return '';
    }).join('');
  }

  function stopAnim() {
    if (active && active.animId) {
      cancelAnimationFrame(active.animId);
      active.animId = null;
    }
  }

  function renderEquipoPanel() {
    const eqEl = $('pvEquipo');
    if (!eqEl || !active) return;
    const actors = getActors(active.proc);
    if (!actors.some((a) => a.equipo)) {
      eqEl.hidden = true;
      eqEl.textContent = '';
      return;
    }
    const sel = active.actorSel ? actors.find((a) => a.id === active.actorSel) : null;
    if (!sel || !sel.equipo) {
      eqEl.innerHTML = '<span style="opacity:.75">Toca un integrante para ver su equipo</span>';
      eqEl.hidden = false;
      return;
    }
    const items = Array.isArray(sel.equipo) ? sel.equipo.join(' · ') : String(sel.equipo);
    eqEl.innerHTML = `<span><b>${esc(sel.titulo || sel.nombre)}:</b> ${esc(items)}</span>`;
    eqEl.hidden = false;
  }

  function renderActoresLegend(actors) {
    const box = $('pvActores');
    if (!box) return;
    if (!actors.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const anyEq = actors.some((a) => a.equipo);
    box.hidden = false;
    box.innerHTML = actors.map((a) => {
      const badge = `<span class="pv-dot" style="background:${esc(a.color || '#b30d0a')}">${esc(a.numero || '')}</span>`;
      if (anyEq && a.equipo) {
        const pressed = active && active.actorSel === a.id ? 'true' : 'false';
        return `<button type="button" class="pv-act-btn" data-actor="${esc(a.id)}" aria-pressed="${pressed}">${badge}<span>${esc(a.nombre)}</span></button>`;
      }
      return `<span class="pv-act-item">${badge}<span>${esc(a.nombre)}</span></span>`;
    }).join('');
    renderEquipoPanel();
  }

  function renderPlan() {
    if (!active) return;
    const { proc, stepIdx, hand, altOn } = active;
    const { plano, pasos } = proc;
    const step = pasos[stepIdx];
    const actors = getActors(proc);

    const fondoSvg = renderFondo(plano.fondo);

    const labels = (plano.etiquetas || [])
      .map((l) => `<text x="${l.x}" y="${l.y}" text-anchor="${esc(l.anchor || 'middle')}" fill="${esc(l.color || 'rgba(255,255,255,0.78)')}" font-size="${l.size || 13.5}" font-weight="600" font-family="Fira Sans, sans-serif">${esc(l.texto)}</text>`)
      .join('');

    const walls = (plano.muros || [])
      .map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#cfd3d8" stroke-width="3" stroke-linecap="square"/>`)
      .join('');

    const useAlt = Boolean(altOn && step.alternativa);
    const cambios = useAlt ? [] : stepCambios(step);
    const hasCambio = cambios.length > 0;
    const statesStart = resolveElementStates(plano, pasos, stepIdx, useAlt ? 0 : (!hasCambio || reduce ? 1 : 0));
    if (useAlt && step.alternativa.elementos) {
      for (const [id, st] of Object.entries(step.alternativa.elementos)) {
        statesStart[id] = st;
      }
    }
    const elemsSvg = `<g id="procElems">${renderElementosMap(plano, statesStart)}</g>`;

    const resaltarSvg = renderResaltar(plano, step.resaltar);

    const ent = plano.entrada
      ? `<text x="${plano.entrada.x}" y="${plano.entrada.y + 12}" text-anchor="middle" fill="#f5c33b" font-size="11" font-weight="700" letter-spacing="1">${esc(plano.entrada.texto || 'ENTRADA')}</text>`
      : '';

    const actorTracks = actors.map((actor) => {
      const prevPts = [];
      let lastPt = null;
      for (let i = 0; i < stepIdx; i++) {
        const r = routeForActor(pasos[i], actor.id, hand, lastPt);
        for (const p of r) {
          const prev = prevPts[prevPts.length - 1];
          if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) prevPts.push(p);
          lastPt = p;
        }
      }
      const curRoute = routeForActor(step, actor.id, hand, lastPt);
      const visible = curRoute.length > 0 || lastPt !== null;
      const startPt = curRoute[0] || lastPt || [0, 0];
      return { actor, prevPts, curRoute, startPt, visible };
    });

    const visibleTracks = actorTracks.filter((t) => t.visible);

    const prevPathsSvg = visibleTracks.map(({ actor, prevPts }) => {
      if (prevPts.length < 2) return '';
      const isPrimary = actor.id === actors[0].id;
      return `<polyline points="${ptsToStr(prevPts)}" fill="none" stroke="${esc(isPrimary ? 'rgba(245,195,59,0.42)' : 'rgba(255,255,255,0.22)')}" stroke-width="${isPrimary ? 2.5 : 2}" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');

    const curPathsSvg = visibleTracks.map(({ actor, startPt }) => {
      const isPrimary = actor.id === actors[0].id;
      return `<polyline id="procPath-${esc(actor.id)}" points="${ptsToStr([startPt])}" fill="none" stroke="${esc(isPrimary ? '#f5c33b' : (actor.color || '#c4881b'))}" stroke-width="${isPrimary ? 3 : 2.2}" stroke-linecap="round" stroke-linejoin="round" opacity="${isPrimary ? 1 : 0.72}"/>`;
    }).join('');

    const dotsSvg = visibleTracks.map(({ actor, startPt }) => {
      const color = actor.color || '#b30d0a';
      const label = actor.numero ? `<text y="0.5" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="8.5" font-weight="700" font-family="Fira Sans, sans-serif">${esc(actor.numero)}</text>` : '';
      const hit = actor.equipo ? `<circle r="22" fill="transparent" style="cursor:pointer" data-actor="${esc(actor.id)}"/>` : '';
      const attrs = `id="procDot-${esc(actor.id)}" transform="translate(${startPt[0]},${startPt[1]})"${actor.equipo ? ` data-actor="${esc(actor.id)}" style="cursor:pointer"` : ''}`;
      if (actor.simbolo) {
        const symId = resolveSymbolId(actor.simbolo) || `sym-${actor.simbolo}`;
        return `<g ${attrs} style="color:${esc(color)}">` +
          `<use href="#${esc(symId)}"${actor.rot ? ` transform="rotate(${actor.rot})"` : ''}/>` +
          (actor.numero ? `<text y="0.5" text-anchor="middle" dominant-baseline="central" fill="#ffffff" stroke="rgba(0,0,0,0.65)" stroke-width="2" paint-order="stroke" font-size="8.5" font-weight="700" font-family="Fira Sans, sans-serif">${esc(actor.numero)}</text>` : '') +
          hit +
          `</g>`;
      }
      return `<g ${attrs}>` +
        `<circle r="11" fill="${esc(color)}" opacity="0.28"/>` +
        `<circle r="7.5" fill="${esc(color)}" stroke="#ffffff" stroke-width="1.8"/>` +
        label +
        hit +
        `</g>`;
    }).join('');

    $('procPlano').innerHTML =
      `<svg viewBox="${esc(plano.viewBox)}" role="img" aria-label="${esc(proc.titulo)}">` +
      renderSimbolosDefs() +
      fondoSvg +
      resaltarSvg +
      labels +
      elemsSvg +
      walls +
      ent +
      prevPathsSvg +
      curPathsSvg +
      dotsSvg +
      `</svg>`;

    renderActoresLegend(actors);
    stopAnim();

    const animated = visibleTracks.map((t) => ({
      ...t,
      len: polyLength(t.curRoute),
      pathEl: $(`procPath-${t.actor.id}`),
      dotEl: $(`procDot-${t.actor.id}`)
    }));

    const maxLen = animated.reduce((m, t) => Math.max(m, t.len), 0);

    if (reduce || (maxLen === 0 && !hasCambio)) {
      for (const t of animated) {
        if (!t.curRoute.length) continue;
        const end = t.curRoute[t.curRoute.length - 1];
        if (t.pathEl) t.pathEl.setAttribute('points', ptsToStr(t.curRoute));
        if (t.dotEl) t.dotEl.setAttribute('transform', `translate(${end[0]},${end[1]})`);
      }
      return;
    }

    let nextCambioIdx = 0;
    const t0 = performance.now();
    const minDur = cambios.length > 1 ? 3400 : (hasCambio ? 2200 : 550);
    const dur = Math.min(4800, Math.max(minDur, maxLen * 3.4));
    function frame(now) {
      if (!active) return;
      const raw = Math.min(1, (now - t0) / dur);
      for (const t of animated) {
        if (!t.curRoute.length) continue;
        const win = step.ventanas?.[t.actor.id];
        const localRaw = win
          ? Math.max(0, Math.min(1, (raw - win[0]) / Math.max(0.001, win[1] - win[0])))
          : raw;
        const actorEase = localRaw < 0.5 ? 2 * localRaw * localRaw : 1 - Math.pow(-2 * localRaw + 2, 2) / 2;
        const pos = samplePolyline(t.curRoute, actorEase);
        const partial = partialPolyline(t.curRoute, actorEase);
        if (t.pathEl) t.pathEl.setAttribute('points', ptsToStr(partial));
        if (t.dotEl) t.dotEl.setAttribute('transform', `translate(${pos[0].toFixed(1)},${pos[1].toFixed(1)})`);
      }
      if (nextCambioIdx < cambios.length && raw >= (cambios[nextCambioIdx].en ?? 0.75)) {
        while (nextCambioIdx < cambios.length && raw >= (cambios[nextCambioIdx].en ?? 0.75)) {
          nextCambioIdx++;
        }
        const elGroup = $('procElems');
        if (elGroup) elGroup.innerHTML = renderElementosMap(plano, resolveElementStates(plano, pasos, stepIdx, raw));
      }
      if (raw < 1) active.animId = requestAnimationFrame(frame);
      else active.animId = null;
    }
    active.animId = requestAnimationFrame(frame);
  }

  function renderStep() {
    if (!active) return;
    const { proc, stepIdx, hand, pdfUrl, altOn } = active;
    const step = proc.pasos[stepIdx];
    const total = proc.pasos.length;
    const useAlt = Boolean(altOn && step.alternativa);

    $('pvTit').textContent = proc.titulo;

    const fuenteEl = $('pvFuente');
    if (fuenteEl) {
      if (proc.fuente) {
        fuenteEl.textContent = proc.estado === 'por-validar'
          ? `Basado en ${proc.fuente} · por validar`
          : `Basado en ${proc.fuente}`;
      } else {
        fuenteEl.textContent = proc.estado === 'por-validar' ? 'Por validar' : '';
      }
    }

    const videoEl = $('pvVideo');
    if (videoEl) {
      if (proc.video) {
        videoEl.hidden = false;
      } else {
        videoEl.hidden = true;
        videoEl.innerHTML = '';
      }
    }

    const handsGroup = $('pvHands');
    const showHands = hasLeftVariant(proc);
    if (handsGroup) handsGroup.style.display = showHands ? 'flex' : 'none';
    $('pvHandDer').setAttribute('aria-pressed', String(hand === 'der'));
    $('pvHandIzq').setAttribute('aria-pressed', String(hand === 'izq'));

    const altBtn = $('pvAlt');
    if (altBtn) {
      if (step.alternativa) {
        altBtn.hidden = false;
        altBtn.textContent = useAlt
          ? (step.alternativa.botonVolver || 'Ver procedimiento correcto')
          : step.alternativa.boton;
        altBtn.setAttribute('aria-pressed', String(useAlt));
      } else {
        altBtn.hidden = true;
        altBtn.textContent = '';
      }
    }

    $('pvBar').style.width = `${((stepIdx + 1) / total) * 100}%`;
    $('pvNum').textContent = `Paso ${stepIdx + 1}/${total}`;
    const tecEl = $('pvTec');
    if (tecEl) {
      tecEl.textContent = step.tecnica || '';
      tecEl.style.display = step.tecnica ? '' : 'none';
    }
    $('pvPasoTit').textContent = useAlt ? (step.alternativa.titulo || step.titulo) : step.titulo;
    $('pvTxt').textContent = useAlt ? step.alternativa.texto : step.texto;
    $('pvPrev').disabled = stepIdx === 0;
    $('pvNext').textContent = stepIdx === total - 1 ? 'Reiniciar' : 'Siguiente';

    const pdfEl = $('pvPdf');
    if (pdfEl) {
      if (pdfUrl) {
        pdfEl.href = pdfUrl;
        pdfEl.style.display = '';
      } else {
        pdfEl.style.display = 'none';
      }
    }

    renderPlan();
  }

  function selectActor(actorId) {
    if (!active) return;
    active.actorSel = active.actorSel === actorId ? null : actorId;
    renderActoresLegend(getActors(active.proc));
  }

  $('procPlano').addEventListener('click', (e) => {
    const target = e.target.closest('[data-actor]');
    if (!target) return;
    selectActor(target.getAttribute('data-actor'));
  });

  const actoresBox = $('pvActores');
  if (actoresBox) {
    actoresBox.addEventListener('click', (e) => {
      const target = e.target.closest('[data-actor]');
      if (!target) return;
      selectActor(target.getAttribute('data-actor'));
    });
  }

  const altBtnEl = $('pvAlt');
  if (altBtnEl) {
    altBtnEl.onclick = () => {
      if (!active || !active.proc.pasos[active.stepIdx]?.alternativa) return;
      active.altOn = !active.altOn;
      renderStep();
    };
  }

  $('pvPrev').onclick = () => {
    if (!active || active.stepIdx === 0) return;
    active.stepIdx--;
    active.altOn = false;
    renderStep();
  };

  const repeatBtn = $('pvRepeat');
  if (repeatBtn) {
    repeatBtn.onclick = () => {
      if (!active) return;
      renderPlan();
    };
  }

  $('pvNext').onclick = () => {
    if (!active) return;
    const total = active.proc.pasos.length;
    active.stepIdx = active.stepIdx >= total - 1 ? 0 : active.stepIdx + 1;
    active.altOn = false;
    renderStep();
  };

  $('pvHandDer').onclick = () => {
    if (!active || active.hand === 'der') return;
    active.hand = 'der';
    active.stepIdx = 0;
    active.altOn = false;
    renderStep();
  };

  $('pvHandIzq').onclick = () => {
    if (!active || active.hand === 'izq') return;
    active.hand = 'izq';
    active.stepIdx = 0;
    active.altOn = false;
    renderStep();
  };

  $('pvAtras').onclick = () => {
    stopAnim();
    onBack();
  };

  async function open(procId) {
    const seq = ++openSeq;
    isLoading = true;
    try {
      const [index, proc] = await Promise.all([loadProcIndex(), loadProcById(procId)]);
      if (seq !== openSeq) return;
      active = {
        proc,
        stepIdx: 0,
        hand: 'der',
        animId: null,
        pdfUrl: findPdfForProc(index, proc.id),
        actorSel: null,
        altOn: false
      };
      renderStep();
    } finally {
      if (seq === openSeq) isLoading = false;
    }
  }

  async function ensureOpen(fallbackId = 'busqueda-primaria') {
    if (isLoading) return;
    if (active) {
      renderPlan();
      return;
    }
    await open(fallbackId);
  }

  // plano quieto del comienzo de un paso, para las simulaciones
  async function mapa(procId, stepIdx) {
    const proc = await loadProcById(procId);
    const { plano, pasos } = proc;
    const estados = resolveElementStates(plano, pasos, stepIdx, 0);
    const muros = (plano.muros || [])
      .map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#cfd3d8" stroke-width="3" stroke-linecap="square"/>`)
      .join('');
    const gente = getActors(proc)
      .map((a) => {
        let pt = null;
        for (let i = 0; i <= stepIdx; i++) {
          const ruta = routeForActor(pasos[i], a.id, 'der', pt);
          if (ruta.length) pt = i < stepIdx ? ruta[ruta.length - 1] : ruta[0];
        }
        if (!pt || a.simbolo) return '';
        return `<g transform="translate(${pt[0]},${pt[1]})"><circle r="8.5" fill="${esc(a.color || '#b30d0a')}" stroke="#fff" stroke-width="1.8"/><text y="0.5" text-anchor="middle" dominant-baseline="central" fill="#fff" font-size="9.5" font-weight="700">${esc(a.numero || '')}</text></g>`;
      })
      .join('');
    return `<svg viewBox="${esc(plano.viewBox)}" aria-hidden="true">${renderSimbolosDefs()}${renderFondo(plano.fondo)}${renderElementosMap(plano, estados)}${muros}${gente}</svg>`;
  }

  return { open, ensureOpen, stopAnim, mapa };
}
