// Días hábiles en Chile y fecha de llegada del sueldo.
// Considera fines de semana y los feriados que caen siempre en la misma fecha (más Viernes y Sábado
// Santo y el 31 de diciembre, que es feriado bancario). Los feriados que se mueven a lunes no están:
// si tu empresa paga otro día, se puede elegir "un día fijo".

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const FIXED = ['01-01', '05-01', '05-21', '07-16', '08-15', '09-18', '09-19', '10-31', '11-01', '12-08', '12-25', '12-31'];

// Domingo de Pascua (algoritmo de Meeus/Jones/Butcher)
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const cache = {};
export function holidays(y) {
  if (cache[y]) return cache[y];
  const set = new Set(FIXED.map((md) => `${y}-${md}`));
  const e = easter(y);
  for (const back of [2, 1]) set.add(ymd(new Date(y, e.getMonth(), e.getDate() - back)));
  return (cache[y] = set);
}
export const isBusinessDay = (d) => {
  if (typeof d === 'string') d = new Date(d + 'T12:00');
  const day = d.getDay();
  return day !== 0 && day !== 6 && !holidays(d.getFullYear()).has(ymd(d));
};

export const PAYDAY_KINDS = [
  { id: 'lastBiz', name: 'Último día hábil del mes' },
  { id: 'firstBiz', name: 'Primer día hábil del mes' },
  { id: 'last', name: 'Último día del mes' },
  { id: 'day', name: 'Un día fijo del mes' },
];

// Fecha en que llega el sueldo del mes ym ('YYYY-MM'), o '' si no se configuró.
// Un día fijo que cae en fin de semana o feriado se adelanta al día hábil anterior (como pagan los bancos).
export function paydayOf(ym, cfg) {
  if (!cfg?.kind) return '';
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  let d;
  if (cfg.kind === 'last') return `${ym}-${pad(last)}`;
  if (cfg.kind === 'firstBiz') {
    d = new Date(y, m - 1, 1);
    while (!isBusinessDay(d)) d.setDate(d.getDate() + 1);
    return ymd(d);
  }
  d = new Date(y, m - 1, cfg.kind === 'day' ? Math.min(Math.max(1, cfg.day || 1), last) : last);
  while (!isBusinessDay(d)) d.setDate(d.getDate() - 1);
  return ymd(d);
}
