// Gimnasio: biblioteca de ejercicios por músculo, rutinas listas para usar, historial y marcas,
// y el temporizador de descanso entre series.
//
// Registro de un ejercicio en un día: exercise.done[fecha][rutina][ejercicio] =
//   { n: nombre, kg: mejor peso del día, sets: [{ r: reps, kg, t: hora (ms), k?: tipo }] }
// Los registros antiguos (antes de la 4.17) solo tienen { kg } o {}.
// Tipo de serie (k): sin k = efectiva, 'w' calentamiento, 'd' dropset, 'f' al fallo. El calentamiento
// no cuenta para marcas, volumen ni series por músculo.
// Entrenamiento del día: exercise.sessions[fecha] = { start, end? } (ms).
// Notas por ejercicio: exercise.notes[fecha][clave del nombre] = { note } ("quedé con RIR 1"); la
// próxima vez que se hace ese ejercicio, la app muestra la última nota.
import { state } from './store.js';
import { uid } from './util.js';
import { key } from './merchants.js';

export const MUSCLES = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Piernas', 'Glúteos', 'Core', 'Cardio'];
// Implemento: B barra · M mancuernas · P polea · Q máquina · C peso corporal · K kettlebell o banda.
// Los nombres antiguos se mantienen tal cual (el historial de cada ejercicio se guarda por nombre).
export const EQUIP = { B: 'Barra', M: 'Mancuernas', P: 'Polea', Q: 'Máquina', C: 'Peso corporal', K: 'Kettlebell / banda' };
const LIB = {
  Pecho: [
    'Press banca|B', 'Press banca inclinado|B', 'Press declinado|B', 'Press banca en Smith|Q', 'Press inclinado en Smith|Q',
    'Press con mancuernas|M', 'Press inclinado con mancuernas|M', 'Press declinado con mancuernas|M', 'Press con mancuernas agarre neutro|M',
    'Aperturas|M', 'Aperturas inclinadas con mancuernas|M',
    'Cruce de poleas|P', 'Cruce de poleas bajo|P', 'Cruce de poleas alto|P', 'Press en polea|P', 'Aperturas en polea unilateral|P',
    'Press en máquina|Q', 'Press inclinado en máquina|Q', 'Aperturas en máquina (peck deck)|Q', 'Fondos asistidos en máquina|Q',
    'Fondos|C', 'Flexiones|C', 'Flexiones inclinadas|C', 'Flexiones declinadas|C',
  ],
  Espalda: [
    'Remo con barra|B', 'Remo Pendlay|B', 'Remo con barra T|B', 'Peso muerto|B', 'Peso muerto sumo|B', 'Peso muerto con trap bar|B', 'Rack pull|B', 'Buenos días|B',
    'Remo con mancuerna|M', 'Remo con mancuernas en banco inclinado|M', 'Peso muerto con mancuernas|M', 'Pullover|M',
    'Jalón al pecho|P', 'Jalón agarre estrecho|P', 'Jalón supino|P', 'Jalón con brazos rectos|P', 'Remo en polea|P', 'Remo en polea agarre ancho|P', 'Remo unilateral en polea|P', 'Pullover en polea|P',
    'Remo en máquina|Q', 'Remo en máquina unilateral|Q', 'Remo en Smith|Q', 'Dominadas asistidas en máquina|Q',
    'Dominadas|C', 'Dominadas supinas|C', 'Remo invertido|C', 'Hiperextensiones|C',
  ],
  Hombros: [
    'Press militar|B', 'Press militar sentado|B', 'Remo al mentón|B', 'Encogimientos|B', 'Press landmine|B',
    'Press de hombros con mancuernas|M', 'Press Arnold|M', 'Elevaciones laterales|M', 'Elevaciones frontales|M', 'Pájaros|M', 'Encogimientos con mancuernas|M', 'Elevaciones en Y|M',
    'Elevaciones laterales en polea|P', 'Elevaciones frontales en polea|P', 'Pájaros en polea|P', 'Face pull|P', 'Remo al mentón en polea|P',
    'Press de hombros en máquina|Q', 'Press militar en Smith|Q', 'Elevaciones laterales en máquina|Q', 'Pájaros en máquina (peck deck inverso)|Q',
    'Elevaciones frontales con disco|K',
  ],
  Bíceps: [
    'Curl con barra|B', 'Curl con barra Z|B', 'Curl predicador|B', 'Curl invertido|B', 'Curl 21|B',
    'Curl bíceps|M', 'Curl alterno con mancuernas|M', 'Curl martillo|M', 'Curl concentrado|M', 'Curl inclinado con mancuernas|M', 'Curl araña|M', 'Curl predicador con mancuerna|M',
    'Curl en polea|P', 'Curl martillo en polea con cuerda|P', 'Curl bayesian en polea|P',
    'Curl en máquina|Q',
  ],
  Tríceps: [
    'Press francés|B', 'Press cerrado|B', 'Press JM|B',
    'Extensión tríceps|M', 'Extensión tras nuca con mancuerna|M', 'Press francés con mancuernas|M', 'Patada de tríceps|M',
    'Extensión en polea|P', 'Extensión en polea con cuerda|P', 'Extensión en polea con barra|P', 'Extensión tras nuca en polea|P', 'Extensión unilateral en polea|P',
    'Extensión de tríceps en máquina|Q',
    'Fondos en banco|C', 'Fondos en paralelas|C', 'Flexiones diamante|C',
  ],
  Piernas: [
    'Sentadilla|B', 'Sentadilla frontal|B', 'Sentadilla búlgara|M', 'Zancadas|M', 'Peso muerto rumano|B', 'Sentadilla sumo|B', 'Peso muerto a una pierna|M',
    'Sentadilla goblet|M', 'Sentadilla con mancuernas|M', 'Zancadas caminando|M', 'Zancada inversa|M', 'Peso muerto rumano con mancuernas|M',
    'Prensa|Q', 'Prensa unilateral|Q', 'Hack squat|Q', 'Sentadilla en Smith|Q', 'Sentadilla pendular|Q', 'Extensión de cuádriceps|Q', 'Extensión de cuádriceps unilateral|Q',
    'Curl femoral|Q', 'Curl femoral sentado|Q', 'Curl femoral acostado|Q', 'Curl femoral de pie|Q', 'Aductores en máquina|Q',
    'Pantorrillas|Q', 'Pantorrillas de pie|Q', 'Pantorrillas sentado|Q', 'Pantorrillas en prensa|Q',
    'Curl nórdico|C', 'Sissy squat|C', 'Sentadilla con salto|C',
  ],
  Glúteos: [
    'Hip thrust|B', 'Hip thrust unilateral|C', 'Hip thrust con mancuerna|M', 'Hip thrust en máquina|Q',
    'Puente de glúteo|C', 'Puente de glúteo unilateral|C', 'Hiperextensiones para glúteo|C',
    'Patada de glúteo|C', 'Patada de glúteo en polea|P', 'Patada de glúteo en máquina|Q', 'Pull through en polea|P', 'Abducción en polea|P',
    'Abducción de cadera|Q', 'Step up|M', 'Kettlebell swing|K', 'Abducción con banda|K', 'Caminata lateral con banda|K',
  ],
  Core: [
    'Plancha|C', 'Plancha lateral|C', 'Abdominales|C', 'Crunch inverso|C', 'Elevación de piernas|C', 'Elevación de piernas colgado|C', 'Elevación de rodillas en paralelas|C',
    'Russian twist|C', 'Mountain climbers|C', 'Dead bug|C', 'Hollow hold|C', 'Bicicleta abdominal|C', 'V-ups|C', 'Rueda abdominal|C',
    'Crunch en polea|P', 'Pallof press|P', 'Leñador en polea|P', 'Crunch en máquina|Q', 'Paseo del granjero|M',
  ],
  Cardio: [
    'Trote|C', 'Cinta|Q', 'Caminata inclinada|Q', 'Bicicleta estática|Q', 'Spinning|Q', 'Elíptica|Q', 'Remo (máquina)|Q', 'Escaladora|Q', 'Air bike|Q',
    'Saltar la cuerda|C', 'Burpees|C', 'Saltos de tijera|C', 'HIIT|C', 'Natación|C', 'Ciclismo|C',
  ],
};
export const LIBRARY = Object.entries(LIB).flatMap(([m, list]) => list.map((x) => { const [name, eq] = x.split('|'); return { name, m, eq }; }));
const BY_KEY = new Map(LIBRARY.map((e) => [key(e.name), e]));

