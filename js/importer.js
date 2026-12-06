// Importar rutinas y dietas desde lo que la gente ya tiene: Excel (.xlsx), Word (.docx), CSV, texto, o
// lo que copia y pega desde Excel, Word, Google Docs, Notas o WhatsApp. Todo se lee en el teléfono
// (sin internet ni librerías): los .xlsx y .docx son archivos ZIP con XML adentro.
//
//   readImportFile(file) → texto (las tablas quedan con tabuladores entre columnas)
//   parseRoutines(texto) → { routines: [{ name, days, items: [{ name, sets, reps, kg, mins, rest, note }] }], skipped }
//   parseDiet(texto)     → { plan: { 0..6: [{ name, time, desc, kcal, p, c, f }] }, allDays, skipped }

import { esc, openSheet, toast } from './util.js';

// ---------- ZIP (para .xlsx y .docx) ----------
async function unzip(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--)
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw new Error('zip');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
    const method = dv.getUint16(p + 10, true);
    const size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    files[name] = { method, data: u8.subarray(start, start + size) };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return {
    has: (name) => !!files[name],
    async text(name) {
      const f = files[name];
      if (!f) return '';
      if (f.method === 0) return new TextDecoder().decode(f.data);
      if (f.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('comprimido');
      const stream = new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new TextDecoder().decode(await new Response(stream).arrayBuffer());
    },
  };
}
const unxml = (s) =>
  String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
const texts = (xml, tag) => [...String(xml).matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => unxml(m[1]));

