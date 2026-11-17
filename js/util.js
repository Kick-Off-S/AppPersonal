// Utilidades compartidas: formato, fechas, hoja inferior (modal) y avisos.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- números ----------
const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
export const money = (n) => (n < -0.5 ? '-' : '') + clp.format(Math.abs(Math.round(n || 0)));
export const num = (n, d = 0) =>
  new Intl.NumberFormat('es-CL', { maximumFractionDigits: d }).format(Math.round((n || 0) * 10 ** d) / 10 ** d);

// "1.200.000" -> 1200000 (solo dígitos)
export const parseMoney = (s) => parseInt(String(s ?? '').replace(/\D/g, ''), 10) || 0;
// "1,5" -> 1.5
export const parseQty = (s) => {
  const v = parseFloat(String(s ?? '').replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? v : 0;
};

// ---------- fechas (siempre en hora local) ----------
const pad = (n) => String(n).padStart(2, '0');
export const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => dateStr(new Date());
export const parseDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s, n) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
};
export const monthKey = (s) => s.slice(0, 7);
export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const monthLabel = (ym) => cap(new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric' }).format(parseDate(ym + '-01')));
export const dayLabel = (s) => {
  const t = todayStr();
  if (s === t) return 'Hoy';
  if (s === addDays(t, -1)) return 'Ayer';
  if (s === addDays(t, 1)) return 'Mañana';
  return cap(new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'short' }).format(parseDate(s)));
};
export const shortDate = (s) => new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' }).format(parseDate(s));
// Los últimos n días, terminando hoy (el más antiguo primero).
export const lastDays = (n) => Array.from({ length: n }, (_, i) => addDays(todayStr(), i - n + 1));
export const weekdayShort = (s) => {
  const w = new Intl.DateTimeFormat('es-CL', { weekday: 'short' }).format(parseDate(s)).replace('.', '');
  return cap(w);
};
export const monthShort = (ym) => cap(new Intl.DateTimeFormat('es-CL', { month: 'short' }).format(parseDate(ym + '-01')).replace('.', ''));
// 1.200.000 -> "1,2M", 350.000 -> "350k"
export const compact = (n) => {
  n = Math.round(n || 0);
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'k';
  return String(n);
};
// 0 = lunes ... 6 = domingo
export const weekdayIndex = (s) => (parseDate(s).getDay() + 6) % 7;
export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const DAYS_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// ---------- botón Atrás (Android) ----------
// Con una hoja o un informe abierto, "Atrás" debe cerrarlo, no salir de la pantalla ni de la app.
// Al abrir se agrega una entrada al historial (misma URL); Atrás la quita y se cierra lo abierto.
// Si se cierra con un botón, se quita esa entrada con history.back() y se ignora su aviso.
let backCloser = null; // qué cerrar al tocar Atrás
let entry = false; // ¿hay una entrada nuestra en el historial?
let pendingBack = false; // history.back() propio en curso
let pushAfter = false; // se abrió otra cosa mientras tanto
let queued = []; // acciones que esperan a que termine ese history.back() (p. ej., cambiar de pestaña)
const pushEntry = () => {
  if (pendingBack) return (pushAfter = true);
  if (!entry) history.pushState({ gpSheet: 1 }, ''), (entry = true);
};
export function onBack(close) {
  backCloser = close;
  pushEntry();
  // al cerrar desde la app (botón, fondo): se descarta la entrada
  return () => {
    if (backCloser !== close) return;
    backCloser = null;
    if (entry && !pendingBack) (entry = false), (pendingBack = true), history.back();
  };
}
// Ejecuta fn cuando no haya un history.back() propio en curso (si no, deshacería un cambio de pestaña).
export const afterBack = (fn) => (pendingBack ? queued.push(fn) : fn());
window.addEventListener('popstate', () => {
  if (pendingBack) {
    pendingBack = false;
    if (pushAfter) (pushAfter = false), pushEntry();
    const q = queued;
    queued = [];
    q.forEach((fn) => fn());
    return;
  }
  if (!entry) return;
  entry = false;
  const c = backCloser;
  backCloser = null;
  c?.();
});

