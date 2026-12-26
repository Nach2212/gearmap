import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(process.cwd(), 'public/procedimientos');
const MAX_TEXT_LEN = 160;
const EPS = 1e-9;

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

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'index.json').sort();
const errors = [];
let checkedScenes = 0;
let checkedSteps = 0;

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
  const pasos = data.pasos || [];
  for (let i = 0; i < pasos.length; i++) {
    checkedSteps++;
    const txt = pasos[i].texto || '';
    if (txt.length > MAX_TEXT_LEN) {
      errors.push(`${file} · paso ${i + 1}: texto de ${txt.length} caracteres (máximo ${MAX_TEXT_LEN})`);
    }
  }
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

console.log(`OK check:rutas · ${checkedScenes} escena(s), ${checkedSteps} paso(s), 0 cruces de muros y textos <= ${MAX_TEXT_LEN} caracteres.`);
