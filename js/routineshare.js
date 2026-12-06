// Compartir rutinas (p. ej., de entrenador a alumno) sin servidor: viajan dentro de un enlace
// …/AppPersonal/#rutina=<código>. Lo que va después de "#" nunca se envía a ningún servidor.
// Cada rutina compartida lleva un id (sid): si el entrenador la cambia y la vuelve a mandar, quien la
// recibe la actualiza en vez de duplicarla, y su historial de series se mantiene.
import { enc, dec } from './loanshare.js';

const PREFIX = 'rutina=';
const text = (s, max) =>
  String(s ?? '')
    .replace(/[<>"'`&\\]/g, '')
    .trim()
    .slice(0, max);
const num = (v, max) => Math.min(max, Math.max(0, Math.round(Number(v) * 10) / 10 || 0));

// ítem compacto: [nombre, series, reps, kg, minutos, descanso (s), nota]
export function encodeRoutines(routines, from) {
  return enc(
    JSON.stringify({
      k: 'gp-rut',
      v: 1,
      p: from,
      r: routines.map((r) => ({ s: r.sid, n: r.name, d: r.days, m: r.mins, i: r.intensity, x: r.items.map((it) => [it.name, it.sets || 0, it.reps || '', it.kg || 0, it.mins || 0, it.rest || 0, it.note || '']) })),
    })
  );
}
export const routineLink = (base, code) => `${base}#${PREFIX}${code}`;

// Acepta el enlace, el mensaje de WhatsApp que lo contiene o solo el código. Todo se valida.
export function decodeRoutines(input) {
  const m = String(input || '').match(/rutina=([A-Za-z0-9_-]+)/);
  if (!m || m[1].length > 30000) return null;
  let p;
  try {
    p = JSON.parse(dec(m[1]));
  } catch {
    return null;
  }
  if (!p || p.k !== 'gp-rut' || p.v !== 1 || !Array.isArray(p.r)) return null;
  const from = text(p.p, 40);
  const routines = p.r
    .slice(0, 14)
    .filter((r) => r && typeof r === 'object' && Array.isArray(r.x))
    .map((r) => ({
      sid: /^[A-Za-z0-9]{4,40}$/.test(r.s) ? r.s : '',
      name: text(r.n, 40) || 'Rutina',
      days: [...new Set((Array.isArray(r.d) ? r.d : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort(),
      mins: num(r.m, 300) || 45,
      intensity: ['suave', 'moderada', 'alta'].includes(r.i) ? r.i : 'moderada',
      items: r.x
        .slice(0, 40)
        .filter((x) => Array.isArray(x) && text(x[0], 40))
        .map((x) => ({ name: text(x[0], 40), sets: Math.round(num(x[1], 20)), reps: text(x[2], 10), kg: num(x[3], 500), mins: Math.round(num(x[4], 300)), rest: Math.round(num(x[5], 900)), note: text(x[6], 60) })),
    }))
    .filter((r) => r.items.length);
  return routines.length ? { from, routines } : null;
}