// ---------- hoja inferior ----------
// onClose se llama siempre al cerrar (botón, fondo o desde el código).
export function openSheet(html, onMount, onClose) {
  const root = document.getElementById('sheet-root');
  root.innerHTML = `<div class="backdrop"></div><section class="sheet" role="dialog" aria-modal="true">${html}</section>`;
  document.body.classList.add('modal-open');
  const sheet = root.querySelector('.sheet');

  // En iPhone el teclado tapa la parte de abajo de la pantalla y la hoja quedaba escondida detrás.
  // Con visualViewport ajustamos la hoja al espacio visible y llevamos el campo activo a la vista.
  const vv = window.visualViewport;
  const fit = () => {
    if (!vv) return;
    const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    sheet.style.bottom = hidden + 'px';
    sheet.style.maxHeight = Math.round(vv.height * 0.92) + 'px';
  };
  const reveal = (e) => {
    if (!e.target.matches('input, textarea, select')) return;
    setTimeout(() => e.target.scrollIntoView({ block: 'center' }), 300);
  };
  vv?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', fit);
  sheet.addEventListener('focusin', reveal);
  fit();

  let closed = false;
  let release = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    release();
    vv?.removeEventListener('resize', fit);
    vv?.removeEventListener('scroll', fit);
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    onClose?.();
  };
  root.querySelector('.backdrop').addEventListener('click', close);
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close();
  });
  // Atrás cierra la hoja (si se abre otra encima, toma su lugar)
  release = onBack(() => {
    release = () => {};
    close();
  });
  if (onMount) onMount(sheet, close);
  return close;
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

export const vibrate = () => navigator.vibrate?.(8);

// Entrega un archivo al usuario: en el teléfono abre "Compartir" (Guardar en Archivos, WhatsApp, correo…);
// en el computador lo descarga. Llamarla directo desde el toque, antes de cualquier await (Safari lo exige).
// Devuelve false si el usuario canceló.
export async function shareFile(name, text, type, title) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
    } catch (err) {
      if (err.name === 'AbortError') return false;
      throw err;
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return true;
}

// ---------- plataforma (la app es para iPhone y Android) ----------
export const isIOS = () => !/android/i.test(navigator.userAgent) && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const isAndroid = () => /android/i.test(navigator.userAgent);
export const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// Nombre del desbloqueo biométrico según el teléfono
export const bioName = () => (isIOS() ? 'Face ID' : isAndroid() ? 'huella' : 'Face ID o huella');

// Instalar la app: Android (Chrome) avisa que se puede instalar; guardamos el aviso para ofrecer un
// botón "Instalar" en Ajustes. En iPhone no existe: se instala desde Safari → Compartir → Agregar a inicio.
export const install = { prompt: null };
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  install.prompt = e;
  window.dispatchEvent(new Event('install-ready'));
});
window.addEventListener('appinstalled', () => (install.prompt = null));

// ---------- teclado numérico de la app ----------
// Dentro de una hoja, el teclado del sistema (sobre todo en iPhone) tapa la hoja o no deja escribir.
// Este teclado se dibuja en la misma hoja y funciona igual en iPhone y Android; en computador también
// se puede escribir con el teclado físico. El número se muestra en `display` (un elemento, no un input).
// decimal: permite una coma · max: tope · onChange(valor) en cada tecla.
export function numberPad(container, display, { value = '', decimal = false, max = 1e9, onChange = () => {} } = {}) {
  let txt = String(value ?? '').replace('.', ',');
  let fresh = true; // la primera tecla reemplaza el valor inicial (no hay que borrar)
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', decimal ? ',' : '', '0', 'del'];
  container.classList.add('keypad', 'numpad');
  container.innerHTML = keys
    .map((k) => (k ? `<button type="button" data-k="${k}" aria-label="${k === 'del' ? 'Borrar un número' : k}">${k === 'del' ? '⌫' : k}</button>` : '<span></span>'))
    .join('');
  const num = () => parseFloat(txt.replace(',', '.')) || 0;
  const draw = () => {
    display.textContent = txt || '0';
    display.classList.toggle('fresh', fresh && !!txt);
    onChange(num());
  };
  const press = (k) => {
    if (fresh && k !== 'del') txt = '';
    fresh = false;
    if (k === 'del') txt = txt.slice(0, -1);
    else if (k === ',') {
      if (!txt.includes(',')) txt = (txt || '0') + ',';
    } else {
      const next = (txt === '0' ? '' : txt) + k;
      const dec = next.split(',')[1];
      if (dec && dec.length > 1) return; // un decimal basta (72,4 kg)
      if (parseFloat(next.replace(',', '.')) > max) return;
      txt = next;
    }
    vibrate();
    draw();
  };
  container.onclick = (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (k) press(k);
  };
  // un solo oyente por teclado (el mismo contenedor se puede reusar para otro valor)
  if (container._onKey) document.removeEventListener('keydown', container._onKey);
  const onKey = (e) => {
    if (!container.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.target.matches?.('input, textarea, select')) return;
    const k = e.key === 'Backspace' ? 'del' : e.key === '.' || e.key === ',' ? (decimal ? ',' : null) : /^[0-9]$/.test(e.key) ? e.key : null;
    if (k) e.preventDefault(), press(k);
  };
  container._onKey = onKey;
  document.addEventListener('keydown', onKey);
  draw();
  return {
    get value() {
      return num();
    },
    set(v) {
      txt = v ? String(v).replace('.', ',') : '';
      fresh = true;
      draw();
    },
  };
}