// Grupo muscular de un ejercicio (nombre exacto, o que empiece con uno conocido: "Sentadilla con barra").
export function muscleOf(name) {
  const k = key(name);
  if (BY_KEY.has(k)) return BY_KEY.get(k).m;
  const hit = [...BY_KEY.entries()].filter(([lk]) => lk.length >= 4 && k.startsWith(lk)).sort((a, b) => b[0].length - a[0].length)[0];
  return hit ? hit[1].m : '';
}
// Descanso sugerido (segundos): ejercicios grandes 2 min, accesorios 90 s, core 60 s.
const BIG = new Set(['Sentadilla', 'Sentadilla frontal', 'Peso muerto', 'Peso muerto rumano', 'Press banca', 'Press militar', 'Remo con barra', 'Dominadas', 'Prensa', 'Hip thrust', 'Hack squat'].map(key));
export const restFor = (it) => it.rest || (BIG.has(key(it.name)) ? 120 : muscleOf(it.name) === 'Core' ? 60 : 90);

export const SET_TYPES = [
  { k: '', short: '', name: 'Efectiva' },
  { k: 'w', short: 'C', name: 'Calentamiento' },
  { k: 'd', short: 'D', name: 'Dropset' },
  { k: 'f', short: 'F', name: 'Al fallo' },
];
export const nextType = (k = '') => SET_TYPES[(SET_TYPES.findIndex((t) => t.k === k) + 1) % SET_TYPES.length].k;
const isWork = (st) => st.k !== 'w';

