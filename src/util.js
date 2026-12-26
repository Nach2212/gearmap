export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const vibrar = (patron) => {
  try {
    navigator.vibrate && navigator.vibrate(patron);
  } catch {}
};

export const reloj = (seg) => {
  const s = Math.max(0, Math.floor(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const leerJSON = (storage, clave, defecto) => {
  try {
    return JSON.parse(storage.get(clave) || 'null') ?? defecto;
  } catch {
    return defecto;
  }
};
