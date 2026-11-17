// Instalar la app (iPhone y Android).
//  - Android con Chrome, Edge o Samsung Internet: el navegador avisa que se puede instalar
//    (beforeinstallprompt, guardado en util.js) y mostramos un botón "Instalar".
//  - iPhone: no hay botón posible; se explica Compartir → Agregar a inicio (en Safari).
//  - Navegadores dentro de otras apps (WhatsApp, Instagram, Facebook) o sin soporte: abrir en Chrome/Safari.
// El aviso aparece arriba de la pantalla de inicio hasta instalarla (o "Ahora no", por 3 días).
// Con ?instalar en la dirección (botón de la página de bienvenida) se muestra la guía al abrir.
import { install, isIOS, isAndroid, standalone, openSheet, toast } from './util.js';

const KEY = 'gp-install-later';
const later = () => {
  try {
    return +localStorage.getItem(KEY) > Date.now();
  } catch {
    return false;
  }
};
// Navegador dentro de otra app (no permite instalar)
export const inAppBrowser = () => /FBAN|FBAV|Instagram|Line\/|MicroMessenger|; wv\)|WhatsApp/i.test(navigator.userAgent);
const mobile = () => isIOS() || isAndroid();

const SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

function howTo() {
  if (inAppBrowser())
    return `Estás dentro de otra app (WhatsApp, Instagram…), y desde ahí no se puede instalar. Toca el menú ${isIOS() ? 'y elige <b>Abrir en Safari</b>' : '<b>⋮</b> y elige <b>Abrir en Chrome</b>'}.`;
  if (isIOS()) return `En <b>Safari</b> toca <b>Compartir</b> ${SHARE} (abajo) y luego <b>Agregar a inicio</b>. Después abre la app desde su ícono.`;
  if (install.prompt) return 'Queda como una app más: con su ícono, sin internet y con notificaciones.';
  return 'En <b>Chrome</b> toca el menú <b>⋮</b> (arriba a la derecha) y elige <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>. Si no aparece, abre esta página en Chrome (no en el navegador de Xiaomi, Huawei u otra app).';
}

// Aviso para arriba de la pantalla de inicio ('' si no corresponde).
export function installBannerHTML() {
  if (standalone() || !mobile() || later()) return '';
  return `<div class="banner install-banner"><b>📲 Instala la app en tu teléfono</b><br><span class="small">${howTo()}</span>
    <div class="actions">${install.prompt ? '<button class="primary sm" data-n="install">Instalar</button>' : ''}<button class="ghost sm" data-n="install-later">Ahora no</button></div></div>`;
}

export async function promptInstall() {
  const p = install.prompt;
  if (!p) return false;
  install.prompt = null;
  p.prompt();
  const { outcome } = await p.userChoice;
  toast(outcome === 'accepted' ? 'Instalando… búscala en tu pantalla de inicio' : 'Puedes instalarla cuando quieras desde Ajustes');
  return outcome === 'accepted';
}
export function installLater() {
  try {
    localStorage.setItem(KEY, String(Date.now() + 3 * 86400000));
  } catch {
    /* sin almacenamiento */
  }
}

// Guía al llegar desde "Instalar" de la página de bienvenida. Se resuelve al cerrarla.
export function installGuide() {
  if (standalone() || !new URLSearchParams(location.search).has('instalar')) return Promise.resolve();
  history.replaceState(null, '', location.pathname + location.hash);
  return new Promise((resolve) => {
    const draw = (sheet) => {
      sheet.querySelector('#ig-body').innerHTML = `<p style="margin-top:0">${howTo()}</p>
        ${
          isIOS() && !inAppBrowser()
            ? `<ol class="ig-steps"><li>Toca <b>Compartir</b> ${SHARE} en la barra de abajo de Safari.</li><li>Desliza y elige <b>Agregar a inicio</b>, luego <b>Agregar</b>.</li><li>Abre <b>Mi Gestión</b> desde tu pantalla de inicio. Configúrala ahí: lo que hagas aquí en Safari no pasa a la app instalada.</li></ol>`
            : ''
        }
        <div class="actions">${install.prompt ? '<button class="primary" id="ig-go">Instalar</button>' : ''}<button class="ghost" data-close>${install.prompt ? 'Ahora no' : 'Entendido'}</button></div>`;
      sheet.querySelector('#ig-go')?.addEventListener('click', () => promptInstall().then((ok) => ok && sheet.querySelector('[data-close]').click()));
    };
    openSheet(
      `<h3>📲 Instalar Gestión Personal</h3><div id="ig-body"></div>`,
      (sheet) => {
        draw(sheet);
        // en Android el aviso del navegador puede llegar un momento después
        const again = () => sheet.isConnected && draw(sheet);
        window.addEventListener('install-ready', again, { once: true });
      },
      resolve
    );
  });
}
