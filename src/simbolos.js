function escAttr(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

export function renderSimbolosDefs() {
  return `<defs>
    <g id="sym-puerta-abierta">
      <line x1="-14" y1="0" x2="-14" y2="-24" stroke="#f5c33b" stroke-width="3" stroke-linecap="round"/>
      <path d="M-14 -24 A24 24 0 0 1 10 0" fill="none" stroke="rgba(245,195,59,0.5)" stroke-width="1.5" stroke-dasharray="3 3"/>
    </g>
    <g id="sym-puerta-cerrada">
      <line x1="-16" y1="0" x2="16" y2="0" stroke="#7be08f" stroke-width="4" stroke-linecap="square"/>
      <circle cx="10" cy="0" r="2" fill="#0d0e10"/>
    </g>
    <g id="sym-puerta-bloqueada">
      <line x1="-16" y1="0" x2="16" y2="0" stroke="#f5c33b" stroke-width="4" stroke-linecap="square"/>
      <line x1="-12" y1="-5" x2="12" y2="5" stroke="#b30d0a" stroke-width="2"/>
      <line x1="-12" y1="5" x2="12" y2="-5" stroke="#b30d0a" stroke-width="2"/>
    </g>
    <g id="sym-ventana-intacta">
      <line x1="-16" y1="-2" x2="16" y2="-2" stroke="#9ec5e6" stroke-width="2"/>
      <line x1="-16" y1="2" x2="16" y2="2" stroke="#9ec5e6" stroke-width="2"/>
    </g>
    <g id="sym-ventana-rota">
      <line x1="-16" y1="0" x2="-9" y2="0" stroke="#9ec5e6" stroke-width="2"/>
      <line x1="9" y1="0" x2="16" y2="0" stroke="#9ec5e6" stroke-width="2"/>
      <polygon points="-7,6 -3,9 -6,12" fill="#9ec5e6" opacity="0.8"/>
      <polygon points="3,7 8,11 4,13" fill="#9ec5e6" opacity="0.8"/>
      <polygon points="-1,11 2,14 -2,15" fill="#9ec5e6" opacity="0.65"/>
    </g>
    <g id="sym-escala">
      <line x1="-8" y1="-22" x2="-8" y2="22" stroke="#f5c33b" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="8" y1="-22" x2="8" y2="22" stroke="#f5c33b" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="-8" y1="-16" x2="8" y2="-16" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-8" y1="-8" x2="8" y2="-8" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-8" y1="0" x2="8" y2="0" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-8" y1="8" x2="8" y2="8" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-8" y1="16" x2="8" y2="16" stroke="#f5c33b" stroke-width="2"/>
    </g>
    <g id="sym-humo">
      <circle cx="-8" cy="2" r="10" fill="rgba(180,185,192,0.32)"/>
      <circle cx="4" cy="-3" r="12" fill="rgba(180,185,192,0.30)"/>
      <circle cx="12" cy="4" r="9" fill="rgba(180,185,192,0.28)"/>
      <circle cx="-1" cy="7" r="8" fill="rgba(155,160,168,0.26)"/>
    </g>
    <g id="sym-fuego">
      <path d="M0 -13 C5 -6 10 -2 9 5 C8 11 4 13 0 13 C-5 13 -9 10 -9 4 C-9 -2 -4 -6 0 -13 Z" fill="#d9381e"/>
      <path d="M0 -5 C3 -1 5 2 5 6 C5 9 3 11 0 11 C-3 11 -5 9 -5 5 C-5 2 -2 -1 0 -5 Z" fill="#f5c33b"/>
    </g>
    <g id="sym-flecha-humo">
      <line x1="-14" y1="0" x2="9" y2="0" stroke="#cfd3d8" stroke-width="2.5" stroke-linecap="round"/>
      <polyline points="4,-5 12,0 4,5" fill="none" stroke="#cfd3d8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <g id="sym-victima">
      <circle cx="0" cy="-7" r="4.5" fill="#e8e8e8"/>
      <rect x="-5.5" y="-1" width="11" height="12" rx="4" fill="#e8e8e8"/>
      <circle cx="0" cy="0" r="12" fill="none" stroke="#7be08f" stroke-width="1.5" stroke-dasharray="3 2"/>
    </g>
    <g id="sym-anclaje">
      <circle cx="0" cy="0" r="5" fill="none" stroke="#f5c33b" stroke-width="2"/>
      <circle cx="0" cy="0" r="2" fill="#f5c33b"/>
    </g>
    <g id="sym-carro-bomba">
      <rect x="-24" y="-10" width="48" height="20" rx="3" fill="#b30d0a" stroke="#ffffff" stroke-width="1.5"/>
      <rect x="11" y="-8" width="9" height="16" rx="1.5" fill="#d9e2ec"/>
      <rect x="-20" y="-7" width="26" height="14" rx="1" fill="#8e0d03"/>
      <line x1="-14" y1="-7" x2="-14" y2="7" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
      <line x1="-6" y1="-7" x2="-6" y2="7" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
    </g>
    <g id="sym-carro-portaescala">
      <rect x="-28" y="-10" width="56" height="20" rx="3" fill="#b30d0a" stroke="#f5c33b" stroke-width="2"/>
      <rect x="15" y="-8" width="9" height="16" rx="1.5" fill="#d9e2ec"/>
      <line x1="-22" y1="-4" x2="10" y2="-4" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-22" y1="4" x2="10" y2="4" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-18" y1="-4" x2="-18" y2="4" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="-10" y1="-4" x2="-10" y2="4" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="-2" y1="-4" x2="-2" y2="4" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="6" y1="-4" x2="6" y2="4" stroke="#f5c33b" stroke-width="1.5"/>
    </g>
    <g id="sym-grifo">
      <circle cx="0" cy="0" r="6" fill="#4f8ed1" stroke="#ffffff" stroke-width="1.5"/>
      <line x1="-9" y1="0" x2="-6" y2="0" stroke="#ffffff" stroke-width="2"/>
      <line x1="6" y1="0" x2="9" y2="0" stroke="#ffffff" stroke-width="2"/>
      <circle cx="0" cy="0" r="2" fill="#ffffff"/>
    </g>
    <g id="sym-flujo-veis">
      <rect x="-15" y="-88" width="30" height="184" rx="6" fill="rgba(217,78,31,0.16)"/>
      <line class="veis-stream" x1="-9" y1="-84" x2="-9" y2="92" stroke="rgba(245,195,59,0.45)" stroke-width="1.5" stroke-dasharray="5 5"/>
      <line class="veis-stream" x1="9" y1="-84" x2="9" y2="92" stroke="rgba(245,195,59,0.45)" stroke-width="1.5" stroke-dasharray="5 5"/>
      <circle cx="-5" cy="-46" r="8" fill="rgba(185,190,198,0.26)"/>
      <circle cx="6" cy="4" r="9" fill="rgba(185,190,198,0.26)"/>
      <circle cx="-4" cy="48" r="8" fill="rgba(185,190,198,0.24)"/>
      <circle cx="4" cy="88" r="9" fill="rgba(185,190,198,0.22)"/>
      <g class="veis-arrows">
        <line x1="0" y1="-62" x2="0" y2="-40" stroke="#f5c33b" stroke-width="2.6" stroke-linecap="round"/>
        <polyline points="-6,-46 0,-39 6,-46" fill="none" stroke="#f5c33b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="0" y1="-6" x2="0" y2="16" stroke="#f5c33b" stroke-width="2.6" stroke-linecap="round"/>
        <polyline points="-6,10 0,17 6,10" fill="none" stroke="#f5c33b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="0" y1="50" x2="0" y2="72" stroke="#f5c33b" stroke-width="2.6" stroke-linecap="round"/>
        <polyline points="-6,66 0,73 6,66" fill="none" stroke="#f5c33b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </g>
    <g id="sym-flujo-cortado">
      <line x1="-8" y1="-11" x2="-8" y2="-1" stroke="rgba(245,195,59,0.65)" stroke-width="2" stroke-linecap="round"/>
      <polyline points="-12,-5 -8,0 -4,-5" fill="none" stroke="rgba(245,195,59,0.65)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="8" y1="-11" x2="8" y2="-1" stroke="rgba(245,195,59,0.65)" stroke-width="2" stroke-linecap="round"/>
      <polyline points="4,-5 8,0 12,-5" fill="none" stroke="rgba(245,195,59,0.65)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="-17" y1="4" x2="17" y2="4" stroke="#7be08f" stroke-width="2.5" stroke-linecap="round"/>
    </g>
    <g id="sym-camara-termal">
      <polygon points="0,0 -36,-72 36,-72" fill="rgba(245,195,59,0.08)" stroke="rgba(245,195,59,0.42)" stroke-width="1.3" stroke-dasharray="4 3"/>
      <rect x="-4" y="-3" width="8" height="5" rx="1" fill="#f5c33b"/>
    </g>
    <g id="sym-gancho-barrido">
      <line x1="0" y1="6" x2="0" y2="-28" stroke="#f5c33b" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M-22 -20 A26 26 0 0 1 22 -20" fill="none" stroke="#f5c33b" stroke-width="2" stroke-dasharray="4 3"/>
      <circle cx="0" cy="-28" r="7" fill="none" stroke="#f5c33b" stroke-width="1.6"/>
    </g>
    <g id="sym-escucha">
      <circle cx="0" cy="0" r="18" fill="none" stroke="rgba(245,195,59,0.55)" stroke-width="1.5" stroke-dasharray="4 4"/>
      <circle cx="0" cy="0" r="34" fill="none" stroke="rgba(245,195,59,0.38)" stroke-width="1.4" stroke-dasharray="5 5"/>
      <circle cx="0" cy="0" r="52" fill="none" stroke="rgba(245,195,59,0.22)" stroke-width="1.2" stroke-dasharray="6 6"/>
      <text y="68" text-anchor="middle" fill="#f5c33b" font-size="11.5" font-weight="700" font-family="Fira Sans, sans-serif">SILENCIO · ESCUCHAR</text>
    </g>
    <g id="sym-q8">
      <line x1="-22" y1="-15" x2="-22" y2="15" stroke="#f5c33b" stroke-width="2" stroke-linecap="round"/>
      <line x1="12" y1="-15" x2="12" y2="15" stroke="#f5c33b" stroke-width="2" stroke-linecap="round"/>
      <rect x="-31" y="-12" width="62" height="24" rx="3.5" fill="#b30d0a" stroke="#f5c33b" stroke-width="2.2"/>
      <rect x="17" y="-9.5" width="10" height="19" rx="1.5" fill="#d9e2ec"/>
      <line x1="-26" y1="-4.5" x2="13" y2="-4.5" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-26" y1="4.5" x2="13" y2="4.5" stroke="#f5c33b" stroke-width="2"/>
      <line x1="-22" y1="-4.5" x2="-22" y2="4.5" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="-14" y1="-4.5" x2="-14" y2="4.5" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="-6" y1="-4.5" x2="-6" y2="4.5" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="2" y1="-4.5" x2="2" y2="4.5" stroke="#f5c33b" stroke-width="1.5"/>
      <line x1="10" y1="-4.5" x2="10" y2="4.5" stroke="#f5c33b" stroke-width="1.5"/>
    </g>
    <g id="sym-rit">
      <rect x="-20" y="-11" width="40" height="22" rx="11" fill="#4f9a65" stroke="#ffffff" stroke-width="1.8"/>
    </g>
  </defs>`;
}

const SYMBOL_BY_TYPE = {
  puerta: {
    abierta: 'sym-puerta-abierta',
    cerrada: 'sym-puerta-cerrada',
    bloqueada: 'sym-puerta-bloqueada',
    activo: 'sym-puerta-cerrada'
  },
  ventana: {
    intacta: 'sym-ventana-intacta',
    rota: 'sym-ventana-rota',
    abierta: 'sym-ventana-rota',
    activo: 'sym-ventana-intacta'
  },
  escala: { activo: 'sym-escala', apoyada: 'sym-escala', visible: 'sym-escala' },
  humo: { activo: 'sym-humo', denso: 'sym-humo', visible: 'sym-humo' },
  fuego: { activo: 'sym-fuego', visible: 'sym-fuego' },
  flujo: { activo: 'sym-flecha-humo', visible: 'sym-flecha-humo' },
  'flujo-veis': { activo: 'sym-flujo-veis', visible: 'sym-flujo-veis' },
  'flujo-cortado': { activo: 'sym-flujo-cortado', visible: 'sym-flujo-cortado' },
  'camara-termal': { activo: 'sym-camara-termal', visible: 'sym-camara-termal' },
  gancho: { activo: 'sym-gancho-barrido', visible: 'sym-gancho-barrido' },
  escucha: { activo: 'sym-escucha', visible: 'sym-escucha' },
  victima: { activo: 'sym-victima', visible: 'sym-victima' },
  anclaje: { activo: 'sym-anclaje', visible: 'sym-anclaje' },
  bomba: { activo: 'sym-carro-bomba', visible: 'sym-carro-bomba' },
  portaescala: { activo: 'sym-carro-portaescala', visible: 'sym-carro-portaescala' },
  q8: { activo: 'sym-q8', visible: 'sym-q8' },
  rit: { activo: 'sym-rit', visible: 'sym-rit' },
  grifo: { activo: 'sym-grifo', visible: 'sym-grifo' }
};

export function renderElemento(id, def, estado) {
  if (!def || !estado || estado === 'oculto' || estado === false) return '';

  const key = typeof estado === 'string' ? estado : 'activo';

  if (def.tipo === 'humo' && key === 'disipando') {
    return `<g data-el="${escAttr(id)}" transform="translate(${def.x ?? 0},${def.y ?? 0}) scale(${def.escala ?? 1})"><g class="humo-disipa"><use href="#sym-humo"/></g></g>`;
  }

  if (def.tipo === 'cuerda') {
    const pts = (def.tramos && def.tramos[key]) || def.puntos || [];
    if (!pts.length) return '';
    const ptsStr = pts.map((p) => `${p[0]},${p[1]}`).join(' ');
    const anclajes = (def.anclajes?.[key] || def.anclajes || [])
      .map((p) => `<use href="#sym-anclaje" transform="translate(${p[0]},${p[1]})"/>`)
      .join('');
    return `<g data-el="${escAttr(id)}">` +
      `<polyline points="${ptsStr}" fill="none" stroke="${escAttr(def.color || '#f5c33b')}" stroke-width="${def.grosor || 2.5}" stroke-dasharray="${escAttr(def.dash || '5 3')}" stroke-linecap="round" stroke-linejoin="round"/>` +
      anclajes +
      `</g>`;
  }

  if (def.tipo === 'cintas') {
    const pares = (def.tramos && def.tramos[key]) || [];
    if (!pares.length) return '';
    const svgPares = pares.map(([[x1, y1], [x2, y2]]) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${escAttr(def.color || '#f5c33b')}" stroke-width="2" stroke-linecap="round"/>` +
      `<circle cx="${x1}" cy="${y1}" r="3.5" fill="#0d0e10" stroke="#f5c33b" stroke-width="1.6"/>`
    ).join('');
    return `<g data-el="${escAttr(id)}">${svgPares}</g>`;
  }

  if (def.tipo === 'manguera') {
    const pts = (def.tramos && def.tramos[key]) || def.puntos || [];
    if (!pts.length) return '';
    const ptsStr = pts.map((p) => `${p[0]},${p[1]}`).join(' ');
    return `<polyline data-el="${escAttr(id)}" points="${ptsStr}" fill="none" stroke="${escAttr(def.color || '#4f8ed1')}" stroke-width="${def.grosor || 3}" stroke-linecap="round" stroke-linejoin="round"${def.dash ? ` stroke-dasharray="${escAttr(def.dash)}"` : ''}/>`;
  }

  if (def.tipo === 'cota') {
    const { x1, y1, x2, y2, texto } = def;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const color = def.color || '#f5c33b';
    return `<g data-el="${escAttr(id)}">` +
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${escAttr(color)}" stroke-width="1.6" stroke-dasharray="3 3"/>` +
      `<line x1="${x1}" y1="${y1 - 5}" x2="${x1}" y2="${y1 + 5}" stroke="${escAttr(color)}" stroke-width="1.8"/>` +
      `<line x1="${x2}" y1="${y2 - 5}" x2="${x2}" y2="${y2 + 5}" stroke="${escAttr(color)}" stroke-width="1.8"/>` +
      `<rect x="${mx - 19}" y="${my - 10}" width="38" height="17" rx="4" fill="#0d0e10"/>` +
      `<text x="${mx}" y="${my + 2.5}" text-anchor="middle" fill="${escAttr(color)}" font-size="11.5" font-weight="700" font-family="Fira Sans, sans-serif">${escAttr(texto || '15 m')}</text>` +
      `</g>`;
  }

  if (def.tipo === 'sectores') {
    if (def.modo === 'exterior') {
      return `<g data-el="${escAttr(id)}" font-family="Fira Sans, sans-serif" font-weight="700" font-size="11" text-anchor="middle">` +
        `<rect x="142" y="166" width="60" height="20" rx="5" fill="#0d0e10" stroke="#f5c33b" stroke-width="1.4"/><text x="172" y="180" fill="#f5c33b">Lado 1</text>` +
        `<rect x="52" y="98" width="58" height="20" rx="5" fill="#0d0e10" stroke="#f5c33b" stroke-width="1.4"/><text x="81" y="112" fill="#f5c33b">Lado 2</text>` +
        `<rect x="142" y="30" width="60" height="20" rx="5" fill="#0d0e10" stroke="#f5c33b" stroke-width="1.4"/><text x="172" y="44" fill="#f5c33b">Lado 3</text>` +
        `<rect x="234" y="98" width="58" height="20" rx="5" fill="#0d0e10" stroke="#f5c33b" stroke-width="1.4"/><text x="263" y="112" fill="#f5c33b">Lado 4</text>` +
        `<path d="M118 172 A12 12 0 0 1 92 150" fill="none" stroke="rgba(245,195,59,0.6)" stroke-width="1.5"/>` +
        `<path d="M92 66 A12 12 0 0 1 118 42" fill="none" stroke="rgba(245,195,59,0.6)" stroke-width="1.5"/>` +
        `<path d="M226 42 A12 12 0 0 1 252 66" fill="none" stroke="rgba(245,195,59,0.6)" stroke-width="1.5"/>` +
        `</g>`;
    }
    if (def.modo === 'interior') {
      return `<g data-el="${escAttr(id)}" font-family="Fira Sans, sans-serif" font-weight="700" font-size="14" text-anchor="middle">` +
        `<line x1="172" y1="56" x2="172" y2="160" stroke="rgba(245,195,59,0.55)" stroke-width="1.4" stroke-dasharray="4 3"/>` +
        `<line x1="116" y1="108" x2="228" y2="108" stroke="rgba(245,195,59,0.55)" stroke-width="1.4" stroke-dasharray="4 3"/>` +
        `<rect x="150" y="90" width="44" height="36" rx="4" fill="#181a1d" stroke="#f5c33b" stroke-width="1.6"/>` +
        `<text x="142" y="140" fill="#f5c33b">A</text>` +
        `<text x="142" y="84" fill="#f5c33b">B</text>` +
        `<text x="202" y="84" fill="#f5c33b">C</text>` +
        `<text x="202" y="140" fill="#f5c33b">D</text>` +
        `<text x="172" y="113" fill="#ffffff">E</text>` +
        `</g>`;
    }
    if (def.modo === 'alarma') {
      const map = {
        primera: ['1ª ALARMA · 2 lados', '#f5c33b'],
        segunda: ['2ª ALARMA · 3 lados', '#e67e22'],
        tercera: ['3ª ALARMA · 4 lados', '#d9381e']
      };
      const entry = map[key];
      if (!entry) return '';
      return `<g data-el="${escAttr(id)}">` +
        `<rect x="86" y="12" width="172" height="28" rx="8" fill="#0d0e10" stroke="${entry[1]}" stroke-width="2"/>` +
        `<text x="172" y="31" text-anchor="middle" fill="${entry[1]}" font-size="13" font-weight="700" font-family="Fira Sans, sans-serif">${escAttr(entry[0])}</text>` +
        `</g>`;
    }
    return '';
  }

  const map = SYMBOL_BY_TYPE[def.tipo];
  const symId = map ? (map[key] || map.activo) : null;
  if (!symId) return '';

  const x = def.x ?? 0;
  const y = def.y ?? 0;
  const rot = def.rot ?? 0;
  const escala = def.escala ?? 1;
  const opacity = def.opacity != null ? ` opacity="${def.opacity}"` : '';

  return `<use data-el="${escAttr(id)}" href="#${symId}" transform="translate(${x},${y}) rotate(${rot}) scale(${escala})"${opacity}/>`;
}
