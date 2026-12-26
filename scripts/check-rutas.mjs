import fs from 'node:fs';
import path from 'node:path';
import { CUSTOM_ELEMENT_TYPES, getDefinedSymbolIds, resolveSymbolId } from '../src/simbolos.js';

const DIR = path.resolve(process.cwd(), 'public/procedimientos');
const MAX_TEXT_LEN = 160;
const MAX_LINES_390 = 4;
const MAX_LINE_PX = 334; // 390px - 20px (#procVisor) - 28px (#procPaso) - 8px holgura
const EPS = 1e-9;

const SPECIAL_STATES = new Set(['oculto', 'disipando', 'disipando-arriba', 'entrando']);
const definedSymbols = getDefinedSymbolIds();

function charWidthPx(ch) {
  if (ch === ' ') return 4.0;
  if ('iljtfr1.,:;\'!|()'.includes(ch)) return 4.3;
  if ('mw'.includes(ch)) return 12.3;
  if ('MW'.includes(ch)) return 13.5;
  if (/[A-ZÁÉÍÓÚÑÜ]/.test(ch)) return 10.2;
  if (/[bdhkpqy]/.test(ch)) return 8.3;
  if (/[0-9]/.test(ch)) return 8.3;
  return 7.9;
}

function wordWidthPx(word) {
  let sum = 0;
  for (const ch of word) sum += charWidthPx(ch);
  return sum;
}

function countLinesAt390(text, maxLinePx = MAX_LINE_PX) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  let lines = 1;
  let lineW = 0;
  const sp = charWidthPx(' ');
  for (const w of words) {
    const ww = wordWidthPx(w);
    if (lineW === 0) {
      lineW = ww;
    } else if (lineW + sp + ww <= maxLinePx) {
      lineW += sp + ww;
    } else {
      lines++;
      lineW = ww;
    }
  }
  return lines;
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

function onSegment(px, py, qx, qy, rx, ry) {
  return (
    Math.min(px, rx) - EPS <= qx &&
    qx <= Math.max(px, rx) + EPS &&
    Math.min(py, ry) - EPS <= qy &&
    qy <= Math.max(py, ry) + EPS
  );
}

function segmentsIntersect(a, b, c, d) {
  const [x1, y1] = a;
  const [x2, y2] = b;
  const [x3, y3] = c;
  const [x4, y4] = d;

  const d1 = cross(x4 - x3, y4 - y3, x1 - x3, y1 - y3);
  const d2 = cross(x4 - x3, y4 - y3, x2 - x3, y2 - y3);
  const d3 = cross(x2 - x1, y2 - y1, x3 - x1, y3 - y1);
  const d4 = cross(x2 - x1, y2 - y1, x4 - x1, y4 - y1);

  if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) &&
      ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) {
    return true;
  }

  if (Math.abs(d1) <= EPS && onSegment(x3, y3, x1, y1, x4, y4)) return true;
  if (Math.abs(d2) <= EPS && onSegment(x3, y3, x2, y2, x4, y4)) return true;
  if (Math.abs(d3) <= EPS && onSegment(x1, y1, x3, y3, x2, y2)) return true;
  if (Math.abs(d4) <= EPS && onSegment(x1, y1, x4, y4, x2, y2)) return true;

  return false;
}

function checkSegmentAgainstWalls(file, label, p1, p2, muros, errors) {
  for (let w = 0; w < muros.length; w++) {
    const [wx1, wy1, wx2, wy2] = muros[w];
    if (segmentsIntersect(p1, p2, [wx1, wy1], [wx2, wy2])) {
      errors.push(
        `${file} · ${label}: segmento [${p1.join(',')}]->[${p2.join(',')}] intersecta muro #${w + 1} [${wx1},${wy1},${wx2},${wy2}]`
      );
    }
  }
}

function checkVariant(file, pasos, muros, key, errors) {
  const lastByActor = new Map();
  for (let i = 0; i < pasos.length; i++) {
    const step = pasos[i];
    const map = step[key] || (key === 'rutasIzq' ? step.rutas : null);
    if (!map) continue;
    for (const [actorId, pts] of Object.entries(map)) {
      if (!Array.isArray(pts) || pts.length === 0) continue;
      if (lastByActor.has(actorId)) {
        const prev = lastByActor.get(actorId);
        if (prev[0] !== pts[0][0] || prev[1] !== pts[0][1]) {
          checkSegmentAgainstWalls(
            file,
            `paso ${i + 1} (${key}, salto ${actorId})`,
            prev,
            pts[0],
            muros,
            errors
          );
        }
      }
      for (let j = 1; j < pts.length; j++) {
        checkSegmentAgainstWalls(
          file,
          `paso ${i + 1} (${key}, ${actorId}, tramo ${j})`,
          pts[j - 1],
          pts[j],
          muros,
          errors
        );
      }
      lastByActor.set(actorId, pts[pts.length - 1]);
    }
  }
}

