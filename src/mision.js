export function createMissionController({
  $,
  esc,
  storage,
  getComps,
  getTools,
  closeComp,
  setSelectedNames,
  onExit
}) {
  const HIST_KEY = 'gearmap-q8-misiones';
  let catalog = null;
  let active = null; // { mision, bag: string[], t0, timer }

  async function loadCatalog() {
    if (catalog) return catalog;
    const r = await fetch('misiones.json');
    if (!r.ok) throw new Error('misiones ' + r.status);
    const data = await r.json();
    catalog = data.misiones || [];
    return catalog;
  }

  function getHistory() {
    try {
      const parsed = JSON.parse(storage.get(HIST_KEY) || 'null');
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.intentos)) {
        return parsed;
      }
    } catch {}
    return { mejores: {}, intentos: [] };
  }

  function saveAttempt(misionId, ok, total, sec) {
    const hist = getHistory();
    const prev = hist.mejores[misionId] || null;
    const rec = { ok, total, s: sec, fecha: Date.now() };
    if (!prev || ok > prev.ok || (ok === prev.ok && sec < prev.s)) {
      hist.mejores[misionId] = rec;
    }
    hist.intentos.unshift({ id: misionId, ...rec });
    if (hist.intentos.length > 20) hist.intentos.length = 20;
    storage.set(HIST_KEY, JSON.stringify(hist));
    return prev;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function updateClock() {
    if (!active) return;
    const elapsed = (performance.now() - active.t0) / 1000;
    $('mTime').textContent = fmtTime(elapsed);
  }

  function renderBag() {
    const list = $('mBagList');
    const btn = $('btnMisionListo');
    if (!active || active.bag.length === 0) {
      list.innerHTML = '<span class="vacio">Abre compartimentos y toca lo que llevarías</span>';
      btn.disabled = true;
    } else {
      list.innerHTML = active.bag
        .map((name) => `<button type="button" class="mchip press" data-name="${esc(name)}">${esc(name)} ×</button>`)
        .join('');
      btn.disabled = false;
    }
    setSelectedNames(active ? active.bag : []);
  }

  $('mBagList').onclick = (e) => {
    const b = e.target.closest('button[data-name]');
    if (!b || !active) return;
    const name = b.dataset.name;
    active.bag = active.bag.filter((x) => x !== name);
    renderBag();
  };

  $('btnMisionListo').onclick = () => {
    if (!active || active.bag.length === 0) return;
    finish();
  };

  async function openPicker() {
    try {
      const misiones = await loadCatalog();
      const hist = getHistory();
      $('mPickList').innerHTML = misiones
        .map((m) => {
          const best = hist.mejores[m.id];
          const meta = best
            ? `Mejor: ${best.ok}/${best.total} en ${best.s.toFixed(1)} s`
            : `${m.requeridas.length} herramientas sugeridas`;
          return (
            `<button type="button" class="mopt press" data-id="${esc(m.id)}">` +
            `<b>${esc(m.titulo)}</b>` +
            `<small>${esc(m.contexto)}</small>` +
            `<span>${esc(meta)}</span>` +
            `</button>`
          );
        })
        .join('');
      $('misionPick').style.display = 'grid';
    } catch (e) {
      console.error(e);
    }
  }

  $('mPickList').onclick = (e) => {
    const b = e.target.closest('button[data-id]');
    if (!b || !catalog) return;
    const m = catalog.find((x) => x.id === b.dataset.id);
    if (m) startMission(m);
  };

  $('mPickCancel').onclick = () => {
    $('misionPick').style.display = 'none';
    onExit();
  };

  function startMission(mision) {
    stopTimer();
    $('misionPick').style.display = 'none';
    $('resultado').style.display = 'none';
    closeComp(true);
    active = {
      mision,
      bag: [],
      t0: performance.now(),
      timer: setInterval(updateClock, 500)
    };
    $('mTit').textContent = mision.titulo;
    $('mCtx').textContent = mision.contexto;
    $('mTime').textContent = '0:00';
    $('misionHud').style.display = 'block';
    $('mochila').style.display = 'flex';
    renderBag();
  }

  function stopTimer() {
    if (active && active.timer) {
      clearInterval(active.timer);
      active.timer = null;
    }
  }

  function toggleTool(t) {
    if (!active) return;
    const idx = active.bag.indexOf(t.nombre);
    if (idx >= 0) active.bag.splice(idx, 1);
    else active.bag.push(t.nombre);
    try {
      navigator.vibrate && navigator.vibrate(25);
    } catch {}
    renderBag();
  }

  function compLabelForName(name) {
    const comps = getComps();
    const matches = [...new Set(getTools().filter((t) => t.nombre === name).map((t) => comps[t.comp]?.nombre || t.comp))];
    return matches.join(' / ');
  }

  function finish() {
    if (!active) return;
    stopTimer();
    const { mision, bag, t0 } = active;
    const sec = (performance.now() - t0) / 1000;
    const reqSet = new Set(mision.requeridas);
    const bagSet = new Set(bag);

    const bien = mision.requeridas.filter((n) => bagSet.has(n));
    const faltaron = mision.requeridas.filter((n) => !bagSet.has(n));
    const sobraron = bag.filter((n) => !reqSet.has(n));
    const prev = saveAttempt(mision.id, bien.length, mision.requeridas.length, sec);

    const rows = [
      ...bien.map((n) => `<li class="ok"><b>Bien:</b> ${esc(n)}</li>`),
      ...faltaron.map((n) => `<li class="no"><b>Faltó:</b> ${esc(n)} · ${esc(compLabelForName(n))}</li>`),
      ...sobraron.map((n) => `<li class="ex"><b>Sobró:</b> ${esc(n)}</li>`)
    ];

    $('rBox').innerHTML =
      `<div class="big">${bien.length}<small>/${mision.requeridas.length}</small></div>` +
      `<div class="s">${esc(mision.titulo)}</div>` +
      `<div class="m">Tiempo: ${sec.toFixed(1)} s${prev ? ` · Mejor anterior: ${prev.ok}/${prev.total} (${prev.s.toFixed(1)} s)` : ''}</div>` +
      `<ul>${rows.join('')}</ul>` +
      '<div class="m-nota">Contenido de ejemplo · por validar con la compañía</div>' +
      '<div class="acc">' +
      '<button id="mResExit" class="press">Salir</button>' +
      '<button id="mResPick" class="press">Otra</button>' +
      '<button id="mResAgain" class="pri press">Repetir</button>' +
      '</div>';
    $('resultado').style.display = 'grid';

    $('mResExit').onclick = () => {
      $('resultado').style.display = 'none';
      onExit();
    };
    $('mResPick').onclick = () => {
      $('resultado').style.display = 'none';
      cleanup();
      openPicker();
    };
    $('mResAgain').onclick = () => {
      $('resultado').style.display = 'none';
      startMission(mision);
    };
  }

  function cleanup() {
    stopTimer();
    active = null;
    $('misionHud').style.display = 'none';
    $('mochila').style.display = 'none';
    $('misionPick').style.display = 'none';
    setSelectedNames([]);
  }

  return {
    openPicker,
    toggleTool,
    cleanup,
    isActive: () => !!active
  };
}