// ---------- historial y marcas ----------
export const setsOf = (v) => (v?.sets?.length ? v.sets : v?.kg ? [{ r: 0, kg: v.kg }] : []);
const workOf = (v) => setsOf(v).filter(isWork);
// 1RM estimado (Epley); con más de 12 repeticiones la estimación es poco confiable y se usa el peso.
export const e1rm = (kg, r) => (!kg ? 0 : !r || r === 1 || r > 12 ? kg : kg * (1 + r / 30));
const ex = () => state.exercise;
const nameIn = (rid, iid, v) => v?.n || ex().routines.find((r) => r.id === rid)?.items.find((x) => x.id === iid)?.name || '';

// ---------- notas ----------
const notes = () => (ex().notes ||= {});
export const noteOf = (name, d) => notes()[d]?.[key(name)]?.note || '';
export function setNote(name, d, text) {
  const t = String(text || '').trim().slice(0, 300);
  if (t) (notes()[d] ||= {})[key(name)] = { note: t };
  else if (notes()[d]) {
    delete notes()[d][key(name)];
    if (!Object.keys(notes()[d]).length) delete notes()[d];
  }
}
// Última nota antes de una fecha: { d, note } o null
export function lastNote(name, d) {
  const k = key(name);
  const day = Object.keys(notes())
    .filter((x) => x < d && notes()[x]?.[k]?.note)
    .sort()
    .pop();
  return day ? { d: day, note: notes()[day][k].note } : null;
}