function checkTextLimits(file, label, txt, errors) {
  if (!txt) return;
  if (txt.length > MAX_TEXT_LEN) {
    errors.push(`${file} · ${label}: texto de ${txt.length} caracteres (máximo ${MAX_TEXT_LEN})`);
  }
  const lines = countLinesAt390(txt);
  if (lines > MAX_LINES_390) {
    errors.push(`${file} · ${label}: texto ocupa ${lines} líneas estimadas a 390 px (máximo ${MAX_LINES_390}): "${txt}"`);
  }
}

function checkElementState(file, label, elId, def, state, errors) {
  if (!def) {
    errors.push(`${file} · ${label}: elemento "${elId}" no está definido en plano.elementos`);
    return;
  }
  if (CUSTOM_ELEMENT_TYPES.has(def.tipo)) return;
  if (!state || state === false || SPECIAL_STATES.has(state)) return;
  const st = typeof state === 'string' ? state : 'activo';
  const sid = resolveSymbolId(def.tipo, st);
  if (!sid || !definedSymbols.has(sid)) {
    errors.push(`${file} · ${label}: elemento "${elId}" (tipo "${def.tipo}", estado "${st}") no tiene símbolo definido en src/simbolos.js`);
  }
}

function checkSymbols(file, data, errors) {
  for (const actor of data.actores || []) {
    if (!actor.simbolo) continue;
    const sid = resolveSymbolId(actor.simbolo);
    if (!sid || !definedSymbols.has(sid)) {
      errors.push(`${file} · actor "${actor.id}": simbolo "${actor.simbolo}" no existe en src/simbolos.js`);
    }
  }
  const elems = data.plano?.elementos || {};
  for (const [elId, def] of Object.entries(elems)) {
    if (!CUSTOM_ELEMENT_TYPES.has(def.tipo)) {
      const sid = resolveSymbolId(def.tipo);
      if (!sid || !definedSymbols.has(sid)) {
        errors.push(`${file} · elemento "${elId}": tipo "${def.tipo}" no existe en src/simbolos.js`);
      }
      if (def.inicial != null) {
        checkElementState(file, `inicial`, elId, def, def.inicial, errors);
      }
    }
  }
  const pasos = data.pasos || [];
  for (let i = 0; i < pasos.length; i++) {
    const step = pasos[i];
    for (const [elId, st] of Object.entries(step.elementos || {})) {
      checkElementState(file, `paso ${i + 1}`, elId, elems[elId], st, errors);
    }
    if (step.cambio?.elementos) {
      for (const [elId, st] of Object.entries(step.cambio.elementos)) {
        checkElementState(file, `paso ${i + 1} (cambio)`, elId, elems[elId], st, errors);
      }
    }
    for (const c of step.cambios || []) {
      for (const [elId, st] of Object.entries(c.elementos || {})) {
        checkElementState(file, `paso ${i + 1} (cambios)`, elId, elems[elId], st, errors);
      }
    }
    if (step.alternativa?.elementos) {
      for (const [elId, st] of Object.entries(step.alternativa.elementos)) {
        checkElementState(file, `paso ${i + 1} (alternativa)`, elId, elems[elId], st, errors);
      }
    }
  }
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'index.json').sort();
const errors = [];
let checkedScenes = 0;
let checkedSteps = 0;

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
  const pasos = data.pasos || [];
  for (let i = 0; i < pasos.length; i++) {
    checkedSteps++;
    checkTextLimits(file, `paso ${i + 1}`, pasos[i].texto || '', errors);
    if (pasos[i].alternativa?.texto) {
      checkTextLimits(file, `paso ${i + 1} (alternativa)`, pasos[i].alternativa.texto, errors);
    }
  }
  checkSymbols(file, data, errors);
  if (data.tipo === 'escena') {
    checkedScenes++;
    const muros = data.plano?.muros || [];
    checkVariant(file, pasos, muros, 'rutas', errors);
    if (pasos.some((p) => Boolean(p.rutasIzq))) {
      checkVariant(file, pasos, muros, 'rutasIzq', errors);
    }
  }
}

if (errors.length) {
  console.error(`ERROR check:rutas (${errors.length} problema(s)):`);
  for (const err of errors) console.error(' - ' + err);
  process.exit(1);
}

console.log(`OK check:rutas · ${checkedScenes} escena(s), ${checkedSteps} paso(s), 0 cruces de muros, símbolos válidos y textos <= ${MAX_LINES_390} líneas a 390 px.`);