// Excel: cada hoja como filas separadas por tabuladores; si hay varias hojas (o tienen nombre propio),
// el nombre va como título ("# Pierna") porque suele ser el día o la rutina.
export async function xlsxText(buf) {
  const z = await unzip(buf);
  const shared = texts(await z.text('xl/sharedStrings.xml'), 'si').map((si) => texts(si, 't').join('') || si.replace(/<[^>]+>/g, ''));
  const wb = await z.text('xl/workbook.xml');
  const rels = await z.text('xl/_rels/workbook.xml.rels');
  const target = (id) => (rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`)) || rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${id}"`)) || [])[1];
  const sheets = [...wb.matchAll(/<sheet\b[^>]*name="([^"]*)"[^>]*r:id="([^"]+)"/g)].map((m) => ({ name: unxml(m[1]), path: 'xl/' + String(target(m[2]) || '').replace(/^\/?xl\//, '') }));
  const colIndex = (ref) => [...ref.replace(/\d+/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const out = [];
  for (const sh of sheets) {
    const xml = await z.text(sh.path);
    const rows = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (c[1].match(/\br="([A-Z]+\d+)"/) || [])[1];
        const type = (c[1].match(/\bt="(\w+)"/) || [])[1];
        const v = texts(c[2] || '', 'v')[0];
        let val = type === 's' ? shared[+v] ?? '' : type === 'inlineStr' ? texts(c[2] || '', 't').join('') : (v ?? '');
        if (type === 'b') val = v === '1' ? 'sí' : '';
        cells[ref ? colIndex(ref) : cells.length] = String(val).replace(/\s*\n\s*/g, ' ').trim();
      }
      const line = Array.from(cells, (x) => x ?? '').join('\t').replace(/\t+$/, '');
      if (line.trim()) rows.push(line);
    }
    if (!rows.length) continue;
    const named = sheets.length > 1 || !/^(hoja|sheet)\s*\d*$/i.test(sh.name);
    out.push((named ? `# ${sh.name}\n` : '') + rows.join('\n'));
  }
  return out.join('\n\n');
}

// Word: párrafos en orden; las tablas, fila por fila con tabuladores entre celdas.
export async function docxText(buf) {
  const z = await unzip(buf);
  const xml = await z.text('word/document.xml');
  // texto de un párrafo: sus <w:t> en orden, con tabulaciones y saltos de línea
  const para = (p) =>
    unxml(
      (p.replace(/<w:tab\/>/g, '<w:t>\t</w:t>').replace(/<w:br\/>/g, '<w:t>\n</w:t>').match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g) || [])
        .map((t) => t.replace(/<[^>]+>/g, ''))
        .join('')
    );
  const out = [];
  for (const m of xml.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g)) {
    const block = m[0];
    if (block.startsWith('<w:tbl>'))
      for (const tr of block.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g))
        out.push([...tr[0].matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)].map((tc) => [...tc[0].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((p) => para(p[0]).trim()).filter(Boolean).join(' ')).join('\t'));
    else out.push(para(block));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

// CSV con comillas; separador ; (Excel en español) o , (detectado).
export function csvToTabs(text) {
  const first = text.split(/\r?\n/).find((l) => l.trim()) || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) row.push(cell), (cell = '');
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), rows.push(row), (row = []), (cell = '');
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows
    .map((r) => r.map((c) => c.replace(/\s+/g, ' ').trim()).join('\t').replace(/\t+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}

export async function readImportFile(file) {
  const name = (file.name || '').toLowerCase();
  if (/\.(xls|doc|pages|numbers|pdf)$/.test(name)) throw new Error('antiguo');
  if (name.endsWith('.xlsx')) return xlsxText(await file.arrayBuffer());
  if (name.endsWith('.docx')) return docxText(await file.arrayBuffer());
  const text = await file.text();
  return name.endsWith('.csv') ? csvToTabs(text) : text;
}

// ---------- utilidades de texto ----------
const DAY_NAMES = [
  ['lunes', 'lun'],
  ['martes', 'mar'],
  ['miércoles', 'miercoles', 'mié', 'mie', 'mier'],
  ['jueves', 'jue'],
  ['viernes', 'vie'],
  ['sábado', 'sabado', 'sáb', 'sab'],
  ['domingo', 'dom'],
];
const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const dayOf = (word) => DAY_NAMES.findIndex((names) => names.some((n) => plain(n) === word));
// Días mencionados en un texto: "lunes y jueves", "lun/mié/vie", "lunes a viernes", "todos los días", "fin de semana".
export function daysIn(text) {
  const t = plain(text);
  if (/todos los dias|diari|cada dia|toda la semana/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
  const out = new Set();
  if (/fin de semana|fines de semana/.test(t)) out.add(5).add(6);
  for (const m of t.matchAll(/([a-z]+)\s*(?:a|al|-|–|hasta)\s*([a-z]+)/g)) {
    const a = dayOf(m[1]);
    const b = dayOf(m[2]);
    if (a >= 0 && b >= 0 && a <= b) for (let i = a; i <= b; i++) out.add(i);
  }
  for (const w of t.split(/[^a-z]+/)) if (dayOf(w) >= 0) out.add(dayOf(w));
  return [...out].sort();
}
// Quita los días (y sus conectores: "lunes y jueves", "lun/mié", "lunes a viernes") de un título.
const DAY_RE = DAY_NAMES.flat().sort((x, y) => y.length - x.length).join('|');
const stripDays = (text) =>
  (' ' + text + ' ')
    .replace(/todos los d[ií]as|toda la semana|fin(es)? de semana/gi, ' ')
    .replace(new RegExp(`(^|[^a-záéíóúñ])(?:(?:${DAY_RE})\\.?(?![a-záéíóúñ])\\s*(?:y|e|a|al|hasta|-|–|/|,|&)?\\s*)+`, 'gi'), '$1 ')
    .replace(/^[\s\-–:,/&]+|[\s\-–:,/&]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const tidy = (s) =>
  String(s)
    .replace(/^[\s\-–—•·*▪◦>#:|,.;]+|[\s\-–—•·*▪◦:|,;]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
const num = (s) => parseFloat(String(s).replace(',', '.')) || 0;
const cellsOf = (line) => line.split('\t').map((c) => c.trim());
// Encabezado de tabla: devuelve el índice de cada columna conocida.
function headerMap(cells, cols) {
  const map = {};
  cells.forEach((c, i) => {
    const t = plain(c).replace(/[^a-z ]/g, '').trim();
    for (const [k, re] of Object.entries(cols)) if (map[k] === undefined && re.test(t)) return (map[k] = i);
  });
  return map;
}

// ---------- rutinas ----------
const ROUTINE_COLS = {
  day: /^(dia|dias|day)$/,
  routine: /^(rutina|grupo|sesion|entrenamiento|bloque|musculo|grupo muscular)/,
  name: /^(ejercicio|ejercicios|exercise|nombre)/,
  sets: /^(series|serie|sets|set)$/,
  reps: /^(reps|repeticiones|rep|repes)/,
  kg: /^(peso|kg|kilos|carga)/,
  rest: /^(descanso|pausa|rest)/,
  mins: /^(min|minutos|tiempo|duracion)/,
  note: /^(nota|notas|observacion|observaciones|comentario|comentarios|rir|tecnica|indicaciones)/,
};
// rango de repeticiones "8-10" (pero no "10 – 55 kg", que es el peso)
const RANGE = '\\d{1,3}(?:\\s*[-–a]\\s*\\d{1,3}(?!\\d)(?!\\s*(?:kg|kilos?|kgs|min|seg|s\\b|[.,]\\d)))?';
const SETS_REPS = new RegExp(`(\\d{1,2})\\s*(?:x|×|\\*|por)\\s*(${RANGE})`, 'i');
const SERIES_DE = new RegExp(`(\\d{1,2})\\s*series?(?:\\s*(?:de|x|×)\\s*(${RANGE})\\s*(?:reps?|repeticiones)?)?`, 'i');
const REPS_ONLY = new RegExp(`(${RANGE})\\s*(?:reps?|repeticiones)\\b`, 'i');
const KG = /(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg|kilos?|kgs)\b/i;
const MINS = /(\d{1,3})\s*(?:min|mins|minutos)\b(?!\s*de\s*descanso)/i;
const REST = /(?:descanso|desc\.?|pausa|rest)\s*:?\s*(\d{1,3})\s*(s|seg|segundos|''|"|min|minutos|'|m)?/i;
const RIR = /\brir\s*:?\s*(\d)/i;

function parseExercise(raw) {
  let s = ' ' + raw + ' ';
  const it = { name: '', sets: 0, reps: '', kg: 0, mins: 0, rest: 0, note: '' };
  let m;
  if ((m = s.match(REST))) {
    const n = +m[1];
    it.rest = /min|'|^m$/.test(m[2] || '') || (n <= 5 && !m[2]) ? n * 60 : n;
    s = s.replace(m[0], ' ');
  }
  const notes = [];
  if ((m = s.match(/(\d{1,2})\s*(?:x|×|series?\s*(?:de|x|×)?|\s)\s*(?:al\s*)?(m[aá]x(?:imo)?|amrap|fallo)\b/i)))
    (it.sets = +m[1]), notes.push('al fallo'), (s = s.replace(m[0], ' '));
  else if ((m = s.match(SETS_REPS))) (it.sets = +m[1]), (it.reps = m[2].replace(/\s*[-–a]\s*/, '-')), (s = s.replace(m[0], ' '));
  else if ((m = s.match(SERIES_DE))) (it.sets = +m[1]), (it.reps = (m[2] || '').replace(/\s*[-–a]\s*/, '-')), (s = s.replace(m[0], ' '));
  if (!it.reps && (m = s.match(REPS_ONLY))) (it.reps = m[1].replace(/\s*[-–a]\s*/, '-')), (s = s.replace(m[0], ' '));
  if ((m = s.match(KG))) (it.kg = num(m[1])), (s = s.replace(m[0], ' '));
  if ((m = s.match(MINS))) (it.mins = +m[1]), (s = s.replace(m[0], ' '));
  if ((m = s.match(RIR))) notes.push(`RIR ${m[1]}`), (s = s.replace(m[0], ' '));
  // lo que va entre paréntesis o después de "|" queda como nota
  s = s.replace(/\(([^)]*)\)/g, (_, x) => (x.trim() && notes.push(x.trim()), ' '));
  const [name, ...rest] = s.split(/\s[|–—]\s|\s-\s(?=[a-záéíóúñ]{3,}\s)/i);
  if (rest.length) notes.push(...rest.map(tidy).filter(Boolean));
  it.name = cap(tidy(name.replace(/\s(?:de|con)\s*$/i, '')));
  it.note = notes.join(', ').slice(0, 60);
  return it;
}

const BULLET = /^\s*(?:[-–—•·*▪◦>✓✔️☐]+|\d{1,2}[.)]\s+|[a-z][.)]\s+)\s*/i;
const HEADING_WORD = /^(rutina|dia|semana|sesion|entrenamiento|bloque|plan|tren|push|pull|legs|pierna|piernas|torso|brazos?|espalda|pecho|hombros?|gluteos?|full ?body|upper|lower|cardio|abdomen|core)\b/;

export function parseRoutines(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const routines = [];
  const skipped = [];
  let cur = null;
  const open = (name, days) => {
    cur = { name: cap(tidy(name)) || (days.length ? DAY_NAMES[days[0]][0].replace(/^./, (c) => c.toUpperCase()) : `Rutina ${routines.length + 1}`), days, items: [] };
    routines.push(cur);
  };
  const add = (it) => {
    if (!cur) open('Rutina importada', []);
    cur.items.push(it);
  };
  // ¿es una tabla con encabezado?
  const hi = lines.findIndex((l) => l.includes('\t') && /ejercicio|exercise/i.test(l));
  if (hi >= 0) {
    const h = headerMap(cellsOf(lines[hi]), ROUTINE_COLS);
    let lastKey = '';
    for (const l of lines.slice(hi + 1)) {
      if (!l.trim()) continue;
      const c = cellsOf(l);
      const get = (k) => (h[k] !== undefined ? c[h[k]] || '' : '');
      const name = get('name');
      const head = (get('routine') + ' ' + get('day')).trim();
      if (/^#/.test(l.trim())) {
        open(l.replace(/^#\s*/, ''), daysIn(l));
        continue;
      }
      if (!name) {
        if (c.filter(Boolean).length === 1 && /[a-z]/i.test(c.find(Boolean))) open(stripDays(c.find(Boolean)), daysIn(c.find(Boolean)));
        continue;
      }
      if (head && head !== lastKey) {
        const ex = routines.find((r) => plain(r.name) === plain(stripDays(head) || head));
        if (ex) cur = ex;
        else open(stripDays(get('routine') || '') || stripDays(head), daysIn(get('day') || head));
        lastKey = head;
      }
      const it = parseExercise(name);
      if (get('sets')) it.sets = Math.round(num(get('sets'))) || it.sets;
      if (get('reps')) it.reps = get('reps').replace(/\s*[-–a]\s*/, '-').replace(/\s*reps?$/i, '') || it.reps;
      if (get('kg')) it.kg = num(get('kg')) || it.kg;
      if (get('mins')) it.mins = Math.round(num(get('mins'))) || it.mins;
      if (get('rest')) it.rest = parseExercise('descanso ' + get('rest')).rest || it.rest;
      if (get('note')) it.note = [it.note, /^\d$/.test(get('note')) ? `RIR ${get('note')}` : get('note')].filter(Boolean).join(', ').slice(0, 60);
      if (it.name) add(it);
    }
    return { routines: routines.filter((r) => r.items.length), skipped };
  }
  for (const rawLine of lines) {
    const line = rawLine.replace(/\t+/g, ' ').trim();
    if (!line) continue;
    if (!/[a-záéíóúñ]/i.test(line)) {
      skipped.push(line);
      continue;
    }
    const clean = line.replace(BULLET, '').trim();
    const p = plain(clean);
    const days = daysIn(clean);
    const hasNumbers = SETS_REPS.test(clean) || SERIES_DE.test(clean) || KG.test(clean) || REPS_ONLY.test(clean) || MINS.test(clean);
    const isHeading =
      /^#/.test(line) ||
      (!hasNumbers && (days.length || /:\s*$/.test(clean) || HEADING_WORD.test(p) || (clean === clean.toUpperCase() && clean.length <= 40 && /[A-Z]/.test(clean))));
    if (isHeading) {
      const nm = stripDays(clean.replace(/^#\s*/, '').replace(/:\s*$/, '')).replace(/^(rutina|d[ií]a)\s*\d*\s*[:.-]?\s*/i, (m) => (/\d/.test(m) ? m : ''));
      open(nm, days);
      continue;
    }
    const it = parseExercise(clean);
    if (it.name && it.name.length >= 3) add(it);
    else skipped.push(line);
  }
  return { routines: routines.filter((r) => r.items.length), skipped };
}

// ---------- dietas ----------
const MEALS = [
  ['Desayuno', /^desayuno/],
  ['Media mañana', /^(media manana|colacion de la manana|colacion am)/],
  ['Colación', /^(colacion|snack|merienda|refrigerio|tentempie)/],
  ['Almuerzo', /^(almuerzo|comida principal|comida)/],
  ['Once', /^(once|te de la tarde)/],
  ['Pre entreno', /^(pre ?-?entreno|pre ?-?entrenamiento)/],
  ['Post entreno', /^(post ?-?entreno|post ?-?entrenamiento|despues de entrenar)/],
  ['Cena', /^(cena|comida de la noche)/],
];
const mealOf = (text) => {
  const t = plain(text).replace(/^\d{1,2}[:.h]\d{2}\s*(hrs?|h)?\s*[-–:]?\s*/, '');
  const hit = MEALS.find(([, re]) => re.test(t));
  if (hit) return hit[0];
  const m = t.match(/^comida\s*(\d)/);
  return m ? `Comida ${m[1]}` : '';
};
const TIME = /\b(\d{1,2})[:.h](\d{2})\b|\b(\d{1,2})\s*(am|pm|hrs?)\b/i;
const timeOf = (text) => {
  const m = String(text).match(TIME);
  if (!m) return '';
  let h = +(m[1] ?? m[3]);
  const mm = m[2] ?? '00';
  if (/pm/i.test(m[4] || '') && h < 12) h += 12;
  return h <= 23 && +mm <= 59 ? `${String(h).padStart(2, '0')}:${mm}` : '';
};
const KCAL = /(\d{2,4}(?:[.,]\d+)?)\s*(?:kcal|kilocalor[ií]as|calor[ií]as|cal)\b/i;
const MACRO = {
  p: /(?:prote[ií]nas?|prot\.?|\bP)\s*[:=]?\s*(\d{1,3}(?:[.,]\d)?)\s*g?\b/i,
  c: /(?:carbohidratos?|carbos?|hidratos|\bHC|\bCH|\bC)\s*[:=]?\s*(\d{1,3}(?:[.,]\d)?)\s*g?\b/i,
  f: /(?:grasas?|l[ií]pidos|\bG|\bL)\s*[:=]?\s*(\d{1,3}(?:[.,]\d)?)\s*g?\b/i,
};
const DIET_COLS = {
  day: /^(dia|dias|day)$/,
  meal: /^(comida|tiempo de comida|momento|tiempo|ingesta|meal)$/,
  time: /^(hora|horario)/,
  desc: /^(detalle|alimentos?|descripcion|menu|preparacion|que comer|contenido|opcion)/,
  qty: /^(cantidad|porcion|porciones|medida|gramos)/,
  kcal: /^(kcal|calorias|energia|cal)/,
  p: /^(proteinas?|prot|p)$/,
  c: /^(carbohidratos?|carbos|hc|cho|c)$/,
  f: /^(grasas?|lipidos|g)$/,
};

// Toma calorías y macros del texto (si la comida aún no los tiene) y devuelve el texto sin ellos.
function takeNumbers(meal, text) {
  let m;
  let t = text;
  if ((m = t.match(KCAL))) {
    if (!meal.kcal) meal.kcal = Math.round(num(m[1]));
    t = t.replace(m[0], '');
  }
  for (const k of ['p', 'c', 'f'])
    if ((m = t.match(MACRO[k]))) {
      if (!meal[k]) meal[k] = num(m[1]);
      t = t.replace(m[0], '');
    }
  t = t
    .replace(/\(\s*[,;\s]*/g, '(')
    .replace(/[,;\s]*\)/g, ')')
    .replace(/\(\s*\)/g, '')
    .trim();
  return /^(total|subtotal|aporte)\b[\s:.-]*$/i.test(t) ? '' : t;
}
const MEAL_LABEL = /^(desayuno|media ma[ñn]ana|colaci[oó]n(?: de la ma[ñn]ana| am| pm)?|snack|merienda|refrigerio|tentempi[eé]|almuerzo|comida(?: principal| de la noche| \d)?|once|t[ée] de la tarde|pre ?-?entren(?:o|amiento)|post ?-?entren(?:o|amiento)|despu[eé]s de entrenar|cena)\b/i;

export function parseDiet(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const plan = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  const skipped = [];
  let days = null; // null = sin días mencionados (después se aplica a toda la semana)
  let anyDay = false;
  let meal = null;
  const put = (name, time) => {
    meal = { name, time, desc: '', kcal: 0, p: 0, c: 0, f: 0, days: days || [0, 1, 2, 3, 4, 5, 6] };
    for (const d of meal.days) plan[d].push(meal);
  };
  const addDesc = (t) => {
    t = tidy(t);
    if (t) meal.desc = meal.desc ? `${meal.desc}\n${t}` : t;
  };
  const hi = lines.findIndex((l) => l.includes('\t') && /comida|desayuno|alimento|hora|kcal/i.test(l) && headerMap(cellsOf(l), DIET_COLS).meal !== undefined);
  if (hi >= 0) {
    const h = headerMap(cellsOf(lines[hi]), DIET_COLS);
    let lastKey = '';
    for (const l of lines.slice(hi + 1)) {
      if (!l.trim()) continue;
      const c = cellsOf(l);
      const get = (k) => (h[k] !== undefined ? c[h[k]] || '' : '');
      if (/^#/.test(l.trim()) || (c.filter(Boolean).length === 1 && daysIn(c.find(Boolean)).length)) {
        const d = daysIn(l);
        if (d.length) (days = d), (anyDay = true), (lastKey = '');
        continue;
      }
      if (get('day')) {
        const d = daysIn(get('day'));
        if (d.length && d.join() !== (days || []).join()) (days = d), (anyDay = true), (lastKey = '');
      }
      const name = mealOf(get('meal')) || cap(tidy(get('meal')));
      const key = name + '|' + (days || []).join();
      if (name && key !== lastKey) put(name, timeOf(get('time')) || timeOf(get('meal'))), (lastKey = key);
      if (!meal) put('Comida', '');
      const desc = [get('qty'), get('desc')].filter(Boolean).join(' ');
      addDesc(takeNumbers(meal, desc));
      // en tablas de una fila por alimento, las calorías y macros se suman
      meal.kcal += Math.round(num(get('kcal')));
      for (const k of ['p', 'c', 'f']) meal[k] = Math.round((meal[k] + num(get(k))) * 10) / 10;
    }
  } else
    for (const rawLine of lines) {
      const line = rawLine.replace(/\t+/g, ' ').trim();
      if (!line) continue;
      const clean = line.replace(BULLET, '').trim();
      const head = clean.replace(/^#\s*/, '');
      const d = daysIn(head);
      const name = mealOf(head);
      // título de día: "Lunes", "Lunes a viernes", "Todos los días:", "# Fin de semana"
      if (d.length && !name && head.replace(/[^a-záéíóúñ ]/gi, '').trim().split(/\s+/).length <= 6) {
        days = d;
        anyDay = true;
        meal = null;
        continue;
      }
      if (name) {
        put(name, timeOf(head));
        // lo que sigue al nombre y la hora es el detalle: "Desayuno (08:00): 2 huevos, pan"
        const after = head
          .replace(/^\s*\d{1,2}[:.h]\d{2}\s*(?:hrs?|h)?\s*[-–:]?\s*/i, '')
          .replace(MEAL_LABEL, '')
          .replace(TIME, '')
          .replace(/^[\s:()\-–—.,]+/, '')
          .replace(/^(hrs?|h)\b[\s:)\-–—.,]*/i, '');
        addDesc(takeNumbers(meal, after));
        continue;
      }
      // "08:00 avena con leche": comida con nombre según la hora
      const t0 = head.match(/^(\d{1,2})[:.h](\d{2})\s*(?:hrs?|h)?\s*[-–:]?\s*(.*)$/i);
      if (t0 && +t0[1] <= 23) {
        const h = +t0[1];
        put(h < 10 ? 'Desayuno' : h < 12 ? 'Colación' : h < 16 ? 'Almuerzo' : h < 19 ? 'Once' : 'Cena', `${String(h).padStart(2, '0')}:${t0[2]}`);
        addDesc(takeNumbers(meal, t0[3]));
        continue;
      }
      if (!meal) {
        skipped.push(line);
        continue;
      }
      addDesc(takeNumbers(meal, clean));
    }
  for (const d of Object.keys(plan)) plan[d] = plan[d].map(({ days: _, ...m }) => ({ ...m, desc: m.desc.slice(0, 400) }));
  return { plan, allDays: !anyDay, skipped };
}

// ---------- pantalla de importar (rutinas y dietas) ----------
// Paso 1: elegir archivo o pegar texto. Paso 2: vista previa (lo que se entendió) y confirmar.
// opts: { title, intro, example, accept, text? (abre directo la vista previa), onFile(file, close) → true si lo manejó (p. ej. .json),
//         build(text) → { count, html, apply(sheet) } | null }
export function importSheet(opts) {
  let text = opts.text || '';
  openSheet(`<div id="imp"></div>`, (sheet, close) => {
    const box = sheet.querySelector('#imp');
    const step1 = () => {
      box.innerHTML = `<h3>${opts.title}</h3>
        <p class="small muted" style="margin-top:0">${opts.intro}</p>
        <button type="button" class="block" id="pick">📄 Elegir archivo (Excel, Word, CSV o texto)</button>
        <input type="file" id="file" accept="${opts.accept}" hidden>
        <div class="small muted" style="margin:12px 0 4px">…o copia la tabla o el texto (desde Excel, Word, Google Docs, Notas o WhatsApp) y pégalo aquí:</div>
        <textarea id="txt" rows="8" placeholder="${esc(opts.example.split('\n').slice(0, 4).join('\n'))}…">${esc(text)}</textarea>
        <details class="imp-ex"><summary>Ver ejemplo de formato</summary><pre>${esc(opts.example)}</pre></details>
        <div class="actions"><button type="button" class="ghost" data-close>Cancelar</button><button type="button" class="primary" id="go">Ver vista previa</button></div>`;
      const $ = (q) => box.querySelector(q);
      $('#pick').onclick = () => $('#file').click();
      $('#file').onchange = async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        if (opts.onFile?.(f, close)) return;
        try {
          text = await readImportFile(f);
          $('#txt').value = text;
          step2();
        } catch (err) {
          toast(
            err.message === 'antiguo'
              ? 'Ese formato no se puede leer: guárdalo como .xlsx o .docx, o copia y pega el contenido'
              : err.message === 'comprimido'
                ? 'Tu teléfono no puede abrir ese archivo: copia y pega el contenido'
                : 'No se pudo leer el archivo. Prueba copiando y pegando el contenido.'
          );
        }
      };
      $('#go').onclick = () => {
        text = $('#txt').value;
        if (!text.trim()) return toast('Elige un archivo o pega el texto');
        step2();
      };
    };
    const step2 = () => {
      const r = opts.build(text);
      if (!r || !r.count) {
        toast('No encontramos nada para importar. Revisa el ejemplo de formato.');
        if (!box.innerHTML) step1();
        return;
      }
      box.innerHTML = `${r.html}
        <div class="actions"><button type="button" class="ghost" id="back">← Editar</button><button type="button" class="primary" id="ok">${r.button || 'Importar'}</button></div>`;
      box.querySelector('#back').onclick = step1;
      box.querySelector('#ok').onclick = () => {
        if (r.apply(box) === false) return;
        close();
      };
    };
    if (opts.text) step2();
    else step1();
  });
}