// Sesiones de un ejercicio (por nombre, aunque esté en varias rutinas), de la más antigua a la más nueva.
export function historyOf(name) {
  const k = key(name);
  const out = [];
  for (const [d, byR] of Object.entries(ex().done))
    for (const [rid, items] of Object.entries(byR || {}))
      for (const [iid, v] of Object.entries(items || {})) {
        if (key(nameIn(rid, iid, v)) !== k) continue;
        const sets = setsOf(v);
        const work = workOf(v);
        if (!work.length) continue;
        out.push({ d, sets, note: notes()[d]?.[k]?.note || '', best: Math.max(...work.map((s) => s.kg || 0)), rm: Math.max(...work.map((s) => e1rm(s.kg, s.r))), vol: work.reduce((a, s) => a + (s.kg || 0) * (s.r || 0), 0) });
      }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
// Mejor peso antes de una fecha (para avisar de una marca nueva).
export const bestBefore = (name, d) => Math.max(0, ...historyOf(name).filter((h) => h.d < d).map((h) => h.best));
// Última sesión antes de una fecha (para precargar series).
export const lastSession = (name, d) => historyOf(name).filter((h) => h.d < d).pop() || null;

// Todas las marcas: un resumen por ejercicio con su mejor peso y 1RM estimado.
export function records() {
  const names = new Map();
  for (const [d, byR] of Object.entries(ex().done))
    for (const [rid, items] of Object.entries(byR || {}))
      for (const [iid, v] of Object.entries(items || {})) {
        const n = nameIn(rid, iid, v);
        if (n && workOf(v).some((s) => s.kg)) names.set(key(n), { name: n, last: d > (names.get(key(n))?.last || '') ? d : names.get(key(n)).last });
      }
  return [...names.values()]
    .map(({ name, last }) => {
      const h = historyOf(name);
      return { name, last, sessions: h.length, best: Math.max(...h.map((x) => x.best)), rm: Math.max(...h.map((x) => x.rm)) };
    })
    .sort((a, b) => b.last.localeCompare(a.last));
}

// Series hechas por músculo en unos días (las que se registraron serie a serie, o las planificadas si
// el ejercicio solo se marcó como hecho).
export function setsByMuscle(days) {
  const out = {};
  for (const d of days)
    for (const [rid, items] of Object.entries(ex().done[d] || {}))
      for (const [iid, v] of Object.entries(items || {})) {
        const it = ex().routines.find((r) => r.id === rid)?.items.find((x) => x.id === iid);
        const m = muscleOf(nameIn(rid, iid, v));
        if (!m || m === 'Cardio') continue;
        out[m] = (out[m] || 0) + (v?.sets?.length ? v.sets.filter(isWork).length : it?.sets || 1);
      }
  return out;
}

// Resumen del entrenamiento de un día: series efectivas, calentamiento, volumen, ejercicios hechos y
// duración (la del cronómetro si se usó; si no, de la primera a la última serie).
export function sessionOf(d, now = Date.now()) {
  const times = [];
  let sets = 0;
  let warm = 0;
  let vol = 0;
  let exercises = 0;
  for (const items of Object.values(ex().done[d] || {}))
    for (const v of Object.values(items || {})) {
      if (v) exercises++;
      for (const s of v?.sets || []) {
        if (s.t) times.push(s.t);
        if (!isWork(s)) {
          warm++;
          continue;
        }
        sets++;
        vol += (s.kg || 0) * (s.r || 0);
      }
    }
  const ses = ex().sessions?.[d];
  const mins = ses?.start ? Math.round(((ses.end || now) - ses.start) / 60000) : times.length > 1 ? Math.round((Math.max(...times) - Math.min(...times)) / 60000) : 0;
  return { sets, warm, vol, mins, exercises, active: !!(ses?.start && !ses.end), finished: !!ses?.end, start: ses?.start || 0 };
}

// ---------- entrenamiento y racha ----------
const sessions = () => (ex().sessions ||= {});
export const startSession = (d, now = Date.now()) => {
  const ses = sessions()[d];
  if (!ses?.start) sessions()[d] = { start: now };
  else if (ses.end) delete ses.end; // seguir un entrenamiento que ya se había terminado
  return sessions()[d];
};
export const finishSession = (d, now = Date.now()) => {
  const ses = sessions()[d] || (sessions()[d] = { start: now });
  ses.end = now;
  return ses;
};
export const cancelSession = (d) => delete sessions()[d];

// ¿Entrenó ese día? Un entrenamiento terminado o algún ejercicio marcado.
export const trainedOn = (d) => !!sessions()[d]?.end || Object.values(ex().done[d] || {}).some((items) => Object.keys(items || {}).length);
const weekday = (d) => (new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).getDay() + 6) % 7;
const prevDay = (d) => {
  const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) - 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
