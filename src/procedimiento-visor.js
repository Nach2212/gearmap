export function createProcViewer({ $, esc, reduce, procLinks, onBack }) {
  let catalog = null;
  let active = null; // { proc, stepIdx, hand: 'der' | 'izq', animId }

  async function loadCatalog() {
    if (catalog) return catalog;
    const r = await fetch('procedimientos-interactivos.json');
    if (!r.ok) throw new Error('procedimientos ' + r.status);
    const data = await r.json();
    catalog = data.procedimientos || [];
    return catalog;
  }

  function ptsToStr(pts) {
    return pts.map((p) => `${p[0]},${p[1]}`).join(' ');
  }

  function routeForStep(step, hand) {
    return hand === 'izq' && step.rutaIzq ? step.rutaIzq : step.ruta;
  }

  function samplePolyline(pts, t) {
    if (pts.length === 0) return [0, 0];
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

  function stopAnim() {
    if (active && active.animId) {
      cancelAnimationFrame(active.animId);
      active.animId = null;
    }
  }

  function renderPlan() {
    if (!active) return;
    const { proc, stepIdx, hand } = active;
    const { plano, pasos } = proc;

    const walls = plano.muros
      .map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#cfd3d8" stroke-width="3" stroke-linecap="square"/>`)
      .join('');

    const labels = plano.etiquetas
      .map((l) => `<text x="${l.x}" y="${l.y}" text-anchor="middle" fill="rgba(255,255,255,0.46)" font-size="11" font-weight="600" font-family="Fira Sans, sans-serif">${esc(l.texto)}</text>`)
      .join('');

    const prevPts = [];
    for (let i = 0; i < stepIdx; i++) {
      const r = routeForStep(pasos[i], hand);
      for (const p of r) {
        const last = prevPts[prevPts.length - 1];
        if (!last || last[0] !== p[0] || last[1] !== p[1]) prevPts.push(p);
      }
    }

    const curRoute = routeForStep(pasos[stepIdx], hand);
    const startPt = curRoute[0];
    const ent = plano.entrada;

    $('procPlano').innerHTML =
      `<svg viewBox="${esc(plano.viewBox)}" role="img" aria-label="${esc(proc.titulo)}">` +
      `<rect x="24" y="24" width="292" height="202" fill="rgba(255,255,255,0.03)"/>` +
      labels +
      walls +
      `<text x="${ent.x}" y="${ent.y + 12}" text-anchor="middle" fill="#f5c33b" font-size="9.5" font-weight="700" letter-spacing="1">ENTRADA</text>` +
      (prevPts.length > 1
        ? `<polyline points="${ptsToStr(prevPts)}" fill="none" stroke="rgba(245,195,59,0.42)" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round" stroke-linejoin="round"/>`
        : '') +
      `<polyline id="procCurPath" points="${ptsToStr([startPt])}" fill="none" stroke="#f5c33b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<g id="procDot" transform="translate(${startPt[0]},${startPt[1]})">` +
      `<circle r="11" fill="rgba(179,13,10,0.28)"/>` +
      `<circle r="6.5" fill="#b30d0a" stroke="#ffffff" stroke-width="2"/>` +
      `</g>` +
      `</svg>`;

    const pathEl = $('procCurPath');
    const dotEl = $('procDot');
    stopAnim();

    if (reduce) {
      const end = curRoute[curRoute.length - 1];
      pathEl.setAttribute('points', ptsToStr(curRoute));
      dotEl.setAttribute('transform', `translate(${end[0]},${end[1]})`);
      return;
    }

    const t0 = performance.now();
    const dur = Math.min(1100, Math.max(450, curRoute.length * 140));
    function frame(now) {
      if (!active) return;
      const raw = Math.min(1, (now - t0) / dur);
      const ease = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const pos = samplePolyline(curRoute, ease);
      // Build partial polyline up to ease
      const partial = [curRoute[0]];
      if (curRoute.length > 1) {
        let total = 0;
        const segs = [];
        for (let i = 1; i < curRoute.length; i++) {
          const l = Math.hypot(curRoute[i][0] - curRoute[i - 1][0], curRoute[i][1] - curRoute[i - 1][1]);
          segs.push(l);
          total += l;
        }
        let target = total * ease;
        for (let i = 0; i < segs.length; i++) {
          if (target >= segs[i]) {
            partial.push(curRoute[i + 1]);
            target -= segs[i];
          } else {
            partial.push(pos);
            break;
          }
        }
      }
      pathEl.setAttribute('points', ptsToStr(partial));
      dotEl.setAttribute('transform', `translate(${pos[0].toFixed(1)},${pos[1].toFixed(1)})`);
      if (raw < 1) active.animId = requestAnimationFrame(frame);
      else active.animId = null;
    }
    active.animId = requestAnimationFrame(frame);
  }

  function renderStep() {
    if (!active) return;
    const { proc, stepIdx, hand } = active;
    const step = proc.pasos[stepIdx];
    const total = proc.pasos.length;
    $('pvTit').textContent = proc.titulo;
    $('pvHandDer').setAttribute('aria-pressed', hand === 'der');
    $('pvHandIzq').setAttribute('aria-pressed', hand === 'izq');
    $('pvBar').style.width = `${((stepIdx + 1) / total) * 100}%`;
    $('pvNum').textContent = `Paso ${stepIdx + 1}/${total}`;
    $('pvTec').textContent = step.tecnica;
    $('pvPasoTit').textContent = step.titulo;
    $('pvTxt').textContent = step.texto;
    $('pvPrev').disabled = stepIdx === 0;
    $('pvNext').textContent = stepIdx === total - 1 ? 'Reiniciar' : 'Siguiente';
    const pdf = procLinks[proc.pdfId];
    const pdfEl = $('pvPdf');
    if (pdf) {
      pdfEl.href = pdf.u;
      pdfEl.style.display = '';
    } else {
      pdfEl.style.display = 'none';
    }
    renderPlan();
  }

  $('pvPrev').onclick = () => {
    if (!active || active.stepIdx === 0) return;
    active.stepIdx--;
    renderStep();
  };

  $('pvNext').onclick = () => {
    if (!active) return;
    const total = active.proc.pasos.length;
    active.stepIdx = active.stepIdx >= total - 1 ? 0 : active.stepIdx + 1;
    renderStep();
  };

  $('pvHandDer').onclick = () => {
    if (!active || active.hand === 'der') return;
    active.hand = 'der';
    active.stepIdx = 0;
    renderStep();
  };

  $('pvHandIzq').onclick = () => {
    if (!active || active.hand === 'izq') return;
    active.hand = 'izq';
    active.stepIdx = 0;
    renderStep();
  };

  $('pvAtras').onclick = () => {
    stopAnim();
    onBack();
  };

  async function open(procId) {
    const list = await loadCatalog();
    const proc = list.find((p) => p.id === procId) || list[0];
    if (!proc) return;
    active = { proc, stepIdx: 0, hand: 'der', animId: null };
    renderStep();
  }

  return { open, stopAnim };
}