// Racha: entrenamientos seguidos sin saltarse un día que tenía rutina. Los días de descanso no la cortan
// y hoy no la corta mientras no termine.
export function streak(today) {
  const scheduled = (d) => ex().routines.some((r) => r.days.includes(weekday(d)));
  if (!ex().routines.length && !Object.keys(ex().done).length) return 0;
  let n = 0;
  let d = today;
  for (let i = 0; i < 400; i++, d = prevDay(d)) {
    if (trainedOn(d)) n++;
    else if (d !== today && scheduled(d)) break;
  }
  return n;
}
// Entrenamientos del mes (YYYY-MM)
export const monthCount = (ym) => [...new Set([...Object.keys(ex().done), ...Object.keys(sessions())])].filter((d) => d.startsWith(ym) && trainedOn(d)).length;

// ---------- rutinas listas para usar ----------
const mk = (name, sets, reps, note = '') => ({ id: uid(), name, sets, reps: String(reps), kg: 0, mins: 0, note });
export const TEMPLATES = [
  {
    id: 'full3',
    name: 'Full body · 3 días',
    desc: 'Lunes, miércoles y viernes. Ideal para empezar o volver a entrenar.',
    routines: () => [
      { name: 'Full body A', days: [0, 4], mins: 60, items: [mk('Sentadilla', 3, 10), mk('Press banca', 3, 10), mk('Remo con barra', 3, 10), mk('Press militar', 3, 10), mk('Plancha', 3, '', '30 s')] },
      { name: 'Full body B', days: [2], mins: 60, items: [mk('Peso muerto', 3, 8), mk('Press inclinado con mancuernas', 3, 10), mk('Jalón al pecho', 3, 10), mk('Zancadas', 3, 10, 'cada pierna'), mk('Curl bíceps', 2, 12), mk('Extensión tríceps', 2, 12)] },
    ],
  },
  {
    id: 'ul4',
    name: 'Torso / Pierna · 4 días',
    desc: 'Lunes y jueves torso; martes y viernes pierna.',
    routines: () => [
      { name: 'Torso', days: [0, 3], mins: 65, items: [mk('Press banca', 4, 8), mk('Remo con barra', 4, 8), mk('Press militar', 3, 10), mk('Jalón al pecho', 3, 10), mk('Curl bíceps', 3, 12), mk('Extensión en polea', 3, 12)] },
      { name: 'Pierna', days: [1, 4], mins: 65, items: [mk('Sentadilla', 4, 8), mk('Peso muerto rumano', 3, 10), mk('Prensa', 3, 12), mk('Curl femoral', 3, 12), mk('Pantorrillas', 4, 15), mk('Plancha', 3, '', '45 s')] },
    ],
  },
  {
    id: 'ppl',
    name: 'Push / Pull / Legs · 6 días',
    desc: 'Empuje, tirón y pierna, dos veces por semana. Para quien ya entrena seguido.',
    routines: () => [
      { name: 'Push (empuje)', days: [0, 3], mins: 70, items: [mk('Press banca', 4, 8), mk('Press inclinado con mancuernas', 3, 10), mk('Press militar', 3, 10), mk('Elevaciones laterales', 3, 15), mk('Extensión en polea', 3, 12), mk('Fondos', 3, 10)] },
      { name: 'Pull (tirón)', days: [1, 4], mins: 70, items: [mk('Dominadas', 4, 8), mk('Remo con barra', 4, 8), mk('Remo en polea', 3, 12), mk('Face pull', 3, 15), mk('Curl con barra', 3, 10), mk('Curl martillo', 3, 12)] },
      { name: 'Legs (pierna)', days: [2, 5], mins: 70, items: [mk('Sentadilla', 4, 8), mk('Peso muerto rumano', 3, 10), mk('Prensa', 3, 12), mk('Extensión de cuádriceps', 3, 12), mk('Curl femoral', 3, 12), mk('Pantorrillas', 4, 15)] },
    ],
  },
  {
    id: 'glute3',
    name: 'Glúteo y pierna · 3 días',
    desc: 'Lunes y jueves glúteo y pierna; miércoles tren superior.',
    routines: () => [
      { name: 'Glúteo y pierna', days: [0, 3], mins: 60, items: [mk('Hip thrust', 4, 10), mk('Sentadilla búlgara', 3, 10, 'cada pierna'), mk('Peso muerto rumano', 3, 10), mk('Abducción de cadera', 3, 15), mk('Patada de glúteo', 3, 12, 'cada pierna')] },
      { name: 'Tren superior', days: [2], mins: 50, items: [mk('Jalón al pecho', 3, 10), mk('Press con mancuernas', 3, 10), mk('Remo con mancuerna', 3, 10), mk('Elevaciones laterales', 3, 15), mk('Plancha', 3, '', '30 s')] },
    ],
  },
];

// ---------- temporizador de descanso ----------
// Barra flotante con cuenta regresiva. Usa la hora real: si la app queda en segundo plano y vuelves,
// muestra el tiempo correcto. Al terminar vibra (Android) y suena un pitido (iPhone y Android).
let timer = null;
let audio = null;
const beep = () => {
  try {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.15;
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.25);
  } catch {
    /* sin audio */
  }
};
export function startRest(secs, label = '') {
  // el audio se prepara dentro del toque (iPhone solo permite sonar después de un gesto)
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
  } catch {
    audio = null;
  }
  clearInterval(timer?.int);
  let bar = document.getElementById('rest-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'rest-bar';
    bar.innerHTML = `<span class="rb-l"></span><b class="rb-t" aria-live="polite"></b><button class="sm" data-rb="-15">−15</button><button class="sm" data-rb="15">+15</button><button class="sm primary" data-rb="x">Saltar</button>`;
    bar.onclick = (e) => {
      const b = e.target.closest('[data-rb]');
      if (!b) return;
      if (b.dataset.rb === 'x') return stopRest();
      timer.end += +b.dataset.rb * 1000;
      tick();
    };
    document.body.appendChild(bar);
  }
  bar.classList.remove('done');
  bar.querySelector('.rb-l').textContent = label ? `Descanso · ${label}` : 'Descanso';
  timer = { end: Date.now() + secs * 1000, int: setInterval(() => tick(), 250) };
  tick();
}
function tick() {
  const bar = document.getElementById('rest-bar');
  if (!bar || !timer) return;
  const left = Math.max(0, Math.round((timer.end - Date.now()) / 1000));
  bar.querySelector('.rb-t').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (left > 0) return;
  clearInterval(timer.int);
  timer = null;
  navigator.vibrate?.([200, 100, 200]);
  if (audio) beep(), setTimeout(beep, 350);
  bar.classList.add('done');
  bar.querySelector('.rb-t').textContent = '¡A la siguiente serie!';
  setTimeout(() => bar.isConnected && bar.classList.contains('done') && bar.remove(), 4000);
}
export function stopRest() {
  clearInterval(timer?.int);
  timer = null;
  document.getElementById('rest-bar')?.remove();
}
